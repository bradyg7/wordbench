import { lineOf } from './rust.mjs';

export const about = {
  name: 'core-every-kind',
  rule: 'A match on an anchor names every kind (Anchor, AnchorKind): no catch-all arm, so a new kind shows every place to change.',
};

const KINDS = /\b(?:Anchor|AnchorKind)::/;
const CATCH_ALL = /^(?:_|[a-z_][a-z0-9_]*)(?:\s+if\b[\s\S]*)?$/;
const OPEN = '{([';
const CLOSE = '})]';

function closing(code, k) {
  let depth = 0;
  for (; k < code.length; k++) {
    if (OPEN.includes(code[k])) depth++;
    else if (CLOSE.includes(code[k])) {
      depth--;
      if (depth === 0) return k;
    }
  }
  return code.length;
}

function arms(body) {
  const out = [];
  let k = 0;
  while (k < body.length) {
    while (k < body.length && /[\s,]/.test(body[k])) k++;
    if (k >= body.length) break;
    const start = k;
    while (k < body.length && !(body[k] === '=' && body[k + 1] === '>')) {
      k = OPEN.includes(body[k]) ? closing(body, k) + 1 : k + 1;
    }
    out.push({ at: start, pattern: body.slice(start, k).trim() });
    k += 2;
    while (k < body.length && /\s/.test(body[k])) k++;
    if (body[k] === '{') k = closing(body, k) + 1;
    else while (k < body.length && body[k] !== ',') k = OPEN.includes(body[k]) ? closing(body, k) + 1 : k + 1;
  }
  return out;
}

export function check(path, { code }) {
  const found = [];
  for (const m of code.matchAll(/\bmatch\b/g)) {
    let open = m.index + 5;
    while (open < code.length && code[open] !== '{') open = '(['.includes(code[open]) ? closing(code, open) + 1 : open + 1;
    const end = closing(code, open);
    const all = arms(code.slice(open + 1, end));
    if (!all.some((a) => KINDS.test(a.pattern))) continue;
    for (const a of all) {
      if (CATCH_ALL.test(a.pattern)) {
        found.push({ line: lineOf(code, open + 1 + a.at), message: `“${a.pattern} =>” catches every other anchor kind; name each kind` });
      }
    }
  }
  return found;
}

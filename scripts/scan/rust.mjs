// Comments and strings are blanked, not removed, so a word in a message is never taken for code and every finding
// still points at the right line. Test code is cut away because tests may unwrap and read loose JSON.

export function readRust(text) {
  const out = text.split('');
  const comments = [];
  let line = 1;
  let i = 0;
  const blank = (from, to) => {
    for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' ';
  };
  const lineAt = (k) => text.slice(0, k).split('\n').length;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '/' && next === '/') {
      const end = text.indexOf('\n', i) === -1 ? text.length : text.indexOf('\n', i);
      comments.push({ line: lineAt(i), text: text.slice(i, end) });
      blank(i, end);
      i = end;
    } else if (c === '/' && next === '*') {
      let depth = 1;
      let k = i + 2;
      while (k < text.length && depth > 0) {
        if (text[k] === '/' && text[k + 1] === '*') { depth++; k += 2; } else if (text[k] === '*' && text[k + 1] === '/') { depth--; k += 2; } else k++;
      }
      const start = lineAt(i);
      text.slice(i, k).split('\n').forEach((t, n) => comments.push({ line: start + n, text: t }));
      blank(i, k);
      i = k;
    } else if ((c === 'r' || (c === 'b' && next === 'r')) && /^b?r#*"/.test(text.slice(i, i + 40)) && !/[\w]/.test(text[i - 1] ?? '')) {
      const head = text.slice(i).match(/^b?r(#*)"/);
      const close = '"' + head[1];
      const end = text.indexOf(close, i + head[0].length);
      const k = end === -1 ? text.length : end + close.length;
      blank(i + head[0].length, k - close.length);
      i = k;
    } else if (c === '"') {
      let k = i + 1;
      while (k < text.length && text[k] !== '"') k += text[k] === '\\' ? 2 : 1;
      blank(i + 1, k);
      i = k + 1;
    } else if (c === "'") {
      // A char literal ('x', '\n', '\u{2013}') or a lifetime ('a, 'static): only a literal has a closing quote.
      const literal = text.slice(i).match(/^'(\\u\{[0-9a-fA-F]+\}|\\.|[^\\'\n])'/u);
      if (literal) { blank(i + 1, i + literal[0].length - 1); i += literal[0].length; } else i++;
    } else i++;
  }
  const { code, testLines } = withoutTests(out.join(''));
  return { code, comments, lines: text.split('\n'), testLines };
}

function withoutTests(code) {
  const out = code.split('');
  let testLines = 0;
  for (const m of code.matchAll(/#\[cfg\(test\)\]/g)) {
    let k = m.index;
    while (k < code.length && code[k] !== '{' && code[k] !== ';') k++;
    if (code[k] === '{') {
      let depth = 0;
      do {
        if (code[k] === '{') depth++;
        if (code[k] === '}') depth--;
        k++;
      } while (k < code.length && depth > 0);
    }
    for (let j = m.index; j < k; j++) if (out[j] !== '\n') out[j] = ' ';
    testLines += code.slice(m.index, k).split('\n').length;
  }
  return { code: out.join(''), testLines };
}

export function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

// lib.rs belongs to no module: it only declares them.
export function moduleOf(path) {
  const p = path.replace(/\\/g, '/');
  if (p === 'lib.rs') return null;
  return p.includes('/') ? p.split('/')[0] : p.replace(/\.rs$/, '');
}

export function isTestFile(path) {
  return /(^|\/)tests(\.rs$|\/)/.test(path.replace(/\\/g, '/'));
}

// Checks GLOSSARY.md keeps the format its header sets, so no builder has to remember it. Each entry (a ### heading
// above the "Named states" section) has its fields in this order, each at most once: *Avoid:*, *In code:*, *From:*,
// *See:*, *Decided:*. *Decided:* is there, so nothing can follow it. Headings run A to Z under the right letter. A web
// address is written as a [name](address) link; one to another site goes only inside *From:* or *See:*. Fails naming the entry.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FIELDS = ['Avoid', 'In code', 'From', 'See', 'Decided'];
// A link to another site; this project's own issues and pages may be linked anywhere.
const OUTSIDE = /\]\(https?:\/\/(?!github\.com\/bradyg7\/wordbench\b)/;
const FIELD = /\*(Avoid|In code|From|See|Decided):\*/g;

/** Every format problem in the glossary text, as "Heading: problem". */
export function glossaryProblems(text) {
  const body = text.split(/^## Named states\s*$/m)[0];
  const problems = [];
  let letter = null;
  let last = null;
  for (const part of body.split(/^(?=##+ )/m)) {
    const letterHead = part.match(/^## (\S+)/);
    if (letterHead) { letter = letterHead[1]; last = null; continue; }
    const head = part.match(/^### (.+)/);
    if (!head) continue;
    const name = head[1].trim();
    const sortName = name.replace(/`/g, "");
    const say = (problem) => problems.push(`${name}: ${problem}`);
    if (letter && sortName[0].toUpperCase() !== letter) say(`sits under "${letter}"`);
    if (last && sortName.localeCompare(last.replace(/`/g, ""), 'en', { sensitivity: 'base' }) < 0) say(`comes after "${last}" (A to Z)`);
    last = name;
    const entry = part.slice(head[0].length).replace(/\s+/g, ' ').trim();
    const found = [...entry.matchAll(FIELD)];
    const order = found.map((m) => FIELDS.indexOf(m[1]));
    found.forEach((m, i) => {
      if (i > 0 && order[i] <= order[i - 1]) say(`*${m[1]}:* comes after *${found[i - 1][1]}:*; the order is ${FIELDS.join(', ')}`);
    });
    const decided = found.find((m) => m[1] === 'Decided');
    if (!decided) say('has no *Decided:*');
    // Web addresses: written as links, and only inside From or See.
    const bare = entry.replace(/\]\(https?:\/\/[^)]*\)/g, '](link)');
    if (/https?:\/\//.test(bare)) say('has a web address not written as [name](address)');
    found.forEach((m, i) => {
      const end = i + 1 < found.length ? found[i + 1].index : entry.length;
      if (!['From', 'See'].includes(m[1]) && OUTSIDE.test(entry.slice(m.index, end))) say(`links another site in *${m[1]}:*`);
    });
    const meaning = entry.slice(0, found.length ? found[0].index : entry.length);
    if (OUTSIDE.test(meaning)) say('links another site in its meaning; put it in *From:* or *See:*');
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = fileURLToPath(new URL('../../GLOSSARY.md', import.meta.url));
  const problems = glossaryProblems(readFileSync(file, 'utf8'));
  for (const p of problems) console.log(p);
  if (problems.length) {
    console.log(`${problems.length} glossary entr(ies) break the format written at the top of GLOSSARY.md.`);
    process.exit(1);
  }
  console.log('Every glossary entry keeps the format.');
}

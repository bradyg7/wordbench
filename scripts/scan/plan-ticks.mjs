import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const UNREVIEWED = [
  'Write the new loop into `how-work-is-done.md`',
  'Make this the one plan: the turnaround is marked replaced',
  '**Pre-commit check.**',
  '**Depth, not lines.**',
  '**Tests use the public surface only.**',
  '**Wired, or it is not done.**',
  '**Stricter clippy.**',
  '**Agents load wherever a session starts.**',
  '**Sort the turnaround\'s leftovers**',
  '**Count from the real `main`.**',
  'A hashed backup of the real study folder',
];

const REVIEWED = /reviewed:\s*(?:https?:\/\/\S+|[0-9a-f]{7,40}\b)/;

function tickedItems(text) {
  const items = [];
  let current = null;
  for (const line of text.split('\n')) {
    const tick = line.match(/^- \[x\] (.*)$/i);
    if (tick) {
      current = { head: tick[1], body: line };
      items.push(current);
    } else if (current && /^\s+\S/.test(line)) {
      current.body += `\n${line}`;
    } else {
      current = null;
    }
  }
  return items;
}

export function planTickProblems(text, unreviewed) {
  const items = tickedItems(text);
  const problems = [];
  for (const item of items) {
    const listed = unreviewed.some((start) => item.head.startsWith(start));
    if (!listed && !REVIEWED.test(item.body)) {
      problems.push(`ticked without "reviewed: <sha or URL>": ${item.head.slice(0, 70)}`);
    }
  }
  for (const start of unreviewed) {
    const item = items.find((i) => i.head.startsWith(start));
    if (!item) problems.push(`UNREVIEWED entry is not a ticked line any more, remove it: ${start}`);
    else if (REVIEWED.test(item.body)) problems.push(`UNREVIEWED entry is now reviewed, remove it: ${start}`);
  }
  return problems;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const file = fileURLToPath(new URL('../../docs/rebuild-plan.md', import.meta.url));
  const problems = planTickProblems(readFileSync(file, 'utf8'), UNREVIEWED);
  for (const p of problems) console.log(p);
  if (problems.length) {
    console.log('Every ticked line in docs/rebuild-plan.md carries "reviewed:" and a commit sha or URL; UNREVIEWED may only shrink.');
    process.exit(1);
  }
  console.log('Every ticked plan line is reviewed or on the shrinking list.');
}

// A comment about history (an issue, a ticket, a date, an archived plan) goes stale while the code moves on; git and
// GitHub keep history where it stays true.
export const about = {
  name: 'core-no-history',
  rule: 'No issue numbers, ticket or design-sheet names, dates or archive paths in comments.',
};

const HISTORY = [
  [/#\d+\b/, 'an issue number'],
  [/\bissues?\s+\d+/i, 'an issue number'],
  [/\b(ticket|phase|retro|round)\s+[A-Z]?\d+/i, 'a ticket or phase'],
  [/\b(?:R|W|S|U|Q|NB|MK|TG|TH|RP|UP)-?\d+(?:\.\d+)?\b/, 'a ticket or design-sheet name'],
  [/\b20\d\d-\d\d-\d\d\b/, 'a date'],
  [/docs\/archive|\barchived?\b/i, 'an archived document'],
];

export function check(path, { comments }) {
  const found = [];
  for (const { line, text } of comments) {
    for (const [pattern, what] of HISTORY) {
      const m = text.match(pattern);
      if (m) found.push({ line, message: `comment holds ${what} (“${m[0]}”); history belongs in git and GitHub` });
    }
  }
  return found;
}

// Every reference work opens its file through database, which alone holds the read-only opening, so no module can
// open one writable or hand its connection to a module that is not a reference work.
import { lineOf, moduleOf } from './rust.mjs';

export const about = {
  name: 'core-database',
  rule: 'Only database opens a database, read-only; only reference works (bible) use it, and none lends its connection.',
};

const REFERENCE_WORKS = ['bible'];

export function check(path, { code }) {
  const module = moduleOf(path);
  const at = (m, message) => ({ line: lineOf(code, m.index), message });
  const found = [];
  if (module !== 'database' && !REFERENCE_WORKS.includes(module)) {
    for (const m of code.matchAll(/\brusqlite\b|\bConnection::\w|\bdatabase::|\bDatabase\b/g)) {
      found.push(at(m, 'uses a database; only reference works do, through database'));
    }
    return found;
  }
  for (const m of code.matchAll(/\bConnection::(open\w*)\s*\(/g)) {
    if (module !== 'database') found.push(at(m, 'opens a database itself; open it with database::Database::open'));
    else if (m[1] !== 'open_with_flags') found.push(at(m, 'opens a database writable; use open_with_flags with SQLITE_OPEN_READ_ONLY'));
    else {
      const call = code.slice(m.index, code.indexOf(';', m.index));
      if (!/READ_ONLY/.test(call)) found.push(at(m, 'opens a database without SQLITE_OPEN_READ_ONLY in the call'));
      if (/READ_WRITE|OPEN_CREATE/.test(call)) found.push(at(m, 'opens a database with a flag that lets it be written'));
    }
  }
  if (module !== 'database') {
    for (const m of code.matchAll(/\bpub(\([^)]*\))?\s+(fn\s+\w+\s*\([^)]*\)\s*->\s*&?\s*(rusqlite::)?Connection|\w+\s*:\s*(rusqlite::)?(Connection|Database))\b/g)) {
      found.push(at(m, 'lends its database to other modules; answer with its own types instead'));
    }
  }
  return found;
}

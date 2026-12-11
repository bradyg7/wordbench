// Only bible opens the Bible's databases, and only read-only, so nothing in the app can change the Bible text.
import { lineOf, moduleOf } from './rust.mjs';

export const about = {
  name: 'core-database',
  rule: 'Only the bible module opens a database, and only with the read-only flag.',
};

export function check(path, { code }) {
  if (moduleOf(path) !== 'bible') {
    return [...code.matchAll(/\brusqlite\b|\bConnection::\w/g)].map((m) => ({
      line: lineOf(code, m.index),
      message: 'opens or uses a database; only bible does, read-only',
    }));
  }
  const found = [];
  for (const m of code.matchAll(/\bConnection::(open|open_in_memory)\s*\(/g)) {
    found.push({ line: lineOf(code, m.index), message: 'opens a database writable; use open_with_flags with SQLITE_OPEN_READ_ONLY' });
  }
  for (const m of code.matchAll(/\bConnection::open_with_flags\s*\(/g)) {
    const call = code.slice(m.index, code.indexOf(';', m.index));
    if (!/READ_ONLY/.test(call)) found.push({ line: lineOf(code, m.index), message: 'opens a database without SQLITE_OPEN_READ_ONLY in the call' });
    if (/READ_WRITE|OPEN_CREATE/.test(call)) found.push({ line: lineOf(code, m.index), message: 'opens a database with a flag that lets it be written' });
  }
  return found;
}

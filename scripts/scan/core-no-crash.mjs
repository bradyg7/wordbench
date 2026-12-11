// No code in the core can stop the app: what goes wrong comes back as a message for the person instead.
import { isTestFile, lineOf } from './rust.mjs';

export const about = {
  name: 'core-no-crash',
  rule: 'No unwrap(), expect(), panic!, unreachable!, todo! or unimplemented! outside tests.',
};

export function check(path, { code }) {
  if (isTestFile(path)) return [];
  return [...code.matchAll(/\.(unwrap|expect|unwrap_err|expect_err)\s*\(|\b(panic|unreachable|todo|unimplemented)!/g)].map((m) => ({
    line: lineOf(code, m.index),
    message: `${m[1] ?? m[2] + '!'} can stop the app; return an Error the person can read instead`,
  }));
}

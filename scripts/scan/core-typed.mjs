// Records are named types, so the compiler finds a misspelled field. Loose JSON is made only at the edges (wb and the
// window), never passed around inside the core.
import { isTestFile, lineOf } from './rust.mjs';

export const about = {
  name: 'core-typed',
  rule: 'No loose JSON (serde_json Value or Map, json!) in the core outside tests; records are named types.',
};

export function check(path, { code }) {
  if (isTestFile(path)) return [];
  return [...code.matchAll(/\bserde_json::(Value|Map)\b|\bjson!\s*[({[]|\buse\s+serde_json::\{?[^;]*\b(Value|Map)\b/g)].map((m) => ({
    line: lineOf(code, m.index),
    message: 'loose JSON; give the record a named type',
  }));
}

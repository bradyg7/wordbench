// Only study_folder touches the disk, so the rules that keep the person's writing safe (atomic writes, the trash, the
// refusal of the real study folder in tests) are kept in one module instead of in every module that saves something.
import { lineOf, moduleOf } from './rust.mjs';

export const about = {
  name: 'core-disk',
  rule: 'Only the study_folder module reads or writes files.',
};

export function check(path, { code }) {
  if (moduleOf(path) === 'study_folder') return [];
  return [...code.matchAll(/\bstd::fs\b|(?<![\w:])fs::\w|\bFile::\w|\bOpenOptions\b/g)].map((m) => ({
    line: lineOf(code, m.index),
    message: 'touches the disk; only study_folder reads and writes files',
  }));
}

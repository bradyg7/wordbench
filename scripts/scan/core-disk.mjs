// Only study_folder touches the disk, so the rules that keep the person's writing safe (atomic writes, the trash, the
// refusal of the real study folder in tests) are kept in one module instead of in every module that saves something.
// database may read its file's size and time, which a signature needs and which cannot change the file.
import { lineOf, moduleOf } from './rust.mjs';

export const about = {
  name: 'core-disk',
  rule: 'Only the study_folder module reads or writes files; database may only read a file\'s size and time.',
};

export function check(path, { code }) {
  const module = moduleOf(path);
  if (module === 'study_folder') return [];
  return [...code.matchAll(/\bstd::fs(::\w+)?|(?<![\w:])fs::\w+|\bFile::\w|\bOpenOptions\b/g)]
    .filter((m) => !(module === 'database' && /^(std::)?fs::metadata$/.test(m[0])))
    .map((m) => ({
      line: lineOf(code, m.index),
      message: 'touches the disk; only study_folder reads and writes files',
    }));
}

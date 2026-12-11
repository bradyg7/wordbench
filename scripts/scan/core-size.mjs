// A file stays small enough to read whole. A module that needs more is a folder of files, each with one part of the job.
import { isTestFile } from './rust.mjs';

export const LIMIT = 600;

export const about = {
  name: 'core-size',
  rule: `A file holds at most ${LIMIT} lines, not counting its tests.`,
};

export function check(path, { lines, testLines }) {
  if (isTestFile(path)) return [];
  const size = lines.length - testLines;
  return size > LIMIT ? [{ line: 1, message: `${size} lines (the limit is ${LIMIT}); split the job into files of a folder module` }] : [];
}

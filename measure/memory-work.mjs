import os from 'node:os';
import path from 'node:path';

export function checkWork(work, tmp = os.tmpdir()) {
  const inside = path.relative(path.resolve(tmp), path.resolve(work));
  if (!inside || inside.startsWith('..') || path.isAbsolute(inside)) {
    throw new Error(`WB_MEASURE_WORK is ${work}, which is not inside ${tmp}: nothing was deleted.`);
  }
  return path.resolve(work);
}

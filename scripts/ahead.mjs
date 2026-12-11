import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8' });

export function aheadBehind(cwd) {
  git(cwd, ['fetch', 'origin', 'main']);
  const [ahead, behind] = git(cwd, ['rev-list', '--left-right', '--count', 'HEAD...origin/main']).trim().split(/\s+/).map(Number);
  return { ahead, behind };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { ahead, behind } = aheadBehind(process.cwd());
  console.log(`${ahead} ahead of origin/main, ${behind} behind`);
}

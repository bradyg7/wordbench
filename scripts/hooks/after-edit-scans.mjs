// The agent learns of a broken rule the moment it edits, while the change is still in its mind, instead of at CI.
// CI runs the same scans, so skipping this hook still cannot merge. A new scan in scripts/scan is added to SCANS here.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SCANS = [
  { watches: (file) => file === 'GLOSSARY.md', script: 'scripts/scan/glossary-format.mjs' },
  { watches: (file) => !file.startsWith('..') && /\.(m?js|cjs|ts|tsx|css|rs|ps1|psm1|sh)$/.test(file), script: 'scripts/scan/new-comments.mjs', args: (file) => ['--file', file] },
  { watches: (file) => (file.startsWith('crates/wb-core-next/src/') || file.startsWith('crates/wb-cli-next/src/') || file.startsWith('crates/wb-cli-next/tests/') || file.startsWith('crates/wb-cli/src/') || file.startsWith('app/src-tauri/src/')) && file.endsWith('.rs'), script: 'scripts/scan/core.mjs' },
];

export function scansFor(file) {
  const path = file.replace(/\\/g, '/');
  return SCANS.filter((scan) => scan.watches(path));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const edited = input?.tool_input?.file_path;
  if (typeof edited !== 'string') process.exit(0);
  const failures = [];
  const file = relative(root, resolve(edited)).replace(/\\/g, '/');
  for (const scan of scansFor(file)) {
    try {
      execFileSync(process.execPath, [resolve(root, scan.script), ...(scan.args?.(file) ?? [])], { cwd: root, encoding: 'utf8', stdio: 'pipe' });
    } catch (error) {
      failures.push(`${scan.script} failed:\n${error.stdout ?? ''}${error.stderr ?? ''}`);
    }
  }
  if (failures.length) {
    process.stderr.write(failures.join('\n') + 'Fix these before going on.\n');
    process.exit(2);
  }
}

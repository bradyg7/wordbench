// A PostToolUse hook for Edit and Write: after an agent changes a file, runs every code scan that watches that file and,
// if one fails, hands its findings back to the agent (exit code 2) so the agent fixes them before going on. The same
// scans run in CI as required checks, so a skipped hook still cannot merge. Add a scan here when you add one to
// scripts/scan.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Each scan: the files it watches (repo-relative, forward slashes) and the script that checks them. */
export const SCANS = [{ watches: (file) => file === 'GLOSSARY.md', script: 'scripts/scan/glossary-format.mjs' }];

/** The scans that watch the given repo-relative file. */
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
  for (const scan of scansFor(relative(root, resolve(edited)))) {
    try {
      execFileSync(process.execPath, [resolve(root, scan.script)], { encoding: 'utf8', stdio: 'pipe' });
    } catch (error) {
      failures.push(`${scan.script} failed:\n${error.stdout ?? ''}${error.stderr ?? ''}`);
    }
  }
  if (failures.length) {
    process.stderr.write(failures.join('\n') + 'Fix these before going on.\n');
    process.exit(2);
  }
}

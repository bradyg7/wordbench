// The weekly flake job's summary (design/features/codebase/ci-failures.md, Q2): reads Playwright's JSON report of a run
// made with `--repeat-each=N --retries=0` and prints Markdown listing each test that failed as "failed K of N" (K = the
// repeats of that test that failed, N = the repeats that ran, in that project), most failures first, or "no failures".
// The job appends it to $GITHUB_STEP_SUMMARY and uploads it.
//
//   node scripts/flake-summary.mjs weekly-report/report.json [--title "text"]
//
// Plain Node, no dependencies. It always exits 0 because the weekly job blocks nothing: a missing or unreadable report
// is said in the output instead. Each repeat is its own entry in the report.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// `flaky` (failed, then passed on a retry) cannot happen with --retries=0; it counts as a failure in case a retry is
// ever switched on, because a hidden failure is what this job looks for. A timed out test has status `unexpected`.
const FAILED = new Set(['unexpected', 'flaky']);

// every test entry of a report, with the name that identifies it across repeats
export function collect(report) {
  const out = [];
  const walk = (suite, names) => {
    // a file's top suite is titled with the file name, which `file:line` already says
    const here = suite.title && suite.title !== suite.file ? [...names, suite.title] : names;
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        out.push({
          project: t.projectName,
          name: [...here, spec.title].join(' > '),
          where: `${spec.file ?? suite.file}:${spec.line}`,
          status: t.status,
          // a global timeout stops the run: what was still going or waiting ends `interrupted`
          interrupted: t.results?.at(-1)?.status === 'interrupted',
          // a repeat still queued when the global timeout fires is reported `skipped` with no result at all, unlike a
          // test.skip(), which has one; it must be told apart or a cut-short run would quietly show smaller Ns
          neverStarted: t.status === 'skipped' && (t.results ?? []).length === 0,
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, here);
  };
  for (const s of report.suites ?? []) walk(s, []);
  return out;
}

// { project: { tests: number of tests, interrupted: repeats cut short, failures: [{ name, where, failed, of }] } }
export function summarize(report) {
  const perProject = new Map();
  const perTest = new Map();
  for (const e of collect(report)) {
    const p = perProject.get(e.project) ?? { tests: new Set(), interrupted: 0, neverStarted: 0 };
    perProject.set(e.project, p);
    if (e.neverStarted) { p.neverStarted += 1; continue; }
    // an interrupted repeat did not finish, so it is neither a pass nor a failure and is left out of N; checked before
    // `skipped`, the status Playwright may give the whole entry
    if (e.interrupted) { p.interrupted += 1; continue; }
    if (e.status === 'skipped') continue;
    p.tests.add(`${e.where} ${e.name}`);
    const key = `${e.project}\u0000${e.where}\u0000${e.name}`;
    const t = perTest.get(key) ?? { project: e.project, name: e.name, where: e.where, failed: 0, of: 0 };
    t.of += 1;
    if (FAILED.has(e.status)) t.failed += 1;
    perTest.set(key, t);
  }
  const result = {};
  for (const [project, p] of [...perProject].sort(([a], [b]) => a.localeCompare(b))) {
    const failures = [...perTest.values()]
      .filter((t) => t.project === project && t.failed > 0)
      .sort((a, b) => b.failed - a.failed || a.where.localeCompare(b.where) || a.name.localeCompare(b.name));
    result[project] = { tests: p.tests.size, interrupted: p.interrupted, neverStarted: p.neverStarted, failures };
  }
  return result;
}

const cell = (s) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');

export function render(path, title, read = (f) => JSON.parse(readFileSync(f, 'utf8'))) {
  const lines = [`## ${title}`, ''];
  let report;
  try {
    report = read(path);
  } catch (e) {
    const why = e.code === 'ENOENT' ? 'file missing' : `unreadable: ${e.message}`;
    lines.push(`**No report (${why}). The run did not finish, so nothing can be said about its tests.**`, '');
    return lines.join('\n');
  }
  const byProject = summarize(report);
  for (const [project, { tests, interrupted, neverStarted, failures }] of Object.entries(byProject)) {
    lines.push(`### ${project}`, '');
    if (failures.length === 0) {
      lines.push(`no failures (${tests} ${tests === 1 ? 'test' : 'tests'})`, '');
    } else {
      lines.push(`${failures.length} of ${tests} tests failed at least once.`, '', '| Result | Test |', '|---|---|');
      for (const f of failures) lines.push(`| failed ${f.failed} of ${f.of} | ${cell(f.name)} (\`${cell(f.where)}\`) |`);
      lines.push('');
    }
    if (interrupted > 0) lines.push(`${interrupted} repeat(s) were interrupted when the run hit its time limit; they are in neither K nor N.`, '');
    if (neverStarted > 0) lines.push(`**${neverStarted} repeat(s) never started: the run hit its time limit first. The Ns above are short of the full count.**`, '');
  }
  if (Object.keys(byProject).length === 0) lines.push('**The report holds no test that ran.**', '');
  if ((report.errors ?? []).length > 0) {
    lines.push(`The run also reported ${report.errors.length} error(s) outside any test (a set-up or config problem); see the log.`, '');
  }
  return lines.join('\n');
}

function main(argv) {
  const i = argv.indexOf('--title');
  const title = i >= 0 ? argv[i + 1] : 'Weekly flake run';
  const file = argv.find((a, j) => !a.startsWith('--') && (i < 0 || j !== i + 1));
  process.stdout.write(render(file, title) + '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main(process.argv.slice(2));

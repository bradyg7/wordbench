// The weekly flake job's summary (design/features/codebase/ci-failures.md, Q2): reads Playwright's JSON report of a
// run made with `--repeat-each=N --retries=0` and prints Markdown that lists each test that failed, with "failed K of
// N" (K = the repeats of that test that failed, N = the repeats that ran, in that project), most failures first, or
// "no failures". The job appends the output to $GITHUB_STEP_SUMMARY and uploads it.
//
//   node scripts/flake-summary.mjs weekly-report/report.json [more.json ...] [--title "text"]
//
// Plain Node, no dependencies. It always exits 0: the weekly job never blocks anything, and a missing or unreadable
// report is said in the output rather than raised. Each repeat is its own entry in the report (Playwright's
// `status`: expected, unexpected, flaky or skipped); `flaky` means a failed attempt was retried and passed, which
// counts as a failure here because the job runs with no retries and a hidden failure is what it looks for.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FAILED = new Set(['unexpected', 'flaky']);

// every test entry of a report, with the name that identifies it across repeats
export function collect(report) {
  const out = [];
  const walk = (suite, names) => {
    // the top suite of each file is titled with the file name, which `file:line` already says
    const here = suite.title && suite.title !== suite.file ? [...names, suite.title] : names;
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        out.push({
          project: t.projectName,
          name: [...here, spec.title].join(' > '),
          where: `${spec.file ?? suite.file}:${spec.line}`,
          status: t.status,
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, here);
  };
  for (const s of report.suites ?? []) walk(s, []);
  return out;
}

// { project: { tests: n, runs: [..], failures: [{ name, where, failed, of }] } }
export function summarize(report) {
  const projects = new Map();
  const perTest = new Map();
  for (const e of collect(report)) {
    if (e.status === 'skipped') continue;
    const p = projects.get(e.project) ?? { tests: new Set() };
    p.tests.add(`${e.where} ${e.name}`);
    projects.set(e.project, p);
    const key = `${e.project}\u0000${e.where}\u0000${e.name}`;
    const t = perTest.get(key) ?? { project: e.project, name: e.name, where: e.where, failed: 0, of: 0 };
    t.of += 1;
    if (FAILED.has(e.status)) t.failed += 1;
    perTest.set(key, t);
  }
  const result = {};
  for (const [project, p] of [...projects].sort(([a], [b]) => a.localeCompare(b))) {
    const failures = [...perTest.values()]
      .filter((t) => t.project === project && t.failed > 0)
      .sort((a, b) => b.failed - a.failed || a.where.localeCompare(b.where) || a.name.localeCompare(b.name));
    result[project] = { tests: p.tests.size, failures };
  }
  return result;
}

const cell = (s) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');

export function render(reports, title) {
  const lines = [`## ${title}`, ''];
  let any = false;
  for (const { label, report, problem } of reports) {
    if (problem) {
      lines.push(`**${label}: no report (${problem}). The run did not finish, so nothing can be said about its tests.**`, '');
      any = true;
      continue;
    }
    const byProject = summarize(report);
    for (const [project, { tests, failures }] of Object.entries(byProject)) {
      any = true;
      lines.push(`### ${project}`, '');
      if (failures.length === 0) {
        lines.push(`no failures (${tests} tests)`, '');
      } else {
        lines.push(`${failures.length} of ${tests} tests failed at least once.`, '', '| Result | Test |', '|---|---|');
        for (const f of failures) lines.push(`| failed ${f.failed} of ${f.of} | ${cell(f.name)} (\`${cell(f.where)}\`) |`);
        lines.push('');
      }
    }
    if (Object.keys(byProject).length === 0) {
      lines.push(`**${label}: the report holds no test that ran.**`, '');
      any = true;
    }
    if ((report.errors ?? []).length > 0) {
      lines.push(`The run also reported ${report.errors.length} error(s) outside any test (a setup or config problem); see the log.`, '');
    }
  }
  if (!any) lines.push('no report given', '');
  return lines.join('\n');
}

function main(argv) {
  const files = [];
  let title = 'Weekly flake run';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--title') title = argv[++i] ?? title;
    else files.push(argv[i]);
  }
  const reports = files.map((f) => {
    try {
      return { label: f, report: JSON.parse(readFileSync(f, 'utf8')) };
    } catch (e) {
      return { label: f, problem: e.code === 'ENOENT' ? 'file missing' : `unreadable: ${e.message}` };
    }
  });
  process.stdout.write(render(reports, title) + '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main(process.argv.slice(2));

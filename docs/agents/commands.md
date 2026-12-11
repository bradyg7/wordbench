# Commands, ports and releases

Read this before running the app, the UI tests, the real-app scripts, or making a release. Builders run only the tests
they are writing and the quick checks; CI runs the full suites ([CODING_STANDARDS.md](../../CODING_STANDARDS.md)).
While Actions minutes are out, `powershell -ExecutionPolicy Bypass -File scripts\ci-local.ps1` runs CI's steps here
instead (the person, 2026-11-24); it is the only way the full suite runs on this PC.

```
cargo build                                  # the workspace
cargo run -p wb-cli -- text "Num 25:11"      # verbatim scripture
cargo test -p wb-core <name>                 # one Rust test (the whole workspace runs in CI)
npm install && npm run tauri dev             # the app (from the repo root)
npm run package                              # the buyer's ZIP (BUYER-README.md ships as README.md); npm run check:package checks it
npx playwright test <spec> -g "<title>"      # one UI test in Playwright's WebKit (the whole suite runs in CI)
npx stryker run --mutate <file>              # mutation testing: which changes to the file no unit test catches ([Survived])
node scripts/proven-by.mjs                   # quick: every "proven by" name in a design folder is a test; no-import-listeners.mjs: no shell module listens to the document or window when it loads (each has an npm run test:... for its own test)
npm run shots                                # on purpose only: re-takes the committed screenshots; `-- --desk` adds the real-app desk scripts (release build, instance lock); tests save pictures to test-results/shots
node measure/desk.mjs                        # the desktop checked in the real app (its own instance and scratch copy)
npm run measure                              # the speed budgets (after npx tauri build --no-bundle)
python scripts/build-dictionary.py           # Webster's 1913 into dictionary.db (wb word-define, the card's Definitions); once per computer
powershell -File scripts\backup-study.ps1   # a hashed copy of the real study folder (reads it only), before the app uses it
powershell -File scripts\install-app.ps1    # the release build into %LOCALAPPDATA%\bible-workbench-rs\app (refuses while it is open)
npm install                                  # sets core.hooksPath to scripts/git-hooks (its prepare script), so every commit runs the scans, and clippy and the tests of the crates it changes
npm run ahead                                # fetches origin/main and prints how many commits this branch is ahead of and behind it, counted by git; use it before comparing a branch with main
```

Preserve established `wb` command contracts unless the change calls for a deliberate improvement. The comparisons with
the Python app (`scripts/commands-cases.mjs`, `tests/golden/cases.json`) are history: run them only to learn how something used to behave, never as a test this app
must pass.

## How CI chooses what to run

A pull request runs only the suites for the files it changes (`.github/workflows/ci.yml`, the `changes` job). Changes
under `crates/` or `app/src-tauri/`, or to `Cargo.toml`, run the Rust tests, clippy and the `wb` tests; changes under `ui/` run the browser
tests (Edge's `chromium-editor` and WebKit's `webkit-desktop`). Any other changed file (the CI files, the Playwright
configs, `package.json`, the lock files, `scripts/`, `datasets/`, a new folder) runs both, so nothing is silently
untested; `docs/releases/` counts as Rust, because `wb-core`'s build reads it. A change to only docs, design, Markdown
or the site runs nothing. If the file-choosing job itself fails, everything runs. Main and manual runs
(`workflow_dispatch`) run every suite. The phone tests (`webkit-phone`) run nowhere while the desktop comes first
(the person, 2026-12-07; [desktop first](how-work-is-done.md#tickets)): `playwright.config.ts` defines that project only when `WB_PHONE=1`, which nothing sets, so no ticket, CI run or script reaches phone widths. A test tagged `@flaky` is a known flake: it runs in a
last step of its own that is reported and never blocks a merge, and every blocking step skips it
(`--grep-invert @flaky`). Tag a test with `test('name', { tag: '@flaky' }, ...)` and give it a parking-lot row; take
the tag off only when the test is fixed and passes 20 times in a row under load. Nothing is ever retried until it
passes. `scripts/ci-local.ps1` is the manual full run: it runs every suite (not the phone tests, while the desktop comes first), with the
`@flaky` tests last and not blocking.

**Waiting on a CI run:** start `gh run watch <run-id> --exit-status` with `run_in_background: true`; the harness wakes you
when it ends, and `gh run view <run-id>` gives each job's result. A sleep or polling loop is refused by the no-wait hook
(`scripts/hooks/no-wait.mjs`). The run's id is in `gh run list --branch <branch> --limit 1`.

**The weekly flake job** (`.github/workflows/weekly-flakes.yml`, `ci-failures.md` Q2) is not part of any pull request or
push and blocks nothing. It runs Sundays at 05:17 UTC (a schedule starts only from the default branch), and by hand with
`gh workflow run weekly-flakes.yml` (`-f n=10` to repeat each test 10 times; 3 if left out; `--ref <branch>` runs a
branch's copy). It runs the whole browser suite N times over with Playwright's `--repeat-each` and no retries, in
`webkit-desktop` and `chromium-editor` (not `webkit-phone`, while the desktop comes first), the `@flaky` tests included, on Windows like `full`, one job per
project. The jobs stay green when tests fail. Read the result on the run's page on GitHub: each project's section of
the summary lists every test that failed as "failed K of N", most failures first, or says "no failures". The same list
(`summary.md`) and the JSON report are in the run's `weekly-flakes-<project>-summary` artifacts, and a trace and
screenshot of each failed repeat in `weekly-flakes-<project>-traces`. A test that fails again and again is fixed or
tagged `@flaky`; one that fails once is only noted. `scripts/ci-local.ps1` has no weekly mode (it would run the suite N
times over on this PC); `node scripts/flake-summary.mjs <report.json>` prints the list for any Playwright JSON report.

## The real app and ports

Every `measure/*.mjs` script that starts the real app first takes a machine-wide lock (`measure/instance.mjs`, a file in
the temp folder) and gets a free debugging port, so runs wait their turn instead of colliding or piling up windows; a
dead run's lock is taken over. A script that starts the real app must call `await acquire('<name>')` before it touches
its work folder.

`npm run dev` (and `npm run tauri dev`) serve the UI on 1420, which Tauri's `devUrl` expects. The Playwright tests never
use that server: they start this clone's own vite on a port picked from the clone's path (1430-1929; `WB_UI_PORT` sets
it by hand) and never reuse a running one. If the port is taken, the run stops with "is already used". A fresh clone
needs `npm install` and `npm run fixtures` before the tests.

## Memory and speed measured

Two levels (rebuild plan, part A). Run both at each play step of the rebuild, before the person plays, and keep the
numbers at or under the record.

```
npx tauri build --no-bundle && cargo build --release -p wb-cli       # the release app and wb the script drives
npm run measure:memory                                               # the steps, three passes, the middle of each number; fails when a step is over measure/memory-record.json by more than 10%
npm run measure:memory -- --write                                    # the three-pass middles become the record: numbers may go down and steps be added; a number that went up is kept at its record and the step named as refused, unless `--raise <step>` (repeatable) names it
npm run measure:memory -- --watch [pid]                              # samples every second while the person plays; Ctrl+C writes the peak to measure/out/memory-watch-peak.json
npm run test:measure                                                 # the compare and sample logic
cargo test -p wb-core-next --test peak_memory                        # the core's peak bytes against crates/wb-core-next/tests/peak-bytes.json (WB_WRITE_PEAKS=1 rewrites it)
```

One run is three passes of the whole step list, each on a fresh copy and a fresh app, and every number kept is the
middle of its three (the median, not an average or the largest); compare and `--write` use those. The window's memory
swings by 100 MB or more between readings, and the middle keeps one odd pass from deciding. A time must also differ
by 50 ms and a memory number by 3 MB before it counts, and a number 10% under the record asks for it to be lowered
without failing the run. The script copies `%TEMP%\bible-workbench-rs\study-scratch` (`scripts/scratch-study.ps1` makes it), adds 176 highlights, 176
underlines and 44 margin notes on Psalm 119 to the copy through `wb`, and runs the release app on it: opened (with load
time), Psalm 119, Strong's tabs at 1, 3, 5, 10, readers at 1 to 5, a concordance search and paging, and the zoom stress
test. Each step records the app process and its WebView2 processes apart (private MB and working set) and its time. The
watch with no pid picks only an app running from this clone's `target` folder, never the installed app (name its pid to
watch that); start the app you watch on the scratch copy. Re-making the scratch copy changes what the baseline measures:
write the record again then.

## CodeGraph

(the person, 2026-11-22: in every session.) `.mcp.json` starts the `codegraph` server and `.claude/settings.json` turns
it on without asking, so every Claude session has `codegraph_explore` for finding code. A clone needs its index once:
`powershell -File scripts\setup-codegraph.ps1` (it keeps `.codegraph/` out of git and syncs an existing index). It reads
code only.

## A release

Bump the version in `Cargo.toml` and `app/src-tauri/tauri.conf.json`, write `docs/releases/<version>.md` (headings:
Moved or removed, New, Changed, Fixed, Your study folder), merge to `main`, and push a tag `v<version>` with the
person's go-ahead; `.github/workflows/release.yml` builds, signs and publishes it to `bradyg7/wordbench-releases`. A tag
is refused unless the full suite passed on that commit, and a smoke run of the built app must pass before anything is
published (the person, 2026-11-23): tag only once CI on `main` is green.

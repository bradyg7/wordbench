# Coding standards

Builders read this before writing code, and reviewers check against it. A rule a machine checks names its check, with
the ticket of the turnaround's step 2 that switches the check on if it is not on yet. A rule nothing checks is a
judgment call, given one short example from this code. Words: [GLOSSARY.md](GLOSSARY.md).

**Sources:** clippy's default lints plus the stricter ones listed below; TypeScript's `strict` mode and
typescript-eslint's `strict-type-checked` set (once it supports TypeScript 7); Matt Pocock's guidance (deep modules, small interfaces, tests through the
public surface, no `any`). A rule is added or changed with the person's go-ahead, usually after a retro.

## Every change

- **No warnings.** A change leaves clippy and `tsc` with nothing to say. *Check: `cargo clippy -- -D warnings` (ticket 3).*
- **Formatted by the formatter.** *Check: `cargo fmt --check` (ticket 3, after one commit that only reformats).*
- **No comments in the rebuilt core** (`crates/wb-core-next` and its scans, tests included): no `//`, `/* */`, `///` or
  `//!`. Whether a comment says why or what is a judgment no scan can make, and a comment goes stale when an idea
  changes. The reasons go into names, tests and error messages, and the rest into the commit. **No new comments
  anywhere else either** (the person, 2026-12-11): in every code file (Rust, JavaScript, TypeScript, CSS, PowerShell,
  shell), a line that is added or rewritten holds no comment. Old comments on untouched lines stay until their code is
  rewritten. *Check: the `core-no-comments` scan in `npm run scan`; the `new-comments` scan
  (`scripts/scan/new-comments.mjs`) right after each edit and at each commit.*
- **No TODO, FIXME or XXX in merged code.** An open thought goes to [the parking lot](docs/turnaround-parked.md).
  *Check: grep in the quick checks.*
- **A checker is switched off only with a reason, written where it is switched off.** In Rust, `#[expect(lint, reason =
  "...")]`, which also fails once the switch is no longer needed; in TypeScript, `// @ts-expect-error <reason>` or
  `// eslint-disable-next-line <rule> -- <reason>`. Never `@ts-ignore`, `@ts-nocheck` or a whole-file switch. Each one is
  also listed in [Checker switches](#checker-switches) below. *Check: clippy's `allow_attributes` and
  `allow_attributes_without_reason` (ticket 3); the ratchet on switches, `node scripts/ratchet.mjs`.*
- **Tests never change committed files.** Pictures go to ignored scratch folders; committed screenshots change only
  through `npm run shots`. *Check: the last step of every CI job that builds or tests runs `scripts/clean-tree.mjs`, which fails and names every tracked file changed or deleted, and every untracked file that is not ignored.*
- **Builders never run a full suite on this PC.** Run the test being written or fixed and the quick checks for the area
  touched; CI runs the rest. *Exception (the person, 2026-11-24): while Actions minutes are out, the full suite may run
  here through `scripts/ci-local.ps1` only, which runs CI's quick and full steps on a scratch study folder.*
- **Never `git commit -a` in these clones.** Tests leave tracked files changed; add files by name.

## The AGENTS.md rules in code

- **Scripture is never typed.** A verse in code, a test or a fixture comes from the database or is generated from it.
  *Check: `node scripts/scripture-check.mjs` (`npm run scripture`, in CI's `full` job with the database; a missing database fails it) finds every run of 6 or more words in a committed file outside `datasets/`, `docs/` and `design/` (those two are scanned with `--everywhere` until their 9 near misses are decided, listed in the turnaround) that is a verse of the database with a word, letter, capital or punctuation off, and names the file:line, the reference and the database's text; `scripts/scripture-check.test.mjs` shows it fails on a verse fetched with `wb text` and altered, and passes on the copy (7 tests). The generated browser fixtures (`ui/public/fixtures`) are ignored by git, so none is committed to compare (ticket 9).*
- **The real study folder is never opened by tests or tools.** wb-core refuses it unless `WB_ALLOW_REAL_STUDY=1` or the
  `installed` feature; nothing in the repo sets either. *Check: the guard's tests in `crates/wb-core/src/store.rs`.*
- **Every core action has a `wb` command**, and every `wb` command is run the window's way in
  `crates/wb-cli/tests/lent.rs` or excluded there with a reason. *Check: `lent.rs` (ticket 6: a command that is neither run nor listed in its `EXCLUDED` fails, named) and `crates/wb-cli/tests/window_commands.rs` (ticket 9: a `wb([...])` word in `ui/src` that is not in the table fails, naming the file:line; a first word with subcommands must be followed by one; a `wb(...)` it cannot read is pinned per file and a new one fails, named; a `#[tauri::command]` with no `wb` command, no binary command and no reason in its `SHELL` list fails, named).*

## Shape (judgment, after Pocock)

- **Deep modules, small interfaces.** A module does a lot behind a few functions with few arguments. More than about five
  arguments means they belong together in one struct. Example: `accept_read` in
  `crates/wb-core/src/tether/accept.rs` takes one `Pick` (ids, all_named, expect, dry), not four loose arguments.
- **A module is measured by depth, not lines** (the person, 2026-12-11; the 400-line limit is retired). Counted per
  module (a file, or a folder of files): its public pieces, and its borrowed internals (the `pub(crate)` items of other
  modules it uses). Splitting a module into more files does not make it deeper. Both counts may only go down; a rise is
  answered in the review.
  *Check: `core-depth` in `npm run scan` compares both counts with `scripts/scan/core-depth.json` (above fails, below
  fails until the number is lowered). `npm run depth` shows each module's lines (information only), public pieces and
  borrowed internals.*
- **Tests go through the public surface**: the `wb` command, a wb-core function the app calls, or what the person sees
  in the window; not private helpers. A test that breaks when the inside is rearranged, with the behavior unchanged, is
  testing the wrong thing.
- **A test states the design's numbers** (the S4 retro, 2026-12-07). A size, count, limit or name the design folder
  gives is written in the test as a literal (`expect(size.width).toBe(320)`), not imported from the code under test
  (`PICTURE_MAX`): a wrong constant in the code must fail the test, not move it along. *Check: the reviewer flags a
  test that imports a constant from the module it tests and compares against it.*
- **A rule is tested where it lives** (the person, 2026-12-03, `ci-failures.md` Q10). Rules are tested in Rust or in
  small TypeScript functions, with no browser. A browser test is only for a journey on the short named list (to start:
  writing a page without losing words, opening a verse, returning to the reader's place) or to check the screen is wired
  to the logic; each feature's *what must be true* items name which journeys need one. A test leaves with the code it
  tests: the old window's tests go with the old window, not rewritten. *Check: the reviewer flags a browser test that
  checks logic (a rule that belongs in Rust or a small TypeScript function), a browser test for a journey the feature's
  design folder does not name, and a removed feature whose tests are still there.*
- **A new test is stable** (the person, 2026-12-03, `ci-failures.md` Q4; where it runs changed 2026-12-05). It uses no
  forced clicks (`force: true`), fixed sleeps (`waitForTimeout`, a `setTimeout` wait), or route stand-ins that read the
  page. While building, the builder runs a new browser test 3 times in a row on this PC, and the 20 runs in a row are
  not run here. They run once per feature, on GitHub, before the feature's pull request merges: the weekly flake job run
  by hand on the feature's branch, 20 times over, on the feature's new specs. A new test that fails there is fixed, or
  tagged `@flaky` with a parking-lot row. *Check: the reviewer greps the new tests for `force: true`, `waitForTimeout`,
  `setTimeout` and a `page.route` handler that reads the page; any is a finding. At the feature's pull request, the
  reviewer asks for the link to that GitHub run and its "failed K of N" list.*
- **Speed is checked once per feature, not per ticket** (the person, 2026-12-05). A ticket's tests prove what happens
  (and that panes not touched are not redrawn), not how many milliseconds it takes. The timing budgets (`measure/`)
  run once, at the end of the feature, and the person's own try of the running build is the real check of
  "Instant". A ticket's data is never made smaller to pass a timing. *Check: the reviewer flags a ticket that gates on
  a millisecond number, and any change to test data made only to pass a timing.*
- **One word, one thing.** Names in code use the words of [the glossary](GLOSSARY.md); a new word is added there
  first.
- **Messages are for the person.** An error the window shows says what happened and what to do, in plain words, never a
  Rust or JavaScript trace.

## Rust

- **clippy's default lints, plus these stricter ones** (switched on in `[workspace.lints]` in `Cargo.toml`, ticket 3):
  `allow_attributes`, `allow_attributes_without_reason`, `dbg_macro`, `todo`, `unimplemented`,
  `undocumented_unsafe_blocks`. Adding another is a normal edit to this list and to `Cargo.toml` together.
- **No `unwrap()` or `expect()` on anything that comes from the person, the disk or the network** outside tests; return
  an error with a message instead. `unwrap()` is fine where failure is impossible by construction, with a comment saying
  why. *Check: the `unwrap()` ratchet on non-test code, `node scripts/ratchet.mjs`: 436 `unwrap()` and 4 `expect(` today, and the counts only go down.*
- **The Bible database is opened read-only**, through `bible` in wb-core, never another way.

## TypeScript

- **`strict` is on** in `ui/tsconfig.json` and stays on. *Check: `tsc -p ui` in the quick checks.*
- **No `any`.** A value whose shape is not known yet is `unknown` and is checked before use; a value from the app's
  commands gets a type that matches what wb-core returns. There are 278 today, mostly in `panes.ts`, `actions.ts`,
  `notebook.ts` and `listview.ts`; the count only goes down. Example: `perform(a: any, line: string)` in
  `ui/src/actions.ts`. *Check: the `any` ratchet, `node scripts/ratchet.mjs`.*
- **typescript-eslint `strict-type-checked` is not installed yet.** It does not support the TypeScript 7 this repo
  uses, so it waits until it does (the person, 2026-11-23, in [the parking lot](docs/turnaround-parked.md)). Until then
  `strict` `tsc` and the `any` ratchet are the TypeScript checks. When it arrives, it runs with no warnings allowed,
  and its `any` rules (`no-explicit-any`, `no-unsafe-*`) are counted by the `any` ratchet until the count reaches zero.

## Checker switches

Every checker switch in the code, with its reason. A new one adds a row; a removed one deletes its row. The ratchet (`node scripts/ratchet.mjs`) holds this table's count: it counts `#[allow(`, `#[expect(` (also inside `cfg_attr`) in all Rust, and `@ts-*` and `eslint-disable` in every tracked script, and fails on any difference from `scripts/ratchet.json`, up or down. Last updated 2026-12-02 (map issue #69, the Python leftovers): ten, all of one kind (`#[expect(dead_code)]` on `mod common;`), with `leftover_words` added; the other eight found on 2026-11-23 were removed in ticket 3.

| Where | Switch | Reason |
|---|---|---|
| `crates/wb-core/tests/*.rs`, the line before `mod common;` (10 files: `deletion`, `docs_sources`, `doc_plan_baseline`, `layout_shortcuts`, `leftover_words`, `marks_index`, `search_index`, `store_cache`, `study_projection`, `tether`) | `#[expect(dead_code, reason = "...")]` | Shared test helpers in `tests/common/mod.rs`: each test binary uses only some of them. `tests/study.rs` uses all of them, so it has no switch (an `expect` there would fail as unfulfilled). |
| `crates/wb-core-next/tests/peak_memory.rs`, on `unsafe impl GlobalAlloc for Counting` | `#[expect(clippy::undocumented_unsafe_blocks, reason = "...")]` | The test's allocator counts memory and forwards every call unchanged to `System`; the lint asks for a `// SAFETY:` comment, and the new core has no comments. Kept (the person, 2026-12-11). |

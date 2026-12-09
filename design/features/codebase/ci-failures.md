# Ending the CI failures

Part of map issue [#69](https://github.com/bradyg7/wordbench/issues/69)'s fixes ([README](README.md), Q6 as amended).
A decision about how the tests run, not a design the person sees: no prototype, no *what must be true* items.

## Why

On 2026-12-02 and 2026-12-03 every full CI run hit at least one flaky browser test, a different one each time, none in the
code the pull request changed: the phone hold test (fixed, #72), the Notebook not opening after a forced rail click
(not reproduced in 432 local runs), `chip_while_writing` (a route callback outliving its test, fixed in #76),
`at_verse_chip_popup`, `updates.spec` "Check now", `marks-phone` arrows. With about 550 browser tests, rare flakes add
up to a red run nearly every time, and a suite that is always red teaches everyone to ignore it. Most of these tests
exercise the retired window (rail, dock, Notebook pane) that the new shell deletes (#69 Q3). CI also ran every suite
for every change: a pull request of Rust comments ran all the browser tests.

## Decisions (2026-12-03; the person: "yes to all")

1. **Q1. Quarantine.** A known flaky test is tagged `@flaky`. CI runs the tagged tests in a last step of their own (built as a step, not a job), reported but
   not blocking a merge; everything else blocks. A test leaves quarantine only when fixed and passing 20 times in a
   row under load. Each quarantined test keeps its parking-lot row. Nothing is retried until it passes.
2. **Q2. A weekly flake job.** Once a week CI runs the whole browser suite several times over, with traces. A test that
   fails once is noted; a test that fails again and again is fixed or quarantined. The person: only the ones that
   consistently flake need fixes.
3. **Q3. The retired window's flakes are not fixed.** Tests of the rail, dock and Notebook pane stay quarantined until
   the new shell deletes them. Tests that survive the rebuild (the editor, the reader) are fixed, from a trace.
4. **Q4. A stability bar for new tests.** A new test (the new shell's first) passes 20 times in a row under load before
   its ticket is done, and uses no forced clicks, fixed sleeps, or route stand-ins that read the page. Written in
   `CODING_STANDARDS.md`; the reviewer agent checks it.
5. **Q5. Order.** #75 (traces of failures) merges first; then ticket A, then ticket B; then cleanup 1's ticket 2.
6. **Q6. A pull request runs the suites for what it changes.** `crates/**` runs the Rust tests, clippy and the `wb` CLI
   tests; `ui/**` runs the browser tests; `app/src-tauri/**` runs the Rust tests and the app build; CI, test configs,
   `package.json` or `Cargo.lock` run everything; docs, design and the site run nothing (as before). Main and every
   release still run everything.
7. **Q7. The phone tests leave pull-request runs.** The phone is deferred, the desktop first (principles, conflict 22).
   `webkit-phone` runs only in the weekly job until the new shell deletes the old window; phone tests return with the
   phone's form. (2026-12-07, the person: desktop first, so `webkit-phone` now runs nowhere, the weekly job included;
   it exists only with `WB_PHONE=1`.)
8. **Q8. Two tickets**, each its own `fix/` branch and pull request.

The person also asked to drop the Edge tests. They stay: the Windows app's window is drawn by WebView2, Edge's engine,
so `chromium-editor` is the closest test to the installed app (`docs/agents/how-work-is-done.md`). The WebKit desktop
tests are Safari's engine, a Mac build's.

Built (ticket A review, 2026-12-03): the app's crate compiles inside `cargo test --workspace`, so "the app build" in
Q6 is that; CI has no separate Tauri bundle step. Any changed file outside `crates/`, `app/src-tauri/`, `ui/` and the
files that run nothing runs everything, so a new folder is never silently untested. Per Q7, a push to main runs every
suite but the phone's; a manual run and the weekly job run the phone tests too.

9. **Q9.** The Mac build is used too (the person, 2026-12-03), so the WebKit desktop tests keep running on pull requests
   that touch `ui/**`, beside the Edge tests. Only the phone tests leave (Q7).

10. **Q10. Where a rule is tested** (the person, 2026-12-03: "yes"). (1) Rules are tested where they live (Rust, or small
    TypeScript functions), with no browser. (2) Browser tests are only for a short named list of journeys (to start:
    writing a page without losing words, opening a verse, returning to the reader's place) or to check the screen is
    wired to the logic; each feature's *what must be true* items name which journeys need a browser test. (3) A test
    leaves with the code it tests: the old window's tests go with the old window, not rewritten.

## Known flakes for ticket A to tag

Each gets its parking-lot row (once #76's rows are on main) and the `@flaky` tag; the traces are in the named runs'
`playwright-failures-*` artifacts.

- `updates.spec.ts:141` "Check now": the answer text stays empty (phone and desktop; parked 2026-11-24; run 47024970148).
- `updates.spec.ts:282` "Stop gives the download up": a click times out at 30 s (desktop; first seen run 47024970148).
- `marks-phone.spec.ts:262` arrows on a phone (run 47019731811).
- `writing.spec.ts` `new_page_keeps_every_line_after_enter`: the Notebook pane does not open (Edge; parked).
- `atlink.spec.ts` `at_verse_chip_popup`: the panel is not visible after the chip tap (phone; parked).
- `blockhandle.spec.ts:178`, `notebook-lists.spec.ts:101`: fail only under load locally.

## Tickets

| Ticket | What | Proven by | Blocked by |
|---|---|---|---|
| A | Q1 quarantine (the `@flaky` tag, a non-blocking job, the known flakes tagged), Q7 phone tests off pull requests, Q6 suites by changed files | a pull request touching only `crates/` runs no browser test; one touching only `ui/` runs no Rust test; main runs all but the phone tests; a tagged test failing does not fail the blocking job | #75 |
| B | Q2 weekly flake job, Q4 the stability bar and Q10 where a rule is tested, both in `CODING_STANDARDS.md` and the reviewer's checks | a manual run of the weekly job lists each test's failures out of N | A |

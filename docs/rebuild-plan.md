# The rebuild plan

The person, 2026-12-11. This is the one plan for rebuilding the app, followed in order until the last box is ticked.
It is for the person and the agents alike: keep it open beside the session, tick a box when its item is done, date it,
and move the **▶** marker. Each item is done by [the rebuild loop](agents/how-work-is-done.md#rebuilding-a-module).
Anything off the plan goes to [the parking lot](turnaround-parked.md); ideas go to their feature's issue.

**The rule behind it:** after every item the app is one the person can open and play, working the same way or better.
The first rebuild loop polished modules the app never used (the retro, 2026-12-11), so each item below ends with the
person playing it in the app.

## A. Fix the loop first

These make the loop check itself, so nothing is reported done before it is.

- [x] Write the new loop into `how-work-is-done.md` (2026-12-11).
- [x] Make this the one plan: the turnaround is marked replaced, and AGENTS.md points here only (2026-12-11).
- [ ] ▶ **Pre-commit check.** Before every commit: `npm run -s scan`, `npm run -s test:scan`, clippy and the tests of
      the crates that changed. The edit hook and the scans also cover `crates/wb-cli-next`.
- [ ] **Depth, not lines.** `npm run -s depth` reports each module's public pieces and its borrowed internals (each
      `pub(crate)` item used outside its own module). Both are ratchets that may only go down. The fixed 400-line
      limit is retired.
- [ ] **Tests use the public surface only.** A scan fails when a test imports anything private from its module.
- [ ] **Wired, or it is not done.** A scan fails when a rebuilt module has no caller from the app or `wb`.
- [ ] **Stricter clippy.** Turn on the clippy lints that catch shallow or wasteful code (the `pedantic` group, chosen
      lint by lint with the person, plus memory lints such as `large_enum_variant` and `needless_collect`).
- [ ] **Memory measured.** Shape it first with the person, then build it. Scenarios: a long chapter with many
      annotations; several Strong's entries open in tabs; a concordance search and paging through its results. For
      each: the peak memory of the app's own process and of its window (the webview) apart, and inside the core, which
      operation holds the most. The numbers are recorded and may only go down.
- [ ] **Agents load wherever a session starts.** A SessionStart note in the parent folder
      `C:\Users\brady\github\wordbench-workspaces` says to work from `Main` or `Design`, so the repo's agents and hooks
      load (the earlier session ran from the parent folder, and none did).
- [ ] **Sort the turnaround's leftovers.** Go through its Steps 2 to 4 once: tick what is done, move what is open
      here or to the parking lot.
- [ ] **Count from the real `main`.** `git fetch` before comparing a branch with `main`; a line in
      `docs/agents/commands.md`.

## B. Wire the annotation rebuild into the app

The 30 commits on `feature/core-rebuild` become the first module through the new loop.

- [x] A hashed backup of the real study folder: `Documents\study-backup-2026-12-11`, 177 files, each checked by
      hash, with `hashes.sha256` inside (2026-12-11).
- [ ] Shape: where the app's annotation commands call `wb-core-next`, the play card, and the person's questions. The
      first question: the app can only read the new annotation format after the move has run on the person's real
      study folder, and the installed app (old core) cannot read it after. So the move runs on the real folder in the
      same step the wired app is installed, after a fresh hashed backup, with the person's go-ahead.
- [ ] The open decisions from the review: the five named colors (the idea on
      [#101](https://github.com/bradyg7/wordbench/issues/101): any color from a picker, each with a light, dark and
      e-ink form), and the word "legend entry".
- [ ] Build, checks, review, play, retro, record and merge.

## C. Wire the modules already rebuilt

One at a time, each played before the next: `reference`, `bible`, `study_folder`, `margin_note`.

- [ ] `reference`
- [ ] `bible`
- [ ] `study_folder`
- [ ] `margin_note`

## D. Rebuild the remaining modules

In the order of [#147](https://github.com/bradyg7/wordbench/issues/147), each wired and played in its own loop.

- [ ] `page`
- [ ] `library` (folders with a color, and saves)
- [ ] `trail`
- [ ] `reading`
- [ ] `views`
- [ ] `documents`
- [ ] `tether`
- [ ] `command`
- [ ] the `wb-app` crate (updates, setup, the installed app)
- [ ] The old `wb-core` is gone: nothing calls it.

## E. Rebuild the window's components

Each component designed and played first, then the same loop. The list is made with the person when D is done.

- [ ] Make the component list.

## Decided at the regroup (2026-12-11)

- **Playable at every step.** A module counts only once the app uses it and the person has played it.
- **One plan, in this file.** No new issues for the plan itself; #147 keeps the record comments. When all is finished, we'll organize our findings, and update the necessary github issues.
- **Depth, not size.** A module is judged by how few pieces it offers for what it does, and by how little others
  reach into it; a fixed line count missed both.
- **Memory efficiency is a goal, included in Excellent Code Quality**, so the app runs well on small devices and on a phone.
- **Outside guidance becomes checks, not reading.** Books and guides are not handed to agents to read. What they
  teach is turned into clippy lints and scans (no reading cost), or into a short rule the reviewer checks. The
  `codebase-design` skill already carries the idea of deep modules from *A Philosophy of Software Design*.

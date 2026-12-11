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
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] Make this the one plan: the turnaround is marked replaced, and AGENTS.md points here only (2026-12-11).
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] **Pre-commit check.** Before every commit: `npm run -s scan`, `npm run -s test:scan`, clippy and the tests of
      the crates that changed. The edit hook and the scans also cover `crates/wb-cli-next`.
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] **Depth, not lines.** `npm run -s depth` reports each module's public pieces and its borrowed internals (each
      `pub(crate)` item used outside its own module). Both are ratchets that may only go down. The fixed 400-line
      limit is retired.
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] **Tests use the public surface only.** A scan fails when a test imports anything private from its module.
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] **Wired, or it is not done.** A scan fails when a rebuilt module has no caller from the app or `wb`.
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] **Stricter clippy.** 21 lints that catch wasted memory and real bugs (needless copies, slow string building,
      casts that cut a number off), on the two rebuilt crates only; style-only lints left off, and
      `missing_errors_doc` too, since it would force comments (2026-12-11).
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] **Memory and speed measured** (shaped with the person, 2026-12-11).
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
      - **Two levels.** The whole app (its own process and its window's WebView2 processes, apart), and the core
        alone (a counter in the tests that records each operation's peak).
      - **A script, and a watch.** A script drives the app through the same steps every time, so two runs can be
        compared fairly; it builds on `measure/measure.mjs` and `measure/memory.ps1`. A watch mode samples while
        the person plays and records the peak, for what the script does not cover.
      - **Steps, each recorded on its own:** the app just opened, with its load time; Psalm 119 with a few hundred
        annotations; Strong's tabs at 1, 3, 5 and 10; readers (continuous) at 1 to 5; a concordance search and
        paging through its results; zooming a reader in and out with all of that open (the stress test).
      - **Wobble.** A step fails when it uses more than 10% over its recorded number; 10% under asks for the
        record to be lowered.
      - Core peaks ignore changes under 16 KB (the person, 2026-12-11); the counter sees only Rust's allocations,
        not SQLite's own.
      - **The record only goes down** (the person, 2026-12-11). It is lowered whenever a run comes in under it. When
        a module adds something new, its own new steps get their first numbers; an existing step's number goes up
        only with the person's yes, named with that release, so growth stays slow and the app stays light.
      - **Where.** On the person's PC at each play step, on the scratch copy. The first run measures today's app (the
        old core): the baseline every wired module has to meet or beat.
- [x] **Agents load wherever a session starts.** A `CLAUDE.md` in the parent folder
      `C:\Users\brady\github\wordbench-workspaces` says to work from `Main` or `Design`; a session started there does
      no code work and is told to move. It is a note, not a hook, and the parent folder is not a repository of ours:
      its `.git` is left over from an old tool, so nothing there is committed.
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] **Sort the turnaround's leftovers** (2026-12-11). Step 2's nine guardrail tickets and Step 3's four are on
      `main`; Step 4's limit of one is decided (#60), and its build order is this plan's; Step 5 became this plan.
      What was still open went to:
      - here, B: the first release through the release gate (0.3.2's release run was cancelled, so no release has
        passed the gate yet);
      - here, after D: README's "Where things are" (Step 3, ticket D, never written; the layout changes as `wb-core`
        goes);
      - here, F: open the parking lot (Step 6);
      - the parking lot, already there: typescript-eslint for TypeScript 7, the nine near-miss verses, the flakes,
        and the bug-fix pause, which still holds.
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).
- [x] **Count from the real `main`.** `git fetch` before comparing a branch with `main`; a line in
      `docs/agents/commands.md`.
      reviewed: 39a3afc (the part A review, 2026-12-11; its findings fixed in a9d5907..e7f55e7).

## B. Wire the annotation rebuild into the app

The 30 commits on `feature/core-rebuild` become the first module through the new loop.

- [x] A hashed backup of the real study folder: `Documents\study-backup-2026-12-11`, 177 files, each checked by
      hash, with `hashes.sha256` inside (2026-12-11).
- [ ] ▶ Shape: where the app's annotation commands call `wb-core-next`, the play card, and the person's questions. The
      first question: the app can only read the new annotation format after the move has run on the person's real
      study folder, and the installed app (old core) cannot read it after. So the move runs on the real folder in the
      same step the wired app is installed, after a fresh hashed backup, with the person's go-ahead.
      Decided with the person (2026-12-11):
      - **The whole old marks module goes.** Everything that reads or writes marks moves to `wb-core-next`: the
        app's commands, every `wb` mark, highlight, legend and palette command, and every other reader of the files
        (the reader's drawing, search, documents, the notebook, the Marks block, `wb check`, the marks map). The
        pieces the new core lacks are built: highlight undo and the no-overlap rule, drawing marks in a chapter, the
        marks map. Done when `crates/wb-core/src/marks.rs` and the old highlight and pencil readers are deleted and
        the depth ratchet holds.
      - **The move runs on the first open** of the released app, through `annotation_move`, which makes its own
        hashed backup first; the backup of 2026-12-11 stays as well. Before release it is played on a scratch copy
        of the real folder.
      - **Today's colors stay, outside the core.** An annotation keeps its color (the person's data), but the
        saved palette and the named colors are the window's settings, not the core's; they are replaced by the
        color picker ([#101](https://github.com/bradyg7/wordbench/issues/101)) when that is designed, after the new
        reader and the frame's bugs.
      - **Lines scale with the text**: underlines, circles, boxes and arrows keep their thickness relative to the
        words at every zoom step.
- [x] The word "legend entry": one row of the Legend, in the glossary (the person, 2026-12-11).
      reviewed: 214328d (the person decided the word).
- [ ] The play card holds **every mark stays on its words while the text zooms in and out**: underlines, circles,
      boxes and arrows grow, shrink and move with their words the way highlights already do, at every zoom step, in
      a continuous reader (seen 2026-12-11, below).
- [ ] Build, checks, review, play, retro, record and merge. Built in this order, each reviewed before the next:
      1. The new core gains what the old marks code does and it lacks: highlights that do not overlap and their
         undo, a chapter's annotations ready to draw, the marks map, and search on annotations. Done in
         3ae8e63..771b71f, reviewed 2026-12-11, its findings fixed (an undo drops only highlights). The chapter,
         the map and the search are `wb-next` commands on the core's existing pieces, so no public piece was added;
         if step 3's window needs the map's counting or the search in the core, that adds public pieces and is the
         person's call then. The map has no folder counts: folders come with `library`, in part D.
      2. Every `wb` mark, highlight and legend command runs on `wb-core-next`; the saved palette leaves the core for
         the window's settings.
      3. Every other reader moves: the reader's drawing, documents, the notebook, the Marks block, `wb check`.
      4. The move runs on the first open, played on a scratch copy of the real folder.
      5. The zoom fix in `ui/src/markdraw.ts`: marks are placed again at every zoom step, with lines that scale.
      6. `crates/wb-core/src/marks.rs` and the old highlight and pencil readers are deleted.
- [ ] Release it through the release gate (`release.yml`'s `gate` and `smoke` jobs), the first release to pass it,
      and install it with the move, as the shape question above says.

## C. Wire the modules already rebuilt

One at a time, each played before the next: `reference`, `bible`, `study_folder`, `margin_note`. Each is wired into
the same app B released, released through the gate and installed, like B.

- [ ] `reference`
- [ ] `bible`
- [ ] `study_folder`
- [ ] `margin_note`

Wiring a module also takes its tests off the test-surface scan's allowed list (`scripts/scan/core-test-surface.mjs`, `ALLOWED`),
by testing through the public surface: `study_folder` has five there (`backup_with`, `scratch_copy_with`, `lock`,
`guard`, `clock`), `bible` two (`book_rows`, `check_books`), `margin_note` one (`file`).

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
- [ ] README's "Where things are": a diagram of the top-level folders and one line per folder (Step 3, ticket D).

## E. Rebuild the window's components

Each component designed and played first, then the same loop. The list is made with the person when D is done.

- [ ] Make the component list. The reader's annotation drawing is on it, held to the zoom item in B.

## F. Open the parking lot

The turnaround's Step 6: go through [the parking lot](turnaround-parked.md) with the person, line by line, each through
the loop or closed.

- [ ] The parking lot, line by line.

## Found along the way

What the loop's own checks turned up, kept here so it is not lost. Each line is dated.

- 2026-12-11: the no-comments rule only covered the rebuilt core, so new code elsewhere (`measure/`) kept adding
  them. The `new-comments` scan now refuses an added comment in any code file, after each edit and at each commit.
- 2026-12-11: the baseline (old core): the window holds about 400 MB and the app about 27 MB; Psalm 119 with its
  marks is the biggest memory step (+50 MB in the window); zooming is the slowest (5.4 s for 50 steps). The window's
  memory swings by up to 100 MB between runs on its own, so each number is the median of three runs.
- 2026-12-11: the old window has the only Strong's and concordance, so the script drives it; the new core has no
  concordance yet, so that step has no core number.
- 2026-12-11: the person saw, while the memory script zoomed a reader, that underlines do not follow their words
  when the text resizes; highlights do. Circles, boxes and arrows are likely the same and are to be checked. It is on
  B's play card, and the memory script's zoom step is where it shows.
- 2026-12-11: the test-surface scan cannot see private fields reached in a test, private methods with a common name
  (`len`, `get`, `new`), `use … as` aliases or macros; the reviewer checks these by eye.
- 2026-12-11: the borrowed-internals count matches methods by name, so it can count one too many
  (`annotation_move`'s 10 is really 9); an over-count only makes the ratchet stricter.
- 2026-12-11: an old annotation file named `.JSON` in capitals now counts as `.json` (`annotation_move`, Trash);
  the app never writes capitals.
- 2026-12-11: `scripts/git-hooks/pre-commit.test.mjs` now proves the pre-commit check refuses a commit when a test alone fails, and runs clippy and no tests on a commit to the old `wb-core`.

## Decided at the regroup (2026-12-11)

- **Playable at every step.** A module counts only once the app uses it and the person has played it.
- **One plan, in this file.** No new issues for the plan itself; #147 keeps the record comments. When all is finished, we'll organize our findings, and update the necessary github issues.
- **Depth, not size.** A module is judged by how few pieces it offers for what it does, and by how little others
  reach into it; a fixed line count missed both.
- **Memory efficiency is a goal, included in Excellent Code Quality**, so the app runs well on small devices and on a phone.
- **Measuring stays quick and fair** (the person, 2026-12-11). The script does the same steps every time, so a
  change is judged against the record, not against a different afternoon's play; the watch covers real use. Each module
  adds its own steps as it is wired, and the script's run time is kept short: a step that adds minutes and tells
  nothing new is cut. Records only go down, so each module leaves the app better or the same.
- **One app, growing** (the person, 2026-12-11). Annotations go first: they borrow the most and their window has
  quick fixes (the underlines on zoom). From B on, every wired module goes into the app the person studies in, through
  the release gate, with the rest of that release's updates; the next module is wired onto that same app, so the
  play, the tests and the memory record stay comparable from one module to the next.
- **The window's engine stays for now.** WebView2 holds most of the memory, but its own share is not ours to shrink;
  ours (Psalm 119's marks, the zoom) is fixed first. Whether to draw without a browser is weighed only if the
  measurements show the engine is the limit.
- **Outside guidance becomes checks, not reading.** Books and guides are not handed to agents to read. What they
  teach is turned into clippy lints and scans (no reading cost), or into a short rule the reviewer checks. The
  `codebase-design` skill already carries the idea of deep modules from *A Philosophy of Software Design*.

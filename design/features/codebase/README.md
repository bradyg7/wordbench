# The codebase: clean up or rebuild

Map issue [#69](https://github.com/bradyg7/wordbench/issues/69), decided by the person on 2026-12-02 in one grilling
round, after the frame ([#63](https://github.com/bradyg7/wordbench/issues/63)).

**State:** decided as #69's answer. This is a decision about the code, not a design the person sees, so it has no
prototype and no "what must be true" items of its own. Each step below is built from its own ticket.

## The answer

**Rebuild in part.** Keep the Rust core and `wb`, and clean them up in place. Build the window fresh from #63's frame.
Bring each app's screens into it one at a time, as each app's design is accepted. Stay with Rust.

## What the survey found (main at 6cd2fe2, 2026-11-25)

| Layer | Size | Tests | Judged against the scope and the frame |
|---|---|---|---|
| `crates/wb-core` (Rust) | about 41,000 lines, 70 modules | 430 Rust tests across the workspace | Nearly every module serves a core feature: the reader, marks, lookups, search, the Concordance, pages, documents, reading plans, Tether, updates. The principles already say these keep their data, behaviour and `wb` commands (#63's conflicts table) |
| `crates/wb-cli` and `app/src-tauri` | about 5,000 lines | the CLI tests | Thin layers over the core. `wb` is how an outside AI uses the app (scope row 72) |
| `ui/src` (TypeScript) | about 24,000 lines, 82 files | 350 browser tests in 49 specs | Built around the retired frame: 25 files lean on desks, bubbles, the dock or the rail. The largest are `notebook.ts` (2,892 lines), `blocks.ts` (2,198 lines) and `main.ts` (1,581 lines), plus `dock.ts`, `panes.ts`, `rail.ts`, `layouts.ts` and `chips.ts` |

In plain words:

- **The core is the valuable part.** It gives the right answers and has tests that prove it. Rewriting it would throw
  away 430 tests in order to get the same answers back.
- **The core's mess is the kind cleanup fixes:**
  - **The Python app's rules.** 24 modules still say they follow the Python app's formats. That rule ended on
    2026-11-12 (AGENTS.md), so it now limits the code for no reason.
  - **Three modules that are too big.** `store.rs`, `commands.rs` and `pages.rs` are about 2,500 lines each, which
    makes a change in them risky.
  - **The Shelf and the Library overlap.** `shelf.rs` still stands on its own, though the Library already joins the
    Notebook and the Shelf into one tree.
- **The window is the part #63 replaced.** Cleaning up code built for desks, bubbles and a dock would mean rewriting most
  of it anyway. Starting fresh from the frame (the strip, panes, tabs, the trail, themes) is shorter and leaves nothing
  old wired in.
- **The screens inside are worth keeping.** The reader, the word card, the Concordance and the editor blocks each come
  over when that app's design is done.

## The language: stay with Rust

What made Rust feel slow was CI building `wb` three times (17 and 22 minutes cold). That was fixed on 2026-11-24
(`WB_BIN`, [the parking lot](../../../docs/turnaround-parked.md)). What the person values is a `wb` command for every
action. That comes from how the commands are designed, not from the language. Moving to another language would mean
rewriting the whole core, and the person would gain nothing from it.

## Decisions (round 1, 2026-12-02; the person: "Yes to all")

1. **Q1.** The Rust core and `wb` are kept and cleaned up in place, not rewritten.
2. **Q2.** Rust stays.
3. **Q3.** The window is built fresh from #63's frame as a new shell. The old dock, rail, desk and bubble code is
   deleted, not adapted.
4. **Q4.** Screens move into the new shell one at a time, each when its own app's design is accepted (the open conflicts
   X-6, 12, 13, 16, 17 and 21). Until then, nothing old stays wired into the new shell.
5. **Q5.** The core is cleaned up in this order:
   1. Drop the Python app's leftover rules. The study folder's formats are not part of this step: they are
      [#68](https://github.com/bradyg7/wordbench/issues/68)'s.
   2. Fold `shelf.rs` into the Library.
   3. Split `store.rs`, `commands.rs` and `pages.rs`, one at a time
      ([turnaround step 5](../../../docs/turnaround.md#step-5-deep-modules)).
   4. Delete core code that served only retired parts of the window.
6. **Q6.** First come the flaky tests and the possible lost-words bug (`writing.spec.ts:157`), each as its own fix ticket,
   ahead of the new shell. A flaky test is a bug (the person, 2026-11-24).
   **Amended the same day.** Q6 missed [the bug-fix pause](../../../docs/turnaround.md#the-bug-fix-pause) (2026-11-30),
   which comes first. The lost-words bug could lose the person's work (exception 1), and the person chose to fix it now.
   The flaky tests are fixed only where they block a merge the redesign needs (exception 3). The rest stay in the
   parking lot.

## First steps, on the main flow

Each step travels [the main flow](../../../docs/agents/how-work-is-done.md#the-main-flow). The lead designs and cuts
tickets. A Sonnet builder builds each ticket in Main. Every ticket gets `/code-review` and the `reviewer` agent. The
person approves each merge.

1. **The fixes (Q6, as amended):** the lost-words bug, and any flaky test that blocks a needed merge, through the on-ramp
   `/diagnosing-bugs`. Each fix is its own `fix/…` branch in Main, with its own test. These are bug fixes that keep how the app
   behaves, so they need no new round.
2. **The core cleanup (Q5):** the Upkeep step. `/improve-codebase-architecture` runs on one module at a time, in Q5's
   order. The candidate the person picks enters at step 1 (grill), then goes through spec, tickets, build, review and a
   pull request. Each change behaves the same before and after. Code the new shell replaces is deleted, not improved
   ([turnaround step 5](../../../docs/turnaround.md#step-5-deep-modules)). Q5.1 is done; Q5.2 is paused until Q85
   and #64 are settled ([Cleanup 2](#cleanup-2-q52-paused)).
3. **The new shell (Q3):** [the frame](../frame/README.md) enters at step 3 (spec). Its *what must be true* items and
   seams come first, then its tickets. It is built once the person marks it accepted. The Bible app is the first app to
   move into it, after its own grill and prototype (the order is #65's).

The issue asked for `/improve-codebase-architecture` on the whole codebase. That skill isn't installed in this
session, so the survey above used `/codebase-design`'s terms instead (module, interface, depth, seam), with the scope
as the measure. The skill's module-by-module candidates come in step 2.

## Cleanup 1: the Python app's leftover rules

Q5's first candidate. On main at 9a8c610, "Python" appears on 104 lines in 26 wb-core files, of five kinds:

- **A. Words only.** Comments that give "as the Python app" as a rule's reason. Most of the 104.
- **B. Behaviour kept only to match it, not a file format.** `anchors::py_repr` (how error messages quote text);
  `python_reads` in `wb study check`; "made by the Python app until phase 5" messages (`docs/mod.rs`, `docs/plan.rs`);
  the manual's "use python wb.py" (`manual.json`); two Guide sentences (`guide.rs`).
- **C. Study-folder formats** (`store::py_dumps`, file names, record key order, the documents' fingerprint, the Shelf's
  kept panes): [#68](https://github.com/bradyg7/wordbench/issues/68)'s. Only their comments are reworded; every byte
  written stays the same.
- **D. Tests against the Python app's saved answers** (`commands-cases.json`, `refs-cases.json`, `python_separators`,
  `doc_plan_baseline.rs`).
- **E. Scripts that run the archived Python app beside `wb`:** `scripts/py-opens.py`, `golden.py`, `doc-plans.py`.

### Decisions (grill round 1, 2026-12-02; the person: "yes to all")

1. **C1.** Kind A is reworded to say what each rule is and why. Kind B's visible words stop naming the Python app (the
   manual line, the "until phase 5" messages, the Guide, `python_reads`). `py_repr` keeps its behaviour and is only
   renamed, since changing it would change every error message.
2. **C2.** The layouts only the Python app made (Share Copies, Study Sheets and the rest refused "until phase 5") keep
   being refused, with a message that says this app does not make that layout yet. Building them is a feature: the
   parking lot.
3. **C3.** Kind D's cases stay as this app's own fixed answers; the tests are renamed for what they guard.
4. **C4.** Kind E's three scripts and their lines in `docs/agents/commands.md` are deleted (history stays in git and
   `docs/archive/`).
5. **C5.** Two tickets, each its own pull request.

### Tickets

| Ticket | What | Proven by | Blocked by |
|---|---|---|---|
| 1 | Kinds A and D, and C's comments: rewording and renames only, no behaviour or bytes change | `cargo test --workspace` unchanged in count and result; `cargo clippy` | none |
| 2 | Kind B's visible words, C2's message, `python_reads`, `py_repr`'s rename, kind E's scripts | a test for each changed message and for `wb study check`'s output | 1 |

## Cleanup 2 (Q5.2): paused

**Paused** (the person, 2026-12-04), before its grill was answered. The folders and saves `shelf.rs` serves are core
([scope](../principles/scope.md) rows 52 and 55), but how they work is still open: Q85 (saves, folder colors and
highlight styles, one design session) and [#64](https://github.com/bradyg7/wordbench/issues/64) (the Notebook). The
upkeep rule says code the redesign may replace waits ([how work is done](../../../docs/agents/how-work-is-done.md#the-main-flow)),
for the reason the [bug-fix pause](../../../docs/turnaround.md#the-bug-fix-pause) gives. The new shell comes first:
the frame's *what must be true* items, then its tickets. Q5.2 starts again once Q85 and #64 are settled; Q5.3 may go
ahead before it.

### What `/codebase-design` found (main at c4b44c7, 2026-12-04)

`shelf.rs` (521 lines) does four jobs:

1. **The folder tree:** which folder sits in which, in what order (kept order, then name), read from the folder's own
   `parent:` or, for older files, `settings/shelf.json`; a parent that is gone, or a loop, puts the folder at the top.
   New, move and remove folders.
2. **Moving an item** between folders (`move_item`).
3. **Open all:** a saved item as the old window's tab key and back (`pane_key`, `open_plan`, `item_from_key`). Only the
   old Shelf pane (`ui/src/shelf.ts`) uses it, so it is Q5.4's or the new shell's to delete or replace.
4. **`document_id`**, a pass-through to `docs::find`.

The problems, in `codebase-design`'s words:

- **Poor locality.** Folder knowledge is spread over `shelf.rs` (where folders sit), `library.rs` (saves, the folder
  list), `folders.rs` (colors, eyes) and `store.rs` (the files).
- **A shallow tree.** `library::folder_list` walks shelf's raw parent map itself, through two pass-throughs
  (`parent_map`, `children_of`), instead of asking for the folders in tree order.
- **A rule in the wrong layer.** `wb folder rm` puts a save that was only in the removed folder on the Shelf; the rule
  is in the CLI (`crates/wb-cli/src/library.rs`, `folder rm`), so `wb shelf rm`, which the old Shelf pane uses, skips it.
  Parked as a bug under the pause ([parking lot](../../../docs/turnaround-parked.md), 2026-12-04).
- **The library leans on the old window's key format:** `library::item_of` saves a search through
  `shelf::item_from_key("search|…")`.
- **"Shelf" means two things:** the whole folder tree in `shelf.rs`, the saves in no folder in `library.rs` (the
  glossary's **Unfiled**).
- **`library.rs` is already 838 lines**, 475 of them the one search (`find`), which is not about folders.

The shape proposed in round 1, not yet answered: `library/` as a folder module (saving, `tree.rs` with a small
interface and the parent map private, `tabs.rs` for Open all, `find.rs` for the search), the remove-folder rule in the
core, Rust tests at the tree's interface, every `wb` command unchanged. Q85 and #64 may change it.

## Out of scope

- The study folder's formats and any move of the person's files: [#68](https://github.com/bradyg7/wordbench/issues/68).
- The order the features are built in: [#65](https://github.com/bradyg7/wordbench/issues/65).
- Each app's own design: its own folder.

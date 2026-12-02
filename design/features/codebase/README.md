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

## First steps

1. Fix tickets for the flaky tests and the lost-words bug, on `fix/…` branches in Main.
2. The core cleanup, in Q5's order: one ticket at a time, each behaving the same before and after (no new round needed).
3. The new shell from [the frame](../frame/README.md). Its "what must be true" items are written first, and it is built
   once the person marks it accepted. The Bible app is the first app to move into it (the order is #65's).

## Out of scope

- The study folder's formats and any move of the person's files: [#68](https://github.com/bradyg7/wordbench/issues/68).
- The order the features are built in: [#65](https://github.com/bradyg7/wordbench/issues/65).
- Each app's own design: its own folder.

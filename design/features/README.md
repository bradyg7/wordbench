# Feature designs

Each feature of the app is designed in its own folder here: grilled with the person, prototyped, played, then written
down as *what must be true* ([how work is done](../../docs/agents/how-work-is-done.md#designing-a-feature)). A folder is
written so that a person or an AI can build the feature from it without the conversation that made it.

**Only the [frame](frame/README.md) is accepted** (the person, 2026-12-04). Every other folder is up for redesign
(2026-11-24) through that process, in the
order set by mapping the whole app ([the turnaround](../../docs/turnaround.md), step 4); the State column below is what each was before. Drawn boards, sheets, review decks
and interaction tables are retired and stay only as history.

| Folder | Feature | State | Last round | Readiness |
|---|---|---|---|---|
| [panels](panels/README.md) | The panel template: bands, a tab's top, buttons, text roles | Accepted (2026-11-16) | 2026-11-16 | not assessed |
| [minimize](minimize/README.md) | Minimized panes, full screen, the side rail, the trail | Rail and trail accepted to build (2026-11-13); the rest exploring | 2026-11-13 | not assessed |
| [concordance](concordance/README.md) | The Concordance: the printed Strong's as a book (English, Hebrew, Greek, Interlinear) | Accepted (2026-11-16); building | 2026-11-16 | likely finished (2026-11-16, fifth pass): all ten checks pass; the person looks at C22, C21, C23-C25 then C19, C20, C15-C18, C8 to accept (C-9, C-11, C-12 are inferences; the back button is designed for every tab in tab-history) |
| [tab-history](tab-history/README.md) | Going back inside a tab: a back button in every tab that goes back through the tab's own history; a new tab copies it | Round 1 drawn in the app (2026-11-16); exploring | 2026-11-16 | unfinished (2026-11-16): no sheets, no build list; holds only what the person said |
| [library](library/README.md) | The Notebook and the Shelf as one library; what keeping (a bookmark) means | Accepted (2026-11-17); building | 2026-11-16 | likely finished (2026-11-16, the Notebook pass): all ten checks pass; L-9 to L-20 are inferences; the person accepted on 2026-11-17, with the recommendations on the five formats (L-21 to L-25) |
| [threads](threads/README.md) | Threads beside Page, Folder, Save and Library: a thread is a folder with a color | Accepted (2026-11-17); building | 2026-11-16 | likely finished (2026-11-16, the Notebook pass): all ten checks pass; the person accepted on 2026-11-17, with the recommendations: a thread is a folder with a color (TH-11, `AGENTS.md` reworded) and thread files not moved now (TH-12) |
| [reader](reader/README.md) | The Reader: click, right click and selection; marks over the text or in a margin; a second reader; a verse alone | Round 2 drawn; exploring | 2026-11-11 | not assessed |
| [reading-plans](reading-plans/README.md) | Reading plans: the plan leading the reader, the day as a checklist, starting from a kind, what was read as a whole | Accepted to build (2026-11-17, rounds 1-3); building | 2026-11-17 | not assessed |
| [search](search/README.md) | Search: filters you click, one box for everything, counts by book as the filter | Round 2 drawn; exploring | 2026-11-11 | not assessed |
| [filters](filters/README.md) | One Filters panel across the Notebook, Library, Bible and reference-work results, marks and Findings | Round 3 accepted for integration | 2026-11-19 | [review page](filters/review.html) |
| [highlights](highlights/README.md) | Highlights and the palette: colors with names, layers by year with an eye each, a light and a dark form for every color; when everything is colored | Rounds 1-2 drawn; exploring | 2026-11-12 | not assessed |
| [books](books/README.md) | BDB and Webster's 1913 as books: paging, an index, one card with three sources | Round 1 drawn; exploring | 2026-11-12 | not assessed |
| [command](command/README.md) | The top bar and the command box: the trail under the bar, the box keeps its line; suggestions | Round 2 accepted; building | 2026-11-13 | not assessed |
| [words](words/README.md) | The word sheet, the verse sheet and the hover card | Accepted (2026-11-16); building | 2026-11-16 | likely finished (2026-11-16, fourth pass): all ten checks pass; the person looks at W4-W11 to accept |
| [marks](marks/README.md) | Marks: lines on the words, the margin as the verse's store, margin notes and pages, Scripture in this page, a passage with its marks | Accepted (2026-11-17); building | 2026-11-16 | likely finished (2026-11-16, the Notebook pass): all ten checks pass; the person accepted on 2026-11-17, with the recommendations on the margin's files (MK-17), moving old placed notes (MK-18; not run) and history (MK-19) |
| [questions](questions/README.md) | Questions: lines in pages or margin notes, one list with two doors; asking and answering | Accepted (2026-11-17); building | 2026-11-16 | likely finished (2026-11-16, the Notebook pass): all ten checks pass; QN-1 to QN-7 are inferences; the person accepted on 2026-11-17, with the recommendation on the one-time fold (QN-8; not run) |
| [documents](documents/README.md) | Lessons and documents: a builder from a page, the viewer, Looks | Accepted (2026-11-17); building | 2026-11-16 | likely finished (2026-11-16, the Notebook pass): all ten checks pass; DC-1 to DC-10 are inferences; the person accepted on 2026-11-17, with the recommendation on lessons (DC-11: pages later, not moved now) |
| [trash](trash/README.md) | Trash: a timed Undo, then 7 days; Empty trash; deleting several pages | Accepted (2026-11-17); building (rounds 1-2 accepted 2026-11-13 and built `4f4f4d0`; round 3, T10-T14, accepted 2026-11-17) | 2026-11-16 | likely finished (2026-11-16, the Notebook pass): all ten checks pass; TR-1 to TR-4 are inferences; the person accepted round 3 on 2026-11-17 |
| [findings](findings/README.md) | Findings: a small movable box, the pane, `!` in the field | Accepted (2026-11-13); not built | 2026-11-12 | not assessed |
| [settings](settings/README.md) | Settings, layouts and views: italic words, scroll bars, layouts as pictures | Accepted (2026-11-13); not built | 2026-11-12 | not assessed |
| [help](help/README.md) | Help: the Guide as cards, commands to try, keys on a keyboard | Accepted (2026-11-13; steps come last); not built | 2026-11-12 | not assessed |
| [updates](updates/README.md) | Updates: the app updates itself; a dot on the Settings gear, what changed, install and restart, checking by hand, failure | Round 1 drawn (U1-U14); not reviewed by the person; exploring | 2026-11-16 | likely finished (2026-11-16, second pass): all ten checks pass; every decision (U-1 to U-19) is the overseer's inference, so the person's first look is its first review: U1, U2, U3, U4, U5, U6, then U7, U10, U8, U9, then U11-U14. Needs the person: the update signing key, where releases are public, one last install by hand |
| [tether](tether/README.md) | Tether: Find scripture… in a long note: references the person said or quoted, shown with their evidence, added to the page only on Accept; the verses in order for a deck or script | Accepted (2026-11-17): Named and Quoted only; building | 2026-11-17 | likely finished (2026-11-17, first pass): all ten checks pass; TG-1 to TG-14 are inferences; the one question is whether an AI tier may ever break "nothing suggested"; the person looks at TG1, TG2, TG3, TG4, TG5, TG7, then TG6, TG12, TG13, TG9-TG11 |
Every general feature, button and command is designed here before it is built; [coverage.md](coverage.md) lists
every area of the app and the folder that designs it; [overlaps.md](overlaps.md) lists the parts several folders draw, and
which directions conflict. The Readiness column, [ready-criteria.md](ready-criteria.md), `kit.py`, `lead.py` and the
sheet scripts are retired (2026-11-24) and kept only as history until ticket D removes them.

State is one of: *grilling*, *prototype* (being played), *accepted* (the person's word, dated; ready to build),
*building*, *built* (link the commit), *dropped*. Older folders also say *exploring* or *superseded*.

## Every design meets the real conditions (the person, 2026-11-13)

Something tried alone on an empty desk hides what goes wrong. A prototype, and the *what must be true* items, cover the
feature in each of these:

1. **Among other things open:** beside the reader and the other parts of the app.
2. **Small:** at a small size, in a side part or at phone width.
3. **Years of study:** with a study the size of years of daily use (hundreds of pages, many folders, highlights and
   marks), not a handful of samples. Tests use a generated scratch study of that size, never the person's real folder.

## A design choice is not a setting (the person, 2026-11-13)

A setting is something a person would really want different from someone else (text size, a layout, a key). How the
app is drawn (scroll bars, spacing, the shape of a control) is decided once, in the design, for the whole app, and is
not made a toggle.

## A folder

```
design/features/<feature>/
  README.md     decisions (dated), what the person said at play, what must be true, ticket list
  prototype/    the throwaway prototype the person plays
```

Start a new feature by copying [`_template/`](_template/README.md).

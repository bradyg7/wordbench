# Design coverage

Every general feature, button and command of the app has a planned design before it is built (the person,
2026-11-11; the rule is in `AGENTS.md`). This list is every area of the app and the folder that designs it.
A new button or command gets a row here, and its folder, before it is built.

**Only the frame is accepted** (the person, 2026-12-04): every other folder is up for redesign through grilling and a
prototype ([how work is done](../../docs/agents/how-work-is-done.md#designing-a-feature)). The State column is what
each was before.

**Design** is the folder under `design/features/`, or — when none exists yet. **State** is the folder's state
(see [the index](README.md)). Where folders draw the same part, [overlaps.md](overlaps.md) says whether they agree or conflict. Things built before 2026-11-11 were designed in the older boards (`design/*.py`,
`docs/archive/`); they get a folder when they are next changed, not before.

## The window

| Area | Buttons and parts | Design | State |
|---|---|---|---|
| The frame: how things share the window (the strip, panes and tabs, the grip, opening, send to, full screen, the trail's reopen, themes) | the grid of panes built by dragging; replaces the rail, top bar, minimize and identity's desks, bubbles and dock | [frame](frame/README.md) | accepted (2026-12-04); building on `feature/frame` (S1–S8 done) |
| The codebase: clean up or rebuild (the core and `wb` kept, the window rebuilt, Rust kept) | a decision about code; nothing the person sees | [codebase](codebase/README.md) | decided as #69's answer (2026-12-02) |
| What every panel looks like | a tab's top, the way back, buttons, text roles, foot | panels (no folder exists; the dead link is removed 2026-11-16) | accepted |
| Panes, tabs, minimizing, full screen | tab strips, minimize, Full screen, Present | [minimize](minimize/README.md) | accepted (round 7; Present exploring) |
| The side rail | one icon per kind of pane, its menus, Show names | [minimize](minimize/README.md) | building (the rail; its menus exploring) |
| The trail (history of tabs) | drawer, line under the top bar | [minimize](minimize/README.md), [command](command/README.md) C13-C16 | building |
| The Concordance | English, Hebrew, Greek, Interlinear; the box's picked word, letters, numbers and sounds | [concordance](concordance/README.md) | exploring |
| Going back inside a tab | a back button in every tab that goes back through the tab's own history; a new tab copies it | [tab-history](tab-history/README.md) | exploring (round 1 drawn 2026-11-16) |
| BDB and Webster's 1913 as books | paging, the index, one card with three sources | [books](books/README.md) | exploring |
| Top bar and the command box | the box keeps its line and pops off, the reader's tools at its end, More; suggestions (round 1) | [command](command/README.md) | round 2 merged; round 3 (⋯ into Settings, kept commands on the rail, suggestions) to draw |
| Reader | verses, versions, marks, selection | [reader](reader/README.md) | accepted (2026-12-09), building |
| Choosing the window | "Try the new window" in Settings in each window; `wb settings window new\|old` (new, 2026-12-09) | [reader](reader/README.md) item 1 | accepted (2026-12-09), building |
| KJV+ (Strong's numbers in the text) | each word's number after it, above it, or on hover; a version or a toggle | [kjv-plus](kjv-plus/README.md) | exploring |
| Word sheet, verse sheet, hover card | a card that moves, a verse alone, hover | [words](words/README.md) | exploring |
| Highlights and the palette | colors with names, layers by year; words' ink by contrast, any color on any theme | [highlights](highlights/README.md) | exploring (ink accepted 2026-11-16) |
| Notebook: pages, Pinned, blocks | the side list, the page, / and the selection bar, many pages at once, folders | [library](library/README.md) | accepted (2026-11-17); building |
| Notebook: Find scripture in a page | Find scripture… in a page's ⋯, the Tether pane, Accept and Skip, the verses in order for a deck or script | [tether](tether/README.md) | exploring (seeded 2026-11-17) |
| Notebook: Notion's quality (the feel, writing, the page) | the inventory of Notion lines marked adopt, adapt or skip; Turn into, the block handle, markdown shortcuts, toggles, drag to reorder, focus rules | [notebook](notebook/README.md) | exploring (round 1, 2026-11-20) |
| Notebook: the shell (side list and page tree, where a page opens, the page list, Trash, row menus) | Notion's sidebar, open in place, the Trash popover, the list as a table; the old Notebook pane removed | [notebook-shell](notebook-shell/README.md) | accepted (round 1, 2026-11-22) |
| The principles: goals, rules, the frame, every standing decision, conflicts | one document over every folder | [principles](principles/README.md) | draft (round 1, 2026-11-22) |
| The app's identity (palette, faces, themes, the dock, the home screen, how apps share the screen) | three identities, four scripture faces, the dock and taskbar, the Workbench home, Snap / Stage / Desks | [identity](identity/README.md) | exploring (round 1, 2026-11-22) |
| Shelf and sets, bookmarks (Keep) | Keep on anything, the folder picker, a folder opened | [library](library/README.md) | accepted (2026-11-17); building |
| Threads | a thread is a folder with a color (TH-1; the person's word 2026-11-17, TH-11); its line on the text and its eye | [threads](threads/README.md) | accepted (2026-11-17); building |
| Marks: what the text shows of yours | on the words, in the margin, margin notes, Scripture in this page, a passage with its marks | [marks](marks/README.md) | accepted (2026-11-17); building |
| Questions | asking, the list, answering | [questions](questions/README.md) | accepted (2026-11-17); building |
| Day page, journal, inbox | Today optional; Inbox removed (minimize round 5) | [library](library/README.md) | accepted (2026-11-17); building |
| Search, uses, count, near, forms | asking and narrowing a search; the [Concordance](concordance/README.md) hosts uses, count, forms and near for an entry and reuses search's controls | [search](search/README.md) | exploring |
| Shared filtering | Filter chips on a list in a page and the Library's lists, pickers only, kept as `filter:` lines in the view fence | [filters-v2](filters-v2/README.md) (replaces [filters](filters/README.md), superseded 2026-11-22) | accepted (round 1, 2026-11-22) |
| Reading plans and the reading log | a plan's day, starting a plan, what was read | [reading-plans](reading-plans/README.md) | exploring |
| Lessons and documents (Word, PDF, Present) | the builder, the viewer, Looks, where a file went | [documents](documents/README.md) | accepted (2026-11-17); building |
| Trash | Undo, the 7 days, Empty trash, the way in, deleting a block; several pages at once (T10) | [trash](trash/README.md) | accepted (2026-11-17, round 3; rounds 1-2 built); building |
| Updates | the dot on the Settings gear that says a new version is ready, the Updates section of the Settings menu (what changed, Install, Restart now, Check now, Look for updates, Go back) | [updates](updates/README.md) | exploring (round 1 drawn 2026-11-16, U1-U14; not reviewed by the person) |
| Findings | the box, the pane, `!` in the field | [findings](findings/README.md) | accepted |
| Settings, layout, views | italic words, scroll bars, layouts, saved lists | [settings](settings/README.md) | accepted |
| Help, guide, manual | Guide cards, commands to try, keys | [help](help/README.md) | accepted |
| Phone | (deferred until the desktop is finished) | — | |

## `wb` commands

The terminal side of each area above; a command is designed with the area whose action it reaches. Families from
`wb help` on 2026-11-11:

| Commands | Area | Design |
|---|---|---|
| `text`, `scripture`, `copy`, `chapter`, `reader`, `books`, `refs`, `parse` | Reader | [reader](reader/README.md) |
| `preview`, `word`, `verse`, `anchor`, `fixture` | Word sheet, verse sheet, hover card | [words](words/README.md) |
| `strong`, `bdb`, `define`, `lexiconc`, `interlinear`, `word-define` | Concordance, BDB, Webster's | [concordance](concordance/README.md), [books](books/README.md) |
| `search`, `find`, `uses`, `count`, `forms`, `near` | Search | [search](search/README.md) |
| `hl`, `marks`, `palette` | Highlights (`marks` and `hl pencil` also [marks](marks/README.md)) | [highlights](highlights/README.md) |
| `note`, `page`, `block`, `notebook`, `template` | Notebook | [library](library/README.md) |
| `tether` (to build: `tether`, `accept`, `skip`, `unskip`, `skipped`, `verses`) | Find scripture in a page | [tether](tether/README.md) |
| `thread`; `folder color`, `folder shown` (to add) | Threads | [threads](threads/README.md) |
| `trail`, `question`, `questions` | Questions (`trail` is retired to "question" by [minimize](minimize/README.md)) | [questions](questions/README.md) |
| `day`, `journal`, `inbox` | Day page, journal, inbox | [library](library/README.md) |
| `set`, `shelf`; `save`, `folder` (to add) | Shelf and sets | [library](library/README.md) |
| `margin` (to add) | Margin notes | [marks](marks/README.md) |
| `read`, `plan`, `log` | Reading plans | [reading-plans](reading-plans/README.md) |
| `lesson`, `docs`, `craft` | Lessons and documents | [documents](documents/README.md) |
| `trash` | Trash | [trash](trash/README.md) |
| `finding`, `findings` | Findings | [findings](findings/README.md) |
| `history` | The trail (`trail` is still the old questions); going back inside a tab (command to be named) | [minimize](minimize/README.md), [tab-history](tab-history/README.md) |
| `update` (to build: `status`, `check`, `notes`, `install`, `stop`, `skip`, `back`), `settings updates` | Updates | [updates](updates/README.md) |
| `settings`, `layout`, `view` | Settings, layout, views (`settings window`: the old or new window) | [settings](settings/README.md), [reader](reader/README.md) |
| `help`, `guide`, `manual`, `commands` | Help ([command](command/README.md) for kept `commands`) | [help](help/README.md) |
| `status`, `study`, `do` | Not shown in the window (checks and the relay) | not needed |

## Outside the app

| Area | Buttons and parts | Design | State |
|---|---|---|---|
| The website | Overview, Download, Releases, Help, Privacy; its deploy | [site](site/README.md) | accepted (2026-11-19) |
| Wordbench on a Mac | the Mac build, its release and the install guide | [mac](mac/README.md) | accepted (2026-11-19) |

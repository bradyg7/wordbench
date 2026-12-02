# Notion audit: what the Notebook's inventory missed

**State:** proposal for the person to decide (2026-12-02) · **Checks:** the inventory in [README.md](README.md) (F, L, W, P, S lines and rows 1–55)
**How it was made:** Notion was played with on 2026-12-02 in the web app, on one scratch page made for this. That page was moved to Trash afterwards. Nothing else in the workspace was changed.
Each finding says **tested** (done by hand in Notion today) or **known** (standard Notion behaviour, not tried today, because the test browser could not do it reliably, for example dragging or typing inside a callout).

Every mark below (adopt, adapt, skip) is **a proposal**. Nothing here is decided. Wordbench's rules still apply: no AI, no commentary, works offline, one person's study, no accounts. Proposals that would break those rules are marked skip, with the rule named.

## Summary

- **46 features are missing** from the inventory (M1–M46 below). 21 are proposed adopt, 16 adapt, 9 skip.
- **5 inventory lines describe Notion wrongly or out of date** (see "Lines that describe Notion wrongly").
- **The three that matter most for writing studies:**
  1. **Backlinks, and links that survive a rename (M28, M29).** A study page shows "3 backlinks": every page that links to it. Renaming a page never breaks a link to it. This is what makes a set of studies hang together.
  2. **Turn a block into its own page, and make a page from a link (M15, M24).** When a section of a study grows, Turn into › Page lifts it out into its own page, with its children, and leaves a link where it was. Typing `[[New idea` offers "New 'New idea' page", which creates it without leaving the line you are writing.
  3. **Editing blocks from the keyboard (M17, M18, M40).** Ctrl+Shift+↑/↓ moves the block you are in. Ctrl+Shift+1…9 turns it into a heading, list, to-do or toggle. Ctrl+/ opens its block menu. You can reorder and restructure a study without touching the mouse.

## The feel (tested)

What makes Notion feel calm, seen today. The inventory's F1–F10 already cover most of it. These points are not in it:

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M1 | Top bar fades while typing | The page's top bar (title, Share, ⋯) disappears once you start typing and comes back when the mouse moves. | Writing feels like a blank sheet. The chrome is there the moment you reach for it. | **adopt**: the Notebook's top bar fades while typing, returns on mouse move. |
| M2 | Title updates everywhere as you type | Typing a page's title changes its row in the sidebar and the window title letter by letter. | Nothing to save or confirm; the app always agrees with the page. | **adopt** |
| M3 | Click below the last block | Clicking the empty space under a page's last block puts the caret in a line there (or selects the empty last line). | You never hunt for "where do I type next". | **adopt** |
| M4 | Floating sidebar | With the sidebar closed, hovering the left edge slides it out over the page; moving away hides it. Ctrl+\ opens and closes it. | The page keeps its width while you glance at the tree. | **adopt** (the side list folds today; add hover-to-peek and Ctrl+\). |
| M5 | Spell check underline | The browser's spell check underlines words in the page (seen on the title). | Helpful in notes, but it would underline every "thee" and "hath". | **adapt**: on for the person's own words, off inside Scripture blocks and verse chips. |

## Blocks and block types (tested: the full / menu was read)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M6 | Image, video, audio, file, PDF blocks | Media blocks, from / or by dropping a file on the page. | A picture or a map sits in the study where it belongs. | **adapt**: Image and File only, stored in the study folder so it works offline. **Open:** is media wanted in studies at all? |
| M7 | Web bookmark and embeds | A pasted link becomes a card with title and preview, or an embed (YouTube, Google Drive, Figma, dozens more). | Rich, but needs the internet. | **skip**: breaks "works offline". A plain link stays a link. |
| M8 | Table of contents block | `/table of contents` puts a live list of the page's headings *inside* the page. | Good for a printed lesson handout. | **skip**: the contents bar (row 45) already does this beside the page; revisit if lessons are printed. |
| M9 | Button, Breadcrumb, Tabs, Form, Code - Mermaid, AI block | Other "Advanced" blocks. A Tabs block holds several panels you switch between in one block. | Mostly for teams and automation. | **skip**: not study (AI block also breaks "no AI"). Tabs could be revisited for comparing translations later. |
| M10 | Database charts and extra views | `/` offers Chart (bar, line, donut, number), Feed, Map and Dashboard views. | Reports, not writing. | **skip** |
| M11 | Emoji (known) | `/emoji` (tested: in the menu) or `:` followed by a name inserts an emoji inline. | Light and playful. | **skip**: not study; page icons were already removed (rows 27, 28). |
| M12 | Link to page as a block | `/link to page` puts a whole line that is a link to another page. | A page listed inside another, like a sub-page but without moving it. | **adapt**: a line holding only a `[[link]]` is drawn as a page row. No new file form. |

## The / menu (tested)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M13 | Turn into from the / menu | Typing `/tog` lists "Toggle list" to insert **and** "Toggle list · Turn into" to change the current block. | One menu for both "add" and "change"; no trip to the grip. | **adopt** |
| M14 | The / menu closes itself on no match | After a few characters with no match, the menu disappears and leaves what you typed as plain text. | You can type a real slash ("and/or") and keep writing without pressing Esc. | **adopt** for `/` and `@` (see the wrong-line note on row 1). |

## Block handle, drag and Turn into (tested, except drag)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M15 | Turn into › Page | Turns a block, with everything under it, into a sub-page, leaving a link in its place. "Page in…" sends it into another page. | A section that grew too big becomes its own study in one step. | **adapt**: a new Notebook page (in the same folder) made from the block and its children; a `[[link]]` stays where it was. |
| M16 | "Last used" color | The Color menu starts with the last color used; Ctrl+Shift+H applies it again to a new selection. | Marking up a page in one color is fast. | **adopt** |
| M17 | Move blocks with the keyboard | With the caret in a block (or blocks selected), Ctrl+Shift+↑/↓ moves it up or down past its neighbours. | Reordering points of a study never needs the mouse. | **adopt** |
| M18 | Block selection with arrows | Esc selects the block (the inventory has this). Then ↑/↓ move the selection and Shift+↑/↓ grow it. | Feels like moving through a list of cards. | **adopt** (extends row 21). |
| M19 | Alt+drag duplicates; drop on a page moves into it (known) | Holding Alt while dragging copies the block. Dropping a block on a page in the sidebar moves it there. | Copying a verse block to compare is one gesture. | **adapt**: Alt+drag to copy. Dropping on a side-list page = Move to (row 19). |

## Markdown shortcuts and typing (tested)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M20 | Arrows and dashes | `->` becomes →, `<-` ←, `--` becomes —, as you type. | Clean text without special keys. | **adopt**: the file holds the real character. |
| M21 | Strikethrough and inline code as you type | `~word~` strikes through; `` `word` `` becomes inline code. | Same "the mark disappears and the style stays" feel as `**bold**`. | **adopt** strikethrough (written `~~word~~` in the file, the Markdown form). **Skip** inline code (W10 already skips it). |
| M22 | Paste turns into blocks (known) | Pasting Markdown or rich text becomes headings, lists and so on. Pasting a URL over selected words makes them a link. Pasting a bare URL asks: link, mention or bookmark. | Bringing in notes from elsewhere just works. | **adopt** Markdown paste and paste-a-link-over-words. Skip bookmark/embed (M7). |

## Toggles (tested)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M23 | Enter inside a toggle stays inside | Enter on a toggle's line opens it and puts the new line *inside* it. Lines typed there are its children until you leave. | Writing a folded section is natural: type the summary, Enter, write the body. | **adopt**: add to row 9 so it is drawn and tested. |

## Inline mentions, links and dates (tested)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M24 | Make a page from a link | `[[Name` or `@Name` with no matching page offers "New 'Name' sub-page" and "New 'Name' page in…". Picking it creates the page and the link; the caret stays in your line. | Thinking of a new topic mid-sentence costs nothing. | **adapt**: "New page 'Name'" in the one menu, created in the current folder. Today's design writes a link to nothing ("Link to 'words'"). |
| M25 | Natural-language dates | `@next friday`, `@tomorrow`, `@dec 25` become a date chip. The chip shows a relative label ("Next Friday") and the full date on hover. | Dates are typed the way you say them. | **adapt**: parsed offline, written as an ISO date in the file, shown relative. |
| M26 | Reminders | `@remind me` sets a notification on a date. | — | **skip**: needs notifications and an account. |
| M27 | Each page row shows where it lives | In @, `[[` and search, every page row has its parent path under its title ("SALT Lesson" / "Agent Documents"). | Two pages with the same name are never confused. | **adopt**: show the folder under each page row in every menu. |

## Backlinks (tested)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M28 | Backlinks | A page that other pages mention shows "1 backlink" under its title. Clicking it lists those pages, and each opens the place. | You always find the studies that lead here. | **adopt**: read from `[[links]]` already in the files; no new file form. |
| M29 | Links survive a rename (known) | A mention shows the page's current title. Renaming the page updates every mention at once. | Renaming a study never breaks the web of links. | **adapt**: renaming a page rewrites `[[Old]]` to `[[New]]` in the pages that link to it, with one Undo for the rename. |

## Page properties and dates (tested)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M30 | Typed properties | A property has a type: Select and Multi-select (colored choices), Status, Date, Checkbox, Number, URL, Relation, Rollup, Formula, Created time, Last edited time, ID. | A cell offers the right control: a date picker, a tick, a short list of choices. | **adapt**: Select, Multi-select, Date and Checkbox, plus Created and Edited as built-in columns. **Skip** Person (one person), Relation, Rollup, Formula (too much for study). Today's design keeps every property as free text (NB14). |
| M31 | Properties on any page | "Add a property" shows under any page's title, not only rows of a database. | — | **adapt**: allowed (`props:` works on any page), shown under the title only when the page has some. |

## Databases and views (tested)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M32 | Several named views on one list | One database holds several views (tabs above it), each with its own layout, filter, sort and group. | The same folder seen as a table for editing and as a board for review. | **adapt**: a `view` fence may hold more than one view. **Open** for the person. |
| M33 | Hide columns, wrap text, conditional color | View settings: Property visibility, Wrap all content, Show page icon, Conditional color (a row's color from a rule), Load limit. | Big lists stay readable. | **adapt**: property visibility and wrap. **Skip** conditional color (color means folders and marks only, row 25). |
| M34 | Advanced filter | Filter rules joined with And/Or, in groups, as pills above the view. | Precise, but heavy. | **skip** for now; the list's line is its filter (NB14). |
| M35 | Open a row in side peek | A row opens in a panel on the right ("Open pages in: Side peek / Center peek / Full page"); Alt+click does it anywhere. | You read or edit a page without losing the list. | **adapt**: a row opens in the side pane Wordbench already has; Alt+click a page link does the same. |
| M36 | New database: starting points | A new database offers Empty, Import CSV, templates, or "Link to existing data source" (a second view of the same rows elsewhere). | — | **adapt**: Import CSV skipped. "Link to existing" is what a List in a page already is (any page can show any folder). |
| M37 | Lock database | Stops editing the database's columns and views. | — | **skip**: Lock page (row 32) is enough. |

## Templates (tested: database templates; known: page templates)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M38 | Templates for a database's new pages | The New ▾ button lists templates for that database. One can be the default, so every new page starts from it. | Every word study starts with the same headings. | **adopt**: a folder's new-page template (the Notebook already has templates; tie one to a folder). |
| M39 | Empty-page starters | A blank page shows "Get started with": Database, Form, templates (⋯), plus AI and transcription. | A blank page offers a head start without forcing one. | **adapt**: a blank page offers "Start from a template" and "List in a page". **Skip** AI and transcription (no AI). |

## Keyboard shortcuts (tested where marked; the rest known)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M40 | Turn into keys and the block menu key | Ctrl+Shift+0 text, 1–3 headings, 4 to-do, 5 bullet, 6 numbered, 7 toggle, 9 page. Ctrl+/ opens the block menu on the current block. | Restructuring at typing speed. | **adopt** (skip 8, code). |
| M41 | Strike, link, copy-link keys | Ctrl+Shift+S strike. Ctrl+K on selected words makes a link. Alt+Shift+L copies a block link (tested: shown in the block menu). Ctrl+Alt+L copies the page link (tested). | Every menu row shows its key, so you learn them. | **adopt**. **Conflict:** Wordbench's Ctrl+K is search, so the link key needs another letter (proposal: Ctrl+Shift+K). |
| M42 | Back, forward, parent | Ctrl+[ and Ctrl+] go back and forward; Ctrl+Shift+U goes to the parent page. | Moving through linked studies feels like a browser. | **adopt** back and forward (Wordbench already has Back). **Adapt** parent: the folder's page. |
| M43 | Select all, twice | Ctrl+A selects the block's text; a second Ctrl+A selects every block on the page. A drag that runs past a block edge turns into block selection. | Selection always grows the way you expect. | **adopt** |

## Comments (tested)

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M44 | A note on your own words | Ctrl+Shift+M on selected words opens a small box under them. Once posted, the words are lightly underlined and a "💬 1" count sits in the right margin. Appearance chooses where comments show. | A quiet aside on a sentence that never clutters the text. | **adapt**, **open** for the person: Notion uses it for teams (W10/W13 skip comments). For one person it works as a margin note on the page's own words, the same card as Margin note on Scripture (row 40), saved beside the page. |

## Columns, callouts, synced blocks, embeds

| # | Feature | What it is | How it feels | Proposal |
|---|---|---|---|---|
| M45 | Columns from the / menu | `/2 columns` … `/5 columns` makes empty columns to type into (tested: in the menu). The inventory makes columns only by dragging (row 15). | Faster than dragging when you plan a side-by-side layout. | **adopt** for 2–4 (row 44's limit). |
| M46 | Synced block (known) | One block shown in several pages; editing it anywhere changes it everywhere. | A shared definition or passage list stays the same in every lesson. | **skip** for now: Markdown files have no honest form for it. Copy link to block (row 18) covers pointing at one place. **Open** if it is often wanted. |

Callouts and embeds: callouts are covered by rows 22–24 and 46 (Notion also lets a callout hold child blocks; the inventory's multi-line callout matches that). Embeds are M7.

## Page history and Trash (tested)

| # | Area | Finding | Proposal |
|---|---|---|---|
| — | Version history | Opens as a full panel. On the left, snapshots grouped by time ("Group by 1m"), each with who and when; a bookmark names a version. On the right, the page as it was, with "1 / 3 changes" and ↑/↓ to step through the changed parts, which are highlighted. "Begin restore" brings it back. | Inventory P3 says only "adapt"; NB11 says history is not kept yet. When it is designed, **adopt** step-through changes and naming a version, **adapt** restore to "restore this version" plus "copy this block from it". P3 already names history, so this is detail for that line, not counted as a new feature. |
| — | Trash | Move to Trash asks nothing. The page closes, you land on the page you came from, and a toast says "Moved to Trash · Restore". Trash lives at the foot of the sidebar with search and restore. | Matches F10 and the 7-day Trash. **Adopt** the toast with Restore for a page, as rows 20 and 19 do for blocks. Detail for F10, not a new feature. |
| — | Undo | Ctrl+Z undoes block moves, Turn into, deletes and markdown shortcuts (a shortcut undoes back to the typed characters). Undo is also a row in page ⋯ › More. | Matches W18 and row 4. Nothing missing. |
| — | Page ⋯ › More | Translate (AI), Undo, Import, Export, Turn into wiki, Connections. | **Export** (Markdown, PDF): **adapt** as "Print / Save as PDF" of a lesson, beside Copy contents (row 33). **Import** a Markdown file: **adapt**. Translate, wiki, connections: **skip** (AI; teams; accounts). Not counted separately; part of P1. |

## Page tree, sidebar and search (tested)

These are details of lines the inventory has (S1, S2, round 4). They are listed so the redesign does not miss them:

- **Sidebar row on hover:** ▸ to expand, **+** to add a page inside it, **⋯** for its menu. **Right-click** opens the same menu: Add to Favorites, Copy link, Duplicate (Ctrl+D), **Rename in place (Ctrl+Shift+R)**, Move to (Ctrl+Shift+P), Move to Trash, Open in new tab (Ctrl+Shift+Enter), **Open in side peek (Alt+click)**, and "Last edited" with a word count at the foot. *Proposal:* **adopt** rename in place and + add inside. Side peek is M35.
- **A new page** lands at the top of Private at once, with the caret in its title. Matches row 3.
- **Breadcrumbs:** a sub-page's top bar shows its path ("Scratch – Wordbench au… / Scratch child"), and each part opens that page. *Proposal:* **adopt** (folder › page). Not counted as new, because round 4's top bar may already draw it; the person should check.
- **Quick search (Ctrl+P, and Ctrl+K):** filter chips (Title only, Created by, In a page, + Filter for dates), a sort (Best matches, Last edited, Created), matched words in bold, each result with its parent path and "Edited 1d ago", and Ctrl+Enter to open in a new tab. The preview pane only appears when the window is wide. *Proposal:* **adopt** the sort, bold matches, and Ctrl+Enter = open in a new tab. Row 34 has the rest.

## Lines that describe Notion wrongly

1. **S2, "Side list groups Private / Shared / Recents."** Notion's sidebar today is Home (with its own tabs), Agents, Private, Shared, Notion apps and Favorites. Recents is not a sidebar group: it is on Home and in search when you have typed nothing. The Notebook's choice to add Recents (row 35) still stands, but it is Wordbench's idea, not a copy of Notion.
2. **Row 1, "No results when none."** For the / and @ menus Notion does not stay open saying "No results". After a few characters with no match it closes and leaves the text as typed (tested). Search keeps its box open. See M14.
3. **S1, "Ctrl+K quick search."** In Notion, Ctrl+P opens search (tested). Ctrl+K opens search only when no text is selected; with words selected it makes a link. The Notebook gives Ctrl+K to search, so its link key must differ (M41).
4. **W2's shortcut list** is incomplete for Notion: it also has `#### ` (Heading 4), `"` + space (quote; Notion's own quote shortcut, which the menu shows), `~strike~`, `` `code` ``, `->` and `--` (M20, M21). The Notebook's choice of `> ` for a quote (W3) is fine as Wordbench's own; it is not Notion's.
5. **S3 and W4 are out of date on views.** S3 says board, gallery and timeline were "skipped for now", but rows 47a–47d built Board and Gallery. Notion itself now has Table, Board, Timeline, Calendar, List, Gallery, Chart, Feed, Map and Form. Not wrong about Notion so much as stale; worth one line's fix when the README is next edited.

One more, about the inventory itself rather than Notion: **P5 says "Icon on a page: adopt"**, but round 3 removed page icons (rows 27 and 28, "Horrible, not needed"). P5 should read skip.

## Coverage of the areas asked for

| Area | Where |
|---|---|
| Blocks and block types | M6–M12 |
| The / menu | M13, M14 |
| Block handle and drag | M16–M19 |
| Turn into | M13, M15, M40 |
| Markdown shortcuts | M20–M22, wrong line 4 |
| Toggles | M23 |
| Inline mentions and links | M24–M27, M29 |
| Page properties and dates | M25, M30, M31 |
| Databases and views | M32–M37 |
| Templates (page and database) | M38, M39 |
| Page tree and sidebar | M4, the sidebar section, wrong line 1 |
| Search | the search section, wrong line 3 |
| Backlinks | M28, M29 |
| Comments | M44 |
| Undo | Page history and Trash section |
| Keyboard shortcuts | M17, M18, M40–M43 |
| Focus and selection | M1, M3, M18, M43 |
| Multi-block selection | M18, M43 |
| Columns | M45 |
| Callouts | the callouts note (covered by rows 22–24, 46) |
| Synced blocks | M46 |
| Embeds | M7 |
| Page history | Page history and Trash section |
| Trash | Page history and Trash section |
| The feel | M1–M5 |

## What could not be tested today

The test browser could not do these reliably, so they are marked **known**: dragging blocks (M19), typing inside a callout (it lost the words), pasting (M22), renaming a linked page (M29), synced blocks (M46), and the exact menu fade timings in F6. A person trying them for five minutes in Notion would confirm them.

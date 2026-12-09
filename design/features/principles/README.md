# The Workbench: principles and every standing decision

**State:** draft, round 1 (2026-11-22) · No sheets of its own: the frames are the [identity](../identity/README.md)
demo's · **Review page:** `node design/review.mjs principles` (one row per conflict below, each with a notes box).

The person, 2026-11-22: "what does it look like to design this app in lieu of all the documentation of our current
designs? can we pull those into a combined principal document? and then go through and redesign/reapply those
conceptual and code decisions in this new framework?"

This is that document. It is read **first**, before any design folder and before [the glossary](../../../GLOSSARY.md)'s
details. It holds four things, in this order:

1. **Goals and rules**: what every feature is for, and the rules that keep it premium and orderly.
2. **The frame**: how things share the window (the strip, panes and tabs, the trail, themes), map issue #63.
3. **Every standing decision, by area**: what is decided and still stands, one line each, with the folder and decision
   it comes from. The folders keep the detail and the history; this keeps the answer.
4. **Conflicts**: past decisions that break the new rules, each with a proposed resolution. **The person settles each
   one** (below); nothing that conflicts is redesigned or built until it is settled.

## Decisions (the person, 2026-11-22)

- **One principles document, the folders stay, linked.** Each design folder stays as the detailed record; this document
  is the one place that says what stands. Each folder gets a line at its top pointing here.
- **Conflicts are settled by the person, one by one.** Each conflict below has a proposed resolution; the person
  accepts, changes or rejects it before anything is redesigned.
- **The reader comes first** (the Bible app, under the frame of #63), once this document is accepted: the Bible is the heart, and its pane,
  marks on it and following a word set the pattern every other app follows.
- **Decisions are written down as they are made** and committed each time (identity, 2026-11-22).

## 1. Goals and rules

### What the app is (the person, 2026-11-18; moved here from the Library map 2026-11-24)

One person's whole workbench: what used to fill an office (the Bible written in, the notebooks, the dictionaries and
concordances) in one app with unlimited room, where everything is connected, searchable and traceable, so nobody has to
remember which page, which book or what a color meant. It holds sources and the person's own work, never answers: people
explore truth for themselves. (Commentary is *not now*, no longer *never*: map issue #62, below.)

- **One person, one computer** today. Sync between a person's devices, and a teacher sharing a folder, may come later
  (sorted *only keep possible* in #62, never at the cost of working offline): nothing in the foundation may make either
  impossible.
- **One Bible: the KJV.** YLT is archived.
- **One Notebook**, organized by folders.
- **Reference works are curated by the person** (public domain or freely licensed, long-lasting). People do not add
  their own yet. No commentary now (#62 below).
- **Each person keeps their own legend** for what their marks mean, and it must be easy for anyone, including the
  least technical, to make, change and read.

The words for all of it, and what each one means, are in [the glossary](../../../GLOSSARY.md).

### What Wordbench takes in (the person, 2026-12-02, map issue #62)

**Why it exists.** The Bible text is the centre. Its purpose is understanding the text, so the person can obey and love
Jesus and love their neighbour. Every feature grows from the text and is grounded in it, and the person should be more
enthralled with the scriptures than with their phone.

**Mission** (a draft the person accepted for now, to be reworded in their own time):

1. A workbench for searching the scriptures daily, whether those things are so (Acts 17:11).
2. Its aim is understanding (Prov 4:7): loving God and neighbour (Matt 22:37–39), keeping His commandments
   (John 14:15), being a doer of the word (Jas 1:22).
3. The text comes first, and everything is proved by it (1 Thess 5:21; 2 Tim 2:15).
4. No one's interpretation stands between the reader and the text (its verse is the person's to choose).
5. Learning is kept and connected, and past conclusions are searched and tried again (Lam 3:40).

> **Acts 17:11 (KJV)** These were more noble than those in Thessalonica, in that they received the word with all readiness of mind, and searched the scriptures daily, whether those things were so.
>
> **Proverbs 4:7 (KJV)** Wisdom is the principal thing; therefore get wisdom: and with all thy getting get understanding.
>
> **Matthew 22:37–39 (KJV)** 37 Jesus said unto him,  Thou shalt love the Lord thy God with all thy heart, and with all thy soul, and with all thy mind. 38 This is the first and great commandment. 39 And the second is like unto it, Thou shalt love thy neighbour as thyself.
>
> **John 14:15 (KJV)** If ye love me, keep my commandments.
>
> **James 1:22 (KJV)** But be ye doers of the word, and not hearers only, deceiving your own selves.
>
> **1 Thessalonians 5:21 (KJV)** Prove all things; hold fast that which is good.
>
> **2 Timothy 2:15 (KJV)** Study to shew thyself approved unto God, a workman that needeth not to be ashamed, rightly dividing the word of truth.
>
> **Lamentations 3:40 (KJV)** Let us search and try our ways, and turn again to the LORD.

**Who decides what.** The person's own study decides *what* Wordbench does; a newcomer decides *how easy* it is. Depth
is as reachable for someone opening it the first time as for a lifelong student.

**The four core activities**, often in one sitting:

1. **Read and annotate** without interruption; organize later, and reorganizing (changing a Legend style) is simple.
2. **Follow a rabbit trail** from any word or verse to its original word, definitions and other places, then return
   to the exact spot.
3. **Write studies and convictions** connected to the text, found from a verse, a word or a page, and tried again.
4. **Turn studies into documents** to share the word outwardly.

The **Notebook** serves Bible study and faith: studies and a knowledge base of the person's **convictions** (see the
glossary's *conviction* and *doctrine*). It is not a general-purpose Notion.

**Never:** AI inside the app; a social network; pressure or rewards (streaks); an account or the internet for core
study. **Offline always**: every source ships with the app or downloads once and then works offline.

**AI.** No AI inside Wordbench. The app stays easy for an outside AI to use through `wb` and plain files, as at most a
very good search engine; it never replaces reading. Changing this needs its own grilling. A read-aloud voice that
reads the KJV word for word is not interpretation and is allowed.

**Commentary: not now** (was *never*). If it is ever added, it is free to every user, labelled as one person's view,
kept apart from the text, and designed in its own grilling.

**Sources and bias.**
- Each source is shown as it presents itself, and says who made it: name, place, date, and only labels the author
  claimed. A label someone else used appears only as a quote credited to whoever used it. Wordbench never claims to
  know which voices are missing.
- Nothing is ranked or hidden by popularity, belief, or the person's own past conclusions.
- The person weighs history against scripture; Wordbench never gives the verdict. Church history is *only keep
  possible*, with its own research issue.
- **Every source is verified before it is accepted**, automatically: an agent compares every entry with a public scan
  of the original printing, settles each difference against the scan image, and reports the counts; the person only
  accepts or rejects. A source with no public scan is not added. Where the copy came from and how it was checked are
  kept with it. ShareAlike data is fine in its own data files, credited.
- Every translation shows the manuscripts it was made from.

**Against a personal echo chamber.** The text comes first; past work is labelled as the person's, with dates;
convictions can be reopened and keep their history; nothing is hidden for disagreeing. Rechecking is encouraged without
suggestions: a conviction shows the verses it rests on and when it was last checked, and can be restudied in one step;
reminders come only if the person sets them.

**The study grows from what the person makes**, not from hidden learning: earlier work resurfaces through exact
connections; reusable study methods (page templates first) are how the study builds up like skills.

**What earns a feature its place.** Core only if it serves one of the four activities in the person's own study now,
and a newcomer can use it without being taught; serving them but not used yet is *later*; breaking a *never* is *no*.
What supports the app (updates, help, settings, feedback, the site) is core when needed to install, learn, keep current
or report a problem. A new kind of thing (questions, convictions) is tried as a page from a template before it becomes
its own feature. Features are sorted by what they do, never by the current shell.

**Every feature, sorted:** [scope.md](scope.md).

### How it is built (the person, 2026-11-24)

The best Bible software, and the best built: strong, clean and understood. These hold for every change:

- **Free.** Nothing costs money beyond the Claude subscription, recurring or one-time, unless it is truly necessary
  and the person says so. Windows desktop first; the Mac build is kept alive on GitHub's runners at release tags,
  unsigned, until a Mac version is a goal.
- **Quality first, then no waiting.** A test's first job is to catch a real failure of what must be true. Times are
  measured and budgets are alarms, not gates: going over one is a finding, never a reason to weaken a test. Speed comes
  from removing waste (cold builds, repeated work, fixed sleeps), never from testing less.
- **Tests prove use.** Every "what must be true" item is proven by a test that drives the real app, or `wb` where
  there is no window; a unit test may sit beside it, never in its place. The builder breaks the feature once and shows
  the test fails. A flaky test is a bug: it gets a fix ticket ahead of new features, never a retry until it passes.
  (Fixes are paused from 2026-11-30, with exceptions: [the bug-fix pause](../../../docs/turnaround.md#the-bug-fix-pause).)
- **Understood by the person.** Every merge to `main` carries a short note in its commit message: how it works, why
  this way, which practice it follows. Not in code comments. The person's learning track runs with `/teach` in
  `C:\Users\brady\github\wordbench-learning` (not a clone), reading Main's code by path; each place where our code
  differs from good practice comes back as a parking-lot finding and becomes a rule only with the person's go-ahead.
- **Clean.** A check that fails beats a sentence in a document.
- **Built to pass on.** Process documents (`docs/agents/`) stay general enough to lift into other projects; skills
  drawn from this work are a future way to support the person (parked, with licensing and selling).
- **As open as a Bible.** The repository is public; the code has no license yet (all rights reserved) until the person
  chooses one.

### The goals and the rules that keep them

The goals G1–G5 and rules R1–R11 are written in full in [identity](../identity/README.md#goals-and-the-rules-that-keep-them-the-person-2026-11-22-round-3),
where they were decided; they hold for every feature. In short:

| | |
|---|---|
| **G1** Study deeply without losing your way | **R1** Nothing hides (panes never overlap) · ~~R11~~ overturned by #63 (several of the same may be open) |
| **G2** Never lose anything | **R9** Everything can be turned back (history, branches kept) · **R3** Full means the tray |
| **G3** The text comes first | **R7** Controls are glass, reading is paper · **R2** A limit by screen, at most 4 × 3 |
| **G4** Premium in the hand | **R4** What you see while dragging is what you get · **R5** One spring · **R6** One gesture, one meaning · **R8** Never broken |
| **G5** Light everywhere | History keeps steps, not pictures; the phone keeps 14 days |
| (all) | **R10** Every action has a key and a `wb` command |

And the rules that never change ([AGENTS.md](../../../AGENTS.md)): scripture verbatim with its reference; no
interpretation; the study folder is the person's real work (scratch copies only); its formats are this app's to shape
but nothing written is lost; the Bible database is read-only; never lose the reader's place; designed before built;
every core action has a `wb` command; shipped means installed through the updater.

## 2. The frame

Decided by the person in map issue [#63](https://github.com/bradyg7/wordbench/issues/63) (2026-12-02), after six
grilling rounds and three plays of two prototypes; the record, the answer in full and the prototype are in
[the frame folder](../frame/README.md). It replaces identity's desks, bubbles, tray and hidden dock (round 3), which
were never accepted. The words are in [the glossary](../../../GLOSSARY.md).

| Part | What it is |
|---|---|
| **Strip** | The slim bar of apps on the window's edge, left by default on a computer or tablet, movable, with its own space so it never covers the text: Bible, Notebook, Search, Words, Legend, Reading plans, a place for saved setups ([#71](https://github.com/bradyg7/wordbench/issues/71)), the trail, Settings. Always shown by default; hiding it is a setting. |
| **Pane** | A part of the window holding one or more tabs, built by dragging a tab or a pane (by its **grip**) onto any pane's left, right, top or bottom edge, or onto its row to join its tabs; the window's edges make a new column or row; the top edge offers layouts, each box of which is its own place. The others make room live, with no outline; where a split would squeeze a pane too small, that edge joins the pane's tabs instead, so every drop lands. Panes are parted by a hairline, with a wider grab strip to resize. Nothing floats. The reader is a pane like any other. Anything in a list that opens a thing (the trail, a pane's tab list, later the apps' lists) drags into the grid the same way. |
| **Pane row** | One slim row per pane, no title bar: the grip (always shown), plain text labels for its tabs when it holds more than one, a count that lists every tab when they do not fit, ← →, ↖ where it came from, **send to**, **full screen**, ✕. |
| **Tab** | One open thing. No limit; only the person closes them; several of the same thing may be open. ✕ on a pane of several asks "Close all?" (a setting stops asking). At least one reader always stays open. |
| **Opening** | A word in the reader opens its entry as a new tab in the pane beside the reader (made once, then reused): the text is never replaced. A link in a page or entry opens as a new tab in the same pane (a setting may make it in place or beside). Going somewhere (a chapter, a page from a list, an entry from an A–Z) happens in place, with ←. A right-click gives the choices, an icon and one to three words each. |
| **Send to** | A picture of the person's own grid: click any pane's edge or middle. |
| **Full screen** | One tab fills the window for a moment; Esc puts it back; clicking an app ends it first. The one thing that covers. |
| **Trail** | The record of every step: each tab's ← → and ↖, and reopening anything closed where it was (Ctrl+Shift+T, or the trail's list, which also opens as a tab). The whole trail (scrubber, branches, map) is later, in its own issue. "History" is not used in the window. |
| **Themes** | Core: several themes, light and dark (identity's twelve are the start); the default is chosen with the look. The marks and folder colors stay the person's own in every theme. |
| **Saved setups** | A named setup ("devotional": only the reader; "study": the reader, the Notebook, the Concordance) is [#71](https://github.com/bradyg7/wordbench/issues/71)'s, after the main features exist. Until then Wordbench reopens exactly as it was left. |

**Usable space comes first** (the person, 2026-12-04, frame round 7). No pixel goes to chrome a hairline, a hover or
nothing could do instead. What a pane opens (its tab list, its right-click menu) stays inside that pane's edges; in a
pane too small for it, a menu drops its words for icons and a list scrolls inside the pane. Only window-wide things
(Send to's picture of the grid, the trail list, Settings) may cover more than one pane, and they close as soon as they
are used.

**How the rules carry over.** G1–G5 stand. R1 holds for panes (full screen is the one moment that covers, X-19). R2's
limit is replaced: tabs have no limit, and a pane is never squeezed below a readable size. R3 (the tray) is retired:
closing is safe because the trail reopens. R11 is overturned: several of the same thing may be open (#63, Q19). R4
(what you see while dragging is what you get), R6 (one gesture, one meaning), R8 (never broken), R9 and R10 stand;
R5's spring and R7's glass are the look's, carried to the build.

**Built later** (what must be true is written for the new shell; [#69](https://github.com/bradyg7/wordbench/issues/69)
decided to build the window fresh, [the codebase](../codebase/README.md)): dragging smooth everywhere, text that reflows once per move, tabs
without lag, a grip plain to a newcomer, touch as good as the mouse. The phone's frame is designed with the phone app.

## 3. Every standing decision, by area

Each line is a decision that still stands under the new frame, in a few words, with its source. "→" marks where the
frame changes *where* it lives but not *what* it is. Conflicts are in section 4, not here. **(one-way)** marks a
one-way door, listed next.

### One-way doors

Hard to reverse, so each needs the person's review every time, never a sample (turnaround step 3, 2026-11-23). A
change to any of these is designed first and goes to the person; it is never settled by an agent.

- **The study folder's formats**: how pages, marks, margin notes, the Legend, threads and highlights are written, and
  any move of the person's files (one designed move, tried on a scratch copy, after a hashed backup; AGENTS).
- **Where the real study folder is**, and that nothing but an installed release opens it: `github\bible-study-data`,
  `Documents\wordbench-study-data`, the folder the installed app's settings name; the `installed` feature is the only
  exception, built by the release workflow alone (AGENTS, 2026-11-18).
- **The Bible database is read-only**, opened with SQLite's read-only flag (AGENTS).
- **Retired words** stay retired ("thread" is "folder with a color", "note" is "page"); a new word, or a new meaning
  for one, changes [the glossary](../../../GLOSSARY.md) first.
- **A release**: what is tagged, signed and offered through the updater; an update is signed or thrown away (updates).

### The Bible and the reader
- **(one-way)** Scripture is the KJV, verbatim, from the read-only database; YLT is archived (§1, What the app is).
- A click on a verse number or a drag over words shows only the colors, small, beside the verse; a right click is one clean menu (reader A).
- What the person wrote sits in a margin beside its verse, names only, each a link (reader C); the margin is the verse's page (marks, 2026-11-12).
- A plain click on a word opens its card; the Concordance instead is a Reading setting (words W-2, settings).
- KJV+ (Strong's numbers in the text) is a reader view, its form still exploring (kjv-plus).
- → The reader is the **Bible app**; a second reader is another Bible tab, in any pane (#63).

### Marks and the Legend
- One family of marks on the text: highlight, underline (1–3 lines), circle, box, arrow (same chapter), margin note; a mark's kind and color are separate (marks).
- Drawn in a fixed order, highlight beneath, so a chapter with years of marks stays readable; Reading mode quiets them (marks T5).
- **(one-way)** Files: `marks/<BOOK>.json`, `margin/<BOOK>/<chapter>.md`, `settings/legend.json`; old `highlights/` read as highlights, moved once only with the person's go-ahead (marks T15).
- The Legend names what each style means; up to 5 quick styles with keys Ctrl+1–9; Unnamed entries; where used; bulk delete (marks T3, T11).
- Every mark is findable by kind, color, Legend entry, book or date; a filter chip, not marks T12's controls (filters-v2).
- Arrows stay in one chapter, drawn in the gutter (marks T9).
- → **Legend is an app in the strip; marks are made anywhere** (the person, 2026-11-22).

### Words, the Concordance and the books
- The Concordance reads like the printed Strong's: English words A to Z, every place with words around it and the original number; Hebrew and Greek are its tabs (concordance C-1 to C-5).
- Forms (All forms / This word), counts, near: search owns how they are asked (concordance C-6).
- A dictionary entry shows every place, 4 lines a group and "N more" (C-3).
- The word card: lemma, sound, Strong's words, renderings, a count, one door "In the Concordance"; no pin (words W-4 to W-9).
- The verse card: Interlinear, In the Concordance, Definitions, labels never cut (words W-9).
- BDB and Webster's 1913 are books; one entry a page, ← → in number order (books A, exploring).
- → Concordance and lexicons are the **Words app**; an entry picked opens as a **new tab beside** (C-13 stands, #63).

### Search and filters
- One box finds everything and takes commands; it also suggests (search B).
- Verses in results are whole, never cut (search).
- Counts by book with a Sections | Book by book switch (search).
- One filter-chip component for every list; every chip must match, values in one chip match any; no typed filters; chips apply at once; one `--filter "Status is Open"` form in every `wb` list (filters-v2).
- → The box is the **Search app** and Ctrl+K (conflict X-6).

### Pages and the Notebook
- Everything is a page (AGENTS); a page has no place; references in its text link both ways, found by themselves (marks, LIBRARY).
- The block editor, / menu, callouts (Question, Answered, Key point, Note), toggles, columns, the @ chip, Study blocks, Appearance, lock, Copy contents (notebook NB1–NB15).
- A list in a page is a database: a folder's pages as rows, page properties as columns, views and Group by (notebook rows 36, 47; filters-v2).
- The shell: side list as a page tree (Recents, Pinned, Folders, Pages; Templates and Trash at the foot), the page list as a table, open in place, the Trash as a popover (notebook-shell, accepted direction A).
- Only the focused empty line hints "Type / for a block" (fix, 2026-11-22).
- → The Notebook is an **app**: its side list and page live in one tab; a link opens a new tab, "Beside" and "New pane" are a right-click (X-8, #63).

### Folders, saves and the library
- Save is K; a save points, never copies; one tree of folders holding pages and saves, nesting; one thing in several folders or none; saves in no folder are in **Unfiled** (library L-1 to L-3; LIBRARY Open 1).
- A folder may keep a color, shown quietly wherever its things appear; "thread" leaves the window, `wb thread` stays (threads TH-1 to TH-12).
- **(one-way)** Thread files are not moved now; one designed, backed-up move later (TH-2, TH-12).
- A kept verse shows a ribbon at its number (library).

### Questions
- A question is a callout line (`> [!question]`, `> [!done]`) in a page or a margin note; one list with two doors (the one search, a saved list block); answering is a tick and the person's own line, never the app's (questions QN-1 to QN-8).

### Trash
- Deleting gives a toast with Undo (10 s one, 30 s several), then 7 days in the Trash; Erase now and Empty trash ask first; nothing else is erased; deleting a block stays out of the Trash (trash TR-1 to TR-5, AGENTS).
- 30 days from the study folder's next format change ([#68](https://github.com/bradyg7/wordbench/issues/68), 2026-12-08; [study folder](../../../docs/agents/study-folder.md#the-format-to-come)).

### Reading plans
- The plan leads the reader and the day is a checklist; Mark read · next is one step; missed days are a counter; Horner's ten lists ship; a part of a chapter read goes in the log; Reading is a place in the Library (reading-plans).
- → Reading plans is an **app**; where its strip shows is its own design (conflict X-13).

### Documents and tether
- A document is made from a page, a folder, a passage or a lesson; keeps its own choices; Word and PDF slides; the viewer pages with ← →; Looks from pictures; every verse checked, a failure keeps no file; where the file is, is said (documents DC-1 to DC-11).
- Tether finds the scripture a long page names or quotes (named and quoted only, never by meaning); evidence, never a score; nothing attached until Accept, one Undo (tether TG-1 to TG-15; backend built).

### Settings, Help, Keys, findings
- Settings is its own centred menu, not a tab; not every design is a setting (settings, 2026-11-13).
- Help is in that menu: Guide cards per task, Keys as a keyboard (help); the Try button postponed; Help comes last.
- A finding is kept from a small box (Ctrl+Shift+F), tagged with design folder names (findings).

### Feedback
Decided in [#67](https://github.com/bradyg7/wordbench/issues/67) (2026-12-09); needs its own design before it is built.
- A **Send feedback** button, on Windows and Mac, files a GitHub issue through a small free online relay; no GitHub account is needed.
- Feedback is saved on the computer and sent once there is a connection.
- It is filed in a separate private repository (not created yet), since this one is public.
- App version, operating system and its version, and the current screen go with it, all shown before sending; never notes or study files.
- Each old item (the first tester's ten, the parking lot's findings) becomes an open issue, then is checked against the new code.
- A sorting assistant labels and flags duplicates when asked to run; closing anything needs the person's yes.
- No email at first; only if a Wordbench feedback address is ever made.

### Updates, the site, the Mac
- **(one-way)** Nothing installs by itself; a look sends nothing about the person; signed or thrown away; the version before is kept once; a copy built from source does not update; `wb update …` (updates U-1 to U-16).
- The site: Wordbench, free, Windows today, Mac coming; Releases from `docs/releases/*.md` (site S-1 to S-11).
- The Mac app ships unsigned first, universal dmg (mac M-1 to M-6).

## 4. Conflicts, for the person to settle

The interaction table below is the conflicts list, so the review page shows each with a notes box. **Proposed** is the
lead's suggestion; **Settled** is filled in only by the person. The frame's conflicts were settled in map issue #63
(2026-12-02): the Settled cell says how; the proposals that speak of desks and bubbles are history. Six are features'
questions, left open for each app's design.

## Interaction table

### The old frame (rail, panes, tabs)

| # | Where | Past decision | Breaks | What the person sees (proposed) | What changes on disk | `wb` command | Test | Settled |
|---|---|---|---|---|---|---|---|---|
| 1 | minimize | One rail for everything; rail icons by kind | The dock replaces the rail (identity) | The rail is retired. Its icons become the dock's apps; a "book" (Concordance, BDB, Webster's) is opened from the Words app, not its own rail button | None | none | — | [x] #63, 2026-12-02: The strip replaces the rail; a book is opened from Words |
| 2 | minimize | Minimized tabs and folder tabs on the rail | R1, R3 | Retired. A bubble moved off the desk is a **pill in the tray**; there are no minimized tabs | `settings/desks.json` tray | *proposed:* `wb desk tray` | — | [x] #63, 2026-12-02: No minimize and no tray: closing is safe, the trail reopens where it was |
| 3 | minimize, words W-4 | Floating panes and a card's float button | R1 | Retired. A card's float becomes **Open beside** (a bubble); the hover card stays a small popover that holds no work | None | — | — | [x] #63, 2026-12-02: Nothing floats: a card's float becomes a new tab beside, or send to |
| 4 | panels | A tab's title block scrolls away with the body; kind label; foot allowed; two head icons then More | R7 (bar is glass, floats over paper) | Kept as the **bubble's content template**: the kind label moves into the glass bar (the app label), the title block stays at the top of the paper, the foot stays, head icons become the bar's ⋯ | None | — | — | [x] #63, 2026-12-02: One slim pane row replaces the title bar; each app's content layout is its own design |
| 5 | tab-history | Each tab has a back button; a tab opened from another is a copy with its history | (agrees in part) | Each bubble has ← →. A bubble opened from another **starts its own history** and shows ↖ where it came from (not a copy of the other's history), so the two never share steps | `history/` steps | `wb history list --bubble` | — | [x] #63, 2026-12-02: Each tab has its own ← → and ↖; a tab opened from another starts its own steps |
| 6 | command | The top bar: back, forward, the place, the command box holding the front tab's line, the trail line, More | R7, the desks line | Retired as a bar. The **command box becomes Ctrl+K** (a glass box over the desk) and the **Search app** in the dock; the place lives in each Bible bubble's bar; back and forward are each bubble's ← →; the trail line is the history bar | None | `wb` commands unchanged | — | [ ] #63, 2026-12-02: Open: the command bar's design |
| 7 | command C18 | The box dragged off the bar to float | R1 | Retired (Ctrl+K appears where it is wanted) | None | — | — | [x] #63, 2026-12-02: Retired: nothing floats |
| 8 | notebook-shell | Open beside: two pages at most; side peek from a list | R2 is the limit, R1 | **Open beside is a new bubble**, the desk's limit applies (not "two at most"); the side peek becomes a bubble beside | None | — | — | [x] #63, 2026-12-02: A link opens a new tab in the same pane; right-click: Beside, New pane; no limit |
| 9 | concordance C-13 | A word picked opens in a new tab beside | (agrees) | Opens as a **bubble beside** the Concordance bubble (R11: if already open, it lights) | None | — | — | [x] #63, 2026-12-02: A word picked opens as a new tab beside; the same one may be open twice |
| 10 | settings | Layouts as a setting: a grid of saved layouts with keys | Desks | **Layouts become desks**: a saved layout is a desk; Settings › Layouts is retired; a desk can be given a key | `settings/desks.json` | *proposed:* `wb desk new` | — | [x] #63, 2026-12-02: Layouts become saved setups, #71 |

### Where things show

| # | Where | Past decision | Breaks | What the person sees (proposed) | What changes on disk | `wb` command | Test | Settled |
|---|---|---|---|---|---|---|---|---|
| 11 | updates U-1 | The notice is a dot on the rail's Settings gear | The rail is gone | The dot and the download ring sit on **Settings in the dock** (and in the taskbar); with the dock hidden, one dot at the bottom edge where the dock rises | None | `wb update status` | — | [x] #63, 2026-12-02: The dot sits on Settings in the strip |
| 12 | marks, threads TH-5 | The Legend on the rail; the reader's one marks panel (layers, eyes) | The rail is gone | **Legend is an app** (the person); the marks panel opens from the Bible bubble's ⋯ as a glass sheet over that bubble | None | `wb legend` | — | [ ] #63, 2026-12-02: Open: the Bible app's design |
| 13 | reading-plans | The strip leads the reader; the checklist in a pane | Panes are gone | The plan's strip sits in the **Bible bubble's glass bar** while a plan is going; the checklist is the **Reading plans app** | None | `wb plan` | — | [ ] #63, 2026-12-02: Open: the Reading plans design |
| 14 | tether TG-12 | Find scripture… opens the Tether pane as a tab beside the page | Tabs are gone | Opens as a **bubble beside** the page | None | `wb tether` | — | [x] #63, 2026-12-02: Opens as a new tab beside the page |
| 15 | documents DC-6 | The viewer; Present for the whole screen | Present vs full view | The viewer is a bubble; **Present is full view** (rows 55–57), with ← → for slides | None | `wb craft` | — | [x] #63, 2026-12-02: Present is full screen |
| 16 | help | The ? in a pane's head opens Help at its group | Pane heads are gone | The ? lives in each bubble's ⋯ ("Help with this"), opening Help at that app's cards | None | — | — | [ ] #63, 2026-12-02: Open: Help's design |
| 17 | findings | The finding box: small, in a corner, draggable | R1 | The one other **moment over the desk** besides full view: a small glass card that holds no study, gone when sent | `findings/` | `wb finding` | — | [ ] #63, 2026-12-02: Open: the findings' design |
| 18 | search, library | The Library as a directory; the Library's lists (Margin notes, Highlights, Findings) | Apps and the dock | The Library's lists open from the **Workbench (home)** and from Search as bubbles; no separate Library pane | None | `wb find` | — | [x] #63, 2026-12-02: The Library's lists open as tabs, from Search and the Notebook |

### The frame's own questions

| # | Where | Past decision | Breaks | What the person sees (proposed) | What changes on disk | `wb` command | Test | Settled |
|---|---|---|---|---|---|---|---|---|
| 19 | identity rows 55–57 | Full view covers the desk for a moment | R1 | Keep it as the **one named exception** to "nothing hides": the desk is only dimmed underneath and comes back untouched (findings' box, X-17, is the other moment) | None | — | — | [x] #63, 2026-12-02: Kept: full screen is the one moment that covers; Esc returns |
| 20 | minimize, identity | The trail's sittings (a 30-minute gap starts a new sitting) and compaction with age | (agrees) | Kept **inside history**: the map and scrubber group steps into sittings; older steps fold by day (G5) | `history/` | `wb history sittings` (exists) | — | [x] #63, 2026-12-02: Sittings belong to the whole trail, later |
| 21 | AGENTS.md, ui/ | Literata for scripture, Inter for the interface; `tokens.css` | identity row 4 (face open) | Inter stays; the scripture face is chosen in identity row 4; `tokens.css` is regenerated from the twelve themes | `settings/look.json` | *proposed:* `wb settings look` | — | [ ] #63, 2026-12-02: Open: the look's design |
| 22 | minimize | Phone deferred; the desktop first | identity rows 45–46, 53 | The phone's form is designed with each app (cards, the dock shown), but built after the desktop | None | — | — | [x] #63, 2026-12-02: The phone's frame is designed with the phone app, later |
| 23 | LIBRARY.md | The words of the map | New words | Add to the map: **desk, bubble, tray, pill, dock, app, Workbench (home), theme, page surface, full view**; "trail" becomes "history" in the window (`wb history` already is) | `design/LIBRARY.md` | — | — | [x] #63, 2026-12-02: Pane, tab, grip, strip, full screen, send to in the glossary; desk, bubble, tray, pill, dock, rail, float avoided; trail and history are one word, trail |

## 5. How each folder carries forward

| Folder | Carries | Why |
|---|---|---|
| books, concordance, words, kjv-plus | **Keeps** what it shows; moves into the Words and Bible apps | Behaviour and content are frame-free; only "opens in a new tab" and "float" change (X-3, X-9) |
| marks, highlights, threads, library, questions, trash, filters-v2 | **Keeps** | Data, behaviour and the `wb` contracts; where their panels open changes (X-12, X-18) |
| notebook, notebook-shell | **Keeps**, re-fitted | The editor is untouched; the shell lives inside a Notebook tab (X-8) |
| updates, site, mac, documents, tether, reading-plans | **Keeps**, small moves | One placement each (X-11, X-13, X-14, X-15) |
| settings, help, findings | **Reskin** | Glass sheets in the new tokens (X-10, X-16, X-17) |
| reader, search | **Redesign** | Exploring folders, redrawn as the Bible app and the Search app; the reader first |
| minimize, tab-history, panels, command | **Retired into identity** | Their frame is replaced (X-1 to X-7); what stands moves here and into identity |
| identity | **Goals, rules and themes** | Its frame (desks, bubbles, dock, tray) is replaced by [the frame](../frame/README.md), #63 |
| frame | **The frame** | The strip, panes and tabs, the trail, full screen, send to (#63) |

## The order from here

1. The person settles the conflicts above (the review page has a notes box for each).
2. **The Bible app** (the person's first choice; the order is #65's): reader and search's exploring folders redrawn under the
   frame, with marks, following a word and the margin; its interaction table and frames from the demo.
3. Then the Library map's priority order, one app at a time: Words, Notebook, Search, Legend, Reading plans, Settings.
4. Building starts with the shell (the frame, #63) and the Bible app, ticket by ticket; #69 decided: rebuild in part
   (the core and `wb` cleaned up in place, the window built fresh, Rust kept; [the codebase](../codebase/README.md)).

## Rounds

| Round | Date | What | Review |
|---|---|---|---|
| 1 | 2026-11-22 | The first draft: goals and rules (from identity), the frame, every standing decision from 31 folders, 23 conflicts with proposals, how each folder carries forward | pending |

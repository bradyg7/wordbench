# Reader

> **Read [the principles](../principles/README.md) first** (2026-11-22): it says which of this folder's decisions stand under the new frame (desks, bubbles, the dock) and lists any that conflict, for the person to settle.

**State:** accepted (the person, 2026-12-09) · **Prototype:** `prototype/index.html` · Nothing here is built yet. Level 1 is
issue #128; levels 2 and later are their own issues.

To open it: run `node design/features/reader/prototype/data.mjs` once (with `WB_STUDY_DIR` set to an empty folder) to
make `bible.js` from the database, then double-click `prototype/index.html`. Notes and annotations in it are samples,
and nothing is saved. `prototype/columns.html` is the sideways-columns test, kept for the later experiment.

The reader is the app's centre: a chapter in Literata, verse numbers, the person's highlights, thread underlines and
page marks on the words, a selection, KJV/YLT, and a second reader in a pane. It was built before `design/features/`
existed; this folder designs it for the first time, inside the evolving app (the left rail and trail from
[minimize](../minimize/README.md), the Library from [library](../library/README.md)).

## Decisions (the person, 2026-12-09)

These replace anything older on this page that says otherwise. The margin now shows the note's own words, not names.

**The text**
- **One column, one verse to a line**, scrolling smoothly through the whole Bible. Rejected: rows running downward.
- **One chapter at a time** is an option: swipe left and right (arrow keys and a command on the desktop), no big arrows.
- **Sideways columns** are a later experiment, switched on in Settings, with margin notes as small icons. Not in the
  first spec.
- **A drag selects text.** Dragging never moves the page.
- **Text size** is each reader pane's own (Ctrl + and −, Ctrl + wheel, the right-click menu). It changes at once, with
  no stretched preview, and the reader's place stays. No size buttons in the pane's row.
- **Fonts:** Literata (liked best), a Times-like face, a book serif. **Black scrollbars.** Light and dark.
- **Full screen** shows only the text. The strip and pane row come back when the pointer touches the top; Esc leaves.

**Margin notes**
- A margin note is the only way to write on a verse or a chapter. **One note to a verse**; each paragraph is dated on
  its own. A verse that has several notes today shows them as paragraphs.
- Click in the margin and there is only a cursor: **no box, line, handle or date** while writing, and no "Write a note"
  text. Click under a note to add a paragraph. Enter, Esc or a click away finishes; Shift + Enter is a new line.
- A closed long note is cut with "…". Each verse owns its margin space, so opening one never hides another: the text
  below moves down.
- Dates show only on pointing, styled by the app.
- Today's choice between notes in the margin and small icons stays; a narrow pane uses icons by itself.
- A margin note on the chapter sits under its title. **N** opens a margin note.
- Dropped: jots, marking a note as a question, a pane of margin notes. Margin notes must not feel like the Notebook.
- Turning a margin note into a page waits for the Notebook; its sign is tiny.

**Words and annotations**
- A left click does the likely thing; a right click lists the others.
- A click on a word opens its entry in the pane beside, definition first (highlighted words the same). No word card
  and no definition card on pointing.
- Pointing at a highlight shows only its name. Change and Delete are in the right-click menu.
- A click on a verse number, or a drag, shows all the annotation styles with their colors, small, beside the
  selection. A later annotation redesign may change that view.
- Show-on-text only turns annotation styles on and off. Annotations appear at once.

**Also in the reader**
- The Legend ships with the reader (it stays its own app).
- Listen stays. Marking read is a quiet line at the chapter's end, and "Mark read to here".
- The trail counts a place only after 3 seconds on screen.
- "Make a PDF of this chapter" is in the right-click menu.

**Out:** Notes & lookup, the old Interlinear pane, YLT (KJV only, issue 134), pop-up word cards (a movable one is
parked), Add to…, Save, quick capture
(Ctrl + J), the pen, every card on pointing or clicking (the reader goes straight to the pane), the top bar, today's reading strip (to reading plans), the highlights list.

**Choices made in the prototype, accepted with the design (2026-12-09)**
- In icons mode a margin note opens in the pane beside.
- Margins or icons, one chapter, font and theme sit in a Settings tab beside.
- Listen is in the right-click menu.

## Kept from today's reader

The person, 2026-12-09: keep every current feature unless a decision above says otherwise. The prototype showed only
what changes; what it left out is not removed. Read from the app's code (`ui/src`) at `main` 6cd2fe2.

- **The text:** italics, small capitals for the divine name, words of Jesus, psalm titles. A long chapter appears at
  once where it is opened. Paragraphs and the line breaks inside poetry verses go: one verse
  is one line.
- **Place and moving:** reopens at the same verse; back (Alt + Left); Left and Right (and a swipe) land at the top of the
  chapter, in whichever reader has the keyboard; the book and chapter picker; a typed reference goes there; a resize or new text size keeps
  the verse; scrollbars show while scrolling.
- **More readers:** as many reader panes as wanted.
- **A second reader:** a verse opens in a new tab or pane, with the asked verses marked, its own picker and chapter
  turning, its own selection and annotations, and Send to the reader.
- **Selecting:** drag over words; a verse number takes the whole verse; Shift + click takes a span, also across chapters
  of one book. Touch: press and hold, two handles, drag to extend.
- **Annotations:** highlight, underline, circle, box, arrow, margin note; keys H U C B A N and 1 to 6; quick and recent
  styles, any color, naming a new one in the Legend.
- **Signs on the text:** folder colors by verse numbers, the sign for a verse or chapter written on in a page, the `?`
  for an open question, names on pointing.
  The `?` sign for open questions waits for a later phase.
- **Right-click:** on a selection, the annotation actions; on a verse, Open in a new tab, Go to in the reader (second
  reader), Select the verse, Mark read to here, Mark the chapter read, Copy.
- **Copy:** with its reference, in the layout chosen in Settings, also across chapters.
- **Find:** Ctrl + F in the chapter, Enter and Shift + Enter step, Esc closes. Which command keeps this job is settled
  with the commands.
- **Listen:** from the verse at the top; pause, resume, stop, voice, speed; offers Mark read when the plan asks.
- **Reading log and plans:** times each chapter was read and when, the verses read with "Mark read to here", Mark unread, the line beside verses read, the plan's card at the end
  of a reading.
- **The rest:** text size keys (Ctrl + plus, minus, 0), light and dark and themes, full screen (F11), the chapter PDF,
  margin as notes or signs, show or hide annotations, every action also a `wb` command.

**Goes because of a decision above:** the word card, the mark card and the verse card, the "A click on a word opens"
and reader "Cards on hover" settings, the KJV and YLT switch, quick capture and the pen.

**Settled later:**
- Alt + click opens today's word-by-word Interlinear pane. The Concordance design decides its fate.
- Open questions: the idea is kept, for a later phase with annotations or margin notes.
- "Reading mode" (today a switch that hides all highlights and annotations) is not yet defined.
- Find's command.

## What the person said at play

**2026-12-09, round 1.** Wanted smooth scroll; zoom lagged; liked notes in the margin and the small signs; no box or
drag on a note ("I just kind of want to click in the margin"); one chapter at a time should swipe; liked the black
scrollbars, fonts and continuous reading.

**2026-12-09, round 2.** Continuous scroll much better; columns worth having later; a new note should not stack as a
group; too much line, date and box around a note; Enter should close; zoom still lagged; no settings bar.

## What must be true

The person checks these at play. Everything under "Kept from today's reader" holds too.

### Getting there

**1.**
> **You see before:** the app as today · **You do:** turn on "Try the new window" in Settings · **You see after:** the new window, a reader at the verse you were on; the same setting there brings the old window back, and the choice holds after a restart · **You feel:** nothing is lost by trying
> — *for the builder:* **on disk** a window choice in the app's settings · **`wb`** `wb` line for the choice · **proven by** spec: switch both ways, place carried, kept after reload [ ]

**2.**
> **You see before:** the new window · **You do:** look at the strip · **You see after:** Bible, Legend, Settings and the trail; no made-up test content · **You feel:** it is the real app
> — *for the builder:* **on disk** nothing · **`wb`** none: view only · **proven by** spec: the strip's names; frame specs still run on the test app [ ]

### The text

**3.**
> **You see before:** `[one reader]` · **You do:** scroll past the end of a chapter or book, down or up · **You see after:** the next or previous one follows with no break or jump, through the whole Bible · **You feel:** smooth
> — *for the builder:* **on disk** nothing · **`wb`** none: view only · **proven by** spec: scroll across a chapter and a book boundary; the verse on screen does not jump [ ]

**4.**
> **You see before:** `[one reader]` · **You do:** read · **You see after:** one verse to a line, italics, small capitals for the divine name, words of Jesus, psalm titles; no paragraph or poetry breaks; a long chapter appears at once · **You feel:** like a clean page
> — *for the builder:* **on disk** nothing · **`wb`** `wb reader` · **proven by** spec on synthetic fixtures; unit test of the drawing [ ]

**5.**
> **You see before:** `[one reader]` · **You do:** choose "One chapter" in Settings, then swipe or press Left or Right · **You see after:** one chapter alone; each move lands at the top of the next or previous chapter, in the reader that has the keyboard; no big arrows · **You feel:** like turning a page
> — *for the builder:* **on disk** the reading choice · **`wb`** `wb` line for the choice · **proven by** spec: keys and touch swipe; continuous again after choosing it [ ]

### Moving and never losing the place

**6.**
> **You see before:** `[one reader]` · **You do:** pick a book then a chapter from the reader's place name, or type a reference · **You see after:** that verse; the tab's name follows what is on screen · **You feel:** quick
> — *for the builder:* **on disk** nothing · **`wb`** `wb go` · **proven by** spec: picker, typed reference, label follows scrolling [ ]

**7.**
> **You see before:** a reader you have moved · **You do:** press Alt + Left · **You see after:** where you were; a place scrolled past joins the trail only after 3 seconds on screen · **You feel:** never lost
> — *for the builder:* **on disk** nothing · **`wb`** none: view only · **proven by** unit test of the 3 second rule; spec for back [ ]

**8.**
> **You see before:** any reader · **You do:** close and reopen the app, resize a pane, or change the text size · **You see after:** the same verse where it was · **You feel:** never lost
> — *for the builder:* **on disk** the arrangement and each reader's place · **`wb`** none: view only · **proven by** spec: reload, resize, size change keep the first verse on screen [ ]

**9.**
> **You see before:** `[one reader]` · **You do:** open more readers, or right-click a verse and open it in a new tab · **You see after:** each reader has its own place, picker and selection; a verse opened this way is marked · **You feel:** as many as wanted
> — *for the builder:* **on disk** the arrangement · **`wb`** none: view only · **proven by** spec: two readers move independently [ ]

### Looks

**10.**
> **You see before:** `[one reader]` · **You do:** Ctrl and plus or minus or 0, Ctrl with the wheel, or the right-click menu · **You see after:** that pane's text changes size at once, no stretched preview, no size buttons · **You feel:** instant
> — *for the builder:* **on disk** each reader's size · **`wb`** `wb` line for the size · **proven by** spec: two panes, one changes; first verse stays [ ]

**11.**
> **You see before:** `[one reader]` · **You do:** choose a font or theme in Settings · **You see after:** Literata, a Times-like face or a book serif; light or dark; black scrollbars that show while scrolling · **You feel:** yours
> — *for the builder:* **on disk** font and theme · **`wb`** `theme` and a font line · **proven by** spec in light and dark [ ]

**12.**
> **You see before:** `[one reader]` · **You do:** press F11 · **You see after:** `[full screen]`, only text; the strip and pane row come back when the pointer touches the top; Esc leaves · **You feel:** nothing in the way
> — *for the builder:* **on disk** nothing · **`wb`** none: view only · **proven by** spec: enter, reveal, leave [ ]

### Selecting and annotations

**13.**
> **You see before:** `[one reader]` · **You do:** drag over words, click a verse number, or Shift + click a second one · **You see after:** a selection of whole words or verses, also across chapters of a book, with every annotation style and color small beside it; dragging never moves the page; touch holds and drags two handles · **You feel:** exact
> — *for the builder:* **on disk** nothing · **`wb`** none: view only · **proven by** spec: drag, verse number, span across chapters, touch [ ]

**14.**
> **You see before:** a selection · **You do:** click a style, or press H U C B A N or 1 to 6 · **You see after:** highlight, underline, circle, box, arrow or margin note, at once; recent styles, any color, and a new one named in the Legend · **You feel:** instant
> — *for the builder:* **on disk** `marks/<BOOK>.json` as today · **`wb`** `wb mark` · **proven by** spec for each kind; the saved mark read back [ ]

**15.**
> **You see before:** a highlighted word · **You do:** point at it, then right-click · **You see after:** only its name on pointing; Change and Delete in the menu; Delete can be undone · **You feel:** tidy
> — *for the builder:* **on disk** `marks/<BOOK>.json` · **`wb`** `wb mark` · **proven by** spec: change, delete, undo [ ]

**16.**
> **You see before:** a selection or verse · **You do:** right-click · **You see after:** one menu: the annotations, Open in a new tab, Go to in the reader (from a second reader), Select the verse, Mark read to here, Mark the chapter read, Copy, Listen, Make a PDF of this chapter; no Notes & lookup, Add to or Save · **You feel:** everything is here
> — *for the builder:* **on disk** nothing · **`wb`** each line has a `wb` command · **proven by** spec: the menu's lines for each case [ ]

**17.**
> **You see before:** a selection · **You do:** copy · **You see after:** the words with their reference in the layout chosen in Settings, also across chapters · **You feel:** ready to paste
> — *for the builder:* **on disk** nothing · **`wb`** `wb copy` · **proven by** spec: clipboard text on synthetic words [ ]

### Margin notes

**18.**
> **You see before:** `[one reader]` · **You do:** click in a verse's margin (or press N), type, press Enter, Esc or click away · **You see after:** only a cursor while writing: no box, line, handle, date or prompt; then the words beside their verse; Shift + Enter is a new line · **You feel:** like a paper Bible
> — *for the builder:* **on disk** one record per paragraph in the notes as today, each with its own date; empty is not kept · **`wb`** `wb mark note` · **proven by** spec: write, finish each way, read back [ ]

**19.**
> **You see before:** a verse with notes · **You do:** click under them and type; click a long closed one · **You see after:** a new paragraph; long notes are cut with "…", opening one moves the text below and hides nothing; dates show only on pointing; several old notes on a verse show as paragraphs · **You feel:** calm
> — *for the builder:* **on disk** as above; old notes read unchanged · **`wb`** `wb mark note` · **proven by** spec: second paragraph, open long note, no overlap [ ]

**20.**
> **You see before:** a chapter title · **You do:** click its margin or press N there · **You see after:** a note on the chapter under the title · **You feel:** same as a verse
> — *for the builder:* **on disk** as above · **`wb`** `wb mark note` · **proven by** spec [ ]

**21.**
> **You see before:** `[reader and entry beside]` · **You do:** choose icons in Settings, or narrow the pane · **You see after:** small signs in place of the words; a click opens that note in the pane beside · **You feel:** room for the text
> — *for the builder:* **on disk** the margin choice, as today · **`wb`** `wb settings marks margin` · **proven by** spec: both ways to icons [ ]

### Words

**22.**
> **You see before:** `[one reader]` · **You do:** click a word, highlighted or not · **You see after:** `[reader and entry beside]`: the entry, definition first, then the Hebrew or Greek word and its sound, how the KJV renders it, the count of pages that name it, Webster's and (for Hebrew) BDB; the verse stays where it was; no card on pointing or clicking · **You feel:** never lost
> — *for the builder:* **on disk** nothing · **`wb`** `wb word`, `wb strong` · **proven by** spec: entry content from fixtures, text does not move [ ]

**23.**
> **You see before:** `[reader and entry beside]` · **You do:** click another word, or right-click one · **You see after:** a new tab in the pane beside (F2), or the menu's other places · **You feel:** a trail of words
> — *for the builder:* **on disk** nothing · **`wb`** none: view only · **proven by** spec [ ]

### The Legend

**24.**
> **You see before:** `[one reader]` · **You do:** open the Legend from the strip · **You see after:** the Legend beside, as today: its styles and names, and show or hide each; hiding changes the text at once and annotations appear without delay · **You feel:** in control
> — *for the builder:* **on disk** the Legend's file as today · **`wb`** `wb` legend lines · **proven by** spec: hide a style, rename, add [ ]

### Also in the reader

**25.**
> **You see before:** a chapter under a reading plan · **You do:** reach its end, or choose Mark read to here · **You see after:** a quiet line to mark it read, the line beside verses read, the plan's card; Mark unread works; chapter counts and verse counts are kept · **You feel:** kept for you
> — *for the builder:* **on disk** the reading log as today · **`wb`** `wb` reading lines · **proven by** spec: mark, partial, unmark [ ]

**26.**
> **You see before:** `[one reader]` · **You do:** press Ctrl + F, type, press Enter or Shift + Enter, then Esc · **You see after:** matches in the chapter on screen, stepped through, then gone · **You feel:** quick
> — *for the builder:* **on disk** nothing · **`wb`** none: view only · **proven by** spec [ ]

**27.**
> **You see before:** `[one reader]` · **You do:** choose Listen · **You see after:** reading aloud from the verse at the top; pause, resume, stop, voice and speed; offers Mark read when the plan asks · **You feel:** hands free
> — *for the builder:* **on disk** voice and speed on this computer · **`wb`** `wb listen` · **proven by** spec as today's listen spec, in the new window [ ]

**28.**
> **You see before:** a verse with a page or folder on it · **You do:** look at the text · **You see after:** folder colors by verse numbers and the sign for a verse or chapter written on in a page, names on pointing; no `?` sign yet; a click does nothing until the Notebook moves in · **You feel:** connected
> — *for the builder:* **on disk** nothing · **`wb`** none: view only · **proven by** spec on synthetic study data [ ]

### Seams the tests cross

- **Tab content** (`ui/src/shell/content.ts`): the reader, entry, Legend and Settings are apps behind it. It grows only
  so an app can tell the shell its place moved (the tab's name, kept place and trail follow).
- **The place:** one small module turns a reader's place into text and back, and applies the 3 second rule. Unit
  tested.
- **The column:** one module decides which chapters are drawn around the place. Unit tested without a browser.
- **The study folder:** the window writes only through the `wb` command table, as today.

### Lead's calls (2026-12-09)

Made to start the build; the person may change any of them.

- The new window is behind "Try the new window" (frame Q54); the old window stays as it is.
- The frame's tests keep the made-up test app; the app's own window loads the real apps.
- A margin paragraph is one note record with its own date, so no study file format changes.
- The entry has no Concordance door, and Alt + click does nothing in the new window, until the Concordance moves in.
- Reading plans, the Notebook and pages open in the old window only until they move in.

## Tickets

Open tickets are GitHub issues: T1 (#135), T2 (#136), T3 (#137), T4 (#138), T5 (#139), T6 (#140), T7 (#141), T8 (#142),
T9 (#143), T10 (#144), T11 (#145). One pull request on `feature/reader`. Done: none yet.

## Earlier rounds (before the frame)

### Leading design (2026-11-12)

The board and its PDF hold only these windows. Superseded ones are left off the board by the script's `DROP` list (see [lead.py](../lead.py)); their drawings are in git history (commit `0d59600`).

| Part | Leading | Superseded (and by what) |
|---|---|---|
| Today | R1 |  |
| A click and a right click | R2, R3 (A, chosen) | R4, R5 (B, rejected) |
| The margin and one switch | R6, R7 (C, chosen; extended by [marks](../marks/README.md) M25-M28) |  |
| A second reader; a verse alone | R8 (needs more design) | R9 (by [words](../words/README.md) W4, the person's option B, 2026-11-16) |

### What exists today (in code, 2026-11-11)

- `ui/src/reader.ts` draws a chapter in parts (paragraphs, poetry lines, italics, words of Jesus), each word able to
  carry a highlight fill, stacked thread underlines (4px each) and a page's dotted underline; a `?` on a verse number
  with an open question; a chapter title marked when a page is written on the chapter.
- `ui/src/select.ts`: touch — tap a word for its sheet, tap a verse number for the verse sheet, press and hold to
  select; mouse — click a word or verse number for the sheet (a popover when wide), hover cards when `hover on`, drag
  to select. The browser's context menu is turned off in the reader.
- `ui/src/main.ts` `showBar`: a click on a verse number selects the verse and opens the color bar: five colors, the
  three latest threads as chips, and Note, Question, Thread, Copy, Notes & lookup, Open as a tab. In another version
  (YLT) words cannot be selected; a toast says so.
- Second reader: `openSecondReader` opens a place as a tab in a pane.
- `wb` side: `text`, `scripture`, `copy`, `chapter`, `reader`, `books`, `refs`, `parse`; marks through `hl`, `marks`.

### The person's findings that touch it (read only, `bible-study-data/findings`)

| Finding | In short |
|---|---|
| dc65 (2026-11-11) | Click vs right click: a click looks ugly and opens everything; maybe the right click does that and a click shows the highlights, sleekly |
| 32be (2026-11-10) | On selecting a verse, the interlinear option on the toolbar; a clean dropdown with the colors beside it; the bar is obtrusive |
| 5a80 (2026-11-11) | Annotating like an analog Bible: marks as a layer on the text, not pop-ups (underline, circle, a reference in the margin) |
| 64f0 (2026-11-10) | Highlights and thread bars can be hidden, page and question marks cannot: design continuity |
| b59b (2026-11-09) | A second reader should have the same arrows, place button and KJV/YLT, smaller type, no explaining text, a "send to reader" arrow |
| 94a1 (2026-11-06) | A verse opened from a page should open that verse only, with interlinear, Strong's, definitions |
| 605c | Phone/tablet: swipe sideways between chapters (deferred with the phone) |
| 2c00 (2026-11-12) | Opening a verse in another tab from right-click should select that verse |

### Directions (round 1)

- **R1** today, as built.
- **A** (R2, R3): a click shows only the colors, small, beside the verse; the right click is one clean menu (colors on
  top; lookups, writing, keeping), each line a key and a `wb` command.
- **B** (R4, R5): nothing floats; a selection's tools take the top bar's place (colors, Interlinear, Strong's,
  Write, Save, More ▾).
- **C** (R6, R7): what the person wrote sits in a margin beside its verse, names only (a page, a question, a
  thread's name), each a link; one Highlights/marks panel with an eye for every kind of mark, the margin included.
- **R8**: the second reader with the same navigation and version switch, smaller type, Send to reader.
- **R9**: a verse opened alone, with Interlinear / Strong's / Definitions tabs and Read the chapter. Superseded 2026-11-16 by [words](../words/README.md) W4 (the person chose B; decided by overseer from existing decisions).

A and B are alternatives for click/selection; C can go with either.

### Decisions (the person, 2026-11-11)

- **A click colors, a right click asks (A, R2-R3).** A click on a verse number (or a drag over words) shows only the
  colors, small, beside the selection; everything else is in one right-click menu. B (the selection's tools in the
  top bar, R4-R5) was rejected.
- **C goes with A (R6-R7).** What the person wrote sits in a margin beside its verse (names only, each a link), and
  one panel shows or hides every kind of mark, beside A's click and right click.
- **R8 and R9 need more design.** The second reader and a verse opened alone are not accepted as drawn; a later
  round designs them out further.

### Open questions

- ~~Should a plain click on a *word* still open its sheet?~~ Yes: the word card, or the Concordance by the Reading setting ([words](../words/README.md) W-2, decided by overseer from existing decisions, 2026-11-16); struck.
- C: is a margin the "layer" 5a80 means, or should marks drawn by hand (circles, free underlines) be a later round?
- Which marks get an eye (R7), and is the margin one of them?
- Save (K) and Thread in the menu follow [library](../library/README.md) and [threads](../threads/README.md);
  does Thread stay in the menu at all?
- ~~R9: is a verse opened alone a tab of its own, or the verse sheet made larger?~~ Words W4 is that design (2026-11-16); struck. R8 stays for round 2.
- Round 2: A in detail (the menu on a selection of words, the colors after a drag) with C's margin; R8 and R9 further.

### Rounds

| Round | Date | Windows | What it tried | Review |
|---|---|---|---|---|
| 1 | 2026-11-11 | R1-R9 | Today; A click/right click; B top bar; C margin and one switch; second reader; a verse alone | A chosen over B, C goes with A; R8, R9 need more design (2026-11-11) |

### Data the sheets show

| File | Made by |
|---|---|
| `design/content.json` (`num25`, `num25_ylt`, `interlinear`) | generated from the database by `design/build.py`'s content step (`wb text`, `wb interlinear`) |

Scripture and lookups are fetched from the database, never typed. The marks drawn are `build.NUM25_MARKS` (the scratch
study's); the margin shows names of kinds of marks only, no note text.

### Out of scope / later

- Swiping between chapters on a phone (605c): with the phone.
- Highlights by color as topics (b99f): [threads](../threads/README.md) direction C.
- Listen → mark chapter read (2dcf), reading-plan reader (bad6, 540e): [reading-plans](../reading-plans/README.md).

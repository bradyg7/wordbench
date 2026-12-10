# Reader

> **Read [the principles](../principles/README.md) first** (2026-11-22): it says which of this folder's decisions stand under the new frame (desks, bubbles, the dock) and lists any that conflict, for the person to settle.

**State:** prototype (being played, from 2026-12-09) · **Prototype:** `prototype/index.html` · Nothing here is built yet.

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

**Choices made in the prototype that the person has not yet answered**
- In icons mode a margin note opens in the pane beside.
- Margins or icons, one chapter, font and theme sit in a Settings tab beside.
- Listen is in the right-click menu.

## Kept from today's reader

The person, 2026-12-09: keep every current feature unless a decision above says otherwise. The prototype showed only
what changes; what it left out is not removed. Read from the app's code (`ui/src`) at `main` 6cd2fe2.

- **The text:** italics, small capitals for the divine name, words of Jesus, psalm titles. A long chapter appears at
  once where it is opened. Paragraphs go, because every verse is its own line.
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

**Not yet answered:** do the line breaks inside poetry verses go too? (Recommended: yes, one verse is one line.)

## What the person said at play

**2026-12-09, round 1.** Wanted smooth scroll; zoom lagged; liked notes in the margin and the small signs; no box or
drag on a note ("I just kind of want to click in the margin"); one chapter at a time should swipe; liked the black
scrollbars, fonts and continuous reading.

**2026-12-09, round 2.** Continuous scroll much better; columns worth having later; a new note should not stack as a
group; too much line, date and box around a note; Enter should close; zoom still lagged; no settings bar.

## What must be true

Drafted from the decisions; the person checks these at play.

**1.**
> **You see before:** `[one reader]` · **You do:** scroll past the end of a chapter or book · **You see after:** the
> next one follows with no break or jump · **You feel:** smooth.

**2.**
> **You see before:** `[one reader]` · **You do:** make the text bigger or smaller · **You see after:** the new size at
> once, the same verse where it was · **You feel:** instant.

**3.**
> **You see before:** `[one reader]` · **You do:** click in a verse's margin, type, press Enter · **You see after:** the
> note in the margin, no box around it · **You feel:** like writing in a paper Bible.

**4.**
> **You see before:** `[one reader]` · **You do:** drag over words and click a color · **You see after:** the highlight,
> at once · **You feel:** instant.

**5.**
> **You see before:** `[one reader]` · **You do:** click a word · **You see after:** `[reader and entry beside]`, the
> same verse in place · **You feel:** never lost.

**6.**
> **You see before:** `[one reader]` · **You do:** go full screen · **You see after:** `[full screen]`, only text
> · **You feel:** nothing in the way.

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

### What the build must satisfy

Written once the person accepts a direction.

### Out of scope / later

- Swiping between chapters on a phone (605c): with the phone.
- Highlights by color as topics (b99f): [threads](../threads/README.md) direction C.
- Listen → mark chapter read (2dcf), reading-plan reader (bad6, 540e): [reading-plans](../reading-plans/README.md).

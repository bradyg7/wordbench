# The frame: how things share the window

**State:** **accepted** (the person, 2026-12-04, after play 5 and rounds 7–8); decided as map issue #63's answer
(2026-12-02). Next: its *what must be true* items, then the shell's tickets · **Prototype:** run `node design/features/frame/prototype/data.mjs` once (with `WB_STUDY_DIR` set to an empty
scratch folder and `WB_BIBLE_DB` to the database; it writes `data.js`, which is generated and not kept in git), then
open `prototype/index.html` in a browser (prototype 2: a grid of panes built by dragging); `prototype/shapes.html` is
prototype 1 (three shapes) · Nothing here is built yet. · **Map issue:**
[#63](https://github.com/bradyg7/wordbench/issues/63)

How the things Wordbench shows share the window: where the Bible text sits, where a rabbit trail opens, how the apps
are reached, and how the person gets back to the exact spot. The four core activities (read and annotate, follow a
trail and return, write studies, make documents) must each feel natural, and the reader's place is never lost
([principles §1](../principles/README.md#what-wordbench-takes-in-the-person-2026-12-02-map-issue-62)). Every frame
word from identity (desk, bubble, tray, pill, dock) is still unsettled; words are added to
[the glossary](../../../GLOSSARY.md) only with the person's go-ahead.

## Decisions (the person, 2026-12-02)

Written as the grilling answers them, newest last.

- **The reading place is an anchor (Q1).** A click on a word or verse never replaces the Bible text: what it opens
  appears beside it. This keeps devotional and study sittings centred on the word. The person may still, on purpose,
  make any one thing fill the screen (the Notebook especially, while writing) or send it to a chosen place in the
  window.
- **Three shapes are prototyped side by side (Q2):** A tiles (columns, above and below, a tray when full); B a trail
  that slides (the text stays, each step opens to its right, older steps fold to spines); C one page with a side peek
  and tabs. Still open beside them: whether the rail is redesigned or replaced (a Mac-like dock of apps, or something
  else; not limited to that idea).
- **Named saved arrangements are later (Q3).** In core, Wordbench reopens exactly as it was left.
- **The apps are always reachable by default (Q4).** The row of apps shows by default; hiding it is a setting. It must
  never block content or waste space; perhaps it can be dragged to where the person wants it.
- **Each open thing has its own back and forward and a "came from" link (Q5).** The whole-app history (scrubber,
  branches, map) is big but valuable.
- **The apps sit in a slim strip with its own space (Q6).** The text stops at its edge and is never under it; dragging
  the strip to another edge moves it.
- **The strip starts on the left on a computer or tablet (Q7)**, where the rail is today; the bottom is in the
  prototype to compare. The phone's form is its own question.
- **Going somewhere happens in place; following something opens beside (Q8)**, in every app. Picking a passage, a page
  from the Notebook's list or an entry from an A–Z replaces what is shown, with ← back; a word, a verse link or a page
  link followed from inside the text opens beside.
- **Full screen is a moment (Q9).** Any open thing can fill the window; the rest waits untouched behind it; Esc puts it
  back exactly. Still open: what happens when the person clicks another app while in full screen.
- **Send to a place, by an icon (Q10).** Every open thing, the Bible text included, can be sent to a chosen place
  (left or right of the text, full screen, back where it came from), by a clear icon button, never a word, and by
  dragging its title.
- **The whole-app history is later, kept possible, in its own issue (Q11).** The prototype shows only where its button
  sits.
- **Clicking an app while in full screen (Q12):** full screen ends first (the thing springs back to its place), then
  the app opens beside as usual. Opening it full screen on top was rejected: one hidden thing on another.
- **The Send-to icon opens a tiny map of the window (Q13):** spots to click (left of the text, right of the text, full
  screen, back where it came from), no words, a name on hover; like Windows' Snap layouts.
- **The trail and history are one record, called "trail" (Q14).** Each open thing's ← → and ↖ are the trail today;
  the later scrubber, branches and map are "the whole trail". "History" is not used in the window; code keeps
  `history/` and `wb history`. Glossary changed with the person's go-ahead (this answer).
- **The phone's frame is designed with the phone app, later (Q15)**; the computer frame keeps it possible.

### After play 1 (the person, 2026-12-02, round 4)

- **Research decides what it can (the person).** Lessons from the map's research (#47–#50) are built in by default,
  so most questions need not be asked; only what research leaves open goes to the person.
- **A grid of panes built by dragging (Q16).** Drop on any pane's left, right, top or bottom edge to split it; the
  reader is one pane like the others; dividers resize. Replaces A, B and C.
- **Nothing floats (Q17).** Everything lands in the grid; full screen is the one moment that covers. Dragging stays and
  must feel fluid: no grid outlines while dragging (the current app's are disliked); the others make room as it
  moves, "pushing in" as it is dragged, or a choice of layouts as Windows offers. A second window for a second
  monitor is later.
- **Send to shows the person's own grid (Q18):** every pane's four edges and its middle, clickable; the same places
  dragging reaches.
- **Following opens a new one beside, always (Q19).** A click on a word opens its entry in the pane next to the
  reader (made once, then reused). Every click opens a new one, even the same word again: several readers, several
  concordances, several of anything, at different places. No limit; only the person closes them, never the app.
  This overturns identity's R11 (one thing, one bubble per desk).
- **A click opens, a right-click asks (Q20).** A click opens beside at once; a right-click gives a small menu (new
  one beside, here, a new reader). A right-click on ← or → opens that step as a new one beside.
- **Slim and minimal (Q21).** No title bar per open thing; titles are not needed, since the content shows what it is.
  What to grab to drag a pane must be visible and intuitive. (Whether a pane holds several things, and how they are
  switched without a tab row, is asked in round 5.)
- **Tab groups are later (Q23).** Saved layouts may be an expert feature of their own: "my devotional study" opens the
  reader, the Notebook at a new page in a chosen folder, and the Concordance at its start. Perhaps not the frame's.
- **Underlining a word's other places is part of following a word (Q25):** every place of the Greek or Hebrew word in
  every open reader is underlined while its entry is open, and fades when it closes; how it sits with marks is the
  Bible app's question.

### Round 5 (the person, 2026-12-02)

- **A pane can hold several things, switched by small text labels (Q26).** A "word pane" with several entries is the
  value of tabs. A label is only text: a Strong's number and word, a page's name, or the app's name. **No colour dots**:
  an app's colour means nothing elsewhere in the window. Chips only if they are the best way to keep unusable space
  small. **A grip is always there to grab and drag**, and must be plain to a newcomer (a line that only shows on hover
  has the hidden dock's problem).
- **No minimize; closing is safe (Q27).** Because the trail can reopen anything closed, closing costs nothing, so
  minimizing (and folding) is dropped: it needs a visible place to wait, which wastes space. **Reopening what was
  closed, from the trail, is wanted** (the current app cannot). Usable space is maximized above all.
- **Themes are core (Q28).** Added to [scope.md](../principles/scope.md).
- **Saved setups get their own map issue (Q29).** Desks and saved layouts merged: a named setup such as "devotional"
  (just the reader, to read and let the words fill the mind) or "study" (the reader, the Notebook, the Concordance).
  Wanted as soon as possible, but built after the main features (the Concordance, Words) exist. The frame keeps a
  place for it.

### Round 6 (the person, 2026-12-02)

- **The frame's words (Q30)** are added to [the glossary](../../../GLOSSARY.md): **pane**, **tab**, **grip**,
  **strip**, **full screen**, **send to**. Desk, bubble, tray, pill, dock, rail and float are avoided in the window.
  "Saved setup" is left to #71.
- **The principles conflicts the frame settles are marked settled (Q31)**: X-1, X-2, X-3, X-4, X-5, X-7, X-8, X-9,
  X-10, X-11, X-14, X-15, X-18, X-19, X-20, X-22, X-23. X-6, X-12, X-13, X-16, X-17 and X-21 are features' questions
  and go to each app's design.
- **The grid of panes, as played, is #63's answer (Q32).**

### Round 7, after play 4 (the person, 2026-12-04)

- **Each box of a layout is its own place (Q33).** Dragging to the top edge shows the layouts; the box under the
  pointer lights, the pane lands there, and the others fill the remaining boxes in their order. (Prototype 2 always
  put the pane in the first box.)
- **Every drop lands; no "No room here" (Q34).** A pane keeps a minimum size (about 170 × 120 px, so its row and text
  stay usable). Where splitting an edge would squeeze a pane below it, that edge joins the pane's tabs instead, shown
  by the label appearing in its row. The red chip is dropped.
- **A pane's tab list opens inside the pane (Q35)**, right under the count, as wide as the pane and never past its
  edges, with no empty margin; it covers only that pane's text while a tab is picked, and closes on a pick, Esc or a
  click elsewhere.
- **Panes are parted by a hairline (Q36)**, not a 6 px gap: a 1 px line, with an invisible grab strip about 8 px wide
  that shows the resize cursor and lights on hover.
- **Send to from the trail opens beside the trail list (Q37)**, level with the entry clicked; the list stays open until
  a place is picked.
- **Trail entries drag straight into the grid (Q38)**: the whole row, no grip icon. Pressing and dragging turns it into
  its name under the pointer and the list fades so every pane is reachable; a plain click still reopens it where it
  was. The same drop places as dragging a pane.
- **One rule for every list (Q39):** anything in a list that opens a thing (a pane's tab list, later the Notebook's
  page list, Search results) drags into the grid the same way. The shell provides it once.
- **Usable space comes first (Q40)**, a new principle ([principles §2](../principles/README.md#2-the-frame)): no
  pixel goes to chrome a hairline, a hover or nothing could do; what a pane opens stays inside its edges; only
  window-wide things (Send to, the trail list, Settings) may cover more than one pane, and they close once used.
- **In a pane too small for its menu (Q41)**, the right-click menu drops its words for icons (name on hover) and the
  tab list scrolls inside the pane; nothing spills out.

### Round 8, after play 5 (the person, 2026-12-04)

- **Tabs reorder by dragging (Q42).** A tab's label dragged along its pane's row, or within the pane's tab list, lands
  between the labels the pointer is between; the others slide apart live to show where. A tab dropped on another
  pane's row lands at that spot too, not at the end. The layouts now open only at the window's very top edge (as
  Windows' Snap does), so the top panes' rows stay free for tabs.
- **Tab groups stay later (Q43)**, as Q23 set: what a group is depends on saved setups
  ([#71](https://github.com/bradyg7/wordbench/issues/71)) and folders and saves (Q85,
  [#64](https://github.com/bradyg7/wordbench/issues/64)), so they are designed after those. Reordering does not block
  them.
- **Reordering is a browser's (Q44).** A tab's chip pressed and moved along its row stays on the bar and follows the
  pointer, and the other chips slide aside smoothly; nothing else in the pane moves or tints, and no name floats under
  the pointer. Pulled off the row, it becomes an ordinary drag to anywhere in the grid. **Tabs are chips**, each
  plainly its own; their text is never grayed or hidden; the front one stands out by its fill and edge.

## The answer (map issue #63, 2026-12-02)

How things share the window, as the person played it in prototype 2:

- **The strip** of apps sits on the window's edge with its own space (left by default on a computer or tablet), so it
  never covers the text. It holds the Bible, the Notebook, Search, Words, the Legend, Reading plans, a place for saved
  setups (#71), the trail and Settings. No colour dots.
- **Panes** fill the rest, built by dragging. A tab or a pane dropped on any pane's left, right, top or bottom edge
  splits it, and dropped on its row joins its tabs at that spot (so tabs reorder by dragging, in the row or the tab
  list); the window's own edges make a new column or row; dragging to the window's very top edge offers layouts (halves, thirds, wide, quarters), each box its own place. The others make room live, with no
  outline; where a split would make a pane too small, that edge joins its tabs instead, so every drop lands. A pane
  picked up by its grip becomes just its name under the pointer. Panes are parted by a hairline with a wider grab
  strip to resize. Nothing floats. Touch drags as the mouse does. Anything in a list that opens a thing (the trail,
  a pane's tab list) drags into the grid the same way, with no grip.
- **Usable space comes first**: what a pane opens (its tab list, its right-click menu) stays inside its edges, shrinking
  to icons or scrolling in a small pane; only window-wide things (Send to, the trail list, Settings) cover more.
- **Each pane has one slim row**: the grip (always shown), its tabs as plain text chips (when it holds more than one;
  dragged along the row they reorder in place, as in a browser),
  a count listing every tab when they do not fit, ← →, ↖ where it came from, send to, full screen, and ✕. No title
  bar.
- **Tabs** have no limit and only the person closes them. ✕ on a pane of several asks "Close all?" (a setting stops
  asking). The last reader cannot be closed. Several readers, several entries, several of anything, even the same
  one twice.
- **Opening.** A word in the reader opens its entry as a new tab in the pane beside the reader (made once, then
  reused); the text is never replaced. A link in a page or an entry opens as a new tab in the same pane (a setting may
  make it in place or beside). Going somewhere (a chapter, a page from the Notebook's list, an entry from an A–Z)
  happens in place, with ←. A right-click gives the choices, each an icon and one to three words: New tab, Here,
  Beside, New pane (New reader, for a verse). A right-click on ← or → opens that step as a new tab.
- **Send to** shows a picture of the person's own grid: click any pane's edge or middle.
- **Full screen** is a moment: one tab fills the window, Esc returns it; clicking an app ends it first.
- **The trail** reopens anything closed, where it was (Ctrl+Shift+T, or its list in the strip, which scrolls, sends
  each entry to a place, with the picture of the grid opening beside the list, drags each entry into the grid, and
  opens as a tab). The whole trail (scrubber, branches, map) is later, in its own issue.
- **The reader underlines** every place of a Greek or Hebrew word while its entry is in front.
- **Scrolling** takes no space: a thin thumb shows only while scrolling or at a pane's right edge.
- **Themes are core**: several ship, light and dark; the default is chosen with the look.
- **Every open thing keeps its exact spot**, and opening, moving or closing one never redraws the others.

**Carried to the build** (what must be true is written from these before the shell's tickets are cut, now that
[#69](https://github.com/bradyg7/wordbench/issues/69) is answered): dragging smooth everywhere, small panes included; text reflows
once per move, never on every frame; switching and scrolling tabs without lag; the grip plain to a newcomer; touch as
good as the mouse.

## What the person said at play

### Play 1 (2026-12-02): the three shapes

- **Busy, and the place was lost** (not in the text, but elsewhere).
- **Nothing is draggable: the biggest miss.** Dragging panes is a real value of the current app. Send to a place offers
  too few places: the current app sends left, right, top or bottom, or drags a pane out freely. Dragging may be
  clunky and a better way may exist, but at least more places.
- **Every click refreshed every pane.** Opening something must not redraw the rest.
- **B (the trail that slides): rejected.** It looks like wasted space.
- **The tray: not liked.** It is not clear when something goes there. **No limit on how many are open**: as many tabs
  as the person wants, and the person closes them.
- **The reader not closable: liked.** Perhaps it can be minimized (or closed) when other things are open, such as a
  study in the Notebook.
- **Themes are core.** Several themes ship with core ("what good is an app you don't like looking at?"). The person is
  not a fan of Sage, though it was agreed as the default.
- **C (page and peek): unclear what the peek adds.** Its tabs are good, and it lets the reader step aside and come
  back. Tabs should be draggable and groupable, as in a browser (groups, perhaps folders). Where a saved layout goes is
  unclear, but that is later.
- **Ask where to open:** liked from the current app: clicking a verse or link asks: open in the reader, beside, or in
  another reader. Several readers open at once are wanted (different places; later, translations side by side).
- **The title bar is too thick.** Slim it; a loaded thing's title may not need to show all the time (it matters when
  choosing which to go back to). ↖ takes room from the title.
- **Underlining the original word's other places in the reader: loved.** When a word's entry is open, every other
  place of that Greek or Hebrew word in the reader is underlined. How it lives with highlights and marks is open.
- **A Strong's entry shows all its places, sorted** as the current app does, not "first places". Good designs from the
  current app are brought over, not started again.

### Play 2 (2026-12-02): the grid of panes

The person kept to the shell; gripes with features (the entry, the page) wait for their own designs.

- **The right-click menu has too much text.** Each item is an icon and one to three words, quick to understand.
- **A link in a page opens as a new tab in a pane**, not as a new, smaller pane beside: the more space-conscious
  default. A right-click gives the other choices. Opening a new pane on every link makes ← → useless, since plain use
  never needs them; a new pane is for the right-click, or a setting that changes the default.
- **Scroll bars take no space of their own.** Thin, minimal, sharing the pane's space; hidden until the pointer is at
  the pane's right edge or the pane is scrolling; never a white bar with arrows.
- **✕ on a pane with several tabs asks** "Close all tabs?" instead of closing one at a time, with a setting to stop
  asking.
- **The labels scroll** when a pane is too narrow for them; squeezed panes must stay usable.
- **Dragging is not yet smooth:** where panes are small, the space opening for a drop overlaps two others.
- **The words reflowing while panes resize** cause lag, or at least a visual headache.
- **Each entry in the trail has the Send-to icon** at its right, opening the same picture of the grid.

### Play 3 (2026-12-02): the grid, refined

- **A dragged pane becomes a small label with its name** the moment its grip is pulled, so its old text does not stay
  on screen where it was (the cause of the ghosting).
- **Scrolling labels are not obvious**: a newcomer may think they lost their place. They need a plain way to see every
  tab in a pane.
- **Scrolling through tabs feels laggy**; perhaps fixed in the real build.
- **The trail's list scrolls, and can open as a tab of its own.**
- **"New pane" and "New reader" do the same thing for a verse**: one choice, a new reader at that verse.
- **Dragging works with touch** as well as a mouse.
- **No old scroll bar anywhere**: some kinds of tab (the Notebook's page and side list) still showed one.
- **Next: how it is built into the app.** The person asked whether the rebuild question should have come first. The
  prototype decides only what the frame is; whether the code is cleaned up or rebuilt is
  [#69](https://github.com/bradyg7/wordbench/issues/69), which waits on this issue.

### Play 4 (2026-12-04): the grid, before acceptance

- **The layouts always put the pane in the first box**: on halves, the right side could not be chosen.
- **"No room here" is unclear**, and may be a workaround for the code rather than a help to the person.
- **The tab list (the count) spills over other panes**, covers content, sits badly under its arrow and has empty space
  on its left. What a pane opens should stay within it, which raised a principle on usable space.
- **The gray gaps between panes** waste pixels.
- **The trail's Send to** should open beside the trail list, and its entries should drag straight into the grid
  (with no grip icon needed).

### Play 5 (2026-12-04): round 7 built in

- **Tabs should reorder within a pane**; whether this opens tab grouping was asked (Q42, Q43). Nothing else was raised.

## What must be true

Not written yet. Written once the person marks the frame accepted, before the shell's tickets are cut (the main flow:
accepted, then what must be true, then tickets), from *The answer* and *Carried to the build* above. #69, which this
waited on, is answered (2026-12-02).

## Out of scope / later

- Saved setups (desks and saved layouts merged): [#71](https://github.com/bradyg7/wordbench/issues/71).
- The whole trail (scrubber, branches, map): its own issue, later (Q11, Q14).
- Tab groups (Q23); a second window for a second monitor (Q17); the phone's frame (Q15).
- How the code is built, cleaned up or rebuilt: [#69](https://github.com/bradyg7/wordbench/issues/69).
- The principles conflicts that are features' questions (X-6, X-12, X-13, X-16, X-17, X-21): each app's design.

# The frame: how things share the window

**State:** **accepted** (the person, 2026-12-04, after play 5 and rounds 7–8); decided as map issue #63's answer
(2026-12-02). Its *what must be true* items (F1–F27) are drafted and the shell's tickets (S1–S10) agreed (the person,
2026-12-05); building waits for the person's word · **Prototype:** run `node design/features/frame/prototype/data.mjs` once (with `WB_STUDY_DIR` set to an empty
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

### Round 9, what must be true (the person, 2026-12-04)

- **Named states (Q45):** [one reader], [reader and entry beside], [several panes], [pane of several tabs],
  [crowded row], [small pane], [full screen], [trail list open]; added to the glossary with the person's go-ahead.
- **The arrangement is kept per computer (Q47)**, in the app's own settings, not the study folder.
- **The frame's actions get commands (Q48)**, reachable from a terminal (`wb do`, which already sends a line to the
  running app) and from the command bar once it is designed (X-6), as long as their tests stay quick. The old command
  box's window commands are replaced (round 10 sets the list).
- **Everything by keyboard (Q49, F25):** Ctrl+Tab and Ctrl+Shift+Tab switch tabs, Ctrl+W closes one,
  Ctrl+Shift+PgUp/PgDn move one, F6 moves between panes, Send to's picture works with the arrows and Enter (the way
  that is not dragging, WCAG 2.5.7).
- **Resizing reflows once, on letting go (Q50)**; checked at play.
- **The shell tells apps which entries are in front (Q51)**; the reader's underlining is built and proven with the
  Bible app.
- **The strip drags to any edge, and hiding it is a setting (Q52, F26)**, in a late ticket.
- **Switching themes recolours every pane at once, and nothing moves (Q53, F27)**; the picker is the Settings app's.
- Q46 (when the installed app switches to the new shell) is asked again in round 10.

### Round 10 (the person, 2026-12-04 and 2026-12-05)

- **Side by side until the new window replaces the old (Q46, Q54).** The shell is built and merged, hidden while it
  holds only its test app. Once the Bible app has moved in (its own grill, prototype and acceptance, then built to fill
  the shell's tab-content seam in place of the test app), a release adds "Try the new window" in Settings; each app
  that moves in shows there. The new window becomes the default, and the old window's code is deleted, only when every
  current feature has moved in. Daily study never loses an app. Features are tested together as each pair exists in
  the shell; the test app stands in for apps not yet in.
- **The frame's commands act only on what has focus (Q55)**, one short line each, from `wb do "…"` and, once
  designed, the command bar: `tab next|prev|left|right|close|reopen`, `pane next|prev`, `move left|right|top|bottom`
  (the focused pane to that window edge), `layout <halves|thirds|wide|stack|quarters> [left|middle|right|top-left|…]`
  (position words name a box, never another pane), `full` and `full off`, `strip left|right|top|bottom|hide|show`, and
  `window` (prints the arrangement as text). No moving next to another pane by command: with two Notebooks or two
  pages of one name it would have to guess or ask; dragging and Send to (by keyboard too, F25) do it. Revisited when
  the command bar is designed (X-6).
- **Themes by command too (Q56):** `theme <name>`, `theme dark`, `theme light`.

### S1 build calls (the lead, 2026-12-05)

- **Hidden (Q54):** the shell is its own page, `ui/shell.html`, with its code under `ui/src/shell/`; it is not in the build's inputs, so the installed app cannot reach it, and nothing in the current window changed.
- **The pane beside (F1, F2):** made once to the right of the reader's pane, then reused for every later word from that reader, even after other tabs join it; if it is closed, the next word makes it again.
- **A link (F3):** opens as a new tab in the same pane, just after the tab it came from, in front; ↖ on it brings that tab forward while it is still open; ↖ to the exact spot and ← → are S2, and the setting that opens links in place or beside is later.
- **The strip (F6):** a click brings the app's most recently fronted tab forward where it is, or opens it beside the focused pane; a right-click offers one choice, "New one", which always opens another beside the focused pane, and closes on Esc or a click elsewhere.
- **Closing (F16):** a chip's ✕ closes that tab and redraws nothing else; a pane whose last tab closes is removed and its neighbour takes the space; Ctrl+Shift+T reopens the last closed tab in its pane at its old place, else as a new pane on the same side of the same neighbour, else beside the focused pane, in front, at its spot, with its origin remembered; the closed list lives in the workspace and nothing is kept on disk until S8; the last reader shows no ✕ and cannot be closed.
- **The row (F22):** a click on a chip brings that tab to the front at its own spot at once; chips show only when a pane holds more than one tab; the row is one slim line with the grip drawn (not draggable until S3) and a ✕ on each chip; the count, Send to, full screen and the pane's ✕ are later tickets.
- **Accepted gaps (S1 review):** closing a pane's last tab (the pane removed, and its reopen cases) is proven by unit
  tests only, since a one-tab pane shows no ✕ until the pane's ✕ (S6), whose spec covers it in the window; the third
  reopen case (pane and neighbour both gone) cannot happen until S3's dragging, which tests it.

### S2 build calls (the lead, 2026-12-05)

- **A tab's steps (F4):** each tab keeps a list of steps, each a place and its scroll spot. Going somewhere in place
  saves the spot it leaves, makes the new place the tab's current step, and clears the steps ahead (as a browser
  does). ← returns to the step before at its exact spot; → goes forward again at its exact spot. There is no limit.
  A tab closed and reopened (Ctrl+Shift+T) keeps its steps both ways.
- **Going in place stays in the tab's app (F4, F5):** a reader goes to other places in a reader, a page to other
  pages, an entry to other entries. So a tab's app never changes, its label follows its place, and the last reader is
  always a reader. "Here" is offered only for something of the tab's own app.
- **The test app's lists:** each test-app view shows a short "Go to" list of three places of its own app (chapters in
  a reader, pages in Notes, words in an entry, standing in for the A–Z); a click on one goes there in place. Made-up
  words only.
- **← and → in the row (F4):** each shows only while the front tab has a step that way, as ↖ shows only while it has
  an origin (Q40: no pixel to chrome that does nothing). Keys for ← → wait for S9 (F25 does not list them).
- **Redrawing a step:** a new place gets a fresh content element in the same tab (the old one is removed, so an app's
  listeners never pile up) and its spot is set; no other tab or pane is touched.
- **↖ (S1's call, finished):** brings the tab it came from to the front as that tab is now, at its own spot; if that
  tab has since gone elsewhere in place, its own ← gets back.
- **The right-click menu (F5):** a right-click on anything an app marks as openable (a word, a verse-style link, a
  page link, a word link) opens a menu at the pointer, kept wholly inside the pane: New tab (just after this tab, in
  front, ↖ to it), Here (in place, with ←), Beside (the pane beside, made once then reused, as a click on a word),
  New pane (always a new pane right of this one; called "New reader" when the thing is a place in a reader). Each is
  an icon and its words. The app tells the shell what is openable through the tab-content seam; the browser's own
  menu shows elsewhere.
- **A right-click on ← or →:** the same menu without Here (a click on ← or → already goes there): that step opens
  as a new tab, beside, or in a new pane, at that step's spot, with ↖ to the tab it came from, and no steps of its own.
- **[small pane] (F5):** when the menu's words do not fit inside the pane, it becomes one row of icons, each named on
  hover (`title`) and to a screen reader (`aria-label`); four icons fit the smallest pane (about 170 × 120 px). Which
  form, and where it sits, is a small function unit-tested on its own (rules tested where they live).
- **Closing the menu:** a pick, Esc, or a click anywhere else; the first item takes focus, ↑ ↓ move, Enter picks,
  and Esc returns the focus where it was.
- **`wb` and on disk:** none in S2. Q55's list has no ← → line; S9 or the command bar (X-6) decides one. Steps are
  kept on disk with the arrangement in S8.

### S3 build calls (the lead, 2026-12-05)

- **Pointer events, never the browser's drag and drop (F7, F10, F13):** every drag in the shell is pointer events
  with the pointer captured, so a mouse, a pen and (S10) a finger drag the same way, and the operating system's file
  drop (which took the old window's drags, finding 64c7) never sees them. A drag starts only after the pointer moves
  about 4 px, so a click on the grip or a chip still does what it did; Esc cancels a drag and puts everything back.
- **`measure/real-drag.mjs`:** it drives the old window in the real app with the operating system's own mouse. The
  shell is not in the build (Q54), so it cannot reach the shell yet, and the pointer-event call above removes the
  risk it was written for. S3 is proven by Playwright's pointer drags; a real-mouse check of the shell joins the
  frame's end desktop check if the shell can be loaded in the real app by then, else the Bible app's move-in.
- **Where a drop lands (finding the drop):** over a pane's row, it joins that pane's tabs between the chips the
  pointer is between (at the end when the pane shows no chips); over a pane's body, a band along each edge (a quarter
  of the body's width or height, at most 96 px; the nearer edge wins at a corner) splits that side, and the middle
  joins at the end; a band about 12 px wide along the grid's own edges makes a new column or row across the whole
  window (S4 turns the top one into the layouts). Over the strip, over the dragged pane itself, or outside the grid,
  there is no drop: letting go there puts it back as it was.
- **A whole pane dropped on a body or a row** joins with all its tabs, in their order, its front tab in front. A tab
  dropped on its own pane's edge becomes a pane of its own on that side; on its own body nothing changes; along its
  own row, reordering is S5 (in S3 a chip's drag starts once it leaves its row).
- **The others make room live (F7):** while dragging, the grid shows the arrangement as it will be after the drop,
  with the space it will land in left blank: no outline, no tint. The pane or tab dragged is only its name (the front
  tab's label) under the pointer, and its own text is hidden, so no ghost stays. Showing the drop and making it use
  one piece of code, so what is shown is what lands; showing it changes nothing kept. Boxes jump to the new
  arrangement (no animation in S3); smoothness is checked at play.
- **The smallest pane (F8, F13, Q34):** 170 × 120 px. A drop on a pane's edge whose split would leave either part
  smaller joins that pane's tabs instead, at the end of its row; the preview shows the space there among its chips.
  A window edge whose new row or column would squeeze any pane below it is not offered (the pane under the pointer
  answers instead). The rule bounds drops and resizing only: a window too small for its panes (phone widths) still
  draws them smaller.
- **A new pane's share:** split from a pane's edge it takes half of that pane (as S1's opening beside does); at the
  window's edge it takes an equal share of that direction.
- **After a drop:** the moved tab is in front in its pane and that pane has the focus; a pane left with no tabs is
  removed and its neighbour takes the space, as closing does. The pane beside a reader stays the one its words go to
  wherever it is moved, until it is gone. A tab's text is the same element after a move, at its own spot: moving
  never redraws it, and the panes not touched are not redrawn.
- **Hairlines and resizing (F13, Q36, Q50):** a 1 px line between panes, with an invisible grab strip about 8 px wide
  that shows the resize cursor and lights on hover. Dragging it moves only the line between its two neighbours, live
  with the pointer, never taking either below the smallest pane (nor smaller than it already is).
- **Text reflows once (F7, F13, Q50):** while any drag is under way, each tab's text keeps the width it had when the
  drag began (clipped, or with space beside it); letting go (or Esc) frees it, so the text reflows once per move.
- **`wb` and on disk:** none in S3; S9 adds `move left|right|top|bottom` (Q55) and S8 keeps the arrangement. The way
  to move a pane without dragging (WCAG 2.5.7) is Send to (S4) and the keys (S9).

### S4 build calls (the lead, 2026-12-05)

- **The layouts (F9, Q33, Q42, Q55):** five, in this order and by these names (the same words `layout` takes in S9):
  halves (two columns), thirds (three columns), wide (a column twice as wide, then one), stack (one column, then a
  column of two boxes, one above the other), quarters (two columns of two). They are prototype 2's, as played. A
  layout's boxes are counted column by column, top to bottom within a column.
- **Where they open:** S3's band along the grid's top edge (about 12 px) no longer makes a new row across the window; it
  opens the layouts instead, for a pane dragged by its grip or a tab pulled off its row. They show as a small picture
  of each layout, side by side, at the top centre of the grid, over the top panes (a window-wide thing, Q40), shrunk to
  fit the grid's width at phone widths. They stay while the pointer is in the band or over the picture, and go once it
  leaves both; the drops underneath then work as in S3. Esc cancels as in S3.
- **Picking a box:** the box under the pointer lights (the accent), and the grid behind shows the arrangement as it will
  land, by the same code as the drop (S3's preview); letting go there lands it. Over the picture but on no box, or in
  the band, there is no drop: letting go puts everything back.
- **Who goes where (Q33):** the moved pane (or the tab, as a pane of its own) takes the box picked. The other panes fill
  the remaining boxes in their reading order (as the arrangement lists them, left to right and top to bottom), one per
  box. Boxes left empty close up, their neighbours taking the space; panes beyond the boxes share the last box that is
  not the moved one's, one above the other. Each layout's shares are its own (equal, or 2 : 1 for wide); the sizes from
  before are forgotten. The moved tab is in front and its pane focused; text is the same element and reflows once.
- **The smallest pane:** a layout that would leave any pane under 170 × 120 px at the window's size is shown dimmed and
  offers no box (pointing at it lights nothing, letting go there puts it back), as S3's window edges that do not fit
  are not offered.
- **Send to moves the whole pane (F14):** the pane's row has a Send-to icon at its right end, shown only while there is
  another pane to send to (Q40). Moving one tab is by dragging its chip, and later by the trail (S7).
- **The picture (F14, Q13, Q18):** a click opens a picture of the person's own grid under the icon, kept inside the
  window (it may cover other panes: window-wide, Q40), with the grid's shape, at most 320 × 200 px. Every other pane
  has a band along each edge (a third of its picture, at most 24 px, so each place is the 24 px target
  DESIGN_STANDARDS asks for wherever the pane's picture is big enough: review, 2026-12-06) and its middle, each
  clickable; the left and right bands run the pane's full height, so a corner belongs to them (as S3's corners answer
  left or right first); the pane's own place is shown, not clickable. No words in it: each place is named on hover and to a screen reader ("Left of …",
  "Right of …", "Above …", "Below …", "With …", by the front tab's label of that pane), and lights on hover.
- **As if dragged:** a pick moves the pane by the same code as a drop (S3), so an edge too small to split joins that
  pane's tabs, and its name then says "With …". Afterwards the pane is focused and its text reflows once; the panes
  not touched are not redrawn.
- **Closing the picture:** a pick, Esc, or a click anywhere else. The first place takes the focus when it opens; Esc
  gives it back to the Send-to icon. Tab and Enter work because each place is a button; the arrows are S9's (F25).
- **Accepted gap (S4 review):** an open Send-to picture closes when its pane goes; nothing in S4 can remove a pane
  while the picture is open without a click (which closes it first), so the window code is there but unproven until
  S6's pane ✕ (or S9's Ctrl+W), whose spec covers it.
- **`wb` and on disk:** none in S4. S9 adds `layout <name> [box]` and Send to by the arrows (Q55, F25); S8 keeps the
  arrangement.

### S5 build calls (the lead, 2026-12-06)

- **Reordering along the row (F11, Q42, Q44):** a chip pressed and moved more than 4 px (S3's start distance) while
  the pointer stays in its row reorders: the chip stays on the bar and follows the pointer sideways only (held
  between the first chip's left and the last chip's right), raised by a soft shadow; the other chips slide aside by
  its width live, with a short slide (about 150 ms; none under `prefers-reduced-motion`), to show where it will land.
  It lands among the others by its centre: after every other chip whose centre is left of its own. No name follows
  the pointer, nothing else in the pane moves or tints, its text is not redrawn or frozen, and no text is selected.
  Letting go puts it there, in front, its pane focused (even where it started: a drag is not a click). Esc puts the
  chips back and changes nothing, and the click after it is swallowed, as in S3.
- **Off the row:** the row is S3's (leaving the row's box, on any side, turns the press into S3's drag of that tab,
  the chips put back first). Once it is an S3 drag, its own row is a row like any other: over it, a space opens among
  its chips and the drop lands there, in front (S3 had "its own row means no change"; that is now a reorder). Its own
  body's middle still means no change.
- **[crowded row] and the count (F12, Q35, Q40):** chips keep their natural width (at most 160 px, ending in "…" with
  the full name on hover, as S1); when they do not all fit, the chips scroll sideways inside the row (no scroll bar,
  no fade) and the count shows after them: the number of tabs and a small ▾, named "Every tab in this pane" on hover
  and to a screen reader with the number. It shows only while the chips do not fit (Q40), checked whenever the row's
  width or its chips change. The front tab's chip is scrolled into view whenever it comes to the front. Reordering
  along a crowded row moves among the chips in view; it does not scroll the row (the list reaches the rest).
- **The tab list (F12, Q35, Q41):** a click on the count opens it inside the pane, right under the row, from the
  pane's left edge to its right with no margin, at most as tall as the pane's body and scrolling inside past that, so
  it never leaves the pane, in the smallest pane too (170 × 120). One item per tab, in the row's order, each the tab's
  label (ending in "…", the full name on hover) and at least 24 px tall; the front tab marked as its chip is (fill and
  accent edge). Where it sits and how tall is a small function, unit-tested on its own (rules tested where they live).
- **Picking and closing:** a click on an item brings that tab to the front as a chip click does (F22), its chip
  scrolled into view, and closes the list, the focus going to that tab. The front tab's item takes the focus when the
  list opens; ↑ ↓ move (wrapping round), Home and End go to the ends, Enter picks, Esc closes and gives the focus
  back to the count, Tab closes. Esc while an item is held in the list only puts the items back; the list stays open
  (review, 2026-12-06). A click anywhere
  else (the count again included), or any change to the arrangement (a drop, a resize, a tab opened or closed), closes
  it, except a reorder in the list itself.
- **Dragging in the list (F12, Q39):** an item pressed and moved more than 4 px while the pointer stays in the list
  reorders as the row does, up and down: it follows the pointer, the others slide aside, it lands by its centre, in
  front. The list stays open after a reorder (it is not a pick), redrawn in the new order. Pulled out of the list, the
  list closes and the press becomes S3's drag of that tab (dropping as F10; Esc puts everything back).
- **Rules where they live:** where a chip or an item lands (by its centre among the others) and how far each other
  one slides is one small function used by the row and the list, unit-tested; the move itself is the workspace's
  (order, front, focus, nothing else changed, the window told once), unit-tested; the specs prove the journeys.
- **Not in S5:** a ✕ per item in the list (closing is the chip's ✕, F16); the row scrolling while a chip is held at
  its end; moving a tab by keys (Ctrl+Shift+PgUp/PgDn) and `tab left|right` (S9, F25, Q55); touch (S10); keeping the
  order (S8). **`wb` and on disk:** none in S5.

### S6 build calls (the lead, 2026-12-07)

- **Which tab goes full screen (F15, Q9):** the front tab of the pane whose full-screen icon was clicked, or, by
  Ctrl+Enter (⌘+Enter on a Mac, as Ctrl+Shift+T), the focused pane's front tab. Ctrl+Enter again, or Esc, ends it.
- **The icon (F15, Q40):** in the row, after Send to, named "Full screen" on hover and to a screen reader; shown only
  while there are two or more panes, as Send to is (with one pane there is nothing to cover, so Ctrl+Enter then does
  nothing). In full screen it becomes "Back from full screen (Esc)", with its own icon.
- **What fills (F15, the glossary's [full screen]):** that one tab covers the whole grid; the strip stays where it is,
  so an app can still be clicked (Q12). The full-screen tab keeps a slim row with only ← →, ↖ and the icon back: no
  grip, no chips, no count, no Send to, no ✕, and no hairlines, so nothing in full screen is dragged or closed.
- **Back exactly (F15):** full screen is a state of the workspace (its seam lists "full screen"), not of the window:
  entering and leaving change nothing else, so after Esc `where()` is what it was before (sizes, order, front tabs,
  focus, spots). In the window the other panes are hidden, never redrawn: the same elements, at the same spots,
  come back. The tab's text is the same element in full screen and after, at its own spot, and reflows once each way.
  The full-screen tab has the focus while full; afterwards its pane is focused, as before.
- **Esc's order:** an open menu, list, picture or question (and a drag) takes Esc first, as now; only an Esc with none
  open ends full screen. Ctrl+Enter (⌘+Enter) with one of them open closes it first, picking nothing, then starts or ends
  full screen as usual (the lead, 2026-12-07).
- **What ends it first (Q12's rule, made general):** anything that opens a tab or changes the arrangement ends full
  screen first, then happens as usual: an app clicked in the strip (F6) or its "New one", Ctrl+Shift+T, a word or
  link followed from the tab (beside, a new tab, a new pane, from a click or the right-click menu). Going in place
  (Here, a "Go to" place, ← →) keeps full screen, since the same tab stays. ↖ ends it and brings the tab it came from
  forward, since that is another tab.
- **Not kept:** full screen is a moment, so S8 reopens the window without it. **`wb`:** S9's `full` and `full off`
  (Q55).
- **The pane's ✕ (F17):** at the row's right end, after the full-screen icon, named "Close pane" on hover and to a
  screen reader. It is not shown on the pane that holds the last reader (that pane cannot be closed whole; its other
  tabs close by their chips), so the window always keeps its reader.
- **One tab, no question:** a pane of one tab closes at once (S1's accepted gap: the pane removed and its neighbour
  taking the space is now proven in the window). Only a pane of several tabs asks.
- **"Close all?" (F17, Q35, Q40):** a small box inside the pane, right under its row, as wide as the pane, covering
  the top of its text, never past its edges, in the smallest pane (170 × 120) too (scrolling inside past that, as the
  tab list does). It holds the words "Close all?", the tick box "Don't ask again", and two buttons, "Close all" and
  "Cancel", each at least 24 px tall. "Close all" takes the focus (closing is safe: each tab is reopenable); Enter
  picks it, Esc or Cancel closes the box and gives the focus back to the pane's ✕. A click anywhere else, or any
  change to the arrangement, cancels it. One question open at a time.
- **Closing all:** one workspace command (`closePane`), told once: every tab goes to the closed list, last to first,
  so Ctrl+Shift+T brings them back one by one in their order, the first into a new pane where the pane was (S1's
  reopen cases). The pane is removed and its neighbour takes the space.
- **The setting (F17, "a setting stops asking"):** "Don't ask again" ticked and "Close all" picked turns asking off;
  ticked and Cancel changes nothing. Off, the pane's ✕ closes at once. It is a setting of the shell's, kept in memory in
  S6, kept on disk with the arrangement in S8 (Q47), and turned back on in the Settings app once it moves in; S6 has no
  other way back but a reload.
- **A row too narrow for its icons (build, 2026-12-07):** with full screen and the pane's ✕ added, a pane near the
  smallest (170 px) showing ← → ↖ and the count cannot fit every icon at 24 px. When they do not all fit, Send to and
  full screen are the first to go from that row (both stay reachable: Send to by dragging the grip, full screen by
  Ctrl+Enter); the grip, the count, ← → ↖ and ✕ always stay, each at least 24 × 24 px, and nothing spills past the
  pane's edge. Whether they fit is a small function, unit-tested; a spec checks the 170 px pane.
- **Send to's picture goes with its pane (S4's accepted gap):** the spec opens a pane's picture, then closes that pane
  without a pointer press (by keyboard, on its ✕), and checks the picture is gone and nothing is left focused in it.
- **`wb` and on disk:** none in S6 but the setting in memory. Q55 has no line for closing a pane; S9 adds
  `pane close` (the focused pane, never asking: a typed command is deliberate and every tab is reopenable) (the person agreed,
  2026-12-07).

### S7 build calls (the lead, 2026-12-07)

- **The trail's button (F18, The answer's strip):** the strip gains one button after the apps, "Trail" on hover and to
  a screen reader, with a path icon. A click opens the trail list, and a click again closes it; a right-click does
  nothing of its own (no "New one": the trail is not an app with places). It is shown always, as the apps are.
- **The trail list ([trail list open], Q40):** a window-wide thing, opened beside the strip at the top of the grid,
  about 280 px wide, at most as tall as the grid and scrolling inside past that, covering the panes under it. It lists
  every closed tab, newest first, each by its tab's label (the chip's, ending in "…" with the full name on hover), at
  least 24 px tall; a pane closed whole lists each of its tabs. With nothing closed it says "Nothing closed yet". Its
  head holds the tab icon (F19). It changes as tabs close or reopen while it is open.
- **A click reopens where it was (F18):** any entry, not only the newest, by the same rules as Ctrl+Shift+T: its pane at
  its old place if that pane is open, else a new pane on the same side of the same neighbour, else beside the focused
  pane; in front, at its spot, with its ← → steps and its origin. The entry leaves the list, and the list closes (used
  once, Q40). Ctrl+Shift+T still takes the newest entry. Reopening ends full screen first, as Ctrl+Shift+T does.
- **Keys in the list:** the newest entry takes the focus when it opens; ↑ ↓ move (wrapping round), Home and End go to
  the ends, Enter reopens, Esc closes and gives the focus back to the trail's button. Each entry's Send-to icon is a
  button of its own, reached by Tab. A click anywhere else closes the list.
- **Send to from the list (F18, Q37):** each entry has a Send-to icon at its right end, always shown (not on hover only:
  the grip's lesson, Q26). A click opens S4's picture of the grid beside the list, to its right, its top level with the
  entry (moved up to stay inside the window; on the list's left if the right has no room). Every pane is a target (none
  is the entry's own), edges and middle, named as in S4. The list stays open while the picture is; a pick reopens the
  entry at that place by the same code as a drop (F10), and closes both. Esc closes the picture first and gives the
  focus back to the entry's icon; a second Esc closes the list. Where the picture sits is a small function,
  unit-tested (rules where they live) and added to Stryker's list.
- **Dragging an entry (F18, Q38):** the whole row, no grip. Pressed and moved more than 4 px, it becomes S3's drag: its
  name under the pointer, and the list fades (and lets the pointer through) so every pane is reachable, the layouts at
  the window's top edge included. A drop lands as F10, the tab coming back with its spot, steps and origin; the list
  then closes. Esc, or letting go where there is no drop, puts everything back: the entry stays in the list, which is
  shown again. A drag ends full screen when it starts (the grid must be reachable).
- **In the workspace:** reopening a given entry, the closed list newest first (for the list and the trail tab), and a
  move of a closed entry (for `drop` and `preview`, so what is shown is what lands) are workspace commands, unit-tested
  there; the closed list stays in memory until S8.
- **The trail as a tab (F19):** the list's head has a tab icon, "Open as a tab" on hover and to a screen reader. A click
  opens the trail as a tab of the shell's own ("Trail" its label), just after the focused pane's front tab, in front,
  and closes the list; if a trail tab is already open, it is brought to the front where it is instead (as a strip click
  does, F6). The tab lists the same entries and acts as the list does: a click reopens (the tab stays), each entry's
  Send to opens the picture beside it (on the tab's right if there is room, else its left, level with the entry), and
  entries drag into the grid. It has no places, so no ← → and no "Go to"; it closes, moves, reorders and reopens as any
  tab. It is a tab of the shell's, not an app in the strip.
- **Any list's items (F20, Q39):** the shell provides the drag once: an app marks an item of a list that opens a thing
  (the app and place it opens) through the tab-content seam, and the shell makes it draggable, by the same code as the
  trail's entries. In the test app every "Go to" item is such an item: a click still goes there in place (F4);
  dragged more than 4 px into the grid, it opens there as a new tab (F10), at the top, with ↖ to the tab whose list it
  came from; Esc or a drop on nothing changes nothing. A list in a full-screen tab ends full screen when the drag
  starts. The pane's tab list keeps S5's own drag, which already does this.
- **Not in S7:** a right-click menu on trail entries; removing an entry without reopening it; the whole trail (Q11);
  Send to's arrows (S9, F25). **`wb` and on disk:** none in S7; S9's `tab reopen` takes the newest entry (Q55 has no
  line for a given one); S8 keeps the closed list with the arrangement.

### S8 build calls (the lead, 2026-12-08)

- **Where it is kept (F23, Q47):** in the window's own storage (`localStorage`, one key, `wb.shell.arrangement`), as
  the old window keeps its panes (`ui/src/dock.ts`). In the installed app that is the app's own data folder on this
  computer (WebView2's), never the study folder, so nothing is synced, backed up with the study or seen by `wb study
  check`. It is JSON with a version number (`version: 1`); a later change of form reads the old one.
- **The seam (Seams, "Keeping the arrangement"):** a store is two calls, load (what was kept, or nothing) and save. Two
  adapters: the real one over `localStorage`, and one in memory for the unit tests. The workspace gives what to keep
  (a snapshot) and is made again from one; reading a snapshot back, and what it drops (below), is a small function in
  plain TypeScript, unit-tested through the in-memory store and added to Stryker's list.
- **What is kept:** the grid (its columns and rows and each one's share, so a window of another size keeps the
  proportions; S3's smallest-pane rule bounds drops, not reopening); each pane's tabs in their order and which is in
  front; which pane has the focus; each tab's app, place, spot, its ← and → steps (each with its spot) and its ↖ (the
  tab it came from); which tab of each app was fronted last (F6's strip click); the pane beside each reader (F2); the
  trail tab, as any tab; the closed list, whole and in its order, each entry with where it was (so Ctrl+Shift+T and the
  trail list reopen it where it was after a restart too); and the shell's setting "Don't ask again"
  (`askBeforeClosingPane`). No limit is put on any of them, as none is put in memory (Q19, Q27).
- **What is not kept:** full screen (a moment, S6: the window reopens without it, the tab back in its pane); anything
  open for a moment (a menu, a tab list, Send to's picture, "Close all?", the trail list) and a drag under way. The
  layouts are not a state of their own: a layout picked is kept as the grid it made.
- **When it is saved:** at once after every change the workspace tells of (`subscribe`) and after the setting changes;
  a scroll spot, which tells nobody (`setSpot`), is saved about a second after scrolling stops; and everything is saved
  when the page hides (`pagehide`, and `visibilitychange` to hidden), so closing the window keeps the last spots. A
  save that the storage refuses (full, or switched off) leaves the window working as it is, keeps the last good copy,
  and shows nothing (as `dock.ts`).
- **Opening:** the shell loads the kept arrangement before it draws, and draws it once; nothing kept (the first run, or
  a test's fresh context) opens one reader at its home, as now. What was kept but cannot be read (not JSON, an unknown
  version, a grid that does not hold together, a pane with no tabs) is set aside whole: the window opens as on a first
  run, and the next save replaces it.
- **A kept tab whose app no longer exists** (not among the apps the shell is given, the trail apart) is dropped with
  its steps, from the grid and from the closed list; a pane left with no tabs is removed and its neighbour takes the
  space; a front tab or focus that pointed at it moves to the pane's first tab or the first pane; a ↖ that pointed at
  it is dropped; the pane beside a reader that is gone is forgotten. If no reader is left, one opens at its home as a
  new pane at the grid's left, in front and focused, so the window always keeps its reader (F17).
- **A kept place that no longer exists** (a page deleted, say) is the app's to show: the shell keeps the place as it
  was and the app draws it. The test app draws any place.
- **`wb` and on disk:** on disk, the one key in the window's own storage above; the study folder is never written.
  **`wb`:** none in S8 (the shell is hidden, Q54); S9's `window` prints the arrangement. The S6 spec that reloads to
  turn "Don't ask again" back off changes: after S8 the setting survives a reload.
- **Proven by:** unit tests through the in-memory store (save, then a new workspace from what was saved, `where()` the
  same; each drop above); one spec, `frame-keep.spec.ts`, that arranges the window (several panes, a crowded pane with
  its tabs reordered, ← → steps, a scrolled tab, a closed tab, "Don't ask again", full screen on), closes the page and
  opens a new one in the same browser context, and sees it exactly as left (rects, tabs, front, focus, spots, steps,
  the trail's list, the setting) with full screen ended.

### One pull request for the frame (the person, 2026-12-05)

- No pull request per ticket. Each ticket is built, reviewed (`/code-review`, then the `reviewer` agent) and pushed on
  `feature/frame` (the quick checks run on every push); one pull request to `main` opens after S10, with the frame's
  end checks (`measure/frame.mjs`, the 20-run proof on GitHub, the desktop check), and merges on the person's yes.
- Each ticket's session starts the next ticket's session when its work and review are done, until S10.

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

**Draft (2026-12-04), for the person to check.** Written from *The answer* and *Carried to the build*; the person checks
and rewrites the first four lines of each; the builder fills the last line. The bracketed states are proposed for
[the glossary's named states](../../../GLOSSARY.md#named-states) and are added there only with the person's go-ahead.
Every item has all seven feel qualities; *You feel* names those most at risk. Items that need an app (a word, a verse)
are proven first with the shell's test app and again when the Bible app moves in (#69, Q4).

### Opening and going

**F1. Open a word beside the text**
> **You see before:** [one reader]
> **You do:** click a word
> **You see after:** [reader and entry beside]: the word's entry in a new pane right of the reader; the text is not
> replaced and keeps its spot
> **You feel:** Instant; Steady (the reader does not redraw)
> — *for the builder:* **on disk** nothing in S1; the arrangement is kept in S8 · **`wb`** none in S1; the frame's commands come in S9 (Q55), whose `window` prints the arrangement a word makes; opening a word is the app's own click · **proven by** `ui/unit/workspace.test.ts` ("a word opens its entry in a new pane to the right of the reader, which keeps its tab (F1)"); `ui/tests/frame-skeleton.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a word opens its entry beside the reader, another as a tab, a link after it; the reader is not redrawn": the reader's text nodes are the same nodes after); panes not touched keep their nodes (the reader's text nodes are the same nodes after, in the same spec); timing: `measure/frame.mjs`, once after S10

**F2. Open another word**
> **You see before:** [reader and entry beside]
> **You do:** click another word, or the same word again
> **You see after:** [pane of several tabs]: a new tab in the pane beside, in front; the earlier entries stay
> **You feel:** Instant; Steady
> — *for the builder:* **on disk** nothing in S1; the arrangement is kept in S8 · **`wb`** none in S1; S9's `window` prints the pane and its tabs; opening a word is the app's own click · **proven by** `ui/unit/workspace.test.ts` ("the pane beside is made once, then reused for every later word, even after other tabs join it (F2)", "when the pane beside is closed, the next word makes it again", "readers in one pane share the pane beside it; a reader in its own pane gets a pane of its own beside it"); the same spec (second word, and the same word again, as tabs in the pane beside); panes not touched keep their nodes (the reader's text nodes are the same nodes after, in the same spec); timing: `measure/frame.mjs`, once after S10

**F3. Follow a link inside an entry or a page**
> **You see before:** [pane of several tabs], a page or entry in front
> **You do:** click a verse link, page link or word link in it
> **You see after:** a new tab in the same pane, just after the one it came from, in front, with ↖ pointing back
> (a setting makes links open in place or beside instead)
> **You feel:** Clear (↖ shows where it came from)
> — *for the builder:* **on disk** nothing in S1; the arrangement is kept in S8 · **`wb`** none in S1; opening a link is the app's own click, and S9's `window` prints the pane's tabs · **proven by** `ui/unit/workspace.test.ts` ("a link opens a new tab in the same pane, just after the one it came from, in front, remembering it (F3)", "the tab it came from is not offered once that tab is closed, and is again when it is reopened"); `ui/tests/frame-skeleton.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a verse-style link, a page link and a word link each show their place in front"; ↖ shown and clicked in the first spec); panes not touched keep their nodes (the reader's text nodes are the same nodes after, in the same spec); timing: `measure/frame.mjs`, once after S10

**F4. Go somewhere in place, and come back**
> **You see before:** any tab
> **You do:** pick a chapter, a page from a list or an entry from an A–Z; then ←, then →
> **You see after:** the same tab shows the new place; ← returns to the exact spot it left (scroll included); →
> goes forward again
> **You feel:** Steady (the spot is exact)
> — *for the builder:* **on disk** nothing in S2; a tab's steps are kept with the arrangement in S8 · **`wb`** none in S2; Q55's list has no ← → line, so S9 or the command bar (X-6) decides one · **proven by** `ui/unit/workspace.test.ts` ("going somewhere in place changes the tab's place and nothing else; the new place starts at the top (F4)", "← returns to the step before at its exact spot, and → goes forward again at its exact spot (F4)", "a spot left at while going back is the one → returns to", "going somewhere clears the steps ahead, as a browser does (F4)", "going to the place a tab is already at is not a step", "there is no limit to the steps", "each tab has its own steps, and a step tells the window once", "a tab closed and reopened keeps its steps, both ways (F4, F16)", "↖ brings the tab it came from forward as that tab is now; its own ← gets back (F3, F4)"); `ui/tests/frame-steps.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("going somewhere in place from a scrolled tab: ← returns to its exact spot, → goes forward at its own; no other pane is redrawn": the reader's text nodes are the same nodes after, the old place's element is gone; "the reader goes to another place in place, and ← brings back the same spot; a name on ← and → says where it goes"); timing: `measure/frame.mjs`, once after S10

**F5. Ask where to open**
> **You see before:** any tab with a link or word
> **You do:** right-click it (or right-click ← or →)
> **You see after:** a small menu inside the pane, each choice an icon and one to three words: New tab, Here, Beside,
> New pane (New reader, for a verse); in [small pane], icons only, named on hover
> **You feel:** Clear; Familiar
> — *for the builder:* **on disk** nothing in S2 · **`wb`** none in S2; the menu is a pointer's choice and Q55's list has no line for it · **proven by** `ui/unit/menuplan.test.ts` ("something of the tab's own app offers New tab, Here, Beside and New pane, in that order", "something of another app has no Here, since a tab never changes its app", "a place in a reader says New reader instead of New pane", "← and → have no Here, since a click on them already goes there", "every choice is one to three words", "words show while the menu's words fit inside the pane, icons when they do not (Q41)", "near the right or bottom edge the menu moves back so it stays wholly inside the pane", "in the smallest pane, 170 by 120, words that are wider or taller than it give icons, and words that fit stay words", "a menu bigger than the pane starts at the pane's own corner rather than before it"); `ui/unit/workspace.test.ts` ("a step opens as a new tab just after the tab, with its spot, its origin and no steps of its own (F5)", "a step opens beside, at its spot, in the pane beside", "New pane is always a new pane right of the tab's pane, never the pane beside (F5)"); `ui/tests/frame-steps.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a link and a word each open a menu inside their pane; the first choice has the focus, the arrows move it and Enter picks", "Esc closes the menu and gives the focus back to the thing right-clicked, else to the tab; Tab closes it too; a right-click on it shows no browser menu" (which also checks a click away closes it and the browser's own menu shows elsewhere), "each choice lands where it says: here in place, beside, and a new pane right of this one", "a right-click on ← opens that step as a new tab at its spot, with ↖ to the tab and no steps of its own", "in a small pane the menu is one row of icons, each named, and wholly inside the pane": each icon named by title and aria-label and at least 24 by 24 px); timing: `measure/frame.mjs`, once after S10

**F6. Open an app from the strip**
> **You see before:** any grid
> **You do:** click an app in the strip; right-click it for a new one
> **You see after:** that app's tab comes to the front where it is, or opens beside the focused pane if none is open;
> a right-click's "New one" always opens another
> **You feel:** Instant
> — *for the builder:* **on disk** nothing in S1; the arrangement is kept in S8 · **`wb`** none in S1; Q55's list has no line that opens an app, so S9 or the command bar (X-6) decides it; S9's `window` prints the result · **proven by** `ui/unit/workspace.test.ts` ("clicking an app in the strip brings its most recently fronted tab forward where it is, and focuses its pane (F6)", "an app with no tab open opens as a new pane to the right of the focused pane (F6)", "\"New one\" always opens another, in a new pane to the right of the focused pane (F6)"); `ui/tests/frame-skeleton.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("the strip shows an app in front, \"New one\" shows another, and the menu closes on Esc and on a click away"); redraw: the strip only draws through the same window code as F1, whose spec shows the reader's nodes kept; timing: `measure/frame.mjs`, once after S10

### Arranging

**F7. Move a pane by its grip**
> **You see before:** [several panes]
> **You do:** drag a pane's grip onto another pane's left, right, top or bottom edge, or the window's edge
> **You see after:** while dragging, the pane is only its name under the pointer and the others make room live, with
> no outline; dropped, it fills the space that opened; text reflows once, not on every frame
> **You feel:** Instant (the space follows the pointer); Steady (no ghost of the old text)
> — *for the builder:* **on disk** nothing in S3; the arrangement is kept in S8 · **`wb`** none in S3; S9 adds `move left|right|top|bottom` and `window` (Q55), and Send to (S4) and the keys (S9) are the ways to move without dragging · **proven by** `ui/unit/workspace.test.ts` ("a pane dropped on another pane's edge becomes a pane on that side, keeps its id and tabs, and takes half of it (F7)", "a pane carries all its tabs to a body, in their order, its front tab in front; the pane it left is gone (F7)", "a pane dropped on a row joins between the chips at that index (F7)", "a pane dropped on a window edge becomes a new column or row across the whole window, with an equal share (F7)", "a pane, or the only tab of the only pane, cannot be dropped on itself, and a lone pane cannot move", "showing a drop changes nothing kept and tells nobody; what it shows is what lands (F7)", "the pane beside survives a move, and is forgotten only when a pane is gone"); `ui/unit/drop.test.ts` ("over a pane's row it means the spot between the chips the pointer is between (F10)", "a pane's body has a band along each edge and a middle that joins at the end (F7, F10)", "the bands are a quarter of the body, at most 96 px", "at a corner the nearer edge wins", "a band along the grid's own edge means a new column or row across the whole window", "over the dragged pane itself, outside the grid, or on a hairline there is no drop"); `ui/tests/frame-drag.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a pane picked up by its grip is only its name under the pointer, and lands on another pane's edge": the name follows the pointer, the pane's text is hidden and the others have made room while it is held, the pane and the reader's text nodes are the same nodes after; "Esc puts everything back, and a press that moves less than 4 px is not a drag"; "text reflows once per move: never while held, exactly once on a drop that resizes it, not at all when nothing lands"; "moving off every drop while a pane is held puts the others back; Esc and a release over no drop change nothing"; "Esc on a tab drag puts back the chips, the front tab and the row; while held the pane it leaves shows its next tab"; "a chip moved along its own row is a reorder, not a drag, however far: no name, nothing lifted, no space, the panes stay" (S5); "the click that ends a drag is not a click on what the pointer is over"); timing: `measure/frame.mjs`, once after S10

**F8. Drop where a split will not fit**
> **You see before:** [small pane]
> **You do:** drag a pane or tab onto its edge
> **You see after:** the edge offers no split; the pane's row shows a space among its chips, and the drop joins its
> tabs there. No message, no refusal
> **You feel:** Clear
> — *for the builder:* **on disk** nothing in S3; the arrangement is kept in S8 · **`wb`** none in S3; S9 adds `move left|right|top|bottom` and `window` (Q55), and Send to (S4) and the keys (S9) are the ways to move without dragging · **proven by** `ui/unit/workspace.test.ts` ("a split that would leave either part under the smallest pane joins the pane's tabs at the end instead (F8)", "the smallest pane is 170 wide and 120 tall: a split that leaves 170 by 120 lands, one pixel less joins (F8)", "a window edge whose new row or column would squeeze any pane below the smallest is not offered"); `ui/tests/frame-drag.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a drop on the edge of a pane too small to split joins its tabs, with a space among its chips while held": no message, the gap shows in the row, the tab joins at the end, in front); timing: `measure/frame.mjs`, once after S10

**F9. Pick a layout**
> **You see before:** [several panes]
> **You do:** drag a pane to the window's very top edge, point at one box of a layout, let go
> **You see after:** the layouts (halves, thirds, wide, a wide one with two stacked, quarters) show; the box under the
> pointer lights; the pane lands in that box and the others fill the rest in their order
> **You feel:** Clear (the box lit is the box it lands in)
> — *for the builder:* **on disk** nothing in S4; the arrangement is kept in S8 · **`wb`** none in S4; S9 adds `layout <name> [box]` (Q55) · **proven by** `ui/unit/workspace.test.ts` ("the five layouts are halves, thirds, wide, stack and quarters, by those names, in that order (F9)", "halves, thirds and wide are columns: equal shares, or 2 : 1 for wide (F9)", "stack is one column, then a column of two boxes one above the other; quarters is two columns of two (F9)", "the moved pane lands in the box picked and the others fill the rest in their reading order, whichever box (F9)", "boxes left empty close up, their neighbours taking the space (F9)", "panes beyond the boxes share the last box that is not the moved one's, one above the other (F9)", "the sizes from before are forgotten, and nothing about a pane is lost (F9)", "a tab dropped on a layout box becomes a pane of its own in that box, in front and focused; its pane keeps the rest (F9, F10)", "a layout that would leave any pane under the smallest is not offered, and dropping it changes nothing (F9, F8)", "a layout that stacks panes is not offered when one would be under the smallest height (F9)", "showing a layout drop changes nothing kept and tells nobody; what it shows is what lands (F9)", "after a layout drop a click on the strip brings the moved tab, as the one most recently in front (F9, F6)"); `ui/unit/drop.test.ts` ("the band along the grid's top edge means the layouts, where the pointer is nearer the top than a side (F9)", "the layouts open in the band, stay while the pointer is in the band or over the picture, and go once it leaves both (F9)", "layouts stay while the pointer is in the picture, including its left and top edges and not its right and bottom (F9)", "a point is in a rect by its left and top edges, not its right and bottom", "the top edge is not one of the window sides a pointer may drop on, since it shows the layouts (F9)", "the window draws again for the first aim, and whenever the layouts or the drop differ, even while the drop stays none (F9)", "two layout boxes are the same place only when layout and box both are (F9)"); `ui/unit/layoutpicture.test.ts` (the picture's exact place and rows, shrunk to a phone-width grid with its margin and gaps, the box under a point, a dimmed layout lights nothing, over the picture but on no box is no drop, a box includes its left and top edges); `ui/tests/frame-layouts.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a pane held at the grid's top edge shows the layouts; the box pointed at lights, the grid shows it, and letting go lands it there": the reader's text nodes and every pane are the same nodes after; "a tab pulled off its row and held at the top edge lands as a pane of its own in the box pointed at"; "the layouts open when the pointer comes straight up from the own row of the held pane, where nothing was aimed at before"; "over the picture but on no box, or away from the band and the picture, a release changes nothing and the layouts go"; "a layout that would leave a pane under the smallest is dimmed and lights nothing"; "Esc while the layouts show puts everything back and closes them"; "text reflows once on a layout drop: never while the layouts are held, once after it lands"); timing: `measure/frame.mjs`, once after S10

**F10. Move one tab to another pane**
> **You see before:** [pane of several tabs] and another pane
> **You do:** drag a tab's chip off its row onto another pane's edge, body or row
> **You see after:** on an edge it becomes a pane of its own; on the body it joins at the end; on the row it joins
> between the chips the pointer was between
> **You feel:** Instant
> — *for the builder:* **on disk** nothing in S3; the arrangement is kept in S8 · **`wb`** none in S3; S9 adds `move left|right|top|bottom` and `window` (Q55), and Send to (S4) and the keys (S9) are the ways to move without dragging · **proven by** `ui/unit/workspace.test.ts` ("a tab dropped on another pane's edge becomes a pane of its own on that side, in front, focused (F10)", "a tab dropped on a body joins at the end, in front; on a row, at that index (F10)", "a tab keeps its spot, steps and origin through a move", "a tab dropped on its own body changes nothing; on its own edge it becomes a pane of its own (F10)", "a tab dropped on its own row is a drop like on any other: it lands there, in front, and shows its space (F10, F11)", "a pane emptied by a move is removed as closing does, and its neighbour takes the space (F10)"); `ui/unit/drop.test.ts` ("the middle of a tab's own body means no change, and its own edges make a pane of its own", "a tab's own row is a row like any other, counted among the other chips (S5)", "a tab over another pane means that pane's row, edges and body, as a pane does"); `ui/tests/frame-drag.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a tab pulled off its row lands on an edge as a pane of its own, with the same text at the same spot": the moved tab's text is the same element at its own scroll spot, panes not touched keep their nodes; "a tab pulled off its row lands on another pane's body, and between the chips of its row"); timing: `measure/frame.mjs`, once after S10

**F11. Reorder tabs in a row**
> **You see before:** [pane of several tabs]
> **You do:** drag a chip along its row
> **You see after:** the chip stays on the bar and follows the pointer; the others slide aside; let go, it keeps its
> new place and is in front. Nothing else in the pane moves; no text is selected
> **You feel:** Instant; Familiar (as a browser's tabs)
> — *for the builder:* **on disk** nothing in S5; the order is kept in S8 · **`wb`** none in S5; S9 adds `tab left|right` and Ctrl+Shift+PgUp/PgDn (Q55, F25), the keys to move a tab without dragging · **proven by** `ui/unit/reorder.test.ts` ("a held item that has not moved lands where it was, and nothing slides", "it lands after every other item whose centre is before its own, and not one more", "moving left it lands before the items whose centres are after its own", "the others slide by the held item's length plus the gap, towards where it was", "the gap is read from the layout: from the item after, or from the item before for the last", "the held item follows the pointer but is held between the first item's start and the last item's end", "held against an end it lands at that end, even when its centre is short of the last item's", "an item that starts partly out of view does not jump when it is picked up", "the same rule serves a vertical list"); `ui/unit/workspace.test.ts` ("reordering puts a tab at an index among the others, in front, its pane focused (F11)", "an index past either end is the end, and a tab alone or not open cannot be reordered", "reordering changes nothing else: the other panes, the sizes, and the spot, steps and origin of each tab (F11)", "reordering tells the window once, and not at all when the order, the front tab and the focus are as they were", "a tab dropped on its own row is a drop like on any other: it lands there, in front, and shows its space (F10, F11)"); `ui/unit/drop.test.ts` ("a tab's own row is a row like any other, counted among the other chips (S5)"); `ui/tests/frame-tabs.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a chip held and moved along its row follows the pointer sideways while the others slide aside, and lands in front": the chip's x follows the pointer while its y stays, the others are shifted, no name under the pointer, the pane, the tab's text and every other pane are the same, nothing selected, the new order, in front, the same elements after; "a chip held and moved to the left lands before the chips it passes, and the others slide right"; "Esc during a reorder puts the chips back and changes nothing, and the click after it is not a click"; "a chip that moves less than 4 px is a click; one that moves more is held, and lands in front even where it began"; "with less motion asked for, the others jump instead of sliding"; "text selected in a tab is cleared when a chip is held to reorder, and stays clear"; "a chip pulled off its row is the drag of that tab with the chips put back, and its own row is a row like any other"); `ui/tests/frame-drag.spec.ts` ("a chip moved along its own row is a reorder, not a drag, however far: no name, nothing lifted, no space, the panes stay"); timing: `measure/frame.mjs`, once after S10

**F12. See and pick every tab**
> **You see before:** [crowded row]
> **You do:** click the count; pick a tab, or drag one up or down, or out into the grid
> **You see after:** the list opens inside the pane under its row, as wide as the pane; a pick brings that tab to the
> front and closes the list; a drag reorders, or moves the tab as F10
> **You feel:** Clear (no tab seems lost)
> — *for the builder:* **on disk** nothing in S5; the order is kept in S8 · **`wb`** none in S5; S9 adds `tab left|right` (Q55, F25) and the list's keys are the window's own · **proven by** `ui/unit/listplan.test.ts` ("the list starts at the pane's left edge right under the row and is as wide as the pane", "it is as tall as its items, up to the body of the pane, and scrolls inside past that", "in the smallest pane, 170 by 120, it fills at most the 86 px under the row and never leaves the pane", "a pane no taller than its row has no room for a list, and the height is never negative"); `ui/unit/reorder.test.ts` ("the same rule serves a vertical list"); `ui/unit/crowd.test.ts` ("the chips fit when they are as wide as their box, and the row is crowded when they are wider", "a row with no chips is never crowded", "with the count showing, its width and the gap are given back to the chips before deciding, so it cannot flip back and forth", "with the count hidden, its width and the gap are not counted"); `ui/unit/workspace.test.ts` (the reorder tests of F11); `ui/tests/frame-tabs.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("the count shows only while the chips do not fit, checked as the row or its chips change"; "the count is named, at least 24 by 24 px, and the front tab's chip is in view when it comes to the front"; "the count opens the list inside the pane under its row, as wide as the pane; a pick fronts the tab and closes it": each item at least 24 by 24 px, the arrows, Enter, a click; "Esc closes the list and gives the focus back to the count; Tab, a click elsewhere, the count again and a resize close it too"; "in a small pane the list is wholly inside it and scrolls"; "a drag in the list reorders it up and down, and the list stays open in the new order, the tab in front"; "Esc during a reorder held in the list puts the items back; the list stays open, in its old order"; "a drag out of the list moves the tab as from a row: the list closes, the name follows, and Esc puts everything back"); timing: `measure/frame.mjs`, once after S10

**F13. Resize panes**
> **You see before:** [several panes]
> **You do:** drag the hairline between two panes
> **You see after:** the grab strip lights on hover; the panes resize with the pointer, never below the smallest size
> **You feel:** Instant; Steady (no reflow lag)
> — *for the builder:* **on disk** nothing in S3; the arrangement is kept in S8 · **`wb`** none in S3; S9 adds `move left|right|top|bottom` and `window` (Q55), and Send to (S4) and the keys (S9) are the ways to move without dragging · **proven by** `ui/unit/workspace.test.ts` ("the hairlines are where the panes meet, each with the way it moves (F13)", "dragging a hairline moves only the line between its two neighbours (F13)", "a hairline never takes a neighbour under the smallest pane, nor smaller than it already is (F13)", "a hairline keeps a neighbour that is itself split at the size its own panes need (F13)"); `ui/tests/frame-drag.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a hairline resizes the panes with the pointer, lights on hover, and stops at the smallest pane"; "text reflows once per move: never while held, exactly once on a drop that resizes it, not at all when nothing lands"); timing: `measure/frame.mjs`, once after S10

**F14. Send a pane somewhere without dragging**
> **You see before:** [several panes]
> **You do:** click a pane's Send-to icon, then a place in the picture
> **You see after:** a picture of the person's own grid, every pane's edges and middle clickable, named on hover; the
> pane moves there as if dragged
> **You feel:** Clear
> — *for the builder:* **on disk** nothing in S4; the arrangement is kept in S8 · **`wb`** none in S4; S9 adds Send to by the arrows and `move`/`layout` (Q55, F25) · **proven by** `ui/unit/sendplan.test.ts` ("the picture has the grid's shape, at most 320 by 200 (F14)", "every other pane has a band along each edge and its middle, in that order; the pane's own place is shown, not clickable (F14)", "a band is a third of its pane's picture, at most 24 px, in each direction on its own (F14)", "the left and right bands run the pane's full height, so a corner belongs to them (F14)", "each place is named by the front tab of its pane: left of, right of, above, below, with (F14)", "an edge that would join the pane's tabs says "With" instead, as the drop will do (F14, F8)", "the picture opens right-aligned under the icon and stays inside the window (F14)"); `ui/unit/workspace.test.ts` (a pick is a drop: the F7 and F10 tests above, and "showing a drop changes nothing kept and tells nobody; what it shows is what lands (F7)"); `ui/tests/frame-layouts.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("Send to shows only while there is another pane; its picture opens under the icon with each place named, and a click moves the pane there": the first place is focused, the moved pane is focused with its text the same element and the panes not touched keep their nodes; "at desktop width every place of Send to is at least 24 by 24 px, with two panes and with three"; "Send to closes on Esc, which gives the focus back to the icon, on a click anywhere else, and on its own icon"; "Send to puts a pane with all its tabs where the picture said, and the panes not touched keep their nodes"; "Send to names an edge "With" where the pane is too small to split, and a click there joins its tabs"; "a tab's scroll spot survives Send to, and the icon goes when the panes are one again"); timing: `measure/frame.mjs`, once after S10

**F15. Full screen, and back**
> **You see before:** [several panes]
> **You do:** click full screen (or Ctrl+Enter); then Esc, or click an app in the strip
> **You see after:** [full screen]: that tab fills the window; Esc puts everything back exactly; an app clicked ends
> full screen first, then opens as F6
> **You feel:** Steady (back exactly as it was)
> — *for the builder:* **on disk** none in S6 but the "Don't ask again" setting in memory (S8 keeps it) · **`wb`** S9: `full`, `full off` (Q55) · **proven by** `ui/unit/workspace.test.ts` ("full screen is the workspace's state: one tab fills the window, and where() answers the same before, during and after (F15)"; "full screen starts only for the front tab of a pane, with two panes or more, and not while it is already on (F15)"; "starting and ending full screen tell the window once each; ending when it is not on tells nobody (F15)"; "going somewhere in place keeps full screen: Here, ← and →, a spot and a focus change nothing about it (F15)"; "bringing forward the front tab of an unfocused pane focuses that pane and tells the window once; in full screen the same tab keeps it and another tab ends it (F15)"; "bringing forward a tab that is not open changes nothing, tells nobody and keeps full screen (F15)"; "a move that does nothing does not end full screen, nor tell anybody", and the per-case tests "… ends full screen first, and the window is told once (F15, Q12)" for each thing that opens a tab or changes the arrangement); `ui/tests/frame-full.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("the full-screen icon shows only with two panes, is named for what a click does, and Ctrl+Enter does nothing with one pane"; "full screen fills the grid with the strip kept and a row of only ← → ↖ and the way back; Esc puts everything back exactly"; "Ctrl+Enter, or ⌘+Enter, takes the front tab of the focused pane full screen, with no chips in its row, and brings it back"; "going in place keeps full screen; an app clicked in the strip ends it first and then opens beside"; "↖ in full screen ends it and brings the tab it came from forward"; "Esc closes a right-click menu or the strip's menu first; only an Esc with nothing open ends full screen"; "Ctrl+Enter closes an open Send-to picture first, without picking a place, and then starts full screen; Esc ends it"); timing: `measure/frame.mjs`, once after S10

### Closing and the trail

**F16. Close a tab, and get it back**
> **You see before:** [pane of several tabs]
> **You do:** click a chip's ✕; then Ctrl+Shift+T
> **You see after:** the tab is gone and the others are not redrawn; Ctrl+Shift+T reopens it where it was, at its spot,
> with its ← → steps
> **You feel:** Forgiving
> — *for the builder:* **on disk** nothing in S1; the arrangement is kept in S8 · **`wb`** S9: `tab close` and `tab reopen` (Q55) · **proven by** `ui/unit/workspace.test.ts` ("closing a front tab brings its neighbour forward; the other tabs are as they were (F16)", "Ctrl+Shift+T brings the last closed tab back in its pane at its old place, in front, at its spot, with its origin (F16)", "tabs reopen last closed first, each where it was", "a pane whose last tab closes is removed and its neighbour takes the space (F16)", "a closed pane comes back as a new pane on the same side of the same neighbour (F16)", "a pane that sat on a neighbour's left comes back on its left (F16)", "a pane's tabs closed one by one come back into one pane, in order", "the last reader cannot be closed, and says so in its view; another reader can"); `ui/tests/frame-skeleton.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("a chip's close removes that tab, and Ctrl+Shift+T brings it back in front, at its spot, with its origin"; "a tab closed while it was hidden comes back at the spot it was left at"; "a chip and its close are each at least 24 by 24 px"); panes not touched keep their nodes (the reader's text nodes are the same nodes after, in the same spec); timing: `measure/frame.mjs`, once after S10. The third reopen case (the neighbour gone too, so beside the focused pane) cannot happen through closing alone, since a neighbour closed later is brought back first; it is proven now that dragging can remove a pane without closing it: `ui/unit/workspace.test.ts` ("a tab closed from a pane that a drag later merged away comes back beside the focused pane (F16, the third case)")

**F17. Close a pane of several tabs**
> **You see before:** [pane of several tabs]
> **You do:** click the pane's ✕
> **You see after:** "Close all?" inside the pane, with "Don't ask again"; yes closes them all (each one reopenable).
> The last reader cannot be closed: its ✕ is not shown
> **You feel:** Forgiving
> — *for the builder:* **on disk** none in S6 but the "Don't ask again" setting in memory (S8 keeps it) · **`wb`** S9: `pane close` (the focused pane, never asking) · **proven by** `ui/unit/rowplan.test.ts` (every test in it); `ui/unit/closeplan.test.ts` ("asking starts on"; "a pane of one tab closes at once; a pane of several asks, until asking is off (F17)"; ""Don't ask again" turns asking off only when Close all was picked; ticked and Cancel changes nothing (F17)"); `ui/unit/workspace.test.ts` ("closing a pane removes it, its neighbour takes the space and the focus, and it tells the window once (F17)"; "closing a pane that is not the focused one leaves the focus where it was (F17)"; "tabs of a closed pane reopen first tab first: the first into a new pane where it was, the rest into it (F17, F16)"; "after Close all, a later tab joins the pane the first made; it does not use the first one's spot (F17, F16)"; "the pane holding the last reader cannot be closed whole, and its view says so; another reader's pane can (F17)"); `ui/tests/frame-full.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("Ctrl+Enter closes the "Close all?" box first, and then starts full screen; Esc ends it with both panes still there"; "the last reader pane loses its ✕ when the other reader pane closes"; "a pane 170 px wide showing ← → ↖ and the count keeps every row target inside it at 24 px or more, with Send to and full screen hidden; a wide pane shows them"; "a pane of one tab closes at once with its ✕ and its neighbour takes the space; the pane holding the last reader has none"; "a pane of several tabs asks "Close all?" inside the pane; Cancel, Esc, a click elsewhere and a change of tabs each cancel it"; "Close all closes the pane, and Ctrl+Shift+T brings its tabs back one by one in their order"; ""Don't ask again" counts with Close all and not with Cancel, and stays off after the window is reloaded (S8)"; "in the smallest pane the box is wholly inside it with every target at least 24 by 24 px, and in a smaller one it scrolls"; "an open Send-to picture closes with its pane, which closes from the keyboard; nothing is left focused in the picture"); timing: `measure/frame.mjs`, once after S10

**F18. Reopen from the trail's list**
> **You see before:** [trail list open]
> **You do:** click an entry; or its Send-to icon and a place; or drag the entry into the grid
> **You see after:** a click reopens it where it was; Send to's picture opens beside the list, level with the entry,
> and the list stays until a place is picked; a drag fades the list and drops as F10
> **You feel:** Clear
> — *for the builder:* **on disk** none in S7; the closed list is kept with the arrangement in S8 · **`wb`** none in S7; S9's `tab reopen` takes the newest entry (Q55 has no line for a given one) · **proven by** `ui/unit/workspace.test.ts` ("the closed list is every closed tab, newest first, and a pane closed whole lists each of its tabs (F18)", "reopening a given entry puts it back where it was, in front, at its spot, with its steps and origin, and it leaves the list (F18)", "reopening a given entry tells the window once and ends full screen; one that is not in the list changes nothing and tells nobody (F18)", "an entry whose pane is gone comes back as a new pane on its old side; if its neighbour is gone too, beside the focused pane (F18)", "a closed entry dropped on a place comes back there as that drop would make it: a pane edge, a row, a window side, a layout box (F18)", "a closed entry dropped on a body joins that pane's tabs in front, and on an edge too small to split it joins them too (F18, F8)", "a closed entry dropped on nothing it can land on keeps its place in the list, and a drop ends full screen (F18)", "previewing a closed entry's move shows where it lands and changes nothing: the list, the tabs and the arrangement stay (F18)", "no pane is the pane of a move from outside the grid: moving "pane -1" changes nothing, though pane 1 exists (F18)", "a closed or new tab dropped on a body lands in that pane's row, at its end (F18, F20)", "a closed or new tab dropped on a pane's edge splits that pane only; a window side spans every pane (F18, F20)", "panes made by a closed or new tab get the next pane numbers, one each, and a later pane goes on from there (F18, F20)", "a tab dropped from outside the grid is the one most recently in front: the strip brings it back (F18, F20, F6)", "a closed entry brought back as a new pane is the one most recently in front, and the pane gets the next number (F18, F6)", "a previewed new tab gives its number back: the next real tab takes it, and the tabs made before are kept (F20)"); `ui/unit/sendbeside.test.ts` ("the picture opens to the right of the list, 4 px from it, its top level with the entry (F18)", "the picture moves up to stay 4 px inside the window, and is not moved while it fits (F18)", "where the right has no room the picture opens on the list's left, 4 px from it (F18)", "with no room on either side the picture is kept 4 px inside the window on the left (F18)"); `ui/tests/frame-trail.spec.ts` (webkit-desktop, chromium-editor) ("the Trail button opens the list beside the strip, newest first, and says Nothing closed yet when nothing was closed (F18)", "a click on an entry reopens that tab where it was, not only the newest, and the list closes; the panes not touched are not redrawn (F18)", "Send to beside the list: the picture opens to its right level with the entry, the list stays until a place is picked, and Esc closes the picture first (F18)", "dragging an entry fades the list, shows its name under the pointer, and a drop lands it there; Esc and a drop on nothing change nothing (F18)", "Send to from the list works with one pane: the picture shows and the five places of that pane are the targets (F18)", "a drag from the list ends full screen when it starts, so every pane is in reach (F18)", "Ctrl+Enter with the list open closes it first, then starts full screen, and does not press the entry that has the focus (F18, S6)", "Ctrl+Enter with a strip menu open closes the menu, does not press its New one, and then toggles full screen (S6)", "the list changes while it is open: a tab that closes appears at the top, in place of the empty note (F18)", "the list is at most the grid's height and scrolls inside, its head staying put (F18)", "Tab reaches each entry's Send-to icon, between one entry and the next (F18)", "a redraw while the list is open keeps the focus on the same entry, on its row or its Send icon; if it is gone, on the newest (F18)", "Send to across a redraw: the picture stays with its entry and Esc returns the focus to that entry's new icon; if the entry is gone, the picture closes (F18)", "a Send to pick that cannot land changes nothing: the picture closes, the entry stays listed and its icon has the focus (F18)"); panes not touched keep their nodes: the reader's text nodes are the same nodes after, and a watcher on its pane sees no change (the click and Send to specs); timing: `measure/frame.mjs`, once after S10

**F19. Open the trail as a tab**
> **You see before:** [trail list open]
> **You do:** click the list's tab icon
> **You see after:** the trail opens as a tab in the focused pane, listing what was closed, newest first; it acts as
> F18's list
> **You feel:** checked at play
> — *for the builder:* **on disk** none in S7; a trail tab is kept with the arrangement in S8 like any tab · **`wb`** none in S7; S9's `tab reopen` takes the newest entry · **proven by** `ui/unit/workspace.test.ts` ("the trail opens as a tab just after the focused pane's front tab, in front; a second time brings that tab forward where it is (F19)", "opening the trail tells the window once and ends full screen; bringing an open one forward does too (F19)", "two trail tabs open: the one most recently in front is the one brought forward (F19)", "the trail tab opens right after the front tab, wherever that is among several (F19)"); `ui/tests/frame-trail.spec.ts` (webkit-desktop, chromium-editor) ("the list's tab icon opens the trail as a tab after the focused pane's front tab, which acts as the list: a click reopens and the tab stays, Send to opens beside it, an entry drags in (F19)", "the trail tab's heading is for a screen reader only: it is a heading, and not drawn (F19)", "the trail is not an app: a link or a dragged list item that names it opens nothing (F19, F20)"); timing: `measure/frame.mjs`, once after S10

### Everywhere

**F20. Drag any list item into the grid**
> **You see before:** a list that opens things (the Notebook's page list, an A–Z, search results)
> **You do:** drag an item (no grip) into the grid
> **You see after:** it opens there as a new tab, as F10; a click still goes there in place (F4)
> **You feel:** Familiar
> — *for the builder:* **on disk** none · **`wb`** none · **proven by** `ui/unit/workspace.test.ts` ("a new tab dragged from a list opens where it lands, at the top, with its origin; a preview makes no tab (F20)", "a new tab dropped on a layout box takes the box, and one dropped on a row lands at that spot (F20)"); `ui/tests/frame-trail.spec.ts` (webkit-desktop, chromium-editor) ("a Go to item still goes in place on a click, and dragged into the grid it opens there as a new tab at the top, with ↖ to its tab; Esc and a drop on nothing change nothing (F20)", "a Go to drag from a full-screen tab ends full screen when it starts (F20)", "the trail is not an app: a link or a dragged list item that names it opens nothing (F19, F20)"); proven with the test app's Go to list, since the Notebook's page list and the A to Z are not in the shell yet; timing: `measure/frame.mjs`, once after S10

**F21. Scroll a tab**
> **You see before:** a tab longer than its pane
> **You do:** scroll, or point at the pane's right edge
> **You see after:** a thin thumb shows only while scrolling or at the right edge, on the pane's own space; no old
> scroll bar anywhere
> **You feel:** checked at play
> — *for the builder:* **on disk** · **`wb`** · **proven by**

**F22. Switch tabs**
> **You see before:** [pane of several tabs]
> **You do:** click another chip
> **You see after:** that tab is in front at its own spot, at once
> **You feel:** Instant (no lag switching, the person's play 3)
> — *for the builder:* **on disk** nothing in S1; the arrangement is kept in S8 · **`wb`** S9: `tab next`, `tab prev`, `tab left`, `tab right` (Q55) · **proven by** `ui/unit/workspace.test.ts` ("switching a chip puts that tab in front and focuses its pane, and no other pane changes (F22)", "a tab keeps its scroll spot while another is in front, and a switch tells the window"); `ui/tests/frame-skeleton.spec.ts` (webkit-desktop, webkit-phone, chromium-editor) ("clicking a chip shows that tab at its own scroll spot, without redrawing the others"); panes not touched keep their nodes (the reader's text nodes are the same nodes after, in the same spec); timing: `measure/frame.mjs`, once after S10

**F23. Leave and come back**
> **You see before:** any grid
> **You do:** close Wordbench and open it again
> **You see after:** exactly as left: the grid, each pane's tabs and order, which is in front, each tab's spot and its
> ← → steps
> **You feel:** Steady
> — *for the builder:* **on disk** the one key `wb.shell.arrangement` in the window's own storage (`localStorage`), JSON `version: 1`; never the study folder · **`wb`** none in S8 (the shell is hidden); S9's `window` prints the arrangement · **proven by** `ui/unit/keep.test.ts` (every test in it, through the in-memory store); `ui/tests/frame-keep.spec.ts` (webkit-desktop, chromium-editor) ("the window opens exactly as it was left: grid, tabs in their order, front, focus, spots, steps, the trail's list and the setting, with full screen ended"; "a scroll spot is kept about a second after the scrolling stops, with the page still open"; "the spots are kept when the page hides, however it is told: pagehide, and the page turning hidden"; "a copy that cannot be read is set aside: the window opens as on a first run, and the next change replaces it"; "a storage that refuses to read or to keep leaves the window working as it is"); `ui/tests/frame-full.spec.ts` (the "Don't ask again" test, now staying off after a reload)

**F24. Drag with touch**
> **You see before:** [several panes], on a touch screen
> **You do:** F7, F9, F10, F11 and F13 with a finger
> **You see after:** each as with the mouse
> **You feel:** Familiar (touch as good as the mouse)
> — *for the builder:* **on disk** · **`wb`** · **proven by**

**F25. Everything by keyboard**
> **You see before:** [several panes], [pane of several tabs]
> **You do:** Ctrl+Tab / Ctrl+Shift+Tab; Ctrl+Shift+PgUp / PgDn; Ctrl+W; F6; Send to by arrows and Enter
> **You see after:** the next or last tab in front; the tab moved one place; the tab closed (reopenable); the focus in
> the next pane, plainly shown; the pane moved to the place picked
> **You feel:** Familiar; Readable (the focus always visible)
> — *for the builder:* **on disk** · **`wb`** · **proven by**

**F26. Move or hide the strip**
> **You see before:** any grid, the strip on the left
> **You do:** drag the strip to the right, top or bottom edge; or hide it in Settings
> **You see after:** the strip on that edge with its own space, never over the text; hidden, the panes take its space
> **You feel:** Steady
> — *for the builder:* **on disk** · **`wb`** · **proven by**

**F27. Change the theme**
> **You see before:** [several panes]
> **You do:** pick another theme (light or dark)
> **You see after:** every pane, the strip and the chips recoloured at once; nothing moves, reflows or loses its spot
> **You feel:** Steady
> — *for the builder:* **on disk** · **`wb`** · **proven by**

### Seams the shell's tests cross

In [`/codebase-design`](../../../docs/agents/how-work-is-done.md#the-main-flow)'s words. Draft, for round 1.

- **The workspace** (a deep module, plain TypeScript, no screen): everything about the arrangement. Its interface is a
  few commands (open, go, step, drop, close, reopen, resize, full screen) and one query (where each pane is, for a
  window size). Behind it: splitting, joining at a place, the layouts, the smallest size and the join when a split
  will not fit, each tab's ← → and ↖, the closed list. Most items are proven here, by unit tests at this seam
  (`ui/unit`), fast and without a window.
- **Finding the drop** (a small module beside it): from the pointer and where the panes are, which place a drop
  means (an edge, a body, a spot in a row, a layout box). Unit-tested at its own seam.
- **The tab content** (a real seam, two adapters): what an app gives the shell for a tab: draw a place into the
  pane, its label, and asking the shell to open something (beside, a new tab, here). Adapters: the shell's test app
  (now) and each app as it moves in, the Bible app first.
- **Keeping the arrangement** (a real seam, two adapters): save and load the workspace. Adapters: the real store and
  an in-memory one for tests.
- **The window** (the screen): draws the workspace, redrawing only what changed. Proven through the window by
  Playwright specs (Chromium and `msedge`), including no redraw of the panes not touched and text that reflows once
  per move; and, once for the whole frame after S10, by `measure/frame.mjs` for Instant (under 0.1 s with the CPU
  slowed 4×) (the person, 2026-12-05).

## Tickets

**Agreed by the person (2026-12-05), as drafted; not to be started until the person says so.** Tracer bullets: each one ends in something that runs in the new
window and is tested on its own; built one at a time on `feature/frame` in Main, in this order. A ticket is done when
every item it names passes on synthetic scratch data at desktop width (phone widths wait for the phone's frame, Q15:
the person, 2026-12-07, [desktop first](../../../docs/agents/how-work-is-done.md#tickets)), through the seams above: unit tests
at the workspace and drop seams (`ui/unit`), and Playwright specs through the window (Chromium and `msedge`),
which also check that panes not touched are never redrawn. **Changed by the person, 2026-12-05:** no ticket gates on
a millisecond timing or on 20 local runs. After S10, the whole frame gets one `measure/frame.mjs` run for Instant and
one run of the weekly flake job on `feature/frame`, 20 times over its new specs, before it merges
([CODING_STANDARDS.md](../../../CODING_STANDARDS.md), "A new test is stable" and "Speed is checked once per
feature"). The shell stays hidden (Q54) through all of them.

| Ticket | Items | What | Blocked by | What proves it | State |
|---|---|---|---|---|---|
| S1 | F1, F2, F3, F6, F16, F22 | The skeleton: the workspace module, the window drawing it, the strip, the tab-content seam with the shell's test app; open beside, a new tab, a link as a tab, switching chips, closing and Ctrl+Shift+T | none | Unit tests on the workspace (open, close, reopen where it was); a spec that opens, switches and closes, and shows the panes not touched never redraw (the 0.1 s timing moves to the frame's end, 2026-12-05) | done 2026-12-05: built, reviewed, pushed (feature/frame 01eb52d; quick checks passed, run 47550808931) |
| S2 | F4, F5 | Going in place with ← → to the exact spot, ↖ back to where a tab came from; the right-click menu inside its pane, icons only in [small pane] | S1 | Unit tests on each tab's steps; a spec on ← → keeping the scroll spot and the menu staying inside a small pane | done 2026-12-05: built, reviewed (/code-review, reviewer agent), fixes made; 48 unit tests and 42 spec runs pass locally |
| S3 | F7, F8, F10, F13 | Dragging: the drop-finding module, a pane by its grip, a tab off its row, the space opening live with no outline, the join when a split will not fit, hairlines and resizing that reflows once on letting go | S1 | Unit tests on finding the drop and on the smallest size; specs driving real pointer drags (Playwright's mouse, several moves; not `measure/real-drag.mjs`, see S3 build calls); a check that text reflows once per move | done 2026-12-05: built, reviewed (/code-review, reviewer agent), fixes made; 85 unit tests and 99 spec runs (3 each, 3 projects) pass locally |
| S4 | F9, F14 | Layouts at the window's top edge, the box under the pointer as the place; Send to's picture of the grid | S3 | Unit tests on each layout and box; specs on picking a box and on Send to | done 2026-12-06: built, reviewed (/code-review, reviewer agent), fixes made; 120 unit tests and 117 spec runs (13 tests, 3 each, 3 projects) pass locally |
| S5 | F11, F12 | Tabs as chips: reorder along the row as a browser does, the count and the tab list inside the pane, reordering in the list | S3 | A spec on reordering (no selection, nothing else moving) and on the list staying inside its pane | done 2026-12-06: built, reviewed (/code-review, reviewer agent), fixes made; 139 unit tests and 135 spec runs of frame-tabs (15 tests, 3 each, 3 projects) pass locally, the earlier frame specs too |
| S6 | F15, F17 | Full screen and back exactly; an app click ends it first; "Close all?" inside the pane, with its setting; the last reader kept | S1 | Unit tests on full screen and closing; a spec on Esc restoring the grid exactly | done 2026-12-07: built, reviewed (/code-review, reviewer agent with Stryker), fixes made; 183 unit tests and 62 spec runs of frame-full, frame-layouts and frame-targets (webkit-desktop, chromium-editor) pass locally; CI quick checks green (run 47969179722); at desktop width (desktop first) |
| S7 | F18, F19, F20 | The trail's list: reopen where it was, Send to beside the list, entries and any list's items dragged into the grid; the trail as a tab | S3, S4 | A spec on each way to reopen; one list item dragged in from the test app | done 2026-12-08: built, reviewed (/code-review, reviewer agent with Stryker), fixes made; 208 unit tests; frame-trail 114 of 114 over three runs and the other frame specs pass (webkit-desktop, chromium-editor; one timeout in frame-tabs' count test passed 90 of 90 on three re-runs); sendbeside.ts 100% and the changed workspace.ts ranges killed except one equivalent mutant; CI quick checks green (run 48136827584); at desktop width (desktop first) |
| S8 | F23 | Keeping the arrangement, per computer, in the app's settings: the real store and an in-memory one | S1 | Unit tests through the in-memory store; a spec that closes and reopens the window exactly as left | done 2026-12-08: built, reviewed (/code-review, reviewer agent with Stryker), fixes made; 251 unit tests; frame-keep and frame-full 46 of 46 after the fixes (138 of 138 over three runs before them) and the other frame specs pass (webkit-desktop, chromium-editor; two webkit timeouts, in frame-targets and frame-trail, passed 60 of 60 in isolation); keep.ts 90.52% (the survivors are guards the later checks or the catch back up), no survivors on workspace.ts's changed lines; CI quick checks green (run 48162997249); at desktop width (desktop first) |
| S9 | F25, F27 (`theme` lines) | Everything by keyboard; the frame's command lines through `wb do` and the `window` print (Q55, Q56) | S4, S5, S6 | Unit tests on each line at the workspace seam; one spec that `wb do` reaches the shell; specs driving the keys | |
| S10 | F21, F24, F26, F27 | The thin scroll thumb, touch as the mouse, moving and hiding the strip, switching themes with nothing moving | S3, S5 | Specs with touch and on a theme switch causing no layout shift; not at phone width while the desktop comes first (the person, 2026-12-07): the lead settles where its touch specs run before S10 is built | |

Not the shell's tickets: the Bible app moving in (its own design first; it also proves F1–F3 and the reader's
underlining, Q51, against the real reader) and the "Try the new window" setting that comes with it (Q54).

## Out of scope / later

- Saved setups (desks and saved layouts merged): [#71](https://github.com/bradyg7/wordbench/issues/71).
- The whole trail (scrubber, branches, map): its own issue, later (Q11, Q14).
- Tab groups (Q23); a second window for a second monitor (Q17); the phone's frame (Q15).
- How the code is built, cleaned up or rebuilt: [#69](https://github.com/bradyg7/wordbench/issues/69).
- The principles conflicts that are features' questions (X-6, X-12, X-13, X-16, X-17, X-21): each app's design.

# What Wordbench takes in: every feature, sorted

Map issue [#62](https://github.com/bradyg7/wordbench/issues/62), decided by the person over five grilling rounds,
2026-12-02. The rules behind the sorting are in [the principles](README.md#what-wordbench-takes-in-the-person-2026-12-02-map-issue-62).
Features are sorted by **what they do**, never by where they sit in the current shell: desks, bubbles, panes, tabs, the
side rail, the top bar and the app's identity are [#63](https://github.com/bradyg7/wordbench/issues/63)'s. #63 decided the frame on 2026-12-02 ([the frame](../frame/README.md)): the strip, panes and tabs, the trail;
it added themes to core (row 83).

**Buckets.** **Core**: in the app before it is called usable (not built at once; [#65](https://github.com/bradyg7/wordbench/issues/65)
sets the order, Q83). **Later**: wanted, after core. **Only keep possible**: nothing in the foundation may make it
impossible, and it gets its own grilling before any design. **No**: not in Wordbench.

**The first slice** (Q83, for #65 to confirm): activities 1 and 2 at their smallest (the reader, marks, the trail, word
lookup and search); writing and documents next. The welcome tour is built last among core (Q86), but a newcomer's start
place and a working Webster's come early.

## 1. Read and annotate without interruption

| # | Feature | Bucket | Notes |
|---|---|---|---|
| 30 | The reader: the KJV, the place kept, opening where you last read; a new study starts at a place the person picks, not Numbers 25 (tester 4) | core | |
| 31 | Paragraph view | **no** | Verse by verse is the app's one view: paragraph breaks are a translator's judgment, and the database carries no ¶ marks |
| 32 | Highlights with named styles (the Legend); changing a style reorganizes past marks | core | "Organize later" |
| 33 | Annotations on words, margin notes, Remove where a mark was added, a limit on stacking (tester 7) | core | |
| 34 | Marks over time: by year, month, week or day, to see highlights grow; a whole-Bible view of where each style or color appears, and its gaps | later | |
| 35 | The reading log | core | Quiet record-keeping (Q20) |
| 36 | Reading plans, joined to the reading log | core | They keep devotional and studied reading steady |
| 37 | Smart plans paced by the person's own reading speed | only keep possible | Refined when reading plans are designed; checked against "no pressure or streaks" |
| 38 | Read aloud: a voice that reads the KJV word for word, offline; a free online voice only as an extra (Q49) | later | For listening while reading or while doing other tasks |

## 2. Follow a rabbit trail and return to the exact spot

| # | Feature | Bucket | Notes |
|---|---|---|---|
| 39 | Any word shows its original word, including where the interlinear ties one original word to several English words | core | The start of every trail (parked finding) |
| 40 | The Concordance: English, Hebrew, Greek, interlinear | core | |
| 41 | Strong's numbers shown in the text (KJV+) | later | A click already reaches them |
| 42 | BDB and Webster's 1913 as lookups; Webster's ships working, with no script (tester 1) | core | |
| 50 | Every full BDB and Webster's entry reachable from the Concordance (Webster's in the English tab, BDB in the Hebrew) and from a word card | core | More than one way in (Q50) |
| 43 | Paging BDB and Webster's as whole books | later | Designed with paging historical sources |
| 65 | Etymology: Webster's 1913's own etymologies, shown with its entries | core | Why the KJV uses a particular English word |
| 65 | Skeat's *Etymological Dictionary of the English Language* as a source | later | Once a verified copy exists (Q81, Q87) |
| 44 | Search, with uses, count, forms and near | core | |
| 45 | The trail, and going back inside a tab to the exact spot; its viewer very usable | core | |
| 46 | From a word or verse, the study work the person already has on it | core | Earlier work resurfaces by exact connections |
| 47 | Cards close on a click outside or Escape; a pin keeps one open to compare (tester 5) | core | |
| 48 | Data packs downloaded on demand, then offline (tester 9) | later | |

## 3. Write studies and convictions connected to the text

| # | Feature | Bucket | Notes |
|---|---|---|---|
| 51 | Notebook pages that feel as good as Notion | core | Defined by the Notebook folder's adopt/adapt/skip inventory, being audited for gaps (`design/features/notebook/notion-audit.md`) |
| 52 | Finding any page: the page list, folders, search in pages | core | Its form is #63's and #64's |
| 53 | Find scripture in a page (references become linked verses, in order for a lesson) | core | |
| 54 | A folder's color shown on the text | core | Open for its design: folder colors clashing with highlight colors; how sorting folders relates to sorting annotations and saves |
| 55 | Save anything (verse, word, entry, page) into a folder | core | |
| 56 | Questions: asked while reading, answered later | core | Tried as a page from a template first (Q84) |
| 57 | Filters on any list | core | |
| 58 | Convictions | core | Tried as a page from a template first (Q84); [glossary](../../../GLOSSARY.md#conviction) |
| 59 | Trash with undo | core | |
| 60 | A day page or journal | **no** | Pages cover it; every page has a date it can be filtered by |
| 61 | Page templates: a page's headings and properties set up, so notes arrive organized | core | Small first; full reusable study methods are later |
| 62 | A graph of how pages connect, and a personal cross-reference graph | later | |

**Q85:** saves (#55), folder colors (#54) and highlight styles (#32) group things three ways; one design session
settles all three together.

## 4. Turn studies into documents to share the word

| # | Feature | Bucket | Notes |
|---|---|---|---|
| 63 | A lesson or handout built from pages and verses, exported to Word or PDF, scripture verbatim | core | |
| 64 | Present: a lesson shown as slides from the app | core | Part of #63 |

## What supports the app

Core when a person needs it to install, learn, keep current or report a problem, and judged by how little it
interrupts (Q66).

| # | Feature | Bucket | Notes |
|---|---|---|---|
| 67 | Welcome: a short Getting started tour, or "I know how, take me in" (tester 2–3) | core | Built last among core (Q86) |
| 68 | Help, the Guide, commands to try | core | |
| 69 | Updates inside the app | core | |
| 70 | Feedback from any user reaching GitHub issues | core | How is [#67](https://github.com/bradyg7/wordbench/issues/67)'s |
| 71 | Settings | core | |
| 83 | Themes: several to choose from, light and dark ("what good is an app you don't like looking at?") | core | Added in [#63](https://github.com/bradyg7/wordbench/issues/63) (the person, 2026-12-02); the default is chosen with the look |
| 72 | A `wb` command for every core action | core | How an outside AI uses the app |
| 73 | An MCP server over `wb` | later | Outside the app, so the AI rule allows it |
| 74 | Profiles on one computer, each with its own study folder | later | |
| 75 | Sync between devices | only keep possible | Never at the cost of working offline; research [#55](https://github.com/bradyg7/wordbench/issues/55) |
| 76 | The phone app | later | After the desktop |
| 77 | Wordbench on a Mac, and the website | core | |

## Sources kept possible

| # | Feature | Bucket | Notes |
|---|---|---|---|
| 78 | Other translations beside the KJV | only keep possible | Each shows the manuscripts it was made from; those sharing the KJV's manuscripts are looked at first (Q82) |
| 82 | A manuscripts section | only keep possible | Each manuscript described as it presents itself, no ranking |
| 79 | Church history | only keep possible | Its own research issue |
| 80 | Commentary | only keep possible | "Not now": if ever, free, labelled as one person's view, apart from the text, designed in its own grilling |

Bug fixes from the first tester (the card's resize handle, 6; the delete-all menu, 8) are not features: they wait under
[the bug-fix pause](../../../docs/turnaround.md#the-bug-fix-pause).

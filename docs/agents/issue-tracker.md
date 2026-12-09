# Issue tracker: GitHub issues for features, decisions and tickets, design folders for designs

For Matt Pocock's skills (`wayfinder`, `to-spec`, `to-tickets`, `implement-spec`, `triage`). **Issues hold the process,
the repo holds the results** (the person, 2026-11-25): a decision is worked in a GitHub issue on `bradyg7/wordbench`,
and its result is written into the repo's files when the issue closes, so nothing decided lives only on GitHub.

## Features: one standing issue each

Decided by the person, 2026-12-09. [#127](https://github.com/bradyg7/wordbench/issues/127) lists every feature: start
there to file an idea or pick what is next.

- **Feature** = one issue labelled `feature` that stays open, with "Levels", "Uses", "Ideas" and "Design folders".
- **Level** = a sub-issue of its feature, labelled `feature-level`, with its own grilling, spec and tickets
  ([how](how-work-is-done.md#features-and-levels)).
- **One owner per thing.** Another feature only links to it under **Uses**. **Blocked by** is only for real ordering.
- **A new idea** goes under its feature's "Ideas", dated. When its feature is unclear, it is one dated comment on
  [Inbox #125](https://github.com/bradyg7/wordbench/issues/125); grill it, move it to its feature (or open a new one,
  and add it to #127), and note where it went.
- **Something to research first** goes to [Research #126](https://github.com/bradyg7/wordbench/issues/126); each larger
  question gets its own sub-issue.

Sub-issue and "blocked by" calls are under [wayfinding operations](#wayfinding-operations).

## Building: a design folder and its tickets

Every feature follows this, from its spec to its last ticket (the person, 2026-12-08):

- **Spec** = `design/features/<folder>/README.md`: dated decisions, what the person said at play, and the "what must
  be true" items. Building starts only from a folder the person marked *accepted*.
- **Ticket** = one GitHub issue labelled `ticket`, naming the spec's items rather than copying them, with "What to
  build", "Acceptance criteria" and "Blocked by". Blocking uses GitHub's "blocked by" link (below).
- **Progress** (build calls, review, tests, CI) goes in the issue's comments. A lasting choice is also written under the
  folder's `## Decisions`.
- **Done** = the issue closed with its commit and CI run, and one line added to the folder's `## Tickets` list.
- **Index** = `design/features/coverage.md` (every area of the app and the folder that designs it).
- **Branches**: `feature/<folder>` for a design, `fix/<what>` for a bug, from an up-to-date `main`, in the Main clone.

`to-spec` writes into the folder's README; `to-tickets` creates the issues. Neither writes `.scratch/` files.

## Wayfinding operations

What the wayfinder skill calls a "ticket" is an **issue** here (glossary).

- **The map** is one issue labelled `wayfinder:map` (today: [Map: Wordbench's words, ideas and design order](https://github.com/bradyg7/wordbench/issues/45)). Its decisions are its **sub-issues**, each labelled with one of
  `wayfinder:grilling`, `wayfinder:prototype`, `wayfinder:research` or `wayfinder:task`, and no other label.
- **Blocking** is GitHub's own "blocked by" link (`gh api repos/bradyg7/wordbench/issues/<n>/dependencies/blocked_by`,
  POST `{"issue_id": <id>}`). Sub-issues: `.../issues/<map>/sub_issues`, POST `{"sub_issue_id": <id>}`. Both take the
  issue's `id`, not its number.
- **Claim** = assign the issue to `bradyg7` before any work (`gh issue edit <n> --add-assignee bradyg7`).
- **The frontier**: `gh api repos/bradyg7/wordbench/issues/<map>/sub_issues` and keep the open, unassigned ones whose
  `issue_dependencies_summary.blocked_by` is 0.
- **Read one issue**: `gh issue view <n> --comments`. Load the map's body once per session; never every issue.
- **Resolve**: post the answer as a comment, write the result into the repo (Design clone, `design/map` or the branch
  the session names), link that commit in the comment, close the issue, and add one line to the map's *Decisions so
  far*. Research findings stay in comments, split if long; no `research/*` branches.
- **Export**: `gh issue list --label wayfinder:map --state all --json number,title,body` and `gh issue view <n>
  --comments --json comments` save everything to a file if ever needed.

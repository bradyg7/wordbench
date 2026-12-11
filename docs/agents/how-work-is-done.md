# How work is done

Decided by the person on 2026-11-18, after builds that missed parts of their designs, a build that never landed, and
credits spent too fast; revised 2026-11-20, 2026-11-21, 2026-11-23 (two clones, CI runs the full suites) and 2026-11-24 (designing with a
prototype). Read this
before designing, cutting tickets, building or reviewing. The agents' own rules are in `.claude/agents/`; how a build,
its review and its merge fit together is [agent-workflow.md](../agent-workflow.md).

## The main flow

Matt Pocock's main flow (`ask-matt`), as this repo runs it (the person, 2026-12-02). Every piece of work travels it;
the sections below hold this repo's detail for each step. A skill marked user-invoked (`disable-model-invocation:
true`) is read from its `SKILL.md` and followed when the person asks for that step.

| Step | Skill | Here |
|---|---|---|
| On-ramp: an effort too big and foggy for one session | `/wayfinder` | The map on GitHub decides; each feature it clears enters at step 1 |
| On-ramp: a hard bug | `/diagnosing-bugs` | Only as [the bug-fix pause](../turnaround.md#the-bug-fix-pause) allows |
| 1. Grill | `/grill-with-docs` (`grilling` + `domain-modeling`) | [Designing a feature](#designing-a-feature), step 1. Glossary changes need the person's go-ahead; decisions go where [domain.md](domain.md) says, never `docs/adr/` |
| 2. Prototype | `/prototype` | Design clone; the person plays it; steps 1–2 repeat until the folder is accepted |
| 3. Spec | `/to-spec`, with `/codebase-design` | The folder's *what must be true* items, plus the seams its tests cross, named in `codebase-design`'s words (module, interface, seam, depth) |
| 4. Tickets | `/to-tickets` | Tracer bullets with blocking edges, as GitHub issues labelled `ticket` ([Tickets](#tickets)) |
| 5. Build | `/implement`, driving `/tdd` | One builder per ticket, fresh context, Main clone |
| 6. Review | `/code-review` | Every ticket: **Standards** (`CODING_STANDARDS.md`, `DESIGN_STANDARDS.md`, the rules in `AGENTS.md`) and **Spec** (the ticket's items); then the `reviewer` agent sees each new test fail |
| 7. Pull request | `/pr` | States the merge danger (one-way or two-way door), the AI's decisions and held questions. One per feature, a draft until the last ticket. Merged with the person's go-ahead |
| 8. Retro | `/retro` | In a [ticket run](../../.claude/skills/run-tickets/SKILL.md), after each ticket, followed as the skill is written (the run counts as the person asking). Otherwise after each feature; the person runs it |
| Upkeep | `/improve-codebase-architecture` | After each feature merges, on the code that feature changed; a candidate the person picks enters at step 1. Code the redesign may replace waits ([turnaround step 5](../turnaround.md#step-5-deep-modules)) |

The rebuild runs the same flow one module at a time: [rebuilding a module](#rebuilding-a-module).

**Context hygiene:** steps 1, 3 and 4 of one feature build on one unbroken context window where they fit; each ticket
starts fresh.

## Features and levels

Decided by the person, 2026-12-09. Each feature grows in levels, kept on its standing issue
([the issues](issue-tracker.md#features-one-standing-issue-each)).

1. Plan a few levels lightly: a sub-issue each, with a short note of what it adds.
2. Take only the next level through the main flow: grill deeply, prototype, spec, tickets, build.
3. After it is built, revise, remove or add the later levels. The feature's issue stays open.

## Who does what

- **The person** approves product decisions, held questions, merges, tags, releases and installs, and any push
  outside a ticket run, and tries each running build.
- **The lead** (Claude Opus, low effort) designs with the person, cuts an accepted design into tickets, delegates them
  one at a time, has each one reviewed, pushes the feature branch in a ticket run, and writes the handoffs. The lead
  does not build a ticket itself.
- **The builder** (a Claude Sonnet subagent) builds one ticket in the Main clone and reports. It never invents behavior
  an item leaves open: it stops, and the lead brings the question to the person.
- **Every ticket is reviewed** by `/code-review` (Standards and Spec), then by one `reviewer` agent (Sonnet) that runs
  its new tests and sees each one fail with the change undone (see `.claude/agents/reviewer.md`).
- **Mechanical checks** (every item has a test, packaging, counts, installing) go to Haiku. **Release and updater
  verification** goes to Windows Codex.
- No overseer runs in a loop. Several tasks may run at once (a design in Design while a ticket builds in Main), each
  agent with only the context it needs: one writer per clone, and no two agents on the same files.

## Rebuilding a module

Decided by the person, 2026-12-11, after a retro found the first loop polished modules that the app never used. The
order of the work is [the rebuild plan](../rebuild-plan.md), a checklist the person keeps beside the session; this
section is how each item on it is done. Every unit runs this loop, one at a time: each core module, the `wb` commands,
the app shell, and each component of the window's redesign. A component the person sees is first designed and played
(steps 1 and 2 above, and `DESIGN_STANDARDS.md`); the loop starts once its design is accepted.

**The app stays playable.** A rebuilt module replaces its old one inside the app the person runs, and the old code is
deleted when nothing calls it. Nothing is rebuilt that the app does not use by the end of the same loop.

1. **Shape** (`/codebase-design`, `/grilling` in batches). Before any code, the lead posts on #147: the module's job in
   one sentence, its layer, what old code it replaces, its interface (every public type and function, with a line
   each), **what it borrows from other modules** (each `pub(crate)` item it uses from outside itself), where the app
   calls it, any format change, the **play card** (step 5), and the questions only the person can answer, each with a
   recommendation. The shape's example commands and outputs become a test file, word for word, that only the person
   may change. Building starts with the person's go-ahead on the interface.
2. **Build** (`/tdd`, one `builder` in a fresh context). Tests go through the public interface only; examples start
   from Genesis 1; study files come from the scratch copy. The build includes wiring the module into the app and
   deleting the old code it replaces. The lead does not build the module itself.
3. **Checks.** `npm run -s scan`, `npm run -s test:scan`, clippy and the tests pass, before every commit.
   `npm run -s depth` gives each module's **public pieces** and **borrowed internals**; both are ratchets that may only
   go down, and a rise is answered in the review. The core's memory counter runs with the tests; a step more than 10%
   over its record fails.
4. **Review** (`/code-review` from the module's first commit, Standards and Spec in fresh subagents; then the
   `reviewer` agent, which sees each new test fail with the change undone). Findings are fixed, or answered with a
   reason. Until review has checked a claim, the lead reports it as "builder says".
5. **Play.** A dev build of the app runs on the scratch copy. The person plays the **play card**: a short checklist
   from the feature's "what must be true" items and the shape's examples. They tick each item or say what is wrong.
   The app must work the same way or better. Before the play, the memory script runs the same steps as every time and
   compares them with the record (memory and load time, the app and its window apart); during the play, the watch
   records the peak. A module that adds something the person uses (a Notebook, pages) adds its own steps to the script,
   and the shape names them. Nothing merges until it has been played.
6. **Retro** (`/retro`, a fresh agent, as its `SKILL.md` is written). Its suggestions go to the person ranked; a change
   to a standard, a scan or this loop needs their yes.
7. **Record and merge.** One comment on #147 with seven links, one per step: the shape, the commits, the checks, the
   review, the played card, the retro and the merge. Then the branch merges to `main` with the person's go-ahead, and
   the plan's item is ticked.

A module is done when all seven steps are, not when its scans pass.

## Designing a feature

**At most one design waits** ([#60](https://github.com/bradyg7/wordbench/issues/60), 2026-12-08): while a finished design (played, tickets cut) is still unbuilt,
no new design round starts.

Decided by the person, 2026-11-23 and 2026-11-24. It replaces the drawn boards (FigCraft), sheets, `review.html` decks
and full interaction tables, which are retired.

1. **Grilling with the docs.** The lead asks the person every open decision in rounds (`/grilling`), against
   [the principles](../../design/features/principles/README.md) and [the glossary](../../GLOSSARY.md). Answers are
   written in the folder's `## Decisions`, dated, as they are given.
2. **A throwaway prototype** (`/prototype`) in the Design clone. It reads the app's code but only adds its own files,
   kept in the design folder; the build later replaces them or folds them into the real ones.
3. **The person plays it**, and says what works and what does not. Another round of grilling and prototype follows
   until the person marks the folder **accepted**.
4. **What must be true**: the folder's short list, one item per thing a person does (below). The person writes and
   checks the first four lines.
5. **Tickets** are cut from those items (below).

**What must be true.** Each item in this form:

> **You see before:** [wide Notebook], a page open, the side list showing
> **You do:** drag the pane narrower
> **You see after:** [narrow Notebook], the same page still open, no older view shown
> **You feel:** Steady, no flash *(the one or two feel qualities most at risk; otherwise "checked at play")*
> — *for the builder:* **on disk** nothing changes · **`wb`** none: view only · **proven by** `notebook-width.spec`

- *Before* and *after* use [named states](../../GLOSSARY.md#named-states) in brackets. A new state is added to the
  glossary first. A reviewer searches for the bracketed name across all folders to find every item that meets it, and
  a combination no item covers is a blind spot found before building.
- *You feel* names only the [feel qualities](../../DESIGN_STANDARDS.md#the-feel-qualities) most at risk, plus what
  the person's play revealed; every item gets all of them by default.
- The builder fills the last line: what changes **on disk**, the **`wb`** command that reaches the same action (every
  core action has one), and the test it is **proven by**. The reviewer checks it. A builder never invents what an item
  leaves open: it stops, and the lead brings the question to the person.
- The format is a draft (2026-11-23), revised when something proves missing.

**Cohesion.** No feature invents a word that is not in [the glossary](../../GLOSSARY.md): a new one is added there
first, with the person's go-ahead. Features are designed one at a time, in the order set by mapping the whole app (the
person, in [the turnaround](../turnaround.md), step 4), so designs do not drift apart.

**Only the frame is accepted** (the person, 2026-12-04). Every other folder under `design/features/` is up for redesign
(2026-11-24) through this process; its drawn frames and interaction table are history, not a design to build from.

## Tickets

- The lead cuts an accepted design into tickets of a few *what must be true* items, each buildable and testable on its
  own, and each a GitHub issue labelled `ticket` ([what goes where](issue-tracker.md)), for every feature. Before delegating, the lead checks that the design is accepted and that the branch and its base commit are
  what the record says.
- A ticket is done only when every one of its items has a passing test on synthetic scratch data, at desktop width
  (`webkit-desktop` and `chromium-editor`); a feature is done only when every item is. **Desktop first** (the person,
  2026-12-07): the desktop app comes first, so phone widths (`webkit-phone`) gate no ticket and no feature until the
  phone's frame is designed (the frame's Q15). Builders and reviewers do not run or fix phone-only failures; a test
  written for a phone journey waits for that design. The phone project exists only with `WB_PHONE=1`
  (`playwright.config.ts`), which no ticket, CI job or script sets. Each item records which ticket built it; an item built only in
  part is marked `[ ] partly (…)`, and what is missing goes first in the next ticket's brief as its Part A.
- **File forms** (the person, 2026-11-21): how something is kept in Markdown or settings is the lead's call, in the most
  compatible form (Obsidian's where one exists), recorded dated under `## Decisions`. Other open questions go to the
  person.
- **Testing:** the builder runs only the ticket's own tests and the quick checks; CI runs the full suites on the push
  and gates the merge ([CODING_STANDARDS.md](../../CODING_STANDARDS.md)). Editor specs also run in Chromium on `msedge`,
  the engine of the Windows app (WebView2). A test that passes alone and fails in the suite goes on the brief's
  known-flake list; one that fails every time is a bug for the next ticket's Part A.
- A builder that stalls or drops is not restarted from scratch: the next one reads `git diff` and continues from the
  uncommitted work.

## The handoff after each ticket

In a ticket run it is the ticket's section of the pull request and a comment on its issue. From the lead to the
person: the tested commit and its base; each item with its test name and result; the CI run and
its suite counts; a running scratch preview, with the window and control to use, the synthetic data to expect and the
counts before and after each item; any question held for the person.

## Where the person approves the next step

1. A design folder is marked accepted, after the person has played its prototype.
2. Each held question is answered (recorded under `## Decisions`, dated).
3. After each ticket's handoff: go on to the next ticket. In a [ticket run](../../.claude/skills/run-tickets/SKILL.md)
   the lead starts each next ticket itself and the person reviews the pull request.
4. After the last ticket: one review of the whole feature and the desktop check in the real app
   (`node measure/desk.mjs`), then the push, CI, and the merge to `main` with the person's go-ahead (a ticket run has
   pushed and run CI already).
5. Version bump, release notes, tag and push (`v<version>`; see [commands.md](commands.md)).
6. Install through the updater, verified by Windows Codex. Shipped means installed.

Nothing is merged, tagged, released or installed without that step's go-ahead.

## Findings

A scheduled review (kept paused until the person turns it on) reads new top-level findings and writes a private, ranked
draft with proposed status changes. It changes nothing: the person approves any status change, and the lead turns
accepted findings into tickets, fixes or design questions.

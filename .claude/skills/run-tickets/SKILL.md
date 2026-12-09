---
name: run-tickets
description: Ticket run, from build to one pull request. Use when the person says to run a ticket or run a feature.
---

You are the lead. One ticket at a time, in blocking order, in the Main clone. The builder builds, the `reviewer`
reviews, you run the stages. The run ends at a pull request ready for the person; merging is theirs to approve.
What the run may push is in `AGENTS.md`.

## Before the first ticket

All true, or stop and ask:

- The design folder is marked accepted, and every ticket named is an open issue labelled `ticket`.
- `git status` is clean and no other session or builder is writing in Main.
- The branch is `feature/<folder>` or `fix/<what>`, started from the new `origin/main` or the base the record names.

## Each ticket

1. **Build.** Note the base commit. Start a fresh `builder` with the issue number and the branch. It builds as the
   `implement` skill says, up to the commit; where that differs from `builder.md` (review, full suite), `builder.md`
   wins. Done: every line of its report is built, and `Decisions I made` is listed.
2. **Push.** Check the commits hold only this ticket's files, then push the branch.
3. **Review.** Run `/code-review` from the base commit, then `reviewer`. Send findings to the same builder
   (SendMessage), push its fixes. Done: no findings left. At most 3 rounds.
4. **CI.** Open the draft pull request (first ticket), then wait on the run as `docs/agents/commands.md` says. A
   failure goes back to the builder, at most 2 times. Done: green.
5. **Retro.** Start a fresh agent to follow the `retro` skill's `SKILL.md`, as written, on this ticket's session logs
   (yours and its subagents'). The run is the person asking for it. Done: its ranked suggestions are in hand; the
   person picks which to apply.
6. **Record.** Comment on the issue: commit, each item with its test, CI run, decisions, retro suggestions. Add the
   ticket's section to the pull request.

## After the last ticket

Review the whole feature, run `node measure/desk.mjs` on a scratch copy, write the `Closes #N` lines and the
folder's `## Tickets` lines, and mark the pull request ready once CI is green.

## The pull request

Written as the `pr` skill says, plus:

- **Decisions the AI made:** ticket, decision, why, and how hard it is to undo.
- **Questions held for you.**
- **Each item and its test**, with the CI run.
- **Try it:** the scratch preview, what to click, what you should see.
- **Retro suggestions**, ranked.

## Stop and ask the person

An item leaves behavior open; a study file format or the glossary would change; a round limit is reached; files you do
not recognize appear. Ask the one question, and hold that ticket until it is answered.

After a compaction, reread the ticket issues and the pull request before going on.

# Working rules for Claude in this repository

## Process
- Reply to the user in Italian, tersely.
- Implementation goes to background agents; they commit, push, and check Pages.
- After every push, check the "pages build and deployment" run for the pushed commit.
- Token saving. During long work, update the user at most once an hour, then give a final
  explanation. On request, super-saving mode: no updates, only the final explanation. During
  the Italian night (02:00-07:00 Europe/Rome), unless told otherwise, switch to super-saving
  mode on your own. At every message, check the time in Europe/Rome (`TZ=Europe/Rome date`) to
  know which mode applies; when in doubt, ask before proceeding.
- Checkpoints. Every 30 minutes of work, save a checkpoint to the session's scratchpad
  directory: the uncommitted changes as a patch (tracked and untracked files), and where the
  work stands (what is done, what is next). A lost container or a rate limit then costs at most
  30 minutes. Checkpoints stay in the scratchpad, never on a git branch.
- Disk. When the container's disk use reaches 85% (`df` on the working directory), clean up on
  your own whatever is no longer needed:
  - agent worktrees whose commits are on the branch and that hold no uncommitted changes;
  - test output (`tests/out`), caches and old logs;
  - checkpoints of work already pushed.

  Never delete uncommitted or unpushed work, the user's data, or the current checkpoints.
  Anything you are unsure of, ask first.
- Write clean code from the first draft, as if the lint rules applied while writing (no unused
  variables, imports or exports, no dead code, no duplicated helpers, consistent style), not
  cleaned up afterwards.
- Test cadence, counted over changes (commits): 1, 2, LINT, 4, 5, SUITE, then again. The 3rd
  change of each six runs `npm run lint`, the 6th the full suite (`npm test`); every change runs
  the tests related to it. A big change, or a user request, runs lint and the full suite at once.
- Never commit untested or half-done work: the branch deploys to GitHub Pages.
- Backward compatibility: an old project is opened by redoing the calculations with the current
  engine, from the parameters that still exist and the original data. Parameters that no longer
  exist are ignored (they are no longer useful); new parameters take their defaults. Results saved
  by an old version are never kept or shown as they were, and no code is kept for old algorithms
  or old formats: no per-version cases for old projects.
- None of the user's data may be in the repository, in any commit: no file of theirs
  (measurements, uploads, images, exports, screenshots of them), and nothing from which their
  data could be downloaded or rebuilt (a pattern's points, an image's pixels). The user's files
  live only in the container (the scratchpad). File and sample names, and results quoted in the
  docs, are allowed. Tests use synthetic fixtures only.
- Never commit symlinks, nested git repositories or `.claude/worktrees`.

## UI layout rules
- **Plot on the left, tables / info / parameters on the right: tops aligned.** The first thing
  written in the right column (its first title, e.g. "PARAMETERS" or "Windows"; the first box
  where there is no title) has its top on the same horizontal line as the top edge of the
  plot's frame on the left, NOT on the line of the plot's selector/toolbar above the frame.
  Applies to every card laid out this way, in every module.
- **Sample selectors** (`snav.js`): the `‹ n/N ›` part has one fixed width everywhere, enough
  for `‹ 000/000 ›`; the name after it takes the room up to the toolbar and is cut with "…"
  only where it would reach it.
- **Numeric fields**, everywhere in the app, behave alike, through one shared helper:
  - either '.' or ',' is read as the decimal mark, and no thousands separator is accepted;
  - on Enter or on leaving the field, the field shows the value taken, rewritten in the app's
    one format ('.2' becomes '0.2', '1,5' becomes '1.5');
  - no field parses numbers on its own.

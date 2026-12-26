# GC research: the archive

**The GC (TCD) research is closed** (v627, 2026-12-19). Its result is the engine `tcd-8` in
`gc-tcd.js`: every peak the injection's pulse, the analytic start, τ1's soft prior from the GC
method, S310's rebound and the normal equations' solver. What it chose, what it rejected and why,
and the numbers behind them stay in the directories below; their scripts stay as an archive.
`research/free-shape/` is not part of it: it is the Rietveld (XRPD) study of the free crystallite
shape.

## The directories

In the order the work went. "Run at" is the revision the scripts were written for (see
[The scripts](#the-scripts)).

| directory | what it was | its conclusions | run at |
|---|---|---|---|
| [gc-negpeaks](gc-negpeaks/README.md) | H₂ and O₂ areas never negative (engine v621–v622, `tcd-3`); the rule in the app since v623–v624 | README (round 1: the trade-off, why no bound, clip or flat-prior Bayes); [round3.md](gc-negpeaks/round3.md) (R1: a gas detected above its chromatogram's own noise fits, the clean-stretch detector); [round4.md](gc-negpeaks/round4.md) (the threshold pooled over a series; the standards' fixed shape, parked); [round5.md](gc-negpeaks/round5.md) (the budget's knee: 500 noise fits a series) | 2458780 |
| [gc-general](gc-general/README.md) | GC for any chromatogram: a declared setup per tab, presets, peaks suggested by correlating areas with the GC table (v622); not implemented | README §2–§7 (the plan, in six phases; BACKLOG); revised in PLAN-v629.md | 830a223 |
| [gc-speed](gc-speed/README.md) | the integration ×1.6 faster with the same doubles (v624, `tcd-5`); done in v625 | README §3–§5 | afb5390 |
| [gc-analytic](gc-analytic/README.md) | the EMG shape's derivatives analytic, statistically the same results (v624–v625); done in v626 (`tcd-7`); the EMG is gone from v627 | README §6; it found the standards' fragile fits | 99c4ba8 |
| [gc-fragile](gc-fragile/README.md) | the fragile fits and S310 (v626, `tcd-7`), then the peak's shape in five steps | README (many genuine minima, the one-Gaussian trap, `startsEsc`; S310 never really negative: the rebound, §5 item 2); [constraints.md](gc-fragile/constraints.md) (no constraint cures the trap); [shape.md](gc-fragile/shape.md) (the EMG model is not identifiable; O₂'s left component is no species); [plug.md](gc-fragile/plug.md) (the sloped plug and its coupling, later dropped); [pulse.md](gc-fragile/pulse.md) (only a leaning pulse fits; the sawtooth); [load.md](gc-fragile/load.md) (no load effect; the runs are two instruments; the two-slope pulse `p2d`, §5.1) | 14b6124 |
| [gc-starts](gc-starts/README.md) | the analytic start from the raw peak (v626) | README §1–§3 (the relations, the 20 × noise gate), §10 (the plan) | 14b6124 |
| [gc-final](gc-final/README.md) | the final test: sawtooth, `p2d`, truncated exponential, the start, τ1's prior at V/F (v626) | README §1 (the shapes), §3 (τ1's prior), §5 (the verdict: the sawtooth within the time budget, `p2d` the better model), §6 (the plan; `p2d` taken once made fast) | 14b6124 |
| [gc-p2d-speed](gc-p2d-speed/README.md) | `p2d` made fast with the same doubles (×1.63; v626) | README §2–§5, §6 (the port) | 14b6124 |
| [gc-pulse-physics](gc-pulse-physics/README.md) | the injection pulse from physics: the chain, valve 3, S310, the step, the method's parameters (v626) | README §3, §6, §8 (§8.4: why the prior needs only the loop's volume and the flows as the method shows them) | 14b6124 |
| [gc-fast](gc-fast/README.md) | the reference R, the acceptance gate and the bench for `tcd-8`'s speed-ups (v626) | [FINAL.md](gc-fast/FINAL.md): gate v2 (§1), the verdicts (§3), kept and dropped (§5), **`tcd-8` = C1** (§6), the port and its tests (§7) | 14b6124 |
| [gc-fast-solver](gc-fast-solver/README.md) | the solver: the trust-region step from the normal equations (H) | README §5–§7; FINAL.md §2.1 (H′) | 14b6124 |
| [gc-fast-noise](gc-fast-noise/README.md) | the noise fits' tolerances (N) | README §3, §6–§7 | 14b6124 |
| [gc-fast-starts](gc-fast-starts/README.md) | warm starts and the rebound as one pass (W_held, RB) | README §3–§4 | 14b6124 |
| [gc-fast-review](gc-fast-review/) | adversarial reviews of the three studies above | [noise.md](gc-fast-review/noise.md), [solver.md](gc-fast-review/solver.md), [starts.md](gc-fast-review/starts.md), each its verdicts and recommendation; taken up in FINAL.md §2 | 14b6124 |

**What was dropped, and why:** gc-fast's FINAL.md §5, gc-final §5 ("Not"), gc-fragile's
constraints.md, shape.md, plug.md and pulse.md, and each study's "Dropped" section. **Left open:**
FINAL.md §5 ("What stays open") and BACKLOG.md (the injection's numbers per file, RB's worst
stress windows, the standards' fixed shape, any setup).

**Cited from the app** (`gc-tcd.js`, `tests/gctcd-engine.test.mjs`, README.md, BACKLOG.md,
ALERTS-REVIEW.md): gc-fragile load.md §5.1, README §5 and `scripts/fit-core.part.js`; gc-final §1, §3, §5, §6; gc-p2d-speed §3,
§6; gc-starts §2, §3, §10 and `scripts/family.mjs`; gc-fast FINAL.md §5–§7 and `scripts/combo.mjs`;
gc-fast-solver `scripts/robust.mjs`; gc-pulse-physics §8.4; gc-negpeaks (rounds 1–5, round4.md,
`results/r4-drift.md`, `scripts/r4-run.mjs`); gc-general; gc-speed; gc-analytic. Keep these files
and their section numbers.

## The scripts

An archive. Each study builds its engines from the working tree's `gc-tcd.js` (text edits of that
revision's code, or the `*.part.js` harnesses spliced into it), or imports the app's modules as
they were then, so its scripts run only on the revision in the table, checked out apart:

```sh
git worktree add ../gc-archive 14b6124        # v626's gc-tcd.js: gc-fragile to gc-fast-review
cd ../gc-archive/research/gc-fast/scripts     # then as the study's README says
```

- **14b6124** (v626, `tcd-7`) holds every study from gc-fragile on at its final state; they import
  one another's scripts (gc-fragile's `fit-core.part.js`, gc-analytic's `compare.mjs`,
  gc-p2d-speed's `engine.mjs`), so they run from one checkout.
- The earlier studies were written for older engines: gc-negpeaks and gc-general for v622
  (`tcd-3`), gc-speed for v624 (`tcd-5`), gc-analytic for v625 (`tcd-6`, its engines read from
  v624 by `git show`).
- **The user's data are not in the repository.** Most scripts take the data folder as an argument
  and write per-chromatogram output only outside it; the synthetic ones (e.g. gc-negpeaks'
  `theory.mjs`, `r3-setups.mjs`, gc-general's `suggest-synth.mjs`) need none.
- **Round 4's re-run on a new calibration** (BACKLOG's parked fixed shape,
  `node research/gc-negpeaks/scripts/r4-run.mjs …`) reads each fit through v622's 8-slot EMG shape
  (`physical(p, 8*k)`): it runs at 2458780; on `tcd-8` (9 slots a peak, the pulse) it needs porting
  first.

Removed when the research closed, as the docs quote them: gc-general's `results/` and gc-negpeaks'
`results/theory.md`, `real-report.md`, `synth-report.md`, `r3-real-report.md`, `r4-pooled.md`. They
are in git history (at 14b6124).

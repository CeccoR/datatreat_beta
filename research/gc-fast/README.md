# GC fit: the reference, the acceptance gate and the bench for `tcd-8`'s speed-ups

Research, not part of the app: no app file is changed. `tcd-8` is `p2d` (gc-fragile's two-slope
pulse ending at 0) with gc-starts' analytic start and τ1's soft prior at the GC method's V/F
([../gc-final/README.md](../gc-final/README.md) §5–§6), made fast without changing a double by
[../gc-p2d-speed/README.md](../gc-p2d-speed/README.md). Before it is ported, several studies look
for more speed in separate layers (the noise fits, the solver, the starts, the prior, the model);
the user's rule is that **any variant at least as precise as this one is kept, however small its
gain**, the results no longer bit-identical. This directory is the common ground they are judged
on: the reference **R**, its runs kept once, an acceptance **gate** that says whether a candidate
**C** is at least as precise as R, criterion by criterion, and a **bench** that times R, C and v626
interleaved.

**R** is gc-p2d-speed's fast engine in the configuration
`p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi` (`scripts/lib.mjs` `R_SPEC`),
bit-identical to gc-final's `p2d` with the analytic start and the τ1 prior (gc-p2d-speed §3; here
again: R's 22 quick-subset results are the same to the bit as gc-p2d-speed's stored run). The data
are the user's 9 run files (421 chromatograms) and `CALS_filtrato` (21 standards), in the container
only (no other file of standards is read: `loadFiles` takes `CALS_filtrato` alone); this page
quotes only aggregates, counts, timings and file names.

## How to judge a candidate

### What a candidate is

A candidate is an **engine factory** and a **spec**, as gc-p2d-speed's `scripts/engine.mjs` is:

- the factory, a module exporting `async engine(spec, dir)` → `{ spec, E, url, method, scale }`:
  `E` the engine module (it must export `integrateChromatogram`, `noisePlan`, `decideSeries`,
  `DEFAULT_METHOD`, and for R's cost and the synthetic series `windowProblem`, `fitDefaults`,
  `windowModelK`), `url` its file URL (the pool's workers import it), `method` the GC method with its
  `fit.x`, `scale` the factor the data are multiplied by (1; 1 + 1e−12 for the `scale` twin);
  optionally `methodAt(split)`, the method of a file run at a split of 1:1 or 2:1 (by default
  `fit.x.vf.split` is set, gc-p2d-speed's `jobs.mjs` `methodAt`);
- the spec, a list of options a comma between. **It must take gc-fragile's twins appended**
  (`scale`, `nudge`, `nudgeM`, `nudge7`, `nudge7M`, `nudge5`: the data × (1 + 1e−12), the start ×
  (1 ± 1e−9), (1 ± 1e−7), (1 + 1e−5)) and, for the `starts` part, `startsVar`.
- Its fits' vectors in R's layout (10 slots a peak, the step's 3, the baseline's 2), so that R can
  cost them; a window R cannot cost is left out of (a) and (b).

The easiest candidate is **a new option of gc-p2d-speed's engine** (`--spec=` alone, the default
factory), or **a factory of your own that calls gc-p2d-speed's `engine()` and edits the module's
text** the way gc-p2d-speed's does with gc-starts' (`replaceOnce` on the source, written under `dir`
by its hash, imported). Such a factory takes every twin and option by construction.

### The commands

From `research/gc-fast/scripts/`, with `D` the data folder and `O` the runs' folder, both in the
scratchpad (`O=…/scratchpad/gcfast`: R, its twins, its nulls and the synthetic series are already
there):

```sh
# 1. quick: 22 chromatograms (2 a run file; standards #3, #8, #14, #17), about 3 min on 2 workers
node ref.mjs $D $O --quick --tag=NAME --engine=PATH --spec=SPEC     # parts full, twins, synth
node gate.mjs $D $O --quick --cand=NAME --list
node bench.mjs $D $O --quick --cands="PATH::SPEC" --rounds=5
# 2. full: all 442 chromatograms, about 30 min on 2 workers
node ref.mjs $D $O --tag=NAME --engine=PATH --spec=SPEC
node gate.mjs $D $O --cand=NAME --list
```

- `--engine` defaults to gc-p2d-speed's `engine.mjs` (then `--spec` alone names the candidate);
  `--spec` defaults to R's. In `bench.mjs`, a candidate is `PATH::SPEC`, or `SPEC` alone for the
  default factory; several, `;` between.
- `ref.mjs --parts=` picks the parts (default `full,twins,synth`; also `starts`, gc-fragile's
  varied starts, more minima for the best known ones, and `hp`, the high-precision noise fits, full
  mode only); `--workers=` (default 2: the machine is shared, use no more).
- A tag holds one candidate (ref.mjs refuses to mix two in a tag). Its runs go to `O/NAME/`:
  `full.<q|f>.bin.gz` (every chromatogram's result as the app returns it, less the solver's
  intermediate vectors, each file decided by the candidate's `decideSeries`, each chromatogram's
  thread cpu and wall time), `twin-*.<q|f>.bin.gz` (the free fits under each twin),
  `synth.<q|f>.bin.gz` (the synthetic series' decided gases), `meta.json` (spec, times). gzipped v8;
  a quick candidate takes about 0.2 MB, a full one about 3 MB.
- `gate.mjs --list` names the windows found worse than R beyond R's own scatter (file, injection,
  Δcost, scatter) and each changed decision; the last line is `GATE: PASS` or `GATE: FAIL (…)`.
- `bench.mjs` runs v626, R and the candidates in one process, interleaved, and prints the cpu and
  wall ratios against v626 and against R, median [min, max] over the rounds. The full set takes
  about 1 h 40 min a process for three engines (`--procs=2` halves it): it is for the final timing,
  on an idle machine.

### The criteria

Every cost is R's: ½Σr² of R's own `windowProblem` (the model, its priors, τ1's prior, the limits)
on the fit's own points, whatever engine made the fit. A **twin** of R (its free fits and its
refits made again, perturbed as above) is a change of path as harmless as any: so each tolerance is
**the largest value R's perturbations reach against R** (in magnitude, so that a candidate may differ from R as much as R differs from itself) (computed in each gate call from R's runs,
`gate.mjs --calib` prints them), and for what the twins cannot show (the decisions, T and U), the
largest a **null** reaches: a full integration of R perturbed (`ref.mjs --null`: `R-n7` the start ×
(1 + 1e−7), `R-sc` the data × (1 + 1e−12), `R-nM` the start × (1 − 1e−9); the gate takes every run
made with `--null`). `R-sc` is also a different draw of the noise pieces: the app seeds their
places from the chromatogram's own bits (`seededBy`), so 90 % of its noise areas differ from R's
(36 % by more than their RMS), against 2.7 % (0.7 %) for `R-n7`: it is T's and U's sampling
scatter, measured. A candidate that does better than R anywhere gains by it: every test is
one-sided.

| | criterion | PASS when | tolerance from |
|---|---|---|---|
| (a) | **minima**: per window (each free fit; each refit by the gases held), C's cost against R's | Σ Δcost ≤ the largest \|Σ\| of R's perturbations; the sign test of worse against better (by > 1e−6 of the cost) p ≥ 0.05; windows worse than R by more than R's own scatter there (the twins' and nulls' largest \|Δcost\| on that window, ≥ 1e−6 of its cost) no more than a perturbation shows against the others, and of them those worse by > 1 in cost (Δχ² > 2: another minimum) no more either | R's twins and nulls |
| (b) | **areas**: mean \|A − A_best\| / SE, A_best the best known minimum (the lowest cost any run in OUT reached on those points: R, its twins, starts, nulls, every candidate), SE R's fit sd, by type (the H₂ standards' H₂, the O₂ standards' O₂, the runs' H₂ and O₂, S310) | C's ≤ R's + the largest \|difference\| of R's perturbations, overall and by type; C's bias against R (mean ΔA / SE) by type within the twins' largest \|bias\|, unless C is nearer the best known there | R's twins |
| (c) | **k** (transferK over each run file's GC table, by gas) | \|Δk\| ≤ 1 sd of k (the areas drawn again with their uncertainty, the larger of the fit's sd and the noise areas' RMS, 100 times), or the twins' and nulls' largest if larger | R's twins, nulls |
| (d) | **decisions** | every changed decision explained: borderline (the area within 3 sd of T's sampling scatter, the noise areas resampled, of both R's and C's threshold), or where R's own decision is unstable (a twin's free area on the other side of R's threshold, or a null deciding otherwise); no more unexplained ones than a null shows | nulls |
| (d) | **T and U** against R's high-precision ones (`hp`: the noise fits × 8 on 2026.03.02, 2026.11.17, 2026.11.19 and the four quick standards), in units of their sampling sd at the plan's size (the hp pool subsampled) | C's RMS and \|mean\| over the thresholds ≤ R's + the nulls' largest \|difference\| | nulls (without: 0.5 sd, provisional) |
| (e) | **fragility** (gc-final §7: a twin moving a peak's area by > 0.1 of its sd or its sd by > 0.1 of itself; ≥ 1 sd in brackets) | C's total and ≥ 1 sd counts ≤ R's | strict |
| (f) | **synthetic** (`synth.mjs`: series made from R's fits of 8 run chromatograms, 4 of A and 4 of B, 20 chromatograms each; the gases at 0, 3 sd, 10 sd and their fitted area; the detector's noise; integrated as the app does) | false detections: the one-sided sign test on the blanks C and R decide differently, p ≥ 0.05; \|bias\| and mean squared error at 10 sd and at the fitted level ≤ R's + 1.96 se of the paired difference | sampling (paired) |

In quick mode (k, T and U need whole files) (c) and (d)'s T and U are not judged; quick is for
iterating, full for the verdict.

**The gate checked on the quick subset** (R's six twins and three nulls; probes of
gc-fragile's and gc-p2d-speed's options as candidates): each null against R with the other two as
nulls, PASS; ftol 1e−7 in place of 1e−6 (more precise: better in all 6 free fits and 4 refits that
move, Σ −11), PASS; the robust pass stopped at ftol 1e−6 (`robF6`), PASS here, ×0.92 of R's cpu;
the robust pass capped at 30 evaluations (`rob30`), **FAIL** on (a) (5 windows worse beyond R's
scatter, against 3 for a twin), (b) (the H₂ standard twice as far from its best known minimum)
and (e) (6 fragile fits, 6 by ≥ 1 sd, against R's 3 (2)).

## R, the reference (`ref.mjs`, full mode)

R's runs, kept in the scratchpad (`gcfast/R`, 3 MB): the full integration of the 442
chromatograms, the free fits and refits under the six twins, the varied starts, the synthetic
series and the high-precision noise fits; and the full integrations of its nulls `R-n7`, `R-sc`,
`R-nM`. R's full results are the same to the bit as gc-p2d-speed's stored run (442 of 442), and its
fragility is gc-final §7's `p2d` row exactly.

| | A (120) | B (300) | standards (21) |
|---|---:|---:|---:|
| free fits: χ²ᵣ median (> 4) | 2.89 (4) | 2.23 (12) | 2.78 (6) |
| restarted (χ²ᵣ > 4 or the step 3 sd off its prior); S310's rebound | 6; 1 | 12; 0 | 8; 3 |
| noise fits, refits a chromatogram | 24.9, 0.72 | 20.0, 0.37 | 38.0, 0.95 |
| cpu a chromatogram (the worker's thread, a shared machine) | 2.06 s | 2.45 s | 6.89 s |
| above its best known minimum (R's own model) by > 1 in cost (by > 10) | 4 (0) | 6 (1) | 6 (4) |

- **Time:** 1 127 s of cpu for the whole set (gc-p2d-speed's 969 s was on an idle machine; the
  shared one here makes every engine 10–20 % slower in cpu, so only interleaved ratios count).
- **Fragility** (gc-final §7): H₂ standards 0 (0), O₂ standards 9 (8), the runs' H₂ 3 (0), O₂ 2 (1),
  S310 10 (9): 24 (18) in all.
- **The best known minima** (R's model, every run in `gcfast`: R, its twins, varied starts and nulls):
  R's mean |A − A_best| / SE is 0.004 in the H₂ standards, 0.019 and 0.036 for the runs' H₂ and O₂,
  0.12 for S310, but **2.7 in the O₂ standards**, where six of R's fits sit above a minimum
  another run found (four by more than 10 in cost: Σ 2 366). The varied starts alone find a
  lower cost in 270 of 441 windows, by more than 1 in 13. **gc-final's best known minima** (the
  lowest χ²ᵣ of any model among the gc-final runs still kept: v626 and its twins, `p2c`, the
  sawtooth and `p2d` with their twins): R is 0.39 and 0.47 SE from their areas in the runs' H₂ and
  O₂, 2.1 and 3.3 in the H₂ and O₂ standards, 0.44 for S310, its χ²ᵣ 0.09 above theirs in mean
  (`gate.mjs --gcfinal=DIR`, information only: another model's minimum is not R's to reach).
- **k:** its sd (the areas drawn again with their uncertainty) is 0.020–0.078 % for H₂ (B's four
  files with H₂ in the table) and 0.70–1.40 % for O₂; R's twins move it by at most 0.008 of it.
- **T and U against the high-precision reference** (`hp`: 127 chromatograms with their noise fits
  × 8, 2 586 s of cpu; 14 thresholds: 3 run files × 2 gases, 4 standards × 2): R's T sits
  +0.77 of its sampling sd above the reference in mean (RMS 1.30), U +0.51 (RMS 0.99): R's own
  draw of noise pieces is on the high side; `R-sc`, another draw, +0.19 (0.79) and −0.09 (0.92);
  `R-n7`, the same draw on another path, +0.74 (1.12) and +0.49 (0.84).
- **Synthetic** (64 blanks a gas, 32 chromatograms at each level): false detections H₂ 4 (6.3 %),
  O₂ 1 (1.6 %); at 10 sd the bias +0.43 sd (H₂) and +0.14 sd (O₂), RMSE 1.85 and 1.96 sd; at the
  fitted level −0.05 and +0.21 sd, RMSE 2.38 and 1.96 sd; detected at 3 sd 21 and 6 of 32, at
  10 sd 32 and 31.

## Scripts (`scripts/`)

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (OUT, in the scratchpad) and prints only aggregates, counts, timings and file names.

| script | what it does |
|---|---|
| `lib.mjs` | the data (the run files and `CALS_filtrato` only, with the run files' GC tables), the quick subset, a candidate (factory and spec; `v626` the app's engine), the integration on the app's pool with each chromatogram's thread cpu, R's cost of any fit, the runs' gzipped files |
| `ref.mjs` | a candidate's runs: `full`, `twins` (free fits and refits), `starts`, `synth`, `hp` |
| `synth.mjs` | the synthetic series, made once from R's full run (no fit of their own) |
| `gate.mjs` | the gate: (a)–(f) against R, the tolerances from R's twins and nulls, PASS or FAIL |
| `bench.mjs` | v626, R and candidates timed in one process, interleaved, cpu and wall |
| `profile.mjs` | where R's time goes: the fits, their passes, the solver's parts (the SVD's QR and sweeps apart), the analytic start, the fits' set-up; the layers' shares and what each would gain if free |

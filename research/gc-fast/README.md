# GC fit: the reference, the acceptance gate and the bench for `tcd-8`'s speed-ups

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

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
again: R's 442 results are the same to the bit as gc-p2d-speed's stored run). The data
are the user's 9 run files (421 chromatograms) and `CALS_filtrato` (21 standards), in the container
only (no other file of standards is read: `loadFiles` takes `CALS_filtrato` alone); this page
quotes only aggregates, counts, timings and file names.

**The conclusion of the speed-up studies, every candidate judged by gate v2 and timed on the full
set on an idle machine: [FINAL.md](FINAL.md)** (`tcd-8` = R with the normal-equations solver, the
noise fits' robust pass at ftol 1e−4, the refits' warm start and S310's one-pass rebound: gate v2
PASS, ×0.351 of R's cpu and ×0.515 of v626's on the full set).

**In short:**
- **Gate v2** (`gate.mjs --v2`, § Gate v2): the reviews' audit of the gate answered: T and U
  against a high-precision reference on every run file and standard, signed and paired checks of
  the noise areas' tail against R's path nulls, the false-alarm rate, a converged-fit check, 512
  synthetic blanks a gas, and the O₂ standards' bias tolerance 0.94 SE in place of 11.4. R's four
  nulls pass it, `nRobF4,nTolF5,nNoSd` fails it, `nRobF4,nNoSd` passes.
- **The gate** (`gate.mjs`, criteria (a)–(f) below) judges a candidate against R on the minima,
  the areas against the best known minima, k, the decisions with T and U against a high-precision
  reference, the fragility and synthetic series; every tolerance is the magnitude of R's own
  scatter, measured on R's six twins and three nulls (§ The tolerances). Every null passes; a
  probe that is more precise (ftol 1e−7) passes, one that is less (the robust pass capped at 30
  evaluations) fails.
- **R's numbers** (§ R): its fragility is gc-final's (24 fits, 18 by ≥ 1 sd: 9 (8) in the O₂
  standards, 10 (9) S310); it sits 0.02–0.04 SE from its best known minima in the runs' gases but
  2.9 SE in the O₂ standards; synthetic false detections 6.3 % (H₂) and 1.6 % (O₂); R's T is +0.77
  of its sampling sd above the high-precision one, a different draw of noise pieces +0.19.
- **The time** (`bench.mjs`, quick subset, 5 rounds interleaved, a shared machine): R costs
  ×1.59 [1.52, 1.63] of v626's cpu (run files ×1.68, standards ×1.40).
- **Where it goes** (`profile.mjs`): the noise fits are 95 % of it, their robust pass alone 63 %;
  by operation the SVD is 63 % (its QR 24 %, its Jacobi sweeps 39 %), the model 11 %, the shapes'
  derivatives 8 %, the rest of the trust-region loop 11 %. The analytic start is 0.1 %, the
  decisions nothing; τ1's prior costs nothing a evaluation but 2 % more evaluations in the runs
  (17 % in the standards). **Free, the noise fits' robust pass would make the whole ×2.7, the SVD
  ×2.7; the model, the derivatives and the rest of the loop each ×1.09–1.13.**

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
# 2. full: all 442 chromatograms, about 35 min on 2 workers of a shared machine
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

**The gate checked on the quick subset** (R's six twins and three nulls; probes of gc-fragile's
and gc-p2d-speed's options as candidates): each null against R with the other two as nulls, PASS;
ftol 1e−7 in place of 1e−6 (more precise: better in all 6 free fits and 4 refits that move, Σ −11),
PASS; the robust pass stopped at ftol 1e−6 (`robF6`), PASS, ×0.92 of R's cpu; the robust pass
capped at 30 evaluations (`rob30`), **FAIL** on (a) (5 windows worse beyond R's scatter, against 3
for a twin) and (e) (6 fragile fits, 6 by ≥ 1 sd, against R's 3 (2)).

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
  0.12 for S310, but **2.7–2.9 in the O₂ standards** (the pool grows as candidates are run), where
  six of R's fits sit above a minimum another run found (four by more than 10 in cost: Σ 2 366).
  The varied starts alone find a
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

## The tolerances, calibrated (`gate.mjs --cand=R --calib`)

Each of R's perturbations against R, full mode (the nulls' free fits and refits are their twins'
to the bit, so they speak only for k, the decisions, T and U):

| statistic | scale | nudge | nudgeM | nudge7 | nudge7M | nudge5 | R-n7 | R-nM | R-sc | tolerance |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| (a) free fits: Σ Δcost | +198 | −1 898 | −1 755 | +1 407 | −1 502 | +445 | | | | ≤ 1 898 |
| … worse beyond the others' scatter (by > 1) | 1 (0) | 9 (0) | 14 (0) | 30 (2) | 23 (2) | 36 (2) | | | | 36 (2) |
| (a) refits: Σ Δcost | −71 | −137 | −119 | −168 | −4 483 | +2 477 | | | | ≤ 4 483 |
| … worse beyond the others' scatter (by > 1) | 0 (0) | 1 (0) | 1 (0) | 7 (0) | 7 (0) | 21 (3) | | | | 21 (3) |
| (b) mean \|A − A_best\| / SE against R's 0.098 | +0.002 | −0.028 | −0.017 | +0.121 | −0.027 | −0.022 | | | | + 0.121 |
| (b) bias, O₂ standards (SE) | −0.08 | −1.51 | −1.00 | −11.36 | −1.77 | −1.01 | | | | 11.36 |
| (b) bias, the runs' H₂; O₂ (SE) | 2e−5; −8e−6 | 0.001; −2e−4 | 9e−5; −1e−4 | −1e−4; −1e−4 | −5e−5; 1e−4 | −8e−4; −0.007 | | | | 0.001; 0.007 |
| (c) largest \|Δk\| / sd(k) | 0.002 | 0.008 | 0.007 | 0.007 | 0.006 | 0.005 | 0.007 | 0.007 | 0.002 | 1 |
| (d) decisions changed (unexplained) | | | | | | | 1 (0) | 0 (0) | 3 (0) | 0 |
| (d) noise areas moved by > 0.1 (> 1) RMS | | | | | | | 2.7 (0.7) % | 1.8 (0.5) % | 90 (36) % | — |
| (d) T against hp: RMS; mean (R: 1.30; +0.77) | | | | | | | 1.12; +0.74 | 1.32; +0.87 | 0.79; +0.19 | + 0.50; + 0.58 |
| (d) U against hp: RMS; mean (R: 0.99; +0.51) | | | | | | | 0.84; +0.49 | 1.04; +0.61 | 0.92; −0.09 | + 0.15; + 0.41 |

- **R's own minima are not one point**: under a start nudged by 1e−9 the free fits' costs move by
  Σ −1 898 (mostly the large O₂ standards finding lower minima), so the aggregate test is loose;
  the sharp ones are the sign test, the count of windows worse by more than 1 in cost beyond R's
  scatter (2 for free fits, 3 for refits) and the fragility counts.
- **The O₂ standards are R's weak spot**: a twin moves their mean area by up to 11 SE, and R sits
  2.9 SE from their best known minima in mean. A candidate that reaches lower minima there passes
  (b) by being nearer the best known.
- **T and U**: R's own draw of noise pieces puts its T +0.77 sampling sd above the reference;
  another draw (`R-sc`) +0.19; so a candidate may differ from R's RMS and mean by about half a
  sampling sd. A changed decision counts as borderline within 3 sd of T's sampling scatter: `R-sc`
  flips three, at 2.0, 0.7 and 2.1 sd.
- Every null, gated against R with the other two as nulls, passes; so do R against itself, and
  in quick mode ftol 1e−7 and `robF6`, while `rob30` fails (a) and (e).

## Gate v2 (`gate.mjs --v2`)

The three reviews ([../gc-fast-review/](../gc-fast-review/)) found where the gate above is blind:
(d)'s T and U read a high-precision reference on 3 run files only, the Pt files with a large H₂
peak among those left out; they judge |mean| and RMS against a reference R's own draw sits +0.77 sd
above, so a fall of T reads as a gain; a changed decision is "borderline" within 3 sd of T's
sampling scatter, so no shift of T below 3 sd shows; (f)'s 64 blanks a gas cannot see a doubling
of the false detections; the O₂ standards' bias tolerance (11.4 SE) is one window of one twin; and
(a), (b), (e) cannot see a candidate that changes the noise fits alone. Gate v2 keeps v1's
criteria where they work and adds what the reviews asked for. v1 runs as before (no `--v2`).

```sh
# the references (once): R's noise fits × m on every run file and standard, and run to convergence
node hp2.mjs $D $O $F/hp --name=R-hp-gate --from=$O/R/hp.f.bin.gz                # 03.02, 11.17, 11.19, 4 standards × 8
node hp2.mjs $D $O $F/hp --name=R-hp-0303 --from=…/gcfast-review-noise/hpR-0303.bin.gz
node hp2.mjs $D $O $F/hp --name=R-hp-pt --from=…/gcfast-review-starts/out/R-hpPt/hp.f.bin.gz --files='^2026\.11\.(04|10|12)'
node hp2.mjs $D $O $F/hp --name=R-hp-1116-HG --files='^(2026\.11\.16|HG)' --mult=4
node hp2.mjs $D $O $F/hp --name=R-hp-std --files='^CALS' --skip-quick --mult=8
node hp2.mjs $D $O $F/tight --name=T-0303 --from=…/gcfast-review-noise/hpT-0303.bin.gz   # and T-1117
node hp2.mjs $D $O $F/tight --name=T-1104 --files='^2026\.11\.04' --mult=1 --ctx='{"tol":{"ftol":1e-10,"xtol":1e-10,"gtol":1e-10}}'
# each run (R, its nulls R-n7 and R-sc, and every candidate): the synthetic series with power
node ref.mjs $D $O --tag=NAME --engine=PATH --spec=SPEC --parts=full,twins,synth,synth2 --workers=4
node gate.mjs $D $O --cand=NAME --v2 --refs=$F --list [--calib]
node power.mjs $D $O --refs=$F [--base=TAG]                                        # what each criterion sees
```

**The references** (`hp2.mjs`, `F=…/scratchpad/gcfast-final`; R's runs, set 0 of each the plan's
own pieces, the same to the bit as R's full run): every run file with R's noise fits × 8
(2026.03.02, 03.03, 11.17, 11.19) or × 4 (11.04, 11.10, 11.12, 11.16, `HG`), every standard × 8;
the reviews' runs reused, 2026.11.16, `HG` and 17 standards made here (1 490 s of cpu). The
reference of a threshold is R's sets 1 … m − 1, **not the plan's own set**: R's plan-size T is then
an independent draw against it (v1's pool held R's own pieces). And R's noise fits run to
convergence (ftol = xtol = gtol = 1e−10, the plan's pieces) on the three files where a loose
noise fit showed most: 2026.03.03, 11.17 (the noise review's) and 11.04 (195 s).

**The criteria** (every tolerance from R's own perturbations, as in v1; "path nulls" are R-n7,
R-nM and R-feTscale, on R's own noise pieces; R-sc is another draw of the pieces):

| | criterion | PASS when | what it catches (`power.mjs`, and the reviews' cases) |
|---|---|---|---|
| (a) | v1's, and **the windows beyond R's scatter, worse against better** | as v1, and the one-sided sign test of worse against better p ≥ the perturbations' smallest (0.027 for the free fits; 0.05 for the refits) | a lean to the worse side such as `robF6`'s 40 worse against 17 better (p 0.002); R's perturbations land on both sides alike |
| (b) | v1's distance; **the bias by type less its own worst window**, C's and each twin's | the twins' largest such bias: H₂ standards 0.0037, **O₂ standards 0.94** (v1 11.4: one window of `nudge7`), the runs' H₂ 3.6e−4 and O₂ 4.4e−4, S310 0.027 SE (v1 0.167) | a shift of the free areas of a type by those SE; one window on another minimum is (a)'s |
| (c), (e), (f) | as v1 | | |
| (d) | decisions, as v1 | no unexplained flip | outliers only: a shift of T below 3 sd(T) shows in (dS), (dF), (f2) |
| (dT) | **T and U against the reference, every run file (18 thresholds) and standard (42)**, (X − X*) / T's sampling sd at the plan's size (the standards' RMS less their largest tenth: a standard's T is its largest of 19 noise areas, which one stuck noise fit moves by tens of sd) | C's RMS − R's − 1.96 se ≤ the nulls' largest difference (se: the thresholds resampled) | a gross loss of accuracy only (T 10 % off on every threshold): a shift is (dS)'s, (dF)'s, (dC)'s and (f2)'s to see |
| (dS) | **signed and paired, threshold by threshold against R**: two-sided sign tests of ln(T_C/T_R), of the Harrell–Davis 95th percentile's ln ratio and of the top 10 %'s move (of both runs' mean, in the pool's RMS) over the 18 run-file thresholds, and of T and HD over the 42 standards'; the mean ln(HD ratio), overall and by gas | each p ≥ 0.01 (five tests: family-wise 0.05); \|mean\| − 1.96 se ≤ the path nulls' largest \|mean\| (se: the paired bootstrap, chromatograms resampled in their file) | a systematic shift of the upper tail: ±0.5 % of T on every threshold (with `nRobF4`'s own path scatter beside it) for the sign tests, ±1–2 % for the mean |
| (dF) | **the false-alarm rate**: the share of R's reference pieces (not the plan's) above each run-file T, C's mean excess over R's | excess − 1.96 se ≤ the path nulls' largest (one-sided) | T 0.5 % low on every threshold (beside `nRobF4`'s own scatter: its excess 0.06 → 0.12 points) |
| (dC) | **against the converged noise fits** (6 thresholds): mean \|ln(HD / HD_tight)\| and mean \|top 10 % move\| against the tight run, C's excess over R's | excess − 1.96 se ≤ the path nulls' largest | a tail stopped 1 % short (or 2 % long) |
| (f2) | **synthetic with power** (`synth2.mjs`): 8 templates × 4 series × 40 chromatograms, the tested gas alternating, **512 blanks a gas**, 32 chromatograms at each of 1, 2, 3, 5 sd; a blank pool of 150 a template and gas | the blanks C only detects against R only, one-sided exact p ≥ 0.05; the smoothed rate (each series' T against its template's blank pool, each engine's own free fits) C − R − 1.96 se ≤ the nulls' largest; the detections at 1–5 sd not fewer (one-sided p ≥ 0.05) | the smoothed rate T 2 % low on every series (+0.23 points of false detections); the blanks' sign test a rise of about one point (T some 8 % low); the detections T 3 % high |

**Calibrated** (`gate.mjs --v2 --calib`, full mode; each null judged as a candidate with the other
three as its nulls; R-n7 and R-sc with their synthetic series with power, (f2)'s nulls): R-n7, R-sc, R-nM
and R-feTscale **PASS** every criterion; the noise study's `nRobF4,nTolF5,nNoSd` (whose `nTolF5`
the review found biases T low) **FAILS** (dS) (HD 15 down / 3 up, p 0.008; top 10 % 17 / 1,
p 1.4e−4; mean ln(HD ratio) −1.28 % ± 0.48 % against 0.12 %), (dC) (its top 10 % 0.035 of the RMS
from the converged fits against R's 0.0015) and (f2) (the smoothed false-detection rate
+0.125 ± 0.042 points against the nulls' 0.010); its runner-up `nRobF4,nNoSd` **PASSES** (T 8 / 8,
HD 9 / 9, top 10 % 13 / 5, p 0.096; mean −0.19 % ± 0.39 %; (f2) +0.031 ± 0.044 points).
With the reference out of the plan's own pieces R's T is +0.075 of its sampling sd from it on the
run files (RMS 1.06; v1: +0.77, 1.30), so a fall no longer reads as a gain. Of the starts study's
K5, gate v1 passed; v2 **fails** it on (dS) (mean ln(HD ratio) +3.5 % ± 1.2 %: `wNoiseAll`'s
wider tail) and (dC). The solver study's H, which failed v1's (d) on one bimodal noise fit of a
standard, **passes** v2 (its T and U are R's on every file). Every candidate's verdict is
[FINAL.md](FINAL.md)'s.

## Where R's time goes (`profile.mjs`)

gc-p2d-speed's timers (`prof`) and this study's (the SVD's QR apart from its sweeps, the analytic
start, each fit's set-up outside the solver, the integration outside the fits) on 36 run
chromatograms (4 a file) and 7 standards (every third), their noise plans as the app makes them
(not capped: the real mix), a warm-up and 2 rounds on one thread; the whole set weights the run
files and the standards by their chromatograms (421 and 21). The machine was shared (load 5–6 on
4 cores): the shares and counts hold, the milliseconds are slow.

**By fit and pass** (a chromatogram):

| | run files | standards |
|---|---:|---:|
| time | 2.93 s | 7.42 s |
| residuals / Jacobians / SVDs (Jacobi sweeps each) | 2 389 / 1 936 / 1 888 (8.24) | 6 291 / 5 100 / 4 996 (8.51) |
| free fit: share; evaluations (residuals) | 4.4 %; 114 | 3.6 %; 242 |
| noise fits: number; share | 22.5; 95.0 % | 38; 93.7 % |
| a noise fit's robust pass: evaluations (Jacobians); share of the time | 69.6 (56.3); 65.8 % | 65.6 (53.1); 41.5 % |
| … its least-squares pass | 26.1 (21.2); 22.7 % | 42.7 (34.9); 25.3 % |
| … the χ²ᵣ > 4 restart: its rate; evaluations; share | 10.1 %; 39.0; 3.8 % | 37.6 %; 61.1; 13.9 % |
| … S310's rebound: its rate; share | 0.5 %; 0.6 % | 9.4 %; 11.1 % |
| refits: number; share | 0.25; 0.4 % | 1; 2.6 % |
| the analytic start: calls; share | 26.3; 0.1 % | 62.7; 0.1 % |

**By layer** (the whole set, 3.14 s a chromatogram here), and what each would gain if it cost
nothing (Amdahl, 1/(1 − share)):

| layer | share | free: × |
|---|---:|---:|
| the noise fits (all of them) | 94.9 % | ×19.5 |
| … their robust pass (solver) | 63.0 % | ×2.70 |
| … their least-squares pass (solver) | 23.0 % | ×1.30 |
| the χ²ᵣ > 4 restarts (every kind) | 5.2 % | ×1.055 |
| S310's rebound (every pass) | 2.0 % | ×1.020 |
| the free fits; the refits | 4.3 %; 0.7 % | ×1.045; ×1.007 |
| solver: SVD, Householder QR | 24.3 % | ×1.32 |
| solver: SVD, Jacobi sweeps | 39.1 % | ×1.64 |
| **solver: the SVD in all** | **63.4 %** | **×2.73** |
| solver: the window's model | 11.4 % | ×1.13 |
| solver: the shapes' derivatives | 8.0 % | ×1.09 |
| solver: filling J; J's reduction | 2.1 %; 1.7 % | ×1.02; ×1.02 |
| solver: the residuals' vector, priors, reduction | 0.3 % | ×1.003 |
| solver: the rest of the trust-region loop | 10.7 % | ×1.12 |
| the fits' set-up and wrap-up outside the solver (windowProblem, the sd) | 2.0 % | ×1.02 |
| the analytic start | 0.1 % | ×1.001 |
| the integration outside the fits (clean stretches, backgrounds, entries) | 0.2 % | ×1.002 |
| the decisions (decideSeries: 0.011 ms a chromatogram) | 0.0 % | ×1.000 |

**The start and the prior** (one round each, evaluations a chromatogram; these change the results):

| | run files: residuals, Jacobians | standards |
|---|---:|---:|
| R | 2 389, 1 936 | 6 291, 5 100 |
| without τ1's prior | 2 338, 1 908 (−2.1 %) | 5 356, 4 296 (−14.9 %) |
| without the analytic start | 2 394, 1 936 (+0.2 %) | 7 049, 5 649 (+12.0 %) |

The prior's rows cost nothing a evaluation (all of the priors and the residual vector: 0.3 %); what it
costs is iterations, 2 % in the runs and 17 % in the standards. The analytic start costs 0.1 % and
saves 11 % of the standards' evaluations.

## What dominates, and where the headroom is

- **The noise fits are the time** (95 %), as for every engine since gc-speed: each chromatogram
  has 2 × its plan's pieces, each a robust pass and a least-squares pass, and the robust pass,
  whose only use in a noise fit is the glitch mask, is two thirds of their evaluations (69.6 of
  ~100 in the runs). **Made free it gives ×2.7**; any work on it must keep the noise areas
  (criterion (d): T, U, the decisions) and the masking where a glitch sits on a noise piece.
- **The SVD is the operation** (63 % of everything: 39 % the Jacobi sweeps on the 32 × 32 R, 24 %
  the Householder QR of the augmented J, about 350 × 32): each iteration takes one, 1 900 a run
  chromatogram, 5 000 a standard. **Free, ×2.7**: the largest single headroom in the solver. A cheaper factorisation
  of the trust-region step (the normal equations' Cholesky, an incremental QR) changes the rounding
  and so the path, which (a), (b) and (e) will judge.
- **Fewer iterations act on all of it**: 2 389 residuals a run chromatogram for 23.75 fits, about
  100 a fit; the χ²ᵣ > 4 restart is 10 % of the runs' noise fits (38 % in the standards) and 5 % of
  the time; the rebound is 2 % (13 % of the standards').
- **The model and its derivatives** are 19 % (the derivatives already take the kept terms,
  gc-p2d-speed's `cache`): free, ×1.24 together. The rest of the trust-region loop 11 %.
- **Nothing else matters**: the analytic start (0.1 %), the fits' set-up (2 %), the integration
  around the fits (0.2 %) and the decisions (0.0004 %) together are under 2.5 %.

## The time (`bench.mjs`)

The quick subset (22 chromatograms, the noise fits capped at 4 a gas), v626, R and one probe
(`robF6`, the robust pass stopped at ftol 1e−6) interleaved in one process, 5 rounds, on the shared
machine (load 5–6): the cpu ratios are the reliable ones (the wall ratios compress under load).

| engine | cpu s a round | × v626, cpu: all [range] | run files | standards | × v626, wall |
|---|---:|---:|---:|---:|---:|
| v626 | 17.4 | ×1 | ×1 | ×1 | ×1 |
| R | 27.9 | ×1.591 [1.518, 1.633] | ×1.683 | ×1.402 | ×1.349 |
| `robF6` | 25.7 | ×1.447 [1.358, 1.476] (R's ×0.894 [0.886, 0.920]) | ×1.467 | ×1.360 | ×1.204 |

(gc-p2d-speed's bench, on an idle machine and its own 20 chromatograms, gave R ×1.40 of v626 in wall
time, run files ×1.62.) The final timing, on an idle machine, is [FINAL.md](FINAL.md) §4:
`bench.mjs` on the full set with the noise fits as planned, one process, a round an invocation
(`--offset`, `--save`, `--merge`): R ×1.471 of v626's cpu there.

## Scripts (`scripts/`)

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (OUT, in the scratchpad) and prints only aggregates, counts, timings and file names.

| script | what it does |
|---|---|
| `lib.mjs` | the data (the run files and `CALS_filtrato` only, with the run files' GC tables), the quick subset, a candidate (factory and spec; `v626` the app's engine), the integration on the app's pool with each chromatogram's thread cpu, R's cost of any fit, the runs' gzipped files |
| `ref.mjs` | a candidate's runs: `full`, `twins` (free fits and refits), `starts`, `synth`, `synth2`, `hp` |
| `synth.mjs` | the synthetic series, made once from R's full run (no fit of their own) |
| `gate.mjs` | the gate: (a)–(f) against R, the tolerances from R's twins and nulls, PASS or FAIL; `--v2`, gate v2 |
| `tu.mjs` | gate v2's criteria on the noise areas ((dT), (dS), (dF), (dC)) and on the synthetic series with power ((f2)), for `gate.mjs --v2` and `power.mjs` |
| `hp2.mjs` | gate v2's references: R's noise fits × m on every run file and standard, and run to convergence; or one made before, imported |
| `synth2.mjs` | gate v2's synthetic series with power (512 blanks a gas, blank pools), made again from R's full run by `ref.mjs --parts=synth2` |
| `power.mjs` | what gate v2's criteria see: a null (or a candidate) with its noise areas × (1 + b), judged |
| `combo.mjs` | an engine factory: the layers' candidates together (gc-fast-starts', gc-fast-noise's, gc-fast-solver's options, each layer's own edits in turn) |
| `bench.mjs` | v626, R and candidates timed in one process, interleaved, cpu and wall |
| `profile.mjs` | where R's time goes: the fits, their passes, the solver's parts (the SVD's QR and sweeps apart), the analytic start, the fits' set-up; the layers' shares and what each would gain if free |

# Review of gc-fast-solver: the normal equations (H), `robF6` and `robF5`, attacked

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

Research, not part of the app: no app file is changed. This is an adversarial review of
[../gc-fast-solver/README.md](../gc-fast-solver/README.md) (the least-squares solver made faster
for `tcd-8`), judged against gc-fast's reference **R**, gate and bench
([../gc-fast/README.md](../gc-fast/README.md)). The user's rule: results need not be
bit-identical, but every variant at least as precise as R is kept. The data are the user's 9 run
files and `CALS_filtrato`, in the container only; this page quotes aggregates, counts, timings and
file names. Every number below comes from the scripts in `scripts/solver-*.mjs` and gc-fast's
`gate.mjs`, `bench.mjs` and the new optional null `nullfe.mjs`; the machine was shared by three
or four agents (load 3.5–4.5 on 4 cores), every heavy run on one core.

**H** = `cholF,eq,fb,noLastJ,sdChol` on R; **F** = H + `robF6`; **G** = H + `robF5`.

## Verdicts

| claim of the study | verdict | evidence |
|---|---|---|
| H = `cholF,eq,fb,noLastJ,sdChol` is ×0.454 of R's cpu, ×0.705 of v626's | **holds** | quick subset, 5 rounds interleaved: ×0.438 [0.434, 0.455] of R, ×0.688 [0.684, 0.735] of v626; another subset with the noise plans uncapped: ×0.441 (thread cpu), ×0.470 (process cpu), ×0.449 (wall); the same work for every engine, no cache across calls (§1) |
| H passes the full gate but (d)'s U RMS (1.320 against 0.986 + 0.15) | **holds** | reproduced to the digit; this tree's code makes the stored runs again to the bit (§1) |
| the (d) failure is one bimodal O₂ noise fit of standard #3, the background moved in its last digits; R's nulls happen not to hit it; fragility, not lost precision | **holds, with a caveat** | R's solver on H's free fit gives H's noise areas, H's solver on R's gives R's; H's endpoints are as near R's as R's own twin `scale`'s; on every file and standard H moves T and U no more than R's own path perturbations do, the Pt files not at all. But no null, old or new (R's own other endpoints, a full null `R-feTscale`, 42 last-digit perturbations), flips that fit: the gate as written still fails (d) (§2) |
| cond(J) has median 1.7·10³, 90 % below 8.6·10⁴ | **holds** | 2 000 of R's matrices from the quick subset with full noise plans: 7.7·10³ and 1.5·10⁵ (scipy's scaling), 150 and 850 equilibrated, none above 1.7·10⁴ (§3) |
| `cholF`'s steps match svdThin's to about 10⁻¹⁰ where cond(J) < 10⁵; `fb` takes the ill-conditioned rest (spread > 10¹², "cond(J) ≳ 10⁶") | **holds on the user's data; broken as a guarantee** | on R's matrices: to 10⁻⁹, and the one exception is a step where H is right and the SVD's is not; on synthetic matrices the spread fires near cond(J) ≈ 10⁷, not 10⁶, misses 14 wrong steps between 10⁶ and 10⁷ (off by up to 5·10⁻³) and 25 above (17 of them Kahan-type, wrong outright); a condition estimate from the same Cholesky factor catches all (§3) |
| a synthetic stress suite ends finite throughout | **holds** | the study's eight problems again, and eleven scenarios of synthetic free fits (12 seeds each): no failure, nothing non-finite; H worse than R beyond R's twins' scatter in 2 of 132 fits, by at most 0.12 in cost, and better by more than 1 in 5 (§3) |
| `robF6` (F) ×0.401 of R; fails full (a) with 40 against 36, none worse by > 1: a tolerance artefact | **numbers hold; the reading is broken** | ×0.403 [0.392, 0.413]; the count does grow with any change of path (R's own 10⁻⁴ start gives 47), but R's perturbations land on both sides alike and F does not: 40 worse beyond R's scatter, 17 better (p 0.002); it also moves 2026.03.03's O₂ T by −1.05 sampling sd (§5) |
| `robF5` (G) ×0.375 of R, not run in full | **run in full: fails** | ×0.384 [0.374, 0.393]; full gate FAIL on (a) free fits (55 beyond, tolerance 36; 55 worse against 35 better), (a) refits (24, tolerance 21) and (d) (§5) |

**Recommendation:** keep **H** alone for the combination, with one change before the port: `fb`'s
trigger made a condition estimate of the equilibrated Gram matrix (§3, §7). Drop `robF6` and
`robF5`. H's (d) failure is the gate's small-sample limit, not H's: accept it on the evidence of
§2, or let the gate's owner judge (d) on every file (§2's last table).

## 1. Reproduction

- **The runs are the code.** The study's runs were made from a snapshot of its scripts that no
  longer exists; the engine module this tree's `engine.mjs` writes for H differs from the one
  kept in `gcfast/engines` only by comments and `atol`'s default spelled out. `solver-same.mjs`
  integrates every tenth chromatogram (45) again with this tree's code: **45 of 45 are H's stored
  results to the bit** (free fit, noise areas, refits), and F's likewise; on the four hp standards
  `solver-flips.mjs` reproduces R and H to the bit.
- **The full gate, run again** on the stored runs (gate at e935d1c, the pool of best known minima
  as it now is, with the other studies' candidates in it): H and F give the study's numbers to the
  last digit: H passes (a) (4 better, 4 worse, Σ +0.002, 1 beyond R's scatter of a tolerance 36),
  (b) (0.0981 against R's 0.0980), (c) (|Δk| 0.004 sd), the decisions (0 of 884), (e) (24 (18)),
  (f) (the same detections, bias and RMSE to 0.001); it fails (d)'s T and U: T RMS 1.623 against
  R's 1.295 + 0.50 (passes), U RMS **1.320 against 0.986 + 0.15** (fails), the means within theirs.
  F fails (a) (40 beyond, tolerance 36, none by > 1) and the same (d).
- **The bench** (gc-fast's `bench.mjs --quick --rounds=5`, v626, R, H, F, G interleaved in one
  process, thread cpu, load 3.5–4.5 on 4 cores): R ×1.582 [1.512, 1.681] of v626; **H ×0.438
  [0.434, 0.455] of R, ×0.688 [0.684, 0.735] of v626** (run files ×0.441, standards ×0.437; wall
  ×0.452); F ×0.403 [0.392, 0.413] (×0.637 of v626); G ×0.384 [0.374, 0.393] (×0.601). The
  study's ×0.454, ×0.705, ×0.401 and ×0.375 are within these ranges or a few percent off.
- **Is it fair?** Every engine integrates the same chromatograms with the same noise plan (v626's
  `planOf`), the order rotated with the chromatogram and the round, after a warm-up of three
  chromatograms each; H keeps nothing between calls (its column copies and Gram workspace live in
  one least-squares pass); the clock is the same for all. On **another subset** (`solver-bench.mjs`:
  each run file at 1/6, 1/2 and 5/6 of its length, standards #1, #5, #11, #20; the noise plans as
  the app makes them, not capped at 4 a gas; 5 rounds) H is **×0.441 [0.439, 0.450] of R by the
  thread's cpu, ×0.470 [0.465, 0.478] by the process's** (V8's collector and compiler threads
  included) and ×0.449 by the wall; R is ×1.30 of v626 there (×1.11 by the process's clock), so H
  is ×0.57 (×0.53) of v626. Not interleaved, the full runs say the same: H 532 s, F 515 s, G 412 s
  of cpu against R's 1 127 s.

## 2. The (d) failure: one noise fit, or less precision?

**Where it comes from** (`solver-tu.mjs`: gate (d)'s 14 thresholds one by one, R's RMS 1.295 and
0.986 to the digit). Twelve thresholds are R's to 0.01 sd. Standard #3's O₂ moves from −0.34 to
+3.68 sd in T (0.11 to 3.30 in U): one noise fit of its 19 (the sixth) lands at +23.1 instead of
−15.6 and becomes the pool's largest, which is T. Standard #17's H₂ moves by +0.67 sd (−0.39 to
+0.28): one fit of 19 moved by more than the pool's RMS. With standard #3's O₂ as R's, H's U RMS
would be 0.984 (R's 0.986).

**The cause is the free fit's endpoint, not the solver** (`solver-flips.mjs`, in one process, the
four hp standards; R and H both reproduced to the bit):

| the noise fits run by … on the free fit of … | std #3 O₂: noise fits moved > 0.1 (> 1) RMS | std #17 H₂ | ΔT RMS, ΔU RMS (the 14 thresholds) |
|---|---:|---:|---:|
| R's solver on H's free fit | 4 (1) | 3 (1) | +0.326, +0.333 |
| H's solver on R's free fit | 0 (0) | 0 (0) | 3·10⁻⁹, 6·10⁻⁷ |
| H (its solver, its free fit) | 4 (1) | 3 (1) | +0.327, +0.334 |

R's solver on H's free fit gives H's noise areas; H's solver on R's free fit gives R's. The
study's reading holds: the normal equations do not change where a noise fit ends, the background
under it does.

**How far H's endpoint is from R's** (the free fits' vectors, all 442): the median slot differs by
2.7·10⁻¹² of itself in median (8.7·10⁻¹⁰ at 90 %), the areas by 1.5·10⁻⁸ of their sd at 90 % (9·10⁻³
at most). R's own twin `scale` (the data × (1 + 10⁻¹²), the gentlest perturbation the gate has)
moves R's endpoint as much: 3.1·10⁻¹² and 1.0·10⁻⁹, 2.6·10⁻⁸ sd at 90 % (1.5 sd at most); the
other twins far more (2.5·10⁻⁷ to 4·10⁻⁵ in median). **H's free fits are R's within R's own
smallest scatter.**

**The missing null: R with its free fit's endpoint perturbed** (`../gc-fast/scripts/nullfe.mjs`).
Three forms, measured on the hp standards first (the run files' pooled thresholds, 499 noise fits
each, barely move under any of them: the per-file table below):

| null | std #3 O₂ (#17 H₂): fits moved > 0.1 (> 1) RMS | ΔT RMS | ΔU RMS |
|---|---:|---:|---:|
| the vector × (1 + 10⁻¹²), × (1 − 10⁻¹²) | 0 (0) (1 (1), 0 (0)) | 5·10⁻⁵ | −5·10⁻⁴, −3·10⁻⁴ |
| × (1 ± 10⁻¹²), a seeded sign a slot, 40 seeds | at most 1 (0) (std #17's sixth H₂ fit flips in 10 of 40) | at most 6·10⁻⁴ | at most 0.003 |
| R's solver on R's twin `scale`'s free fit (`feTscale`) | 3 (0) (5 (1)) | −0.003 | −0.003 |
| … on the twins `nudge`, `nudgeM`, `nudge7`, `nudge7M`, `nudge5`'s | 1–5 (0–1) (4–12 (1–6)) | −0.18 … −4·10⁻⁴ | −0.18 … −0.001 |
| … on the nulls `R-n7`, `R-nM`, `R-sc`'s free fits | 2–4 (0–1) (4–7 (1–3)) | −0.17 … −4·10⁻⁴ | −0.18 … −0.001 |
| H | 4 (1) (3 (1)) | +0.327 | +0.334 |

- **A perturbation in the last digits (× (1 ± 10⁻¹²)) is too small to be a null**: in 42 draws it
  moves the hp thresholds by at most 0.003 sd of U RMS. It is not what H does: H's endpoint moves
  like R's twin `scale`, by 10⁻¹² of the median slot but up to 10⁻⁸ … 10⁻⁴ of a few.
- **The well-founded null is R's own other endpoint** (`feTscale`: R's noise fits on the free fit
  R itself reaches on the data × (1 + 10⁻¹²); `feTnudge` … the same with the other twins): the
  gate already counts those endpoints as harmless (they are its twins), and H's endpoints are as
  near R's as `scale`'s. R's noise fits on them move as many fits on the hp standards as H's do,
  or more (std #17 H₂: up to 12 fits, 6 by more than the RMS, against H's 3 and 1); **none of the
  six (the nulls' free fits are their twins', to the bit) moved standard #3's sixth O₂ fit up**,
  and every one moved U's RMS down (toward the hp), by at most 0.18.
- **The full null `R-feTscale`** (442 chromatograms, `ref.mjs --engine=nullfe.mjs
  --spec=R_SPEC,feTscale`, 1 188 s of cpu; gated with `--nulls=R-n7,R-sc,R-nM,R-feTscale`): it
  moves 0.6 % of the noise areas by more than 0.1 of their RMS and 0.2 % by more than the RMS
  (H: 0.4 % and 0.1 %), changes no decision, and leaves T's RMS at 1.293 and U's at 0.983 (R:
  1.295, 0.986). U's tolerance stays +0.15; **H's gate: FAIL ((d)), U RMS 1.320 against 1.136.**
  So on the gate's own 14 thresholds H stays outside R's scatter, old nulls and new: by the rule,
  (d) fails, on the strength of one noise fit of one of the four hp standards.

**T and U on every file** (the coordinator's request after gc-fast-noise's finding that the hp set
leaves out the Pt files; `solver-tufile.mjs` on R's full runs, each threshold against R's in
units of its sampling sd, and gc-fast-noise's `paired.mjs` on the same runs):

| threshold (T \| U, in sd of R's own) | H | `R-feTscale` | `R-n7` | `R-nM` | `R-sc` (a new draw) |
|---|---:|---:|---:|---:|---:|
| 2026.11.04 (Pt) H₂ | −5·10⁻¹¹ \| −1·10⁻⁴ | 2·10⁻⁸ \| −8·10⁻⁵ | −0.136 \| −0.041 | −2·10⁻⁵ \| 0.027 | 3.26 \| 0.89 |
| 2026.11.04 (Pt) O₂ | −0.002 \| −4·10⁻⁴ (T × 0.9998) | 0.007 \| −0.006 | 0.005 \| −0.173 | −0.004 \| 0.165 | −2.82 \| −1.99 |
| 2026.11.10 (Pt) H₂ | 4·10⁻¹⁰ \| −2·10⁻⁴ | −1·10⁻¹⁰ \| −3·10⁻⁴ | 8·10⁻⁴ \| 0.018 | 0.002 \| 0.015 | 1.31 \| 1.35 |
| 2026.11.10 (Pt) O₂ | −0.003 \| −0.004 (T × 0.9998) | −0.003 \| −0.088 | 0.138 \| −0.188 | 0.620 \| 0.290 | 0.56 \| 1.91 |
| 2026.11.12 (Pt) H₂ | 3·10⁻⁹ \| 6·10⁻⁵ | 2·10⁻¹⁰ \| 7·10⁻⁴ | 4·10⁻⁴ \| 8·10⁻⁴ | 4·10⁻⁴ \| −0.024 | −0.57 \| −0.09 |
| 2026.11.12 (Pt) O₂ | 7·10⁻⁴ \| 0.018 (T × 1.0001) | −5·10⁻⁴ \| −0.008 | 2·10⁻⁴ \| −0.024 | −0.152 \| −0.007 | 0.70 \| 0.14 |
| the 18 run-file thresholds: RMS (largest \|·\|) | 9·10⁻⁴ \| 0.005 (0.003 \| 0.02) | 0.002 \| 0.021 (0.01 \| 0.09) | 0.05 \| 0.07 (0.14 \| 0.19) | 0.15 \| 0.08 (0.62 \| 0.29) | 1.52 \| 1.30 (3.26 \| 2.66) |
| … beyond the path nulls' largest \|·\| (T, U; the others') | 0, 0 of 18 | 1, 0 | 11, 13 | 6, 5 | 17, 18 |
| the 42 standards' own: RMS (largest \|·\|) | 2.37 \| 1.30 (13.0 \| 7.8) | 1.27 \| 0.59 (7.2 \| 2.0) | 64 \| 108 (417 \| 700) | 2.61 \| 1.01 (16.4 \| 5.4) | 11.8 \| 4.8 (59 \| 21) |
| … moved by > 1 sd, up / down (T; U) | 2 / 2; 2 / 2 | 4 / 0; 4 / 1 | 3 / 4; 2 / 3 | 2 / 4; 1 / 3 | 19 / 15; 20 / 16 |

- **The run files, the Pt files among them: H moves no threshold.** Its pooled T and U are R's to
  0.02 of their sampling sd (T × 0.9998–1.0001 on the Pt files' O₂), where R's own path nulls move
  them by up to 0.62 sd; gc-fast-noise's `paired.mjs` on the same runs: H's run-file T and U ×1.000
  [1.000, 1.001], 198 of 2 994 (A) and 666 of 5 988 (B) pieces moved by more than 10⁻⁶ of their RMS,
  the pooled paired RMS, IQR and 95th-percentile ratios 1.000 with intervals inside [0.998, 1.002],
  0 of 840 decisions changed (`R-n7`: T ×0.990–1.011; `R-nM`: ×0.988–1.049). The bias the noise
  study found in the Pt files' O₂ comes from changing the noise fits' robust pass; H does not change
  it (F does: §5).
- **The standards' own thresholds** (19 noise fits, T their largest) are where every path change
  shows: H moves 4 of 42 by more than 1 sd (2 up, 2 down); R's gentlest null, `R-feTscale`, 4 (all
  up); `R-nM` 6 (2 up, 4 down); `R-n7` 7 (3 up, 4 down), one of them by 417 sd (a standard's O₂ T
  × 60). H's largest move (standard #3's O₂, 13 sd on this scale) is under `R-nM`'s and far under
  `R-n7`'s, and H's moves lean no more upward than R's.

**Verdict on (d).** The study's claim holds with a caveat. H is not less precise on T and U: on
the 18 run-file thresholds (the Pt files included) it moves nothing, less than R's gentlest null;
on the 42 standards' own it moves as many as that null and fewer and smaller than R's other path
nulls, with no upward lean; its free fits are R's within R's gentlest twin, and its solver leaves
every noise fit where R's ends on the same background. But the gate's (d) is computed on 14
thresholds, four of them standards' own (T the largest of 19), and its tolerance is the largest
of a few nulls: one bimodal fit of one standard decides it, and none of R's nulls, the three old
ones, the six endpoints of its twins and the 42 last-digit perturbations, happens to flip that
one. By the rule as written (d) fails. A
(d) judged on every file and standard, threshold by threshold, against R's path nulls
(`solver-tufile.mjs`'s table) would pass H and still catch F (§5). That change is the gate
owner's to make; `nullfe.mjs` (`feTscale` and the other twins' endpoints) supplies the nulls it
needs, backward compatible (taken only through `--nulls`).

## 3. The normal equations, numerically

**The code.** `cholF` + `eq` + `fb` is scipy's trust-region step done right on the normal
equations: G = DJᵀJD + diag(diagH) by blocked column products over each column's nonzero rows
(the zeros outside a column's range are exact, the stray lower-triangle sums overwritten), the
gradient Jᵀf over the same rows in the same order (R's doubles), the equilibrated Cholesky taken
back to G + αI's factor, φ′(α) = −‖L⁻¹p‖²/‖p‖, scipy's α iteration and selectStep with the
quadratics from G. I found no error in it. `noLastJ` changes only `diag.robustStatus`, which
nothing reads (§6). `sdChol` uses Cholesky only where tr(G)·tr(G⁻¹) ≤
10¹³ bounds cond(G), so numpy's pinv would drop nothing: the same quantity, both computed to
cond·ε.

**The fallback's trigger is weaker than the study says** (`solver-la.mjs`: 1 200 synthetic
320 × 32 matrices, no user data, half with three bounds active; five families over cond(J)):

| equilibrated cond(J) | matrices | `fb` fires | silent: GN step error, median [max] | boundary step | silent and wrong by > 10⁻⁶ (> 10⁻³) |
|---|---:|---:|---:|---:|---:|
| < 10⁵ | 506 | 0 | 5·10⁻¹¹ [7·10⁻⁷] | 2·10⁻¹² [4·10⁻⁸] | 0 (0) |
| 10⁵ – 10⁶ | 217 | 0 | 3·10⁻⁶ [7·10⁻⁵] | 1·10⁻⁸ [6·10⁻⁶] | 121 (0) |
| 10⁶ – 10⁷ | 186 | 40 | 2·10⁻⁴ [5·10⁻³] | 2·10⁻⁷ [1·10⁻⁴] | 104 (14) |
| > 10⁷ | 291 | 265 | 0.67 [1.0] | 3·10⁻⁴ [1.0] | 26 (25) |

- The squared pivots' spread is a lower bound of cond(G): for generic matrices it is 10⁻³ to 10⁻²
  of cond(J)², so the 10¹² threshold fires near cond(J) ≈ 10⁷, not "≳ 10⁶" (the study's §2). **For
  cond(J) between 10⁵ and 10⁷ it is not a trigger at all**: it never fires below 10⁶ and fires on
  a fifth between 10⁶ and 10⁷, where the silent steps are off by up to 5·10⁻³ (the normal
  equations' cond(J)²·ε).
- **Above 10⁷ 26 of 291 escape it, 25 of them off by more than 10⁻³**: 8 generic matrices at
  2·10⁷–10⁸ (steps off by about 2·10⁻²) and 17 Kahan-type ones (a triangular factor whose diagonal
  hides the smallest singular value; cond(J) 10⁸–10¹²), where the spread understates cond(G) by up
  to 10¹⁶ and the step is wrong outright (relative error up to 1.0). Near-redundant pairs
  (correlation up to 1 − 10⁻¹²), a dependency spread over eight columns with coefficients of 30,
  columns scaled by up to 10⁶ either way: there `fb` behaves (the spread is about 0.1 of cond²).
- **A condition estimate fixes it at no cost worth counting**: LAPACK's dpocon estimate of the
  equilibrated G's 1-norm condition from the Cholesky factor already made (Hager's method: two to
  five pairs of triangular solves, O(n²); `solver-lib.mjs condEst`) catches **all 257** of the
  steps wrong by more than 10⁻³ at a threshold of 10¹² (the spread catches 218), at the price of
  firing on 145 of 728 steps that were right (the spread: 84), each costing one svdThin.

**On the user's data the weakness never comes into play** (`solver-trace.mjs`: R's own matrices,
every 25th of the 56 672 trust-region iterations of the quick subset with the noise plans as the
app makes them: 2 000): the equilibrated cond(J) has median 150, 90 % 850, 99 % 5.5·10³, at most
1.7·10⁴ (scipy's scaling: median 7.7·10³, 90 % 1.5·10⁵); none is in the band where the spread
fails, `fb` never fires, neither would the estimate, and H's steps are svdThin's to 10⁻⁹ but one.
That one is a J scipy's test calls rank-deficient (cond 2.5·10¹⁴: a column near zero) and the
equilibrated Cholesky does not (cond 24): there R's step from the SVD goes uphill in its own model
(+52.7) and H's is the model's minimiser (−7.1). H is the more accurate of the two there.

**On synthetic free fits made to strain it** (`solver-stress.mjs`, no user data: chromatograms drawn
from the app's own peak shape and step, 12 seeds a scenario; R's twins at 10⁻⁹, 10⁻⁷ and 10⁻⁵ as the
yardstick): low SNR, gases at the threshold or absent, 10⁵ between the gases either way, wide
overlapping peaks, S310 negative and H₂ beyond its allowance (active bounds), a collapsed shape (no
tail, no second Gaussian, which p2d's pulse can only mimic), glitches, a step of −200. None pushes
R's matrices past an equilibrated cond(J) of 6.4·10³: a pair of p2d's columns correlated at 0.99
adds a factor of about 14, and the matrices above (pairs to 1 − 10⁻¹²) show that `fb` handles far
worse; `fb` never fires, H's steps are svdThin's to 3·10⁻⁹. In eight of the eleven scenarios every
fit of H is R's to 10⁻⁶ of the cost and 10⁻⁵ of the sd. In the two with 10⁵ between the gases R
itself is loose and multi-modal (its 10⁻⁹ twin moves an area by up to 39 sd and a cost by up to
656): H is never worse than R by more than 1 in cost, better by more than 1 five times, its largest
increase 0.12 (R's twins 0.21), one fit worse than R beyond the twins' scatter there. With the
collapsed shape one fit of H is worse than R beyond the twins' scatter, by 5.8·10⁻³ in cost (the
twins reach 7.2·10⁻³ there). No fit failed or ended non-finite. F and G move more (blanks: 4 fits
worse, by up to 0.51; active bounds: G worse by more than 1 in 3 fits, by up to 107, and better by
more than 1 in 6, where R's twins are worse by more than 1 in 1 to 4).

## 4. More synthetic data

Gate (f)'s series are 160 chromatograms at four levels. `solver-synth.mjs` makes 8 more series of
24 (192 chromatograms) from R's fits as gate (f) does, on other templates (a quarter of the way
through each step), other seeds and the levels that matter for the threshold: blanks (a third),
1, 2, 3, 5 and 10 sd; each integrated as the app does (free fit, noise fits on the series' own
clean stretches, refits, decideSeries) by R, H, F and G, and paired:

| | H | F | G |
|---|---|---|---|
| detections, every level and gas | R's (0 discordant) | R's (0 discordant) | R's (0 discordant) |
| false detections on the blanks (H₂, O₂ of 64) | 5, 2 (R: 5, 2) | 5, 2 | 5, 2 |
| bias at each level, paired difference against R | ≤ 2·10⁻⁵ sd | ≤ 0.003 sd (within 1.96 se) | ≤ 0.006 sd (within 1.96 se) |
| each series' T against R's, in T's sampling sd: RMS (largest) | 3·10⁻⁹, 5·10⁻⁵ (10⁻⁴) | 0.10 (0.29) | 0.03, 0.26 (0.61) |
| cpu (not interleaved) | ×0.471 of R | ×0.328 | ×0.306 |

H decides every synthetic chromatogram near the threshold as R does and leaves the thresholds
where they are; F and G move a series' T by up to 0.3–0.6 of its sampling sd, without changing a
decision here.

## 5. The robust pass's ftol: `robF6`, `robF5`

**Is F's (a) failure (40 free fits worse than R beyond R's scatter, tolerance 36) an artefact?**
Partly: the count grows with the size of any change of path. Each of R's twins, counted against the
other five as the gate does, gives 1 (data × (1 + 10⁻¹²)), 9 and 14 (start × (1 ± 10⁻⁹)), 30 and 23
(10⁻⁷), 36 (10⁻⁵); R's own larger start perturbations, counted against the six twins as a candidate
is, give 31, 34, 47 and 48 (the start × (1 − 10⁻⁵), (1 + 10⁻⁴), (1 − 10⁻⁴), (1 + 10⁻³)): R fails its
own count at 10⁻⁴ (one sign of two) and at 10⁻³. So a tolerance of 36 says "no farther from R than a
10⁻⁵ start", not "no less precise". But the count is one-sided, and the other side is what tells
(`solver-beyond.mjs`, the gate's definitions, both directions):

| run | better / worse by > 10⁻⁶ of the cost (sign test) | worse beyond R's scatter | better beyond it | worse by > 1 | beyond: Δcost / cost, median [max] | beyond: \|ΔA\| / sd, H₂; O₂ (max) |
|---|---:|---:|---:|---:|---:|---:|
| R, start × (1 + 10⁻⁷), against the other twins | 67 / 55 (p 0.88) | 30 | 16 | 3 | 8·10⁻⁶ [0.19] | 0.36; 13 |
| R, start × (1 − 10⁻⁷) | 69 / 56 (p 0.90) | 23 | 22 | 4 | 7·10⁻⁶ [0.50] | 4.2; 6.8 |
| R, start × (1 + 10⁻⁵) | 77 / 71 (p 0.72) | 36 | 32 | 4 | 8·10⁻⁶ [3.1] | 9.3; 15 |
| R, start × (1 − 10⁻⁵), against R's six twins | 71 / 72 (p 0.50) | 31 | 26 | 2 | 8·10⁻⁶ [0.029] | 0.16; 0.26 |
| R, start × (1 + 10⁻⁴) | 78 / 71 (p 0.74) | 34 | 30 | 5 | 2·10⁻⁵ [0.16] | 2.8; 9.1 |
| R, start × (1 − 10⁻⁴) | 74 / 78 (p 0.40) | 47 | 32 | 3 | 9·10⁻⁶ [0.36] | 1.5; 8.5 |
| R, start × (1 + 10⁻³) | 85 / 90 (p 0.38) | 48 | 40 | 8 | 1·10⁻⁵ [0.22] | 8.2; 0.92 |
| H | 4 / 4 (p 0.64) | 1 | 0 | 0 | 7·10⁻⁶ | 0.00; 0.00 |
| F = H + `robF6` | 38 / 50 (p 0.12) | **40** | **17** | 0 | 7·10⁻⁶ [4.6·10⁻⁴] | 0.12; 0.03 |
| G = H + `robF5` | 54 / 71 (p 0.08) | **55** | **35** | 0 | 4·10⁻⁶ [6.9·10⁻⁴] | 0.20; 0.37 |

- R's own perturbations land on both sides alike (36 worse and 32 better beyond for the 10⁻⁵ start);
  **F lands worse 40 times and better 17** (40 of 57: p 0.002 one-sided; the 10⁻⁵ start's 36 of 68:
  p 0.36): a real lean, as the study expected ("a looser robust pass ends the least-squares pass
  higher"). It is tiny: the median window is 7·10⁻⁶ of its cost higher (seven times the
  least-squares pass's ftol), the largest 0.198 in cost (Δχ² 0.4), no window by more than 1, and the
  areas there move by at most 0.12 sd (H₂) and 0.03 sd (O₂), where R's own twins move theirs by up
  to 15 sd (another minimum). Not material for any reported number, but not "at least as precise"
  either.
- **F also moves the run files' thresholds** (§2's per-file table): `robF6` loosens the noise fits'
  robust pass too, and 2026.03.03's O₂ T drops by 1.05 of its sampling sd (× 0.904), 9 of the 18
  run-file thresholds move beyond R's path nulls' largest — the pattern gc-fast-noise found for its
  `nRobF4` on the same file and gas (−9.1 %). H moves none.

**G = H + `robF5`, now run in full** (`ref.mjs --tag=RS-G`, full, twins and synthetic; 412 s of
cpu against R's 1 127): **GATE: FAIL ((a), (d))**. (a) free fits: 125 moved (54 better, 71 worse,
sign test p 0.076), 55 worse beyond R's scatter (tolerance 36), none by more than 1; two-sided,
55 worse against 35 better beyond (p 0.022). (a) refits: 23 better, 35 worse (p 0.074), 24 beyond
(tolerance 21), 2 by more than 1 (tolerance 3). (b) passes (0.0990 against R's 0.0981; the runs'
H₂ 0.020 against 0.019 + 0.001, at its edge), (c) passes, the decisions are R's (0 of 884), (e) 24
(18) as R's, (f) passes; (d)'s T and U fail as H's (U RMS 1.327), and the run files' thresholds
move as F's (2026.03.03's O₂ T × 0.905, −1.04 sd; 13 of 18 beyond R's path nulls' largest). The
study's guess holds: a looser robust pass ends the least-squares pass higher, more often than
`robF6` does. Not at least as precise.

## 6. Anything else

- **`noLastJ`'s status.** A robust pass that stops on its cap or on ftol reports 0 or 2 under
  `noLastJ` where R, having taken the Jacobian at the last point, reports 1 if the gradient test
  is met there. Only `diag.robustStatus` carries it and nothing reads it, but a count of "passes at
  their cap" made with `noLastJ` on would not be R's (the study's were made without it).
- **Large residuals, loose endpoints.** Where the model misfits (χ²ᵣ ≫ 1: a peak of 10⁵ times the
  noise drawn with another shape), ftol 10⁻⁶ of a cost of 10⁵–10⁶ lets the least-squares pass stop
  anywhere within Δχ² of a few: any change of path then moves the areas by up to an sd or two
  without changing the cost (in the synthetic scenario with H₂ 10⁵ times O₂, H's O₂ area is up to
  1.65 sd from R's at a cost lower or within 0.12, R's own 10⁻⁷ twin's up to 0.84 sd). R's own twins
  do the same there; it is R's tolerance showing, not the normal equations'.
- **Platforms.** The normal equations amplify rounding by cond(J)² where svdThin's does by cond(J):
  H's results will differ more between browsers (other `exp`, `pow`, fused multiply–adds) than R's
  do, in the same sense as a twin. Not a precision loss; worth knowing before comparing goldens
  across engines.
- **The bench's clock.** `bench.mjs` times each call by its thread's cpu, which leaves out V8's
  collector and compiler threads. By the process's cpu (`solver-bench.mjs`) H's ratio to R is ×0.470
  instead of ×0.441, and v626's ×0.898 instead of ×0.769: the thread clock flatters every engine a
  little against R and v626 most; H's gain holds on either clock. The quick subset's cap of 4 noise
  fits a gas also weighs the free fits and refits more than the app's plan does: R is ×1.58 of v626
  there, ×1.30 with the plans as the app makes them.

## 7. Recommendation

- **H: keep.** On every measure this review could build it is at least as precise as R: the gate's
  (a), (b), (c), (e), (f) and decisions, R's minima on 11 synthetic stress scenarios, the
  detections and biases of 192 more synthetic chromatograms, every file's and standard's T and U
  against R's own path scatter. Its one failure, (d) on the hp set, is one bimodal noise fit
  flipped by a free-fit endpoint as near R's as R's own twin `scale`; the gate as written cannot
  tell that from a loss, and no null I could build moves that one fit. Speed ×0.44 of R (×0.47 by
  the process's clock), ×0.53–0.69 of v626.
- **Before porting H: change `fb`'s trigger.** The squared pivots' spread is a lower bound of
  cond(G) and lets wrong steps through for cond(J) between 10⁶ and 10⁷ and for Kahan-type
  structure. Use the condition estimate of the equilibrated G from the Cholesky factor already made
  (LAPACK dpocon's Hager estimate, a few O(n²) solves; `solver-lib.mjs condEst`) with svdThin above
  10¹² (cond(J) ≈ 10⁶). On the user's matrices it never fires (no cost); on the synthetic ones it
  catches every wrong step. Add to `tcd-8`'s tests the Kahan family and the svd family at 10⁶–10⁸
  (`solver-la.mjs`), each step within 10⁻⁶ of svdThin's or handed to it.
- **`robF6`: drop.** ×0.92 of H, but its least-squares endpoints lean higher (40 worse against 17
  better beyond R's scatter, p 0.002; Δχ² ≤ 0.4, areas ≤ 0.12 sd) and it moves the noise fits'
  thresholds (2026.03.03's O₂ T −1.05 sd, 9 of 18 run-file thresholds beyond R's path scatter).
  Immaterial to every decision here, but not at least as precise, which is the user's rule. If the
  noise-fit layer adopts its own loosening (gc-fast-noise's `nRobF4`), judge that there.
- **`robF5`: drop.** It fails the full gate on (a) for free fits and refits, with a clearer lean.
- **The gate.** Its (d) judges T and U on 14 thresholds with a tolerance from three nulls; a
  candidate that leaves R's noise fits untouched can fail it on one bimodal fit. Judging every
  file and standard, threshold by threshold, against R's path nulls (`solver-tufile.mjs`), with
  `nullfe.mjs`'s `feTscale` among them, would pass H and still catch F and G. That is the gate
  owner's decision; `nullfe.mjs` is in `../gc-fast/scripts/`, taken only through `--nulls`.

## Scripts

Every script that reads the user's data takes its folder as an argument and writes outside the
repository; they print aggregates, counts, timings and file names only.

| script | what it does |
|---|---|
| `../gc-fast/scripts/nullfe.mjs` | an optional null of R for `gate.mjs` (engine factory): the noise fits read another endpoint of R's free fit (`feTscale`, `feTnudge`, …: R's own twin's; `fe12`, `feM12`, `fe12s7`: the vector × (1 ± 1e−12)); not taken by default, only through `gate.mjs --nulls=…` |
| `scripts/solver-flips.mjs` | R's noise fits on the hp standards under endpoint perturbations (seeded ±1e−12, or R's twins' and nulls' endpoints), and the swaps R's solver on H's free fit, H's solver on R's |
| `scripts/solver-tu.mjs` | gate (d)'s T and U against the hp, threshold by threshold (R's numbers to the digit), and their distribution under solver-flips.mjs's perturbations |
| `scripts/solver-tufile.mjs` | T and U on every file (the Pt files among them) and every standard, candidates and R's nulls against R, in units of T's sampling sd |
| `scripts/solver-beyond.mjs` | gate (a)'s count of free fits worse than R beyond R's scatter, from both sides, for candidates and for R's own larger start perturbations |
| `scripts/solver-la.mjs` | the normal equations' step against svdThin's on synthetic matrices (no user data): pivot spread against cond(J), silent wrong steps, a condition-estimate trigger |
| `scripts/solver-trace.mjs` | the same on R's own trust-region matrices from the quick subset with full noise plans |
| `scripts/solver-stress.mjs` | H, F, G against R and R's twins on synthetic free fits made to strain the solver (no user data) |
| `scripts/solver-synth.mjs` | more synthetic series near the detection threshold (made from R's fits, as gate (f)'s), paired against R |
| `scripts/solver-bench.mjs` | the bench on another subset, the noise plans uncapped, thread and process cpu |
| `scripts/solver-same.mjs` | a stored run made again from this tree's code, compared to the bit |
| `scripts/solver-lib.mjs` | what solver-la, -trace and -stress share: a trust-region matrix judged, the condition estimate |

To reproduce (`D` the data folder, `O` gc-fast's runs, `X` and `P` folders in the scratchpad;
`R=p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi`,
`H=$R,cholF,eq,fb,noLastJ,sdChol`; `EN` gc-fast-solver's `engine.mjs`, `NF` gc-fast's `nullfe.mjs`):

```sh
# from research/gc-fast/scripts
node gate.mjs D O --cand=S-cholFeqfbnoLastJsdChol --list --calib
node ref.mjs D O --tag=R-feTscale --engine=NF --spec=$R,feTscale --parts=full --workers=1
node gate.mjs D O --cand=S-cholFeqfbnoLastJsdChol --nulls=R-n7,R-sc,R-nM,R-feTscale --calib
node ref.mjs D O --tag=RS-G --engine=EN --spec=$R,cholF,eq,fb,robF5,noLastJ,sdChol --workers=1
node gate.mjs D O --cand=RS-G --list
node bench.mjs D O --quick --rounds=5 --cands="EN::$H;EN::$R,cholF,eq,fb,robF6,noLastJ,sdChol;EN::$R,cholF,eq,fb,robF5,noLastJ,sdChol"
# from research/gc-fast-review/scripts
node solver-same.mjs D O --tag=S-cholFeqfbnoLastJsdChol
node solver-flips.mjs D O X/flips-k40.bin --K=40;   node solver-tu.mjs D O --flips=X/flips-k40.bin
node solver-flips.mjs D O X/flips-bg.bin --plans=bg; node solver-tu.mjs D O --flips=X/flips-bg.bin
node solver-tufile.mjs D O
node solver-beyond.mjs D O X/beyond --make=5M,4,4M,3 --cands=S-cholFeqfbnoLastJsdChol,S-cholFeqfbrobF6noLastJsdChol,RS-G
node solver-la.mjs X; node solver-trace.mjs D O; node solver-stress.mjs X --seeds=12
node solver-synth.mjs D O X/synthx --per=4 --cands="EN::$H;EN::$R,cholF,eq,fb,robF6,noLastJ,sdChol;EN::$R,cholF,eq,fb,robF5,noLastJ,sdChol"
node solver-bench.mjs D O --cands="EN::$H" --rounds=5
# from research/gc-fast-noise/scripts: its paired check on every file
node fromgate.mjs D O P S-cholFeqfbnoLastJsdChol g-H   # and R as g-R, the nulls, F
node paired.mjs P g-R g-H g-F g-n7 g-nM g-sc
```

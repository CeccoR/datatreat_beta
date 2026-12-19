# GC fit, `tcd-8` made fast: the conclusion

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

**Implemented in v627** (`gc-tcd.js`, `ENGINE_ID` `tcd-8`, as code of its own: §6's configuration C1
with gc-final's, gc-p2d-speed's and gc-starts' plans). On the user's 442 chromatograms, integrated
by the app's engine with the method's injection as this harness sets it (0.25 mL, 14 mL/min, the
file's split, purge 0), every free fit, noise area, refit and decided gas (area, free, sd, T, U,
det, sus) is `F-C1`'s to the bit (every number compared by `Object.is`; the harness's 10 slots a
peak with its held q2 left out; the apexes apart: the harness takes them from the 8-slot shape's
formulas on the pulse's slots, 0.8 s off for H₂ in median, the app from the pulse). `bench.mjs` on
the full set, 2 rounds interleaved (2 processes; a third lost to the two writing the same engine
file at once): ×0.324 [0.322, 0.325] of R's cpu, ×0.473 [0.473, 0.474] of v626's (the run files
×0.498, the standards ×0.358); C1 itself ×0.347 and ×0.508 in the same rounds. These scripts make their engines from the working tree's `gc-tcd.js` by text
edits of v626's: from v627 they run on revision 14b6124 (v626's `gc-tcd.js`) checked out apart.

Research, not part of the app: no app file is changed. `tcd-8` is `p2d` with gc-starts' analytic
start and τ1's soft prior at the GC method's V/F; its reference **R** is gc-p2d-speed's fast engine
in the configuration `p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi`
([README.md](README.md)). Three studies looked for more speed in separate layers
([the solver](../gc-fast-solver/README.md), [the noise fits](../gc-fast-noise/README.md),
[the starts](../gc-fast-starts/README.md)), three adversarial reviews attacked them
([solver.md](../gc-fast-review/solver.md), [noise.md](../gc-fast-review/noise.md),
[starts.md](../gc-fast-review/starts.md)). This page closes the work: the gate made as the reviews
asked (**gate v2**), the reviews' fixes made and tested, every kept candidate and their
combinations judged by gate v2 on the user's data, the time measured on the full set on an idle
machine, and the configuration and the plan for the port. The user's rule: **results need not be
bit-identical, but every variant at least as precise as R is kept; anything less precise is
dropped.** The data are the user's 9 run files (421 chromatograms) and `CALS_filtrato` (21
standards), in the container only; this page quotes aggregates, counts, timings and file names.

**In short:**

- **Gate v2** (§1; `gate.mjs --v2`): the reviews' audit answered. T and U judged on every run file
  and standard against R's noise fits × 4–8 (the reference out of the plan's own pieces), signed and
  paired threshold by threshold against R's path nulls (sign tests of T, the Harrell–Davis 95th
  percentile and the top 10 %; the mean HD ratio; the false-alarm rate), the distance to converged
  noise fits, 512 synthetic blanks a gas with blank pools, and the O₂ standards' bias tolerance
  0.94 SE in place of 11.4. **R's four nulls pass; `nRobF4,nTolF5,nNoSd` fails ((dS), (dC), (f2));
  `nRobF4,nNoSd` passes.** It sees a uniform bias of T of 0.5 % (the sign tests), 1–2 % (the mean,
  the converged fits, the synthetic false detections).
- **The fixes** (§2): **H′** = H with `fb`'s trigger made a condition estimate (dpocon, svdThin
  above 1e12) gives H's results to the bit on the user's data and catches all 257 wrong steps of
  the synthetic families (the spread caught 218); every Kahan and cond 1e6–1e8 step is handed over
  or within 1.8·10⁻⁵. **`rbLSs` with R's step test** changes one of 144 stress windows: the worst
  (+226, +534 in cost) stay, because R's rebound wins there by its robust pass from the cold start,
  not by the step test.
- **The verdicts** (§3): **H′, `nRobF4,nNoSd`, `wHeldAll`, `rbLSs,rbStep` and their combination C1
  pass every criterion of gate v2**; `wNoiseAll` fails alone, with `nRobF4` and in C2 (the noise
  areas' upper tail +3.5 %, far from the converged fits); the reviews' drops (`nTolF5`, `robF6`,
  `robF5`, K5) fail gate v2 as well.
- **`tcd-8` = C1** (§6): R + `cholF,eq,fbc,noLastJ,sdChol` + `nRobF4,nNoSd` + `wHeldAll` +
  `rbLSs,rbStep`: **×0.351 of R's cpu, ×0.515 of v626's on the full set** (×0.353 and ×0.516 in
  wall time; §4: the noise fits as the app plans them, one process on an idle machine, 5 rounds
  interleaved): 293 s of cpu for the 442 chromatograms against R's 839 s and v626's 570 s.
- **The port** (§7): the four changes in `gc-tcd.js` as `tcd-8`, the tests to add (the solver's
  Kahan and cond 1e6–1e8 families among them), and the acceptance: this harness's C1 to the bit or
  gate v2 in full mode.

## 1. Gate v2

The reviews' audit of gc-fast's gate (v1) found it blind where a speed-up is most likely to lose
precision: in the noise areas, whose upper tail is T and U. Gate v2 (`gate.mjs --v2`, README §
Gate v2 for the commands and the references) keeps v1's (a)–(f) where they work and adds:

- **References on every file**: R's noise fits × 8 (2026.03.02, 03.03, 11.17, 11.19) or × 4
  (11.04, 11.10, 11.12, 11.16, `HG`) and every standard × 8, the reviews' runs reused (`hp2.mjs`:
  48 500 noise areas besides the plan's 9 780); each threshold's reference is R's sets other than the
  plan's own, so R's own T is an independent draw against it. R's noise fits at ftol 1e−10 on the
  plan's pieces of 2026.03.03, 11.17 and 11.04.
- **Signed and paired checks of T and U, threshold by threshold**, against R's path nulls
  (R-n7, R-nM, R-feTscale: R's own noise pieces on another path; R-sc, another draw of the pieces,
  for the sign tests and the accuracy): (dS) the sign tests of T, of the Harrell–Davis 95th
  percentile and of the top 10 %'s move over the 18 run-file thresholds, and of T and HD over the 42
  standards' own; the mean HD ratio; (dF) the false-alarm rate of each T on R's reference pieces;
  (dC) the distance to the converged noise fits; (dT) the accuracy of T and U against the reference
  on every file.
- **(f2) with power**: 512 synthetic blanks a gas, 32 chromatograms at each of 1, 2, 3, 5 sd, and
  blank pools that measure each series' false-detection rate.
- **(b)'s bias tolerance** by type as the largest of the twins' biases each less its worst
  window: the O₂ standards **0.94 SE** (v1 11.4, one window of one twin), S310 0.027 SE (v1 0.167),
  the others re-derived the same way (H₂ standards 0.0037, the runs' H₂ 3.6·10⁻⁴ and O₂ 4.4·10⁻⁴).
- **(a)** also weighs the windows worse than R beyond R's scatter against those better beyond it (a
  one-sided sign test no more lopsided than R's own perturbations).

Every magnitude check is "C's excess over R, less 1.96 of its se (the paired bootstrap), within
the largest excess of R's nulls" (the path nulls where the check pairs the pieces); every sign
test is two-sided at 0.01 (five of them: family-wise 0.05). The tolerances still come from R's
perturbations, as in v1: the se only keeps a candidate's own sampling from counting against it,
which the largest of four nulls alone did not (§3, C1's first verdict).

**Calibrated** (each null judged as a candidate with the other three as its nulls; and the two
candidates of the noise study that its review split, one kept, one dropped):

| run | (dT) run files: T's RMS against the reference (R 1.062) | (dS) down / up: T; HD; top 10 % | (dS) mean ln(HD_C/HD_R) | (dF) excess, points | (dC) excess: \|ln HD / HD_tight\|; top 10 % | (f2) blanks C only / R only; smoothed rate C − R, points | gate v2 |
|---|---:|---:|---:|---:|---:|---:|---|
| R-n7 (start × (1 + 1e−7)) | 1.057 | 7/11; 6/12; 9/9 | −0.02 % ± 0.20 % | +0.004 ± 0.040 | +0.82 % ± 0.48 %; 0.005 | 1/0; +0.010 ± 0.038 | **PASS** |
| R-sc (data × (1 + 1e−12): other pieces) | 0.928 | 10/8; 8/10; — | +0.01 % ± 3.41 % | −0.056 ± 0.348 | — | 7/9; −0.042 ± 0.146 | **PASS** |
| R-nM (start × (1 − 1e−9)) | 1.031 | 9/9; 7/11; 7/11 | +0.12 % ± 0.17 % | −0.022 ± 0.023 | +0.03 % ± 0.11 %; 0.000 | — | **PASS** |
| R-feTscale (R's noise fits on its twin's free fit) | 1.062 | 9/9; 11/7; 13/5 | −0.01 % ± 0.04 % | 0.000 ± 0.006 | +0.02 % ± 0.11 %; 0.000 | — | **PASS** |
| `nRobF4,nNoSd` (the noise review's keep) | 1.090 | 8/8; 9/9; 13/5 | −0.19 % ± 0.39 % | +0.063 ± 0.055 | +0.75 % ± 0.51 %; 0.006 | 0/0; +0.031 ± 0.044 | **PASS** |
| `nRobF4,nTolF5,nNoSd` (the noise review's drop) | 1.117 | 14/4; **15/3 (p 0.008)**; **17/1 (p 1.4e−4)** | **−1.28 % ± 0.48 %** | +0.144 ± 0.072 | +2.19 % ± 0.78 %; **0.033 ± 0.013** | 2/0; **+0.125 ± 0.042** | **FAIL** ((dS), (dC), (f2)) |

(The tolerances: the mean HD ratio 0.12 % (H₂ 0.45 %, O₂ 0.42 %), the false-alarm excess 0.004
points, the converged excess 0.82 % and 0.005, the smoothed rate 0.010 points: the largest of R's
own nulls'.) Every null passes every criterion it is judged on (R-nM and R-feTscale have no
synthetic series with power, the nulls no twins of their own); `nTolF5`'s one-sided fall of the
tail fails four criteria; `nRobF4,nNoSd` passes, its shifts without a direction. With the
reference out of the plan's own pieces, R's own T is +0.075 sampling sd from it on the run files
(RMS 1.06; v1's reference held R's pieces: +0.77, RMS 1.30), so a fall of T no longer reads as a
gain.

**What each criterion would catch** (`power.mjs`: a candidate's noise areas × (1 + b), a bias of
every threshold of b, judged with everything else as it is; on `nRobF4,nNoSd`'s run, whose own path
moves T by 2.3 % RMS without a direction, so that the bias has a real candidate's scatter beside it;
(f2) on R-n7's synthetic thresholds × (1 + b)); ✗ the bias fails the criterion:

| b | −3 % | −2 % | −1 % | −0.5 % | +0.5 % | +1 % | +2 % | +3 % |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| (dT) run files; standards | ·; · | ·; · | ·; · | ·; · | ·; · | ·; · | ·; · | ·; · |
| (dS) sign tests, run files | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| (dS) mean HD ratio | ✗ | ✗ | ✗ | · | · | · | ✗ | ✗ |
| (dS) sign tests, standards | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| (dF) false-alarm rate | ✗ | ✗ | ✗ | ✗ | · | · | · | · |
| (dC) converged fits | ✗ | ✗ | ✗ | · | · | · | ✗ | ✗ |
| (f2) false detections | ✗ | ✗ | · | · | · | · | · | · |
| (f2) detections at 1–5 sd | · | · | · | · | · | · | · | ✗ |

(dT) fails only at ±10 % (R-feTscale's run, without a path's scatter: `power.mjs --base=R-feTscale`):
it is the accuracy check, a shift is the others' to see. A uniform bias moves every threshold the
same way, so the sign tests see it at 0.5 %; a real candidate's bias need not be uniform, which is
why the mean HD ratio, the false-alarm rate, the converged fits and (f2) measure its size besides.
`nTolF5`'s fall (HD −1.3 % in mean, −4 to −5 % on its worst files) lies well inside what they see.

## 2. The reviews' fixes

### 2.1 H′: `fb`'s trigger made a condition estimate (`fbc`)

The solver review kept H = `cholF,eq,fb,noLastJ,sdChol` (the trust-region step from the normal
equations, svdThin where they are ill-conditioned) but found `fb`'s trigger, the equilibrated
Cholesky's squared pivots spread over 1e12, a lower bound of cond(G) that lets wrong steps through
between cond(J) 1e6 and 1e7 and on Kahan-type matrices. **`fbc`** (gc-fast-solver's
`solver.part.js`, `condChol`) replaces it with LAPACK dpocon's estimate from the same factor:
‖G‖₁ times Hager's estimate of ‖G⁻¹‖₁ for the equilibrated Gram matrix (at most five pairs of
triangular solves, O(n²) each); svdThin's way where it exceeds 1e12 or there is no factor.
**H′ = `cholF,eq,fbc,noLastJ,sdChol`.**

- **On the user's data H′ is H to the bit**: its full run against H's (the solver study's, run
  again from that study's code by the review): 442 of 442 free fits, 9 780 of 9 780 noise areas,
  218 of 218 refits, 884 of 884 decided gases; the quick runs and the twins likewise. The user's
  matrices are well conditioned (equilibrated cond(J) at most 1.7·10⁴, the review's trace).
- **On the review's synthetic matrices** (`../gc-fast-review/scripts/solver-la.mjs`, 1 200
  matrices 320 × 32 in five families, half with three bounds active; H′'s own step: cholF's, or
  svdThin's where the engine's estimate fires):

  | trigger | fires | catches the steps wrong by > 1e−3 | fires on steps right to 1e−6 |
  |---|---:|---:|---:|
  | `fb`: the pivots' spread > 1e12 | 305 | 218 of 257 | 84 of 728 |
  | **`fbc`: the engine's estimate > 1e12** | **522** | **257 of 257** | 145 of 728 |

  | family (cond(J)) | `fbc` fires | H′'s steps silent and off by > 1e−6 (> 1e−3) | H′'s largest step error |
  |---|---:|---:|---:|
  | svd, κ 1e5; 3e5 | 0; 0 of 40 | 0; 15 (0) | 4.3e−7; 3.3e−6 |
  | **svd, κ 1e6; 3e6; 1e7; 1e8** | 23; 39; 40; 40 | **16; 1; 0; 0 (0)** | 1.8e−5; 1.0e−5; 0; 0 |
  | **Kahan, θ 1.2; 1.0; 0.8; 0.6; 0.45; 0.35** (cond 1.6e5 … 7e16) | 0; 25; 21; 40; 40; 40 | 7; 0; 2; 0; 0; 0 (0) | 3.0e−6; 1.5e−8; 5.1e−6; 0; 0; 0 |
  | pairs (1 − ρ to 1e−14), chains (ε to 1e−8), scaled columns (κ to 1e7) | where cond(J) ≳ 1e6 | 54 (0), all at cond(J) 1e5–1e6 | 7.4e−5 |

  **No step of H′ is wrong by more than 1e−3 in any family, and every step of the Kahan and the
  svd κ 1e6–1e8 families is handed to svdThin or within 1.8·10⁻⁵ of its step.** A step left to the
  normal equations errs by about cond(J)²·ε, up to 2·10⁻⁴ at the trigger: the review's test
  ("within 1e−6 or handed over") would need the trigger at 1e10, which costs nothing on the user's
  data either (their cond(G) stays below 3·10⁸); the trust-region step needs far fewer digits, so
  the port keeps the 1e12 asked for and tests to 1e−4 (§7).
- **On the solver study's eight problems made to break it** (`robust.mjs`): `fbc` as `fb`: rank
  and zero handed to svdThin (its cost to the bit), near −2·10⁻¹¹, bound +1.6·10⁻³ (6·10⁻⁶ of the
  cost: scipy's slow approach to an active bound, as every factor), nan, nanJ, scale and soft
  within 3·10⁻⁹ of svdThin's; every value finite.

### 2.2 `rbLSs` with R's step test (`rbStep`)

The starts review kept `rbLSs` (S310's rebound as one least-squares pass from the free fit, S310
started cold, then the χ²ᵣ > 4 restart) but found its restart lacks R's second test, a step more
than 3 sd from its prior, and its worst stress cases where S310 sits on the step. **`rbStep`**
(gc-fast-starts' `starts-fast.part.js`, `reboundLS`) adds it: the restart where χ²ᵣ > 4 **or** a
step lies more than `fit.restart.stepSds` of its sd from its prior, as `fitPeaksOnce` does.

The two "S310 on the step" stress cases again (`../gc-fast-review/scripts/starts-stress.mjs
--cases=nearer`, the review's templates and seeds, 72 chromatograms each, no noise fits; R against
the candidate on the same points):

| case | candidate | free fits better / worse (by > 1) | Σ Δcost | worst |
|---|---|---:|---:|---:|
| S310 3 s nearer O₂ | `rbLSs` (the review's, reproduced to the digit) | 17 / 21 (14 / 9) | −258 | +226 |
| | **`rbLSs,rbStep`** | 17 / 20 (14 / 8) | −368 | **+226** |
| S310 5 s nearer O₂ | `rbLSs` | 13 / 12 (9 / 5) | −5 967 | +534 |
| | **`rbLSs,rbStep`** | 13 / 12 (9 / 5) | −5 967 | **+534** |

**The step test changes one window; the worst stay.** Replayed one by one, the seven windows
`rbLSs,rbStep` loses by more than 20 in cost are not the step test's: in every one R's rebound
keeps the minimum of its own robust pass from the cold start (no restart needed), S310 at +11 to
+262, while the one least-squares pass from the free fit ends with S310 at or near its bound (0 to
28) and its cold restart (a least-squares pass, no robust pass) does no better. What finds S310's
positive basin there is R's robust pass from the cold start. Over both cases `rbLSs,rbStep` is still
better than R by more than 1 in 23 windows and worse in 13, Σ −6 335: in the gate's terms (a sign
test and a sum) at least as good as R's rebound, window by window not.

## 3. The verdicts

Every candidate the reviews kept, alone and in combination, run in full on the 442 chromatograms
with its six twins, gate v1's synthetic series and gate v2's (`ref.mjs --parts=full,twins,synth,synth2`,
`combo.mjs`), and judged by gate v2 against R with R's four nulls (`gate.mjs --v2`). The time is
the quick subset's bench with the noise fits as the app plans them (§4: one process on an idle
machine, 5 rounds interleaved; the full set's for C1).

| candidate | spec (on R's) | cpu × R | × v626 | (a) free fits; refits | (b) | (c) | (d) | (dT) | (dS) | (dF) | (dC) | (e) | (f) | (f2) | **gate v2** |
|---|---|---:|---:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|---|
| **H′** | `cholF,eq,fbc,noLastJ,sdChol` | ×0.464 | ×0.597 | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **PASS** |
| **N** | `nRobF4,nNoSd` | ×0.787 | ×1.013 | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **PASS** |
| **W_held** | `wHeldAll` | ×0.991 | ×1.274 | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **PASS** |
| **RB** | `rbLSs,rbStep` | ×0.978 | ×1.258 | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **PASS** |
| W_noise | `wNoiseAll` | ×0.822 | ×1.056 | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | **✗** | ✓ | **✗** | ✓ | ✓ | **✗** | **FAIL** |
| N + W_noise | `nRobF4,nNoSd,wNoiseAll` | ×0.576 | ×0.737 | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | **✗** | ✓ | **✗** | ✓ | ✓ | ✓ | **FAIL** |
| **C1** | H′ + N + W_held + RB | **×0.351** (full set; quick ×0.357) | **×0.515** (quick ×0.457) | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **PASS** |
| C2 | C1 + W_noise | ×0.259 | ×0.332 | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | **✗** | ✓ | **✗** | ✓ | ✓ | ✓ | **FAIL** |
| *the reviews' drops, again* | | | | | | | | | | | | | | | |
| `nTolF5` with N | `nRobF4,nTolF5,nNoSd` | ×0.684 (noise review) | | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | **✗** | ✓ | **✗** | ✓ | ✓ | **✗** | **FAIL** |
| F = H + `robF6` | `cholF,eq,fb,robF6,noLastJ,sdChol` | ×0.403 (solver review) | | **✗** ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **✗** | ✓ | ✓ | ✓ | — | **FAIL** |
| G = H + `robF5` | `cholF,eq,fb,robF5,noLastJ,sdChol` | ×0.384 (solver review) | | **✗ ✗** | **✗** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | **FAIL** |
| K5 | `wHeldAll,wNoiseAll,rbLSs` | ×0.831 (starts review) | | ✓ ✓ | ✓ | ✓ | ✓ | ✓ | **✗** | ✓ | **✗** | ✓ | ✓ | — | **FAIL** |

(✓ PASS, **✗** FAIL, — not run: the reviews' runs have no synthetic series with power. The gate's
every line is in `…/gcfast-final/gate2/NAME.md`.)

**What the numbers say** (against R; the tolerances are §1's):

- **H′** changes the free fits' endpoints in their last digits (4 better, 4 worse by > 1e−6 of the
  cost, Σ +0.002; one window worse beyond R's scatter by 0.002, none by > 1), the refits Σ −73; the
  noise areas move as R's own path does (T 10 down / 8 up, mean HD ratio 0.00 %, the false-alarm
  excess 0.000 ± 0.002 points); every one of the 884 decisions is R's; on the synthetic series every
  decision is R's. The one bimodal noise fit of standard #3 that failed gate v1's (d) moves one of
  42 standards' own thresholds, which v2's signed tests weigh as one of 42 (T 26 down / 16 up,
  p 0.16; HD 24 / 18).
- **N** leaves the free fits and refits R's to the bit; its noise areas shift without a direction
  (T 8 / 8, HD 9 / 9, top 10 % 13 / 5, mean HD ratio −0.19 % ± 0.39 %), the false-alarm excess
  +0.06 ± 0.06 points, the converged fits' distance +0.75 % ± 0.51 % (the nulls' 0.82 %).
- **W_held** changes only the refits: 39 lower in cost and 18 higher (Σ −210), 9 worse beyond R's
  scatter against 20 better beyond it (two by more than 1: `CALS_filtrato` #16 with H₂ held, +2.94
  against R's own scatter of 2.82, and `HG` #50 with O₂ held, +1.54; R's perturbations reach 3);
  the noise areas are R's to the bit.
- **RB** changes only the rebounds: the 4 free fits whose S310 comes out negative, 2 of them higher
  in cost (`CALS_filtrato` #18 +15.3, #20 +2.65; R's own twins scatter by thousands there, so
  neither is beyond R's scatter), and the noise fits that rebound (the standards'); T and U as R's
  (T 0 / 1, mean HD ratio +0.08 % ± 0.09 %).
- **C1** is the sum of its parts: the free fits as H′ and RB (Σ +17.96), the refits as W_held (40
  lower, 15 higher, Σ −210), the noise areas as H′ and N together (T 9 / 9, HD 9 / 9, top 10 %
  12 / 6, mean HD ratio −0.11 % ± 0.40 %, false alarms +0.04 ± 0.06 points), 0 decisions changed,
  the synthetic series' decisions R's but 2 of 1 024 blanks (1 each way). **At least as precise as
  R on every criterion.**
- **C2** fails where W_noise fails: the noise fits started at the chromatogram's fit end in deeper
  minima with larger areas, the upper tail moves up (mean HD ratio **+3.5 % ± 1.2 %**, H₂ +5.3 %),
  far from the converged noise fits (top 10 % 0.068 of the RMS against R's 0.0015), and one
  decision changes. Conservative on the false alarms (−0.29 points), but T and U are no longer the
  quantiles of the free fit's own procedure: not at least as precise.
- **The reviews' drops fail gate v2 too**: `nTolF5` on (dS), (dC) and (f2) (§1); `robF6` on (a)
  (40 free fits worse beyond R's scatter against 17 better: p 0.002) and the false-alarm rate
  (+0.08 ± 0.04 points); `robF5` on (a) (55 worse beyond against 35 better; refits 24 beyond) and
  (b) (the runs' O₂ biased by 5.9·10⁻⁴ SE against the twins' 4.4·10⁻⁴); the starts study's K5 on
  (dS) and (dC), as C2.
- **W_noise, alone and with N** (the starts review's test: is the warm-started noise fit kept
  with the noise study's tolerance?): no. Alone it fails (dS) (mean HD ratio +3.5 % ± 1.2 %),
  (dC) and (f2)'s power (7 H₂ detections at 1–5 sd lost against 1 gained, p 0.035); with N the
  same tail (+3.5 % ± 1.2 %), the converged fits as far, and the standards' own thresholds up in 27
  of 37 that move (p 0.008). The one decision it changes (2026.11.19 #2's H₂, 1.57 sd above R's T,
  0.05 below its own) is the review's.

## 4. The time

gc-fast's `bench.mjs` on an idle machine (no other agent; one process at a time, a round an
invocation, `--save`/`--merge`, the rotation of the engines offset each round), **the noise fits as
the app plans them** (`--fits=0`: the bench's cap of 4 noise fits a gas weighs the free fits and
refits more than the app does and distorts the ratios against v626, the starts review found); the
thread's cpu and the wall time of each chromatogram, every chromatogram integrated by every engine
in turn; median [min, max] over the rounds.

**Every candidate, the quick subset** (22 chromatograms: 2 a run file and 4 standards; 5 rounds):

| engine | cpu s a round | × R, cpu: all [range] | run files | standards | × v626, cpu | × R, wall |
|---|---:|---:|---:|---:|---:|---:|
| v626 | 43.5 | ×0.777 [0.777, 0.781] | ×0.626 | ×1.027 | ×1 | ×0.779 |
| R | 55.9 | ×1 | ×1 | ×1 | ×1.287 [1.280, 1.287] | ×1 |
| **H′** | 25.9 | **×0.464** [0.445, 0.467] | ×0.470 | ×0.458 | ×0.597 | ×0.467 |
| **N** | 44.0 | **×0.787** [0.785, 0.793] | ×0.749 | ×0.851 | ×1.013 | ×0.787 |
| **W_held** | 55.2 | ×0.991 [0.988, 0.996] | ×0.996 | ×0.982 | ×1.274 | ×0.990 |
| **RB** | 54.7 | ×0.978 [0.977, 0.984] | ×0.997 | ×0.951 | ×1.258 | ×0.978 |
| W_noise (FAIL) | 45.9 | ×0.822 [0.821, 0.827] | ×0.834 | ×0.804 | ×1.056 | ×0.822 |
| N + W_noise (FAIL) | 31.9 | ×0.576 [0.570, 0.581] | ×0.538 | ×0.639 | ×0.737 | ×0.577 |
| **C1** | 19.6 | **×0.357** [0.342, 0.364] | ×0.349 | ×0.365 | **×0.457** | ×0.358 |
| C2 (FAIL) | 14.2 | ×0.259 [0.244, 0.260] | ×0.245 | ×0.276 | ×0.332 | ×0.261 |

Total cpu over the 5 rounds: v626 216.8 s, R 278.5 s, H′ 128.4 s, N 219.5 s, W_held 276.3 s, RB
272.8 s, W_noise 229.4 s, N + W_noise 160.4 s, C1 98.6 s, C2 71.1 s. The parts compose nearly as
products (H′ × N × W_held × RB = 0.354, C1 0.357): each acts on its own share of the work (the
solver's linear algebra, the noise fits' robust pass, the refits, the rebounds).

**The full set** (all 442 chromatograms, 5 rounds; v626, R and the kept combination):

| engine | cpu s a round (median) | × R, cpu: all [range] | run files | standards | × R, wall | × v626, cpu: all [range] | run files | standards | × v626, wall | total cpu, 5 rounds |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| v626 | 570.3 | ×0.680 [0.677, 0.681] | ×0.642 | ×0.944 | ×0.682 | ×1 | ×1 | ×1 | ×1 | 2 862 s |
| R | 838.9 | ×1 | ×1 | ×1 | ×1 | ×1.471 [1.467, 1.478] | ×1.557 | ×1.059 | ×1.467 | 4 212 s |
| **C1** | **293.3** | **×0.351 [0.345, 0.356]** | ×0.348 | ×0.363 | ×0.353 | **×0.515 [0.506, 0.525]** | ×0.542 | ×0.386 | ×0.516 | **1 477 s** |

The rounds (cpu, wall): v626 565.8–578.9 s (568.4–582.2 s), R 830.4–855.6 s (832.2–857.8 s), C1
286.4–304.2 s (288.2–306.7 s); the wall times are the cpu's within 1 % (one thread). **`tcd-8` as C1
integrates the user's 442 chromatograms in 293 s of cpu against R's 839 s and the app's v626's 570
s: ×0.351 of R, ×0.515 of v626**, the run files ×0.542 and the standards ×0.386 of v626. The quick
subset's ×0.357 of R (above) holds on the full set; against v626 the full set's mix (421 run
chromatograms, 21 standards) gives ×0.515 where the quick subset's (18 and 4) gave ×0.457.

## 5. Kept and dropped

**Kept** (gate v2 PASS on the user's data: at least as precise as R by every criterion, with R's
own perturbations as the yardstick):

| | what it is | why it holds | gain |
|---|---|---|---|
| **H′** (the solver) | the trust-region step from the equilibrated normal equations, svdThin where the condition estimate exceeds 1e12; no Jacobian at a robust pass's last point; the sd by Cholesky | the user's matrices are well conditioned (cond(J) ≤ 1.7·10⁴ equilibrated): its steps are svdThin's to 1e−9, its endpoints R's within R's gentlest twin; the fallback catches every wrong step of the synthetic families | the most: ×0.464 of R |
| **N** (the noise fits) | their robust pass stopped at ftol 1e−4 | the robust pass's job in a noise fit is its path, not its last digits; the least-squares pass at R's 1e−6 finishes; the tail has no direction (§3) | ×0.787 of R |
| **W_held** (the refits) | each refit starts at the free fit less the held peaks | lower in cost more often than not (39 / 18), decisions and noise areas untouched | small (the refits are ~1 % of the time) |
| **RB** (S310's rebound) | one least-squares pass from the free fit, then the cold restart on χ²ᵣ > 4 or a step off its prior | as R's rebound in the gate's terms on the data (2 windows higher, inside R's own scatter there) and on the stress cases (better by > 1 in 23 windows, worse in 13, Σ −6 335) | small (the rebounds are 2 % of the time) |
| **C1** = H′ + N + W_held + RB | all four | the sum of its parts (§3) | ×0.351 of R, ×0.515 of v626 (the full set) |

**Dropped** (less precise than R by gate v2, or by the reviews where gate v2 agrees):

- **W_noise** (`wNoiseAll`: the noise fits started at the chromatogram's fit), **alone, with N and
  in C2**: the upper tail of the noise areas moves up (mean HD ratio +3.5 % ± 1.2 %, H₂ +5.3 %; U
  14 of 18 thresholds up), far from the converged noise fits (top 10 % 0.071 of the RMS against
  R's 0.0015; 2026.11.04's H₂ HD +9.4 %), and alone it loses power on the synthetic series (H₂ at
  1–5 sd: 7 detections R makes and it does not, 1 the other way, p 0.035). Its false detections
  fall (−0.27 points): it is conservative, but T and U are no longer the quantiles of the free fit's
  own procedure. The starts review's condition for keeping it (that with the noise study's
  tolerance it pass the paired per-file tests) is not met.
- **`nTolF5`** (the noise fits' least-squares passes at ftol 1e−5): the upper tail one-sided low
  (HD 15 down / 3 up, top 10 % 17 / 1, −1.3 % in mean), far from the converged fits, the false
  detections +0.13 points on the blank pools (§1).
- **`robF6`, `robF5`** (the free fits' robust pass at ftol 1e−6, 1e−5): the free fits lean worse
  (40 / 17 and 55 / 35 beyond R's scatter), `robF5`'s runs' O₂ biased, `robF6`'s false alarms up.
- Everything the layer studies dropped themselves (the solver's §7, the noise fits' §6, the
  starts' §4) stays dropped, not run again here: each failed gate v1's (a), (b), (e) or (f), which v2
  keeps, or showed in the noise study's screens a shift of T of the kind v2's signed tests are made
  to see (no robust pass, the warm starts, no restart, S310 bounded, one fit for both gases).

**What stays open:**

- **RB's worst windows**: on the "S310 on the step" stress cases RB loses to R's rebound by up to
  534 in cost in a few windows, where R's robust pass from the cold start finds S310's positive
  basin (§2.2). On the user's data the worst is `CALS_filtrato` #18 (+15.3, Δχ² 31), inside R's own
  scatter there. A rebound that also ran R's robust pass where the least-squares pass ends with S310
  at its bound would close part of it at a part of the gain; not made here.
- **(dT) and (f2) see only large shifts**: (dT) a T 10 % off, (f2)'s counts a rise of about one point
  of the false-detection rate; the signed tests (dS), (dF), (dC) and (f2)'s smoothed rate carry the
  gate's sensitivity (0.5–2 % of T).
- **Other methods**: every check here is the user's one window (H₂, O₂, S310, the step); the
  tolerances of the noise fits (N) and the fallback's threshold (H′) go into `DEFAULT_METHOD` for
  every method.

## 6. `tcd-8`: the configuration

**`tcd-8` = C1: R with H′, N, W_held and RB**, in this harness

```
p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi,      (R: p2d, the analytic start, τ1's prior, gc-p2d-speed's port)
cholF,eq,fbc,noLastJ,sdChol,                                              (H′: the solver)
nRobF4,nNoSd,                                                             (N: the noise fits' robust pass at ftol 1e−4, no sd)
wHeldAll,                                                                 (W_held: the refits' warm start)
rbLSs,rbStep                                                              (RB: S310's rebound as one least-squares pass, R's restart tests)
```

(`combo.mjs` with that spec; its runs are `…/gcfast/F-C1`.) **Gate v2: PASS on every criterion.**
**Time on the full set, the noise fits as the app plans them, one process on an idle machine:
×0.351 [0.345, 0.356] of R's cpu, ×0.515 [0.506, 0.525] of v626's** (§4). Every part is kept on
its own as well; a port may take them one at a time, H′ first (most of the gain), each with gate
v2 in full mode before the next.

## 7. The port: the plan and its tests

The layers' plans (the solver's §8, the noise fits' §7, the starts' §5) and the reviews' fixes, as
one change of `gc-tcd.js` to the engine id `tcd-8`, beside gc-p2d-speed's port (p2d's shape as code
of its own, the reduced layout, the fused Jacobi sweep), gc-starts' analytic start and τ1's prior:

1. **The trust-region step from the normal equations** (`leastSquaresTrf`; H′):
   - the window's Jacobian by columns, each with its first and last nonzero row (a peak's columns
     are 0 before its first knot less 10 σ; a prior's column holds one row); G = D JᵀJ D +
     diag(diagH) by blocked dot products over those rows, two columns against four; the gradient
     Jᵀf from the same columns in the same order (today's doubles);
   - G equilibrated to a unit diagonal, then Cholesky; the rank test on the equilibrated pivots;
   - **the fallback by the condition estimate** (the review's fix): ‖G‖₁ times Hager's estimate of
     ‖G⁻¹‖₁ from that factor (LAPACK dpocon: at most five pairs of triangular solves); above 1e12,
     or with no factor (rank deficiency, a NaN), the iteration is today's svdThin and
     solveLsqTrustRegion;
   - scipy's α iteration as it is, φ(α) and φ′(α) = −‖L⁻¹p‖²/‖p‖ from the Cholesky factor of
     G + αI (the equilibrated one taken back); selectStep's quadratics from G (O(n²));
   - `noLastJ`: a robust pass that ends after a step takes no Jacobian at its last point
     (`diag.robustStatus` may then read 0 or 2 where today it reads 1: nothing reads it);
   - `sdChol`: fitOnce's sd (pinv(JᵀJ)'s diagonal) by an equilibrated Cholesky where the pivots
     spread ≤ 1e12 and tr(G)·tr(G⁻¹) ≤ 1e13 (numpy's pinv then drops nothing), numpy's pinv
     otherwise.
2. **The noise fits' robust pass at ftol 1e−4** (`nRobF4,nNoSd`): `noiseAreas` calls `fitPeaks`
   with the purpose 'noise', whose robust pass stops at ftol 1e−4 (scipy's 1e−8) and whose fits
   skip the sd of the areas (nothing reads it); **the least-squares passes keep the
   configuration's 1e−6** (the noise study's `nTolF5`, 1e−5, is dropped: it biases T low).
   `DEFAULT_METHOD.fit.noiseFit = { robustFtol: 1e-4 }`; a saved project without it takes the
   default and is integrated again (the user's rule for old projects).
3. **The refits' warm start** (`wHeldAll`): `heldFits` starts each refit with the peaks it keeps,
   the step and the baseline at the free fit `r.p`; `windowProblem(t, y, win, fit, excluded,
   pStart)` takes `{ over: [[i, v]] }`, entries put into the cold start (τ1 kept where put in, at
   V/F elsewhere); the χ²ᵣ > 4 restart stays cold.
4. **S310's rebound as one least-squares pass** (`rbLSs,rbStep`): where a system peak comes out
   negative, one least-squares pass from the free fit's solution, the system peaks from their cold
   start with their area bounded at 0, the free fit's excluded zones kept; then the restart from the
   cold start (bounded) **where χ²ᵣ > 4 or a step lies more than `fit.restart.stepSds` of its sd from
   its prior** (the review's fix); the lower cost kept.
5. **Not ported**: the noise fits' warm start (`wNoiseAll`), the noise fits' least-squares ftol
   1e−5 (`nTolF5`), the free fits' robust-pass tolerances (`robF6`, `robF5`), and everything the
   layer studies dropped (§5).

**Tests** (`tests/`, synthetic fixtures only, no user data):

- **The solver**: the Kahan family (θ 1.2 … 0.35) and the svd family at κ 1e6, 3e6, 1e7, 1e8
  (320 × 32, half with bounds active): every step within 1e−4 of svdThin's or handed to it, none
  silent and off by more than 1e−3; the condition estimate within a factor of 10 of the exact
  cond₁ on small matrices; the solver study's eight problems (`robust.mjs`: each ends at svdThin's
  cost within 1e−8 relative, the active bound within 2e−5; the rank-deficient ones at svdThin's
  point; the badly scaled one solved); the column ranges against a dense scan; G and Jᵀf against a
  dense product; `sdChol`'s sd against `pinvDiagSym`'s within 1e−10; `noLastJ` the same result as
  without.
- **The noise fits**: a window's free fit and refits the same doubles with and without the noise
  fits' tolerance (it reaches the noise fits only); on a synthetic series, the noise areas with and
  without it paired: T, U and the Harrell–Davis 95th percentile within a few % and no one-sided
  shift of the top tenth (the gate's (dS) in small).
- **The refits and the rebound**: a refit's start holds the free fit less the held peaks; a
  synthetic window whose S310 comes out negative is refitted with S310 ≥ 0; its restart fires on
  χ²ᵣ > 4 and on a step pushed beyond `stepSds` of its prior, and not otherwise.
- **The goldens** with the engine id `tcd-8`.

**Acceptance before the push**: the port, integrated on the user's data in the container, gives
this harness's results for the configuration (`combo.mjs` with its spec) to the bit, or else gate
v2 in full mode passes it against R; and `bench.mjs` on the full set against R and v626.

## 8. Reproduction

From `research/gc-fast/scripts/`, with `D` the data folder, `O` gc-fast's runs (`…/scratchpad/gcfast`,
R, its twins and nulls there), `F` gate v2's references (`…/scratchpad/gcfast-final`), `R` R's spec
and `H=cholF,eq,fbc,noLastJ,sdChol`; every candidate is `combo.mjs` with R's spec and its names
(one layer's names alone give that layer's own engine to the bit: checked for H, `nRobF4,nNoSd`
and the starts' K5):

```sh
# gate v2's references (README § Gate v2), then each run: R and its nulls' synthetic series with power
node ref.mjs D O --tag=R --parts=synth2 --workers=4      # and R-n7 (--spec=$R,nudge7), R-sc (--spec=$R,scale): (f2)'s nulls
# the candidates (C1 = $H,nRobF4,nNoSd,wHeldAll,rbLSs,rbStep; C2 = C1 + wNoiseAll)
for c in F-H=$H F-N=nRobF4,nNoSd F-wHeldAll=wHeldAll F-rbStep=rbLSs,rbStep F-wNoiseAll=wNoiseAll \
         F-NW=nRobF4,nNoSd,wNoiseAll F-C1=$H,nRobF4,nNoSd,wHeldAll,rbLSs,rbStep F-C2=$H,nRobF4,nNoSd,wHeldAll,rbLSs,rbStep,wNoiseAll; do
  node ref.mjs D O --tag=${c%%=*} --engine=combo.mjs --spec=$R,${c#*=} --parts=full,twins,synth,synth2 --workers=4 --resume
  node gate.mjs D O --cand=${c%%=*} --v2 --refs=F --list --calib; done
node gate.mjs D O --cand=N-nRobF4+nTolF5+nNoSd --v2 --refs=F      # the calibration's FAIL (F-N5: its runs, with synth2)
node power.mjs D O --refs=F --base=N-nRobF4+nNoSd                 # what the criteria see; --base=R-feTscale: without a path's scatter
# the fixes
cd ../../gc-fast-review/scripts
node solver-la.mjs SCRATCH; node ../../gc-fast-solver/scripts/robust.mjs SCRATCH
node starts-stress.mjs D O RUNS --cand="…/gc-fast/scripts/combo.mjs::$R,rbLSs,rbStep" --tag=rbStep --draws=12 --cases=nearer
node starts-stress.mjs D O RUNS --cand=x --tag=rbStep --report
# the time (an idle machine, one process)
cd ../../gc-fast/scripts
node bench.mjs D O --quick --fits=0 --rounds=5 --rounds-detail --cands="combo.mjs::$R,$H;…"
node bench.mjs D O --fits=0 --rounds=5 --rounds-detail --cands="combo.mjs::$R,…"
```

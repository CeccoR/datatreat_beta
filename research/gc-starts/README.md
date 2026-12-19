# GC fit: analytic starts from the raw peak

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

**Implemented in v627** (`gc-tcd.js` `analyticStart`, `csDescribe`, the `p2d` class's relations;
`ENGINE_ID` `tcd-8`) with `cs`, `csWinSteps` on the pulse (research/gc-final §6), within
research/gc-fast's configuration C1 (its FINAL.md: the acceptance).

The final test of this start on gc-fragile's sawtooth, two-slope pulse and truncated exponential,
with the injection's time scale from the GC method, is [../gc-final/README.md](../gc-final/README.md)
(its classes `p2d` and `pte` are added to `CS_MAPS` there).

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626
(`ENGINE_ID` `tcd-7`), with gc-fragile's harness ([../gc-fragile/README.md](../gc-fragile/README.md):
`scripts/fit-core.part.js`, `scripts/engine.mjs`) and this study's `scripts/starts.part.js` spliced
in before `windowProblem`. With no option of this study the engine gives the app's doubles (all 442
results the same to the bit, §11). The data are the user's 9 run files (420 chromatograms) and
`CALS_filtrato` (21 standards), read with the app's readers; only aggregates, counts and file names
are quoted. The runs are two instruments (the user's account: the November runs were made with the
split at 1:1 instead of 2:1, so their peaks are wider, H₂'s FWHM 1.98–2.03 s against 1.56–1.60 s):
**A**, 2026.03.02, 2026.03.03 and the HG file (120 chromatograms); **B**, the six 2026.11.* runs
(300). One rule serves both, with no constant retuned; every result is given for each.

**In short:**
- **The relations** (§1) are Foley and Dorsey's construction for the EMG, carried to today's shape and
  calibrated on the shape itself, with no data: τ1 from the asymmetry ln(R10/L10), σ from the
  half-height width, μ from the apex, the area from the height, each a polynomial of degree 4 in the
  one descriptor; the second Gaussian on the left only where the front's excess over the shape's own
  front passes twice its error. On synthetic peaks above 50 × the noise the start's area is within
  5 %, σ within 10 % in median. Everything is dimensionless: another instrument with this shape takes
  the same numbers, another shape a run of `family.mjs` (the sawtooth's, §8).
- **Why pulse.md's rule moved the estimator** (§3, measured one channel at a time on full
  integrations): at its gate (5 × the noise) the gas a noise fit leaves out passes on a bump of noise
  in 8 % (A) and 25 % (B) of the noise fits and starts from that bump, which widens the noise areas
  (O₂'s RMS ×1.05–1.08 on today's shape); and a baseline started from the data clashes with the
  generic start of the absent gas, which widens H₂'s noise areas by 4–7 % even when the absent gas
  keeps its generic start. The free fit's better background, and the areas' x_scale kept generic, move
  nothing.
- **The rule** (§2): the peaks above **20 × the window's noise** from their raw shape (no noise fit's
  absent gas passes: 0 in 9 780; S310 passes in the larger standards only), the step at its prior,
  the baseline and the x_scale on the generic start, and S310 refitted ≥ 0 where it comes out
  negative (gc-fragile's rebound), one rule for every fit.
- **The estimator is v626's** (§3, §5, §6): in both instruments every paired interval (RMS, IQR, 95th
  percentile, median) holds 1, KS rejects 0 of 18 run file and gas pairs, the pooled T moves by
  ×0.98–1.01 in median (within T's bootstrap spread), U by ×1.00–1.01; on synthetic chromatograms
  the bias, the power and the false detections at the app's threshold (5.0 % and 4.0 %, v626 4.8 %)
  are v626's.
- **What it buys** (§4, §7): fragile runs 17 (10 by ≥ 1 sd) → 11 (5), in B 12 (8) → 5 (2); the
  standards 8 → 5; no S310 left negative (5 in v626); the varied starts agree in 141 runs against 86;
  the evaluations ×1.01 (A) / ×0.82 (B) / ×0.57 (standards); the time ×0.70 interleaved (the run
  files ×0.79, the standards ×0.50). It reaches little of gc-fragile's trap (O₂'s left component):
  that needs a multi-start, at three times the time. The χ²ᵣ > 4 restart still rescues 3 runs: it
  stays (§4.1).
- **What changes in the results** (§5): 13 H₂ and 15 O₂ run areas by ≥ 1 sd (14 of those 20 fits
  lower in cost), 5 borderline H₂ decisions (within 1 % of T in the runs), the `CALS_filtrato` O₂ line
  by 0.08 SE, k (H₂) by 1.05 of its sd, as gc-fragile's better minima did.
- **The sawtooth** (§8): the same method by one run of `family.mjs`; fragile runs 4 → 1, the standards
  10 → 6, the evaluations ×0.84 in B and ×0.82 in the standards; its H₂ noise areas widen by
  3–5 % (RMS), so the estimator's check must be redone with that shape.
- **Instrument-specific numbers** (§9): none new in the relations or the gate; the factor 2 between the
  detector's noise and diffNoise (for the side only) is the detector's, from its clean stretches.
- **Recommended:** this rule as `tcd-8` (§10); the variant with S310 started too is better on the free
  fits (fragile runs 10 (0)) but moves U by 2–5 %.

## The questions

pulse.md §5 started each peak from its raw shape (half-widths at 50 % and 10 %, a tabled unit shape,
the generic start below 5 × the noise) and found fewer fragile fits and evaluations, but another
estimator: the sawtooth's pooled O₂ threshold ×1.06 (KS significant in 2 of 20), two large O₂
standards in other minima. Here, on today's shape (v626's "mix": two equal Gaussians, the second at
μ + dm·σ with weight fc, each with two exponential tails):

1. Derive every start from the raw peak (μ, A, σ, dm, fc, τ1, the second tail; the window's baseline
   and step if useful) by relations as analytic as possible, calibrated on the shape family itself,
   robust to the overlaps and the baseline, at a negligible cost.
2. Against v626's generic start: fragile fits, fits above the best known minimum, agreement across
   starts, whether the χ²ᵣ > 4 restart is still needed, evaluations and time, and what changes in
   the results (areas, decisions, k, lines).
3. **The estimator must not change.** The noise fits by one rule, the noise-area distribution the
   same (KS, quantiles, T, U), 5 % false detections on synthetic blanks, the same bias and power;
   why pulse.md's rule moved O₂'s threshold, and a rule that does not.
4. The same method on pulse.md's sawtooth.

And two criteria from the user on the way: prefer a rule with no instrument-specific constant
(dimensionless relations calibrated on the shape family, thresholds relative to the chromatogram's
own noise), listing any number that is left and how a new instrument would get it (§9); and the two
instruments A and B as the generality test.

## 1. The relations (`scripts/family.mjs`)

**The descriptors** of a peak (`csDescribe`), on the window less the start's baseline and steps:
its apex, the largest point within `apexSearch` (1.5 s) of the peak's time, refined by the parabola
through its two neighbours (time ta, height H); and the distances from ta to the crossings of 50 %,
25 % and 10 % of H on each side (L50, R50, L25, R25, L10, R10), linear between the points, with the
data's slope at each crossing. Half-widths, not moments: the moments need the whole peak and its
baseline, which the overlaps spoil (O₂'s tail runs into the step 3 s after it, S310 sits on O₂'s tail
in the large standards), while the upper half-widths stay clean.

**The relations** (`CS_MAPS`) are Foley and Dorsey's construction for the EMG (σ = W10/(3.27·B/A +
1.2), τ from B/A), carried to today's shape and calibrated on the shape itself: for a unit shape
(σ = 1) of a start class (its dm and fc held, the second tail at its priors' means ln 4 and 0.07),
over τ1/σ from 0.35 to 3, four quantities are polynomials of degree 4 in one dimensionless
descriptor, the asymmetry a = ln(R10/L10):

| quantity | gives | largest error on the class R curve (L) |
|---|---|---:|
| lr1 = ln(τ1/σ) | τ1 | 0.07 (0.05) |
| ln(W50/σ), W50 = L50 + R50 | σ = W50·e^(−s(a)) | 2.5e-3 (1.1e-3) |
| (ta − μ)/σ | μ = ta − σ·o(a) | 0.016 (0.010) |
| ln(H·σ/A) | A = H·σ·e^(−h(a)) | 2.2e-3 (7.9e-4) |

So τ1 comes from the asymmetry, σ from the half-height width, μ from the apex and A from the height
(area over height, the shape's own relation), each in closed form; the long tail (lr2, w2) is left
at its priors' means, which the half-widths cannot see. Below a = 0.13 (τ1/σ < 0.35, a nearly
symmetric peak) the relations are held at their end.

**The class** (the second Gaussian): the front ln(L10/L50) of the shape without a second Gaussian is
itself a polynomial in a (to 1.8e-4). A front wider than that by e > max(0.03, 2·its own error)
(the error from the crossings' jitter, the noise over the data's slope, the noise taken as twice
diffNoise: the detector's correlated noise) is a left component: class L, dm −1.5, fc 0.15 (the
revival of gc-fragile); otherwise class R, START's dm 0.9 and fc 0.2. The front cannot tell a left
component at the runs' heights (below): the side comes from the data only where it is clear.

**Checks** (no data):
- Foley and Dorsey's σ, on the shape without a second Gaussian, is 0.973–0.998 of the true σ for
  τ1/σ 0.3–3; the class's own relation gives 0.987–1.002.
- On synthetic single peaks of the whole family (σ 0.3–0.6 s, dm ±1…2.5, fc 0–0.3, τ1/σ 0.4–2.2,
  (τ2 − τ1)/σ 2.5–5.5, w2 0.03–0.12), sampled at 0.2 s with the detector's correlated noise:

  | height / noise | σ ratio: median [5 %, 95 %] | A ratio | μ error / σ | lr1 error | left found: of the true left; of the others |
  |---:|---:|---:|---:|---:|---:|
  | ∞ | 0.98 [0.94, 1.28] | 1.000 [0.96, 1.05] | −0.11 [−0.41, 0.13] | −0.02 [−0.62, 0.52] | 91 of 151; 6 of 249 |
  | 200 | 1.00 [0.92, 1.27] | 1.000 [0.95, 1.04] | −0.10 [−0.37, 0.16] | −0.05 [−0.62, 0.39] | 78 of 152; 4 of 248 |
  | 50 | 1.02 [0.83, 1.31] | 0.999 [0.88, 1.11] | −0.12 [−0.47, 0.26] | −0.06 [−0.98, 0.61] | 19 of 149; 6 of 251 |
  | 20 | 1.04 [0.70, 1.52] | 1.02 [0.79, 1.29] | −0.07 [−0.74, 0.59] | −0.06 [−1.39, 1.06] | 16 of 154; 19 of 246 |

  The area is within 5 % at any height above 50 × the noise, σ within 10 % in median. The side is
  found for half the left components at 200 × the noise and hardly at 50 (the runs' O₂ stands at
  60–270): the runs' traps of gc-fragile (O₂'s left component, §2.2 there) stay out of reach of any
  descriptor this cheap, as of the generic start.

Everything here is dimensionless (σ units, ratios, logarithms of ratios) and depends on the shape
model only: another instrument with the same model takes the same CS_MAPS.

## 2. The rule (`scripts/starts.part.js`)

`analyticStart` runs where `windowProblem` makes the generic start (no start vector given: the robust
pass, the restart, the varied starts), before the nudge of gc-fragile's twins. The rule recommended:
- **The gate.** A peak is started from its raw shape when its height over the start's baseline is at
  least **20 × the window's noise** (diffNoise, the engine's own) and its six crossings are found; any
  other keeps the generic start (μ = apex − 0.3 s, A = 2 × its apex over the window's first points,
  START's shape). S310, at 8–20 × the noise in the runs, keeps the generic start there and takes the
  analytic one in the larger standards.
- **The step** (each step with a prior) starts at its prior's h and t0 (−13 at 305.6 s), the method's
  width; **the baseline keeps the generic start** (the median of the window's first 10 points, flat).
- **The areas' x_scale** stays the generic start's, as v626's (`SC[0]` from the generic A of the first
  peak).
- **S310 refitted ≥ 0 where it comes out negative** (gc-fragile's rebound, §5.2 there): the start
  changes which fits fail that way (§4), the rebound mends them.
- **One rule for every fit**: the chromatogram's free fit, its noise fits and its refits; a window
  with no peak above the gate keeps the generic start whole.

The variant weighed in §3–§5 also starts S310 from its raw shape whenever its crossings are found,
and takes the peaks from the highest apex down, each one's start curve taken from the data before the
next is described (the peeling: S310 on O₂'s tail in the large standards); it needs no rebound.

Its cost: one pass over the window's 290 points, a crossing search a peak — nothing beside a fit's
50–150 evaluations of the whole model and its Jacobian.

The choices in **bold** are §3's: they are what keeps the estimator.

## 3. Why pulse.md's rule moved the estimator, and a rule that does not (`scripts/noise.mjs`)

The noise fits sit on the same pieces of noise in every run (their placements are seeded by the
chromatogram's own values), so each rule's noise areas pair one to one with v626's. Pooled over a
series' run files (each file's areas over v626's RMS there), the paired bootstrap (the chromatograms
resampled within their files, each with all its pieces, since they share a background) gives each
ratio a 95 % interval: the RMS (where the tails weigh: U = T + 1.645·RMS), the interquartile range
(the bulk) and the shift of the median. Every variant is a full integration as the app makes it
(noise plans, noise fits, refits), each a pure change of the start; `*` marks an interval that
excludes 1 (or 0 for the shift):

| rule (full integration) | the gas a noise fit leaves out, started from its raw shape: A; B | A: H₂ RMS, IQR | A: O₂ RMS, IQR | B: H₂ RMS, IQR | B: O₂ RMS, IQR | median shift / RMS (B: H₂, O₂) | KS p < 0.05 (of 20) |
|---|---:|---:|---:|---:|---:|---:|---:|
| v626's own nudge × (1 + 1e-5) (the null) | — | 1.004, 0.999 | 1.010, 0.982 | 1.003, 1.006 | 0.997, 1.003 | +0.002, +0.003 | 0 |
| the free fit's analytic start, the noise fits generic (only their background moves; not one rule) | — | 1.001, 0.997 | 1.008, 1.000 | 1.009, 1.005 | 0.982, 1.000 | −0.002, +0.002 | 0 |
| pulse.md's rule on today's shape (`astart`: gate 5, its own baseline) | n/c | 0.968, 0.983 | **1.078\***, 0.967 | 1.017, 0.994 | 1.047, 1.020 | −0.007, **−0.011\*** | 1 |
| this study's, gate 5, the window's baseline and step | **8.1 %; 25.1 %** | 1.032, **1.080\*** | 1.045, **1.074\*** | **1.046\***, **1.028\*** | 1.029, 0.997 | **−0.016\***, +0.010 | 0 |
| gate 20 (S310 too), the window's baseline and step | 0 %; 0 % | **1.047\***, **1.074\*** | 1.011, **1.061\*** | **1.036\***, **1.036\*** | 1.001, 1.014 | **−0.015\***, +0.000 | 0 |
| … S310 kept generic | 0 %; 0 % | **1.046\***, **1.066\*** | 1.011, **1.061\*** | **1.037\***, **1.034\*** | 1.000, 1.012 | −0.011, −0.001 | 0 |
| … the areas' x_scale from the analytic start | 0 %; 0 % | **1.048\***, **1.074\*** | 1.038, 1.062 | **1.038\***, **1.036\*** | 1.032, 1.013 | **−0.015\***, +0.000 | 0 |
| … S310 analytic | 0 %; 0 % | **1.064\***, **1.089\*** | 1.049, **1.080\*** | **1.042\***, **1.041\*** | 1.040, 1.007 | **−0.021\***, +0.007 | 0 |
| gate 20, the window generic | 0 %; 0 % | 0.993, 1.004 | **1.085\***, 0.969 | **1.020\***, 1.001 | 0.989, 0.990 | **−0.015\***, +0.005 | 1 |
| … S310 analytic | 0 %; 0 % | 1.002, 1.008 | 1.038, 0.978 | **1.032\***, 1.006 | 1.018, 0.990 | **−0.020\***, **+0.010\*** | 1 |
| **gate 20, the step at its prior, the baseline generic** | 0 %; 0 % | 1.010, 0.995 | 1.029, 0.990 | 1.005, 0.998 | 0.985, 1.001 | −0.006, −0.000 | 1 |
| … S310 analytic, overlaps peeled | 0 %; 0 % | 1.029, 1.013 | 1.045, 0.973 | **1.029\***, 0.992 | 1.022, 0.996 | **−0.012\***, +0.006 | 0 |
| **gate 20, the step at its prior, rebound: the rule recommended** | **0 %; 0 %** | **1.005, 0.999** | **1.025, 0.977** | **1.012, 0.998** | **1.000, 1.000** | **−0.006, −0.001** | **1** |

(n/c: not counted, gc-fragile's `astart` has no counter. The KS column counts the 20 file and gas
pairs, standards included; the standards' own thresholds, the largest of 19 noise areas, move under
any change, the null's included: 16 of 42 by more than 1 %.)

Three channels, measured one at a time:
- **The gas a noise fit leaves out, started from its raw shape.** At pulse.md's gate (5 × the noise)
  the absent gas's noise bump passes it in 8 % of A's noise fits and 25 % of B's (1 930 starts): its
  start then fits a bump of noise, and the noise areas widen in their tails (O₂'s RMS ×1.05–1.08
  under pulse.md's rule, its IQR unchanged: U moves, T hardly; ×1.03–1.05 at this study's gate 5,
  against ×1.00–1.01 at gate 20 with all else the same). That is the ×1.06 of pulse.md's sawtooth. At 20 × the noise no noise
  fit's absent gas passes (0 in the 9 780 noise fits of every gate-20 rule): every gas within 20 × its
  own noise, which is where the decisions are, is fitted from v626's start.
- **The window's baseline.** A baseline started from the data (the line through the window's two
  ends less the step) widens H₂'s noise areas by 4–7 % in their bulk, even with the absent gas on the
  generic start. The generic start of an absent gas (A = 2 × its apex over the window's first
  points) is made for the generic flat baseline at the window's first points; joined to another
  baseline it starts the absent peak elsewhere. Started at its prior, the step changes nothing (the
  step-only row: every interval holds 1), and it is what the large standards need (§4).
- **The background and the scale.** The noise fits sit on the window as fitted less the gas, so a
  better free fit gives them another background: that alone moves nothing (the second row, within
  the null). The areas' x_scale taken from the analytic start (v626 takes it from the generic start's
  first area) adds O₂ outliers; kept generic, it is not a channel.

What is left is the coupling through the joint path: the present peaks started elsewhere take the
absent one along another path to another of its minima. With the step-only rule it is invisible
(every interval holds 1, as the null's; KS rejects one standards' pair). Starting S310 from its raw
shape too adds a few outlying noise areas and a shift of H₂'s median by about 1 % of the noise RMS
(the row "… S310 analytic, overlaps peeled"); §4 weighs that against what S310's start buys.

## 4. The free fits (`scripts/free.mjs`)

Each rule's free fits (no noise fit, no refit) with gc-fragile's seven twins (the rounding null, the
data × (1 + 1e-12), the start × (1 ± 1e-9), (1 ± 1e-7), (1 + 1e-5)) and its varied starts (the robust
pass's solution, the start, the start with dm ∓0.7, with another tail), against v626's. A fit is
fragile when a twin moves an area by > 0.1 of its sd, an sd by > 0.1 of itself or χ²ᵣ by > 0.1 of
its own sd. The best known minimum is the lowest cost any of the 176 free-fit runs of today's shape
reached on the same points (every rule, twin and varied start of this study, gc-fragile's
`startsEsc` among them). A / B / standards:

| rule | fragile (≥ 1 sd) | cost lower / higher than v626's by > 1 (Σ Δcost) | > 1 above the best known | the varied starts all within 1 | S310 < 0 left | restarted (won) | evaluations × |
|---|---:|---:|---:|---:|---:|---:|---:|
| v626 (the generic start) | 5 (2) / 12 (8) / 8 (8) | — | 52 / 111 / 11 | 37 / 49 / 1 | 2 / 2 / 1 | 6 (5) / 14 (4) / 12 (12) | 1 / 1 / 1 |
| pulse.md's rule (`astart`) | 2 (1) / 8 (3) / 5 (4) | 4/5 (+173) / 12/23 (+188) / 6/4 (+582) | 52 / 115 / 8 | 40 / 101 / 3 | 3 / 3 / 2 | 5 (4) / 15 (7) / 8 (4) | 1.03 / 0.90 / 0.47 |
| gate 20, the window's baseline and step | 0 (0) / 4 (2) / 7 (7) | 7/9 (+498) / 28/5 (−287) / 6/2 (−325) | 55 / 94 / 7 | 42 / 91 / 2 | 7 / 1 / 0 | 5 (2) / 15 (5) / 7 (3) | 0.93 / 0.82 / 0.56 |
| gate 20, the step at its prior (S310 at the gate) | 7 (4) / 6 (2) / 6 (6) | 5/11 (+679) / 30/5 (−298) / 5/4 (+112) | 55 / 92 / 9 | 42 / 99 / 2 | 8 / 1 / 1 | 6 (2) / 14 (4) / 8 (1) | 0.96 / 0.81 / 0.53 |
| **… with S310 refitted ≥ 0 where negative (`rebound`)** | **6 (3) / 5 (2) / 5 (5)** | **6/5 (+19) / 31/5 (−336) / 5/4 (−229)** | **51 / 91 / 9** | **42 / 99 / 2** | **0 / 0 / 0** | **6 (2) / 14 (5) / 7 (1)** | **1.01 / 0.82 / 0.57** |
| … with S310 from its raw shape, overlaps peeled | 7 (0) / 3 (0) / 6 (6) | 6/1 (−115) / 17/5 (−268) / 5/4 (−261) | 49 / 100 / 8 | 43 / 90 / 1 | 0 / 0 / 0 | 4 (0) / 14 (5) / 7 (2) | 0.86 / 0.82 / 0.47 |
| gc-fragile's multi-start (`startsEsc`, 5 passes) | (not run) | 49/0 (−376) / 95/0 (−804) / 9/0 (−449) | 6 / 23 / 5 | — | 0 / 0 / 0 | all | 3.13 / 2.76 / 1.99 |

(120 / 300 / 21 fits. The analytic start is made for H₂ in about 110 / 240 / 4 of the fits, O₂ in
120 / 310 / 26, S310 in 124 / 314 / 26 where it may; the side rule puts O₂'s second Gaussian on the left in
0 / 23 / 2 (4 in B with the peeling, its O₂ front taken after H₂'s tail). Two other classes were
tried and are worse in the standards: R15, START's side at dm 1.5 (fragile 3 / 10 / 9, Σ +578 /
−253 / +1 546), and START's second tail in place of the priors' means (Σ +437 / −312 / +1 085). The
window's baseline alone, without the step (`csWinBase`), is worse than the step alone: Σ +109 /
+309 / +1 719.)

- **Fragility falls** from 17 runs (10 by ≥ 1 sd) to 11 (5) with the step-only rule and rebound, and
  to 10 (0) with S310 started too; the standards from 8 to 5–6. In B, the wider peaks, the fall is
  sharpest (12 (8) → 5 (2), 3 (0)); in A, the narrow ones, v626 was already near its floor.
- **The minima are about as good, and better where it counts.** The analytic starts leave about as
  many fits above the best known minimum as v626 (A 49–55 against 52; B 91–100 against 111). Most
  of those are gc-fragile's trap (O₂'s second Gaussian collapsed where a left one is lower): the side
  rule sees the left component only above 200 × the noise (§1), so only a multi-start reaches them
  (`startsEsc`, at three times the evaluations). What the start removes is the failed minima: no
  fit is left with S310 negative (8 + 1 + 1 with the step at its prior and S310 generic, until
  rebound refits them; none with S310 started from its own shape).
- **The starts agree** more often: the varied starts end within 1 of each other in 141 of 420 runs
  against 86 (pulse.md's rule: 141 too).
- **The evaluations** fall in B (×0.82) and in the standards (×0.47–0.57); in A, the rebound's refits
  eat the gain (×1.01; ×0.86 with S310 started instead).
- **The standards that move to another minimum** (§5): with the step-only rule and rebound, lower
  in cost in 5 (by 7–212), higher in 4 (by 15–68: #14, #15, #17 and #21, among the larger O₂
  standards, whose S310 sits on O₂'s tail); with S310 started too, the same 4 higher, #17 by 19.

### 4.1 Can the χ²ᵣ > 4 restart be dropped?

The restart refits from the start (the analytic one, for the rules here) without the robust pass,
when χ²ᵣ > 4 or the step is 3 sd from its prior. Dropped (`never`), against each rule with it:

| rule | fits higher by > 1 without the restart (Σ): A / B / standards | evaluations × |
|---|---:|---:|
| v626 | 2 (+176) / 0 / 10 (+30 824) | 0.97 / 0.96 / 0.85 |
| the step at its prior, rebound | 1 (+89) / 2 (+109) / 0 | 0.99 / 0.96 / 0.74 |
| … S310 from its raw shape, peeled | 0 / 0 / 2 (+31 076) | 0.98 / 0.94 / 0.74 |

Not outright: with either rule it still rescues a few fits (3 runs, or 2 large O₂ standards by up to
3e4), at 1–6 % of the runs' evaluations and a quarter of the standards'. It stays.

## 5. The full integration: what changes in the results (`noise.mjs`, gc-analytic's `compare.mjs`)

The recommended rule (gate 20, the step at its prior, rebound) against v626, the files
integrated as the app does (decideSeries: the free fit's area where detected; a gas not detected
shown from the refit without it):

**The estimator** (§3's last row, `noise.mjs`):

| | A | B | standards |
|---|---:|---:|---:|
| KS p < 0.05 (file and gas pairs) | 0 of 6 | 0 of 12 | 1 of 2 |
| pooled T / v626's: H₂; O₂ (median [range] over the files) | ×1.00 [0.97, 1.05]; ×1.01 [1.00, 1.06] | ×0.99 [0.93, 1.05]; ×0.98 [0.89, 1.02] | — |
| largest \|ΔT\| / T's bootstrap sd: H₂, O₂ | 0.59, 0.42 | 0.64, 0.89 | — |
| pooled U / v626's: H₂, O₂ | ×1.01, ×1.01 | ×1.00, ×1.00 | — |
| the paired RMS, IQR, 95th percentile: H₂ | 1.01, 1.00, 1.00 | 1.01, 1.00, 0.96 | — |
| … O₂ | 1.03, 0.98, 1.01 | 1.00, 1.00, 0.99 | — |
| the standards' own T moved > 1 % (the largest of 19 noise areas) | — | — | 31 of 42 (the null: 16) |
| noise fits' evaluations × | 0.99 | 0.90 | 0.81 |

Every paired interval holds 1 (§3): the noise areas are v626's estimator, file by file within T's own
bootstrap spread (the null, v626 against itself nudged by 1e-5, moves T by up to ×0.95–1.03). A
standard's own threshold is the largest of only 19 noise areas, fitted under its O₂, and moves under
any change of path (gc-fragile §1, §3.1).

**The results:**

| | A | B | standards |
|---|---:|---:|---:|
| free fits' areas moved ≥ 1 sd: H₂, O₂ (of 120 / 300 / 21) | 2, 2 | 11, 13 | 5, 6 |
| the fits moved ≥ 1 sd, lower in cost / higher | 2 / 2 | 12 / 4 | 4 / 4 |
| decisions changed (H₂; O₂: none) | 1 (−1 % of T) | 2 (+1 %, 0 % of T) | 2 (#13, #21: their own T moved) |
| χ²ᵣ lower / higher than v626's (all 441) | 242 / 185 (sign test p 0.007) | | |

(gc-analytic's C1, the free fits: the areas' median move is 1e-4 sd; 50 H₂ and 47 O₂ run areas move
by ≥ 0.1 sd, 13 and 15 by ≥ 1 sd.)

- **The calibration.** The `CALS_filtrato` O₂ line moves by 0.010 SE in slope and 0.075 SE in its
  intercept, the H₂ lines by 0.02–0.05 SE. The large O₂ standards' reported O₂ (the refit without
  H₂) moves by up to 17 of its sd (0.1 % of the area): #8 and #18 to minima lower by 212 and 83, #15
  higher by 68 (S310's two Gaussians lost, §4).
- **k and the rates.** k moves by 1.05 of its sd for H₂ (one run file, where H₂'s fits reach lower
  minima: gc-fragile's `startsEsc` moved it by the same 1.05) and 0.05 for O₂; the rates by k by 0.97
  and 0.31 sd. The rates through the O₂ line move by 6.5 of their sd: the line's intercept is pinned
  far less tightly than a run's rate (gc-fragile §3.1: 0.14 SE of slope, 4.8 sd).
- **With S310 started from its raw shape too** (§3's last row but one): the same decisions, the O₂ line
  by 0.12 SE, the rates through it by 9.4 sd, k by 1e-4 sd, and the noise areas' RMS 2–5 % higher (U
  ×1.02–1.05).

## 6. Synthetic chromatograms: bias, power, false detections (`scripts/synth.mjs`)

As gc-fragile's synth: 40 chromatograms (4 a file) at their best known minimum give the noiseless
window; the gas's peak is set to 0 (the blank), 3 and 10 times its sd, or its fitted area, and the
detector's noise is added (white noise through the moving average 1, 1.4, 1, 0.3, scaled to the real
residuals); 6 noises a level, 10 blanks a chromatogram, each blank's 4 noise fits made as the app
makes them (the blank's fit less the gas, a fresh piece of noise less its mean), each rule fitting
the same data:

| rule | gas | bias at 10 sd; at the fitted level (in sd) | bias at the fitted level (%) | RMSE at 10 sd; fitted (in sd) | T, blanks' 95th percentile (in sd) | detected at 3 sd; 10 sd | false detections at the app's T (400 blanks) |
|---|---|---:|---:|---:|---:|---:|---:|
| v626 | H₂ | −0.23; −0.38 | −0.030 | 3.26; 2.81 | 6.77 | 68 %; 98 % | 4.8 % |
| v626 | O₂ | +0.17; +0.81 | +0.160 | 2.91; 3.34 | 6.08 | 45 %; 100 % | 4.8 % |
| **the rule recommended** | H₂ | −0.16; −0.36 | −0.024 | 3.19; 2.85 | 6.77 | 67 %; 98 % | 5.0 % |
| **the rule recommended** | O₂ | +0.14; +0.92 | +0.132 | 3.01; 3.38 | 6.30 | 43 %; 100 % | 4.0 % |
| … S310 started, peeled | H₂ | −0.20; −0.36 | −0.029 | 3.34; 2.87 | 6.92 | 66 %; 98 % | 4.3 % |
| … S310 started, peeled | O₂ | +0.10; +0.78 | +0.127 | 2.97; 3.24 | 6.30 | 43 %; 100 % | 4.8 % |

The same bias (within 0.1 of the sd, 0.03 % of the area), the same power (within 2 points at 3 sd,
the binomial sd of 240 trials being 3) and 4–5 % false detections at the app's own threshold
(binomial sd 1.1 %), as v626. (The sd here is the fit's own, which the detector's correlated noise
makes too small: hence RMSE of 3 sd. The noise fits are cold, from each rule's start: the rule
applies to them as to the blank.)

## 7. The time (`scripts/bench.mjs`)

As gc-fragile's bench: 20 chromatograms (2 a file), their noise fits capped at 4 a gas, the engines
interleaved on one thread, 3 rounds; each one's time over v626's (other jobs shared the machine, at
a load of 10–20: only the interleaved ratios count):

| rule | all: median [range] | run files | standards |
|---|---:|---:|---:|
| v626 | ×1 | ×1 | ×1 |
| pulse.md's rule (`astart`) | ×0.73 [0.73, 0.98] | ×0.88 | ×0.46 |
| the step at its prior, S310 generic | ×0.64 [0.64, 0.70] | ×0.75 | ×0.42 |
| **… with rebound** | **×0.70 [0.65, 0.71]** | **×0.79** | **×0.50** |
| … S310 from its raw shape, peeled | ×0.70 [0.63, 0.74] | ×0.83 | ×0.41 |

The noise fits are 96 % of the time and take the start too (their present peaks), so the whole
integration gains about what the fits do: a run file in about 0.8 of today's time, the standards in
half. The start itself (a pass over the window, a crossing search, a peak curve a peak) is lost in it.

## 8. The same method on pulse.md's sawtooth

pulse.md's recommended model (`psaw`, ftol 1e−6, rebound: every peak an asymmetric triangular pulse
⊗ the Gaussian ⊗ the two tails) takes the same method with no change but its own class: `family.mjs`
tables the sawtooth's unit shape (W/σ and ρ at their priors' means 3 and 0.5, the tails at theirs)
over lr1 and fits the same four polynomials in a = ln(R10/L10) (lr1 to 0.08, ln(W50/σ) to 2.2e-3,
the apex offset to 0.018, ln(H·σ/A) to 1.9e-3); the pulse has no second Gaussian, so no side. The
rule as §2 (gate 20, the step at its prior; its rebound is pulse.md's own). (These runs were made on
gc-fragile's harness as it stood at 2f3c47b; d12ddc0 has since rewritten the pulses' derivatives for
its two-slope pulses, which can move a fragile fit by rounding. Today's shape is untouched by it: the
relations check to the digit, and the engine with no option gives the app's doubles on both.)

| sawtooth, A / B / standards | fragile (≥ 1 sd) | cost lower / higher by > 1 (Σ) | > 1 above the best known | varied starts within 1 | evaluations × |
|---|---:|---:|---:|---:|---:|
| the generic start (pulse.md) | 0 (0) / 4 (2) / 10 (10) | — | 3 / 8 / 13 | 116 / 272 / 4 | 1 / 1 / 1 |
| pulse.md's raw start (`astart`) | 0 (0) / 1 (0) / 7 (6) | 0/0 (−0) / 3/7 (+38) / 6/4 (+1 387) | 3 / 11 / 11 | 117 / 286 / 6 | 1.00 / 0.91 / 0.95 |
| **this study's rule** | **0 (0) / 1 (0) / 6 (5)** | **1/1 (+48) / 1/6 (+28) / 7/4 (−1 525)** | **3 / 12 / 11** | **113 / 280 / 7** | **0.98 / 0.84 / 0.82** |

**The estimator, against the sawtooth's own generic start** (full integrations, `noise.mjs`): KS
rejects 0 of 20 pairs, the pooled T moves by ×0.95–1.01 in median (H₂ A ×0.95, within 0.43 of its
bootstrap sd), U by ×0.98–1.01; no noise fit's absent gas passes the gate (0 %). The paired intervals
hold 1 for O₂ but not quite for H₂: its RMS ×1.05 [1.00, 1.10] (A) and ×1.03 [1.01, 1.06] (B), its
IQR ×1.04 [1.02, 1.06] in B, its median shifted by 1 % of the RMS. So on the sawtooth the same rule
moves H₂'s noise areas a little (where today's shape shows nothing); far less than pulse.md's raw
start moved O₂'s (×1.06 in T), but not nothing: its channels would want §3's decomposition on the
sawtooth's own runs (its free pulse leaves the absent peak more room, pulse.md §6) before it is
adopted with it.

The sawtooth has few competing minima to begin with (its lean is a position, not a second
component), so the start has less to win on the runs than today's shape; it removes B's fragile fits
and cuts the evaluations by a sixth there and in the standards, whose large O₂ it starts in better
minima (Σ −1 525). The method carries over by a run of `family.mjs`: the relations are a property of
whichever shape is adopted; the estimator's check (§3) has to be made again with it.

## 9. What is specific to this instrument

The rule was made to carry to another instrument, and it carries to B (the wider peaks) without a
change: fragility 12 (8) → 5 (2), evaluations ×0.82, the noise areas the same (§3, §5). What it holds:

| number | where | instrument-specific? | for another instrument |
|---|---|---|---|
| CS_MAPS (the relations, the front) | §1 | no: dimensionless, from today's peak shape and its priors alone | the same, or `family.mjs` again for another shape (the sawtooth's, §8) |
| the classes (dm −1.5 and 0.9, fc 0.15 and 0.2) | §1 | no: START's and gc-fragile's revival, the model's own | the same |
| eMin 0.03, k 2 | §1 | no: eMin the largest front excess the family's right components and tails make, k a two-sigma test | the same |
| the gate, 20 × the window's noise | §2 | relative to the chromatogram's own noise (diffNoise); its margin rests on the noise areas' heights here, 3–10 × diffNoise for a series' T | check that no noise fit starts its absent gas analytically (the counter `csAbsent` of `starts.part.js`, 0 here in 9 780 noise fits); raise the gate if one does |
| the noise as twice diffNoise (the crossings' error, for the side only) | §1 | yes: the detector's correlated noise (the moving average that draws its correlations, gc-fragile's `inflation.mjs`, makes the noise's sd 2.06 × diffNoise) | the ratio of the noise's sd to diffNoise on the instrument's clean stretches (gc-tcd.js `cleanStretches`) |
| the step's start: its prior's h and t0 (−13 at 305.6 s) | §2 | yes, but the method's own: the method already holds the window, the peaks' times and the step's prior | the instrument's own method |
| the baseline's start (the median of the window's first 10 points) and `apexSearch` | §2 | the engine's and the method's, unchanged | the same |

So the only number this study adds that belongs to the detector is the factor 2, and it decides only
where a second Gaussian starts.

## 10. Recommendation and implementation plan

**Recommended: the analytic start for the peaks above 20 × the noise (S310 there only in the larger
standards), the step at its prior, the baseline on the generic start, and S310 refitted ≥ 0 where
negative (rebound)**, one rule for every fit. Against v626: fragile runs 17 (10) → 11 (5), the standards 8 → 5; no failed minimum with
S310 negative; the varied starts agreeing in 141 runs against 86; the evaluations ×0.82 in B and
×0.57 in the standards (A ×1.01, the rebound's refits); the time ×0.70 interleaved (run files ×0.79,
standards ×0.50); the noise areas v626's (every paired interval holds 1, T and U within ×0.98–1.01 in
median); 5 borderline H₂ decisions; the O₂ line by 0.08 SE. It reaches little of gc-fragile's trap (O₂'s
left component): 142 runs stay more than 1 above the best known minimum, against v626's 163; those
need a multi-start, at three times the time.

The variant with S310 also started from its raw shape and the overlaps peeled is better still on the
free fits (fragile runs 10 (0), the evaluations ×0.86 in A) and drops the rebound, but moves the noise
areas' tails (RMS +2–5 %, U ×1.02–1.05, H₂'s median by 1 % of the noise RMS: §3): the user's call if U
may move that much.

**In `gc-tcd.js` (`ENGINE_ID` `tcd-8`):**
1. `CS_MAPS`: the relations of classes R and L and the front (`family.mjs`'s numbers: 45 coefficients
   and their ranges), a module constant beside `SHAPE`; the gate (20 × the window's noise) a module
   constant too, so that `DEFAULT_METHOD`'s JSON (the method's key) stays as it is.
2. `csDescribe` and `analyticStart` (about 50 lines from `starts.part.js`: the gate, the two classes
   and the step, without the research options: the window's baseline, the peeling, the other kinds
   and classes), called in `windowProblem` where the generic start is made (no `pStart`), the areas'
   x_scale (`SC[0]`) still from the generic start's first area.
3. The rebound in `fitPeaks` (gc-fragile §5.2, about 10 lines): a lower bound of 0 on a system peak's
   area on request in `windowProblem`; where the free fit gives a system peak a negative area, the two
   passes again with that bound, that fit taken whole.
4. The header's history and `ENGINE_ID` `tcd-8`: every result changes a little, so each saved project
   is integrated again from its data as it opens (CLAUDE.md's rule; no result of `tcd-7` kept, no code
   kept for the generic start's peaks beyond what the rule still uses).
5. `sw.js`: `CACHE` bumped with the app's version (`datatreat-v626` → the next).

**Tests:**
- `npm run test:update` for `tests/golden/tcdengine.json`, the engine's hash in
  `tests/gctcd-engine.test.mjs`, and `tests/golden/integmodel.json`'s digests of integrated areas;
- new, synthetic (`gctcd-engine.test.mjs`): the relations regenerated from the shape itself at a few
  nodes (as `family.mjs --check`); a synthetic peak of known shape started within 5 % in its area and
  10 % in σ; a window whose gas is absent (noise only, below the gate) keeps that gas's generic start
  and the generic baseline, the estimator's guard; a window whose S310 comes out negative refitted
  ≥ 0; the result unchanged under a start nudged by 1e-9 on synthetic windows.

**Acceptance before the push:** this study's `free.mjs`, `noise.mjs` and gc-analytic's `compare.mjs` on
the user's data against `tcd-7`, as §4–§5: fragility and evaluations as there, every paired interval
of §3 holding 1, the decisions and lines as §5.

## 11. Scripts (`scripts/`)

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (OUT) and prints only aggregates, counts and file names.

| script | what it does |
|---|---|
| `starts.part.js` | the analytic start (`analyticStart`, `csDescribe`, the relations `CS_MAPS`, `csUnit`), spliced into gc-fragile's engine; options of `fit.x.cs` |
| `engine.mjs` | gc-fragile's engines with the part spliced in, and this study's options by name (`cs`, `cs5`, `csNoWin`, `csWinSteps`, `csWinBase`, `csGas`, `csSys0`, `csScale`, `csPeel`, `csR15`, `csTailS`, and `csFree`, the noise fits generic: a diagnosis) |
| `run.mjs` | the user's files integrated by such an engine on the app's pool: free fits (`--free`) or as the app does |
| `family.mjs` | §1: the relations calibrated on the shape family (no data), `--check` against the part's, Foley and Dorsey beside them, the start on synthetic peaks |
| `free.mjs` | §4: fragility, cost, best known minimum, agreement, restarts, evaluations, by series |
| `noise.mjs` | §3, §5: the noise areas against v626's, by series, KS, quantiles, T, U, the paired bootstrap |
| `synth.mjs` | §6: bias, power and the false rate on synthetic chromatograms |
| `bench.mjs` | §7: the time, engines interleaved on one thread |
| `series.mjs` | the two instruments and the standards |

With no option of this study the engine gives the app's doubles: `run.mjs --spec=` against
gc-analytic's run of the app's own engine, all 442 results the same to the bit (gc-fragile's
`check.mjs`), on the scripts as they are here and on gc-fragile's harness at d12ddc0.

To reproduce, from `scripts/` (DATA: the data folder; OUT: a folder outside the repository; gc-fragile's
and gc-analytic's scripts read the same OUT):

```sh
node family.mjs OUT --check
node ../../gc-analytic/scripts/run.mjs DATA OUT --save=app --engine=:   # the app's engine
node run.mjs DATA OUT --spec= --save=core && node ../../gc-fragile/scripts/check.mjs OUT app core
T="recip scale nudge nudgeM nudge7 nudge7M nudge5 startsVar"
for t in "" $T; do node run.mjs DATA OUT --free --spec=$t --save=f0${t:+-$t}; done        # v626 and its twins
for m in astart cs cs,csWinSteps cs,csWinSteps,rebound cs,csWinSteps,csSys0,csPeel cs,csNoWin,csSys0 \
         cs,csR15 cs,csTailS psaw,tolF6,rebound psaw,tolF6,rebound,cs,csWinSteps; do
  for t in "" $T; do node run.mjs DATA OUT --free --spec=$m${t:+,$t} --save=f-${m//,/+}${t:++$t}; done; done
node run.mjs DATA OUT --free --spec=startsEsc --save=f-startsEsc
for m in never cs,csWinSteps,rebound,never cs,csWinSteps,csSys0,csPeel,never; do node run.mjs DATA OUT --free --spec=$m --save=f-${m//,/+}; done
for m in nudge5 astart cs5 cs cs,csFree cs,csGas cs,csScale cs,csSys0 cs,csNoWin cs,csNoWin,csSys0 cs,csWinSteps \
         cs,csWinSteps,rebound cs,csWinSteps,csSys0,csPeel psaw,tolF6,rebound psaw,tolF6,rebound,cs,csWinSteps; do
  node run.mjs DATA OUT --spec=$m --save=full-${m//,/+}; done
node free.mjs OUT astart startsEsc cs cs+csWinSteps cs+csWinSteps+rebound cs+csWinSteps+csSys0+csPeel cs+csR15 cs+csTailS
node free.mjs OUT --base=cs+csWinSteps+rebound cs+csWinSteps+rebound+never      # and the other restarts
node free.mjs OUT --base=psaw+tolF6+rebound psaw+tolF6+rebound+cs+csWinSteps
node noise.mjs OUT core full-nudge5 full-astart full-cs5 full-cs full-cs+csFree full-cs+csGas full-cs+csScale \
  full-cs+csSys0 full-cs+csNoWin full-cs+csNoWin+csSys0 full-cs+csWinSteps full-cs+csWinSteps+rebound full-cs+csWinSteps+csSys0+csPeel
node noise.mjs OUT full-psaw+tolF6+rebound full-psaw+tolF6+rebound+cs+csWinSteps
node ../../gc-analytic/scripts/compare.mjs DATA OUT core full-cs+csWinSteps+rebound
node synth.mjs OUT --specs=";cs,csWinSteps,rebound;cs,csWinSteps,csSys0,csPeel" --per=4
node bench.mjs DATA OUT --specs=";astart;cs,csWinSteps;cs,csWinSteps,rebound;cs,csWinSteps,csSys0,csPeel" --rounds=3
```

# GC fit: the pulse under the peak, one shape for every peak, and the constant underneath

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626 (`tcd-7`),
with the harness of [README.md](README.md) (`scripts/fit-core.part.js`, `scripts/engine.mjs`); every
option is taken by `fitPeaks`, so the free fits, the noise fits and the refits all take it. The data
are the user's 9 run files (420 chromatograms) and `CALS_filtrato` (21 standards). Only aggregates,
counts, timings and file names are quoted.

This study follows [plug.md](plug.md), whose coupled sloped plug stays as the comparator. The user's
rules here:
- **no coupling between peaks**, not even soft: priors only inside a peak, on its own parameters and
  their ratios (T/σ, κ, τ/σ);
- **one shape and one parameter set for every peak**, S310 included, with one prior set and one set
  of limits;
- **other pulse shapes**, each convolved with the Gaussian, with and without a negative part, the
  exponential tails kept only if they earn their place;
- **the goal: the physical constant underneath**, the pulse parameter that stays the same across
  runs, peaks, amounts and run order;
- **starts from the peaks' raw shapes**, by analytic relations, against today's fixed start.

**In short:**

- **Only a pulse that leans fits the data.** With one shape, one parameter set and one prior set for
  H₂, O₂ and S310, and no coupling, the sloped plug and the sawtooth (a ramp up and a ramp down) fit
  the runs within 2–3 % of today's best χ²ᵣ and are unbiased on synthetic data from four shapes. The
  symmetric pulses (rectangle, triangle, trapezoid) fit no better than a plain Gaussian with the
  tails and bias H₂ by +0.3 to +0.7 %; the Gaussian alone biases it by +1.1 to +1.5 % and finds H₂
  in 8 of the 18 O₂ standards; the double exponential traps (its rise and decay are interchangeable).
- **The thresholds no longer inflate** without any coupling: today's priors and one set of today's
  limits for every peak keep the pooled T at ×1.02–1.06 of today's (`plugs`: ×1.23), with no H₂ found
  in the O₂ standards. The coupled model of plug.md went lower (×0.74), which the rules now exclude.
- **The negative parts do not help:** a negative second tail fits better but takes 4–6 % of O₂'s
  area, trading with the baseline's step 3 s after O₂ (−1 to −2 % on synthetic peaks). **The tails
  earn their place:** the large standards need both.
- **The constant underneath is in σ units, not seconds.** In seconds no length is common to the
  peaks (O₂'s are 0.6–0.85 of H₂'s in every shape). In units of σ, H₂ and O₂ share their pulse's width
  (the sloped plug's T/σ 2.87 and 2.86; ratio within a chromatogram 0.90) and their first tail (τ1/σ
  1.02 and 1.06; 0.93–1.10 in every shape). Nothing drifts with the run order; the load reshapes O₂ in
  the large standards; S310, born in the column, shares neither (τ1/σ 0.6 of O₂'s). Holding it would
  buy stability (the sawtooth's W held at 1.65 s: no fragile run) or speed (T/σ held: ×0.65), but S310
  and the loaded standards break it: identified, not adopted.
- **Starts from the peaks' raw shapes** (half-widths at 50 % and 10 %, the shape's tabled cumulant
  relations, one rule for every fit) cut fragility (the sawtooth's fragile runs 4 → 1, the
  trapezoid's 13 → 3, today's engine's 17 → 10) and the standards' evaluations, and the competing
  minima of the shapes that had most; for the symmetric pulses the single path ends above its best
  more often. They move two of the largest O₂ standards to other minima (+1.3 %).
- **The warm noise fits are not equivalent** for the free sawtooth: H₂'s pooled T rises 13 % (KS
  per file does not see it); not used.
- **Recommended under the rules: the sawtooth for every peak,** ftol 1e−6, S310 by rebound, the
  generic start: χ²ᵣ 2.73, unbiased, varied starts within 1 in 389 runs (today 86), fragile 4 (today
  17), pooled T ×1.02 and ×1.04, a 3 sd O₂ detected in 46 % of the cases (today 23 %), at ×0.77
  today's time interleaved (×0.95 on the run files). Against v626: O₂ −0.43 % and H₂ −0.04 % in
  median, 6 borderline H₂ decisions, the O₂ line 0.23 SE. Its limit, shared with every sloped plug:
  the 3 H₂ and the 3 largest O₂ standards, whose fronts are steeper than a linear pulse (H₂ +0.1–0.2 %:
  the H₂ line's 2.3 SE with the O₂ standards as blanks).
- `ENGINE_ID` `tcd-8` (§8.2).

## 1. The shapes (`fit-core.part.js`: `pwlShape`, `dexpShape`, `plugFast`)

Every peak is A·F(t − μ) with F of unit area: a pulse p ⊗ a Gaussian (σ) ⊗ the two exponential
tails, (1 − w2)·Exp(τ1) + w2·Exp(τ2). Every length is taken relative to σ, as today's tails are, so
σ is the peak's scale and the rest its shape; ∂F/∂ln σ is then the stretch −F + (t − μ)·∂F/∂μ.

| shape | the pulse | slot 3 | slot 4 | parameters a peak |
|---|---|---|---|---:|
| Gaussian (`one`, today's mixture with one Gaussian) | none (a δ) | — | — | 6 |
| rectangle (`plugr` + `flat`) | 1/T on [−T/2, T/2] | ln(T/σ) | — (κ = 0) | 7 |
| sloped (`plugr`) | (1 + 2κs/T)/T on [−T/2, T/2], κ ∈ [−1, 1] | ln(T/σ) | κ | 8 |
| symmetric triangle (`ptri`) | a triangle on [−W/2, W/2], its apex at 0 | ln(W/σ) | — | 7 |
| asymmetric triangle, "sawtooth" (`psaw`) | a ramp up for ρW, a ramp down for (1 − ρ)W | ln(W/σ) | ρ ∈ [0.02, 0.98] | 8 |
| symmetric trapezoid (`ptrap`) | ramps of (1 − φ)W/2 around a flat top φW | ln(W/σ) | φ ∈ [0, 0.95] | 8 |
| double exponential (`pdexp`) | e^(−s/τ1) − e^(−s/τr), a rise τr and a decay τ1: the Gaussian ⊗ Exp(τr) ⊗ the tails | ln(τr/σ) | — | 7 |

The negative parts (`neg`): the second tail's weight w2 may go down to −0.5 (its prior 0 ± 0.1
instead of 0.07 ± 0.03). A negative w2 is a difference of exponentials, an undershoot after the peak,
for any pulse; with no pulse it is the "difference of exponentials" itself. The area stays 1.

The closed forms:
- A piecewise-linear pulse is a sum of ramps c_k·(s − s_k)₊ (and steps for the rectangle and the
  sloped plug). A ramp ⊗ G ⊗ Exp(τ) is R(u) = σΨ₂(u/σ) − τC(u), with Ψ₂(x) = xΦ(x) + φ(x) and C the
  EMG's CDF, Φ(u/σ) − τf(u). Its derivatives: R′ = C, C′ = f, τ∂R/∂τ = −τC + σ²(G − f) + τuf. A
  triangle is three ramps, a trapezoid four.
- The double exponential's term for a tail τ is (τE_τ − τr·E_τr)/(τ − τr), E the EMG density.
- Each kink's Gaussian factor E = exp(−x²/2) serves Φ (= erfcx·E), φ and both tails' EMGs, as in
  `plugFast` (plug.md §3.1).
- The analytic derivatives agree with central differences within 2e−8 of each column's scale, and
  every shape's area is 1.000000000 (`plugcheck.mjs`).

**One prior set and one set of limits for every peak**, S310 included (today's where the parameter
means the same):

| slot | prior | limits |
|---|---|---|
| σ | ln 0.5 s ± 0.5 (today's) | 0.05–1.2 s |
| T/σ (rectangle, sloped) | ln 2 ± 1 | 0.05–6 |
| W/σ (triangles, trapezoid) | ln 3 ± 1 | 0.05–8 |
| κ; ρ; φ | 0 ± 0.5; 0.5 ± 0.3; 0.5 ± 0.3 | −1 … 1; 0.02–0.98; 0–0.95 |
| τr/σ (double exponential) | ln 0.5 ± 1 | 0.02–5 |
| τ1/σ, (τ2 − τ1)/σ, w2 | today's: ln 1 ± 0.7, ln 4 ± 0.5, 0.07 ± 0.03 | today's: 0.05–3, 0.5–8, 0–0.5 |

A triangle of width W has the variance of a rectangle of width W/√2, hence W/σ's prior at 3 against
T/σ's 2. The rectangle and the sloped plug are plug.md's `plugr` with `limR` (its lower limits on
τ1/σ and (τ2 − τ1)/σ 0.02 and 0.1); the Gaussian is today's mixture with one Gaussian (`one`), today's
priors and limits.

How they are compared (as plug.md §2): fit quality, AIC/BIC against today's best known minima,
unique minima and fragility from the free fits (`shape.mjs`, `minima.mjs`); thresholds from full
integrations (`thresholds.mjs`); bias and power from the synthetic chromatograms of four shapes
(`synth.mjs`); the time interleaved (`bench.mjs`).

## 2. The shapes compared

Every peak the same shape, one prior set, one set of limits, no coupling; the generic start (§5 has
the raw starts). Against today's engine (v626):

| shape | parameters a window | χ²ᵣ: runs, standards | AIC / BIC prefer it over today's best (of 420) | within 1 / competing (runs) | single run > 1 above its best | fragile: runs (≥ 1 sd), standards | pooled T: H₂; O₂ | U: H₂ | H₂ detected in the 18 O₂ standards | bias at the fitted level, H₂; O₂ (today's, plug, bi-Gaussian shapes) | detected at 3 sd, O₂; H₂ (today's shape) | evaluations (runs, standards) | time |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today's (v626) | 29 | 2.667, 2.675 (best known) | — | 86 / — | 151 | 17 (10), 8 | ×1; ×1 | ×1 | 1 | −0.01, +0.06, −0.13; +0.23, +0.53, +0.17 % | 23 %; 63 % | ×1, ×1 | ×1 |
| Gaussian (no pulse) | 23 | 3.737, 6.942 | 216 / 220 | 403 / 19 | 8 | 3 (3), 7 | ×0.92 [0.81, 1.01]; ×0.93 [0.69, 1.00] | ×0.92 | **8** | +1.35, +1.50, +1.12; +1.57, +1.97, +0.38 % | 43 %; 57 % | ×1.14, ×2.14 | ×0.68 |
| rectangle | 26 | 3.647, 5.742 | 195 / 212 | 356 / 68 | 10 | 3 (3), 10 | ×1.09 [0.97, 1.26]; ×1.02 [0.79, 1.18] | ×1.10 | 2 | +0.71, +0.66, +0.57; −0.17, −0.01, −0.43 % | 35 %; 67 % | ×1.12, ×0.99 | ×0.75 |
| **sloped** | 29 | **2.731, 3.119** | 151 / 151 | 392 / 30 | 7 | 6 (3), 12 | **×1.06 [0.97, 1.15]; ×1.05 [1.01, 1.11]** | ×1.09 | 0 | −0.02, −0.02, −0.15; +0.11, +0.52, −0.01 % | 41 %; 67 % | ×1.41, ×1.73 | ×1.02 |
| symmetric triangle | 26 | 3.650, 5.738 | 195 / 212 | 327 / 100 | 9 | 4 (4), 11 | ×1.04 [0.89, 1.33]; ×1.01 [0.86, 1.13] | ×1.06 | 1 | +0.49, +0.33, +0.40; −0.15, +0.19, −0.34 % | 34 %; 66 % | ×1.21, ×1.66 | ×0.88 |
| **sawtooth** | 29 | **2.726, 3.126** | 132 / 132 | 389 / 33 | 8 | 4 (3), 9 | **×1.03 [0.95, 1.15]; ×1.05 [0.97, 1.07]** | ×1.08 | 0 | −0.03, −0.02, −0.13; +0.01, +0.47, −0.09 % | 46 %; 67 % | ×1.11, ×0.80 | ×0.94 |
| trapezoid | 29 | 3.640, 5.742 | 47 / 47 | 345 / 77 | 12 | 13 (11), 10 | ×1.11 [0.92, 1.33]; ×1.02 [0.89, 1.17] | ×1.14 | 1 | +0.48, +0.34, +0.40; −0.11, +0.21, −0.35 % | 39 %; 67 % | ×1.44, ×1.67 | ×1.16 |
| double exponential | 26 | 3.406, 4.556 | 197 / 218 | 255 / 165 | 50 | 98 (13), 12 | not run (×7 the evaluations) | | | | | ×7.35, ×4.24 | |

- **Only the shapes that lean fit.** The sloped plug and the sawtooth fit the runs within 2–3 % of
  today's best χ²ᵣ; every symmetric pulse (rectangle, triangle, trapezoid) fits the runs as poorly as
  a plain Gaussian with the tails (χ²ᵣ 3.6–3.7; the standards 5.7, the Gaussian 6.9). The data's asymmetry is H₂'s: its
  pulse leans to the front (κ −0.80; the sawtooth's apex at 16 % of its width), O₂'s does not (§4).
- **The symmetric pulses bias H₂** by +0.3 to +0.7 % on synthetic data from every shape, the Gaussian
  by +1.1 to +1.5 % (and O₂ up to +2 %); the sloped plug and the sawtooth are unbiased (H₂ −0.15 to
  −0.02 %, O₂ −0.09 to +0.52 %, as today's).
- **The Gaussian cannot fit the large O₂ standards** (χ²ᵣ 6.9), and its misfit goes into H₂: H₂ is
  "detected" in 8 of the 18 O₂ standards, where it is absent.
- **The double exponential traps**: its rise τr and its decay τ1 are interchangeable (the convolution
  of exponentials commutes), so the starts end in 165 competing minima, 98 runs are fragile, and it
  takes ×7 the evaluations.
- **The thresholds no longer inflate.** With today's priors and one set of today's limits for every
  peak, the sloped plug's and the sawtooth's pooled T are ×1.03–1.06 of today's (`plugs`: ×1.23,
  ×1.12), U ×1.08–1.13, and no H₂ is detected in the O₂ standards. Without the coupling they do not
  fall below today's as plug.md's did.
- **The sawtooth is the cheaper of the two** (evaluations ×1.11 and ×0.80 against ×1.41 and ×1.73):
  its lean is a position (the apex), not a slope bounded at ±1 that the large peaks press against.

## 3. The negative parts, and whether the tails earn their place

### 3.1 A negative second tail (`neg`)

Every shape with w2 down to −0.5 (its prior 0 ± 0.1): an undershoot after the peak. Free fits:

| shape | χ²ᵣ: runs, standards (positive → negative) | AIC prefers it over today's best (of 420) | O₂ against today's best: sd, % | within 1 / competing (runs) | evaluations (runs) | pooled T: H₂; O₂ |
|---|---:|---:|---:|---:|---:|---:|
| Gaussian | 3.737, 6.942 → 3.580, 6.861 | 216 → 236 | +0.02 sd → −3.66 sd, −5.70 % | 377 / 46 | ×1.14 | ×0.90; ×0.85 |
| rectangle | 3.647, 5.742 → 3.461, 5.669 | 195 → 213 | −0.13 → −3.35 sd, −5.59 % | 348 / 75 | ×1.21 | ×1.04; ×1.01 |
| sloped | 2.731, 3.119 → 2.638, 2.911 | 151 → 261 | −0.27 → −2.43 sd, −3.85 % | 381 / 49 | ×1.59 | ×1.04; ×0.96 |
| symmetric triangle | 3.650, 5.738 → 3.472, 5.664 | 195 → 212 | −0.14 → −3.27 sd, −5.46 % | 320 / 109 | ×1.28 | not run |
| sawtooth | 2.726, 3.126 → 2.651, 2.920 | 132 → 254 | −0.33 → −2.15 sd, −3.63 % | 381 / 54 | ×1.19 | ×1.05; ×1.05 |
| trapezoid | 3.640, 5.742 → 3.463, 5.669 | 47 → 150 | −0.15 → −3.26 sd, −5.52 % | 338 / 91 | ×1.55 | not run |
| double exponential | 3.406, 4.556 → 3.281, 4.499 | 197 → 214 | −0.05 → −3.53 sd, −5.65 % | 196 / 231 | ×13.0 | — |

On synthetic data (no generator has an undershoot), the sawtooth with the negative tail reads O₂
−1.7, −1.1 and −2.0 % on today's, the plug's and the bi-Gaussian shapes (positive: +0.0, +0.5,
−0.1 %); H₂ is unchanged.

- **The negative tail fits better and moves O₂ down by 4–6 %.** Every shape's χ²ᵣ falls (the sloped
  plug's and the sawtooth's below today's best: 2.64, 2.65 against 2.67), AIC prefers the sloped plug
  and the sawtooth over today's best in 254–261 runs, but O₂'s area falls by 2–4 sd (3.6–5.7 %).
- **It is a trade with the step, not a property of the peak.** The undershoot after O₂ lies on the
  baseline's step (−13 at 305.6 s, 3 s after O₂), so a negative O₂ tail and a deeper step draw the
  same curve. On synthetic peaks without an undershoot it biases O₂ by −1 to −2 %.
- The thresholds do not change much (×0.96–1.05), and it costs evaluations (×1.19–1.59). **Not
  used:** the negative part is not identifiable beside the step.

### 3.2 The tails

The sawtooth with one tail for every peak (w2 = 0) or none (τ1 = 0.05σ, today's lower limit),
against two, per chromatogram (`aic.mjs`):

| tails | parameters a window | AIC prefers fewer: runs (of 420); standards | BIC: runs | ΔAIC median [10 %, 90 %], runs; standards | areas moved ≥ 1 sd: runs (of 840); standards |
|---|---:|---:|---:|---:|---:|
| one | 23 | 231; 3 of 20 | 236 | −6.9 [−12.2, 4 254]; +1 164 | 539; 36 of 40 |
| none | 20 | 165; 0 of 21 | 206 | +27.6 [−15.7, 52 000]; +59 836 | 762; 42 of 42 |

- **Both tails earn their place.** One tail suffices in about half the runs, but the large standards
  need the second (ΔAIC +1 164 in median), and with one parameter set for every peak the standards
  decide. Without tails every standard fits far worse.

## 4. The constant underneath (`constant.mjs`)

Every peak fitted free and alone (no coupling, one prior set), each shape at its own best (the lowest
of its single run, its seven twins and its varied starts), the peaks with area ≥ 10 sd. For each
length, in seconds and in σ units: its median and dispersion by peak (1.4826 × the MAD of its log:
0.1 is about 10 %), the within-chromatogram ratio between peaks, and its trends. The runs:

| shape | length | units | H₂: median (dispersion) | O₂ | S310 | O₂/H₂ in a chromatogram: median [25 %, 75 %] | S310/O₂ | ρ with run order (H₂, O₂) | ρ with the amount: runs (H₂, O₂); O₂ standards (O₂) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| sloped | σ | s | 0.569 (0.05) | 0.391 (0.19) | 0.248 (0.23) | 0.75 [0.64, 0.88] | 0.63 [0.53, 0.78] | 0.15, −0.08 | 0.39, 0.06; −0.00 |
| sloped | T | s | 1.646 (0.06) | 1.061 (0.24) | 0.555 (0.51) | 0.68 [0.53, 0.82] | 0.57 [0.39, 0.84] | 0.04, 0.02 | −0.20, −0.17; 0.83 |
| sloped | T | σ | 2.87 (0.11) | 2.86 (0.39) | 1.88 (0.51) | **0.90 [0.58, 1.25]** | 0.87 [0.50, 1.50] | 0.02, 0.02 | −0.28, −0.13; 0.74 |
| sloped | τ1 | s | 0.588 (0.08) | 0.425 (0.25) | 0.167 (0.51) | 0.80 [0.63, 0.96] | 0.40 [0.29, 0.65] | −0.07, −0.18 | 0.04, 0.22; −0.74 |
| sloped | τ1 | σ | 1.02 (0.08) | 1.06 (0.35) | 0.62 (0.25) | **1.05 [0.75, 1.47]** | 0.63 [0.47, 0.94] | −0.05, −0.04 | −0.01, 0.12; −0.59 |
| sloped | τ2 − τ1 | σ | 4.65 (0.13) | 3.32 (0.27) | 3.74 (0.22) | 0.75 [0.61, 0.91] | 1.16 [0.93, 1.52] | 0.04, 0.27 | 0.07, −0.18; −0.36 |
| sawtooth | W | s | 1.698 (0.09) | 1.558 (0.22) | 0.760 (0.48) | 0.85 [0.67, 1.02] | 0.51 [0.36, 0.76] | 0.01, 0.06 | −0.32, −0.19; −0.57 |
| sawtooth | W | σ | 3.02 (0.16) | 4.41 (0.37) | 2.64 (0.42) | 1.16 [0.79, 1.66] | 0.71 [0.45, 1.18] | −0.04, 0.03 | −0.31, −0.14; −0.53 |
| sawtooth | τ1 | σ | 1.02 (0.09) | 1.12 (0.37) | 0.62 (0.24) | **1.10 [0.76, 1.58]** | 0.60 [0.44, 0.90] | 0.02, −0.11 | −0.07, 0.16; −0.52 |
| rectangle | T | s; σ | 1.306; 2.37 | 0.900; 2.17 | 0.535; 1.91 | 0.74; **0.95 [0.58, 1.35]** | 0.64; 1.05 | 0.15, 0.11 | −0.19, −0.23; 0.88 |
| rectangle | τ1 | s; σ | 0.681; 1.24 | 0.437; 1.04 | 0.159; 0.62 | 0.72; **0.93 [0.72, 1.22]** | 0.37; 0.62 | −0.05, −0.02 | 0.07, 0.06; 0.50 |
| triangle | W | s; σ | 2.327; 5.03 | 1.479; 3.77 | 0.677; 2.49 | 0.72; **0.95 [0.53, 1.35]** | 0.50; 0.72 | −0.01, 0.07 | −0.12, −0.10; 0.89 |
| trapezoid | W | s; σ | 2.218; 4.98 | 1.212; 3.01 | 0.729; 2.65 | 0.60; 0.74 [0.47, 1.04] | 0.63; 1.00 | 0.12, 0.09 | −0.01, −0.20; 0.93 |
| double exponential | τr | s; σ | 0.460; 0.72 | 0.172; 0.35 | 0.104; 0.35 | 0.50; 0.64 [0.34, 1.01] | 0.62; 1.05 | −0.02, −0.04 | −0.06, 0.05; −0.44 |
| Gaussian (no pulse) | τ1 | s; σ | 0.671; 0.99 | 0.433; 0.86 | 0.175; 0.56 | 0.73; **0.96 [0.74, 1.22]** | 0.42; 0.68 | −0.06, −0.02 | −0.11, 0.06; 0.48 |

(ρ with run order: by run file, the median over the 9 files. In the runs the amounts span little;
the O₂ standards span O₂ 1 400 to 96 000.)

- **In seconds, nothing is common to the peaks.** O₂'s lengths are 0.6–0.85 of H₂'s in every shape,
  and S310's 0.4–0.65 of O₂'s. Earlier the free plug's T ratio was 0.66 (shape.md); it is the same
  here (0.68).
- **In σ units, H₂ and O₂ share their lengths.** The pulse's width over σ has an O₂/H₂ ratio of 0.90
  (sloped), 0.95 (rectangle, triangle), and the first tail's τ1/σ 0.93–1.10 in every shape. **The
  constants are lengths in σ units: H₂'s and O₂'s pulse is about 2.9σ wide (the sloped plug's T/σ:
  2.87 H₂, 2.86 O₂) and their first tail about σ (τ1/σ 1.02 and 1.06, today's prior mean ln 1 as it
  happens).** Their lengths scale with σ (σ_O₂/σ_H₂ = 0.75); only the pulse's lean differs (below).
- **S310 is not that peak.** Its τ1/σ is 0.6 of O₂'s and its pulse narrower (in σ units 0.5–0.9 of
  O₂'s, by shape): a peak born in the column (README §4.2) has neither the loop's plug nor, it seems,
  the same tail.
- **The run order moves nothing much:** |ρ| ≤ 0.15 for every pulse width in median over the files,
  ≤ 0.27 for the tails (O₂'s τ2 − τ1). Nor does the amount within the runs, except H₂'s σ, which
  grows with H₂'s area (ρ 0.39–0.41).
- **The load does change the shape in the O₂ standards** (1 400 to 96 000): O₂'s pulse widens (ρ
  0.74–0.95 in seconds), leans to the front (κ and ρ: ρ −0.88 to −0.92) and grows a second tail (w2:
  0.63–0.87). That is the column's overload (README §4.2), and why the largest standards fit worst.
- **Within one gas across runs, seconds are steadier than σ units** (H₂'s T: 0.06 in seconds, 0.11
  over σ): H₂'s σ varies with its amount while T does not. The common unit between the gases and the
  steadiest unit within a gas are not the same.
- The asymmetry is not common: H₂'s pulse leans to the front (κ −0.80, ρ 0.16), O₂'s and S310's are
  level (κ 0.04 and 0.00, ρ 0.52 and 0.50).

### 4.1 What holding the constant would buy (an experiment, not the configuration)

The two candidates held for every peak, S310 included (one parameter set): the sloped plug's T/σ at
2.87 (`fixTs`, a slot held: 26 parameters), and the sawtooth's W at 1.65 s (`absW`, a prior row
inside each peak, ln W = ln σ + ln(W/σ) at ln 1.65 ± 0.02: the seconds candidate):

| | parameters | χ²ᵣ: runs, standards | within 1 / competing (runs) | fragile: runs (≥ 1 sd), standards | evaluations (runs, standards) | pooled T: H₂; O₂ | cpu, full integration |
|---|---:|---:|---:|---:|---:|---:|---:|
| sloped, T/σ free | 29 | 2.731, 3.119 | 392 / 30 | 6 (3), 12 | ×1.41, ×1.73 | ×1.06; ×1.05 | ×1.35 |
| sloped, T/σ = 2.87 | 26 | 2.776, **20.2** | 370 / 53 | 11 (9), 11 | ×0.91, ×1.41 | ×1.03; ×1.05 | ×0.95 |
| sawtooth, W free | 29 | 2.726, 3.126 | 389 / 33 | 4 (3), 9 | ×1.11, ×0.80 | ×1.03; ×1.05 | ×1.32 |
| sawtooth, W = 1.65 s | 29 | 2.766, 3.832 | 399 / 22 | **0 (0)**, 9 | ×1.08, ×1.45 | ×0.96; ×0.97 | ×0.99 |

- **T/σ held breaks the large standards** (χ²ᵣ 20): at high load O₂'s pulse widens (§4), and a fixed
  ratio cannot follow. In the runs it saves a third of the evaluations, but leaves more competing
  minima (53) and more fragile fits (11), since σ alone must now carry the width.
- **W held in seconds removes every fragile run** (0, against 4) and a third of the competing
  minima, and lowers the thresholds a little (×0.96–0.97: the noise fits' absent peak can no longer
  stretch), at about today's time. It costs fit (χ²ᵣ +1.5 % in the runs, +23 % in the standards,
  AIC prefers it over today's best in 52 runs against 132) and holds S310 to a width it does not
  have (0.76 s free).
- So the constant, held, would buy stability and a little speed, but not for every peak: S310 and
  the loaded O₂ standards do not share it. Identified, not adopted.

## 5. Starts from the peaks' raw shapes (`astart`)

Today a fit starts from the apex alone (μ = apex − 0.3 s, A = 2 × the apex's height) and the shape
from the fixed START. `astart` (`fit-core.part.js`: `rawStart`) derives every slot from the peak's
raw descriptors instead:
- **The descriptors:** the apex (the start's own search), a local baseline (the median of the points
  4–6 σ̂ before the apex, σ̂ the left half-width at half height over 1.177), the height H over it, and
  the distances from the apex to the crossings of 50 % and 10 % of H on each side (L50, R50, L10,
  R10). Half-widths, not moments: the peaks overlap (O₂'s right side runs into the step at 305.6 s,
  S310 sits on it) and the baseline spoils the moments, while the upper half-widths stay clean.
- **The relations:** each shape's unit curve (σ = 1, the other slots at their priors' means) is
  tabled once over its width slot (±2 prior sd) and τ1/σ (its limits), with the same descriptors.
  The node nearest in asymmetry ln(R10/L10) and flatness (L50 + R50)/(L10 + R10) gives the width and
  τ1/σ; σ is the measured L50 + R50 over the node's; μ the apex less σ × the node's apex offset;
  A = H·σ over the node's height. These are the cumulant relations of §1 (variances add: σ² + the
  pulse's + the tails'; the third cumulant comes from the pulse's lean and the tails, 2τ³ each)
  read off the curve itself, which the overlaps leave usable.
- **Noise fits and absent gases:** a peak below 5 × the noise (the engine's own apex rule) or whose
  crossings are not found keeps the generic start. One rule for every fit: the chromatogram's own
  fit and its noise fits take the same start from the same kind of data, so the noise areas stay the
  chromatogram's estimator by construction. A noise fit's absent gas falls under the rule; its
  present peaks (the background) start from their raw shapes.

Against the fixed START, each shape (free fits: evaluations against today's engine, varied starts,
fragility under the seven twins, competing minima):

| shape | evaluations (runs, standards): START → raw | varied starts within 1 (runs, of 420) | competing minima (runs) | single run > 1 above its best | fragile runs (≥ 1 sd) | fragile standards |
|---|---|---:|---:|---:|---:|---:|
| Gaussian | ×1.14, ×2.14 → ×0.96, ×1.56 | 403 → 401 | 19 → 23 | 8 → 7 | 3 (3) → 0 (0) | 7 → 7 |
| rectangle | ×1.12, ×0.99 → ×1.06, ×1.58 | 356 → 355 | 68 → 69 | 10 → 26 | 3 (3) → 4 (4) | 10 → 6 |
| sloped | ×1.41, ×1.73 → ×1.43, ×1.25 | 392 → 393 | 30 → 32 | 7 → 10 | 6 (3) → 5 (2) | 12 → 7 |
| symmetric triangle | ×1.21, ×1.66 → ×1.08, ×0.95 | 327 → 390 | 100 → 36 | 9 → 21 | 4 (4) → 1 (1) | 11 → 6 |
| sawtooth | ×1.11, ×0.80 → ×1.03, ×0.75 | 389 → 404 | 33 → 21 | 8 → 10 | 4 (3) → 1 (1) | 9 → 7 |
| trapezoid | ×1.44, ×1.67 → ×1.27, ×0.93 | 345 → 366 | 77 → 60 | 12 → 29 | 13 (11) → 3 (2) | 10 → 5 |
| today's mixture (for comparison) | ×1, ×1 → ×0.93, ×0.47 | 86 → 141 | — | 151 → 111 | 17 (10) → 10 (4) | 8 → 5 |

- **The raw start cuts the evaluations** in the standards (×0.75–0.95 for the pulses, from
  ×0.80–1.73) and a little in the runs, where the generic start is already close.
- **It cuts fragility** for every pulse but the rectangle: the sawtooth's fragile runs fall from 4 to
  1 and the trapezoid's from 13 to 3, and the standards' from 9–12 to 5–7. A start taken from the
  data does not hang on START's arbitrary digits.
- **It cuts the competing minima of the shapes that had most** (triangle 100 → 36, trapezoid 77 → 60,
  sawtooth 33 → 21), not of the others.
- **But for the symmetric pulses the single path ends above its best more often** (rectangle 10 →
  26, triangle 9 → 21, trapezoid 12 → 29): those shapes cannot draw the peaks' lean, and a start
  that matches the raw width sends them into a narrower basin. For the sawtooth and the sloped plug,
  which fit, it changes little (8 → 10, 7 → 10).
- **The noise areas, checked as the warm starts were** (the sawtooth with ftol 1e−6 and the rebound,
  raw against generic, the same placements): the pooled T moves by ×1.01 [0.97, 1.08] (H₂) and ×1.06
  [0.99, 1.12] (O₂); KS rejects 2 of 20 file and gas pairs (1 by chance), both O₂; in the large O₂
  standards the noise fits' backgrounds start from a 96 000 O₂'s raw shape and land in other basins
  (a standard's own O₂ T moves by up to ×39). On synthetic data the raw start leaves the bias as it
  was (O₂ +0.02, +0.25, −0.09 %). Since one rule starts every fit, the false rate stays the
  chromatogram's own; but the raw start is another estimator, not the same one started better.
- The earlier starts by gas, from a library or a grid (constraints.md §4) chose the start by cost and
  turned small differences into a choice of basin; these take it from the peak's descriptors, without
  comparing basins.

## 6. The time, and making the sawtooth fast

`bench.mjs`, as plug.md §3.2 (20 chromatograms, their noise fits capped at 4 a gas, 3 rounds
interleaved on one thread); time against today's engine (below 1: faster), and the full
integration's cpu (4 workers, not interleaved):

| engine | time: all [range] | run files | standards | full integration, cpu |
|---|---:|---:|---:|---:|
| today's (v626) | ×1 | ×1 | ×1 | ×1 |
| Gaussian | ×0.68 [0.68, 0.72] | ×0.83 | ×0.38 | ×0.77 |
| rectangle | ×0.75 [0.73, 0.79] | ×0.94 | ×0.33 | ×0.90 |
| sloped | ×1.02 [1.00, 1.05] | ×1.11 | ×0.81 | ×1.35 |
| symmetric triangle | ×0.88 [0.87, 0.93] | ×1.02 | ×0.59 | ×1.05 |
| sawtooth | ×0.94 [0.92, 0.94] | ×1.14 | ×0.49 | ×1.32 |
| trapezoid | ×1.16 [1.16, 1.17] | ×1.30 | ×0.86 | ×1.44 |
| double exponential | (free fits: ×7.35 the evaluations) | | | |
| sawtooth + raw starts | ×0.93 [0.90, 0.93] | ×1.07 | ×0.60 | |
| sawtooth + negative tail | ×0.96 [0.93, 0.98] | ×1.13 | ×0.58 | |
| sawtooth + ftol 1e−6 | ×0.77 [0.76, 0.82] | ×0.95 | ×0.39 | |
| sawtooth + ftol 1e−6 + rebound: **recommended** | **×0.77** (benched without the rebound) | **×0.95** | **×0.39** | **×0.92** |
| sawtooth + raw starts + ftol 1e−6 | ×0.76 [0.75, 0.78] | ×0.92 | ×0.43 | ×0.96 |
| … + rebound | ×0.77 [0.77, 0.81] | ×0.93 | ×0.44 | |
| sloped, T/σ held at 2.87 | ×0.65 [0.65, 0.66] | ×0.77 | ×0.40 | ×0.95 |
| sawtooth, W held at 1.65 s | ×0.87 [0.85, 0.87] | ×1.04 | ×0.49 | ×0.99 |
| plug.md's coupled model (comparator) | ×0.54 [0.53, 0.55] | ×0.68 | ×0.26 | ×0.74 |

(The rebound fires in a handful of fits: with the raw starts it costs nothing measurable, ×0.76 →
×0.77. The full integrations' cpu was measured with other jobs on the machine at times, so only the
bench's ratios are exact.)

- **The sawtooth costs about today's time in the runs** (×1.14 alone, ×0.95 with ftol 1e−6, which
  stays within gc-analytic's C1, plug.md §3.2), and much less in the standards, whose large O₂ the
  pulse draws in fewer evaluations than today's two Gaussians.
- **The raw starts save little time** once ftol 1e−6 is in (×0.76 against ×0.77); their gain is
  fragility (§5).
- **The coupling was worth a quarter of the time** (plug.md's ×0.54 against ×0.77): without it the
  noise fits' absent peak has more room to search.

## 7. The warm noise fits, checked again (the sawtooth)

As plug.md §3.3, now on the sawtooth with its generic start: the full integration with the noise
fits and the refits warm-started from the chromatogram's fit (the gas's peak from the generic start),
against cold, on the same placements; and the synthetic blanks (four shapes, 80 chromatograms × 10
blanks fitted cold, 4 noise fits each, cold and warm on the same pieces).

- **The same placements** (`compare.mjs` C3): no KS test rejects (0 of 20, smallest p 0.14), but
  63–85 % of the individual noise areas change, and the pooled T moves: H₂ ×1.17 [1.04, 1.30] of
  today's warm against ×1.03 [0.95, 1.15] cold, O₂ ×1.07 against ×1.05; |ΔT| up to 2 of T's
  bootstrap sd in a run file, a standard's own T by up to ×3.9. The shift of H₂'s T is systematic
  (13 % in median, every run file the same way), which the per-file KS tests do not see.
- **The synthetic blanks:**

  | gas | chromatograms × blanks | false rate at T: cold noise fits; warm | T warm / T cold: median [min, max] | KS p < 0.05 (of 80) |
  |---|---:|---:|---:|---:|
  | H₂ | 80 × 10 | 5.1 %; 5.5 % | ×1.00 [0.59, 2.67] | 0 |
  | O₂ | 80 × 10 | 7.5 %; 7.6 % | ×1.00 [0.41, 3.33] | 1 |

  (T the 2nd largest of 40: 4.9 % expected. O₂'s cold rate is above it for the sawtooth, as for
  plug.md's model (6.3 %): a noise fit's background is the blank's fit less the gas, not the truth.
  On synthetic noise the warm start matches the cold one; on the real noise it does not.)

- **So the warm start is not equivalent here** (plug.md's coupled model moved T by 3 % in median; the
  free sawtooth's absent peak, held only by its own priors, lands elsewhere from a warm background).
  It saves a fifth of the noise fits' evaluations (×0.86 of today's against ×1.08). Not used; the raw
  start (§5), applied by one rule to every fit, is the consistent way to start from the data.

## 8. Recommended

**Under the user's rules: the sawtooth for every peak** (an asymmetric triangular pulse ⊗ the
Gaussian ⊗ the two tails; lengths relative to σ; today's priors with W/σ ln 3 ± 1 and ρ 0.5 ± 0.3;
one set of today's limits for every peak, S310 included; no coupling), with ftol 1e−6, S310 by
rebound, and the generic start (`psaw`, `tolF6`, `rebound`).

### 8.1 Against v626, the full pipeline

| | sawtooth (recommended) | plug.md's coupled sloped plug (comparator) |
|---|---:|---:|
| parameters a window; dead parameter or swap | 29; none (ρ regular, no label to swap) | 26; none |
| χ²ᵣ: runs, standards (today's best 2.67, 2.68) | 2.73, 3.13 | 2.75, 3.15 |
| varied starts within 1 / single path > 1 above its best (runs) | 389 / 8 (today 86 / 151) | 382 / 17 |
| fragile runs (≥ 1 sd) | 4 (3) (today 17 (10)) | 9 (4) |
| synthetic bias, H₂; O₂ | −0.13 to −0.02 %; −0.09 to +0.47 % (today −0.13 to +0.06; +0.17 to +0.53 %) | −0.13 to −0.02; +0.05 to +0.41 % |
| detected at 3 sd, O₂; H₂ (today's shape) | 46 %; 67 % (today 23 %; 63 %) | 42 %; 70 % |
| pooled T: H₂; O₂ | ×1.02 [0.95, 1.15]; ×1.04 [0.97, 1.07] | ×0.74; ×0.91 |
| pooled U (H₂); standards' own T (H₂, O₂) | ×1.09; ×0.99, ×1.02 | ×0.78; ×0.88, ×0.54 |
| H₂ detected in the 18 O₂ standards (absent there) | 0 (today 1) | 0 |
| reported run areas moved ≥ 0.1, ≥ 1 sd: H₂ (of 392); O₂ (of 419) | 318, 18; 362, 25 | 357, 31; 321, 26 |
| median change, H₂; O₂ (both detected) | −0.24 sd (−0.04 %); −0.28 sd (−0.43 %) | −0.41 sd (−0.08 %); −0.19 sd (−0.33 %) |
| standards' reported O₂ moved ≥ 1 sd | 10 of 21 | 9 of 21 |
| decisions changed | 6 H₂, all borderline (below) | 7 H₂ |
| noise areas: KS rejects (of 20) | 1 | 1 |
| `CALS_filtrato` O₂ line Δslope / SE; H₂ through 0; with the O₂ standards as blanks | 0.23; 0.78; 2.27 | 0.25; 0.77; 2.21 |
| k / sd (H₂, O₂); rates by k; through the lines | 1.38, 0.97; 0.52, 0.86; 25.5, 5.87 | 1.53, 0.88; 0.49, 0.90; 25.5, 5.05 |
| χ²ᵣ of the free fits higher / lower; median | 203 / 238; −0.16 % | 256 / 185; +0.27 % |
| time: interleaved; full integration's cpu | ×0.77 (runs ×0.95); ×0.92 | ×0.54; ×0.74 |

The 6 decisions: 2026.03.02 #2 (A − T = −1 % of today's T) and 2026.11.04 #2 (−21 %) become
detected; 2026.11.12 #2 (+1 %) and #4 (+7 %) and 2026.11.16 #6 (+3 %) not detected; and
`CALS_filtrato` #21, the O₂ standard whose H₂ today's engine detects (+81 % of its own T), not
detected.

- **What it costs:** the large standards, as every sloped plug (plug.md §5.3): the 3 H₂ standards
  with ρ at its limit 0.02 (a pure sawtooth, χ²ᵣ 5.3–6.1 against 2.2–2.8) and their H₂ +0.13 to
  +0.24 %, which is all of the H₂ line's 2.3 SE with the O₂ standards as blanks; the 3 largest O₂
  standards at χ²ᵣ 20–22 against 3.4–3.9. A pulse that can lean further is what they need.
- **The raw starts** (§5) are the option to take with it if fragility matters more than the large
  standards: they cut the fragile runs to 1 and the competing minima to 21 at the same time, but move
  two of the largest O₂ standards to other minima (+1.3 and +1.4 % of O₂) and raise O₂'s pooled T to
  ×1.12.
- **Not:** the symmetric pulses and the Gaussian (biased, and the Gaussian finds H₂ in 8 of the O₂
  standards); the double exponential (a trap); the negative tail (trades with the step); the warm
  noise fits (not equivalent, §7); holding the constant (§4.1: not shared by S310 or the loaded
  standards).

### 8.2 Implementation (`gc-tcd.js`, ENGINE_ID `tcd-8`)

As plug.md §7.1, with the sawtooth for the plug:
1. **The peak model:** `pwlShape` with the sawtooth's three ramps (about 60 lines with its
   derivatives), the Gaussian factors shared as in `plugFast`. SHAPE's constants: internal `ls, lW,
   rho, lr1, lr2, w2`; priors ln 0.5 ± 0.5, ln 3 ± 1, 0.5 ± 0.3, 0 ± 0.7, ln 4 ± 0.5, 0.07 ± 0.03;
   limits 0.05–1.2 s, 0.05–8, 0.02–0.98, 0.05–3, 0.5–8, 0–0.5, the same for every peak; start σ
   0.4 s, W/σ 3, ρ 0.5 and today's tails.
2. **`fitOnce`:** ftol 1e−6 in the least-squares pass; **`fitPeaks`:** the rebound (README §5.2).
3. **`apexTime`, `windowCurves`, `peakShape`** from the new shape; a window's `p` keeps 8 slots a
   peak, so `gc-integ-model.js` is unchanged.
4. **ENGINE_ID `tcd-8`:** every result changes; each saved project is integrated again from its data
   as it opens (CLAUDE.md's rule), no old result kept, no code kept for the mixture.
5. **Tests:** the shape and its Jacobian against central differences and its area (`plugcheck.mjs`),
   W → 0 against the EMG, a synthetic sawtooth recovered on either side of ρ = ½, the nudge test on
   synthetic windows, `npm run test:update` for the golden digests.
6. **Acceptance before the push:** `run.mjs`, `thresholds.mjs`, `full.mjs`, `compare.mjs` on the
   user's data against `tcd-7`, as §8.1.

## 9. Scripts (`scripts/`)

| script | what it does |
|---|---|
| `fit-core.part.js` | `pwlShape` (the triangle, the sawtooth, the trapezoid: ramps ⊗ G ⊗ the tails), `dexpShape` (the double exponential), their kinds `ptri`, `psaw`, `ptrap`, `pdexp` with one prior set; `rawStart` and `unitTable` (`astart`: the starts from the peaks' raw shapes); `absLen` (a length held in seconds inside each peak) |
| `engine.mjs` | the options by name: `ptri`, `psaw`, `ptrap`, `pdexp`, `neg`, `notail`, `astart`, `fixTs`, `absW` |
| `constant.mjs` | §4: each length in seconds and in σ units, by peak, its dispersion, the ratios between peaks and its trends with run order and amount |
| `plugcheck.mjs` | §1: the pulses against central differences, their areas |
| `shape.mjs`, `minima.mjs`, `aic.mjs`, `thresholds.mjs`, `synth.mjs`, `bench.mjs` | as in plug.md and shape.md |

To reproduce, from `scripts/` (DATA, OUT as in README; `freeset` stands for the free fits of a model
with its seven twins and its varied starts, as plug.md §8):

```sh
node plugcheck.mjs OUT
P="one plugr,limR,flat plugr,limR ptri psaw ptrap pdexp"
for m in $P; do for t in "" recip scale nudge nudgeM nudge7 nudge7M nudge5 startsVar; do
  node run.mjs DATA OUT --free --spec=$m${t:+,$t} --save=f-${m//,/+}${t:++$t}               # and $m,astart; astart (today's)
done; for t in "" startsVar; do node run.mjs DATA OUT --free --spec=$m,neg${t:+,$t} --save=f-${m//,/+}+neg${t:++$t}; done; done
for m in one plugr,limR,flat plugr,limR ptri psaw ptrap one,neg plugr,limR,flat,neg plugr,limR,neg psaw,neg \
         plugr,limR,fixTs psaw,absW psaw,warm psaw,astart,tolF6 psaw,astart,tolF6,rebound; do
  node run.mjs DATA OUT --spec=$m --save=full-${m//,/+}; done
node shape.mjs OUT --models=one,plugr+limR+flat,plugr+limR,ptri,psaw,ptrap,pdexp --twins=recip,scale,nudge,nudgeM,nudge7,nudge7M,nudge5
node shape.mjs OUT --models=one+astart,plugr+limR+flat+astart,plugr+limR+astart,ptri+astart,psaw+astart,ptrap+astart,astart,plugr+limR+fixTs,psaw+absW --twins=recip,scale,nudge,nudgeM,nudge7,nudge7M,nudge5
node shape.mjs OUT --models=one+neg,plugr+limR+flat+neg,plugr+limR+neg,ptri+neg,psaw+neg,ptrap+neg,pdexp+neg
node minima.mjs OUT --models=one,plugr+limR+flat,plugr+limR,ptri,psaw,ptrap,pdexp,psaw+astart,psaw+absW
node constant.mjs OUT --models=one,plugr+limR+flat,plugr+limR,ptri,psaw,ptrap,pdexp
node aic.mjs OUT f-psaw f-psaw+tail1 f-psaw+notail
node thresholds.mjs OUT core full-one full-plugr+limR+flat full-plugr+limR full-ptri full-psaw full-ptrap
for m in one plugr+limR+flat plugr+limR ptri psaw ptrap psaw+neg psaw+astart; do node synth.mjs OUT --fit=$m --gens=mix,plugs,plugs+shareAllS,bg; done
node synth.mjs OUT --null --fit=psaw --gens=mix,plugs,plugs+shareAllS,bg; node synth.mjs OUT --null-report --fits=psaw
node ../../gc-analytic/scripts/compare.mjs DATA OUT full-psaw full-psaw+warm
node bench.mjs DATA OUT --specs=";one;plugr,limR,flat;plugr,limR;ptri;psaw;ptrap;psaw,astart;psaw,neg;psaw,tolF6;psaw,astart,tolF6;psaw,astart,tolF6,rebound;plugr,limR,fixTs;psaw,absW" --rounds=3
```

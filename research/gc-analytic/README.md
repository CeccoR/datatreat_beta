# GC fit: analytic derivatives of the peak's shape

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 99c4ba8, checked out apart.

**Implemented in v626** (`gc-tcd.js` `peakGrad`, `ENGINE_ID` `tcd-7`): the same doubles as
`analytic625` here (§4's 48 chromatograms, their noise fits capped at 4 a gas). Against v625 on the
user's 9 run files and `CALS_filtrato` (the unfiltered `CALS` no longer used), §2's numbers on the
runs hold as they are (C4's rates by k, their sd drawn at random: 0.057 and 0.050 sd against 0.050
and 0.049). On `CALS_filtrato` no decision changes, its lines move by 3e-5 SE at most and the
rates through them by 0.11 sd (H₂) and 0.05 (O₂). Interleaved on one thread: ×1.36 on the runs,
×1.31 on the standards (×1.39 on the whole data with three workers).

Research, not part of the app: no app file is changed. The engine studied is `gc-tcd.js` at
v624 (`ENGINE_ID` `tcd-5`, revision afb5390). v625 (8a0beea, `tcd-6`), made at the same time,
changes no result. The analytic Jacobian on v625 gives the same doubles as on v624 (§4), so
every statistical comparison here holds for v625 too.

## The question

The fit's Jacobian (`fitOnce`'s `jacobian`) takes the peak's area column, the step's, the
baseline's and the priors' analytically. The peak's 7 shape parameters (μ, ls, dm, fc, lr1, lr2,
w2) are taken by forward differences instead: h = 1e-6·max(1, |q|), backward at the upper
limit, each re-evaluating the whole peak. That is about half of the fit's time.

The user accepts results that are statistically the same, not bit-identical. Should the shape's
derivatives be analytic?

**In short:**
- **The derivatives** (§1) take a point's four EMG terms and two exponentials. Against a
  40-digit reference they are exact to 4e-11 of their column's scale (median 1e-15), on both
  erf branches, at the limits and where the terms underflow. The forward differences are off by
  2e-4–1.3e-3 in μ's column (its step is 2.9e-4 s, against σ down to 0.15 s) and by up to 3e-6
  in the others.
- **On the user's 420 run chromatograms** (§2) the criteria hold:
  - areas within 0.0017 sd at the 99th percentile;
  - the same decisions;
  - the noise-area distributions the same (KS p = 1.000 in every series), T within 0.12 of its
    bootstrap sd;
  - k and the rates by k within 0.06 of their sd;
  - convergence, restarts and χ²ᵣ unchanged.

  There are two narrow exceptions. Three run chromatograms (of 420) land in another minimum,
  their O₂ 1.1–1.3 sd away and their H₂ 0.8–0.9 sd: one better by cost, two worse. One of these
  moves its run's H₂ rate through the calibration line by 0.12 of its sd, against C4's 0.1. One
  noise fit of 499 landing elsewhere moves one series' U by 0.54 of its sd, against C3's 0.25.
  The rounding null moves no run area by more than 0.002 sd, but it too moves one series' T
  (0.40) and U (0.28) past C3's bound.
- **On the 55 standards** the criteria fail as set, and they fail as much for a pure rounding
  change of v624 (the rounding null, gc-speed's `recip`):
  - the large O₂ standards' fits are fragile: 6 standards reach another minimum, 5 better
    (by cost, or by χ²ᵣ where other points were kept) and 1 worse; the null's 5 are all
    better;
  - a standard's own threshold, the largest of 19 noise areas, moves by up to 20 times;
  - the one decision that changes, H₂ in `CALS` #27, changes identically under the null. There
    v624 itself sits in a failed minimum (χ²ᵣ 40.7; the analytic fit 3.0, the null 6.5). That
    standard alone moves the `CALS` O₂ line by 0.19 SE, and the rates through it.
- **Synthetic series** (§3, 360 chromatograms of known truth): the same decisions everywhere.
  Bias and RMSE agree within 0.02 area on blanks and 0.002 elsewhere. False detections on
  blanks are 6.3 % (H₂) and 8.3 % (O₂) for both, within the binomial CI of 5 %.
- **Speed** (§4): the analytic Jacobian alone makes v624 ×1.5–1.6 faster, nearly as much as all
  of v625's bit-identical work (×1.67). On v625 it adds ×1.26, to ×2.1 against v624. With 3
  workers, scaled from the user's own times:

  | | v624 (the user's) | v625 | v625 + analytic |
  |---|---:|---:|---:|
  | a run file | 52–69 s | 31–41 s | 25–33 s |
  | CALS | 188 s | about 112 s | about 89 s |
  | a project | 11–12 min | about 6.6–7.2 min | about 5.2–5.7 min |
- **Recommendation** (§6): implement it after v625, as its own engine id (one more one-time
  reintegration of each saved project). It gains ×1.26 on v625 at no statistical cost on the
  runs. On the standards it moves results only as far as any rounding change already does.

  The costs:
  - three run chromatograms in 420 land in another minimum at about 1 sd;
  - bit-reproducibility with v624/v625 is lost;
  - the engine departs from the scipy port in one more place.

## The criteria, set before any result was seen

"Statistically the same" is judged against the app's engine (v624, `tcd-5`; v625's results are
v624's to the bit). Each criterion is checked on the user's 476 chromatograms unless it says
otherwise. A **rounding null** stands beside it: v624 with only a rounding change, gc-speed's
`recip` (divisions by σ, √2 and τ made products by reciprocals, each double within an ulp or
two). The fits amplify any change of rounding, so the null measures how far the engine already
moves when nothing but its last bits change. A difference no larger than the null's is noise
the engine has anyway.

| # | what | passes when |
|---|---|---|
| C1 | areas (the free fit's, before the decision), per gas | the 99th percentile of \|Δarea\| / sd < 0.1, sd the fit's own (the stricter: it is about 6 times smaller than the real scatter); every \|Δarea\| / sd ≥ 1 explained (a different minimum, the better one named) |
| C2 | decisions (detected / not detected / suspicious), per gas | every change at a borderline case (the area within \|ΔA\| + \|ΔT\| of T) and no more changes than the rounding null makes (or within its Poisson 95 % bound) |
| C3 | the noise areas, per series and gas | their quantiles (5–99 %) equal within the bootstrap 95 % CI of the difference; two-sample KS p > 0.05 in every series and gas, or no more rejections than 5 % by chance; so T, U and the 5 % false detections hold: \|ΔT\| and \|ΔU\| under 0.25 of T's bootstrap sd in every series |
| C4 | k, the calibration lines, the production rates | each within 0.1 of its own uncertainty: slope and intercept within 0.1 SE; k and the rates within 0.1 of the sd the injections' scatter gives them |
| C5 | convergence, restarts, χ²ᵣ, evaluations | not worse: fits not converged and restarts no more (McNemar, 5 %); χ²ᵣ not higher (sign test, 5 %, and median change under 0.1 %) |
| C6 | synthetic chromatograms with known truth | bias and RMSE not worse (paired 95 % CIs of the differences include 0 or favour the analytic); false detections on blanks at 5 % within their binomial CI for both; detection power at low levels not lower (McNemar, 5 %) |
| C7 | the refits with gases held at 0 | the same gases refitted; their areas within C1's bound |

Where the same minimum is reached, the two Jacobians differ by the finite-difference error
(1e-7–1e-3 relative, §1) and the areas should move by far less than their sd. Where a fragile
fit lands elsewhere, the lower cost names the better minimum.

## 1. The derivatives (`scripts/analytic.mjs`, `scripts/deriv.mjs`)

### 1.1 The formulas

The unit-area peak is F = Σ c_j E_j over its four EMG terms E_j = E(t; μ_j, σ, τ_j): (μ, τ1),
(μ, τ2), (μ2, τ1), (μ2, τ2), with μ2 = μ + dm·σ and c = (1 − fc)(1 − w2), (1 − fc)w2,
fc(1 − w2), fc·w2.

For one term, with x = (t − μ)/σ, r = σ/τ and G = exp(−x²/2)/(σ√(2π)) (the Gaussian's density,
shared by both tails on one Gaussian):
- ∂E/∂μ = (E − G)/τ;
- τ ∂E/∂τ = r²(G − E) + E(r·x − 1);
- σ ∂E/∂σ + τ ∂E/∂τ = −E + (t − μ) ∂E/∂μ (scaling σ and τ together stretches the peak about μ).

Through `physical(q)` (σ = e^ls, τ1 = σe^lr1, τ2 = τ1 + σe^lr2, μ2 = μ + dm·σ), with
D = Σ c_j ∂E_j/∂μ:

| parameter | ∂F/∂q |
|---|---|
| μ | D |
| ls | (t − μ)·D − F |
| dm | σ(c2 ∂E2/∂μ + c3 ∂E3/∂μ) |
| fc | (1 − w2)(E2 − E0) + w2(E3 − E1) |
| lr1 | Σ c_j (τ1/τ_j)·τ_j ∂E_j/∂τ |
| lr2 | ((τ2 − τ1)/τ2)·(c1 τ2 ∂E1/∂τ + c3 τ2 ∂E3/∂τ) |
| w2 | (1 − fc)(E1 − E0) + fc(E3 − E2) |

**The cost of a point:**
- **Analytic:** the four terms, two exponentials (G on each Gaussian) and about 40
  operations. On v625, which keeps the terms the residuals just evaluated, no EMG term is
  evaluated in the Jacobian at all.
- **Forward differences:** 4 + 7 × 4 = 32 terms on v624; 16 on v625, which recomputes only the
  terms a step changes.

Where exp(−x²/2) underflows, G and the left-hand terms are +0 and every derivative is +0, with
no special case.

### 1.2 Their accuracy

`deriv.mjs` checks both against a high-precision reference (`reference.py`: the model in
mpmath at 40 digits, central differences with h = 1e-15, so the reference's own error is near
1e-25).
- **The grid:** the window's points (268–326 s at 0.2 s).
- **75 parameter sets:**
  - the fitted shapes of H₂, O₂ and S310;
  - each shape parameter at its lower and its upper limit (where the forward difference turns
    backward);
  - 12 random sets a peak within the limits.

The error is taken against the column's scale (its largest |∂F/∂q| over the window, which is
what the solver sees), and point by point where the reference is at least 1e-6 of that scale.

| parameter | analytic: column, median / max | analytic: pointwise, max | forward: column, median / max | forward: pointwise, max |
|---|---:|---:|---:|---:|
| μ | 6.6e-16 / 1.4e-13 | 2.4e-12 | **2.3e-4 / 1.3e-3** | 3.1e-2 |
| ls | 4.1e-16 / 1.1e-13 | 4.7e-12 | 5.0e-7 / 2.9e-6 | 1.5e-3 |
| dm | 6.7e-15 / 2.3e-13 | 7.4e-12 | 4.2e-7 / 2.4e-6 | 2.1e-3 |
| fc | 1.1e-14 / 4.2e-11 | 6.4e-11 | 8.8e-11 / 3.9e-7 | 2.1e-6 |
| lr1 | 1.7e-15 / 3.4e-12 | 3.3e-10 | 3.2e-7 / 1.5e-6 | 3.7e-4 |
| lr2 | 3.4e-16 / 8.5e-14 | 8.5e-12 | 2.4e-7 / 7.8e-7 | 3.2e-3 |
| w2 | 4.5e-16 / 1.0e-13 | 4.2e-12 | 1.4e-10 / 1.7e-9 | 1.6e-8 |

| where the points lie | analytic: column, max | forward: column, max |
|---|---:|---:|
| every term on Cody's erfcx branch (z ≥ 0) | 4.2e-11 | 1.3e-3 |
| every term on erfc's (z < 0) | 1.3e-12 | 6.3e-4 |
| the two mixed | 3.7e-11 | 1.2e-3 |
| every term underflowing (32 549 point-columns) | exactly 0, as the reference (below 1e-300) | exactly 0 |
| a shape parameter at its lower limit | 3.4e-12 | 1.3e-3 |
| at its upper limit | 3.9e-14 | 7.0e-4 |

- **The model itself.** F against the reference is within 4.5e-14 of its scale (Cody's
  erfc/erfcx), so the analytic derivatives are as exact as the model they differentiate.
- **No value is non-finite.**
- **Columns next to nothing.** 39 columns are under 1e-6 of the peak's own scale: dm or fc
  where the second Gaussian has no weight or no shift, lr2 where w2 is at 0. Against the peak's
  scale, the analytic error there is 1.8e-23 and the forward differences' 2.1e-10.

## 2. The user's data (`scripts/run.mjs`, `scripts/compare.mjs`)

The user's 11 files (9 runs, `CALS` with 34 standards, `CALS_filtrato` with 21; 476
chromatograms) were integrated three times as the app integrates them, each file's plan as
`planOf` makes it, on the app's pool:
- v624;
- v624 with the analytic Jacobian (`afb5390:analytic`);
- the rounding null (`afb5390:recip`).

The comparison is paired, chromatogram by chromatogram. `CALS_filtrato`'s 21 standards hold the
same H₂/O₂ windows as 21 of `CALS`'s 34, so their free fits are their twins'. Their chromatograms
are longer, so their noise fits are not. The standards thus count 55 results for 34 distinct
windows. Only aggregates, file and injection names are quoted here.

### C1: the free fits' areas, |Δarea| / the fit's sd

| engine | gas, chromatograms | median | 99th percentile | max | ≥ 0.1 sd | ≥ 1 sd | the sd itself, \|Δsd\|/sd: 99th percentile |
|---|---|---:|---:|---:|---:|---:|---:|
| analytic | H₂, all 474 | 4.2e-5 | **0.71** | 10.9 | 15 | 1 | 0.03 |
| analytic | H₂, runs 420 | 3.4e-5 | 0.0017 | 0.92 | 3 | 0 | 4.3e-4 |
| analytic | H₂, standards 54 | 2.7e-4 | 5.6 | 10.9 | 12 | 1 | 0.53 |
| analytic | O₂, all 474 | 5.6e-5 | **3.6** | 30.9 | 18 | 13 | 0.28 |
| analytic | O₂, runs 420 | 3.7e-5 | 0.0017 | 1.32 | 3 | 3 | 4.0e-4 |
| analytic | O₂, standards 54 | 4.4e-4 | 23.7 | 30.9 | 15 | 10 | 0.92 |
| null | H₂, all 474 | 1.5e-8 | **0.42** | 6.5 | 7 | 3 | 0.03 |
| null | H₂, runs 420 | 1.2e-8 | 2.6e-4 | 9.8e-4 | 0 | 0 | 2.8e-5 |
| null | H₂, standards 54 | 7.9e-7 | 6.5 | 6.5 | 7 | 3 | 0.33 |
| null | O₂, all 474 | 1.1e-8 | **1.5** | 31.8 | 10 | 6 | 0.10 |
| null | O₂, runs 420 | 9.3e-9 | 8.7e-4 | 0.002 | 0 | 0 | 1.4e-4 |
| null | O₂, standards 54 | 2.6e-6 | 18.9 | 31.8 | 10 | 6 | 0.44 |

(Two chromatograms end before the window: no area in either engine.)

**The areas 1 sd or more away (different minima)**, distinct chromatograms; cost is the least
squares' (data and priors), comparable where both fits kept the same points:

| file | injection | gas | \|Δ\|/sd | Δ/area | χ²ᵣ v624 → analytic | cost analytic − v624 | lower cost |
|---|---:|---|---:|---:|---:|---:|---|
| 2026.11.04_Pt@STO_150_15mg… | 23 | O₂ | 1.1 | +1.7 % | 2.73 → 2.65 | −8.8 | analytic |
| 2026.11.12_Pt@STO_150_5mg… | 44 | O₂ | 1.3 | −2.8 % | 2.14 → 2.25 | +13.5 | v624 |
| 2026.11.16_Pt@STO_150_1mg… | 19 | O₂ | 1.1 | −0.9 % | 2.54 → 2.68 | +17.9 | v624 |
| CALS (= CALS_filtrato #8) | 13 | O₂ | 17.4 | +1.8 % | 2.41 → 3.59 | +181 | v624 |
| CALS (= CALS_filtrato #10) | 16 | O₂ | 1.5 | −0.1 % | 3.71 → 2.68 | −148 | analytic |
| CALS (= CALS_filtrato #12) | 18 | O₂ | 2.8 | −0.1 % | 3.85 → 2.56 | −185 | analytic |
| CALS | 19 | H₂, O₂ | 10.9, 3.2 | −127 %, +0.1 % | 3.60 → 3.49 | other points (the restart won) | χ²ᵣ: analytic |
| CALS (= CALS_filtrato #15) | 24 | O₂ | 4.7 | −0.1 % | 3.13 → 2.62 | −66 | analytic |
| CALS | 27 | O₂ | 30.9 | −0.2 % | **40.7** → 3.00 | other points | χ²ᵣ: analytic |

- **The analytic fit is better in 6** of these 9 (4 by cost, 2 by χ²ᵣ with other points kept) and
  worse in 3.
- **The rounding null's** different minima are 5: `CALS` #16, #22, #27, #28, #31. It is better in
  4 by cost, and in `CALS` #27 by χ²ᵣ (40.7 → 6.5).
- **Every one is a fit already fragile in v624.** Most are large O₂ standards, whose areas move
  by 0.1–1.8 % but by many of their small sd. `CALS` #27 is v624's own failed fit.

### C2: the decisions

| engine | H₂ detected (v624) | changed | O₂ detected (v624) | changed |
|---|---:|---|---:|---:|
| analytic | 402 of 474 | 1: `CALS` #27, detected → not detected (8 % above T in v624) | 473 of 474 | 0 |
| null | 402 of 474 | the same 1 | 473 of 474 | 0 |

The change is borderline and the null makes the same one.

### C3: the noise areas

Each of the 22 (file, gas) pairs of noise areas, paired by their pieces of data (the same
starts in both engines):

| | the 9 run files (499 noise areas a gas) | the standards (19 a standard) |
|---|---|---|
| noise areas moved (> 1e-6 s): analytic / null | 86–97 % / 4–41 % | 82–97 % / 42–60 % |
| the largest move, in units of the noise areas' RMS: analytic / null | 0.14–5.2 / up to 4.3 | 4.1–5.5 / 3.7–34 |
| KS two-sample p, smallest: analytic / null | 1.000 / 1.000 | 0.74 / 0.97 |
| quantiles 5–99 %, largest \|Δq\| / bootstrap sd(q): analytic / null | 0.73 / 0.67 | **2.74** (`CALS` O₂) / 1.58 |
| T, \|ΔT\| / bootstrap sd(T): analytic / null | 0.12 / **0.40** | **91** / **82** |
| T moved by more than 1 %: analytic / null | 0 of 18 / 1 of 18 | 5–14 standards a gas / 4–9 |
| U, \|ΔU\| / bootstrap sd(U): analytic / null | **0.54** (2026.11.16, O₂; the rest ≤ 0.13) / **0.28** | **131** / **135** |

- **How it was judged.** "Within the bootstrap 95 % CI" was taken as |Δq| < 1.96 bootstrap sd
  of the quantile, v624's noise areas resampled. A paired CI of the difference is nearly zero
  wide, since most pairs move by under 1e-6 of their RMS, and would flag the smallest shift. U
  is set against its own bootstrap sd.
- **No KS test rejects** (0 of 22, for both).
- **In the run files** the pooled threshold T moves by at most 0.9 % of itself (0.12 of its
  bootstrap sd). U moves by 0.54 sd in one series, where one noise fit of 499 lands elsewhere
  and moves the noise areas' RMS. The null has one series of each, T 0.40 and U 0.28.
- **A standard's own threshold** is its largest noise area of 19. Under the large O₂ peaks the
  noise fits are as fragile as the free fits, so one noise fit landing elsewhere moves T by up
  to 20 times, for both. In `CALS` #27 the analytic fit's background (the free fit less O₂) is
  another one, since v624's free fit failed there, so every one of its noise fits moves.

### C4: the calibration lines, k and the Production Rate

The standards are aligned to their table as gc-negpeaks did (`downstream.mjs`), with v624's
areas for both engines. Each line's slope and intercept are taken with their ordinary
least-squares SE. k, the rates over 0–24 h and the production go through the decided areas.
Their sd comes from the injections' scatter: each area is drawn again 100 times with its own
uncertainty (the larger of its fit's sd and its series' noise-area RMS).

| | analytic | null |
|---|---:|---:|
| `CALS`: O₂ line, Δslope / SE, Δintercept / SE | **0.188**, 0.062 | **0.188**, 0.062 |
| `CALS`: H₂ through 0, Δslope / SE | 1.1e-5 | 1.3e-9 |
| `CALS`: H₂ with the O₂ standards as blanks, Δslope, Δintercept / SE | 0.049, **0.161** | 0.049, **0.161** |
| `CALS_filtrato`: every line, largest Δ / SE | 3.0e-5 | 8.5e-7 |
| k (9 run files), largest \|Δk\| / sd: H₂, O₂ | 1.6e-5, 0.017 | 4.4e-6, 6.6e-5 |
| rates by k, largest \|Δ\| / sd: H₂, O₂ | 0.050, 0.049 | 3.5e-5, 1.2e-4 |
| rates and production through `CALS`'s lines: H₂, O₂ | 0.12, **4.3** | 1.1e-4, **4.4** |

- **Every line's change past 0.1 is `CALS` #27's.** With H₂ found not detected there (C2), the
  standard is shown as its refit with H₂ held at 0 (v624's rule), so its O₂ area is the
  refit's. That refit is the same in both engines, hence the same line in both.
- **The H₂ rates through the line, 0.12 sd,** are 2026.11.12 #44's other minimum (C1: H₂ 0.92
  sd, O₂ 1.3 sd, v624's cost the lower). One injection of a run's ~50 moving by 0.9 of its sd
  moves the rate by about 1/√50 of that. The rate by k moves less (0.05), since k follows the
  areas.
- **The rates through `CALS`'s O₂ line** follow the line. 0.19 SE of slope is 4.3 sd of the
  injections' scatter, since a run's many injections pin the rate far closer than one line's
  calibration does.
- **Through `CALS_filtrato`'s lines**, which do not hold #27, nothing moves.

### C5: convergence, restarts, χ²ᵣ, evaluations (the free fits)

| | v624 | analytic | null |
|---|---:|---:|---:|
| not converged | 0 | 0 | 0 |
| restarted (McNemar p against v624) | 54 | 52 (0.73) | 52 (0.69) |
| the restart won | 34 | 41 | 32 |
| χ²ᵣ higher / lower than v624 (sign test p) | | 240 / 233 (0.78) | 67 / 58 (0.47) |
| χ²ᵣ, median change | | +5.6e-7 % | +1.4e-10 % |
| χ²ᵣ > 4 | 26 | 26 | 26 |
| evaluations against v624: median, total | | 1.000, +5.9 % | 1.000, +9.0 % |

The total's +5.9 % comes from a few fragile standards (`CALS` #27: 109 → 394 evaluations). The
median fit takes as many evaluations either way.

### C7: the refits with gases held at 0

| | analytic | null |
|---|---:|---:|
| refits (v624: 276) | 277 (`CALS` #27's H₂) | 277 |
| the same gases refitted | 474 of 476 chromatograms | 475 of 476 |
| not converged | 0 | 0 |
| the other gas's area, \|Δ\| / sd: 99th percentile, max | 0.0056, 0.01 | 0.0017, 0.002 |

## 3. Synthetic chromatograms (`scripts/synth.mjs`)

**The set-up** (no user data):
- **12 series of 30 chromatograms**, each integrated as the app integrates a run file (its noise
  plan: 499 noise fits a series).
- **A chromatogram:** 0–600 s at 0.2 s, with:
  - a sloping baseline;
  - the window's peaks from the engine's own model: each series its own shapes
    (gc-negpeaks `runTruth`, H₂ with the runs' shoulder), each injection its own drift, S310
    and step;
  - neighbours at 150, 265 and 334 s;
  - noise at the user's level: sd 2.7, smoothed as the detector smooths it (lag correlations
    0.79, 0.37, 0.08; the user's clean stretches give 2.7, 0.80, 0.40, 0.08).
- **A series:** 12 blanks (H₂ and O₂ at 0), 12 small (each gas at 5–30 area: 10, 15 and 20 three
  times, 5 and 30 once or twice), 3 large (H₂ 3000, O₂ 1000), 3 with a stronger H₂ shoulder
  (H₂ 300, 1000, 3000; fc 0.35, dm 1.5).
- **The thresholds:** the series' H₂ threshold is 11.3 area (median; the user's runs: about 14).

| | v624 | analytic |
|---|---:|---:|
| false detections on 144 blanks: H₂ | 6.3 % [3.3, 11.5] | 6.3 % [3.3, 11.5] |
| O₂ | 8.3 % [4.8, 14.0] | 8.3 % [4.8, 14.0] |
| detected at H₂ 5 / 10 / 15 / 20 / 30 area | 17 / 36 / 83 / 100 / 100 % | the same |
| at O₂ 5 / 10 / 15 / 20 / 30 area | 8 / 47 / 69 / 97 / 100 % | the same |
| decisions that differ (McNemar's discordant pairs) | | 0 of 720 |

**Bias and RMSE against the truth**, paired, with bootstrap 95 % CIs of the difference, for the
free fit's area and the value reported (the area where detected, else 0), by gas, case and
level (18 groups, 54 comparisons):
- **On blanks:** Δbias +0.02 [−0.003, 0.07] (H₂) and −0.02 [−0.15, 0.07] (O₂); ΔRMSE 0.001
  and 0.02 area, against an RMSE of 7.6 and 8.8.
- **Elsewhere:** every |Δ| is under 0.002 area, against RMSEs of 4.5–17.
- **CIs that exclude 0:**
  - 2 on the worse side: O₂ large, RMSE +3.5e-4; O₂ beside the shoulder, bias +3.1e-4;
  - 4 on the better side.

  At 95 % about 1.35 a side are expected by chance.
- **Different minima:** 3 of 720 fits move by ≥ 1 sd. In H₂ (1) the analytic's area is the
  closer to the truth and its cost the higher; in O₂ (2) its cost is the lower and its areas the
  farther.
- **Convergence and thresholds:** no fit fails to converge. Restarts are 85 and 85. The
  thresholds move by at most 0.56 area.

## 4. Speed (`scripts/bench.mjs`)

**How it was timed.** `bench.mjs` times the engines on one thread, interleaved: each round runs
every engine once, in an order rotated from round to round. A round's ratio is the reference's
time over the engine's, and the median over the rounds is kept, with its range. Each
chromatogram's plan is capped at 4 noise fits a gas (gc-speed's bench: the mix of free fits,
noise fits and refits stays a real integration's). Each engine's results are also compared bit
for bit with those of the engines before it. The machine was shared with another agent's work,
so only the ratios count.

**The samples:**
- **The run files:** 3 chromatograms of each of the 9 (27), 5 rounds.
- **The standards:** all 21 of `CALS_filtrato`, 3 rounds. A standard's time hangs on its few
  fragile fits: a first sample of 4 standards had one take 72 % more evaluations under the
  analytic Jacobian, which made it look slower there (×0.86). So a whole file of standards is
  timed.

**The engines:**
- v624, and v624 with the analytic Jacobian (`analytic`);
- v625 as it landed (8a0beea), and v625 with the analytic Jacobian (`analytic625`), which takes
  the four terms v625 keeps from the residuals and works out no EMG term in the Jacobian;
- gc-speed's six bit-identical variants with the analytic Jacobian (`analyticTerms`), the
  stand-in used before v625 landed.

| engine | run files: × [range] | standards: × [range] | evaluations of the free fits and refits (runs; standards) | the same doubles as |
|---|---:|---:|---:|---|
| v624 | 1 | 1 | 2587; 5961 | |
| v624 + analytic | ×1.59 [1.59, 1.69] | ×1.51 [1.50, 1.56] | 2533; 7089 | |
| v625 | ×1.67 [1.63, 1.78] | ×1.67 [1.67, 1.69] | 2587; 5961 | v624 |
| **v625 + analytic** | **×2.10** [1.90, 2.13] | **×2.11** [1.99, 2.17] | 2533; 7089 | v624 + analytic |
| the stand-in + analytic | ×2.27 [2.06, 2.30] | ×2.05 [2.04, 2.06] | 2533; 7089 | v624 + analytic |
| the analytic Jacobian's own gain on v625 | **×1.26** | **×1.26** | −2 %; +19 % | |

- **The same doubles.** The analytic Jacobian gives the same doubles on v624, on v625 and on the
  stand-in: every chromatogram of both samples (48), and, in a one-off check, 4 of 4 with their
  whole plans. So §2–§3 hold for v625 + analytic exactly.
- **An earlier session** (the stand-in only, otherwise the same samples) gave ×1.33–1.39 for the
  analytic Jacobian's own gain, and ×1.62–1.67 for it on v624. Between sessions the ratios move
  by about ±7 %; the table above is one session with every engine.
- **Where the gain comes from.** The Jacobian's peak model was 48 % of a fit on v624 and 30 % on
  v625 (gc-speed §2.2, §5). Analytic, it costs two exponentials and some 40 operations a point,
  next to nothing.
- **The standards' fragile fits take more evaluations under any change:** +19 % here for the
  free fits and refits. On the full data, a file at a time, it is +0–21 % for the analytic
  Jacobian and +0–21 % for the rounding null alike. The cheaper evaluations absorb it.

**Expected times**, 3 workers, the user's own v624 times divided by these ratios:

| | v624 (the user's) | v625 (×1.67) | v625 + analytic (×2.10 runs, ×2.11 standards) |
|---|---:|---:|---:|
| a run file | 52–69 s | 31–41 s | **25–33 s** |
| CALS | 188 s | about 112 s | **about 89 s** |
| a project | 11–12 min | about 6.6–7.2 min | **about 5.2–5.7 min** |

A 4th worker (gc-speed §5: ×1.19 here, the least certain number on the user's machine) would
take a project to about 4.4–4.8 min.

## 5. Implementation plan

**The code** (in `gc-tcd.js`, on v625, 8a0beea; the prototype is `analytic625`):
- **`peakGrad`** beside `peakInto`: about 25 lines with its comment. It reads the four term
  arrays v625 already keeps (`termsOf`), those the residuals were just worked out with, so it
  works out no EMG of its own.
- **`peakJacobian`:** its 13 lines become 6. `peakInto` at q gives the area's column (the terms
  are already held), then `peakGrad` gives the shape's. The forward differences go, with their
  step rule and the `hi` and `moved` arguments, and so do `peakInto`'s `ref` argument and
  `term`'s `ref` branch, which only the differences used.
- **About +25 −15 lines in all.**
- **The header's "where it departs from scipy/numpy"** gains the analytic Jacobian. v2.1's
  `_fit` hands scipy a block Jacobian whose shape columns are these forward differences. The
  agreement it quotes with v2.1 (areas within 5.5e-6 and 2.5e-5 relative on 411 chromatograms)
  then holds only at about the level measured here: 0.0017 sd at the 99th percentile on the
  runs, the standards' fragile fits apart.

**The engine's id.** A new `ENGINE_ID` (`tcd-7`: v625 took `tcd-6`), and
`npm run test:update` for `tests/golden/tcdengine.json`. It is also needed for any
`tests/golden/integmodel.json` digest that holds an integrated area: check that its diff holds
only areas' last digits. Every saved project is then integrated again once, as it opens: a
second reintegration, after v625's.

**Tests to add** (`tests/gctcd-engine.test.mjs`, synthetic only):
- **`peakGrad`** against central differences in double, Richardson-extrapolated (about 1e-10),
  at the fitted shapes, each shape parameter at its limits, with points past the underflow and
  on both erf branches:
  - every column within 1e-8 of its scale;
  - the underflowing points exactly 0;
  - F equal to `peakShape`'s, A = 1.
- **A window's Jacobian** against forward differences of `windowModel` at the start vector,
  column by column (the block's order), within 1e-5.
- **The existing engine tests, rerun on the patched engine** (`tests/gctcd-engine.test.mjs`,
  its engine import redirected): 12 of 15 pass as they are. The 3 that fail are:
  - the id's hash, by design;
  - the two pool tests, only because there the workers still ran the app's engine. They pass
    once worker and page import the same file.

**The acceptance check.** gc-speed's bit-for-bit check (`run.mjs --against`) no longer applies.
Before the push, run this study's `compare.mjs` against v625 on the user's data, then
`synth.mjs`, and judge them by C1–C7.

**Risks:**
- **Results move.** On the runs, about 1 chromatogram in 140 lands in another minimum at
  about 1 sd: here 1 better and 2 worse by cost. On the standards, the large O₂ fits move as
  any change of rounding moves them.
- **Reproducibility.** A result is no longer the same to the bit as v624's or v625's, nor as
  v2.1's within the quoted 1e-5.
- **Maintenance.** Any change to the peak model needs its derivatives changed too; the forward
  differences followed it for free. The `peakGrad` test catches a mismatch.
- **Correctness:** low risk. The derivatives are exact to 4e-11 of their scale on every branch
  and at every limit, with nothing non-finite.

## 6. Verdict and recommendation

| criterion | analytic | the rounding null | verdict |
|---|---|---|---|
| C1 areas | all 474: 99th percentile 0.71 sd (H₂), 3.6 (O₂). Runs 0.0017, 0.0017. Every ≥ 1 sd explained: 9 chromatograms, 6 better, 3 worse | 0.42, 1.5; runs 0.0003, 0.0009 | **fails as set, on the standards only**, as the null; passes on the runs 60 times over |
| C2 decisions | 1 change (`CALS` #27 H₂, borderline) | the same 1 | **passes** |
| C3 noise areas | KS: 0 of 22 reject. Runs: quantiles ≤ 0.73 sd, T ≤ 0.12 sd, U ≤ 0.13 sd but one series 0.54. Standards: T up to 91 sd | KS 0 of 22. Runs: T 0.40 and U 0.28 in one series. Standards: T up to 82 sd | **passes on the runs but one U; fails on the standards**, as the null |
| C4 k, lines, production | k, rates by k ≤ 0.06 sd. `CALS_filtrato` lines ≤ 3e-5 SE. `CALS` O₂ line 0.19 SE and the O₂ rates through it 4.3 sd (`CALS` #27). H₂ rates through the lines 0.12 sd (2026.11.12 #44) | the same `CALS` changes; H₂ rates 1e-4 | **fails as set**: `CALS` #27's change is the null's too; one narrow failure (0.12 against 0.1) is the analytic's own |
| C5 convergence, restarts, χ²ᵣ | none unconverged; restarts 52 against 54; χ²ᵣ up/down 240/233 (p 0.78), median +6e-7 % | likewise | **passes** |
| C6 synthetic | the same decisions (0 of 720 differ); bias and RMSE within 0.02 area (2 of 54 CIs on the worse side by ≤ 4e-4 area, chance's rate) | | **passes** |
| C7 refits | the same gases refitted, areas ≤ 0.01 sd | | **passes** |

**Are the results statistically the same?**
- **On the run files: yes**, by every criterion but one narrow C4 case.
  - Areas move by a few 1e-5 sd in median and 0.0017 sd at the 99th percentile. Decisions,
    thresholds and noise-area distributions are the same.
  - 3 of 420 chromatograms reach another minimum about 1 sd away, as a fit started on a
    slightly different path sometimes does.
  - The rounding null moves none that far on the runs. Here the analytic Jacobian is a larger
    perturbation than a rounding change, though still small.
- **On the standards: no, as set**, and neither is v624 with a rounding change. Their large O₂
  fits and their 19-noise-fit thresholds are fragile in v624 itself.
  - `CALS` #27, the one decision change, the `CALS` line shifts and the rates through them come
    from a fit v624 fails (χ²ᵣ 40.7). Both perturbations escape it.
  - Where the analytic and v624 reach different minima on the standards, the analytic is the
    better 5 times in 6.

**Recommendation: adopt it, after v625, as its own step.**
- **Speed:** ×1.26 on v625 (×2.1 against v624). A project goes from about 7 to about 5.5
  minutes.
- **The Jacobian becomes exact:** μ's column was off by up to 1e-3.
- **Results stay statistically the same wherever the engine itself is stable.**
- **The price:**
  - one more one-time reintegration (a project at the new speed, so about 5.5 minutes);
  - about 1 run chromatogram in 140 moved by about 1 sd;
  - another departure from the scipy/v2.1 port.

**What it does not fix.** The standards' fragile fits are not fixed by this, nor by any
Jacobian. Their thresholds (the largest of 19 noise areas, under a free fit that can fail) move
by orders of magnitude under the smallest change. That is worth its own study: for example,
more noise fits a standard, a robust threshold, or the fixed calibration shape of
gc-negpeaks round 4.

## 7. Scripts (`scripts/`)

Every script that reads the user's data takes its folder as an argument, writes outside the
repository, and prints only aggregates, file and injection names.

| script | what it does |
|---|---|
| `analytic.mjs` | the analytic Jacobian as edits to `gc-tcd.js`'s text: `analytic` on v624, `analytic625` on v625, `analyticTerms` on gc-speed's `terms` (v625's stand-in) |
| `engines.mjs` | an engine from a revision's `gc-tcd.js` (or the working tree's) with gc-speed's and this study's variants applied |
| `reference.py` | the 40-digit reference of the peak's derivatives (mpmath) |
| `deriv.mjs` | §1.2: the analytic derivatives and the forward differences against the reference |
| `run.mjs` | the user's files integrated as the app does, by any engine (`--engine=REV:variants`) |
| `compare.mjs` | §2: two or three runs against the criteria C1–C5, C7 |
| `synth.mjs` | §3: the synthetic series run by an engine, then two runs against the truth (C6) |
| `bench.mjs` | §4: engines timed interleaved on one thread |

To reproduce, from `scripts/` (DATA: the data folder, OUT: a folder outside the repository;
`reference.py` needs mpmath):

```sh
PYTHONPATH=<mpmath> node deriv.mjs OUT
node run.mjs DATA OUT --save=v624 --engine=afb5390:
node run.mjs DATA OUT --save=analytic --engine=afb5390:analytic
node run.mjs DATA OUT --save=recip --engine=afb5390:recip
node compare.mjs DATA OUT v624 analytic recip
node synth.mjs OUT --save=v624 --engine=afb5390:
node synth.mjs OUT --save=analytic --engine=afb5390:analytic
node synth.mjs OUT --report=v624,analytic
node bench.mjs DATA OUT --engines="afb5390:;afb5390:analytic;afb5390:terms,hoist,erf,underflow,svd,qr8,analyticTerms;8a0beea:;8a0beea:analytic625" "--files=^(?!CALS)" --per=3 --rounds=5
node bench.mjs DATA OUT --engines="(the same five)" --files=CALS_filtrato --per=21 --rounds=3
```

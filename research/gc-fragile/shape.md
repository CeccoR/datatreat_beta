# GC fit: which peak-shape model has no trap

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626 (`tcd-7`).
The models below are options of the harness of [README.md](README.md) (`scripts/fit-core.part.js`,
`scripts/engine.mjs`), fitted per chromatogram by the engine's own two passes, so the free fits,
the noise fits and the refits all take them the same way. The data are the user's 9 run files (420
chromatograms; carrier and runs all argon) and `CALS_filtrato` (21 standards). Only aggregates,
counts, timings and file or injection names are quoted.

The question, after [constraints.md](constraints.md): the fragile fits are not a solver problem
but the shape's. Which peak-shape model, still free and fitted per chromatogram, has no trap, fits
as well, and gives the same or better areas at about today's time?

**In short:**
- **Today's model is not identifiable.**
  - Its shape is two equal Gaussians, the second at μ + dm·σ with weight fc, with two exponential
    tails. At fc → 0, dm has no gradient; at dm → 0, fc has none.
  - The second Gaussian can be put on either side (a swap), and fc's prior sits on its bound.
  - JᵀJ's condition number is 3e6 in median and 8e9 at the 90th percentile.
  - Five varied starts reach the same minimum in 51 of 420 runs and in none of the 21 standards.
- **O₂'s "left component" is not a second species.** It is no argon (the carrier is argon), and
  it is not anything else that elutes there:
  - at the best known minima O₂ has a second Gaussian in 269 of 420 runs, on the left in 135 and
    on the right in 134, at the same distance (1.5σ, 0.6 s) and holding a constant share (25 %);
  - it follows nothing but O₂ itself (not H₂, S310, the series or the place in it);
  - consecutive injections keep its side in 49 % of the pairs, as by chance;
  - by AIC and BIC, adjusted for the noise's correlation, a single Gaussian is preferred for O₂ in
    338 and 372 of the 420 runs, and for S310 in 361.

  It is mostly the shape's spare freedom fitting the correlated noise, on a side chosen at random:
  the trap itself. H₂'s right shoulder and the large O₂ standards' asymmetric tops are real.
- **The models measured** (§2), each free per peak, with analytic derivatives checked against
  central differences to ≤ 1.5e-8:
  - one Gaussian with the tails;
  - a bi-Gaussian core (σ left, σ right) with the tails;
  - three Gaussians at ±1.5σ with signed linear weights;
  - the user's injection plug (rectangle ⊗ Gaussian ⊗ tails), with T and τ free per peak or
    shared by the peaks;
  - **the plug with a sloped top** (the pulse (1 + 2κs/T)/T: κ = 0 a rectangle).
- **The sloped plug is the only one that fits as well.**
  - χ²ᵣ 2.71 against 2.66 at today's best known minima (runs), 2.75 against 2.62 (standards); AIC
    prefers it in 184 of 420 runs.
  - The asymmetry is the continuous κ, regular at 0 (∂F/∂κ is odd about μ and never 0), so no
    parameter dies.
  - Varied starts reach the same minimum in 230 runs (318 within 1 in cost), against 51 (86).
  - 8 runs and 4 standards are fragile, against 17 and 8.
  - The minimum is not unique everywhere: about 100 runs and the large O₂ standards keep competing
    minima.
  - Its O₂ areas are 0.76 % (0.53 sd) below today's best in median. On synthetic data from
    four shapes (today's, bi-Gaussian, rectangle, sloped plug), it is unbiased as today's model
    is (within ±0.5 %).
  - It costs ×1.69 the engine's time (interleaved): ×1.52 on the run files, ×2.07 on the
    standards.
- **The simpler models have unique minima but fit worse.** One Gaussian, the bi-Gaussian core and
  the shared plug reach the same minimum from every start in 350–402 runs, with 2–7 fragile runs.
  - Their χ²ᵣ is 3.2–4.0 in the runs and 5.6–7 in the standards (170 with one tail and a shared
    T), against 2.66 and 2.62.
  - By AIC they are preferred in about half the runs (219–236 of 420), which have no feature the
    second Gaussian is needed for. In the standards they are preferred in 3–9 of 21.
  - On synthetic data from today's shape they bias O₂ by +1 % (bi-Gaussian), +1.6 % (one
    Gaussian), +4 % (the shared rectangle).
- **The plug's physical reading holds only in part.**
  - Fitted free, T is not the same for H₂ and O₂: O₂/H₂ 0.66 [0.28, 0.82] within a chromatogram.
    Across injections its CV is 0.25 (H₂) and 0.49 (O₂).
  - σ falls with the retention time: H₂ 0.57 s, O₂ 0.42 s, S310 0.19 s. H₂'s fast diffusion
    broadens it more, against σ ∝ t_R.
  - H₂'s pulse leans to the front (κ −0.78, at the limit −1 in a quarter of the runs); O₂'s and
    S310's are level (κ 0.01, 0.00).
  - Shared by the three peaks (T, κ and the tails, 19 parameters instead of 29), the plug fits
    worse in χ²ᵣ: 3.22 against 2.71 (runs), 3.80 against 2.75 (standards).
  - Counting the 10 parameters it saves, it is preferred per chromatogram in 249 runs by AIC and
    337 by BIC (of 420), and in 10 and 12 of the 21 standards.
  - It is unique in 373 runs, with 5 fragile, and it is faster (×0.76).
  - But its O₂ areas are biased by +3 to +5 % on synthetic data from every shape, its own family
    included: one pulse for all the peaks forces H₂'s front-leaning shape onto O₂. It cannot be
    the reported fit.
- **Recommended:**
  - No model change yet. Today's shape stays the reported one, with S310 by rebound.
  - If the fragility must go now, `escW0` from constraints.md (×1.12).
  - The sloped plug is the structural candidate. It needs two things more before it can replace
    today's shape: its noise fits, whose free pulse raises the thresholds, and its time.

## 1. Today's model, and why it traps

Today's shape and the trap's geometry are in constraints.md §2: the single-Gaussian shapes form
the union of two lines (fc = 0, any dm; dm = 0, any fc), on which the side of a second Gaussian is
invisible to first order. In every chart of the same family, the admissible mixtures form a cusp
whose point is the single Gaussian. A reparametrization cannot make the collapse a regular point
(constraints.md §2); only a different family can.

How the trap shows on the data (`scripts/shape.mjs`, today's model's own runs):
- **Varied starts** (the robust pass's solution, the generic start, slot 3 at −0.7 and +0.7,
  another tail): all five reach the same minimum (within 0.01) in 51 of 420 runs and within 1 in
  86. The median spread is 2.25 in the runs and 369 in the standards.
- **The engine's single path** ends more than 1 above the best known minimum in 174 runs (of 420)
  and 11 standards (of 21).
- **JᵀJ** (x_scale'd, at the fit): condition number 3.1e6 in median, 8.1e9 at the 90th percentile
  (runs); 2.0e9 and 1.3e10 (standards).

## 2. The models (`fit-core.part.js`: `model`, `fix`, `share`)

Every model keeps the window's baseline, the step and the engine's two passes. A peak's internal
vector keeps eight slots (A, μ, then six shape slots); a model's unused slots are held and left
out of the problem, with their prior rows. The models:

| model | the peak's shape | shape parameters a peak | trap at the single shape? |
|---|---|---:|---|
| today's (`mix`) | (1 − fc)·EMG₂(μ) + fc·EMG₂(μ + dm·σ) | 6 | yes: dm at fc = 0, fc at dm = 0 |
| `one` | EMG₂(μ): one Gaussian ⊗ the two tails (fc, dm held at 0) | 4 | none: no second component |
| `oneTail` | one Gaussian ⊗ one tail | 2 | none |
| `bg` | a split Gaussian (σL before μ, σR after, la = ln(σR/σL)) ⊗ the two tails | 5 | none: la = 0 is regular |
| `tri` | (1 − f1 − f2)·EMG₂(μ) + f1·EMG₂(μ − 1.5σ) + f2·EMG₂(μ + 1.5σ), f1, f2 signed | 6 | none in f1, f2, which are linear |
| `plug` | a rectangle of width T ⊗ a Gaussian ⊗ the two tails (lengths in seconds) | 5 | T enters as T² (even): weak near T = 0 |
| `plugs` | the same pulse with a sloped top, (1 + 2κs/T)/T on \|s\| ≤ T/2, κ ∈ [−1, 1] | 6 | none: κ = 0 is regular |
| `plug` + `shareAll` | the plug, T and the tails one for all peaks of the window | 2 + 4 shared | as `plug` |
| `plugs` + `shareAllS` | the sloped plug, T, κ and the tails one for all peaks | 2 + 5 shared | as `plugs` |
| `plug1` + `shareT1` | the plug with one tail, T and τ shared | 2 + 2 shared | as `plug` |

The closed forms, with E the engine's EMG (emgInto), C its CDF and z = t − μ:
- **`bg`:** z ≤ 0: (2σL/S)·E(t; μ, σL, τ); z > 0: (2σR/S)·E(t; μ, σR, τ) + e^(−z/τ)·(σL·X(σL) −
  σR·X(σR))/(S·τ), with S = σL + σR and X(s) = erfcx(s/(τ√2)). This is the split Gaussian convolved
  with the exponential: four EMGs a peak, as today's.
- **`plug`, `plugs`:** g = (C(z + T/2) − C(z − T/2))/T + (2κ/T²)·I, with
  I = z·(C(a) − C(b)) − (H(a) − H(b)) and H(u) = ∫u·f = τΦ(u/σ) − σ²G(u) − τ(u + τ)·f(u). That is
  four EMGs and two erfc a point.
  - Their derivatives are Gaussians and EMGs: ∂C/∂u = f, ∂H/∂u = u·f,
    σ∂C/∂σ = (σ²/τ)(G − f), τ∂C/∂τ = −(σ²/τ)(G − f) − u·f.
  - T → 0 gives the EMG (to 1.6e-9). The shape is even in T, so T's gradient is 0 at T = 0: T is
    degenerate with σ to first order (the rectangle adds T²/12 to the variance) and identified
    only by the top's flatness.
  - That limit is harmless for the area: near T = 0 the shape is the EMG whatever T is.

Each model's area is 1 for any parameters (checked numerically). Its analytic Jacobian agrees with
central differences within 1.5e-8 of each column's scale (`bgShape`, `triShape`, `plugShape`).

## 3. What O₂'s second Gaussian is (`scripts/shapes.mjs`)

At today's best known minima:

| set | n | with a second Gaussian | on the left | on the right | its share of O₂'s area: median [10 %, 90 %] | its distance (s): median [10 %, 90 %] | (σ) | ρ(weight, O₂) | ρ(weight, H₂) | ρ(weight, S310) | ρ(weight, place in the series) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| runs | 420 | 269 | 135 | 134 | 0.25 [0.10, 0.44] | 0.61 [0.50, 0.94] | 1.50 | 0.06 | −0.18 | 0.06 | 0.02 |
| standards | 21 | 19 | 4 | 15 | 0.35 [0.25, 0.46] | 0.42 [0.38, 0.50] | 0.89 | −0.06 | −0.34 | −0.29 | −0.05 |

- **Not argon:** the carrier is argon, so argon in a sample gives no signal.
- **Not another species:**
  - its share of O₂ does not change with O₂'s size (ρ 0.06), so its area is O₂'s times a
    constant (ρ 0.30 between the two areas in the runs, 0.99 in the standards);
  - it does not follow H₂, S310 or the injection's place in the series;
  - a species would elute at a fixed time; its distance scatters alike in seconds and in σ (CV
    0.10–0.36 by file).
- **Not a reproducible feature of the injections either:**
  - its side is random: left in 135 runs and right in 134, the same side in 80 of 163 pairs of
    consecutive injections (49 %, by chance 50 %);
  - within every run file both sides occur (left 7–21, right 7–25 a file).
- **What it is:**
  - a single Gaussian (`one` on O₂ alone, the rest as today) is preferred by AIC in 338 of the
    420 runs and by BIC in 372 (§4.2), counting the noise's correlation (likelihood ratio ÷ 2.75,
    README §4.2);
  - the "missed minima" of constraints.md are mostly a few units of cost, less than the 2 extra
    parameters are worth on noise this correlated.

  In the runs it is mostly the shape's spare freedom fitting the correlated noise, the side picked
  by the path: the trap. In the large O₂ standards it is real, an asymmetric top on the right
  (overload of the column), and every model without an asymmetric component fails there (§4).

## 4. The models on the free fits (`scripts/shape.mjs`)

### 4.1 Fit quality and identifiability

Each model at its own best: the lowest of its single run, its seven twins and its five varied
starts. Today's model at the best known minimum of its 182 runs.
- "AIC prefers" and "BIC prefers" are per chromatogram, from the likelihood ratio
  N·Δχ²ᵣ/χ²ᵣ ÷ 2.75 against today's best, with 2 or ln(N/2.75) a parameter.
- "Unique" means all five varied starts end within 0.01 in cost (within 1 in brackets).
- Fragile: the README's nudge test (seven twins).
- Areas: against today's best, where both χ²ᵣ agree within 10 %.

| model | set | parameters (window) | χ²ᵣ median: model, today | AIC prefers / BIC prefers (of n) | ΔAIC median | single run > 1 above its best | unique (within 1) | JᵀJ condition, median [90 %] | fragile (≥ 1 sd) | H₂ − today: sd, % | O₂ − today: sd, % | evaluations × |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today's (`mix`) | runs | 29 | 2.658, 2.658 | 0 / 0 (of 420) | 0 | 174 | 51 (86) | 3.1e+6 [8.1e+9] | 17 (10) | 0, 0 % | 0, 0 % | ×1.00 |
| today's (`mix`) | standards | 29 | 2.618, 2.618 | 0 / 0 (of 21) | 0 | 11 | 0 (1) | 2.0e+9 [1.3e+10] | 8 (8) | 0, 0 % | 0, 0 % | ×1.00 |
| `plugs` | runs | 29 | 2.711, 2.658 | 184 / 183 (of 420) | 0.7 | 52 | 230 (318) | 7.6e+6 [1.9e+10] | 8 (5) | -0.31, -0.04 % | -0.53, -0.76 % | ×1.64 |
| `plugs` | standards | 29 | 2.750, 2.618 | 8 / 8 (of 21) | 3.7 | 8 | 2 (2) | 1.0e+9 [1.7e+10] | 4 (4) | -0.09, 4.85 % | -0.04, -0.00 % | ×2.82 |
| `plugs` + `shareAllS` | runs | 19 | 3.221, 2.658 | 249 / 337 (of 420) | -7.0 | 17 | 373 (389) | 2.9e+6 [9.4e+9] | 5 (4) | -0.37, -0.48 % | 0.25, 0.26 % | ×1.32 |
| `plugs` + `shareAllS` | standards | 19 | 3.799, 2.618 | 10 / 12 (of 21) | 0.4 | 7 | 3 (3) | 3.5e+8 [1.4e+10] | 8 (4) | 0.06, 3.93 % | 0.05, 0.00 % | ×0.72 |
| `plug` | runs | 26 | 3.601, 2.658 | 212 / 230 (of 420) | -0.3 | 38 | 212 (290) | 7.8e+6 [1.9e+10] | 14 (11) | -0.04, -0.04 % | -0.28, -0.44 % | ×1.40 |
| `plug` | standards | 26 | 5.691, 2.618 | 7 / 9 (of 21) | 72.3 | 12 | 1 (1) | 1.1e+9 [2.7e+10] | 6 (5) | -0.11, 2.90 % | -0.14, -0.00 % | ×1.83 |
| `plug` + `shareAll` | runs | 18 | 3.828, 2.658 | 227 / 239 (of 420) | -7.6 | 20 | 350 (365) | 1.5e+6 [2.5e+9] | 7 (6) | -0.31, -0.57 % | 0.24, 0.30 % | ×1.21 |
| `plug` + `shareAll` | standards | 18 | 5.815, 2.618 | 9 / 9 (of 21) | 57.6 | 8 | 3 (3) | 3.3e+8 [1.8e+10] | 3 (3) | -0.03, 3.97 % | -0.08, -0.00 % | ×0.72 |
| `plug1` + `shareT1` | runs | 16 | 4.026, 2.658 | 219 / 236 (of 420) | -3.0 | 5 | 402 (404) | 1.4e+6 [3.6e+8] | 2 (1) | -1.41, -3.55 % | -1.17, -1.69 % | ×0.97 |
| `plug1` + `shareT1` | standards | 16 | 170.030, 2.618 | 3 / 3 (of 21) | 5217.4 | 5 | 10 (10) | 6.2e+6 [4.9e+8] | 2 (2) | -0.32, 10.51 % | -3.82, -0.64 % | ×1.52 |
| `bg` | runs | 26 | 3.198, 2.658 | 236 / 271 (of 420) | -1.7 | 9 | 375 (382) | 8.8e+5 [2.2e+9] | 4 (3) | 0.15, 0.14 % | 0.08, 0.10 % | ×0.98 |
| `bg` | standards | 26 | 5.608, 2.618 | 6 / 8 (of 21) | 59.8 | 5 | 4 (4) | 9.1e+8 [4.7e+9] | 9 (8) | 0.09, 0.81 % | 0.77, 0.06 % | ×1.06 |
| `one` | runs | 23 | 3.737, 2.658 | 227 / 233 (of 420) | -2.8 | 8 | 401 (403) | 8.1e+5 [2.8e+9] | 3 (3) | 0.09, 0.20 % | 0.03, 0.04 % | ×1.14 |
| `one` | standards | 23 | 6.942, 2.618 | 4 / 6 (of 21) | 202.6 | 4 | 7 (7) | 3.2e+8 [4.6e+9] | 7 (5) | 0.20, -4.16 % | 0.98, 0.16 % | ×2.14 |
| `tri` | runs | 29 | 3.107, 2.658 | 199 / 188 (of 420) | 0.5 | 73 | 19 (51) | 1.5e+6 [3.3e+9] | 22 (20) | -0.30, -0.45 % | -0.15, -0.19 % | ×1.40 |
| `tri` | standards | 29 | 3.031, 2.615 | 9 / 9 (of 20) | 1.1 | 11 | 0 (0) | 1.4e+9 [5.7e+9] | 12 (10) | -0.06, -1.22 % | -0.87, -0.06 % | ×2.52 |

- **The sloped plug (`plugs`)** is the only model that matches today's fit.
  - Its trap count is a third of today's (52 single runs above its best, against 174), and it is
    unique in 230 runs (318 within 1) against 51 (86). It is half as fragile.
  - Its minima are not all unique. In about 100 runs a second minimum remains (318 of 420 within 1),
    and the large O₂ standards keep several (2 of 21 unique).
- **The simpler models** (`one`, `bg`, `plug` + `shareAll`, `plug1` + `shareT1`) are unique in
  350–402 runs and fragile in 2–7.
  - They fit worse: χ²ᵣ +20–50 % in the runs, ×2 or more in the large O₂ standards.
  - Yet AIC prefers them in about half the runs, the half where today's extra freedom only fits
    noise.
- **`tri`** (three Gaussians, linear signed weights) removes the dead parameter but not the
  multiple minima. Its satellites trade with the tails, and negative weights carve the core:
  unique in 19 runs, 22 fragile.
- **The plug without a slope** fits the runs worse than `bg` and the standards far worse. A flat,
  symmetric top is not what the data show; a sloped one is.

### 4.2 Which parameters the data support, by gas

One peak's model changed, the other peaks today's; each chromatogram against today's best:

| model | set | χ²ᵣ median: model, today | AIC prefers (of n) | BIC prefers | ΔAIC median [10 %, 90 %] |
|---|---|---:|---:|---:|---:|
| `oneO` | runs | 2.696, 2.658 | 338 of 420 | 372 | -2.8 [-4.0, 1.7] |
| `oneO` | standards | 3.873, 2.675 | 6 of 21 | 7 | 9.3 [-3.7, 2782.5] |
| `oneH` | runs | 3.688, 2.658 | 178 of 420 | 203 | 2.2 [-4.0, 1743.3] |
| `oneH` | standards | 2.752, 2.618 | 14 of 21 | 15 | -3.6 [-4.0, 143.3] |
| `oneS` | runs | 2.669, 2.658 | 361 of 420 | 371 | -4.0 [-4.0, 0] |
| `oneS` | standards | 2.757, 2.618 | 11 of 21 | 12 | -1.4 [-4.0, 130.3] |
| `plugsO` | runs | 2.663, 2.658 | 191 of 420 | 191 | 0.1 [-0.4, 3.9] |
| `plugsO` | standards | 2.721, 2.618 | 9 of 21 | 9 | 3.2 [-0.6, 294.8] |
| `plugsH` | runs | 2.713, 2.658 | 152 of 420 | 151 | 1.1 [-1.1, 11.3] |
| `plugsH` | standards | 2.726, 2.618 | 8 of 21 | 8 | 0.7 [-0.5, 97.7] |
| `plugsS` | runs | 2.652, 2.658 | 267 of 420 | 267 | -0.3 [-1.1, 3.5] |
| `plugsS` | standards | 2.670, 2.615 | 14 of 20 | 14 | -0.3 [-6.3, 8.8] |
| `bgO` | runs | 2.675, 2.658 | 313 of 420 | 356 | -1.6 [-2.2, 2.4] |
| `bgO` | standards | 3.287, 2.618 | 7 of 21 | 8 | 9.1 [-2.1, 558.6] |
| `bgH` | runs | 3.216, 2.658 | 171 of 420 | 213 | 1.9 [-2.1, 96.2] |
| `bgH` | standards | 2.737, 2.618 | 12 of 21 | 15 | -1.4 [-2.1, 90.4] |
| `bgS` | runs | 2.670, 2.658 | 322 of 420 | 363 | -2.0 [-2.3, 1.9] |
| `bgS` | standards | 2.752, 2.646 | 10 of 20 | 11 | -0.5 [-2.3, 59.0] |

- **O₂ and S310 in the runs** need neither a second Gaussian nor a slope. One Gaussian with the
  tails is preferred in 338 (O₂) and 361 (S310) of 420 runs by AIC.
- **H₂ needs its asymmetry.** One Gaussian is preferred in only 178 runs, and the misfit is large
  where H₂ is large (ΔAIC up to 1 700 at the 90th percentile). The sloped plug carries it as κ −0.78
  in median: a pulse front-loaded, so a right shoulder. The sloped plug on H₂ alone is preferred
  in 152 runs, so today's right shoulder still fits H₂ slightly better in most.
- **The large O₂ standards need an asymmetric top:** every symmetric or single-apex model fails
  there.

### 4.3 The plug's lengths: does the physical reading hold? (`plugs`, `plug`)

The sloped plug at its best, peaks with area ≥ 10 sd:

| set | peak | n | σ (s): median | μ (s): median | σ/μ: median | T (s): median [25 %, 75 %] | κ: median [25 %, 75 %] | τ1 (s): median [25 %, 75 %] | w2 median |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| runs | H₂ | 389 | 0.574 | 287.1 | 0.00200 | 1.643 [1.282, 1.672] | -0.78 [-1.00, 8.2e-5] | 0.588 [0.440, 0.598] | 0.103 |
| runs | O₂ | 419 | 0.415 | 301.7 | 0.00137 | 1.015 [0.401, 1.195] | 0.01 [-0.18, 0.13] | 0.420 [0.339, 0.494] | 0.069 |
| runs | S310 | 382 | 0.188 | 309.9 | 6.1e-4 | 0.803 [0.568, 0.958] | -0.00 [-0.14, 0.07] | 0.132 [0.098, 0.208] | 0.070 |
| standards | H₂ | 3 | 0.586 | 286.8 | 0.00204 | 0.756 [0.733, 0.763] | -1.00 [-1.00, -1.00] | 0.565 [0.565, 0.567] | 0.096 |
| standards | O₂ | 21 | 0.453 | 301.9 | 0.00150 | 0.844 [0.811, 1.041] | -0.28 [-0.99, -0.00] | 0.394 [0.384, 0.464] | 0.173 |
| standards | S310 | 20 | 0.312 | 309.6 | 0.00101 | 1.127 [0.848, 4.317] | 0.05 [-0.08, 0.20] | 0.104 [0.071, 0.189] | 0.105 |

Within a chromatogram (both peaks ≥ 10 sd): the ratio of their T and of their τ1, median [25 %, 75 %]; across the injections of a run file: the CV of each peak's T, median over the files.

| pair | n | T ratio | τ1 ratio |
|---|---:|---:|---:|
| O₂ / H₂ | 389 | 0.66 [0.28, 0.82] | 0.78 [0.60, 0.96] |
| S310 / O₂ | 381 | 0.86 [0.62, 1.63] | 0.34 [0.23, 0.64] |
| S310 / H₂ | 352 | 0.52 [0.36, 0.73] | 0.25 [0.18, 0.52] |

The CV of T across a run file's injections, median over the files: H₂ 0.25, O₂ 0.49, S310 0.35.

- **T is not one injection width when it is free.** Within a chromatogram O₂'s T is 0.66 of
  H₂'s [0.28, 0.82], S310's 0.86 of O₂'s. Across a run file's injections its CV is 0.25 (H₂), 0.49
  (O₂) and 0.35 (S310), where the loop and the valve are the same.
  - T and σ trade: the rectangle adds T²/12 to the variance, and T shows only through the top's
    flatness. A free T is poorly pinned, which the scatter reflects.
- **σ does not grow with the retention time.** H₂ (287 s) has 0.57 s, O₂ (302 s) 0.42 s, S310
  (310 s) 0.19 s.
  - At these short retentions the longitudinal diffusion term of van Deemter dominates, and H₂
    diffuses several times faster than O₂.
  - S310, a peak of O₂ permeated into the column (README §4.2), never went through the loop: its
    σ and T are its own.
- **τ1 is not one either:** O₂/H₂ 0.78 [0.60, 0.96], S310/O₂ 0.34. A cell's mixing volume would give
  one τ for all; S310's fast tail fits a peak born in the column.
- **Shared, the plug fits worse in χ²ᵣ but is preferred by the information criteria.**
  - `plugs` + `shareAllS` has χ²ᵣ 3.22 against 2.71 for the free one (runs) and 3.80 against
    2.75 (standards).
  - Per chromatogram, against today's best, it is preferred in 249 runs by AIC and 337 by BIC (of
    420), and in 10 and 12 of the 21 standards.
  - It is unique in 373 runs (389 within 1), with 5 fragile runs and 8 fragile standards.
  - The pulse the data see is then one per injection, as the user's reading has it. The loss of
    fit sits mostly where H₂'s front-leaning pulse and O₂'s level one must be the same, and in the
    large O₂ standards.
  - That loss is a bias: on synthetic data its O₂ areas are 3–5 % high (§5).

## 5. Accuracy on synthetic data (`scripts/synth.mjs`)

The setup:
- **Generators:** each generator model's best fit of 2 chromatograms a file (20), from today's
  model, `bg`, `plug` and `plugs`.
- **The gas:** H₂ or O₂ set to a known area: 0 (the blank), 3 and 10 times its sd, and the fitted
  area.
- **The noise:** synthetic, white noise through the moving average 1, 1.4, 1.0, 0.3. Its
  correlations are 0.77, 0.35, 0.07, as the detector's. It is scaled to the real residuals'
  differences.
- **Each fitted** by each model's free fit, 6 noises each.
- **T** is the 95th percentile of the blanks' areas (the app's verdict). The bias and RMSE are in
  the fit's sd.

| fitted by | gas | generator today's (`mix`): bias %, RMSE sd, detected at 3 sd | `bg` | `plug` | `plugs` |
|---|---|---:|---:|---:|---:|
| today's (`mix`) | H₂ | -0.03 %, 3.56, 63 % | -0.13 %, 3.71, 58 % | -0.25 %, 3.95, 61 % | +0.06 %, 5.43, 68 % |
| today's (`mix`) | O₂ | +0.23 %, 3.59, 27 % | +0.17 %, 2.55, 34 % | +0.07 %, 2.60, 33 % | +0.53 %, 2.65, 58 % |
| `plugs` | H₂ | -0.04 %, 3.78, 66 % | -0.14 %, 3.98, 64 % | -0.24 %, 4.00, 54 % | -0.01 %, 7.12, 68 % |
| `plugs` | O₂ | +0.09 %, 4.51, 33 % | -0.11 %, 2.49, 29 % | +0.24 %, 2.75, 31 % | +0.41 %, 2.17, 49 % |
| `plugs` + `shareAllS` | H₂ | -0.11 %, 3.84, 67 % | -0.21 %, 4.11, 63 % | -0.41 %, 4.08, 63 % | -0.06 %, 5.59, 70 % |
| `plugs` + `shareAllS` | O₂ | +5.13 %, 7.75, 55 % | +3.22 %, 5.68, 47 % | +3.36 %, 4.38, 49 % | +5.00 %, 6.31, 70 % |
| `bg` | H₂ | +0.08 %, 3.42, 67 % | -0.03 %, 3.23, 63 % | -0.09 %, 3.91, 61 % | +0.14 %, 6.67, 69 % |
| `bg` | O₂ | +0.96 %, 3.10, 46 % | +0.36 %, 2.36, 47 % | +0.60 %, 2.48, 43 % | +1.04 %, 2.43, 60 % |
| `plug` | H₂ | +0.69 %, 8.42, 68 % | +0.60 %, 5.94, 65 % | -0.23 %, 4.06, 54 % | +0.70 %, 9.84, 68 % |
| `plug` | O₂ | -0.44 %, 19.45, 33 % | -0.52 %, 5.29, 30 % | +0.23 %, 2.55, 35 % | +0.11 %, 6.85, 48 % |
| `plug` + `shareAll` | H₂ | +0.46 %, 8.08, 68 % | +0.33 %, 5.70, 63 % | -0.37 %, 4.18, 63 % | +0.50 %, 8.51, 70 % |
| `plug` + `shareAll` | O₂ | +3.96 %, 22.21, 57 % | +3.00 %, 6.73, 46 % | +3.27 %, 4.42, 47 % | +4.17 %, 9.04, 68 % |
| `one` | H₂ | +1.31 %, 14.08, 62 % | +1.12 %, 8.92, 64 % | +0.30 %, 3.64, 61 % | +1.50 %, 14.58, 61 % |
| `one` | O₂ | +1.60 %, 21.43, 43 % | +0.38 %, 6.99, 51 % | +0.59 %, 2.52, 44 % | +1.97 %, 10.72, 63 % |
| `tri` | H₂ | -0.36 %, 6.34, 68 % | -0.04 %, 5.07, 67 % | -0.39 %, 4.29, 63 % | -0.38 %, 6.32, 68 % |
| `tri` | O₂ | +0.00 %, 3.51, 43 % | -0.03 %, 2.44, 38 % | -0.25 %, 2.76, 38 % | +0.12 %, 2.29, 53 % |

- **The noise of a median.** A median bias at the fitted level is good to about ±0.4 % (twice its
  standard error): O₂'s scatter is about 2.6 of its fit's sd, some 1.6 % of a run's area, over 120
  fits. On the sloped plug's shapes every model reads O₂ 0.1–0.5 % high, the generator's own
  offset.
- **Today's model and the sloped plug are unbiased on every generator.**
  - Today's: −0.25 to +0.06 % (H₂), +0.07 to +0.53 % (O₂).
  - The sloped plug: −0.24 to −0.01 % (H₂), −0.11 to +0.41 % (O₂).
  - Both are flexible enough to fit the others' shapes. `tri` is unbiased too, but has no unique
    minimum.
- **A model simpler than the truth biases the area.**
  - On today's shape: `bg` by +1.0 % (O₂), `one` by +1.3 to +1.6 %, the shared rectangle by +4 %.
  - **The shared sloped plug, the physically consistent one, by +3.2 to +5.1 % on O₂ on every
    generator, its own family included.** One pulse for all the peaks forces H₂'s front-leaning
    shape onto O₂.
- **The detection** is about the same for every model: at 3 sd 27–70 % by gas and generator, at
  10 sd 95–100 %, the plug generator's O₂ 77–83 %. The false rate at T is 5 % by construction.

## 6. The full pipeline (`full.mjs`, `../gc-analytic/scripts/compare.mjs`)

The same files integrated as the app does (noise plans, noise fits, refits), against today's model
(`core`):

| | `plugs` | `plugs` + `shareAllS` |
|---|---:|---:|
| reported run areas moved ≥ 0.1, ≥ 1 sd: H₂ (of 392); O₂ (of 419) | 335, 47; 393, 83 | 371, 216; 402, 296 |
| standards' reported O₂ moved ≥ 1 sd (of 21) | 11 | 12 |
| decisions changed | 4 H₂, all within 13 % of T | 8 H₂, up to 23 % of T |
| pooled T against today's, by run file: H₂; O₂ | ×1.16 to ×1.41; ×1.01 to ×1.26 | ×0.71 to ×1.06; ×0.75 to ×0.97 |
| standards' own T against today's, median (H₂; O₂) | ×1.54; ×1.44 | ×0.97; ×0.98 |
| noise areas: KS rejects (of 20) | 1 | 6 |
| `CALS_filtrato` O₂ line: Δslope, Δintercept / SE | 0.24, 0.07 | 0.29, 0.07 |
| H₂ line through 0; with the O₂ standards as blanks: Δslope / SE | 0.79; 2.17 | 0.74; 2.15 |
| k / sd (H₂, O₂) | 1.39, 1.29 | 3.69, 9.82 |
| rates by k / sd (H₂, O₂) | 0.36, 1.37 | 2.02, 1.19 |
| rates and production through the lines / sd (H₂, O₂) | 25.7, 6.0 | 27.4, 17.7 |
| χ²ᵣ of the free fits higher / lower; median change | 152 / 289; −0.8 % | 403 / 38; +9.7 % |
| evaluations: median, total | ×1.45, ×1.80 | ×1.18, ×1.24 |

(k and the rates: their largest change over the 9 run files against the injections' scatter, as
in README §3.1. A rate through the lines follows a line's slope, which the 3 H₂ standards pin far
less tightly than a run pins its rate.)

- **A new model moves every reported area.** Today's best minima and the sloped plug's differ by
  0.5 sd in median on O₂, so most areas move by ≥ 0.1 sd and a fifth by ≥ 1 sd.
- **The sloped plug raises the thresholds.**
  - In the noise fits the absent gas's peak now has a free pulse (T, κ) besides σ and the tails.
    It fits the noise's bumps better, and the noise areas spread more.
  - The pooled T rises by 16–41 % for H₂ and 1–26 % for O₂, and each standard's own T by about
    half. The false rate stays 5 % by construction; the power at the threshold drops: 4
    borderline H₂ change.
  - Today's noise fits are stiff partly because they are trapped: README's multi-start raised T
    by 5–7 % in median, `escW0` by ≤ 8 %.
- **The H₂ line with the O₂ standards as blanks moves by 2.2 SE**: the blanks' H₂, an absent
  peak, now takes a free pulse. The rates through the lines follow it.
- **The shared plug lowers the thresholds** (one pulse pins the absent peak's shape). But it moves
  O₂'s k by 9.8 sd, raises χ²ᵣ by 10 %, and its O₂ areas are biased by 3–5 % (§5).

## 7. The time (`bench.mjs`)

`bench.mjs`: 20 chromatograms, 2 a file, their noise fits capped at 4 a gas, 3 rounds interleaved
on one thread, nothing else running. Times are against the engine's, so above 1 is slower.

| engine | × the engine's time: all [range] | run files | standards |
|---|---:|---:|---:|
| `plugs` | ×1.69 [1.69, 1.76] | ×1.52 | ×2.07 |
| `plugs` + `shareAllS` | ×0.76 [0.74, 0.77] | ×0.95 | ×0.33 |
| `bg` | ×0.82 [0.80, 0.82] | ×0.88 | ×0.68 |
| `escW0` (constraints.md) | ×1.12 [1.11, 1.16] | ×1.17 | ×1.03 |
| `startsEsc` + rebound (README) | ×2.40 [2.40, 2.44] | ×2.84 | ×1.51 |

- **The sloped plug is slower:**
  - each evaluation costs two erfc a point besides the four EMGs;
  - it takes more evaluations (×1.45 in median, ×1.8 in all), most in the large O₂ standards.
- **The shared plug and the bi-Gaussian core are faster than today's,** with fewer parameters and
  no trap to wander in. The large O₂ standards gain most.

## 8. Recommended plan

No model measured has all of these at once: no trap, today's fit, unbiased areas, today's
thresholds and today's time.

| | no dead parameter | unique minima (runs, of 420) | fragile (runs, standards) | fit (χ²ᵣ runs, standards) | areas unbiased (synthetic) | thresholds | time |
|---|---|---:|---:|---:|---|---|---:|
| today's (`mix`) | no | 51 | 17, 8 | 2.66, 2.62 | yes | today's | ×1 |
| `plugs` (sloped plug) | yes | 230 | 8, 4 | 2.71, 2.75 | yes | +16–41 % (H₂), +1–26 % (O₂) | ×1.69 |
| `plugs` + `shareAllS` | yes | 373 | 5, 8 | 3.22, 3.80 | no: O₂ +3 to +5 % | −29 to +6 % | ×0.76 |
| `bg`, `one` | yes | 375–401 | 3–4, 7–9 | 3.2–3.7, 5.6–6.9 | no: +1 to +1.6 % | not measured | ×0.82 (`bg`) |
| today's + `escW0` (constraints.md) | no | | 9, 7 | today's | yes | ≤ +8 % | ×1.12 |

1. **Keep today's shape for the reported fit, for now,** with S310 by rebound (constraints.md).
   - It is the best fit and unbiased.
   - Its trap costs fragility (17 runs, 8 standards) and areas off by 0.7 % in median where it
     misses (README §2.2), not a bias.
2. **The structural candidate is the sloped plug** (`plugs`).
   - Its asymmetry is one continuous parameter, regular at symmetry, so it has no dead parameter
     and no swap. It fits as well, is unbiased, and is half as fragile.
   - Before it can replace today's shape, two things need work:
     - **Its noise fits.** The free pulse of an absent gas raises the thresholds by up to 41 %.
       The physical reading suggests one pulse per injection, but that pulse biases O₂ by 3–5 %
       when it must serve H₂ too.
     - **Its time:** ×1.69 today's, from more evaluations (×1.8) and two erfc a point.
   - About 100 runs and most large O₂ standards keep competing minima. It is not unique
     everywhere.
3. **Not:**
   - the bi-Gaussian core, one Gaussian, the plain rectangle, or the shared pulses as the reported
     fit (biased by 1–5 %, or failing the large O₂ standards);
   - three Gaussians (no unique minimum);
   - a reparametrization of today's mixture (constraints.md §2).
4. **Reading the data:**
   - O₂'s second Gaussian in the runs is the spare freedom of today's shape, not a species or a
     physical feature; by AIC and BIC, O₂ and S310 need one Gaussian with the tails there.
   - H₂ needs its asymmetry (a front-leaning pulse, or today's right shoulder).
   - The large O₂ standards need an asymmetric top: the column's overload.
5. **The engine's id:** a change of the peak's shape changes every result, so a new `ENGINE_ID`
   (`tcd-8`), and every saved project is integrated again once as it opens (CLAUDE.md's rule). The
   tests (README §6) would need, for the sloped plug:
   - its shape and Jacobian against a reference (as gc-analytic's);
   - T → 0 against the EMG;
   - a synthetic sloped peak recovered from either side of κ = 0;
   - the nudge test on synthetic windows.

## 9. Scripts (`scripts/`)

| script | what it does |
|---|---|
| `fit-core.part.js` | the models (`bgShape`, `triShape`, `plugShape`, `windowModelK`, `KIND`), `fix` and `share` (in `reduction`), the varied starts (`laM`, `laP`, `tail`) |
| `engine.mjs` | the models by name (each on every peak, or on one: …H, …O, …S), the sharings, `startsVar`; the noise fits' background by each peak's kind |
| `shape.mjs` | §1, §4: fit quality, information criteria, uniqueness, condition, fragility, areas, the plug's lengths |
| `shapes.mjs` | §3: O₂'s second Gaussian at the best known minima |
| `synth.mjs` | §5: synthetic chromatograms from each generator, fitted by each model |
| `lib.mjs` | `costUnder` (with the points fitted), `bestKnown` |

To reproduce, from `scripts/` (DATA, OUT as in README):

```sh
for m in one bg tri plug plugs plug+shareAll plugs+shareAllS plug1+shareT1; do
  for t in "" recip scale nudge nudgeM nudge7 nudge7M nudge5; do
    node run.mjs DATA OUT --free --spec=${m//+/,}${t:+,$t} --save=f-$m${t:++$t}; done
  node run.mjs DATA OUT --free --spec=${m//+/,},startsVar --save=f-$m+startsVar; done
node run.mjs DATA OUT --free --spec=startsVar --save=f-startsVar
for m in oneO oneH oneS plugO plugH plugS plugsO plugsH plugsS triO bgO bgH bgS; do
  node run.mjs DATA OUT --free --spec=$m,startsVar --save=f-$m+startsVar; done
node shape.mjs OUT --models=plug,plug+shareAll,plug1+shareT1,plugs,plugs+shareAllS,bg,one,tri \
  --twins=recip,scale,nudge,nudgeM,nudge7,nudge7M,nudge5 --gas=oneO,oneH,oneS,plugsO,plugsH,plugsS,bgO,bgH,bgS
node shapes.mjs OUT
for m in mix bg plug plugs plugs+shareAllS plug+shareAll one tri; do node synth.mjs OUT --fit=$m --gens=mix,bg,plug,plugs; done
node synth.mjs OUT --report --fits=mix,plugs,plugs+shareAllS,bg,plug,plug+shareAll,one,tri
node run.mjs DATA OUT --spec= --save=core
node run.mjs DATA OUT --spec=plugs --save=full-plugs; node run.mjs DATA OUT --spec=plugs,shareAllS --save=full-plugs+shareAllS
node full.mjs OUT core full-plugs full-plugs+shareAllS
node ../../gc-analytic/scripts/compare.mjs DATA OUT core full-plugs   # and full-plugs+shareAllS
node bench.mjs DATA OUT --specs=";escW0;escW0,rebound;startsEsc,rebound;plugs;plugs,shareAllS;bg" --rounds=3
```

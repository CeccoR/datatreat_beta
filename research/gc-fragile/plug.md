# GC fit: the sloped plug as the only model, fast, with thresholds that do not inflate

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626 (`tcd-7`),
with the harness of [README.md](README.md) (`scripts/fit-core.part.js`, `scripts/engine.mjs`). The
sloped plug is [shape.md](shape.md)'s `plugs`. Every option below is taken by `fitPeaks`, so the
free fits, the noise fits and the refits all take it. With no option the harness still gives the
app's doubles. The data are the user's 9 run files (420 chromatograms) and `CALS_filtrato` (21
standards). Only aggregates, counts, timings and file names are quoted.

The question: can the sloped plug be the engine's only model (free fits, noise fits, refits), at
about today's time (≤ ×1.1), with thresholds that do not inflate?

After this study the user ruled out any coupling between peaks and asked for one shape and one
parameter set for every peak, S310 included, and for other pulse shapes: that is
[pulse.md](pulse.md). This file stays as the comparator: the coupled configuration below is what the
plug can do when the peaks may share information.

**In short:**
- **Yes, with a soft coupling: one model, at about half today's time, with lower thresholds and no
  bias.** The sloped plug with its lengths relative to σ, today's priors and limits for the gases, a
  soft prior tying the three peaks' T, τ1 and τ2 − τ1 (sd 0.5 in their logs), S310 with one tail and
  no slope (26 parameters), ftol 1e−6 and S310 by rebound.
- **Why the free plug inflated the thresholds:** its wide limits let a noise fit's absent peak become
  a hump seconds wide that fits the noise's wander; the noise areas grew heavy tails (RMS ×1.8,
  ×4.3 with today's priors alone). Today's limits for the gases remove the tails (T ×1.05–1.07).
- **The coupling lowers the thresholds below today's** (pooled T: H₂ ×0.74 [0.60, 0.87], O₂ ×0.91
  [0.80, 0.96]; U ×0.78), without the shared plug's +3–5 % bias: on synthetic data from three
  shapes the recommended model reads O₂ +0.05 to +0.41 %, today's +0.17 to +0.53 %. A 3 sd O₂ is
  detected in 42 % of the cases against 23 %, H₂ in 70 % against 63 %. No H₂ is detected in the 18 O₂
  standards (today 1).
- **The time is in the solver, not the model.** The trust region's SVD is 57–64 % of the time; the
  fast terms (`plugFast`, 3–4 times cheaper than plugShape) take a quarter off `plugs`; the limits,
  the coupling, S310's three dropped parameters (preferred by AIC in every run) and ftol 1e−6 (within
  gc-analytic's C1) take the rest. Interleaved: ×0.54 today's time (`plugs` ×1.70); full integration
  ×0.74.
- **Unique minima:** the varied starts agree within 1 in 382 runs (today 86); fragile runs 9 (4 by
  ≥ 1 sd) against 17 (10). The coupling resolves S310's trade with O₂'s tail; 44 runs keep near-ties
  in H₂'s position and O₂'s tail.
- **The warm noise fits** are consistent in distribution (no KS rejection) but not by construction
  (T moves by up to 2 bootstrap sd, the synthetic false rate +1 point): not used.
- **Against v626:** areas move (O₂ −0.33 %, H₂ −0.08 % in median), 7 borderline H₂ decisions change,
  the O₂ line by 0.25 SE, k by 1.5 and 0.9 sd.
- **The limit of every sloped plug:** the 3 H₂ standards and the 3 largest O₂ standards (χ²ᵣ 5–6 and
  16–22 against 2–4): κ sits at −1 and the areas are 0.1–0.2 % high, which is all of the H₂ line's
  2.2 SE move with the O₂ standards as blanks.
- **The hybrid** (decided by the shared plug, reported by the free one) decides almost alike, but it
  is slower (×1.16 today's) and its U is on the shared model's scale (O₂ +5 %).

## 1. The model

### 1.1 Why the free sloped plug inflates the thresholds

A noise fit refits the whole window on the chromatogram's fit less one gas, plus a stretch of the
chromatogram's own noise. The gas's peak is then absent, and its shape is held only by its priors
and limits. In `plugs` both were wide (shape.md):
- T up to 10 s, τ1 up to 10 s and τ2 − τ1 up to 30 s, σ up to 1.5 s;
- priors of 1–2 in the logs, so a T of 10 s costs about 1.

Today's mixture keeps σ ≤ 1.2 s, τ1 ≤ 3σ and τ2 − τ1 ≤ 8σ, with priors of 0.5–0.7 in the logs.
The plug's absent peak can become a hump several seconds wide, and a hump that wide fits the
noise's slow wander and the baseline's curvature (the baseline is only a line). The noise areas then
grow heavy tails:

| noise areas of the runs (4 491 a gas): quantiles 0.1, 1, 5, 95, 99, 99.9 % | H₂ | O₂ | RMS against today's: H₂, O₂ |
|---|---:|---:|---:|
| today's (v626) | −54, −31, −16, 12, 26, 53 | −86, −51, −25, 14, 26, 52 | ×1, ×1 |
| `plugs` | −152, −71, −26, 16, 42, 117 | −164, −81, −33, 16, 40, 75 | ×1.79, ×1.47 |
| `plugr` (today's priors, wide limits) | −524, −207, −21, 15, 52, 216 | −343, −108, −34, 16, 30, 90 | ×4.29, ×1.72 |
| `plugr` + `limRG` (and today's limits) | −57, −36, −18, 13, 30, 59 | −102, −61, −28, 15, 26, 50 | ×1.13, ×1.15 |
| recommended (§7) | −50, −19, −10, 9, 19, 53 | −79, −39, −14, 12, 20, 44 | ×0.79, ×0.80 |

The 95th percentile (T) moves less than the tails, but U (T + 1.645 × the RMS) follows the tails.

### 1.2 `plugr`: the plug with its lengths relative to σ, today's priors and limits

`plugr` (`KIND.plugr`, `plugFast` with `rel`) is the same shape as `plugs`, the pulse
(1 + 2κs/T)/T on [−T/2, T/2] convolved with a Gaussian (σ) and the two tails (τ1, τ2, w2). Its
lengths are taken relative to σ, as today's model takes its tails:
- the internal vector is A, μ, ls = ln σ, lT = ln(T/σ), κ, lr1 = ln(τ1/σ), lr2 = ln((τ2 − τ1)/σ),
  w2;
- ∂F/∂ls is then the stretch −F + (t − μ)·∂F/∂μ, so σ is the peak's scale and the other lengths its
  shape;
- every prior but two is today's, and so are the gases' limits.

| slot | prior (mean ± sd) | limits, gases (`limRG`) | limits, S310 | as today's? |
|---|---|---|---|---|
| σ | ln 0.5 s ± 0.5 | 0.05–1.2 s | 0.05–1.5 s | prior and upper limit today's |
| T/σ | ln 2 ± 1 | 0.05–6 | 0.05–20 | new |
| κ | 0 ± 0.5 | −1 … 1 | −1 … 1 | new (`plugs`') |
| τ1/σ | ln 1 ± 0.7 | 0.02–3 | 0.02–20 | prior and upper limit today's |
| (τ2 − τ1)/σ | ln 4 ± 0.5 | 0.1–8 | 0.1–60 | prior and upper limit today's |
| w2 | 0.07 ± 0.03 | 0–0.5 | 0–0.5 | today's |

How the constants were chosen:
- Where `plugr`'s parameter means what today's means (σ, τ1/σ, (τ2 − τ1)/σ, w2), its prior and its
  upper limit are today's. They are already engine constants. Only σ's is in seconds, as today's
  is; the others are ratios, which carry over to another instrument better than lengths in seconds.
- T/σ is dimensionless: a plug 2σ wide (×e^±1 at one sd: 0.7σ to 5σ) widens the Gaussian by 15 %.
  Without limits (`plugr`), the runs' free fits put it at 2.9 (H₂, O₂) and 1.9 (S310) in median.
- The gases' limits bind in few of those free fits: T/σ > 6 in 40 of 420 for H₂ and 5 for O₂,
  τ1/σ > 3 in 14 and 1, (τ2 − τ1)/σ > 8 in 10 and 13, σ > 1.2 s in none. The runs' χ²ᵣ is the same
  with them (2.735 against 2.731 in median).
- κ keeps `plugs`' prior. A large peak's data overrule every one of them: H₂ and O₂ in the runs
  are 90 and 65 times their sd in median (17 and 46 at the 10th percentile).
- The system peak S310 keeps wide limits. In the large O₂ standards it takes O₂'s overload tail
  (README §4.2), and today's limits there raise their χ²ᵣ from 2.7 to 3.6 in median (`limR`, every
  peak limited).

### 1.3 The soft coupling (`couple`)

The physical reading has one injection and one detector cell: T and the tails should be about the
same for every peak. Shared outright (shape.md's `plugs` + `shareAllS`), they bias O₂ by +3–5 %. As
a prior instead, a residual row w·(L_a − L_b)/sd for each pair of peaks and each length, L the
length's log in seconds (ln T = ls + lT, ln τ1 = ls + lr1, ln(τ2 − τ1) = ls + lr2). A large peak
pays a small price to keep its own lengths. An absent peak in a noise fit is held near the present
peaks' lengths, which come from the same chromatogram: no constant of the instrument is needed.
- `cpl5`: all three peaks, sd 0.5 (a factor e^0.5 = 1.65 at one sd);
- `cplG5`: the gases only (H₂, O₂), sd 0.5;
- `cpl3`, `cplG3`, `cpl1`: sd 0.3, 0.3 and 1 (the sensitivity).

κ and σ are not coupled: H₂'s pulse leans to the front and O₂'s is level (shape.md §4.3), and σ falls
with the retention time.

### 1.4 What the data support, by gas (`scripts/aic.mjs`)

Each peak's second tail and slope held (w2 = 0; κ = 0), against `plugr` + `limRG` + `cpl5` on the
same points, by AIC and BIC adjusted for the noise's correlation (÷2.75, as shape.md):

| peak held | set | parameters | AIC prefers it held | BIC | ΔAIC median [10 %, 90 %] | \|ΔH₂\|, \|ΔO₂\| / sd, median |
|---|---|---:|---:|---:|---:|---:|
| S310: one tail (`tail1S`) | runs | 27 | 420 of 420 | 420 | −4.3 [−4.5, −3.8] | 0.09, 0.05 |
| | standards | 27 | 12 of 18 | 14 | −4.0 [−4.3, 20.2] | 0.08, 0.09 |
| S310: no slope (`flatS`) | runs | 28 | 418 of 420 | 420 | −2.0 [−2.0, −1.7] | 0.00, 0.00 |
| | standards | 28 | 18 of 20 | 20 | −2.0 [−5.0, 0.0] | 0.00, 0.26 |
| S310: both | runs | 26 | 420 of 420 | 420 | −6.2 [−6.4, −5.6] | 0.10, 0.06 |
| | standards | 26 | 13 of 19 | 14 | −5.8 [−6.3, 20.1] | 0.10, 0.14 |
| O₂: one tail (`tail1O`) | runs | 27 | 414 of 420 | 416 | −4.0 [−4.4, −2.9] | 0.09, 1.06 |
| | standards | 27 | 6 of 18 | 6 | 252.6 [−4.1, 3483] | 23.9, 25.2 |
| O₂: no slope (`flatO`) | runs | 28 | 387 of 420 | 415 | −1.8 [−2.0, −0.4] | 0.04, 0.13 |
| | standards | 28 | 10 of 20 | 11 | 0.2 [−2.0, 1687] | 0.04, 0.71 |
| H₂: one tail (`tail1H`) | runs | 27 | 213 of 420 | 229 | −0.2 [−4.2, 4246] | 2.69, 0.61 |
| H₂: no slope (`flatH`) | runs | 28 | 216 of 420 | 229 | −0.4 [−2.0, 1095] | 0.47, 0.07 |

(Standards: the ones fitted on the same points as the base, 18–21.)

- **S310 needs neither its second tail nor its slope**: dropping both is preferred in every run and
  in 13 of 19 standards, and moves the areas by 0.1 sd in median.
- **O₂ needs both in the large standards** (its second tail: AIC prefers it held in 6 of 18
  standards, ΔAIC +250 in median), though not in the runs.
- **H₂ needs both** (dropping either is preferred in only half the runs, ΔAIC above 1 000 at the
  90th percentile).

So the recommended model holds S310's second tail and slope (`tail1S`, `flatS`): 26 parameters a
window instead of 29.

## 2. The configurations

Each against today's engine (v626), all from the generic start as the engine fits. The thresholds
are from the full integrations (noise plans, noise fits, refits; `thresholds.mjs`), the fit quality,
uniqueness and fragility from the free fits (`shape.mjs`, `minima.mjs`; today's model at its best
known minima from 10 runs), the bias and power from the synthetic chromatograms (`synth.mjs`, §2.2).
- "Pooled T": a run file's threshold against today's, median [min, max] over the 9 files; "own T":
  a standard's (the largest of its 19 noise areas), median.
- "Within 1": the five varied starts end within 1 in cost; "competing": a lower end more than 1
  apart or 0.5 sd apart in an area (§4).
- Fragile: README §1's seven twins (rounding null, data × (1 + 1e-12), start nudged by ±1e-9,
  ±1e-7, +1e-5), an area moved by ≥ 0.1 sd (≥ 1 sd).
- AIC: per chromatogram against today's best known minimum, the likelihood ratio adjusted for the
  noise's correlation, 2 a parameter.
- Time: the full integration's cpu against today's (4 workers, not interleaved; §3 has the
  interleaved bench).

| configuration | pooled T: H₂ | pooled T: O₂ | own T: H₂, O₂ | U: H₂ | detected at 3 sd (O₂, H₂), today's shape | O₂ bias (%): today's, `plugs`, `bg` shapes | within 1 / competing (runs, of 420) | single run > 1 above its best | fragile: runs, standards | χ²ᵣ: runs, standards | AIC prefers it (of 420) | time |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today's (`mix`) | ×1 | ×1 | ×1, ×1 | ×1 | 23 %, 63 % | +0.23, +0.53, +0.17 | 86 / — | 150 | 17 (10), 8 (8) | 2.667, 2.675 | — | ×1 |
| `plugs` (shape.md) | ×1.23 [1.16, 1.41] | ×1.12 [1.01, 1.26] | ×1.54, ×1.44 | ×1.58 | 31 %, 66 % | +0.06, +0.41, −0.16 | 318 / 115 | 52 | 8 (5), 4 (4) | 2.711, 2.750 | 225 | ×1.96 |
| `plugr` | ×1.17 [1.00, 1.40] | ×1.08 [0.98, 1.19] | ×1.34, ×1.38 | ×3.10 | 37 %, 67 % | +0.08, +0.50, −0.02 | 348 / 77 | 9 | 5 (4), 8 (6) | 2.727, 2.727 | 188 | ×1.63 |
| `plugr` + `limRG` | ×1.07 [0.97, 1.15] | ×1.05 [0.97, 1.12] | ×1.02, ×0.92 | ×1.09 | 43 %, 67 % | +0.11, +0.50, −0.02 | 364 / 58 | 9 | 6 (5), 10 (9) | 2.731, 2.856 | 177 | ×1.33 |
| … + `cplG5` (H₂–O₂) | ×0.82 [0.64, 0.98] | ×1.01 [0.96, 1.09] | ×0.88, ×0.89 | ×0.86 | 48 %, 68 % | +0.10, +0.49, −0.01 | 365 / 60 | 11 | 4 (4), 8 (7) | 2.734, 2.947 | 156 | ×1.29 |
| … + `cpl5` (all three) | ×0.73 [0.56, 0.86] | ×0.91 [0.80, 0.95] | ×0.96, ×0.71 | ×0.73 | 50 %, 69 % | +0.09, +0.31, −0.00 | 385 / 39 | 16 | 5 (4), 10 (8) | 2.743, 3.025 | 111 | ×1.21 |
| **recommended**: … + `cpl5` + S310 one tail, no slope + ftol 1e-6 + rebound | **×0.74 [0.60, 0.87]** | **×0.91 [0.80, 0.96]** | ×0.88, ×0.54 | ×0.78 | **42 %, 70 %** | **+0.15, +0.41, +0.05** | 382 / 44 | 17 | 9 (4), 11 (9) | 2.751, 3.145 | 345 (26 parameters) | **×0.74** |
| the same with `cplG5` | ×0.82 [0.67, 0.97] | ×1.01 [0.93, 1.07] | ×0.78, ×0.90 | ×0.86 | | | | | | | | ×0.90 |

- **Today's priors and limits stop the inflation.** `plugr` (today's priors, `plugs`' wide limits)
  lowers T a little but not the tails (U ×3.1). With the gases' limits as today's (`limRG`), T is
  within 5–7 % of today's, the tails are today's, and the time falls by a fifth: the noise fits no
  longer wander through wide humps.
- **The coupling lowers the thresholds below today's.** The absent peak's lengths are held near the
  present peaks' of the same chromatogram, so it fits the noise less. Coupled to all three peaks
  (S310 is always there), the pooled T is ×0.73 for H₂ and ×0.91 for O₂; coupled between the gases
  only, ×0.82 and ×1.01: O₂'s absent peak is then held to H₂'s lengths, which are longer (T 1.6 s
  against 1.0 s), and in the O₂ standards H₂ is absent too.
- **No bias.** On the synthetic chromatograms the coupled models read O₂ within 0.0–0.5 % and H₂
  within −0.17–0 %, as today's model does (+0.17–0.53 %, −0.13–+0.06 %). The coupling at sd 0.5
  has none of the hard share's +3–5 % (shape.md §5).
- **More power.** A synthetic O₂ peak of 3 sd (today's fit's) is detected in 42–50 % of the cases
  against 23 % (on today's shape), H₂ in 68–70 % against 63 %. The false rate is 5 % by construction
  in the synthetic set; on the real blanks (H₂ in the 18 O₂ standards) 0 are detected, against 1
  today.
- **The fit.** χ²ᵣ is 2–3 % higher in the runs than today's best known minima (2.75 against 2.67),
  but the recommended model has 26 parameters instead of 29, and AIC prefers it in 345 of 420 runs.
  In the standards it is 17 % higher (§5.3).
- **Unique minima.** The five varied starts end within 1 of each other in 382 runs (today 86); the
  engine's single path ends more than 1 above the best of them in 17 runs (today 150). Fragility
  falls in the runs to 9 (4 by ≥ 1 sd) against 17 (10); in the large O₂ standards it stays (11, 9 by
  ≥ 1 sd, against 8).

### 2.1 How sensitive the results are to the constants

The recommended configuration with every shape prior's sd ×0.5 or ×2 (`ps05`, `ps2`), and with the
coupling's sd 0.3 or 1 (`cpl3`, `cpl1`):

| variant | pooled T: H₂; O₂ | U: H₂ | own T: H₂, O₂ | χ²ᵣ: runs, standards | O₂'s sd against today's (runs) | run areas moved against the recommended: ≥ 0.1, ≥ 1 sd (of 840); median \|ΔH₂\|, \|ΔO₂\| | synthetic O₂ bias (today's, plug, bi-Gaussian shapes); detected at 3 sd | time |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| recommended | ×0.74 [0.60, 0.87]; ×0.91 [0.80, 0.96] | ×0.78 | ×0.88, ×0.54 | 2.751, 3.145 | ×0.98 | — | +0.15, +0.41, +0.05 %; 42 % | ×0.74 |
| priors' sd ×0.5 | ×0.70 [0.56, 0.84]; ×0.81 [0.73, 0.86] | ×0.71 | ×0.82, ×0.56 | 2.783, 3.071 | ×0.83 | 664, 86; 0.21, 0.43 sd | +0.09, +0.20, +0.04 %; 46 % | ×0.74 |
| priors' sd ×2 | ×0.81 [0.63, 0.95]; ×0.93 [0.83, 0.99] | ×0.81 | ×0.96, ×0.73 | 2.734, 3.128 | ×1.21 | 623, 82; 0.16, 0.45 sd | +0.07, +0.43, +0.01 %; 28 % | ×0.85 |
| coupling sd 0.3 | ×0.71 [0.58, 0.86]; ×0.86 [0.79, 0.94] | ×0.67 | ×0.67, ×0.64 | 2.759, 3.065 | ×0.99 | 408, 22; 0.12, 0.08 sd | | ×0.82 |
| coupling sd 1 | ×0.85 [0.69, 0.97]; ×0.97 [0.89, 1.02] | ×0.90 | ×0.98, ×0.89 | 2.748, 3.136 | ×0.98 | 377, 13; 0.11, 0.07 sd | | ×0.92 |

- **Nothing inflates and nothing biases** over a factor 2 of the priors and 0.3–1 of the coupling:
  every pooled T stays at or below today's (×0.70–0.97), and the synthetic O₂ within +0.0–0.5 %.
- **The areas feel the priors at the level of a fraction of their sd:** a factor 2 either way moves
  them by 0.2–0.45 sd in median, and O₂'s own sd by ×0.83–1.21 (a shape held tighter leaves the area
  less uncertain). Wider priors lose power (28 % at 3 sd against 42 %) and time (×0.85).
- **The coupling's strength moves the thresholds** (H₂ ×0.71 at sd 0.3, ×0.85 at sd 1) more than the
  areas (0.1 sd). sd 0.5 is the middle: a factor 1.65 between two peaks' lengths (one sd) adds ½ to
  the cost, about what the free fits' spread between H₂, O₂ and S310 is (shape.md §4.3: O₂/H₂ T 0.66,
  S310/O₂ τ1 0.34).

### 2.2 Accuracy and power on synthetic data (`synth.mjs`)

As shape.md §5: each generator's best fit of 2 chromatograms a file (20), the gas set to 0, 3 and
10 times its sd and its fitted area, synthetic correlated noise, 6 noises each, fitted by each
model's free fit. Bias at the fitted level in % (median), detection at 3 sd at the blanks' 95th
percentile:

| generator | gas | today's | `plugs` | `plugr` + `limRG` | + `cplG5` | + `cpl5` | recommended | recommended, priors ×0.5 | ×2 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| today's (`mix`) | H₂ | −0.01 %, 63 % | −0.03 %, 66 % | −0.03 %, 67 % | −0.03 %, 68 % | −0.04 %, 69 % | −0.03 %, 70 % | −0.04 %, 68 % | −0.02 %, 68 % |
| | O₂ | +0.23 %, 23 % | +0.06 %, 31 % | +0.11 %, 43 % | +0.10 %, 48 % | +0.09 %, 50 % | +0.15 %, 42 % | +0.09 %, 46 % | +0.07 %, 28 % |
| `plugs` | H₂ | +0.06 %, 68 % | −0.01 %, 68 % | −0.01 %, 68 % | −0.02 %, 72 % | −0.03 %, 70 % | −0.02 %, 71 % | −0.01 %, 70 % | −0.02 %, 71 % |
| | O₂ | +0.53 %, 58 % | +0.41 %, 49 % | +0.50 %, 64 % | +0.49 %, 67 % | +0.31 %, 68 % | +0.41 %, 67 % | +0.20 %, 68 % | +0.43 %, 68 % |
| `bg` | H₂ | −0.13 %, 58 % | −0.14 %, 64 % | −0.15 %, 66 % | −0.15 %, 66 % | −0.16 %, 67 % | −0.13 %, 68 % | −0.17 %, 68 % | −0.12 %, 66 % |
| | O₂ | +0.17 %, 33 % | −0.16 %, 29 % | −0.02 %, 41 % | −0.01 %, 44 % | −0.00 %, 48 % | +0.05 %, 48 % | +0.04 %, 47 % | +0.01 %, 45 % |
| `plugs` + `shareAllS` | H₂ | +0.11 %, 62 % | +0.04 %, 61 % | +0.04 %, 65 % | +0.02 %, 68 % | +0.02 %, 67 % | +0.02 %, 68 % | +0.03 %, 69 % | +0.05 %, 67 % |
| | O₂ | −3.82 %, 32 % | −3.41 %, 28 % | −4.35 %, 33 % | −4.25 %, 33 % | −4.35 %, 38 % | −4.32 %, 43 % | −4.31 %, 43 % | −4.21 %, 43 % |

- A median bias is good to about ±0.4 % at the fitted level (shape.md §5).
- **The shared plug's own shape is read 3.4–4.4 % low by every free model, today's included.** Its
  O₂ carries a tail the shared lengths impose, which the free models give to the step and S310:
  the converse of shape.md's +3–5 % of the shared model on the others' shapes. It tells the shared
  model's scale from the free models', not one free model from another.
- At 10 sd every model detects 95–100 %.

## 3. The time

### 3.1 Where the time goes (`plugcheck.mjs`, a CPU profile)

One peak on 291 points (a window's), µs a call, each call at new parameters unless "kept":

| shape | evaluation (F) | Jacobian (F and its 8 columns) | Jacobian, the values kept from the evaluation |
|---|---:|---:|---:|
| today's (peakInto, peakGrad: four EMGs) | 45.0 | 60.9 | 18.0 |
| plugShape (shape.md's `plugs`) | 76.0 | 85.2 | 49.9 |
| `plugFast`, lengths in seconds | 17.0 | 20.1 | 6.8 |
| `plugFast`, lengths relative to σ (`plugr`) | 18.1 | 20.1 | 6.3 |

One least-squares fit of a synthetic three-peak window (the engine's window, step and baseline,
white noise; each model from its generic start, no robust pass), ms:

| model | parameters | evaluations, Jacobians | the fit | of it the model | the solver a Jacobian | the solver's share |
|---|---:|---:|---:|---:|---:|---:|
| today's | 29 | 17, 16 | 20.4 | 4.3 | 1.01 | 79 % |
| `plugs` | 29 | 26, 25 | 30.1 | 10.3 | 0.79 | 66 % |
| `plugs`, `plugFast`'s terms | 29 | 26, 25 | 23.1 | 3.8 | 0.77 | 83 % |
| `plugr` | 29 | 12, 12 | 10.2 | 1.6 | 0.71 | 84 % |
| `plugr`, S310 one tail and no slope | 26 | 13, 13 | 10.0 | 3.0 | 0.54 | 70 % |
| … and O₂ no slope | 23 | 15, 15 | 9.3 | 3.2 | 0.41 | 66 % |

(The model's share rises with held parameters only through the harness's reduction, which maps the
full Jacobian onto the free columns; the engine would drop them directly.)

- **The solver, not the model, takes the time.** In a CPU profile of 20 chromatograms with their
  noise fits, svdThin (the trust region's QR and one-sided Jacobi SVD, once an iteration) is 64 % of
  today's engine and 57 % of `plugs`; emgInto, plugShape and the erfc 15–25 %. On one synthetic
  window an iteration's solver costs 0.6–1.1 ms against 0.1–0.2 ms for the model's evaluation and
  Jacobian.
- So the time follows the iterations and the parameters (the SVD grows as n² to n³), much more than
  the cost of a term.
- **The terms are cheap anyway** (`plugFast`). One Gaussian factor E = exp(−u²/2σ²) a point a pulse
  edge serves the edge's Gaussian, Φ (erfc = erfcx·E) and both tails' EMGs (c(2X − E·erfcx(−z))
  where z < 0); the tails' exponentials X are one a point a tail, the two edges' e^(T/τ) apart; the
  points 10σ before the pulse are 0 and the Gaussian factors past 10σ are dropped (below 2e−22). The
  values are kept for the Jacobian at the same point, which then takes no exponential. Against
  plugShape it agrees to 3e−10 of each column's scale, and the relative form agrees with central
  differences to 9e−8 (their error).
- **Not worth it: a faster SVD.** Preconditioning the Jacobi with a second QR does not cut its
  sweeps (7 → 8 in median on 1 117 captured systems), and a looser rotation threshold (1e−10) saves
  10 % of the sweeps. Either would change today's engine as much as the plug's.

### 3.2 The speedups (`bench.mjs`, interleaved)

`bench.mjs`: 20 chromatograms (2 a file), their noise fits capped at 4 a gas, 3 rounds interleaved on
one thread. Time against today's engine (below 1: faster); the steps are cumulative:

| engine | time: all [range] | run files | standards |
|---|---:|---:|---:|
| today's (v626) | ×1 | ×1 | ×1 |
| `plugs` (shape.md) | ×1.70 [1.63, 1.73] | ×1.54 | ×2.06 |
| `plugs` with `plugFast`'s terms (`plugsf`) | ×1.26 [1.25, 1.26] | ×1.16 | ×1.42 |
| `plugr`: relative lengths, today's priors | ×1.23 [1.18, 1.24] | ×1.36 | ×0.96 |
| + the gases' limits (`limRG`) | ×0.96 [0.95, 0.98] | ×1.23 | ×0.41 |
| + the coupling (`cpl5`) | ×0.75 [0.74, 0.78] | ×0.96 | ×0.32 |
| + S310 one tail, no slope | ×0.67 [0.65, 0.68] | ×0.83 | ×0.33 |
| + ftol 1e−6 | ×0.55 [0.53, 0.57] | ×0.69 | ×0.26 |
| + rebound: **the recommended model** | **×0.54 [0.53, 0.55]** | **×0.68** | **×0.26** |
| + warm noise fits and refits (§3.3, not used) | ×0.46 [0.45, 0.47] | ×0.61 | ×0.18 |
| the same with `cplG5` | ×0.59 [0.57, 0.65] | ×0.75 | ×0.28 |
| `plugs` + `shareAllS` (shape.md's shared plug) | ×0.75 [0.73, 0.76] | ×0.96 | ×0.33 |

- **The model's terms** (`plugFast`) take a quarter off `plugs` (×1.70 → ×1.26) with the same
  minima.
- **The limits and the coupling** take most of the rest: the noise fits stop wandering, and the large
  O₂ standards, whose noise fits wandered most, become 3–4 times faster than today's.
- **The bench weighs the standards more than a project does** (2 of 20 jobs, their noise fits as
  many as a run's): the full integration's cpu is ×0.74 (run files ×0.76, standards ×0.64), and on
  the user's machine a project would take about three quarters of today's time.

How each one changes the results (free fits against the configuration before it; `aic.mjs`; the
twin "start × (1 + 1e−7)" for scale: 4 of 840 run areas move by ≥ 0.1 sd, 2 by ≥ 1 sd):

| change | evaluations (runs, standards) against before | run areas moved ≥ 0.1, ≥ 1 sd (of 840) | standards' (of 42) | verdict |
|---|---:|---:|---:|---|
| `plugFast` for plugShape (same model) | ×1.00, ×1.15 | 0, 0 (median 3e−12 sd) | 0, 0 | the same minima |
| relative lengths + today's priors (`plugr`) | ×0.86, ×0.85 | — (another model) | — | §2 |
| the gases' limits (`limRG`) | ×1.00, ×0.50 | — | — | the noise fits: §2 |
| the coupling (`cpl5`) | ×0.94, ×0.75 | — | — | §2 |
| S310 one tail, no slope | ×0.96, ×0.83 | 0.10, 0.06 sd in median | 0.10, 0.14 sd in median | preferred by AIC in 420 of 420 runs (§1.4) |
| ftol 1e−6 (`tolF6`, every fit) | ×0.86, ×0.86 | 6, 1 (on `cpl5`) | 3, 1 | statistically the same: within gc-analytic's C1 (99th percentile < 0.1 sd) |
| ftol, xtol, gtol 1e−6 (`tol6`) | ×0.71, ×0.51 | 45, 2 | 12, 6 | fails C1 (5 % of the areas ≥ 0.1 sd): not used |
| ftol, xtol, gtol 1e−7 (`tol7`) | ×0.87, ×0.62 | 11, 0 | 6, 1 | at C1's edge |
| the robust pass to 1e−4 (`tolR4`) | ×0.89, ×0.63 | 18, 16 | 2, 2 | other minima: 6 runs with S310 < 0 (against 2): not used |
| the robust pass capped at 50 (`rob50`) | ×0.95, ×1.02 | 2, 0 | 5, 3 | little gain |
| a linear start (areas, step and baseline solved for the generic shapes, `lin`) | ×1.16, ×0.67 | 49, 31 | 18, 10 | other minima, slower in the runs: not used |
| x_scale of lT and κ 0.5, 0.3 (`xsP`) | ×1.00, ×1.13 | 10, 2 | 8, 5 | no gain |
| warm noise fits and refits (`warm`) | noise ×0.77, refits ×0.68 | the free fits unchanged | | §3.3: consistent in distribution, not by construction; not used |

### 3.3 The warm start of the noise fits, checked

A noise fit from the chromatogram's own fit (every peak but the gas's at its fitted values, the
gas's peak from the generic start) takes 23 % fewer evaluations. The chromatogram's own fit starts
from the generic start, so the two estimators could differ, and with them the false rate. Measured:
- **On the user's data, the same placements** (`compare.mjs` C3, the recommended model cold against
  warm): no KS test rejects (0 of 20 file and gas pairs, smallest p 0.50). But 67–88 % of the
  individual noise areas change, and the pooled T moves by ×1.03 [0.97, 1.20] (H₂) and ×1.00
  [0.87, 1.07] (O₂): up to 2 of T's bootstrap sd in a run file, and the standards' own T (the
  largest of 19) by up to ×3. C3's bound (0.25 of T's bootstrap sd) fails.
- **On synthetic blanks** (`synth.mjs --null`: 80 chromatograms from four shapes, 10 blanks each
  fitted cold, 4 noise fits each, cold and warm on the same pieces, T over each chromatogram's 40):

  | gas | chromatograms × blanks | false rate at T: cold noise fits; warm | T warm / T cold: median [min, max] | KS p < 0.05 (warm against cold, a chromatogram's 40) | warm − cold > 0.1 of the noise RMS |
  |---|---:|---:|---:|---:|---:|
  | H₂ | 80 × 10 | 4.9 %; 6.4 % | ×1.00 [0.77, 1.17] | 0 of 80 | 18.8 % |
  | O₂ | 80 × 10 | 6.3 %; 7.2 % | ×1.00 [0.57, 1.69] | 0 of 80 | 16.8 % |

  (T the 2nd largest of 40: 2/41 = 4.9 % expected.)

  The warm false rate is about 1 point above the cold one for both gases, at the edge of the
  binomial noise (±0.8 point), the same way for both.
- **So the warm start is not used.** It saves 7 % of the time (×0.93 in the full integration) and
  is consistent only in distribution. The recommended model is fast enough without it, and every fit
  keeps the generic start: the noise areas are the chromatogram's estimator by construction.

## 4. The remaining multiple minima (`minima.mjs`)

Per chromatogram, the five ends of the varied starts ranked by cost; "competing" when a lower end is
more than 1 apart in cost, or within 1 but with H₂ or O₂ 0.5 sd apart. For those, the parameter that
moves most between the two lowest (in its prior's sd; μ in 0.1 s; the area in its sd):

| model | set | n | within 0.01 / within 1 | competing | gap: median | \|ΔO₂\| / sd: median | \|ΔH₂\| / sd: median | the parameter moving most (count) |
|---|---|---:|---:|---:|---:|---:|---:|---|
| `plugs` | runs | 420 | 230 / 318 | 115 | 4.7 | 0.81 | 0.32 | H₂ μ 26, O₂ A 24, S310 A 21, O₂ μ 17, O₂ τ2 9 |
| `plugr` | runs | 420 | 338 / 348 | 77 | 86.5 | 3.30 | 1.93 | S310 A 51, O₂ A 9, H₂ μ 6 |
| `plugr` + `limRG` | runs | 420 | 356 / 364 | 58 | 45.1 | 2.18 | 1.85 | S310 A 33, H₂ μ 7, O₂ A 7 |
| … + `cplG5` | runs | 420 | 354 / 365 | 60 | 46.8 | 2.31 | 1.87 | S310 A 34, O₂ A 8, H₂ μ 6 |
| … + `cpl5` | runs | 420 | 371 / 385 | 39 | 5.0 | 0.41 | 0.98 | H₂ μ 11, S310 A 7, O₂ μ 6, O₂ A 6, H₂ T 5 |
| recommended | runs | 420 | 284 / 382 | 44 | 4.2 | 0.65 | 1.06 | H₂ μ 13, O₂ A 8, S310 A 6, O₂ μ 6, H₂ T 5 |
| recommended | standards | 21 | 2 / 5 | 16 | 5.1 | 0.55 | 1.06 | H₂ μ 9, S310 A 3, O₂ A 3 |

- **The priors remove most of `plugs`' minima**, but leave S310's: without coupling, S310's area
  trades with O₂'s tail (S310 A in 33–51 of the competing runs, gaps of 45–87, far above the best:
  those are poor starts, not near-ties).
- **The coupling resolves S310's trade** (7 left): its lengths are held near O₂'s, so it can no
  longer take O₂'s tail. What remains are near-ties (gap 4–5) where H₂'s position or T moves
  against its shoulder (H₂ μ 11–13, H₂ T 5), and O₂'s area against its tail.
- ftol 1e−6 lowers the "within 0.01" count (the ends stop up to a few 1e−3 apart), not the "within 1"
  one.
- **The large standards keep their minima** (16 of 21 competing). There the plug misfits (§5.3), and
  the misfit is shared between H₂'s position (an absent H₂) and O₂'s tail.

## 5. The full pipeline with the recommended model, against v626

### 5.1 What the app reports (`full.mjs`, `thresholds.mjs`, `../gc-analytic/scripts/compare.mjs`)

| | recommended | `plugs` (shape.md) |
|---|---:|---:|
| reported run areas moved ≥ 0.1, ≥ 1 sd: H₂ (of 392); O₂ (of 419) | 357, 31; 321, 26 | 335, 47; 393, 83 |
| reported run areas, median change (both detected): H₂; O₂ | −0.41 sd (−0.08 %); −0.19 sd (−0.33 %) | |
| standards' reported O₂ moved ≥ 1 sd (of 21); median change | 9; −0.005 % | 11 |
| the 3 H₂ standards' H₂ | +0.13 to +0.22 % (7.6 sd in median) | +0.13 to +0.23 % |
| decisions changed | 7 H₂, all borderline (below) | 4 H₂ |
| pooled T by run file: H₂; O₂ | ×0.74 [0.60, 0.87]; ×0.91 [0.80, 0.96] | ×1.23 [1.16, 1.41]; ×1.12 [1.01, 1.26] |
| pooled U (H₂) | ×0.78 [0.65, 0.86] | ×1.58 [1.41, 1.85] |
| standards' own T, median (H₂; O₂) | ×0.88; ×0.54 | ×1.54; ×1.44 |
| H₂ detected in the O₂ standards (H₂ absent: real blanks) | 0 of 18 | 1 of 18 (as today) |
| noise areas: KS rejects (of 20) | 1 | 1 |
| `CALS_filtrato` O₂ line: Δslope, Δintercept / SE | 0.25, 0.07 | 0.24, 0.07 |
| H₂ line through 0; with the O₂ standards as blanks: Δslope / SE | 0.77; 2.21 | 0.79; 2.17 |
| k / sd (H₂, O₂) | 1.53, 0.88 | 1.39, 1.29 |
| rates by k / sd (H₂, O₂) | 0.49, 0.90 | 0.36, 1.37 |
| rates and production through the lines / sd (H₂, O₂) | 25.5, 5.05 | 25.7, 6.0 |
| χ²ᵣ of the free fits higher / lower; median change | 256 / 185; +0.27 % | 152 / 289; −0.8 % |
| S310 < 0 shown (rebound) | 0 (S310 < 0 in 1 free fit, refitted) | 0 |
| cpu, 4 workers: all; run files; standards | ×0.74; ×0.76; ×0.64 | ×1.96; ×1.81; ×2.66 |
| wall, 3 workers, all 10 files (today's 329 s) | 218 s (×0.66) | |

(k and the rates: their largest change over the 9 run files against the injections' scatter, as in
README §3.1. A rate through the lines follows a line's slope, which the 3 H₂ standards pin far less
tightly than a run pins its rate.)

The 7 decisions, each within |ΔA| + |ΔT| of T (gc-analytic's "borderline"):
- not detected → detected: 2026.03.02 #2 (A − T = −1 % of today's T), 2026.03.03 #5 (−39 %) and #8
  (−23 %), 2026.11.19 #2 (−17 %) and #7 (−5 %): the lower pooled thresholds;
- detected → not detected: 2026.11.16 #6 (+3 %), and `CALS_filtrato` #21, the O₂ standard whose H₂
  today's engine detects (+81 % of its own T), absent there.

### 5.2 Which way the areas moved

The run areas move down in median (O₂ −0.33 %, H₂ −0.08 %; the free fits against today's best known
minima: O₂ −0.41 %, H₂ −0.20 %). On the synthetic chromatograms (§2.2), today's model reads O₂
+0.23, +0.53 and +0.17 % on today's, the sloped plug's and the bi-Gaussian shapes, the recommended
model +0.15, +0.41 and +0.05 %: it is 0.08–0.12 % nearer the truth on each, in the same direction
as the move. The move on the real data is larger than that; the rest is the two shapes reading the
real tails differently, which no generator here can arbitrate (on the shared plug's shape every free
model reads 3.4–4.4 % low, today's included).

### 5.3 The large standards: the sloped plug's limit

The 3 H₂ standards (H₂ about 34 000) and the 3 largest O₂ standards (about 96 000) are fitted
worse by every sloped plug, `plugs` included (shape.md's medians hid it):

| standards | χ²ᵣ: today's best | `plugs` | recommended | κ (recommended) | area against today's best |
|---|---:|---:|---:|---:|---:|
| the 3 H₂ (H₂ ≈ 34 000) | 2.2, 2.5, 2.8 | 5.9, 6.1, 5.3 | 5.9, 6.1, 5.3 | −1, −1, −1 | H₂ +0.23, +0.16, +0.12 % |
| the 3 largest O₂ (O₂ ≈ 96 000) | 3.5, 3.4, 3.9 | 13.0, 18.6, 14.6 | 16.0, 21.5, 17.0 | −1, −1, −1 | O₂ +0.08, +0.11, +0.14 % |

- κ sits at −1, a triangle with its apex at the front: a linear slope cannot lean further. Limits of
  ±2 (a pulse negative at its back edge) leave κ at −1 and χ²ᵣ as it is (`kap2`): the large peaks'
  front is steeper than a linear pulse can draw, not cut by its limit.
- The areas are 0.1–0.2 % high, 6–20 of their sd. That is the H₂ line's move with the O₂ standards
  as blanks (2.21 SE): the 3 H₂ standards' areas make 2.17 SE of it and the blanks' H₂ 0.04 SE (the
  blanks pin the intercept, so the slope's SE is 0.08 % of the slope). Through 0 the same move is
  0.77 SE.
- The cure would be a pulse that can lean further (an exponential top, e^(−λs/T), any λ, whose
  convolution is again EMG terms). It was not built here.

## 6. The two-model hybrid (comparator, `hybrid.mjs`)

Decided by the shared plug (`plugs` + `shareAllS`: its free fit's area against its own noise
areas: the decision, T and U); reported from the free sloped plug (`plugs`, its free fit where the
shared model detects, else its refit with the gas held at 0).

| | hybrid | recommended single model |
|---|---:|---:|
| decisions changed against the single model | 3 H₂, all within 15 % of T | — |
| decisions changed against today's | 8 H₂ | 7 H₂ |
| pooled T (the shared model's): H₂; O₂ | ×0.79 [0.71, 1.06]; ×0.81 [0.75, 0.97] | ×0.74 [0.60, 0.87]; ×0.91 [0.80, 0.96] |
| detected at 3 sd (O₂, H₂), synthetic, today's shape: the shared model's | 55 %, 66 % | 42 %, 70 % |
| detected by the shared model while the free area is ≤ 0 | 0 | — |
| … while the free area is below the shared T | 1 H₂ (1 % below) | — |
| not detected by the shared model while the free area is above the free model's own T | 2 H₂ | — |
| the shared model's area over the free one's where both detect (O₂: runs, standards) | ×1.052, ×1.000 | — |
| cpu against today's | ×1.16 | ×0.74 |

- **Its power is the shared model's:** a 3 sd O₂ on today's shape is detected in 55 % of the cases
  (the single model 42 %), but the shared model reads the synthetic O₂ 3.2–5.0 % high on today's, the
  plug's and the bi-Gaussian shapes, so that power is partly its bias.
- **It decides almost as the single model does** (3 borderline H₂ apart), with few inconsistencies
  (3 H₂ of 420 where the two models disagree about the same chromatogram).
- **But U is on the wrong scale for O₂:** the shared model reads the runs' O₂ 5.2 % higher than the
  free model, so a limit U of a not-detected O₂ would be 5 % high against the reported values. H₂'s
  scales agree (×0.9995).
- **It is slower:** two models, the shared one's noise fits and the free one's free fits and refits:
  ×1.16 today's, ×1.57 the single model's.
- The single model needs neither: its decision and its value come from the same fit.

## 7. Recommended

**One model: the sloped plug with its lengths relative to σ, today's priors and limits, the soft
coupling of the three peaks' lengths, S310 with one tail and no slope, ftol 1e−6, S310 by rebound**
(`plugr`, `limRG`, `cpl5`, `tail1S`, `flatS`, `tolF6`, `rebound`).

| | today's (v626) | recommended |
|---|---:|---:|
| parameters a window | 29 | 26 |
| dead parameter or swap | yes (dm at fc = 0, fc at dm = 0) | none (κ regular at 0) |
| varied starts within 1 / single path > 1 above (runs, of 420) | 86 / 150 | 382 / 17 |
| fragile: runs (≥ 1 sd), standards | 17 (10), 8 | 9 (4), 11 |
| χ²ᵣ runs, standards; AIC prefers it | 2.67, 2.68 (best known); — | 2.75, 3.15; 345 of 420 |
| O₂ bias on synthetic shapes (today's, plug, bi-Gaussian) | +0.23, +0.53, +0.17 % | +0.15, +0.41, +0.05 % |
| detected at 3 sd, today's shape (O₂, H₂) | 23 %, 63 % | 42 %, 70 % |
| pooled T (H₂; O₂) | ×1 | ×0.74; ×0.91 |
| false detections: synthetic blanks; real blanks (H₂ in the O₂ standards) | 5 % by construction; 1 of 18 | 4.9–6.3 %; 0 of 18 |
| time (interleaved; full integration) | ×1; ×1 | ×0.54; ×0.74 |

What it costs:
- every reported area moves (31 of 392 H₂ and 26 of 419 O₂ by ≥ 1 sd), 7 borderline H₂ decisions
  change, and the thresholds fall;
- the large standards are fitted worse (χ²ᵣ 5–6 for the 3 H₂ standards, 16–22 for the 3 largest
  O₂), their areas 0.1–0.2 % high: the H₂ line moves by 0.77 SE through 0 (2.2 SE with the O₂
  standards as blanks), the O₂ line by 0.25 SE (§5.3).

Not recommended:
- the gases-only coupling (`cplG5`): the same accuracy, T ×0.82 and ×1.01, slower (×0.90);
- the warm noise fits (§3.3), the looser tolerances (`tol6`, `tolR4`), the linear start;
- the hybrid (§6): slower, and U on the shared model's scale.

### 7.1 Implementation plan (`gc-tcd.js`, ENGINE_ID `tcd-8`)

1. **The peak model** (replacing `peakInto`, `peakGrad`, `termsOf`'s four EMGs and `physical`'s
   mixture): `plugFast` with relative lengths, its cache of the κ-free values, about 90 lines.
   SHAPE's constants become the table of §1.2: internal `ls, lT, kap, lr1, lr2, w2`; priors
   ln 0.5 ± 0.5, ln 2 ± 1, 0 ± 0.5, 0 ± 0.7, ln 4 ± 0.5, 0.07 ± 0.03; limits for a gas's peak
   0.05–1.2 s, 0.05–6, −1 … 1, 0.02–3, 0.1–8, 0–0.5; for a system peak σ to 1.5 s, T/σ and τ1/σ to
   20, (τ2 − τ1)/σ to 60, its w2 and κ held at 0 (their columns and prior rows left out). Start σ
   0.4 s, T/σ 2, κ 0, τ1/σ 1, (τ2 − τ1)/σ 4, w2 0.15.
2. **`windowProblem`**: the coupling rows, w·(L_a − L_b)/0.5 for each pair of peaks and each of
   ln T, ln τ1, ln(τ2 − τ1) (a slot held in either peak leaves its pair out), and the held columns
   dropped directly (no reduction layer), about 30 lines.
3. **`fitOnce`**: ftol 1e−6 in the least-squares pass (the robust pass as now); `fitPeaks`: the
   rebound for a system peak with a negative area (README §5.2).
4. **`apexTime`, `windowCurves`, `peakShape`**: from the new shape; the parameters a window keeps
   (`p`, 8 a peak) keep their layout, so `gc-integ-model.js` needs no change.
5. **ENGINE_ID `tcd-8`.** Every result changes, so every saved project is integrated again from its
   data as it opens (CLAUDE.md's rule): no old result is kept or shown, and no code is kept for the
   mixture.
6. **Tests:**
   - the shape and its Jacobian against a reference (`plugcheck.mjs`'s checks: plugShape's closed
     form, central differences), its area 1, T → 0 against the EMG;
   - a synthetic sloped peak recovered from either side of κ = 0, and a noise-only window whose
     absent peak stays within its limits;
   - the coupling rows' Jacobian; a system peak's held tail and slope;
   - the nudge test on synthetic windows (README §6);
   - `npm run test:update` for `tests/golden/tcdengine.json` and the `integmodel` digests.
7. **The acceptance check before the push:** `run.mjs`, `thresholds.mjs`, `full.mjs` and
   `compare.mjs` on the user's data against `tcd-7`, as §5.

## 8. Scripts (`scripts/`)

| script | what it does |
|---|---|
| `fit-core.part.js` | `plugFast` (the fast sloped plug, in seconds or relative to σ), `plugCache`, the kinds `plugsf` and `plugr`, the options `couple`, `priorScale`, `xs`, `tol`, `tolRobust`, `ctx` (options for the noise fits or the refits only), `noRobust`, `warm` (`warmNoise`, `warmHeld`), `lib` for every kind |
| `engine.mjs` | the options by name (`plugr`, `limRG`, `cpl5`, `tail1S`, `flatS`, `tolF6`, `warm`, …); the warm starts patched into `noiseAreas` and `heldFits` (nothing without the option) |
| `plugcheck.mjs` | §3.1: `plugFast` against plugShape and central differences; one evaluation and Jacobian timed; the solver's share of a fit (synthetic windows, no user data) |
| `thresholds.mjs` | §2, §5: the pooled and own T and U, the noise areas' RMS, detections, the real blanks, evaluations by caller |
| `aic.mjs` | §1.4, §3.2: models with parameters held (or other options) against a base, per chromatogram; the areas moved |
| `minima.mjs` | §4: the competing minima of the varied starts and the parameter moving most |
| `hybrid.mjs` | §6: the two-model hybrid from two full integrations |
| `synth.mjs --null` | §3.3: synthetic blanks fitted cold, their noise fits cold and warm on the same pieces |
| `shape.mjs --lengths` | the plug's lengths, `plugr`'s taken back to seconds |
| `lib.mjs` | `ks` added (two-sample Kolmogorov–Smirnov) |

To reproduce, from `scripts/` (DATA, OUT as in README):

```sh
node plugcheck.mjs OUT
R=plugr,limRG,cpl5,tail1S,flatS,tolF6,rebound
for s in "" plugs plugr plugr,limRG plugr,limRG,cplG5 plugr,limRG,cpl5 $R plugr,limRG,cplG5,tail1S,flatS,tolF6,rebound $R,warm plugs,shareAllS $R,ps05 $R,ps2 $R,cpl3 $R,cpl1; do
  node run.mjs DATA OUT --spec=$s --save=full-${s//,/+}; done                # full integrations
node thresholds.mjs OUT full- full-plugs full-plugr full-plugr+limRG full-plugr+limRG+cplG5 full-plugr+limRG+cpl5 full-${R//,/+}   # §2, §5
node full.mjs OUT full- full-${R//,/+}; node ../../gc-analytic/scripts/compare.mjs DATA OUT full- full-${R//,/+}
node ../../gc-analytic/scripts/compare.mjs DATA OUT full-${R//,/+} full-${R//,/+}+warm       # §3.3
for m in "" plugs plugr plugr,limRG plugr,limRG,cplG5 plugr,limRG,cpl5 $R startsVar startsEsc; do   # free fits, twins, varied starts
  for t in "" recip scale nudge nudgeM nudge7 nudge7M nudge5 startsVar; do
    node run.mjs DATA OUT --free --spec=$m${t:+,$t} --save=f-${m//,/+}${t:++$t}; done; done
node shape.mjs OUT --models=plugs,plugr,plugr+limRG,plugr+limRG+cplG5,plugr+limRG+cpl5,${R//,/+} --twins=recip,scale,nudge,nudgeM,nudge7,nudge7M,nudge5 --lengths=plugs,plugr+limRG
node minima.mjs OUT --models=plugs,plugr,plugr+limRG,plugr+limRG+cplG5,plugr+limRG+cpl5,${R//,/+}
B=plugr,limRG,cpl5; for x in tail1S flatS tail1O flatO tail1H flatH tail1S,flatS tolF6 tol6 tol7 tolR4 rob50 lin xsP; do
  node run.mjs DATA OUT --free --spec=$B,$x --save=f-${B//,/+}+${x//,/+}; done
for x in tail1S flatS tail1O flatO tail1H flatH tail1S+flatS tolF6 tol6 tol7 tolR4 rob50 lin xsP; do node aic.mjs OUT f-${B//,/+} f-${B//,/+}+$x; done   # §1.4, §3.2
for m in mix plugs plugr plugr+limRG plugr+limRG+cplG5 plugr+limRG+cpl5 ${R//,/+} ${R//,/+}+ps05 ${R//,/+}+ps2 plugs+shareAllS; do
  node synth.mjs OUT --fit=$m --gens=mix,plugs,plugs+shareAllS,bg; done
node synth.mjs OUT --report --fits=mix,plugs,plugr+limRG,plugr+limRG+cplG5,plugr+limRG+cpl5,${R//,/+}
node synth.mjs OUT --null --fit=${R//,/+} --gens=mix,plugs,plugs+shareAllS,bg; node synth.mjs OUT --null-report --fits=${R//,/+}
node hybrid.mjs OUT full- full-${R//,/+} full-plugs+shareAllS full-plugs
node bench.mjs DATA OUT --specs=";plugs;plugsf;plugr;plugr,limRG;$B;$B,tail1S,flatS;$B,tail1S,flatS,tolF6;$R;$R,warm;plugr,limRG,cplG5,tail1S,flatS,tolF6,rebound;plugs,shareAllS" --rounds=3
node run.mjs DATA OUT --spec= --workers=3 --save=w3-core; node run.mjs DATA OUT --spec=$R --workers=3 --save=w3-rec
```

# GC negative areas, round 3: the shape free, the noise from the chromatogram itself

Research, not part of the app: no app file is changed. Round 2 is [README.md](README.md).

## The user's constraints

1. **No negative gas areas.** H₂ and O₂ areas are never negative. S310 and the step stay
   free.
2. **The shape stays free**, for generality: other setups have other shapes, and a run may
   hold only weak peaks. No shape is fixed a priori from other chromatograms. Two options are
   judged:
   - a shape trained on the Calibration standards;
   - H₂'s shape tied to O₂'s in the same chromatogram.
3. **The noise comes from the loaded chromatogram itself.** It is found automatically over the
   whole chromatogram. One chromatogram alone, with no standards and no prior data, must be
   enough.
4. **The user's rule.** The free fit is kept.
   - An area statistically indistinguishable from the areas the chromatogram's own noise
     produces, by the same procedure, is a noise peak, positive or negative. It is reported as
     0, "not detected", with an upper limit.
   - A clearly positive area is reported as it is.
   - A clearly negative one is 0 and flagged as suspicious.

## 1. The clean-stretch detector (`scripts/r3-clean.mjs`)

### How it works

The chromatogram is cut into 10 s blocks. A block is clean when all three tests pass:

1. **Stationary noise.** Its point-to-point noise (MAD of the first differences) is within
   0.6–1.5 times the typical block's.
2. **No bump.** Once its straight line is taken out, its 1 s moving average stays within 4
   times that average's typical noise.
3. **No peak tail.** Its line's slope is not an outlier among the blocks' slopes (within 4
   MADs of their median). A slope outlier is a peak's tail; a wandering baseline gives
   slopes that are all alike.

Further steps:
- The typical scales are taken again from the clean blocks.
- Runs of clean blocks less 2 s at each end, of 20 s or more, are the clean stretches.
- **The noise model:** the stretches' autocovariance.
- **The noise windows:** window-long pieces cut from the stretches, each less its mean.
- **The fallback:** where fewer than 19 such pieces fit, the windows are drawn from the
  stretches' AR(8) model instead.

Nothing in it knows where the peaks are.

### How well it works

**On the user's 455 chromatograms:**
- It finds 650–890 s of clean noise in each (median 844 s): about 400 places for a noise
  window. It never needed the fallback.
- The noise level there against a hand-picked peak-free stretch (346–476 s): median ratio
  1.03 (0.70–1.47).
- The lag-1 correlation is 0.83 there, against 0.81 in the hand-picked stretch.
- The window's own residuals against the clean stretches (point-to-point noise): 1.00
  (0.82–1.23).

**On synthetic whole chromatograms of other setups** (`scripts/r3-setups.mjs`, no user
data): 1400 s with a drifting baseline, four kinds of noise, 12 peaks of other gases at random
places and widths, and the H₂/O₂ window at its place, 60 s later and 1.5× wider, or 40 s
earlier and 0.7× as wide.

| case | clean found (s, median) | of it where a peak still adds > ½ σ (s, median; max) | noise sd found / true |
|---|---:|---:|---:|
| white | 973 | 73; 193 | 1.26 |
| smoothed white (like the user's) | 1060 | 80; 162 | 1.09 |
| AR(1) 0.85 | 1068 | 72; 194 | 1.11 |
| wandering AR(1) 0.97 | 1016 | 89; 197 | 1.57 |
| detector loosened (k 12) | 541 | 60; 98 | 1.20 |
| only 520 s left to search | 419 | 35; 59 | 1.00 |

- **Where it errs, it errs on the safe side.** The faint tails of long peaks it lets in, and
  a wandering baseline's slow part, widen the noise (sd ×1.1–1.6). The threshold then rises:
  fewer false detections, less power. It almost never made the noise look smaller: by at most
  5 % in the worst 5 % of chromatograms.
- **Mis-tuned, or with little clean time,** it still ends at 0–8 % false detections (tables
  in `results/r3-report.md`).

## 2. The noise areas, by the same procedure

### Brute force (R1)

- Each noise window is put under the window: the chromatogram's own fit less the H₂ peak,
  plus the noise.
- The free fit is run on it exactly as on the chromatogram.
- With 19 such windows, the threshold is their largest area. A noise area of the window itself
  then exceeds it 1 time in 20 (the conformal 5 %), with no assumption on the noise
  distribution.
- **False detections at a true 0:**
  - 5 % on the user's noise (398 chromatograms, the window synthetic);
  - 3 % over the other setups (6 % in white noise).
- **Cost:** 19 free fits, about 3.0 s a chromatogram against 0.17 s today, 18 times the CPU.

### The cheap analytic route fails

The idea is a linear σ from the noise covariance (a sandwich) times a constant: c·σ_lin. The
constant would have to be universal, and it is not:

| noise | white | smoothed | AR(1) 0.85 | wandering |
|---|---:|---:|---:|---:|
| c needed (q95 of the free fit's noise areas / σ_lin) | 1.6 | 2.5 | 3.8 | 6.4 |

- The free shape's "look-elsewhere" (6 shape parameters and μ ±1.5 s fitting a bump of noise)
  grows with the noise's low frequencies. A linearised fit at an area of 0 cannot see it,
  since the shape's Jacobian vanishes there.
- On the user's noise the pooled c gives 1 % false detections and 13 % power at 10 area. In
  white noise it gives too many.
- The brute force is therefore the only like-for-like route for the free fit.

### Scans: cheap and like for like

- **The estimator:** the H₂ peak of a given shape, its μ scanned on a grid, its area and a
  straight baseline by linear least squares; the μ of least squares wins.
- **Its noise areas:** the same scan on 400 noise windows, which is dot products only, a few
  ms.
- **The shapes tried:** H₂ shaped as this chromatogram's own O₂ (μ ±1.5 s), or as the
  standards' H₂ (μ from this chromatogram's O₂ ± 0.4 s).

## 3. Results: the user's chromatograms with a synthetic window

Each run chromatogram (398) keeps its own whole trace. Its 262–332 s window is replaced by the
engine's model (H₂ at a known area, O₂ 200, S310, the step) on its own noise from 346–416 s,
and that stretch is blanked so the detector never sees it.

Each cell is: detected · bias / RMSE of the value reported (0 when not detected) · coverage of
the interval (± 1.96 s) or of the upper limit. Areas: 1 area of H₂ ≈ 0.15 ppm.

| rule | true 0 | 2.5 | 5 | 10 | 15 | 20 | 30 | 50 | negatives |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today: free fit | +2.62 / 7.9 | +2.59 / 7.4 | +2.26 / 6.9 | +2.22 / 7.8 | +2.39 / 7.7 | +2.37 / 7.5 | +1.82 / 7.0 | +1.15 / 6.8 | 184 |
| free fit clipped | +4.34 / 6.5 | +3.37 / 6.6 | +2.61 / 6.5 | +2.27 / 7.7 | +2.39 / 7.7 | +2.37 / 7.5 | +1.82 / 7.0 | +1.15 / 6.8 | 0 |
| **R1: free fit + its 19 noise fits** | 5 % · +0.81 / 4.1 · 97 % | 9 % · −1.01 / 5.4 | 13 % · −2.80 / 6.7 | 30 % · −4.61 / 10.3 · 95 % | 51 % · −4.71 / 12.4 | 64 % · −4.57 / 13.6 | 82 % · −3.57 / 14.3 | 96 % · −0.50 / 11.5 · 96 % | 0 |
| R2: free fit, threshold c·σ_lin | 1 % · +0.31 / 3.2 | 3 % · −1.75 / 5.0 | 4 % · −3.92 / 6.6 | 13 % · −6.68 / 11.2 | 23 % · −8.68 / 14.7 | 50 % · −6.50 / 15.6 | 92 % · +0.02 / 10.7 | 100 % · +1.15 / 6.8 | 0 |
| R4: H₂ shaped as its O₂ | 9 % · +0.78 / 2.7 | 13 % · −1.25 / 3.5 | 25 % · −2.55 / 5.0 | 61 % · −3.46 / 6.6 | 87 % · −3.78 / 6.4 | 97 % · −4.62 / 6.3 | 100 % · −7.10 / 8.0 | 100 % · **−12.35** / 13.0 · 38 % | 0 |
| **R4b: decided as R4, the free fit's area** | 9 % · +0.89 / 3.4 · 99 % | 13 % · −0.88 / 4.9 | 25 % · −1.96 / 6.2 | 61 % · −1.13 / 8.9 | 87 % · +0.82 / 9.0 | 97 % · +1.75 / 8.1 | 100 % · +1.82 / 7.0 | 100 % · +1.15 / 6.8 | 0 |
| R5: the standards' H₂ shape | 6 % · +0.61 / 2.5 · 98 % | 14 % · −1.11 / 3.8 | 29 % · −1.99 / 5.3 | 67 % · −1.78 / 6.6 | 92 % · −0.89 / 5.6 | 98 % · −0.87 / 5.0 | 100 % · −1.33 / 4.6 | 100 % · −2.56 / 5.4 · 95 % | 0 |
| **R5b: decided as R5, the free fit's area** | 6 % · +0.70 / 3.1 · 98 % | 14 % · −0.75 / 5.0 | 29 % · −1.60 / 6.3 | 67 % · −0.25 / 8.8 | 92 % · +1.56 / 8.4 | 98 % · +2.08 / 7.8 | 100 % · +1.82 / 7.0 | 100 % · +1.15 / 6.8 | 0 |
| bound: the true shape | 7 % · +0.64 / 2.5 | 14 % · −1.10 / 3.8 | 28 % · −1.91 / 5.5 | 66 % · −1.35 / 6.9 | 92 % · +0.02 / 5.9 | 98 % · +0.36 / 5.2 | 100 % · +0.44 / 4.5 | 100 % · +0.26 / 4.5 | 0 |

### Thresholds (median)

| | free fit (R1) | H₂ shaped as its O₂ | the standards' shape | the true shape |
|---|---:|---:|---:|---:|
| area | 16.1 | 7.9 | 8.1 | 8.5 |
| ppm H₂ | 2.4 | 1.2 | 1.2 | 1.3 |

### The cost of the free shape

- **Power:** with the free shape, half of the peaks of 15 area (2.2 ppm) are detected and
  95 % of those of about 50 area. A held shape (O₂'s, the standards', or the true one)
  detects two thirds at 10 area and over 90 % at 15.
- **Recovery:** O₂'s shape recovers close to 90 % of the gap to the true shape in power, and
  the standards' shape all of it.
- **False detections with the scans:** 6–9 % instead of 5 %. The window's noise is a little
  rougher than the far clean stretches'. A margin of ×1.2 on their thresholds brings them to
  4–5 %, for 58–61 % power at 10 area.

### Values

- **O₂'s shape is not H₂'s.** H₂ has a shoulder, O₂ none. Its areas are 25 % low at 50
  area. The O₂ shape is therefore good for deciding, not for measuring (R4b).
- **The standards' shape** reads 5 % low at 50 area: the standards (29 October) against the
  runs' November shape. In round 2 the March runs differed by 10–15 %.
  - Three standards are enough to define a shape: their six parameters agree within
    0.003–0.09.
  - But it moves with the column's state over months, so it too is better for deciding (R5b)
    than for measuring, unless the standards are recent.

### Bias near 0

Every non-negative rule pays it.

- **At a true 0:** +0.6 to +0.9 area (the 5–9 % false detections, at their size), against
  +2.6 for today's free fit and +4.3 for the clip.
- **Just above the threshold:** values are 0 more often than not, so the bias is negative:
  −4.6 at 10–20 area for R1, −1.1 at 10 for R4b and −0.25 for R5b.
- **At mid levels:** a detected value is the free fit's, with its own small positive bias
  (+1.2 to +1.8 area).

### Suspicious negatives
None were flagged at a true 0 (A < −2T − 2s), on synthetic data or on the user's.

## 4. The user's data (aggregates only; `scripts/r3-real-report.mjs`)

453 chromatograms fitted, each treated alone. Clean noise was found in all of them (median
844 s); none needed the AR fallback.

### Thresholds (median)

| | free fit (R1) | H₂ shaped as its O₂ | the standards' shape |
|---|---:|---:|---:|
| area | 15.0 (q95 43) | 8.0 | 7.9 |
| ppm H₂ | 2.2 | 1.2 | 1.2 |

### Detection

| rule | H₂ detected | H₂ not detected → 0 | O₂ detected / not | negatives | suspicious | H₂ changed by > 1 area |
|---|---:|---:|---:|---:|---:|---:|
| today: free fit | — | — | — | 13 | — | — |
| free fit clipped | — | — | — | 0 | — | 12 |
| R1: free fit + its noise | 393 | 60 | 452 / 1 | 0 | 0 | 58 |
| R1 with ×1.1 and the local noise | 387 | 66 | 452 / 1 | 0 | 0 | 64 |
| R4b: decided with O₂'s shape | 400 | 53 | 452 / 1 | 0 | 0 | 51 |
| R5b: decided with the standards' shape | 401 | 52 | 452 / 1 | 0 | 0 | 50 |

The one O₂ not detected is the negative one of round 1, in a file whose table has no O₂ column.

### Blanks: H₂ in the 30 O₂ standards (the GC table says 1.2 ppm)

| rule | detected | mean value (area) | upper limit when not detected (ppm, median) |
|---|---:|---:|---:|
| today: free fit | — | 3.87 | — |
| R1 | 3 | 2.39 | 4.0 |
| R4b | 1 | 1.02 | 2.9 |
| R5b | 1 | 1.02 | 2.6 |

### Downstream

- **O₂ calibration line, H₂ through 0, k from the table:** unchanged for every rule.
- **The H₂ line with the blanks as level 0:** intercept 0.57 ppm today, 0.35 (R1), 0.15
  (R4b, R5b).
- **Production Rate:**
  - active runs: unchanged (≤ 0.01 %);
  - the 0 mg run, whose H₂ is real but small (about 5 ppm): −8.6 % with R1 (the free
    threshold declares many of its injections "not detected"), −1.1 % (R4b), −0.9 % (R5b).
  - With the values themselves taken from the held shapes instead (R4, R5): −16.8 % and
    −7.4 %, the shape mismatch.

### Cost
- The free fit: 172 ms a chromatogram.
- Its 19 noise fits: 3.0 s.
- The scans and the clean-stretch search: a few ms.

## Recommendation

1. **The user's rule as refined (R1) works as specified.**
   - It never gives a negative area and gives 5 % false detections at a true 0 by
     construction.
   - It needs nothing but the chromatogram itself, the shape free.
   - It flags truly negative fits.
   - **Its price is power and time.** The threshold is about 2.2–2.4 ppm H₂ (about 7 ppm
     for 95 % detection, against about 3 ppm for R4b and R5b), and each chromatogram costs
     about 3 s of CPU (×18; a 50-injection run about 50 s on 3 workers).
   - On a run of small real H₂ (the 0 mg run) it reports 8.6 % less production, since
     detectable-but-small peaks are zeroed.
2. **Better, and still within the one chromatogram: R4b.** The decision is taken with H₂
   shaped as its own O₂ (a scan, its noise areas cheap); the value is the free fit's.
   - The threshold halves (1.2 ppm) and the power at 1.5 ppm doubles (61 % against 30 %).
   - The 0 mg run moves by −1.1 % only.
   - The 19 noise fits are no longer needed when O₂ is clear (≥ 45 area: always, in the
     user's runs), so the cost falls back to about today's.
   - Where O₂ is weak, the chromatogram falls back to R1.
   - It needs a ×1.2 margin on the scan's threshold for 5 % false detections; without it,
     9 %.
3. **With standards, R5b** (the decision by the standards' H₂ shape) is as good or slightly
   better (67 % power at 10 area, 6 % false detections). Three standards are enough. Their
   shape should be recent (months move it by 5–15 %), and it is only used to decide, never to
   measure.
4. **Rejected:**
   - the analytic threshold c·σ_lin (no universal c);
   - values taken from a borrowed shape (−25 % with O₂'s, −5 to −15 % with the standards');
   - the hard bound and the clip of rounds 1–2.

### What the user would see
- No negative H₂ or O₂ area.
- Each weak area is either its free-fit value (detected), or "0 · not detected · < U ppm",
  with U the upper limit (about 2.6–4 ppm on their blanks).
- A rare "suspicious: negative beyond the noise" mark points to a fit problem.
- On their data 50–60 H₂ values become "not detected" (blanks and first injections), and
  1 O₂.
- Strong peaks, k, the calibration lines and the active runs do not move.

### Implementation cost (R4b, with R1 as its fallback)
- **Engine:**
  - the clean-stretch search over the whole chromatogram;
  - the scans and their noise areas;
  - R1's 19 noise fits where O₂ is weak.
- **Engine-level knock-ons:** a new `ENGINE_ID` (every project integrated again once), the
  goldens written anew.
- **Results:** they gain "detected", the threshold and the upper limit (and "suspicious").
- **UI:** "not detected · < U" in the Integration card, open points in the overview, CSV
  columns.
- **Downstream:** calibration and Production Rate unchanged in code.

## Reproduce

From `scripts/`, with DATA the folder of the `_TCD.csv` files and their tables, and OUT a
folder outside the repository:

```sh
node r3-setups.mjs OUT 4 12          # other setups, wholly synthetic (≈ 3 min on 4 cores)
node r3-transplant.mjs DATA OUT 4    # the user's chromatograms, synthetic window (≈ 7 min)
node r3-real.mjs DATA OUT 4 CALS     # the user's chromatograms (≈ 7 min)
node r3-report.mjs OUT               # results/r3-report.md
node r3-real-report.mjs OUT          # §4's tables (aggregates only; its report at 14b6124: results/r3-real-report.md)
```

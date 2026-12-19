# GC negative areas, round 4: noise pooled over a series, and a fixed shape from the standards

Research, not part of the app: no app file is changed. Rounds 2 and 3 are
[README.md](README.md) and [round3.md](round3.md).

## The data

- **The user's runs:** 453 chromatograms, as in rounds 2–3.
- **A new calibration:** 21 injections, recorded 29 Oct – 3 Nov 2026, each 2160 s long.
  - H₂ at 0.5 % (3 injections);
  - O₂ at 0.2, 0.5, 1, 2, 5 and 10 % (3 each).
  - Its table rows are in the order of its chromatograms, but not in time order once (the 5 %
    standards come after the 10 % ones). Matched by index, the areas confirm the pairing.
- Only aggregates appear here.

## 1. The noise pooled over a series (`scripts/r4-pooled.mjs`)

**The question.** R1 (round 3) gives each chromatogram its own 19 noise windows, fitted again
by the free fit; the threshold is their largest. Can the noise windows instead be sampled
across the series, a few per chromatogram, so the cost is fixed per series whatever its length?

**The test.**
- **Data:** round 3's 398 user chromatograms with a synthetic window (known truth), each with
  its own 19 noise areas, grouped by run file into 9 series of 25–50.
- **Pooling:** B noise areas a series, drawn evenly over its chromatograms (⌈B/n⌉ each, at
  most 19), make one pool. Its conformal 95 % quantile is the threshold. It is used either:
  - as it is ("raw"), or
  - after dividing each noise area by its chromatogram's cheap noise scale and multiplying the
    threshold back by each chromatogram's own ("standardised"). The scale is the σ of a
    held-shape scan over the clean stretches: dot products only.

**Is the noise alike across a run?** Yes, enough:
- The cheap scale varies by 10–15 % (CV) within each of the 9 runs. Each noise area's RMS
  varies more (33–50 %), but those are estimated from only 19 heavy-tailed samples. The two
  correlate at 0.3–0.7.
- On the user's 453 chromatograms, the scale over its run's median runs 0.85–1.21 (q05–q95).
  Only 3 chromatograms fall outside 0.7–1.4.
- **The check proposed:** pool only the chromatograms whose scale is within 0.7–1.4 × the
  run's median; any other uses its own 19 (R1).

**Results:**

| rule | noise fits a series | false detections at 0 | noisiest third | quietest third | detected at 10 | at 15 | at 30 |
|---|---:|---:|---:|---:|---:|---:|---:|
| R1: 19 a chromatogram | 19 × n (median 874) | 5.1 % | 5.7 % | 5.9 % | 30 % | 51 % | 82 % |
| pooled, raw | 50 | 3.9 % | 4.5 % | 4.3 % | 26 % | 50 % | 93 % |
| pooled, raw | 100 | 4.2 % | 5.3 % | 4.5 % | 31 % | 59 % | 98 % |
| pooled, raw | 200 | 4.5 % | 5.7 % | 4.4 % | 34 % | 64 % | 99 % |
| pooled, standardised | 200 | 4.6 % | 4.1 % | 6.0 % | 32 % | 61 % | 99 % |
| pooled, raw | 400 | 4.6 % | 5.9 % | 4.4 % | 35 % | 67 % | 99.8 % |

- **Pooling works and is more powerful than R1.** R1's own threshold is the largest of only 19
  noise areas, a jumpy estimate of a 95th percentile. A pool of 100–400 estimates it better:
  58–67 % detected at 15 area against 51 %, 98–99 % at 30 against 82 %, for 4–5 % false
  detections.
- **Standardising** changes little here, since the noise is alike within a run. It is kept
  for runs where it is not.

**The budget for a stable threshold.** The table gives the exceedance of the pooled threshold
against each run's full pool, over 200 draws:

| noise fits a series | mean | sd | q05–q95 |
|---:|---:|---:|---:|
| 19 | 3.6 % | 2.9 % | 0.4–9.5 % |
| 50 | 3.7 % | 2.2 % | 1.0–7.9 % |
| 100 | 4.2 % | 1.8 % | 1.8–7.4 % |
| 200 | 4.5 % | 1.3 % | 2.7–6.9 % |
| 400 | 4.7 % | 0.7 % | 3.6–6.0 % |

About **200 noise fits a series** give a threshold of 5 % ± 1.3 %; 400 give ± 0.7 %.

**Short series** (n of one run; 400 draws each):

| n | false detections | detected at 15 |
|---:|---:|---:|
| 1 | 7.2 % | 51 % |
| 2 | 3.0 % | 30 % |
| 3 | 3.7 % | 47 % |
| 5 | 3.4 % | 55 % |
| 10 | 5.7 % | 63 % |

- n = 1 is R1 itself.
- Up to about 5 the pool has too few chromatograms: it is no better than R1 each.
- **The rule:** ⌈B/n⌉ noise windows a chromatogram, at least 19 when n < B/19, all pooled. A
  single chromatogram then gets its own 19, which is R1.

**The minimum window length.** A noise window must be as long as the fit window, with the
margins the engine reads: 58 s plus 6 s each side, 70 s. A shorter piece would not be the same
procedure, since the free shape's tails and the straight baseline span the whole window. Every
one of the user's chromatograms has 650–890 s of clean noise, so one window a chromatogram is
always available.

**Cost:** a noise fit costs what a free fit does, about 0.16 s.

| | per chromatogram | a series of 50 | a series of 10 |
|---|---:|---:|---:|
| today's free fit | 0.17 s | 8.5 s | 1.7 s |
| R1 (19 each) | +3.0 s | +152 s | +30 s |
| pooled, 200 a series | — | +32 s | +32 s (20 each) |

**On the user's data:** H₂ is detected in 393 chromatograms by R1 and in 398 by the
standardised pool (about 5 noise fits a chromatogram); the verdict is the same in 440 of 453.

## 2. A fixed shape from the Calibration standards (`scripts/r4-fixed.mjs`, `r4-compare.mjs`, `r4-drift.mjs`)

### The method
- **The templates:**
  1. Each standard is fitted by the engine.
  2. Its unit-area peak is taken on a 0.01 s grid, aligned on its apex.
  3. The template is the point-by-point median over the standards:
     - H₂ from its 3 standards;
     - O₂ from the 9 standards of 0.2–1 % (the runs' O₂ is 45–1300 area);
     - S310 from all 21;
     - the step's width is their median, 0.56 s.

  A median of curves, not of parameters: the engine's O₂ shape has two equivalent
  parameterisations (one Gaussian, or two 0.4 s apart), so a median of parameters mixes them.
- **The fixed fit:** the three templates at their apexes, the step (its width fixed), a
  straight baseline. For given apexes and step centre, the areas, the step's height and the
  baseline are one linear least-squares solve. The four places are found by scans refined by
  parabolas. There is no start, no local minimum to fall into and no restart.

### Results on 474 chromatograms (`results/r4-compare.md`)

| | free fit (today) | fixed shapes |
|---|---:|---:|
| time a chromatogram (one thread) | 176 ms (median 136) | **13 ms** (median 11) |
| data × (1 + 10⁻¹²), fitted again: areas moved by > 10⁻⁶ | 42 of 474 (> 1 % in 9) | 1 (by 2 × 10⁻⁶) |
| new calibration: replicate CVs (3 a level) | 0.15–1.25 % | 0.22–1.24 % |
| O₂ line from the new calibration | slope 9726.7, intercept −403 ppm, R² 0.999855 | slope 9715.5, −395 ppm, R² 0.999854 |
| H₂ line through 0 | 67 645.8 | 67 623.3 |

- **Speed:** 13.5 times faster.
- **Reproducible to the last digit.** The free fit, by contrast, lands in another local minimum
  for a tenth of the chromatograms when the data move by one part in 10¹².
- **On the standards themselves** the two agree: same replicate CVs, lines within 0.1 %.

### The drift: how far each period's peaks are from the calibration's shapes

The free fit's shape medians, by period (`results/r4-drift.md`):

| period | gas | σ | shoulder (dmu, fc) | τ2 | distance from the template | this gas fixed: area against free | drift check δ (median) | δ > 1 % |
|---|---|---:|---|---:|---:|---:|---:|---:|
| calibration | H₂ | 0.610 | 0.99 s, **3 %** | 3.17 | 0.1 % | +0.03 % | 0.03 % | 0 / 3 |
| calibration | O₂ | 0.513 | none | 1.22 | 0.3 % | −0.13 % | 0.12 % | 0 / 9 |
| November runs | H₂ | 0.626 | 0.74 s, **26 %** | 3.26 | 5.1 % | **−6.4 %** (−7.1 to −5.9) | 7.5 % | 183 / 183 |
| November runs | O₂ | 0.508 | none | 1.74 | 1.4 % | +0.6 % (−1.8 to +3.6) | 0.9 % | 29 / 70 |
| March runs | O₂ | 0.449 | none | 1.25 | 7.5 % | +9.6 % | 9.2 % | 4 / 4 |
| March runs | H₂ (100–1000 area) | | | | | +9.5 % (joint fit) | | |

- **The fixed shape is not lossless for H₂, even in November.**
  - Every November run's H₂ peak carries a shoulder 0.74 s after its apex holding 26 % of
    its area. The calibration's H₂ (0.5 %, 29 Oct) has a 3 % shoulder only.
  - The difference is the same in all six November files and does not depend on the peak's
    size (1000–22 000 area). So it is not drift over time but a difference between how the
    standards and the runs reach the detector: the sample's matrix (water, TEOA vapour, CO₂)
    or its path.
  - The fixed shape then reads H₂ 6.4 % low; χ²ᵣ rises from 2.6 to 236.
  - The misfit spoils the joint fit's O₂ too: O₂ from 100 to 1000 area reads −8 % in median,
    with outliers to −150 %.
- **O₂ in November is close to lossless:** +0.6 % in median (−1.8 to +3.6 %).
- **March is off by about 10 % for both gases**, as expected months away from the
  calibration.
- **O₂'s shape changes with the amount within the calibration itself:** at 5–10 % it tails
  more (two components 0.45 s apart, w2 0.25). Yet the 0.2–1 % template reads those standards
  within −0.3 to +0.9 %.

### The drift check, per chromatogram and gas
- **What it does:** after the fixed fit, near each clear gas peak (≥ 300 area) the residual is
  fitted by the peak's own first changes of shape: a shift, a widening and a change of
  curvature (the template's derivatives, times its area). δ is the root of that fall in the
  sum of squares over the peak's own sum of squares: the shape's error as a share of the peak,
  whatever its height. A significance Q (the fall over the noise) goes with it.
- **How well it separates good fits from bad ones** (clear peaks of every period):

  | δ | peaks | area error, median | q95 |
  |---|---:|---:|---:|
  | ≤ 0.5 % | 36 | 0.26 % | 1.4 % |
  | ≤ 1 % | 61 | 0.58 % | 2.5 % |
  | > 1 % | 240 | 6.4 % | — |

- **The rule:** δ > 1 % on any gas of a window sends the whole window back to the free fit.
  A partial fallback does not work: one gas's misfit spoils the others' in a joint fit. It
  catches all 183 November H₂ peaks and the March ones.

### Detection with a fixed shape
- **Non-negativity is exact and cheap.** The area is linear once the apex is set, so NNLS is
  max(0, A). The noise areas come from the same fixed fit on noise windows: 13 ms each, or a
  dot product each for its linear part. They can be pooled over the series as in §1.
- **The figures** are round 3's R5, measured with these same H₂ standards (the old calibration
  file holds the same three injections):
  - 6 % false detections;
  - detected at 10 area: 67 % (free fit 30 %); at 15: 92 % (51 %);
  - bias +0.6 area at 0, −1.8 at 10.
- **With the shoulder mismatch**, the H₂ value reads 5 % (synthetic) to 6.4 % (real) low. In
  the user's runs the shape therefore serves to decide (R5b: the free fit's area kept), not to
  measure, until standards and runs share a shape.

### Downstream on the user's runs

Lines from the new calibration, fixed against free, all shapes fixed (`r4-compare.md`):

| | change |
|---|---|
| H₂ production and rates through the lines | −6.4 % in median (the shoulder) |
| H₂ rates by k from the table | unchanged (k absorbs the factor) |
| O₂ | spoiled by the joint misfit: −2 % in median through the lines, up to −33 %; through k up to −130 % |

With the drift check in place, every November and March window goes back to the free fit, and
nothing downstream moves.

## 3. The switch in the Calibration window

- **What it does.** A switch, "Use the fixed shapes derived from these standards".
  - It shows, per gas, the template it would use (its curve), how many standards it comes
    from, their dates and their area range.
  - When on, the Integration card fits every chromatogram with those shapes (13 ms each).
  - It runs the drift check per window. Where δ > 1 % it fits that window freely, says so
    ("H₂ shape differs from the standards' in 183 injections: free fit used"), and shows δ
    in the injection's values.
- **Saved with the project.** The switch, and the standards' fitted shape parameters (6
  numbers a standard, already results of their integration). The templates are rebuilt from
  them deterministically, so nothing large is stored. An old project opens with the switch off,
  as a new parameter takes its default.
- **Drift.** The check decides, not the dates. The dates are shown and a warning appears past
  a set age. The check is the safeguard for the case met here: standards whose H₂ peak differs
  from the runs' for a reason other than time.
- **With the switch off:** the free fit, and round 3's rule for the gases.
  - R4b decides with the O₂-shaped scan, with this round's pooled noise areas as the fallback
    (R1 pooled, about 200 noise fits a series).
  - R5b (decide with the standards' shape, keep the free fit's area) remains available when
    standards exist, even with the switch off.

## Recommendation

1. **Switch on and the drift check passing:** fixed calibration shapes for every peak.
   - 13 ms a chromatogram (×0.08 of today);
   - areas reproducible to the last digit;
   - non-negativity exact (NNLS, or the threshold from noise areas by the same fixed fit,
     pooled per series);
   - detection power about twice the free fit's at 1.5 ppm H₂.
2. **Otherwise** (switch off, or δ > 1 % on a window): the free fit; the decision by R4b
   (O₂'s shape) where a strong peak is near, else by noise areas pooled over the series. The
   pool takes about 200 noise fits a series, or 19 for a single chromatogram, standardised by
   each chromatogram's scale, with a chromatogram whose scale is out of 0.7–1.4 × its run's
   median treated alone.
3. **For this user today,** the switch would fall back on every run for H₂, because of the
   shoulder their runs have and their standards lack. So the practical gain waits for standards
   that reach the detector as the runs do (same path or matrix). With those, the check would
   pass and the fixed path would apply.

### Cost
- **Engine:**
  - the fixed fit, about 200 lines (`r4-fixed.mjs` is most of it);
  - the drift check;
  - the series-pooled noise areas: about 200 extra free fits a series, from any one
    chromatogram's clean stretches, or 19 for a single chromatogram.
- **Results:** they gain the shape used (fixed or free) and δ.
- **Knock-ons:** a new `ENGINE_ID`, since the results change wherever the switch is on or the
  rule applies.
- **UI:**
  - the switch and the templates' plots in the Calibration window;
  - the fallback said in the Integration card;
  - "not detected · < U" as in round 3.

## Re-running on a new calibration

Once the standards diluted in Ar exist (round 5's note), round 4 runs again on them in one
command, from `scripts/`:

```sh
node r4-run.mjs DATA CALTCD CALTABLE OUT 4
```

- DATA: the folder of the runs' pairs.
- CALTCD, CALTABLE: the new calibration's raw chromatograms (`…_TCD….csv`) and its GC table,
  by their path or by their name in DATA.
- OUT: a folder outside the repository.

It writes OUT/r4-compare.md and OUT/r4-drift.md, aggregates only, in about two minutes on 4
cores. What to read first:
- `r4-drift.md`, the November runs' H₂ row: the shoulder against the template, "this gas fixed"
  and how many peaks have δ > 1 %. If the matrix was the cause, δ falls under 1 % and the area's
  error under about 1 %.
- `r4-compare.md`: the χ²ᵣ of the fixed fit and the Production Rate's change.

The templates take H₂ from the standards of at least 3000 area and O₂ from those of 1000–10 000
area (0.2–1 % here). Standards of other levels need these bounds changed in `r4-compare.mjs` and `r4-drift.mjs`
(`templatesFrom`).

## Reproduce

From `scripts/`, with DATA the data folder and OUT3 round 3's output folder:

```sh
node r4-pooled.mjs OUT3                                       # §1's tables (its report at 14b6124: results/r4-pooled.md)
node r4-compare.mjs DATA CALS_TCD_filtrato.csv CALS_filtrato.csv 4   # results/r4-compare.md (about 1 min)
node r4-drift.mjs DATA CALS_TCD_filtrato.csv 4                # results/r4-drift.md
```

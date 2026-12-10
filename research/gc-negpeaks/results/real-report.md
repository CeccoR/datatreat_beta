# The user's data: 455 chromatograms (453 fitted), 10 files

Held shapes, by the file's peaks they come from: H₂ 6 strong, 4 middling, 0 reference; O₂ 9 strong, 1 middling, 0 reference. Weak (free fit < 60 area): H₂ 119, O₂ 8.

- H2, weak ones: σ = 1.2·sdAcf median 4.72 area (the engine's formal sd there 1.55); held shape minus free fit: mean -1.97, sd 4.23
- O2, weak ones: σ = 1.2·sdAcf median 4.27 area (the engine's formal sd there 1.78); held shape minus free fit: mean -5.01, sd 9.80

## Negative areas, and areas changed from today, by candidate

| candidate | H₂ < 0 | O₂ < 0 | H₂ = 0 | O₂ = 0 | H₂ changed by > 1 area | O₂ changed by > 1 area |
|---|---:|---:|---:|---:|---:|---:|
| today: free fit | 12 | 1 | 0 | 0 | 0 | 0 |
| B: free fit clipped | 0 | 0 | 12 | 1 | 12 | 1 |
| E: held shape, unconstrained | 19 | 0 | 0 | 0 | 80 | 7 |
| 1: held shape + NNLS | 0 | 0 | 19 | 0 | 87 | 7 |
| 2: detection 1.645σ | 0 | 0 | 52 | 1 | 101 | 7 |
| 1+2: minimax ramp | 0 | 0 | 42 | 1 | 99 | 7 |
| 3: Bayes flat, median | 0 | 0 | 0 | 0 | 97 | 7 |
| 4: pooled stretches | 0 | 0 | 10 | 0 | 96 | 7 |
| 1+4: empirical Bayes (file) | 0 | 0 | 0 | 0 | 106 | 7 |

## Blanks: H₂ in the 30 O₂ standards (true H₂ near 0; the GC table says 1.2 ppm in median)

Their σ (1.2·sdAcf) median 4.65; the held-shape areas' scatter 4.68.

| candidate | mean | sd | negatives |
|---|---:|---:|---:|
| today: free fit | 3.87 | 8.45 | 7 |
| B: free fit clipped | 5.25 | 7.03 | 0 |
| E: held shape, unconstrained | 1.16 | 4.68 | 10 |
| 1: held shape + NNLS | 2.62 | 2.88 | 0 |
| 2: detection 1.645σ | 0.00 | 0.00 | 0 |
| 1+2: minimax ramp | 0.52 | 1.74 | 0 |
| 3: Bayes flat, median | 4.37 | 2.89 | 0 |
| 4: pooled stretches | 1.16 | 0.00 | 0 |
| 1+4: empirical Bayes (file) | 0.49 | 0.04 | 0 |

## Calibration lines (area = slope·%mol + intercept), by candidate

| candidate | O₂: slope | O₂: intercept (ppm) | H₂ through 0: slope | H₂ with the blanks at 0: slope | its intercept (ppm) |
|---|---:|---:|---:|---:|---:|
| today: free fit | 9749.6 | -468.0 | 67645.8 | 67638.0 | 0.57 |
| B: free fit clipped | 9749.6 | -468.0 | 67645.8 | 67635.3 | 0.78 |
| E: held shape, unconstrained | 9749.6 | -468.0 | 67645.8 | 67643.4 | 0.17 |
| 1: held shape + NNLS | 9749.6 | -468.0 | 67645.8 | 67640.5 | 0.39 |
| 2: detection 1.645σ | 9749.6 | -468.0 | 67645.8 | 67645.8 | 0.00 |
| 1+2: minimax ramp | 9749.6 | -468.0 | 67645.8 | 67644.7 | 0.08 |
| 3: Bayes flat, median | 9749.6 | -468.0 | 67645.8 | 67637.0 | 0.65 |
| 4: pooled stretches | 9749.6 | -468.0 | 67645.8 | 67643.4 | 0.17 |
| 1+4: empirical Bayes (file) | 9749.6 | -468.0 | 67645.8 | 67644.8 | 0.07 |

## k from the table, the Production Rate (rates over 0–24 h) and the run's production (calibration), change from today in %: the largest over the 8 run files (median)

| candidate | k H₂ | k O₂ | rate H₂ (k) | rate O₂ (k) | rate H₂ (cal.) | rate O₂ (cal.) | production H₂ (cal.) | production O₂ (cal.) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| today: free fit | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) |
| B: free fit clipped | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.15 (+0.00) | +0.00 (+0.00) | +0.14 (+0.00) | +0.00 (+0.00) |
| E: held shape, unconstrained | +0.00 (+0.00) | +0.00 (+0.00) | -0.00 (-0.00) | -0.07 (-0.01) | -4.04 (-0.00) | -0.02 (-0.00) | -4.04 (-0.00) | -0.02 (-0.00) |
| 1: held shape + NNLS | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (-0.00) | -0.07 (-0.01) | -4.04 (-0.00) | -0.02 (-0.00) | -4.04 (-0.00) | -0.02 (-0.00) |
| 2: detection 1.645σ | +0.00 (+0.00) | +0.00 (+0.00) | -0.00 (-0.00) | -0.07 (-0.01) | -4.04 (-0.00) | -0.02 (-0.00) | -4.04 (-0.00) | -0.02 (-0.00) |
| 1+2: minimax ramp | +0.00 (+0.00) | +0.00 (+0.00) | -0.00 (-0.00) | -0.07 (-0.01) | -4.04 (-0.00) | -0.02 (-0.00) | -4.04 (-0.00) | -0.02 (-0.00) |
| 3: Bayes flat, median | +0.00 (+0.00) | +0.00 (+0.00) | +0.01 (+0.00) | -0.07 (-0.01) | -4.03 (+0.00) | -0.02 (-0.00) | -4.03 (+0.00) | -0.02 (-0.00) |
| 4: pooled stretches | +0.00 (+0.00) | +0.00 (+0.00) | -0.00 (-0.00) | -0.07 (-0.01) | -4.04 (-0.00) | -0.02 (-0.00) | -4.04 (-0.00) | -0.02 (-0.00) |
| 1+4: empirical Bayes (file) | +0.00 (+0.00) | +0.00 (+0.00) | -0.00 (-0.00) | -0.07 (-0.01) | -4.02 (-0.00) | -0.02 (-0.00) | -4.02 (-0.00) | -0.02 (-0.00) |
| 4: isotonic cumulative (total only) | — | — | — | — | — | — | -4.04 (-0.00) | -0.02 (-0.00) |

The 4 run files of little H₂ (production under 5 % of the largest), H₂ production (cal.) change from today, % each:

- today: free fit: 0.0, 0.0, 0.0, 0.0
- B: free fit clipped: 0.0, 0.0, 0.0, 0.1
- E: held shape, unconstrained: 0.0, -4.0, -0.1, -0.1
- 1: held shape + NNLS: 0.0, -4.0, -0.1, 0.1
- 2: detection 1.645σ: 0.0, -4.0, -0.2, 0.1
- 1+2: minimax ramp: 0.0, -4.0, -0.1, 0.1
- 3: Bayes flat, median: 0.0, -4.0, -0.0, 0.2
- 4: pooled stretches: 0.0, -4.0, -0.1, 0.1
- 1+4: empirical Bayes (file): 0.0, -4.0, -0.1, 0.0
- 4: isotonic cumulative (total only): 0.0, -4.0, -0.1, -0.1

## Cost

- free fit 223 ms a chromatogram (mean, this machine, one thread); the held-shape step 1.30 ms for both gases; restarts 41, not converged 0

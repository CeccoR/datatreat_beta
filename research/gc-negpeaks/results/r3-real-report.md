# Round 3 on the user's data: 455 chromatograms (453 fitted), each alone

- Clean stretches found a chromatogram: median 844 s; window-long noise windows: median 400; noise areas drawn from the AR model (too little clean noise): 0.
- Local noise ratio (the window's residuals over the clean stretches, point-to-point): median 1.00 [q05 0.82, q95 1.23].
- H₂ threshold, free fit (19 noise fits, their largest): median 15.0 area (2.22 ppm) [q05 6.6, q95 43.1]
- H₂ threshold, H₂ shaped as its O₂: median 8.0 area (1.18 ppm) [q05 6.2, q95 10.8]
- H₂ threshold, the standards' H₂ shape: median 7.9 area (1.17 ppm) [q05 6.3, q95 10.6]

## Detection on the user's chromatograms

| rule | H₂ detected | H₂ not detected (0) | H₂ suspicious | O₂ detected | O₂ not detected | negatives | H₂ changed from today by > 1 area |
|---|---:|---:|---:|---:|---:|---:|---:|
| today: free fit | — | — | 0 | — | — | 13 | 0 |
| free fit clipped | — | — | 0 | — | — | 0 | 12 |
| R1: free fit + its noise areas | 393 | 60 | 0 | 452 | 1 | 0 | 58 |
| R1 with margin (×1.1, local noise) | 387 | 66 | 0 | 452 | 1 | 0 | 64 |
| R4: H2 shaped as its O2 (weak H2) | 400 | 53 | 0 | 452 | 1 | 0 | 111 |
| R4b: decided as R4, the free fit's area | 400 | 53 | 0 | 452 | 1 | 0 | 51 |
| R5: the standards' H2 shape (weak H2) | 401 | 52 | 0 | 452 | 1 | 0 | 105 |
| R5b: decided as R5, the free fit's area | 401 | 52 | 0 | 452 | 1 | 0 | 50 |

## Blanks: H₂ in the 30 O₂ standards (the GC table: 1.2 ppm in median)

| rule | detected | mean value (area) | upper limit when not detected (median, ppm) |
|---|---:|---:|---:|
| today: free fit | — | 3.87 | — |
| free fit clipped | — | 5.25 | — |
| R1: free fit + its noise areas | 3 | 2.39 | 4.00 |
| R1 with margin (×1.1, local noise) | 2 | 1.75 | 4.35 |
| R4: H2 shaped as its O2 (weak H2) | 1 | 0.31 | 2.85 |
| R4b: decided as R4, the free fit's area | 1 | 1.02 | 2.85 |
| R5: the standards' H2 shape (weak H2) | 1 | 0.38 | 2.62 |
| R5b: decided as R5, the free fit's area | 1 | 1.02 | 2.62 |

## Calibration lines

| rule | O₂: slope | O₂: intercept (ppm) | H₂ through 0: slope | H₂ with the blanks at 0: slope | its intercept (ppm) |
|---|---:|---:|---:|---:|---:|
| today: free fit | 9749.6 | -468.0 | 67645.8 | 67638.0 | 0.57 |
| free fit clipped | 9749.6 | -468.0 | 67645.8 | 67635.3 | 0.78 |
| R1: free fit + its noise areas | 9749.6 | -468.0 | 67645.8 | 67641.0 | 0.35 |
| R1 with margin (×1.1, local noise) | 9749.6 | -468.0 | 67645.8 | 67642.3 | 0.26 |
| R4: H2 shaped as its O2 (weak H2) | 9749.6 | -468.0 | 67645.8 | 67645.1 | 0.05 |
| R4b: decided as R4, the free fit's area | 9749.6 | -468.0 | 67645.8 | 67643.7 | 0.15 |
| R5: the standards' H2 shape (weak H2) | 9749.6 | -468.0 | 67645.8 | 67645.0 | 0.06 |
| R5b: decided as R5, the free fit's area | 9749.6 | -468.0 | 67645.8 | 67643.7 | 0.15 |

## k, the Production Rate (0–24 h) and each run's production, change from today in %: the largest over the 8 run files (median)

| rule | k H₂ | k O₂ | rate H₂ (k) | rate O₂ (k) | rate H₂ (cal.) | rate O₂ (cal.) | production H₂ (cal.) | production O₂ (cal.) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| today: free fit | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) |
| free fit clipped | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (+0.00) | +0.15 (+0.00) | +0.00 (+0.00) | +0.14 (+0.00) | +0.00 (+0.00) |
| R1: free fit + its noise areas | +0.00 (+0.00) | +0.00 (+0.00) | -0.00 (-0.00) | +0.00 (+0.00) | -8.61 (-0.00) | +0.00 (+0.00) | -8.59 (-0.00) | +0.00 (+0.00) |
| R1 with margin (×1.1, local noise) | +0.00 (+0.00) | +0.00 (+0.00) | -0.01 (-0.00) | +0.00 (+0.00) | -9.82 (-0.00) | +0.00 (+0.00) | -9.81 (-0.00) | +0.00 (+0.00) |
| R4: H2 shaped as its O2 (weak H2) | +0.00 (+0.00) | +0.00 (+0.00) | -0.01 (-0.00) | +0.00 (+0.00) | -16.80 (-0.00) | +0.00 (+0.00) | -16.79 (-0.00) | +0.00 (+0.00) |
| R4b: decided as R4, the free fit's area | +0.00 (+0.00) | +0.00 (+0.00) | -0.01 (-0.00) | +0.00 (+0.00) | -1.13 (-0.00) | +0.00 (+0.00) | -1.11 (-0.00) | +0.00 (+0.00) |
| R5: the standards' H2 shape (weak H2) | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (-0.00) | +0.00 (+0.00) | -7.43 (-0.00) | +0.00 (+0.00) | -7.43 (-0.00) | +0.00 (+0.00) |
| R5b: decided as R5, the free fit's area | +0.00 (+0.00) | +0.00 (+0.00) | +0.00 (-0.00) | +0.00 (+0.00) | -0.88 (-0.00) | +0.00 (+0.00) | -0.88 (-0.00) | +0.00 (+0.00) |

The 4 run files of little H₂: H₂ production (cal.) change from today, % each:

- today: free fit: 0.0, 0.0, 0.0, 0.0
- free fit clipped: 0.0, 0.0, 0.0, 0.1
- R1: free fit + its noise areas: -0.0, -8.6, -0.5, 0.1
- R1 with margin (×1.1, local noise): -0.1, -9.8, -0.5, 0.1
- R4: H2 shaped as its O2 (weak H2): -0.0, -16.8, -0.5, -0.1
- R4b: decided as R4, the free fit's area: -0.0, -1.1, -0.4, 0.1
- R5: the standards' H2 shape (weak H2): 0.0, -7.4, -0.4, 0.1
- R5b: decided as R5, the free fit's area: -0.0, -0.9, -0.4, 0.1

## Cost (this machine, one thread)

- free fit 172 ms a chromatogram; its 19 noise fits 3024 ms (H₂, and O₂ where weak); the scans and the clean-stretch search a few ms.

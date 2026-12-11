# Round 4: free fit against the calibration's fixed shapes (474 chromatograms)

Templates from the new calibration: H₂ from 3 standards, O₂ from 9 (0.2–1 %), S310 from 21; the step's width 0.56 s.

## Areas: fixed against free

| period | gas | peaks > 1000 area: (fixed − free)/free median [q05, q95] | 100–1000 | < 100: fixed − free, median [q05, q95] (area) | χ²ᵣ free / fixed (median) |
|---|---|---:|---:|---:|---:|
| March runs | H2 | — | 9.47 % [2.79, 12.75] (52) | 7.86 [-0.3, 17.3] (68) | 2.92 / 4.34 |
| March runs | O2 | 10.64 % [10.64, 10.64] (1) | 14.39 % [6.78, 28.56] (114) | 3.39 [-0.4, 17.5] (5) | 2.92 / 4.34 |
| November runs | H2 | -6.42 % [-7.13, -5.93] (183) | -6.07 % [-12.35, -1.41] (46) | -2.58 [-13.5, 3.8] (71) | 2.57 / 236.13 |
| November runs | O2 | -1.07 % [-1.54, 0.45] (3) | -8.45 % [-150.27, 5.32] (291) | 0.06 [-7.6, 3.6] (6) | 2.57 / 236.13 |
| calibration (old file) | H2 | 0.02 % [-0.19, 0.08] (3) | — | -1.68 [-13.6, 36.5] (30) | 2.96 / 6.37 |
| calibration (old file) | O2 | -0.09 % [-0.36, 0.72] (30) | -2.15 % [-2.15, -2.15] (1) | -21.89 [-26.4, -17.4] (2) | 2.96 / 6.37 |
| new calibration | H2 | 0.02 % [-0.19, 0.08] (3) | — | -1.68 [-10.2, 48.4] (18) | 2.76 / 6.11 |
| new calibration | O2 | -0.10 % [-0.30, 0.89] (18) | -2.15 % [-2.15, -2.15] (1) | -21.89 [-26.4, -17.4] (2) | 2.76 / 6.11 |

## The drift check (Q: the residual's fall when the peak may shift, widen and change curvature; ≈ 1 where the template fits)

| period | gas | clear peaks | Q median | Q q95 | Q > 25 |
|---|---|---:|---:|---:|---:|
| March runs | H2 | 23 | 592.0 | 899.1 | 23 |
| March runs | O2 | 5 | 368.5 | 19579.6 | 5 |
| November runs | H2 | 185 | 224659.9 | 449636.3 | 185 |
| November runs | O2 | 56 | 32.5 | 115.6 | 37 |
| calibration (old file) | H2 | 3 | 37.5 | 456.8 | 2 |
| calibration (old file) | O2 | 30 | 40.9 | 3481.8 | 16 |
| new calibration | H2 | 3 | 37.5 | 456.8 | 2 |
| new calibration | O2 | 18 | 22.9 | 3956.6 | 8 |

## Reproducibility (the data × (1 + 10⁻¹²), fitted again)

- free fit: H₂ or O₂ moved by > 10⁻⁶ in 42 of 474, by > 1 % in 9; largest 213.24 %
- fixed shapes: by > 10⁻⁶ in 1, largest 0.000174 %

## The new calibration: replicates (CV of the three areas a level) and lines

| standard | free: area mean, CV | fixed: area mean, CV | fixed/free |
|---|---:|---:|---:|
| H2 0.5 % | 33822.9, 0.39 % | 33811.6, 0.53 % | 0.9997 |
| O2 0.2 % | 1423.9, 1.25 % | 1436.5, 1.22 % | 1.0089 |
| O2 1 % | 9364.8, 0.15 % | 9343.8, 0.29 % | 0.9978 |
| O2 2 % | 19100.0, 0.34 % | 19089.0, 0.22 % | 0.9994 |
| O2 10 % | 96859.5, 1.23 % | 96740.7, 1.24 % | 0.9988 |
| O2 0.5 % | 4540.4, 0.39 % | 4532.5, 0.33 % | 0.9983 |
| O2 5 % | 48250.6, 0.26 % | 48233.4, 0.29 % | 0.9996 |

- free: H₂ through 0 slope 67645.8; O₂ slope 9726.7, intercept -402.7 ppm, R² 0.999855; O₂ standards' worst relative deviation from the line 9.11 %

- fixed: H₂ through 0 slope 67623.3; O₂ slope 9715.5, intercept -395.1 ppm, R² 0.999854; O₂ standards' worst relative deviation from the line 8.71 %

## k and the Production Rate (lines from the new calibration), fixed against free, % (largest over 8 run files (median))

| k H₂ | k O₂ | rate H₂ (k) | rate O₂ (k) | rate H₂ (cal.) | rate O₂ (cal.) | production H₂ (cal.) | production O₂ (cal.) |
|---:|---:|---:|---:|---:|---:|---:|---:|
| -6.55 (-6.46) | -143.75 (-23.48) | -0.06 (+0.00) | -129.10 (-0.48) | +10.49 (-6.38) | -33.10 (-1.96) | +10.49 (-6.38) | -32.84 (-1.97) |

## Speed (one thread)

- free fit: 176 ms a chromatogram (median 136); restarted 54 of 474
- fixed shapes: 13.0 ms (median 11.1)

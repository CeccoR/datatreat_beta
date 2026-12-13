# Round 3: other setups (wholly synthetic: 180 chromatograms, 3 levels each)

Cheap threshold: the free fit's noise areas over the true-shape linear σ, pooled q95: c = 3.82; by noise: white 1.56, smooth 2.52, ar 3.80, wander 6.37.

### The clean-stretch detector

| case | chromatograms | clean found (s, median) | of it on a peak (s, median; max) | noise sd found / true (median [q05, q95]) | no window-long stretch |
|---|---:|---:|---:|---:|---:|
| white | 36 | 973 | 72.7; 192.8 | 1.26 [1.02, 2.65] | 0 |
| smoothed white | 48 | 1060 | 80.3; 162.0 | 1.09 [1.01, 1.81] | 0 |
| AR(1) 0.85 | 36 | 1068 | 72.1; 193.8 | 1.11 [0.96, 1.36] | 0 |
| wandering AR(1) 0.97 | 36 | 1016 | 88.5; 197.4 | 1.57 [1.38, 2.05] | 0 |
| detector loosened (k 12) | 12 | 541 | 60.3; 98.0 | 1.20 [1.07, 1.83] | 0 |
| only 520 s left to search | 12 | 419 | 35.1; 58.6 | 1.00 [0.95, 1.23] | 0 |

## Other setups: all setups and noises (144 chromatograms)

Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.

| candidate | true 0 | true 10 | true 25 | negatives | flagged suspicious @0 |
|---|---:|---:|---:|---:|---:|
| today: free fit | -5.16 / 44.8 | 1.46 / 32.1 | 1.77 / 29.6 | 76 | — |
| free fit clipped | 7.74 / 18.4 | 6.17 / 20.2 | 4.17 / 21.0 | 0 | — |
| R1: free fit + its noise areas (19 fits, q95 = their largest) | 3 % · 0.86 / 7.6 · 99 % | 33 % · -3.16 / 18.1 · 98 % | 51 % · -8.28 / 24.1 · 99 % | 0 | 1 |
| R2: free fit + cheap threshold c·σ_lin | 4 % · 2.55 / 13.3 · 96 % | 27 % · -2.46 / 20.4 · 93 % | 50 % · -6.70 / 26.5 · 94 % | 0 | 3 |
| R4: H2 shaped as its own O2, μ ±1.5 s (else R1) | 6 % · 0.94 / 5.2 · 99 % | 47 % · -4.31 / 9.0 · 97 % | 88 % · -5.75 / 11.0 · 78 % | 0 | 1 |
| R4b: decided as R4, the free fit's area | 6 % · 2.00 / 12.2 · 99 % | 47 % · -0.52 / 18.5 · 97 % | 88 % · 2.51 / 22.0 · 78 % | 0 | 1 |
| bound: the true shape, μ from O2 ±0.4 s | 6 % · 1.06 / 5.9 · 98 % | 51 % · -2.43 / 10.2 · 97 % | 88 % · -1.22 / 11.7 · 96 % | 0 | 1 |

## Other setups: white noise (36 chromatograms)

Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.

| candidate | true 0 | true 10 | true 25 | negatives | flagged suspicious @0 |
|---|---:|---:|---:|---:|---:|
| today: free fit | 0.06 / 1.8 | -0.53 / 1.9 | -0.49 / 1.7 | 17 | — |
| free fit clipped | 0.82 / 1.3 | -0.53 / 1.9 | -0.49 / 1.7 | 0 | — |
| R1: free fit + its noise areas (19 fits, q95 = their largest) | 6 % · 0.17 / 0.7 · 97 % | 97 % · -0.73 / 2.5 · 92 % | 97 % · -1.12 / 4.5 · 97 % | 0 | 0 |
| R2: free fit + cheap threshold c·σ_lin | 0 % · 0.00 / 0.0 · 100 % | 75 % · -2.50 / 5.2 · 100 % | 100 % · -0.49 / 1.7 · 100 % | 0 | 0 |
| R4: H2 shaped as its own O2, μ ±1.5 s (else R1) | 8 % · 0.23 / 0.8 · 100 % | 100 % · -1.92 / 2.3 · 94 % | 100 % · -5.03 / 5.2 · 17 % | 0 | 0 |
| R4b: decided as R4, the free fit's area | 8 % · 0.23 / 0.8 · 100 % | 100 % · -0.53 / 1.9 · 94 % | 100 % · -0.49 / 1.7 · 17 % | 0 | 0 |
| bound: the true shape, μ from O2 ±0.4 s | 8 % · 0.23 / 0.8 · 100 % | 100 % · 0.03 / 1.5 · 97 % | 100 % · -0.03 / 1.5 · 97 % | 0 | 0 |

## Other setups: wandering noise (36 chromatograms)

Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.

| candidate | true 0 | true 10 | true 25 | negatives | flagged suspicious @0 |
|---|---:|---:|---:|---:|---:|
| today: free fit | -6.44 / 63.1 | 7.28 / 56.8 | 10.17 / 51.6 | 21 | — |
| free fit clipped | 21.07 / 34.9 | 20.79 / 38.5 | 16.08 / 40.0 | 0 | — |
| R1: free fit + its noise areas (19 fits, q95 = their largest) | 3 % · 2.38 / 14.3 · 100 % | 14 % · 2.94 / 32.7 · 100 % | 14 % · -9.67 / 39.7 · 100 % | 0 | 0 |
| R2: free fit + cheap threshold c·σ_lin | 11 % · 8.36 / 25.5 · 89 % | 22 % · 8.91 / 37.2 · 78 % | 25 % · -0.61 / 44.1 · 78 % | 0 | 2 |
| R4: H2 shaped as its own O2, μ ±1.5 s (else R1) | 8 % · 2.70 / 9.7 · 94 % | 22 % · -3.82 / 13.3 · 94 % | 69 % · -5.70 / 16.9 · 97 % | 0 | 0 |
| R4b: decided as R4, the free fit's area | 8 % · 6.92 / 24.0 · 94 % | 22 % · 6.47 / 34.0 · 94 % | 69 % · 11.84 / 41.3 · 97 % | 0 | 0 |
| bound: the true shape, μ from O2 ±0.4 s | 8 % · 3.22 / 11.2 · 94 % | 25 % · -1.25 / 16.3 · 94 % | 69 % · -1.09 / 19.8 · 94 % | 0 | 0 |

## Other setups: the window 60 s later, 1.5× wider (48 chromatograms)

Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.

| candidate | true 0 | true 10 | true 25 | negatives | flagged suspicious @0 |
|---|---:|---:|---:|---:|---:|
| today: free fit | -6.86 / 33.9 | -2.45 / 28.5 | 0.28 / 21.9 | 30 | — |
| free fit clipped | 5.88 / 15.3 | 3.19 / 17.3 | 1.48 / 18.7 | 0 | — |
| R1: free fit + its noise areas (19 fits, q95 = their largest) | 0 % · 0.00 / 0.0 · 100 % | 31 % · -3.36 / 18.1 · 96 % | 48 % · -9.24 / 24.6 · 98 % | 0 | 0 |
| R2: free fit + cheap threshold c·σ_lin | 0 % · 0.00 / 0.0 · 100 % | 13 % · -5.59 / 18.3 · 96 % | 35 % · -12.24 / 26.1 · 96 % | 0 | 0 |
| R4: H2 shaped as its own O2, μ ±1.5 s (else R1) | 4 % · 0.80 / 4.0 · 100 % | 33 % · -6.01 / 9.3 · 98 % | 73 % · -9.22 / 14.2 · 85 % | 0 | 0 |
| R4b: decided as R4, the free fit's area | 4 % · 1.85 / 10.9 · 100 % | 33 % · -3.44 / 17.9 · 98 % | 73 % · -2.80 / 21.5 · 85 % | 0 | 0 |
| bound: the true shape, μ from O2 ±0.4 s | 4 % · 1.04 / 5.3 · 98 % | 35 % · -4.57 / 10.7 · 98 % | 71 % · -5.65 / 15.4 · 98 % | 0 | 0 |

## Other setups: only weak peaks (O2 10) (12 chromatograms)

Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.

| candidate | true 0 | true 10 | true 25 | negatives | flagged suspicious @0 |
|---|---:|---:|---:|---:|---:|
| today: free fit | -0.64 / 19.3 | -0.92 / 19.0 | 1.84 / 9.6 | 5 | — |
| free fit clipped | 5.67 / 8.2 | 3.20 / 8.5 | 1.84 / 9.6 | 0 | — |
| R1: free fit + its noise areas (19 fits, q95 = their largest) | 8 % · 1.64 / 5.7 · 92 % | 33 % · -3.13 / 10.6 · 92 % | 75 % · -3.17 / 14.5 · 92 % | 0 | 1 |
| R2: free fit + cheap threshold c·σ_lin | 0 % · 0.00 / 0.0 · 100 % | 8 % · -7.60 / 11.0 · 100 % | 58 % · -5.66 / 17.6 · 100 % | 0 | 0 |
| R4: H2 shaped as its own O2, μ ±1.5 s (else R1) | 8 % · 1.64 / 5.7 · 92 % | 33 % · -3.13 / 10.6 · 92 % | 75 % · -3.17 / 14.5 · 92 % | 0 | 0 |
| R4b: decided as R4, the free fit's area | 8 % · 1.64 / 5.7 · 92 % | 33 % · -3.13 / 10.6 · 92 % | 75 % · -3.17 / 14.5 · 92 % | 0 | 0 |
| bound: the true shape, μ from O2 ±0.4 s | 0 % · 0.00 / 0.0 · 100 % | 58 % · -1.76 / 7.3 · 100 % | 92 % · -0.93 / 7.9 · 92 % | 0 | 0 |

## Other setups: detector loosened (12 chromatograms)

Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.

| candidate | true 0 | true 10 | true 25 | negatives | flagged suspicious @0 |
|---|---:|---:|---:|---:|---:|
| today: free fit | -1.42 / 9.4 | 0.74 / 7.9 | 2.30 / 9.0 | 7 | — |
| free fit clipped | 3.39 / 6.2 | 0.74 / 7.9 | 2.30 / 9.0 | 0 | — |
| R1: free fit + its noise areas (19 fits, q95 = their largest) | 0 % · 0.00 / 0.0 · 100 % | 25 % · -4.81 / 10.8 · 100 % | 75 % · -2.22 / 15.0 · 100 % | 0 | 0 |
| R2: free fit + cheap threshold c·σ_lin | 0 % · 0.00 / 0.0 · 100 % | 17 % · -5.70 / 11.2 · 100 % | 50 % · -7.94 / 19.4 · 100 % | 0 | 0 |
| R4: H2 shaped as its own O2, μ ±1.5 s (else R1) | 0 % · 0.00 / 0.0 · 100 % | 33 % · -5.67 / 8.5 · 100 % | 92 % · -6.93 / 9.7 · 100 % | 0 | 0 |
| R4b: decided as R4, the free fit's area | 0 % · 0.00 / 0.0 · 100 % | 33 % · -3.15 / 10.6 · 100 % | 92 % · 0.70 / 11.4 · 100 % | 0 | 0 |
| bound: the true shape, μ from O2 ±0.4 s | 0 % · 0.00 / 0.0 · 100 % | 50 % · -2.85 / 8.4 · 100 % | 92 % · -2.02 / 9.1 · 100 % | 0 | 0 |

## Other setups: only 520 s to search (12 chromatograms; noise areas drawn from the AR model in 5)

Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.

| candidate | true 0 | true 10 | true 25 | negatives | flagged suspicious @0 |
|---|---:|---:|---:|---:|---:|
| today: free fit | -0.39 / 11.3 | 3.08 / 10.6 | 0.48 / 6.8 | 7 | — |
| free fit clipped | 4.52 / 8.0 | 3.56 / 10.0 | 0.48 / 6.8 | 0 | — |
| R1: free fit + its noise areas (19 fits, q95 = their largest) | 0 % · 0.00 / 0.0 · 100 % | 25 % · -2.98 / 12.6 · 92 % | 75 % · -5.00 / 14.0 · 100 % | 0 | 0 |
| R2: free fit + cheap threshold c·σ_lin | 0 % · 0.00 / 0.0 · 100 % | 17 % · -5.12 / 12.1 · 100 % | 50 % · -9.66 / 18.3 · 100 % | 0 | 0 |
| R4: H2 shaped as its own O2, μ ±1.5 s (else R1) | 8 % · 0.52 / 1.8 · 100 % | 33 % · -5.98 / 8.3 · 100 % | 92 % · -7.07 / 9.6 · 100 % | 0 | 0 |
| R4b: decided as R4, the free fit's area | 8 % · 0.45 / 1.5 · 100 % | 33 % · -4.72 / 9.4 · 100 % | 92 % · -1.80 / 9.9 · 100 % | 0 | 0 |
| bound: the true shape, μ from O2 ±0.4 s | 0 % · 0.00 / 0.0 · 100 % | 50 % · -3.22 / 7.6 · 100 % | 83 % · -4.48 / 11.0 · 100 % | 0 | 0 |

# Round 3: the user's chromatograms, the H₂/O₂ window synthetic (398 chromatograms × 8 levels)

The standards' H₂ shape from 3 peaks; the internal parameters' range over them: 0.003, 0.075, 0.002, 0.026, 0.091, 0.005 (ls, dm, fc, lr1, lr2, w2).

Clean noise found a chromatogram: median 823 s; window-long noise windows: median 400; chromatograms without one: 0.

Noise areas: the free fit's (19 brute-force fits) RMS median 8.42, its q95 (their largest) median 16.15; the true-shape linear σ median 5.64; ratio free RMS / linear σ median 1.54 [q05 0.92, q95 2.57].
Thresholds (median, area): free fit 16.1, cheap c·σ_lin 21.5, O2-shaped 7.9, standards' shape 8.1, true shape 8.5.

## The user's chromatograms, synthetic window (398 chromatograms)

Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.

| candidate | true 0 | true 2.5 | true 5 | true 10 | true 15 | true 20 | true 30 | true 50 | negatives | flagged suspicious @0 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today: free fit | 2.62 / 7.9 | 2.59 / 7.4 | 2.26 / 6.9 | 2.22 / 7.8 | 2.39 / 7.7 | 2.37 / 7.5 | 1.82 / 7.0 | 1.15 / 6.8 | 184 | — |
| free fit clipped | 4.34 / 6.5 | 3.37 / 6.6 | 2.61 / 6.5 | 2.27 / 7.7 | 2.39 / 7.7 | 2.37 / 7.5 | 1.82 / 7.0 | 1.15 / 6.8 | 0 | — |
| R1: free fit + its noise areas (19 fits, q95 = their largest) | 5 % · 0.81 / 4.1 · 97 % | 9 % · -1.01 / 5.4 · 96 % | 13 % · -2.80 / 6.7 · 96 % | 30 % · -4.61 / 10.3 · 95 % | 51 % · -4.71 / 12.4 · 95 % | 64 % · -4.57 / 13.6 · 96 % | 82 % · -3.57 / 14.3 · 96 % | 96 % · -0.50 / 11.5 · 96 % | 0 | 0 |
| R2: free fit + cheap threshold c·σ_lin | 1 % · 0.31 / 3.2 · 99 % | 3 % · -1.75 / 5.0 · 97 % | 4 % · -3.92 / 6.6 · 97 % | 13 % · -6.68 / 11.2 · 95 % | 23 % · -8.68 / 14.7 · 96 % | 50 % · -6.50 / 15.6 · 97 % | 92 % · 0.02 / 10.7 · 98 % | 100 % · 1.15 / 6.8 · 98 % | 0 | 0 |
| R4: H2 shaped as its own O2, μ ±1.5 s (else R1) | 9 % · 0.78 / 2.7 · 99 % | 13 % · -1.25 / 3.5 · 99 % | 25 % · -2.55 / 5.0 · 100 % | 61 % · -3.46 / 6.6 · 100 % | 87 % · -3.78 / 6.4 · 99 % | 97 % · -4.62 / 6.3 · 96 % | 100 % · -7.10 / 8.0 · 84 % | 100 % · -12.35 / 13.0 · 38 % | 0 | 0 |
| R4b: decided as R4, the free fit's area | 9 % · 0.89 / 3.4 · 99 % | 13 % · -0.88 / 4.9 · 99 % | 25 % · -1.96 / 6.2 · 100 % | 61 % · -1.13 / 8.9 · 100 % | 87 % · 0.82 / 9.0 · 99 % | 97 % · 1.75 / 8.1 · 96 % | 100 % · 1.82 / 7.0 · 84 % | 100 % · 1.15 / 6.8 · 38 % | 0 | 0 |
| R5: the standards' H2 shape, μ from O2 ±0.4 s | 6 % · 0.61 / 2.5 · 98 % | 14 % · -1.11 / 3.8 · 99 % | 29 % · -1.99 / 5.3 · 99 % | 67 % · -1.78 / 6.6 · 99 % | 92 % · -0.89 / 5.6 · 99 % | 98 % · -0.87 / 5.0 · 98 % | 100 % · -1.33 / 4.6 · 98 % | 100 % · -2.56 / 5.4 · 95 % | 0 | 0 |
| R5b: decided as R5, the free fit's area | 6 % · 0.70 / 3.1 · 98 % | 14 % · -0.75 / 5.0 · 99 % | 29 % · -1.60 / 6.3 · 99 % | 67 % · -0.25 / 8.8 · 99 % | 92 % · 1.56 / 8.4 · 99 % | 98 % · 2.08 / 7.8 · 98 % | 100 % · 1.82 / 7.0 · 98 % | 100 % · 1.15 / 6.8 · 95 % | 0 | 0 |
| bound: the true shape, μ from O2 ±0.4 s | 7 % · 0.64 / 2.5 · 98 % | 14 % · -1.10 / 3.8 · 98 % | 28 % · -1.91 / 5.5 · 98 % | 66 % · -1.35 / 6.9 · 98 % | 92 % · 0.02 / 5.9 · 98 % | 98 % · 0.36 / 5.2 · 98 % | 100 % · 0.44 / 4.5 · 97 % | 100 % · 0.26 / 4.5 · 97 % | 0 | 0 |

- tied: at true 50, mean 37.65 (the free fit 51.15)
- cal: at true 50, mean 47.44 (the free fit 51.15)
- oracle: at true 50, mean 50.26 (the free fit 51.15)

# Synthetic study (15625 fits; 795 real noise stretches)

## H₂ beside O₂ 200, real noise (scenario H)

Bias (mean − truth) / RMSE, area units; negatives; 95 % coverage of the interval it reports.

| candidate | true 0 | true 2.5 | true 5 | true 10 | true 15 | true 25 | true 50 | negatives | coverage @0 | coverage @5 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today: free fit, unconstrained | 2.28 / 8.1 | 2.09 / 7.5 | 2.15 / 7.5 | 1.91 / 7.6 | 1.82 / 7.4 | 1.59 / 7.0 | 0.75 / 6.7 | 7 % | 5 % | 40 % |
| B: free fit, clipped | 4.15 / 6.5 | 3.06 / 6.3 | 2.59 / 6.7 | 1.99 / 7.4 | 1.83 / 7.4 | 1.59 / 7.0 | 0.75 / 6.7 | 0 % | 30 % | 40 % |
| E: held shape, unconstrained | 0.02 / 4.6 | -0.01 / 4.6 | -0.01 / 4.5 | -0.04 / 4.6 | -0.06 / 4.5 | -0.07 / 4.7 | 0.45 / 5.9 | 13 % | 94 % | 94 % |
| 1: held shape + NNLS | 1.80 / 3.2 | 0.83 / 3.5 | 0.32 / 4.0 | -0.00 / 4.5 | -0.06 / 4.5 | -0.07 / 4.7 | 0.45 / 5.9 | 0 % | 97 % | 94 % |
| 2: held shape + detection 1.645σ | 0.50 / 2.2 | -1.24 / 3.6 | -1.99 / 5.2 | -1.51 / 6.4 | -0.38 / 5.3 | -0.07 / 4.7 | 0.45 / 5.9 | 0 % | 97 % | 97 % |
| 2: held shape + detection 3.29σ | 0.03 / 0.6 | -2.37 / 2.7 | -4.67 / 5.2 | -7.37 / 9.6 | -5.88 / 11.0 | -0.58 / 6.3 | 0.45 / 5.9 | 0 % | 100 % | 98 % |
| 1+2: held shape, minimax (ramp 1.05σ→1.35σ) | 0.86 / 2.6 | -0.46 / 3.7 | -0.91 / 4.8 | -0.47 / 5.2 | -0.13 / 4.7 | -0.07 / 4.7 | 0.45 / 5.9 | 0 % | 97 % | 97 % |
| 3: held shape + Bayes flat, median | 3.62 / 4.2 | 2.32 / 3.5 | 1.37 / 3.5 | 0.34 / 4.1 | 0.02 / 4.4 | -0.07 / 4.7 | 0.45 / 5.9 | 0 % | 70 % | 96 % |
| 3: held shape + Bayes flat, mean | 4.10 / 4.6 | 2.74 / 3.7 | 1.70 / 3.5 | 0.49 / 4.0 | 0.06 / 4.3 | -0.06 / 4.7 | 0.45 / 5.9 | 0 % | 70 % | 96 % |

## H₂, real noise × 2 (N2)

Bias (mean − truth) / RMSE, area units; negatives; 95 % coverage of the interval it reports.

| candidate | true 0 | true 10 | true 20 | negatives | coverage @0 | coverage @20 |
|---|---:|---:|---:|---:|---:|---:|
| today: free fit, unconstrained | 3.39 / 17.6 | 3.90 / 15.3 | 3.71 / 15.0 | 13 % | 4 % | 36 % |
| B: free fit, clipped | 8.05 / 13.7 | 4.92 / 13.2 | 3.76 / 14.9 | 0 % | 35 % | 36 % |
| E: held shape, unconstrained | 0.36 / 11.7 | 0.32 / 10.9 | 1.23 / 13.0 | 22 % | 93 % | 92 % |
| 1: held shape + NNLS | 3.97 / 9.7 | 0.92 / 10.1 | 1.28 / 12.9 | 0 % | 96 % | 92 % |
| 2: held shape + detection 1.645σ | 1.47 / 8.5 | -4.07 / 12.2 | -1.80 / 15.9 | 0 % | 96 % | 89 % |
| 2: held shape + detection 3.29σ | 0.70 / 7.6 | -8.58 / 12.1 | -14.07 / 21.5 | 0 % | 99 % | 89 % |
| 1+2: held shape, minimax (ramp 1.05σ→1.35σ) | 2.20 / 9.0 | -1.87 / 11.5 | 0.30 / 14.0 | 0 % | 96 % | 92 % |
| 3: held shape + Bayes flat, median | 7.80 / 11.2 | 3.15 / 9.3 | 1.96 / 12.4 | 0 % | 73 % | 92 % |
| 3: held shape + Bayes flat, mean | 8.78 / 11.8 | 3.86 / 9.3 | 2.28 / 12.2 | 0 % | 73 % | 92 % |

## H₂, white noise σ 1.55 (W)

Bias (mean − truth) / RMSE, area units; negatives; 95 % coverage of the interval it reports.

| candidate | true 0 | true 2.5 | true 5 | true 10 | negatives | coverage @0 | coverage @5 |
|---|---:|---:|---:|---:|---:|---:|---:|
| today: free fit, unconstrained | 0.01 / 1.7 | -0.08 / 1.3 | -0.28 / 1.6 | -0.24 / 1.8 | 13 % | 88 % | 93 % |
| B: free fit, clipped | 0.78 / 1.2 | -0.04 / 1.2 | -0.28 / 1.6 | -0.24 / 1.8 | 0 % | 94 % | 93 % |
| E: held shape, unconstrained | -0.07 / 1.5 | -0.06 / 1.5 | -0.11 / 1.4 | -0.04 / 1.5 | 13 % | 94 % | 96 % |
| 1: held shape + NNLS | 0.57 / 1.0 | -0.02 / 1.4 | -0.11 / 1.4 | -0.04 / 1.5 | 0 % | 98 % | 96 % |
| 2: held shape + detection 1.645σ | 0.13 / 0.6 | -0.73 / 2.0 | -0.18 / 1.6 | -0.04 / 1.5 | 0 % | 98 % | 95 % |
| 2: held shape + detection 3.29σ | 0.00 / 0.0 | -2.08 / 2.5 | -1.97 / 3.6 | -0.04 / 1.5 | 0 % | 100 % | 93 % |
| 1+2: held shape, minimax (ramp 1.05σ→1.35σ) | 0.27 / 0.8 | -0.28 / 1.7 | -0.12 / 1.4 | -0.04 / 1.5 | 0 % | 98 % | 96 % |
| 3: held shape + Bayes flat, median | 1.15 / 1.3 | 0.17 / 1.2 | -0.09 / 1.3 | -0.04 / 1.5 | 0 % | 71 % | 96 % |
| 3: held shape + Bayes flat, mean | 1.30 / 1.5 | 0.25 / 1.2 | -0.08 / 1.3 | -0.04 / 1.5 | 0 % | 71 % | 96 % |

## H₂ beside O₂ 50 000 (BO)

Bias (mean − truth) / RMSE, area units; negatives; 95 % coverage of the interval it reports.

| candidate | true 0 | true 10 | negatives | coverage @0 | coverage @10 |
|---|---:|---:|---:|---:|---:|
| today: free fit, unconstrained | 0.70 / 10.5 | 0.25 / 10.1 | 24 % | 11 % | 43 % |
| B: free fit, clipped | 4.15 / 7.1 | 1.26 / 7.6 | 0 % | 45 % | 43 % |
| E: held shape, unconstrained | -0.21 / 4.6 | -0.35 / 4.6 | 26 % | 95 % | 95 % |
| 1: held shape + NNLS | 1.70 / 3.2 | -0.32 / 4.5 | 0 % | 98 % | 95 % |
| 2: held shape + detection 1.645σ | 0.43 / 2.1 | -2.22 / 6.8 | 0 % | 98 % | 92 % |
| 2: held shape + detection 3.29σ | 0.00 / 0.0 | -8.42 / 9.9 | 0 % | 100 % | 92 % |
| 1+2: held shape, minimax (ramp 1.05σ→1.35σ) | 0.69 / 2.4 | -1.07 / 5.5 | 0 % | 98 % | 96 % |
| 3: held shape + Bayes flat, median | 3.78 / 4.4 | 0.24 / 4.3 | 0 % | 75 % | 95 % |
| 3: held shape + Bayes flat, mean | 4.32 / 4.8 | 0.46 / 4.3 | 0 % | 75 % | 95 % |

## O₂ beside H₂ 0 (O)

Bias (mean − truth) / RMSE, area units; negatives; 95 % coverage of the interval it reports.

| candidate | true 0 | true 5 | true 10 | true 25 | negatives | coverage @0 | coverage @10 |
|---|---:|---:|---:|---:|---:|---:|---:|
| today: free fit, unconstrained | 3.20 / 10.6 | 3.29 / 9.4 | 3.13 / 8.8 | 2.41 / 6.9 | 9 % | 5 % | 36 % |
| B: free fit, clipped | 5.35 / 8.7 | 3.75 / 8.6 | 3.30 / 8.1 | 2.41 / 6.9 | 0 % | 32 % | 36 % |
| E: held shape, unconstrained | 0.71 / 3.7 | 0.57 / 3.8 | 0.45 / 3.7 | 0.20 / 3.7 | 12 % | 95 % | 94 % |
| 1: held shape + NNLS | 1.80 / 3.0 | 0.66 / 3.6 | 0.45 / 3.7 | 0.20 / 3.7 | 0 % | 96 % | 94 % |
| 2: held shape + detection 1.645σ | 0.60 / 2.1 | -1.01 / 4.8 | -0.01 / 4.6 | 0.20 / 3.7 | 0 % | 96 % | 93 % |
| 2: held shape + detection 3.29σ | 0.00 / 0.0 | -4.30 / 5.2 | -4.74 / 8.4 | 0.20 / 3.7 | 0 % | 100 % | 93 % |
| 1+2: held shape, minimax (ramp 1.05σ→1.35σ) | 1.06 / 2.6 | -0.09 / 4.3 | 0.34 / 3.9 | 0.20 / 3.7 | 0 % | 96 % | 94 % |
| 3: held shape + Bayes flat, median | 3.18 / 3.7 | 1.24 / 3.3 | 0.54 / 3.6 | 0.20 / 3.7 | 0 % | 65 % | 95 % |
| 3: held shape + Bayes flat, mean | 3.54 / 4.0 | 1.44 / 3.2 | 0.60 / 3.5 | 0.20 / 3.7 | 0 % | 65 % | 95 % |

## O₂ beside H₂ 20 000 (OH)

Bias (mean − truth) / RMSE, area units; negatives; 95 % coverage of the interval it reports.

| candidate | true 0 | true 10 | negatives | coverage @0 | coverage @10 |
|---|---:|---:|---:|---:|---:|
| today: free fit, unconstrained | 1.93 / 9.4 | 2.85 / 8.6 | 18 % | 11 % | 49 % |
| B: free fit, clipped | 4.28 / 7.7 | 2.89 / 8.5 | 0 % | 41 % | 49 % |
| E: held shape, unconstrained | 0.40 / 5.4 | 0.59 / 5.5 | 25 % | 90 % | 92 % |
| 1: held shape + NNLS | 1.84 / 4.7 | 0.59 / 5.5 | 0 % | 95 % | 92 % |
| 2: held shape + detection 1.645σ | 0.92 / 4.4 | 0.12 / 6.1 | 0 % | 95 % | 90 % |
| 2: held shape + detection 3.29σ | 0.19 / 3.7 | -4.03 / 9.1 | 0 % | 100 % | 90 % |
| 1+2: held shape, minimax (ramp 1.05σ→1.35σ) | 1.23 / 4.5 | 0.46 / 5.7 | 0 % | 95 % | 92 % |
| 3: held shape + Bayes flat, median | 3.09 / 5.1 | 0.67 / 5.4 | 0 % | 67 % | 92 % |
| 3: held shape + Bayes flat, mean | 3.43 / 5.3 | 0.72 / 5.4 | 0 % | 67 % | 92 % |

## H₂, μ drifting 0.3 s from injection to injection (D)

Bias (mean − truth) / RMSE, area units; negatives; 95 % coverage of the interval it reports.

| candidate | true 0 | true 10 | negatives | coverage @0 | coverage @10 |
|---|---:|---:|---:|---:|---:|
| today: free fit, unconstrained | 2.22 / 8.1 | 2.15 / 7.4 | 14 % | 4 % | 38 % |
| B: free fit, clipped | 4.11 / 6.5 | 2.18 / 7.3 | 0 % | 30 % | 38 % |
| E: held shape, unconstrained | 0.04 / 4.6 | -0.00 / 4.4 | 26 % | 95 % | 94 % |
| 1: held shape + NNLS | 1.82 / 3.2 | 0.02 / 4.4 | 0 % | 97 % | 94 % |
| 2: held shape + detection 1.645σ | 0.49 / 2.2 | -1.43 / 6.3 | 0 % | 97 % | 93 % |
| 2: held shape + detection 3.29σ | 0.00 / 0.0 | -7.54 / 9.6 | 0 % | 100 % | 93 % |
| 1+2: held shape, minimax (ramp 1.05σ→1.35σ) | 0.89 / 2.6 | -0.47 / 5.1 | 0 % | 97 % | 95 % |
| 3: held shape + Bayes flat, median | 3.63 / 4.2 | 0.35 / 4.0 | 0 % | 70 % | 94 % |
| 3: held shape + Bayes flat, mean | 4.11 / 4.6 | 0.50 / 3.9 | 0 % | 70 % | 94 % |

## The held-shape estimate, unconstrained: bias, its scatter and the σ it reports (sdAcf; sdWhite the engine's white-noise σ)

| scenario | held from | true | bias | scatter (sd) | mean sdAcf | mean sdWhite | scatter / sdAcf | |A−truth| ≤ 1.96·1.2·sdAcf |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| H | oracle | 0 | 0.02 | 4.56 | 3.77 | 1.16 | 1.21 | 94 % |
| H | oracle | 10 | -0.01 | 4.56 | 3.77 | 1.16 | 1.21 | 94 % |
| H | oracle | 25 | -0.02 | 4.51 | 3.77 | 1.18 | 1.20 | 94 % |
| H | run | 0 | 0.02 | 4.56 | 3.77 | 1.16 | 1.21 | 94 % |
| H | run | 10 | -0.04 | 4.60 | 3.77 | 1.16 | 1.22 | 93 % |
| H | run | 25 | -0.10 | 4.52 | 3.78 | 1.18 | 1.20 | 94 % |
| H | runMed | 0 | 0.02 | 4.55 | 3.77 | 1.16 | 1.21 | 94 % |
| H | runMed | 10 | -0.04 | 4.54 | 3.77 | 1.16 | 1.20 | 94 % |
| H | runMed | 25 | -0.10 | 4.53 | 3.78 | 1.18 | 1.20 | 94 % |
| H | ref | 0 | 0.03 | 4.61 | 3.80 | 1.17 | 1.22 | 94 % |
| H | ref | 10 | 0.01 | 4.69 | 3.80 | 1.17 | 1.23 | 94 % |
| H | ref | 25 | 0.01 | 4.74 | 3.81 | 1.18 | 1.24 | 94 % |
| D | oracle | 0 | 0.05 | 4.59 | 3.77 | 1.16 | 1.22 | 94 % |
| D | oracle | 10 | 0.03 | 4.48 | 3.77 | 1.16 | 1.19 | 94 % |
| D | run | 0 | 0.04 | 4.58 | 3.77 | 1.16 | 1.21 | 95 % |
| D | run | 10 | -0.00 | 4.45 | 3.77 | 1.16 | 1.18 | 94 % |
| D | runMed | 0 | 0.01 | 4.56 | 3.77 | 1.16 | 1.21 | 94 % |
| D | runMed | 10 | -0.31 | 4.51 | 3.79 | 1.16 | 1.19 | 94 % |
| D | ref | 0 | 0.04 | 4.64 | 3.79 | 1.17 | 1.22 | 94 % |
| D | ref | 10 | 0.05 | 4.54 | 3.80 | 1.17 | 1.19 | 94 % |
| N2 | oracle | 0 | -0.18 | 9.16 | 7.72 | 2.28 | 1.19 | 94 % |
| N2 | oracle | 10 | -0.07 | 9.12 | 7.71 | 2.28 | 1.18 | 94 % |
| N2 | run | 0 | -0.16 | 9.16 | 7.72 | 2.28 | 1.19 | 94 % |
| N2 | run | 10 | -0.12 | 9.12 | 7.71 | 2.28 | 1.18 | 94 % |
| N2 | runMed | 0 | -0.13 | 9.16 | 7.72 | 2.28 | 1.19 | 94 % |
| N2 | runMed | 10 | -0.14 | 9.08 | 7.71 | 2.28 | 1.18 | 94 % |
| N2 | ref | 0 | -0.11 | 9.37 | 7.77 | 2.29 | 1.21 | 93 % |
| N2 | ref | 10 | -0.03 | 9.35 | 7.76 | 2.29 | 1.20 | 94 % |
| W | oracle | 0 | -0.07 | 1.52 | 1.22 | 1.54 | 1.25 | 94 % |
| W | oracle | 10 | -0.04 | 1.51 | 1.23 | 1.53 | 1.23 | 91 % |
| W | run | 0 | -0.07 | 1.53 | 1.22 | 1.55 | 1.25 | 94 % |
| W | run | 10 | -0.04 | 1.52 | 1.23 | 1.54 | 1.23 | 92 % |
| W | runMed | 0 | -0.06 | 1.52 | 1.22 | 1.54 | 1.24 | 94 % |
| W | runMed | 10 | -0.06 | 1.53 | 1.24 | 1.54 | 1.23 | 92 % |
| W | ref | 0 | -0.07 | 1.47 | 1.17 | 1.48 | 1.25 | 94 % |
| W | ref | 10 | -0.45 | 1.46 | 1.19 | 1.48 | 1.23 | 93 % |
| BO | oracle | 0 | -0.22 | 4.61 | 4.12 | 1.36 | 1.12 | 95 % |
| BO | oracle | 10 | -0.31 | 4.56 | 4.23 | 1.37 | 1.08 | 94 % |
| BO | run | 0 | -0.21 | 4.63 | 4.12 | 1.37 | 1.12 | 95 % |
| BO | run | 10 | -0.35 | 4.56 | 4.23 | 1.37 | 1.08 | 95 % |
| BO | runMed | 0 | -0.22 | 4.58 | 4.12 | 1.37 | 1.11 | 95 % |
| BO | runMed | 10 | -0.32 | 4.56 | 4.23 | 1.37 | 1.08 | 94 % |
| BO | ref | 0 | -0.19 | 4.74 | 4.15 | 1.37 | 1.14 | 95 % |
| BO | ref | 10 | -0.29 | 4.69 | 4.26 | 1.38 | 1.10 | 94 % |
| O | oracle | 0 | 0.71 | 3.62 | 2.98 | 0.83 | 1.22 | 94 % |
| O | oracle | 10 | 0.57 | 3.66 | 2.95 | 0.84 | 1.24 | 95 % |
| O | oracle | 25 | 0.43 | 3.68 | 2.94 | 0.86 | 1.25 | 94 % |
| O | run | 0 | 0.71 | 3.62 | 3.00 | 0.84 | 1.21 | 95 % |
| O | run | 10 | 0.45 | 3.70 | 2.97 | 0.85 | 1.24 | 94 % |
| O | run | 25 | 0.20 | 3.67 | 3.00 | 0.87 | 1.22 | 95 % |
| O | runMed | 0 | 0.71 | 3.62 | 3.00 | 0.84 | 1.21 | 95 % |
| O | runMed | 10 | 0.45 | 3.70 | 2.97 | 0.85 | 1.24 | 94 % |
| O | runMed | 25 | 0.20 | 3.67 | 3.00 | 0.87 | 1.22 | 95 % |
| O | ref | 0 | 0.93 | 4.00 | 3.18 | 0.89 | 1.26 | 93 % |
| O | ref | 10 | 1.05 | 4.09 | 3.16 | 0.90 | 1.29 | 92 % |
| O | ref | 25 | 1.41 | 4.16 | 3.23 | 0.92 | 1.29 | 91 % |
| OH | oracle | 0 | 0.25 | 3.91 | 2.80 | 1.13 | 1.39 | 90 % |
| OH | oracle | 10 | 0.40 | 3.82 | 2.80 | 1.14 | 1.37 | 93 % |
| OH | run | 0 | 0.23 | 3.94 | 2.82 | 1.14 | 1.40 | 91 % |
| OH | run | 10 | 0.41 | 3.84 | 2.82 | 1.15 | 1.36 | 92 % |
| OH | runMed | 0 | 0.23 | 3.94 | 2.82 | 1.14 | 1.40 | 89 % |
| OH | runMed | 10 | 0.28 | 3.85 | 2.82 | 1.15 | 1.36 | 93 % |
| OH | ref | 0 | 0.36 | 4.26 | 3.00 | 1.20 | 1.42 | 88 % |
| OH | ref | 10 | 1.08 | 4.22 | 2.99 | 1.22 | 1.41 | 89 % |

## 5. The free fit with μ held within ±1.5 s (today), ±0.6 s, ±0.3 s: H₂, real noise

| μ range | true | negatives | bias | RMSE | clipped: bias | fits restarted | mean evaluations |
|---|---:|---:|---:|---:|---:|---:|---:|
| ±1.5 s | 0 | 25 % | 2.41 | 8.68 | 4.32 | 13 % | 65 |
| ±1.5 s | 5 | 5 % | 2.06 | 7.55 | 2.50 | 12 % | 61 |
| ±1.5 s | 10 | 1 % | 1.66 | 7.72 | 1.76 | 14 % | 60 |
| ±1.5 s | 25 | 0 % | 1.49 | 7.05 | 1.49 | 11 % | 61 |
| ±0.6 s | 0 | 26 % | 2.12 | 8.81 | 4.14 | 14 % | 66 |
| ±0.6 s | 5 | 5 % | 1.70 | 7.09 | 2.17 | 12 % | 63 |
| ±0.6 s | 10 | 1 % | 1.61 | 7.44 | 1.69 | 12 % | 62 |
| ±0.6 s | 25 | 0 % | 1.39 | 7.02 | 1.39 | 10 % | 59 |
| ±0.3 s | 0 | 27 % | 1.87 | 8.80 | 3.98 | 14 % | 67 |
| ±0.3 s | 5 | 5 % | 1.61 | 7.68 | 2.18 | 13 % | 67 |
| ±0.3 s | 10 | 1 % | 1.47 | 7.47 | 1.58 | 12 % | 64 |
| ±0.3 s | 25 | 0 % | 1.24 | 6.90 | 1.24 | 10 % | 60 |

## 4. Runs: the production over a run (trapezoids, an injection every 0.5 h), bias against the truth

18 runs (each noise file's stretches in order, alternate ones: two runs a file; 24–50 injections). Profiles: blank (all 0), low (4 at 0, then 2.5, 5, then 10), mid (4 at 0, then 5, 10, 15, then 25), decay (50, 25, 15, 10, 5, 2.5, then 0). Bias of the production in area·h (in brackets, % of the true production; RMSE over the runs); then, per injection inside the runs, at true 0 and at true 10: bias / RMSE and the interval's coverage.

| candidate | blank | low | mid | decay | per injection @0 | @10 | coverage @0 / @10 | negatives |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| today: free fit, unconstrained | 50.5; 55.0 | 44.5 (23.2 %); 50.6 | 38.2 (8.1 %); 44.8 | 48.6 (117.9 %); 53.2 | 2.29 / 8.1 | 1.96 / 7.7 | — / — | 14 % |
| B: free fit, clipped | 90.3; 93.1 | 50.0 (26.0 %); 56.2 | 41.6 (8.8 %); 48.3 | 84.8 (205.6 %); 87.9 | 4.15 / 6.5 | 2.04 / 7.5 | — / — | 0 % |
| E: held shape, unconstrained | 0.8; 13.0 | -0.2 (-0.1 %); 13.0 | -0.9 (-0.2 %); 12.6 | 0.7 (1.7 %); 13.3 | 0.03 / 4.6 | -0.06 / 4.6 | — / — | 26 % |
| 1: held shape + NNLS | 38.9; 39.9 | 4.6 (2.4 %); 12.9 | 2.9 (0.6 %); 12.0 | 34.6 (83.8 %); 36.0 | 1.81 / 3.2 | -0.02 / 4.5 | 97 % / 93 % | 0 % |
| 2: held shape + detection 1.645σ | 10.7; 12.4 | -29.7 (-15.4 %); 34.3 | -1.4 (-0.3 %); 12.6 | 6.3 (15.3 %); 10.5 | 0.51 / 2.2 | -1.60 / 6.5 | 97 % / 91 % | 0 % |
| 1+2: held shape, minimax ramp | 18.5; 20.1 | -7.1 (-3.7 %); 16.8 | 0.4 (0.1 %); 12.2 | 15.3 (37.0 %); 18.1 | 0.88 / 2.6 | -0.50 / 5.2 | 97 % / 94 % | 0 % |
| 3: held shape + Bayes flat, median | 78.2; 79.5 | 15.0 (7.8 %); 18.6 | 6.7 (1.4 %); 13.4 | 70.4 (170.6 %); 71.9 | 3.63 / 4.2 | 0.32 / 4.1 | 70 % / 93 % | 0 % |
| 4: isotonic cumulative production (of E): a total only | 7.4; 10.9 | -0.2 (-0.1 %); 13.0 | -0.9 (-0.2 %); 12.6 | 5.6 (13.5 %); 11.6 | — | — | — / — | — |
| 4: pooled below-detection stretches (of E) | 14.8; 17.2 | 1.5 (0.8 %); 13.0 | 0.7 (0.1 %); 12.3 | 11.0 (26.8 %); 15.8 | 0.76 / 2.3 | -0.12 / 4.6 | — / — | 0 % |
| 1+4: empirical Bayes over the run (of E), weak ones | 7.8; 11.2 | -0.8 (-0.4 %); 11.8 | -0.0 (-0.0 %); 11.2 | 5.5 (13.3 %); 11.5 | 0.76 / 1.8 | -0.74 / 2.5 | 94 % / 89 % | 0 % |

## Cost of the free fits (the held-shape step is one linear solve: no evaluation)

- H: 5565 fits, mean evaluations 60.7, restarted 11 %, not converged 0, mean 173 ms a fit
- M6: 1592 fits, mean evaluations 62.4, restarted 12 %, not converged 0, mean 180 ms a fit
- M3: 1592 fits, mean evaluations 64.5, restarted 12 %, not converged 0, mean 186 ms a fit

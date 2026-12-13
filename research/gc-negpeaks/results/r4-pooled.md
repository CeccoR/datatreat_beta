# Round 4, question 1: noise areas pooled over a series (398 chromatograms in 9 run files, round 3's synthetic window)

## How alike the noise is within a run

| file | chromatograms | its noise areas' RMS: CV across the run | the cheap scale: CV | correlation of the two |
|---|---:|---:|---:|---:|
| 0 | 25 | 43.4 % | 9.5 % | 0.41 |
| 1 | 42 | 33.9 % | 9.5 % | 0.32 |
| 2 | 44 | 49.7 % | 15.0 % | 0.58 |
| 3 | 48 | 49.4 % | 14.7 % | 0.61 |
| 4 | 46 | 39.5 % | 13.2 % | 0.64 |
| 5 | 49 | 46.2 % | 10.7 % | 0.60 |
| 6 | 46 | 35.9 % | 10.9 % | 0.38 |
| 7 | 48 | 40.0 % | 11.8 % | 0.67 |
| 9 | 50 | 32.6 % | 9.6 % | 0.46 |

## False detections at a true 0, and power, by rule and budget (every run file a series)

| rule | noise fits a series | false detections at 0 | in the noisiest third | in the quietest third | detected at 10 | at 15 | at 30 |
|---|---:|---:|---:|---:|---:|---:|---:|
| R1: 19 a chromatogram | 19 × n (median 874) | 5.1 % | 5.7 % | 5.9 % | 30.2 % | 50.9 % | 81.8 % |
| pooled, raw | 19 (median 46) | 3.8 % | 5.1 % | 3.8 % | 23.5 % | 41.9 % | 80.8 % |
| pooled, standardised | 19 (median 46) | 3.9 % | 3.5 % | 5.7 % | 25.3 % | 45.0 % | 85.5 % |
| pooled, raw | 50 (median 92) | 3.9 % | 4.5 % | 4.3 % | 26.4 % | 49.8 % | 92.6 % |
| pooled, standardised | 50 (median 92) | 4.1 % | 3.5 % | 5.7 % | 25.5 % | 48.1 % | 92.6 % |
| pooled, raw | 100 (median 138) | 4.2 % | 5.3 % | 4.5 % | 31.0 % | 58.5 % | 98.4 % |
| pooled, standardised | 100 (median 138) | 4.3 % | 3.8 % | 5.7 % | 28.9 % | 55.3 % | 97.4 % |
| pooled, raw | 200 (median 230) | 4.5 % | 5.7 % | 4.4 % | 33.9 % | 64.1 % | 99.4 % |
| pooled, standardised | 200 (median 230) | 4.6 % | 4.1 % | 6.0 % | 32.1 % | 60.8 % | 99.1 % |
| pooled, raw | 400 (median 420) | 4.6 % | 5.9 % | 4.4 % | 35.1 % | 67.0 % | 99.8 % |
| pooled, standardised | 400 (median 420) | 4.8 % | 4.7 % | 5.7 % | 34.0 % | 66.9 % | 99.7 % |

## How stable a pooled threshold is (its exceedance against the run's full pool, standardised; 200 draws a budget)

| noise fits a series | exceedance: mean | sd | q05 | q95 |
|---:|---:|---:|---:|---:|
| 19 | 3.6 % | 2.9 % | 0.4 % | 9.5 % |
| 50 | 3.7 % | 2.2 % | 1.0 % | 7.9 % |
| 100 | 4.2 % | 1.8 % | 1.8 % | 7.4 % |
| 200 | 4.5 % | 1.3 % | 2.7 % | 6.9 % |
| 400 | 4.7 % | 0.7 % | 3.6 % | 6.0 % |

## Short series (n chromatograms of one run; 400 draws each): false detections at 0, detected at 15

| n | pooled, budget 100 (19 a chromatogram at most) | R1 each (19 a chromatogram) |
|---:|---:|---:|
| 1 | 7.2 %, 51.2 % | 7.2 %, 51.2 % |
| 2 | 3.0 %, 30.0 % | 6.6 %, 50.2 % |
| 3 | 3.7 %, 46.6 % | 5.3 %, 53.9 % |
| 5 | 3.4 %, 55.1 % | 4.3 %, 50.3 % |
| 10 | 5.7 %, 62.5 % | 5.3 %, 51.1 % |

## The user's chromatograms (453): the cheap scale against the run's median, and R1 against pooled

- the scale over its run's median: q05 0.85, median 1.00, q95 1.21; outside 0.7–1.4 (a chromatogram the pool would misjudge): 3
- H₂ detected: R1 393, pooled (standardised, about 5 noise fits a chromatogram) 398; the same verdict in 440 of 453

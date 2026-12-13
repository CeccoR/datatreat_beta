# GC negative areas, round 5: the budget of the series-pooled threshold

Research, not part of the app: no app file is changed. Round 4 is [round4.md](round4.md).

## 1. The budget study (`scripts/r5-pools.mjs`, `scripts/r5-budget.mjs`)

### The question
- **Round 4's pooled threshold:** the free fit's noise areas, drawn ⌈B/n⌉ a chromatogram over a
  series of n, and their conformal 95 % quantile.
- **What is asked:** where does spending more noise fits per series stop paying? The budget B
  runs from 19 to 2000.

### The set-up
- **The user's noise:** round 3's 398 chromatograms of the user's runs, with a synthetic
  window of known truth, in their 9 series (25–50 a series).
  - The window is rebuilt to the bit: its level-0 area equals round 3's in 398/398.
  - Each chromatogram got a pool of ⌈4000/n⌉ noise windows at random places in its own clean
    stretches, each fitted again by the free fit under its level-0 background: 36 054 fits
    over 9 series.
  - Each series has about 4000 noise areas in all, so a budget draws from a pool at least twice
    its size up to 2000.
  - Series of 20 and 10 were drawn from the same runs at random.
- **Other noises:** wholly synthetic series of 30 chromatograms for each of round 3's four
  noise kinds (white; smoothed white, like the user's; AR(1) 0.85; wandering AR(1) 0.97), with
  134 independent noise windows a chromatogram.
- **Repeats:** each budget is drawn 200 times a series, with different random noise windows.

**The measures, per budget:**

| measure | how it is taken |
|---|---|
| false detections at a true 0 | on the series' own test areas, and against the pool's noise windows not drawn: an unbiased estimate of the threshold's true rate |
| their spread across draws | corrected for the pool's finite size (draws overlap); where more than half of a pool would be drawn, the spread is not given ("pool exhausted") |
| the threshold | its mean and its CV across draws |
| power | the share detected at true 10, 15, 20 and 30 area |
| bias | of the value reported (the area if detected, else 0) at true 0, 10 and 15 |
| time a series | budget × the measured time of a noise fit |

### The knee
**The criterion:** the smallest budget past which every further step adds less than 0.5 point
of power at 15 area per 100 fits, and narrows the false detections' spread by less than 0.1
point per 100 fits.

**The user's runs, whole series** (`results/r5-budget.md`, curves in `results/r5-budget.svg`):

| budget | false detections at 0 | against the pool ± spread | threshold, CV | detected at 10 / 15 / 20 / 30 | bias at 0 / 10 / 15 | time a series |
|---:|---:|---:|---:|---:|---:|---:|
| 19 | 3.8 % | 4.1 ± 3.0 % | 19.4, 47 % | 25 / 45 / 65 / 87 % | +0.70 / −4.96 / −5.27 | 6 s |
| 50 | 3.7 % | 4.2 ± 2.2 % | 17.1, 35 % | 27 / 51 / 74 / 95 % | +0.72 / −4.53 / −4.09 | 11 s |
| 100 | 4.2 % | 4.7 ± 1.9 % | 15.1, 25 % | 31 / 59 / 83 / 98.6 % | +0.80 / −3.71 / −2.53 | 18 s |
| 200 | 4.1 % | 4.8 ± 1.5 % | 14.5, 19 % | 32 / 62 / 86 / 99.3 % | +0.80 / −3.48 / −1.94 | 31 s |
| 300 | 4.2 % | 4.9 ± 1.3 % | 14.2, 16 % | 33 / 64 / 88 / 99.4 % | +0.82 / −3.34 / −1.57 | 44 s |
| **500 (knee)** | 4.2 % | 5.0 ± 1.1 % | 13.9, 12 % | 33 / 66 / 89 / 99.6 % | +0.82 / −3.24 / −1.26 | 71 s |
| 750 | 4.0 % | 4.9 ± 1.0 % | 13.9, 10 % | 33 / 66 / 90 / 99.6 % | +0.81 / −3.27 / −1.20 | 106 s |
| 1000 | 4.0 % | 5.0 ± 0.9 % | 13.7, 8 % | 33 / 67 / 90 / 99.6 % | +0.81 / −3.23 / −1.08 | 139 s |
| 1500 | 3.9 % | 5.0 ± 0.9 % | 13.6, 6 % | 33 / 67 / 91 / 99.7 % | +0.80 / −3.19 / −0.97 | 209 s |
| 2000 | 3.9 % | 5.0 ± 1.0 % | 13.6, 5 % | 34 / 68 / 91 / 99.7 % | +0.80 / −3.14 / −0.92 | 277 s |

- **Power at 15 area** rises fast to 200 noise fits (45 → 62 %) and to 500 (66 %), then by
  only 2 points to 2000 (68 %).
- **The false detections' spread** falls from ± 3 points to ± 1.1 at 500, then stays near
  ± 1.
- **The threshold's CV** keeps falling (12 % at 500, 5 % at 2000), but it no longer moves
  power, because its mean settles at 13.6–13.9 area.
- **The false detections** stay at 4–5 % at every budget, as the conformal rule promises.
- **The bias at 0** stays at +0.8 area. Near the threshold the bias falls with the threshold's
  jitter (at 15 area: −5.3 → −1.3 at 500, −0.9 at 2000).
- **Past 500, each further 100 fits buys under 0.5 point of power and under 0.1 point of
  spread:** 500 is the knee, about 70 s a series on one thread (25 s on 3 workers).

### Does the knee depend on the series' length or the noise's colour?

| series | knee | power at 15 there | at 2000 |
|---|---:|---:|---:|
| the user's runs, whole (25–50) | 500 | 66 % | 68 % |
| the user's runs, 20 a series | 500 | 66 % | 68 % |
| the user's runs, 10 a series | 300 or more (the pool of 10 chromatograms runs out beyond) | 65 % | — |
| synthetic, white noise (30) | 500 | 100 % (threshold 2.5 area) | 100 % |
| synthetic, smoothed white (30), like the user's | 1000 (500: 47.5 %, 1000: 50.9 %) | 51 % | 52 % |
| synthetic, AR(1) 0.85 (30) | 500 | 29 % | 30 % |
| synthetic, wandering AR(1) 0.97 (30) | 500 | 7.7 % (threshold 98 area) | 7 % |

- **Length:** no. What counts is the number of noise areas drawn, not how many chromatograms
  they come from; the noise is alike across a run (round 4).
- **Noise colour:** no, within a factor of two. The knee is at 500 for white, AR(1) and
  wandering noise, and at 1000 for the synthetic smoothed white, where 500 → 1000 still adds 3.4 points at 15
  area (0.7 per 100 fits, just over the criterion).
  - On the user's own noise the knee is 500.
  - The noise's colour sets the threshold's level (2.5 area in white noise, 14 on the user's,
    98 in wandering noise) and so the power, not where spending stops paying.
  - In every kind, the false detections against the pool stay at 5 % ± 1 from 500 noise fits
    on.

  These synthetic series are one series of 30 each, so their own false detections on 30 test
  areas (0–7 %) carry ± 4 points of sampling error; the rate against the pool is the precise
  one.

**The rule:** 500 noise fits a series, drawn ⌈500/n⌉ a chromatogram, and at least 19 for a
single chromatogram (R1). Up to 1000 where the last points of power matter (smoothed noise: +3
points at 15 area, for twice the time). Series in which the chromatograms' noise differs (round 4's check, a
chromatogram's scale outside 0.7–1.4 × the run's median) take those chromatograms apart, each
with its own 19.

## 2. The user's comment on the H₂ shoulder (round 4)

- **The suspected cause.** The shoulder that every run's H₂ peak has and the standards' lacks
  (26 % against 3 % of the area, round 4 §2) is likely a matrix effect: the standards are in
  CO₂, the runs in Ar.
- **The user's next step.** They will dilute the standard cylinder with Ar, so that the
  standards reach the detector in the runs' matrix.
- **What to do once that calibration exists.** Run round 4's fixed-shape comparison and drift
  check again on it, in one command (`round4.md`, "Re-running on a new calibration"):

  ```sh
  node r4-run.mjs DATA CALTCD CALTABLE OUT 4
  ```

  - **If the matrix was the cause:** the November runs' H₂ will show δ under 1 % and an area
    error under about 1 % against the free fit. The switch "use the fixed shape derived from
    here" would then apply to the runs, with its 13 ms a chromatogram and its reproducibility.
  - **If not:** the drift check keeps sending those windows back to the free fit, and this
    round's pooled threshold (500 noise fits a series) decides detection.

## Reproduce

From `scripts/`, with DATA the data folder, OUT3 round 3's output folder and OUT a folder
outside the repository:

```sh
node r5-pools.mjs user DATA OUT3 OUT 4    # 36 054 noise fits, about 21 min on 4 cores
node r5-pools.mjs colour OUT 4            # synthetic, no data
node r5-budget.mjs OUT3 OUT OUT/r5-budget.svg     # results/r5-budget.md and the curves
```

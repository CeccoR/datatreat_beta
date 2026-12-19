# GC: H₂ and O₂ areas that are never negative

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 2458780, checked out apart.

Research, not part of the app: no app file is changed. The engine studied is `gc-tcd.js`
as it stands at v621 (`ENGINE_ID` `tcd-3`).

**Round 3** (the shape free, the noise from each chromatogram itself, the user's detection
rule): [round3.md](round3.md).
**Round 4** (noise areas pooled over a series; a fixed shape from the Calibration standards):
[round4.md](round4.md).
**Round 5** (the pooled threshold's budget; re-running round 4 on a new calibration):
[round5.md](round5.md).

## Question

The user: *"I don't want negative peaks. Find a solution that doesn't produce them."*

The goal is the best way for the GC engine to never give a negative H₂ or O₂ area while
adding as little bias as possible.

A first study (December 2026, in the session's scratchpad only) found the following:

- Today's fit gives 12 negative H₂ areas and 1 negative O₂ area on 453 real chromatograms,
  all at blank level.
- The σ the engine reports there is about 6 times smaller than the real scatter.
- A hard bound A ≥ 0 inside the fit biases blanks upward (+4.5 area at a true 0 on real
  noise). It also moves other fits through the solver's path: 3 H₂ above 100 area moved by
  more than 1 % (up to 3.5 %), and 17 O₂ moved by more than 1 % (up to 13.7 %). It costs
  +11 % evaluations and +14 % CPU.

The bound is therefore not studied again here.

## The trade-off

No estimator that is always ≥ 0 can be unbiased near 0:

- **At a true area of 0.** The expected value of an estimator that is ≥ 0 is ≥ 0. It equals
  0 only if the estimator returns exactly 0 every time, and noise makes that impossible.
- **Near 0.** An estimator that sets every small result to 0, to stay unbiased at 0, reports
  0 for small real peaks. It is then biased low there.

What can be chosen is where the bias goes and how large it is. In units of the estimate's σ,
for a Gaussian unconstrained estimate (`scripts/theory.mjs`):

| estimator (σ = 1) | bias @0 | @0.5 | @1 | @1.5 | @2 | @3 | max \|bias\| | RMSE @0 | RMSE @1 | 95 % coverage @0 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| unconstrained (allows < 0) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1.00 | 1.00 | 95 % |
| clip = NNLS, max(0, A) | +0.40 | +0.20 | +0.08 | +0.03 | +0.01 | 0 | **0.40** | 0.71 | 0.87 | 98 % |
| detection at 1.645σ (else 0) | +0.10 | −0.23 | −0.42 | −0.44 | −0.35 | −0.10 | 0.45 | 0.47 | 1.10 | 98 % |
| detection at 3.29σ (L_D) | 0.00 | −0.49 | −0.96 | −1.37 | −1.63 | −1.47 | 1.69 | 0.08 | 1.03 | 100 % |
| Bayes, flat prior on [0, ∞), median | +0.80 | +0.54 | +0.34 | +0.20 | +0.10 | +0.02 | 0.80 | 0.92 | 0.76 | 70 % |
| Bayes, flat prior on [0, ∞), mean | +0.90 | +0.63 | +0.42 | +0.25 | +0.14 | +0.03 | 0.90 | 1.00 | 0.77 | 70 % |
| **minimax ramp** (0 below 1.05σ, linear to 1.35σ, then A) | +0.20 | −0.06 | −0.18 | −0.19 | −0.13 | −0.03 | **0.197** | 0.58 | 1.02 | 98 % |

- The ramp has the smallest largest |bias| in the ramp family searched (thresholds included).
- A flat prior (Jeffreys' for a location parameter) is the worst choice for bias.
- Every bias scales with σ. The lever that matters most is a smaller σ.

## Methods

### Data
- **The user's data:** 10 files, 421 run chromatograms and 34 standards, read with the app's
  readers.
  - Only aggregates are reported here.
  - The scripts take the data folder as an argument and write per-chromatogram results only
    to an output folder outside the repository.
- **Synthetic data:** 15 625 fits, drawn from the engine's own model (`scripts/model.mjs`).
  - **Real noise:** 795 peak-free stretches (346–416 and 406–476 s) of the real runs, moved
    under the 268–326 s window.
  - **White noise:** σ 1.55.
  - **Variation:** each synthetic run has its own peak shape, a perturbation of the median
    real shape. μ drifts from injection to injection (sd 0.1 s, or 0.3 s in scenario D), and
    O₂ follows it. The step height and S310 vary.
  - **Scenarios:** H₂ at 0, 2.5, 5, 10, 15, 25 and 50 area beside O₂ 200; noise × 2; H₂
    beside O₂ 50 000; O₂ at 0–25 beside H₂ 0 and beside H₂ 20 000; μ drifting by 0.3 s.
  - **Strong injections:** each synthetic run has 6 strong injections, from which it takes
    its shape.

### The held-shape estimate (candidate 1's base)
1. The engine's free fit is kept for everything but the weak peak.
2. The weak peak's shape is held: the file's median over its strong peaks (≥ 3 of 300 area;
   O₂ 150), else over its middling peaks (≥ 5 of 30 area), else a reference shape.
3. Its position is held: μ(H₂) = μ(O₂) − Δ, with Δ the file's median offset (14.96 s over the
   real runs, sd 0.07–0.12 s within a file). O₂ is placed the same way from a clear H₂, or at
   the file's median.
4. Its area and a straight baseline are fitted again by linear least squares on the points
   the fit used.
5. The area is then linear in the data, so non-negative least squares is exact:
   max(0, A).
6. σ comes from the residuals' autocovariance (lags 0–3, since the detector's noise is
   smoothed: lag-1 correlation 0.80, lag-2 0.40), times 1.2. The 1.2 is the ratio of the
   true scatter to that σ found on the synthetic data, white and real noise alike.
7. A weak peak is one whose free-fit area is below 60. Stronger peaks keep the free fit as
   today.
8. The step costs one linear solve: 1.3 ms for both gases, against a free fit of about
   200 ms.

### Candidates
- **1:** held shape + NNLS.
- **2:** held shape + detection (0 below k·σ, with a one-sided upper limit).
- **1+2:** held shape + the minimax ramp.
- **3:** held shape + Bayes, flat prior on [0, ∞).
- **4:** run level: the isotonic cumulative production (a total only), pooled below-detection
  stretches, and empirical Bayes over the file (a non-parametric maximum-likelihood prior of
  the file's true areas, and each weak injection's posterior mean).
- **5:** at the source: the free fit with μ held within ±0.6 or ±0.3 s.
- **Reference rows:** "today" (the free fit), "B" (the free fit clipped) and "E" (held shape,
  unconstrained).

## Results: synthetic data

### Today's free fit and candidate 5

- **Today's free fit, true H₂ 0, real noise:** bias +2.3, RMSE 8.1, 25 % negative. The σ it
  reports covers the truth 5 % of the time.
- **Its bias does not come from μ's range** but from the free shape (6 parameters) fitting a
  bump of noise. Holding μ closer changes almost nothing:

| μ range | negatives @0 | bias @0 | RMSE @0 | bias @5 | bias @10 | clipped: bias @0 | restarted | evaluations |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ±1.5 s (today) | 25 % | +2.41 | 8.68 | +2.06 | +1.66 | +4.32 | 13 % | 65 |
| ±0.6 s | 26 % | +2.12 | 8.81 | +1.70 | +1.61 | +4.14 | 14 % | 66 |
| ±0.3 s | 27 % | +1.87 | 8.80 | +1.61 | +1.47 | +3.98 | 14 % | 67 |

### The held-shape estimate, unconstrained

- **Unbiased in every scenario:** |bias| ≤ 0.2 area for H₂; O₂ beside H₂ 0 +0.7.
- **Scatter:** 4.6 area on real noise, against the free fit's 8.1.
- **Symmetric:** half of the estimates are negative at a true 0.
- **Calibrated σ:** 1.2·sdAcf gives 92–95 % coverage (88–91 % for O₂ on H₂ 20 000's tail).
- **Robust to where the shape comes from:**
  - a μ drifting 0.3 s: bias +0.04;
  - the reference shape instead of the run's: H₂ bias ≤ 0.5, O₂ up to +1.4 at 25;
  - O₂ 50 000 beside: −0.2;
  - noise × 2: scatter 9.2.

| scenario | shape from | true | bias | scatter | mean sdAcf | engine's white σ | scatter/sdAcf | coverage (1.96·1.2·sdAcf) |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| H₂, real noise | run | 0 | +0.02 | 4.56 | 3.77 | 1.16 | 1.21 | 94 % |
| H₂, real noise | run | 10 | −0.04 | 4.60 | 3.77 | 1.16 | 1.22 | 93 % |
| H₂, μ drift 0.3 s | run | 10 | −0.00 | 4.45 | 3.77 | 1.16 | 1.18 | 94 % |
| H₂, noise × 2 | run | 0 | −0.16 | 9.16 | 7.72 | 2.28 | 1.19 | 94 % |
| H₂, white σ 1.55 | run | 0 | −0.07 | 1.53 | 1.22 | 1.55 | 1.25 | 94 % |
| H₂ beside O₂ 50 000 | run | 10 | −0.35 | 4.56 | 4.23 | 1.37 | 1.08 | 95 % |
| O₂ beside H₂ 0 | run | 0 | +0.71 | 3.62 | 3.00 | 0.84 | 1.21 | 95 % |
| O₂ beside H₂ 20 000 | run | 10 | +0.41 | 3.84 | 2.82 | 1.15 | 1.36 | 92 % |
| H₂, real noise | reference | 10 | +0.01 | 4.69 | 3.80 | 1.17 | 1.23 | 94 % |

### Per injection: H₂ beside O₂ 200, real noise (795 stretches a level)

Each cell is bias / RMSE in area; 1 area of H₂ ≈ 0.15 ppm, of O₂ ≈ 1 ppm.

| candidate | true 0 | 2.5 | 5 | 10 | 15 | 25 | 50 | negatives | coverage @0 | @5 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today: free fit | +2.28 / 8.1 | +2.09 / 7.5 | +2.15 / 7.5 | +1.91 / 7.6 | +1.82 / 7.4 | +1.59 / 7.0 | +0.75 / 6.7 | 7 % | 5 % | 40 % |
| B: free fit, clipped | +4.15 / 6.5 | +3.06 / 6.3 | +2.59 / 6.7 | +1.99 / 7.4 | +1.83 / 7.4 | +1.59 / 7.0 | +0.75 / 6.7 | 0 | 30 % | 40 % |
| E: held shape, unconstrained | +0.02 / 4.6 | −0.01 / 4.6 | −0.01 / 4.5 | −0.04 / 4.6 | −0.06 / 4.5 | −0.07 / 4.7 | +0.45 / 5.9 | 13 % | 94 % | 94 % |
| **1: held shape + NNLS** | **+1.80 / 3.2** | +0.83 / 3.5 | +0.32 / 4.0 | −0.00 / 4.5 | −0.06 / 4.5 | −0.07 / 4.7 | +0.45 / 5.9 | 0 | 97 % | 94 % |
| 2: + detection 1.645σ | +0.50 / 2.2 | −1.24 / 3.6 | −1.99 / 5.2 | −1.51 / 6.4 | −0.38 / 5.3 | −0.07 / 4.7 | +0.45 / 5.9 | 0 | 97 % | 97 % |
| 2: + detection 3.29σ | +0.03 / 0.6 | −2.37 / 2.7 | −4.67 / 5.2 | −7.37 / 9.6 | −5.88 / 11.0 | −0.58 / 6.3 | +0.45 / 5.9 | 0 | 100 % | 98 % |
| **1+2: + minimax ramp** | **+0.86 / 2.6** | −0.46 / 3.7 | −0.91 / 4.8 | −0.47 / 5.2 | −0.13 / 4.7 | −0.07 / 4.7 | +0.45 / 5.9 | 0 | 97 % | 97 % |
| 3: + Bayes flat, median | +3.62 / 4.2 | +2.32 / 3.5 | +1.37 / 3.5 | +0.34 / 4.1 | +0.02 / 4.4 | −0.07 / 4.7 | +0.45 / 5.9 | 0 | 70 % | 96 % |
| 3: + Bayes flat, mean | +4.10 / 4.6 | +2.74 / 3.7 | +1.70 / 3.5 | +0.49 / 4.0 | +0.06 / 4.3 | −0.06 / 4.7 | +0.45 / 5.9 | 0 | 70 % | 96 % |

The other scenarios agree, at true 0 / 10:

| candidate | μ drift 0.3 s | noise × 2 | H₂ beside O₂ 50 000 | O₂ beside H₂ 0 | O₂ beside H₂ 20 000 | white σ 1.55 (0 / 5) |
|---|---:|---:|---:|---:|---:|---:|
| today | +2.22 / +2.15 | +3.39 / +3.90 | +0.70 / +0.25 | +3.20 / +3.13 | +1.93 / +2.85 | +0.01 / −0.28 |
| B: clipped | +4.11 / +2.18 | +8.05 / +4.92 | +4.15 / +1.26 | +5.35 / +3.30 | +4.28 / +2.89 | +0.78 / −0.28 |
| 1: held + NNLS | +1.82 / +0.02 | +3.97 / +0.92 | +1.70 / −0.32 | +1.80 / +0.45 | +1.84 / +0.59 | +0.57 / −0.11 |
| 1+2: held + ramp | +0.89 / −0.47 | +2.20 / −1.87 | +0.69 / −1.07 | +1.06 / +0.34 | +1.23 / +0.46 | +0.27 / −0.12 |
| 2: held + 1.645σ | +0.49 / −1.43 | +1.47 / −4.07 | +0.43 / −2.22 | +0.60 / −0.01 | +0.92 / +0.12 | +0.13 / −0.18 |

### Runs: production (candidate 4, and every per-injection candidate summed)

- **Setup:** 18 synthetic runs of 24–50 injections, one every 0.5 h, each made of a noise
  file's stretches in order. True profiles:
  - **blank:** all 0;
  - **low:** 4 at 0, then 2.5 and 5, then 10;
  - **mid:** 4 at 0, then 5, 10 and 15, then 25;
  - **decay:** 50, 25, 15, 10, 5, 2.5, then 0.
- **Production columns:** bias in area·h (% of the true production); RMSE over the runs.
- **Per-injection columns:** bias / RMSE inside the runs, at true 0 and at true 10.

| candidate | blank | low | mid | decay | per injection @0 | @10 | coverage @0 / @10 | negatives |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| today: free fit | +50.5; 55.0 | +44.5 (+23 %); 50.6 | +38.2 (+8.1 %); 44.8 | +48.6; 53.2 | +2.29 / 8.1 | +1.96 / 7.7 | — | 14 % |
| B: clipped | +90.3; 93.1 | +50.0 (+26 %); 56.2 | +41.6 (+8.8 %); 48.3 | +84.8; 87.9 | +4.15 / 6.5 | +2.04 / 7.5 | — | 0 |
| E: held, unconstrained | +0.8; 13.0 | −0.2 (−0.1 %); 13.0 | −0.9 (−0.2 %); 12.6 | +0.7; 13.3 | +0.03 / 4.6 | −0.06 / 4.6 | — | 26 % |
| 1: held + NNLS | +38.9; 39.9 | +4.6 (+2.4 %); 12.9 | +2.9 (+0.6 %); 12.0 | +34.6; 36.0 | +1.81 / 3.2 | −0.02 / 4.5 | 97 / 93 % | 0 |
| 2: held + detection 1.645σ | +10.7; 12.4 | −29.7 (−15 %); 34.3 | −1.4 (−0.3 %); 12.6 | +6.3; 10.5 | +0.51 / 2.2 | −1.60 / 6.5 | 97 / 91 % | 0 |
| 1+2: held + ramp | +18.5; 20.1 | −7.1 (−3.7 %); 16.8 | +0.4 (+0.1 %); 12.2 | +15.3; 18.1 | +0.88 / 2.6 | −0.50 / 5.2 | 97 / 94 % | 0 |
| 3: held + Bayes, median | +78.2; 79.5 | +15.0 (+7.8 %); 18.6 | +6.7 (+1.4 %); 13.4 | +70.4; 71.9 | +3.63 / 4.2 | +0.32 / 4.1 | 70 / 93 % | 0 |
| 4: isotonic cumulative (total only) | +7.4; 10.9 | −0.2 (−0.1 %); 13.0 | −0.9 (−0.2 %); 12.6 | +5.6; 11.6 | — | — | — | — |
| 4: pooled stretches | +14.8; 17.2 | +1.5 (+0.8 %); 13.0 | +0.7 (+0.1 %); 12.3 | +11.0; 15.8 | +0.76 / 2.3 | −0.12 / 4.6 | — | 0 |
| 1+4: empirical Bayes (file) | +7.8; 11.2 | −0.8 (−0.4 %); 11.8 | −0.0 (−0.0 %); 11.2 | +5.5; 11.5 | +0.76 / 1.8 | −0.74 / 2.5 | 94 / 89 % | 0 |

For scale, a blank run here is about 22 h: +38.9 area·h is +1.8 area an injection, about
0.27 ppm of H₂.

## Results: the user's data (aggregates only)

### Shapes, σ and negatives
- **Where the held shapes come from:**
  - H₂: in 6 files from their strong peaks, in 4 from their middling ones;
  - O₂: in 9 files from strong peaks, in 1 from middling ones.
- **Weak peaks:** 119 for H₂, 8 for O₂.
- **Their σ (1.2·sdAcf):** median 4.7 area for H₂ and 4.3 for O₂. The engine's formal sd
  there is 1.6 and 1.8.

| candidate | H₂ < 0 | O₂ < 0 | H₂ = 0 | O₂ = 0 | H₂ changed from today by > 1 area | O₂ changed by > 1 area |
|---|---:|---:|---:|---:|---:|---:|
| today: free fit | 12 | 1 | 0 | 0 | — | — |
| B: clipped | 0 | 0 | 12 | 1 | 12 | 1 |
| E: held, unconstrained | 19 | 0 | 0 | 0 | 80 | 7 |
| 1: held + NNLS | 0 | 0 | 19 | 0 | 87 | 7 |
| 2: held + detection 1.645σ | 0 | 0 | 52 | 1 | 101 | 7 |
| 1+2: held + ramp | 0 | 0 | 42 | 1 | 99 | 7 |
| 3: held + Bayes, median | 0 | 0 | 0 | 0 | 97 | 7 |
| 4: pooled stretches | 0 | 0 | 10 | 0 | 96 | 7 |
| 1+4: empirical Bayes (file) | 0 | 0 | 0 | 0 | 106 | 7 |

### Blanks: H₂ in the 30 O₂ standards

The true H₂ is near 0; the GC table says 1.2 ppm in median. Their σ (1.2·sdAcf) is 4.65, and
the held-shape areas' scatter is 4.68: the σ is calibrated on real blanks too.

| candidate | mean | sd | negatives |
|---|---:|---:|---:|
| today: free fit | 3.87 | 8.45 | 7 |
| B: clipped | 5.25 | 7.03 | 0 |
| E: held, unconstrained | 1.16 | 4.68 | 10 |
| 1: held + NNLS | 2.62 | 2.88 | 0 |
| 2: held + detection 1.645σ | 0.00 | 0.00 | 0 |
| 1+2: held + ramp | 0.52 | 1.74 | 0 |
| 3: held + Bayes, median | 4.37 | 2.89 | 0 |
| 4: pooled stretches | 1.16 | 0.00 | 0 |
| 1+4: empirical Bayes (file) | 0.49 | 0.04 | 0 |

### Downstream

- **Calibration lines.**
  - O₂ (free intercept): slope 9749.6, intercept −468 ppm, unchanged for every candidate.
    The O₂ standards are all strong.
  - H₂ through 0: 67 645.8, unchanged.
  - H₂ with the 30 blanks as level 0: the intercept is 0.57 ppm today. It becomes 0.78
    (clip), 0.17 (E), 0.39 (NNLS), 0.08 (ramp), 0.07 (empirical Bayes), 0.00 (detection),
    0.65 (Bayes median).
- **k from the GC table:** unchanged (≤ 0.01 %). It is taken over injections ≥ 0.02 % mol,
  all strong.
- **Production Rate:** rates over 0–24 h (the card's defaults), and the production of each
  run through the calibration.
  - In the active runs no candidate moves anything by more than 0.07 %.
  - In the 0 mg run (H₂ about 40 area), every held-shape candidate, the isotonic total
    included, lowers H₂ by 4.0 %. Their mean held − free is about −2.7 area. It is the free
    fit's positive bias (+1.6 to +2.3 area at 0–25 on real noise) taken away, not something
    the non-negativity adds.
  - In the other low files every candidate stays within ±0.2 %; the clip alone moves them by
    ≤ 0.1 %.

### Robustness: where the shape comes from

The H₂ peak's shape changed between the March runs and the October–November ones.

- A March file held with a November file's shape (or the reference) reads +6 to +11 area
  more than its free fit at 0–150 area, that is 10–15 % at 60–100.
- Held with the shape of the same period (the other March file), or with its own middling
  peaks (≥ 5 of ≥ 30 area), it reads −0.3 to −4.5 area. That is again the free fit's bias
  taken away.
- A wrong shape biases in proportion to the true area, not at 0.
- The shape must therefore come from the run itself, from its strong peaks or else its
  middling ones. Borrowing from another period of the column needs a check: the run's median
  of (held − free) over 30–150 area should stay within a few area, and it should be said when
  it does not.

### Cost

- The held-shape step: 1.3 ms a chromatogram, no extra evaluation, no restart, nothing
  that can fail to converge.
- The free fit is unchanged: 41 restarts, every fit converged.
- The free fits themselves are today's: about 60 evaluations a synthetic fit and 11 %
  restarted, with nothing added by the held-shape step.

## Recommendation

1. **Hold the weak peak's shape and position** (the held-shape estimate). This is the lever:
   - σ on real noise falls from 8.1 to 4.6 area (H₂ ≈ 0.7 ppm);
   - today's own positive bias at low levels (+2 area) goes;
   - the error becomes symmetric and Gaussian, with a σ that is honest (94 % coverage).
2. **On it, one of two non-negative rules:**
   - **NNLS, max(0, A).** The simplest and exact.
     - It is monotone: a larger signal never gives a smaller area, and a detected peak is
       never set to 0.
     - Its bias is always ≥ 0: +1.8 area at a true 0 (0.27 ppm H₂, about 1.8 ppm O₂),
       +0.3 at 1σ, none from 2σ up.
     - That is less than today's unconstrained free fit (+2.3, with negatives).
   - **The minimax ramp.** It halves the largest bias, to ±0.9 area (≈ 0.14 ppm H₂), at the
     price of a "not detected" zone: below 1.05σ (≈ 5 area ≈ 0.7 ppm H₂) the area is 0.
     It needs the calibrated σ.

   Both give 0 negatives on the user's data and on 15 625 synthetic fits.
3. **The production.** Run-level estimates (the isotonic total, empirical Bayes) bring the
   production's bias down further: +7.8 area·h on a 22 h blank run against +38.9 for NNLS,
   and ≤ 0.4 % at low levels.
   - They make an injection's value depend on the others (the empirical Bayes shrinks a
     true 10 by 7 %).
   - The isotonic total has no per-injection values of its own.
   - They are not recommended for what is shown per injection.
4. **Not recommended:**
   - the bound inside the fit, or a clip of the free fit (+4 at 0, and the free fit's
     σ 8);
   - detection at 3.29σ (−7 at 10);
   - a flat-prior Bayes (+3.6 to +4.1 at 0);
   - narrowing μ (no gain).

### Implementation cost
- **Engine.** A held-shape step after the free fit:
  - a linear solve, its σ from the residuals' autocovariance × 1.2, and the rule chosen;
  - it needs the run's shape, so a second pass per file once its chromatograms are
    integrated (1 ms each);
  - the shape tiers, the weak threshold (60), κ = 1.2 and the ramp go in `DEFAULT_METHOD`.
- **Re-integration.** A new `ENGINE_ID` (`tcd-4`), with `tests/golden/tcdengine.json` and
  `tests/golden/integmodel.json` written anew. Every saved project is integrated again once.
- **Tests.**
  - New engine tests on synthetic data: held-shape bias, NNLS never < 0, the ramp, the tiers.
  - The Integration card's text in `gctcd-ui.test.mjs`. It already failed with a bound: an
    area at 0 read "1.6669e-27".
- **UI.**
  - A weak area shows as "0 (not detected, < U)", U the one-sided 95 % upper limit
    (1.645σ), or as "3.1 ± 4.7" with the calibrated σ, not the engine's formal one.
  - The overview draws non-detected points open.
  - The CSV gains "detected" and "upper limit" columns.
  - An alert says when a file's shape comes from its middling peaks or from the reference.
- **Downstream code.** The Production Rate and the calibration are unchanged; they receive
  areas ≥ 0.

### What the user would see

- No negative H₂ or O₂ area.
- On their data about 100 H₂ values change, all weak ones (< 60 area, ≈ 9 ppm), plus 7 O₂.
- 19 (NNLS) or 42 (ramp) H₂ values become exactly 0, shown as not detected with an upper
  limit.
- Strong peaks, k, the calibration lines and the active runs' rates and production are
  unchanged (≤ 0.07 %).
- The 0 mg run's H₂ production falls by 4 % as today's bias goes.

## Reproduce

From this folder's `scripts/`, with DATA the folder of the `_TCD.csv` files and their tables,
and OUT a folder outside the repository:

```sh
node theory.mjs                         # the Gaussian table, no data
node synth-run.mjs DATA OUT 4           # 15 625 synthetic fits, about 15 min on 4 cores
node synth-report.mjs OUT               # the synthetic tables
node real-run.mjs DATA OUT 4 CALS       # the user's chromatograms (CALS: the standards' prefix)
node real-report.mjs OUT                # aggregates only
```

The tables above quote the reports' output (`real-report.mjs`'s: aggregates only). The reports
themselves (`results/theory.md`, `synth-report.md`, `real-report.md`) are in git history, at
revision 14b6124.

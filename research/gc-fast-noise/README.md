# GC fit: the noise fits of `tcd-8`, made faster and at least as precise

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

Research, not part of the app: no app file is changed. The engine is **R**, gc-p2d-speed's fast
engine in the configuration `p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi`
([../gc-fast/README.md](../gc-fast/README.md): bit-identical to gc-final's `p2d` with the analytic
start and τ1's soft prior), the `tcd-8` to be. This study is the **noise fits' layer** of the
speed-up (the solver's linear algebra, the starts, the prior and the shape are other studies'): the
noise fits are 85 % of R's time (gc-p2d-speed §1). The user's rule: results no longer bit-identical,
but **every variant at least as precise as R is kept**, however small its gain; one that loses
precision is documented and dropped. The data are the user's 9 run files (421 chromatograms) and
`CALS_filtrato` (21 standards), in the container only; this page quotes only aggregates, counts,
timings and file names.

**In short:**
- **The noise fits** (§1–§2): a piece of the chromatogram's own clean signal under the window as
  fitted less one gas, fitted exactly as the chromatogram (robust pass, least-squares pass, χ²ᵣ > 4
  restart, S310's rebound); 499 a gas in a run file, 19 a gas a standard: 9 780 on the user's data,
  85 % of R's time. **The robust pass is three quarters of a run's noise fit and finds a glitch in
  0–0.1 % of them**; the restart (12–23 %) wins half the time.
- **How precisely T and U must be known** (§3, R's hp: the noise fits × 8): T's own sampling scatter
  at the plan's 499 pieces is 11–13 % (U's 7 %, a standard's own T 60 %); it moves few decisions (5
  of 254 gases within 2 sd of T), but T and U are reported numbers: fewer noise fits (14–19 % at
  half of them), sequential stopping and a Harrell–Davis quantile do not keep them.
- **Kept, at least as precise as R (gc-fast's gate, full mode, PASS on every criterion):**
  - **`nRobF4,nTolF5,nNoSd`, the best:** inside the noise fits only, the robust pass stopped at ftol
    1e−4, the least-squares passes at 1e−5, no sd: the noise evaluations ×0.54 (A), ×0.70 (B),
    ×0.68 (standards); **cpu ×0.691 of R in the bench with the plan's noise fits (run files ×0.658,
    standards ×0.785; ×0.728 with gc-fast's cap of 4), ×0.908 of v626 (×1.114; R ×1.289 and
    ×1.546)**; every decision, k and the false detections R's; T and U against the hp 1.310 and
    1.010 sampling sd in RMS against R's 1.295 and 0.986 (tolerance +0.50, +0.15);
  - `nRobF4,nNoSd` (the most faithful: T and U against the hp as R's): ×0.65, ×0.79, ×0.85 of the
    noise evaluations, cpu ×0.793 (×0.825 capped);
  - `nNoSd` (the same doubles): cpu ×0.991 (×0.983 capped).
- **Dropped** (§4, §6): no robust pass (×0.32 of the evaluations with ftol 1e−5 and the bound, but
  O₂'s T +7–18 % in the files with a large H₂ peak; the gate fails it on T and U), warm starts (O₂'s
  T +7–9 %), no restart (the noise areas narrow), S310 bounded from the start, one fit for both
  gases, the robust pass capped, the linearised or Fisher noise fit (correlation 0.10–0.48 with the
  real one), T tabulated against the noise level (×2 across files), fewer noise fits.
- **For `tcd-8`** (§7): the noise fit as a purpose of `fitPeaks` with its two tolerances in the
  method (`noiseFit: { robustFtol: 1e-4, ftol: 1e-5 }`) and no sd; the free fits and refits
  untouched, so it composes with the other layers' gains.

## 1. What the noise fits are

(`gc-tcd.js` §"THE GASES' AREAS NEVER NEGATIVE", `noisePlan`, `noiseAreas`, `decideSeries`; R's
full integration, `scripts/run.mjs`.)

- **What is fitted.** For a chromatogram and a gas g: a piece of the chromatogram's own signal, one
  window long (291 points, 58 s), taken from its clean stretches (`cleanStretches`: 10 s blocks with
  no peak flank, burst, bump or tail), less its mean, is added to the window **as fitted less g's
  peak** (the baseline, the step, S310 and the other gas at their fitted values). That synthetic
  window is fitted **exactly as the chromatogram was** (`fitPeaks`): the start (gc-starts' analytic
  start for the peaks ≥ 20 × the noise, the generic one for the rest: g's peak, absent, always
  generic), the robust pass (soft-L1, f_scale 3, ≤ 100 evaluations, ftol 1e−8) used to find
  glitches, the least-squares pass from the robust solution (ftol 1e−6), the χ²ᵣ > 4 restart (the
  least-squares pass again from the start, the lower cost kept) and S310's rebound (the whole fit
  again with S310 ≥ 0 where it comes out negative). g's fitted area is a **noise area**: what the
  fit reads where g is absent.
- **How many.** A run file is one series: N = min(20n − 1, 499) noise fits a gas for its n
  chromatograms, spread over them (K = ⌊N/n⌋ or one more each: 19–20 in A's 25-chromatogram file,
  9–12 elsewhere); a chromatogram whose noise level is outside 0.7–1.4 of the series' median has its
  own 19. Each standard is its own series: 19 a gas. On the user's data: **9 780 noise areas**
  (499 × 2 × 9 run files + 19 × 2 × 21 standards; 9 903 fits with S310's rebounds), **1.04 M
  evaluations** of the window, 79–136 a noise area in the run files (the 15, 10 and 5 mg Pt files
  the most), 160 in the standards.
- **T and U.** A series' noise areas of g, pooled: T is the k-th largest, k = ⌊(N + 1)/20⌋ (25 of
  499: a noise area exceeds it 5 % of the time, a conformal quantile), never below 0; U = T + 1.645 ×
  their RMS. A gas is detected where its free area A > T; else it is reported 0, under U, and
  suspicious below −2T − 2·RMS; a refit with g held at 0 is made where A < 10 × the RMS of its own
  noise areas. The free fit's own area is never changed by the noise fits.
- **The noise areas are not Gaussian** (R, the run files pooled by file): excess kurtosis 2.5–19,
  skew −2.9 to +0.5, the 95th percentile at 1.0–1.6 times the RMS (a Gaussian's 1.645): an estimator
  from the RMS alone would be biased. **T over the window's noise level** (diffNoise) is 5.2–10.7 for
  H₂ and 7.3–12.1 for O₂ across the 9 run files (T/RMS 1.00–1.57): T cannot be tabulated against the
  noise level or the shape; each file's own noise sets it (§6).

## 2. Where a noise fit's time goes (`scripts/run.mjs` with `nStat`)

R's noise fits on three files (2026.03.02 for A, 2026.11.17 for B, `CALS_filtrato`; the counters
change no double):

| series | evaluations a noise area | robust pass | least-squares pass | χ²ᵣ > 4 restarts (won) | S310 rebounds | glitch zones excluded |
|---|---:|---:|---:|---:|---:|---:|
| A | 85.2 | 64.1 | 16.4 | 12.2 % (6.4 %) | 1.1 % | 0.1 % |
| B | 85.3 | 60.6 | 16.6 | 22.8 % (10.7 %) | 0.3 % | 0 % |
| standards | 160.2 | 73.5 | 51.9 | 49.4 % (21.7 %) | 9.4 % | 0.1 % |

- **The robust pass is three quarters of a run's noise fit, and finds nothing:** a glitch zone in
  0–0.1 % of the noise fits (the pieces come from clean stretches, the background is the smooth
  model). Its only effect is the path to the minimum.
- **The χ²ᵣ > 4 restart is frequent** (12–23 % of the runs' noise fits, half the standards'):
  χ²ᵣ is taken against diffNoise, the noise of the first differences, which the detector's
  correlated noise makes smaller than its sd (R's free fits read χ²ᵣ 2.2–2.9 in median). **The
  restart wins half the time:** the least-squares pass from the start reaches a lower cost than the
  robust path. The absent peak has several minima on a piece (the look-elsewhere effect: its μ free
  over ±1.5 s, its shape held only by the priors), and which one a fit ends in depends on its path.
- **In the files with a large H₂ peak** (the Pt files 2026.11.04, 11.10, 11.12: 130–136 evaluations a
  noise area) the least-squares pass after the robust one is long too (2026.11.04 and 11.10 with
  `nBound`, whose evaluations are R's to 0.1 %: 81 in the robust pass, 49 in the least-squares one).
- **A noise area is chaotic, its distribution is not:** R perturbed by 1e−7 of its start (`R-n7`)
  moves 2.7 % of the noise areas by more than 0.1 of their RMS (0.7 % by more than the RMS), through
  the background (the free fit) alone (gc-fast's gate). So a candidate is judged by the distribution
  of its noise areas (T, U, the decisions, the false detections), never area by area.

## 3. How precisely T and U need to be known (`scripts/hp.mjs`)

R's high-precision noise fits (gc-fast's `hp`: every noise fit × 8, the same pieces first, on
2026.03.02 (A), 2026.11.17 and 2026.11.19 (B) and the four quick standards; `scripts/fromgate.mjs`
reads them): each chromatogram's 8 sets of K pieces are 8 independent draws of the plan, so each
set's T against the T* of the other seven is T's own sampling error at the plan's size.

| series | T: RMS of ln(T/T*), mean | U: RMS, mean | gases with a threshold | detected | within 1, 2 sd of T | decided otherwise by one of the 8 draws |
|---|---:|---:|---:|---:|---:|---:|
| A (1 file, 2 gases, 8 draws) | 11.1 %, +1.8 % | 6.9 %, +0.8 % | 50 | 49 | 0, 1 | 1 |
| B (2 files) | 12.7 %, +1.4 % | 7.1 %, +0.5 % | 196 | 191 | 2, 3 | 3 |
| standards (4, each its own 19) | 60 %, +14 % | 43 %, +1.4 % | 8 | 6 | 0, 2 | 1 |

- **T's own sampling scatter is 11–13 % at the plan's 499 pieces** (twice what a Gaussian's 95th
  percentile would give: the noise areas' tails are heavy and a chromatogram's pieces share its
  background), U's 7 %; a standard's own T (the largest of 19) 60 %. Redrawing the pieces (gc-fast's
  `R-sc`) moves R's T by up to 2.3 of these sd.
- **It moves few decisions:** of 254 gases with a threshold in these files, 5 lie within 2 sd of T
  and 5 are decided otherwise by at least one of the 8 draws; the rest are far above T (most) or far
  below. The precision a candidate must keep is therefore T's and U's as numbers (they are
  reported: T for every gas, U for those not detected), not only the decisions.
- **Fewer noise fits lose it:** half the pieces raise T's error from 11.1 / 12.7 % to 14.0 / 18.6 %
  (A / B), a quarter to 18.5 / 21.3 %. **The Harrell–Davis estimator** (a smooth 95th percentile)
  does not buy them back (at ¾ of the pieces 11.6 / 13.3 % against the order statistic's 11.1 / 12.7
  % at all of them); at the plan's size it barely changes the run files (11.0 / 12.4 %), and for the
  standards' 19 it removes the largest's bias (+0.5 % against +14 %, RMS 53 % against 60 %): a
  precision gain, not a speed-up, and another estimator than the conformal one the user chose.
- **Sequential stopping** (fewer fits where no gas is near T) would keep the decisions (5 of 254 are
  near T) but not T and U as reported: dropped under the user's rule.

## 4. The candidates, screened (`scripts/run.mjs`, `scripts/paired.mjs`)

### 4.1 On 2026.03.02 (A), 2026.11.17 (B) and the standards

Each candidate is an option of `scripts/engine.mjs` acting **in the noise fits only** (fit-core's
`FIT_STATS.ctx` 'noise', or a text edit only `noiseAreas` reaches): the free fits and the refits are
R's, to the bit. The screen: the three files of §2 integrated by each (one thread), every noise area
paired with R's on the same piece (the pieces are seeded by the chromatogram's values, so every
engine fits the same ones). T and U: the run file's pooled ones, each standard's own; the pooled
ratios with the 95 % interval of the paired bootstrap (chromatograms resampled within their file).

| option | what changes in a noise fit | evaluations a noise area: A, B, standards (× R) | pieces moved; median, 95th pct of the move / RMS | T: A H₂, O₂; B H₂, O₂ (× R) | pooled paired ratios, intervals excluding 1 (or 0) |
|---|---|---:|---:|---:|---|
| R | (the robust pass, the least-squares pass, the restart, the rebound) | 85.2, 85.3, 160.2 | — | — | — |
| `nNoRob` | one least-squares pass from the start (no robust pass, so no glitch mask and no restart) | 37.5, 35.9, 83.1 (×0.44, 0.42, 0.52) | 89 %; 4e−4–6e−4, 0.86–1.21 | 1.012, 1.000; 1.000, 0.966 | A O₂ IQR 1.12 [1.04, 1.20] |
| `nNoRob,nTolF5` | … stopped at ftol 1e−5 | 27.7, 26.5, 61.7 (×0.33, 0.31, 0.39) | 99 %; 1e−3–2e−3, 0.86–1.20 | 0.998, 0.997; 0.982, 0.953 | A O₂ IQR 1.11 [1.03, 1.18] |
| `nNoRob,nTolF4` | … stopped at ftol 1e−4 | 18.9, 18.6, 44.8 (×0.22, 0.22, 0.28) | 100 %; 4e−3–7e−3, 0.91–1.27 | 0.935, 0.997; 0.910, 0.954 | A O₂ IQR 1.10 [1.00, 1.18]; three RMS ratios of four < 1 (0.955–0.978); H₂'s T ×0.91–0.94 |
| `nNoRob,nBound` | … S310 ≥ 0 by the bound from the start (no rebound) | 36.9, 35.6, 68.0 (×0.43, 0.42, 0.42) | 98 %; 5e−4–1e−3, 0.86–1.25 | 1.000, 1.067; 0.940, 1.041 | A O₂ IQR 1.12 [1.04, 1.18] |
| `nBound` | S310 ≥ 0 by the bound (the rest R's) | 82.1, 83.9, 142.6 (×0.96, 0.98, 0.89) | 81 %; 4e−5–1e−4, 0.24–0.73 | 1.000, 1.066; 0.986, 1.041 | none |
| `nTolF5` | the least-squares pass at ftol 1e−5 (the rest R's) | 78.2, 77.8, 134.5 (×0.92, 0.91, 0.84) | 94 %; 4e−4, 0.005–0.008 | 1.000, 0.997; 1.001, 0.992 | B O₂ RMS 0.984 [0.952, 0.999] |
| `nWarm` | the start from the chromatogram's fit, the gas's peak generic (fit-core's `warm`) | 78.8, 82.0, 130.6 (×0.93, 0.96, 0.82) | 85 %; 1e−4–6e−4, 0.97–1.13 | 1.022, 0.952; 1.032, 1.045 | A H₂ IQR 1.05 [1.02, 1.11]; B H₂ IQR 1.05 [1.00, 1.11] |
| `nWarmLS` | … and one least-squares pass from there | 34.1, 33.4, 48.5 (×0.40, 0.39, 0.30) | 100 %; 6e−4–3e−3, 1.02–1.32 | 1.000, 1.066; 1.000, 1.086 | A O₂ RMS 1.06 [1.00, 1.13]; B O₂ median +0.039 [0.003, 0.066] |
| `nNever` | no χ²ᵣ > 4 restart | 81.1, 79.1, 125.3 (×0.95, 0.93, 0.78) | 11 %; 0, 2e−4–0.26 | 0.853, 1.010; 0.918, 0.953 | **every RMS ratio < 1** (0.967–0.977, all four intervals below 1) |
| `nBoth` | one fit a piece with both gases left out, for both gases' areas | 47.7, 48.1, 52.6 a gas's area (×0.56, 0.56, 0.33) | 100 %; 0.03–0.04, 1.07–1.26 | 0.992, 1.068; 1.001, 1.037 | B O₂ median +0.035 [0.005, 0.075] |
| `nNoSd` | the least-squares pass's sd of the areas not computed (a noise fit's areas alone are read) | the same | **0: the same doubles** (22 of 22 quick results, bit for bit) | 1 | — |

- **`nNever` is biased, and dropped:** the restarts it leaves out are those that won (half of them,
  §2), the fits that found a lower minimum with the absent peak on a bump; without them the noise
  areas narrow (every RMS ratio 0.97, the intervals below 1; H₂'s T × 0.85 and 0.92), while the free
  fit of a blank keeps its restart: the threshold would fall under what the fits read on blanks.

### 4.2 On the files with a large H₂ peak

The first screen's files have small H₂ peaks. The Pt files 2026.11.04 and 11.10 (98 chromatograms,
1 996 noise areas, R's noise fits the most expensive: 134–136 evaluations an area), with 2026.03.02
for A, are where `nNoRob` and the full integration below (§5) differ from R; so the robust pass's
own options were screened there (against R's stored run):

| option | evaluations a noise area: A, Pt (× R) | Pt: T H₂, O₂ (× R) | Pt, pooled paired: RMS, IQR, 95th percentile of O₂ (intervals) | verdict of the screen |
|---|---:|---:|---|---|
| `nNoRob` | ×0.44, ×0.78 | 1.005, **1.140** | 1.02 [0.97, 1.07], 1.05 [0.98, 1.09], **1.12 [1.03, 1.26]**; median shift −0.035 [−0.093, −0.007] | **biased** (O₂'s T +14 %, 11–16 % by file) |
| `nNoRob,nTolF5` | ×0.33, ×0.69 | 0.991, **1.072** | 1.01, 1.04, **1.09 [1.01, 1.23]**; median shift −0.036 [−0.113, −0.009] | **biased** |
| `nBound` | ×0.96, ×1.00 | 1.008, 1.003 | 1.01, 1.02, 1.01; median shift +0.008 [0.001, 0.019] | no gain here |
| `nRobF6`: the robust pass at ftol 1e−6 | ×0.79, ×0.93 | 0.995, 1.000 | 1.00, 1.00, 1.00 | faithful |
| `nRobF5`: … 1e−5 | ×0.70, ×0.89 | 0.995, 1.000 | 1.00, 1.00, 1.00 | faithful |
| **`nRobF4`: … 1e−4** | **×0.65, ×0.87** | 0.994, 1.002 | 1.00, 1.00, 1.02 [1.00, 1.05] | **faithful** |
| `nRobF3`: … 1e−3 | ×0.62, ×0.88 | 0.995, 1.008 | 1.00, 1.02, 1.03 [1.00, 1.07]; A's H₂ T ×0.944 | no gain over 1e−4, more change |
| `nRob50`: the robust pass capped at 50 | ×0.81, ×0.94 | 0.999, 1.003 | 1.02, **1.04 [1.00, 1.06]**, 1.04 | the bulk widens |
| `nRob30`: … at 30 | ×0.68, ×0.90 | 0.994, **1.049** | **1.05 [1.00, 1.09], 1.07 [1.02, 1.09]**, 1.04 | **biased** |
| `nWarmLS` | ×0.40, ×0.33 | 0.993, 0.988 | 0.99, 1.03, 0.99 | faithful here, but O₂'s T +6.6 % (A) and +8.6 % (2026.11.17) in §4.1 |
| **`nRobF4,nTolF5`** | **×0.53, ×0.80** | 0.989, 0.999 | 0.99, 1.00, 1.00; H₂'s RMS 0.995 [0.988, 1.000] | **faithful** |

- **The robust pass's path is what the noise areas' distribution needs, not its end:** stopped at
  ftol 1e−4 instead of 1e−8 (26 evaluations instead of 64 in A, 56 instead of 81 in the Pt files),
  with the least-squares pass to finish, the noise areas move by at most 0.004 of their RMS at the
  95th percentile and T by ≤ 0.6 %. Skipping it (`nNoRob`) or starting where the fit ended
  (`nWarmLS`) moves O₂'s T by 7–14 % in one kind of file or the other: where the start is far
  (a large H₂ peak to fit), soft-L1 keeps the big residuals from steering the absent peak.
- **A cap moves the distribution where a tolerance does not:** capped at 30 or 50, the Pt files'
  O₂ (whose robust passes are long) widen by 4–7 %; a tolerance stops each pass where it stalls.

## 5. The gate and the bench (gc-fast's `ref.mjs`, `gate.mjs`, `bench.mjs`)

Every candidate is this study's `scripts/engine.mjs` with R's spec and its options (gc-fast's
factory contract; the twins pass through). gc-fast's gate at c18474f, its tolerances from R's own
perturbations (checked again at e935d1c: the same verdicts, to the numbers); the full mode on all 442 chromatograms, the quick mode (22) where only the quick
runs were made. The bench: gc-fast's `bench.mjs`, the quick subset, one process, v626, R and the
candidates interleaved, 5 rounds, median [range] of the rounds' cpu ratios; with the noise fits
capped at 4 a gas (gc-fast's default) and as the plan has them (`--fits=0`: 9–20 a gas, a real
integration's mix, where the noise fits weigh as they do in the app).

**The free fits and the refits of every candidate are R's to the bit** (the options act in the
noise fits only), so (a) minima, (b) areas and (e) fragility are R's exactly (0 windows better or
worse, the same distance to the best known minima, the same 24 (18) fragile fits); (c), (d) and (f)
are where a noise-fit candidate can differ.

| candidate | cpu × R: bench, capped at 4; as planned | × v626: capped; planned | noise evaluations × R, full integration: A, B, standards | gate | (c) k: largest \|Δk\|/sd | (d) decisions changed | (d) T, U against the hp: RMS (R 1.295, 0.986; tolerance +0.50, +0.15) | (f) false detections H₂, O₂ (R 4, 1 of 64) | verdict |
|---|---:|---:|---:|---|---:|---:|---:|---:|---|
| R | ×1 | ×1.546 [1.518, 1.575]; ×1.289 [1.254, 1.378] | 1 (82.7, 110.9, 160.2 an area) | — | — | — | 1.295, 0.986 | 4, 1 | |
| `nNoSd` | ×0.983 [0.966, 0.993]; ×0.991 [0.909, 0.996] | ×1.521; ×1.253 | 1 (the same doubles) | quick: PASS (22 of 22 results bit for bit) | — | 0 of 44 | — (the same noise areas) | 0, 0 of 8 (= R) | **keep** (bit-identical) |
| `nRobF4,nNoSd` | ×0.825 [0.808, 0.856]; ×0.793 [0.781, 0.805] | ×1.266; ×1.021 | ×0.648, 0.788, 0.853 | **full: PASS** | 0 | 0 of 884 | 1.295, 0.983 | 4, 1 | **keep** |
| **`nRobF4,nTolF5,nNoSd`** | **×0.728 [0.712, 0.758]; ×0.691 [0.684, 0.724]** | **×1.114; ×0.908** | **×0.535, 0.698, 0.676** | **full: PASS** | 0 | 0 of 884 | 1.310, 1.010 | 4, 1 | **keep: the best** |
| `nNoRob,nTolF5,nBound,nNoSd` | ×0.551 [0.544, 0.601]; ×0.485 [0.479, 0.494] | ×0.849; ×0.625 | ×0.320, 0.545, 0.322 | full: **FAIL (d)** | 0 | 0 of 884 | 1.385, **1.157** | 5, 1 | drop (biased, §4.2) |
| `nNoRob` | — | — | ×0.44, 0.42, 0.52 (§4.1) | quick: PASS | n/a | 0 of 44 | n/a | 0, 0 of 8 | drop (§4.2) |
| `nNoRob,nTolF5`; `nNoRob,nBound,nNoSd` | — | — | §4.1 | quick: PASS | n/a | 0 of 44 | n/a | 0, 0 of 8 | drop (§4.2) |
| `nWarmLS` | — | — | ×0.40, 0.39, 0.30 (§4.1) | quick: PASS | n/a | 0 of 44 | n/a | 0, 0 of 8 | drop (§4.1) |

(The quick gate judges neither k nor T and U, and its synthetic series has 8 blanks a gas: it
cannot see a noise-fit candidate's bias. The screens of §4 and the full gate do.)

- **Both kept candidates leave the noise areas as R's own perturbations do:** 1.2 % (`nRobF4`) and
  1.7 % (with `nTolF5`) of the pieces move by more than 0.1 of their RMS, 0.2 % and 0.3 % by more
  than the RMS, against R's nulls' 1.8–2.7 % and 0.5–0.7 % (the gate's information line). Every
  decision of the 884 is R's, k is R's, the false detections are R's.
- **T and U on all files** (`scripts/fromgate.mjs`, `paired.mjs`; the 18 run-file thresholds, the 42
  standards' own): `nRobF4` moves the run files' T by 2.3 % RMS (mean −0.5 %, at most 9.1 %:
  2026.03.03's O₂), U by 1.0 %; with `nTolF5` 2.9 % (mean −1.1 %, at most 10.3 %, the same file and
  gas) and 1.5 %; the standards' own T and U by 1.0–1.3 %. R's path perturbations (`R-n7`, `R-nM`:
  the same pieces) move the run files' T by 0.4–1.2 % (at most 4.8 %), T's own sampling (§3) by
  11–13 %: the candidates' change is a fifth of what a new draw of the pieces does, and against the
  hp the error is R's (T 1.295 and 1.310 sampling sd in RMS against R's 1.295; ln(T/T*) in A 10.8
  %, B 7.3 and 7.7 %, as R's). The pooled paired ratios (all files) are 0.99–1.01, with one interval
  excluding 1: B's H₂ RMS with `nTolF5`, 0.997 [0.993, 1.000].
- **The bench** (gc-fast's `bench.mjs`, quick subset, 5 rounds interleaved, cpu): with the noise fits
  as the plan has them, `nRobF4,nTolF5,nNoSd` takes **×0.691 [0.684, 0.724] of R's time** (run
  files ×0.658, standards ×0.785) and ×0.908 of v626's (R ×1.289); `nRobF4,nNoSd` ×0.793, `nNoSd`
  ×0.991. With gc-fast's cap of 4 noise fits a gas (the free fits and refits weigh more) ×0.728,
  ×0.825, ×0.983. The wall times give the same ratios (×0.694, ×0.790, ×0.983).
- **The fastest combination fails** where §4.2 said it would: `nNoRob` with ftol 1e−5 and the bound
  costs ×0.32 of R's noise evaluations in A and the standards, but O₂'s T is ×1.07–1.18 in the three
  Pt files, and on the hp files U's error grows from 0.986 to 1.157 sampling sd (tolerance +0.15).

## 6. Dropped, and why

- **Fewer noise fits, sequential stopping, a better quantile estimator** (§3): T's error grows from
  11–13 % to 14–19 % at half the pieces; Harrell–Davis does not make it up; sequential stopping keeps
  the decisions but not T and U as reported.
- **The linearised noise fit and the Fisher prediction** (`scripts/lin.mjs`: 2 chromatograms a file,
  20 of the app's own pieces each, every gas): one Gauss–Newton step from the background's own fit,
  the matched filter of the fit's Jacobian, correlates 0.10–0.48 with the real noise area (by series
  and gas); the real RMS is 0.5–3.4 times the linearised one's, 1.4–13 times the Fisher sd. A gas's
  area at 0 is a non-regular point (A·shape(μ, …): the shape's derivatives vanish with A, so no
  Gauss–Newton step can move μ, while the real fit moves μ over ±1.5 s onto the piece's largest
  bump), and the detector's noise is correlated. Even at 1 % of the noise the two do not agree.
- **T tabulated against the noise level or the shape** (§1): T over the window's noise level is
  5.2–10.7 (H₂) and 7.3–12.1 (O₂) across the 9 run files, T over the noise areas' RMS 1.00–1.57; a
  table would err by far more than T's own 11–13 %.
- **Common random numbers** are already there: the pieces are seeded by the chromatogram's values,
  the same for both gases and every engine; they make candidates comparable, not faster.
- **Reuse across gases** (`nBoth`, §4.1): one fit a piece for both gases halves the fits, but the
  fit is no longer the chromatogram's (the other gas is absent from the background as well): O₂'s
  median shifts (B: +0.035 [0.005, 0.075] of the RMS) and O₂'s T rises 4–7 %.
- **The χ²ᵣ > 4 restart left out** (`nNever`, §4.1): biased low (the noise areas narrow by 3 %).
- **No robust pass** (`nNoRob`, with ftol 1e−5 and the bound: the fastest, ×0.32 of R's noise
  evaluations in A and the standards, ×0.485 of R's time in the bench): biased where H₂ is large
  (§4.2), O₂'s T ×1.07–1.18 in the three Pt files of the full integration; gc-fast's gate fails it
  on (d) T and U (§5).
- **The warm starts** (`nWarm`: ×0.93–0.96 of the evaluations, little; `nWarmLS`: ×0.30–0.40, but
  O₂'s T +6.6 % and +8.6 % in 2026.03.02 and 2026.11.17, a median shifted in B): the absent peak
  lands elsewhere from a fitted background, as gc-fragile found for the plug and the sawtooth.
- **S310 bounded from the start** (`nBound`): no gain in the runs (×0.96–1.00), ×0.89 in the
  standards, and O₂'s T +4–7 % in 2026.03.02 and 2026.11.17.
- **The robust pass capped** (`nRob30`, `nRob50`): the Pt files' O₂ widen (§4.2); **ftol 1e−3**
  (`nRobF3`): no gain over 1e−4, A's H₂ T ×0.94; **ftol 1e−4 for the least-squares pass**
  (`nNoRob,nTolF4`): H₂'s T ×0.91–0.94, the areas narrowed by the early stop.

## 7. The best combination, and how it would go into `tcd-8`

**`nRobF4,nTolF5,nNoSd`: inside the noise fits only, the robust pass stopped at ftol 1e−4 (scipy's
1e−8 now), the least-squares passes (the one after the robust pass and the χ²ᵣ > 4 restart) at ftol
1e−5 (the configuration's 1e−6), and no sd of the areas** (the noise fits' areas alone are read).
Everything else is R's: the start (analytic for the peaks present, generic for the gas left out),
the glitch mask, the restart, S310's rebound, the pieces and their number, the estimator. Each part
alone is kept as well (`nRobF4,nNoSd`, the most faithful; `nNoSd`, bit-identical): the gate passes
all three; the combination is the fastest that keeps R's precision.

- **Why it holds:** the robust pass's job in a noise fit is its path (soft-L1 keeps the large
  residuals of a far start from steering the absent peak, §4.2), not its last digits: it stalls
  below 1e−4 of relative change, and the least-squares pass finishes from there. The restart and
  the rebound stay, because they change which minimum is kept (§4.1).
- **It composes** with the other layers' gains: the free fits and the refits are untouched, and the
  noise fits keep R's passes, only shorter; a faster solver, start or shape makes each evaluation
  cheaper. A layer that changes the noise fits' path (a new start, another solver) should be
  checked again with this one on (gc-fast's gate, full mode, and `scripts/paired.mjs` on all files:
  the Pt files are where a path change shows).

**For `tcd-8`** (a plan, not done here):

1. `fitPeaks` takes the fit's purpose: `noiseAreas` calls it as a noise fit (as `FIT_STATS.ctx`
   marks it in the harness), which passes the robust pass `ftol` 1e−4 and the least-squares passes
   `ftol` 1e−5, and has `fitOnce` skip the sd (`pinvDiagSym`); the free fit and `heldFits` as today.
   The two tolerances go into `DEFAULT_METHOD.fit` as `noiseFit: { robustFtol: 1e-4, ftol: 1e-5 }`
   (a saved project without them takes these defaults and is integrated again, as the user's rule
   for old projects says).
2. Tests (synthetic fixtures only): a window's free fit the same with and without the noise fit's
   tolerances (they reach the noise fits only); a synthetic series' noise areas, T and U with the
   tolerances against the plain fit within the bounds measured here; the goldens with the new
   engine id.
3. Acceptance before the push: gc-fast's gate in full mode on the port (PASS, as here), this
   study's `paired.mjs` on every file (T and U within the ranges of §5), and the bench.

## 8. Scripts

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (the scratchpad) and prints only aggregates, counts and timings.

| script | what it does |
|---|---|
| `scripts/engine.mjs` | gc-p2d-speed's engine with this study's options for the noise fits (`nNoRob`, `nWarm`, `nWarmLS`, `nNever`, `nRob50`, `nRob30`, `nRobF6` … `nRobF3`, `nTolF5`, `nTolF4`, `nBound`, `nBoth`, `nNoSd`), the counters `nStat` and `nExport`; gc-fast's factory contract |
| `scripts/noise.part.js` | `noiseBoth`: one fit a piece for both gases (`nBoth`) |
| `scripts/run.mjs` | the files integrated as the app does, one thread; `--fitsx` the noise fits × m |
| `scripts/paired.mjs` | a run's noise areas piece by piece against a reference's: T, U, decisions, the passes' counters, the pooled paired ratios with the bootstrap's intervals |
| `scripts/hp.mjs` | T and U against a high-precision run (sets of the plan's size, leave one out), the decisions T's sampling moves, fewer noise fits with the order statistic and Harrell–Davis |
| `scripts/fromgate.mjs` | gc-fast's runs (full, hp) in `run.mjs`'s layout, for `paired.mjs` and `hp.mjs` |
| `scripts/lin.mjs` | the linearised noise fit and the Fisher sd against the real noise fit, on the app's pieces |

To reproduce, from `scripts/` (`DATA` the user's folder; `OUT` a scratchpad folder holding
gc-p2d-speed's `data.bin` and its run of R as `ref.bin`; `G` gc-fast's runs, `…/scratchpad/gcfast`;
`R=p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi`; `A2='^(2026\.03|HG)'`):

```sh
# §2, §4.1: the screen on three files
for v in "" nNoRob nWarm nWarmLS nNever nBound nBoth nNoRob,nBound nNoRob,nTolF5 nTolF5 nNoRob,nTolF4; do
  node run.mjs OUT --spec=$R,nStat${v:+,$v} --save=s-${v:-R} --files='^(2026\.03\.02|2026\.11\.17|CALS)' --split2=$A2; done
node paired.mjs OUT s-R s-nNoRob s-nNoRob+nTolF5 …
# §4.2: the Pt files
for v in nNoRob nNoRob,nTolF5 nBound; do node run.mjs OUT --spec=$R,nStat,$v --save=p-${v//,/+} --files='^(2026\.11\.10|2026\.11\.04)'; done
for v in nRobF6 nRobF5 nRobF4 nRobF3 nRob50 nRob30 nWarmLS nRobF4,nTolF5; do
  node run.mjs OUT --spec=$R,nStat,$v --save=r-${v//,/+} --files='^(2026\.03\.02|2026\.11\.10|2026\.11\.04)' --split2=$A2; done
node paired.mjs OUT ref p-nNoRob … r-nRobF4+nTolF5
# §5: gc-fast's gate and bench (from ../../gc-fast/scripts; EN this study's engine.mjs)
node ref.mjs DATA G --tag=N-nRobF4+nTolF5+nNoSd --engine=EN --spec=$R,nRobF4,nTolF5,nNoSd --workers=1
node gate.mjs DATA G --cand=N-nRobF4+nTolF5+nNoSd --list
node bench.mjs DATA G --quick --cands="EN::$R,nNoSd;EN::$R,nRobF4,nNoSd;EN::$R,nRobF4,nTolF5,nNoSd;EN::$R,nNoRob,nTolF5,nBound,nNoSd" --rounds=5 [--fits=0]
# §3, §5: T and U against the hp, and on every file
node fromgate.mjs DATA G OUT R g-Rhp --part=hp; node fromgate.mjs DATA G OUT R g-R; node fromgate.mjs DATA G OUT N-nRobF4+nTolF5+nNoSd g-f4f5
node fromgate.mjs DATA G OUT R g-R-hpitems --hp-items=R; node fromgate.mjs DATA G OUT N-nRobF4+nTolF5+nNoSd g-f4f5-hpitems --hp-items=R
node hp.mjs OUT g-Rhp 8 g-R-hpitems g-f4f5-hpitems; node paired.mjs OUT g-R g-f4f5
# §6: the linearised noise fit
node lin.mjs OUT --per=2 --pieces=20 --split2=$A2
```

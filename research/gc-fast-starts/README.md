# GC fit, `tcd-8` made faster: the starts, the priors, the shape's evaluation and the pipeline

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

Research, not part of the app: no app file is changed. `tcd-8` is `p2d` (gc-fragile's two-slope
pulse ending at 0) with gc-starts' analytic start and τ1's soft prior at the GC method's V/F
([../gc-final/README.md](../gc-final/README.md) §5–§6). The reference **R** is gc-p2d-speed's fast
engine in the configuration `p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi`,
bit-identical to gc-final's `p2d` with the analytic start and the prior
([../gc-p2d-speed/README.md](../gc-p2d-speed/README.md)). This study is one layer of several:
**the starts, the priors, the shape's evaluation and the fit pipeline around them** (the noise fits'
orchestration and the solver's algebra are other studies'). The user's rule: results need not be
bit-identical, but **any variant at least as precise as R is kept**, however small its gain; a
variant that loses precision is documented and dropped. Every verdict here is gc-fast's gate
([../gc-fast/README.md](../gc-fast/README.md): (a) minima, (b) areas against the best known minima
and their bias, (c) k, (d) decisions, T and U, (e) fragility, (f) synthetic) and every time its
bench (v626, R and the candidates interleaved in one process).

The data are the user's 9 run files (421 chromatograms) and `CALS_filtrato` (21 standards), in the
container only; this page quotes only aggregates, counts, timings and file names.

**In short:**

- **Where the time goes** (§1): a noise fit (85 % of the time) takes 108 evaluations; started at its own
  solution it would take 48, and 72 with only the gas it leaves out at its cold start: the present
  peaks' start costs the most. The robust pass runs to its cap of 100 in a third of the noise fits.
  The set-up and the analytic start are 0.8 % of the time; after gc-p2d-speed's `cache` the shape is a
  fifth of an iteration and its far right a few % of that.
- **The present peaks' solution is known before a noise fit starts**: its data are the chromatogram's
  fit less the gas, plus noise. **Kept** (§2, every one at least as precise as R in gc-fast's gate):
  - `wNoiseAll`: the noise fits start every other peak, the step and the baseline at the chromatogram's
    fit, the gas left out cold as in the chromatogram's own fit: **×0.84 of R's cpu** alone;
  - `wHeldAll`: the refits start at the free fit less the held peaks (their evaluations ×0.68–0.73);
  - `rbLSs`: S310's rebound as one least-squares pass from the free fit (S310 started cold), then the
    χ²ᵣ > 4 restart, in place of a whole new fit (the rebounds' evaluations ×0.57; standards ×0.96);
  - `xshare` (the shape's far right, two exponentials a point in place of six), `wNoise`, `wHeld`,
    `rbLSr`: at least as precise, but no measurable gain or superseded.
- **The best combination, K5 = `wHeldAll,wNoiseAll,rbLSs`** (§3): **×0.835 [0.789, 0.867] of R's cpu,
  ×1.262 of v626** (R ×1.511), and **PASS in full mode** on all 442 chromatograms: the free fits, k and
  the free areas R's, the refits Σ −212 in cost, T and U as near the high-precision reference as R's,
  fragility 24 (18) as R's, one borderline decision changed, the synthetic series R's.
- **Dropped** (§4): the rebound without its restart (one standard 116 higher), the refits without
  theirs (one 5 966 higher), S310 analytic below the gate (the same refit), the analytic start's class
  by gas (it finds the large O₂ standards' best minima, but fails the refits and fragility), and every
  prior change (the population's means, τ1's sd 0.05 or 0.2): they fail (a) and (b) by construction,
  their area biases 0.03–0.28 SE in the runs' and the H₂ standards' types (tolerance ≤ 0.006 there)
  and up to 0.45 SE for S310 (§4), for at most 17 % fewer noise-fit evaluations. No truncation of the
  support is possible within the window, and the erfcx are rational already.
- **Area biases** of the kept changes: none on the free fits (they are R's to the bit); the refits and
  the noise areas move as a change of path does (K5's bias against R by type ≤ 0.08 SE, the twins'
  tolerance 0.005–11).

## 1. Where a fit's evaluations go (`scripts/diagnose.mjs`, `scripts/trace.mjs`)

On the bench's chromatograms (gc-p2d-speed's `jobs.mjs`: 2 a file, 20 in all, their noise fits capped
at 4 a gas), R's fits one by one (`trace.mjs`, the engine's doubles untouched):

| fits | n | evaluations a fit | robust pass at its cap (100) | χ²ᵣ > 4 restart | of which won | S310's rebound |
|---|---:|---:|---:|---:|---:|---:|
| runs, free | 18 | 114.9 | 44 % | 0 % | — | 0 % |
| runs, noise | 144 | 107.9 | 35 % | 12.5 % | 44 % | 1.4 % |
| runs, refits | 9 | 97.1 | 11 % | 78 % | 57 % | 0 % |
| standards, free | 2 | 80.0 | 0 % | 50 % | 0 % | 0 % |
| standards, noise | 16 | 313.1 | 25 % | 56 % | 56 % | 25 % |
| standards, refits | 2 | 271.0 | 50 % | 50 % | 0 % | 0 % |

**A perfect start would halve a noise fit** (`diagnose.mjs`: each noise fit made again from its own
solution, in parts, the rest at the cold start):

| a run's noise fit started with … at its own solution | evaluations | robust pass (at its cap) | least squares |
|---|---:|---:|---:|
| nothing (R: the cold start) | 107.9 | 68.8 (50 of 144) | 31.7 |
| everything | 48.3 | 25.3 (3) | 16.8 |
| everything but the gas left out | 71.7 | 48.4 (14) | 17.1 |
| the present peaks | 80.8 | 54.4 (18) | 20.2 |
| the present peaks' centres and shapes | 76.5 | 52.7 (15) | 17.1 |
| the gas left out alone | 106.0 | 65.2 (43) | 33.7 |

(the standards: 313 → 105 from everything, 109 but the gas, 227 from the gas alone)

- **The evaluations go where the present peaks start.** Started at its own solution for everything
  but the gas it leaves out, a noise fit takes 72 evaluations; for that gas alone, 106: the gas's
  start (generic, below the gate) costs little, the present peaks' (analytic: H₂, O₂ above 20 × the
  noise; S310 generic) most of the rest. Their moves from the start, in x_scale units (median, the
  runs' noise fits): H₂'s centre 3.7 (0.37 s) and q0 6.9 (2.1; in the free fits 29, q0 from 0.5 to
  about 9 in B), O₂'s centre 2.2, the joint u 1.6 and W/σ 1.3, S310's every shape slot 1.1–2.8. The
  analytic start's one class for `p2d` (W/σ 3, u 0.5, q0 0.5) is far from the fitted shapes (W/σ 3.8–4.2,
  u 0.54–0.65, H₂'s q0 0.9 in A and 10.5 in B, O₂'s 0.13–0.21: `pop.mjs`).
- **The present peaks' solution is already known**: a noise fit's data are the chromatogram's own fit
  less the gas, plus a piece of noise, so every other peak, the step and the baseline sit near the
  chromatogram's fit. That is the warm start of §2 (`wNoise`, `wNoiseAll`); the gas left out keeps its
  cold start, as in the chromatogram's own fit.
- **The robust pass runs to its cap** (100 evaluations) in a third of the noise fits and 44 % of the
  runs' free fits; from a good start it seldom does (3 of 144). Its cap and tolerances are the solver
  study's.
- **The χ²ᵣ > 4 restarts earn their keep** in the noise fits: 18 of 144 restart, 4 win by more than 1
  in cost (median 41), 3 lose; in the refits they restart 78 % of the time and win by ≤ 0.02 on the
  runs, but one standard's refit needs it (§4).
- **The set-up is not the time**: `windowProblem` (the noise, the spikes, the start) is 0.6 % of R's
  time (416 µs a call), the analytic start 0.17 % (211 µs a call).

## 2. The candidates

Each candidate is R with one option of `scripts/engine.mjs` (or several, a comma between). **Evaluations**:
`trace.mjs`, each kind of fit's evaluations against R's, paired fit by fit on the bench's 20
chromatograms (the runs' noise fits; the standards' noise fits; the refits, runs and standards).
**Time**: gc-fast's `bench.mjs --quick`, v626, R and the ten candidates passing the quick gate interleaved
in one process, 5 rounds, the thread's cpu, median [min, max] over the rounds (a shared machine, load
5–6 on 4 cores: only these interleaved ratios count). **Gate**: gc-fast's `gate.mjs --quick` (22
chromatograms; (c) and (d)'s T and U need full mode), as updated in c18474f (every verdict here the
same under e935d1c's); (a) better / worse than
R (> 1e−6 of the cost) and Σ Δcost, (b) the mean distance to the best known minima C / R and the bias
against R by type (H₂ standards, O₂ standards, runs' H₂, runs' O₂, S310), (d) decisions changed (all
explained), (e) fragile C / R. The best combination's full-mode verdict is §3.

| candidate | what it changes | evaluations × R | cpu × R: all [range]; runs, standards | × v626 | (a) free fits | (a) refits | (b) distance; bias | (d) | (e) | (f) | verdict |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| R | — | 1 | 1 | ×1.519 | — | — | 0.365 | — | 3 (2) | — | reference |
| `wNoiseAll` | the noise fits start with every peak but the gas left out (all its slots), the step and the baseline at the chromatogram's fit, that gas cold | noise 0.78; 0.51 | **0.833** [0.818, 0.910]; 0.839, 0.865 | ×1.275 | PASS 0/0 | PASS 0/0 | PASS 0.365 / 0.365; 0 | 0 | 3 (2) | PASS | **keep** |
| `wNoise` | the same, the peaks' centres and shapes only (their areas, the step, the baseline cold) | noise 0.81; 0.56 | 0.894 [0.870, 0.927]; 0.880, 0.977 | ×1.369 | PASS 0/0 | PASS 0/0 | PASS; 0 | 0 | 3 (2) | PASS | keep (`wNoiseAll` is faster) |
| `wHeldAll` | each refit starts with the peaks it keeps, the step and the baseline at the free fit | refits 0.73; 0.68 | 0.982 [0.939, 1.071]; 1.001, 0.955 | ×1.482 | PASS 0/0 | PASS 2/2, Σ −0.0 | PASS; 0 | 0 | 3 (2) | PASS | **keep** (small) |
| `wHeld` | the same, centres and shapes only | refits 0.79; 0.85 | 0.999 [0.954, 1.028]; 1.012, 0.963 | ×1.525 | PASS 0/0 | PASS 3/1, Σ −21.7 | PASS; 0 | 0 | 3 (2) | PASS | keep (small) |
| `rbLSr` | S310's rebound: one least-squares pass from the free fit (S310 at its bound), then the χ²ᵣ > 4 restart (cold, bounded), the lower kept | standards' noise 0.63 | 0.988 [0.962, 1.082]; 1.013, **0.928** | ×1.510 | PASS 0/0 | PASS 0/0 | PASS; 0 | 1 | 3 (2) | PASS | keep, superseded by `rbLSs` |
| `rbLSs` | `rbLSr` with S310 itself started cold in that pass (off its bound) | standards' noise 0.57 | 0.987 [0.948, 1.016]; 0.984, **0.958** (7 rounds) | ×1.491 | PASS 0/0 | PASS 0/0 | PASS; 0 | 0 | 3 (2) | PASS | **keep** |
| `xshare` | the shape's far right: knot k's exponential is knot 0's × exp((S_k − S_0)/τ) | — (rounding) | 1.001 [0.980, 1.093]; 1.008, 1.080 | ×1.509 | PASS 0/0 | PASS 0/0 | PASS; 0 | 0 | 3 (2) | PASS | keep (no measurable gain) |
| `rbLS` | `rbLSr` without the restart | standards' noise 0.63 | — | — | PASS 0/1, Σ +116 | PASS | **FAIL** 0.579 / 0.365; O₂ std +2.43 | 1 | 3 (2) | PASS | drop |
| `heldNoRs` | no χ²ᵣ > 4 restart in the refits | refits 0.79; 0.69 | — | — | PASS 0/0 | **FAIL** 0/1, Σ +5 966 | PASS; 0 | 0 | 3 (2) | PASS | drop |
| `sys8` | S310 analytic down to 8 × the noise, its asymmetry in range | noise 0.98; 1.00 | — | — | PASS 2/2 | **FAIL** 1/1, Σ +5 965 | PASS; 0.002 | 0 | 3 (2) | PASS | drop |
| `csPop` | the analytic start's class by gas, at the population's shape | free 0.84, noise 0.92; 0.30 | — | — | PASS 5/3, Σ −24.5 | **FAIL** 1/2, Σ +24.7 | PASS 0.125 / 0.365 | 0 | **6 (4)** | PASS | drop |
| `csPopO` | the same, O₂'s class only | noise 0.98; 0.38 | — | — | PASS 5/3, Σ −19.9 | **FAIL** 2/1, one by > 1 | PASS 0.294 / 0.365 | 1 | **5 (4)** | PASS | drop |
| `popPrior` | the shape priors' means at the population's | free 0.83, noise 0.94; 0.56 | — | — | **FAIL** 1/21 | **FAIL** 1/9 | **FAIL** 0.567; see §4 | 1 | **4 (4)** | PASS | drop |
| `popPriorT` | … with half the sd | noise 0.83; 0.47 | — | — | **FAIL** 0/22 | **FAIL** 0/8 | **FAIL** 0.777 | 1 | **4 (4)** | PASS | drop |
| `vfsd0.05` | τ1's prior sd 0.05 | noise 1.02; 0.65 | — | — | **FAIL** 2/20 | **FAIL** 3/6 | **FAIL** 0.400 | 1 | 3 (1) | **FAIL** | drop |
| `vfsd0.2` | τ1's prior sd 0.2 | noise 1.02; 0.61 | — | — | **FAIL** 0/22 | **FAIL** 0/10 | **FAIL** 0.497 | 1 | **5 (4)** | **FAIL** | drop |
| `gPM`, `gPop` | the generic start's shape at the priors' or the population's means | noise 1.00, 1.00 | — | — | not gated: no gain | | | | | | drop |
| **K4** `wHeldAll,wNoiseAll,xshare,rbLSr` | | noise 0.78; 0.51, refits 0.74; 0.68 | **0.825** [0.812, 0.843]; 0.826, 0.824 | **×1.267** | PASS 0/0 | PASS 3/1, Σ −0.0 | PASS; 0 | 0 | 3 (2) | PASS | **PASS in full mode (§3)** |
| K2 `wHeldAll,wNoiseAll,xshare` | | | 0.826 [0.798, 0.878]; 0.846, 0.791 | ×1.246 | PASS | PASS 3/1 | PASS | 0 | 3 (2) | PASS | (quick) |
| K1 `wHeld,wNoise,xshare` | | | 0.831 [0.819, 0.941]; 0.855, 0.802 | ×1.270 | PASS | PASS 2/0, Σ −21.7 | PASS | 0 | 3 (2) | PASS | (quick) |
| K3 `wHeld,wNoise,xshare,rbLSr` | | | 0.871 [0.819, 0.897]; 0.878, 0.847 | ×1.314 | PASS | PASS 2/0, Σ −21.7 | PASS | 0 | 3 (2) | PASS | (quick) |
| **K5** `wHeldAll,wNoiseAll,rbLSs` | | noise 0.78; 0.51, refits 0.73; 0.68 | **0.835** [0.789, 0.867]; 0.841, 0.801 (7 rounds) | **×1.262** | PASS 0/0 | PASS 2/2, Σ −0.0 | PASS; 0 | 0 | 3 (2) | PASS | **PASS in full mode (§3): the best** |

(The rows marked 7 rounds are from the final bench: v626, R, K4, K5, `wNoiseAll` and `rbLSs` interleaved,
7 rounds; in it K4 ×0.808 [0.772, 0.823] and `wNoiseAll` ×0.842 [0.824, 0.882] of R, R ×1.511 of v626.)

In quick mode the warm starts leave the free fits as R's (they only start the noise fits and the
refits), so their free-fit criteria pass trivially; what they can change, the noise areas and so T,
U and the decisions, is judged in full mode (§3). The decisions changed in quick mode are all
standard #17's H₂ (a large O₂ standard), where R's own decision is unstable.

## 3. The best combination

**K4 = `wHeldAll,wNoiseAll,xshare,rbLSr`**, every chromatogram (`ref.mjs` full mode, one worker), the
gate in full mode against R, its twins and its three nulls: **PASS**.

| criterion | K4 | R (or its tolerance) |
|---|---|---|
| (a) free fits (441) | better 2, worse 4, Σ +210; worse beyond R's scatter 2, by > 1 in cost 1 | Σ ≤ 1 898; ≤ 36; ≤ 2 |
| (a) refits (204) | better 38, worse 15, Σ −10.6; worse beyond R's scatter 8, by > 1 in cost 2 | Σ ≤ 4 483; ≤ 21; ≤ 3 |
| (b) distance to the best known (mean \|A − A_best\| / SE; the best known as they stood before K5's runs) | 0.100: H₂ standards 0.002, O₂ standards 2.61, runs' H₂ 0.019, runs' O₂ 0.036, S310 0.137 | 0.098 (+0.121): 0.002, 2.88, 0.019, 0.035, 0.121 |
| (b) bias against R (mean ΔA / SE) | 8e−5, −0.43, 4e−4, 1e−3, −0.009 | twins' 0.005, 11.4, 0.001, 0.007, 0.167 |
| (c) k | largest \|Δk\| 0.004 of its sd (H₂ ≤ 5e−9, O₂ ≤ 4e−10) | ≤ 1 |
| (d) the noise areas, piece by piece, moved by > 0.1 and > 1 of their RMS | 20.0 %, 6.0 % | nulls: `R-n7` 2.7 %, 0.7 %; `R-sc` (another draw of the pieces) 89.6 %, 36.2 % |
| (d) decisions (884) | 1 changed, borderline (2026.11.19 #2 H₂, (A − T)/sd(T) 1.57 → −0.04) | 0 unexplained |
| (d) T against the high-precision reference (14 thresholds, in sampling sd) | RMS 1.248, mean +0.896 | R 1.295, +0.766 (tolerance +0.50, +0.58) |
| (d) U | RMS 0.976, mean +0.633 | R 0.986, +0.505 (+0.15, +0.41) |
| (e) fragility | 24 (17) | 24 (18) |
| (f) synthetic (160) | false H₂ 4, O₂ 2 of 64 (discordant 1/0, p 0.50); bias and RMSE at 10 sd and the fitted level within 0.001 sd of R's | H₂ 4, O₂ 1 |

- **The noise areas move as a change of path does**: one piece in five by more than 0.1 of the noise
  RMS (R's own path changes `R-n7`, `R-nM`: 3 %; another draw of the pieces, `R-sc`: 90 %); T's RMS
  distance to the high-precision reference is R's (1.25 against 1.30), its mean 0.13 sampling sd
  higher (R's own draw is 0.77 high; `R-sc` 0.19), U's the same: within the nulls' scatter.
- **The free fits** move only where S310 is rebounded: one run chromatogram (2026.03.03 #31) lands 57
  higher in cost, its S310 held at 0 by the bound in `rbLSr`'s warm pass, where R's fresh rebound finds
  S310 at +9.6; `rbLSs` (S310 started cold in that pass) finds R's minimum there in 65 evaluations
  against R's 90 (K5 below).
- **The refits** (wHeldAll): 38 lower in cost, 15 higher; two by more than 1 (`CALS_filtrato` #19 with H₂
  held, +198; #16, +2.9), within the nulls' count of 3.
- **Time** (quick bench, 5 rounds): **×0.825 [0.812, 0.843] of R's cpu**, the run files ×0.826, the
  standards ×0.824; ×1.267 of v626 (R ×1.519). In full mode, one worker on the shared machine, K4 took
  1 038 s of cpu against R's 1 127 s on two workers (not interleaved: the bench's ratio is the one).

**K5 = `wHeldAll,wNoiseAll,rbLSs`** (K4 without `xshare`, which gains nothing, and with the rebound's
warm pass starting S310 cold): **PASS** in full mode, and closer to R than K4 where they differ.

| criterion | K5 | R (or its tolerance) |
|---|---|---|
| (a) free fits (441) | better 0, worse 2, Σ +18.0; none worse beyond R's scatter | Σ ≤ 1 898; ≤ 36; ≤ 2 |
| (a) refits (204) | better 38, worse 15, **Σ −212**; worse beyond R's scatter 7, by > 1 in cost 1 (`CALS_filtrato` #16, H₂ held, +2.9 against a scatter of 2.8) | Σ ≤ 4 483; ≤ 21; ≤ 3 |
| (b) distance to the best known | 0.100: 0.002, 2.96, 0.019, 0.035, 0.124 | 0.098 (+0.121): 0.002, 2.86, 0.019, 0.035, 0.121 |
| (b) bias against R | 0, +0.082, 6e−7, 1e−7, −0.003 | twins' 0.005, 11.4, 0.001, 0.007, 0.167 |
| (c) k | \|Δk\| 0 in every file and gas (the free fits are R's) | ≤ 1 |
| (d) noise areas moved by > 0.1, > 1 of their RMS | 19.9 %, 6.0 % | nulls 1.8–2.7 %, 0.5–0.7 % (`R-sc`: 89.6 %, 36.2 %) |
| (d) decisions (884) | 1 changed, borderline (the same H₂ as K4's) | 0 unexplained |
| (d) T; U against the high-precision reference | RMS 1.248, mean +0.896; RMS 0.976, mean +0.637 | R 1.295, +0.766 (+0.50, +0.58); 0.986, +0.505 (+0.15, +0.41) |
| (e) fragility | 24 (18) | 24 (18) |
| (f) synthetic | as K4 (false O₂ 2 against 1 of 64, p 0.50) | |

- **Time** (the final bench, 7 rounds): **×0.835 [0.789, 0.867] of R's cpu** (run files ×0.841,
  standards ×0.801), **×1.262 of v626** (R ×1.511 there). K4 came out at ×0.808 [0.772, 0.823] in the same
  rounds: the two overlap, and K4's edge is its rebound stuck at the bound (cheaper, and 57 higher in
  cost in that fit), not `xshare`.
- **Where the gain is**: the noise fits ×0.78 of R's evaluations in the runs and ×0.51 in the
  standards (`wNoiseAll`, the rebounds no longer needed there: 0 of 4 on the bench's standards), the
  refits ×0.73 and ×0.68 (`wHeldAll`), the rebounds that remain ×0.57 (`rbLSs`). The free fits are
  R's to the bit, so are k and every free area.
- **What moves**: the noise areas, as a change of path moves them (one piece in five by more than a
  tenth of the noise RMS, one in seventeen by more than the RMS), T and U within R's own scatter
  against the high-precision reference; the refits, 38 lower in cost and 15 higher, Σ −212.

So **K5 is the best combination within this layer: ×0.835 of R, at least as precise on every
criterion**; K4 also passes, ×0.81, and is kept as a candidate.

## 4. Dropped, and why

- **The S310 rebound as one least-squares pass** (`rbLS`: no robust pass and no restart, from the free
  fit's solution with S310's area at its bound): **FAIL (b)**. Standard #17's free fit (S310 negative)
  lands 116 higher in cost; the O₂ standards end 5.6 SE from their best known minima against R's 3.2,
  a bias of 2.43 SE (tolerance 2.24). The restart is what finds R's minimum there: `rbLSr` keeps it.
- **No χ²ᵣ > 4 restart in the refits** (`heldNoRs`): **FAIL (a)**, one standard's refit 5 966 higher
  (the restart rescues it in R). On the bench's run chromatograms the refits' restarts win by ≤ 0.02,
  but the standards need them. The noise fits' restarts are not a candidate either: 18 of 144
  restart, 8 of those win, 4 by more than 1 in cost (median 41) (§1).
- **S310 from its raw shape down to 8 × the noise** (`sys8`, its asymmetry within its class's range;
  the gases' gate stays at 20, gc-starts' guard of the estimator): **FAIL (a)**, the same standard's
  refit 5 965 higher (S310's start moves that refit off the path on which the restart rescues it).
- **The analytic start's classes by gas** (`csPop`: H₂'s, O₂'s and S310's unit shape at the population
  of R's free fits, the relations calibrated on each): **FAIL (a), (b), (e)**: the refits Σ +24.7
  (tolerance 17.9), the H₂ standard 0.010 SE from its best known minimum against 0.006, fragility 6 (4)
  against 3 (2). It is not only worse: the large O₂ standards come out at their best known minima
  (0.15 SE from them against R's 4.76; the free fits 5 lower in cost, 3 higher, Σ −24.5), which no
  other start here reaches. `csPopO` (the population's class for O₂ alone) **fails** the same way: a refit
  higher by more than 1 (where R's perturbations show none) and fragility 5 (4) against 3 (2), with
  the O₂ standards nearer their best known minima (1.94 SE against 4.76). The class buys few
  evaluations besides (the runs' noise fits ×0.92 with `csPop`, ×0.98 with `csPopO`).
- **The priors** (`popPrior`: the shape priors' means at the population's, p2d's sd; `popPriorT`: half
  the sd; τ1's prior sd 0.05 or 0.2 in place of 0.1): **FAIL (a), (b)** (and (e), (f) for some), as
  they must: R's cost carries R's priors, so another prior's minimum is higher by R's measure in
  almost every window (20–22 of 22 free fits), and the areas move by construction. Their biases
  against R (mean ΔA / SE: the H₂ standards, the O₂ standards, the runs' H₂, the runs' O₂, S310;
  the twins' largest |bias| 0.006, 2.24, 0.001, 0.001, 0.28):

  | prior | bias by type | fragility (R 3 (2)) | the noise fits' evaluations × (trace) |
  |---|---:|---:|---:|
  | population means, p2d's sd | −0.075, +0.093, +0.137, −0.245, −0.287 | 4 (4) | 0.94 |
  | population means, half the sd | −0.082, +0.685, +0.225, +0.039, −0.454 | 4 (4) | 0.83 |
  | τ1's sd 0.05 | +0.058, +0.146, −0.052, +0.275, +0.000 | 3 (1) | 1.02 |
  | τ1's sd 0.2 | −0.028, +0.361, −0.122, −0.069, −0.015 | 5 (4) | 1.02 |

  The tighter τ1 prior buys no evaluation (×1.02), the population's priors up to 17 %, with biases of
  0.1–0.45 SE: none is at least as precise as R.
- **The generic start's shape** (the peaks below the gate: at the priors' means, `gPM`, or at the
  population's, `gPop`): the noise fits' evaluations ×1.00 (trace), so not gated. The absent gas's
  start is not where a noise fit's evaluations go (§1: from its own solution but for that peak, a noise
  fit takes 72 evaluations; from the cold start but for that peak, 106).
- **The shape's evaluation beyond gc-p2d-speed's `cache`.** Sharing the far right's exponentials
  between the knots (`xshare`: two exponentials a point there in place of six) passes the gate but
  gains nothing measurable: the shape ×0.99 (`shapetime.mjs`: 45.8 → 42.9 µs for F and the Jacobian of
  a peak), the whole ×1.00 [0.98, 1.09]; the time is in the points near the knots (three erfcx and up
  to three exponentials a knot), not the far right. Truncating a peak's support at N σ cannot help:
  the left is cut at 10 σ already, and on the right the second tail (τ2 0.85–3.1 s in R's fits, by
  series and peak) needs 27.6 τ2 = 23–84 s to fall to 1e−12 of the peak, more than the 16–39 s from
  each peak to the window's end. The erfcx are Cody's rational approximations
  already, branch by branch: a cheaper one of the same accuracy is not to be had. After `cache` the
  shape is 20 % of an iteration (the model 12 %, its derivatives 8 %), the SVD 65 % (another study's).
- **The set-up and duplicate evaluations.** `windowProblem` (the noise, the spikes, the start) is
  0.6 % of R's time and the analytic start 0.17 % (211 µs a call, §1): caching them between a fit's passes,
  or the robust pass's last residuals and Jacobian for the least-squares pass (one evaluation of each
  in about 100), would gain ≤ 0.2–0.7 %, below the bench's resolution.

## 5. For `tcd-8`

The three kept changes are a few lines each in `gc-tcd.js`'s pipeline, beside gc-p2d-speed's port
(the shape, the reduced layout, the Jacobi sweep), in the same `tcd-8`:

1. **A start vector with warm entries.** `windowProblem(t, y, win, fit, excluded, pStart)` takes, besides
   a whole start, `{ over: [[i, v]] }`: the cold start (the generic one, the analytic one above the gate,
   the step at its prior, τ1 at V/F) made as today, then those entries put in; τ1 is put back at V/F
   only for the peaks whose τ1 is not among them. (About 6 lines.)
2. **The noise fits** (`noiseAreas`): the fit of gas k's noise starts with every other peak (its
   area, centre and shape), the step and the baseline at the chromatogram's own fit `r.p`, and gas k's
   peak at its cold start (`noiseStart` in `scripts/starts-fast.part.js`, 8 lines). The χ²ᵣ > 4 restart
   stays cold, as the rebound's start does (from the warm one).
3. **The refits** (`heldFits`): each refit starts with the peaks it keeps, the step and the baseline at
   the free fit `r.p` (`heldStart`, 8 lines).
4. **S310's rebound** (`fitPeaks`): where a system peak comes out negative, one least-squares pass from
   the free fit's solution, the system peaks at their cold start with their area bounded at 0 (the free
   fit's excluded zones kept), then the χ²ᵣ > 4 restart from the cold start with the same bound where
   needed, the lower cost kept (`reboundLS` with `rbSys` and `rbRestart`, 15 lines), in place of the two
   passes and the restart from the start. (Started at the bound, S310 can stay there: `rbLSr` left one
   run's S310 at 0, 57 higher in cost.)
5. `xshare` is at least as precise but gains nothing measurable: leave it out unless the shape's code
   is written so anyway.

This is K5, the configuration the gate passed in full mode; the port is accepted when it gives K5's
results.

**Tests** (`tests/gctcd-engine.test.mjs`, synthetic): a noise fit's start holds the chromatogram's fit
for every peak but the gas left out, which holds its cold start; a refit's start holds the free fit
less the held peaks; a synthetic window whose S310 comes out negative is refitted with S310 ≥ 0 and a
cost no higher than the cold rebound's; the goldens and the engine's hash with the new id.

**Acceptance before the push:** the app's `tcd-8` against this harness's K5 on the user's data (the same
results, or gc-fast's gate in full mode against R: every chromatogram, the twins, the nulls, T and U
against the high-precision noise fits) and gc-fast's bench.

## 6. Scripts (`scripts/`)

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (OUT, in the scratchpad) and prints only aggregates, counts and timings.

| script | what it does |
|---|---|
| `engine.mjs` | the candidates: gc-p2d-speed's engine (R) with this study's options, text edits of the spliced engine (`EDITS`) and options of `method.fit.x` (`X`); an engine factory with gc-fast's contract (every twin and option of gc-fragile, gc-starts and gc-p2d-speed taken as they are) |
| `starts-fast.part.js` | the options' functions, spliced in before `windowProblem`: the S310 rebound as one least-squares pass (`reboundLS`), the noise fits' and refits' warm starts (`noiseStart`, `heldStart`), the analytic start's classes by gas (`csPop`), the shape's far right shared (`p2dTermsX`), the diagnosis's oracle (`oracleNoise`) |
| `trace.mjs` | each kind of fit's evaluations, restarts and rebounds, and each variant's fits against R's, paired one to one (costs, areas) |
| `diagnose.mjs` | §1: the noise fits made again from their own solution, in parts; the restarts' gains; the parameters' moves from the start; the set-up's share of the time |
| `pop.mjs` | the population of R's free fits (each gas's shape slots, the step), from which `POP` and `POP_CLASS` come |
| `shapetime.mjs` | the shape variants against R's `p2dShape` on synthetic peaks: their largest difference and their time |

To reproduce (D the data folder, O gc-fast's runs folder with R's runs, S this study's scratch folder,
all in the scratchpad; `R=p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi`,
`EN=…/research/gc-fast-starts/scripts/engine.mjs`, `A2="^(2026\.03|HG)"`; one worker, the machine
being shared):

```sh
cd research/gc-fast-starts/scripts
node diagnose.mjs D S --split2="$A2"                         # §1
node pop.mjs D S --split2="$A2"                              # POP, POP_CLASS
node trace.mjs D S --split2="$A2" --specs="$R;$R,wNoiseAll;$R,wHeldAll;$R,rbLSs;$R,wHeldAll,wNoiseAll,rbLSs"   # and each other option
node shapetime.mjs S --specs="xshare"
cd ../../gc-fast/scripts
# the quick gate, each candidate a tag st-NAME (K1–K5 the combinations of §2)
for c in rbLS=rbLS rbLSr=rbLSr rbLSs=rbLSs heldNoRs=heldNoRs wHeld=wHeld wHeldAll=wHeldAll wNoise=wNoise wNoiseAll=wNoiseAll \
         popPrior=popPrior popPriorT=popPriorT vfsd05=vfsd0.05 vfsd02=vfsd0.2 xshare=xshare csPop=csPop csPopO=csPopO sys8=sys8 \
         K1=wHeld,wNoise,xshare K2=wHeldAll,wNoiseAll,xshare K3=wHeld,wNoise,xshare,rbLSr K4=wHeldAll,wNoiseAll,xshare,rbLSr \
         K5=wHeldAll,wNoiseAll,rbLSs; do
  node ref.mjs D O --quick --tag=st-${c%%=*} --engine=$EN --spec=$R,${c#*=} --workers=1
  node gate.mjs D O --quick --cand=st-${c%%=*} --list; done
# full mode
for c in K4=wHeldAll,wNoiseAll,xshare,rbLSr K5=wHeldAll,wNoiseAll,rbLSs; do
  node ref.mjs D O --tag=st-${c%%=*} --engine=$EN --spec=$R,${c#*=} --workers=1
  node gate.mjs D O --cand=st-${c%%=*} --list; done
# the benches
node bench.mjs D O --quick --rounds=5 --cands="$EN::$R,wHeld;$EN::$R,wHeldAll;$EN::$R,wNoise;$EN::$R,wNoiseAll;$EN::$R,xshare;$EN::$R,rbLSr;$EN::$R,wHeld,wNoise,xshare;$EN::$R,wHeldAll,wNoiseAll,xshare;$EN::$R,wHeld,wNoise,xshare,rbLSr;$EN::$R,wHeldAll,wNoiseAll,xshare,rbLSr"
node bench.mjs D O --quick --rounds=7 --cands="$EN::$R,wHeldAll,wNoiseAll,xshare,rbLSr;$EN::$R,wHeldAll,wNoiseAll,rbLSs;$EN::$R,wNoiseAll;$EN::$R,rbLSs"
```

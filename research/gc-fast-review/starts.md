# Review of gc-fast-starts: K5 = `wHeldAll,wNoiseAll,rbLSs`, attacked

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

Research, not part of the app: no app file and no file of the gate (`../gc-fast/scripts/`) is
changed. This is an adversarial review of [../gc-fast-starts/README.md](../gc-fast-starts/README.md)
§2–§3: its job is to break the claims that K5 is at least as precise as R and ×0.835 of R's time.
R, the gate, the bench and their runs are [../gc-fast/README.md](../gc-fast/README.md)'s; the noise
study it is compared with is [../gc-fast-noise/README.md](../gc-fast-noise/README.md). The data are the
user's 9 run files and `CALS_filtrato` (421 + 21 chromatograms), in the container only. This page
quotes aggregates, counts, timings, and file names with injection numbers.

**In short:**

- **Reproduced** (§1): K5 run again from nothing is the same to the bit in every part (442 + 6 × 442 +
  160); the gate PASS with every number of gc-fast-starts §3; the bench ×0.831 [0.823, 0.843] of R
  (5 rounds, interleaved) and ×0.837 with the noise fits as planned. ×1.262 of v626 holds only with the
  bench's cap of 4 noise fits a gas (as planned: ×1.044).
- **The warm-started noise fits** (§2) are not tighter: they are **wider** (RMS ×1.022 [1.006, 1.039]),
  because a noise fit that goes deeper gives the absent peak more of the piece, and K5's go deeper more
  often (21 of 25 lower-cost fits with a moved area hold the larger one). T goes **up** (+2.9 % in mean),
  hence the gate's +0.13 sd; but not everywhere: O₂ in series A goes down by 4–10 %. **False detections do
  not rise**: 4.09 % against R's 4.22 % on the gate's hp pools; 1 of 270 synthetic blanks decided
  otherwise, smoothed rates equal or lower (a rise above +0.3–0.5 % excluded); in the Pt files with a large
  H₂ peak, against their own reference (R × 4), K5's T is nearer than R's (8.0 % against 10.3 %). Power is a
  little lower (one real H₂ detection lost; 41 of 43 synthetic H₂ at 1–5 sd).
- **But T and U move** by RMS 6.8 % and 4.6 % over the 18 pooled thresholds, six times R's path
  perturbations, as much as gc-fast-noise's `nWarm`, which on the files both ran is the same thing
  (§2.4): the two studies reached opposite verdicts on one behaviour because they used different
  yardsticks and different files.
- **`wHeldAll`** (§3): on the data never worse where shown in the runs, much better in sum in the
  standards (one O₂ moved −17 sd to a minimum 36.5 lower); trapped in synthetic stress cases (O₂ at −10 sd:
  3 of 48 refits worse by up to 40).
- **`rbLSs`** (§3): 2 of 4 rebound free fits worse on the data (one +15.3, Δχ² 31), better than R's
  rebound in count and sum on synthetic rebounds, its worst cases (+226, +534) where S310 sits on the step,
  where its restart lacks R's step test.
- **The gate** (§4): (b)'s 11.4 SE for the O₂ standards is one window of one twin (0.94 without it), but
  K5's verdict does not change; (d)'s T and U pass every threshold shifted down by 1.7 sampling sd (4× the
  false detections); (d)'s decisions cannot see a T shift below 3 sd; (f) has 37 % (H₂) and 0.3 % (O₂)
  power against a doubling of the false detections.
- **Recommendation** (§6): `wHeldAll` keep; `rbLSs` keep with the step test added; `wNoiseAll` only if the
  combination with gc-fast-noise's `nRobF4,nTolF5` passes that study's paired check on every file.

## 1. Reproduction

### 1.1 The runs and the gate

- **K5 run again from nothing** (`ref.mjs --tag=K5r`, in a runs folder of its own holding copies of R,
  its twins, its nulls and the synthetic data; one worker): **every part the same to the bit** as the
  stored `st-K5` (`starts-same.mjs`): full 442 of 442, each twin 442 of 442, synthetic 160 of 160. The
  stored runs are what the README says they are; the engine is deterministic.
- **The gate on the stored runs** (`gate.mjs --cand=st-K5 --list --calib`): **PASS**, every number of
  gc-fast-starts §3's K5 table reproduced exactly: (a) free fits 0 better, 2 worse, Σ +17.96, none beyond
  R's scatter; refits 38 / 15, Σ −211.86, 7 beyond R's scatter, 1 by > 1 (`CALS_filtrato` #16, H₂ held,
  +2.94 against a scatter of 2.82); (b) distance 0.1003 / 0.0980, bias 0, +0.082, 6e−7, 1e−7, −0.0026;
  (c) |Δk| 0; (d) 1 decision of 884 changed (2026.11.19 #2 H₂, borderline); T RMS 1.248 / 1.295, mean
  +0.896 / +0.766; U RMS 0.976 / 0.986, mean +0.637 / +0.505; (e) 24 (18) / 24 (18); (f) H₂ false 4 / 4,
  O₂ 2 / 1 of 64.
- **The gate on the rerun, in its own folder** (the best known minima there only R's, its twins,
  varied starts, nulls and K5r's): **PASS**, the same verdicts and numbers but (b)'s distances, whose pool
  is smaller (0.0979 / 0.0957; the O₂ standards 2.815 / 2.718).

### 1.2 The time

gc-fast's `bench.mjs`, v626, R and K5 interleaved in one process (the thread's cpu, median [min, max]
over the rounds; a shared machine, so only these ratios count):

| bench | rounds | K5 × R: all | run files | standards | K5 × v626 | R × v626 |
|---|---:|---:|---:|---:|---:|---:|
| quick subset, noise fits capped at 4 a gas (gc-fast-starts' setting) | 5 | **×0.831 [0.823, 0.843]** | ×0.827 | ×0.841 | ×1.279 | ×1.539 |
| quick subset, noise fits as the plan has them | 2 | **×0.837 [0.812, 0.862]** | ×0.829 | ×0.850 | ×1.044 | ×1.249 |

- **×0.835 of R holds** (×0.831 and ×0.837 here). The bench is fair to K5's ratio against R: every engine
  in the same process, the order rotated with the chromatogram and the round, a warm-up first; the cap
  of 4 noise fits a gas and the standards' weight in the quick subset (4 of 22 chromatograms against 21 of
  442) do not move it, since K5 gains alike in the run files and the standards, capped or not.
- **×1.262 of v626 depends on the cap**: with the noise fits as the app plans them, v626's standards are
  slower than R's (R ×0.90 of v626 there), and K5 is ×1.044 of v626 overall, not ×1.26. Quote K5 against R.
- **Where the gain is** (the full runs' noise evaluations, K5 over R): the Pt files with a large H₂ peak
  ×0.65–0.69 (R's noise fits there take 130–136 evaluations), the standards ×0.76, the other run files
  ×0.90–0.94.

## 2. The warm-started noise fits (`wNoiseAll`)

### 2.1 The principle

A gas's threshold T is a conformal quantile: it is valid (a noise area exceeds it 5 % of the time, and
so does the free area of a chromatogram without the gas) only if the noise areas and the free area are
draws of **the same procedure** on the same kind of data. In R they are: the free fit and every noise
fit start cold (the analytic start for the peaks above the gate, the generic one below). In K5 every
present peak, the step and the baseline of a noise fit start at the chromatogram's fit, which is
**exactly the noise data's truth** (a noise fit's data are that fit less the gas, plus a piece of
noise): an oracle start the free fit never has. The exchangeability is broken by construction; the
question is how much, and in which direction.

### 2.2 What it does to the noise areas: wider, not tighter (`starts-noise.mjs`)

The same pieces, R against K5 (the stored full runs: 8 982 pooled pieces in 18 file-gas pools, and the
21 standards' own 19 a gas). T and U are decideSeries's; sd(T) is T's sampling sd at the plan's size
(R's pool resampled); T_hp is R's high-precision threshold (the gate's hp: noise fits × 8).

| file | gas | sd(T) / RMS | RMS C / R | T: (C − R) / sd(T) | T, U: C / R | pieces moved > 0.1, > 1 RMS | of > 1: \|C\| grew | T / T_hp: R, C |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 2026.03.02 | H₂ | 0.178 | 1.085 | +0.18 | 1.023, 1.056 | 21.8 %, 6.0 % | 21/30 | 1.009, 1.032 |
| 2026.03.02 | O₂ | 0.195 | 1.007 | −0.51 | 0.931, 0.971 | 18.6 %, 6.6 % | 15/33 | 1.156, 1.077 |
| 2026.03.03 | H₂ | 0.157 | 1.020 | −0.04 | 0.996, 1.008 | 19.4 %, 4.8 % | 15/24 | |
| 2026.03.03 | O₂ | 0.112 | 0.935 | −0.47 | 0.958, 0.945 | 19.2 %, 6.2 % | 11/31 | |
| 2026.11.04 | H₂ | 0.079 | 1.054 | +0.57 | 1.045, 1.051 | 16.8 %, 3.4 % | 12/17 | |
| 2026.11.04 | O₂ | 0.085 | 1.043 | −0.16 | 0.989, 1.020 | 13.0 %, 4.0 % | 13/20 | |
| 2026.11.10 | H₂ | 0.113 | 1.003 | +0.20 | 1.018, 1.009 | 19.2 %, 6.0 % | 18/30 | |
| 2026.11.10 | O₂ | 0.077 | 0.982 | +0.87 | 1.068, 1.014 | 17.2 %, 4.6 % | 12/23 | |
| 2026.11.12 | H₂ | 0.096 | 1.008 | −0.38 | 0.970, 0.992 | 20.2 %, 6.4 % | 20/32 | |
| 2026.11.12 | O₂ | 0.080 | 1.098 | −0.00 | 1.000, 1.056 | 18.4 %, 4.8 % | 15/24 | |
| 2026.11.16 | H₂ | 0.059 | 1.006 | +0.02 | 1.001, 1.004 | 20.0 %, 6.6 % | 17/33 | |
| 2026.11.16 | O₂ | 0.089 | 1.033 | +0.89 | 1.071, 1.048 | 18.0 %, 6.2 % | 20/31 | |
| 2026.11.17 | H₂ | 0.144 | 1.028 | +0.17 | 1.019, 1.024 | 17.6 %, 5.4 % | 16/27 | 1.133, 1.155 |
| 2026.11.17 | O₂ | 0.128 | 1.054 | +0.43 | 1.041, 1.048 | 20.4 %, 4.8 % | 14/24 | 1.000, 1.041 |
| 2026.11.19 | H₂ | 0.123 | 1.027 | **+1.80** | **1.198**, 1.096 | 19.2 %, 4.6 % | 14/23 | 1.051, **1.260** |
| 2026.11.19 | O₂ | 0.079 | 0.973 | +1.07 | 1.072, 1.014 | 23.8 %, 6.8 % | 22/34 | 1.013, 1.085 |
| HG 15mg | H₂ | 0.140 | 1.070 | **+1.54** | **1.167**, 1.113 | 21.4 %, 8.4 % | 22/42 | |
| HG 15mg | O₂ | 0.165 | 0.993 | −0.00 | 1.000, 0.996 | 21.6 %, 7.0 % | 15/35 | |
| `CALS_filtrato` (21 on their own) | H₂ | 0.416 | 0.995 | +2.89 (down in 10, up in 11) | 0.992, 0.999 (geometric means) | 31.6 %, 10.8 % | 21/43 | |
| `CALS_filtrato` (21 on their own) | O₂ | 0.497 | 1.005 | +0.28 (down in 4, up in 13) | 1.024, 1.018 | 23.1 %, 7.3 % | 17/29 | |

(R's null `R-n7`, the same pieces on a path perturbed by 1e−7: 0.1–0.3 % of the pieces moved by > 1 RMS,
T's shift −0.02 and +0.03 sd(T) by gas, the RMS ratio 0.998.)

- **The noise areas are not tighter: they are wider.** Their RMS is ×1.022 [1.006, 1.039] of R's (the
  mean log ratio over the 18 pools, 95 % bootstrap interval over the pieces; H₂ ×1.033 [1.014, 1.050],
  O₂ ×1.012 [0.985, 1.038]); of the pieces that moved by more than one RMS, 292 of 513 grew in magnitude.
- **T goes up, not down**: +0.34 [0.08, 0.81] of its sampling sd over the 18 pooled thresholds (H₂ +0.45
  [0.02, 1.17], O₂ +0.24 [−0.16, 0.79]); in ratio, ln(T_C / T_R) has mean +2.9 % and RMS 6.8 % over the
  18, the largest 2026.11.19 H₂ (×1.198) and the `HG` file's H₂ (×1.167). That is the gate's +0.13 seen
  on all files: on the gate's 14 hp thresholds the 6 pooled ones move by more, the 8 standards' own ones
  both ways.
- **Why, fit by fit** (`starts-noisecost.mjs`: 35 chromatograms, 3 a run file and 8 standards, at most
  10 noise fits a gas, every noise fit of R and K5 paired, with its cost on the same points; the glitch
  masks were the same in all 694):

  | noise fits | n | K5 lower / higher in cost (by > 1) | Σ Δcost | area moved > 1 RMS | of them: K5 lower and \|A\| larger; lower, smaller; higher, larger; higher, smaller | rebounds R, K5 | evaluations K5 / R |
  |---|---:|---:|---:|---:|---:|---:|---:|
  | runs, H₂ left out | 267 | 75 / 75 (36 / 22) | −80.7 | 18 | 11; 1; 1; 5 | 1, 0 | 0.916 |
  | runs, O₂ left out | 267 | 60 / 72 (24 / 24) | +67.0 | 13 | 5; 2; 1; 5 | 1, 0 | 0.716 |
  | standards, H₂ left out | 80 | 46 / 26 (29 / 18) | +441 | 4 | 2; 1; 1; 0 | 25, 2 | 0.697 |
  | standards, O₂ left out | 80 | 36 / 24 (23 / 14) | −1 117 | 5 | 3; 0; 0; 2 | 0, 0 | 0.848 |

  A noise fit is chaotic: from the warm start a quarter to half of them end in another minimum, lower
  about as often as higher. But where the gas's area moves by more than one RMS, the lower minimum
  holds the larger |area| in 21 of 25 cases with K5 lower, and the smaller in 12 of 15 with K5 higher:
  **the deeper a noise fit goes, the more of the piece the absent peak takes**. K5 goes deeper more
  often for H₂ (12 of 18 such fits), about as often as R for O₂ (7 of 13).
- **The direction, explained.** R's noise fits start cold, as the free fit does; in a third of them the
  robust pass runs to its cap of 100 evaluations (gc-fast-starts §1), and the absent gas's slot, started
  at the generic start's small area, is fitted last. Started at the truth for everything else, K5's
  noise fits spend their evaluations on that slot and land more often where the absent peak takes up
  more of the piece's largest bump (the look-elsewhere minimum of gc-fast-noise §2): larger |areas|, a
  wider null, a higher T and U (U = T + 1.645 × the RMS moves with both).

So the attack's premise (warm noise fits tighter, T biased low, more false detections) is **broken for
H₂ and on the whole**: the bias goes the other way, conservative, and its cost is power and the
reported limits U. **One exception**: O₂ in series A, where K5's noise areas are narrower (IQR ×0.950
[0.908, 0.991], §2.4) and T lower (2026.03.02 ×0.931, 03.03 ×0.958; the synthetic A template ×0.90,
§2.3): there the shift is anti-conservative, by 4–10 %. Either way T is no longer the quantile of the
procedure that makes the free area: what K5 changes is the threshold's definition, by a few % and in a
direction that depends on the file and the gas.

### 2.3 False detections and power, synthetic (`starts-null.mjs`)

Synthetic series as gc-fast's (f) makes them (a template's window model over the whole time grid, the
detector's noise, integrated as the app does), but far more blanks, the standards among the templates
and the false-detection rate measured, not only counted. Seven templates of R's free fits: 2 of series A
(2026.03.03 #9, `HG` #26) and 2 of B (2026.11.10 #25, 2026.11.17 #20), both gases tested; 2 O₂ standards
(#8, #17) with H₂ tested; 1 H₂ standard (#2) with O₂ tested. 15 series of 20 chromatograms (3 a run
template, planned as a run file: 399 noise fits a gas pooled; 1 a standard, each chromatogram on its own
with 19), each gas tested half blanks and half at 1, 2, 3, 4, 5 of the template's fit sd; every
chromatogram integrated and decided by R and by K5. And for each template and gas a **blank pool** of
200 free fits with the gas at 0: each threshold's false-detection probability is the fraction of the
pool above it (the smoothed rate, far more precise than counting the series' own blanks). 300
chromatograms, 270 blanks, 2 200 pooled blanks.

| gas, templates | series | blanks | detected R, K5 | discordant (K5 only / R only) | smoothed rate R, K5 | K5 − R [95 %, over the series] | T: (K5 − R) / RMS | detected at 1–5 sd: R, K5 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| H₂, run files | 12 | 120 | 3, 3 | 0 / 0 | 4.04 %, 3.79 % | −0.25 % [−0.75, +0.29] | +0.053 [0.006, 0.098] | 43, 41 of 120 |
| H₂, O₂ standards | 2 | 20 | 1, 1 | 0 / 0 | 3.13 %, 2.17 % | −0.95 % [−1.38, −0.53] | +0.093 | 4, 2 of 20 |
| O₂, run files | 12 | 120 | 10, 10 | 0 / 0 | 3.92 %, 3.92 % | 0.00 % [−0.42, +0.50] | −0.010 [−0.086, 0.054] | 31, 30 of 120 |
| O₂, the H₂ standard | 1 | 10 | 1, 2 | 1 / 0 | 8.45 %, 8.00 % | −0.45 % | +0.087 | 3, 4 of 10 |

- **No rise in false detections.** One blank of 270 is decided otherwise (K5 only, an O₂ blank of the H₂
  standard, whose own threshold is the largest of 19). The smoothed rates are equal or lower for K5 in
  every group; over the run templates' 12 series a rise above +0.3 % (H₂) or +0.5 % (O₂) is excluded,
  so a doubling (to about 8 %) is excluded by far.
- **One template goes the other way**, as on the data: A's 2026.03.03 O₂, T ×0.90 of R's, the smoothed
  rate 4.67 % → 5.00 %. The others' T moves up (×1.016–1.080) or not at all.
- **Power**: at 1–5 sd K5 detects 41 of R's 43 H₂ (two fewer at 1 sd), 30 of 31 O₂ in the runs; in the
  standards 2 against 4 H₂, 4 against 3 O₂. A small loss, where T went up.
- R itself is conservative here (3.9–4.0 % in the runs against the nominal 5 %); K5's free fits are R's
  in 281 of the 300 chromatograms and 2 015 of the 2 200 pooled blanks (the rest: `rbLSs`'s rebound, in
  the standards).

### 2.4 On all files, with the noise study's yardstick, and the Pt files' reference (`paired.mjs`, `hp.mjs`)

gc-fast-noise judges a noise-fit change by its noise areas on **every** file, paired with R's on the
same pieces (its `paired.mjs`), and found that the gate's hp files miss the Pt files with a large H₂ peak
(2026.11.04, 11.10, 11.12), where dropping the robust pass moved O₂'s T by 7–18 %. K5's runs, read by
its `fromgate.mjs` and `paired.mjs` against R (and R's nulls for scale):

| run | series | T / R: H₂ | O₂ | U / R: H₂ | O₂ | noise evaluations × R |
|---|---|---:|---:|---:|---:|---:|
| K5 | A (03.02, 03.03, HG) | ×1.023 [0.996, 1.167] | ×0.958 [0.931, 1.000] | ×1.056 [1.008, 1.113] | ×0.971 [0.945, 0.996] | ×0.914 |
| K5 | B (2026.11.*) | ×1.019 [0.970, 1.198] | ×1.054 [0.989, 1.072] | ×1.017 [0.992, 1.096] | ×1.034 [1.014, 1.056] | ×0.773 |
| K5 | standards (own) | ×1.000 [0.393, 4.069] | ×1.000 [0.534, 1.431] | ×1.003 [0.505, 2.730] | ×1.020 [0.549, 1.315] | ×0.757 |
| `R-n7` (R's path, perturbed) | A; B | ×1.000; ×1.000 | ×1.000; ×1.000 | ×0.996; ×1.000 | ×1.003; ×0.999 | ×1.000 |
| `R-sc` (another draw of the pieces) | A; B | ×0.978; ×1.020 | ×0.981; ×1.049 | ×0.964; ×1.024 | ×1.019; ×0.994 | ×1.016 |

(median [min, max] over the files.) Pooled over a series' run files, paired, with the bootstrap's 95 %
intervals (the chromatograms resampled within their files):

| run | series, gas | RMS ratio | IQR ratio | 95th percentile ratio | median shift / RMS |
|---|---|---:|---:|---:|---:|
| K5 | A, H₂ | **1.059 [1.025, 1.094]** | **1.065 [1.012, 1.095]** | 1.015 [1.000, 1.190] | +0.007 [−0.014, 0.030] |
| K5 | A, O₂ | 0.979 [0.930, 1.020] | **0.950 [0.908, 0.991]** | 0.986 [0.912, 1.040] | +0.007 [−0.002, 0.025] |
| K5 | B, H₂ | **1.021 [1.001, 1.041]** | **1.033 [1.011, 1.055]** | 1.033 [0.995, 1.087] | −0.001 [−0.015, 0.010] |
| K5 | B, O₂ | 1.031 [0.998, 1.066] | 1.007 [0.987, 1.031] | 1.040 [1.000, 1.082] | **+0.032 [0.018, 0.043]** |
| `nWarm` (gc-fast-noise, 03.02; 11.17) | A, H₂; B, H₂ | 1.054; 0.970 | **1.047; 1.052** | 1.072; 1.041 | 0.000; −0.005 |
| `nWarmLS` (03.02; 11.17) | A, O₂; B, O₂ | 1.060; 1.006 | 1.046; 0.993 | 1.010; 1.063 | +0.002; **+0.039 [0.000, 0.069]** |
| `R-n7` | the four | 0.993–1.002 | 0.996–1.001 | 0.993–1.005 | ≤ 0.001 |

**In the three Pt files** K5's T: H₂ ×1.045, ×1.018, ×0.970, O₂ ×0.989, ×1.068, ×1.000 (U: O₂ ×1.020,
×1.014, ×1.056): nothing like `nNoRob`'s +7–18 % on O₂ in all three; its largest moves are elsewhere
(2026.11.19 H₂ ×1.198, `HG` H₂ ×1.167, O₂ ×1.07 in 11.16 and 11.19, ×0.93 in 03.02).

**The Pt files' own high-precision reference** (R's noise fits × 4 on 2026.11.04, 11.10, 11.12, `ref.mjs
--parts=hp --hp-mult=4`; gc-fast-noise's `hp.mjs`: T* from the three sets other than the plan's own):

| run | T: RMS, mean of ln(T / T*) (6 thresholds) | U: RMS, mean | decisions other than at T** (of 296) |
|---|---:|---:|---:|
| the reference's own sets (leave one out, 24) | 9.4 %, 0.0 % | 7.7 %, −0.2 % | |
| R | 10.3 %, −3.7 % | 5.6 %, −3.0 % | 0 |
| **K5** | **8.0 %, −2.2 %** | 6.0 %, −0.7 % | 0 |
| `R-n7`, `R-nM`, `R-sc` | 10.3, 9.1, 12.5 %; −3.7, −3.1, −1.3 % | 5.6, 5.6, 6.8 %; −3.4, −2.5, −0.7 % | 0, 0, 0 |

By file (T over the reference's T from its four sets): O₂ R 1.020, 0.923, 1.065, K5 1.009, 0.985, 1.065;
H₂ R 0.888, 0.945, 0.989, K5 0.928, 0.962, 0.959 (2026.11.04, 11.10, 11.12). **K5 holds in the Pt files**:
no O₂ bias there, its T nearer the reference than R's (8.0 % against 10.3 %, R's nulls 9.1–12.5 %), its
U as near (6.0 % against 5.6 %, the nulls 5.6–6.8 %), no decision otherwise. (The reference: 152
chromatograms, the three files and the four quick standards that `ref.mjs` adds, 1 775 s of cpu.)

**How `wNoiseAll` differs from `nWarm` and `nWarmLS`, and whether it explains the outcomes:**

- `nWarm` (fit-core's `warmNoise`): the start is the chromatogram's fit as a whole vector, the gas left
  out at the generic start; given as a vector, windowProblem puts **every gas's τ1 back at the V/F
  prior's mean**, the present gas's included. Then R's passes (robust, least squares, cold restart).
- `nWarmLS`: `nWarm`'s start and **one least-squares pass** (no robust pass, no glitch mask, no restart).
- `wNoiseAll`: the cold start (the analytic one, made on the noise data) with every slot of every
  present peak, **τ1 included**, the step and the baseline put in from the fit: the present peaks start
  exactly at the noise data's truth; the gas left out cold (generic below the gate, as in `nWarm`); then
  R's passes, the restart cold, and in K5 `rbLSs`'s rebound.
- **On the files both were run on, `wNoiseAll` is `nWarm`**: T ×1.023 / ×0.931 (2026.03.02 H₂ / O₂) and
  ×1.019 / ×1.041 (2026.11.17) against `nWarm`'s ×1.022 / ×0.952 and ×1.032 / ×1.045; H₂'s IQR widened by
  3–7 % in both; the noise evaluations ×0.932 and ×0.937 against `nWarm`'s ×0.925 and ×0.961. Keeping τ1
  changes neither the distribution nor the gain there.
- **The different outcomes are not different behaviour, but different places and yardsticks.**
  gc-fast-noise screened `nWarm` on 2026.03.02, 11.17 and the standards only, where a warm start gains
  little (×0.93–0.96), and dropped it for that; it never ran it on the Pt files, where the gain is
  (K5's noise evaluations ×0.69, ×0.65, ×0.68 in 2026.11.04, 11.10, 11.12: R's noise fits there take
  130–136 evaluations, the large H₂ peak to refit from cold). gc-fast-starts judged `wNoiseAll` by the
  gate only, whose T and U see 6 pooled thresholds and whose tolerance is a new draw of the pieces.
  Judged as gc-fast-noise judges (T and U on every file, against R's own path perturbations), `wNoiseAll`
  moves T as much as the warm starts it dropped: RMS 6.8 % (U 4.6 %) against `nRobF4`'s 2.3 % and R's
  perturbations' 0.4–1.2 %, B's O₂ median shifted as `nWarmLS`'s, A's and B's H₂ widened as `nWarm`'s.
- `nWarmLS`'s O₂ shift (+6.6 %, +8.6 %) is the warm start's, not the dropped robust pass's: `wNoiseAll`
  keeps the robust pass and the restart and shows the same B O₂ median shift (+0.032 RMS against +0.039).

### 2.5 Verdict on `wNoiseAll`

**Holds with caveat.** It does not raise the false detections: on the gate's hp pools K5's thresholds
admit 4.09 % against R's 4.22 %; on 270 synthetic blanks one is decided otherwise and the smoothed rates
are equal or lower; on the Pt files' own reference its T is nearer than R's. What it does is **redefine
the threshold**: T and U move by a few % (RMS 6.8 % and 4.6 % over the 18 pooled thresholds, six times R's
path perturbations, half a new draw of the pieces), up for H₂ and on the whole (less power: one real H₂
detection lost, 2026.11.19 #2; two of 43 synthetic ones at 1 sd), down for O₂ in series A (4–10 %, the
anti-conservative side). Judged by the gate it passes; judged as gc-fast-noise judges a noise-fit change
it would be dropped, as `nWarm`, `nWarmLS` and `nBound` were for moves of the same size. The two studies
need one yardstick before the combination (§6).

## 3. `wHeldAll` and `rbLSs`

### 3.1 The refits on the data (`starts-held.mjs`)

**The refits the app shows** (each chromatogram's refit with the gases R finds not detected held at 0,
compared on the same points): run files 25, K5 lower in cost in 7, higher in none, Σ −0.51; standards 16,
K5 lower in 7 (4 by more than 1: #15 −36.5, #19 −3.4, #20 −84.5, #21 −85.3), higher in 3 (one by more than
1: #16 +2.94, the minimum three of R's six twins reach there). The refits K5 makes worse in cost by more
than 1 elsewhere are refits never shown (2026.11.17 #23 with both gases held, +5.64: both gases
detected, χ²ᵣ 92).

**Their areas** (each kept peak, ΔA / R's refit sd, against R's six twins' refits; bias = mean):

| type | peaks | K5: bias; mean \|Δ\|; largest; moved > 0.1, > 1 sd | R's twins: largest \|bias\|; largest mean \|Δ\|; largest; moved > 0.1, > 1 sd |
|---|---:|---:|---:|
| runs' H₂ (O₂ held) | 51 | +0.003; 0.010; 0.20; 1, 0 | 0.107; 0.115; 6.62; 3, 1 |
| runs' O₂ (H₂ held) | 112 | **−0.0075**; 0.009; 0.42; 2, 0 | 0.0046; 0.006; 0.42; 1, 0 |
| runs' S310 | 184 | +0.001; 0.005; 0.24; 1, 0 | 0.015; 0.019; 2.76; 3, 1 |
| standards' H₂ | 2 | −0.014; 0.014; 0.03; 0, 0 | 0.018; 0.020; 0.04; 0, 0 |
| standards' O₂ | 18 | −1.24; 1.29; 17.0; 6, 4 | 3.96; 4.02; 66.2; 7, 4 |
| standards' S310 | 20 | +0.38; 0.54; 3.61; 5, 4 | 2.24; 2.44; 41.4; 6, 4 |

- **`CALS_filtrato` #15** (H₂ held, an O₂ standard): K5's shown O₂ moves −17.0 sd, its S310 +3.6 sd, where
  R's twins move them by at most 0.16 and 0.33: K5's refit is 36.5 lower in cost (Δχ² 73). R's refit
  there is stuck; K5's finds the better minimum. The largest change of a reported area in the whole set
  is an improvement.
- **The reported areas** (decideSeries's, what the user reads): 41 of 884 differ: 36 through a shown
  refit (mean |Δ| 0.64 sd, the largest the −17.0 above), 4 through the free fit (the two rebound
  windows), 1 through the changed decision (2026.11.19 #2 H₂, from detected to 0).
- **The gate does not judge the refits' areas** ((b) reads the free fits only). By its own rule (the
  twins' largest |bias|) K5 would fail one type, the runs' O₂ with H₂ held: −0.0075 sd against 0.0046;
  0.0075 of an sd, from refits as low or lower in cost: no loss of precision, but the rule is too tight to
  be the measure there and should not be added as it stands (§6).

### 3.2 S310's rebound on the data

The rebound runs in 4 free fits (one run, three O₂ standards). K5 finds R's minimum in two (2026.03.03
#31, where `rbLSr` lost by 57; standard #17) and lands higher in two:

| window | R | K5 | R's six twins | K5's six twins |
|---|---:|---:|---|---|
| `CALS_filtrato` #18 | 830.68 | **845.99** (+15.3) | 830.7 ×3, 802.2, 1 297.5, 3 416.7 | 846.0 ×3, 1 114.3, 821.5, 802.4 |
| `CALS_filtrato` #20 | 419.84 | **422.49** (+2.65) | 419.8, 429.7, 449.0, 499.1, 419.9, 412.4 | 422.5, 412.4, 449.0, 499.1, 422.5, 412.4 |

"2 slightly worse" understates #18: +15.3 in cost is Δχ² 31, another minimum by gc-starts' own measure,
and its O₂ moves +1.6 sd. The gate passes it because R's own twins scatter by up to 2 586 there; K5's twins
scatter less (their worst 1 114 against R's 3 417).

**A difference in the code the 4 windows cannot show**: R's rebound is a whole `fitPeaksOnce`, whose
restart fires when χ²ᵣ > 4 **or the step lies more than 3 sd from its prior**; `reboundLS` restarts on
χ²ᵣ > 4 alone. Where S310 overlaps the step, a rebound that pushes the step off its prior at χ²ᵣ ≤ 4 is
restarted by R and not by K5.

### 3.3 Synthetic stress cases (`starts-stress.mjs`)

Each case edits a template's vector before the noise is drawn (the templates of §2.3: 2 of A, 2 of B, the
O₂ standards #8 and #17; 12 draws a template), and each chromatogram is integrated by R and K5 with every
refit made and no noise fit; K5 against R on the same points (better / worse in cost by > 1e−6 of it;
by > 1, Δχ² > 2; Σ Δcost; K5's worst):

| case | n | rebounds R, K5 | free fits | largest \|ΔA\| / sd (H₂, O₂, S310) | the refits that matter (the gas held) |
|---|---:|---:|---:|---:|---:|
| H₂ at −3 sd | 48 | 0, 0 | the same | 0 | 3 / 4; 0 / 0; Σ −0.14 |
| H₂ at −6 sd | 48 | 1, 1 | 1 / 0; 0 / 0 | 0.09 | 7 / 3; 2 / 1; Σ −0.50; worst +5.2 |
| H₂ at −10 sd | 48 | 0, 0 | the same | 0 | 4 / 3; 0 / 1; Σ +3.5; worst +3.5 |
| O₂ at −3 sd | 48 | 1, 1 | 1 / 0; 0 / 0 | 0.00 | 9 / 3; 3 / 0; Σ −57.6 |
| O₂ at −6 sd | 48 | 1, 1 | 1 / 0; 0 / 0 | 0.02 | 7 / 1; 1 / 1; Σ +0.07; worst +1.6 |
| **O₂ at −10 sd** | 48 | 0, 0 | the same | 0 | 3 / 4; **0 / 3**; **Σ +88.6; worst +40.2** |
| **H₂ at 0, O₂ large** (standards) | 24 | 11, 11 | 4 / 7; 4 / 7; Σ −13.8; worst +97.6 | 11.0, 5.9, 3.1 | 8 / 8; 2 / 2; **Σ +61.9; worst +65.1** |
| S310 at 0 | 72 | 40, 40 | 13 / 13; **7 / 3**; Σ −2 832; worst +10.0 | 23.2, 14.4, 7.3 | — |
| S310 at −2 sd | 48 | 39, 39 | 13 / 12; **9 / 1**; Σ −53.7; worst +6.6 | 0.5, 1.2, 8.2 | — |
| S310 3 s nearer O₂ (on the step) | 72 | 47, 47 | 17 / 21; 14 / 9; Σ −258; **worst +226** | 18.7, 12.6, 17.1 | — |
| S310 5 s nearer O₂ (on the step) | 72 | 36, 36 | 13 / 12; 9 / 5; Σ −5 967; **worst +534** | 9.4, 18.2, 7.5 | — |
| S310 × 2 (standards) | 24 | 0, 0 | the same | 0 | — |

- **`wHeldAll` can be trapped, as the attack expected**: with O₂ at −10 sd (the free fit's O₂ far below 0,
  the rest of it bent around that), 3 of 48 warm refits end higher than R's cold ones by more than 1 (up to
  +40), none lower; in the O₂ standards with H₂ at 0, 2 higher and 2 lower by more than 1, Σ +62. Elsewhere
  it is as good or better (H₂ negative, O₂ at −3 and −6 sd: Σ −58 to +3.5). On the user's data the shown
  refits were never worse in the runs and better in sum in the standards (§3.1): the trap is real but
  needs a strongly negative gas (the app's "suspicious" case) or a large O₂ standard.
- **`rbLSs` is better than R's rebound in sum and in count, but not window by window**: wherever S310
  comes out negative, K5's one pass from the free fit reaches the lower minimum more often (by more than 1:
  7 against 3, 9 against 1, 14 against 9, 9 against 5), and R's whole new fit sometimes fails badly (Σ
  down to −5 967); but K5 also fails badly, **and its worst cases are where S310 sits on the step** (+226,
  +534 in cost), where R's restart has the test K5's lacks (§3.2). The areas move by up to 18–23 sd either
  way in these cases: both engines are unstable there, differently.
- **S310 near zero in the runs** (at 0, at −2 sd): K5 better by > 1 in 16 windows, worse in 4, the worst
  +10.

## 4. The gate's tolerances, as they apply to K5 (`starts-gate.mjs`)

### 4.1 (b): the bias by type

The free fits, ΔA / R's SE; each twin's bias is a mean over the type's windows:

| type | windows | tolerance (the twins' largest) | where it comes from | 2nd largest | median | largest, each twin's worst window left out | K5 |
|---|---:|---:|---|---:|---:|---:|---:|
| H₂ standards | 3 | 0.0047 | `nudge7` | 0.0041 | 0.0016 | 0.0037 | 0 |
| O₂ standards | 18 | **11.36** | `nudge7`: one standard at −198 SE (the rest −0.36) | 1.77 | 1.26 | **0.94** | +0.082 |
| runs' H₂ | 420 | 0.0010 | `nudge` | 8e−4 | 9e−5 | 4e−4 | 6e−7 |
| runs' O₂ | 420 | 0.0067 | `nudge5`: one window at −2.6 SE | 3e−4 | 1e−4 | 4e−4 | 1e−7 |
| S310 | 441 | 0.167 | `nudge7`: one window at +62 SE (the rest +0.027) | 0.044 | 0.034 | 0.027 | −0.0026 |

- **The O₂ standards' 11.4 SE is one window of one twin.** A real bias of up to 11 SE in the O₂ standards
  (and 0.17 SE in S310) would pass; the other twins reach 0.08–1.77, each again through one window near
  −33 SE. A defensible tolerance is the largest bias with each twin's worst window left out (0.94 SE),
  or the twins' median (1.26).
- **K5's verdict does not change under any of them**: its free fits are R's but the two rebound windows,
  so its O₂ standards' bias is +0.082 SE (#18's +1.6 over 18 standards) and the others ≤ 0.003. The loose
  tolerance hides nothing here, because K5 moves the free fits almost nowhere; it is the refits and the
  noise areas that move, and (b) reads neither.

### 4.2 (d): T and U

The gate's T and U criterion: 14 thresholds (6 pooled, 8 standards' own), each (X − X_hp) / its
sampling sd; PASS when C's RMS and |mean| are within R's + the nulls' largest difference (T: RMS 1.295 +
0.50, mean 0.766 + 0.58; U: 0.986 + 0.15, 0.505 + 0.41). Shifting every threshold of R by δ of its
sampling sd (T and U alike), the criterion passes **for δ in [−1.7, +0.3]**: it is lenient downwards (the
anti-conservative side) and strict upwards, because R's own draw sits +0.77 high and the test is on
|mean|. The false detections each threshold implies, as the fraction of the hp pools' noise areas above
it:

| thresholds | all 14 | 6 pooled | 8 own |
|---|---:|---:|---:|
| the hp reference itself | 4.38 % | 4.96 % | 3.95 % |
| R | 4.22 % | 4.46 % | 4.03 % |
| **K5** | **4.09 %** | **4.18 %** | 4.03 % |
| R's nulls `R-n7`, `R-nM`, `R-sc` | 4.08, 4.18, 4.89 % | 4.48, 4.48, 4.95 % | 3.78, 3.95, 4.85 % |
| R shifted by δ = −1.7 (the gate's lower edge) | **17.7 %** | 6.2 % | **26.3 %** |
| R shifted by δ = −1 | 13.2 % | 5.3 % | 19.2 % |
| R shifted by δ = +0.3 (the upper edge) | 3.2 % | 4.3 % | 2.4 % |

- **The gate would pass thresholds that make 4× R's false detections** (17.7 % against 4.2 %, mostly the
  standards' own thresholds, whose sampling sd is 0.4–0.5 of the noise RMS; the pooled ones 6.2 %
  against 4.5 %, ×1.4). Its tolerance is set by `R-sc`, another draw of the pieces: it measures how far
  a T can be from the reference by chance, not how far a procedure may move it.
- **K5 is on the safe side of it**: 4.09 % against R's 4.22 % (pooled 4.18 % against 4.46 %).

### 4.3 (d): the decisions

A changed decision is "explained" when the area lies within 3 sampling sd of both thresholds (Z_T = 3).
Any change of T by less than 3 of its sd flips only decisions within that band, so this criterion cannot
see a shift of T below 3 sd(T) at all: it judges outliers, not a bias of T. K5's one flip (2026.11.19 #2
H₂) is the T shift of §2.2 (+1.8 sd(T) in that file and gas) at work.

### 4.4 (f): its power

The sign test on the blanks decided differently fails only at 5 or more blanks one way and none the
other (p = 1/32). With 64 blanks a gas, a candidate that doubles the false detections adds about p₀ × 64
of them:

| gas | blanks | R's rate | P(fail) if doubled | if 5 % → 10 % | if 5 % → 15 % |
|---|---:|---:|---:|---:|---:|
| H₂ | 64 | 6.3 % | 37 % | 22 % | 78 % |
| O₂ | 64 | 1.6 % | **0.3 %** | 22 % | 78 % |

**(f) cannot see a doubling of the false detections** (and the blanks share each series' threshold, 8 a
series, which makes the discordances come in clumps and the test's real power lower still). Its other
tests (bias and MSE at 10 sd and the fitted level) read the free areas, which K5 leaves as R's: for K5,
(f) is a test of T with almost no power.

## 5. Off the gate

What could make K5 less precise than R where the gate does not look:

- **The thresholds of the files outside the hp set.** The gate's T and U read 3 run files and 4
  standards; on the other 6 run files K5's T moves by up to ×1.167 (`HG`, H₂) and ×1.071 (2026.11.16,
  O₂), and its U by up to ×1.113 (§2.2). These are the numbers the app reports for a gas not detected
  (U, the upper limit) and the line a detection is drawn at (T); the gate never compares them on these
  files.
- **O₂ in series A goes the other way.** K5's O₂ noise areas in A are narrower (IQR ×0.950 [0.908,
  0.991]) and T lower (2026.03.02 ×0.931, 03.03 ×0.958): the one place on the user's data where the warm
  start moves a threshold in the anti-conservative direction, by 4–7 %, within T's own sampling scatter
  (11–13 %) but six times R's path perturbations.
- **The refits' areas.** The gate's (b) reads the free fits only; what the app shows for a chromatogram
  with a gas not detected is the refit. K5 changes 36 reported areas through the refits (§3.1), every
  large change an improvement in cost on the data; but nothing in the gate would catch a refit that
  moved an area the wrong way at a cost no higher than R's scatter.
- **S310's rebound without its step test** (§3.2): no window of the data exercises it.
- **The standards' own thresholds** (the largest of 19 noise areas) are chaotic in R already (`R-n7`, a
  1e−7 nudge of the start, moves one by ×0.42 to ×60); K5 moves them both ways (H₂ down in 10 of 21, up in
  11). What a single stuck noise fit does to a standard's T is the same in both; the gate's 4 hp standards
  see only that it is still chaotic.
- **The rerun is the same to the bit** (§1.1): nothing in K5 depends on the order or the number of
  workers.

## 6. Verdicts and recommendation

### 6.1 The claims

| claim | verdict | evidence |
|---|---|---|
| K5 passes the full gate | **holds** | rerun from nothing, the same to the bit in every part; the gate PASS, every number reproduced (§1.1) |
| ×0.835 of R | **holds** | ×0.831 [0.823, 0.843] (5 rounds, capped), ×0.837 [0.812, 0.862] (as planned) (§1.2) |
| ×1.262 of v626 | **holds with caveat** | ×1.279 capped, but ×1.044 with the noise fits as planned: the v626 ratio depends on the cap (§1.2) |
| `wNoiseAll`: noise fits start every other peak, the step and the baseline at the fit, the gas left out cold | **holds** | the code (`noiseStart` with `over`, τ1 kept); the gas left out at the cold start (generic below the gate) |
| `wHeldAll`: refits start from the free fit less the held peaks | **holds** | the code (`heldStart`); the cold χ²ᵣ > 4 restart kept |
| `rbLSs`: one least-squares pass from the free fit, S310 cold, then the χ²ᵣ > 4 restart | **holds with caveat** | as described, but its restart lacks R's step test (χ²ᵣ > 4 **or** the step > 3 sd from its prior) (§3.2) |
| free fits R's but 2 slightly worse | **holds with caveat** | `CALS_filtrato` #18 +15.3 in cost (Δχ² 31, another minimum, O₂ +1.6 sd), #20 +2.65; passed only because R's twins scatter by thousands there (§3.2) |
| refits 38 better, 15 worse | **holds** | the refits shown: runs 7 better, 0 worse; standards 7 / 3, the large changes improvements (#15 −36.5 with O₂ −17 sd) (§3.1); trapped in synthetic stress cases (§3.3) |
| 1 of 884 decisions changed, borderline | **holds with caveat** | it is K5's T shift (2026.11.19 H₂ T ×1.198) losing a detection 1.57 sd(T) above R's T; "borderline" by a criterion blind below 3 sd(T) (§4.3) |
| fragility 24 (18), as R | **holds** | reproduced; the twins' free fits are R's but for the rebound |
| synthetic the same | **holds with caveat** | the same counts but O₂ false 2 against 1 and 3 sd detections 8 against 6 (A's O₂ lower T); (f) cannot see a doubling (§4.4); the larger study shows no rise (§2.3) |
| T: RMS 1.248 against 1.295, mean +0.90 against +0.77 | **holds** | reproduced; on all files T moves RMS 6.8 % (§2.2, §2.4) |
| U: RMS 0.976 against 0.986, mean +0.64 against +0.51 | **holds** | reproduced; on all files U moves RMS 4.6 % |
| the warm-started noise fits leave T and U as R's own scatter | **broken** | on the gate's 14 thresholds yes; on all 18 pooled ones T moves six times R's path perturbations, systematically (H₂ wider: RMS ×1.033 [1.014, 1.050]; B's O₂ median +0.032 [0.018, 0.043] RMS); the false detections do not rise (§2) |
| K5 at least as precise as R | **holds with caveat** | no criterion loses on the data; but two of its parts are worse in places the gate does not look: `rbLSs` on S310 over the step (up to +534 in cost), `wHeldAll` with a strongly negative O₂ (up to +40), and `wNoiseAll` moves T by a few % both ways |

### 6.2 For the combination

- **`wHeldAll`: keep.** On the data it is never worse where it is shown in the runs and much better in sum in
  the standards; its trap (a strongly negative gas, a large O₂ standard) is real in stress cases, as rare
  on the user's data as R's own (R's refits were stuck in #15, #20, #21). Its gain is small (refits ×0.73).
- **`rbLSs`: keep, with the step test added to its restart** (`reboundLS`: restart when χ²ᵣ > 4 or the step
  is more than `fit.restart.stepSds` sd from its prior, as `fitPeaksOnce` does), and run the two
  "S310 on the step" stress cases again to see its worst cases go. It is better than R's rebound in count
  and in sum; without the test its worst cases are exactly where the test would fire.
- **`wNoiseAll`: not as it stands.** It is the gain (×0.84 alone) and it raises no false detection, but it
  changes T and U by as much as gc-fast-noise's dropped warm starts, and it is in the noise fits, which
  gc-fast-noise's kept `nRobF4,nTolF5` already makes ×0.69 of R with T within 2.3 % RMS. Take it into the
  combination only if the combination (`nRobF4,nTolF5` with `wNoiseAll`) passes gc-fast-noise's paired
  check on every file with T and U within that study's limits; otherwise leave it out and let the noise
  study's options carry the noise fits.

### 6.3 Proposed changes to the gate (not made: the gate is gc-fast's)

1. **(b)**: the tolerance by type as the largest bias with each twin's worst window left out (the O₂
   standards 0.94 SE in place of 11.4, S310 0.027 in place of 0.167); and read the refits the app shows
   with the same rule (with the "lower in cost" escape, since a refit's best minimum is not tracked).
2. **(a)** where R's twins scatter by thousands (the O₂ standards' rebound windows): compare the
   candidate's twins' median cost with R's twins' median, not its one fit with R's one fit (#18: 846.0
   against 830.7).
3. **(d) T and U**: judge them on every file, paired with R on the same pieces (gc-fast-noise's
   `paired.mjs`): ln(T_C / T_R) and ln(U_C / U_R), their RMS against R's path perturbations (`R-n7`, `R-nM`:
   0.4–1.2 %), and their mean **one-sided against a downward shift**; keep the hp comparison, with the Pt
   files' reference added (here: R × 4, 1 775 s). The present criterion passes every threshold shifted down
   by 1.7 sampling sd, which admits 4× R's false detections (§4.2).
4. **(d) decisions**: Z_T = 3 hides every shift of T below 3 sd(T); report the flips but judge the shift
   through (3).
5. **(f)**: blanks by the hundred, standards among the templates, and the smoothed rate on blank pools
   (`starts-null.mjs`'s design), with a one-sided bound on its rise; 64 blanks a gas cannot see a
   doubling (power 37 % for H₂, 0.3 % for O₂).

## 7. Scripts (`scripts/`)

Every script that reads the user's data takes its folder as an argument, writes outside the repository
(the scratchpad) and prints only aggregates, counts, timings and file names with injection numbers.

| script | what it does |
|---|---|
| `starts-same.mjs` | two runs of a candidate, part by part: the same to the bit? |
| `starts-noise.mjs` | the noise areas of a candidate against R's, piece by piece: RMS, T, U, the pieces moved, against a high-precision reference (`--hp`) |
| `starts-noisecost.mjs` | the noise fits of a candidate against R's, fit by fit, with their costs: which reaches the lower minimum, and what that does to the gas's area |
| `starts-held.mjs` | the refits' areas against R's and its twins', the refits shown and their costs, the reported areas |
| `starts-lib.mjs` | the templates and the synthesis the two synthetic studies share |
| `starts-null.mjs` | synthetic series (run files and standards): false detections, smoothed rates on blank pools, T's shift, power at 1–5 sd, R and a candidate paired |
| `starts-stress.mjs` | synthetic stress cases for the refits' warm start and S310's rebound |
| `starts-gate.mjs` | the gate's tolerances as they judge a candidate: (b)'s bias, (d)'s T and U (the shifts it passes and their false detections), (f)'s power |

To reproduce (D the data folder, O gc-fast's runs folder, V this review's folder, P a folder for
gc-fast-noise's layout, all in the scratchpad; `R=p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi`,
`EN=…/research/gc-fast-starts/scripts/engine.mjs`, `K5=$R,wHeldAll,wNoiseAll,rbLSs`; one worker):

```sh
cd research/gc-fast/scripts      # V/out: copies of O's R, R-n7, R-nM, R-sc, data.bin, synth-data.*
node ref.mjs D V/out --tag=K5r --engine=$EN --spec=$K5 --workers=1
node gate.mjs D O --cand=st-K5 --list --calib; node gate.mjs D V/out --cand=K5r --list
mkdir V/out/R-hpPt && cp -p V/out/R/full.f.bin.gz V/out/R-hpPt/     # R's full part, for fromgate.mjs
node ref.mjs D V/out --tag=R-hpPt --parts=hp --hp-files='^(2026\.11\.04|2026\.11\.10|2026\.11\.12)' --hp-mult=4 --workers=1
node bench.mjs D V/out --quick --rounds=5 --cands="$EN::$K5" --rounds-detail
node bench.mjs D V/out --quick --rounds=2 --fits=0 --cands="$EN::$K5" --rounds-detail
cd ../../gc-fast-noise/scripts
for t in R:g-R st-K5:g-K5 R-n7:g-Rn7 R-sc:g-Rsc; do node fromgate.mjs D O P ${t%%:*} ${t#*:}; done
node paired.mjs P g-R g-K5 g-Rn7 g-Rsc            # and with gc-fast-noise's s-nWarm, s-nWarmLS, r-nWarmLS copied into P
node fromgate.mjs D V/out P R-hpPt g-RhpPt --part=hp
for t in R:g-R-pt K5r:g-K5-pt R-n7:g-Rn7-pt R-sc:g-Rsc-pt; do node fromgate.mjs D V/out P ${t%%:*} ${t#*:} --hp-items=R-hpPt; done
node hp.mjs P g-RhpPt 4 g-R-pt g-K5-pt g-Rn7-pt g-Rsc-pt
cd ../../gc-fast-review/scripts
node starts-same.mjs V/out K5r O st-K5
node starts-noise.mjs D O --cand=st-K5; node starts-noise.mjs D V/out --cand=K5r --hp=R-hpPt
node starts-held.mjs D O --cand=st-K5
node starts-gate.mjs D O --cand=st-K5
node starts-noisecost.mjs D V/out --cand="$EN::$K5" --per=3 --fits=10 --std=3,8,14,15,17,18,20,21
node starts-null.mjs D V/out V/null --cand="$EN::$K5" --tag=K5 --series=3 --n=20 --pool=200 --templates=A:2,B:2   # the run templates
node starts-null.mjs D V/out V/null --cand="$EN::$K5" --tag=K5 --series=1 --n=20 --pool=200 --templates=A:2,B:2,O2std:2,H2std:1
node starts-null.mjs D V/out V/null --cand=x --tag=K5 --report
node starts-stress.mjs D V/out V/stress --cand="$EN::$K5" --tag=K5 --draws=12 --templates=A:2,B:2,O2std:2
node starts-stress.mjs D V/out V/stress --cand=x --tag=K5 --report
```

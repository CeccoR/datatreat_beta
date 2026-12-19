# Review of the noise-fit study: `nRobF4,nTolF5,nNoSd` attacked

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

Research, not part of the app: no app file is changed. An adversarial review of
[../gc-fast-noise/README.md](../gc-fast-noise/README.md) (the noise fits of `tcd-8` made faster),
judged on [../gc-fast/README.md](../gc-fast/README.md)'s reference **R**, gate and bench. The
candidate under attack is **C** = R's spec with `nRobF4,nTolF5,nNoSd` (inside the noise fits only:
the robust pass stopped at ftol 1e−4, the least-squares passes at 1e−5, no sd). The data are the
user's 9 run files (421 chromatograms) and `CALS_filtrato` (21 standards), in the container only;
this page quotes only aggregates, counts, timings and file names. The scripts are
`scripts/noise-*.mjs` (§7).

**In short:**

| claim of the study | verdict | evidence (§) |
|---|---|---|
| a noise fit is what the study says, 499 a gas a run file, 19 a standard, ~85 % of R's time | **holds** | §1 |
| C runs at ×0.691 of R, ×0.908 of v626 (the quick bench, noise fits as planned) | **holds**: ×0.684 [0.655, 0.695] and ×0.874 again; out of sample ×0.663, the whole set ×0.666 of R (×0.96 of v626) | §1 |
| the bench is fair: the same noise fits, the same pieces | **holds**: the same plan, noise areas and `fitPeaks` calls for every engine, the same pieces; R against itself ×0.995 | §1 |
| the full gate passes on every criterion | **holds** (reproduced bit for bit), but see §4: the gate cannot see what is wrong | §1, §4 |
| free fits and refits are R's to the bit | **holds with caveat**: 442 of 442 free fits, 217 of 217 common refits; the refit *set* differs in 2 chromatograms (1 dropped, 1 added, both for a detected O₂: nothing reported changes) | §1 |
| 0 of 884 decisions change | **holds** | §1 |
| T, U against R's hp: 1.310, 1.010 against R's 1.295, 0.986 | **holds** as numbers; C's T mean (0.720 against R's 0.766) reads as a gain, and is the bias of §2 | §1, §4 |
| false detections the same as R's | **holds** as counts (4 and 1 of 64), with no power: a 30 % fall of T gives p ≥ 0.06 | §4 |
| the run files' T moves 2.9 % RMS, worst 10.3 % (2026.03.03 O₂), like a path perturbation, far below T's sampling scatter | **broken** in its reading: the numbers reproduce, but the move is **a systematic fall of the upper tail**, not noise | §2 |
| the dropped variants were rightly dropped (no robust pass: O₂'s T up in the large-H₂ files) | **holds**: `nNoRob,nTolF5,nBound,nNoSd` raises the tail (HD 4 down / 14 up, O₂ +5.6 % [+2.0, +9.0]); the gate fails it on U | §2 |
| looser tolerances keep the noise areas under glitches, a large neighbour, a step, low SNR (implied) | **holds with caveat**: the same glitches masked, nothing breaks; the same mild fall of the tail as on the real data, largest at low SNR | §3 |
| C is at least as precise as R (the user's rule) | **broken**: T and U fall by ~1.3 % systematically (35 of 40 new draws), R's own noise areas exceed C's T 5.1 % of the time instead of 4.8 %; R matches converged fits, C does not | §2 |

**Recommendation** (§6): drop `nRobF4,nTolF5,nNoSd` (its `nTolF5` biases T low); keep
`nRobF4,nNoSd` (×0.75 of R) and `nNoSd`; add the paired tail tests of §4 to the acceptance of any
noise-fit change, and of the composed `tcd-8`.

## 1. Reproduction: the gate and the bench

**The gate, run again from nothing** (gc-fast's `ref.mjs` with the study's `engine.mjs` and C's
spec, under a new tag, one worker; then `gate.mjs --list --calib`, the gate at e935d1c): every part is the study's stored
run to the bit (`noise-same.mjs`: 442 of 442 free fits, **9 780 of 9 780 noise areas**, 218 of 218
refits, 884 of 884 decided gases; the six twins' 442 free windows each; the synthetic series' 320
decided gases), and the gate's every line is the study's to the printed digit: **GATE: PASS**, (a)
0 windows better or worse, (b) the same distances, (c) |Δk| 0, (d) 0 of 884 decisions changed, T
RMS 1.310 / mean 0.720 and U 1.010 / 0.454 against R's 1.295 / 0.766 and 0.986 / 0.505, (e) 24 (18),
(f) 4 and 1 false of 64. The noise areas moved by > 0.1 (> 1) of their RMS: 1.7 % (0.3 %), against
R's nulls' 1.8–2.7 % (0.5–0.7 %).

- **Free fits and refits:** the free fits are R's (442 of 442) and so are the 217 refits both make;
  but the refit *set* is not R's in 2 chromatograms (C drops 2026.03.02 #23's O₂ refit and adds HG
  #9's: the set depends on the noise areas' RMS, §5). Both gases are detected far above T there, so
  nothing reported changes (0 of 884 decided areas differ).
- **The study's description of a noise fit holds** (gc-tcd.js `noiseAreas`, `noisePlan`: the window
  as fitted less the gas, plus a clean piece less its mean, fitted by `fitPeaks` in the noise context;
  N = min(20n − 1, 499) a run file, 19 a standard; 9 780 noise areas on the user's data). Their share
  of R's time is the profile's (gc-fast: 95 % on a shared machine, 85 % in gc-p2d-speed's).

**The bench, run again** (gc-fast's `bench.mjs`, the quick subset, the noise fits as planned,
v626, R and C interleaved in one process, 5 rounds, one core of a shared machine):

| engine | cpu s a round | × v626, cpu | × R, cpu: all [range] | run files | standards | × R, wall |
|---|---:|---:|---:|---:|---:|---:|
| v626 | 55.6 | ×1 | ×0.775 [0.743, 0.793] | ×0.630 | ×1.005 | ×0.778 |
| R | 70.9 | ×1.291 [1.262, 1.345] | ×1 | ×1 | ×1 | ×1 |
| C | 48.5 | **×0.874** [0.872, 0.927] | **×0.684** [0.655, 0.695] | ×0.656 | ×0.729 | ×0.684 |

The study's ×0.691 [0.684, 0.724] of R and ×0.908 of v626 (R ×1.289) reproduce within the rounds'
range: **the speed claim holds**.

**Is the bench fair, and does the quick subset stand for the whole set?** `noise-bench.mjs` timed
v626, R, R again (R′, the bench's own scatter), C and `nRobF4,nNoSd` interleaved (5 rounds, an idle
machine, one core) on **other chromatograms** (each run file's at 0.375 and 0.875 of its length,
standards #2, #6, #12, #19: none in the quick subset), and weighed each by its file's count to the
whole set (421 run chromatograms, 21 standards):

| engine | × R, cpu: all [range] | run files | standards | the whole set | × R, wall: whole set | × v626: all; whole set |
|---|---:|---:|---:|---:|---:|---:|
| R′ (R again) | ×0.995 [0.994, 1.000] | ×0.996 | ×0.996 | ×0.996 | ×0.991 | ×1.272; ×1.435 |
| **C** | **×0.663** [0.660, 0.667] | ×0.650 | ×0.689 | **×0.666** | ×0.664 | ×0.846; ×0.959 |
| `nRobF4,nNoSd` | ×0.754 [0.751, 0.758] | ×0.731 | ×0.800 | ×0.748 | ×0.742 | ×0.961; ×1.077 |
| v626 | ×0.783 | ×0.655 | ×1.031 | ×0.694 | ×0.697 | ×1 |

- **The same work:** on every chromatogram and gas the five engines fit the plan's number of noise
  pieces (556 noise areas in all), and R, R′, C and `nRobF4,nNoSd` make the same noise `fitPeaks`
  calls (565, the rebounds included); the pieces are the same (R′'s areas are R's to the bit; C's
  move by > 0.1 of the RMS in 2.5 %, by > 1 in 0.5 %, the paths' doing). The bench compares the same
  noise fits on the same pieces: **fair**. R′ against R, ×0.995 [0.994, 1.000], bounds the bench's
  own bias by the rotation at half a percent.
- **The speed holds out of sample:** C ×0.663 of R here, ×0.666 for the whole set, against the
  quick subset's ×0.684 (this review) and ×0.691 (the study): the quick subset, where the standards
  weigh 4 of 22 instead of 21 of 442, is if anything pessimistic. Against v626 the whole set gives
  ×0.96 (the quick subset ×0.87–0.91): v626 is relatively faster on the run files (×0.655 of R).
- **The alternative:** `nRobF4,nNoSd` takes ×0.754 of R (×0.748 for the whole set; the study's
  quick bench ×0.793), ×1.08 of v626 for the whole set: C's extra gain is `nTolF5`'s 0.08–0.09 of R.


## 2. The T shift: a systematic fall of the upper tail, not noise

The study reads the run files' T move (2.9 % RMS, mean −1.1 %, worst −10.3 % on 2026.03.03 O₂) as a
path perturbation, larger than R's own (`R-n7`, `R-nM`: 0.4–1.2 %) but a fifth of T's sampling
scatter (11–13 %). The numbers reproduce exactly (`noise-tshift.mjs`, the 18 thresholds of the 9 run
files); their reading does not. A path perturbation moves T up or down at random; C moves it **down**,
and moves the **whole upper tail** of the noise areas down, not one order statistic.

**What was measured** (`noise-tshift.mjs`, on gc-fast's stored full runs; every piece paired with
R's: the pieces are seeded by the chromatogram's values, so every engine fits the same ones):

- T and U, decideSeries's estimators, over R's;
- **HD**, the Harrell–Davis 95th percentile (every order statistic weighed): a shift of the tail
  moves it, the k-th largest's discreteness much less (one piece crossing T moves T by the gap
  between the 25th and 26th largest, up to 8.6 % in 2026.03.03 O₂); its 95 % interval from the
  paired bootstrap (the chromatograms resampled within their file, with all their pieces, 1 000 times);
- **top 10 %**: the signed mean move, in units of the pool's RMS, of the pieces in the top 10 % of
  *both runs' mean* (selecting on R's own top 10 % would read any noise between the runs as a move
  down: regression to the mean), with its interval;
- the share of R's own noise areas above C's T (R's noise fits are the free fit's own procedure on
  a blank: this is the false-alarm rate C's threshold would give the free fits; R's own is 24 of
  499, 4.8 %).

| file | gas | C: T | U | HD [95 %] | top 10 %: move / RMS [95 %] | R's pieces above R's T, C's T | `R-n7`: T | `R-nM`: T | `R-sc`: T (another draw) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 2026.03.02 | H₂ | −0.1 % | −0.1 % | −0.5 % [−1.3 %, +0.2 %] | −0.0027 [−0.0061, −6.4e−4] | 4.8 %, 5.0 % | +0.0 % | −0.0 % | −2.2 % |
| 2026.03.02 | O₂ | +0.1 % | −0.1 % | +0.1 % [−2.6 %, +2.6 %] | −0.0053 [−0.0221, 0.0069] | 4.8 %, 4.8 % | +0.0 % | −0.0 % | −12.6 % |
| 2026.03.03 | H₂ | +0.1 % | −0.0 % | −0.0 % [−0.2 %, +0.2 %] | 6.0e−5 [−9.7e−4, 0.0012] | 4.8 %, 4.8 % | −0.4 % | +0.0 % | −29.5 % |
| 2026.03.03 | O₂ | −10.3 % | −4.6 % | −4.6 % [−9.3 %, −0.0 %] | −0.0459 [−0.1244, 9.2e−4] | 4.8 %, 5.4 % | +0.8 % | +0.0 % | −1.5 % |
| 2026.11.04 | H₂ | −2.0 % | −1.2 % | −3.8 % [−9.4 %, −0.4 %] | −0.0406 [−0.0993, −0.0035] | 4.8 %, 5.8 % | −1.0 % | −0.0 % | +21.2 % |
| 2026.11.04 | O₂ | −1.2 % | −1.2 % | −0.7 % [−5.3 %, +4.1 %] | −0.0171 [−0.0405, −0.0014] | 4.8 %, 5.2 % | +0.0 % | −0.0 % | −23.0 % |
| 2026.11.10 | H₂ | −0.2 % | −0.3 % | −2.2 % [−8.5 %, +0.0 %] | −0.0327 [−0.0967, 6.1e−4] | 4.8 %, 5.2 % | +0.0 % | +0.0 % | +11.7 % |
| 2026.11.10 | O₂ | +1.0 % | −0.1 % | −0.3 % [−3.4 %, +0.4 %] | −0.0093 [−0.0257, 7.2e−5] | 4.8 %, 4.8 % | +1.1 % | +4.8 % | +4.3 % |
| 2026.11.12 | H₂ | −0.2 % | −0.0 % | −1.5 % [−4.9 %, −0.0 %] | −0.0119 [−0.0351, −7.7e−5] | 4.8 %, 5.0 % | +0.0 % | +0.0 % | −5.0 % |
| 2026.11.12 | O₂ | −0.0 % | −1.0 % | −0.5 % [−6.0 %, +2.7 %] | −0.0287 [−0.0943, 0.0101] | 4.8 %, 5.0 % | +0.0 % | −1.2 % | +5.3 % |
| 2026.11.16 | H₂ | −0.2 % | +0.1 % | −0.1 % [−0.3 %, +0.1 %] | −2.7e−4 [−0.0016, 0.0012] | 4.8 %, 5.2 % | −0.1 % | −0.1 % | +7.4 % |
| 2026.11.16 | O₂ | −1.8 % | +0.5 % | −1.9 % [−6.7 %, +0.2 %] | −0.0183 [−0.0550, 4.3e−4] | 4.8 %, 5.2 % | +0.0 % | −0.0 % | +8.2 % |
| 2026.11.17 | H₂ | −0.0 % | −0.1 % | +0.1 % [−0.6 %, +2.3 %] | −0.0067 [−0.0179, −3.2e−4] | 4.8 %, 5.0 % | +0.0 % | −0.0 % | −3.9 % |
| 2026.11.17 | O₂ | −5.6 % | −3.5 % | −4.1 % [−10.9 %, −0.1 %] | −0.0892 [−0.2444, −7.8e−4] | 4.8 %, 5.4 % | −0.0 % | −0.0 % | −4.2 % |
| 2026.11.19 | H₂ | −0.1 % | −0.7 % | −1.9 % [−10.3 %, +3.1 %] | −0.0558 [−0.1532, −0.0047] | 4.8 %, 5.0 % | −0.0 % | +0.0 % | −22.2 % |
| 2026.11.19 | O₂ | −0.8 % | −0.3 % | −0.6 % [−1.5 %, −0.1 %] | −0.0035 [−0.0069, −0.0013] | 4.8 %, 5.0 % | −0.0 % | +0.0 % | +10.9 % |
| HG 15mg 20 | H₂ | +1.1 % | +0.3 % | +0.7 % [−6.8 %, +7.0 %] | −0.0223 [−0.0623, 0.0024] | 4.8 %, 4.8 % | +0.0 % | +0.0 % | +22.7 % |
| HG 15mg 20 | O₂ | −0.3 % | +0.2 % | −1.3 % [−4.0 %, +0.1 %] | −0.0128 [−0.0312, 9.3e−5] | 4.8 %, 5.0 % | −0.0 % | +0.0 % | −1.9 % |

Over the 18 thresholds (`noise-tshift.mjs`; the same for `nRobF4,nNoSd` alone and for the dropped
`nNoRob,nTolF5,nBound,nNoSd`, and for R's nulls):

| run | T: RMS, mean of ln ratio; down / up (sign test p) | HD: mean of ln ratio; down / up (p); intervals below 0, above | HD by gas: mean [95 %] | top 10 %: down / up (p); intervals below 0, above | R's pieces above the run's T (R's own 4.8 %) |
|---|---|---|---|---|---:|
| **C** `nRobF4,nTolF5,nNoSd` | 2.9 %, −1.1 %; **14 / 4 (p 0.031)** | −1.3 %; **15 / 3 (p 0.008)**; 3, 0 | H₂ −1.0 % [−2.7, +0.1]; **O₂ −1.5 % [−2.8, −0.3]** | **17 / 1 (p 1.4e−4)**; 8, 0 | 5.1 % (to 5.8 %) |
| `nRobF4,nNoSd` | 2.3 %, −0.5 %; 8 / 8 (p 1.0) | −0.2 %; 9 / 9 (p 1.0); 1, 0 | H₂ −0.4 % [−1.7, +0.6]; O₂ +0.0 % [−0.6, +0.7] | 13 / 5 (p 0.096); 3, 1 | 4.9 % |
| `nNoRob,nTolF5,nBound,nNoSd` (dropped) | 7.7 %, +3.0 %; 6 / 12 (p 0.24) | +3.9 %; 4 / 14 (p 0.031); 0, 2 | H₂ +2.2 % [−0.8, +5.4]; O₂ +5.6 % [+2.0, +9.0] | 7 / 11 (p 0.48); 2, 2 | 4.6 % |
| `R-n7` (start × (1 + 1e−7)) | 0.4 %, +0.0 %; 7 / 11 (p 0.48) | −0.0 %; 6 / 12 (p 0.24); 0, 1 | H₂ −0.4 %; O₂ +0.4 % | 9 / 9 (p 1.0); 0, 1 | — |
| `R-nM` (start × (1 − 1e−9)) | 1.2 %, +0.2 %; 9 / 9 (p 1.0) | +0.1 %; 7 / 11 (p 0.48); 1, 1 | H₂ +0.0 %; O₂ +0.2 % | 7 / 11 (p 0.48); 1, 1 | — |
| `R-sc` (another draw of the pieces) | 14.0 %, −0.8 %; 10 / 8 (p 0.82) | +0.0 %; 8 / 10 (p 0.82); 0, 0 | H₂ +2.1 % [−7.7, +12.0]; O₂ −2.1 % [−9.9, +5.3] | — | — |

- **The direction is systematic:** C lowers T in 14 of 18 thresholds, the smooth quantile in 15
  of 18, and the top 10 % of the noise areas in **17 of 18** (8 intervals entirely below 0, none
  above). R's own path perturbations show no direction at all (7/11, 9/9). The bottom 10 % does not
  move with any direction (7 / 11), so this is no scale change of the whole distribution: the large
  noise areas, those T is read from, come out smaller.
- **It is `nTolF5`'s, not `nRobF4`'s:** the robust pass stopped at 1e−4 alone has no direction (T
  8/8, HD 9/9, its mean −0.2 %); adding the least-squares passes' ftol 1e−5 brings the fall (HD
  15/3, top 10 % 17/1). The mechanism is the one the study itself named when it dropped
  `nNoRob,nTolF4` ("H₂'s T ×0.91–0.94, the areas narrowed by the early stop"), at a smaller scale:
  in a noise fit the absent gas's peak grows onto the piece's largest bump, and the last part of
  that growth lowers the cost by little; a relative ftol of 1e−5 of a cost of ~300–400 (291 points
  at χ²ᵣ 2–3) stops it ~0.004 in cost earlier than 1e−6 does, so the largest noise areas stop a
  little short. The study's own screens show it too: `nTolF5` alone, B's O₂ RMS 0.984 [0.952, 0.999]
  (§4.1); with `nRobF4`, B's H₂ RMS 0.997 [0.993, 1.000] (§5); the 95th percentile ratios 0.988 and
  0.990 in B.
- **Where it is large:** 2026.03.03 O₂ (T −10.3 %, of which the HD's −4.6 % [−9.3, −0.0] is the
  shift and the rest the 25th piece's 8.6 % gap), 2026.11.17 O₂ (T −5.6 %, HD −4.1 % [−10.9, −0.1]),
  2026.11.04 H₂ (T −2.0 %, HD −3.8 % [−9.4, −0.4]); the files with a large H₂ peak (2026.11.04, 11.10,
  11.12) all move down (HD −0.3 to −3.8 %), none up. Both gases, both instruments (A and B).
- **In the conservative direction it would not matter; this is the other one.** A lower T detects
  more: R's own noise areas (the free fit's procedure on a blank) exceed C's T in 5.1 % of the pieces
  on average against the nominal 4.8 % (k = 25 of 499), up to 5.8 % (2026.11.04 H₂), 5.4 % in
  2026.03.03 O₂ and 2026.11.17 O₂: the false-alarm rate rises by 6 % of itself on average, by 21 % in
  the worst file. The same argument made the study drop `nNever` ("the free fit of a blank
  keeps its restart: the threshold would fall under what the fits read on blanks"): here the free
  fit keeps ftol 1e−6 while its noise fits stop at 1e−5.
- **The standards** (each its own T, the largest of 19): 42 thresholds, 14 down, 24 up, mean
  +0.3 %: no fall there (the largest of 19 is one piece, and the restart and rebound dominate).

### 2.1 Confirmed on new pieces: the noise fits × m

The plan-size pool is one draw of 499 pieces. `noise-hp.mjs` integrated R and C again with each
chromatogram's noise fits × 8 (2026.03.03) and × 4 (the three files with a large H₂ peak, 2026.11.04,
11.10, 11.12), the pieces drawn in the same order: set 0 is the plan's own (bit-identical to the
stored full runs: 998 of 998 and 2 994 of 2 994 noise areas, for R and for C), sets 1 … m − 1 are
**new, independent draws** of the plan, the same pieces for both engines (R 2 380 s, C 1 678 s of
cpu). `noise-hpcmp.mjs` pairs them set by set:

| file | gas | sets × N | per set, mean ± se: ln(T_C/T_R); sets down | ln(HD_C/HD_R) | pooled, all sets: T** [95 %] | HD** [95 %] | top 10 % move / RMS | set 0 against R's T*, sampling sd: R, C |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 2026.03.03 | H₂ | 8 × 499 | −1.4 % ± 0.6 %; 7 of 8 | −2.1 % ± 1.2 % | −1.5 % [−5.2, −0.1] | −1.7 % [−3.8, −0.4] | −0.023 | +1.36, +1.36 |
| 2026.03.03 | O₂ | 8 × 499 | −1.6 % ± 1.3 %; 5 of 8 | −1.1 % ± 0.8 % | −0.6 % [−2.8, +0.1] | −1.0 % [−2.2, +0.0] | −0.013 | −0.38, **−1.79** |
| 2026.11.04 | H₂ | 4 × 499 | −0.9 % ± 0.5 %; 4 of 4 | −1.4 % ± 1.0 % | −2.2 % [−3.8, +0.8] | −1.0 % [−2.7, +0.3] | −0.015 | −1.09, −1.25 |
| 2026.11.04 | O₂ | 4 × 499 | −0.5 % ± 0.3 %; 3 of 4 | −0.8 % ± 0.6 % | −0.4 % [−3.3, +1.2] | −0.5 % [−2.4, +1.0] | −0.009 | +0.57, +0.39 |
| 2026.11.10 | H₂ | 4 × 499 | −0.8 % ± 0.5 %; 3 of 4 | −2.4 % ± 1.0 % | −2.4 % [−7.4, −0.0] | −2.2 % [−5.0, −0.5] | −0.023 | −1.69, −1.74 |
| 2026.11.10 | O₂ | 4 × 499 | +0.9 % ± 0.5 %; 1 of 4 | −0.2 % ± 0.9 % | −0.0 % [−3.5, +2.0] | −0.6 % [−2.4, +0.9] | +0.011 | −1.29, −1.20 |
| 2026.11.12 | H₂ | 4 × 499 | −0.1 % ± 0.1 %; 3 of 4 | −0.4 % ± 0.4 % | −1.2 % [−3.1, +2.0] | −0.5 % [−1.9, +1.0] | −0.004 | −0.64, −0.68 |
| 2026.11.12 | O₂ | 4 × 499 | −0.8 % ± 0.6 %; 4 of 4 | −1.0 % ± 0.6 % | −3.1 % [−5.7, +0.5] | −1.6 % [−3.6, +0.5] | −0.014 | +1.02, +1.02 |

- **Over the 40 independent sets** (8 thresholds): ln(HD_C/HD_R) **−1.3 % ± 0.3 %** a set, **35 down,
  5 up (sign test p 1.4e−6)**; ln(T_C/T_R) −0.8 % ± 0.3 %, 30 down, 10 up (p 0.002); the top 10 %
  moves down in 7 of 8 thresholds; no pooled interval lies above 0, two below. On pieces no one had
  looked at, the fall is there again, in all four files and both gases (2026.11.10 O₂ alone flat).
- **The false-alarm rate:** in every set, R's own pieces exceed C's T by **+0.3 points** (± 0.04)
  more than they exceed R's T: about 5.1 % instead of 4.8 %, the same as on the plan's pieces (§2).
- **Against R's own high-precision T*** (sets 1 … m − 1, the gate's (d) units, on files the gate's hp
  does not hold): C's plan-size T errs by 1.262 sampling sd in RMS against R's 1.088, mean −0.49
  against −0.27; 2026.03.03 O₂ goes from −0.38 to −1.79 sd. On these files R's draw happens to be
  low, so the fall is no longer read as a gain (§4): it is a loss of precision of 0.17 sampling sd in
  RMS, half the gate's tolerance, on files the gate does not look at.
- **The size:** −1 to −2 % of T on average, up to −3 % pooled in a file; small against T's own
  sampling scatter (11–13 % at 499 pieces), but **one-sided**: averaging over files or runs does not
  remove it, while the sampling scatter averages out. T is a number the user reads; with C it is
  read about 1.3 % low everywhere and the false-alarm rate is about 6 % (of itself) higher.

**Against converged noise fits.** Is R's own tail short too, so that C merely adds to a shortfall
R has? `noise-hp.mjs --ctx` ran R's noise fits with the least-squares passes at ftol = xtol = gtol =
1e−10 (the "tight" reference: each fit run to its minimum) on the plan's pieces of 2026.03.03 and
2026.11.17 (the two worst O₂ falls); `noise-hpcmp.mjs` pairs each run with it, piece by piece:

| file | gas | R against tight: T; HD [95 %]; top 10 % move / RMS | C against tight | `nRobF4,nNoSd` against tight |
|---|---|---|---|---|
| 2026.03.03 | H₂ | −0.0 %; −0.0 % [−0.2, −0.0]; −0.001 | +0.0 %; −0.0 % [−0.2, +0.1]; −0.001 | −0.0 %; +0.0 % [−0.1, +0.1]; −0.001 |
| 2026.03.03 | O₂ | +0.1 %; −0.0 % [−0.1, +0.0]; −0.002 | **−10.2 %; −4.7 % [−9.0, +0.0]; −0.048** | −9.1 %; −1.4 % [−3.7, +0.3]; −0.000 |
| 2026.11.17 | H₂ | −0.9 %; −1.0 % [−4.1, −0.0]; −0.003 | −0.9 %; −0.9 % [−3.6, +0.8]; −0.010 | −0.9 %; −0.8 % [−3.6, +1.1]; −0.008 |
| 2026.11.17 | O₂ | +0.0 %; +0.0 % [−0.1, +0.1]; −0.001 | **−5.6 %; −4.1 % [−10.5, −0.1]; −0.090** | +0.1 %; +0.1 % [−0.0, +0.1]; +0.000 |

R's noise areas are the converged ones to within 0–1 % (its top 10 % short by 0.001–0.003 of the
RMS); C's are 4–5 % short in the two O₂ thresholds (its top 10 % by 0.05 and 0.09 of the RMS), and
the robust pass at 1e−4 alone is not (its 2026.03.03 O₂ T −9.1 % is the 25th piece's 8.6 % gap
crossed by one piece: HD −1.4 %, top 10 % 0.000). **R is at least as close to the converged noise
fits as C everywhere measured, and much closer where C falls**: in the numerical sense too, C is
less precise than R, and the loss is `nTolF5`'s.

**The robust pass at 1e−4 alone** (`nRobF4,nNoSd`, the study's "most faithful"), × 8 on 2026.03.03:
ln(HD/HD_R) −0.2 % ± 0.3 % a set, **8 down, 8 up (p 1.0)**; ln(T/T_R) −0.2 % ± 0.8 %, 10 / 6
(p 0.45); pooled HD** H₂ −0.1 % [−0.9, +0.6], O₂ −0.4 % [−1.1, −0.0]. No fall beyond a possible
−0.4 % in one threshold, against C's −1.3 % ± 0.3 % everywhere.

### 2.2 The decisions near T

The decisions do stay R's, and right as far as the hp can tell, because almost no gas lies where
a 1–2 % fall of T could reach it:

- **On the user's data** (`noise-tshift.mjs`, the plan's pieces): of the run files' 842 decided
  gases, 11 lie within 3 sd of T's sampling scatter, all H₂ (O₂ is always far above its T); the closest margins, in sd of
  T, move from 0.39 to 0.42 (2026.11.12), 0.87 to 0.88 (2026.03.02), 0.77 to 0.76 (2026.11.19): a
  1 % fall of T is ~0.1 sd. None flips (0 of 884, the gate's (d)).
- **Against the high-precision T** (§2.1, all sets pooled): in 2026.03.03 and the three large-H₂
  files, 0 of 382 gas decisions differ from those at R's T**, for R's plan-size T and for C's alike;
  3 gases lie within 2 sd of T** (2026.03.03 H₂: 2; 2026.11.12 H₂: 1).
- **What the decisions cannot show:** a gas whose free area lies in the band 1–3 % under R's T is
  detected by C and not by R; the user's 9 files have none there, a later file may. The reported
  T and U are read by the user in every row, detected or not; their fall is the cost, not a flip.

## 3. Looser tolerances under stress

`noise-stress.mjs` builds the app's noise windows itself (`noiseAreas`: the window as R fitted it
less one gas, plus a piece of the chromatogram's own clean stretches less its mean, `fitPeaks` in the
noise context) on one chromatogram of each of 2026.03.03, 2026.11.04 (a large H₂ peak) and 2026.11.17,
120 pieces each, and adds to each piece, in units of the window's noise: a narrow **glitch** (40 ×,
σ 0.3 s, within ±3 s of the gas's apex: the robust pass's job), two smaller pulses anywhere
(**spike2**, 25 ×), a broad **bump** near the apex (3 ×, σ 1.5 s: what the absent peak locks onto), a
baseline **step** (8 ×, 1 s wide), a **large neighbour** (the other gas × 10 in the background), and
**low SNR** (the piece × 4). R and C fit the same windows; 42 cases (3 files × 2 gases × 7
scenarios), 10 080 fits a candidate.

| scenario | C against R: HD, mean ln ratio; down / up | RMS: mean; intervals below 0, above | top 10 %: down / up | pieces moved > 1 RMS (of 720) | glitch zones masked, R / C | largest single change |
|---|---|---|---|---:|---:|---|
| plain | −0.1 %; 5 / 1 | −0.3 %; 1, 0 | 5 / 1 | 0 | 1 / 1 | 2026.03.03 O₂ RMS −1.8 % |
| glitch | +0.1 %; 1 / 5 | −0.0 %; 1, 0 | 3 / 3 | 0 | **216 / 216** | — |
| spike2 | −1.0 %; 4 / 2 | −1.0 %; 2, 0 | 4 / 2 | 4 | **377 / 378** | 2026.03.03 H₂ RMS −4.1 % [−9.7, −0.2], HD −6.7 % |
| bump | +0.0 %; 1 / 5 | −0.2 %; 0, 0 | 3 / 3 | 0 | 0 / 0 | — |
| step | −0.2 %; 4 / 2 | −0.7 %; 1, 0 | 4 / 2 | 3 | 0 / 0 | 2026.11.17 O₂ RMS −1.1 % [−3.4, −0.1] |
| bigNb | −0.1 %; 3 / 3 | −0.3 %; 0, 0 | 4 / 2 | 2 | 0 / 0 | 2026.11.17 H₂ RMS −2.2 % |
| lowSNR | **−1.8 %**; 4 / 2 | −0.7 %; 2, 0 | 4 / 2 | 1 | 0 / 0 | 2026.11.17 O₂ HD −4.5 %, T −16.6 % [−29.7, +0.5]; 2026.03.03 H₂ HD −3.8 %, T −10.7 % |

- **Nothing breaks:** the early-stopped robust pass masks the same glitches as R's (216 of 216, 377
  of 378 fits with a masked zone), and no scenario moves more than 4 of 720 pieces by more than their
  RMS. The robust pass at 1e−4 (`nRobF4`) is sound under glitches, steps and a large neighbour.
- **The same fall, a little amplified:** over the 42 cases the RMS narrows (mean −0.0 to −1.0 % in
  every scenario; 7 intervals below 0, none above), the top 10 % moves down in 27, up in 15; low SNR
  is where it is largest (HD −1.8 % in mean). 120 pieces a case give little power each; the
  direction is the real data's (§2). The two largest single changes at low SNR (T −11 % and −17 %)
  come from one or two pieces of a short tail, and the second is the robust pass's (below).
- **The gain under stress:** C keeps ~×0.5–0.6 of R's evaluations a fit in every scenario, but
  for the large-H₂ file's O₂ (2026.11.04), ×0.90–0.98 (205 → 194 evaluations a fit, plain; ×0.72
  at low SNR): the gain is smallest where the noise fits are longest.

**`nRobF4,nNoSd` under the same stress** (the same windows): HD by scenario −0.7 to +0.1 % in mean
(lowSNR −0.7 %, spike2 −0.3 %, the rest ±0.1 %), RMS intervals 5 below 0 and 2 above, the top 10 %
20 down and 19 up, 7 of 5 040 pieces moved by more than their RMS, the same glitches masked (216 /
216, 377 / 378). No direction. The largest single change, 2026.11.17 O₂ at low SNR (HD −4.7 %, T
−16.7 %), is the same as C's there: it comes from the robust pass and from one or two pieces of a
short tail, not from `nTolF5`; C's systematic part is the rest (RMS 7 / 0, top 10 % 27 / 15).

## 4. The gate as it applies to a noise-fit candidate

The full gate passes C on every criterion (§1). Of its six, **(a), (b) and (e) cannot see a
noise-fit candidate at all** (its free fits and refits are R's, so they are R's to the bit by
construction), and (c) k sees the noise areas only through flipped decisions. What is left is (d)
and (f). `noise-gatepower.mjs` asks what the gate says of a candidate whose noise areas are R's own
× (1 + b), its T and U R's × (1 + b) exactly, everything else R's: a pure bias of T, of known size.

**(d) T and U against R's hp** (the gate's own statistic, written again; R's numbers reproduce the
gate's: T RMS 1.295, mean +0.766, tolerances +0.50, +0.58; U 0.986, +0.505, +0.15, +0.41):

| bias b of T | on every threshold (14) | on the run files' (6) | on one hp file's (2) |
|---:|---|---|---|
| −30 % | FAIL | FAIL | FAIL |
| −20 % | FAIL | FAIL | FAIL |
| −10 % | **PASS** (T RMS 1.057, mean +0.12; U RMS 1.124) | FAIL (U RMS 1.222) | **PASS** (each of the three) |
| −5 % | **PASS** (T RMS 1.114: "better" than R's 1.295) | **PASS** | **PASS** |
| +5 % | FAIL | FAIL | PASS |
| +10 % | FAIL | FAIL | FAIL |

- **Coverage:** the hp holds 3 run files (2026.03.02, 2026.11.17, 2026.11.19) and 4 standards. A
  bias in any other file, **2026.03.03 and the three files with a large H₂ peak included**, is not
  seen by (d) at all: those are exactly the files where C's fall is largest (§2).
- **Asymmetry:** R's own draw of pieces sits +0.77 sampling sd above the hp, so a candidate that
  lowers T moves its mean *towards* 0 and its RMS *down*: (d) reads a fall of T as a gain. A −5 %
  bias everywhere improves both T statistics; a −10 % bias everywhere passes; only U's tight RMS
  tolerance (+0.15) catches −10 % on the run files. Upwards, +5 % on every threshold fails. C's own
  T mean, 0.720 against R's 0.766, is this effect, not a gain.
- **Units:** a standard's own T (the largest of 19) has a sampling sd of 93 % of T, a run file's 9.7 %;
  8 of the 14 thresholds are standards, which dilute any run-file effect.

**(d) decisions:** a changed decision is "explained" when the free area is within 3 sd of T's
sampling scatter of both thresholds, about ±30 % of T in the run files. Every decision a bias of T
flips, up to −30 % (4 flips), is therefore explained: the criterion has no power against a bias.

**(f) synthetic false detections** (64 blanks a gas): the blanks a bias makes detected, and the
gate's one-sided sign test on them: −5 %: H₂ 4 → 5 (p 0.5), O₂ 1 → 1; −10 %: 4 → 6 (p 0.25), 1 → 1;
−20 %: 4 → 6, 1 → 4 (p 0.125); **−30 %: 4 → 7 (p 0.125), 1 → 5 (p 0.063): still PASS.** To see a
one-point rise of the false-alarm rate (5 % → 6 %) the sign test needs about 5 discordant blanks,
some 500 blanks a gas; 64 see only a rise of 8 points or more.

**Proposed checks for a noise-fit candidate** (in this file, the gate unchanged):

1. **The paired tail test** (`noise-tshift.mjs`, on the full runs, every run file): the candidate's
   top 10 % move (pieces of both runs' mean) and HD ratio, sign tests over the 18 thresholds, two-
   sided p ≥ 0.05; and the pooled mean ln(HD ratio) by gas within R's nulls' largest |mean| (0.4 %).
   C fails it (HD 15/3, p 0.008; top 10 % 17/1, p 1.4e−4; O₂ −1.5 %); `nRobF4,nNoSd` passes (HD
   9/9; top 10 % 13/5, p 0.096; H₂ −0.4 %, at the limit, O₂ +0.0 %).
2. **The false-alarm rate:** the share of R's noise areas above the candidate's T, mean over the run
   files' thresholds ≤ R's own (4.8 %) + the nulls' largest excess. C: 5.1 % (to 5.8 %).
3. **The hp on every run file, and the candidate's own × m:** at least × 4 for all 9 run files, and
   the candidate's T** against R's T** on the same pieces (paired; §2.1), not only its plan-size T
   against R's hp.
4. **(d) T and U, paired and signed:** the candidate's error less R's error on each threshold (the
   same draw), its mean within the nulls' (`R-n7`, `R-nM`: the same pieces) largest |mean|, two-sided,
   instead of |mean| and RMS against R's (which reward a fall from R's high draw).
5. **(f) with power:** ≥ 500 blanks a gas, or the false-alarm rate of check 2 in its place.
6. **A convergence reference:** the noise fits at a tight tolerance (§2.1) on a few files; a
   candidate's tail no further from it than R's.

## 5. Anything else

- **ftol is relative to the cost, so the fall scales with the window's misfit, not with its noise.**
  The least-squares pass stops when a step lowers the cost by less than ftol × the cost; the absent
  peak's last growth lowers it by an amount fixed in units of the noise. Where the window's χ²ᵣ is
  high the pass stops earlier in those units. The two files with the highest free-fit χ²ᵣ (median
  3.33, 2026.11.17; 3.14, 2026.03.03) are the two with the largest O₂ fall (HD −4.1 %, −4.6 %); over
  the 9 files the rank correlation of O₂'s fall with χ²ᵣ is 0.65 (9 points: suggestive). A user
  file worse fitted than these (a drifting baseline, a method whose model fits less well) would fall
  further; nothing in the user's data bounds it.
- **Other methods:** the plan puts `noiseFit: { robustFtol: 1e-4, ftol: 1e-5 }` into
  `DEFAULT_METHOD.fit`, so every window of every method takes it. Only the user's one window (H₂, O₂,
  S310, the step) has been measured; a method with more gases or windows, or another detector's
  noise, is not covered by any check here or in the study.
- **The refits:** which gases are refitted depends on the noise areas (A < 10 × their RMS), so a
  noise-fit candidate changes the refit set: C drops one refit (2026.03.02 #23) and adds one
  (HG #9), both for an O₂ detected far above T, so nothing reported changes (0 of 884 decided areas
  differ); a gas near 10 × RMS and not detected would be shown from another fit.
- **Composition with the other layers:** a faster solver or another start changes the noise fits'
  path, and ftol's stopping point with it; since the gate cannot see a fall of 5–10 % (§4), the
  paired tail test (§4, check 1) must be run again on the composed engine, not only the gate.
- **The standards** (each its own T, the largest of 19, a sampling sd of ~90 % of T): no fall (§2);
  a candidate's effect there is below anything measurable with 19 pieces.
- **`nNoSd`** only skips the sd of the noise fits' areas, which nothing reads: the same doubles
  (the study: 22 of 22 quick results bit for bit). No risk.

## 6. Recommendation

- **Do not put `nRobF4,nTolF5,nNoSd` into `tcd-8` as it stands.** It is as fast as claimed
  (×0.684 of R reproduced) and passes the gate as claimed, but it is **not at least as precise as
  R**: its least-squares passes stopped at ftol 1e−5 lower the upper tail of the noise areas, and
  with it T and U, systematically (HD −1.3 % ± 0.3 % on 40 independent draws, 35 down and 5 up;
  −4 to −5 % in 2026.03.03 O₂ and 2026.11.17 O₂, against converged fits that R matches to 0–1 %),
  so that R's own noise areas exceed its T 5.1 % of the time instead of 4.8 % (to 5.8 % in a file).
  Under the user's rule (every variant kept must be at least as precise as R) it is dropped, as the
  study dropped `nNever` and `nNoRob,nTolF4` for the same kind of fall.
- **Keep `nRobF4,nNoSd`** (the robust pass stopped at 1e−4, the least-squares passes at R's 1e−6, no
  sd): no direction on the user's data (T 8 / 8, HD 9 / 9, top 10 % 13 / 5, p 0.096), none on 8 new
  draws of 2026.03.03 (HD 8 / 8), the converged fits' tail where R has it, the same glitch masking
  under stress (§3: no direction, 7 of 5 040 pieces moved by > 1 RMS); ×0.754 of R's cpu out of
  sample (×0.748 for the whole set, against C's ×0.666). It is the study's own runner-up and the
  gate passes it (the study's full run). Keep `nNoSd` in any case (the same doubles).
- **If `nTolF5`'s extra gain is wanted** (0.08–0.09 of R's time), the threshold must be read with
  the free fit's own procedure: both the free fit and the noise fits at 1e−5, or neither. That is a
  change of the free fits, for the gate's (a), (b) and (e), and the tail tests of §4 against R.
- **Before any noise-fit candidate, and the composed `tcd-8`, is accepted:** checks 1–3 of §4 (the
  paired tail test on every run file, the false-alarm rate, the hp on every run file with the
  candidate's own × m), at least; the gate alone cannot see a fall of T of 5–10 %, nor any bias in
  the files outside its hp.

## 7. Scripts

Every script that reads the user's data takes its folder as an argument, writes only to the
scratchpad, and prints aggregates, counts, timings and file names only. From `scripts/`, with `D` the
data folder, `G` gc-fast's runs (`…/scratchpad/gcfast`), `O` this review's scratch folder,
`EN=../../gc-fast-noise/scripts/engine.mjs`, `R` gc-fast's R spec, `C=$R,nRobF4,nTolF5,nNoSd`:

| script | what it does |
|---|---|
| `noise-lib.mjs` | the shared pieces: a file's pooled noise areas by chromatogram, T, U, the Harrell–Davis quantile (weights cached by N), a two-sided sign test, gzipped v8 files |
| `noise-same.mjs` | two gc-fast runs compared bit for bit (free fits, noise areas, refits, decided gases; or a twin part's free windows) |
| `noise-tshift.mjs` | §2: the run files' T, U and HD, the candidate's and R's nulls' over R's, paired, with the bootstrap's intervals; the tails' moves; R's pieces above each T; the gases near T |
| `noise-hp.mjs` | the noise fits × m of some run files (R, a candidate, or a tighter tolerance with `--ctx`), on gc-fast's pool |
| `noise-hpcmp.mjs` | §2.1: two such runs on the same pieces (or gc-fast's R hp part): per set, pooled, against R's T*, the decisions |
| `noise-stress.mjs` | §3: the app's noise fits on stressed pieces (glitches, a bump, a step, a large neighbour, low SNR), R and a candidate paired |
| `noise-gatepower.mjs` | §4: what gc-fast's gate says of a pure bias of T (its (d) T and U statistic written again, (d) decisions, (f)) |
| `noise-bench.mjs` | §1: v626, R, R′ and candidates interleaved on chromatograms outside the quick subset, the whole set's weights, the fairness checks |

```sh
node ../../gc-fast/scripts/ref.mjs $D $G --tag=V-noise-f4f5 --engine=$EN --spec=$C --workers=1
node ../../gc-fast/scripts/gate.mjs $D $G --cand=V-noise-f4f5 --list --calib
node noise-same.mjs $G V-noise-f4f5 N-nRobF4+nTolF5+nNoSd [--part=twin-nudge]
node noise-tshift.mjs $D $G --cand=N-nRobF4+nTolF5+nNoSd      # also --cand=N-nRobF4+nNoSd, N-nNoRob+nTolF5+nBound+nNoSd
node noise-gatepower.mjs $D $G
node noise-hp.mjs $D $G $O --name=hpR-0303 --files='^2026\.03\.03' --mult=8      # and --engine=$EN --spec=$C: hpC-0303; $R,nRobF4,nNoSd: hpF4-0303
node noise-hp.mjs $D $G $O --name=hpR-pt --files='^2026\.11\.(04|10|12)' --mult=4    # and C: hpC-pt
node noise-hp.mjs $D $G $O --name=hpT-0303 --files='^2026\.03\.03' --mult=1 --ctx='{"tol":{"ftol":1e-10,"xtol":1e-10,"gtol":1e-10}}'   # hpT-1117 the same
node noise-hpcmp.mjs $D $G $O --pairs=hpR-0303:hpC-0303,hpR-pt:hpC-pt --cand=V-noise-f4f5
node noise-hpcmp.mjs $D $G $O --pairs=hpR-0303:hpF4-0303 --cand=N-nRobF4+nNoSd
node noise-hpcmp.mjs $D $G $O --pairs=hpT-0303:full=R,hpT-1117:full=R,hpT-0303:full=V-noise-f4f5,hpT-1117:full=V-noise-f4f5,hpT-0303:full=N-nRobF4+nNoSd,hpT-1117:full=N-nRobF4+nNoSd
node noise-stress.mjs $D $G --cand="$EN::$C" --n=120                                # and $EN::$R,nRobF4,nNoSd
node ../../gc-fast/scripts/bench.mjs $D $G --quick --cands="$EN::$C" --rounds=5 --fits=0
node noise-bench.mjs $D $G --cands="$EN::$C;$EN::$R,nRobF4,nNoSd" --at=0.375,0.875 --rounds=5
```


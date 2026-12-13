# GC fit: does the peak's shape change with its area? And a pulse with two slopes

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626 (`tcd-7`),
with the harness of [README.md](README.md). The data are the user's 9 run files (420 chromatograms)
and `CALS_filtrato` (21 standards). Only aggregates, counts, timings and file names are quoted.

This follows [pulse.md](pulse.md), whose shapes (the sawtooth, the sloped plug) fit the runs but not
the largest standards. Two questions from the user:
- **does the shape change with the area?** If it does, a fixed shape biases the large standards, and
  through the calibration every run (§1–§4);
- **a pulse with two slopes**, aimed at the large standards (§5).

Each finding is tagged **[general]** (the mechanism, the functional form: they hold for any
instrument) or **[this instrument]** (the numbers: the areas, widths and constants of this column,
flow, loop and detector).

**In short:**

- **[this instrument] The shape does not change with the area in any way that matters.** O₂ across
  the standards (1 400 to 96 500, 70×): FWHM +0.3 %, area/height constant, the asymmetry R10/L10 +5 %,
  the apex fixed. H₂ within the November runs (to 23 000): only its apex comes earlier, −0.3 s per
  10 000 of area (Langmuir-like retention), which the free μ takes. No detector nonlinearity, no
  injection effect (§1).
- **[general] The large standards' misfit is a matter of signal, not of load:** at 10 000 times the
  noise, a shape error of a thousandth of the height shows. It is not the top of a trend (§2–§3). No
  load-dependent model (HVL, shape parameters as functions of the area) is needed (§5.3).
- **[this instrument] The run files are two instruments** (A, March, split 2:1; B, November, 1:1, the
  standards' method): the same column flow (retention moved ≤ 0.33 s), peaks ×1.18–1.27 wider in B, and
  the injection's ×1.5 in the first tail τ1 (×1.3–1.7; S310, which bypasses the injector, ×0.9–1.1).
  **[general]** The injection acts as a mixing volume; one set of priors and limits fits both (§6).
- **The two-slope pulse:** rising from 0 (`p2a`) it is the sawtooth with a dead parameter; a ramp and a
  plateau (`p2b`) leans the wrong way. **Only with the front's height free (`p2c`) does it fit the
  large standards** (H₂ χ²ᵣ 2.55–2.94, O₂ 3.07–3.33, today's 2.17–4.53, the sawtooth's 5.3–22), and it
  fits the runs best (2.48). But its heights are dead where the signal is too small to shape the pulse,
  and it has 152 chromatograms with competing minima, 43 fragile runs (14 ≥ 1 sd) and ×1.9 the
  evaluations. It needs the S310 rebound. Holding its end at 0 (`p2d`) removes the dead direction but
  loses the large O₂ standards (§5.1).
- **Where its pulse is determined (H₂), it is a jump and a decay,** what a mixing volume gives. **The
  truncated exponential pulse** (that shape, 29 parameters) fits the runs best for its size (2.60). Its
  cut breaks the decay's symmetry with τ1 only within about two decays (B's H₂), so it is the most
  multi-minimal shape tested (190), and it does not fit the large standards (§5.1).
- **In the full pipeline `p2c` fixes the H₂ line and breaks the O₂ line** (Δslope 0.61 and 1.50 SE,
  the sawtooth's 2.27 and 0.23), through two refits of the largest O₂ standards landing in other
  minima. Its thresholds inflate (O₂ ×1.12), it moves k by 8 sd and costs ×4 the cpu (§5.2).
- **Recommended: the sawtooth stays** (pulse.md §8). If the large standards matter, `p2d` is the shape
  to measure next: it fits the H₂ standards with near the sawtooth's identifiability (§7). No
  recommendation adds an instrument-specific number. Those left (σ's prior, the window, the peaks' and
  the step's times, the widths, the step's height, the GC table's thresholds) each come from a new
  instrument's own standards, blanks or method (§7).

## 1. The shape against the area, model-free (`scripts/load.mjs`)

Each H₂ and O₂ peak isolated from today's free fit: the window's points less its baseline, its step
and the other peaks (this peak's own model is not used). From the points alone: the apex (a
parabola through the three highest points), the half-widths from the apex to the crossings of 50,
10 and 5 % of its height on each side (L50 … R05), FWHM, the asymmetry R10/L10, the area over the
height, and the moments over apex − 8σ̂ … apex + 15σ̂ (σ̂ = the half-width at half height / 1.177).
The peaks with area ≥ 10 sd.

### 1.1 Where the runs sit against the standards [this instrument]

| gas | runs' areas: min [10 %, median, 90 %] max | standards' areas |
|---|---:|---:|
| H₂ | 13 [47, 564, 20 196] 22 978 | 33 722–33 974 (the 3 H₂ standards) |
| O₂ | 26 [111, 193, 385] 2 273 | 1 412–98 194 (the 18 O₂ standards: 1 400, 4 600, 9 400, 19 100, 48 200, 96 500, three each); 54–204 (the H₂ standards' O₂) |

- **H₂:** four of the nine run files (the Pt-loaded series of 2026.11) reach 5 000–23 000, two thirds
  of the H₂ standards' area; the runs and the standards overlap in load.
- **O₂:** the runs sit 4–500 times below the O₂ standards; only the smallest standards (1 400) reach
  the top of the runs' range. The O₂ line is extrapolated down to the runs.

### 1.2 The run files differ more than the loads do [this instrument]

By level (a run file's peaks; the standards of one concentration), medians:

| gas | level | n | area | FWHM (s) | L50 | R50 | L10 | R10 | L05 | R05 | R10/L10 | area/height (s) | χ²ᵣ (today's fit) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| H₂ | 2026.11.17 (0 mg) | 48 | 41 | 1.977 | 0.916 | 1.004 | 1.668 | 2.205 | 1.770 | 2.511 | 1.25 | 2.246 | 3.31 |
| H₂ | 2026.03.03 | 37 | 63 | 1.555 | 0.703 | 0.818 | 1.328 | 1.656 | 1.530 | 1.863 | 1.10 | 1.744 | 3.13 |
| H₂ | HG 15mg | 49 | 103 | 1.599 | 0.754 | 0.830 | 1.366 | 1.647 | 1.618 | 2.048 | 1.22 | 1.803 | 2.80 |
| H₂ | 2026.11.19 | 42 | 260 | 2.025 | 0.917 | 1.122 | 1.615 | 2.405 | 1.828 | 2.886 | 1.48 | 2.304 | 2.68 |
| H₂ | 2026.03.02 | 23 | 515 | 1.581 | 0.751 | 0.836 | 1.343 | 1.672 | 1.519 | 2.023 | 1.25 | 1.760 | 2.63 |
| H₂ | 2026.11.16 | 48 | 4 591 | 2.020 | 0.926 | 1.095 | 1.616 | 2.345 | 1.820 | 2.980 | 1.45 | 2.303 | 2.29 |
| H₂ | 2026.11.12 | 46 | 17 266 | 2.018 | 0.927 | 1.092 | 1.622 | 2.342 | 1.827 | 2.976 | 1.44 | 2.302 | 2.31 |
| H₂ | 2026.11.04 | 46 | 18 929 | 2.007 | 0.923 | 1.084 | 1.612 | 2.317 | 1.818 | 2.935 | 1.44 | 2.284 | 2.42 |
| H₂ | 2026.11.10 | 48 | 19 117 | 2.011 | 0.924 | 1.087 | 1.619 | 2.329 | 1.826 | 2.959 | 1.44 | 2.293 | 2.39 |
| H₂ | standards | 3 | 33 773 | 1.767 | 0.819 | 0.948 | 1.464 | 2.074 | 1.661 | 2.637 | 1.41 | 2.031 | 2.51 |
| O₂ | HG 15mg | 52 | 113 | 1.257 | 0.602 | 0.641 | 1.093 | 1.353 | 1.230 | 1.629 | 1.25 | 1.344 | 2.83 |
| O₂ | 2026.03.03 | 42 | 114 | 1.251 | 0.597 | 0.651 | 1.076 | 1.329 | 1.224 | 1.625 | 1.28 | 1.320 | 3.14 |
| O₂ | 2026.03.02 | 25 | 158 | 1.237 | 0.593 | 0.643 | 1.074 | 1.362 | 1.224 | 1.621 | 1.25 | 1.341 | 2.70 |
| O₂ | 2026.11.19 | 48 | 178 | 1.471 | 0.685 | 0.770 | 1.223 | 1.604 | 1.375 | 1.913 | 1.32 | 1.574 | 2.79 |
| O₂ | 2026.11.12 | 50 | 190 | 1.469 | 0.690 | 0.788 | 1.252 | 1.735 | 1.421 | 2.144 | 1.41 | 1.652 | 2.36 |
| O₂ | 2026.11.04 | 48 | 193 | 1.479 | 0.698 | 0.784 | 1.261 | 1.741 | 1.431 | 2.156 | 1.36 | 1.639 | 2.42 |
| O₂ | 2026.11.17 | 50 | 210 | 1.460 | 0.684 | 0.769 | 1.226 | 1.571 | 1.405 | 1.895 | 1.28 | 1.577 | 3.35 |
| O₂ | 2026.11.10 | 50 | 267 | 1.480 | 0.699 | 0.785 | 1.281 | 1.720 | 1.457 | 2.087 | 1.36 | 1.660 | 2.40 |
| O₂ | 2026.11.16 | 54 | 361 | 1.458 | 0.688 | 0.771 | 1.224 | 1.631 | 1.377 | 2.013 | 1.34 | 1.605 | 2.38 |
| O₂ | standards | 3 | 1 415 | 1.467 | 0.684 | 0.778 | 1.234 | 1.674 | 1.402 | 2.071 | 1.36 | 1.626 | 2.76 |
| O₂ | standards | 3 | 4 559 | 1.463 | 0.690 | 0.774 | 1.224 | 1.692 | 1.397 | 2.146 | 1.38 | 1.648 | 3.16 |
| O₂ | standards | 3 | 9 367 | 1.469 | 0.690 | 0.777 | 1.224 | 1.687 | 1.389 | 2.133 | 1.38 | 1.648 | 2.61 |
| O₂ | standards | 3 | 19 060 | 1.467 | 0.689 | 0.778 | 1.218 | 1.689 | 1.387 | 2.143 | 1.39 | 1.648 | 2.96 |
| O₂ | standards | 3 | 48 238 | 1.469 | 0.687 | 0.782 | 1.213 | 1.701 | 1.376 | 2.155 | 1.40 | 1.648 | 2.47 |
| O₂ | standards | 3 | 96 490 | 1.471 | 0.682 | 0.790 | 1.203 | 1.715 | 1.360 | 2.175 | 1.43 | 1.650 | 3.55 |

(Half-widths in seconds. The H₂ standards' O₂, 54–204 in area, is too small to describe well and is
left out here. The moments are not shown: the baseline and the neighbours spoil them, the skewness
swinging from −8 to +13 between levels; the half-widths do not suffer from it.)

- **The shape follows the run file, not the area.** H₂'s FWHM is 1.56–1.60 s in the 2026.03 and HG
  files and 1.98–2.03 s in the 2026.11 files; O₂'s 1.24–1.26 s against 1.46–1.48 s. Within the
  2026.11 files H₂ spans 41 to 19 100 in area at FWHM 1.98–2.03 s. The two groups were run on
  different days (the 2026.11 files at 1 sccm); their conditions differ, and each file is fitted on
  its own, so this costs nothing.
- The CALS standards' O₂ (FWHM 1.463–1.471 s) is shaped as the 2026.11 runs'.

### 1.3 The load trends within one set of conditions

**O₂ across the standards' levels** (one file, 55 to 96 500), a weighted line over the levels and a
threshold model (flat to A0, then linear) against it:

| descriptor | slope per 10 000 of area [95 % CI] | significant | change 1 415 → 96 490 | threshold model: ΔAIC (< −2: a threshold) |
|---|---:|---|---:|---:|
| apex | −0.015 s [−0.031, +0.001] | no | (±0.2 s between groups) | −0.1 |
| FWHM | +0.0005 s [+0.0002, +0.0009] | yes | +0.3 % | +2.0 |
| L50 | −0.0008 s [−0.0011, −0.0004] | yes | −0.3 % | +1.9 |
| R50 | +0.0015 s [+0.0011, +0.0019] | yes | +1.5 % | +1.5 |
| L10 | −0.0021 s [−0.0030, −0.0012] | yes | −2.5 % | +2.0 |
| R10 | +0.0033 s [+0.0027, +0.0038] | yes | +2.4 % | +2.0 |
| L05 | −0.0035 s [−0.0048, −0.0023] | yes | −3.0 % | +2.0 |
| R05 | +0.0043 s [+0.0031, +0.0054] | yes | +5.0 % | +2.0 |
| R10/L10 | +0.0052 [+0.0038, +0.0065] | yes | +5.1 % | +2.0 |
| area/height | +0.0006 s [−0.0005, +0.0018] | no | +1.5 % | +2.0 |

**H₂ within each run file** (one set of conditions; H₂ grows over a run as it is produced): the
slope of each descriptor against the area through a file's injections, and Spearman ρ with the area
and with the run order:

| run file (H₂'s area range) | apex against the area: s per 10 000 (t) | against the run order: s an injection (t) |
|---|---:|---:|
| 2026.11.04 (7–22 139) | −0.31 (−4.5) | −0.004 (−1.2) |
| 2026.11.10 (1–22 978) | −0.39 (−9.1) | −0.005 (−1.7) |
| 2026.11.12 (1–22 160) | −0.30 (−6.2) | −0.011 (−4.0) |
| 2026.11.16 (−5–5 073) | −1.94 (−6.3) | −0.009 (−2.3) |

(The apex here is today's fitted centre μ; the model-free apex agrees: its ρ with the area is −0.37
in median over the 9 files, with the run order +0.16.) Over the 9 files, H₂'s half-widths and FWHM
have ρ with the area of −0.16 to +0.21 in median, its area/height +0.08.

- **[this instrument] O₂'s shape barely changes over 1 400–96 500:** FWHM +0.3 %, area/height
  constant (+1.5 %, not significant), the front at 5 % 3 % shorter and the rear at 5 % 5 % longer,
  R10/L10 from 1.36 to 1.43. No threshold: a line from 0 fits as well. The apex does not move with
  the load (its levels scatter by ±0.2 s between the standards' injection groups).
- **[this instrument] H₂'s apex comes earlier with the load,** −0.30 to −0.39 s per 10 000 of area in
  the three files reaching 22 000 (t −4.5 to −9.1), and it follows the area, not the run order (ρ
  −0.37 against +0.16). H₂'s widths do not change (|ρ| ≤ 0.2 for every half-width).

### 1.4 Which mechanism [general, with this instrument's evidence]

| mechanism | its signature | the data |
|---|---|---|
| Langmuir overload on the sieve | the apex earlier with load, the front sharper, a common diffuse rear | H₂: the apex earlier, nothing else; O₂: a slightly sharper front and a slightly longer rear, no apex shift, no common rear (the rear moves later) |
| anti-Langmuir | the mirror image | no |
| TCD nonlinearity | the top compressed: area/height grows, symmetric, no shift | no: area/height constant within 1.5 % over 70× the load |
| the injection, the loop | a width growing with the amount | no: FWHM constant within 0.3 % |

- **The only clear load effect is Langmuir-like retention for H₂** (the apex earlier as the partial
  pressure rises). It is a shift, and every fit takes μ free, so it costs nothing. **[general]**
- **O₂ shows a weak skew growth** at loads the runs never reach (R10/L10 +5 % over 1 400–96 500),
  the first sign of overload, too weak to move the apex or the width.
- **No detector nonlinearity, no injection effect** in the measured range.

## 2. The fitted shapes against the area

The free fits' shape parameters against the area: Spearman ρ across the 18 O₂ standards (O₂ 1 400 to
96 500) and within the run files (median over the files), and the values at the O₂ standards' six
levels:

| model | parameter | ρ, O₂ standards | ρ, runs (H₂, O₂) | O₂: runs' median; the standards' levels 1 415 … 96 490 |
|---|---|---:|---:|---|
| today's | σ (s) | −0.18 | 0.14, −0.06 | 0.497; 0.511, 0.515, 0.472, 0.475, 0.479, 0.472 |
| today's | dm (the second Gaussian's place) | 0.78 | −0.10, −0.09 | 0; 0, 0, 0.85, 0.88, 0.94, 1.06 |
| today's | fc | −0.08 | 0.23, −0.03 | 0; 0, 0, 0.46, 0.39, 0.30, 0.26 |
| today's | τ1/σ | −0.75 | 0.08, 0.17 | 0.80; 0.90, 0.86, 0.88, 0.80, 0.73, 0.74 |
| today's | w2 | 0.87 | 0.21, 0.21 | 0.061; 0.090, 0.173, 0.147, 0.195, 0.245, 0.254 |
| today's | χ²ᵣ | −0.07 | −0.11, 0.09 | 2.69; 2.76, 3.16, 2.61, 2.96, 2.47, 3.55 |
| sawtooth | σ (s) | 0.50 | 0.36, 0.06 | 0.365; 0.427, 0.417, 0.436, 0.436, 0.443, 0.438 |
| sawtooth | W/σ | −0.54 | −0.18, −0.13 | 4.40; 3.03, 3.46, 3.07, 3.08, 2.86, 2.77 |
| sawtooth | ρ (the apex's place) | **−0.91** | −0.30, 0.18 | 0.52; 0.58, 0.54, 0.46, 0.40, 0.33, 0.22 |
| sawtooth | τ1/σ | −0.56 | 0.10, 0.16 | 1.12; 1.13, 1.12, 0.89, 0.87, 0.87, 0.93 |
| sawtooth | w2 | 0.69 | 0.23, 0.18 | 0.064; 0.088, 0.081, 0.182, 0.199, 0.210, 0.184 |
| sawtooth | χ²ᵣ | 0.45 | −0.13, 0.06 | 2.73; 2.75, 3.88, 2.60, 3.17, 3.66, **20.7** |

- **The fitted parameters move with the load far more than the shape does.** The sawtooth's apex
  goes from 58 % to 22 % of its width over the standards (ρ −0.91), today's model grows a second
  Gaussian and a second tail (w2 0.09 → 0.25, ρ 0.87); the model-free asymmetry moves by 5 % only
  (§1.3). At a load 500 times the runs', the signal is 500 times the noise's, and a model re-draws a
  slightly more skewed peak with parameters that are strongly correlated with one another: the
  parameters magnify a small change.
- **In the runs nothing moves with the load** (|ρ| ≤ 0.36, mostly ≤ 0.2): the runs span too little
  load, and the noise is relatively larger.
- **The priors' sd ×0.5 or ×2** (`ps05`, `ps2`, every shape prior of `forma_universale.py`'s set at
  once, the sawtooth): the apex's trend over the standards stays (ρ −0.89, −0.91), and so does the
  large standards' misfit (H₂ 5.3–6.1, O₂ 16–22). What moves is the runs' small areas against today's:
  H₂ below 100 −0.30 to −0.82 %, O₂ at 100–1 000 −0.07 to −0.59 %, where the noise leaves the shape to
  the priors. Two of the three largest O₂ standards also jump to other minima (+1.1 to +1.6 %).
  **[general]** The load findings do not depend on the priors; the small peaks' areas do, by a
  fraction of a percent.

## 3. Why the large standards misfit, then

- **The misfit is not the top of a continuous trend.** The sawtooth's χ²ᵣ is 2.6–3.9 up to 48 000 and
  20.7 at 96 500; today's is 2.5–3.2 up to 48 000 and 3.55 at 96 500. Both rise at the top, the
  sawtooth's ten times as far.
- **[general] It is a matter of signal, not of load:** χ²ᵣ is in units of the noise, and at 96 500
  the peak is about 10 000 times the noise. A shape error of a thousandth of the height, invisible at
  the runs' 200, is then many times the noise. Every fixed-form model meets its limit somewhere in
  S/N; what decides is whether the form has the freedom the top needs. The large standards' tops are
  slightly more skewed (§1.3), and the sawtooth's single apex cannot draw a front that is steep at
  first and then gentle (§5).
- **[this instrument]** For H₂ the three standards (33 800) and the four B files' largest runs (to
  23 000) overlap in load, yet the sawtooth fits the runs above 10 000 (χ²ᵣ 2.54 in median against
  today's 2.39, 126 runs) and misfits the standards (5.3–6.1 against 2.2–2.8). The standards' H₂ is
  also narrower than the B runs' (FWHM 1.77 s against 1.98–2.03 s, §6): the standards' H₂ is not
  shaped quite as the runs' H₂ at a comparable load.

## 4. The impact on the lines and on k

Each model's free-fit area against today's, by area bin (median, in %), runs and standards apart:

| model | gas | runs: 0–100 | 100–1 000 | 1 000–10 000 | 10 000–30 000 | standards: 1 000–10 000 | 10 000–30 000 | ≥ 30 000 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| sawtooth | H₂ | −0.72 % [106] | −0.27 % [98] | −0.03 % [57] | −0.02 % [126] | — | — | +0.17 % [3] |
| sawtooth | O₂ | −0.69 % [10] | −0.44 % [405] | −0.04 % [4] | — | −0.04 % [9] | −0.02 % [3] | +0.05 % [6] |
| two slopes `p2a` | H₂ | −0.85 % | −0.28 % | −0.03 % | −0.02 % | — | — | +0.17 % |
| two slopes `p2a` | O₂ | −0.62 % | −0.34 % | −0.03 % | — | −0.17 % | −0.03 % | +0.06 % |
| two slopes `p2b` | H₂ | −0.39 % | −0.04 % | **+0.62 %** | **+0.67 %** | — | — | +0.36 % |
| two slopes `p2b` | O₂ | −0.73 % | −0.07 % | −0.02 % | — | −0.05 % | +0.15 % | +0.22 % |
| two slopes `p2c` (+ rebound) | H₂ | −0.87 % | −0.25 % | −0.12 % | −0.14 % | — | — | −0.04 % |
| two slopes `p2c` (+ rebound) | O₂ | −0.51 % | −0.31 % | −0.04 % | — | −0.04 % | +0.01 % | −0.04 % |
| truncated exponential `pte` | H₂ | −0.50 % | −0.16 % | −0.07 % | −0.05 % | — | — | +0.07 % |
| truncated exponential `pte` | O₂ | −0.46 % | −0.32 % | 0.00 % | — | +0.03 % | +0.18 % | +0.21 % |

- **The large standards are off by +0.05 % (O₂, ≥ 30 000) and +0.17 % (H₂)** against today's flexible
  model. Through the `CALS_filtrato` lines (plug.md §5, pulse.md §8.1): the O₂ line's slope by 0.23
  SE, the H₂ line through 0 by 0.78 SE (with the O₂ standards as blanks 2.3 SE: the slope's SE there is
  0.08 % of the slope).
- **The runs differ most at small areas** (−0.3 to −0.7 % below 1 000), where the shapes' priors and
  the noise matter, not the load. k is set by the runs with large table values (≥ 0.02 %mol for H₂,
  0.012 %mol for O₂): H₂'s large runs move by −0.02 to −0.03 %, O₂'s (100–1 000) by −0.44 %.
- **The two-slope pulse `p2c` moves the other way:** the H₂ standards by −0.04 % (they now agree with
  today's), but the large H₂ runs by −0.14 %, which moves k by 8 of its sd (§5.2). Between two
  shapes that fit, the runs and the standards can differ by 0.1–0.2 % in H₂: the size of the shape
  error a calibration through standards carries.
- **[general] What a load-dependent bias would do:** a fixed shape biased by b at the standards' loads
  moves the line's slope by about b and every run's amount by about −b. Here b is 0.05–0.17 %
  between two good models; the standards' own repeatability (3 per level) is 0.1–0.3 %.

## 5. The remedies

### 5.1 A pulse with two slopes (`p2a`–`p2d`), and the truncated exponential pulse (`pte`)

**The shape.** The pulse rises from 0 to the front's height h₀ at its start, runs straight to h₁ at
the joint, straight again to h₂ at its end, and drops to 0: vertices (0, 0) → (0, h₀) → (uW, h₁) →
(W, h₂) → (W, 0), area 1. It is parametrized by its knots and heights: W (as ln W/σ, the sawtooth's
prior ln 3 ± 1), the joint's place u (a fraction of W, prior 0.5 ± 0.3 within 0.02–0.98, as the
sawtooth's ρ), and the heights over the joint's, q₀ = h₀/h₁ and q₂ = h₂/h₁ (prior 0.5 ± 5 within
0–100: wide, since the large standards ask for q₀ ≈ 15–45). Area 1 sets h₁. ⊗ G ⊗ the two tails as
every pulse here: the jump and the drop are steps, the two lines ramps (the step and ramp responses of
pulse.md §1); the derivatives are analytic (`plugcheck.mjs`: within 4.3·10⁻⁸ of central differences,
area 1.000000000).

| variant | pulse parameters | held | parameters a window (today 29, sawtooth 29) |
|---|---|---|---:|
| `p2a`: both slopes free | W, u, q₂ | q₀ = 0 (from 0) | 32 |
| `p2b`: a ramp and a plateau | W, u | q₀ = 0, q₂ = 1 | 29 |
| `p2c`: the front's height free too | W, u, q₀, q₂ | — | 35 |
| `p2d`: a jump and two slopes down to 0 (after `p2c`'s results) | W, u, q₀ | q₂ = 0 | 32 |

Every peak the same shape, priors and limits, S310 included; no coupling; the generic start.

Against today's (v626) and the sawtooth (pulse.md §8), each from the generic start (`shape.mjs`,
`minima.mjs`; the full-integration columns from `full-…+tolF6+rebound`, `thresholds.mjs`; the
synthetic ones from `synth.mjs`; the time from `bench.mjs`, each with ftol 1e−6 and the rebound,
v626's time over its, < 1 slower; as pulse.md §2):

| shape | parameters a window | χ²ᵣ: runs, standards (each at its own best) | AIC / BIC prefer it over today's best (of 420) | varied starts within 1 / competing minima (runs) | single run > 1 above its best | fragile: runs (≥ 1 sd), standards | pooled T: H₂; O₂ | U: H₂ | H₂ detected in the 18 O₂ standards | bias at the fitted level, H₂; O₂ (today's, plug, bi-Gaussian shapes) | detected at 3 sd, O₂; H₂ (today's shape) | evaluations (runs, standards) | time |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| today's (v626) | 29 | 2.667, 2.675 | — | 86 / — | 150 | 17 (10), 8 | ×1; ×1 | ×1 | 1 | −0.01, +0.09, −0.13; +0.23, +0.53, +0.17 % | 23 %; 63 % | ×1, ×1 | ×1 |
| sawtooth (+ ftol 1e−6, rebound) | 29 | 2.726, 3.126 | 153 / 153 | 389 / 33 | 8 | 4 (3), 9 | ×1.02 [0.95, 1.15]; ×1.04 [0.97, 1.07] | ×1.09 | 0 | −0.03, +0.01, −0.13; +0.01, +0.40, −0.09 % | 46 %; 67 % | ×1.11, ×0.80 | ×0.94 |
| `p2a` from 0 | 32 | 2.708, 2.744 | 15 / 0 | 318 / 108 | 15 | 16 (5), 12 | not run (no gain over the sawtooth) | | | | | ×1.55, ×1.14 | ×0.56 |
| `p2b` ramp and plateau | 29 | 3.620, 5.745 | 83 / 83 | 333 / 91 | 22 | not run | not run (misfits) | | | | | ×1.38, ×1.51 | not run |
| **`p2c` all heights (+ rebound)** | 35 | **2.484, 2.577** | 128 / 59 | 272 / **152** | **46** | **43 (14)**, 14 | **×1.07 [0.96, 1.32]; ×1.12 [1.08, 1.29]** | **×1.23** | 0 | −0.04, +0.02, −0.16; +0.02, +0.12, −0.16 % | 37 %; 70 % | ×1.88, ×2.06 | ×0.40 |
| `p2d` ending at 0 | 32 | 2.494, 2.750 | 135 / 124 | 350 / 72 | 20 | 11 (2), 13 | not run (its full integration did not finish) | | | | | ×1.80, ×1.41 | ×0.45 |
| truncated exponential | 29 | 2.600, 3.665 | **261** / 261 | 235 / **190** | 58 | 21 (3), 9 | not run | | | | | ×1.16, ×4.30 | ×0.62 |

(The synthetic columns are computed again here; they differ from pulse.md's by up to 0.07 % where a
generator's best fit moved. The sawtooth's AIC count is 153 here against pulse.md's 132: today's
best is now taken over today's own runs only, as `todayRuns` excludes every other shape's runs. With
the `plugs` + `shareAllS` generator every model reads O₂ 3–4 % low (plug.md §2.2), `p2c` too: −4.5 %.)

**Redundancy** (`shape.mjs`, at every fourth free fit: the solver's JᵀJ, x_scale'd; the correlations
its inverse gives between each gas peak's shape slots, H₂ and O₂ pooled; the slots at a limit over
all three peaks; `minima.mjs`: the five varied starts' ends):

| shape | slots at a limit (of 315 peaks, runs) | most correlated pairs, median \|r\| [90 %] (runs) | fits with a pair > 0.99 (of 105) | JᵀJ condition, median (runs; standards) | varied starts: all within 1 (of 420) / competing minima | single run > 1 above its best |
|---|---|---|---:|---:|---:|---:|
| today's | fc 58, w2 14, τ2 7 | σ–τ1 0.83; τ1–w2 0.49 | 0 | 3.1·10⁶; 2.0·10⁹ | 86 / — | 150 |
| sawtooth | ρ 34, W 23, w2 11 | σ–W 0.98 [1.00]; σ–τ1 0.90; W–τ1 0.84; W–ρ 0.74 [1.00] | 73 | 1.8·10⁶; 3.0·10⁹ | 389 / 33 | 8 |
| `p2a` | **q₂ 89**, u 26, W 18 | σ–τ1 0.91; σ–W 0.69 [0.97]; W–q₂ 0.67 [0.99] | 24 | 3.3·10⁷; 1.7·10¹⁰ | 318 / 108 | 15 |
| `p2b` | u 47, τ2 15, w2 14 | σ–W 0.97 [0.99]; σ–τ1 0.93; W–τ1 0.82 | 56 | 2.0·10⁶; 6.4·10⁹ | 333 / 91 | 22 |
| `p2c` | **q₂ 83, q₀ 44**, W 10 | W–q₂ 0.82 [0.99]; σ–τ1 0.71; W–q₀ 0.66; σ–q₀ 0.55 | 39 | 4.7·10⁷; 2.4·10¹⁰ | 272 / 152 | 46 |
| `p2d` (q₂ held at 0) | q₀ 38, W 15, w2 12 | W–q₀ 0.76 [0.96]; σ–τ1 0.75; W–u 0.62 [0.96] | **1** | 3.3·10⁷; 1.9·10¹⁰ | 350 / 72 | 20 |
| truncated exponential `pte` | τ2 7, τ1 3, τp 1 | σ–τp 0.72 [0.96]; τp–τ1 0.63 [0.87] (standards [1.00]); σ–τ1 0.62 | 0 | 1.9·10⁷; 8.5·10⁹ | 235 / **190** | 58 |

- **`p2a` is the sawtooth with a dead parameter:** its end height q₂ sits at 0 in 89 of 315 peaks
  (the pulse then ends at 0, the sawtooth), and it fits as the sawtooth does (χ²ᵣ 2.71 against 2.73).
  It brings in more competing minima (108 against 33) and gains nothing on the large standards
  (H₂ 5.3–6.1, O₂ 14–19, the sawtooth's 5.3–6.1 and 20–22).
- **`p2b` leans the wrong way:** a ramp up to a plateau puts the pulse's weight late, and the data's
  pulse is front-heavy (what variant c finds, below). Its χ²ᵣ is 3.62 on the runs and 5.7 on the
  standards (O₂ ~290), and it biases H₂ by +0.6 % above 1 000 in area.
- **`p2c` is the only variant that fits the large standards** (χ²ᵣ 2.55–2.94 for H₂ against today's
  2.17–2.76; 3.07–3.33 for O₂ against 3.48–4.53). The front's jump does it. But it pays in
  identifiability: q₀ and q₂ at their limit 0 in 44 and 83 of 315 peaks (where the signal is too small
  for the pulse's shape to show, below), W–q₂ correlated at 0.82 (0.99 at the 90th percentile), the
  condition number ×15 the sawtooth's, 152 chromatograms with competing minima (the sawtooth's 33), 46
  single runs above their own best (8). Without the rebound, its generic start sends 6 of the 9 O₂
  standards of 4 600–19 100 into minima where the O₂ tail takes S310's area (O₂ +2 to +9 %, S310
  negative); the rebound brings all of them back (O₂ −0.04 % against today's in median).
- **`p2d`, the jump and two slopes down to 0** (q₂ held at 0, where `p2c` put it in 83 of 315 peaks; W,
  u, q₀ free, 32 parameters a window), takes the dead direction out: one fit in 105 with a pair above
  0.99 (`p2c` 39, the sawtooth 73), 72 competing minima (`p2c` 152), 20 single runs above their best
  (46), 11 fragile runs (2 ≥ 1 sd; `p2c` 43 (14)). It fits the runs as `p2c` (2.494 against 2.484; B
  2.20 against 2.19) and the H₂ standards as well (2.59–2.97), **but not the large O₂ standards
  (5.4–9.2):** there `p2c` uses its end height (q₀ ≈ 15, q₂ ≈ 3–5 over a pulse shorter than 2σ, a U), a
  correction of the peak's top more than a pulse's shape.

**The standards** (`load.mjs`; the free fits, χ²ᵣ and the area against today's free fit):

| standard | gas | area | today's | sawtooth | `p2a` | `p2b` | `p2c` (+ rebound) | `p2d` (+ rebound) | truncated exponential |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| #1 | H₂ | 33 974 | 2.17 | 5.91, +0.24 % | 5.90, +0.24 % | 6.88, +0.36 % | **2.55, −0.04 %** | 2.59, −0.04 % | 4.55, +0.11 % |
| #2 | H₂ | 33 722 | 2.51 | 6.09, +0.17 % | 6.09, +0.17 % | 7.61, +0.30 % | **2.89, −0.04 %** | 2.89, −0.04 % | 4.46, +0.07 % |
| #3 | H₂ | 33 773 | 2.76 | 5.30, +0.13 % | 5.28, +0.13 % | 6.59, +0.38 % | **2.94, −0.08 %** | 2.97, −0.06 % | 4.06, +0.06 % |
| #16 | O₂ | 98 194 | 3.48 | 19.9, +0.11 % | 13.6, +0.08 % | 288, +0.33 % | **3.25, +0.03 %** | 8.54, +0.12 % | 13.1, +0.13 % |
| #17 | O₂ | 96 490 | 3.55 | 20.7, +0.02 % | 19.4, +0.08 % | 297, +1.11 % | **3.07, −0.07 %** | 9.15, +0.05 % | 142, +0.33 % |
| #18 | O₂ | 95 894 | 4.53 | 22.2, +0.12 % | 14.9, +0.03 % | 291, +0.19 % | **3.33, −0.13 %** | 5.40, −0.05 % | 10.2, +0.01 % |
| all 21: χ²ᵣ median (today's 2.675) | | | 2.675 | 3.126 | 2.744 | 5.745 | 2.577 (2.734 single run) | 2.750 | 3.665 |

**What shape variant c finds** (`series.mjs`; the free fits with the rebound, peaks ≥ 10 sd; median
[25 %, 75 %]; h₁/h₀ and h₂/h₀ are the joint's and the end's heights over the front's):

| series | peak | n | u (of W) | h₁/h₀ | h₂/h₀ | W (s) | a descending exponential fitted to the pulse: residual / RMS | its τe/τ1 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| B | H₂ | 278 | 0.62 [0.53, 0.69] | 0.10 [0.06, 0.37] | ≈ 0 [0, 0.18] | 2.10 [1.83, 2.34] | 0.15 [0.14, 0.16] | 1.52 [1.43, 3.85] |
| standards | H₂ | 3 | 0.23 | 0.02 | ≈ 0 | 1.83 | 0.16 | 0.41 |
| B | O₂ | 300 | 0.51 [0.48, 0.55] | 2.9 [0.6, 41] | 1.2 [0.1, 42] | 1.30 [1.11, 1.56] | 0.38 [0.11, 0.50] | 40 [4, 55] |
| standards | O₂ | 18 | 0.49 [0.43, 0.55] | 8.7 [0.3, 1 370] | 0.60 [0.22, 151] | 0.98 [0.78, 1.26] | 0.32 [0.16, 0.46] | 5.0 [1.3, 46] |
| A | H₂ | 111 | 0.50 [0.47, 0.54] | 0.65 [0.41, 10.9] | 0.83 [0.22, 7.2] | 1.49 [1.28, 1.68] | 0.25 [0.15, 0.49] | 35 [6, 74] |
| A, B | S310 | 395 | 0.50 | 0.85–0.87 [0.5, 9–79 000] | 0.84–0.94 | 0.69–0.80 | 0.21–0.26 | 33–47 |

- **[this instrument] Where the pulse is determined, it is a jump and a decay:** B's H₂ (2.1 s long,
  3.6 σ) and the standards' H₂ rise at once to the front's height, fall to a tenth of it (B) or
  to 2 % (the standards) at the joint and end near 0. A descending exponential fits that pulse within
  15–16 % of its RMS. Its decay is 1.5 τ1 in B's runs and 0.4 τ1 in the standards.
- **Elsewhere it is not determined:** O₂, S310 and all of series A sit at the prior's joint (u ≈ 0.5)
  with heights spread over decades. Their signals are small (the runs' O₂ about 200 in area, A's H₂
  63–515 in median, against B's H₂ to 20 000), or their pulses short (the large O₂ standards' W is
  1.5–2.6 σ), and the pulse's inner shape does not show. The heights are then free directions of the
  fit (the redundancy above), not measurements.
- **[general] The physical reading:** a jump and a decay is what a mixing volume gives (the liner swept
  at the injector's flow, an exponential washout), cut when the sample's slug has passed. That is
  what §6.1 found from the tails' lengths: the injection time goes into τ1. It is the truncated
  exponential pulse, tested next.

#### The truncated exponential pulse (`pte`)

The pulse jumps to its height at 0, decays as e^(−s/τp) and is cut at W (area 1). ⊗ G ⊗ the tails, in
closed form: with q = e^(−W/τp) and HE(z) = (τ·E_τ(z) − τp·E_τp(z))/(τ − τp) (E_τ the exponentially
modified Gaussian of decay τ: the pulse and a tail's convolution), each tail's term is
(HE(z) − q·HE(z − W))/(1 − q), a difference of EMGs. Slots: ln τp/σ (prior ln 1 ± 1, 0.02–20) and
ln W/σ (ln 4 ± 1, 0.05–30) in the pulse's two places; 29 parameters a window, as today's.
`plugcheck.mjs`: derivatives within 5·10⁻¹⁰ of central differences, area 1.

| | today's | sawtooth | two slopes `p2c` | truncated exponential |
|---|---:|---:|---:|---:|
| χ²ᵣ: runs, standards (each at its own best) | 2.667, 2.675 | 2.726, 3.126 | 2.484, 2.577 | **2.600**, 3.665 |
| the six largest standards: H₂; O₂ | 2.17–2.76; 3.48–4.53 | 5.30–6.09; 19.9–22.2 | 2.55–2.94; 3.07–3.33 | 4.06–4.55; 10.2–142 |
| AIC prefers it over today's (runs, of 420) | — | 153 | 128 | **261** |
| varied starts all within 1 / competing minima (runs) | 86 / — | 389 / 33 | 272 / 152 | 235 / **190** |
| fragile (≥ 1 sd): runs, standards | 17 (10), 8 (8) | 4 (3), 9 (9) | 43 (14), 14 (14) | 21 (3), 9 (6) |
| χ²ᵣ by series: A, B, standards (single run) | 2.92, 2.57, 2.75 | 2.89, 2.63, 3.88 | 2.85, 2.19, 2.73 (rebound) | 2.91, 2.41, 4.06 |
| evaluations: runs, standards | ×1, ×1 | ×1.11, ×0.80 | ×1.88, ×2.06 | ×1.16, **×4.30** |

τp against τ1 by series and peak (median [25 %, 75 %]; peaks ≥ 10 sd):

| series | peak | n | τp/τ1 | τp > τ1 | W/τp (the cut, in decays) |
|---|---|---:|---:|---:|---:|
| B | H₂ | 279 | 1.15 [1.08, 1.36] | 238 | 2.30 [2.17, 2.80] |
| B | O₂ | 300 | 1.02 [0.45, 2.49] | 153 | 7.05 [3.83, 11.6] |
| A | H₂ | 109 | 1.26 [0.80, 2.63] | 57 | 6.58 [2.18, 10.7] |
| A, B | S310 | 392 | 1.49–1.61 | 244 | 2.8–3.3 |
| standards | H₂ | 7 | 25 [1.7, 39] | 5 | 0.74 [0.56, 10.3] |
| standards | O₂ | 21 | 1.15 [1.01, 1.42] | 16 | 9.5 [2.3, 10.6] |

- **[general] The cut breaks the symmetry only where it falls within about two decays.** Untruncated,
  the pulse's decay and the first tail's are interchangeable (the convolution of two exponentials
  commutes: pulse.md's double exponential, 165 competing minima). In B's H₂ the cut falls at 2.3 τp,
  and τp is told from τ1 (1.15 [1.08, 1.36], τp > τ1 in 238 of 279). Elsewhere the cut is 3–11 decays
  away, the pulse is a whole exponential, and τp and τ1 swap: O₂'s τp/τ1 sits at 1.02 with τp > τ1 in
  half the peaks. 190 chromatograms have competing minima, more than any other shape here.
- **[this instrument] It fits the runs best for its size** (29 parameters, χ²ᵣ 2.60 against today's
  2.67, AIC prefers it in 261 of 420), as a jump and a decay should, given variant c's shape. **But it
  does not fit the large standards:** for the H₂ standards it turns into a nearly flat plug (W/τp
  0.74), χ²ᵣ 4.1–4.6, and the large O₂ standards fall into different minima (10–142). Its standards
  take ×4.3 the evaluations.
- **Not recommended:** the swap makes it the most multi-minimal shape tested, and it does not do the
  one thing the two-slope study was for.

### 5.2 Against v626, the full pipeline (`compare.mjs`, `full.mjs`, `thresholds.mjs`)

Each with ftol 1e−6 and the S310 rebound, as pulse.md §8.1:

| | sawtooth (pulse.md's recommendation) | two slopes `p2c` |
|---|---:|---:|
| parameters a window | 29 | 35 |
| χ²ᵣ of the free fits lower / higher than v626's; median change | 238 / 203; −0.16 % | **421 / 20; −2.92 %** |
| pooled T: H₂; O₂ (median over the 9 run files) | ×1.02 [0.95, 1.15]; ×1.04 [0.97, 1.07] | ×1.07 [0.96, 1.32]; **×1.12 [1.08, 1.29]** |
| pooled U (H₂); the noise areas' RMS, runs: H₂, O₂ | ×1.09; ×1.17, ×1.11 | ×1.23; ×1.33, ×1.37 |
| pooled T by series, H₂; O₂: A, B | ×1.02, ×1.03; ×1.07, ×1.02 | ×1.00, ×1.14; ×1.15, ×1.11 |
| H₂ detected in the 18 O₂ standards (absent there) | 0 (v626 1) | 0 |
| decisions changed (all borderline) | 6 H₂ | 4 H₂ |
| noise areas: KS rejects (of 20) | 1 | 3 |
| reported run areas moved ≥ 0.1, ≥ 1 sd: H₂ (of 392); O₂ (of 419) | 318, 18; 362, 25 | 353, **175**; 357, 57 |
| the standards' reported O₂ moved ≥ 1 sd (of 21); largest | 10; 14 sd | 10; **170 sd (#17 −0.87 %, #18 −0.56 %)** |
| `CALS_filtrato` lines, Δslope / SE: O₂; H₂ through 0; H₂ with the O₂ standards as blanks | 0.23; 0.78; **2.27** | **1.50**; 0.23; 0.61 |
| k / sd: H₂, O₂ | 1.38, 0.97 | **8.31**, 0.90 |
| synthetic bias at the fitted level, H₂; O₂ (today's, plug, bi-Gaussian shapes) | −0.03, +0.01, −0.13; +0.01, +0.40, −0.09 % | −0.04, +0.02, −0.16; +0.02, +0.12, −0.16 % |
| evaluations, total (v626 ×1) | ×0.97 | ×1.64 |
| time: the interleaved bench (v626's time over its: < 1 slower); a full integration's cpu (its over v626's) | ×0.94 (runs ×0.79); ×1.16 | **×0.40** (runs ×0.35); **×4.05** |

- **`p2c` fixes the H₂ line and breaks the O₂ line.** The H₂ standards now agree with v626 (−0.04 to
  −0.08 %, against the sawtooth's +0.13 to +0.24 %), so the H₂ line through 0 moves by 0.23 SE and,
  with the O₂ standards as blanks, by 0.61 SE (the sawtooth's 2.27). But the O₂ standards are
  reported from the refit with H₂ held at 0, and that refit sends #17 and #18, two of the three
  largest, into other minima (−0.87 % and −0.56 %, 170 and 111 sd): the O₂ line moves by 1.50 SE.
  The free fits had them right (−0.07 %, −0.13 %): the extra freedom fails on the second path.
- **It moves k:** the large H₂ runs come out 0.14 % below v626 (the sawtooth's 0.02 %), which is
  8.3 of k's sd. Which is closer to the truth the synthetic data cannot say (both unbiased within
  0.16 %). It is a change of the calibration chain of the same order as the H₂ standards' own.
- **Its thresholds inflate:** O₂'s pooled T ×1.12 [1.08, 1.29], U ×1.23, the noise areas' RMS
  ×1.33–1.37. The two extra heights let the noise fits absorb more noise into the peak.
- **It costs ×1.64 the evaluations and 2.5 times the time** (the interleaved bench ×0.40, the runs
  ×0.35); a full integration's cpu ×4.05 on the shared machine.

### 5.3 A load-dependent core (Haarhoff–Van der Linde), shape parameters as functions of the area

**Not needed here, on the evidence of §1–§3.** In the runs' range the one load effect is H₂'s apex
moving earlier, which the free μ takes; O₂'s skew grows by 5 % in R10/L10 over 70× the load, at loads
the runs never reach; and a fixed form with the freedom the top needs fits the largest standards
(today's at χ²ᵣ 2.2–4.5, the two-slope pulse at 2.6–3.3, §5.1).

- **[general] The Haarhoff–Van der Linde peak** (a Gaussian bent by a Langmuir isotherm) has a closed
  form, erfc and exp with analytic derivatives, but only on its own: convolved with a pulse and the two
  tails it has none, and each evaluation would need a numerical convolution, many times today's cost.
  Its added parameter, the isotherm's curvature, is a constant of each column and gas, which only
  standards spanning loads where the apex moves can give (here H₂'s −0.3 s per 10 000 of area, §1.3).
  That shift is all it would model, and μ already takes it.
- **[general] Shape parameters as functions of the area** (p = p₀ + c·A, one c a gas shared by every
  chromatogram: a constant shared across the chromatograms, the user's decision). Each instrument could
  estimate its c from its own standards, but only if they span the runs' range: at least two levels 10×
  apart in area, three injections each, to tell a slope from the scatter between injection groups (O₂'s
  apex scatters by ±0.2 s between groups here). Where the standards do not cover the runs (O₂ here: the
  runs' median, 193, is 7 times below the smallest standard), c would be extrapolated and could not be
  checked; c = 0, a fixed shape, is then the safe default.
- **[this instrument] Here c would describe the models, not the peaks:** the fitted parameters move
  with the load (the sawtooth's apex from 58 % to 22 % of its width, §2) while the model-free shape
  moves by 5 % (§1.3). A c fitted to the parameters would carry each model's way of compensating.
  Not recommended.

## 6. Two instruments: the March and the November runs (`scripts/series.mjs`)

The user's runs used two methods: **A**, the March runs (2026.03.02, 2026.03.03 and the HG file),
split 2:1; **B**, the November runs (the six 2026.11 files), split 1:1, today's method. They stand
for two instruments, and every model here runs on both with the same priors and limits.

### 6.1 The physical check: what the split changes [general mechanism, this instrument's numbers]

With a split injector, the sample leaves the liner at the injector's total flow: from 2:1 to 1:1 that
flow goes from 3× to 2× the column's, so an injection time grows ×1.5 while the column's own
broadening σ stays. The fitted lengths in seconds, by series (median; peaks ≥ 10 sd):

| model | length | H₂: A, B, B/A | O₂: A, B, B/A | S310: A, B, B/A | the standards (H₂; O₂) |
|---|---|---:|---:|---:|---:|
| retention μ (today's) | — | 286.60, 286.79, +0.19 s | 301.49, 301.82, +0.33 s | 309.91, 309.81, −0.10 s | 286.69; 301.71 |
| today's | σ | 0.564, 0.626, ×1.11 | 0.448, 0.508, ×1.13 | 0.289, 0.318, ×1.10 | 0.610; 0.476 |
| today's | τ1 | 0.349, 0.578, **×1.66** | 0.308, 0.430, **×1.40** | 0.202, 0.190, ×0.94 | 0.517; 0.384 |
| sawtooth | σ | 0.400, 0.576, ×1.44 | 0.308, 0.379, ×1.23 | 0.246, 0.258, ×1.05 | 0.586; 0.436 |
| sawtooth | W | 1.920, 1.686, ×0.88 | 1.468, 1.603, ×1.09 | 0.611, 0.798, ×1.31 | 0.766; 1.297 |
| sawtooth | τ1 | 0.371, 0.591, **×1.59** | 0.344, 0.456, **×1.33** | 0.176, 0.167, ×0.95 | 0.565; 0.399 |
| two slopes (c) | σ | 0.412, 0.586, ×1.42 | 0.331, 0.410, ×1.24 | 0.218, 0.237, ×1.08 | 0.601; 0.461 |
| two slopes (c) | W | 1.488, 2.103, ×1.41 | 1.167, 1.297, ×1.11 | 0.686, 0.798, ×1.16 | 1.830; 0.786 |
| two slopes (c) | τ1 | 0.371, 0.542, **×1.46** | 0.346, 0.455, **×1.31** | 0.145, 0.155, ×1.07 | 0.503; 0.408 |

- **The column's flow did not change:** the retention times move by 0.19, 0.33 and −0.10 s of
  287–310 s (≤ 0.1 %).
- **The peaks widen by ×1.27 (H₂) and ×1.18 (O₂) in FWHM, model-free** (§1.2). That is what an
  injection term ×1.5 longer gives if it makes about half of A's peak variance for H₂ and a third for
  O₂ (FWHM² B − A = 1.25 × the term). The widening agrees with the flows but does not prove them.
- **But no fitted pulse width carries the ×1.5:** the sawtooth's W is ×0.88–1.09, the two-slope
  pulse's ×1.11–1.41, and σ takes ×1.2–1.4 in both. The plug, the column's Gaussian and the tails
  trade (the pulse's variance adds to σ²); the fits cannot split the widening among them.
- **The first tail does carry it:** τ1 grows ×1.40–1.66 (today's), ×1.33–1.59 (sawtooth), ×1.31–1.46
  (two slopes) for H₂ and O₂, against the ×1.5 the flows predict, and **S310, which never passes
  through the injector, keeps its τ1 (×0.94–1.07).** The injection behaves as a mixing volume (an
  exponential washout of the liner) more than as a plug: its time constant is the first tail's.
- **[general] So the constant with a physical meaning is τ1 × the injector's total flow,** the
  liner's mixing volume, for the gases that pass through it. A new instrument would expect its τ1 from
  its own flows (τ1 ∝ 1/total flow), or estimate it from its own runs; nothing here needs a number
  from this instrument.

### 6.2 The same model on both instruments

| model | χ²ᵣ: A, B, standards (median) | fragile (≥ 1 sd): A (of 120), B (of 300), standards |
|---|---:|---:|
| today's | 2.92, 2.57, 2.75 | 5 (2), 12 (8), 8 (8) |
| sawtooth | 2.89, 2.63, 3.88 | 1 (1), 3 (2), 9 (9) |
| two slopes (c) | 2.86, **2.19**, 3.02 (with the rebound 2.85, 2.19, 2.73) | 5 (1), 38 (13), 14 (14) |
| two slopes ending at 0 (`p2d`, rebound) | 2.88, 2.20, 2.75 | 3 (0), 8 (2), 13 (12) |
| truncated exponential | 2.91, 2.41, 4.06 | 2 (2), 19 (1), 9 (6) |

Thresholds and bias by series (`series.mjs`: the full integrations' pooled T against v626's, median
[min, max] over each series' files; the synthetic bias at the fitted level and the detection at 3 sd,
the generator's chromatograms of each series):

| model | series | pooled T: H₂; O₂ | synthetic H₂: bias, detected at 3 sd (today's, plug, bi-Gaussian shapes) | synthetic O₂ |
|---|---|---:|---:|---:|
| today's (v626) | A | ×1; ×1 | +0.16, +0.22, +0.26 %; 56 % | +0.26, +1.26, +0.42 %; 25 % |
| today's (v626) | B | ×1; ×1 | −0.01, +0.06, −0.09 %; 76 % | +0.24, +0.51, −0.20 %; 60 % |
| sawtooth | A | ×1.02 [0.95, 1.05]; ×1.07 [1.06, 1.07] | −0.59, −0.49, −0.62 %; 58 % | +0.20, +0.96, +0.07 %; 53 % |
| sawtooth | B | ×1.03 [0.98, 1.15]; ×1.02 [0.97, 1.05] | −0.02, +0.01, −0.10 %; 82 % | −0.55, +0.45, −0.80 %; 51 % |
| two slopes `p2c` | A | ×1.00 [0.96, 1.07]; ×1.15 [1.08, 1.29] | −0.67, −0.50, −0.74 %; 58 % | +0.34, +0.83, +0.24 %; 33 % |
| two slopes `p2c` | B | ×1.14 [0.99, 1.32]; ×1.11 [1.09, 1.23] | −0.04, +0.02, −0.12 %; 86 % | −0.12, +0.20, −0.70 %; 35 % |

- **The thresholds do not depend on the instrument for the sawtooth** (×1.02–1.07 in both series);
  `p2c`'s inflate in B for H₂ (×1.14) and in both for O₂ (×1.11–1.15).
- **The bias is larger in A,** where H₂ is small (median area 63–515 against B's 41–19 000 per file):
  today's model reads A's H₂ +0.2 % high, the pulse shapes 0.5–0.7 % low,
  whatever the generator's shape; in B all three are within 0.12 %. **[general]** Small peaks on a
  narrow instrument are where a fixed pulse's priors show (§2's prior test: H₂ below 100 moves by
  0.3–0.8 % with the priors' sd). O₂ scatters by ±1 % in both series, as at its small runs' areas.

- **One set of priors and limits serves both instruments:** no model was retuned between A and B, and
  each fits A within 1–2 % of today's χ²ᵣ.
- **[this instrument] k cannot be compared between the series:** the GC tables give k only where a
  gas's table value reaches 0.02 %mol (H₂) or 0.012 %mol (O₂) in at least 10 injections; A's runs never
  do. B's k: H₂ 67 544–67 671, O₂ 8 557–9 416 (four and six files). The ×1.5 in area at the same
  amount cannot be checked here: no amount is common to the two series.

### 6.3 Which method the standards used

The standards match B: O₂'s FWHM 1.463–1.471 s (B's runs 1.46–1.48 s, A's 1.24–1.26 s), and its
fitted lengths fall with B's (today's σ 0.476 s against B 0.508, A 0.448; τ1 0.384 against 0.430 and
0.308). The H₂ standards' H₂ is narrower than B's runs' (FWHM 1.77 s against 1.98–2.03 s) but much
nearer B than A in τ1 (0.517 s; B 0.578, A 0.349). **Calibrating A with these standards mixes
methods:** at 2:1 the column receives a third of the sample instead of half, so A's areas per amount
are about 2/3 of B's, and any concentration from A through the CALS lines would be about a third
low. A serves here for the shape and generality tests only; the calibration (the lines, k) is judged
on the standards and on B.

## 7. Recommended

**Under the user's rules the sawtooth stays the recommendation (pulse.md §8); the two-slope pulse
`p2c` is not taken.** It is the only shape tested that fits every standard, the largest included, and
it fits the runs best. In the full pipeline, though, it trades the sawtooth's one problem for several
(§5.2): the H₂ line comes right (0.61 SE with the O₂ standards as blanks, against 2.27) but the O₂ line
moves by 1.50 SE, through two of the largest O₂ standards' refits landing in other minima; its
thresholds inflate (O₂'s pooled T ×1.12, U ×1.23); it moves 175 H₂ runs by 1 sd or more and k by 8 of
its sd; it has 152 chromatograms with competing minima and 43 fragile runs (the sawtooth's 33 and 4);
and it costs ×4 the cpu. The truncated exponential, `p2a` and `p2b` are out on their free fits (§5.1).

**If the large standards matter, the shape to measure next is `p2d`:** the jump and two slopes down to
0 (32 parameters a window; W/σ, u and q₀ with the priors above). It keeps what fixes the H₂ standards
(χ²ᵣ 2.59–2.97, areas −0.04 to −0.06 % against today's) and drops the end height that `p2c` left at 0.
Its redundancy falls to near the sawtooth's: one fit in 105 with a slot pair above 0.99, 72 competing
minima, 20 single runs above their best, 11 fragile runs (2 ≥ 1 sd; today's 17 (10), the sawtooth's 4
(3)); it takes 2.2 times v626's time (the bench, ×0.45). It does not fit the large O₂ standards
(5.4–9.2), though their free-fit areas stay within 0.12 % of today's. Its full pipeline (the
thresholds, the O₂ standards' refits, k) is not measured here. The shared machine ran `p2c`'s full
integration at a quarter of its speed, and `p2d`'s did not finish in this study.

**What the sawtooth costs:** the three H₂ standards read +0.13 to +0.24 % against today's. That moves
the H₂ line through 0 by 0.78 SE and, with the O₂ standards as blanks, by 2.27 SE. The large O₂
standards misfit (χ²ᵣ 20–22) with their areas right (+0.02 to +0.12 %).

**On the shape against the area: nothing to change.** A fixed shape is right for these data: the only
load effect in the runs' range is H₂'s apex shift, which the free μ takes. No load-dependent core
(HVL) and no shape parameter as a function of the area (§5.3). If a future instrument showed a real
load trend in its model-free descriptors (§1: FWHM, area/height, R10/L10 against the area within one
set of conditions), the order would be: first check that its standards span the runs' range, then
fit c per gas from them (§5.3's minimum: two levels 10× apart, three injections each).

**The instrument-specific numbers left** (every other prior is dimensionless: lengths over σ, the
pulse's place and heights as fractions, w2 a fraction of the area), and how a new instrument gets
each:

| number | today's value | what it is tied to | how a new instrument obtains it |
|---|---|---|---|
| σ's prior and limits | ln 0.5 s ± 0.5; 0.15–1.2 s (the pulses: 0.05–1.2 s) | the column's and the injection's broadening, in seconds | from its standards' model-free FWHM (`load.mjs` §1: σ̂ = HWHM/1.177, the prior's mean their median, the limits ×0.3–×2.4 of it); better, a prior on σ relative to each peak's own measured half-width (data-driven, as the raw starts of pulse.md §5), which would leave no number |
| the window, the peaks' nominal times | 268–326 s; 287.3, 302.3, 310.2 s | the column, the flow, the temperature program | from its method: the standards' apices (model-free, §1) |
| the step's zone and prior | 303–309 s; h −13 ± 3 (signal units), t₀ 305.6 ± 0.6 s, width 0.8 s (0.15–3) | this method's baseline step between O₂ and S310 (its cause not studied here) | from its blanks or standards (the step's height and time there); h could be expressed in the noise's units |
| the apex search and the shift allowance; the glitch widths | 1.5 s, 1.5 s; 1.4, 1.0, 0.6 s | about one FWHM | in FWHM units from its standards (1.5 s is 0.75–1.2 FWHM here) |
| the GC table's thresholds for k | 0.02 %mol (H₂), 0.012 %mol (O₂), 10 injections | the method's detection limit | from its GC software's table: the smallest table values it reports reliably |

The pulse's own priors (W/σ ln 3 ± 1, its place 0.5 ± 0.3, the heights 0.5 ± 5 within 0–100) and the
tails' (τ1/σ, (τ2 − τ1)/σ, w2) carry no unit and served both instruments unchanged (§6.2). **No new
number is added** by any recommendation here. The physical constant §6.1 found, τ1 × the injector's
total flow, is a check a new instrument can make from its flows, not a number the fit needs.

## 8. Scripts

| script | what it does |
|---|---|
| `load.mjs` | §1–§4: the model-free descriptors by peak, by level, the trends within one set of conditions, the mechanisms' signatures, the fitted shapes against the area, each model's area against today's by area bin, the six largest standards one by one |
| `series.mjs` | §6: the run files as two instruments (series A and B by name): retention, the fitted lengths in seconds and their B/A, χ²ᵣ and fragility by series, the full integrations' pooled T by series, the synthetic bias by series, k by file; the two-slope pulse's shape and an exponential fitted to it; the truncated exponential's τp/τ1 |
| `fit-core.part.js` | the two-slope pulses (`pwlAtoms`: knots and heights, the jump and the drop as steps; `pwlShape` takes steps), their kinds `p2a`, `p2b`, `p2c`, `p2d` (10 slots a peak); `teShape`, the truncated exponential pulse (kind `pte`) |
| `engine.mjs` | the wide engines (10 slots a peak, `WIDE`) for the two-slope pulses; the options `p2a`, `p2b`, `p2c`, `p2d`, `pte` |
| `shape.mjs` | now also the redundancy at the fits: the shape slots at a limit, the slot pairs' correlations from the inverse of JᵀJ |
| `minima.mjs`, `lib.mjs` | stride-aware (`strideOf`: 8 or 10 slots a peak); `slotsOf`, each model's slot names; `todayRuns` excludes every other shape's runs |
| `plugcheck.mjs` | the two-slope and truncated exponential pulses against central differences, their areas |

With no option the harness still gives the app's doubles (`check.mjs`: the app's engine against the
spliced copy, all 75 results of `CALS_filtrato` and 2026.11.16 the same to the bit).

To reproduce, from `scripts/` (DATA, OUT as in README; `freeset` as in pulse.md §9: the free fits with
the seven twins and the varied starts):

```sh
node plugcheck.mjs OUT
for m in p2a p2b p2c p2d pte; do freeset $m; done
for m in psaw,ps05 psaw,ps2 p2c,rebound p2d,rebound; do node run.mjs DATA OUT --free --spec=$m --save=f-${m//,/+}; done
node run.mjs DATA OUT --save=core          # the engine, v626
for m in psaw p2c; do node run.mjs DATA OUT --spec=$m,tolF6,rebound --save=full-$m+tolF6+rebound; done
node load.mjs OUT --models=psaw,psaw+ps05,psaw+ps2,p2a,p2b,p2c+rebound,p2d+rebound,pte
node shape.mjs OUT --models=psaw,p2a,p2b,p2c,p2d,pte --twins=recip,scale,nudge,nudgeM,nudge7,nudge7M,nudge5 --lengths=
node minima.mjs OUT --models=psaw,p2a,p2b,p2c,p2d,pte
node series.mjs DATA OUT "--A=^(2026\.03|HG)" "--B=^2026\.11" --models=psaw,p2c,p2c+rebound,p2d,p2d+rebound,pte \
  --full=core,full-psaw+tolF6+rebound,full-p2c+tolF6+rebound --synth=mix,psaw,p2c+rebound
node thresholds.mjs OUT core full-psaw+tolF6+rebound full-p2c+tolF6+rebound
node full.mjs OUT core full-psaw+tolF6+rebound full-p2c+tolF6+rebound
for m in mix psaw; do node synth.mjs OUT --fit=$m --gens=mix,plugs,bg; done
node synth.mjs OUT --fit=p2c+rebound --gens=mix,plugs,plugs+shareAllS,bg; node synth.mjs OUT --report --fits=mix,psaw,p2c+rebound
node ../../gc-analytic/scripts/compare.mjs DATA OUT core full-p2c+tolF6+rebound
node bench.mjs DATA OUT --specs=";psaw,tolF6,rebound;p2a,tolF6,rebound;p2c,tolF6,rebound;p2d,tolF6,rebound;pte,tolF6,rebound" --rounds=3
```

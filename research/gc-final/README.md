# GC fit: the final test — three shapes, two starts, and the injection's time scale from the method

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

**Implemented in v627** (`gc-tcd.js`, `ENGINE_ID` `tcd-8`) with `p2d` taken (§6's last paragraph: the
user's choice once research/gc-p2d-speed and gc-fast made it fast), the analytic start, τ1's soft
prior from the GC method's injection (Windows' row under the windows: loop, column, split, purge;
empty, no prior) and the rebound, as research/gc-fast/FINAL.md §6–§7 configures it; its acceptance
there.

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626 (`ENGINE_ID`
`tcd-7`) with gc-fragile's harness ([../gc-fragile/README.md](../gc-fragile/README.md)) and
gc-starts' analytic start ([../gc-starts/README.md](../gc-starts/README.md)) spliced in. The data are
the user's 9 run files (420 chromatograms) and `CALS_filtrato` (21 standards); only aggregates,
counts and file names are quoted. The runs are two instruments: **A**, the March runs (2026.03.02,
2026.03.03, the HG file: split 2:1, 120 chromatograms); **B**, the six November runs (split 1:1, 300);
the standards were made as B.

**In short:**
- **The verdict, within the user's ×2: the sawtooth for every peak, gc-starts' analytic start, and a
  soft prior on τ1 at the GC method's V/F for every peak with a gas** (sd 0.1 in the log; ftol 1e−6,
  the S310 rebound). Against v626: time ×0.99 (the run files ×1.18), fragile fits 0 (0) / 2 (1) / 7 (7)
  in A / B / the standards against 5 (2) / 12 (8) / 8 (8), the `CALS_filtrato` O₂ line by 0.15 SE,
  k by 1.3 and 1.0 of its sd, 6 borderline H₂ decisions; synthetic false rates 5.5 % (H₂), 7.5 %
  (O₂) against v626's 6.5 %, 12.0 %. Its cost is the sawtooth's: the H₂ standards +0.12 to +0.24 %,
  the H₂ line (with the O₂ standards as blanks) by 2.1 SE (§5).
- **`p2d` (the two-slope pulse with a front jump) is the better model but ×2.2–2.3 (run files
  ×2.5–2.6):** with the analytic start and the same prior it fits every standard (H₂ −0.04 to −0.06 %,
  every line ≤ 0.62 SE), and the start mends its refits of the largest O₂ standards (−1.0 % → −0.1 %);
  it moves k by 8 sd (§5). The truncated exponential is out (§1).
- **[general] H₂'s first tail is the loop's washout, V/F** (V 0.25 mL, F the VI's whole inlet flow,
  column × (1 + split)): `p2d` puts it at 1.00, 1.01 and 0.94 of V/F in A, B and the standards (A over
  B 0.99); the implied purge is 0 ± 2 mL/min. The pulse's width, σ and a rectangle of width V/F do not
  scale; **the column's 14 mL/min alone is rejected** (χ²ᵣ 125 in B, O₂ +22 %) (§3.1–3.2).
- **A soft prior, not a hold, and for every gas:** H₂'s τ1 can be held at V/F (`p2d`: χ²ᵣ +1.6 % in B),
  O₂'s cannot (0.83 V/F in B, 0.73 in the large standards: a rear that lengthens with the load, not
  the step, not S310, not diffusion). The soft prior needs no choice of peaks, keeps the fits (O₂'s
  standards keep their τ1), and does not bias H₂ when V/F is off (the hold: −0.18 %) (§3.3–3.4).
- **The analytic start on the pulses:** the sawtooth as gc-starts found (fragile B 4 (2) → 1 (0)); its
  estimator moves H₂'s noise RMS by 3–5 %. The τ1 prior narrows the noise tails (RMS ×0.79–0.84 against
  the shape's generic start) and widens B's bulk (IQR ×1.11–1.16), with the false rate unchanged and
  more power (§2).
- **Below the 20 × gate there is nothing to mend:** no fragile run at 10–20 × for the sawtooth and
  `p2d`; the fragile ones left are at ≥ 20 × or the O₂ standards' absent H₂ (§4).
- **The step** (valve 3's switch, likely) at 304.8 s in A and 305.6 s in B and the standards, ±0.4 s
  within each (§3.5).
- **The method needs four inputs** for the prior (loop volume, column flow, split ratio, purge; empty:
  no prior, the same engine as with the analytic start alone), through the shared numeric helper (§6).

## 1. The three shapes and the two starts (`gc-starts/scripts/free.mjs`, `scripts/snr.mjs`)

Each shape with today's priors and limits for every peak (S310 included; gc-fragile pulse.md §8 and
load.md §5.1), no coupling, ftol 1e−6 and the S310 rebound; the generic start against gc-starts'
analytic start (its rule: the peaks above 20 × the window's noise from their raw shape, the step at
its prior, the baseline and the areas' x_scale generic; `cs,csWinSteps`), its relations calibrated
on each shape's own family by `family.mjs`:

| class (`CS_MAPS`) | the unit shape | largest error: lr1, ln(W50/σ), apex offset, ln(Hσ/A) | asymmetry range a |
|---|---|---:|---:|
| `psaw` (gc-starts) | W/σ 3, ρ 0.5 | 0.078, 2.2e−3, 0.018, 1.9e−3 | 0.07–0.94 |
| `p2c` (§7) | W/σ 3, the joint at 0.5, q₀ and q₂ 0.5 | 0.096, 2.3e−3, 0.024, 2.2e−3 | 0.06–0.86 |
| `p2d` (new) | W/σ 3, the joint at 0.5, q₀ 0.5 | 0.088, 2.4e−3, 0.021, 2.2e−3 | 0.08–0.91 |
| `pte` (new) | τp/σ 1, W/σ 4 | 0.15, 9.1e−3, 0.045, 7.9e−3 | 0.32–0.97 |

The free fits with their seven twins and their varied starts (gc-starts' `free.mjs`, each start
against the same shape's generic start; A / B / the standards):

| shape, start | fragile (≥ 1 sd) | cost lower / higher by > 1 (Σ) | > 1 above the best known | varied starts within 1 | restarted (won) | evaluations × |
|---|---:|---:|---:|---:|---:|---:|
| sawtooth, generic | 0 (0) / 4 (2) / 10 (10) | — | 3 / 5 / 12 | 116 / 272 / 4 | 4 (3) / 15 (12) / 15 (11) | 1 / 1 / 1 |
| sawtooth, analytic | 0 (0) / 1 (0) / 6 (5) | 1/1 (+48) / 1/6 (+28) / 7/4 (−1 525) | 3 / 9 / 11 | 113 / 280 / 7 | 4 (3) / 15 (10) / 8 (4) | 0.98 / 0.84 / 0.82 |
| **sawtooth, analytic, τ1's soft prior at V/F (§3.3)** | **0 (0) / 2 (1) / 7 (7)** | 1/92 (+391) / 1/198 (+1 186) / 5/13 (−1 234) | **0 / 5 / 6** | **118 / 289 / 10** | 4 (2) / 16 (9) / 10 (3) | 0.92 / 0.90 / 0.83 |
| `p2d`, generic | 2 (0) / 11 (2) / 13 (10) | — | 6 / 18 / 14 | 109 / 237 / 3 | 4 (4) / 11 (2) / 9 (7) | 1 / 1 / 1 |
| `p2d`, analytic | 3 (1) / 9 (1) / 11 (9) | 2/3 (+147) / 2/8 (−1) / 8/2 (−531) | 7 / 23 / 12 | 102 / 263 / 4 | 6 (5) / 11 (5) / 7 (3) | 1.01 / 0.97 / 0.53 |
| `p2d`, generic, H₂'s τ1 held at V/F (§3) | 2 (1) / 12 (4) / 13 (10) | 2/70 (+232) / 4/184 (+1 282) / 6/11 (−257) | 6 / 13 / 10 | 111 / 264 / 3 | 4 (4) / 12 (4) / 8 (6) | 0.96 / 0.87 / 0.84 |
| `p2d`, analytic, τ1's soft prior at V/F | 1 (0) / 3 (1) / 9 (8) | 0/89 (+393) / 2/188 (+1 112) / 6/9 (+1 167) | 4 / 6 / 6 | 107 / 287 / 11 | 6 (4) / 12 (4) / 8 (3) | 0.99 / 0.97 / 0.56 |
| `p2d`, analytic, H₂'s τ1 held at V/F | 5 (0) / 8 (0) / 9 (7) | 2/69 (+234) / 3/187 (+1 314) / 9/8 (−766) | 6 / 19 / 8 | 106 / 268 / 7 | 5 (5) / 12 (5) / 8 (2) | 0.96 / 0.84 / 0.51 |
| truncated exponential, generic | 0 (0) / 19 (1) / 10 (6) | — | 27 / 39 / 12 | 85 / 149 / 2 | 4 (2) / 11 (6) / 13 (5) | 1 / 1 / 1 |
| truncated exponential, analytic | 5 (1) / 7 (2) / 10 (8) | 16/4 (+7) / 16/9 (−45) / 6/7 (+41 176) | 16 / 28 / 7 | 79 / 213 / 10 | 8 (7) / 10 (7) / 13 (5) | 1.06 / 0.78 / 1.88 |

(v626, today's shape, for scale: fragile 5 (2) / 12 (8) / 8 (8), the same harness and data, gc-starts
§4; with gc-starts' rule 6 (3) / 5 (2) / 5 (5).)

- **The sawtooth takes the analytic start as gc-starts found** (B's fragile fits 4 (2) → 1 (0), the
  standards 10 → 6, the evaluations ×0.84 and ×0.82), now on the harness of d12ddc0.
- **`p2d` gains less:** its generic start already lands well (it has the jump), and the analytic one
  trades a few fits each way (fragile 2 / 11 / 13 → 3 / 9 / 11), with the standards' evaluations
  halved (×0.53) and their minima lower in 8 of 10 changed fits (Σ −531).
- **The truncated exponential gets worse in the standards** (one standard to a minimum higher by
  4·10⁴, evaluations ×1.88): its decay and τ1 swap (load.md §5.1), and the start lands on either side.
- **The minima:** the sawtooth stays the shape with the fewest competing minima (3 / 5–9 / 11–12
  above the best known); `p2d` has 6–7 / 18–23 / 12–14, the truncated exponential 16–27 / 28–39.

**By the gas peak's height over the noise** (`snr.mjs`; fragile gas peaks, ≥ 1 sd in brackets, of the
peaks in each class; runs: A and B together):

| shape, start | runs, < 10 × | 10–20 × | ≥ 20 × | standards, < 10 × (the O₂ standards' absent H₂) | ≥ 20 × |
|---|---:|---:|---:|---:|---:|
| sawtooth, generic | 2 (1) of 47 | 0 of 38 | 4 (1) of 755 | 8 (5) of 19 | 10 (9) of 22 |
| sawtooth, analytic | 0 of 47 | 0 of 38 | 2 (0) of 755 | 4 (4) of 19 | 6 (4) of 22 |
| sawtooth, analytic, τ1's soft prior | 1 (1) of 47 | 0 of 38 | 2 (0) of 755 | 6 (5) of 19 | 6 (5) of 22 |
| `p2d`, generic | 2 (1) of 48 | 0 of 37 | 14 (1) of 755 | 11 (7) of 19 | 12 (10) of 22 |
| `p2d`, analytic | 2 (0) of 48 | 0 of 37 | 12 (2) of 755 | 8 (5) of 19 | 10 (8) of 22 |
| `p2d`, analytic, τ1's soft prior | 0 of 47 | 0 of 38 | 5 (1) of 755 | 8 (6) of 19 | 9 (8) of 22 |
| `p2d`, generic, H₂'s τ1 held | 5 (3) of 48 | 1 (0) of 37 | 17 (3) of 755 | 10 (7) of 19 | 13 (9) of 22 |
| `p2d`, analytic, H₂'s τ1 held | 2 (0) of 48 | 1 (0) of 37 | 11 (0) of 755 | 8 (3) of 19 | 8 (7) of 22 |
| truncated exponential, generic | 1 (0) of 47 | 3 (1) of 38 | 19 (0) of 755 | 9 (6) of 19 | 9 (6) of 22 |
| truncated exponential, analytic | 3 (2) of 47 | 2 (1) of 38 | 12 (0) of 755 | 8 (5) of 18 | 10 (8) of 22 |

## 2. The estimator, shape by shape (`gc-starts/scripts/noise.mjs`)

The analytic start's estimator check (gc-starts §3), shape by shape: each shape's full integration
with the analytic start against the same shape's with the generic start (the noise fits sit on the
same pieces; paired bootstrap over the chromatograms within their files; `*` an interval that
excludes 1, or 0 for the shift), and the synthetic blanks at the app's own threshold (gc-starts'
`synth.mjs`: 2 chromatograms a file, today's shape at its best known minimum as the generator, 10
blanks each with 4 noise fits, as the app decides):

| shape: analytic against generic | series | KS p < 0.05 | pooled T: H₂; O₂ | U: H₂, O₂ | H₂: RMS, IQR, 95th percentile, median shift | O₂: RMS, IQR, 95th percentile, median shift | the gas left out started analytically |
|---|---|---:|---:|---:|---:|---:|---:|
| sawtooth | A | 0 of 6 | ×0.95 [0.95, 1.04]; ×1.01 [1.00, 1.05] | ×1.01, ×1.01 | **1.048\***, 1.018, 0.996, **−0.012\*** | 1.013, 1.019, 0.995, 0.000 | 0 % |
| sawtooth | B | 0 of 12 | ×1.00 [0.98, 1.09]; ×0.97 [0.89, 1.00] | ×1.01, ×0.98 | **1.029\***, **1.039\***, 1.000, **−0.010\*** | 0.977, 0.994, 0.966, −0.003 | 0 % |
| **sawtooth: analytic + τ1's soft prior (sd 0.1, every gas) against generic** | A | 0 of 6 | ×0.85 [0.81, 0.86]; ×0.93 [0.92, 0.98] | ×0.81, ×0.85 | **0.801\***, 1.022, **0.820\***, **−0.027\*** | **0.785\***, 0.995, 0.953, +0.005 | 0 % |
| sawtooth: … | B | 0 of 12 | ×0.95 [0.87, 1.00]; ×0.93 [0.88, 1.05] | ×0.84, ×0.85 | **0.812\***, **1.119\***, **0.910\***, −0.012 | **0.819\***, **1.156\***, 0.964, +0.001 | 0 % |
| `p2d`: analytic + τ1's soft prior (sd 0.1, every gas) against generic | A | 0 of 6 | ×0.90 [0.79, 0.98]; ×0.96 [0.91, 1.01] | ×0.84, ×0.84 | **0.764\***, 0.980, **0.890\***, **−0.023\*** | **0.772\***, 0.984, 0.966, **+0.010\*** | 0 % |
| `p2d`: … | B | 0 of 12 | ×0.89 [0.76, 1.00]; ×0.99 [0.95, 1.04] | ×0.81, ×0.90 | **0.805\***, **1.114\***, **0.909\***, −0.003 | **0.837\***, **1.152\***, 0.983, +0.011 | 0 % |
| `p2d`: analytic + H₂'s τ1 held, against generic | A | 0 of 6 | ×0.95 [0.78, 1.00]; ×0.99 [0.99, 1.00] | ×0.87, ×1.00 | **0.777\***, 0.983, **0.908\***, **−0.019\*** | 0.998, 0.998, 0.967, −0.001 | 0 % |
| `p2d`: … | B | 0 of 12 | ×0.89 [0.79, 1.00]; ×0.98 [0.94, 1.03] | ×0.81, ×0.98 | **0.809\***, **1.117\***, **0.910\***, −0.001 | 0.964, 0.986, 0.982, −0.006 | 0 % |

And against v626 (today's shape, its generic start), the shape's own change included:

| full integration against v626 | series | KS p < 0.05 | pooled T: H₂; O₂ | U: H₂, O₂ | H₂: RMS, IQR, 95th percentile | O₂: RMS, IQR, 95th percentile |
|---|---|---:|---:|---:|---:|---:|
| sawtooth, generic | A | 0 of 6 | ×1.02 [0.95, 1.05]; ×1.07 [1.06, 1.07] | ×1.06, ×1.09 | **1.125\***, 1.011, 0.977 | **1.104\***, 1.006, 1.069 |
| sawtooth, generic | B | 0 of 12 | ×1.03 [0.98, 1.15]; ×1.02 [0.97, 1.05] | ×1.11, ×1.11 | **1.167\***, 1.006, **1.082\*** | **1.163\***, **1.033\***, 1.001 |
| **sawtooth, analytic + τ1's soft prior** | A | 0 of 6 | ×0.85 [0.82, 0.87]; ×0.99 [0.98, 1.06] | ×0.87, ×0.90 | **0.899\***, 1.030, **0.800\*** | **0.864\***, 1.019, 1.011 |
| **sawtooth, analytic + τ1's soft prior** | B | **4 of 12** | ×1.00 [0.86, 1.08]; ×0.93 [0.90, 1.02] | ×0.97, ×0.98 | **0.943\***, **1.130\***, 0.988 | 0.953, **1.198\***, 0.956 |
| `p2d`, generic | A | 0 of 6 | ×1.04 [0.92, 1.04]; ×1.10 [1.09, 1.12] | ×1.12, ×1.11 | **1.214\***, **1.048\***, 0.975 | **1.123\***, **1.058\***, **1.099\*** |
| `p2d`, generic | B | 0 of 12 | ×1.09 [0.99, 1.26]; ×1.08 [0.96, 1.19] | ×1.18, ×1.14 | **1.254\***, **1.024\***, **1.093\*** | **1.189\***, **1.037\***, **1.083\*** |
| `p2d`, analytic + τ1's soft prior | A | 0 of 6 | ×0.90 [0.82, 0.94]; ×1.05 [1.02, 1.11] | ×0.92, ×0.95 | **0.928\***, 1.026, **0.869\*** | **0.865\***, 1.038, 1.055 |
| `p2d`, analytic + τ1's soft prior | B | **5 of 12** | ×1.00 [0.80, 1.11]; ×1.07 [0.92, 1.16] | ×1.01, ×1.03 | 1.005, **1.136\***, 0.976 | 1.000, **1.201\***, **1.062\*** |

- **On the sawtooth the analytic start moves H₂'s noise areas** by 3–5 % in their RMS, as gc-starts §8
  found (now on d12ddc0's harness): T and U within ×0.95–1.01, KS 0 of 18, but the paired intervals
  of H₂'s RMS and median exclude 1 and 0.
- **The τ1 prior narrows the tails and widens the bulk, on both shapes.** Against the shape's own
  generic start, with the prior (soft or held) the noise areas' RMS falls to ×0.76–0.84 and their
  95th percentile to ×0.82–0.95 (T ×0.85–0.99, U ×0.81–0.90), while in B their interquartile range
  widens by 11–16 %.
  The prior is a constraint of the model, and the noise fits take it as every fit does: a τ1 they can
  no longer stretch over a bump of noise. Against v626 that undoes the pulses' own inflation (the
  noise areas' RMS ×1.10–1.17 for the sawtooth, ×1.12–1.25 for `p2d`, U ×1.06–1.19, with the generic
  start): with the prior, RMS ×0.86–1.01, T ×0.85–1.07, U ×0.87–1.03, but B's bulk wider (IQR
  ×1.13–1.20, KS rejecting 4–5 of 12 file and gas pairs). The thresholds fall most where the peaks
  are small and τ1 was loose (A's H₂: T ×0.85–0.90), with the false rate unchanged (below). No noise
  fit's absent gas is started analytically (0 %), as on today's shape.
- The analytic start's own share on `p2d` is not separated here (its full integration without the
  prior was dropped for the machine's time): it is folded into the candidates' rows.

**Synthetic blanks** (gc-starts' `synth.mjs`, 2 chromatograms a file: 200 blanks a gas, 60 / 120 / 20 by
series; today's shape as the generator; binomial sd about 1.6 % overall):

| rule | H₂: bias at the fitted level (%, sd) | detected at 3 sd | false rate at the app's T: all (A, B, standards) | O₂: bias | detected at 3 sd | false rate |
|---|---:|---:|---:|---:|---:|---:|
| v626 | +0.036 %, −0.04 | 62 % | 6.5 % (8.3, 5.8, 5.0) | +0.280 %, +0.54 | 23 % | 12.0 % (11.7, 7.5, 40) |
| sawtooth, generic | −0.023 %, −0.36 | 66 % | 5.5 % (5.0, 6.7, 0) | +0.011 %, 0.00 | 52 % | 9.0 % (13.3, 8.3, 0) |
| sawtooth, analytic | −0.025 %, −0.45 | 66 % | 6.0 % (3.3, 8.3, 0) | −0.003 %, −0.09 | 46 % | 8.5 % (13.3, 7.5, 0) |
| **sawtooth, analytic, τ1's soft prior** | **−0.005 %, −0.47** | **68 %** | **5.5 % (8.3, 5.0, 0)** | −0.042 %, −0.12 | **57 %** | **7.5 % (10.0, 5.8, 10)** |
| `p2d`, generic | −0.040 %, −0.67 | 68 % | 4.5 % (3.3, 5.8, 0) | −0.009 %, −0.15 | 51 % | 8.5 % (15.0, 6.7, 0) |
| `p2d`, analytic | −0.050 %, −0.75 | 68 % | 6.5 % (3.3, 6.7, 15) | −0.015 %, +0.04 | 48 % | 9.0 % (11.7, 8.3, 5) |
| `p2d`, analytic, H₂'s τ1 held | **−0.176 %, −2.00** | 72 % | 7.5 % (10.0, 5.8, 10) | −0.014 %, −0.27 | 46 % | 8.0 % (11.7, 6.7, 5) |
| **`p2d`, analytic, τ1's soft prior** | **−0.041 %, −0.62** | **71 %** | **6.5 % (10.0, 5.8, 0)** | −0.020 %, −0.22 | **60 %** | **6.5 % (8.3, 6.7, 0)** |

- **The false rates are v626's** within the binomial spread (v626's own O₂ 12 % here, with 8 of the 20
  standards' blanks: its large O₂ standards; gc-starts' run with 4 chromatograms a file gave 4.8 %).
- **The hard hold biases H₂ when the truth's τ1 is not V/F:** the generator here is today's shape, its
  τ1 its own (1.08 V/F in B), and the held fit reads H₂ 0.18 % (2 sd) low. The soft prior gives way
  (−0.04 %, as `p2d` free): **a wrong V/F (a purge, a loop off its nominal volume) costs the soft
  prior nothing and the hold a bias.**
- The power at 3 sd rises with the pulses and the prior (H₂ 68–71 %, O₂ 57–60 %, against v626's 62 %
  and 23 %): the narrower noise tails are a gain, not a cost, at the same false rate.

## 3. The injection's time scale from the method (`scripts/timescale.mjs`)

**The plumbing** (the user's schematic): the Ar EPC feeds valve 2, the 10-port with the two 0.25 mL
loops; from it the Ar goes to the back Volatiles Interface (no liner, split mode), the HP-PLOT-Q
(15 m × 0.53 mm), valve 3 (the 6-port that puts the HP-PLOT 5A molsieve in line or bypasses it), and
the TCD. The loop sits between the inlet's EPC and the VI, so it is swept by the VI's whole inlet flow:
the column's 14 mL/min plus the split vent, plus any purge the method sets. Without a purge, F = 42
mL/min for A (split 2:1) and 28 for B and the standards (1:1), and **V/F = 0.357 s (A), 0.536 s (B)**;
the valve's connection (11.4 s) empties the loop completely. A purge of p mL/min shortens V/F by
p/(42 + p) in A and p/(28 + p) in B:

| purge (mL/min) | 0 | 1 | 3 | 5 |
|---|---:|---:|---:|---:|
| V/F, A (s) | 0.357 | 0.349 (−2.3 %) | 0.333 (−6.7 %) | 0.319 (−10.6 %) |
| V/F, B and the standards (s) | 0.536 | 0.517 (−3.4 %) | 0.484 (−9.7 %) | 0.455 (−15.2 %) |

The test: hold a shape's time scale at V/F through the GC method's inputs (`vf` in gc-fragile's
harness: the loop's volume, the column's flow and each file's split ratio, `run.mjs --split2`; a
stiff row of sd 1e−4 in the length's log, the held length started at its value), against the same
shape free. The gases only: S310 does not pass through the loop (its τ1 is 0.19 s in A and B alike).

### 3.1 The free fits' time scales against V/F

Median, peaks ≥ 10 sd (the standards' large ones: H₂ > 10 000, O₂ > 1 000 in area):

| model | peak | length | A: s, / V/F | B: s, / V/F | standards: s, / V/F | (/ V/F) A over B |
|---|---|---|---:|---:|---:|---:|
| today's | H₂ | τ1 | 0.349, 0.98 | 0.578, 1.08 | 0.517, 0.97 | 0.91 |
| today's | O₂ | τ1 | 0.308, 0.86 | 0.430, 0.80 | 0.384, 0.72 | 1.07 |
| today's | H₂ | σ | 0.564, 1.58 | 0.626, 1.17 | 0.610, 1.14 | 1.35 |
| sawtooth | H₂ | τ1 | 0.371, 1.04 | 0.591, 1.10 | 0.565, 1.06 | 0.94 |
| sawtooth | O₂ | τ1 | 0.344, 0.96 | 0.456, 0.85 | 0.392, 0.73 | 1.13 |
| sawtooth | H₂ | W | 1.920, 5.38 | 1.686, 3.15 | 0.766, 1.43 | 1.71 |
| **`p2d`** | **H₂** | **τ1** | **0.357, 1.00** | **0.541, 1.01** | **0.504, 0.94** | **0.99** |
| `p2d` | O₂ | τ1 | 0.334, 0.94 | 0.447, 0.83 | 0.390, 0.73 | 1.12 |
| `p2d` | H₂ | W | 1.717, 4.81 | 2.183, 4.07 | 1.839, 3.43 | 1.18 |
| `p2d` | O₂ | W | 1.327, 3.72 | 1.454, 2.71 | 1.216, 2.27 | 1.37 |
| truncated exponential | H₂ | τ1; τp | 0.261, 0.73; 0.339, 0.95 | 0.565, 1.05; 0.648, 1.21 | 0.550, 1.03; 0.174, 0.32 | 0.69; 0.78 |
| truncated exponential | O₂ | τ1; τp | 0.211, 0.59; 0.282, 0.79 | 0.302, 0.56; 0.317, 0.59 | 0.296, 0.55; 0.300, 0.56 | 1.05; 1.34 |
| the rectangle (flat plug) | H₂ | τ1; T | 0.402, 1.13; — | 0.686, 1.28; — | 0.574, 1.07; — | 0.88 |
| all | S310 | τ1 | 0.16–0.20, 0.44–0.57 | 0.16–0.19, 0.30–0.36 | — | 1.48–1.59 |

- **[general] H₂'s first tail is the loop's washout, V/F.** `p2d` puts it at 1.00, 1.01 and 0.94 of
  V/F in A, B and the standards (A over B 0.99); today's shape and the sawtooth within 10 %. The
  pulse's width W does not follow V/F (3–5 times it, A over B 1.2–1.7), nor does σ (×1.11 between the
  series against V/F's ×1.5). S310, which bypasses the loop, keeps its τ1 in seconds (A over B
  1.5–1.6 in V/F units).
- **The purge is about 0.** The purge that would put `p2d`'s H₂ τ1 exactly at V/F is 0.0 mL/min in
  A, −0.3 in B and +1.8 in the standards; today's shape gives +1.0, −2.0, +1.0. Within ±2 mL/min,
  where V/F moves by up to 7 %.
- **[general] The rectangle a thin loop would give in plug flow (Taylor regime, Pe ~ 10³) is not what
  the data show.** At these flows the loop's Taylor dispersion is a few hundredths of V/F; a plug of
  width V/F would leave a sharp pulse. The data instead carry V/F as an exponential tail: the loop's
  content leaves as from a mixed volume, whatever mixes it (the valve's ports, the VI's volume).

### 3.2 A time scale held at V/F

χ²ᵣ of the held fit and of the same shape free (median), the cost above the free fit (median, and
how many fits by > 1), the areas against the free fit's (median %), the evaluations:

| held at V/F | A: χ²ᵣ held, free | B: χ²ᵣ held, free; cost above (fits > 1 of 300) | standards: χ²ᵣ held, free | areas against free, B: H₂; O₂ | standards: H₂; O₂ | evaluations, B |
|---|---:|---:|---:|---:|---:|---:|
| today's, τ1 of both gases | 2.940, 2.924 | 3.085, 2.574; 35.6 (287) | 11.46, 2.75 | −0.20; +0.11 % | +0.07; +0.30 % | ×0.92 |
| today's, H₂'s τ1 | 2.923, 2.924 | 3.016, 2.574; 13.2 (238) | 2.77, 2.75 | −0.21; −0.07 % | +0.07; 0.00 % | ×0.99 |
| sawtooth, τ1 of both | 2.920, 2.891 | 3.660, 2.625; 56.9 (293) | 12.42, 3.66 | −0.59; −0.42 % | −0.51; −0.37 % | ×1.09 |
| sawtooth, H₂'s τ1 | 2.904, 2.891 | 3.617, 2.625; 46.1 (258) | 3.13, 3.66 | −0.59; −0.51 % | −0.51; 0.00 % | ×1.10 |
| `p2d`, τ1 of both | 2.907, 2.879 | 2.267, 2.204; 6.5 (274) | 8.42, 2.75 | 0.00; +0.33 % | +0.08; −0.41 % | ×0.88 |
| **`p2d`, H₂'s τ1** | **2.891, 2.879** | **2.239, 2.204; 1.8 (184)** | **2.89, 2.75** | **−0.01; 0.00 %** | **+0.08; 0.00 %** | **×0.87** |
| `p2d`, H₂'s τ1, O₂'s at 0.8 V/F | 2.897, 2.879 | 2.253, 2.204; 4.2 (255) | 3.22, 2.75 | −0.01; +0.01 % | +0.08; +0.15 % | ×0.85 |
| `p2d`, H₂'s τ1, O₂'s at 0.7 V/F | 2.898, 2.879 | 2.248, 2.204; 4.8 (257) | 3.01, 2.75 | −0.02; 0.00 % | +0.08; +0.07 % | ×0.84 |
| **sawtooth + the analytic start, τ1's soft prior (sd 0.1), every gas** | 2.902, 2.892 | 2.642, 2.632; 1.8 (196) | 3.14, 3.33 | 0.00; +0.02 % | 0.00; 0.00 % | ×1.07 |
| `p2d` + the analytic start, τ1's soft prior (sd 0.1), every gas | 2.889, 2.879 | 2.225, 2.223; 1.8 (187) | 2.78, 2.88 | 0.00; +0.03 % | 0.00; −0.01 % | ×1.00 |
| `p2d` + the analytic start, τ1's soft prior (sd 0.25) | 2.883, 2.879 | 2.223, 2.223; 0.6 (122) | 2.87, 2.88 | 0.00; 0.00 % | 0.00; 0.00 % | ×1.00 |
| `p2d` + the analytic start, H₂'s τ1 | 2.889, 2.879 | 2.245, 2.223; 1.8 (186) | 3.12, 2.88 | −0.01; 0.00 % | +0.08; 0.00 % | ×0.87 |
| truncated exponential, H₂'s τ1 | 2.923, 2.906 | 2.612, 2.412; 7.7 (229) | 4.45, 4.06 | −0.14; −0.05 % | −0.13; 0.00 % | ×1.06 |
| truncated exponential, τp of both | 2.920, 2.906 | 2.661, 2.412; 13.7 (251) | 3.83, 4.06 | +0.03; +0.24 % | −0.13; −0.05 % | ×1.05 |
| `p2d`, the pulse's W | 2.924, 2.879 | 5.375, 2.204; 426 (294) | 5.78, 2.75 | +1.55; +1.55 % | +0.26; +0.14 % | ×9.00 |
| the rectangle of width V/F, its tails free | 2.925, 2.911 | 5.584, 4.831 (the free rectangle); 136 (266) | 7.15, 5.74 | +0.72; +1.01 % | −0.02; +0.10 % | ×1.08 |
| **the comparator: the column's 14 mL/min alone (V/F 1.07 s), τ1 of both** | 5.64, 2.92 (today's) | 126.5, 2.57; 18 187 (300) | 7 609, 2.75 | +1.4; +22.3 % | +2.8; +11.2 % | ×1.85 |

- **H₂'s τ1 can be held at V/F at almost no cost** with `p2d`: χ²ᵣ +0.4 % (A) and +1.6 % (B), the
  cost 1.8 above the free fit in median, H₂ within 0.02 % in the runs, the evaluations ×0.87. In the
  standards H₂ moves by +0.08 % (their free τ1 is 0.94 V/F). With today's shape and the sawtooth the
  same hold costs 17–38 % of χ²ᵣ in B: their other lengths cannot absorb it.
- **O₂'s cannot**: held at V/F it costs little in the runs (B +3 %) but breaks the large O₂ standards
  (χ²ᵣ 8.4, O₂ −0.41 %); a factor 0.7–0.8 halves the damage without removing it (§3.4).
- **The pulse's width and the rectangle are not the injection's time scale:** held at V/F they
  double χ²ᵣ in B and move the areas by 0.7–1.6 %.
- **(c) The 14 mL/min hypothesis is rejected**: τ1 held at 1.07 s makes χ²ᵣ 5.6 in A, 125 in B,
  7 600 in the standards, and moves O₂ by +22 %, whatever the shape.

### 3.3 One rule for every gas: a soft prior, and the fragility

**The rule** (general: a new instrument with other gases needs no choice of peaks): a soft prior on
ln τ1 centred at ln(V/F) for every peak with a gas in the method, that is every peak that passes the
injector; system peaks (gas null, S310 here) get none. **Its sd: 0.1 in the log**, from the data:
- the free fits' scatter of ln(τ1/(V/F)) where τ1 is well determined, B's H₂ (233 peaks ≥ 20 × the
  noise), is 0.10 (IQR/1.35; `p2d`): a prior that narrow does not pull a well-determined τ1 off its
  data, and it holds the loose ones (A's small H₂ scatter by 0.5);
- O₂'s systematic offset (−0.18 in B, −0.32 in the large standards) costs at most ½(0.32/0.1)² ≈ 5
  in the cost of a large standard, whose data move it by hundreds: they keep their own τ1 (0.74 of
  V/F with the prior, 0.73 without); in B's runs O₂ moves from 0.84 to 0.90 of V/F for 0.1 % of χ²ᵣ;
- sd 0.25 changes nothing (the table above: the free fit to 0.002 %).

Against the H₂-only hold (§3.2, §1's tables): the same fit in A, a better one in B (`p2d` χ²ᵣ 2.225
against 2.245 and 2.223 free) and in the O₂ standards (2.78 against 2.89; the hard hold of O₂ gave
8.4 and O₂ −0.41 %), fewer fragile runs (1 (0) / 3 (1) against 5 (0) / 8 (0)), fewer fits above the
best known minimum (4 / 6 / 6 against 6 / 19 / 8), more varied starts in agreement (107 / 287 / 11
against 106 / 268 / 7), no H₂ bias where V/F is off (§2's synthetic blanks: −0.04 % against
−0.18 %); the evaluations ×0.99 / 0.97 / 0.56 against ×0.96 / 0.84 / 0.51. **The soft prior is the
rule recommended**; the hold is not needed. On the sawtooth the same prior gives fragile runs 0 (0) /
2 (1) and the standards 7 (7), against 0 (0) / 1 (0) / 6 (5) with the analytic start alone, with fewer
fits above the best known (0 / 5 / 6 against 3 / 9 / 11) and more starts in agreement (118 / 289 / 10
against 113 / 280 / 7).

**The hold, for the record:** `p2d` with H₂'s τ1 held (§1's table, each against `p2d`'s generic
start; the cost is higher by > 1 in 70 / 184 fits because the hold is a constraint, and it moves
95–101 of B's areas by ≥ 1 sd, H₂'s by −0.01 % in median):

- **With the analytic start it is the least fragile held `p2d`:** fragile runs 5 (0) in A and 8 (0) in B
  (none by 1 sd), the standards 9 (7), against 2 (0) / 11 (2) / 13 (10) free with the generic start
  and 3 (1) / 9 (1) / 11 (9) free with the analytic one; the evaluations ×0.96 / 0.84 / 0.51.
- **The start must sit at the held value.** Started at the analytic start's own τ1 (from the
  asymmetry), the stiff row pulled every path its own way and B's large H₂ peaks became fragile (19
  of 233 at ≥ 20 ×, 17 by 1 sd); started at V/F, 3 (0). The held length starts where it is held.

### 3.4 Why O₂'s τ1 sits below V/F

O₂'s τ1 / V/F (median): A 0.86–0.96, B 0.80–0.85, the O₂ standards 0.72–0.73 (today's, the sawtooth,
`p2d`). Spearman ρ of O₂'s τ1 with what it could trade with:

| model | set | τ1 / V/F | ρ: O₂'s area | the step's height | S310's area | O₂'s w2 | O₂'s σ |
|---|---|---:|---:|---:|---:|---:|---:|
| today's | B | 0.80 | 0.17 | 0.24 | −0.04 | 0.04 | −0.27 |
| today's | O₂ standards | 0.72 | −0.89 | −0.79 | −0.90 | −0.98 | 0.02 |
| `p2d` | B | 0.83 | 0.19 | 0.16 | 0.04 | 0.15 | −0.47 |
| `p2d` | O₂ standards | 0.73 | −0.79 | −0.70 | −0.74 | −0.96 | −0.83 |

- **Not the step, not S310, in the runs:** B's O₂ τ1 is unrelated to the step's height or S310's
  area (|ρ| ≤ 0.24), and holding it at V/F moves the step by 0.05 and S310 by 0.02 % of O₂ (`p2d`).
- **In the runs it is weakly determined:** at O₂'s 100–400 in area, holding its τ1 at V/F, at 0.8 or
  at 0.7 of it changes χ²ᵣ by 1–3 %; σ and the pulse take the difference.
- **In the standards it is a load effect:** O₂'s τ1 shortens with its area (ρ −0.79 to −0.89) while
  its second tail grows (ρ of τ1 with w2 −0.96 to −0.98). That is gc-fragile load.md §1.3's rear,
  longer at 5 % of the height as the load grows (R05 +5 % over 1 400–96 500): the fit splits a rear
  that is not one exponential into a shorter τ1 and a heavier second tail. **[this instrument]**
- **Not diffusion in the loop:** Taylor dispersion would lengthen O₂'s tail against H₂'s (the slower
  diffusing gas disperses more in the Taylor regime), the opposite of what is seen, and it is a few
  hundredths of V/F at these flows anyway.
- So a fixed O₂ τ1 is not what the data support: in the runs it costs little either way, in the
  standards it fights a rear that changes with the load.

### 3.5 The baseline step's time

The step (valve 3's switch, likely) at t₀ (median [25 %, 75 %]): A 304.8 s [304.4, 305.2] (files'
medians 304.69–304.87), B 305.6 s [305.3, 306.0] (305.33–306.05), the standards 305.6–306.1 s, in
every shape. **Consistent within each series** (±0.4 s from injection to injection, the files within
0.2 s in A and 0.7 s in B), **0.8 s later in B than in A**: the two methods switch the valve at
different times, or the step's place trades with B's later retention (+0.2–0.3 s). The prior
(305.6 ± 0.6 s) is B's; A sits 1.3 of its sd before it.

## 4. The peaks below the gate

The peaks below 20 × the noise keep the generic start (gc-starts §2: a lower gate lets the gas a noise
fit leaves out through on a bump of noise, 8 % (A) and 25 % (B) at 5 ×, and that moved T). Where are
the fragile fits left (§1's second table)?

- **In the runs, at 10–20 × the noise: none** for the sawtooth and `p2d`, with either start (0 of 37–38
  peaks); 2–3 of 38 for the truncated exponential. Below 10 ×: 0–2 of 47–48. The remaining fragile run
  peaks are at 20 × and above (2–14 of 755), where the analytic start already applies: they are the
  shapes' own competing minima, not a start problem.
- **In the standards, below 10 ×: the absent H₂ of the O₂ standards** (4–11 of 18–19). Its "area" is
  noise; a twin moves it by its own sd. No start reaches it, and it is not reported (decideSeries
  shows those standards' O₂ from the refit without H₂).
- **So the partial start (σ alone from W50, for 10–20 ×) is not tried:** there is no fragile fit for
  it to mend, and every lowering of the gate is a new channel for the estimator (gc-starts §3). The
  20 × gate stays, one rule for every fit.

## 5. The verdict: one configuration against v626

Each candidate's full integration (the noise plans, noise fits, refits; decideSeries) against v626's,
by series (`verdict.mjs`; T and U a run file's pooled ones, median [range] over the series' files;
the standards each their own T):

| configuration | series | χ²ᵣ (> 4) | T: H₂; O₂ | U: H₂ | reported H₂ moved ≥ 1 sd (of n); median change | reported O₂ | decisions changed |
|---|---|---:|---:|---:|---:|---:|---:|
| sawtooth, analytic | A | 2.90 (4) | ×0.99 [0.90, 1.06]; ×1.09 [1.07, 1.11] | ×1.09 | 5 (109); −0.32 % | 4 (119); −0.28 % | 1 |
| | B | 2.63 (17) | ×1.02 [0.98, 1.24]; ×0.97 [0.93, 1.01] | ×1.12 | 13 (283); −0.03 % | 19 (300); −0.50 % | 2 |
| | standards | 3.34 (8) | ×0.98; ×1.02 | — | 4 (4); +0.17 % | 13 (21); −0.01 % | 1 |
| **sawtooth, analytic, τ1's soft prior** | A | 2.90 (4) | ×0.85 [0.82, 0.87]; ×0.99 [0.98, 1.06] | ×0.87 | 7 (109); −0.34 % | 6 (119); −0.17 % | 1 |
| | B | 2.64 (18) | ×1.00 [0.86, 1.08]; ×0.93 [0.90, 1.02] | ×0.97 | 30 (283); −0.02 % | 39 (300); −0.47 % | 4 |
| | standards | 3.22 (8) | ×1.00; ×0.93 | — | 3 (4); +0.14 % | 14 (21); −0.01 % | 1 |
| `p2d`, generic | A | 2.88 (4) | ×1.04 [0.92, 1.04]; ×1.10 [1.09, 1.12] | ×1.12 | 9 (109); −0.53 % | 5 (119); −0.34 % | 1 |
| | B | 2.20 (14) | ×1.09 [0.99, 1.26]; ×1.08 [0.96, 1.19] | ×1.19 | 161 (283); −0.16 % | 29 (300); −0.45 % | 5 |
| | standards | 2.89 (3) | ×1.09; ×0.97 | — | 4 (4); −0.04 % | 12 (21); −0.03 % | 2 |
| `p2d`, analytic, τ1's soft prior | A | 2.89 (4) | ×0.90 [0.82, 0.94]; ×1.05 [1.02, 1.11] | ×0.92 | 8 (109); −0.46 % | 9 (119); −0.25 % | 1 |
| | B | 2.23 (14) | ×1.00 [0.80, 1.11]; ×1.07 [0.92, 1.16] | ×1.00 | 161 (283); −0.14 % | 41 (300); −0.36 % | 2 |
| | standards | 2.93 (5) | ×1.04; ×1.02 | — | 4 (4); −0.04 % | 15 (21); −0.03 % | 3 |
| `p2d`, analytic, H₂'s τ1 held | A | 2.90 (4) | ×0.92 [0.81, 0.98]; ×1.10 [1.08, 1.11] | ×0.94 | 7 (109); −0.55 % | 4 (119); −0.32 % | 1 |
| | B | 2.25 (13) | ×1.01 [0.83, 1.12]; ×1.07 [0.94, 1.12] | ×0.99 | 179 (283); −0.16 % | 39 (300); −0.42 % | 2 |
| | standards | 2.93 (5) | ×1.01; ×0.98 | — | 3 (4); +0.04 % | 13 (21); −0.03 % | 2 |

(v626: χ²ᵣ 2.92 / 2.57 / 2.75; fragile 5 (2) / 12 (8) / 8 (8). The decisions changed are all
borderline: within a few % of T, as gc-fragile and gc-starts found for every change of path.)

**The calibration** (gc-analytic's `compare.mjs`: Δslope / SE of the `CALS_filtrato` lines, k / its sd,
over the run files; k exists in B only):

| configuration | O₂ line | H₂ line through 0 | H₂ line, the O₂ standards as blanks | k: H₂, O₂ | KS p < 0.05 (of 20) | evaluations, total |
|---|---:|---:|---:|---:|---:|---:|
| sawtooth, analytic | 0.07 | 0.78 | **2.27** | 1.38, 0.97 | 1 | ×0.84 |
| **sawtooth, analytic, τ1's soft prior** | 0.15 | 0.76 | **2.12** | 1.31, 1.03 | 6 | ×0.87 |
| `p2d`, generic | **1.96** | 0.22 | 0.67 | **8.37**, 1.32 | 1 | ×1.57 |
| `p2d`, analytic, τ1's soft prior | 0.30 | 0.21 | 0.62 | **8.26**, 1.52 | 7 | ×1.45 |
| `p2d`, analytic, H₂'s τ1 held | 0.30 | 0.21 | 0.58 | **8.45**, 1.62 | 3 | ×1.29 |

**The six largest standards** (the reported area against v626's, % and in its sd; the free fit's χ²ᵣ):

| standard | gas | v626: area, χ²ᵣ | sawtooth, analytic, soft prior | `p2d`, analytic, soft prior | `p2d`, generic |
|---|---|---:|---:|---:|---:|
| #1 | H₂ | 33 974, 2.17 | +0.24 %, 10.9; 5.91 | −0.04 %, −1.9; 2.58 | −0.04 %, −1.9; 2.59 |
| #2 | H₂ | 33 722, 2.51 | +0.17 %, 7.6; 6.12 | −0.04 %, −1.9; 2.87 | −0.04 %, −2.1; 2.89 |
| #3 | H₂ | 33 773, 2.76 | +0.12 %, 5.3; 5.30 | −0.06 %, −2.6; 2.97 | −0.06 %, −2.8; 2.97 |
| #16 | O₂ | 98 193, 3.52 | +0.11 %, 12.9; 16.2 | −0.03 %, −3.1; 4.79 | −0.03 %, −3.3; 4.78 |
| #17 | O₂ | 96 487, 3.72 | +0.07 %, 14.4; 19.8 | −0.09 %, −17.6; 4.41 | **−1.00 %, −197; 2.91** |
| #18 | O₂ | 95 897, 4.82 | −0.03 %, −5.6; 17.1 | −0.15 %, −28.8; 4.69 | **−0.82 %, −160; 3.60** |

**The cost** (gc-starts' `bench.mjs`: 20 chromatograms, their noise fits capped at 4 a gas, engines
interleaved on one thread, 3 rounds; each one's time over v626's; two benches, their common engines
within 3 %):

| configuration | all | run files | standards |
|---|---:|---:|---:|
| sawtooth, generic | ×1.06 | ×1.32 | ×0.53 |
| sawtooth, analytic | ×1.02–1.07 | ×1.23–1.27 | ×0.63–0.66 |
| **sawtooth, analytic, τ1's soft prior** | **×0.99** | **×1.18** | **×0.62** |
| `p2d`, generic | ×2.30 | ×2.65 | ×1.58 |
| `p2d`, analytic | ×2.20 | ×2.66 | ×1.16 |
| `p2d`, analytic, H₂'s τ1 held | ×1.99 | ×2.49 | ×0.97 |
| `p2d`, analytic, τ1's soft prior | ×2.22–2.32 | ×2.51–2.60 | ×1.63–1.65 |

### The verdict

**One configuration: the sawtooth for every peak, the analytic start (gc-starts' rule, the 20 × gate),
τ1's soft prior at the method's V/F (sd 0.1 in the log, every peak with a gas), ftol 1e−6 and the
S310 rebound** (`psaw,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1`). Against v626, by series:

- **Cost: ×0.99** (the run files ×1.18, the standards ×0.62), within the user's ×2.
- **Fragile fits: 0 (0) in A, 2 (1) in B, 7 (7) in the standards**, against v626's 5 (2) / 12 (8) /
  8 (8); the fewest fits above their best known minimum in the runs (0 / 5) and the most starts in
  agreement there (118 / 289) of every configuration tested.
- **The estimator:** T ×0.85 (A's H₂, where τ1 was loose) to ×1.00, U ×0.87–0.98, the noise areas'
  tails narrower (RMS ×0.86–0.95) and B's bulk wider (IQR ×1.13–1.20, KS 6 of 20 pairs); on synthetic
  blanks the false rate 5.5 % (H₂) and 7.5 % (O₂) against v626's 6.5 % and 12.0 %, the power at 3 sd
  68 % and 57 % against 62 % and 23 %, H₂'s bias −0.005 %.
- **The calibration:** the O₂ line by 0.15 SE, k by 1.3 and 1.0 of its sd; 6 H₂ decisions, all
  borderline. **Its one cost is the sawtooth's own: the three H₂ standards read +0.12 to +0.24 %**
  (χ²ᵣ 5.3–6.1), which moves the H₂ line through 0 by 0.76 SE and, with the O₂ standards as blanks,
  by 2.12 SE; the large O₂ standards misfit (χ²ᵣ 16–20) with their areas within 0.11 %.
- **Without the method's inputs** (the fields left empty) it is the sawtooth with the analytic start
  alone: ×1.02, fragile 0 (0) / 1 (0) / 6 (5), KS 1 of 20, the same calibration.

**`p2d` is the better model and over the budget.** With the analytic start and the same soft prior it
fits every standard (the H₂ standards −0.04 to −0.06 %, χ²ᵣ 2.6–3.0; the lines by 0.21–0.62 SE) and
B's runs best (χ²ᵣ 2.23 against 2.57), and the analytic start mends `p2d`'s refits of the largest O₂
standards (−1.0 % and −0.8 % with the generic start, the O₂ line by 1.96 SE; −0.09 % and −0.15 % and
0.30 SE with it). But it takes **×2.2–2.3 of v626's time (the run files ×2.5–2.6)**, and it moves k by
8 of its sd (B's large H₂ runs −0.14 %, the H₂ standards −0.04 %: the runs against the standards by
0.1 %). If the user's budget allows ×2.5, or `p2d`'s evaluation is made faster in the engine (as
pulse.md §6 made the sawtooth's), it is the configuration to take for the large standards.

**Not:** the truncated exponential (§1: the most competing minima, the analytic start sends a standard
to a minimum 4·10⁴ higher); a held τ1 (§3.3: the soft prior does as well without a choice of peaks and
without a bias when V/F is off); the 14 mL/min reading of F (§3.2); the partial start below the gate
(§4).

## 6. Implementation plan (`tcd-8`, one engine change)

One engine change, `ENGINE_ID` `tcd-8`, with no `tcd-9` after it: the shape, the start, the τ1 prior
and the rebound land together, each project's results redone from its data as it opens (CLAUDE.md's
rule: no result of `tcd-7` kept, no code kept for the old shape).

**In `gc-tcd.js`:**
1. **The peak shape: the sawtooth for every peak**, S310 included (gc-fragile pulse.md §8): an
   asymmetric triangular pulse of width W with its apex at ρW, ⊗ the Gaussian ⊗ the two tails, in
   closed form as three ramp responses (`pwlAtoms` and `pwlShape` of gc-fragile's `fit-core.part.js`,
   the sawtooth's branch, with its analytic derivatives; pulse.md §8.2's plan). Its slots keep
   `NP` 8: A, μ, ln σ, ln(W/σ), ρ, ln(τ1/σ), ln((τ2 − τ1)/σ), w2; `SHAPE`'s priors and limits as
   today's for the tails and σ's prior, σ within 0.05–1.2 s, ln(W/σ) ln 3 ± 1 within ln 0.05 … ln 8,
   ρ 0.5 ± 0.3 within 0.02–0.98.
2. **The analytic start** (gc-starts §10, items 1–2), with the sawtooth's class of `CS_MAPS` (`psaw`,
   `family.mjs`'s numbers) in place of today's classes R and L (no second Gaussian: no side rule): the
   peaks above 20 × the window's noise from their raw shape, the step at its prior, the baseline and
   the areas' x_scale generic.
3. **The τ1 prior from the method:** a prior row w·(ln τ1 − ln(V/F))/0.1 for every peak with a gas in
   the method (the peaks that pass the injector; a system peak, gas null, none), V the loop's volume,
   F the flow through the inlet, column × (1 + split ratio) + purge; beside today's prior on
   ln(τ1/σ), not in place of it. Those peaks' τ1 starts at V/F (the generic and the analytic start
   alike: §3.3). About 15 lines in `windowProblem` (fit-core's `vf`, without its research options:
   the hold, the factors, the comparator flow).
4. **The rebound** (gc-fragile §5.2: S310 refitted ≥ 0 where it comes out negative) and **ftol 1e−6**
   in the least-squares pass (pulse.md §8).
5. The header's history, `ENGINE_ID` `tcd-8`; `sw.js`'s `CACHE` with the app's version.

**The GC method's inputs** (a UI change: the GC method's panel, each field through the app's one
shared numeric helper, '.' or ',' as the decimal mark, rewritten in the app's format on Enter or on
leaving the field):

| input | unit | default | what it does |
|---|---|---|---|
| sample loop volume | mL | empty | V |
| column flow | mL/min | empty | with the split ratio and the purge, F = column × (1 + split) + purge |
| split ratio | (x:1) | empty | 0 for splitless |
| inlet purge (septum or other flows through the inlet) | mL/min | 0 | here 0 ± 2 from the data (§3) |

- **With any of the loop's volume, the column's flow or the split ratio empty, there is no τ1 prior**:
  the engine is the sawtooth with the analytic start alone (§5: ×1.02, fragile 0 (0) / 1 (0) / 6 (5),
  the same calibration), and τ1 starts as the start makes it. An old project has none of these inputs:
  opened, it is integrated so (CLAUDE.md: a new parameter takes its default), and gains the prior when
  the user fills them in.
- A wrong input costs little: the prior gives way where the data hold τ1 (§2: no bias on synthetic
  blanks whose τ1 is not V/F; O₂'s large standards keep 0.74 of V/F). A purge of up to a few mL/min
  left out moves V/F by up to 10 % (§3), the prior's own sd.
- The four values are the GC method's, the same for every chromatogram of a file, and enter the
  method's key (`DEFAULT_METHOD`'s JSON) as `null` (the purge 0).

**Tests** (`npm run test:update` for the goldens: `tests/golden/tcdengine.json`, the engine's hash in
`tests/gctcd-engine.test.mjs`, `tests/golden/integmodel.json`; new, synthetic):
- the sawtooth against central differences (all eight slots) and its area 1 (gc-fragile's
  `plugcheck.mjs`);
- the analytic start on a synthetic sawtooth peak: area within 5 %, σ within 10 % (gc-starts §1,
  `family.mjs --check` regenerating the `psaw` class);
- the τ1 prior: on a synthetic window with V, F given, a weakly determined τ1 drawn to V/F; with the
  inputs empty, the result the same as without the prior;
- the absent gas below the gate keeps the generic start (the estimator's guard); S310 negative →
  refitted ≥ 0; a nudge of 1e−9 to the start leaves the result unchanged on synthetic windows.

**Acceptance before the push:** gc-starts' `free.mjs`, `noise.mjs` and gc-analytic's `compare.mjs` on
the user's data against `tcd-7`, as §5 here (every paired interval of the estimator as in §2, the
decisions, the lines and k as in §5), and the bench under ×2 (here ×0.99).

**If `p2d` is taken instead** (a budget of ×2.5, §5): item 1 becomes gc-fragile's two-slope pulse
ending at 0 (load.md §5.1: the jump at the front, `NP` 9 with q₀, its priors W/σ ln 3 ± 1, u 0.5 ±
0.3, q₀ 0.5 ± 5 within 0–100), item 2 takes `CS_MAPS`' `p2d` class; the rest is the same.

## 7. The comparison table (`scripts/table.mjs`)

Every configuration's free fits on the user's data (no noise fit, no refit), with its seven twins;
the areas against v626's free fit. **χ²ᵣ**: the window's for the standards (a standard's window holds
one large gas); for the runs a **local χ²ᵣ over μ ± 3 FWHM of each fitted peak** (the residuals over
the noise, squared, summed over the points there and divided by their number; FWHM from the fitted
component), so that H₂ (≈ 287 s), O₂ (≈ 302 s) and S310 (≈ 310 s) get their own. The runs' columns
take the peaks ≥ 10 sd in v626's fit, S310's area column where v626's S310 is ≥ 10 sd. **Fragile**:
a twin moving that peak's area by more than 0.1 of its sd or its sd by 0.1 of itself (≥ 1 sd in
brackets), counted under the peak that moves (a window can count under more than one); H₂ in the 3
H₂ standards, O₂ in the 18 O₂ standards, every run's H₂ and O₂, every window's S310. **Time**:
gc-starts' bench (20 chromatograms with their noise fits capped at 4 a gas, interleaved, 3 rounds;
another agent's benches shared the machine, so the ratios carry a few % of noise: the sawtooth's was
×0.99 in §5's quieter bench). **Best known minimum**: on each window the fit of lowest χ²ᵣ among
every free-fit run made for this table (v626's fit, its 7 twins and gc-fragile's 5-pass multi-start;
each pulse row's fit, 7 twins and 5 varied starts; the sawtooth's and `p2d`'s generic fits), its
areas and χ²ᵣ. Cut for the CPU: the truncated exponential, `p2a`, `p2b`, today's varied starts and a
multi-start on the pulses.

| configuration | time: all, run files | H₂ standards: χ²ᵣ median, max; ΔA % median [range] | O₂ standards: the same | runs' H₂, A / B: local χ²ᵣ; ΔA % | runs' O₂, A / B | S310, runs / standards: local χ²ᵣ; ΔA % median [range]; negative before the rebound | fragile: H₂ standards / O₂ standards / runs' H₂ / runs' O₂ / S310 |
|---|---:|---:|---:|---:|---:|---:|---:|
| v626 | ×1, ×1 | 2.51, 2.76; 0 | 2.75, 5.73; 0 | 2.02; 0 / 3.20; 0 | 1.79; 0 / 1.38; 0 | 2.08; 0; 4 / 2.48; 0; 1 (no rebound: left negative) | 0 (0) / 8 (6) / 15 (4) / 15 (8) / 19 (6) |
| sawtooth, analytic + τ1 prior | ×1.15, ×1.34 | 5.91, 6.12; +0.17 [+0.12, +0.24] | 3.08, 20.8; −0.01 [−1.79, +0.12] | 2.03; −0.34 / 3.36; −0.02 | 1.69; −0.17 / 1.45; −0.47 | 2.05; −0.27 [−7.0, +11.5]; 1 / 3.25; −1.57 [−42, +22]; 2 | 0 (0) / 6 (5) / 1 (1) / 2 (0) / 9 (5) |
| `p2d`, analytic + τ1 prior | ×2.43, ×2.74 | 2.87, 2.97; −0.04 [−0.06, −0.04] | 2.78, 19.6; −0.03 [−1.79, +0.14] | 2.01; −0.46 / 2.06; −0.14 | 1.68; −0.28 / 1.35; −0.38 | 1.94; +0.28 [−9.6, +45]; 1 / 2.85; −0.25 [−43, +22]; 3 | 0 (0) / 9 (8) / 3 (0) / 2 (1) / 10 (9) |
| **`p2c`, analytic + τ1 prior** | ×2.35, ×2.86 | 2.87, 2.94; −0.04 [−0.07, −0.04] | 2.70, 8.69; −0.03 [−1.80, +0.12] | 1.97; −0.30 / 2.02; −0.14 | 1.58; −0.05 / 1.33; −0.28 | 1.92; +0.18 [−9.9, +63]; 2 / 2.37; +1.23 [−11, +65]; 2 | 2 (0) / 10 (7) / 36 (5) / 29 (6) / 23 (8) |
| `p2c`, generic | ×2.53, ×2.79 | 2.89, 2.94; −0.04 [−0.08, −0.04] | 2.73, 5.73; −0.03 [−1.61, +0.08] | 1.94; −0.33 / 2.02; −0.15 | 1.58; −0.21 / 1.27; −0.33 | 1.91; +0.15 [−7.4, +596]; 2 / 2.36; +0.41 [−40, +97]; 7 | 0 (0) / 13 (10) / 53 (10) / 43 (9) / 36 (12) |
| best known minimum | — | 2.51, 2.76; 0.00 | 2.54, 5.73; −0.05 [−1.61, +0.12] | 1.94; −0.33 / 2.00; −0.15 | 1.54; −0.21 / 1.27; −0.34 | 1.91; +0.21 [−7.4, +596]; 2 / 2.09; 0.00 [−11, +820]; 6 | — |

(The best known minimum comes from `p2c`'s runs in 384 of the 441 windows: 310 from its generic start
and its twins and varied starts, 74 with the analytic start and the prior; then gc-fragile's
multi-start of today's shape 19, `p2d` 25, v626 12, the sawtooth 1. Its H₂ standards are v626's own
fits. S310's area ranges are wide where v626's S310 is small against its sd.)

`p2c` (gc-fragile load.md §5.1's variant c, both heights free) against itself, the generic start and
the analytic start with the prior (gc-fragile's `minima.mjs` and `shape.mjs`, runs):

| `p2c` | competing minima (varied starts) | varied starts all within 1 | single run > 1 above its best | fragile (any move > 0.1, ≥ 1 sd) | heights at their limit 0: q₀, q₂ (of 315) | most correlated pair | fits with a pair > 0.99 (of 105) | JᵀJ condition |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| generic | 159 | 265 | 45 | 67 (14) | 35, 69 | W–q₂ 0.82 | 40 | 4.7·10⁷ |
| analytic + τ1 prior | 102 | 323 | 27 | 47 (10) | 32, 67 | σ–τ1 0.92; W–q₂ 0.81 | 41 | 4.6·10⁷ |

- **The analytic start and the prior take about a third off `p2c`'s fragility, not its redundancy.**
  Competing minima 159 → 102, single runs above their best 45 → 27, fragile run H₂ 53 (10) → 36 (5),
  O₂ 43 (9) → 29 (6), S310 36 (12) → 23 (8). But its heights sit at 0 as often (q₀ 32, q₂ 67 of 315
  peaks), W and q₂ stay correlated at 0.81 and 41 of 105 fits keep a pair above 0.99: the redundancy
  is the model's, and no start removes it. (gc-fragile's 152 minima and 43 fragile were `p2c` without
  ftol 1e−6 and the rebound; here 159 and 67 (14) by its any-move rule.)
- **`p2c` is the best known minimum almost everywhere** (384 of 441 windows; its generic fits' run
  areas within 0.01 % of it, with the analytic start and the prior A's O₂ 0.16 % higher), at
  ×2.4–2.5 of v626's time and with 15–36 times the sawtooth's fragile run peaks.
- **The sawtooth is the farthest from the best**: the H₂ standards at χ²ᵣ 5.9 against 2.5 and +0.17 %,
  B's H₂ at a local χ²ᵣ of 3.36 against 2.00, B's O₂ −0.47 % against −0.34 %. `p2d` is within 0.15 %
  of the best known in every area column, at the cost of `p2c` but with the fragility of the sawtooth.
- **Today's v626 is the best on the H₂ standards** (χ²ᵣ 2.51, the best known there) and poor on B's H₂
  (local 3.20; the sawtooth 3.36, the two-slope pulses 2.02–2.06). S310 comes out negative before the
  rebound in 1–3 windows with every pulse (v626, without the rebound, leaves 5 negative); its local χ²ᵣ
  in the standards is lowest with `p2c` (2.37) and highest with the sawtooth (3.25).

## 8. Scripts

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (OUT) and prints only aggregates, counts and file names.

| script | what it does |
|---|---|
| `scripts/timescale.mjs` | §3: the free fits' time scales against V/F by series and peak; a held scale against the same shape free; O₂'s τ1 against what it may trade with; the baseline step's time |
| `scripts/snr.mjs` | §1, §4: the fragile gas peaks by their height over the noise (< 10, 10–20, ≥ 20 ×) |
| `scripts/verdict.mjs` | §5: a full integration against v626's by series (χ²ᵣ, T, U, reported areas, decisions, cpu) and the six largest standards one by one |
| `scripts/table.mjs` | §7: the comparison table (the local χ²ᵣ by peak, the areas against v626's, the fragile fits by peak, the bench's time) and the best known minimum |
| gc-fragile `fit-core.part.js`, `engine.mjs` | the time scale held from the GC method (`vf`: `vfT1`, `vfS3`, `vfS4`, `vf14`, `vfH`, `vfO`, `vfx…`: the loop's volume, the column's flow, the split ratio, the flow that sweeps the loop, a factor, the gases it applies to), the held length started at its value |
| gc-starts `starts.part.js`, `family.mjs` | the analytic start's classes `p2d` and `pte` (`CS_MAPS`), the two-slope pulse's heights in `csUnit` |
| gc-starts `run.mjs`, `synth.mjs`, `bench.mjs` | `--split2`: the files run at a split of 2:1, each file's method with its split ratio; `synth.mjs` also the false rate by series |
| gc-starts `free.mjs` | the best known minimum by model: the shape and the time scale it holds |

With no option the engine still gives the app's doubles (gc-fragile's `check.mjs`; all 46 results of
`CALS_filtrato` and 2026.03.02 the same to the bit, on the scripts as they are here).

To reproduce, from `../gc-starts/scripts/` (DATA, OUT as there; `A2="^(2026\.03|HG)"`; `T` the seven
twins and the varied starts, `recip scale nudge nudgeM nudge7 nudge7M nudge5 startsVar`):

```sh
node family.mjs OUT --check
node run.mjs DATA OUT --spec= --save=core && node run.mjs DATA OUT --free --spec= --save=f0
G="psaw,tolF6,rebound p2d,tolF6,rebound pte,tolF6,rebound"
for m in $G; do for c in "" ,cs,csWinSteps; do for t in "" $T; do
  node run.mjs DATA OUT --free --spec=$m$c${t:+,$t} --save=f-${m//,/+}${c//,/+}${t:++$t}; done; done; done
for m in "" $G; do for v in vfT1 vfT1,vfH vfT1,vf14; do node run.mjs DATA OUT --free --spec=${m:+$m,}$v --save=f-${m:+${m//,/+}+}${v//,/+} --split2="$A2"; done; done
for s in plugr,limR,flat plugr,limR,flat,vfS3 plugr,limR,flat,vfS3,vf14 psaw,tolF6,rebound,vfS3 p2d,tolF6,rebound,vfS3 pte,tolF6,rebound,vfS3 \
         pte,tolF6,rebound,vfS4 p2d,tolF6,rebound,vfT1,vfxO0.8 p2d,tolF6,rebound,vfT1,vfxO0.7 p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.25; do
  node run.mjs DATA OUT --free --spec=$s --save=f-${s//,/+} --split2="$A2"; done
for m in p2d,tolF6,rebound,vfT1,vfH p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfH p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1 \
         psaw,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1; do for t in "" $T; do
  node run.mjs DATA OUT --free --spec=$m${t:+,$t} --save=f-${m//,/+}${t:++$t} --split2="$A2"; done; done
for s in psaw,tolF6,rebound psaw,tolF6,rebound,cs,csWinSteps p2d,tolF6,rebound; do node run.mjs DATA OUT --spec=$s --save=full-${s//,/+}; done
for s in p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfH p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1 psaw,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1; do
  node run.mjs DATA OUT --spec=$s --save=full-${s//,/+} --split2="$A2"; done
for m in psaw p2d pte; do node free.mjs OUT --base=$m+tolF6+rebound $m+tolF6+rebound+cs+csWinSteps; done
node free.mjs OUT --base=p2d+tolF6+rebound p2d+tolF6+rebound+vfT1+vfH p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfH p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1
node free.mjs OUT --base=psaw+tolF6+rebound psaw+tolF6+rebound+cs+csWinSteps psaw+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1
node noise.mjs OUT full-psaw+tolF6+rebound full-psaw+tolF6+rebound+cs+csWinSteps full-psaw+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1
node noise.mjs OUT full-p2d+tolF6+rebound full-p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 full-p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfH
node noise.mjs OUT core full-psaw+tolF6+rebound full-psaw+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 full-p2d+tolF6+rebound full-p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1
node synth.mjs OUT --specs=";psaw,tolF6,rebound;psaw,tolF6,rebound,cs,csWinSteps" --per=2
node synth.mjs OUT --specs=";p2d,tolF6,rebound;p2d,tolF6,rebound,cs,csWinSteps;p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfH" --per=2 --split2="$A2"
for s in psaw p2d; do node synth.mjs OUT --specs=";$s,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1" --per=2 --split2="$A2"; done
node bench.mjs DATA OUT --specs=";psaw,tolF6,rebound;psaw,tolF6,rebound,cs,csWinSteps;psaw,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1;p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1" --rounds=3 --split2="$A2"
for t in psaw+tolF6+rebound+cs+csWinSteps psaw+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 p2d+tolF6+rebound \
         p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfH; do
  node ../../gc-analytic/scripts/compare.mjs DATA OUT core full-$t; done
cd ../../gc-final/scripts
node snr.mjs OUT psaw+tolF6+rebound psaw+tolF6+rebound+cs+csWinSteps psaw+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 \
  p2d+tolF6+rebound p2d+tolF6+rebound+cs+csWinSteps p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 \
  p2d+tolF6+rebound+vfT1+vfH p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfH pte+tolF6+rebound pte+tolF6+rebound+cs+csWinSteps
node timescale.mjs OUT --free=f0,f-psaw+tolF6+rebound,f-p2d+tolF6+rebound,f-pte+tolF6+rebound,f-plugr+limR+flat --held=FREE:HELD,…
node verdict.mjs OUT core full-psaw+tolF6+rebound+cs+csWinSteps full-psaw+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 \
  full-p2d+tolF6+rebound full-p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 full-p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfH
# §7, the comparison table (its runs, from ../gc-starts/scripts/; TW the seven twins)
#   for t in "" $TW; do node run.mjs DATA OUT --free --spec=$t --save=f0${t:+-$t}; done; node run.mjs DATA OUT --free --spec=startsEsc --save=f-startsEsc
#   P=,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1
#   for m in psaw$P p2d$P p2c$P p2c,tolF6,rebound; do for t in "" $TW startsVar; do
#     node run.mjs DATA OUT --free --spec=$m${t:+,$t} --save=f-${m//,/+}${t:++$t} --split2="$A2"; done; done
#   for m in psaw,tolF6,rebound p2d,tolF6,rebound; do node run.mjs DATA OUT --free --spec=$m --save=f-${m//,/+}; done
#   node bench.mjs DATA OUT --specs=";psaw$P;p2d$P;p2c$P;p2c,tolF6,rebound" --rounds=3 --split2="$A2" > bench.md
node table.mjs OUT --rows="v626:f0,sawtooth:f-psaw+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1,p2d:f-p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1,\
p2c:f-p2c+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1,p2c generic:f-p2c+tolF6+rebound" --bench=bench.md
(cd ../../gc-fragile/scripts && node minima.mjs OUT --models=p2c+tolF6+rebound,p2c+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 && \
  node shape.mjs OUT --models=p2c+tolF6+rebound,p2c+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 --twins=recip,scale,nudge,nudgeM,nudge7,nudge7M,nudge5 --lengths=)
```

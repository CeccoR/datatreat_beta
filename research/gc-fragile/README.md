# GC fit: the fragile fits, and the system peak S310

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

Five later studies build on this one: [constraints.md](constraints.md), on the constraints on the
peak's shape, the cheap remedies and the plain bound on S310; [shape.md](shape.md), on which
peak-shape model has no trap; [plug.md](plug.md), on the sloped plug as the only model, fast, with
thresholds that do not inflate (its peaks coupled); [pulse.md](pulse.md), on the pulse shapes
with one shape and one parameter set for every peak, the constant underneath, and starts from the
peaks' raw shapes; and [load.md](load.md), on whether the peak's shape changes with its area, the
run files as two instruments, and the pulses with two slopes or an exponential decay. The final test
of the sawtooth, the two-slope pulse and the truncated exponential, with gc-starts' analytic start and
the injection's time scale from the GC method, is [../gc-final/README.md](../gc-final/README.md).

Research, not part of the app: no app file is changed. The engine studied is `gc-tcd.js` at
v626 (ca9c27c, `ENGINE_ID` `tcd-7`). Its `windowProblem`, `fitOnce` and `fitPeaks` are copied in
`scripts/fit-core.part.js`, with every remedy measured here as an option; with no option the copy
gives the app's doubles (all 442 full results the same to the bit, `check.mjs`).

The data are the user's 9 run files (420 chromatograms) and `CALS_filtrato` (21 standards: 18 of
O₂, 3 of H₂), read with the app's readers. Only aggregates, counts, timings and file or injection
names are quoted.

**In short:**
- **Fragility.** v626 is stable under rounding: the rounding null and the data × (1 + 1e-12) move
  no area by more than 6e-4 of its sd. A start nudged by 1e-9–1e-5 moves 17 run fits (10 by ≥ 1
  sd) and 8 of the 21 standards (all 8 by ≥ 1 sd).
- **The cause** is the model's many genuine minima, not the solver. Each fragile pair is two
  minima with a barrier between them; polishing to 1e-12 joins one pair of 31 (an early stop).
  The engine's single path usually ends in the first one it meets. Against the lowest minimum
  any of 146 runs found, the engine is more than 1 cost unit too high in **151 of 420 run fits**
  and 9 of 21 standards.
  - In 146 of these 160 fits, a peak is stuck as one Gaussian (fc → 0), where a second Gaussian
    lowers the cost. At fc = 0 the second Gaussian's position has no gradient. The generic start
    puts it on the right (dm = +0.9), while O₂ wants it on the left in 92 of them.
  - The robust pass's 100-evaluation cap, the χ²ᵣ 4 restart, the priors and the bounds each play
    a small part (§2.3).
- **The remedy** is a deterministic multi-start aimed at that trap (`startsEsc`). The
  least-squares pass runs from the robust pass's solution, the generic start and its mirror
  (dm = −0.9). From the best of these it runs again with each collapsed second Gaussian revived,
  once on each side. The lowest cost wins, and an earlier start keeps a tie.
  - On the runs: 5 fragile fits instead of 17 (none under rounding, 1 under the nudges up to
    1e-7). The cost is lower in 196 fits and higher in 1. The fits more than 1 above the best known
    minimum drop from 151 to 13.
  - On the standards: 6 fragile instead of 8, cost lower in 10 and higher in none.
  - In the full integration the runs become stable as well. Against its own 1e-7 twin, no
    reported area, decision, k, line or rate moves, against 6 areas and 1 decision for the engine.
    The standards' own thresholds move about half as often.
  - The reported areas move by ≥ 1 sd in 67 of 811 run values. These are the better minima, not
    noise: the 61 free fits it moves by ≥ 1 sd all end lower in cost and in χ²ᵣ.
  - The noise fits find better minima too. Their areas spread a little more, so the pooled
    thresholds rise: by 7 % (H₂) and 5 % (O₂) in median, up to 22 % and 18 %, within 2 of T's
    own bootstrap sd. 4 borderline H₂ (0–13 % above T) become not detected. k moves by 1.0 sd
    (H₂), the `CALS_filtrato` O₂ line by 0.14 SE.
  - It takes ×2.4 the time of a full integration (×2.85 on a run file, ×1.6 on standards).
- **S310 is never really negative.** The fit is negative in 4 runs and 1 standard, and every one
  of them is a failed minimum. Holding S310 ≥ 0 there gives a lower χ²ᵣ, and under the
  multi-start S310 is ≥ 5.5 area and ≥ 6.4 of its sd in all 441 fits.
  - The best way to impose S310 ≥ 0 is **(ii') "rebound"**: where the free fit gives S310 < 0,
    refit with S310 ≥ 0 as a solver bound and take that refit. It moves only those fits.
  - The plain bound (i) changes the solver's scaling of S310's area in every fit, so it moves 47
    reported run areas by ≥ 0.1 sd and 3 decisions.
  - The user's option (ii), S310 held at 0, sets a peak that is there to 0.
  - The softplus (iii) moves fits like the bound does.
- **The user's account of S310** (O₂ permeated into the column):
  - **(a) Always positive: yes**, at its best minimum.
  - **(b) A nearly constant area: within a series only roughly.** It scatters 18–34 % (2.4–4.9
    times its fit's sd), and its series median differs between the "1sccm" series (18.5) and the
    others (13.9). In the O₂ standards it grows with the sample's O₂, from about 20 to 560 area at
    96 000 O₂ (0.6 %).
  - **(c) O₂'s shape: close but not the same.** Tied to O₂'s shape, χ²ᵣ is 8 % higher on the
    runs and the tie is rejected in 22 % of them. S310 is narrower (σ 0.31 s against 0.50 s). In
    the large O₂ standards the tie fails outright (χ²ᵣ 2.5–3.6 → 7–32).
  - **Tying S310 to O₂ is not a remedy.** It cures no fragility, raises χ²ᵣ everywhere, and moves
    the run O₂ areas by 0.7 sd in median.
  - **A series prior on S310's area is not worth adding.** It would narrow O₂'s sd by 0.1 %.
- **S264 does not matter**, and **the step needs no sign rule** (never positive in the runs).
- **Recommended:** `startsEsc` plus `rebound`, as one engine change (`tcd-8`), if the user accepts
  the time (a project from about 5.5 to about 13 minutes) and the slightly higher thresholds. It
  is one more one-time reintegration.

## The questions

A. Some fits land in different minima under changes that should not matter: "the rounding null"
(gc-analytic), about 1 run chromatogram in 140 moved by about 1 sd from v625 to v626, and 4 of
`CALS_filtrato`'s 21 O₂ moved by 1.5–17 sd. How fragile is v626, why, and what makes the fit give
the same answer whatever the rounding, at the lowest cost found?

B. The user sees negative system peaks (S310) and says they have no physical sense, so S310 should
be held positive as the gases are. Is that so on the data? What is S310, if the user's account
holds (O₂ that permeated into the column: positive, of nearly constant area, of O₂'s shape)? Which
way of imposing S310 ≥ 0 is best?

## 1. The fragility map (`scripts/run.mjs --free`, `scripts/map.mjs`)

Each chromatogram's free fit was run again under perturbations that should not matter (twins):
- `recip`: the rounding null of gc-analytic and gc-speed, here on v626's `emgInto` (its divisions
  by σ, √2 and τ made products by reciprocals, each EMG within an ulp or two);
- `scale`: the data × (1 + 1e-12);
- `nudge`: the generic start × (1 ± 1e-9), × (1 ± 1e-7), × (1 + 1e-5). The start is arbitrary
  anyway: its area is twice the apex's height, its shape a fixed guess. A result that hangs on its
  7th digit hangs on nothing physical.

A fit is **fragile** when, under some twin, an area moves by more than 0.1 of its sd, an sd by
more than 0.1 of itself, or χ²ᵣ by more than 0.1 of its own sd (χ²ᵣ·√(2/ν)).

| twin | runs: fragile (of 420) | ≥ 1 sd | standards: fragile (of 21) | ≥ 1 sd | largest move, runs / standards |
|---|---:|---:|---:|---:|---:|
| recip (the rounding null) | 0 | 0 | 0 | 0 | 5.1e-4 / 1.1e-4 sd |
| scale (× (1 + 1e-12)) | 0 | 0 | 0 | 0 | 5.1e-4 / 6.2e-4 sd |
| start × (1 + 1e-9) | 1 | 1 | 2 | 1 | 1.1 / 5.8 sd |
| start × (1 − 1e-9) | 1 | 1 | 2 | 1 | 1.1 / 6.0 sd |
| start × (1 + 1e-7) | 2 | 2 | 5 | 4 | 2.2 / 44 sd |
| start × (1 − 1e-7) | 3 | 3 | 4 | 3 | 1.3 / 10.6 sd |
| start × (1 + 1e-5) | 15 | 9 | 6 | 4 | 9.7 / 10.9 sd |
| **any** | **17** | **10** | **8** | **8** | |

- **v626 is stable under rounding.** gc-analytic's null moved 5 standards by more than 1 sd on
  v624. Here the null moves no area by more than 6e-4 sd. The forward differences of v624–v625
  amplified the last bits by about 1/h = 1e6. The analytic Jacobian does not.
- **It is not stable under its start.** A 1e-9 nudge is 1e7 ulps, and the trust-region path
  amplifies it. Its step acceptance (actual against predicted reduction), the radius updates and
  the bound hits are thresholds. A path that passes near one goes another way, into another
  basin.
- **Which fits.** In the runs, the fragile fits look like the others (O₂ median 183 against 193,
  χ²ᵣ 3.3 against 2.7). In the standards they are the large O₂ ones: O₂ median 14 200 against
  4 500, and O₂ at 4 800 of its sd against 1 500.
- **What the app reports** (`scripts/full.mjs`, the full integration against its 1e-7 twin):
  - On the runs, 3 H₂ and 3 O₂ reported areas move by ≥ 0.1 sd, and one decision changes (H₂ 1 %
    above its threshold). The pooled thresholds move by ≤ 0.7 %, one U by 1.5 %.
  - The O₂ standards report O₂ from the refit with H₂ held at 0 (H₂ is not detected there). That
    refit has one peak fewer and does not move, so the `CALS_filtrato` lines move by ≤ 5.2e-5 SE.
  - Each standard's own threshold, the largest of 19 noise areas, does move: H₂'s in 8 of 21 (up
    to 82 %), O₂'s in 5 of 21 (up to 277 %), and U in 13 of 17.

## 2. The causes

### 2.1 Genuine minima, not a solver that stops early (`scripts/probe.mjs`)

Each fragile fit was probed against its twin on the engine's own problem (the same points),
31 pairs in all (24 fits; the twins at ±1e-7 and 1e-5):
- **A barrier on the straight path** between the two solutions in 31 of 31: the cost rises
  between them, by 0.3 to 1.3e5.
- **Polished** (each solution continued to ftol = xtol = gtol = 1e-12): the two meet in 1 of 31.
  There one twin had stopped early on ftol, 258 above, and polishing brought it to the base's
  minimum. Elsewhere polishing gains a few 1e-6 in median and the areas stay apart. The `polish`
  remedy (§3) changes nothing.
- **The cost differences are real:** 0.2 to 258 between the twins, either way. The engine's own
  fit is the higher one about as often as the lower.

### 2.2 What the engine misses (`scripts/causes.mjs`)

For each fit, the lowest cost any of the 146 free-fit runs found (every remedy of §3 with S310
free and untied, and their twins) on the same points is the **best known minimum**. The engine's
fit is more than 1 above it in **151 of 420 runs** and **9 of 21 standards** (median gap 4.8,
total 1691). How the lower minimum differs:

| how the lower minimum differs | runs | standards | gap, median | \|ΔO₂\| / sd, median [max] | \|ΔH₂\| / sd, median [max] |
|---|---:|---:|---:|---:|---:|
| O₂: a second Gaussian on the left (the engine's fc < 0.05) | 92 | 2 | 4.1 | 0.67 [5.4] | 0.31 [10.6] |
| H₂: a second Gaussian on the left | 39 | 2 | 5.7 | 0.11 [12.7] | 0.69 [16.5] |
| O₂: a second Gaussian on the right | 12 | 1 | 4.9 | 0.69 [8.6] | 0.19 [1.0] |
| H₂: a second Gaussian on the right | 6 | 0 | 2.7 | 0.10 [1.7] | 0.74 [9.7] |
| S310: a second Gaussian on the left | 5 | 1 | 4.6 | 0.73 [1.9] | 0.19 [4.5] |
| S310 negative → positive | 4 | 1 | 82 | 1.46 [8.6] | 0.16 [2.6] |
| S310: its two Gaussians at fc 0.9 → one | 2 | 1 | 103 | 3.60 [8.6] | 0.42 [2.6] |
| S310: its two Gaussians swapped | 0 | 3 | 31 | 7.55 [17.3] | 0.23 [0.4] |
| O₂: its Gaussians swapped, or its second one gone | 2 | 1 | 5–17 | 0.5–1.9 | 0.8–4.5 |
| other | 9 | 0 | 7.0 | 1.78 [10.3] | 1.96 [7.4] |

(A fit can count in two rows. "On the left": the smaller of the two Gaussians before the larger.)

**The trap.** The peak's shape is two equal Gaussians, the second at μ + dm·σ with weight fc, each
with two exponential tails. When fc reaches 0 (its lower limit), the second Gaussian vanishes.
dm then has no gradient at all, and fc's gradient is that of a Gaussian at the current dm. If the
data want a second component elsewhere, the fit cannot see it. Three things push fits there:
- the generic start puts the second Gaussian on the right of every peak (dm = +0.9, fc = 0.2);
- the prior on fc (0 ± 0.4) has its mean on fc's lower limit and pulls every fit towards it;
- O₂ in the runs mostly wants a small component on its left (dm −1.3 … −2.6, fc 0.05–0.3).

O₂ is a single Gaussian in 297 of the 420 run fits. In 104 of them a second Gaussian lowers the
cost by more than 1, on O₂'s left in 92. Over the 160 fits, O₂'s area is off by 0.7 % in median
(2.7 % at the 90th percentile; 0.7 of its sd), and χ²ᵣ is higher. This is gc-analytic's "1
chromatogram in 140", seen whole: most such fits are stuck the same way under every twin, so
they do not show as fragile, only as higher in cost.

### 2.3 The other suspects, each measured

- **The robust pass's cap (100 evaluations).** The cap is reached in 23 of 420 runs and 10 of 21
  standards; among the fragile fits, in 2 of 17 and 5 of 8. Raising it to 300 or 2000 (`rob300`,
  `rob2000`) leaves the runs as they are (17 fragile). It makes the standards worse (10 fragile)
  and moves 5–7 of their areas. The cap is not the cause: the robust pass's end is
  path-dependent whether it converges or not, and its glitch zones follow it (2 of the standards'
  remaining fragile pairs fit other points).
- **The restart rule (χ²ᵣ > 4).** Restarting from the generic start always (`always`) or above
  χ²ᵣ 2 (`restart2`) lowers the cost in 91 and 83 runs (Σ −349), and leaves 14 runs and 5
  standards fragile. The threshold leaves lower minima unfound. Still, a restart from the same
  generic start falls into the same trap as often.
- **Degeneracy.** At the solutions, JᵀJ (x_scale'd) has a condition number of 5e5–1.2e10. The
  weakest direction is a peak's fc where its dm ≈ 0, or the μ of an absent H₂: the trap's
  signature. O₂'s tail against the step and S310 shows in the standards' fragile pairs:
  - `CALS_filtrato` #15: S310's area +13 x_scale units against O₂'s −9 and O₂'s w2 +7;
  - #12: the step's t0 against O₂'s area;
  - #8: S310 at −45, its two Gaussians at fc 0.9.
- **The priors' weight.** A tighter prior on fc (sd 0.2, `fc2`) or on w2 (0.015, `w2tight`)
  leaves 15–19 runs and 9–10 standards fragile. It raises the cost in 334–411 runs, the priors
  now fighting the data (for w2, χ²ᵣ +0.25 % in the runs and +1.1 % in the standards).
- **One labelling of the two Gaussians** (dm ≥ 0, `dmPos`): 13 runs and 10 standards fragile, the
  cost higher in 128 runs. The swap symmetry is not what traps the fits; the collapse is.
- **Parameters on their limits** are no more frequent among the fragile fits (runs: H₂, O₂, S310
  at a limit in 3, 6, 6 of 17, against 57, 97, 107 of 403).
- **O₂'s size.** In the standards, fragility grows with O₂ (§1). The reported O₂ there is the
  refit without H₂, which is stable. The large O₂ standards' S310 is not a system peak alone
  (§4.2).
- **S310's free shape.** Its two Gaussians take O₂'s tail or go negative: S310 is involved in 14
  of the 160 missed minima (9 runs, 5 standards). Under the multi-start, none is left negative
  (§4.1).

## 3. The remedies (`scripts/remedies.mjs`, free fits; `scripts/full.mjs`, full integrations)

Each remedy ran on every free fit, with its own seven twins. It is set against the engine:
- **fragile:** the twins as in §1;
- **cost lower / higher:** the same points, by more than 1e-6;
- **above the best known minimum:** by more than 1 (§2.2). The same model only: the tied, prior
  and limit variants change the model, so theirs is not comparable;
- **evaluations:** the free fit's, all passes, against the engine's.

| remedy | runs: fragile (≥ 1 sd) | runs: cost lower / higher (Σ Δcost) | runs: > 1 above the best known | standards: fragile | standards: cost lower / higher | standards: > 1 above the best | H₂ + O₂ areas moved ≥ 1 sd (of 882) | evaluations × (runs; standards) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| the engine | 17 (10) | — | 151 | 8 | — | 9 | — | 1; 1 |
| `polish` (tolerances 1e-12 at the end) | 17 (10) | 265 / 0 (−0.0) | 151 | 8 | 14 / 0 | 9 | 0 | 2.2; 1.6 |
| `rob300`, `rob2000` (the robust pass's cap) | 17 (10) | 14 / 3 (−0.0) | 151 | 10 | 0–1 / 2 | 11 | 2–3 | 1.0; 1.0–1.2 |
| `always` (restart from the generic start always) | 14 (7) | 91 / 0 (−349) | 134 | 5 | 2 / 0 | 7 | 14 | 1.45; 1.1 |
| `restart2` (restart above χ²ᵣ 2) | 14 (7) | 83 / 0 (−349) | 134 | 5 | 2 / 0 | 7 | 14 | 1.42; 1.1 |
| `cont` (the robust pass with the shapes held first) | 10 (3) | 134 / 112 (−291) | 137 | 4 | 10 / 4 | 9 | 56 | 1.42; 0.7 |
| `starts` (robust, generic, prior means) | 12 (7) | 51 / 2 (−389) | 132 | 5 | 6 / 0 | 6 | 17 | 1.84; 1.34 |
| `starts4` (… and the mirror, dm −0.9) | 18 (8) | 119 / 1 (−813) | 78 | 6 | 10 / 0 | 2 | 48 | 2.40; 1.96 |
| `swap` (the two Gaussians' labels swapped, no restart) | 16 (10) | 4 / 8 | 152 | 15 | 2 / 10 | 13 | 15 | 1.06; 1.05 |
| `escape` (collapsed Gaussians revived, no restart) | 9 (4) | 173 / 4 (−706) | 25 | 14 | 5 / 10 | 12 | 76 | 1.85; 1.15 |
| **`startsEsc`** (robust, generic, mirror, revived left, revived right) | **5 (1)** | **196 / 1 (−1180)** | **13** | **6** | **10 / 0** | **2** | 72 | **2.85; 1.99** |
| `startsGas` (the same, revived for the gases only) | 5 (1) | 193 / 1 (−1176) | 15 | 6 | 8 / 0 | 2 | 69 | 2.56; 2.01 |
| `startsAll` (`startsEsc` and the swap) | 5 (1) | 197 / 1 (−1184) | 11 | 6 | 10 / 0 | 2 | 72 | 2.99; 2.17 |
| `startsEsc` + `rob2000` | 5 (1) | 199 / 2 (−1180) | 13 | 6 | 9 / 1 | 4 | 72 | 2.88; 2.23 |
| `startsEsc` + `gate20` (the starts only for peaks ≥ 20 × the noise high) | 6 (2) | 183 / 1 (−1094) | 31 | 5 | 11 / 0 | 3 | 72 | 2.50; 1.58 |
| `dmPos` (dm ≥ 0) | 13 (4) | 91 / 128 (−74) | n/a | 10 | 7 / 9 | n/a | 21 | 1.06; 1.30 |
| `fc2` (fc's prior sd 0.2) | 15 (5) | 34 / 334 | n/a | 9 | 0 / 17 | n/a | 19 | 1.00; 1.07 |
| `w2tight` (w2's prior sd 0.015) | 19 (13) | 9 / 411 | n/a | 10 | 1 / 19 | n/a | 52 | 1.02; 1.38 |
| `tied` (S310's shape O₂'s) | 10 (6) | 5 / 415 (+12 671) | n/a | 14 | 2 / 17 | n/a | 197 | 0.98; 1.11 |

- **What does not work:**
  - polishing and the robust pass's cap change nothing that matters;
  - the restart rule, alone or always, and the continuation start each fix some fits and leave
    most of the trap. `cont` moves 56 areas by ≥ 1 sd, with the cost higher in 112 runs: another
    arbitrary minimum;
  - tighter priors, one labelling and the tie to O₂ change the model and leave the fragility.
- **What works is starts aimed at the trap.**
  - **The mirror start** (dm = −0.9) finds O₂'s left component: alone with the generic start
    (`starts4`), 78 runs stay more than 1 too high, against 151.
  - **The revived Gaussians** reach most of the rest. From the best fit so far, every peak with
    fc < 0.05 gets fc 0.15 at dm −1.5, then +1.5. On their own (`escape`) they let S310 go wild
    in the standards (10 negative). Behind the generic and mirror starts they do not: the lowest
    cost picks among them.
- **`startsEsc`:**
  - the runs are stable under rounding and under every nudge up to 1e-7 (1 fit moves by less
    than 1 sd at −1e-7); 5 fits move under the 1e-5 nudge;
  - 196 of 420 run fits reach a lower cost, 1 a higher one;
  - 13 runs remain more than 1 above the best known (Σ 67, against 1248);
  - in the standards 6 large O₂ standards stay fragile at 1e-7–1e-5. 2 of them through the robust
    pass's glitch zones (other points fitted), 4 among the S310/tail minima of §2.3.
- **`startsGas`** is 10 % cheaper and as good on the runs, but leaves the standards' minima higher
  (Σ 69 against 17 above the best). **`startsAll`** adds the swap for 5 % more and 2 fewer runs
  above the best. Neither changes the picture.
- **`gate20`** gives the extra starts only to peaks at least 20 times the noise high, so that blanks
  and noise fits are fitted as now. It is 20 % cheaper in the full integration, but leaves 31 runs
  above the best (against 13). It moves the thresholds as much (§3.1): the noise fits' extra
  freedom comes from the large peaks' starts, not from their own.

### 3.1 The full integration (`scripts/full.mjs`, `../gc-analytic/scripts/compare.mjs`)

The same files integrated as the app does (noise plans, noise fits, refits), each remedy inside
`fitPeaks`, so that the noise fits are fitted exactly as the chromatogram is. Against the engine:

| | reported run areas moved ≥ 0.1, ≥ 1 sd (of 811) | standards' reported O₂ moved ≥ 1 sd (of 21) | decisions changed | pooled T, runs: \|ΔT\| / T median, max (H₂; O₂) | \|ΔT\| / its bootstrap sd, max (H₂; O₂) | standards' own T moved > 1 % (H₂ + O₂, of 42) | noise areas: KS rejects (of 20) | `CALS_filtrato` O₂ line: Δslope, Δintercept / SE | k / sd (H₂, O₂) | rates by k / sd | rates through the lines / sd | cpu |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| the engine's own 1e-7 twin | 6, 5 | 0 | 1 | 0.0 %, 0.7 %; 0.0 %, 0.1 % | — | 13 | 0 | 4e-7, 8e-7 | 1e-4, 1e-4 | 0.06, 0.09 | 0.14, 0.09 | |
| **`startsEsc` + rebound** | 296, 67 | 6 | 4 (H₂, borderline) | 7 %, 22 %; 5 %, 18 % | 1.4; 2.1 | 31 | 5 | 0.14, 0.06 | 1.05, 0.34 | 0.83, 0.36 | 1.08, 4.76 | ×2.5 |
| its own 1e-7 twin | 0, 0 | 0 | 0 | 0.0 %, 0.0 %; 0.0 %, 3.3 % | — | 9 | 0 | 1e-6, 2e-6 | 6e-5, 2e-4 | 8e-5, 2e-4 | 5e-4, 2e-4 | |
| `startsEsc` + `gate20` + rebound | 279, 66 | 6 | 4 | 2 %, 22 %; 5 %, 26 % | | 27 | | | | | | ×1.8 |
| (i) the bound | 47, 13 | 1 | 3 | | | 22 | 0 | 0.006, 0.018 | 2e-4, 6e-4 | 0.11, 0.34 | 0.23, 1.64 | |
| (ii) held at 0 | 6, 2 | 0 | 0 | | | 4 | 0 | 0, 0 | 0, 0 | 0.04, 0.06 | 0.08, 0.09 | |
| (ii') rebound | 6, 2 | 0 | 0 | | | 5 | 0 | 0, 0 | 0, 0 | 0.11, 0.10 | 0.23, 0.14 | |
| (iii) softplus | 22, 7 | 2 | 1 | | | 18 | 0 | 0.008, 0.011 | 7e-5, 0.02 | 0.07, 0.05 | 0.18, 0.96 | |
| tied, ≥ 0 | 737, 183 | 11 | 9 | | | 40 | 5 | 0.93, 0.17 | 2.7, 1.7 | 1.8, 0.6 | 1.4, 12.7 | ×0.65 |

(k and the rates: their largest change over the 9 run files, against the sd the injections'
scatter gives them, gc-analytic's C4. The rates through the lines follow the O₂ line, whose
slope is pinned far less tightly than a run's rate: 0.14 SE of slope is 4.8 sd of the O₂ rate.
cpu: the workers' time against the engine's, from runs not alone on the machine; §6 gives the
interleaved timing.)

- **The remedy is stable in the full integration.** Against its own 1e-7 twin, nothing reported
  moves on the runs, and no line, k or rate either. The standards' own thresholds still move (9
  of 42 against the engine's 13, by up to 68 % against 277 %): a standard's threshold is the
  largest of only 19 noise areas, and those noise fits sit under a large O₂.
- **What it changes, against the engine.**
  - The better minima move 67 reported run areas by ≥ 1 sd (2.5 % of the area in median).
  - The noise fits also reach lower minima. Fitted exactly as the chromatogram is, they now use
    the shape's freedom as the free fits do, and their areas spread more: the RMS rises by 5–40 %.
    The pooled thresholds rise by 7 % (H₂) and 5 % (O₂) in median, within about 1–2 of their own
    bootstrap sd. In 4 O₂ series the noise areas' median moves from about +2 to about −2.5
    (KS rejects), against a typical O₂ of 200.
  - The false detections stay at 5 % by construction. The power at the threshold drops by the
    thresholds' rise: 4 borderline H₂, 0–13 % above T, become not detected.
  - In the standards, the reported O₂ (the refit without H₂) of 6 large O₂ standards moves to its
    better minimum, by 0.02–0.2 % of the area (up to 17.6 of its sd). The O₂ line moves by
    0.14 SE, and the rates through it by 4.8 sd.
- **The time:** §6.

## 4. S310 (part B: `scripts/s310.mjs`, `scripts/prior.mjs`, `scripts/inflation.mjs`)

### 4.1 Its sign

| group | n | S310 area: median [5 %, 95 %] | its sd | < 0 | < 0 by 3 sd | well defined (\|area\| ≥ 5 sd) | of them < 0 |
|---|---:|---:|---:|---:|---:|---:|---:|
| runs | 420 | 16.8 [10.3, 24.0] | 1.21 | 4 | 4 | 418 | 2 |
| H₂ standards | 3 | 21.9 [15.7, 25.9] | 1.74 | 0 | 0 | 3 | 0 |
| O₂ standards | 18 | 30.8 [5.6, 561] | 2.01 | 1 | 1 | 18 | 1 |

**Every negative S310 is a failed minimum, not an inverted peak:**
- **Its shape:** in 3 of the 5 it is two Gaussians at fc's limit 0.9, dm −1.2 … −1.45, σ up to
  1.1 s (the positive ones: one Gaussian, σ 0.31 s).
- **Held ≥ 0** (the solver's bound), the same 5 reach a lower χ²ᵣ, not a higher one. The data's
  likelihood ratio (adjusted for the noise's correlation, ×2.75) is −10 in median on the runs and
  −35 in the standard. The data prefer S310 positive (median 9.7 area; 19.8 in the standard), and
  O₂ moves by 0.9 sd in median (9.7 sd in `CALS_filtrato` #8, a fragile fit of §1).
- **At the best known minimum** (`startsEsc`), S310 is ≥ 5.5 area and ≥ 6.4 of its sd in all 441
  fits. None is negative, and none below 5 sd.
- **The step needs no rule** either: in the runs it is never positive (−19.8 to −4.3, all within
  3 sd of its prior −13 ± 3). One large O₂ standard has +3.7, and the prior's restart rule
  already covers it.

A TCD can give inverted system or vacancy peaks. Nothing here looks like one: every fit where
S310 comes out negative has a lower minimum with it positive, and no well-defined negative S310
survives.

### 4.2 The user's account: O₂ permeated into the column

**(a) Positive: yes** (§4.1).

**(b) A nearly constant area.**
- **Within a series**, S310's area scatters by 18–34 % (CV), 2.4–4.9 times its fit's own sd.
  So it is not constant at the fit's precision, though it is roughly constant.
- **Against time:** 2 of 9 series drift over the run (t 3.5 and 3.1, by 1.4–1.6 sd of the
  series), the others do not (|t| ≤ 2). Position and time tell the same.
- **Against the flow:** the series medians are 12.9–19.7. The "1sccm" series sit at 18.5 (6
  series), the others at 13.9 (3). That fits a flow dependence, though only two groups can be told
  apart.
- **Against the sample's O₂.** In the runs, S310 does not follow O₂ (ρ −0.42 … 0.36 within a
  series, both signs). The 3 H₂ standards (O₂ 54–204) give 21.9. In the O₂ standards it follows
  O₂ closely (ρ 0.92):

  | O₂ area (3 standards each) | 1 415 | 4 559 | 9 367 | 19 060 | 48 238 | 96 490 |
  |---|---:|---:|---:|---:|---:|---:|
  | S310, free | 19.0 | 22.0 | 24.0 | 43.1 | 212 | 556 |
  | S310 / O₂ | 1.3 % | 0.49 % | 0.26 % | 0.22 % | 0.44 % | 0.58 % |
  | χ²ᵣ, free → tied to O₂'s shape | 2.76 → 3.25 | 3.16 → 2.89 | 2.61 → 2.78 | 2.96 → 3.00 | 2.47 → 6.95 | 3.55 → 31.6 |
  | step h, free → tied | −12.5 → −13.0 | −14.8 → −15.2 | −11.8 → −12.2 | −7.6 → −7.8 | −3.1 → +11.6 | −7.5 → +20.8 |

  Up to O₂ ≈ 10 000, S310 holds at 19–24 area, as in the runs, and its account holds. Above
  that, what the free S310 takes grows with O₂ to 0.6 % of it. Its shape is not O₂'s there: tied,
  the fit fails, and the step turns positive to make up for it. The likely reading is a slow
  tail of O₂ itself at high load (a component the model's O₂ cannot draw, taken by S310's free
  shape), on top of a constant S310. The data cannot tell that from a sample-driven system peak,
  but they do rule out a constant S310 whose shape is O₂'s in those standards.

**(c) O₂'s shape.**

| the internal parameters, S310 − O₂ (both ≥ 5 sd): median [25 %, 75 %] | runs (415) | standards (20) | prior |
|---|---:|---:|---:|
| ls = ln σ | −0.45 [−0.57, −0.31] | −0.08 [−0.26, 0.55] | ln 0.5 ± 0.5 |
| dm | 0 [−1.09, 0] | −0.84 [−0.90, 0] | 0 ± 0.7 |
| fc | 0 [−0.20, 0] | 0 [−0.39, 0.17] | 0 ± 0.4 |
| lr1 = ln(τ₁/σ) | −0.23 [−0.57, 0.24] | −0.83 [−1.33, −0.51] | 0 ± 0.7 |
| lr2 = ln((τ₂ − τ₁)/σ) | 0.29 [0.07, 0.56] | 1.38 [1.09, 1.56] | ln 4 ± 0.5 |
| w2 | −0.01 [−0.03, 0.02] | −0.04 [−0.07, 0.03] | 0.07 ± 0.03 |

- **In the runs**, S310 is narrower than O₂ (σ 0.31 s against 0.50 s) with a faster first tail.
  Its long tail is O₂'s (w2 0.06 both).
- **S310 tied to O₂'s shape** (its own position and area, its six shape parameters O₂'s), against
  free, on the same points: the data's likelihood ratio is LR = N·Δχ²ᵣ/χ²ᵣ. The noise is smoothed
  by the detector, so S310's shape directions carry 2.75 times white noise's variance
  (`inflation.mjs`: 2.65 by the fits' own residuals, lag correlations 0.77, 0.32, −0.02, −0.10;
  2.84 by the clean stretches'). LR is divided by that, and N is taken as N/2.75 independent
  points.

  | group | n | χ²ᵣ free → tied | LR adj.: median [95 %] | > χ²(6) 95 % (12.6) | AIC prefers free | BIC prefers free | Σ LR against χ²(6n): z | O₂ moved, median [max] |
  |---|---:|---:|---:|---:|---:|---:|---:|---:|
  | runs | 420 | 2.69 → 2.91 | 7.7 [18.9] | 91 (22 %) | 97 | 2 | 13.0 | 0.72 sd [5.9] |
  | H₂ standards | 3 | 2.51 → 2.63 | 5.0 | 0 | 0 | 0 | −0.4 | 2.2 sd [3.7] |
  | O₂ standards | 16 | 2.86 → 3.43 | 13.5 [770] | 8 | 9 | 5 | 42.7 | 0.81 sd [49] |

  On the runs, the tie costs a little in each fit and is rejected in 22 % (5 % by chance), so
  together very clearly (z 13). BIC, which charges each parameter ln(N/2.75) ≈ 4.7, keeps the
  tie in 418 of 420. "O₂'s shape" is a fair first description in the runs, not an exact one. In
  the large O₂ standards it fails.
- **The position.** S310's apex is 7.7–8.4 s after O₂'s. Within a series it is as steady as O₂'s
  own apex (sd 0.08–0.11 s against 0.07–0.15 s). It differs between the two groups of series
  (8.3–8.4 s in the 2026.03 and HG series, 7.7–8.0 s in the 1sccm series). That fits a delay set
  by the flow.

### 4.3 The ways to impose S310 ≥ 0

Each is applied inside `fitPeaks`, so the noise fits and the refits take it exactly as the free
fit does.

| | what it does | free fits: fragile runs / standards | free fits: H₂ + O₂ areas moved ≥ 1 sd (of 882) | reported run areas moved ≥ 0.1, ≥ 1 sd (of 811) | decisions changed | thresholds T moved > 1 %, H₂ + O₂ (runs: of 18; standards: of 42) | S310 < 0 left |
|---|---|---:|---:|---:|---:|---:|---:|
| the engine | — | 17 / 8 | — | — | — | — | 4 runs, 1 standard |
| (i) the bound A ≥ 0 | S310's area bounded in every pass | 13 / 14 | 14 | 47, 13 | 3 | 9; 22 | 0 |
| (ii) held at 0 where < 0 | a refit without S310, its area 0 | 17 / 8 | 3 | 6, 2 | 0 | 1; 4 | 0 (5 at 0) |
| (ii') rebound where < 0 | a refit with the bound, where < 0 | 15 / 8 | 3 | 6, 2 | 0 | 1; 5 | 0 |
| (iii) softplus | the area through log(1 + e^a) in every pass | 12 / 10 | 11 | 22, 7 | 1 | 8; 18 | 0 |
| tied, ≥ 0 | S310's shape O₂'s, its area bounded | 13 / 9 | 206 | 737, 183 | 9 | 15; 40 | 0 |
| `startsEsc` + (ii') | the multi-start, then the rebound where still < 0 | 5 / 6 | 72 | 296, 67 | 4 | 15; 31 | 0 |

- **(i) The bound changes every fit, not only the negative ones.** In scipy's TRF a finite bound
  sets that variable's Coleman–Li scaling (its distance to the bound) at every iteration, so the
  path of every fit changes: the cost changes in 208 run fits, and 52 run and 8 standard areas
  move by ≥ 0.1 sd. It cures no fragility (13 runs, 14 standards fragile).
- **(iii) The softplus** has no bound and moves fits for the same reason: the solver's variable
  is no longer the area. Fewer than the bound (22 reported run areas by ≥ 0.1 sd, 1 decision), but
  still everywhere, and the pooled O₂ thresholds move by up to 10 %.
- **Tied and bounded** changes the model: 737 of 811 reported run areas move by ≥ 0.1 sd (183 by
  ≥ 1 sd), 9 decisions, the O₂ thresholds of all 9 series (by up to 35 %), and the large O₂
  standards' reported O₂ by up to 51 sd. It is faster (×0.65 cpu), having 6 parameters fewer.
- **(ii) Held at 0** touches only the 5 fits, and gives S310 = 0 there. But S310 is there (§4.1):
  its constrained best is about +10 to +20, not 0. Held at 0, the 5 refits end higher in cost
  than the free fits (Σ +173), where the bounded refits end lower (Σ −409).
- **(ii') Rebound** touches only the fits that come out negative and gives them their best
  S310 ≥ 0, at a lower cost (4 runs Σ −227, 1 standard −181). On the engine alone it moves the
  reported areas of 3 run fits (H₂ by up to 2.4 sd, O₂ by up to 3.2 sd: those fits' better
  minima), and no decision. Behind the multi-start it almost never fires: no free fit is
  negative there, and only noise fits can be.
- **The step** is never positive in the runs (§4.1) and needs no rule.
- **A series prior on S310's area** (`prior.mjs`) is not worth adding:
  - S310's series scatter is 3.3 area in the runs, 2.7 times its fit's sd, so the prior would pull
    S310 by 11 % of the way to its series median;
  - O₂'s and S310's areas are nearly uncorrelated (ρ −0.12 in median). The prior would narrow
    O₂'s sd by 0.1 % in median (0.6 % at the 10th percentile), and even S310 known exactly by
    0.7 %;
  - it cures nothing the multi-start leaves, and a single chromatogram would still need the fit
    as it is.

### 4.4 S264 (262–267.5 s), outside the window (`scripts/edge.mjs`)

| | S264's height (in units of the noise) | residuals 268–270 s: z median [5 %, 95 %], \|z\| > 2 | ρ(height, z) | window from 270 s: Δ/sd H₂, O₂ (median) | from 272 s | ρ(height, ΔH₂) |
|---|---:|---:|---:|---:|---:|---:|
| runs | 13.7 [10.2, 18.1] | 0.06 [−1.37, 1.39], 6 of 420 | −0.04 | 0.11, 0.10 | 0.16, 0.14 | −0.05 |
| standards | 15.3 [12.7, 19.5] | 0.11 [−0.57, 1.66], 0 of 21 | −0.06 | 0.10, 0.12 | 0.21, 0.19 | −0.08 |

S264 does not matter. The fit's residuals at the window's left edge are unbiased: fewer exceed
2 than chance gives, and they bear no relation to S264's height. Moving the window's start to 270
or 272 s moves the areas by 0.1–0.2 sd in median, the change of points itself. This also bears no
relation to S264's height. The few large moves are fragile fits landing elsewhere on other points.

## 5. Recommended plan

1. **The multi-start `startsEsc`, in `fitPeaks`'s least-squares pass**, replacing the restart
   rule. In order:
   - the robust pass's solution (as now);
   - the generic start;
   - its mirror (every dm −0.9);
   - from the best so far, every peak with fc < 0.05 given fc 0.15 at dm −1.5, then at +1.5.

   The lowest cost is kept, and an earlier start keeps a tie within 1e-7 of the cost. About
   40 lines in `fitPeaks`; the robust pass, the glitch zones and everything downstream stay as
   they are. The noise fits and the refits take it through `fitPeaks`, so they are fitted
   exactly as the chromatogram is. Its price: ×2.4 the time, and pooled thresholds 5–7 % higher
   in median (§3.1). `gate20` is the cheaper fallback (×2.0) if the time matters more than the
   last minima.
2. **S310 ≥ 0 by "rebound"**: where the window's free fit gives a system peak (a peak with no
   gas) a negative area, `fitPeaks` fits again with that area bounded at 0 (the same two passes
   and starts) and takes that fit whole. About 10 lines: a lower bound of 0 for system peaks'
   areas in `windowProblem`, on request, and the refit in `fitPeaks`. Nothing for the step.
3. **Not:**
   - the plain bound or the softplus for S310 (they move every fit's path);
   - S310 held at 0 (S310 is there);
   - S310 tied to O₂'s shape (it fails in the large O₂ standards and raises χ²ᵣ everywhere);
   - a series prior;
   - tighter priors;
   - a longer robust pass;
   - the polish.
4. **Left for later:**
   - the large O₂ standards' remaining fragility: 6 of 21, through the robust pass's glitch zones
     and the S310/O₂-tail trade;
   - a model for O₂'s slow tail at high load;
   - the standards' own thresholds (the largest of 19 noise areas), which still move under any
     change. Those are the reported O₂'s neighbours, not the reported O₂ itself, which is the
     stable refit without H₂.

## 6. The engine's id and the reintegration

A new `ENGINE_ID`, `tcd-8`: the results change (the better minima: 67 of 811 reported run areas by
≥ 1 sd, 2.5 % of the area in median; the thresholds by 5–7 % in median), so every saved project
is integrated again once as it opens. That follows CLAUDE.md's rule: the old results are not
kept, and no code is kept for the old fit.
- **The tests:**
  - `npm run test:update` for `tests/golden/tcdengine.json` and the `integmodel` digests that hold
    integrated areas;
  - a synthetic test that a peak stuck at fc = 0 with a left component in its data gets it back;
  - one that a negative system peak is refitted bounded;
  - one that the result does not move under a start nudged by 1e-7 (the twins of §1 on synthetic
    windows).
- **The acceptance check:** before the push, `remedies.mjs` and `full.mjs` on the user's data
  against `tcd-7`. Fragility should be as in §3, no fit should end higher in cost by more than 1,
  and the decisions, thresholds and lines should be as in §3.1.
- **The time** (`bench.mjs`: 20 chromatograms, 2 a file, their noise fits capped at 4 a gas, 3
  rounds interleaved on one thread; another job shared the machine, so only ratios count):

  | engine | × the engine's time: all [range] | run files | standards |
  |---|---:|---:|---:|
  | rebound alone | ×1.02 [0.97, 1.14] | ×0.95 | ×1.11 |
  | `startsEsc` + rebound | ×2.44 [2.43, 2.46] | ×2.85 | ×1.61 |
  | `startsEsc` + `gate20` + rebound | ×1.97 [1.90, 2.02] | ×2.20 | ×1.43 |

  On the user's machine, from gc-analytic's v626 times: a run file about 70–95 s instead of
  25–33 s, a project about 13 minutes instead of 5.5. `gate20` saves a fifth of that and keeps
  more fits above their best minimum. A 4th worker (×1.19, gc-speed) would win back a little.

## 7. Scripts (`scripts/`)

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (OUT) and prints only aggregates, file and injection names. The later studies' scripts
(`constraints.mjs`, `shapes.mjs`, `s310bound.mjs`, `shape.mjs`, `synth.mjs`) are listed in
[constraints.md](constraints.md) §8 and [shape.md](shape.md) §9.

| script | what it does |
|---|---|
| `fit-core.part.js` | `windowProblem`, `fitOnce` and `fitPeaks` of v626, copied, with the remedies as options of `method.fit.x` (spliced into the engine's text, not a module) |
| `engine.mjs` | an engine from the working tree's `gc-tcd.js` with the copy spliced in, the rounding null, and the options by name |
| `run.mjs` | the user's files integrated by such an engine on the app's pool: free fits only (`--free`) or as the app does |
| `check.mjs` | two runs compared bit for bit (the copy with no option against the app's engine) |
| `lib.mjs` | runs read and flattened, how far a fit moves, the fragility against twins, shared helpers |
| `map.mjs` | §1: the fragility map, what the fragile fits share |
| `probe.mjs` | §2.1: barriers, polishing, the weakest direction |
| `causes.mjs` | §2.2: the best known minima and how the engine's fit misses them |
| `remedies.mjs` | §3: the remedies on the free fits |
| `full.mjs` | §3.1, §4.3: the reported results of full integrations |
| `bench.mjs` | the time, engines interleaved on one thread |
| `s310.mjs` | §4.1–4.2: S310's sign, area, shape, the tie to O₂ |
| `inflation.mjs` | the noise's correlation, for the likelihood ratios |
| `prior.mjs` | §4.3: what a series prior on S310's area would give |
| `edge.mjs` | §4.1, §4.4: S264 and the step |

To reproduce, from `scripts/` (DATA: the data folder; OUT: a folder outside the repository):

```sh
node ../../gc-analytic/scripts/run.mjs DATA OUT --save=app --engine=:   # the app's engine
node run.mjs DATA OUT --spec= --save=core && node check.mjs OUT app core
for t in "" recip scale nudge nudgeM nudge7 nudge7M nudge5; do  # the engine and its twins
  node run.mjs DATA OUT --free --spec=$t --save=f0${t:+-$t}; done
for r in startsEsc tied bound ...; do for t in "" recip scale nudge nudgeM nudge7 nudge7M nudge5; do
  node run.mjs DATA OUT --free --spec=${r//+/,}${t:+,$t} --save=f-$r${t:++$t}; done; done
node map.mjs OUT f0 f0-recip f0-scale f0-nudge f0-nudgeM f0-nudge7 f0-nudge7M f0-nudge5 --list
node probe.mjs DATA OUT f0 f0-nudge7
node causes.mjs OUT
node remedies.mjs OUT --twins=recip,scale,nudge,nudgeM,nudge7,nudge7M,nudge5 --remedies=startsEsc,...
node s310.mjs DATA OUT f0 f-bound f-tied
node inflation.mjs DATA OUT f0
node prior.mjs DATA OUT f0
node run.mjs DATA OUT --free --spec=from270 --save=e-from270    # and from272
node edge.mjs DATA OUT f0 e-from270 e-from272
node run.mjs DATA OUT --spec=startsEsc,rebound --save=full-startsEsc+rebound   # full integrations
node full.mjs OUT core full-startsEsc+rebound full-rebound full-bound ...
node ../../gc-analytic/scripts/compare.mjs DATA OUT core full-startsEsc+rebound
node bench.mjs DATA OUT --specs=";startsEsc,rebound"
```

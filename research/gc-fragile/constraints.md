# GC fit: constraints on the peak shape, the cheap remedies, and the plain bound on S310

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626 (`tcd-7`),
as in [README.md](README.md), whose harness this study extends (`scripts/fit-core.part.js`: the
options below; `scripts/engine.mjs`: their names). The data are the user's 9 run files (420
chromatograms) and `CALS_filtrato` (21 standards). Only aggregates, counts, timings and file or
injection names are quoted.

The question: which hard or soft constraints on the peak's shape cure the fragile fits at about
today's time (target ×1.1, up to ×1.3 reported apart)? After this study the user turned to the
structural question, which peak-shape model has no trap at all: that is [shape.md](shape.md). This
file keeps the constraints and the cheap remedies as the baseline to beat, and answers the question
on the plain bound S310 ≥ 0.

**In short:**
- **No constraint cures the trap.** The trap is a peak stuck as one Gaussian (fc → 0), where the
  second Gaussian's position dm has no gradient.
  - A lower bound fc ≥ 0.02 … 0.10 only moves the collapse to dm → 0. There the second Gaussian
    lies on the first, the side is again invisible, and dm's column is fc·σ times μ's. The runs
    stay as they were: 16–18 fragile, 171–174 more than 1 above the best known minimum, against
    17 and 172. The standards get worse: 11–15 fragile, against 8.
  - A soft push on fc (its prior's mean off the bound, or no prior) does the same.
  - A side for dm has no support in the data. At the best known minima, O₂'s second Gaussian is
    on the left in 135 runs and on the right in 134; H₂'s is on the right in 260 and on the left
    in 50. Imposed (dm ≤ 0), it puts 317 runs above the best.
  - The height ratio is fc/(1 − fc), since the two Gaussians share σ; a range on it is a range on
    fc. The width ratio is 1 by construction.
  - Empirical-Bayes priors cannot represent a side that falls either way. A dm prior off 0 would
    favour one side.
  - No reparametrization of the same two-Gaussian family can keep dm's gradient at the collapse
    (§2).
- **Starts cost nothing but do not help.**
  - The start changes fit by fit which minimum is reached, at random.
  - O₂'s second Gaussian started on the left: 10 fragile runs, 165 above the best, but the
    standards worse (12 fragile, Σ cost +2 437).
  - Every peak started on the left, a library of typical shapes, or a grid over (dm, fc): worse,
    209–233 runs above the best.
- **The best cheap remedy is a score-gated escape (`escW0`).** After the least-squares pass, for
  each collapsed peak, one Jacobian evaluation predicts the cost decrease a revived second Gaussian
  would bring at 8 positions (dm ±1, ±1.5, ±2, ±2.5). One more fit is run only where the gain is
  above 0, and the lower cost is kept.
  - On the free fits: 9 / 7 fragile (runs / standards), 60 runs above the best (against 172), the
    cost lower in 154 runs and never higher.
  - In the full integration: 27 + 44 reported run areas move by ≥ 1 sd, and 3 borderline H₂
    decisions change. The pooled thresholds move by ≤ 8.4 % (H₂) and ≤ 3.2 % (O₂).
  - It fires in 41 % of the noise fits. Its time is ×1.12 interleaved (×1.19 in the workers of
    the full integration), within ×1.3 but above ×1.1.
  - `startsEsc` (README) reaches further: 39 runs above the best, against 60. It costs ×2.4.
- **The plain bound S310 ≥ 0 does not lead to better fits** (§6).
  - Of the 47 reported run areas it moves by ≥ 0.1 sd, only 6 come from the 3 fits where S310
    was negative, and those improve.
  - The other 41 move because the bound changes the solver's path in every fit. They end higher
    in cost in 22 and lower in 15 (Σ +170), and farther from the best known minimum's area in 24
    against closer in 15.
  - The 3 decisions are borderline H₂ that flip with the pooled threshold. The standards'
    fragility (8 → 14) is the same reshuffling: the bound is active in none of them.
- **Recommended:** keep the rebound (README §5) for S310, not the plain bound. Adopt no shape
  constraint. If a fix is wanted before the structural study (shape.md) is settled, `escW0` +
  rebound is the one within ×1.3 (`tcd-8`, §7).

## 1. How each candidate is measured

Each candidate is an option of `fitPeaks` (`fit-core.part.js`), so the free fits, the noise fits
and the refits all take it the same way.
- **Fragility:** README §1's test. Seven twins: the rounding null, the data × (1 + 1e-12), and the
  start nudged by ±1e-9, ±1e-7, +1e-5. A fit is fragile when an area moves by > 0.1 of its sd,
  an sd by > 0.1 of itself, or χ²ᵣ by > 0.1 of its own sd.
- **The best known minimum:** the lowest cost that any of the 182 free-fit runs of today's shape in
  this study reached on the same points, every candidate and every twin.
  - Every cost is the engine's own (`lib.mjs` `costUnder`), so a constraint's fit is costed in
    the unconstrained model. A vector of a bounded or re-prioritised fit is a point of that model
    too.
  - Since README's 146 runs, the varied-start runs of shape.md found lower minima, so the engine
    is now more than 1 above the best known in 172 runs, not 151.
- **The areas against the best known's:** a fit counts as away from them when H₂ or O₂ is ≥ 1 sd
  (the best fit's sd) from their areas there.
- **Full integrations:** `full.mjs` and gc-analytic's `compare.mjs` on the reported results.
- **Time:** `bench.mjs`, interleaved on one thread with nothing else running (§5).

## 2. Why a constraint cannot cure the trap

The peak is two equal Gaussians, the second at μ + dm·σ with weight fc, each with the same two
exponential tails.
- At fc = 0, ∂F/∂dm = 0 exactly: the column is fc times a shifted EMG's derivative.
- At dm = 0, ∂F/∂fc = 0 exactly, and ∂F/∂dm = fc·σ·∂F/∂μ.

So the single-Gaussian shapes are the union of two lines, fc = 0 for any dm and dm = 0 for any
fc. On both, the side of a would-be second Gaussian is invisible to first order. In the
cumulant expansion of a small second component, the mixture is
G + (κ₂/2)·G″ − (κ₃/6)·G‴ + …, with κ₂ = fc(1 − fc)dm²σ² and κ₃ = fc(1 − fc)(1 − 2fc)dm³σ³.
- The spread κ₂ is degenerate with σ to first order.
- The side enters only through the skewness κ₃.
- The mixtures that exist form a cusp, |κ₃| ≤ c·κ₂^{3/2}, whose point is the single Gaussian.

Any chart of the same family is singular there. The cumulant chart (κ₂, κ₃) has gradients at 0,
but its admissible set pins κ₃ to 0 when κ₂ = 0, so the side is lost again. A reparametrization
moves the trap; it cannot remove it. The same holds for the constraints:
- **fc ≥ fc_min** keeps the second Gaussian's weight. The collapse then goes to dm → 0, pulled
  there by dm's prior (0 ± 0.7), where dm's column is collinear with μ's.
- **A soft push on fc** (its prior's mean moved to 0.15, `fcPrior15`, or the prior made flat,
  `fcFlat`) does the same: 17–19 fragile runs, 167–170 above the best (§4).
- **A side, or a range |dm| ≥ d_min,** is non-convex unless the side is fixed. The data put O₂'s
  second Gaussian on both sides equally (§3). Fixed on the left for every peak (`dmNeg`), the fits
  that want it on the right are forced into worse minima: 317 runs above the best.

What the trap needs is a comparison of the two sides, which only another fit, or a local test of
one, gives. §4's score-gated escape is the cheapest such test found.

## 3. The shape at the best known minima (`scripts/shapes.mjs`)

Peaks with area ≥ 10 sd; the two Gaussians labelled with the smaller one second (fc ≤ ½).

| set | peak | n | a second Gaussian (fc ≥ 0.05) | of them on the left | \|dm\|: median [10 %, 90 %] | height ratio fc/(1 − fc): median [10 %, 90 %] | the engine's fit collapsed where the best has one: left, right |
|---|---|---:|---:|---:|---:|---:|---:|
| runs | H₂ | 387 | 310 | 50 | 1.20 [1.16, 2.20] | 0.36 [0.25, 0.72] | 49, 9 |
| runs | O₂ | 419 | 269 | 135 | 1.50 [1.11, 2.01] | 0.33 [0.11, 0.78] | 125, 25 |
| runs | S310 | 393 | 12 | 10 | 1.91 [0.16, 2.96] | 0.36 [0.25, 0.67] | 10, 2 |
| standards | O₂ | 21 | 19 | 4 | 0.89 [0.80, 1.06] | 0.54 [0.33, 0.86] | 4, 1 |
| standards | S310 | 21 | 9 | 6 | 2.62 [2.51, 3.00] | 0.80 [0.34, 0.91] | 2, 0 |

- **O₂'s second Gaussian falls on either side** with the same distance (1.5σ, about 0.6 s) and
  weight, so a side rule would forbid half the good fits. H₂'s is mostly on the right, and the
  engine finds those: its generic start is on the right. It misses the 49 on the left.
- **Empirical-Bayes priors** (median ± 1.4826·MAD of the runs' best fits):
  - they are tight on ls, lr1, lr2 and w2 (H₂'s ls −0.48 ± 0.04, against the engine's
    ln 0.5 ± 0.5);
  - for O₂'s dm they are bimodal (−0.84 ± 2.56): no single prior describes both sides;
  - as engine constants they would have to sit in the method beside the peak times, like the
    step's prior. They hold for this column, carrier and detector only. Another instrument's
    peaks have other widths and tails, and a prior centred there would bias its shapes. The
    engine's generic weak priors exist for that reason.

  They were not run as a remedy, since dm cannot be given one.
- **What O₂'s second Gaussian is** is studied in shape.md §3: not a second species (the carrier
  is argon, and it does not follow anything but O₂ itself); its side is random from injection to
  injection.

## 4. The candidates on the free fits (`scripts/constraints.mjs`)

Against the engine on the same points, the engine's cost. "Above the best" means more than 1
above the best known minimum. "Away" means a gas ≥ 1 sd from the best known's area.

| candidate | what it does | runs: fragile (≥ 1 sd) | runs: cost lower / higher (Σ) | runs: above the best (Σ gap) | runs: away | standards: fragile | standards: above the best | H₂ + O₂ areas moved ≥ 0.1, ≥ 1 sd (runs, of 840) | evaluations × (runs) | escapes fired (won), runs |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| the engine | v626 | 17 (10) | — | 172 (1 522) | 70 | 8 | 11 | — | 1 | — |
| `fcMin02` | fc ≥ 0.02 | 16 (9) | 2 / 418 (+3) | 171 (1 525) | 68 | 11 | 11 | 9, 4 | 0.99 | — |
| `fcMin05` | fc ≥ 0.05 | 16 (9) | 5 / 415 (−93) | 172 (1 427) | 67 | 12 | 12 | 14, 8 | 0.96 | — |
| `fcMin10` | fc ≥ 0.10 (a height ratio ≥ 0.11) | 18 (9) | 10 / 410 (−80) | 174 (1 430) | 68 | 15 | 15 | 27, 11 | 0.91 | — |
| `fcPrior15` | fc's prior 0.15 ± 0.4, off its bound | 17 (10) | 12 / 408 (−25) | 167 (1 466) | 67 | 10 | 11 | 29, 8 | 0.90 | — |
| `fcFlat` | no prior on fc | 19 (10) | 19 / 385 (+79) | 170 (1 581) | 71 | 13 | 12 | 51, 12 | 0.88 | — |
| `dmNeg` | dm ≤ 0 (every second Gaussian on the left), started there | 20 (12) | 99 / 295 (+2.1e5) | 317 | 133 | 11 | 20 | 509, 193 | 1.48 | — |
| `startO` | O₂ started on the left (dm −0.9) | 10 (5) | 167 / 160 (+72) | 165 (1 595) | 66 | 12 | 15 | 411, 82 | 1.00 | — |
| `startM` | every peak started on the left | 74 (34) | 143 / 233 (+14 588) | 224 | 91 | 16 | 17 | 464, 122 | 1.21 | — |
| `lib3` | the start from a library of each gas's typical shapes (one, left, right), areas solved linearly | 26 (9) | 140 / 169 (+125) | 209 | 72 | 12 | 11 | 273, 55 | 0.95 | — |
| `grid` | the same from a grid over (dm, fc) | 74 (62) | 123 / 205 (+56 597) | 233 | 111 | 13 | 11 | 348, 115 | 1.15 | — |
| `esc05` | one fit more where any fc < 0.05, revived on the left | 11 (4) | 160 / 0 (−812) | 60 (722) | 30 | 7 | 11 | 249, 56 | 1.44 | 420 (160) |
| `escG1` | … only where the score predicts > 1 at dm ±1.5 | 10 (5) | 99 / 0 (−638) | 99 (888) | 33 | 7 | 10 | 172, 53 | 1.08 | 107 (99) |
| `escG0` | … > 0 at dm ±1.5 | 9 (4) | 113 / 0 (−684) | 91 (843) | 30 | 7 | 10 | 192, 56 | 1.11 | 140 (113) |
| `escW1` | … > 1 at dm ±1, ±1.5, ±2, ±2.5 | 9 (4) | 136 / 0 (−763) | 73 (766) | 24 | 7 | 10 | 234, 66 | 1.11 | 145 (136) |
| **`escW0`** | **… > 0 at dm ±1, ±1.5, ±2, ±2.5** | **9 (4)** | **154 / 0 (−806)** | **60 (726)** | **22** | **7** | **10** | **262, 68** | **1.14** | **188 (154)** |
| `revW0` | the same revival in the robust pass's solution, no fit more | 11 (6) | 156 / 29 (−614) | 62 (916) | 25 | 8 | 10 | 274, 69 | 1.06 | — |
| `lib3` + `escW0` | | 14 (5) | 224 / 108 (−1 012) | 107 (520) | 23 | 10 | 7 | 365, 91 | 1.11 | 186 (152) |
| `startsEsc` | README's multi-start | 5 (1) | 196 / 1 (−1 180) | 39 (356) | 16 | 6 | 5 | 303, 65 | 2.85 | — |
| `startsAll` | … and the swap | 5 (1) | 197 / 1 (−1 184) | 37 (353) | 16 | 6 | 5 | 303, 65 | 2.99 | — |
| `bound` | S310 ≥ 0 by the solver's bound, every pass | 13 (7) | 98 / 110 (−168) | 172 (1 352) | 72 | 14 | 13 | 52, 11 | 0.99 | — |

- **The score.** `reviveGains` costs one residual and one Jacobian evaluation at the converged fit
  with the collapsed fc set to 0, a Cholesky factor of the other columns' JᵀJ, and two EMGs a
  position.
  - It returns what the revived fc column adds to the Gauss–Newton decrease, ½g²/S, with g and S
    the column's gradient and square outside the other columns' span, less what moving dm costs
    its prior.
  - A first version from fc's column alone saw no gain: the main Gaussian's σ, μ and tails absorb
    a shoulder to first order, and the projection is what reveals it.
  - Scanning eight positions instead of two catches 31 more runs at 2 % more evaluations.
- **The escapes fire where they win.** `escW0` fires in 188 runs and wins in 154. Of the 60 runs
  it leaves above the best:
  - in 39 the score saw no gain (gaps of 3–5 in median, O₂ and H₂ wanting a component on the left);
  - in 15 it won but did not reach the best;
  - in 6 it lost.
- **The data starts are worse** than the generic start. A start with a lower cost does not lead
  the robust pass to a lower minimum, and a start that commits to a side by its cost turns small
  differences into a choice of basin.

## 5. `escW0` in the full integration, and the time

Against the engine (`full.mjs`, `compare.mjs`):

| | `escW0` |
|---|---:|
| reported run areas moved ≥ 0.1, ≥ 1 sd (H₂; O₂) | 132, 27 of 392; 127, 44 of 419 |
| standards' reported O₂ moved ≥ 1 sd | 1 of 21 |
| decisions changed | 3 H₂, all borderline (1–7 % above T → not detected) |
| pooled T moved > 1 %: of 9, max (H₂; O₂) | 8, 8.4 %; 5, 3.2 % |
| \|ΔT\| / its bootstrap sd, max over the run files (H₂; O₂) | 0.66; 0.44 |
| noise areas: KS rejects (of 20) | 0 |
| χ²ᵣ of the free fits: higher / lower | 0 / 158 |
| `CALS_filtrato` O₂ line: Δslope, Δintercept / SE | 0.002, 0.005 |
| k / sd (H₂, O₂) | 1.05, 0.34 |
| rates by k / sd; through the lines / sd (H₂, O₂) | 0.88, 0.29; 0.36, 0.50 |
| escapes fired (won): free fits; noise fits; refits | 195 of 441 (158); 3 992 of 9 780 (3 117); 59 of 264 (41) |
| evaluations, all fits | ×1.13 |

- The noise fits fire the escape about as often as the free fits (41 %). Their background holds
  the free fit's own shape. Where that shape has a second Gaussian, a noise fit from the generic
  start collapses as the engine does, and the escape brings it back.
- The pooled thresholds move far less than with `startsEsc` (README: up to 22 %), and the noise
  areas' distributions are unchanged (no KS reject).
- **The time** (`bench.mjs`: 20 chromatograms, 2 a file, the noise fits capped at 4 a gas, 3 rounds
  interleaved on one thread, nothing else running):

  | engine | × the engine's time: all | run files | standards |
  |---|---:|---:|---:|
  | `escW0` | ×1.12 [1.11, 1.16] | ×1.17 | ×1.03 |
  | `escW0` + rebound | ×1.14 [1.12, 1.14] | ×1.19 | ×1.02 |
  | `startsEsc` + rebound | ×2.40 [2.40, 2.44] | ×2.84 | ×1.51 |

## 6. The plain bound S310 ≥ 0 (`scripts/s310bound.mjs`)

The bound in every fit, against the engine, full integrations:

| reported run areas moved by ≥ 0.1 sd | n (≥ 1 sd) | same window, same points | cost lower / higher in the bound's (Σ) | χ²ᵣ median change | closer to the best known's area / farther | within 0.1 sd of it: engine, bound |
|---|---:|---:|---:|---:|---:|---:|
| H₂ | 20 (5) | 18 | 10 / 8 (−113) | −0.17 % | 7 / 11 | 9, 6 |
| O₂ | 27 (8) | 25 | 11 / 14 (−94) | +0.31 % | 12 / 15 | 13, 6 |
| both | 47 (13) | 43 | 21 / 22 (−207) | +0.25 % | 19 / 26 | 22, 12 |
| both, S310 ≥ 0 in the engine's fit | 41 (11) | 37 | 15 / 22 (+170) | +0.42 % | 15 / 24 | 21, 11 |

- **Where S310 was negative** (3 fits, 6 of the areas), the bound gives the better minimum. In
  2026.11.16 #23 the cost is 99 lower, χ²ᵣ goes from 3.09 to 2.43, and O₂ comes from 4.8 sd to
  0.6 sd of the best known's area.
- **Everywhere else, the moves are the bound's change of the solver's path,** and they go to worse
  fits more often than to better ones: higher in cost in 22 of 37 (Σ +170), farther from the best
  known's area in 24 against closer in 15.
  - In scipy's TRF, which the engine follows, a finite bound sets that variable's Coleman–Li
    scaling at every iteration, so every path changes (README §4.3).
  - The 13 moves of ≥ 1 sd are in 10 fits:
    - 4 end more than 20 higher in cost, and 2 more end 1.8 and 8.8 higher;
    - 2 end lower: the negative-S310 fit (−99) and one by 8;
    - 2 fit other points.
- **The 3 decisions** are borderline H₂. In the runs:
  - 2026.11.12 #2: the free area 10.2 against T 10.2, then T 10.3;
  - 2026.11.19 #3: 16.6 against 16.5, then 17.3.

  Their free areas barely move. The pooled thresholds move because the noise fits' paths change.
  The third is a standard's own threshold, the largest of 19 noise areas.
- **The standards' fragility, 8 → 14:**
  - the bound is active at none of the 14 fragile standards' fits (S310 from 14.5 to 595);
  - 7 standards become fragile and 1 stops;
  - all are O₂ standards with competing minima (README §2.3: the large O₂ and the S310/tail
    trade), whose twins land on either side, by −146 to +212 in cost;
  - the robust pass reaches its cap in 10 of 21 standards both ways (3 of the 7 new ones), and
    the bound's fits are lower in cost than the engine's in 8 standards and higher in 7.

  The new paths put a different set of standards on a basin boundary: a reshuffling, not an
  effect of S310 ≥ 0.
- **So:** the rebound (README (ii')), which refits with the bound only where S310 comes out
  negative, keeps the 3 good corrections and none of the 41 random moves.

## 7. Recommended plan

1. **No shape constraint.** The fc bounds, the soft pushes, a side for dm, the starts and the
   empirical-Bayes priors either leave the trap or make it worse. A reparametrization of the same
   mixture cannot remove it (§2).
2. **S310 by rebound, not by the plain bound** (§6, README §5.2).
3. **The structural question goes first** (shape.md). If a remedy is wanted before it is
   settled:
   - `escW0` + rebound is the best one within ×1.3: ×1.14 the engine's time (§5), about 60 runs
     above the best known against 172 now, and 39 with `startsEsc` at ×2.4;
   - about 40 lines in `fitPeaks`: `reviveGains`, its 8 positions, one more fit where a gain
     shows, the lower cost kept;
   - it changes results: 71 reported run areas move by ≥ 1 sd, 3 borderline decisions change, and
     the thresholds move by ≤ 8 %.
4. **The engine's id:** any of these changes, the rebound alone included (it moves 3 run fits),
   gives a new `ENGINE_ID`, `tcd-8`. Every saved project is
   then integrated again once as it opens, by CLAUDE.md's rule: no old results kept, no code for
   the old fit. Its tests are README §6's (golden digests updated, a stuck-peak and a nudge test
   on synthetic windows), plus one where the score fires on a synthetic left shoulder and does
   not on a single Gaussian.

## 8. Scripts (`scripts/`)

| script | what it does |
|---|---|
| `fit-core.part.js` | the options: `lim`, `prior`, `start`, `fcSoft`, `esc` (with `score`, `sides`), `revive`, `lib`, the shape models and sharing of shape.md; `reviveGains`, `dataStart`; `FIT_STATS` (the escapes by caller) |
| `engine.mjs` | the options by name; the stats kept in the result's `diag` |
| `lib.mjs` | `costUnder` (the engine's cost of any fit's vector, and its points), `bestKnown` |
| `constraints.mjs` | §4: the candidates against the engine and the best known minimum |
| `shapes.mjs` | §3 and shape.md §3: the shape at the best known minima, the priors, the library, O₂'s second Gaussian |
| `s310bound.mjs` | §6: the bound's moves, decisions and the standards' fragility |

To reproduce, from `scripts/` (DATA: the data folder; OUT: a folder outside the repository):

```sh
for r in fcMin02 fcMin05 fcMin10 fcPrior15 fcFlat dmNeg startO startM lib3 grid esc05 escG1 escG0 escW1 escW0 revW0 lib3+escW0 bound; do
  for t in "" recip scale nudge nudgeM nudge7 nudge7M nudge5; do
    node run.mjs DATA OUT --free --spec=${r//+/,}${t:+,$t} --save=f-$r${t:++$t}; done; done
node constraints.mjs OUT --twins=recip,scale,nudge,nudgeM,nudge7,nudge7M,nudge5 --cands=fcMin05,startO,escW0,...
node shapes.mjs OUT
node run.mjs DATA OUT --spec= --save=core; node run.mjs DATA OUT --spec=escW0 --save=full-escW0
node run.mjs DATA OUT --spec=bound --save=full-bound
node full.mjs OUT core full-escW0 full-bound; node ../../gc-analytic/scripts/compare.mjs DATA OUT core full-escW0
node s310bound.mjs OUT core full-bound
node bench.mjs DATA OUT --specs=";escW0;escW0,rebound;startsEsc,rebound" --rounds=3
```

# GC fit: `p2d` made fast, with the same results to the bit

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

**Implemented in v627** (`gc-tcd.js` `pulseShape`, `pulseCache`, the fused sweep in `svdThin`;
`ENGINE_ID` `tcd-8`) as §6 plans it: 9 slots a peak, no reduction layer, within research/gc-fast's
configuration C1 (its FINAL.md: the acceptance).

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626
(`ENGINE_ID` `tcd-7`) with gc-fragile's harness ([../gc-fragile/README.md](../gc-fragile/README.md))
and gc-starts' analytic start ([../gc-starts/README.md](../gc-starts/README.md)) spliced in, as
gc-final ran it. The configuration made fast is gc-final's `p2d` (§5 there): the two-slope pulse
ending at 0 (gc-fragile load.md §5.1) for every peak, the analytic start, τ1's soft prior at the
method's V/F (sd 0.1 in the log, every peak with a gas), ftol 1e−6 and the S310 rebound
(`p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1`). The data are the user's 9 run files (421
chromatograms) and `CALS_filtrato` (21 standards), in the container only; this page quotes only
aggregates, counts and timings.

**In short:**
- **Where the time goes.** As for every engine here, 85 % of it is in the noise fits, 55–60 % of the
  solver in their robust pass. Against the sawtooth in the same configuration, `p2d` takes 1.61 times
  the iterations (a noise fit's robust and least-squares passes 69 + 32 evaluations against 47 + 14)
  and 1.35 times each iteration: the SVD of 32 columns against 29 (×1.32), its shape's derivatives
  (×1.4: two steps beside the three ramps, three shape slots), and a reduction layer for the held q2
  that the sawtooth has none of (0.10 ms an iteration). 1.61 × 1.35 ≈ 2.2 (§1).
- **Three speed-ups, each giving the same doubles** (§2), timed against v626 interleaved (§4):
  - `cache`: `p2d`'s shape as code of its own, its special functions kept from the residuals for the
    Jacobian at the same point: the shape's derivatives cost no exponential and no erfcx; **×1.39**;
  - `red` + `reuse`: the reduced problem (q2 left out) copied by index lists into one array; **×1.09**;
  - `jacobi`: each Jacobi rotation in the SVD sums the next pair's dot products in its own pass (the
    SVD ×0.88); **×1.08**.
- **The final ratio against v626: ×1.40 on all files, ×1.62 on the run files, ×1.01 on the
  standards** (7 rounds, ranges ×1.34–1.49 / ×1.49–1.72 / ×0.94–1.05), against ×2.28 / ×2.60 / ×1.62
  for `p2d` as it was: ×1.63 faster, within the user's ×2 (§4). The full integration of the user's
  files: 969 s of cpu against 1 637 s.
- **The same results, to the bit** (§3): all 442 chromatograms of the full integration (9 903 noise
  fits, 222 refits), 884 of 884 gases decided the same (area, T, U, det, sus), the free fits and
  their eight perturbed runs (3 978 fits) the same, so the same minima, the same T and U and the same
  fragile set; synthetic chromatograms and 4 000 synthetic shapes the same too.
- **Dropped** (§5): the robust pass stopped at ftol 1e−6 (×0.89 of the time, but 441 of 442 results
  move, T by up to 9.6 %); shared exponentials, fewer evaluations, Jacobian reuse (another rounding or
  other iterates); the robust pass's last Jacobian and the noise fits' sd (identical but < 2 %).
- **For `tcd-8`** (§6): the shape written as `p2dShape` with its terms kept, no held slot (so no
  reduction), the fused Jacobi sweep in `svdThin`; acceptance bit for bit against this harness.

## 1. Where `p2d`'s time goes (`scripts/profile.mjs`)

The engine's own timers (`prof`: they wrap calls and count, the doubles unchanged) on gc-starts'
bench chromatograms: 2 of each file (18 of run files, 2 standards), their noise fits capped at 4 a gas
so that the mix of free fits, noise fits and refits stays a real integration's; one thread, one
round, the machine otherwise idle. The counts are exact; the times are one engine after another
(±10 % between runs: the ratios between engines are §4's job). The run files, a chromatogram:

| | v626 | the sawtooth, same configuration | `p2d` | `p2d`, fast (§2) |
|---|---:|---:|---:|---:|
| time (the timers), ms | 520 | 637 | 1 364 | 918 |
| residuals / Jacobians / SVDs | 741 / 640 / 619 | 617 / 521 / 501 | 1 027 / 828 / 808 | the same |
| the noise fits: share of the time | 83.5 % | 85.3 % | 85.7 % | 85.9 % |
| a noise fit's evaluations: robust pass, least squares, the χ²ᵣ > 4 restart (its rate) | 51, 17, 45 (0.11) | 47, 14, 29 (0.12) | 69, 32, 52 (0.13) | the same |
| the noise fits' robust pass: share of the solver | 60 % | 63 % | 55 % | 57 % |
| residuals: the window's model, ms each | 0.100 | 0.219 | 0.238 | 0.104 |
| Jacobian: the peak shapes' derivatives, ms each | 0.040 | 0.251 | 0.353 | 0.081 |
| Jacobian: filling J; the reduction (+ the residuals'), ms each | 0.018; — | 0.029; — | 0.035; 0.074 (+0.022) | 0.024; 0.019 (+0.003) |
| SVD, ms each (Jacobi sweeps) | 0.527 (7.7) | 0.554 (8.0) | 0.729 (8.2) | 0.72 (8.2) * |
| the solver's shares: model / derivatives / J filled and reduced / SVD / the rest of the loop | 15 / 5 / 2 / 65 / 13 % | 22 / 21 / 2 / 45 / 9 % | 18 / 22 / 8 / 44 / 8 % | 12 / 8 / 4 / 65 / 11 % |

(* The SVD alone, on 600 matrices of synthetic `p2d` fits, interleaved: ×0.876 with `jacobi`, the
same doubles; the profile's one pass does not resolve it. The free fits are 10–11 % of the time, the
refits 3–6 %, the fits' set-up outside the solver 2–3 %.)

- **The noise fits are the time,** as gc-speed found for v624: a chromatogram has 2 × its plan's
  noise fits, each a robust pass (soft-L1, used to find glitches) and a least-squares pass, 13 % of
  them restarted from the start when χ²ᵣ > 4; the robust pass alone is more than half of the solver.
- **`p2d` against the sawtooth: ×1.61 the iterations (SVDs), ×1.66 the residuals, ×1.59 the
  Jacobians** (the noise fits' passes 69 + 32 against 47 + 14 evaluations: 32 parameters against 29,
  the heights' q0 wide, 0–100), **and ×1.35 an iteration** (1.66 ms against 1.23): the SVD ×1.32
  (the QR goes as n², the Jacobi sweeps as n³, and 8.2 sweeps against 8.0), the shape's derivatives
  ×1.4 (the jump and the drop are steps beside the three ramps' terms; three shape slots against
  one; q2's derivative worked out and thrown away), 0.10 ms of reduction (gc-fragile's wide engines
  hold q2 in a tenth slot, left out of the problem by `reduction`: the full J built, then copied),
  the model ×1.1. 1.61 × 1.35 = 2.2, the time's ratio.
- **Inside one `p2d` iteration** the SVD is 44 %, the shape 40 % (its value and derivatives: three
  knots × two tails, each point an exponential and an erfcx a knot and a tail, worked out again for
  the Jacobian at the point the residuals were just worked out at), the reduction 6 %. Of the SVD,
  about two thirds are the one-sided Jacobi sweeps on the 32 × 32 R by their operation counts (97 %
  of the pairs rotated in each of the first three sweeps, then 95, 85, 58, 16 and 1 %, and a last
  sweep with none), a third the Householder QR of the augmented J (about 350 × 32).
- **The standards** (2 here, too few for shares): a noise fit of `p2d` takes 313 evaluations (the
  sawtooth 151, v626 280), and S310's rebound (refitted ≥ 0 where it comes out negative) takes 44 % of
  `p2d`'s solver there: a quarter of their noise fits are fitted twice, the second time with long
  passes (250–380 evaluations).

## 2. The speed-ups, one at a time

Every speed-up gives the doubles of the code it replaces: the same arguments to the same special
functions, the same expressions summed in the same order. Where a term is left out, it is an exact
±0 added to a sum that starts at +0 (which so never holds −0): the sum is unchanged. Each is an
option of `scripts/engine.mjs` (text edits of the spliced engine, the functions in
`scripts/fast.part.js`).

| option | what it does | gain, all files (run files, standards) |
|---|---|---:|
| `cache` | `p2dShape` in place of `pwlShape`'s `'p2d'`: the one pulse's code (its three knots, the two tails unrolled; no atoms' arrays, closures or generic branches a point); the terms of each point, knot and tail (G, C, R, the EMG density f) kept with the six slots they depend on (μ, ln σ, ln W/σ, u, ln τ1/σ, ln (τ2 − τ1)/σ: not the heights, not w2), so the Jacobian, which the solver asks for where it last worked out the residuals, takes them back with no exponential and no erfcx; the sums with `pwlShape`'s expressions in its order, less the pulse's structural zeros (the joint's step is 0, the heights' knots do not move) | **×1.39** (×1.39, ×1.37) |
| `red` + `reuse` | the reduced problem (fit-core's `reduction`, q2 left out) where each kept parameter is its own column: the window's vector, the residuals and J copied by index lists instead of closures (J's entry 0 + v, as `reduction`'s v·1 added to its 0); the full and the reduced J each in one array for the problem (the solver holds one Jacobian at a time) | **×1.09** (×1.09, ×1.10) |
| `jacobi` | `svdThin`'s one-sided Jacobi: the rotation of the columns p, q sums the dot products of the new column p and the column q + 1 (the next pair's) in its own pass, in the same order; where the pair is not rotated, as before | **×1.08** (×1.05, ×1.07); the SVD ×0.88 |
| all three | | **×1.63** (×1.60, ×1.61) |

**The shape alone** (`shapecheck.mjs`, one peak on the window's 291 points, µs, the machine idle):

| | `pwlShape` (gc-fragile) | `p2dShape` |
|---|---:|---:|
| F | 88.0 | 38.6 (its terms worked out and kept) |
| the Jacobian, nothing kept | 150.1 | 62.4 |
| the Jacobian after F at the same point | 150.1 | 35.5 |
| F, then the Jacobian there (the solver's iteration) | 238.1 | 74.1 (×3.2) |

The one pulse's code halves F (the terms are the same calls, in a loop without the generic atoms);
the structural zeros take about a third off the derivatives' sums (in timings taken under load
while it was written); the kept terms take the special functions out of the Jacobian. After all
three, the SVD is 65 % of an iteration, the model 12 %, the derivatives 8 %, the rest of the
trust-region loop 11 % (§1's last column).

## 3. The identical-results check (`scripts/same.mjs`, `scripts/synthsame.mjs`, `scripts/shapecheck.mjs`)

The reference is the configuration as gc-starts' `run.mjs` runs it; the fast engine is the same
spec with `cache,red,reuse,jacobi`. **Every result is the same to the bit:**

| check | what is compared | result |
|---|---|---|
| the user's files, the full integration (`same.mjs`) | 442 chromatograms (421 of run files, 21 standards) as the app integrates them: 445 free fits (S310's rebounds counted), 9 903 noise fits, 222 refits, 1.12 M evaluations; every number of every result by `Object.is` (areas, sd, apex, χ²ᵣ, parameters, steps, spikes, glitch zones, the noise areas, the refits, fitPeaks's diag with its counts of evaluations and analytic starts) | **442 of 442 the same**; each file decided (`decideSeries`): **884 of 884 gases the same** (area, free area, T, U, det, sus), no decision changed |
| the user's files, the free fits and the perturbed runs gc-starts' `free.mjs` reads for fragility and the best known minima (`same.mjs --free`) | the free fits as they are, their seven twins (`recip`, `scale`, `nudge`, `nudgeM`, `nudge7`, `nudge7M`, `nudge5`) and the varied starts (`startsVar`): 9 × 442 | **all 3 978 the same** |
| synthetic chromatograms (`synthsame.mjs`) | a series of 10 (absent, weak, strong and the largest standards' gases, two widths) with its noise plan, noise fits and refits; their free fits × (1 ± 1e−9) | **all the same**, the series decided the same |
| synthetic shapes (`shapecheck.mjs`) | `p2dShape` against `pwlShape`, 4 000 random shapes over the kind's limits (q0 0–100, q2 0 and free, μ beyond the window's ends), F and the ten derivative columns: F alone, the Jacobian after F, with nothing kept, after F with other heights and w2 | **0 differ** |

So the minima are the same, every area and decision is identical (not merely within 1e−6), T and U
are unchanged (the estimator counts the same noise fits, on the same pieces, with the same
results), and the fragile set is the same: it is computed from these free fits and twins, all
identical. The two full integrations took 969 s and 1 637 s of cpu (2 workers each, not
interleaved: ×0.59).

## 4. The final ratio against v626 (`scripts/bench.mjs`)

`bench.mjs`: gc-starts' bench chromatograms (20: 2 a file, the noise fits capped at 4 a gas), one
thread, 7 rounds; each chromatogram is integrated by every engine in turn, the order rotated with the
chromatogram and the round, so a load that changes within a round reaches every engine alike; a
round's ratio is an engine's time over v626's in that round, the median kept with its range:

| engine | all | run files | standards |
|---|---:|---:|---:|
| v626 (`tcd-7`) | ×1 | ×1 | ×1 |
| the sawtooth, same configuration (gc-final's verdict) | ×1.024 [0.988, 1.073] | ×1.222 [1.138, 1.250] | ×0.633 [0.605, 0.716] |
| `p2d` (gc-final's) | ×2.284 [2.136, 2.370] | ×2.600 [2.382, 2.627] | ×1.623 [1.587, 1.852] |
| … `cache` | ×1.644 [1.577, 1.732] | ×1.867 [1.749, 1.905] | ×1.185 [1.121, 1.387] |
| … `cache`, `red`, `reuse` | ×1.514 [1.467, 1.558] | ×1.710 [1.660, 1.790] | ×1.077 [1.045, 1.139] |
| **… `cache`, `red`, `reuse`, `jacobi`** | **×1.401 [1.342, 1.492]** | **×1.624 [1.492, 1.717]** | **×1.007 [0.944, 1.052]** |
| `p2d` with the robust pass at ftol 1e−6 (a probe, §5) | ×2.043 [1.954, 2.136] | ×2.282 [2.112, 2.360] | ×1.600 [1.513, 1.676] |

- **`p2d` made fast costs ×1.40 of v626 on all files, ×1.62 on the run files and ×1.01 on the
  standards**, within the user's ×2 everywhere, its worst rounds too (×1.49, ×1.72, ×1.05).
  The sawtooth and `p2d` as they were come out as gc-final measured them (×0.99 and ×2.22–2.32; run
  files ×1.18 and ×2.51–2.60; standards ×0.62 and ×1.63–1.65).
- **Contention.** This bench ran with the machine otherwise idle (load 1.0–1.5; the other agent's
  integrations had stopped). An earlier bench of the same engines at load 3–4, with the engines
  interleaved by round as gc-starts' bench does, gave the same order with ranges three times as wide
  (`p2d` ×1.75–2.36): only the interleaved ratios count, and the load moved them by less than their
  range. The full integrations' cpu (969 s against 1 637 s, ×0.59) ran at 2 workers beside other
  jobs and is not interleaved.
- `jacobi` speeds up the SVD of every engine, v626's too; the ratio here is against v626 as it is.

## 5. Dropped, and why

- **The robust pass stopped at ftol 1e−6** (`robF6`, a probe; scipy's 1e−8 now, while the
  least-squares pass has 1e−6): ×0.89 of the `p2d` engine's time in the bench (×2.04 against v626
  instead of ×2.28), but 441 of the 442 results of the full integration move: the free areas by up
  to 8.3·10⁻³ relative, T by up to 9.6 %, U by up to 4.5 % (no decision changed). A tolerance is
  part of the configuration, not of its speed.
- **Sharing the exponentials between the pulse's knots** (each knot's exp(r²/2 − x·r) is the first
  knot's times a constant): every term rounded otherwise, which gc-speed found moves the fragile
  fits far (one ulp in the EMG: an H₂ area by 63 %, T by up to 18×); its gain is bounded by the terms'
  exponentials, a part of the model's 12 % of the time. Not tried.
- **Value and Jacobian in one pass at every evaluation:** the solver rejects about one step in five
  (1027 residuals for 828 Jacobians a run chromatogram), whose Jacobian would be thrown away; the kept
  terms already leave the Jacobian's pass without special functions.
- **Fewer evaluations** (the Jacobian reused or updated, other stopping rules, the χ²ᵣ > 4 restart
  skipped, the noise fits warm or fewer): each changes the iterates or what the estimator counts.
- **The robust pass's last Jacobian** (worked out after its last step and not used): the results the
  same, only the diagnostic `robustStatus` can change; 1 of about 56 Jacobians a pass, < 0.5 %.
- **The noise fits' sd** (their areas alone are read): the same results, a small gain (JᵀJ and the
  pseudo-inverse of a 32 × 32 matrix a fit; gc-speed measured ≤ ×1.03 for v624), and fitOnce would
  need to know its caller; for the port, optional.
- **Other SVD work:** the columns' norms kept between pairs (gc-speed: slower, a single sum is
  latency-bound), R's triangle in the first sweep (≤ 4 % of the sweeps, and V fills at once), WASM
  with f64x2 (exact lane by lane, but a build step the app has none of).
- **The reduced Jacobian written directly** (no full J copied): about 2–3 % more in the harness; the
  port has no held slot, so it has it by construction (§6).

## 6. Porting it into `gc-tcd.js` (`tcd-8`; a plan, not done here)

The speed-ups belong in the engine as code of its own, not as patches; with `p2d` taken as gc-final
§6 plans it (`NP` 9 with q0, no held slot), in the same `tcd-8` as the shape, the start and the prior:

1. **The shape** as a function of its own (in place of `peakInto`/`peakGrad` for the pulse), written as
   `p2dShape` is: its value pass works out each point's terms (by knot and tail: G, C, R, the EMG
   density f) into the peak's buffer, beside the six slots they depend on (μ, ln σ, ln W/σ, u, the two
   tails); its Jacobian at the residuals' point reads them back, checked by `===` on those slots and
   worked out again otherwise, as v626's `termsOf` does for today's EMGs. The sums with pwlShape's
   expressions in its order, less the pulse's structural zeros (the joint's step, the heights' fixed
   knots). The shape's derivatives then cost no exponential and no erfcx.
2. **No reduction layer:** with q2 gone from the slots (9 a peak, 7 prior rows), the window's Jacobian
   is written at its final size, so `red` and `reuse` come for free (the harness needs them only
   because gc-fragile's wide engines hold q2 in a tenth slot). Writing the same doubles needs the
   reduced problem's layout (columns in slot order, q0 after w2, its prior row after w2's) and q2's
   terms as the harness has them (1 + q2 with q2 = 0 is 1; −q2·H a zero, left out).
3. **`svdThin`:** the Jacobi rotation of the columns p, q sums the next pair's dot products in its
   pass (10 lines; every engine gains it, today's too).
4. **Tests** (`tests/`, synthetic): the shape bit for bit against a plain implementation kept in the
   test (shapecheck.mjs's four cases: F, the Jacobian after F, with nothing kept, after F with new
   heights), against central differences and of area 1 (gc-fragile's plugcheck.mjs); the SVD bit for
   bit against the plain sweep on random matrices; the window's Jacobian against differences, as
   v626's test does; the goldens (`tests/golden/tcdengine.json`, the engine's hash) with the new id.
5. **Acceptance before the push:** the app's `tcd-8` against this harness's configuration on the
   user's data, every result and every decided gas bit for bit (`same.mjs`'s check, with gc-final's
   acceptance besides), and the bench under ×2 against `tcd-7`.

## 7. Scripts

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (OUT) and prints only aggregates, counts and timings.

| script | what it does |
|---|---|
| `scripts/engine.mjs` | gc-starts' engine with this study's options: `prof` (timers and counters), the speed-ups `cache`, `red`, `reuse`, `jacobi`, the probe `robF6` |
| `scripts/fast.part.js` | the speed-ups' functions, spliced in: `p2dShape` and its kept terms (`p2dCache`, `p2dTerms`), `plainReduction` |
| `scripts/jobs.mjs` | the chromatograms timed (gc-starts' bench's choice), each engine's method at a file's split ratio |
| `scripts/profile.mjs` | §1: the kinds of fit, the passes, the solver's parts, by run files and standards |
| `scripts/bench.mjs` | §2, §4: engines timed against the first, interleaved by chromatogram, rounds |
| `scripts/same.mjs` | §3: a full integration (or the free fits) of the user's files against the reference's, bit for bit, and decided |
| `scripts/synthsame.mjs`, `scripts/synthetic.mjs` | §3: the same check on synthetic chromatograms (no user data) |
| `scripts/shapecheck.mjs` | §2, §3: `p2dShape` against gc-fragile's `pwlShape` on random synthetic shapes, bit for bit, and their times |

To reproduce, from `scripts/` (DATA the user's folder, OUT a folder outside the repository;
`P=p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1`, `F=cache,red,reuse,jacobi`, `A2="^(2026\.03|HG)"`):

```sh
node profile.mjs DATA OUT --specs=";psaw,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1;$P;$P,$F" --per=2 --rounds=1 --split2="$A2"
node shapecheck.mjs OUT
node synthsame.mjs OUT --specs="$P;$P,$F"
(cd ../../gc-starts/scripts && node run.mjs DATA OUT --spec=$P --save=ref --workers=2 --split2="$A2")
node same.mjs DATA OUT --spec=$P,$F --ref=ref --save=fast --workers=2 --split2="$A2"
for t in "" recip scale nudge nudgeM nudge7 nudge7M nudge5 startsVar; do
  (cd ../../gc-starts/scripts && node run.mjs DATA OUT --free --spec=$P${t:+,$t} --save=f-ref${t:+-$t} --workers=2 --split2="$A2")
  node same.mjs DATA OUT --free --spec=$P${t:+,$t},$F --ref=f-ref${t:+-$t} --save=f-fast${t:+-$t} --workers=2 --split2="$A2"
done
node same.mjs DATA OUT --spec=$P,robF6 --ref=ref --save=probe-robF6 --workers=2 --split2="$A2"
node bench.mjs DATA OUT --specs=";psaw,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1;$P;$P,cache;$P,cache,red,reuse;$P,$F;$P,robF6" --rounds=7 --split2="$A2"
```

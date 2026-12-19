# GC fit: the least-squares solver made faster for `tcd-8`

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

Research, not part of the app: no app file is changed. `tcd-8` is `p2d` with gc-starts' analytic
start and τ1's soft prior; its reference **R** is gc-p2d-speed's fast engine in the configuration
`p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi`
([../gc-fast/README.md](../gc-fast/README.md)). This study is one layer of the search for speed:
**the least-squares solver**, the port of scipy's `least_squares(method='trf')` that every fit runs
(a robust pass with the soft-L1 loss, a least-squares pass from its solution, a restart where
χ²ᵣ > 4), noise fits included. The user's rule: results need not be bit-identical, but **any
variant at least as precise as R is kept**, however small its gain; one that loses precision is
documented and dropped. Every verdict below is gc-fast's gate (`gate.mjs` at c18474f, every one the same, to the
numbers, at e935d1c: quick mode, 22 chromatograms, for every candidate; full mode, 442, for the
two best combinations) and every
time its bench (`bench.mjs`, interleaved in one process, 5 rounds). The
data are the user's 9 run files and `CALS_filtrato`, in the container only; this page quotes only
aggregates, counts, timings and file names.

**In short:**

- **Where the time goes.** In R the SVD is 65 % of the solver and its one-sided Jacobi sweeps
  two thirds of the SVD (8.4 sweeps a call): the trust-region step of a 32-parameter fit pays
  about 2.6 M flops an iteration for singular vectors it needs to a few digits (§1).
- **The linear algebra, kept: `cholF` + `eq` + `fb`** — the trust-region subproblem from the
  normal equations (the Gram matrix by blocked dot products over each column's nonzero rows,
  equilibrated, Cholesky; scipy's α iteration and step selection as they are), with svdThin kept
  for the 0.3 % of iterations where the normal equations are ill-conditioned. **×0.433 of R's cpu
  [0.410, 0.439], ×0.71 of v626**; the gate (quick) passes every criterion with nothing worse than
  R beyond R's own scatter. Its steps agree with svdThin's to 10⁻¹⁰ where cond(J) < 10⁵ (§4, §6).
- **Two result-neutral options, kept:** `noLastJ` (a robust pass that ends takes no Jacobian at its
  last point: the same results) and `sdChol` (the sd's pinv by Cholesky where numpy's pinv drops
  nothing: the same sd to 3·10⁻¹¹); ×0.98 each.
- **The best combination at least as precise: H = `cholF,eq,fb,noLastJ,sdChol`, ×0.454 of R's cpu
  [0.433, 0.464], ×0.705 of v626** (bench C; the linear algebra alone ×0.433 in bench A). In full mode (442
  chromatograms) it passes (a), (b), (c), (e), (f) and the decisions (0 of 884 changed, Σ Δcost
  +0.002 over the free fits, 4 better and 4 worse by 10⁻⁶ of the cost); it **fails (d)'s T and U**,
  mostly on one threshold, the third standard's O₂, moved by one bimodal noise fit that R's own solver
  flips the same way on H's data (§5): the gate's verdict is FAIL; the cause is that noise fit's two
  minima, not the solver.
- **Faster still, quick mode only:** the robust pass's ftol at 10⁻⁶ or 10⁻⁵ (`robF6`, `robF5`,
  ×0.92 and ×0.85 alone) passes the quick gate, with the kept form ×0.401 and ×0.375 of R (×0.64,
  ×0.59 of v626). But **F = H + `robF6` fails (a) in full mode** (40 free fits worse than R beyond
  R's scatter against a tolerance of 36, all by less than 0.1 in cost), so the robust pass's
  tolerance is left to the decision on the full gate; `robF4` already fails (a) in quick mode.
- **Dropped** (§7): `broy3`, `robSkip`, `rob50`, `rob70`, `robF4`, `irls`, `lsF5`, `geo` and
  `jtol8` fail the gate; `vp` (variable projection), `trX4`, `trN` and `lm` are no faster; `atol1`
  and `csne` gain nothing. The quick gate's first tolerances failed `warm`, `more`, `chol` and
  `sl1` by 10⁻³ SE on the one H₂ standard; with gc-fast's recalibrated tolerances (c18474f) they
  pass, and all are dominated by `cholF`.

## 1. Where the solver's time goes in R

gc-p2d-speed's profile of R: the noise fits are 85 % of the time; in a fit, the SVD is 65 % of the
solver (Householder QR of the augmented Jacobian, about 350 × 32, then one-sided Jacobi on the
32 × 32 R), the model 12 %, the shape's derivatives 8 %. On the 191 least-squares problems this
study replays (§3), R runs 19 067 trust-region iterations, each one SVD of 8.4 Jacobi sweeps; the
SVD alone costs 0.8 ms a call (`lacheck.mjs`, interleaved). **The Jacobi sweeps are two thirds of
it: about 2 M flops against the QR's 0.65 M, for a 32-column problem whose trust-region step needs
none of the singular vectors' accuracy that the sweeps' last rounds buy.**

What the solver's matrices are like (`lacheck.mjs`, 400 of R's augmented Jacobians, every 10th of
the replay): the scaled J's condition number σmax/σmin has a median of 1.7·10³, 90 % below
8.6·10⁴; 3 in 400 are rank-deficient by scipy's own test (σmin ≤ EPS·m·σmax: a peak's area at 0
leaves its shape's columns at 0) and one more reaches 3.3·10¹⁰. **The normal equations square
that: 3·10⁶ at the median, 7·10⁹ at 90 %, well inside double precision for all but the last few,
which is what makes them usable here (§4).** And 64 of R's 191 robust passes end at their cap of
100 evaluations (scipy's status 0), at ftol 10⁻⁸: the robust pass is the longest part, and its
tolerance the obvious lever, which the gate limits (§4, §5).

## 2. The candidates

Each is an option of `scripts/engine.mjs` (R with `solver.part.js` spliced in; the option list is
that file's header). With none, the solver is R's to the bit (191 of 191 problems, `replay.mjs`).

| option | layer | what it does |
|---|---|---|
| `cholF` | linear algebra | the trust-region subproblem from the **normal equations**: G = JhᵀJh + diag(diagH) (Jh = J·d, Coleman–Li's scaling) by Cholesky; the Gauss–Newton step by two triangular solves; the regularised steps of scipy's α iteration (as it is: Newton on φ(α) = ‖p(α)‖ − Δ, its bounds, 0.01Δ, 10 iterations) by Cholesky of G + αI, φ′ = −‖L⁻¹p‖²/‖p‖. Made cheap: J copied by columns over each column's nonzero rows (a peak's columns are 0 before its start, a prior's but on its row), G by dot products two columns against four at once, the gradient Jᵀf from the same columns (the same doubles as R's), selectStep's quadratics from G (O(n²) in place of O(mn)), no augmented Jacobian |
| `eq` | linear algebra | (with `cholF`) G equilibrated to a unit diagonal before Cholesky: the rank test and the pivots' spread scale-free |
| `fb` | linear algebra | (with `cholF`) svdThin's way for any iteration whose Cholesky fails or whose squared pivots spread over 10¹² (cond(J) ≳ 10⁶): 0.3 % of the iterations |
| `chol` | linear algebra | the normal equations plainly: G from Jh's rows, selectStep on Jh |
| `more` | linear algebra | QR only (Moré's): the Gauss–Newton step by back-substitution on R, the regularised ones by Givens QR of [R; √αI]; no Jacobi |
| `warm` | linear algebra | the Jacobi sweeps started from the last iteration's right singular vectors (W = R·V_prev) |
| `jtol8`, `jtol12` | linear algebra | a Jacobi pair rotated only when \|γ\| > 10⁻⁸ (10⁻¹²)·√(αβ), not EPS·√(αβ): fewer last sweeps |
| `csne` | linear algebra | (with `cholF`) the Gauss–Newton step refined once by the corrected semi-normal equations |
| `robF6`, `robF5`, `robF4` | the robust pass | its ftol 10⁻⁶, 10⁻⁵, 10⁻⁴ (scipy's 10⁻⁸; the least-squares pass keeps R's 10⁻⁶) |
| `rob70`, `rob50` | the robust pass | its cap of evaluations 70, 50 (R's 100) |
| `robSkip` | the robust pass | the least-squares pass first; the robust pass only where its residuals hold a glitch by the robust pass's own rule |
| `irls` | the robust pass | soft-L1 by reweighted least squares (J, f × √ρ′) in place of scipy's scaling with ρ″ |
| `sl1` | the robust pass | scipy's soft-L1 scaling in closed form (t^−¾ and t^¼: two square roots a residual, no `pow`) |
| `noLastJ` | the robust pass | a robust pass ending after a step takes no Jacobian at its last point (fitOnce reads none) |
| `sdChol` | after the pass | fitOnce's sd (diag of pinv(JᵀJ)) by an equilibrated Cholesky where cond ≤ tr(G)·tr(G⁻¹) ≤ 10¹³ (numpy's pinv then drops nothing), else pinvDiagSym |
| `lsF5` | tolerances | the least-squares pass's ftol 10⁻⁵ (R's 10⁻⁶) |
| `trX4`, `trN` | trust region | Δ × 4 on a very good step at the boundary; Nielsen's smooth update |
| `geo` | algorithm | geodesic acceleration (one residual more a step, the correction kept where ≤ 0.75 of the step) |
| `lm` | algorithm | plain Levenberg–Marquardt (no Coleman–Li scaling) where no bound is within 10 % of its range |
| `broy3` | algorithm | Broyden's rank-one updates of J, a true one every 3rd iteration |
| `vp` | algorithm | variable projection (Golub–Pereyra, Kaufman's Jacobian) in the least-squares passes: the areas, the steps' heights and the baseline solved exactly at every trial point, the trust region on the rest through the Gram matrix's Schur complement |

## 3. How they were judged

- **A screen, solver by solver** (`capture.mjs`, `replay.mjs`): R integrates gc-p2d-speed's bench
  chromatograms (20: 2 a file, the noise fits capped at 4 a gas) and every `fitPeaks` call is kept
  with its inputs: 191 problems (20 free fits, 160 noise fits, 11 refits). Each variant runs the
  same 191 problems, interleaved; its costs against R's and against the best known (the lowest any
  variant reached on the same points). It costs a minute a variant, and it chose what went to the
  gate.
- **The gate** (`../gc-fast/scripts/gate.mjs --quick`, each candidate's runs by `ref.mjs --quick
  --workers=1`; the verdicts from one final pass over every candidate, so that all see the same best known
  minima): (a) minima, (b) areas against the best known, (d) decisions, (e) fragility,
  (f) synthetic; (c) k and (d)'s T and U need full mode (`ref.mjs` and `gate.mjs` without `--quick`,
  run for H and F).
- **The bench** (`../gc-fast/scripts/bench.mjs --quick --rounds=5`): v626, R and the candidates
  in one process, interleaved; the thread cpu's ratio against R and against v626, median [min,
  max] over the rounds. The machine was shared by four agents (load 5–6 on 4 cores): only these
  interleaved ratios count.
- **The linear algebra alone** (`lacheck.mjs`) and **its robustness** (`robust.mjs`, §6).

## 4. The candidates, judged

All verdicts from one final pass of `gate.mjs --quick` (gc-fast at c18474f; again at e935d1c, the
same); the bench ratios from three benches (A: the single variants, B: combinations and algorithms, C: H and `geo`), each with v626 and R, 5 rounds; "replay" is the solver-level screen of §3 (R's ratio unless the base is named). "beyond" counts the windows worse than R by more than R's own scatter there, against the tolerance.

| candidate | bench: cpu × R [range] (× v626) | replay: solver × R | (a) free fits: better/worse, Σ Δcost, beyond R's scatter/tol. | (a) refits | (b) mean \|A − A_best\|/SE C/R; bias | (d) decisions | (e) fragile C / R | (f) | gate (quick) | verdict |
|---|---|---|---|---|---|---|---|---|---|---|
| **linear algebra** | | | | | | | | | | |
| `cholF,eq,fb` | ×0.433 [0.410, 0.439] (×0.711) | ×0.452 | 0/0, Σ -1.6e-4, beyond 0/3 | 0/0, Σ 2.6e-8, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | **keep** (the kept form) |
| `cholF` | ×0.421 [0.416, 0.441] (×0.705) | ×0.443 | 0/0, Σ 1.4e-6, beyond 0/3 | 0/0, Σ -5.0e-9, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep (in `cholF,eq,fb`: alone it fails the badly scaled problem, §6) |
| `cholF,eq` | ×0.427 [0.411, 0.452] (×0.704) | ×0.446 | 0/0, Σ -1.6e-4, beyond 0/3 | 0/0, Σ 2.6e-8, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep (part of the kept form) |
| `cholF,fb` | ×0.414 [0.407, 0.460] (×0.694) | ×0.450 | 0/0, Σ 1.4e-6, beyond 0/3 | 0/0, Σ -5.8e-8, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep (part of the kept form) |
| `cholF,csne,fb` | — | ×0.483 | 0/0, Σ -1.3e-4, beyond 0/3 | 0/0, Σ 7.0e-8, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep, not used: 7 % slower than `cholF`, the same results |
| `chol` | — | ×0.569 | 0/1, Σ 0.003, beyond 0/3 | 0/0, Σ 1.9e-7, beyond 0/1 | 0.3655/0.3654 (H₂ std 0.007/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep, dominated by `cholF` |
| `more` | — | ×0.741 | 0/0, Σ -1.7e-4, beyond 0/3 | 0/0, Σ 3.4e-8, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep, dominated by `cholF` |
| `warm` | — | ×0.928 | 0/1, Σ 0.003, beyond 0/3 | 0/0, Σ 5.4e-8, beyond 0/1 | 0.3655/0.3654 (H₂ std 0.007/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep, dominated by `cholF` |
| `jtol12` | ×0.938 [0.913, 1.019] (×1.567) | ×0.963 | 0/0, Σ 5.9e-5, beyond 0/3 | 0/0, Σ 1.4e-7, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep, dominated by `cholF` (svdThin only) |
| `jtol8` | — | ×0.931 | 1/3, Σ 5.896, beyond 0/3 | 0/0, Σ -2.8e-4, beyond 0/1 | 0.3891/0.3654 (H₂ std 9.2e-4/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | **FAIL** FAIL | **FAIL** ((f)) | drop: (f) |
| **the robust pass** | | | | | | | | | | |
| `robF6` | ×0.916 [0.859, 0.935] (×1.497) | ×0.906 | 0/1, Σ 0.001, beyond 1/3 | 0/1, Σ 4.7e-4, beyond 0/1 | 0.3656/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 2 (2) / 3 (2) | PASS | PASS | keep in quick mode; in full mode with the kept form: (a) fails (§5) |
| `robF5` | ×0.847 [0.818, 0.874] (×1.373) | ×0.805 (on `cholF,eq,fb`) | 1/3, Σ 0.003, beyond 3/3 | 1/1, Σ -0.002, beyond 1/1 | 0.3652/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep in quick mode (at its (a) tolerance: 3 of 3); not judged in full |
| `robF4` | — | ×0.780 (on `cholF,eq,fb`) | **FAIL** **✗** 0/5, Σ 0.094, beyond 5/3 | 1/2, Σ 0.005, beyond 1/1 | 0.3663/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 2 (2) / 3 (2) | PASS | **FAIL** ((a)) | drop: (a) |
| `rob70` | — | ×0.953 (on `cholF,eq,fb`) | 4/4, Σ -25.435, beyond 2/3 | 2/0, Σ -21.712, beyond 0/1 | 0.1196/0.3654 (H₂ std 0.011/0.006); bias PASS | 0/44, 0 unexpl. | **FAIL** **✗** 5 (3) / 3 (2) | PASS | **FAIL** ((e)) | drop: (e) |
| `rob50` | — | ×0.913 | 4/3, Σ 0.033, beyond 2/3 | 1/1, Σ 0.005, beyond 0/1 | 0.1216/0.3654 (H₂ std 4.0e-4/0.006); bias PASS | 0/44, 0 unexpl. | **FAIL** **✗** 5 (4) / 3 (2) | PASS | **FAIL** ((e)) | drop: (e) |
| `robSkip` | — | ×0.752 | **FAIL** **✗** 3/6, Σ 0.159, beyond 4/3 | 1/3, Σ 12.326, beyond 1/1 | **FAIL** **✗** 0.3682/0.3654 (H₂ std 0.007/0.006); bias FAIL | 0/44, 0 unexpl. | 2 (2) / 3 (2) | PASS | **FAIL** ((a), (b)) | drop: (a), (b) |
| `cholF,eq,fb,irls` | — | ×0.874 (on `cholF,eq,fb`) | 2/5, Σ 1.231, beyond 3/3 | 2/3, Σ 0.295, beyond 1/1 | **FAIL** **✗** 0.3681/0.3654 (H₂ std 0.007/0.006); bias FAIL | 0/44, 0 unexpl. | 2 (2) / 3 (2) | PASS | **FAIL** ((b)) | drop: (b) |
| `sl1` | — | ×0.98–1.00 (on `cholF`) | 0/1, Σ 0.003, beyond 0/3 | 0/0, Σ -2.4e-9, beyond 0/1 | 0.3655/0.3654 (H₂ std 0.007/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep (1–2 %) |
| `noLastJ` | ×0.981 [0.922, 1.044] (×1.619) | ×0.988 | 0/0, Σ 0, beyond 0/3 | 0/0, Σ 0, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep (results the same) |
| `sdChol` | ×0.976 [0.902, 1.036] (×1.622) | — | 0/0, Σ 0, beyond 0/3 | 0/0, Σ 0, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | keep (results the same, the sd within 3e−11) |
| **tolerances and algorithm** | | | | | | | | | | |
| `lsF5` | — | ×0.789 (on `cholF,eq,fb,robF4`) | **FAIL** **✗** 0/17, Σ 6.060, beyond 13/3 | **FAIL** **✗** 0/8, Σ 7.898, beyond 4/1 | **FAIL** **✗** 0.3964/0.3654 (H₂ std 0.014/0.006); bias FAIL | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | **FAIL** ((a), (b)) | drop: (a), (b) |
| `trX4` | ×1.059 [1.027, 1.107] (×1.680) | ×1.037 | — | — | — | — | — | — | — | drop: slower |
| `trN` | ×0.992 [0.966, 1.002] (×1.539) | ×1.013 | — | — | — | — | — | — | — | drop: no faster |
| `geo` | ×0.941 [0.930, 0.973] (×1.482); ×0.968 [0.934, 0.994] (×1.491) | ×1.06–1.08 | **FAIL** **✗** 3/7, Σ 8.972, beyond 7/3 | **FAIL** **✗** 2/3, Σ 0.011, beyond 2/1 | **FAIL** **✗** 0.3823/0.3654 (H₂ std 0.012/0.006); bias FAIL | 1/44, 0 unexpl. | 3 (0) / 3 (2) | **FAIL** FAIL | **FAIL** ((a), (b), (f)) | drop: (a), (b), (f); slower with `cholF` |
| `broy3` | — | ×1.037 | **FAIL** **✗** 1/19, Σ 654.621, beyond 19/3 | **FAIL** **✗** 0/8, Σ 343.441, beyond 7/1 | **FAIL** **✗** 0.8604/0.3654 (H₂ std 1.320/0.006); bias FAIL | 1/44, 0 unexpl. | **FAIL** **✗** 24 (11) / 3 (2) | PASS | **FAIL** ((a), (b), (e)) | drop: (a), (b), (e) |
| `cholF,vp` | ×0.486 [0.476, 0.514] (×0.763) | ×1.157 (on `cholF`) | — | — | — | — | — | — | — | drop: slower than `cholF` (×0.486 against ×0.421) |
| **combinations** | | | | | | | | | | |
| `cholF,eq,fb,noLastJ,sdChol` | ×0.454 [0.433, 0.464] (×0.705) | — | 0/0, Σ -1.6e-4, beyond 0/3 | 0/0, Σ 2.6e-8, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | **the best combination at least as precise (H)**; full mode: §5 |
| `cholF,eq,fb,robF6` | ×0.399 [0.369, 0.402] (×0.616) | — | 0/1, Σ 0.001, beyond 1/3 | 0/1, Σ 4.7e-4, beyond 0/1 | 0.3656/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 2 (2) / 3 (2) | PASS | PASS | quick PASS |
| `cholF,eq,fb,robF5` | ×0.383 [0.358, 0.409] (×0.586) | — | 1/3, Σ 0.003, beyond 3/3 | 1/1, Σ -0.002, beyond 1/1 | 0.3652/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | quick PASS |
| `cholF,eq,fb,robF4` | — | — | **FAIL** **✗** 0/5, Σ 0.094, beyond 5/3 | 1/2, Σ 0.005, beyond 1/1 | 0.3663/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 2 (2) / 3 (2) | PASS | **FAIL** ((a)) | drop: (a) |
| `cholF,eq,fb,robF6,noLastJ,sdChol` | ×0.401 [0.390, 0.413] (×0.640) | ×0.390 | 0/1, Σ 0.001, beyond 1/3 | 0/1, Σ 4.7e-4, beyond 0/1 | 0.3656/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 2 (2) / 3 (2) | PASS | PASS | quick PASS; **full: FAIL (a), (d)** (F, §5) |
| `cholF,eq,fb,robF5,noLastJ,sdChol` | ×0.375 [0.358, 0.381] (×0.586) | — | 1/3, Σ 0.003, beyond 3/3 | 1/1, Σ -0.002, beyond 1/1 | 0.3652/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | quick PASS; the fastest that passes (G), not judged in full |
| `cholF,eq,fb,robF6,sl1,noLastJ,sdChol` | ×0.377 [0.350, 0.383] (×0.585) | — | 0/1, Σ 0.001, beyond 1/3 | 0/1, Σ 4.7e-4, beyond 0/1 | 0.3656/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 2 (2) / 3 (2) | PASS | PASS | quick PASS |
| `cholF,eq,fb,sl1,noLastJ,sdChol` | ×0.414 [0.387, 0.421] (×0.640) | — | 0/0, Σ -1.3e-4, beyond 0/3 | 0/0, Σ -1.1e-7, beyond 0/1 | 0.3654/0.3654 (H₂ std 0.006/0.006); bias PASS | 0/44, 0 unexpl. | 3 (2) / 3 (2) | PASS | PASS | quick PASS |
| `cholF,eq,fb,robF6,noLastJ,sdChol,geo` | ×0.410 [0.402, 0.424] (×0.641) | ×1.18 of F's | — | — | — | — | — | — | — | not gated: slower than F |

- **The linear algebra's variants all keep the minima**: none moves a free fit or a refit beyond
  R's scatter; their differences are the last digits of the endpoints (Σ Δcost ≤ 0.003 over 22
  windows). The normal equations are safe here because the scaled J is well conditioned (§1) and
  every ill-conditioned iteration goes back to svdThin (`fb`).
- **The robust pass's tolerance trades its evaluations against the least-squares pass's**: at
  ftol 10⁻⁶ the robust passes end at their cap 41 times in 191 against R's 64 (10⁻⁵: 35, 10⁻⁴:
  28), the least-squares pass then starts farther from its minimum and stops, at its own ftol,
  a little higher; from 10⁻⁴ that shows (a) in quick mode, from 10⁻⁶ in full mode (§5).
- **R is far from the best known minimum on the hard O₂ standard** (#17: 4.76 SE in quick mode):
  `rob50` and `rob70` reach a lower minimum there (0.10 and 0.07 SE), as do some of the other
  layers' candidates: a precision gain for the starts' layer, not this one.
- The bench's cpu of R against v626 (×1.55–1.67) is higher than gc-p2d-speed's idle ×1.40: the
  machine was shared (load 5–6 on 4 cores); the ratios against R are interleaved and hold.

## 5. The best combination

**H = `cholF,eq,fb,noLastJ,sdChol`** is the fastest combination of this layer that the gate finds
at least as precise as R: **×0.454 of R's cpu [0.433, 0.464], ×0.705 of v626** (bench C, 5
rounds; the linear algebra alone ×0.433 in bench A); in the full integration 532 s of cpu against
R's 1 127 s (not interleaved). Its full-mode gate (`gate.mjs` without `--quick`, 442
chromatograms, R's twins and three nulls):

| criterion | H | F = H + `robF6` |
|---|---|---|
| (a) free fits | PASS: 4 better, 4 worse (> 1e−6); Σ Δcost +0.002 (tol. 1 898); beyond R's scatter 1 (tol. 36), > 1 in cost 0 | **FAIL**: 38 better, 50 worse; Σ +0.46; beyond R's scatter **40 (tol. 36)**, > 1 in cost 0 (tol. 2) |
| (a) refits | PASS: 1 better, 2 worse; Σ −72.7; beyond 0 (tol. 21) | PASS: 22 better, 23 worse; Σ −66.5; beyond 12 (tol. 21) |
| (b) areas | PASS: C 0.0984, R 0.0984 | PASS: C 0.0983, R 0.0984 |
| (c) k | PASS: largest \|Δk\| 0.004 sd | PASS: 0.004 sd |
| (d) decisions | PASS: 0 of 884 changed | PASS: 0 of 884 changed |
| (d) noise areas moved > 0.1 (> 1) RMS | 0.4 % (0.1 %), R's nulls 1.8–2.7 % (0.5–0.7 %) | 1.1 % (0.3 %) |
| (d) T and U against hp (14 thresholds) | **FAIL**: T RMS 1.623 against R's 1.295 (tol. +0.50), U RMS **1.320 against 0.986 (tol. +0.15)** | **FAIL**: the same |
| (e) fragility | PASS: 24 (18), R 24 (18) | PASS: 24 (18) |
| (f) synthetic | PASS: the same detections, bias and RMSE to 0.001 | PASS |

**What fails (d) is one noise fit.** Of the 14 thresholds, 12 are R's to 0.01 sd; the third
standard's O₂ (its own pool of 19 noise fits) moves by 4.0 sd in T and 3.2 sd in U, and one more
by 0.6 sd: nearly all of the RMS's excess is the first. Its fifth noise fit has two minima: on the
background of R's free fit it ends at an area of −15.6, on H's (a free fit whose endpoint differs
from R's within the fit's tolerance) at +23.1. Replayed on the same data, **R's solver and H's
reach the same minimum in every one of the 19 noise fits** (on R's background the same areas,
Δcost ≤ 6·10⁻⁶; on H's the same doubles), so the flip is that noise fit's own fragility under a
change of its background in the last digits, which R's three nulls happen not to touch on that
standard; it is not a loss of the solver's precision. By the rule the verdict is the gate's: FAIL
on (d), to be weighed by whoever decides (a null that perturbs the free fit's endpoint, not only
the start, would measure this scatter).

F adds the robust pass's ftol 10⁻⁶ (×0.401 of R in bench B, ×0.64 of v626) and fails (a) besides:
40 free fits worse than R beyond R's scatter, all by less than 0.1 in cost (a twin reaches 36).
G = H with `robF5` in place (×0.375, ×0.59 of v626) passes the quick gate at its limit (3 of 3
beyond R's scatter) and was not run in full mode; a looser robust pass ends the least-squares pass
higher, so G would not do better than F there.

## 6. Numerical robustness

**On R's own matrices** (`lacheck.mjs`: 400 augmented Jacobians, every 10th of the replay; each
factor solving the Gauss–Newton step and the step at a boundary Δ a tenth of it, against svdThin's):

| factor | Gauss–Newton step, relative error: median / 90 % / max | boundary step: median / 90 % / max | time a call against svdThin's |
|---|---:|---:|---:|
| `jac` (svdThin by this study's code) | 0 / 0 / 0 | 0 / 0 / 0 | ×0.92–0.97 |
| `jtol8` | 8.9e−9 / 4.3e−8 / 1.5e−4 | 2.7e−9 / 8.1e−9 / 5.2e−8 | ×1.06–1.10 |
| `more` | 1.1e−15 / 1.9e−15 / 1.3e−8 | 2.1e−15 / 5.7e−15 / 1.6e−2 | ×1.05–1.31 |
| `chol` | 2.6e−13 / 7.6e−12 / (one: 1) | 2.0e−13 / 4.8e−12 / 1.2e−8 | ×2.3 |
| `cholF` | 2.6e−13 / 7.6e−12 / (one: 1) | 2.0e−13 / 4.8e−12 / 1.2e−8 | ×3.1–4.1 |
| `cholF` + `csne` | 5.3e−14 / 1.1e−12 / (one: 1) | 2.0e−13 / 4.6e−12 / 1.2e−8 | ×2.9–3.2 |

The one matrix where the normal equations' Gauss–Newton step is wrong has cond(J) = 3.3·10¹⁰
(its squared pivots spread over 5·10²⁰): scipy's test calls it of full rank, the normal equations
cannot (cond² ≫ 1/EPS). `cholF`'s own rank test sends it to the regularised step at the boundary,
as scipy does for a rank-deficient J; `fb` hands it to svdThin. Below a spread of 10¹² (cond(J) ≲
10⁶: 99.7 % of R's iterations) the steps agree with svdThin's to 10⁻¹⁰ or better. The boundary
steps of `more` differ by up to 1.6 % in one case: the α iteration stops at |φ| < 0.01 Δ, and two
roundings of φ can stop it at two α within that tolerance.

**On problems made to break the solver** (`robust.mjs`, synthetic; the final cost against
svdThin's from the same start):

| problem | `cholF` | `cholF` + `eq` | `cholF` + `fb` | `cholF` + `eq` + `fb` |
|---|---|---|---|---|
| rank: two areas on one Gaussian (J rank-deficient everywhere) | the same cost (+3e−12), 13 evaluations against 8 | the same (−3e−12), 25 | svdThin's, to the bit | svdThin's, to the bit |
| zero: a column of zeros | −3e−8 | −3e−8 | svdThin's | svdThin's |
| near: two Gaussians 0.002 σ apart | +1e−12 | −2e−11 | +1e−12 | −2e−11 |
| bound: the minimum beyond a bound (active at the end; 1 500–1 840 evaluations for every factor, scipy's slow approach to a bound) | +4.2e−3 (2e−5 of the cost) | +2.6e−3 | +1.1e−4 | +4.8e−3 |
| nan: residuals NaN beyond a line the steps cross | +1e−9 | +9e−10 | +1e−9 | +9e−10 |
| nanJ: a column of J NaN beyond such a line | +4e−9 | −3e−9 | +4e−9 | −3e−9 |
| scale: parameters of 10⁻⁶ and 10⁶, x_scale 1 | **stuck: +2.4·10⁴** (G's diagonal over 10²⁴: the rank test fails it) | −2e−13 | svdThin's | −2e−13 |
| soft: a glitch, soft-L1 | +9e−13 | 0 | +9e−13 | 0 |

Every factor ends finite on every problem. **`cholF` alone fails the badly scaled problem**:
equilibrating G (`eq`) makes its rank test scale-free and solves it; `fb` covers it too, and makes
the rank-deficient cases svdThin's exactly. Hence the kept form is `cholF` + `eq` + `fb`; in the
user's fits R's `x_scale` and Coleman–Li's d keep G's diagonal within a few decades, and the gate
finds `cholF` alone, `cholF` + `eq` and `cholF` + `fb` alike (§4). Where no factor exists at all
(a J of NaN), `cholF` takes no step and the pass ends where it is (svdThin's NaN steps run the
pass to its cap instead); with `fb`, such an iteration is svdThin's.

**On the user's fits**: active bounds (S310's area ≥ 0 in the rebound, the shapes' limits) go
through scipy's selectStep unchanged (its quadratics from G, the same model); `fb` took 52 of
19 105 iterations (0.3 %) on the replay; no fit failed or ended in a non-finite value with any
variant; the passes at their cap of evaluations (robust, least squares): R 64 and 0 of 191, every
linear-algebra variant 64 and 0, `robF6` 41 and 0, `robF5` 35, `robF4` 28. The fragile windows
(gate (e)) are as many as R's or fewer for every kept variant (§4).

## 7. Dropped, and why

- **Less precise (the gate fails them):**
  - **`broy3`** (Broyden's updates): Jacobians saved, iterations lost: 19 of 22 free fits worse
    than R (Σ Δcost +655, against the perturbations' 142), 8 of 10 refits worse, the areas 2.4
    times as far from the best known, 24 fragile fits against R's 3; slower besides.
  - **`lsF5`** (the least-squares pass's ftol 10⁻⁵): 17 of 22 free fits worse (13 beyond R's
    scatter; sign test p 8·10⁻⁶), the areas farther from the best known: the pass's tolerance is
    the results'. Its xtol at 10⁻⁶ (`lsX6`, replay only) was worse still (6 problems by more than
    1 in cost, Σ +27 000).
  - **`robSkip`** (the least-squares pass first, the robust pass only on a glitch): 6 free fits
    worse (4 beyond R's scatter, against 3 for a perturbation), the runs' H₂ farther from the best
    known (0.121 against 0.117 SE); in the replay 26 of 191 problems worse by more than 1: the
    robust pass is also the fits' globalisation, not only the glitches' finder.
  - **`robF4`** (the robust pass's ftol 10⁻⁴): the replay's best gain (×0.78 of the solver on
    `cholF,eq,fb`), but 5 free fits worse than R beyond R's scatter (Δcost 10⁻³ … 0.09; sign test
    p 0.031): the least-squares pass from a robust solution that far from converged stops, at its
    ftol 10⁻⁶, a little higher. With the least-squares pass at 10⁻⁷ (`tolF7`) to make up for it,
    the gain is gone (×0.98, replay).
  - **`rob50`, `rob70`** (the robust pass capped at 50, 70 evaluations): 5 fragile fits against
    R's 3; both found the hard O₂ standard's better minimum (§4).
  - **`irls`** (soft-L1 as reweighted least squares): ×0.87 of the solver in the replay, but the
    runs' H₂ farther from the best known (0.123 against 0.117 SE; tolerance +0.0008).
  - **`geo`** (geodesic acceleration): 7 free fits worse beyond R's scatter (one by more than 1 in
    cost), the H₂ standard and S310 farther from the best known, (f) failed. On R's linear algebra
    it is a little faster in the bench (×0.94–0.97: fewer iterations, each costing an SVD), slower
    on `cholF`'s (×1.18 in the replay: one residual more a step, the iterations cheap).
  - **`jtol8`** (Jacobi pairs rotated above 10⁻⁸): the synthetic H₂'s bias at the fitted level
    (0.678 against 0.678, beyond the paired difference's 1.96 se); dominated by `cholF` anyway.
- **No faster:**
  - **`vp`** (variable projection in the least-squares passes): an evaluation costs a residual and
    a Jacobian (the linear parameters solved at every trial point), and the passes took 5 % more of
    them: ×0.486 of R with `cholF` against `cholF`'s ×0.421. It found some lower minima (in the
    replay 7 problems lower by more than 1, 5 higher; Σ −2 122), as variable projection does, but
    the least-squares pass starts from the robust pass's solution, already near its minimum, where
    projecting the areas out saves no iteration.
  - **`trX4`, `trN`** (other trust-region updates): more evaluations (×1.17, ×1.03), ×1.06 and
    ×0.99 of R; they reached a few lower minima in the replay.
  - **`lm`** (plain Levenberg–Marquardt away from the bounds): never applies (some slot of p2d's is
    always within 10 % of a bound): the same doubles.
  - **`csne`** (the Gauss–Newton step refined): 7 % slower than `cholF` (replay), steps 5 times as
    accurate, the same results; `fb` covers the ill-conditioned iterations it would help.
  - **`atol1`** (scipy's α iteration stopped at 0.1 Δ, MINPACK's): no faster (2.75 α iterations a
    solve), other iterates.
- **Passing, but dominated:** `chol`, `more`, `warm` and `jtol12` (the SVD made cheaper, or no
  SVD with Moré's QR: ×0.57–0.96 of the solver) pass the gate; `cholF` is faster than all of
  them. `sl1` passes (1–2 %) and goes with the robust pass's options. The quick gate's first
  tolerances (ae114c8) failed `warm`, `more`, `chol` and `sl1` on (b) by 10⁻³ SE on the one H₂
  standard the twins never move; gc-fast's recalibration (c18474f) passes them, and every verdict
  above is the recalibrated gate's.

## 8. For `tcd-8` (a plan, not done here)

The solver layer's changes go into `gc-tcd.js`'s `leastSquaresTrf` as code of its own, beside the
shape, the start and the prior of the same `tcd-8`:

1. **The trust-region subproblem by the normal equations** (`cholF` + `eq` + `fb`): each outer
   iteration, G = D JᵀJ D + diag(diagH) and its equilibrated Cholesky; scipy's α iteration as it
   is, φ(α) and φ′(α) from the Cholesky of G + αI; selectStep's quadratics from G. In the engine
   the window's Jacobian is written by columns, each with its first and last nonzero row (the
   peak's support starts at its first knot less 10 σ; a prior's column holds one row), so the Gram
   matrix needs no copy of J (the harness pays a transposition), and the gradient comes from the
   same columns (the same doubles as today's). svdThin and solveLsqTrustRegion stay, for the
   iterations whose squared pivots spread over 10¹² or whose Cholesky fails (rank deficiency,
   cond(J) ≳ 10⁶, a NaN): 0.3 % of them.
2. **No Jacobian at the robust pass's last point** (`noLastJ`: the same results). The robust
   pass's ftol (`robF6`, `robF5`: ×0.92, ×0.85 more) only if the full gate's (a) is relaxed or
   another layer's change makes up for it: with H it fails (a) in full mode (§5).
3. **The sd by Cholesky** (`sdChol`) where cond(JᵀJ) ≤ 10¹³, numpy's pinv otherwise.
4. **Tests** (`tests/`, synthetic): `robust.mjs`'s eight problems (each ends at svdThin's cost
   within 10⁻⁸ relative, the active bound's within 2·10⁻⁵ (scipy's slow approach to a bound), the
   rank-deficient ones at svdThin's point by the fallback, the badly scaled one solved); the factor's steps against solveLsqTrustRegion's on random matrices of the window's
   shape (10⁻¹⁰ where cond < 10⁵); the column ranges against a dense scan; invDiag against
   pinvDiagSym; the goldens with the new engine id.
5. **Acceptance before the push**: gc-fast's gate in full mode against R on the user's data (all
   criteria, T and U included) and its bench against R and v626.

## 9. Scripts

Every script that reads the user's data takes its folder as an argument, writes outside the
repository (OUT, in the scratchpad) and prints only aggregates, counts and timings.

| script | what it does |
|---|---|
| `scripts/engine.mjs` | the engines: gc-p2d-speed's (R) with `solver.part.js` spliced in before `leastSquaresTrf`, the options of §2 (gc-fast's engine-factory contract: it takes the twins and every other option) |
| `scripts/solver.part.js` | the solver's variants: `trfX` (the port with its options), the factors (`qrAug` + `jacobiR`, `more`, `cholFactor`, `gramOf`), `selectStepQ`, `trfVP`, `softL1Fast`, `invDiag` |
| `scripts/capture.mjs` | R's `fitPeaks` calls on the bench chromatograms, kept for replay |
| `scripts/replay.mjs` | variants on the captured problems, interleaved: time, costs against R and the best known, areas, evaluations, passes at their cap |
| `scripts/lacheck.mjs` | the factors alone on R's own matrices: condition numbers, the steps' errors against svdThin's, time a call; sdChol against pinvDiagSym |
| `scripts/robust.mjs` | the factors on synthetic problems made to break them (no user data) |

To reproduce, from `scripts/` (DATA the user's folder, OUT a folder outside the repository, O
gc-fast's runs folder; `R` in a replay spec is R's; `EN` this folder's `scripts/engine.mjs`):

```sh
node capture.mjs DATA OUT --split2="^(2026\.03|HG)"
node replay.mjs OUT --specs="R;R,port;R,cholF;R,cholF,eq,fb;R,more;R,warm;R,robF6;R,robF4" --rounds=3
node lacheck.mjs OUT
node robust.mjs OUT
cd ../../gc-fast/scripts
node ref.mjs DATA O --quick --tag=S-cholFeqfb --engine=EN --spec=$R_SPEC,cholF,eq,fb --workers=1
node gate.mjs DATA O --quick --cand=S-cholFeqfb --list
node bench.mjs DATA O --quick --cands="EN::$R_SPEC,cholF,eq,fb;EN::$R_SPEC,cholF,eq,fb,robF6" --rounds=5
```

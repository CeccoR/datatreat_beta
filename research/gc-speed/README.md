# GC integration: faster, with the same results to the bit

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision afb5390, checked out apart.

Research, not part of the app: no app file is changed. The engine studied is `gc-tcd.js` at
v624 (`ENGINE_ID` `tcd-5`), with its worker `gc-tcd.worker.js` and its pool `gc-tcd-pool.js`.

## The question

The user wants the GC (TCD) integration faster. The results must not change: areas, decisions,
thresholds, U, refits, χ²ᵣ, k, lines and production must all be the same, to the bit.

**In short:**
- **Where the time goes.** 96 % of it is in the noise fits. Inside every fit, 50 % is the
  finite-difference Jacobian (the peak model evaluated 24 times a Jacobian), 35 % is the SVD
  (QR 20 %, Jacobi 15 %) and 8 % is the residuals. Messages, the plan, the decisions as results
  come in and idle workers take about 0.1 % of a project. Only a file of standards run alone
  leaves its workers idle for up to 8 % of its time.
- **Three groups of changes keep every result bit-identical and make the engine 1.6 times
  faster:**
  - the Jacobian reuses the peak's EMG terms (×1.30);
  - cheaper EMG terms (×1.15 more);
  - the QR's dot products eight columns a pass (×1.08 more).

  On the user's 11 files, 3 workers, the time goes from 876 s to 544 s. All 476 results and
  every decision are the same to the bit, and so are the synthetic cases.
- **A 4th worker** (all the cores instead of all but one) cuts the time a further ×1.19 here
  (544 → 456 s). It is bit-identical by construction, but its gain depends on the user's
  processor.
- **Expected times for the user**, scaled from their own figures:

  | | today | 1.6 times faster engine | and a 4th worker |
  |---|---:|---:|---:|
  | run file | 52–69 s | 32–43 s | about 27–36 s |
  | CALS | 188 s | about 117 s | about 98 s |
  | full project | 11–12 min | about 6.8–7.5 min | about 6 min |

- **Excluded.** Any change of rounding, however small, moves results far past rounding through
  the fits. Dividing by reciprocals instead, for example, moved one H₂ area by 63 %, noise
  areas by up to 450, thresholds by up to 18 times and one detection. Warm starts, the
  analytic Jacobian, fewer fits and WebGPU change results too, by construction.

## 1. Set-up

- **Data.** The user's 11 files: 9 runs (25–54 chromatograms each), `CALS` (34 standards) and
  `CALS_filtrato` (21 standards), 476 chromatograms in all, 291 points each in the H₂/O₂
  window. They are used in the container only: every script takes the folder as an argument
  and writes outside the repository. This page quotes only aggregates, timings and file names.
- **Machine.** A container with 4 vCPUs (Intel Xeon, 2.1 GHz, one thread a core) and Node
  22.23.5. Node runs V8, Chrome's JavaScript engine, so `Math.exp` and the arithmetic give the
  same doubles as in the user's browser.
- **The integration, as the app runs it** (`scripts/run.mjs`):
  - each file's noise plan is made as `gc-integ-model.js` `planOf` makes it: a run file is one
    series, and each standard is its own series;
  - its chromatograms then go on the app's own pool (`integrateMany`), over worker_threads
    shaped as module Web Workers that run `gc-tcd.worker.js`'s handler;
  - 3 workers, one call a file.

The baseline matches the user's timings:

| file | chromatograms | here (3 workers) | the user's |
|---|---:|---:|---:|
| the 9 run files | 25–54 | 53–71 s | 52–69 s |
| CALS | 34 | 202 s | 188 s |
| CALS_filtrato | 21 | 112 s | 119 s |
| all 11, a call a file | 476 | 876 s (14.6 min) | 11–12 min (their project) |

## 2. The profile

`scripts/profile.mjs` puts timers around the engine's parts, on one thread, over a run file
(2026.03.02, 25 chromatograms) and `CALS_filtrato` (21). The timers wrap calls only, so the
results do not change.

### 2.1 By fit

| | run file | CALS_filtrato |
|---|---:|---:|
| free fits | 2.2 % (25, 134 ms each) | 2.6 % (21, 390 ms) |
| **noise fits** | **96.3 %** (998, 146 ms each) | **96.3 %** (798, 373 ms) |
| refits with gases held at 0 | 1.3 % (9, 225 ms) | 1.0 % (19, 156 ms) |
| clean stretches, the window's entry, the rest | 0.1 % | 0.1 % |

- A chromatogram has about 2 × its plan's fits of noise fits, one batch per gas.
- **Noise fits, by pass:**

  | pass | run file | CALS_filtrato |
  |---|---:|---:|
  | robust | 63 % | 40 % |
  | least squares | 27 % | 38 % |
  | restart | 6.5 % (107 of 998 fits) | 18 % (408 of 798) |

- **A noise fit's evaluations:** 66 residual vectors and 57 Jacobians on the runs; 167 and 142
  on the standards. That is why a standard costs 2.5 times a run's chromatogram.

### 2.2 Inside the solver (all fits)

| part | run file | CALS_filtrato | each call |
|---|---:|---:|---:|
| **Jacobian** | **50.1 %** | **50.5 %** | 1.27 ms |
|   its peak model (24 peak evaluations: 3 peaks × (1 + 7 differences), 96 EMG terms a point) | 47.8 % | 48.2 % | |
|   filling J, the step's and the baseline's columns | 2.3 % | 2.3 % | |
| **SVD** (`tr_solver='exact'`; there is no lsmr) | **35.4 %** | **35.9 %** | 0.93 ms |
|   Householder QR (341 × 29), copies, sort | 20.2 % | | |
|   one-sided Jacobi on R (29 × 29), 7.7 sweeps | 15.1 % | | |
| residuals (3 peak evaluations) | 8.0 % | 8.3 % | 0.18 ms |
| trust-region step, step selection | 1.1 % | 1.2 % | |
| the rest of the TRF loop (J augmented and transposed, gradient, loss scaling) | 4.0 % | 3.3 % | |
| fit set-up, sd (its pseudo-inverse 0.3 %), final model | 1.2 % | 0.7 % | |

The QR/Jacobi split is from a 4-chromatogram profile of the same run file.

### 2.3 The peak model (`scripts/model.mjs`, synthetic peaks)

- **A term** (one EMG at one point) costs 44 ns inside the fits and 58–64 ns alone, in a loop.
- **Exponentials.** A term calls `Math.exp` 1.6 times on average. At 9.4 ns a call, that is
  24–27 % of a term. The rest is its 5–7 divisions, Cody's rational functions and the
  branches.
- **The branches of a term:**

  | branch | share of terms |
  |---|---:|
  | z ≥ 0 (erfcx) | 33.5 % |
  | z ≥ 0 with exp(−x²/2) underflowing to 0 (far left of a peak) | 21.8 % |
  | z < 0 (erfc, two more exps) | 30.4 % |
  | z < 0 with erfc = 2 exactly (far right) | 14.3 % |

### 2.4 Around the engine (`scripts/transfer.mjs`, `scripts/schedule.mjs`)

- **Messages.**
  - Posting a job (time and signal as plain arrays, the method, the plan) takes 0.28 ms.
  - A result back (2.2 kB) takes 0.02 ms.
  - Deciding the file again as each result comes in (`resultsWith` → `decideSeries`) takes
    0.19 ms.
  - In all, 0.23 s for 476 chromatograms, 0.01 % of their CPU time.
- **Planning.** A file's noise plan takes 27–98 ms on the page's thread.
- **Idle workers.** The pool hands chromatograms out in order, and its replay from the
  measured times matches the measured walls to 0.1 s. The idle time at the end of a call,
  against the work alone:
  - runs: 0.5–3.4 s a file (1–5 %);
  - CALS: 16 s (8 %), because a standard's time varies from under 1 s to 46 s (median 13 s);
  - CALS_filtrato: 7 s (6 %);
  - a whole project in one call, the app's job: under 1 s.

## 3. The candidates

Each candidate is a set of edits to `gc-tcd.js`'s text (`scripts/variants.mjs`), applied to a
copy outside the repository.

**How the results were checked:**
- **On the user's data** (`run.mjs --against`), every one of the 476 chromatograms is compared
  with the app's engine, every field by `Object.is`: areas, sd, apex, χ²ᵣ, parameters, steps,
  evaluations, spikes, glitch zones, the noise areas and every held refit. Each file's
  `decideSeries` is compared too: area, det, T, U, sus and the refit shown. k, the lines and
  the production are computed from these by the unchanged `gc-integ-model.js`, so they follow.
- **On synthetic cases** (`scripts/golden.mjs`, the tests' kind of fixture): a series of 8 and
  3 standards with and without plans. They cover no gas, weak and strong gases, a spike, a
  glitch excluded by the robust pass, a chromatogram on its own, one ending before the window,
  and 10 refits.
- **Directly:** the SVD on 300 random matrices (`scripts/svd.mjs`), and the split erfc/erfcx
  on 2 million points (`scripts/model.mjs`).

**Speed** (`scripts/bench.mjs`): one thread, one chromatogram from each file with its plan
capped at 4 noise fits a gas, so the mix of work stays a real one. The engines take turns over
3 rounds and the median is kept. The noise of this measure is about ±3 %.

### 3.1 Bit-identical

| candidate | what it does | measured gain | bit-identical | effort | risk |
|---|---|---:|---|---|---|
| **terms** | The Jacobian takes each peak's four EMG terms from the residuals just evaluated at the same point (the solver only asks for J where it last evaluated f; checked by identity, else recomputed). Each finite difference then recomputes only the terms whose arguments change: A, fc and w₂ change none; dm and lr2 two; μ, ls and lr1 four. That is 16 terms a point a peak instead of 32. The peak is put back together with `peakInto`'s arithmetic, in its order. | **×1.30** | yes | small (~40 lines: `fitOnce`, `windowModel`, `peakInto`) | low |
| hoist | 0.5/τ, σ/τ and ½(σ/τ)² worked out once a term, not once a point | none alone; needed by the next | yes | tiny | none |
| **underflow** | Where −x²/2 < −746, `Math.exp` returns +0 (fdlibm's threshold is −745.13; any faithfully rounded exp does the same), so the term is c·0·erfcx(z) = +0. It is written as 0 without the two calls. This covers 22 % of terms. | ×1.12 after terms (×1.46 with it) | yes | tiny | none |
| erf | Cody's erfcx for x ≥ 0 and erfc for x < 0, the only branches the model takes, written apart and unrolled | ×1.02–1.05 (×1.49 with the above) | yes, 2 M points | small, but it copies `calerf`'s branches unless `calerf` is refactored into per-branch functions | low |
| svd | the SVD works on the augmented system in place, and skips the augmented block's rows below the k-th, which are exact zeros in column k | SVD ×1.08; whole ≤ ×1.03 | yes, 300 matrices | tiny | low |
| **qr8** | the Householder step's dot products with the columns to its right taken eight columns a pass: eight sums, each in its own order, run side by side instead of one after another | SVD ×1.32 (qr4: ×1.27); whole ×1.08 | yes | small (~25 lines in `svdThin`) | low |
| **all of the above** | terms, hoist, erf, underflow, svd, qr8 | **×1.61 on the full data** (876 → 544 s on 3 workers; CPU 2528 → 1565 s) | **yes: 476/476 results and decisions, and every synthetic case** | | |
| **4 workers** | `poolSize` = `hardwareConcurrency`, not one less | ×1.19 with the faster engine (544 → 456 s); ×1.17–1.34 a file with the app's | yes, by construction (`tests/gctcd-engine.test.mjs` already checks 1 against 3 workers) | 1 line | the page shares its core during a run; the gain depends on the processor: with SMT, 4 logical cores may be 2 physical |
| finer jobs | a chromatogram's noise fits spread over the workers (free fit → noise batches → refits, with the same starts drawn first) | replay: CALS −8 %, CALS_filtrato −6 %, runs 0–5 %; a project in one call 0 | yes: each piece's arithmetic is the same | medium–high (engine stages, a pool with dependencies) | pool complexity |
| duplicates | a chromatogram identical to one already integrated, with the same plan, taken from it (a standard's plan is its own, so this always holds within a calibration) | 1 of 476 here (`CALS` holds one column twice): 1 of its 34 standards | yes | small | none |
| jacobi | the Jacobi sweeps keep each column's squared norm until it is rotated | SVD ×0.87 (slower) | yes | | dropped |
| jacobi2 | two rows of the cyclic order as a wavefront, (p, q + 1) beside (p + 1, q); every column still meets its pairs in order | SVD ×0.98 | yes | | dropped |
| nosd | noise fits leave out the area's sd (only their areas are read) | ≤ ×1.03 (the pseudo-inverse is 0.3 %) | yes | | dropped |
| messages | typed arrays, transfers | ≤ 0.01 % | yes | | not worth it |

**Why the bit-identical candidates are so:**
- `emg1`, `calerf` and `Math.exp` are pure functions of their arguments: the same arguments
  give the same double.
- **terms** recomputes a term unless all three of its arguments (μ or μ + dμ, σ, τ) are `===`
  the reference's. It then combines the terms with `peakInto`'s expressions in `peakInto`'s
  order. JavaScript never fuses or reorders floating-point operations.
- **underflow** writes the +0 that the product would give.
- **svd** and **qr8**:
  - every sum still adds the same terms in the same order;
  - a skipped term is an exact +0 added to a running sum that starts at +0 and so never holds
    −0;
  - an update of a column does not read another column, so taking several at once changes
    nothing.
- **4 workers** and **finer jobs** move work, not arithmetic. A chromatogram's noise starts
  come from a generator seeded by its own values.

### 3.2 Not bit-identical (excluded)

| candidate | gain | why excluded | measured deviation |
|---|---|---|---|
| recip: σ, √2 and τ divisions made products by reciprocals (each double within an ulp or two) | none: +22 % evaluations | the fits amplify the rounding change | on 128 chromatograms (two runs, CALS, CALS_filtrato), 127 of 128 areas of each gas moved; one H₂ area ≥ 10 by 63 % and areas under 10 by up to 6.0; O₂ by up to 0.21 %; noise areas by up to 450; thresholds by up to 10× (H₂) and 18× (O₂) where they are small; 1 H₂ detection flipped |
| analytic Jacobian | estimated ×1.2–1.3 beyond terms: the Jacobian's model about 3 times cheaper | J changes by the finite-difference error (~1e-6 relative), so the iterates change and fragile fits land elsewhere, as recip shows; it also departs from the scipy port | not measured |
| warm starts: noise fits or refits started from the free fit's shape | fewer evaluations (noise fits take 66–167) | they change every noise area by construction | not measured |
| several accumulators in one sum, BLAS-style or Golub–Kahan SVD, `Math.fround`, fast exp approximations | small to large | another rounding: the same amplification as recip | |
| fewer noise fits, looser tolerances, an early stop | any | they change the method itself | |
| WASM | ×1.2–1.5 on the hot loops (estimate) | bit-identical only with fdlibm's exp ported exactly. SIMD (f64x2) is exact lane by lane, but erf's branches diverge between points. High effort. | not prototyped |

**WebGPU.** WGSL has no f64, so a GPU fit cannot give the same doubles. Its f32, or an
emulated f64, would be a different engine. Each fit is also a small sequential problem (341 × 29,
60–170 iterations, each an SVD). Batching a file's ~1000 noise fits across GPU threads would
mean rewriting the solver for the GPU. This gives low gain for the effort, and never the same
results.

## 4. Recommended plan, in order

Implement each step in the app's own code (not as patches), and check each one before the next
with `run.mjs --against` on the user's data and `golden.mjs`. Every result and every decision
must be the same to the bit.

1. **terms** (×1.30).
   - `peakInto` becomes four `emgInto` term arrays combined by `peakFrom`, one code path for
     every caller.
   - `windowModel` takes the fit's term buffers.
   - `fitOnce`'s Jacobian reuses them at the point the residuals were last evaluated, and
     recomputes a term only where its arguments changed.
2. **hoist + underflow** in `emgInto` (×1.46 so far).
3. **svd + qr8** in `svdThin` (×1.58 so far): in place, the augmented zero rows skipped, eight
   columns a pass.
4. **erf** (×1.61 in all), only as a refactor of `calerf` into per-branch functions shared by
   `erfc` and `erfcx`, so that no code is duplicated. It is worth 2–3 %; leave it out if the
   refactor is not wanted.
5. **4 workers**, if the user wants the page's core used during a run: ×1.19 here.
6. **Optional:**
   - integrate identical chromatograms once (free where it applies);
   - finer jobs, worth 6–8 % only when a file of standards is run alone.

**The engine's id.** `tests/gctcd-engine.test.mjs` hashes `gc-tcd.js` and `gc-tcd.worker.js`,
and fails on any change under the same `ENGINE_ID`. Steps 1–4 therefore need a new id. Every
saved project would then be integrated again on opening: once, at the new speed, with the same
results. Keeping `tcd-5` instead would avoid that, since nothing changes to the bit, but it
breaks the test's rule. That is the user's decision.

## 5. Expected times

| | here, today (3 workers) | here, steps 1–4 (3 workers) | here, steps 1–4 (4 workers) | the user's, scaled (3 workers) | the user's, scaled (4 workers, ×1.2) |
|---|---:|---:|---:|---:|---:|
| a run file | 53–71 s | 31–44 s | 25–37 s | 32–43 s | 27–36 s |
| CALS | 202 s | 122 s | 105 s | 117 s | about 98 s |
| CALS_filtrato | 112 s | 67 s | 63 s | 74 s | about 62 s |
| all 11 files, a call a file | 876 s | 544 s | 456 s | | |
| a project in one call (replay) | 843 s | 522 s | about 425 s (replay 392 s, jobs 8 % slower) | 11–12 → about 6.8–7.5 min | about 6 min |

- **The engine's ×1.61** is the same on every kind of file (runs ×1.48–1.70, CALS ×1.65,
  CALS_filtrato ×1.67), so the user's own figures scale by it.
- **The 4th worker** gave ×1.19 overall here, varying from ×1.0 to ×1.4 a file, because each
  job's CPU time rose by about 8 % with all cores busy. On the user's machine it is the least
  certain number.
- **Finer jobs** would take CALS run alone to about 112 s (3 workers) or 84 s (4 workers).

After steps 1–4 a fit spends 45 % in the SVD (Jacobi 25 %, QR 20 %), 34 % in the Jacobian
(30 % its model), 10 % in the residuals and 11 % elsewhere. The one-sided Jacobi is now the
largest single part, and neither of the bit-identical variants tried for it gains anything.

## 6. Scripts (`scripts/`)

Every script takes the data folder and an output folder outside the repository as arguments,
and prints only aggregates.

| script | what it does |
|---|---|
| `lib.mjs` | the files read as the app reads them, the plan as `planOf` makes it, the engine loaded with patches, the worker shim, the bit-for-bit comparison |
| `variants.mjs` | every candidate as edits to `gc-tcd.js`'s text (recip included, for its deviation) |
| `run.mjs` | a file at a time on the app's pool; `--save`, `--against` (bit identity), `--workers`, `--variant` |
| `profile.mjs` | the profile of §2.1–2.2, timers around calls only |
| `model.mjs` | the cost and branches of an EMG term; the erf variant against `calerf` |
| `transfer.mjs` | the messages' and the main thread's costs |
| `schedule.mjs` | the pool replayed from measured times: workers, order, idle |
| `bench.mjs` | variants timed against the app's engine on one thread, results compared |
| `svd.mjs` | the SVD variants alone: bit identity on 300 matrices, time a call |
| `golden.mjs` | the variants against the app's engine on synthetic chromatograms |
| `deviation.mjs` | how far a non-identical variant moves areas, T, detections, noise areas |

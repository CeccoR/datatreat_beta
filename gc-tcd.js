/* =========================================================
   GC-TCD PEAK INTEGRATION ENGINE (v544; its fit's model, start and solver v627, tcd-8; its
   default injection v628, tcd-9)
   A port of the H₂/O₂ part of the Python v2.1 integration of the TCD chromatograms
   (forma_universale.py / reintegra_tcd.py v2.1) at its frame: the electrical spike finder, the
   two-pass fit (a robust soft-L1 pass to find narrow glitches, then ordinary least squares
   without them, restarted from the start when the result looks suspicious), scipy's
   least_squares(method='trf') with bounds, x_scale and the soft-L1 loss. Output only for H2
   and O2: the system peak at 310 s and the baseline step after O2 are fitted because the fit
   needs them, and returned for display; they are not gases. v2.1's classical trapezoids, a
   check beside the fit, are left out (from v545), as are N₂, the column-order check
   (trova_ordine: the columns are taken in the table's order) and the standards' column
   alignment (the levels are typed).
   Pure ES module: no DOM, no import; runs in Node, in the page and in a worker.

   tcd-8 (v627: research/gc-final, gc-p2d-speed, gc-starts, gc-fast, the user's approval): the
   fit as gc-fast's FINAL.md §6–§7 configures it (its harness research/gc-fast/scripts/combo.mjs,
   R's spec with C1's names), as code of its own:
   - THE PEAK (THE PULSE, below): every peak, S310's too, is the injection's pulse, a jump at
     its front and two slopes down to 0 at its end (gc-fragile load.md §5.1, 'p2d'), ⊗ a
     Gaussian ⊗ two exponential tails, in closed form; 9 slots a peak. In place of v2.1's two
     equal Gaussians: it fits the user's standards and runs best (gc-final §5).
   - THE START (gc-starts): a peak at least 20 × the window's noise high starts from its raw
     shape (its height, half-height width, apex and asymmetry through the pulse's relations,
     CS), the step at its prior; any other peak, and the baseline, the generic start.
   - THE INJECTION'S TIME SCALE (gc-final §3, gc-pulse-physics §8.4): a soft prior on each
     gas's τ1, ln τ1 ~ N(ln(V/F), 0.1), V the sample loop's volume and F the inlet's whole flow
     as the GC method shows it (column × (1 + split) + purge: DEFAULT_METHOD.injection, from
     v628 the user's standard method's, V/F 0.536 s); none without the method's inputs, and
     none for a peak of no gas.
   - S310'S REBOUND (gc-fragile §5.2, gc-fast's rbLSs,rbStep): a system peak fitted negative
     is fitted again with its area ≥ 0, in one least-squares pass from the fit.
   - THE SOLVER (gc-fast H′): the trust-region step from the equilibrated normal equations by
     Cholesky, the SVD's way where their condition estimate exceeds 1e12; the noise fits'
     robust pass stopped at ftol 1e−4 (N); the refits warm-started (W_held); the least-squares
     passes at ftol 1e−6.
   Checked against that harness on the user's 442 chromatograms (research/gc-fast/FINAL.md, the
   container only): every free fit, noise area, refit and gas decided the same to the bit; 0.32
   of its reference R's cpu and 0.47 of v626's (tcd-7), interleaved on the full set.

   Where it departs from scipy/numpy, at the rounding level only: the SVD of the augmented
   Jacobian, where it is taken, by Householder QR then one-sided Jacobi, pinv(JᵀJ) by a Jacobi
   eigen-decomposition where Cholesky's is not safe, sequential dot products, W. J. Cody's
   erfcx (relative error ≤ 9e-16 on the model's branch), np.sum and np.mean in numpy's own
   pairwise order (checked bit for bit). As in scipy, the soft-L1 loss applies to every
   residual, the priors' too (the Python's comment says the data only), so that the same
   minima are found. transferK leaves non-finite areas out (numpy's median would give NaN). The
   noise is v2.1's (MAD of the differences over the window, peak flanks included: on strong
   synthetic peaks it reads 1.6 × the true noise, so χ²ᵣ reads low); kept, since the glitch
   thresholds and the restart rule are scaled to it.
   History: checked against v2.1 on 411 real chromatograms (v544, its shape and its forward
   differences: the areas to 5.5e-6 (H₂) and 2.5e-5 (O₂) relative); v625 the same doubles 1.6
   times faster (the model's terms kept for the Jacobian, the SVD in place); v626 the shape's
   derivatives analytic; v627 the pulse, its start, its prior and its solver (above); v628 the
   prior's inputs by default the user's standard GC method's (DEFAULT_METHOD.injection).
   From v623 (not v2.1's) a gas's area is never negative: decided against the areas the
   chromatogram's own noise gives under the same fit, a series at a time (THE GASES' AREAS NEVER
   NEGATIVE, below).
========================================================= */
const SQ2 = Math.SQRT2;                 // np.sqrt(2.0)
const EPS = 2.220446049250313e-16;      // np.finfo(float).eps

/* ---------------------------------------------------------
   The method: windows, peaks, steps, the injection, fit settings
   (the numbers of reintegra_tcd.py v2.1, CFG and fit_picchi/_fit defaults; tcd-8's)
--------------------------------------------------------- */
const deepFreeze = o =>{ if (o && typeof o === 'object' && !Object.isFrozen(o)){ Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; };
/* The engine's id (v588), part of the key the app keeps each result under (gc-integ-model.js
   keyOf): a project's result of another engine, or of none (saved to v587), is never taken, its
   chromatogram integrated again as the project opens. A new one with any change to this file or
   to gc-tcd.worker.js (tests/gctcd-engine.test.mjs holds their hash beside it), and with any
   change to the reader of the raw chromatograms (gc-tcd-read.js) that changes the data a file it
   already accepted reads as. tcd-2 (v615): the reader taken out to gc-tcd-read.js, the engine's
   numbers the same. tcd-3 (v616): the reader's restart told by its signature, a file whose first
   chromatogram is short read anew (v615 misread its time). tcd-4 (v623): the gases' areas never
   negative (noisePlan, decideSeries: H₂ and O₂ decided against their own noise). tcd-5 (v624):
   a window refitted with each set of its gases held at 0 (`held`), shown where they are not
   detected. tcd-6 (v625): the same results to the bit, 1.6 times faster. tcd-7 (v626): the peak
   shape's derivatives analytic, statistically the same results, 1.3 times faster again. tcd-8
   (v627): the pulse, the analytic start, τ1's prior from the GC method, S310's rebound and the
   normal equations' solver (the header). tcd-9 (v628): the method's injection by default the
   user's standard GC method's (DEFAULT_METHOD.injection, below; to tcd-8 empty, no prior), the
   default method's results with τ1's prior; the fits of a method that gives its own injection
   the same. A project of an earlier engine is integrated again as it opens, its method's
   injection the one it saved, the default's where it saved none. */
export const ENGINE_ID = 'tcd-9';
/* Frozen throughout: a variant is made from a copy, structuredClone(DEFAULT_METHOD). Its JSON
   is part of the key the app keeps the results under (gc-integ-model.js methodKey): any change
   to it, even of a setting no fit reads, fits every saved project again. */
export const DEFAULT_METHOD = deepFreeze({
  windows: [{ key: 'H2O2', from: 268, to: 326, baseDegree: 1,
    peaks: [{ name: 'H2', t: 287.3, gas: 'h2' }, { name: 'O2', t: 302.3, gas: 'o2' }, { name: 'S310', t: 310.2, gas: null }],
    steps: [{ from: 303, to: 309, prior: { h: -13, hSd: 3, t0: 305.6, t0Sd: 0.6 } }] }],
  /* The GC method's injection (v627), as its method shows it: the sample loop's volume (mL),
     the column's flow (mL/min), the split ratio (x:1; 0 splitless) and the inlet's purge
     (septum or other flows through the inlet, mL/min). The loop is swept by the inlet's whole
     flow F = column × (1 + split) + purge, and its washout V/F (loopTime) centres each gas's τ1
     prior. Any of the first three empty (null): no prior. By default (v628; to v627 empty) the
     user's standard GC method, "TCD Solo NoMet split": a 0.25 mL loop, 14 mL/min of column flow
     (constant flow), split 1:1, no purge; V/F = 0.25/(14 × 2/60) = 0.536 s. A new card takes
     it, and so does a project saved without one (gc-integ-model.js methodIn). */
  injection: { loop: 0.25, column: 14, split: 1, purge: 0 },
  // area -> %mol from the GC software's table (esegui): median of area/%mol over the
  // injections whose table value is at least minValue, when there are minCount of them
  transfer: { h2: { minValue: 0.02, minCount: 10 }, o2: { minValue: 0.012, minCount: 10 } },
  fit: {
    shiftAllowance: 1.5,      // larghezza_mu: mu within the local maximum ± this (s)
    priorWeight: 1.0,         // peso_prior
    apexSearch: 1.5,          // start: the local maximum within ± this of the nominal time (s)
    apexSnr: 5,               // ... used when it rises more than this × noise above the start baseline
    maskGlitches: true,       // maschera_disturbi: robust pass + exclusion of narrow glitches
    robustLoss: 'soft_l1', robustFScale: 3.0, maxNfev: 2000, maxNfevRobust: 100,
    ftol: 1e-6,               // the least-squares passes' (v627; the robust pass keeps scipy's 1e-8)
    noiseFit: { robustFtol: 1e-4 },   // the noise fits' robust pass (v627: its path, not its last digits)
    glitch: { noiseTimes: 25, localFraction: 0.25, groupGap: 3, maxWidth: 1.4, near: 1.0, nearFraction: 0.5, pad: 0.6 },
    restart: { chi2r: 4.0, stepSds: 3 },
    spikes: { threshold: 10, fraction: 0.25, roundsFit: 6 },
    step: { width: 0.8, widthMin: 0.15, widthMax: 3.0, widthLogSd: 0.5 },
    apexGrid: 0.02,           // t_apice: argmax of the unit-area shape on this grid (s)
  },
});

/* The pulse's internal parameters after A and mu (slots 2–8), their weak priors, limits and
   start (research/gc-final §6, gc-fragile load.md §5.1): ls = ln σ, lw = ln(W/σ) (W the
   pulse's width), u the joint's place (its share of W from the front), lr1 = ln(τ1/σ),
   lr2 = ln((τ2 − τ1)/σ), w2 the second tail's weight, q0 the front's jump over the joint's
   height. σ's prior, the tails and w2 v2.1's (forma_universale.py: PRIOR, LIMITI, INIZIO), σ
   from 0.05 s and started at 0.4 s; W/σ 3 (× e^±1) within 0.05–8, u 0.5 ± 0.3 within 0.02–0.98,
   q0 0.5 ± 5 within 0–100 (wide). */
const SHAPE = deepFreeze({
  internal: ['ls', 'lw', 'u', 'lr1', 'lr2', 'w2', 'q0'],
  log: ['ls', 'lw', 'lr1', 'lr2'],
  prior: { ls: [0.5, 0.5], lw: [3, 1], u: [0.5, 0.3], lr1: [1.0, 0.7], lr2: [4.0, 0.5], w2: [0.07, 0.03], q0: [0.5, 5] },
  limits: { ls: [0.05, 1.2], lw: [0.05, 8], u: [0.02, 0.98], lr1: [0.05, 3.0], lr2: [0.5, 8.0], w2: [0.0, 0.5], q0: [0, 100] },
  start: { ls: 0.4, lw: 3, u: 0.5, lr1: 0.8, lr2: 1.5, w2: 0.15, q0: 0.5 },
});
const NP = 9, NPR = 7;
const INT = SHAPE.internal;
const isLog = c => SHAPE.log.includes(c);
const v_ = (c, x)=> isLog(c) ? Math.log(x) : x;
const PRIOR_MEAN = INT.map(c=> v_(c, SHAPE.prior[c][0])), PRIOR_SD = INT.map(c=> SHAPE.prior[c][1]);
const LIM_LO = INT.map(c=> v_(c, SHAPE.limits[c][0])), LIM_HI = INT.map(c=> v_(c, SHAPE.limits[c][1]));
const START = INT.map(c=> v_(c, SHAPE.start[c]));
// τ1's prior's sd in its log (gc-final §3.3), and its slot
const TAU1_SD = 0.1, LR1 = 2 + INT.indexOf('lr1');
/* The loop's washout V/F (s) from the method's injection (DEFAULT_METHOD.injection), or null
   where any of the loop's volume, the column's flow or the split ratio is not a number (no
   prior); the purge 0 where none. */
export function loopTime(inj){
  const { loop, column, split, purge } = inj || {}, ok = v => typeof v === 'number' && Number.isFinite(v);
  if (!ok(loop) || !ok(column) || !ok(split)) return null;
  const T = 60*loop/(column*(1 + split) + (ok(purge) ? purge : 0));
  return T > 0 && Number.isFinite(T) ? T : null;
}
/* ---------------------------------------------------------
   numpy's reductions, where their order matters
--------------------------------------------------------- */
// np.sum of a float64 array: numpy's pairwise summation (blocks of 8, split above 128).
function pairwise(a, i0, n){
  if (n < 8){ let r = 0; for (let i = 0; i < n; i++) r += a[i0 + i]; return r; }
  if (n <= 128){
    let r0 = a[i0], r1 = a[i0 + 1], r2 = a[i0 + 2], r3 = a[i0 + 3], r4 = a[i0 + 4], r5 = a[i0 + 5], r6 = a[i0 + 6], r7 = a[i0 + 7];
    let i = 8; const e = n - (n % 8);
    for (; i < e; i += 8){
      r0 += a[i0 + i]; r1 += a[i0 + i + 1]; r2 += a[i0 + i + 2]; r3 += a[i0 + i + 3];
      r4 += a[i0 + i + 4]; r5 += a[i0 + i + 5]; r6 += a[i0 + i + 6]; r7 += a[i0 + i + 7];
    }
    let r = ((r0 + r1) + (r2 + r3)) + ((r4 + r5) + (r6 + r7));
    for (; i < n; i++) r += a[i0 + i];
    return r;
  }
  let n2 = Math.floor(n/2); n2 -= n2 % 8;
  return pairwise(a, i0, n2) + pairwise(a, i0 + n2, n - n2);
}
const npSum = a => pairwise(a, 0, a.length);
const npMean = a => pairwise(a, 0, a.length)/a.length;
// np.median: the middle value, or the mean of the two middle values.
function median(a){
  const s = Float64Array.from(a).sort(), n = s.length;
  if (!n) return NaN;
  const h = n >> 1;
  return n % 2 ? s[h] : (s[h - 1] + s[h])/2;
}
// The noise of a trace: MAD of the first differences / √2 (1.4826 MAD = σ).
function diffNoise(y){
  if (y.length < 2) return NaN;
  const d = new Float64Array(y.length - 1);
  for (let i = 0; i < d.length; i++) d[i] = y[i + 1] - y[i];
  const md = median(d);
  for (let i = 0; i < d.length; i++) d[i] = Math.abs(d[i] - md);
  return 1.4826*median(d)/SQ2;
}
/* ---------------------------------------------------------
   erfcx: W. J. Cody's rational Chebyshev approximations (CALERF, netlib specfun), at x ≥ 0
   (the pulse's only use: the Gaussian's CDF and the tails' densities, each on the side where
   its argument is ≥ 0), against scipy.special a relative error of 9e-16 at most (17,000
   points from 0 to 1e8). The coefficients are Cody's, written in their shortest round-trip
   form (the same doubles); CALERF's branches are functions of their own (v625), each with
   CALERF's arithmetic in its order (its loops written out: the same doubles).
--------------------------------------------------------- */
const CA = [3.1611237438705655, 113.86415415105016, 377.485237685302, 3209.3775891384694, 0.18577770618460315];
const CB = [23.601290952344122, 244.02463793444417, 1282.6165260773723, 2844.236833439171];
const CC = [0.5641884969886701, 8.883149794388377, 66.11919063714163, 298.6351381974001, 881.952221241769,
  1712.0476126340707, 2051.0783778260716, 1230.3393547979972, 2.1531153547440383e-8];
const CD = [15.744926110709835, 117.6939508913125, 537.1811018620099, 1621.3895745666903, 3290.7992357334597,
  4362.619090143247, 3439.3676741437216, 1230.3393548037495];
const CP = [0.30532663496123236, 0.36034489994980445, 0.12578172611122926, 0.016083785148742275, 0.0006587491615298378, 0.016315387137302097];
const CQ = [2.568520192289822, 1.8729528499234673, 0.5279051029514285, 0.06051834131244132, 0.0023352049762686918];
const SQRPI = 0.5641895835477563;   // 1/sqrt(pi)
const THRESH = 0.46875, XSMALL = 1.11e-16, XHUGE = 6.71e7, XMAX = 2.53e307;
// x² (0 where |x| ≤ XSMALL)
const sqOf = x => Math.abs(x) > XSMALL ? x*x : 0;
// erfc(x), |x| ≤ THRESH
function erfcNear0(x){
  const ysq = sqOf(x);
  const xnum = (((CA[4]*ysq + CA[0])*ysq + CA[1])*ysq + CA[2])*ysq, xden = (((ysq + CB[0])*ysq + CB[1])*ysq + CB[2])*ysq;
  return 1 - x*(xnum + CA[3])/(xden + CB[3]);
}
// erfcx(x), |x| ≤ THRESH
const erfcxNear0 = x => Math.exp(sqOf(x))*erfcNear0(x);
// erfcx(y), THRESH < y ≤ 4
function erfcxMid(y){
  const xnum = (((((((CC[8]*y + CC[0])*y + CC[1])*y + CC[2])*y + CC[3])*y + CC[4])*y + CC[5])*y + CC[6])*y;
  const xden = (((((((y + CD[0])*y + CD[1])*y + CD[2])*y + CD[3])*y + CD[4])*y + CD[5])*y + CD[6])*y;
  return (xnum + CC[7])/(xden + CD[7]);
}
// erfcx(y), 4 < y < XHUGE
function erfcxFar(y){
  const ysq = 1/(y*y);
  const xnum = ((((CP[5]*ysq + CP[0])*ysq + CP[1])*ysq + CP[2])*ysq + CP[3])*ysq, xden = ((((ysq + CQ[0])*ysq + CQ[1])*ysq + CQ[2])*ysq + CQ[3])*ysq;
  return (SQRPI - ysq*(xnum + CP[4])/(xden + CQ[4]))/y;
}
// erfcx(y) = exp(y²) erfc(y), y ≥ 0
export const erfcxPos = y => y <= THRESH ? erfcxNear0(y) : y <= 4 ? erfcxMid(y) : y >= XHUGE ? (y >= XMAX ? 0 : SQRPI/y) : erfcxFar(y);

/* ---------------------------------------------------------
   THE PULSE: the peak model (v627, tcd-8)
--------------------------------------------------------- */
/* Every peak is the injection's pulse (research/gc-fragile load.md §5.1, 'p2d'; gc-final §1):
   over its width W, from its front at μ − W/2, a jump to q0·H, a line to H at the joint
   (u − ½)W, a line down to 0 at its end μ + W/2, H = 2/(W·(u(1 + q0) + 1 − u)) for unit area;
   ⊗ the Gaussian σ ⊗ the two tails, (1 − w2)·Exp(τ1) + w2·Exp(τ2). So three knots s_k: a ramp
   of slope c_k from each (k1 at the front, k2 − k1 at the joint, −k2 at the end, k1 =
   H(1 − q0)/(uW), k2 = −H/((1 − u)W)) and the front's step d = q0·H. A ramp from s ⊗ G ⊗ Exp(τ)
   is R(v) = σΨ₂(v/σ) − τC(v), v = t − μ − s, Ψ₂(x) = xΦ(x) + φ(x), C(v) = Φ(v/σ) − τf(v) the
   EMG's CDF (f its density, G the Gaussian's), a step d·C(v): the pulse is Σ_k c_k R_k + d C_0,
   each tail weighted. Its derivatives (gc-fragile's pwlShape): R′ = C, C′ = f, σ∂R/∂σ = σ²f,
   τ∂R/∂τ = −τC + σ²(G − f) + τvf, τ∂C/∂τ = −(σ²/τ)(G − f) − vf; ∂F/∂ls the stretch, −F + (t − μ)
   ∂F/∂μ; the knots' and the slopes' derivatives by u and q0 from H's (pulseKnots).
   (research/gc-p2d-speed §6: the pulse as code of its own, its sums gc-fragile's pwlShape's
   expressions in its order less its structural zeros: the joint's and the end's steps, 0, and
   the end's height q2, 0, which gc-fragile's two-slope family has.) */
const SKIP = 10;                        // a point more than SKIP σ before the front: 0, no term
const SQ2PI = Math.sqrt(2*Math.PI);
// erfc(x/√2) from E = exp(−x²/2)
const erfcE = (x, E)=> x >= 0 ? (E ? erfcxPos(x/SQ2)*E : 0) : 2 - (E ? erfcxPos(-x/SQ2)*E : 0);
// the EMG's density at x = v/σ (E its Gaussian factor) for c = 1/(2τ), r = σ/τ, X = exp(r²/2 − x·r) (0 where x ≤ r)
const emgE = (x, E, c, r, X)=>{ const z = (r - x)/SQ2; return z >= 0 ? (E ? c*E*erfcxPos(z) : 0) : c*(2*X - (E ? E*erfcxPos(-z) : 0)); };
/* The pulse's knots s (by μ), its ramps' slopes c and the front's jump, of width W, joint u and
   jump q0; and their derivatives by u (cu, jumpU; the joint's knot moves by W) and by q0 (cq,
   jumpQ). */
function pulseKnots(W, u, q0){
  const Dn = u*(1 + q0) + (1 - u), H = 2/(W*Dn), a = u*W, b = (1 - u)*W;
  const k1 = H*(1 - q0)/a, k2 = -H/b, Hu = -H*q0/Dn, Hq = -H*u/Dn;
  const k1u = (1 - q0)*(Hu*u - H)/(u*a), k1q = (Hq*(1 - q0) - H)/a, k2u = -(Hu*(1 - u) + H)/((1 - u)*b), k2q = -Hq/b;
  return { s: [-0.5*W, (u - 0.5)*W, 0.5*W], c: [k1, k2 - k1, -k2], jump: q0*H,
    cu: [k1u, k2u - k1u, -k2u], cq: [k1q, k2q - k1q, -k2q], jumpU: q0*Hu, jumpQ: H + q0*Hq };
}
/* A peak's terms on its n points (pulseCache): at each knot k and tail j, the Gaussian G, the
   EMG's CDF C, the ramp R and the EMG's density f, with the slots they depend on (μ, ls, lw,
   u, lr1, lr2: not A, w2 nor q0). The solver asks for the Jacobian where it last asked for the
   residuals, so the derivatives there take them back, with no exponential nor erfcx. */
export const pulseCache = n => ({ key: null, G: new Float64Array(3*n), C: new Float64Array(6*n), R: new Float64Array(6*n), f: new Float64Array(6*n) });
function pulseTerms(e, t, n, mu, s, S, t1, t2){
  const is = 1/s, r1 = s/t1, r2 = s/t2, c1 = 0.5/t1, c2 = 0.5/t2, { G, C, R, f } = e;
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if ((z - S[0])*is < -SKIP) continue;
    for (let k = 0; k < 3; k++){
      const v = z - S[k], x = v*is, E = x > SKIP || x < -SKIP ? 0 : Math.exp(-0.5*x*x), Ph = 0.5*erfcE(-x, E), Ps = x*Ph + E/SQ2PI, q = 2*k*n + i;
      G[k*n + i] = E*is/SQ2PI;
      const X1 = x > r1 ? Math.exp(0.5*r1*r1 - x*r1) : 0, f1 = emgE(x, E, c1, r1, X1), C1 = Ph - t1*f1;
      f[q] = f1; C[q] = C1; R[q] = s*Ps - t1*C1;
      const X2 = x > r2 ? Math.exp(0.5*r2*r2 - x*r2) : 0, f2 = emgE(x, E, c2, r2, X2), C2 = Ph - t2*f2;
      f[q + n] = f2; C[q + n] = C2; R[q + n] = s*Ps - t2*C2;
    }
  }
}
/* The pulse of unit area of the peak whose internal vector is p from o (A, μ, ls, lw, u, lr1,
   lr2, w2, q0) on the n points t, into F; with D (NP arrays of n) its derivatives too, D[0] F
   itself (its derivative by A), D[j] F's by slot j. Its terms in e (pulseCache(n), on these t),
   worked out again only where their slots have changed. */
export function pulseShape(F, D, t, n, p, o, e = pulseCache(n)){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), W = s*Math.exp(p[o + 3]), t1 = s*Math.exp(p[o + 5]), t2 = t1 + s*Math.exp(p[o + 6]), w2 = p[o + 7];
  const K = pulseKnots(W, p[o + 4], p[o + 8]), S = K.s, s2 = s*s, is = 1/s, k = e.key;
  if (!k || k[0] !== p[o + 1] || k[1] !== p[o + 2] || k[2] !== p[o + 3] || k[3] !== p[o + 4] || k[4] !== p[o + 5] || k[5] !== p[o + 6]){
    pulseTerms(e, t, n, mu, s, S, t1, t2);
    e.key = [p[o + 1], p[o + 2], p[o + 3], p[o + 4], p[o + 5], p[o + 6]];
  }
  // each tail's weight, τ, −τ and −σ²/τ
  const cw = [1 - w2, w2], taus = [t1, t2], ntau = [-t1, -t2], nst = [-(s2/t1), -(s2/t2)], dT = t2 - t1, { G: eG, C: eC, R: eR, f: eF } = e;
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if ((z - S[0])*is < -SKIP){ F[i] = 0; if (D) for (const v of D) v[i] = 0; continue; }
    let g0 = 0, g1 = 0, d1 = 0, d3 = 0, d5 = 0, d6 = 0, du = 0, dq = 0;
    for (let kk = 0; kk < 3; kk++){
      const ck = K.c[kk], sk = S[kk], v = z - sk, G = eG[kk*n + i], front = kk === 0, joint = kk === 1, cu = K.cu[kk], cq = K.cq[kk];
      for (let j = 0; j < 2; j++){
        const q = (2*kk + j)*n + i, C = eC[q], R = eR[q], ckR = ck*R, val = front ? ckR + K.jump*C : ckR;
        if (j) g1 += val; else g0 += val;
        if (!D) continue;
        const tau = taus[j], wj = cw[j], fe = eF[q];
        d1 -= wj*ck*C;
        d3 += wj*(-ck*C*sk - 2*ckR);
        let tg = ck*(ntau[j]*C + s2*(G - fe) + tau*v*fe);
        du += wj*(joint ? -ck*C*W + R*cu : R*cu); dq += wj*(R*cq);
        if (front){
          const dk = K.jump;
          d1 -= wj*dk*fe;
          d3 += wj*(-dk*fe*sk - dk*C);
          du += wj*(C*K.jumpU); dq += wj*(C*K.jumpQ);
          tg += dk*(nst[j]*(G - fe) - v*fe);
        }
        d5 += wj*tg*t1/tau;
        if (j) d6 += wj*tg*dT/tau;
      }
    }
    const f = (1 - w2)*g0 + w2*g1;
    F[i] = f;
    if (!D) continue;
    D[0][i] = f; D[1][i] = d1; D[2][i] = -f + z*d1; D[3][i] = d3; D[4][i] = du; D[5][i] = d5; D[6][i] = d6; D[7][i] = g1 - g0; D[8][i] = dq;
  }
  return F;
}
// The internal vector from o → the pulse's physical parameters (σ, W, the tails in s).
export function physical(q, o = 0){
  const s = Math.exp(q[o + 2]), t1 = s*Math.exp(q[o + 5]);
  return { A: q[o], mu: q[o + 1], sigma: s, W: s*Math.exp(q[o + 3]), u: q[o + 4], q0: q[o + 8], tau1: t1, tau2: t1 + s*Math.exp(q[o + 6]), w2: q[o + 7] };
}
// The physical parameters → the internal vector.
const internal = p => [p.A, p.mu, Math.log(p.sigma), Math.log(p.W/p.sigma), p.u, Math.log(p.tau1/p.sigma), Math.log((p.tau2 - p.tau1)/p.sigma), p.w2, p.q0];
// The peak of physical parameters {A, mu, sigma, W, u, q0, tau1, tau2, w2} on t.
export function peakShape(t, p){
  const tt = typeof t === 'number' ? [t] : t, F = pulseShape(new Float64Array(tt.length), null, tt, tt.length, internal(p), 0);
  for (let i = 0; i < F.length; i++) F[i] = p.A*F[i];
  return typeof t === 'number' ? F[0] : F;
}
// A baseline step: h / (1 + exp(−(t − t0)/width)).
export const step = (t, h, t0, width)=> h/(1.0 + Math.exp(-(t - t0)/width));

/* ---------------------------------------------------------
   Electrical spikes (trova_spike): a point far from the mean of its neighbours, by much
   more than the noise, the neighbours' own signal and the local slope; one point a round,
   the worst, replaced by its neighbours' mean, and the search repeated.
   Returns a Uint8Array mask (1 = spike).
--------------------------------------------------------- */
export function findSpikes(yIn, noise = null, { threshold = 10, fraction = 0.25, rounds = 3 } = {}){
  const y = Float64Array.from(yIn), n = y.length;
  if (noise == null) noise = diffNoise(y);
  const b = median(y);
  const sp = new Uint8Array(n);
  const lim = threshold*noise;
  for (let r = 0; r < rounds; r++){
    let best = -1, bestAbs = -1;
    for (let i = 1; i < n - 1; i++){
      const d = y[i] - 0.5*(y[i - 1] + y[i + 1]), ad = Math.abs(d);
      const vic = Math.max(Math.abs(y[i - 1] - b), Math.abs(y[i + 1] - b));
      const pend = Math.abs(y[i + 1] - y[i - 1]);
      if (ad > Math.max(lim, fraction*vic) && ad > 1.0*pend && ad > bestAbs){ best = i; bestAbs = ad; }
    }
    if (best < 0) break;
    y[best] = 0.5*(y[best - 1] + y[best + 1]); sp[best] = 1;
  }
  return sp;
}

/* ---------------------------------------------------------
   Linear algebra for the solver
--------------------------------------------------------- */
/* Thin SVD of the solver's augmented system, and Uᵀb: A (M×n, column-major) the Jacobian's
   m = M − n rows over a diagonal n×n block, b its M values; both overwritten (the solver builds
   them anew at each iteration). Householder QR, then one-sided Jacobi (Hestenes) on R. Returns
   { s (descending), V (n×n row-major: V[i*n + j] = V_ij, column j the j-th right singular
   vector), ub = Uᵀb }.
   v625, the same doubles, faster: column k's rows past m + k are still the block's zeros at its
   Householder step (the steps before it reach row m + k − 1 at most), so they are left out of
   its sums (an exact +0 added to a sum that starts at +0, which so never holds −0) and of its
   updates (±0 taken from a value: at most a zero's sign in the block's rows, which no sum
   sees). Its products with the columns to its right are taken eight columns a pass, then four,
   then one: the sums side by side, each adding its terms in its own order, and a column's
   update reads no other column. v627 (research/gc-p2d-speed `jacobi`, the same doubles): a
   rotation of the columns p, q sums the dot products of the new column p and column q + 1, the
   next pair's, in its own pass, in the same order; where the pair is not rotated, as before. */
function svdThin(A, M, n, b){
  const m = M - n, R = new Float64Array(n*n);           // R column-major n×n
  for (let k = 0; k < n; k++){
    const ck = k*M, e = m + k + 1;
    let nrm = 0;
    for (let i = k; i < e; i++) nrm += A[ck + i]*A[ck + i];
    nrm = Math.sqrt(nrm);
    if (nrm === 0){ for (let j = k; j < n; j++) R[j*n + k] = A[j*M + k]; continue; }
    const alpha = A[ck + k] > 0 ? -nrm : nrm;
    A[ck + k] -= alpha;                        // v = x − alpha e1 (stored in place)
    let vv = 0;
    for (let i = k; i < e; i++) vv += A[ck + i]*A[ck + i];
    if (vv > 0){
      let j = k + 1;
      for (; j + 7 < n; j += 8){
        const c0 = j*M, c1 = c0 + M, c2 = c1 + M, c3 = c2 + M, c4 = c3 + M, c5 = c4 + M, c6 = c5 + M, c7 = c6 + M;
        let d0 = 0, d1 = 0, d2 = 0, d3 = 0, d4 = 0, d5 = 0, d6 = 0, d7 = 0;
        for (let i = k; i < e; i++){
          const v = A[ck + i];
          d0 += v*A[c0 + i]; d1 += v*A[c1 + i]; d2 += v*A[c2 + i]; d3 += v*A[c3 + i];
          d4 += v*A[c4 + i]; d5 += v*A[c5 + i]; d6 += v*A[c6 + i]; d7 += v*A[c7 + i];
        }
        const f0 = 2*d0/vv, f1 = 2*d1/vv, f2 = 2*d2/vv, f3 = 2*d3/vv, f4 = 2*d4/vv, f5 = 2*d5/vv, f6 = 2*d6/vv, f7 = 2*d7/vv;
        for (let i = k; i < e; i++){
          const v = A[ck + i];
          A[c0 + i] -= f0*v; A[c1 + i] -= f1*v; A[c2 + i] -= f2*v; A[c3 + i] -= f3*v;
          A[c4 + i] -= f4*v; A[c5 + i] -= f5*v; A[c6 + i] -= f6*v; A[c7 + i] -= f7*v;
        }
      }
      for (; j + 3 < n; j += 4){
        const c0 = j*M, c1 = c0 + M, c2 = c1 + M, c3 = c2 + M;
        let d0 = 0, d1 = 0, d2 = 0, d3 = 0;
        for (let i = k; i < e; i++){ const v = A[ck + i]; d0 += v*A[c0 + i]; d1 += v*A[c1 + i]; d2 += v*A[c2 + i]; d3 += v*A[c3 + i]; }
        const f0 = 2*d0/vv, f1 = 2*d1/vv, f2 = 2*d2/vv, f3 = 2*d3/vv;
        for (let i = k; i < e; i++){ const v = A[ck + i]; A[c0 + i] -= f0*v; A[c1 + i] -= f1*v; A[c2 + i] -= f2*v; A[c3 + i] -= f3*v; }
      }
      for (; j < n; j++){
        const cj = j*M; let dt = 0;
        for (let i = k; i < e; i++) dt += A[ck + i]*A[cj + i];
        const f = 2*dt/vv;
        for (let i = k; i < e; i++) A[cj + i] -= f*A[ck + i];
      }
      let dt = 0;
      for (let i = k; i < e; i++) dt += A[ck + i]*b[i];
      const f = 2*dt/vv;
      for (let i = k; i < e; i++) b[i] -= f*A[ck + i];
    }
    R[k*n + k] = alpha;
    for (let j = k + 1; j < n; j++) R[j*n + k] = A[j*M + k];
  }
  // one-sided Jacobi on the columns of R (column-major W), V accumulated (column-major)
  const W = R, V = new Float64Array(n*n);
  for (let i = 0; i < n; i++) V[i*n + i] = 1;
  for (let sweep = 0; sweep < 80; sweep++){
    let rotated = false;
    for (let p = 0; p < n - 1; p++){
      const cp = p*n;
      let al = 0, be = 0, ga = 0, next = false;
      for (let q = p + 1; q < n; q++){
        const cq = q*n;
        if (!next){ al = 0; be = 0; ga = 0; for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; } }
        next = false;
        if (ga === 0 || Math.abs(ga) <= EPS*Math.sqrt(al*be)) continue;
        rotated = true;
        const zeta = (be - al)/(2*ga);
        const t = zeta >= 0 ? 1/(zeta + Math.sqrt(1 + zeta*zeta)) : -1/(-zeta + Math.sqrt(1 + zeta*zeta));
        const c = 1/Math.sqrt(1 + t*t), s = c*t;
        if (q + 1 < n){
          const cr = cq + n;
          al = 0; be = 0; ga = 0; next = true;
          for (let i = 0; i < n; i++){
            const x = W[cp + i], y = W[cq + i], xn = c*x - s*y; W[cp + i] = xn; W[cq + i] = s*x + c*y;
            const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
            const z = W[cr + i]; al += xn*xn; be += z*z; ga += xn*z;
          }
          continue;
        }
        for (let i = 0; i < n; i++){
          const x = W[cp + i], y = W[cq + i]; W[cp + i] = c*x - s*y; W[cq + i] = s*x + c*y;
          const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
        }
      }
    }
    if (!rotated) break;
  }
  const sv = new Float64Array(n), u = new Float64Array(n);
  for (let j = 0; j < n; j++){
    let nn = 0, dt = 0;
    for (let i = 0; i < n; i++){ nn += W[j*n + i]*W[j*n + i]; dt += W[j*n + i]*b[i]; }
    sv[j] = Math.sqrt(nn); u[j] = sv[j] > 0 ? dt/sv[j] : 0;
  }
  const ord = Array.from({ length: n }, (_, i)=> i).sort((a, c)=> sv[c] - sv[a]);
  const s = new Float64Array(n), ub = new Float64Array(n), Vr = new Float64Array(n*n);
  ord.forEach((j, jj)=>{ s[jj] = sv[j]; ub[jj] = u[j]; for (let i = 0; i < n; i++) Vr[i*n + jj] = V[j*n + i]; });
  return { s, V: Vr, ub };
}
/* Diagonal of pinv(G), G symmetric n×n (row-major): cyclic Jacobi eigen-decomposition;
   eigenvalues of |λ| ≤ 1e-15 max|λ| dropped, as numpy's pinv (rcond 1e-15 on the
   singular values, which are |λ| for a symmetric matrix). */
function pinvDiagSym(G, n){
  const A = Float64Array.from(G), V = new Float64Array(n*n);
  for (let i = 0; i < n; i++) V[i*n + i] = 1;
  for (let sweep = 0; sweep < 80; sweep++){
    let rotated = false;
    for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++){
      const apq = A[p*n + q];
      if (apq === 0 || Math.abs(apq) <= EPS*Math.sqrt(Math.abs(A[p*n + p]*A[q*n + q]))) continue;
      rotated = true;
      const theta = (A[q*n + q] - A[p*n + p])/(2*apq);
      const t = (theta >= 0 ? 1 : -1)/(Math.abs(theta) + Math.sqrt(theta*theta + 1));
      const c = 1/Math.sqrt(t*t + 1), s = t*c;
      for (let k = 0; k < n; k++){       // columns p, q
        const akp = A[k*n + p], akq = A[k*n + q];
        A[k*n + p] = c*akp - s*akq; A[k*n + q] = s*akp + c*akq;
      }
      for (let k = 0; k < n; k++){       // rows p, q
        const apk = A[p*n + k], aqk = A[q*n + k];
        A[p*n + k] = c*apk - s*aqk; A[q*n + k] = s*apk + c*aqk;
      }
      for (let k = 0; k < n; k++){
        const vkp = V[k*n + p], vkq = V[k*n + q];
        V[k*n + p] = c*vkp - s*vkq; V[k*n + q] = s*vkp + c*vkq;
      }
    }
    if (!rotated) break;
  }
  let mx = 0;
  for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(A[i*n + i]));
  const cut = 1e-15*mx, d = new Float64Array(n);
  for (let i = 0; i < n; i++){
    const l = A[i*n + i];
    if (!(Math.abs(l) > cut)) continue;
    for (let k = 0; k < n; k++) d[k] += V[k*n + i]*V[k*n + i]/l;
  }
  return d;
}
/* The normal equations' algebra (v627, research/gc-fast-solver, gc-fast H′), G symmetric n×n
   row-major. cholL: G + α·diag(w) (w none: I) = LLᵀ, L lower row-major, null where it is not
   positive definite; solveL, solveLt: L⁻¹b and L⁻ᵀb. */
function cholL(G, n, alpha, w = null){
  const L = new Float64Array(n*n);
  for (let j = 0; j < n; j++){
    let d = G[j*n + j] + (w ? alpha*w[j] : alpha);
    for (let k = 0; k < j; k++) d -= L[j*n + k]*L[j*n + k];
    if (!(d > 0)) return null;
    const ljj = Math.sqrt(d);
    L[j*n + j] = ljj;
    for (let i = j + 1; i < n; i++){
      let s = G[i*n + j];
      for (let k = 0; k < j; k++) s -= L[i*n + k]*L[j*n + k];
      L[i*n + j] = s/ljj;
    }
  }
  return L;
}
function solveL(L, n, b){ const y = Float64Array.from(b); for (let i = 0; i < n; i++){ let s = y[i]; for (let k = 0; k < i; k++) s -= L[i*n + k]*y[k]; y[i] = s/L[i*n + i]; } return y; }
function solveLt(L, n, b){ const y = Float64Array.from(b); for (let i = n - 1; i >= 0; i--){ let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k*n + i]*y[k]; y[i] = s/L[i*n + i]; } return y; }
/* The 1-norm condition number of A (symmetric positive definite) estimated from its Cholesky
   factor L as LAPACK's dpocon does: ‖A‖₁ times Hager's estimate of ‖A⁻¹‖₁ (at most five pairs
   of solves with LLᵀ, O(n²) each); a lower bound of cond₁(A), within a small factor of it. */
function condChol(L, A, n){
  const solve = x => solveLt(L, n, solveL(L, n, x));
  let x = new Float64Array(n).fill(1/n), est = 0;
  for (let it = 0; it < 5; it++){
    const y = solve(x);
    let ny = 0;
    for (let i = 0; i < n; i++) ny += Math.abs(y[i]);
    if (it > 0 && ny <= est) break;
    est = ny;
    const z = solve(y.map(v=> v >= 0 ? 1 : -1));
    let j = 0;
    for (let i = 1; i < n; i++) if (Math.abs(z[i]) > Math.abs(z[j])) j = i;
    if (it > 0 && Math.abs(z[j]) <= dot(z, x)) break;
    x = new Float64Array(n); x[j] = 1;
  }
  let n1 = 0;
  for (let c = 0; c < n; c++){ let q = 0; for (let a = 0; a < n; a++) q += Math.abs(A[a*n + c]); n1 = Math.max(n1, q); }
  return n1*est;
}
/* The diagonal of pinv(G) (the fit's sd): by an equilibrated Cholesky where G is well
   conditioned (its pivots spread ≤ 1e12 and tr(G)·tr(G⁻¹) ≤ 1e13, a bound of cond(G), so that
   numpy's pinv would drop no eigenvalue), G⁻¹'s diagonal Σₖ (L⁻¹)ₖᵢ² sᵢ² (gc-fast's sdChol); else
   pinvDiagSym, numpy's pinv. */
function invDiag(G, n){
  const sc = new Float64Array(n), Ge = new Float64Array(n*n);
  for (let a = 0; a < n; a++) sc[a] = G[a*n + a] > 0 ? 1/Math.sqrt(G[a*n + a]) : 0;
  if (sc.some(v=> v === 0)) return pinvDiagSym(G, n);
  for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) Ge[a*n + c] = G[a*n + c]*sc[a]*sc[c];
  const L = cholL(Ge, n, 0);
  if (!L) return pinvDiagSym(G, n);
  let lo = Infinity, hi = 0;
  for (let a = 0; a < n; a++){ const v = L[a*n + a]**2; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!(hi/lo <= 1e12)) return pinvDiagSym(G, n);
  // G′⁻¹ = L⁻ᵀL⁻¹: its diagonal k the squares of L⁻¹'s column k (L x = e_k, x_i = 0 above k) summed
  const d = new Float64Array(n), x = new Float64Array(n);
  for (let k = 0; k < n; k++){
    x.fill(0);
    for (let i = k; i < n; i++){ let r = i === k ? 1 : 0; for (let j = k; j < i; j++) r -= L[i*n + j]*x[j]; x[i] = r/L[i*n + i]; d[k] += x[i]*x[i]; }
  }
  const out = d.map((v, i)=> v*sc[i]*sc[i]);
  let tg = 0, ti = 0;
  for (let a = 0; a < n; a++){ tg += G[a*n + a]; ti += out[a]; }
  return tg*ti <= 1e13 ? out : pinvDiagSym(G, n);
}

/* ---------------------------------------------------------
   scipy.optimize.least_squares(method='trf', tr_solver='exact'): the trust-region
   reflective algorithm with bounds (trf_bounds), x_scale, the linear and soft_l1 losses,
   scipy's default tolerances, its step from the normal equations where they are well
   conditioned (v627, below: leastSquaresTrf).
--------------------------------------------------------- */
const dot = (a, b)=>{ let s = 0; for (let i = 0; i < a.length; i++) s += a[i]*b[i]; return s; };
const norm = a => Math.sqrt(dot(a, a));
const allFinite = a =>{ for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false; return true; };
function nextafter(x, toward){
  if (Number.isNaN(x) || Number.isNaN(toward)) return NaN;
  if (x === toward) return toward;
  if (x === 0) return toward > 0 ? 5e-324 : -5e-324;
  const b = new Float64Array([x]), u = new BigInt64Array(b.buffer);
  if ((toward > x) === (x > 0)) u[0] += 1n; else u[0] -= 1n;
  return b[0];
}
function makeStrictlyFeasible(x, lb, ub, rstep){
  const n = x.length, out = Float64Array.from(x), act = new Int8Array(n);
  if (rstep === 0){
    for (let i = 0; i < n; i++){ if (x[i] <= lb[i]) act[i] = -1; if (x[i] >= ub[i]) act[i] = 1; }
  } else {
    for (let i = 0; i < n; i++){
      const ld = x[i] - lb[i], ud = ub[i] - x[i];
      const lt = rstep*Math.max(1, Math.abs(lb[i])), ut = rstep*Math.max(1, Math.abs(ub[i]));
      if (Number.isFinite(lb[i]) && ld <= Math.min(ud, lt)) act[i] = -1;
      if (Number.isFinite(ub[i]) && ud <= Math.min(ld, ut)) act[i] = 1;
    }
  }
  for (let i = 0; i < n; i++){
    if (act[i] === -1) out[i] = rstep === 0 ? nextafter(lb[i], ub[i]) : lb[i] + rstep*Math.max(1, Math.abs(lb[i]));
    else if (act[i] === 1) out[i] = rstep === 0 ? nextafter(ub[i], lb[i]) : ub[i] - rstep*Math.max(1, Math.abs(ub[i]));
    if (out[i] < lb[i] || out[i] > ub[i]) out[i] = 0.5*(lb[i] + ub[i]);
  }
  return out;
}
const inBounds = (x, lb, ub)=>{ for (let i = 0; i < x.length; i++) if (!(x[i] >= lb[i] && x[i] <= ub[i])) return false; return true; };
function stepSizeToBound(x, s, lb, ub){
  const n = x.length, steps = new Float64Array(n).fill(Infinity);
  let mn = Infinity;
  for (let i = 0; i < n; i++){
    if (s[i] !== 0) steps[i] = Math.max((lb[i] - x[i])/s[i], (ub[i] - x[i])/s[i]);
    if (steps[i] < mn) mn = steps[i];
  }
  const hits = new Int8Array(n);
  for (let i = 0; i < n; i++) if (steps[i] === mn) hits[i] = Math.sign(s[i]);
  return [mn, hits];
}
function intersectTrustRegion(x, s, Delta){
  const a = dot(s, s);
  if (a === 0) throw new Error('`s` is zero.');
  const b = dot(x, s), c = dot(x, x) - Delta*Delta;
  if (c > 0) throw new Error('`x` is not within the trust region.');
  const d = Math.sqrt(b*b - a*c);
  const q = -(b + ((b < 0 || Object.is(b, -0)) ? -d : d));
  const t1 = q/a, t2 = c/q;
  return t1 < t2 ? [t1, t2] : [t2, t1];
}
function matVec(J, m, n, s, out){
  for (let i = 0; i < m; i++){ let r = 0; const o = i*n; for (let j = 0; j < n; j++) r += J[o + j]*s[j]; out[i] = r; }
  return out;
}
function buildQuadratic1d(J, m, n, g, s, diag, s0){
  const v = matVec(J, m, n, s, new Float64Array(m));
  let a = dot(v, v);
  if (diag){ let q = 0; for (let i = 0; i < n; i++) q += s[i]*diag[i]*s[i]; a += q; }
  a *= 0.5;
  let b = dot(g, s);
  if (s0){
    const u = matVec(J, m, n, s0, new Float64Array(m));
    b += dot(u, v);
    let c = 0.5*dot(u, u) + dot(g, s0);
    if (diag){
      let q = 0, r = 0;
      for (let i = 0; i < n; i++){ q += s0[i]*diag[i]*s[i]; r += s0[i]*diag[i]*s0[i]; }
      b += q; c += 0.5*r;
    }
    return [a, b, c];
  }
  return [a, b, 0];
}
function minimizeQuadratic1d(a, b, lb, ub, c = 0){
  const t = [lb, ub];
  if (a !== 0){ const e = -0.5*b/a; if (lb < e && e < ub) t.push(e); }
  let best = 0, by = NaN;
  for (let i = 0; i < t.length; i++){
    const y = t[i]*(a*t[i] + b) + c;
    if (Number.isNaN(y)) return [t[i], y];          // np.argmin: the first NaN
    if (i === 0 || y < by){ best = i; by = y; }
  }
  return [t[best], by];
}
function evaluateQuadratic(J, m, n, g, s, diag){
  const Js = matVec(J, m, n, s, new Float64Array(m));
  let q = dot(Js, Js);
  if (diag){ let r = 0; for (let i = 0; i < n; i++) r += s[i]*diag[i]*s[i]; q += r; }
  return 0.5*q + dot(s, g);
}
function solveLsqTrustRegion(n, m, uf, s, V, Delta, initialAlpha){
  const suf = new Float64Array(n);
  for (let i = 0; i < n; i++) suf[i] = s[i]*uf[i];
  const phiAndDerivative = alpha =>{
    let pn = 0, sp = 0;
    for (let i = 0; i < n; i++){ const den = s[i]*s[i] + alpha, q = suf[i]/den; pn += q*q; sp += suf[i]*suf[i]/(den*den*den); }
    pn = Math.sqrt(pn);
    return [pn - Delta, -sp/pn];
  };
  const fullRank = m >= n ? s[n - 1] > EPS*m*s[0] : false;
  const p = new Float64Array(n);
  if (fullRank){
    for (let i = 0; i < n; i++){ let r = 0; for (let j = 0; j < n; j++) r += V[i*n + j]*(uf[j]/s[j]); p[i] = -r; }
    if (norm(p) <= Delta) return [p, 0.0, 0];
  }
  let alphaUpper = norm(suf)/Delta, alphaLower = 0.0;
  if (fullRank){ const [phi, dphi] = phiAndDerivative(0.0); alphaLower = -phi/dphi; }
  let alpha;
  if (initialAlpha == null || (!fullRank && initialAlpha === 0)) alpha = Math.max(0.001*alphaUpper, Math.sqrt(alphaLower*alphaUpper));
  else alpha = initialAlpha;
  let it = 0;
  for (; it < 10; it++){
    if (alpha < alphaLower || alpha > alphaUpper) alpha = Math.max(0.001*alphaUpper, Math.sqrt(alphaLower*alphaUpper));
    const [phi, dphi] = phiAndDerivative(alpha);
    if (phi < 0) alphaUpper = alpha;
    const ratio = phi/dphi;
    alphaLower = Math.max(alphaLower, alpha - ratio);
    alpha -= (phi + Delta)*ratio/Delta;
    if (Math.abs(phi) < 0.01*Delta) break;
  }
  for (let i = 0; i < n; i++){ let r = 0; for (let j = 0; j < n; j++) r += V[i*n + j]*(suf[j]/(s[j]*s[j] + alpha)); p[i] = -r; }
  const k = Delta/norm(p);
  for (let i = 0; i < n; i++) p[i] *= k;
  return [p, alpha, Math.min(it + 1, 10)];
}
function selectStep(x, Jh, m, n, diagH, gH, p, pH, d, Delta, lb, ub, theta){
  const xp = new Float64Array(n);
  for (let i = 0; i < n; i++) xp[i] = x[i] + p[i];
  if (inBounds(xp, lb, ub)) return [p, pH, -evaluateQuadratic(Jh, m, n, gH, pH, diagH)];
  const [pStride, hits] = stepSizeToBound(x, p, lb, ub);
  let rH = Float64Array.from(pH);
  for (let i = 0; i < n; i++) if (hits[i]) rH[i] *= -1;
  let r = new Float64Array(n);
  for (let i = 0; i < n; i++) r[i] = d[i]*rH[i];
  for (let i = 0; i < n; i++){ p[i] *= pStride; pH[i] *= pStride; }
  const xOn = new Float64Array(n);
  for (let i = 0; i < n; i++) xOn[i] = x[i] + p[i];
  const toTr = intersectTrustRegion(pH, rH, Delta)[1];
  const toBound = stepSizeToBound(xOn, r, lb, ub)[0];
  let rStride = Math.min(toBound, toTr), rStrideL, rStrideU;
  if (rStride > 0){
    rStrideL = (1 - theta)*pStride/rStride;
    rStrideU = rStride === toBound ? theta*toBound : toTr;
  } else { rStrideL = 0; rStrideU = -1; }
  let rValue;
  if (rStrideL <= rStrideU){
    const [a, b, c] = buildQuadratic1d(Jh, m, n, gH, rH, diagH, pH);
    const [rs, rv] = minimizeQuadratic1d(a, b, rStrideL, rStrideU, c);
    rStride = rs; rValue = rv;
    for (let i = 0; i < n; i++){ rH[i] = rH[i]*rStride + pH[i]; r[i] = rH[i]*d[i]; }
  } else rValue = Infinity;
  for (let i = 0; i < n; i++){ p[i] *= theta; pH[i] *= theta; }
  const pValue = evaluateQuadratic(Jh, m, n, gH, pH, diagH);
  const agH = new Float64Array(n), ag = new Float64Array(n);
  for (let i = 0; i < n; i++){ agH[i] = -gH[i]; ag[i] = d[i]*agH[i]; }
  const toTr2 = Delta/norm(agH);
  const toBound2 = stepSizeToBound(x, ag, lb, ub)[0];
  let agStride = toBound2 < toTr2 ? theta*toBound2 : toTr2;
  const [a2, b2] = buildQuadratic1d(Jh, m, n, gH, agH, diagH, null);
  const [as, agValue] = minimizeQuadratic1d(a2, b2, 0, agStride);
  agStride = as;
  for (let i = 0; i < n; i++){ agH[i] *= agStride; ag[i] *= agStride; }
  if (pValue < rValue && pValue < agValue) return [p, pH, -pValue];
  if (rValue < pValue && rValue < agValue) return [r, rH, -rValue];
  return [ag, agH, -agValue];
}
function updateTrRadius(Delta, actual, predicted, stepNorm, boundHit){
  let ratio;
  if (predicted > 0) ratio = actual/predicted;
  else if (predicted === actual && actual === 0) ratio = 1;
  else ratio = 0;
  if (ratio < 0.25) Delta = 0.25*stepNorm;
  else if (ratio > 0.75 && boundHit) Delta *= 2.0;
  return [Delta, ratio];
}
function checkTermination(dF, F, dxNorm, xNorm, ratio, ftol, xtol){
  const fOk = dF < ftol*F && ratio > 0.25, xOk = dxNorm < xtol*(xtol + xNorm);
  if (fOk && xOk) return 4;
  if (fOk) return 2;
  if (xOk) return 3;
  return null;
}
// soft_l1 with f_scale C: rho(z) = 2((1 + z)^0.5 − 1), z = (f/C)², scaled as scipy does.
function softL1(fScale){
  const c2 = fScale**2;
  return {
    cost(f){
      const r0 = new Float64Array(f.length);
      for (let i = 0; i < f.length; i++){ const z = (f[i]/fScale)**2; r0[i] = 2*(Math.sqrt(1 + z) - 1); }
      return 0.5*c2*npSum(r0);
    },
    // the cost (0.5 Σ rho0), and J, f scaled in place (scale_for_robust_loss_function)
    scale(J, f, n){
      const r0 = new Float64Array(f.length);
      for (let i = 0; i < f.length; i++){
        const z = (f[i]/fScale)**2, t = 1 + z;
        r0[i] = 2*(Math.sqrt(t) - 1)*c2;
        const r1 = Math.pow(t, -0.5), r2 = -0.5*Math.pow(t, -1.5)/c2;
        let js = r1 + 2*r2*(f[i]*f[i]);
        if (js < EPS) js = EPS;
        js = Math.sqrt(js);
        f[i] *= r1/js;
        const o = i*n;
        for (let j = 0; j < n; j++) J[o + j] *= js;
      }
      return 0.5*npSum(r0);
    },
  };
}
/* The normal equations' way (v627, research/gc-fast-solver, gc-fast H′). J (row-major,
   loss-scaled, not x-scaled) copied by columns, each with its rows from its first to its last
   nonzero (colsOf: a peak's columns are 0 before its front, a prior's but on its row), into the
   pass's work arrays ws; Jᵀf from them (gradCols: each sum over its column's rows in order, the
   zeros left out, exact: scipy's gradient's doubles); G = D JᵀJ D + diag(diagH) by dot products
   over the rows the columns share, two columns against four at once (gramCols). */
function colsOf(J, m, n, ws){
  const Jc = ws.Jc ||= new Float64Array(m*n), lo = ws.lo ||= new Int32Array(n), hi = ws.hi ||= new Int32Array(n);
  lo.fill(m); hi.fill(-1);
  for (let i = 0; i < m; i++){ const o = i*n; for (let j = 0; j < n; j++){ const v = J[o + j]; Jc[j*m + i] = v; if (v !== 0){ if (i < lo[j]) lo[j] = i; hi[j] = i; } } }
}
function gradCols(ws, f, m, n){
  const { Jc, lo, hi } = ws, g = new Float64Array(n);
  for (let j = 0; j < n; j++){ const o = j*m; let s = 0; for (let i = lo[j]; i <= hi[j]; i++) s += Jc[o + i]*f[i]; g[j] = s; }
  return g;
}
function gramCols(ws, m, n, d, diagH){
  const { Jc, lo, hi } = ws, G = new Float64Array(n*n);
  // two columns (a, a + 1) against four (c … c + 3) at once: eight sums, six loads a row
  let a = 0;
  for (; a + 1 < n; a += 2){
    const ca = a*m, cb = ca + m, la = Math.min(lo[a], lo[a + 1]), ha = Math.max(hi[a], hi[a + 1]);
    let c = a;
    for (; c + 3 < n; c += 4){
      const i0 = Math.max(la, Math.min(lo[c], lo[c + 1], lo[c + 2], lo[c + 3])), i1 = Math.min(ha, Math.max(hi[c], hi[c + 1], hi[c + 2], hi[c + 3]));
      const c0 = c*m, c1 = c0 + m, c2 = c1 + m, c3 = c2 + m;
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0, t0 = 0, t1 = 0, t2 = 0, t3 = 0;
      for (let i = i0; i <= i1; i++){
        const u = Jc[ca + i], v = Jc[cb + i], x0 = Jc[c0 + i], x1 = Jc[c1 + i], x2 = Jc[c2 + i], x3 = Jc[c3 + i];
        s0 += u*x0; s1 += u*x1; s2 += u*x2; s3 += u*x3; t0 += v*x0; t1 += v*x1; t2 += v*x2; t3 += v*x3;
      }
      const ga = a*n + c, gb = ga + n;
      G[ga] = s0; G[ga + 1] = s1; G[ga + 2] = s2; G[ga + 3] = s3; G[gb] = t0; G[gb + 1] = t1; G[gb + 2] = t2; G[gb + 3] = t3;
    }
    for (; c < n; c++){
      const i0 = Math.max(la, lo[c]), i1 = Math.min(ha, hi[c]), cc = c*m;
      let s0 = 0, t0 = 0;
      for (let i = i0; i <= i1; i++){ const x = Jc[cc + i]; s0 += Jc[ca + i]*x; t0 += Jc[cb + i]*x; }
      G[a*n + c] = s0; G[(a + 1)*n + c] = t0;
    }
  }
  if (a < n){
    const ca = a*m;
    let s0 = 0;
    for (let i = lo[a]; i <= hi[a]; i++) s0 += Jc[ca + i]*Jc[ca + i];
    G[a*n + a] = s0;
  }
  for (let a = 0; a < n; a++){
    for (let c = a; c < n; c++) G[a*n + c] *= d[a]*d[c];
    G[a*n + a] += diagH[a];
    for (let c = a + 1; c < n; c++) G[c*n + a] = G[a*n + c];
  }
  return G;
}
// sᵀGt (G row-major symmetric)
function quadForm(G, n, s, t){ let q = 0; for (let a = 0; a < n; a++){ let r = 0; const o = a*n; for (let c = 0; c < n; c++) r += G[o + c]*t[c]; q += s[a]*r; } return q; }
/* selectStep with the model's quadratic from G = JhᵀJh + diag(diagH) (O(n²)) in place of Jh's
   products (O(mn)): evaluateQuadratic = ½sᵀGs + gᵀs; buildQuadratic1d's a, b, c the same way. */
function selectStepG(x, G, n, gH, p, pH, d, Delta, lb, ub, theta){
  const evalQ = s => 0.5*quadForm(G, n, s, s) + dot(s, gH);
  const build = (s, s0)=> s0 ? [0.5*quadForm(G, n, s, s), dot(gH, s) + quadForm(G, n, s0, s), 0.5*quadForm(G, n, s0, s0) + dot(gH, s0)] : [0.5*quadForm(G, n, s, s), dot(gH, s), 0];
  const xp = new Float64Array(n);
  for (let i = 0; i < n; i++) xp[i] = x[i] + p[i];
  if (inBounds(xp, lb, ub)) return [p, pH, -evalQ(pH)];
  const [pStride, hits] = stepSizeToBound(x, p, lb, ub);
  const rH = Float64Array.from(pH);
  for (let i = 0; i < n; i++) if (hits[i]) rH[i] *= -1;
  const r = new Float64Array(n);
  for (let i = 0; i < n; i++) r[i] = d[i]*rH[i];
  for (let i = 0; i < n; i++){ p[i] *= pStride; pH[i] *= pStride; }
  const xOn = new Float64Array(n);
  for (let i = 0; i < n; i++) xOn[i] = x[i] + p[i];
  const toTr = intersectTrustRegion(pH, rH, Delta)[1];
  const toBound = stepSizeToBound(xOn, r, lb, ub)[0];
  let rStride = Math.min(toBound, toTr), rStrideL, rStrideU;
  if (rStride > 0){
    rStrideL = (1 - theta)*pStride/rStride;
    rStrideU = rStride === toBound ? theta*toBound : toTr;
  } else { rStrideL = 0; rStrideU = -1; }
  let rValue;
  if (rStrideL <= rStrideU){
    const [a, b, c] = build(rH, pH);
    const [rs, rv] = minimizeQuadratic1d(a, b, rStrideL, rStrideU, c);
    rStride = rs; rValue = rv;
    for (let i = 0; i < n; i++){ rH[i] = rH[i]*rStride + pH[i]; r[i] = rH[i]*d[i]; }
  } else rValue = Infinity;
  for (let i = 0; i < n; i++){ p[i] *= theta; pH[i] *= theta; }
  const pValue = evalQ(pH);
  const agH = new Float64Array(n), ag = new Float64Array(n);
  for (let i = 0; i < n; i++){ agH[i] = -gH[i]; ag[i] = d[i]*agH[i]; }
  const toTr2 = Delta/norm(agH);
  const toBound2 = stepSizeToBound(x, ag, lb, ub)[0];
  let agStride = toBound2 < toTr2 ? theta*toBound2 : toTr2;
  const [a2, b2] = build(agH, null);
  const [as, agValue] = minimizeQuadratic1d(a2, b2, 0, agStride);
  agStride = as;
  for (let i = 0; i < n; i++){ agH[i] *= agStride; ag[i] *= agStride; }
  if (pValue < rValue && pValue < agValue) return [p, pH, -pValue];
  if (rValue < pValue && rValue < agValue) return [r, rH, -rValue];
  return [ag, agH, -agValue];
}
/* The trust-region subproblem from G's Cholesky factor (Moré's way), scipy's α iteration as
   solveLsqTrustRegion runs it: min ‖Jh p + f‖ with ‖p‖ ≤ Δ, G = JhᵀJh + diag(diagH), h = Jhᵀf;
   φ(α) = ‖p(α)‖ − Δ with (G + αI) p(α) = −h, φ′(α) = −‖L⁻¹p‖²/‖p‖ (LLᵀ = G + αI). gn: the
   Gauss–Newton step (with its φ′ at 0, dphi), null where G has no full rank; regAt(α) → L, or
   null, where G + αI has no factor (α then doubled from floor). → [pH, α, iterations]. */
function trFromFactor(n, h, gn, fullRank, regAt, floor, Delta, initialAlpha){
  const pAt = alpha =>{
    let L = regAt(alpha), a = alpha;
    for (let k = 0; !L && k < 60; k++){ a = Math.max(2*a, floor); L = regAt(a); }
    if (!L) return null;
    const y = solveL(L, n, h), p = solveLt(L, n, y);
    for (let i = 0; i < n; i++) p[i] = -p[i];
    const q = solveL(L, n, p), pn = norm(p);
    return pn > 0 && Number.isFinite(pn) ? { p, pn, dphi: -dot(q, q)/pn } : null;
  };
  if (fullRank && norm(gn) <= Delta) return [Float64Array.from(gn), 0.0, 0];
  let alphaUpper = norm(h)/Delta, alphaLower = 0.0;
  if (fullRank) alphaLower = -(norm(gn) - Delta)/gn.dphi;
  let alpha;
  if (initialAlpha == null || (!fullRank && initialAlpha === 0)) alpha = Math.max(0.001*alphaUpper, Math.sqrt(alphaLower*alphaUpper));
  else alpha = initialAlpha;
  let it = 0;
  for (; it < 10; it++){
    if (alpha < alphaLower || alpha > alphaUpper) alpha = Math.max(0.001*alphaUpper, Math.sqrt(alphaLower*alphaUpper));
    const r = pAt(alpha);
    if (!r) break;
    const phi = r.pn - Delta, dphi = r.dphi;
    if (phi < 0) alphaUpper = alpha;
    const ratio = phi/dphi;
    alphaLower = Math.max(alphaLower, alpha - ratio);
    alpha -= (phi + Delta)*ratio/Delta;
    if (Math.abs(phi) < 0.01*Delta) break;
  }
  // no factor at all (a J of NaN): no step, which ends the pass where it is
  const last = pAt(alpha);
  if (!last) return [new Float64Array(n), alpha, Math.min(it + 1, 10)];
  const p = last.p, k = Delta/last.pn;
  for (let i = 0; i < n; i++) p[i] *= k;
  return [p, alpha, Math.min(it + 1, 10)];
}
/* An outer iteration's factor of G (gH = Jhᵀf): G equilibrated to a unit diagonal (s = 1/√diag:
   the rank test scale-free), factored, its factor of G′ + αS² taken back to G + αI's (its rows
   × 1/s); cond the equilibrated matrix's estimated condition number (condChol; Infinity where it
   has no factor). → { solve(Δ, α) → [pH, α, iterations], cond }. */
function cholFactor(G, gH, n){
  const sc = new Float64Array(n).fill(1);
  let dmax = 0;
  for (let a = 0; a < n; a++) dmax = Math.max(dmax, G[a*n + a]);
  for (let a = 0; a < n; a++) if (G[a*n + a] > 0) sc[a] = 1/Math.sqrt(G[a*n + a]);
  const Ge = new Float64Array(n*n);
  for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) Ge[a*n + c] = G[a*n + c]*sc[a]*sc[c];
  const w = sc.map(v=> v*v);
  const back = L =>{
    if (L) for (let i = 0; i < n; i++){ const k = 1/sc[i]; for (let j = 0; j <= i; j++) L[i*n + j] *= k; }
    return L;
  };
  // α = 0: the equilibrated matrix's own factor first, for the condition estimate, then taken back
  const Le = cholL(Ge, n, 0, w), cond = Le ? condChol(Le, Ge, n) : Infinity, L0 = back(Le);
  let fullRank = !!L0, gn = null;
  if (fullRank) for (let a = 0; a < n; a++) if (!((L0[a*n + a]*sc[a])**2 > n*EPS)){ fullRank = false; break; }
  if (fullRank){
    const p = solveLt(L0, n, solveL(L0, n, gH));
    for (let i = 0; i < n; i++) p[i] = -p[i];
    const q = solveL(L0, n, p);
    gn = Object.assign(p, { dphi: -dot(q, q)/norm(p) });
  }
  const regAt = a => a === 0 ? L0 : back(cholL(Ge, n, a, w));
  return { solve: (Delta, alpha)=> trFromFactor(n, gH, gn, fullRank, regAt, n*EPS*dmax, Delta, alpha), cond };
}
/* fun(x) → Float64Array(m) (a fresh array each call); jac(x) → its Jacobian, Float64Array(m*n)
   row-major, which the solver may scale in place: written anew at each call (the same array
   may come back). Each outer iteration's step from the normal equations (v627: cholFactor,
   selectStepG), or, where their equilibrated condition estimate exceeds condMax (1e12; 0: every
   step) or they have no factor, from the augmented system's SVD (svdThin, solveLsqTrustRegion,
   selectStep, scipy's own way): scipy's step to within cond(J)²·ε. A robust pass that ends
   after a step takes no Jacobian at its last point (none is read: its status then 0 or 2 where
   scipy's may read 1). */
export function leastSquaresTrf(fun, jac, x0, lbIn, ubIn, { xScale = null, loss = 'linear', fScale = 1.0, maxNfev = null, ftol = 1e-8, xtol = 1e-8, gtol = 1e-8, condMax = 1e12 } = {}){
  const n = x0.length, lb = Float64Array.from(lbIn), ub = Float64Array.from(ubIn);
  for (let i = 0; i < n; i++) if (!(lb[i] < ub[i])) throw new Error('Each lower bound must be strictly less than each upper bound.');
  if (!inBounds(x0, lb, ub)) throw new Error('Initial guess is outside of provided bounds');
  const scale = xScale ? Float64Array.from(xScale) : new Float64Array(n).fill(1);
  const scaleInv = scale.map(v=> 1/v);
  let x = makeStrictlyFeasible(x0, lb, ub, 1e-10);
  const xStart = Float64Array.from(x);
  let f = fun(x);
  if (!allFinite(f)) throw new Error('Residuals are not finite in the initial point.');
  let J = jac(x);
  const m = f.length;
  if (maxNfev == null) maxNfev = n*100;
  const lossF = loss === 'soft_l1' ? softL1(fScale) : null;
  if (loss !== 'linear' && loss !== 'soft_l1') throw new Error('loss: linear or soft_l1');
  let nfev = 1, njev = 1, fTrue = Float64Array.from(f), cost;
  if (lossF) cost = lossF.scale(J, f, n); else cost = 0.5*dot(f, f);
  // J by columns once a Jacobian (colsOf), for its gradient and its Gram matrix
  const ws = {}, grad = (J, f)=>{ colsOf(J, m, n, ws); return gradCols(ws, f, m, n); };
  let g = grad(J, f);
  const CL = (x, g)=>{
    const v = new Float64Array(n).fill(1), dv = new Float64Array(n);
    for (let i = 0; i < n; i++){
      if (g[i] < 0 && Number.isFinite(ub[i])){ v[i] = ub[i] - x[i]; dv[i] = -1; }
      if (g[i] > 0 && Number.isFinite(lb[i])){ v[i] = x[i] - lb[i]; dv[i] = 1; }
    }
    return [v, dv];
  };
  let [v, dv] = CL(x, g);
  for (let i = 0; i < n; i++) if (dv[i] !== 0) v[i] *= scaleInv[i];
  let Delta;
  { let s = 0; for (let i = 0; i < n; i++){ const q = xStart[i]*scaleInv[i]/Math.sqrt(v[i]); s += q*q; } Delta = Math.sqrt(s); }
  if (Delta === 0) Delta = 1.0;
  let gNorm;
  let alpha = 0.0, status = null, actualReduction, iteration = 0;
  const M = m + n;
  let Jaug = null, fAug = null, Jh = null;
  const d = new Float64Array(n), diagH = new Float64Array(n), gH = new Float64Array(n);
  for (;;){
    [v, dv] = CL(x, g);
    gNorm = 0;
    for (let i = 0; i < n; i++) gNorm = Math.max(gNorm, Math.abs(g[i]*v[i]));
    if (gNorm < gtol) status = 1;
    if (status !== null || nfev === maxNfev) break;
    for (let i = 0; i < n; i++) if (dv[i] !== 0) v[i] *= scaleInv[i];
    for (let i = 0; i < n; i++){ d[i] = Math.sqrt(v[i])*scale[i]; diagH[i] = g[i]*dv[i]*scale[i]; gH[i] = d[i]*g[i]; }
    let G = gramCols(ws, m, n, d, diagH), fac = cholFactor(G, gH, n);
    if (!(fac.cond <= condMax)){
      G = null;
      Jaug ||= new Float64Array(M*n); fAug ||= new Float64Array(M); Jh ||= new Float64Array(m*n);
      for (let i = 0; i < m; i++){ fAug[i] = f[i]; const o = i*n; for (let j = 0; j < n; j++){ const q = J[o + j]*d[j]; Jh[o + j] = q; Jaug[j*M + i] = q; } }
      for (let j = 0; j < n; j++){ fAug[m + j] = 0; for (let k = 0; k < n; k++) Jaug[j*M + m + k] = k === j ? Math.sqrt(diagH[j]) : 0; }
      const { s, V, ub: uf } = svdThin(Jaug, M, n, fAug);
      fac = { solve: (Delta, alpha)=> solveLsqTrustRegion(n, m, uf, s, V, Delta, alpha) };
    }
    const theta = Math.max(0.995, 1 - gNorm);
    actualReduction = -1;
    let xNew = null, fNew = null, costNew = 0, stepNorm;
    while (actualReduction <= 0 && nfev < maxNfev){
      const [pH0, al] = fac.solve(Delta, alpha);
      alpha = al;
      const p0 = new Float64Array(n);
      for (let i = 0; i < n; i++) p0[i] = d[i]*pH0[i];
      const [st, stH, predicted] = G ? selectStepG(x, G, n, gH, p0, pH0, d, Delta, lb, ub, theta) : selectStep(x, Jh, m, n, diagH, gH, p0, pH0, d, Delta, lb, ub, theta);
      const xs = new Float64Array(n);
      for (let i = 0; i < n; i++) xs[i] = x[i] + st[i];
      xNew = makeStrictlyFeasible(xs, lb, ub, 0);
      fNew = fun(xNew); nfev++;
      const stepHNorm = norm(stH);
      if (!allFinite(fNew)){ Delta = 0.25*stepHNorm; continue; }
      costNew = lossF ? lossF.cost(fNew) : 0.5*dot(fNew, fNew);
      actualReduction = cost - costNew;
      const [DeltaNew, ratio] = updateTrRadius(Delta, actualReduction, predicted, stepHNorm, stepHNorm > 0.95*Delta);
      stepNorm = norm(st);
      status = checkTermination(actualReduction, cost, stepNorm, norm(x), ratio, ftol, xtol);
      if (status !== null) break;
      alpha *= Delta/DeltaNew;
      Delta = DeltaNew;
    }
    if (actualReduction > 0){
      x = xNew; f = fNew; fTrue = Float64Array.from(f); cost = costNew;
      // (a robust pass that ends here, a tolerance met or its cap: no Jacobian at its last point)
      if (lossF && (status !== null || nfev >= maxNfev)) break;
      J = jac(x); njev++;
      if (lossF) lossF.scale(J, f, n);
      g = grad(J, f);
    }
    iteration++;
  }
  if (status === null) status = 0;
  return { x, cost, fun: fTrue, jac: J, m, n, grad: g, optimality: gNorm, nfev, njev, status, success: status > 0, iterations: iteration };
}
// The solver's linear algebra, for its tests (tests/gctcd-engine.test.mjs: the normal equations against the SVD).
export const solverParts = { svdThin, solveLsqTrustRegion, pinvDiagSym, invDiag, cholL, condChol, cholFactor, colsOf, gradCols, gramCols };

/* ---------------------------------------------------------
   One fit of a window (_fit): peaks (the pulse) + polynomial + sigmoid steps
--------------------------------------------------------- */
// A method's fit settings, its defaults' where it has none, and V/F from its injection (loopTime).
const fitDefaults = (fit, injection = null)=> ({ ...DEFAULT_METHOD.fit, ...(fit || {}),
  glitch: { ...DEFAULT_METHOD.fit.glitch, ...((fit || {}).glitch || {}) }, restart: { ...DEFAULT_METHOD.fit.restart, ...((fit || {}).restart || {}) },
  spikes: { ...DEFAULT_METHOD.fit.spikes, ...((fit || {}).spikes || {}) }, step: { ...DEFAULT_METHOD.fit.step, ...((fit || {}).step || {}) },
  noiseFit: { ...DEFAULT_METHOD.fit.noiseFit, ...((fit || {}).noiseFit || {}) }, loopTime: loopTime(injection) });

/* The model of a window on the points tw (polynomial in tw − tc): returns { total, base,
   comp: [peak curves] }. p: the full parameter vector (peaks, then steps, then baseline);
   caches: each peak's terms on tw (pulseCache), kept from the last model worked out on them. */
function windowModel(p, tw, tc, npk, ng, nb, comp = true, caches = Array.from({ length: npk }, ()=> pulseCache(tw.length))){
  const N = tw.length, iG = NP*npk, iB = iG + 3*ng;
  const base = new Float64Array(N);
  for (let i = 0; i < N; i++){
    const xx = tw[i] - tc; let yb = 0;
    for (let k = nb - 1; k >= 0; k--) yb = yb*xx + p[iB + k];
    base[i] = yb;
  }
  for (let k = 0; k < ng; k++){
    const h = p[iG + 3*k], t0 = p[iG + 3*k + 1], w = Math.exp(p[iG + 3*k + 2]);
    for (let i = 0; i < N; i++) base[i] = base[i] + h/(1.0 + Math.exp(-(tw[i] - t0)/w));
  }
  const cs = [], sum = new Float64Array(N);
  for (let k = 0; k < npk; k++){
    const c = pulseShape(new Float64Array(N), null, tw, N, p, NP*k, caches[k]), A = p[NP*k];
    for (let i = 0; i < N; i++) c[i] = A*c[i];
    if (k === 0) sum.set(c); else for (let i = 0; i < N; i++) sum[i] = sum[i] + c[i];
    if (comp) cs.push(c);
  }
  const total = new Float64Array(N);
  for (let i = 0; i < N; i++) total[i] = base[i] + sum[i];
  return { total, base, comp: cs };
}

/* THE ANALYTIC START (v627, research/gc-starts §2 and §10; the pulse's class, gc-final §6): a
   peak at least START_GATE × the window's noise high above the start's baseline, its six
   crossings found, starts from its raw shape, every other one (the absent gas of a noise fit
   among them: the estimator's guard) from the generic start.
   - The baseline the start describes the peaks on: each step at its prior (the method's
     width), the line through the medians of the window's first and last 2 s, less the steps.
   - A peak's raw descriptors (csDescribe): its apex (a parabola through the highest sample
     and its neighbours) and height H, and its half-widths at 50, 25 and 10 % of H each side.
   - The relations (CS, calibrated by research/gc-starts' family.mjs on the pulse itself,
     σ = 1: W/σ 3, u 0.5, q0 0.5, the second tail at its prior's mean): lr1, ln(W50/σ), the
     apex's offset (ta − μ)/σ and ln(H·σ/A) are polynomials of degree 4 in the asymmetry
     a = ln(R10/L10), within its range. So τ1 comes from the asymmetry, σ from the half-height
     width, μ from the apex and A from the height, each in closed form; W/σ, u, the second tail
     and w2 the class's, q0 the generic start's.
   - The steps start at their priors where a peak took it; the baseline stays the generic
     start's, as do the areas' x_scale (from the generic start's first area, v626's). */
const START_GATE = 20;
const CS = deepFreeze({ s3: 1.0986123, s4: 0.5, lr2: 1.3862944, w2: 0.07, lo: 0.081545818, hi: 0.90616738,
  lr1: [-1.8070907, 12.637466, -30.79745, 37.269732, -16.363308], s: [1.0523958, 0.94522188, -1.3670563, 1.7043276, -0.702813],
  o: [-0.14763225, 4.4519847, -9.3742296, 11.033188, -4.7739261], h: [-1.1380105, -1.0151969, 1.2279487, -1.5793527, 0.66658437] });
// a polynomial's value at a (coefficients from the constant term up)
const horner = (c, a)=>{ let v = 0; for (let i = c.length - 1; i >= 0; i--) v = v*a + c[i]; return v; };
const CS_Q = [[50, 0.5], [25, 0.25], [10, 0.1]];
/* A peak's raw descriptors on the points t, z, its apex at sample ia: { ta, H, L50, R50, L25, R25,
   L10, R10, and each crossing's slope sL50 … sR10 }, or null (the apex at an end, H ≤ 0, a crossing
   not found). */
export function csDescribe(t, z, ia){
  const n = t.length;
  if (ia <= 0 || ia >= n - 1) return null;
  const t0 = t[ia - 1], t1 = t[ia], t2 = t[ia + 1], d1 = (z[ia] - z[ia - 1])/(t1 - t0), c = ((z[ia + 1] - z[ia])/(t2 - t1) - d1)/(t2 - t0);
  const ta = c < 0 ? Math.min(Math.max(0.5*(t0 + t1) - 0.5*d1/c, t0), t2) : t1, H = c < 0 ? z[ia - 1] + d1*(ta - t0) + c*(ta - t0)*(ta - t1) : z[ia];
  if (!(H > 0)) return null;
  const d = { ta, H };
  for (const [name, q] of CS_Q) for (const [side, dir] of [['L', -1], ['R', 1]]){
    const lv = q*H;
    let i = ia;
    while (i + dir >= 0 && i + dir < n && z[i + dir] >= lv) i += dir;
    if (i + dir < 0 || i + dir >= n) return null;
    const j = i + dir, dt = Math.abs(t[j] - t[i]);
    d[side + name] = Math.abs(t[i] + (t[j] - t[i])*(z[i] - lv)/(z[i] - z[j]) - ta);
    d[`s${side}${name}`] = (z[i] - z[j])/dt;
  }
  return d;
}
// The relations' class, for the tests: CS.
export const startClass = ()=> CS;
/* The start: p0 the generic one (windowProblem's), the window's points tw, yw, its noise, peaks,
   steps; fit its settings. */
function analyticStart(p0, tw, yw, noise, peaks, stepsC, fit){
  const N = tw.length, iG = NP*peaks.length, p = Array.from(p0);
  const steps = stepsC.map((sg, j)=> sg.prior ? [sg.prior.h, sg.prior.t0, Math.log(fit.step.width)] : p0.slice(iG + 3*j, iG + 3*j + 3));
  const stepAt = t => steps.reduce((s, [h, t0, lw])=> s + h/(1 + Math.exp(-(t - t0)/Math.exp(lw))), 0);
  const seg = (a, b)=>{ const v = []; for (let i = 0; i < N; i++) if (tw[i] >= a && tw[i] <= b) v.push(yw[i] - stepAt(tw[i])); return median(v); };
  const tL = tw[0] + 1, tR = tw[N - 1] - 1, yL = seg(tw[0], tw[0] + 2), slope = (seg(tw[N - 1] - 2, tw[N - 1]) - yL)/(tR - tL);
  const z = Float64Array.from(tw, (t, i)=> yw[i] - stepAt(t) - yL - slope*(t - tL));
  let any = false;
  peaks.forEach((pk, q)=>{
    let ia = -1;
    for (let i = 0; i < N; i++) if (Math.abs(tw[i] - pk.t) < fit.apexSearch && (ia < 0 || z[i] > z[ia])) ia = i;
    const d = ia < 0 ? null : csDescribe(tw, z, ia);
    if (!d || !(d.H >= START_GATE*noise)) return;
    const a = Math.min(Math.max(Math.log(d.R10/d.L10), CS.lo), CS.hi), sig = (d.L50 + d.R50)*Math.exp(-horner(CS.s, a)), o = NP*q;
    p[o] = d.H*sig*Math.exp(-horner(CS.h, a)); p[o + 1] = d.ta - sig*horner(CS.o, a); p[o + 2] = Math.log(sig);
    p[o + 3] = CS.s3; p[o + 4] = CS.s4; p[o + 5] = horner(CS.lr1, a); p[o + 6] = CS.lr2; p[o + 7] = CS.w2;
    any = true;
  });
  if (any) steps.forEach((v, j)=>{ for (let i = 0; i < 3; i++) p[iG + 3*j + i] = v[i]; });
  return p;
}

/* _fit's least-squares problem: t, y the chromatogram (finite points), win a window of the
   method, fit its settings (fitDefaults'), excluded [[a, b]] zones left out; start: null (the
   analytic start), a vector (a pass from another's solution), or { over: [[i, v]] } (the
   analytic start with these entries put in: a refit's from the free fit, the rebound's);
   sysBound: the system peaks' areas ≥ 0 (the rebound). Returns the points fitted (tw, yw: the
   window's, its spikes and the zones left out; tc their mean time, noise their noise, spikeT
   the spikes' times), the parameter vector's layout (npk peaks, ng steps, nb baseline
   coefficients: nPar; m residuals), its start x0 within [lo, hi], its scale sc, and the
   residuals and their Jacobian as functions of it, which share each peak's terms (the
   Jacobian taken where the residuals were last worked out; its array the problem's own).
   The rows: the points, each peak's shape priors (slots 2–8), each step's three priors, then
   with the method's injection (fit.loopTime: V/F) a row 10·(ls + lr1 − ln(V/F)) for each peak
   of a gas, ln τ1 ~ N(ln(V/F), 0.1) (TAU1_SD), whose start puts τ1 at V/F (gc-final §3.3: the
   start sits at the prior's centre) unless `over` carries its τ1. */
export function windowProblem(t, y, win, fit, excluded = [], start = null, sysBound = false){
  const idx = [];
  for (let i = 0; i < t.length; i++) if (t[i] >= win.from && t[i] <= win.to && Number.isFinite(y[i])) idx.push(i);
  const tAll = Float64Array.from(idx, i=> t[i]), yAll = Float64Array.from(idx, i=> y[i]);
  let noise = diffNoise(yAll);
  const sp = findSpikes(yAll, noise, { threshold: fit.spikes.threshold, fraction: fit.spikes.fraction, rounds: fit.spikes.roundsFit });
  const spikeT = [];
  for (let i = 0; i < sp.length; i++) if (sp[i]) spikeT.push(tAll[i]);
  const drop = Uint8Array.from(sp);
  for (const [a, b] of excluded) for (let i = 0; i < tAll.length; i++) if (tAll[i] >= a && tAll[i] <= b) drop[i] = 1;
  const keep = [];
  for (let i = 0; i < tAll.length; i++) if (!drop[i]) keep.push(i);
  const tw = Float64Array.from(keep, i=> tAll[i]), yw = Float64Array.from(keep, i=> yAll[i]);
  const tc = npMean(tw);
  noise = Math.max(Number(noise), 1e-6);
  const peaks = win.peaks, stepsC = win.steps || [], npk = peaks.length, ng = stepsC.length, nb = (win.baseDegree == null ? 1 : win.baseDegree) + 1;
  const N = tw.length;
  const base0 = median(yw.subarray(0, 10));
  let p0 = [], lo = [], hi = [];
  for (const pk of peaks){
    const ta = pk.t;
    let any = false, ymax = -Infinity, tmax = ta;
    for (let i = 0; i < N; i++) if (Math.abs(tw[i] - ta) < fit.apexSearch){ if (!any || yw[i] > ymax){ ymax = yw[i]; tmax = tw[i]; } any = true; }
    const h = any ? ymax - base0 : 0.0;
    if (!(any && h > fit.apexSnr*noise)) tmax = ta;
    p0.push(Math.max(h, noise)*2.0, tmax - 0.3, ...START);
    lo.push(sysBound && !pk.gas ? 0 : -Infinity, tmax - fit.shiftAllowance, ...LIM_LO);
    hi.push(Infinity, tmax + fit.shiftAllowance, ...LIM_HI);
  }
  for (const sg of stepsC){
    p0.push(0.0, 0.5*(sg.from + sg.to), Math.log(fit.step.width));
    lo.push(-Infinity, sg.from, Math.log(fit.step.widthMin)); hi.push(Infinity, sg.to, Math.log(fit.step.widthMax));
  }
  p0.push(base0); for (let k = 1; k < nb; k++) p0.push(0.0);
  for (let k = 0; k < nb; k++){ lo.push(-Infinity); hi.push(Infinity); }
  // the areas' x_scale from the generic start's first area (v626's), or the vector's
  const over = start && start.over ? start.over : null, vec = start && !over ? start : null, a0 = p0[0];
  p0 = vec ? Array.from(vec) : analyticStart(p0, tw, yw, noise, peaks, stepsC, fit);
  if (over) for (const [i, v] of over) p0[i] = v;
  const nPar = p0.length;
  lo = Float64Array.from(lo); hi = Float64Array.from(hi);
  const x0 = new Float64Array(nPar);
  for (let i = 0; i < nPar; i++) x0[i] = Math.min(Math.max(p0[i], lo[i] + 1e-9), hi[i] - 1e-9);
  const iG = NP*npk, iB = iG + 3*ng, w = fit.priorWeight;
  const stepPriors = stepsC.map((sg, k)=> sg.prior ? { k, ...sg.prior } : null).filter(Boolean);
  // τ1's prior: the peaks of a gas, with V/F
  const lnT = fit.loopTime ? Math.log(fit.loopTime) : NaN, wT = w/TAU1_SD;
  const tied = Number.isFinite(lnT) ? peaks.flatMap((pk, k)=> pk.gas ? [k] : []) : [];
  const kept = new Set((over || []).filter(([i])=> i < iG && i % NP === LR1).map(([i])=> Math.floor(i/NP)));
  for (const k of tied) if (!kept.has(k)){ const i = NP*k + LR1; x0[i] = Math.min(Math.max(lnT - x0[NP*k + 2], lo[i] + 1e-9), hi[i] - 1e-9); }
  const nPrior = npk*NPR + 3*stepPriors.length, m = N + nPrior + tied.length;
  const logW0 = Math.log(fit.step.width), wSd = fit.step.widthLogSd;

  // each peak's terms where the residuals were last worked out, for the Jacobian there; the derivatives' arrays; the Jacobian's own array
  const caches = peaks.map(()=> pulseCache(N)), grad = Array.from({ length: NP }, ()=> new Float64Array(N)), J = new Float64Array(m*nPar);
  const residuals = p =>{
    const { total } = windowModel(p, tw, tc, npk, ng, nb, false, caches);
    const r = new Float64Array(m);
    for (let i = 0; i < N; i++) r[i] = (yw[i] - total[i])/noise;
    let o = N;
    for (let k = 0; k < npk; k++) for (let i = 0; i < NPR; i++) r[o++] = w*((p[NP*k + 2 + i] - PRIOR_MEAN[i])/PRIOR_SD[i]);
    for (const sp of stepPriors){
      const h = p[iG + 3*sp.k], t0 = p[iG + 3*sp.k + 1], ll = p[iG + 3*sp.k + 2];
      r[o++] = w*((h - sp.h)/sp.hSd); r[o++] = w*((t0 - sp.t0)/sp.t0Sd); r[o++] = w*((ll - logW0)/wSd);
    }
    for (const k of tied) r[o++] = wT*(p[NP*k + 2] + p[NP*k + LR1] - lnT);
    return r;
  };
  // −∂(A·shape)/∂q/noise for the peaks' columns (the shape's derivatives by pulseShape, from the terms kept)
  const jacobian = p =>{
    for (let k = 0; k < npk; k++){
      pulseShape(grad[0], grad, tw, N, p, NP*k, caches[k]);
      const c0 = NP*k;
      for (let j = 0; j < NP; j++){ const d = grad[j], a = j ? -p[c0] : -1; for (let r = 0; r < N; r++) J[r*nPar + c0 + j] = a*d[r]/noise; }
      for (let i = 0; i < NPR; i++) J[(N + k*NPR + i)*nPar + c0 + 2 + i] = w/PRIOR_SD[i];
    }
    for (let k = 0; k < ng; k++){
      const h = p[iG + 3*k], t0 = p[iG + 3*k + 1], wd = Math.exp(p[iG + 3*k + 2]), c = iG + 3*k;
      for (let i = 0; i < N; i++){
        const e = 1.0/(1.0 + Math.exp(-(tw[i] - t0)/wd)), de = e*(1 - e);
        J[i*nPar + c] = -e/noise;
        J[i*nPar + c + 1] = h*de/wd/noise;
        J[i*nPar + c + 2] = h*de*(tw[i] - t0)/wd/noise;
      }
    }
    stepPriors.forEach((sp, j)=>{
      const r0 = N + npk*NPR + 3*j, c = iG + 3*sp.k;
      J[r0*nPar + c] = w/sp.hSd; J[(r0 + 1)*nPar + c + 1] = w/sp.t0Sd; J[(r0 + 2)*nPar + c + 2] = w/wSd;
    });
    for (let k = 0; k < nb; k++) for (let i = 0; i < N; i++) J[i*nPar + iB + k] = -(k === 0 ? 1 : Math.pow(tw[i] - tc, k))/noise;
    tied.forEach((k, q)=>{ const o = (N + nPrior + q)*nPar; J[o + NP*k + 2] = wT; J[o + NP*k + LR1] = wT; });
    return J;
  };
  const sc = new Float64Array(nPar);
  const SC = [Math.max(Math.abs(vec ? x0[0] : a0), 10*noise), 0.1, 0.3, 0.3, 0.1, 0.3, 0.5, 0.03, 0.3];
  for (let k = 0; k < npk; k++) for (let i = 0; i < NP; i++) sc[NP*k + i] = SC[i];
  for (let k = 0; k < ng; k++){ sc[iG + 3*k] = 5*noise; sc[iG + 3*k + 1] = 0.3; sc[iG + 3*k + 2] = 0.3; }
  sc[iB] = 10*noise; for (let k = 1; k < nb; k++) sc[iB + k] = noise/10;
  return { tw, yw, tc, noise, spikeT, npk, ng, nb, nPar, m, x0, lo, hi, sc, residuals, jacobian };
}

/* _fit: t, y the chromatogram (finite points), win a window of the method, fit its settings
   (fitDefaults'); opts: { loss: 'linear' | 'soft_l1', excluded: [[a, b]], start, sysBound
   (windowProblem's), noiseFit: a noise fit's (its robust pass stopped at fit.noiseFit's ftol,
   no sd: nothing reads it) }. The least-squares pass stops at fit.ftol, the robust pass at
   scipy's 1e-8. Returns the fit with its points, its model and residuals (fitPeaks reads
   them; integrateChromatogram keeps a compact copy). */
function fitOnce(t, y, win, fit, { loss = 'linear', excluded = [], start = null, sysBound = false, noiseFit = false } = {}){
  const robust = loss !== 'linear', peaks = win.peaks, stepsC = win.steps || [];
  const { tw, yw, tc, noise, spikeT, npk, ng, nb, nPar, x0, lo, hi, sc, residuals, jacobian } = windowProblem(t, y, win, fit, excluded, start, sysBound);
  const N = tw.length, iG = NP*npk;
  const sol = leastSquaresTrf(residuals, jacobian, x0, lo, hi, { xScale: sc, maxNfev: robust ? fit.maxNfevRobust : fit.maxNfev,
    loss: robust ? loss : 'linear', fScale: robust ? fit.robustFScale : 1.0, ftol: robust ? (noiseFit ? fit.noiseFit.robustFtol : 1e-8) : fit.ftol });
  const p = sol.x;
  const { total, base } = windowModel(p, tw, tc, npk, ng, nb, false);
  const res = new Float64Array(N), res2 = new Float64Array(N);
  for (let i = 0; i < N; i++){ res[i] = yw[i] - total[i]; res2[i] = res[i]**2; }
  const mse = npMean(res2);
  let sd = new Array(npk).fill(NaN);
  if (!robust && !noiseFit){
    try {
      const Jf = sol.jac, G = new Float64Array(nPar*nPar), rows = Jf.length/nPar;
      for (let i = 0; i < rows; i++){ const o = i*nPar; for (let a = 0; a < nPar; a++){ const va = Jf[o + a]; if (va === 0) continue; for (let b = 0; b < nPar; b++) G[a*nPar + b] += va*Jf[o + b]; } }
      const dg = invDiag(G, nPar);
      sd = peaks.map((_, k)=> Math.sqrt(Math.max(dg[NP*k], 0)));
    } catch(e){ sd = new Array(npk).fill(NaN); }
  }
  return {
    p: Array.from(p), areas: peaks.map((_, k)=> p[NP*k]), sd, params: peaks.map((_, k)=> physical(p, NP*k)),
    steps: stepsC.map((_, k)=> ({ h: p[iG + 3*k], t0: p[iG + 3*k + 1], width: Math.exp(p[iG + 3*k + 2]) })),
    rms: Math.sqrt(mse), noise, chi2r: mse/noise**2, cost: sol.cost, spikes: spikeT,
    ok: sol.success, nfev: sol.nfev, t: tw, res, mod: total, base, tc,
  };
}

// A fit with a step more than fit.restart.stepSds of its prior's sd away from it.
const stepFar = (win, fit, r)=> (win.steps || []).some((sg, k)=> sg.prior && Math.abs(r.steps[k].h - sg.prior.h) > fit.restart.stepSds*sg.prior.hSd);
/* fit_picchi: the two passes. 1) robust fit (soft-L1), used only to find narrow glitches:
   groups of residuals > 25 × noise and > 25 % of the local signal, at most 1.4 s wide and
   larger than half the peaks' signal within 1 s; 2) ordinary least squares without them
   (± 0.6 s), from the robust solution. Restarted from the start (the analytic one) when chi²_r
   > 4 or a step is more than 3 sd from its prior, the lower cost kept. The robust pass from
   `start` (fitOnce's; null: the analytic start). */
function twoPasses(t, y, win, fit, start, noiseFit){
  if (!fit.maskGlitches){ const r = fitOnce(t, y, win, fit, { start, noiseFit }); r.excluded = []; r.nfevTotal = r.nfev; r.restarted = false; r.restartWon = false; return r; }
  const r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss, start, noiseFit });
  const G = fit.glitch, N0 = r0.t.length;
  const sig = new Float64Array(N0);
  for (let i = 0; i < N0; i++) sig[i] = r0.mod[i] - r0.base[i];
  const bad = [];
  for (let i = 0; i < N0; i++) if (Math.abs(r0.res[i]) > G.noiseTimes*r0.noise && Math.abs(r0.res[i]) > G.localFraction*Math.abs(sig[i])) bad.push(i);
  const excluded = [];
  if (bad.length){
    const groups = [[bad[0]]];
    for (let j = 1; j < bad.length; j++){ if (bad[j] - bad[j - 1] > G.groupGap) groups.push([]); groups[groups.length - 1].push(bad[j]); }
    for (const g of groups){
      const t1 = r0.t[g[0]], t2 = r0.t[g[g.length - 1]];
      let resMax = 0, sigMax = 0;
      for (const i of g) resMax = Math.max(resMax, Math.abs(r0.res[i]));
      for (let i = 0; i < N0; i++) if (r0.t[i] >= t1 - G.near && r0.t[i] <= t2 + G.near) sigMax = Math.max(sigMax, Math.abs(sig[i]));
      if (t2 - t1 <= G.maxWidth && resMax > G.nearFraction*sigMax) excluded.push([t1 - G.pad, t2 + G.pad]);
    }
  }
  let r = fitOnce(t, y, win, fit, { excluded, start: r0.p, noiseFit });
  let nfevTotal = r0.nfev + r.nfev, restarted = false, restartWon = false;
  if (r.chi2r > fit.restart.chi2r || stepFar(win, fit, r)){
    restarted = true;
    const r2 = fitOnce(t, y, win, fit, { excluded, noiseFit });
    nfevTotal += r2.nfev;
    if (r2.cost < r.cost){ r = r2; restartWon = true; }
  }
  r.excluded = excluded; r.nfevTotal = nfevTotal; r.restarted = restarted; r.restartWon = restartWon;
  return r;
}
/* S310's rebound (v627; research/gc-fragile §5.2, gc-fast's rbLSs,rbStep): from r, a fit whose
   system peak (a peak of no gas) came out negative, one least-squares pass with the system
   peaks' areas ≥ 0, from r's solution with the system peaks at the start (their area off the
   bound), r's excluded zones kept; then, where its χ²ᵣ is over fit.restart.chi2r or a step is
   more than its stepSds from its prior, the same from the start, the lower cost kept. */
function rebound(t, y, win, fit, r, noiseFit){
  const sys = new Set(win.peaks.flatMap((pk, k)=> pk.gas ? [] : Array.from({ length: NP }, (_, i)=> NP*k + i)));
  const over = r.p.map((v, i)=> [i, v]).filter(([i])=> !sys.has(i));
  let b = fitOnce(t, y, win, fit, { excluded: r.excluded, start: { over }, sysBound: true, noiseFit });
  let nfev = b.nfev, restarted = false, restartWon = false;
  if (b.chi2r > fit.restart.chi2r || stepFar(win, fit, b)){
    const c = fitOnce(t, y, win, fit, { excluded: r.excluded, sysBound: true, noiseFit });
    nfev += c.nfev; restarted = true;
    if (c.cost < b.cost){ b = c; restartWon = true; }
  }
  b.excluded = r.excluded; b.nfevTotal = nfev; b.restarted = restarted; b.restartWon = restartWon;
  return b;
}
/* A window fitted: the two passes, and S310's rebound where a system peak comes out negative
   (its fit taken whole, its evaluations added). opts: { start (the robust pass's: null, the
   analytic start; { over }, a refit's), noiseFit (a noise fit's tolerances, no sd) }. */
function fitPeaks(t, y, win, fit, { start = null, noiseFit = false } = {}){
  const r = twoPasses(t, y, win, fit, start, noiseFit);
  if (!win.peaks.some((pk, k)=> !pk.gas && r.areas[k] < 0)) return r;
  const b = rebound(t, y, win, fit, r, noiseFit);
  return { ...b, nfevTotal: r.nfevTotal + b.nfevTotal };
}

// np.arange(start, stop, step) as numpy fills it: start, start + step, then start + i·delta,
// delta = (start + step) − start.
function npArange(start, stop, stepv){
  const len = Math.max(0, Math.ceil((stop - start)/stepv));
  const out = new Float64Array(len);
  if (len > 0) out[0] = start;
  if (len > 1) out[1] = start + stepv;
  const delta = (start + stepv) - start;
  for (let i = 2; i < len; i++) out[i] = start + i*delta;
  return out;
}
// The apex of a peak's unit-area pulse (its internal vector p from o): the argmax on a grid of `grid` s over [t0, t1).
function apexTime(p, o, t0, t1, grid){
  const tf = npArange(t0, t1, grid);
  if (!tf.length) return NaN;
  const v = pulseShape(new Float64Array(tf.length), null, tf, tf.length, p, o);
  let k = 0;
  for (let i = 1; i < v.length; i++) if (v[i] > v[k]) k = i;
  return tf[k];
}

/* ---------------------------------------------------------
   THE GASES' AREAS NEVER NEGATIVE (v623, the user's rule: research/gc-negpeaks, rounds 3–5)
   The value stays the free fit's area; whether the gas is there at all is decided against
   the areas the chromatogram's own noise gives under the same fit. Its clean stretches
   (cleanStretches: found over the whole chromatogram, with no knowledge of where its peaks
   are) give window-long pieces of noise, each less its mean, put under the window as it was
   fitted less that gas's peak, and fitted again exactly as the chromatogram was: noise areas.
   A series, a file (a run, or a file of standards), pools them (noisePlan): N = min(20·n − 1,
   499) noise fits a gas for its n chromatograms, spread over them, and the threshold T is the
   k-th largest, k = (N + 1)/20, which a noise area of the series exceeds 5 % of the time
   exactly (a conformal quantile); one chromatogram alone, 19 and their largest. A chromatogram
   whose noise level is outside 0.7–1.4 times its series' median stays out of the pool, with
   its own 19. The pieces are drawn by a generator seeded from the chromatogram's own values:
   the same at every run, reload and number of workers. decideSeries reports each gas: above T,
   the free fit's area (detected); else 0, not detected, under its upper limit U = T + 1.645 s
   (s the noise areas' RMS); below −2T − 2s, 0 and suspicious (a fit to check). S310 and the
   step stay free. A series of 25 chromatograms or more: about 1000 noise fits, 0.09 s each (v625).
   A gas not detected is then shown as the window refitted without its peak (v624, the user's
   choice): each window is fitted again with each set of its gases that could be found not
   detected held at 0 (heldFits), and decideSeries shows, for the gases it finds not detected,
   that fit: the other gas's area, the baseline, the step, S310, the model, the residuals and
   χ²ᵣ, so that the plot draws what is reported. The decision itself stays the free fit's. Could
   be: an area under 10 times the RMS of its own noise areas (their largest, an own threshold, is
   at most √19 = 4.4 times it; a series' threshold about 2 times), under 0 with no noise areas on
   its own, any with none in a series (no clean stretch of its own). Refitting a gas that is
   there would cost ten times the free fit, to no use.
--------------------------------------------------------- */
const NOISE = deepFreeze({
  detector: { block: 10, k: 4, lo: 0.6, hi: 1.5, slopeK: 4, minLen: 20, trim: 2 },
  per: 20, cap: 499, own: 19, band: [0.7, 1.4], z: 1.645, refit: 10,
});
// A chromatogram's finite points, in order.
function finitePoints(tIn, yIn){
  const tt = [], yy = [];
  for (let i = 0; i < tIn.length; i++) if (Number.isFinite(tIn[i]) && Number.isFinite(yIn[i])){ tt.push(tIn[i]); yy.push(yIn[i]); }
  return { t: Float64Array.from(tt), y: Float64Array.from(yy) };
}
// The points of a window (as fitOnce takes them: from ≤ t ≤ to).
function windowIdx(t, win){
  const idx = [];
  for (let i = 0; i < t.length; i++) if (t[i] >= win.from && t[i] <= win.to) idx.push(i);
  return idx;
}
const mad = a =>{ const m = median(a); return 1.4826*median(a.map(v=> Math.abs(v - m))); };
// The straight line y = a + b·t through points i0 … i1 − 1, by least squares.
function lineOf(t, y, i0, i1){
  let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = i0; i < i1; i++){ n++; sx += t[i]; sy += y[i]; sxx += t[i]*t[i]; sxy += t[i]*y[i]; }
  const b = (n*sxy - sx*sy)/(n*sxx - sx*sx || 1);
  return { a: (sy - b*sx)/n, b };
}
/* The clean stretches of a chromatogram (t, y: its finite points), round 3's detector. Cut into
   blocks of 10 s, a block is clean when 1. its point-to-point noise (MAD of the first
   differences) is within 0.6–1.5 times the typical block's (no peak flank, no burst); 2. less
   its straight line, its 1 s moving average stays within 4 times that average's typical noise
   (no bump: a peak, a shoulder); 3. its slope is within 4 MADs of the blocks' median slope (no
   peak's tail, where a wandering baseline's slopes are all alike). The typical scales are the
   blocks' medians, then the clean blocks'. Runs of clean blocks less 2 s at each end, of 20 s
   or more, are the stretches. → { stretches: [[i0, i1]] (i1 excluded), level: the noise's, the
   median over the clean blocks of their moving average's RMS (NaN: no clean block) }. */
function cleanStretches(t, y){
  const D = NOISE.detector, n = t.length;
  if (n < 2) return { stretches: [], level: NaN };
  const dt = (t[n - 1] - t[0])/(n - 1), nb = Math.max(5, Math.round(D.block/dt)), w = Math.max(1, Math.round(1/dt));
  const blocks = [];
  for (let i0 = 0; i0 + nb <= n; i0 += nb){
    const i1 = i0 + nb, L = lineOf(t, y, i0, i1), d = new Float64Array(nb - 1), r = new Float64Array(nb);
    for (let i = i0; i < i1; i++){ r[i - i0] = y[i] - L.a - L.b*t[i]; if (i > i0) d[i - i0 - 1] = y[i] - y[i - 1]; }
    let dev = 0, ss = 0, m = 0;
    for (let i = 0; i + w <= nb; i++){
      let s = 0;
      for (let q = 0; q < w; q++) s += r[i + q];
      s /= w; dev = Math.max(dev, Math.abs(s)); ss += s*s; m++;
    }
    blocks.push({ i0, i1, dn: mad(d), dev, maSd: Math.sqrt(ss/m), slope: L.b });
  }
  const judge = B =>{
    const dn0 = median(B.map(b=> b.dn)), ma0 = median(B.map(b=> b.maSd)), s0 = median(B.map(b=> b.slope)), sm = mad(B.map(b=> b.slope));
    return blocks.map(b=> b.dn >= D.lo*dn0 && b.dn <= D.hi*dn0 && b.dev <= D.k*ma0 && Math.abs(b.slope - s0) <= D.slopeK*sm);
  };
  let ok = judge(blocks);
  const good = blocks.filter((_, i)=> ok[i]);
  if (good.length >= 3) ok = judge(good);
  const tr = Math.round(D.trim/dt), minN = Math.round(D.minLen/dt), stretches = [];
  for (let b = 0; b < blocks.length; b++){
    if (!ok[b]) continue;
    let e = b;
    while (e + 1 < blocks.length && ok[e + 1]) e++;
    const i0 = blocks[b].i0 + tr, i1 = blocks[e].i1 - tr;
    if (i1 - i0 >= minN) stretches.push([i0, i1]);
    b = e;
  }
  const lv = blocks.filter((_, i)=> ok[i]).map(b=> b.maSd);
  return { stretches, level: lv.length ? median(lv) : NaN };
}
/* A series' noise fits (a file's chromatograms: cols on the time t, under method m): for each
   chromatogram { fits (a gas), own }. Its own 19 where its noise level is outside 0.7–1.4 times
   the series' median; the series' N = min(20·n − 1, 499) spread over the other n, one more each
   for the first N mod n. One that ends before a window does, or has no clean stretch as long as
   a window, has none: the series' threshold is its own (one on its own, none; v624: in a series
   where none has any, each on its own). */
export function noisePlan(t, cols, method = DEFAULT_METHOD){
  const info = cols.map(y0 =>{
    const { t: tf, y } = finitePoints(t, y0), c = cleanStretches(tf, y);
    const hosts = method.windows.every(w=>{
      if (!tf.length || tf[tf.length - 1] < w.to) return false;
      const len = windowIdx(tf, w).length;
      return len > 0 && c.stretches.some(([a, b])=> b - a >= len);
    });
    return { level: c.level, hosts };
  });
  const mid = median(info.map(x=> x.level).filter(Number.isFinite));
  const own = info.map(x=> Number.isFinite(x.level) && !(x.level >= NOISE.band[0]*mid && x.level <= NOISE.band[1]*mid));
  const n = info.filter((x, j)=> x.hosts && !own[j]).length, N = Math.min(NOISE.per*n - 1, NOISE.cap);
  let r = 0;
  return info.map((x, j)=>{
    if (own[j]) return { fits: x.hosts ? NOISE.own : 0, own: true };
    // (none at all in the series: each on its own, the same verdict, none, and nothing to refit for it)
    if (!x.hosts) return { fits: 0, own: !n };
    return { fits: Math.floor(N/n) + (r++ < N % n ? 1 : 0), own: false };
  });
}
// A generator of uniform deviates in (0, 1) (an LCG), seeded from a chromatogram's values
// (FNV-1a over their 32-bit words).
function seededBy(y){
  let s = 2166136261;
  for (const v of new Uint32Array(Float64Array.from(y).buffer)){ s ^= v; s = Math.imul(s, 16777619); }
  s >>>= 0;
  return ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
}
// K starts of pieces `len` points long inside the stretches, drawn by u: distinct while there
// are as many places, then again among them.
function noiseStarts(stretches, len, K, u){
  const at = [];
  for (const [a, b] of stretches) for (let i = a; i + len <= b; i++) at.push(i);
  const M = at.length, out = [];
  for (let i = 0; i < K && M; i++){
    if (i >= M){ out.push(at[Math.floor(u()*M)]); continue; }
    const j = i + Math.floor(u()*(M - i));
    [at[i], at[j]] = [at[j], at[i]];
    out.push(at[i]);
  }
  return out;
}
/* The noise areas of a window's gases (r: its fit, fitPeaks's; idx: its points of t, y), a list
   for each gas's peak (null for another's): the window as fitted less that peak, plus each piece
   of y from a start (less its mean), fitted again as the chromatogram was (v627: its robust
   pass stopped at fit.noiseFit's ftol, its areas' sd not worked out). */
function noiseAreas(t, y, idx, win, fit, r, starts){
  const tw = Float64Array.from(idx, i=> t[i]), N = tw.length;
  const { base, comp } = windowModel(r.p, tw, r.tc, win.peaks.length, (win.steps || []).length, (win.baseDegree == null ? 1 : win.baseDegree) + 1, true);
  return win.peaks.map((pk, k)=>{
    if (!pk.gas) return null;
    const bg = Float64Array.from(base, (v, i)=> comp.reduce((s, c, q)=> q === k ? s : s + c[i], v));
    return starts.map(a =>{
      let m = 0;
      for (let i = 0; i < N; i++) m += y[a + i];
      m /= N;
      const yn = Float64Array.from(bg, (v, i)=> v + y[a + i] - m);
      try { return fitPeaks(tw, yn, win, fit, { noiseFit: true }).areas[k]; } catch(e){ return NaN; }
    });
  });
}
/* A series' results (a file's, null where none yet) with each gas reported by the rule: its
   { area (the value: the free fit's where detected, else 0), free (the free fit's), T, U (where
   not detected), det, sus } beside the fit's sd, apex, χ²ᵣ and noise areas. Pooled: the noise
   areas of the chromatograms not on their own; one on its own, its own. With no noise areas (no
   clean stretch as long as the window), no threshold: the area kept above 0, else 0, not
   detected, with no limit. A gas the fit has no area for (NaN), as it is. A window with gases not
   detected shown as refitted with them held at 0 (its `held` fit of those gases, v624): its
   windows' entry, and its other gases' area, sd, apex and χ²ᵣ, the free fit's kept in `free`.
   Taken from the free fit (`free`, else the result as it is): results decided as they come, then
   again with those come since. */
export function decideSeries(results){
  const base = results.map(r=> r && r.gases ? r.free || { gases: r.gases, windows: r.windows } : null);
  const out = results.map((r, j)=>{
    if (!base[j]) return r;
    const { free: _free, ...rest } = r;
    return { ...rest, gases: { ...base[j].gases }, windows: base[j].windows };
  });
  const keys = [...new Set(out.flatMap(r=> r && r.gases ? Object.keys(r.gases) : []))];
  for (const g of keys){
    const at = r => r && r.gases && r.gases[g], noiseOf = x => Array.isArray(x.noise) ? x.noise : [];
    const pool = verdict(out.flatMap(r=> at(r) && !r.own ? noiseOf(at(r)) : []));
    out.forEach(r=>{
      const x = at(r), A = x && ('free' in x ? x.free : x.area);
      if (!Number.isFinite(A)) return;
      const { T, s } = r.own ? verdict(noiseOf(x)) : pool, det = Number.isFinite(T) ? A > T : A > 0;
      r.gases[g] = { ...x, area: det ? A : 0, free: A, T, U: det || !Number.isFinite(T) ? NaN : T + NOISE.z*s, det, sus: !det && A < -2*T - 2*s };
    });
  }
  return out.map((r, j)=> base[j] && Array.isArray(r.held) ? shownHeld(r, base[j]) : r);
}
// A result decided, each window with gases not detected shown as its fit with them held at 0.
function shownHeld(r, free){
  const gases = { ...r.gases };
  let any = false;
  const windows = r.windows.map((w, wi)=>{
    const v = r.held[wi] && r.held[wi][w.peaks.filter(pk=> pk.gas && gases[pk.gas] && gases[pk.gas].det === false).map(pk=> pk.gas).join(' ')];
    if (!v) return w;
    any = true;
    v.peaks.forEach(pk=>{ if (pk.gas && gases[pk.gas]) gases[pk.gas] = { ...gases[pk.gas], area: pk.area, sd: pk.sd, tApex: pk.tApex, chi2r: v.chi2r }; });
    return v;
  });
  return any ? { ...r, gases, windows, free } : r;
}
// Noise areas' threshold (their finite ones): T the k-th largest, k = ⌊(N + 1)/20⌋ (under 19 of
// them, the largest), never below 0, and their RMS s; none: NaN.
function verdict(areas){
  const a = areas.filter(Number.isFinite).sort((p, q)=> q - p), N = a.length;
  if (!N) return { T: NaN, s: NaN };
  return { T: Math.max(0, a[Math.max(1, Math.floor((N + 1)/NOISE.per)) - 1]), s: Math.sqrt(a.reduce((s, v)=> s + v*v, 0)/N) };
}

/* ---------------------------------------------------------
   One chromatogram: every window fitted, the gases' areas.
   Compact and JSON-serialisable (no long arrays). A window past the data's end gives NaN.
   (JSON writes NaN as null: read null back as NaN.) With plan (noisePlan's, v623), each gas's
   noise areas too (`noise`), whether the chromatogram is on its own (`own`), and each window
   fitted again with each set of its gases that could be found not detected held at 0 (`held`,
   v624: by the gases' keys, a space between; null for a window not fitted).
--------------------------------------------------------- */
// A window's entry from its fit r (fitPeaks's); the peaks of the gases `held` left out of that fit
// put back at area 0, with the shape of p0's (the free fit's vector: drawn flat).
function windowEntry(win, fit, r, held = [], p0 = null){
  const t0 = r.t[0], t1 = r.t[r.t.length - 1], p = [], peaks = [];
  let q = 0;
  win.peaks.forEach((pk, k)=>{
    if (held.includes(pk.gas)){ p.push(0, ...p0.slice(NP*k + 1, NP*k + NP)); peaks.push({ name: pk.name, gas: pk.gas, area: 0, sd: NaN, tApex: NaN }); return; }
    p.push(...r.p.slice(NP*q, NP*q + NP));
    peaks.push({ name: pk.name, gas: pk.gas, area: r.areas[q], sd: r.sd[q], tApex: apexTime(r.p, NP*q, t0, t1, fit.apexGrid), params: r.params[q] });
    q++;
  });
  p.push(...r.p.slice(NP*q));
  return { key: win.key, p, noise: r.noise, chi2r: r.chi2r, rms: r.rms, cost: r.cost, nfev: r.nfev, nfevTotal: r.nfevTotal, ok: r.ok,
    spikes: r.spikes, excluded: r.excluded, restarted: r.restarted, restartWon: r.restartWon, tc: r.tc, peaks, steps: r.steps, ...(held.length ? { held } : {}) };
}
/* A window fitted again (as the chromatogram was: fitPeaks) with each set of its gases `gs`
   taken out, their areas held at 0 (r: its free fit): by the gases' keys, a space between. Its
   robust pass starts at r's solution less the held peaks (v627, gc-fast's W_held: the other
   peaks, the steps and the baseline r's, over the analytic start), its restart cold. */
function heldFits(t, y, win, fit, r, gs){
  const out = {}, off = NP*win.peaks.length;
  for (let m = 1; m < 1 << gs.length; m++){
    const held = gs.filter((_, i)=> m & (1 << i)), over = [];
    let q = 0;
    win.peaks.forEach((pk, k)=>{ if (held.includes(pk.gas)) return; for (let i = 0; i < NP; i++) over.push([NP*q + i, r.p[NP*k + i]]); q++; });
    for (let i = off; i < r.p.length; i++) over.push([NP*q + i - off, r.p[i]]);
    try { out[held.join(' ')] = windowEntry(win, fit, fitPeaks(t, y, { ...win, peaks: win.peaks.filter(pk=> !held.includes(pk.gas)) }, fit, { start: { over } }), held, r.p); }
    catch(e){ /* none: the free fit shown */ }
  }
  return out;
}
export function integrateChromatogram(tIn, yIn, method = DEFAULT_METHOD, plan = null){
  const { t, y } = finitePoints(tIn, yIn);
  const fit = fitDefaults(method.fit, method.injection);
  const K = plan && plan.fits > 0 ? plan.fits : 0, clean = K ? cleanStretches(t, y) : null, u = K ? seededBy(y) : null;
  const windows = [], gases = {}, noise = {}, held = [];
  for (const win of method.windows){
    const nan = { key: win.key, p: null, noise: NaN, chi2r: NaN, rms: NaN, cost: NaN, nfev: 0, nfevTotal: 0, ok: false, spikes: [], excluded: [], restarted: false, restartWon: false, tc: NaN,
      peaks: win.peaks.map(pk=> ({ name: pk.name, gas: pk.gas, area: NaN, sd: NaN, tApex: NaN, params: null })),
      steps: (win.steps || []).map(()=> ({ h: NaN, t0: NaN, width: NaN })), beyondData: true };
    held.push(null);
    if (!t.length || t[t.length - 1] < win.to){ windows.push(nan); continue; }
    let r;
    try { r = fitPeaks(t, y, win, fit); }
    catch(e){ windows.push({ ...nan, beyondData: false, error: String(e && e.message || e) }); continue; }
    windows.push(windowEntry(win, fit, r));
    if (K){
      const idx = windowIdx(t, win), starts = noiseStarts(clean.stretches, idx.length, K, u);
      if (starts.length) noiseAreas(t, y, idx, win, fit, r, starts).forEach((a, k)=>{ if (a) noise[win.peaks[k].gas] = a; });
    }
    if (plan){
      // (the gases that could be found not detected: an area under 10 × its noise areas' RMS)
      const bound = g => noise[g] ? NOISE.refit*Math.sqrt(noise[g].reduce((q, v)=> q + v*v, 0)/noise[g].length) : plan.own ? 0 : Infinity;
      held[held.length - 1] = heldFits(t, y, win, fit, r, win.peaks.filter((pk, k)=> pk.gas && !(r.areas[k] > bound(pk.gas))).map(pk=> pk.gas));
    }
  }
  windows.forEach((w, wi)=> w.peaks.forEach(pk=>{
    if (pk.gas) gases[pk.gas] = { area: pk.area, sd: pk.sd, tApex: pk.tApex, chi2r: w.chi2r, window: method.windows[wi].key, ...(noise[pk.gas] ? { noise: noise[pk.gas] } : {}) };
  }));
  return plan ? { gases, windows, held, own: !!plan.own } : { gases, windows };
}

/* The curves of a fitted window, recomputed from its stored parameters, on the points the fit
   used (spikes and excluded points taken out exactly as it did): { t, y, model, base,
   peaks: { name: curve }, residual, dropped: { t, y, kind } } (kind 'spike' or 'excluded').
   windowResult: an entry of integrateChromatogram's windows (its key names the window). */
export function windowCurves(tIn, yIn, method, windowResult){
  const win = method.windows.find(w=> w.key === windowResult.key);
  if (!win || !windowResult.p) return null;
  const spikes = new Set(windowResult.spikes || []), excl = windowResult.excluded || [];
  const T = [], Y = [], dropped = { t: [], y: [], kind: [] };
  for (let i = 0; i < tIn.length; i++){
    const ti = tIn[i], yi = yIn[i];
    if (!(Number.isFinite(ti) && Number.isFinite(yi)) || ti < win.from || ti > win.to) continue;
    const isSp = spikes.has(ti), isEx = excl.some(([a, b])=> ti >= a && ti <= b);
    if (isSp || isEx){ dropped.t.push(ti); dropped.y.push(yi); dropped.kind.push(isSp ? 'spike' : 'excluded'); continue; }
    T.push(ti); Y.push(yi);
  }
  const tw = Float64Array.from(T), p = Float64Array.from(windowResult.p);
  const npk = win.peaks.length, ng = (win.steps || []).length, nb = (win.baseDegree == null ? 1 : win.baseDegree) + 1;
  const tc = Number.isFinite(windowResult.tc) ? windowResult.tc : npMean(tw);
  const { total, base, comp } = windowModel(p, tw, tc, npk, ng, nb, true);
  const peaks = {};
  win.peaks.forEach((pk, k)=>{ peaks[pk.name] = Array.from(comp[k]); });
  return { t: T, y: Y, model: Array.from(total), base: Array.from(base), peaks, residual: Y.map((v, i)=> v - total[i]), dropped };
}

/* ---------------------------------------------------------
   Calibration
--------------------------------------------------------- */
/* Least-squares line area = slope·conc + intercept (or through the origin), over the points
   with both values finite. r2 = 1 − SSres/SStot, SStot about the mean area in both cases
   (so the two are comparable; through the origin it can be negative). relDev = (area −
   fitted)/fitted. */
export function fitCalibration(points, { zeroIntercept = false } = {}){
  const P = (points || []).filter(q=> Number.isFinite(q.conc) && Number.isFinite(q.area));
  const n = P.length;
  const out = { slope: NaN, intercept: NaN, r2: NaN, n, residuals: [] };
  if (n < (zeroIntercept ? 1 : 2)) return out;
  let slope, intercept;
  if (zeroIntercept){
    let sxy = 0, sxx = 0;
    for (const q of P){ sxy += q.conc*q.area; sxx += q.conc*q.conc; }
    slope = sxy/sxx; intercept = 0;
  } else {
    let mx = 0, my = 0;
    for (const q of P){ mx += q.conc; my += q.area; }
    mx /= n; my /= n;
    let sxy = 0, sxx = 0;
    for (const q of P){ sxy += (q.conc - mx)*(q.area - my); sxx += (q.conc - mx)**2; }
    slope = sxy/sxx; intercept = my - slope*mx;
  }
  let my = 0;
  for (const q of P) my += q.area;
  my /= n;
  let ssr = 0, sst = 0;
  const residuals = P.map(q=>{
    const fitted = slope*q.conc + intercept;
    ssr += (q.area - fitted)**2; sst += (q.area - my)**2;
    return { conc: q.conc, area: q.area, fitted, relDev: (q.area - fitted)/fitted };
  });
  return { slope, intercept, r2: sst > 0 ? 1 - ssr/sst : NaN, n, residuals };
}

/* The software's calibration carried over (esegui): k = median of area/value over the
   injections whose table value is ≥ minValue (both finite), when there are at least
   minCount; else null. → { k, n } */
export function transferK(areas, tableValues, { minValue = 0, minCount = 10 } = {}){
  const r = [];
  const n = Math.min(areas.length, tableValues.length);
  for (let i = 0; i < n; i++){
    const a = areas[i], v = tableValues[i];
    if (Number.isFinite(a) && Number.isFinite(v) && v >= minValue && v !== 0) r.push(a/v);
  }
  if (r.length < minCount) return null;
  return { k: median(r), n: r.length };
}

/* =========================================================
   GC-TCD PEAK INTEGRATION ENGINE (v544)
   A port of the H₂/O₂ part of the Python v2.1 integration of the TCD chromatograms
   (forma_universale.py / reintegra_tcd.py v2.1): the 8-parameter peak shape (two equal
   Gaussians, the second shifted, convolved with two exponential tails), the electrical spike
   finder, the two-pass fit (robust soft-L1 pass to find narrow glitches, then ordinary least
   squares without them, restarted from the generic start when the result looks suspicious),
   scipy's least_squares(method='trf') with bounds, x_scale and the block Jacobian, its peak
   shapes' columns in closed form where v2.1 takes forward differences (from v626, ANALYTIC
   below). Output only for H2 and O2: the system peak at 310 s and the baseline step after
   O2 are fitted because the fit needs them, and returned for display; they are not gases.
   v2.1's classical trapezoids, a check beside the fit, are left out (from v545), as are N₂,
   the column-order check (trova_ordine: the columns are taken in the table's order) and the
   standards' column alignment (the levels are typed).
   Pure ES module: no DOM, no import; runs in Node, in the page and in a worker.

   Where else it departs from scipy/numpy, at the rounding level only: the SVD of the augmented
   Jacobian by Householder QR then one-sided Jacobi, pinv(JᵀJ) by a Jacobi eigen-
   decomposition, sequential dot products, W. J. Cody's erfc/erfcx (relative error ≤ 9e-16 on
   the model's branches), np.sum and np.mean in numpy's own pairwise
   order (checked bit for bit). As in scipy, the soft-L1 loss
   applies to every residual, the priors' too (the Python's comment says the data only), so
   that the same minima are found. transferK leaves non-finite areas out (numpy's median would
   give NaN). The noise is v2.1's (MAD of the differences over the window, peak flanks
   included: on strong synthetic peaks it reads 1.6 × the true noise, so χ²ᵣ reads low); kept,
   since the glitch thresholds and the restart rule are scaled to it.
   Checked against v2.1 (v544, with v2.1's Jacobian) on 411 real chromatograms (377 of runs, 34
   standards): on the runs the areas agree to 5.5e-6 (H₂) and 2.5e-5 (O₂) relative at most,
   about what v2.1 differs from itself by with its data moved by one ulp (1.3e-5, 2.4e-5), the
   apex times identical, the spikes and the glitch zones the same. Some fits of large O₂ standards are fragile in v2.1 itself (the
   robust pass stops at its 100th evaluation and the minimum reached then depends on rounding:
   up to about 2 % in O₂); JS lands on outcomes v2.1 also gives under a one-ulp change. About
   0.16 s a chromatogram in V8, 1.8 × faster than v2.1 (v544). From v626 (ANALYTIC) that
   agreement holds to about 0.002 of the areas' sd on the runs.
   FASTER (v625, research/gc-speed): every double the same as v624's, in 1/1.6 of the time. The
   Jacobian takes the EMG terms the residuals were just worked out with at its point (to v625
   each of its forward differences working out again only the terms it moved); an EMG's
   constants once a term, its points where exp underflows to +0 without the calls (emgInto);
   CALERF's branches apart, the model calling its two; the SVD in place, past the augmented
   block's zeros, eight columns a pass (svdThin). Any change of rounding would move the fits far
   past it: each of these keeps every operation and its order.
   ANALYTIC (v626, research/gc-analytic): the peak shape's 7 columns of the Jacobian (mu … w2)
   in closed form (peakGrad), from the four EMG terms the residuals were just worked out with,
   so that the Jacobian works out no EMG at all. To v625, as in v2.1, they were forward
   differences (h = 1e-6·max(1, |q|), the peak worked out again for each), off by up to 1e-3 of
   the column's scale in mu's and 3e-6 in the others; these are exact to 4e-11. 1.36 times
   faster than v625 on the runs, 1.31 on the standards (2.2 times faster than v624).
   Not the same doubles: statistically the same results. Against v625 on the user's 420 run
   chromatograms the areas move by 0.0017 of their sd at the 99th percentile, 3 of them (O₂)
   reaching another minimum 1.1–1.3 sd away; no decision changes; the noise thresholds move by
   0.12 of their sd at most (their upper limits 0.54 in one series, 0.13 elsewhere), k and the
   rates by 0.11 of theirs; none fails to converge, 32 restart against 33. The large O₂
   standards' fragile fits move as far as any change of rounding moves them (research/gc-analytic
   §2).
   From v623 (not v2.1's) a gas's area is never negative: decided against the areas the
   chromatogram's own noise gives under the same fit, a series at a time (THE GASES' AREAS NEVER
   NEGATIVE, below).
========================================================= */
const SQ2 = Math.SQRT2;                 // np.sqrt(2.0)
const EPS = 2.220446049250313e-16;      // np.finfo(float).eps

/* ---------------------------------------------------------
   The method: windows, peaks, steps, fit settings
   (the numbers of reintegra_tcd.py v2.1, CFG and fit_picchi/_fit defaults)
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
   detected. tcd-6 (v625): the same results to the bit, 1.6 times faster (FASTER, above). tcd-7
   (v626): the peak shape's derivatives analytic, statistically the same results, 1.3 times
   faster again (ANALYTIC, above). */
export const ENGINE_ID = 'tcd-7';
/* Frozen throughout: a variant is made from a copy, structuredClone(DEFAULT_METHOD). Its JSON
   is part of the key the app keeps the results under (gc-integ-model.js methodKey): any change
   to it, even of a setting no fit reads, fits every saved project again. */
export const DEFAULT_METHOD = deepFreeze({
  windows: [{ key: 'H2O2', from: 268, to: 326, baseDegree: 1,
    peaks: [{ name: 'H2', t: 287.3, gas: 'h2' }, { name: 'O2', t: 302.3, gas: 'o2' }, { name: 'S310', t: 310.2, gas: null }],
    steps: [{ from: 303, to: 309, prior: { h: -13, hSd: 3, t0: 305.6, t0Sd: 0.6 } }] }],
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
    glitch: { noiseTimes: 25, localFraction: 0.25, groupGap: 3, maxWidth: 1.4, near: 1.0, nearFraction: 0.5, pad: 0.6 },
    restart: { chi2r: 4.0, stepSds: 3 },
    spikes: { threshold: 10, fraction: 0.25, roundsFit: 6 },
    step: { width: 0.8, widthMin: 0.15, widthMax: 3.0, widthLogSd: 0.5 },
    apexGrid: 0.02,           // t_apice: argmax of the unit-area shape on this grid (s)
  },
});

/* The peak shape's internal parameters after A and mu, their weak priors, limits and
   start (forma_universale.py: INT, PRIOR, LIMITI, INIZIO). ls = ln sigma, dm = dmu/sigma,
   lr1 = ln(tau1/sigma), lr2 = ln((tau2 − tau1)/sigma). */
const SHAPE = deepFreeze({
  internal: ['ls', 'dm', 'fc', 'lr1', 'lr2', 'w2'],
  log: ['ls', 'lr1', 'lr2'],
  prior: { ls: [0.5, 0.5], dm: [0.0, 0.7], fc: [0.0, 0.4], lr1: [1.0, 0.7], lr2: [4.0, 0.5], w2: [0.07, 0.03] },
  limits: { ls: [0.15, 1.2], dm: [-3.0, 3.0], fc: [0.0, 0.9], lr1: [0.05, 3.0], lr2: [0.5, 8.0], w2: [0.0, 0.5] },
  start: { ls: 0.5, dm: 0.9, fc: 0.2, lr1: 0.8, lr2: 1.5, w2: 0.15 },
});
const NP = 8, NPR = 6;
const INT = SHAPE.internal;
const isLog = c => SHAPE.log.includes(c);
const v_ = (c, x)=> isLog(c) ? Math.log(x) : x;
const PRIOR_MEAN = INT.map(c=> v_(c, SHAPE.prior[c][0])), PRIOR_SD = INT.map(c=> SHAPE.prior[c][1]);
const LIM_LO = INT.map(c=> v_(c, SHAPE.limits[c][0])), LIM_HI = INT.map(c=> v_(c, SHAPE.limits[c][1]));
const START = INT.map(c=> v_(c, SHAPE.start[c]));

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
   erfc, erfcx: W. J. Cody's rational Chebyshev approximations (CALERF, netlib specfun),
   against scipy.special a relative error of 9e-16 at most on the branches the model takes
   (erfcx at x ≥ 0, erfc below 0; 17,000 points from −30 to 1e8), 6e-14 elsewhere, where
   exp(−x²) itself loses as much. The coefficients are Cody's, written in their shortest
   round-trip form (the same doubles). CALERF's branches are functions of their own (v625),
   each with CALERF's arithmetic in its order (its loops written out: the same doubles), so
   that the peak model calls the two it takes, erfcxPos and erfcNeg, and nothing else.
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
const THRESH = 0.46875, XSMALL = 1.11e-16, XBIG = 26.543, XHUGE = 6.71e7, XMAX = 2.53e307, XNEG = -26.628;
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
// exp(−y²)·r, y² taken as y16² + (y − y16)(y + y16), y16 = y cut to a multiple of 1/16 (no digit lost)
function expNegSq(y, r){
  const ysq = Math.trunc(y*16)/16, del = (y - ysq)*(y + ysq);
  return Math.exp(-ysq*ysq)*Math.exp(-del)*r;
}
// erfc(y), y > THRESH
const erfcAbove = y => y <= 4 ? expNegSq(y, erfcxMid(y)) : y >= XBIG ? 0 : expNegSq(y, erfcxFar(y));
// erfcx(y), y ≥ 0: the model's where z ≥ 0
const erfcxPos = y => y <= THRESH ? erfcxNear0(y) : y <= 4 ? erfcxMid(y) : y >= XHUGE ? (y >= XMAX ? 0 : SQRPI/y) : erfcxFar(y);
// erfc(x), x < 0: the model's where z < 0
const erfcNeg = x => x >= -THRESH ? erfcNear0(x) : 2 - erfcAbove(-x);
export const erfc = x => x < 0 ? erfcNeg(x) : x <= THRESH ? erfcNear0(x) : erfcAbove(x);
// erfcx = exp(x²) erfc(x)
export function erfcx(x){
  if (x >= 0) return erfcxPos(x);
  if (x >= -THRESH) return erfcxNear0(x);
  if (x < XNEG) return Infinity;
  const y = -x, ysq = Math.trunc(x*16)/16, del = (x - ysq)*(x + ysq), e = Math.exp(ysq*ysq)*Math.exp(del);
  return (e + e) - (y <= 4 ? erfcxMid(y) : erfcxFar(y));
}

/* ---------------------------------------------------------
   The peak model
--------------------------------------------------------- */
/* An EMG on the points t (n of them), into out: a Gaussian (centre mu, width s) convolved with a
   right exponential tail (constant tau), area 1; the stable form of forma_universale.emg: the
   erfcx branch where the exponential would blow up. 0.5/tau, s/tau and ½(s/tau)² are worked out
   once, not at each point (the same expressions: the same doubles). Where −x²/2 < −746,
   exp(−x²/2) is +0 (Math.exp gives +0 below −745.13, fdlibm's threshold, as any faithfully
   rounded exp does), and so is the point's c·0·erfcx(z) for c finite and positive: written
   without the two calls (v625). */
function emgInto(out, t, n, mu, s, tau){
  const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r), cut = c > 0 && c < Infinity ? -746 : -Infinity;
  for (let i = 0; i < n; i++){
    const x = (t[i] - mu)/s, z = (r - x)/SQ2;
    if (z >= 0){ const a = -0.5*x*x; out[i] = a < cut ? 0 : c*Math.exp(a)*erfcxPos(z); }
    else out[i] = z < 0 ? c*Math.exp(rr - x*s/tau)*erfcNeg(z) : NaN;
  }
  return out;
}
export function emg(t, mu, s, tau){
  const tt = typeof t === 'number' ? [t] : t, out = emgInto(new Float64Array(tt.length), tt, tt.length, mu, s, tau);
  return typeof t === 'number' ? out[0] : out;
}
// Internal vector [A, mu, ls, dm, fc, lr1, lr2, w2] → physical parameters (parametri).
export function physical(q, o = 0){
  const s = Math.exp(q[o + 2]), t1 = s*Math.exp(q[o + 5]);
  return { A: q[o], mu: q[o + 1], sigma: s, dmu: q[o + 3]*s, fc: q[o + 4], tau1: t1, tau2: t1 + s*Math.exp(q[o + 6]), w2: q[o + 7] };
}
/* A peak's four EMG terms on n points: each Gaussian (at mu, at mu + dmu) with each tail (tau1,
   tau2), each kept with the arguments it was worked out at (v625). */
const termsOf = n => Array.from({ length: 4 }, ()=> ({ mu: null, s: null, tau: null, v: new Float64Array(n) }));
/* The EMG of arguments (mu, s, tau) on t, in e: worked out again unless e holds it already (an EMG
   is a pure function of its arguments: the same arguments, the same doubles). */
function term(e, t, n, mu, s, tau){
  if (!(Object.is(e.mu, mu) && Object.is(e.s, s) && Object.is(e.tau, tau))){ emgInto(e.v, t, n, mu, s, tau); e.mu = mu; e.s = s; e.tau = tau; }
  return e.v;
}
// The four terms of the peak of physical parameters q on t, in e (termsOf(n), on these t): their values.
function termsAt(e, t, n, q){
  const m2 = q.mu + q.dmu;
  return [term(e[0], t, n, q.mu, q.sigma, q.tau1), term(e[1], t, n, q.mu, q.sigma, q.tau2), term(e[2], t, n, m2, q.sigma, q.tau1), term(e[3], t, n, m2, q.sigma, q.tau2)];
}
/* picco(): the peak of physical parameters q, area A, on t (n points), into out: two equal
   Gaussians (the second shifted by dmu, weight fc) × two tails. Its terms in e (termsOf(n), on
   these t): only those whose arguments have changed are worked out (v625). */
function peakInto(out, t, n, A, q, e = termsOf(n)){
  const a1 = 1.0 - q.fc, a2 = q.fc, w2 = q.w2, cw = 1.0 - w2, [e0, e1, e2, e3] = termsAt(e, t, n, q);
  let any = false;
  if (a1 > 0){ any = true; for (let i = 0; i < n; i++) out[i] = a1*(cw*e0[i] + w2*e1[i]); }
  if (a2 > 0){
    if (any) for (let i = 0; i < n; i++) out[i] = out[i] + a2*(cw*e2[i] + w2*e3[i]);
    else { any = true; for (let i = 0; i < n; i++) out[i] = a2*(cw*e2[i] + w2*e3[i]); }
  }
  if (!any) for (let i = 0; i < n; i++) out[i] = 0;
  if (A !== 1) for (let i = 0; i < n; i++) out[i] = A*out[i];
  return out;
}
/* The derivatives of the peak of physical parameters q by its internal vector (A, mu, ls, dm, fc,
   lr1, lr2, w2: physical's) at A = 1, on t (n points), into D (8 arrays of n): D[0] the unit-area
   shape F itself (its derivative by A), D[1..7] F's by mu … w2, in closed form (v626,
   research/gc-analytic; to v625 forward differences). Its terms in e, as peakInto's.
   F = Σ c_j E_j over the four terms E_j = E(t; mu_j, s, tau_j), (mu, tau1), (mu, tau2),
   (m2, tau1), (m2, tau2), m2 = mu + dmu, with c = (1 − fc)(1 − w2), (1 − fc)w2, fc(1 − w2),
   fc·w2. For one term, x = (t − mu_j)/s, r = s/tau and G = exp(−x²/2)/(s√(2π)) (the Gaussian's
   density, the same for both tails on one Gaussian):
     ∂E/∂mu = (E − G)/tau,   tau ∂E/∂tau = r²(G − E) + E(r·x − 1),
   and s and tau scaled together stretch E about mu: s ∂E/∂s + tau ∂E/∂tau = −E + (t − mu)∂E/∂mu.
   Through physical (s = e^ls, tau1 = s·e^lr1, tau2 = tau1 + s·e^lr2, m2 = mu + dm·s), with
   Dmu = Σ c_j ∂E_j/∂mu:
     ∂F/∂mu = Dmu,  ∂F/∂ls = (t − mu)·Dmu − F,  ∂F/∂dm = s(c2 ∂E2/∂mu + c3 ∂E3/∂mu),
     ∂F/∂fc = (1 − w2)(E2 − E0) + w2(E3 − E1),  ∂F/∂w2 = (1 − fc)(E1 − E0) + fc(E3 − E2),
     ∂F/∂lr1 = Σ c_j (tau1/tau_j)·tau_j ∂E_j/∂tau,  ∂F/∂lr2 = ((tau2 − tau1)/tau2)(c1 tau2 ∂E1/∂tau + c3 tau2 ∂E3/∂tau).
   Two exponentials a point besides the terms. Where exp(−x²/2) underflows on both Gaussians, G
   and the terms are 0 and so is every derivative. Against a 40-digit reference within 4e-11 of
   each column's scale, on both erf branches, at every limit and in the underflow; F peakInto's to
   the bit. */
const SQ2PI = Math.sqrt(2*Math.PI);
export function peakGrad(D, t, n, q, e = termsOf(n)){
  const { mu, sigma: s, fc, tau1, tau2, w2 } = q, m2 = mu + q.dmu, [E0, E1, E2, E3] = termsAt(e, t, n, q);
  const a1 = 1.0 - fc, cw = 1.0 - w2, c0 = a1*cw, c1 = a1*w2, c2 = fc*cw, c3 = fc*w2;
  const kg = 1/(s*SQ2PI), r1 = s/tau1, r2 = s/tau2, q1 = r1*r1, q2 = r2*r2, t12 = tau1/tau2, d12 = (tau2 - tau1)/tau2;
  const [F, Dmu, Dls, Ddm, Dfc, Dl1, Dl2, Dw2] = D;
  for (let i = 0; i < n; i++){
    const ti = t[i], x0 = (ti - mu)/s, x2 = (ti - m2)/s;
    const g0 = kg*Math.exp(-0.5*x0*x0), g2 = kg*Math.exp(-0.5*x2*x2);
    const e0 = E0[i], e1 = E1[i], e2 = E2[i], e3 = E3[i];
    const u0 = (e0 - g0)/tau1, u1 = (e1 - g0)/tau2, u2 = (e2 - g2)/tau1, u3 = (e3 - g2)/tau2;
    const v0 = q1*(g0 - e0) + e0*(r1*x0 - 1), v1 = q2*(g0 - e1) + e1*(r2*x0 - 1);
    const v2 = q1*(g2 - e2) + e2*(r1*x2 - 1), v3 = q2*(g2 - e3) + e3*(r2*x2 - 1);
    const f1 = cw*e0 + w2*e1, f2 = cw*e2 + w2*e3, f = a1*f1 + fc*f2, dm = c2*u2 + c3*u3, du = c0*u0 + c1*u1 + dm, l2 = c1*v1 + c3*v3;
    F[i] = f; Dmu[i] = du; Dls[i] = (ti - mu)*du - f; Ddm[i] = s*dm; Dfc[i] = f2 - f1;
    Dl1[i] = c0*v0 + c2*v2 + t12*l2; Dl2[i] = d12*l2; Dw2[i] = a1*(e1 - e0) + fc*(e3 - e2);
  }
  return D;
}
// The peak of physical parameters {A, mu, sigma, dmu, fc, tau1, tau2, w2} on t.
export function peakShape(t, p){
  const tt = typeof t === 'number' ? [t] : t;
  const out = peakInto(new Float64Array(tt.length), tt, tt.length, p.A, p);
  return typeof t === 'number' ? out[0] : out;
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
   update reads no other column. */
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
      for (let q = p + 1; q < n; q++){
        const cq = q*n;
        let al = 0, be = 0, ga = 0;
        for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; }
        if (ga === 0 || Math.abs(ga) <= EPS*Math.sqrt(al*be)) continue;
        rotated = true;
        const zeta = (be - al)/(2*ga);
        const t = zeta >= 0 ? 1/(zeta + Math.sqrt(1 + zeta*zeta)) : -1/(-zeta + Math.sqrt(1 + zeta*zeta));
        const c = 1/Math.sqrt(1 + t*t), s = c*t;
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

/* ---------------------------------------------------------
   scipy.optimize.least_squares(method='trf', tr_solver='exact'): the trust-region
   reflective algorithm with bounds (trf_bounds), x_scale, the linear and soft_l1 losses,
   scipy's default tolerances. fun(x) → Float64Array(m) (a fresh array each call);
   jac(x) → Float64Array(m*n), row-major, fresh each call.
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
export function leastSquaresTrf(fun, jac, x0, lbIn, ubIn, { xScale = null, loss = 'linear', fScale = 1.0, maxNfev = null, ftol = 1e-8, xtol = 1e-8, gtol = 1e-8 } = {}){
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
  const grad = (J, f)=>{ const g = new Float64Array(n); for (let i = 0; i < m; i++){ const fi = f[i], o = i*n; for (let j = 0; j < n; j++) g[j] += J[o + j]*fi; } return g; };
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
  const Jaug = new Float64Array(M*n), fAug = new Float64Array(M), Jh = new Float64Array(m*n);
  const d = new Float64Array(n), diagH = new Float64Array(n), gH = new Float64Array(n);
  for (;;){
    [v, dv] = CL(x, g);
    gNorm = 0;
    for (let i = 0; i < n; i++) gNorm = Math.max(gNorm, Math.abs(g[i]*v[i]));
    if (gNorm < gtol) status = 1;
    if (status !== null || nfev === maxNfev) break;
    for (let i = 0; i < n; i++) if (dv[i] !== 0) v[i] *= scaleInv[i];
    for (let i = 0; i < n; i++){ d[i] = Math.sqrt(v[i])*scale[i]; diagH[i] = g[i]*dv[i]*scale[i]; gH[i] = d[i]*g[i]; }
    for (let i = 0; i < m; i++){ fAug[i] = f[i]; const o = i*n; for (let j = 0; j < n; j++){ const q = J[o + j]*d[j]; Jh[o + j] = q; Jaug[j*M + i] = q; } }
    for (let j = 0; j < n; j++){ fAug[m + j] = 0; for (let k = 0; k < n; k++) Jaug[j*M + m + k] = k === j ? Math.sqrt(diagH[j]) : 0; }
    const { s, V, ub: uf } = svdThin(Jaug, M, n, fAug);
    const theta = Math.max(0.995, 1 - gNorm);
    actualReduction = -1;
    let xNew = null, fNew = null, costNew = 0, stepNorm;
    while (actualReduction <= 0 && nfev < maxNfev){
      const [pH0, al] = solveLsqTrustRegion(n, m, uf, s, V, Delta, alpha);
      alpha = al;
      const p0 = new Float64Array(n);
      for (let i = 0; i < n; i++) p0[i] = d[i]*pH0[i];
      const [st, stH, predicted] = selectStep(x, Jh, m, n, diagH, gH, p0, pH0, d, Delta, lb, ub, theta);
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
      J = jac(x); njev++;
      if (lossF) lossF.scale(J, f, n);
      g = grad(J, f);
    }
    iteration++;
  }
  if (status === null) status = 0;
  return { x, cost, fun: fTrue, jac: J, m, n, grad: g, optimality: gNorm, nfev, njev, status, success: status > 0, iterations: iteration };
}

/* ---------------------------------------------------------
   One fit of a window (_fit): peaks (universal shape) + polynomial + sigmoid steps
--------------------------------------------------------- */
const fitDefaults = fit => ({ ...DEFAULT_METHOD.fit, ...(fit || {}),
  glitch: { ...DEFAULT_METHOD.fit.glitch, ...((fit || {}).glitch || {}) }, restart: { ...DEFAULT_METHOD.fit.restart, ...((fit || {}).restart || {}) },
  spikes: { ...DEFAULT_METHOD.fit.spikes, ...((fit || {}).spikes || {}) }, step: { ...DEFAULT_METHOD.fit.step, ...((fit || {}).step || {}) } });

/* The model of a window on the points tw (polynomial in tw − tc): returns { total, base,
   comp: [peak curves] }. p: the full parameter vector (peaks, then steps, then baseline);
   terms: each peak's EMG terms on tw (termsOf), kept from the last model worked out on them. */
function windowModel(p, tw, tc, npk, ng, nb, comp = true, terms = Array.from({ length: npk }, ()=> termsOf(tw.length))){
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
    const q = physical(p, NP*k), c = new Float64Array(N);
    peakInto(c, tw, N, q.A, q, terms[k]);
    if (k === 0) sum.set(c); else for (let i = 0; i < N; i++) sum[i] = sum[i] + c[i];
    if (comp) cs.push(c);
  }
  const total = new Float64Array(N);
  for (let i = 0; i < N; i++) total[i] = base[i] + sum[i];
  return { total, base, comp: cs };
}

/* A peak's columns of its window's Jacobian at p (the parameter vector: the peak's internal
   vector from c0, as its columns in J) on t (n points), into J (rows of nPar values), the
   residuals' scale noise: −∂(A·shape)/∂q/noise, the shape's derivatives analytic (peakGrad, v626:
   to v625 forward differences, as v2.1's). Its EMG terms in e, those the residuals were last
   worked out with taken as they are (the solver asks for the Jacobian where it last asked for
   them); D the derivatives' arrays (8 of n). */
function peakJacobian(J, nPar, p, c0, noise, t, n, e, D){
  peakGrad(D, t, n, physical(p, c0), e);
  for (let j = 0; j < NP; j++){ const d = D[j], a = j ? -p[c0] : -1; for (let r = 0; r < n; r++) J[r*nPar + c0 + j] = a*d[r]/noise; }
}

/* _fit's least-squares problem: t, y the chromatogram (finite points), win a window of the
   method, fit its settings (fitDefaults'), excluded [[a, b]] zones left out, pStart a start vector
   (null: the generic one). Returns the points fitted (tw, yw: the window's, its spikes and the
   zones left out; tc their mean time, noise their noise, spikeT the spikes' times), the parameter
   vector's layout (npk peaks, ng steps, nb baseline coefficients: nPar; m residuals), its start
   x0 within [lo, hi], its scale sc, and the residuals and their Jacobian as functions of it,
   which share each peak's EMG terms (the Jacobian taken where the residuals were last worked
   out). */
export function windowProblem(t, y, win, fit, excluded = [], pStart = null){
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
    lo.push(-Infinity, tmax - fit.shiftAllowance, ...LIM_LO);
    hi.push(Infinity, tmax + fit.shiftAllowance, ...LIM_HI);
  }
  for (const sg of stepsC){
    p0.push(0.0, 0.5*(sg.from + sg.to), Math.log(fit.step.width));
    lo.push(-Infinity, sg.from, Math.log(fit.step.widthMin)); hi.push(Infinity, sg.to, Math.log(fit.step.widthMax));
  }
  p0.push(base0); for (let k = 1; k < nb; k++) p0.push(0.0);
  for (let k = 0; k < nb; k++){ lo.push(-Infinity); hi.push(Infinity); }
  if (pStart) p0 = Array.from(pStart);
  const nPar = p0.length;
  lo = Float64Array.from(lo); hi = Float64Array.from(hi);
  const x0 = new Float64Array(nPar);
  for (let i = 0; i < nPar; i++) x0[i] = Math.min(Math.max(p0[i], lo[i] + 1e-9), hi[i] - 1e-9);
  const iG = NP*npk, iB = iG + 3*ng, w = fit.priorWeight;
  const stepPriors = stepsC.map((sg, k)=> sg.prior ? { k, ...sg.prior } : null).filter(Boolean);
  const nPrior = npk*NPR + 3*stepPriors.length, m = N + nPrior;
  const logW0 = Math.log(fit.step.width), wSd = fit.step.widthLogSd;

  // each peak's EMG terms where the residuals were last worked out, for the Jacobian there, and its derivatives' arrays (peakJacobian)
  const terms = Array.from({ length: npk }, ()=> termsOf(N)), grad = Array.from({ length: NP }, ()=> new Float64Array(N));
  const residuals = p =>{
    const { total } = windowModel(p, tw, tc, npk, ng, nb, false, terms);
    const r = new Float64Array(m);
    for (let i = 0; i < N; i++) r[i] = (yw[i] - total[i])/noise;
    let o = N;
    for (let k = 0; k < npk; k++) for (let i = 0; i < NPR; i++) r[o++] = w*((p[NP*k + 2 + i] - PRIOR_MEAN[i])/PRIOR_SD[i]);
    for (const sp of stepPriors){
      const h = p[iG + 3*sp.k], t0 = p[iG + 3*sp.k + 1], ll = p[iG + 3*sp.k + 2];
      r[o++] = w*((h - sp.h)/sp.hSd); r[o++] = w*((t0 - sp.t0)/sp.t0Sd); r[o++] = w*((ll - logW0)/wSd);
    }
    return r;
  };
  const jacobian = p =>{
    const J = new Float64Array(m*nPar);
    for (let k = 0; k < npk; k++){
      peakJacobian(J, nPar, p, NP*k, noise, tw, N, terms[k], grad);
      for (let i = 0; i < NPR; i++) J[(N + k*NPR + i)*nPar + NP*k + 2 + i] = w/PRIOR_SD[i];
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
    return J;
  };
  const sc = new Float64Array(nPar);
  const SC = [Math.max(Math.abs(x0[0]), 10*noise), 0.1, 0.3, 0.3, 0.1, 0.3, 0.5, 0.03];
  for (let k = 0; k < npk; k++) for (let i = 0; i < NP; i++) sc[NP*k + i] = SC[i];
  for (let k = 0; k < ng; k++){ sc[iG + 3*k] = 5*noise; sc[iG + 3*k + 1] = 0.3; sc[iG + 3*k + 2] = 0.3; }
  sc[iB] = 10*noise; for (let k = 1; k < nb; k++) sc[iB + k] = noise/10;
  return { tw, yw, tc, noise, spikeT, npk, ng, nb, nPar, m, x0, lo, hi, sc, residuals, jacobian };
}

/* _fit: t, y the chromatogram (finite points), win a window of the method; opts:
   { loss: 'linear' | 'soft_l1', excluded: [[a, b]], p0: a start vector }.
   Returns the fit with its points, its model and residuals (fitPeaks reads them;
   integrateChromatogram keeps a compact copy). */
function fitOnce(t, y, win, fitIn, { loss = 'linear', excluded = [], p0 = null } = {}){
  const fit = fitDefaults(fitIn), robust = loss !== 'linear', peaks = win.peaks, stepsC = win.steps || [];
  const { tw, yw, tc, noise, spikeT, npk, ng, nb, nPar, m, x0, lo, hi, sc, residuals, jacobian } = windowProblem(t, y, win, fit, excluded, p0);
  const N = tw.length, iG = NP*npk;
  const sol = leastSquaresTrf(residuals, jacobian, x0, lo, hi, { xScale: sc, maxNfev: robust ? fit.maxNfevRobust : fit.maxNfev,
    loss: robust ? loss : 'linear', fScale: robust ? fit.robustFScale : 1.0 });
  const p = sol.x;
  const { total, base } = windowModel(p, tw, tc, npk, ng, nb, false);
  const res = new Float64Array(N), res2 = new Float64Array(N);
  for (let i = 0; i < N; i++){ res[i] = yw[i] - total[i]; res2[i] = res[i]**2; }
  const mse = npMean(res2);
  let sd = new Array(npk).fill(NaN);
  if (!robust){
    try {
      const Jf = sol.jac, G = new Float64Array(nPar*nPar);
      for (let i = 0; i < m; i++){ const o = i*nPar; for (let a = 0; a < nPar; a++){ const va = Jf[o + a]; if (va === 0) continue; for (let b = 0; b < nPar; b++) G[a*nPar + b] += va*Jf[o + b]; } }
      const dg = pinvDiagSym(G, nPar);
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

/* fit_picchi: the two passes. 1) robust fit (soft-L1), used only to find narrow glitches:
   groups of residuals > 25 × noise and > 25 % of the local signal, at most 1.4 s wide and
   larger than half the peaks' signal within 1 s; 2) ordinary least squares without them
   (± 0.6 s), from the robust solution. Restarted from the generic start when chi²_r > 4 or
   a step is more than 3 sd from its prior, the lower cost kept. */
function fitPeaks(t, y, win, fitIn){
  const fit = fitDefaults(fitIn);
  if (!fit.maskGlitches){ const r = fitOnce(t, y, win, fit); r.excluded = []; r.nfevTotal = r.nfev; r.restarted = false; r.restartWon = false; return r; }
  const r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss });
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
  let r = fitOnce(t, y, win, fit, { excluded, p0: r0.p });
  let nfevTotal = r0.nfev + r.nfev, restarted = false, restartWon = false;
  const far = (win.steps || []).some((sg, k)=> sg.prior && Math.abs(r.steps[k].h - sg.prior.h) > fit.restart.stepSds*sg.prior.hSd);
  if (r.chi2r > fit.restart.chi2r || far){
    restarted = true;
    const r2 = fitOnce(t, y, win, fit, { excluded });
    nfevTotal += r2.nfev;
    if (r2.cost < r.cost){ r = r2; restartWon = true; }
  }
  r.excluded = excluded; r.nfevTotal = nfevTotal; r.restarted = restarted; r.restartWon = restartWon;
  return r;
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
// The apex of a peak's unit-area shape: the argmax on a grid of `grid` s over [t0, t1).
function apexTime(par, t0, t1, grid){
  const tf = npArange(t0, t1, grid);
  if (!tf.length) return NaN;
  const v = new Float64Array(tf.length);
  peakInto(v, tf, tf.length, 1.0, par);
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
   of y from a start (less its mean), fitted again as the chromatogram was. */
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
      try { return fitPeaks(tw, yn, win, fit).areas[k]; } catch(e){ return NaN; }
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
    peaks.push({ name: pk.name, gas: pk.gas, area: r.areas[q], sd: r.sd[q], tApex: apexTime(r.params[q], t0, t1, fit.apexGrid), params: r.params[q] });
    q++;
  });
  p.push(...r.p.slice(NP*q));
  return { key: win.key, p, noise: r.noise, chi2r: r.chi2r, rms: r.rms, cost: r.cost, nfev: r.nfev, nfevTotal: r.nfevTotal, ok: r.ok,
    spikes: r.spikes, excluded: r.excluded, restarted: r.restarted, restartWon: r.restartWon, tc: r.tc, peaks, steps: r.steps, ...(held.length ? { held } : {}) };
}
/* A window fitted again (as the chromatogram was: fitPeaks) with each set of its gases `gs`
   taken out, their areas held at 0 (r: its free fit): by the gases' keys, a space between. */
function heldFits(t, y, win, fit, r, gs){
  const out = {};
  for (let m = 1; m < 1 << gs.length; m++){
    const held = gs.filter((_, i)=> m & (1 << i));
    try { out[held.join(' ')] = windowEntry(win, fit, fitPeaks(t, y, { ...win, peaks: win.peaks.filter(pk=> !held.includes(pk.gas)) }, fit), held, r.p); }
    catch(e){ /* none: the free fit shown */ }
  }
  return out;
}
export function integrateChromatogram(tIn, yIn, method = DEFAULT_METHOD, plan = null){
  const { t, y } = finitePoints(tIn, yIn);
  const fit = fitDefaults(method.fit);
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

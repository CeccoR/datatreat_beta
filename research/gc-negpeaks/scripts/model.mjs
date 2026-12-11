/* The engine's model used two ways: to draw synthetic chromatograms of known areas, and to
   estimate a weak peak's area with its shape and position held (the linear estimator). */
import { peakShape, physical, step, windowCurves, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { fin, rng } from './lib.mjs';

/* Reference shapes: the engine's internal vector after A and mu (ls, dm, fc, lr1, lr2, w2),
   medians over the strong peaks of the real runs of the first study (quoted results). */
export const REF = {
  H2: { mu: 286.74, q: [-0.4694, 1.1786, 0.2634, -0.0802, 1.4554, 0.1092] },
  O2: { mu: 301.79, q: [-0.6817, 0, 0.0005, -0.1874, 1.1473, 0.0646] },
  S310: { mu: 309.83, q: [-1.149, 0, 0, -0.491, 1.466, 0.058] },
};
export const DELTA = 14.96;                       // mu(O2) − mu(H2), s (real runs, median)
export const STEP = { h: -11.7, t0: 305.4, w: 0.61 };
export const T = Array.from({ length: (332 - 262)*5 + 1 }, (_, i)=> +(262 + i*0.2).toFixed(1));
export const PEAKS = ['H2', 'O2', 'S310'];
const NP = 8, IB = NP*3 + 3;                      // the baseline's coefficients in p (3 peaks, 1 step)

export const shapeOf = (A, mu, q)=> physical([A, mu, ...q]);
export const curve = (t, A, mu, q)=> peakShape(t, shapeOf(A, mu, q));

// A run's own shapes: the reference perturbed (synthetic runs differ as real files do).
export function runTruth(seed){
  const r = rng(seed), clamp = (v, a, b)=> Math.min(b, Math.max(a, v));
  const pert = (q, big)=> [q[0] + 0.08*r.n(), big ? q[1] + 0.15*r.n() : q[1], clamp(q[2] + (big ? 0.05 : 0.01)*r.n(), 0, 0.9), q[3] + 0.15*r.n(), q[4] + 0.15*r.n(), clamp(q[5] + 0.02*r.n(), 0, 0.5)];
  return { H2: pert(REF.H2.q, true), O2: pert(REF.O2.q, false), S310: REF.S310.q, mu: 286.5 + 0.5*r.u() };
}

/* One synthetic chromatogram on T. spec: { h2, o2, s310, stepH, muH2, dMuO2, truth (runTruth),
   base: Float64Array on T (real noise) | null, white: sigma, seed }. */
export function draw(spec){
  const tr = spec.truth, muH = spec.muH2, muO = muH + DELTA + (spec.dMuO2 || 0);
  const P = [curve(T, spec.h2, muH, tr.H2), curve(T, spec.o2, muO, tr.O2), curve(T, spec.s310 ?? 17.5, REF.S310.mu, tr.S310)];
  const z = spec.white != null ? rng(spec.seed) : null, h = spec.stepH ?? STEP.h;
  return T.map((t, i)=> (spec.base ? spec.base[i] : -4500 + 0.006*(t - 297)) + step(t, h, STEP.t0, STEP.w) + P[0][i] + P[1][i] + P[2][i] + (z ? spec.white*z.n() : 0));
}

/* Round 3's synthetic window in run file fi's chromatogram j (r3-transplant.mjs): its run's
   shapes, then its own drift, S310, step and O2's offset (seeded by the chromatogram). */
export function transplantSpec(fi, j){
  const truth = runTruth(1000 + fi), r = rng(7919*(1000*fi + j + 1));
  return { truth, muH2: truth.mu + 0.1*r.n(), s310: 8 + 22*r.u(), stepH: -11.7 + 2.5*r.n(), dMuO2: 0.07*r.n() };
}
/* The whole chromatogram j of pair p with that window, H2 at area L, on the noise `seg`, put in
   at 262–332 s, and 340–420 s (where `seg` comes from) blanked: → { y, yw (the window on T) }. */
export function transplanted(p, j, spec, seg, L){
  const { t: t0, cols } = p.d, dt = t0[1] - t0[0], iw = Math.round((T[0] - t0[0])/dt);
  const yw = draw({ h2: L, o2: 200, s310: spec.s310, stepH: spec.stepH, muH2: spec.muH2, dMuO2: spec.dMuO2, truth: spec.truth, base: seg });
  const y = Array.from(cols[j]);
  for (let i = 0; i < T.length; i++) y[iw + i] = yw[i];
  for (let i = 0; i < y.length; i++) if (t0[i] >= 340 && t0[i] <= 420) y[i] = NaN;
  return { y, yw };
}

/* Real noise: stretches of the runs' chromatograms with no peak (346–416 and 406–476 s), moved
   under the window, kept where a 1 s moving average stays within maxDev of the stretch's line.
   scale > 1 multiplies the noise about that line. */
export function stretches(pairs, { starts = [346, 406], maxDev = 10 } = {}){
  const out = [];
  pairs.forEach((p, fi)=>{
    if (p.cal || p.d.error) return;
    const t = p.d.t, dt = t[1] - t[0], n = T.length;
    p.d.cols.forEach((y, j)=>{
      for (const S of starts){
        const i0 = Math.round((S - t[0])/dt);
        if (i0 + n > y.length) continue;
        const seg = Float64Array.from({ length: n }, (_, i)=> y[i0 + i]);
        if (!seg.every(fin)) continue;
        const { a, b } = line(seg);
        let dev = 0;
        for (let i = 2; i < n - 2; i++){ let m = 0; for (let k = -2; k <= 2; k++) m += seg[i + k] - (a + b*(i + k)); dev = Math.max(dev, Math.abs(m/5)); }
        if (dev <= maxDev) out.push({ fi, j, S, seg });
      }
    });
  });
  return out;
}
function line(seg){
  const n = seg.length; let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++){ sx += i; sy += seg[i]; sxx += i*i; sxy += i*seg[i]; }
  const b = (n*sxy - sx*sy)/(n*sxx - sx*sx);
  return { a: (sy - b*sx)/n, b };
}
export function scaled(seg, k){
  if (k === 1) return seg;
  const { a, b } = line(seg);
  return seg.map((v, i)=> a + b*i + k*(v - a - b*i));
}

// Least squares by the normal equations (k ≤ 4 columns): coefficients and (XᵀX)⁻¹.
function lsq(X, y){
  const k = X.length, n = y.length, G = Array.from({ length: k }, ()=> new Float64Array(2*k)), b = new Float64Array(k);
  for (let i = 0; i < k; i++){
    for (let j = 0; j <= i; j++){ let s = 0; for (let r = 0; r < n; r++) s += X[i][r]*X[j][r]; G[i][j] = G[j][i] = s; }
    let s = 0; for (let r = 0; r < n; r++) s += X[i][r]*y[r]; b[i] = s; G[i][k + i] = 1;
  }
  for (let c = 0; c < k; c++){
    const d = G[c][c];
    for (let j = 0; j < 2*k; j++) G[c][j] /= d;
    for (let r = 0; r < k; r++) if (r !== c){ const m = G[r][c]; for (let j = 0; j < 2*k; j++) G[r][j] -= m*G[c][j]; }
  }
  const inv = G.map(row=> row.slice(k));
  return { coef: inv.map(row=> row.reduce((s, v, j)=> s + v*b[j], 0)), inv };
}

/* The linear estimator: the engine's free fit `w` (a window of integrateChromatogram) kept
   for everything but peak `gas`, whose shape (internal q) and position mu are held; its area
   and a straight baseline fitted again by linear least squares on the points the fit used.
   → { A, sdWhite (the engine's noise, white), sdAcf (the residuals' autocovariance to lag
   `lags`, as the noise is coloured), n }. A is linear in the data: non-negative least
   squares on it is max(0, A). */
export function linear(t, y, w, gas, q, mu, { lags = 3 } = {}){
  const c = windowCurves(t, y, DEFAULT_METHOD, w);
  if (!c) return { A: NaN, sdWhite: NaN, sdAcf: NaN, n: 0 };
  const n = c.t.length, tc = w.tc, p = w.p;
  const r = new Float64Array(n);
  for (let i = 0; i < n; i++){
    const poly = p[IB] + p[IB + 1]*(c.t[i] - tc);
    r[i] = c.y[i] - (c.model[i] - c.peaks[gas][i] - poly);
  }
  const s = curve(c.t, 1, mu, q);
  const X = [s, new Float64Array(n).fill(1), Float64Array.from(c.t, v=> v - tc)];
  const { coef, inv } = lsq(X, r);
  const e = r.map((v, i)=> v - coef[0]*X[0][i] - coef[1] - coef[2]*X[2][i]);
  const wA = Float64Array.from({ length: n }, (_, i)=> inv[0][0]*X[0][i] + inv[0][1]*X[1][i] + inv[0][2]*X[2][i]);
  let v = 0;
  for (let L = 0; L <= lags; L++){
    let g = 0, ww = 0;
    for (let i = 0; i + L < n; i++){ g += e[i]*e[i + L]; ww += wA[i]*wA[i + L]; }
    v += (L ? 2 : 1)*(g/n)*ww;
  }
  return { A: coef[0], sdWhite: w.noise*Math.sqrt(inv[0][0]), sdAcf: Math.sqrt(Math.max(v, 0)), n };
}

/* A run's shape for a gas, from its strong peaks (free-fit area ≥ minArea, χ²ᵣ ≤ maxChi): the
   medians of the internal vector and of mu, and of mu(O2) − mu(H2) where both are strong. */
export function runShape(fits, gas, { minArea = 300, maxChi = 4, min = 3 } = {}){
  const k = PEAKS.indexOf(gas);
  const S = fits.filter(w=> w && w.p && w.peaks[k].area >= minArea && w.chi2r <= maxChi);
  if (S.length < min) return null;
  const medOf = a =>{ const s = a.slice().sort((x, y)=> x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h])/2; };
  const both = fits.filter(w=> w && w.p && w.peaks[0].area >= minArea && w.peaks[1].area >= 45 && w.chi2r <= maxChi);
  return { q: [0, 1, 2, 3, 4, 5].map(i=> medOf(S.map(w=> w.p[NP*k + 2 + i]))), mu: medOf(S.map(w=> w.p[NP*k + 1])),
    delta: both.length >= min ? medOf(both.map(w=> w.p[NP + 1] - w.p[1])) : DELTA, n: S.length };
}
// Where a weak peak is held: H2 from its own O2 (mu(O2) − delta) when O2 is clear, O2 from a
// clear H2; else the run's median (or the reference).
export function heldMu(w, gas, sh){
  const muH = w.p[1], muO = w.p[NP + 1], aH = w.peaks[0].area, aO = w.peaks[1].area;
  if (gas === 'H2') return aO >= 45 ? muO - sh.delta : sh.mu;
  return aH >= 300 ? muH + sh.delta : sh.mu;
}


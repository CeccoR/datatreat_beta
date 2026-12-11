/* Round 3: a fitted window's background (everything but one gas's peak) at any times, the
   noise areas of a chromatogram (its own clean noise put under the window, fitted again by
   the same procedure), and the scan estimators (the gas's peak of a given shape, its position
   scanned, its area and a straight baseline by linear least squares). */
import { physical, peakShape, step, integrateChromatogram, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { cleanStretches, noiseWindows, arWindows } from './r3-clean.mjs';

const NP = 8;
// The window model's parts at times T from a window's parameters p (3 peaks, 1 step, a line).
export function parts(T, p, tc){
  const peaks = [0, 1, 2].map(k=> peakShape(T, physical(p, NP*k)));
  const iG = NP*3, h = p[iG], t0 = p[iG + 1], w = Math.exp(p[iG + 2]), iB = iG + 3;
  const base = T.map(t=> p[iB] + p[iB + 1]*(t - tc) + step(t, h, t0, w));
  return { peaks, base };
}
// The background of gas k (0 H2, 1 O2): the fitted model less that gas's peak.
export const background = (T, p, tc, k)=>{ const { peaks, base } = parts(T, p, tc); return base.map((b, i)=> b + peaks.reduce((s, c, q)=> q === k ? s : s + c[i], 0)); };

// The chromatogram's finite points, and its clean stretches (r3-clean.mjs) in those indices.
export function cleanOf(t0, y0, opts){
  const idx = []; for (let i = 0; i < t0.length; i++) if (Number.isFinite(t0[i]) && Number.isFinite(y0[i])) idx.push(i);
  const t = idx.map(i=> t0[i]), y = idx.map(i=> y0[i]);
  return { t, y, ...cleanStretches(t, y, opts) };
}
/* K noise windows of `len` points, spread evenly over all the places a window fits in the
   clean stretches; where fewer than `min` fit, drawn from the stretches' AR model instead
   (r3-clean.mjs arWindows; `simulated` set on the array). */
export function placements(c, len, K, min = Math.min(K, 19)){
  const all = noiseWindows(c.y, c.stretches, len, 1);
  if (all.length < min){ const s = c.stretches.length ? arWindows(c.t, c.y, c.stretches, len, K) : []; s.simulated = true; return s; }
  if (all.length <= K) return all;
  return Array.from({ length: K }, (_, i)=> all[Math.round(i*(all.length - 1)/(K - 1))]);
}
/* The free fit's noise areas, brute force: the window's background (its own fit) plus each
   noise window, fitted again as the chromatogram was. → areas of gas k. */
export function freeNull(T, bg, wins, k, method = DEFAULT_METHOD){
  return wins.map(n=>{ const y = bg.map((b, i)=> b + n[i]); return integrateChromatogram(T, y, method).windows[0].peaks[k].area; });
}

/* The scan estimator on residuals r at times tw (the window's points): a peak of internal
   shape q, its mu scanned over muGrid, a straight baseline; the mu of least squares wins.
   Weights precomputed once per (tw, q, muGrid): scan(r) is then dot products only. */
export function scanner(tw, q, muGrid){
  const n = tw.length, tc = tw.reduce((s, v)=> s + v, 0)/n;
  const X1 = new Float64Array(n).fill(1), X2 = Float64Array.from(tw, v=> v - tc);
  const s11 = n, s12 = X2.reduce((s, v)=> s + v, 0), s22 = X2.reduce((s, v)=> s + v*v, 0);
  const cols = muGrid.map(mu=>{
    const s = peakShape(tw, physical([1, mu, ...q]));
    // the shape's part orthogonal to the baseline (1, t − tc): its area is then a projection
    const a0 = s.reduce((a, v)=> a + v, 0), a2 = s.reduce((a, v, i)=> a + v*X2[i], 0);
    const det = s11*s22 - s12*s12, c1 = (s22*a0 - s12*a2)/det, c2 = (s11*a2 - s12*a0)/det;
    const o = s.map((v, i)=> v - c1*X1[i] - c2*X2[i]), oo = o.reduce((a, v)=> a + v*v, 0);
    return { mu, o, oo };
  });
  return r =>{
    let best = null;
    for (const c of cols){
      let ro = 0; for (let i = 0; i < n; i++) ro += r[i]*c.o[i];
      const A = ro/c.oo, gain = ro*A;           // the fall of the sum of squares
      if (!best || gain > best.gain) best = { A, mu: c.mu, gain };
    }
    return best;
  };
}
export const grid = (a, b, h)=> Array.from({ length: Math.round((b - a)/h) + 1 }, (_, i)=> +(a + i*h).toFixed(4));
// The window's points (as the engine takes them: from ≤ t ≤ to) of a time grid T.
export const windowIdx = (T, win = DEFAULT_METHOD.windows[0])=> T.map((t, i)=> t >= win.from && t <= win.to ? i : -1).filter(i=> i >= 0);
// The q-quantile of noise areas as a threshold; with K = 19 and q = 0.95 the largest (the
// conformal rule: a noise area of the window itself exceeds it 1 time in 20).
export function threshold(nullAreas, q = 0.95){
  const s = nullAreas.filter(Number.isFinite).sort((a, b)=> a - b), K = s.length;
  if (!K) return NaN;
  const r = Math.ceil(q*(K + 1));
  return r > K ? s[K - 1] : s[r - 1];
}

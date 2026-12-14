/* Synthetic whole chromatograms (no user data), drawn as tests/gctcd-engine.test.mjs draws its own:
   0–600 s at 0.2 s, H₂ at 287 s and O₂ at 302 s (the engine's shape, each its own σ and tails),
   the system peak at 310 s, the baseline's step after O₂, peaks outside the window, a sloping
   baseline and the detector's noise (white noise of a seeded generator through the moving average
   1, 1.4, 1, 0.3): clean stretches long enough for the noise fits either side of the window. */
import { peakShape, step } from '../../../gc-tcd.js';

export const T = Array.from({ length: 3001 }, (_, i)=> i/5);
const OTHERS = [[400, 265], [3000, 334], [1500, 150]].map(([A, mu])=> peakShape(T, { A, mu, sigma: 0.5, dmu: 0.35, fc: 0.25, tau1: 0.7, tau2: 4, w2: 0.06 }));
function normal(seed){
  let s = seed >>> 0 || 1;
  const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
  return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
}
// a chromatogram: the gases' areas, the system peak's, the noise's sd before the moving average, the seed; σ of H₂ and O₂ (s)
export function chromatogram({ h2 = 0, o2 = 800, s310 = 300, noise = 1, seed = 1, sigma = [0.55, 0.42] }){
  const z = normal(seed), white = Array.from({ length: T.length + 3 }, z);
  const P = [[h2, 287.0, sigma[0], 0.6], [o2, 302.0, sigma[1], 0.45], [s310, 310.1, 0.2, 0.15]].map(([A, mu, s, t1])=> peakShape(T, { A, mu, sigma: s, dmu: 0.3, fc: 0.2, tau1: t1, tau2: 4*s, w2: 0.07 }));
  return T.map((t, i)=> -5000 + 0.3*(t - 300) + step(t, -12, 305.6, 0.8) + P[0][i] + P[1][i] + P[2][i] + OTHERS.reduce((q, p)=> q + p[i], 0)
    + noise*[1, 1.4, 1, 0.3].reduce((q, b, l)=> q + b*white[i + 3 - l], 0));
}
// a series: weak, strong and absent gases, the largest standards' size, two widths
export const SERIES = [[0, 800], [40, 800], [300, 0], [3000, 800], [0, 0], [30000, 90000], [150, 200], [1000, 3000], [8000, 100], [0, 20000]]
  .map(([h2, o2], k)=> chromatogram({ h2, o2, seed: 11 + k, sigma: k % 2 ? [0.62, 0.48] : [0.55, 0.42] }));

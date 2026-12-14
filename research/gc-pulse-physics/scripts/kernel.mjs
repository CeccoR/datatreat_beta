/* The parametric transfer (README §2.4): the second stack's points as the first one's recovered pulse (lib.mjs
   transfer: a free histogram ⊗ the Gaussian 0.25 s) convolved with a kernel of a few parameters, the elements under
   test:
     K = δ(t − μ) ⊗ G(Δσ²) ⊗ [(1/r)·δ + (1 − 1/r)·Exp(τB)] ⊗ [(1 − w)·δ + w·Exp(c)]
   - the bracket in r: an exponential element stretched from τA = τB/r to τB (Exp(τB) = Exp(τA) ⊗ it, the partial
     fractions of (1 + τA·s)/(1 + τB·s)). Its weight 1 − 1/r is the stretch itself, so the kernel's shape says by how
     much the element stretched as well as how long it is: ×1.5 if its time goes with the inlet's flow (A → B: 42 → 28
     mL/min), ×19/14 if with the cell's (the column's 14 mL/min + 5 of makeup in A, + 0 in B);
   - a Gaussian added: Δσ², negative where B's is narrower (down to −0.03 s²: the rest of A's 0.25 s is in T, below);
   - a slow fraction added: w, c (c ≥ 1.5 s, the slow tails' range, apart from the washouts' ≤ 1.2 s; w < 0 where
     B's is lighter).
   χ² from qNormal's equations with q = pA ⊗ the kernel's bins (mixBins), the kernel's area free (scaled out). */
import { qNormal, mixBins, conv, normal, smooth, edges } from './lib.mjs';

const H = 0.1, SA = 0.25, ST = 0.15;   // the bins (s); the Gaussian A's pulse is recovered with; the part of it kept in T
export const R_INLET = 1.5, R_CELL = 19/14;
const BOUNDS = { mu: [-1.5, 2], ds2: [-0.03, 0.6], r: [1, 3], tB: [0.02, 1.2], w: [-0.3, 0.5], c: [1.5, 8] };
// the kernel's support by gas (s from A's alignment): long enough for the slow fraction's tail
const SUPPORT = { h2: [-1.5, 8], o2: [-1.5, 7], s310: [-1.5, 4] };
// mixBins' terms of the r and w brackets: Exp(τB) ⊗ Exp(c) = (τB·Exp(τB) − c·Exp(c))/(τB − c)
function terms({ r, tB, w, c }){
  const a = 1/r;
  return [[a*(1 - w), 0], [(1 - a)*(1 - w) + (1 - a)*w*tB/(tB - c), tB], [a*w - (1 - a)*w*c/(tB - c), c]];
}
// A's recovered pulse from items whose alignment is set: the histogram ⊗ the Gaussian 0.25 s, λ by smooth()'s rule
export const pulseOf = (items, eA)=> smooth(normal(items, eA, { sigma: SA })).p;
// a pair's problem: A's pulse pA (on A's edges eA) and B's equations in q (on the kernel's edges for the gas)
export function problem(pA, eA, itemsB, gas){
  const eK = edges(...SUPPORT[gas]);
  return { pA, eK, N: qNormal(itemsB, eA[0] + eK[0], pA.length + eK.length - 2, ST, H) };
}
// χ² of the parameters θ (every name of BOUNDS) for the problem P, the kernel's area scaled out
function chi2(P, th){
  const s2 = th.ds2 + SA*SA - ST*ST - H*H/12;   // the kernel's Gaussian: T's ST and the kernel's bins (h²/12) are counted in Δσ²
  if (!(s2 > 0)) return Infinity;
  const q = conv(P.pA, mixBins(P.eK, th.mu, Math.sqrt(s2), terms(th))), { M, b, ss, K } = P.N;
  let bq = 0, qq = 0;
  for (let i = 0; i < K; i++){ if (!q[i]) continue; bq += b[i]*q[i]; let v = 0; for (let j = 0; j < K; j++) v += M[i*K + j]*q[j]; qq += q[i]*v; }
  return qq > 0 ? ss - bq*bq/qq : Infinity;
}
// Nelder and Mead's simplex on f from x0 with initial steps dx: { x, f }
function simplex(f, x0, dx, iters = 800){
  const n = x0.length, P = [x0, ...dx.map((d, i)=> x0.map((v, j)=> v + (i === j ? d : 0)))].map(x=> ({ x, f: f(x) }));
  const at = (c, x, t)=> c.map((v, j)=> v + t*(x[j] - v));
  for (let it = 0; it < iters; it++){
    P.sort((p, q)=> p.f - q.f);
    if (Math.abs(P[n].f - P[0].f) < 1e-7*(1 + Math.abs(P[0].f))) break;
    const c = Array.from({ length: n }, (_, j)=> P.slice(0, n).reduce((s, p)=> s + p.x[j], 0)/n), w = P[n];
    const xr = at(c, w.x, -1), fr = f(xr);
    if (fr < P[0].f){ const xe = at(c, w.x, -2), fe = f(xe); P[n] = fe < fr ? { x: xe, f: fe } : { x: xr, f: fr }; continue; }
    if (fr < P[n - 1].f){ P[n] = { x: xr, f: fr }; continue; }
    const xc = at(c, w.x, fr < w.f ? -0.5 : 0.5), fc = f(xc);
    if (fc < Math.min(fr, w.f)){ P[n] = { x: xc, f: fc }; continue; }
    for (let i = 1; i <= n; i++){ const x = at(P[0].x, P[i].x, 0.5); P[i] = { x, f: f(x) }; }
  }
  P.sort((p, q)=> p.f - q.f);
  return P[0];
}
const STEP = { mu: 0.05, ds2: 0.02, r: 0.15, tB: 0.1, w: 0.03, c: 0.5 };
/* The best θ with the names in `fixed` held: from each start (a partial θ over the free names; with none, the
   defaults) the simplex, restarted once from its own end; the best of them. → { th, chi2 } */
export function fit(P, fixed, starts){
  const base = { mu: 0.3, ds2: 0.01, r: R_INLET, tB: 0.5, w: 0.02, c: 2.5, ...fixed }, free = Object.keys(BOUNDS).filter(k=> !(k in fixed));
  const thOf = x =>{ const th = { ...base }; free.forEach((k, i)=>{ th[k] = x[i]; }); return th; };
  const f = x =>{ const th = thOf(x); return free.every(k=> th[k] >= BOUNDS[k][0] && th[k] <= BOUNDS[k][1]) ? chi2(P, th) : Infinity; };
  let best = null;
  for (const s of starts.length ? starts : [{}]){
    let r = simplex(f, free.map(k=> k in s ? s[k] : base[k]), free.map(k=> STEP[k]));
    r = simplex(f, r.x, free.map(k=> STEP[k]/4));
    if (!best || r.f < best.f) best = r;
  }
  return { th: thOf(best.x), chi2: best.f };
}

/* The pulse recovered from the data without assuming its shape (README §2): each peak isolated from a
   free fit (the window's points less its baseline, its step and the other peaks: that fit's own model),
   normalised by the fitted area, aligned on the fitted component's apex, and the chromatograms of a
   stack fitted together by a non-negative histogram (bins of h seconds) ⊗ a kernel: a Gaussian σ, and
   optionally an exponential τ and a rectangle T (the upstream elements under test), each bin's response
   in closed form. Each chromatogram keeps its own constant offset (eliminated: its points and columns
   centred). The histogram is found by non-negative least squares (Lawson and Hanson) with a penalty λ on
   its second differences. Results of the user's data stay in OUT; only aggregates are printed. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { erfc, erfcx } from '../../../gc-tcd.js';
import { load, flat, finitePoints } from '../../gc-fragile/scripts/lib.mjs';
import { engine } from './engine.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';

const SQ2 = Math.SQRT2, SQ2PI = Math.sqrt(2*Math.PI);
const GAS = { h2: 0, o2: 1, s310: 2 }, SPLIT = name => /^(2026\.03|HG)/.test(name) ? 2 : 1;
export const seriesOf = name => SERIES.findIndex(([, t])=> t(name));
// V/F (s) of a file's method: the 0.25 mL loop over 14 mL/min × (1 + the split ratio)
export const vfOf = name => 60*0.25/(14*(1 + SPLIT(name)));

const Phi = x => 0.5*erfc(-x/SQ2);
/* The kernel's step response K1 (its CDF) and ramp response K2 (∫K1) at x: the Gaussian σ, ⊗ Exp(τ) when
   τ > 0. The EMG's density f = exp(−x²/2σ²)·erfcx((σ/τ − x/σ)/√2)/(2τ), its CDF C = Φ(x/σ) − τf, and
   ∫C = σΨ₂(x/σ) − τC with Ψ₂(y) = yΦ(y) + φ(y) (gc-fragile pulse.md §1). */
function responses(sigma, tau){
  const K1 = x =>{
    const y = x/sigma;
    if (!(tau > 0)) return Phi(y);
    if (y < -40) return 0;
    const r = sigma/tau, z = (r - y)/SQ2, f = z >= 0 ? Math.exp(-0.5*y*y)*erfcx(z)/(2*tau) : Math.exp(0.5*r*r - y*r)*erfc(z)/(2*tau);
    return Phi(y) - tau*f;
  };
  const K2 = x =>{ const y = x/sigma, ps = y*Phi(y) + Math.exp(-0.5*y*y)/SQ2PI; return sigma*ps - (tau > 0 ? tau*K1(x) : 0); };
  return { K1, K2 };
}
/* The responses of the bins (edges e[0..K]) at the offsets u: a Float64Array of u.length × K, row-major.
   With T > 0 each bin is first convolved with a rectangle of width T: (K2(u − a) − K2(u − b) − K2(u − a − T)
   + K2(u − b − T))/(hT); else (K1(u − a) − K1(u − b))/h. */
export function design(u, e, { sigma, tau = 0, T = 0 }){
  const { K1, K2 } = responses(sigma, tau), K = e.length - 1, n = u.length, B = new Float64Array(n*K), h = e[1] - e[0];
  const v = new Float64Array(K + 1), w = new Float64Array(K + 1);
  for (let i = 0; i < n; i++){
    if (T > 0){ for (let j = 0; j <= K; j++){ v[j] = K2(u[i] - e[j]); w[j] = K2(u[i] - e[j] - T); } for (let k = 0; k < K; k++) B[i*K + k] = (v[k] - v[k + 1] - w[k] + w[k + 1])/(h*T); }
    else { for (let j = 0; j <= K; j++) v[j] = K1(u[i] - e[j]); for (let k = 0; k < K; k++) B[i*K + k] = (v[k] - v[k + 1])/h; }
  }
  return B;
}
/* The bin masses on edges e of G(σ) ⊗ Σ c_j·Exp(τ_j) shifted by μ (τ_j = 0: the Gaussian itself), from the kernel's
   step response (its CDF): a parametric kernel as a histogram on the transfer's bins (kernel.mjs) */
export function mixBins(e, mu, sigma, terms){
  const K = e.length - 1, p = new Float64Array(K);
  for (const [c, tau] of terms){
    const { K1 } = responses(sigma, tau);
    let prev = K1(e[0] - mu);
    for (let k = 0; k < K; k++){ const v = K1(e[k + 1] - mu); p[k] += c*(v - prev); prev = v; }
  }
  return p;
}
/* A stack's normal equations for a kernel: { M (K×K), b, ss, n (points) }; each item's offset eliminated
   by centring its rows, its weight (A/noise)². Items: { u, z (the isolated points over the fitted area), A,
   noise, and from refine(): d (its shift), a (its scale) }: the item's model a·Σ p_k B_k(u − d) + c. */
export function normal(items, e, kern){
  const K = e.length - 1, M = new Float64Array(K*K), b = new Float64Array(K);
  let ss = 0, n = 0;
  for (const it of items){
    const d = it.d || 0, a = it.a || 1, B = design(d ? it.u.map(v=> v - d) : it.u, e, kern), m = it.u.length, w = (a*it.A/it.noise)**2, cm = new Float64Array(K);
    let zm = 0;
    for (let i = 0; i < m; i++){ zm += it.z[i]; for (let k = 0; k < K; k++) cm[k] += B[i*K + k]; }
    zm /= m; for (let k = 0; k < K; k++) cm[k] /= m;
    for (let i = 0; i < m; i++){
      const zi = (it.z[i] - zm)/a, o = i*K;
      ss += w*zi*zi;
      for (let k = 0; k < K; k++){ const bk = B[o + k] - cm[k]; if (bk === 0) continue; b[k] += w*bk*zi; for (let l = k; l < K; l++) M[k*K + l] += w*bk*(B[o + l] - cm[l]); }
    }
    n += m;
  }
  for (let k = 0; k < K; k++) for (let l = 0; l < k; l++) M[k*K + l] = M[l*K + k];
  return { M, b, ss, n, K };
}
// the sum of normal equations (a joint fit: one histogram for several stacks, each with its own kernel)
const addNormal = list => list.reduce((s, q)=>{ for (let i = 0; i < s.M.length; i++) s.M[i] += q.M[i]; for (let i = 0; i < s.K; i++) s.b[i] += q.b[i]; s.ss += q.ss; s.n += q.n; return s; },
  { M: new Float64Array(list[0].M.length), b: new Float64Array(list[0].K), ss: 0, n: 0, K: list[0].K });
// x ← the solution of A x = r for the symmetric positive definite A (n×n), by Cholesky
function cholSolve(A, r, n){
  const L = Float64Array.from(A);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++){
    let s = L[i*n + j];
    for (let k = 0; k < j; k++) s -= L[i*n + k]*L[j*n + k];
    L[i*n + j] = i === j ? Math.sqrt(Math.max(s, 1e-300)) : s/L[j*n + j];
  }
  const x = Float64Array.from(r);
  for (let i = 0; i < n; i++){ for (let k = 0; k < i; k++) x[i] -= L[i*n + k]*x[k]; x[i] /= L[i*n + i]; }
  for (let i = n - 1; i >= 0; i--){ for (let k = i + 1; k < n; k++) x[i] -= L[k*n + i]*x[k]; x[i] /= L[i*n + i]; }
  return x;
}
/* min ½xᵀMx − bᵀx with x ≥ 0: Lawson and Hanson's active set on the normal equations, the variables
   scaled to a unit diagonal and a ridge of 1e−11 on it (adjacent bins far narrower than σ are nearly
   collinear); a variable that enters with a non-positive value is barred until the next one enters. */
function nnls(Min, bIn, K){
  const sc = Float64Array.from({ length: K }, (_, i)=> Min[i*K + i] > 0 ? 1/Math.sqrt(Min[i*K + i]) : 0);
  const M = Float64Array.from(Min, (v, q)=> v*sc[Math.floor(q/K)]*sc[q % K]), b = Float64Array.from(bIn, (v, i)=> v*sc[i]);
  for (let i = 0; i < K; i++) M[i*K + i] += 1e-11;
  const x = new Float64Array(K), P = new Uint8Array(K), barred = new Uint8Array(K);
  const sub = idx =>{ const n = idx.length, A = new Float64Array(n*n); idx.forEach((i, a)=> idx.forEach((j, c)=>{ A[a*n + c] = M[i*K + j]; })); return cholSolve(A, Float64Array.from(idx, i=> b[i]), n); };
  for (let outer = 0; outer < 10*K; outer++){
    let j = -1, wj = 1e-12;
    for (let i = 0; i < K; i++){
      if (P[i] || barred[i] || !sc[i]) continue;
      let w = b[i]; for (let l = 0; l < K; l++) w -= M[i*K + l]*x[l];
      if (w > wj){ wj = w; j = i; }
    }
    if (j < 0) break;
    P[j] = 1;
    for (let inner = 0; inner < 10*K; inner++){
      const idx = [...P.keys()].filter(i=> P[i]), z = sub(idx);
      if (z.every(v=> v > 0)){ idx.forEach((i, a)=>{ x[i] = z[a]; }); barred.fill(0); break; }
      if (x[j] === 0 && z[idx.indexOf(j)] <= 0){ P[j] = 0; barred[j] = 1; break; }
      let alpha = 1;
      idx.forEach((i, a)=>{ if (z[a] <= 0) alpha = Math.min(alpha, x[i]/(x[i] - z[a])); });
      idx.forEach((i, a)=>{ x[i] += alpha*(z[a] - x[i]); if (x[i] <= 1e-14){ x[i] = 0; P[i] = 0; } });
    }
  }
  return x.map((v, i)=> v*sc[i]);
}
/* Stacks fitted with one histogram (groups: [{ items, kern }], each group its own kernel), each item's shift
   d, scale a and offset c refitted in turn (alignment and area to a fraction of the noise): the
   histogram from the groups' summed normal equations (λ by smooth(), or the given lambda), normalised
   to area 1 (the scale into a); then for each item a Gauss–Newton step in d (the model's slope by
   central differences) with a and c solved linearly; iters rounds. Sets it.d, it.a; returns the last fit. */
export function refine(groups, e, { iters = 6, lambda = null, dchi = 11 } = {}){
  let r = null;
  for (let it = 0; it <= iters; it++){
    const N = addNormal(groups.map(g=> normal(g.items, e, g.kern)));
    r = lambda === null ? smooth(N, dchi) : { ...solve(N, lambda), lambda };
    const s = r.p.reduce((q, v)=> q + v, 0);
    if (it === iters || !(s > 0)) break;
    r.p = r.p.map(v=> v/s);
    for (const g of groups) for (const item of g.items){
      const d = item.d || 0, f = du => model(item.u.map(v=> v - d - du), e, g.kern, r.p), m0 = f(0), fp = f(1e-4), sl = f(-1e-4).map((v, i)=> (v - fp[i])/2e-4);
      // z ≈ a·m(u − d − Δ) + c ≈ a·m0 + c − aΔ·m′: least squares in (a, c, −aΔ), then (a, c) at the new shift
      const fitAt = (mm, dm)=>{
        const X = dm ? [mm, Float64Array.from(mm, ()=> 1), dm] : [mm, Float64Array.from(mm, ()=> 1)], q = X.length, G = new Float64Array(q*q), h = new Float64Array(q);
        for (let i = 0; i < mm.length; i++) for (let a = 0; a < q; a++){ h[a] += X[a][i]*item.z[i]; for (let c = 0; c < q; c++) G[a*q + c] += X[a][i]*X[c][i]; }
        return cholSolve(G, h, q);
      };
      const [a, , ad] = fitAt(m0, sl);
      item.d = d + Math.max(-0.05, Math.min(0.05, -ad/a));
      item.a = fitAt(f(item.d - d), null)[0];
    }
    // the stack's common shift belongs to the histogram: the items' mean shift taken off
    const all = groups.flatMap(g=> g.items), dm = all.reduce((q, x)=> q + x.d, 0)/all.length;
    for (const x of all) x.d -= dm;
  }
  return r;
}
/* A stack's normal equations in q (README §2.3–2.4): each item's points as a·Σ_m q_m·T_m(u − d) + c, T_m the triangle
   (a box of width h ⊗ a box of width h, both of unit area) ⊗ the Gaussian σ, starting at s0 + m·h, m = 0 … KQ − 1:
   T_m(u) = (K2(u − s) − 2K2(u − s − h) + K2(u − s − 2h))/h², s = s0 + m·h. Each item's offset eliminated by centring,
   its weight (a·A/noise)², as normal(). A histogram ⊗ a kernel, both on bins of h, is such a q (their discrete
   convolution): the transfer's kernel below and the parametric kernels (kernel.mjs) are linear maps into it. */
export function qNormal(items, s0, KQ, sigma, h){
  const { K2 } = responses(sigma, 0), M = new Float64Array(KQ*KQ), b = new Float64Array(KQ), g = new Float64Array(KQ + 2);
  let ss = 0, n = 0;
  for (const it of items){
    const d = it.d || 0, a = it.a || 1, m = it.u.length, w = (a*it.A/it.noise)**2, C = new Float64Array(m*KQ), cm = new Float64Array(KQ);
    for (let i = 0; i < m; i++){
      const u = it.u[i] - d;
      for (let q = 0; q < KQ + 2; q++) g[q] = K2(u - s0 - q*h);
      for (let q = 0; q < KQ; q++){ const v = (g[q] - 2*g[q + 1] + g[q + 2])/(h*h); C[i*KQ + q] = v; cm[q] += v; }
    }
    let zm = 0;
    for (let i = 0; i < m; i++) zm += it.z[i];
    zm /= m; for (let q = 0; q < KQ; q++) cm[q] /= m;
    for (let i = 0; i < m; i++){
      const zi = (it.z[i] - zm)/a, o = i*KQ;
      ss += w*zi*zi;
      for (let q = 0; q < KQ; q++){ const cq = C[o + q] - cm[q]; b[q] += w*cq*zi; for (let l = q; l < KQ; l++) M[q*KQ + l] += w*cq*(C[o + l] - cm[l]); }
    }
    n += m;
  }
  for (let q = 0; q < KQ; q++) for (let l = 0; l < q; l++) M[q*KQ + l] = M[l*KQ + q];
  return { M, b, ss, n, K: KQ };
}
// the discrete convolution of two histograms on bins of the same width: (p ⊗ k)_m = Σ p_i·k_(m − i)
export function conv(p, k){
  const q = new Float64Array(p.length + k.length - 1);
  for (let i = 0; i < p.length; i++) if (p[i]) for (let j = 0; j < k.length; j++) q[i + j] += p[i]*k[j];
  return q;
}
/* The transfer between two stacks (README §2.3): the second stack's points as the first one's recovered pulse
   (histogram pA on edges eA, ⊗ the Gaussian σ) convolved with a non-negative kernel, itself a histogram on edges eK
   (same bin width): q = pA ⊗ kernel, so the kernel's normal equations are qNormal's projected, M = PᵀN·P and
   b = Pᵀb_q with P_(i + j, j) = pA_i. → normal()'s layout. */
export function transferNormal(items, pA, eA, sigma, eK){
  const h = eA[1] - eA[0], KA = pA.length, KK = eK.length - 1, KQ = KA + KK - 1, N = qNormal(items, eA[0] + eK[0], KQ, sigma, h);
  const NP = new Float64Array(KQ*KK), M = new Float64Array(KK*KK), b = new Float64Array(KK);
  for (let q = 0; q < KQ; q++) for (let j = 0; j < KK; j++){ let v = 0; for (let i = 0; i < KA; i++) v += N.M[q*KQ + i + j]*pA[i]; NP[q*KK + j] = v; }
  for (let j = 0; j < KK; j++){
    for (let l = 0; l < KK; l++){ let v = 0; for (let i = 0; i < KA; i++) v += pA[i]*NP[(i + j)*KK + l]; M[j*KK + l] = v; }
    for (let i = 0; i < KA; i++) b[j] += pA[i]*N.b[i + j];
  }
  return { M, b, ss: N.ss, n: N.n, K: KK };
}
// a histogram's model at the offsets u: Σ p_k B_k(u)
function model(u, e, kern, p){
  const B = design(u, e, kern), K = p.length;
  return Float64Array.from(u, (_, i)=>{ let v = 0; for (let k = 0; k < K; k++) v += B[i*K + k]*p[k]; return v; });
}
// the fit of normal equations N with the penalty λ·Σ(second difference)²: { p, chi2 (the data's, without the penalty), n }
export function solve(N, lambda){
  const { K } = N, M = Float64Array.from(N.M);
  if (lambda > 0) for (let k = 1; k < K - 1; k++){ const r = [k - 1, k, k + 1], c = [1, -2, 1]; r.forEach((i, a)=> r.forEach((j, d)=>{ M[i*K + j] += lambda*c[a]*c[d]; })); }
  const p = nnls(M, N.b, K);
  let q = 0;
  for (let k = 0; k < K; k++){ let s = 0; for (let l = 0; l < K; l++) s += N.M[k*K + l]*p[l]; q += p[k]*(s - 2*N.b[k]); }
  return { p, chi2: N.ss + q, n: N.n };
}
/* λ by the rule: the largest of 10^(−2 … 6) whose fit's χ² exceeds the unpenalised one by at most dchi
   (11: four in the units of the detector's correlated noise, ×2.75; gc-fragile inflation.mjs) */
export function smooth(N, dchi = 11){
  const free = solve(N, 0);
  let best = { ...free, lambda: 0 };
  for (let e = -2; e <= 6; e += 0.5){ const r = solve(N, 10**e); if (r.chi2 - free.chi2 <= dchi) best = { ...r, lambda: 10**e }; else break; }
  return { ...best, chi2Free: free.chi2 };
}
// a histogram's moments on its bins' centres (edges e; p_k the bin's area): area, mean, the 2nd and 3rd cumulants
export function moments(p, e){
  const h = e[1] - e[0], c = Array.from(p, (_, k)=> 0.5*(e[k] + e[k + 1]));
  const A = p.reduce((s, v)=> s + v, 0), m = p.reduce((s, v, k)=> s + v*c[k], 0)/A;
  const k2 = p.reduce((s, v, k)=> s + v*(c[k] - m)**2, 0)/A + h*h/12, k3 = p.reduce((s, v, k)=> s + v*(c[k] - m)**3, 0)/A;
  return { A, m, k2, k3 };
}
// a histogram described: its apex, where it falls to 50, 10 and 5 % of the apex after it (from the apex), where it rises past 10 % before it (front)
export function describe(p, e){
  const h = e[1] - e[0], c = k => 0.5*(e[k] + e[k + 1]);
  let ia = 0; for (let k = 1; k < p.length; k++) if (p[k] > p[ia]) ia = k;
  const at = (q, dir)=>{ let k = ia; while (k + dir >= 0 && k + dir < p.length && p[k + dir] > q*p[ia]) k += dir; return c(k) + dir*h/2; };
  return { apex: c(ia), r50: at(0.5, 1) - c(ia), r10: at(0.1, 1) - c(ia), r05: at(0.05, 1) - c(ia), front: at(0.1, -1) };
}
/* The stacks of a free-fit run: each chromatogram's target peak (h2, o2, s310) isolated by that run's own model
   (the gc-starts engine of its spec), its offsets from the fitted component's apex within [lo, hi] s.
   select(x, w, k) chooses the chromatograms. → items { u, z, A, noise, file, j, apex }. */
async function isolate(OUT, tag, gas, select, lo, hi){
  const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), byName = Object.fromEntries(files.map(f=> [f.name, f.d]));
  const spec = tag.replace(/^f0$/, '').replace(/^f-/, '').split('+').filter(Boolean).join(',');
  const { E, method } = await engine(spec, path.join(OUT, 'engines')), fit = E.fitDefaults(method.fit), win = method.windows[0], k = GAS[gas], out = [];
  for (const x of flat(load(OUT, tag))){
    const w = x.w;
    if (!w || !w.p || !select(x, w, k)) continue;
    const { t, y } = finitePoints(byName[x.file], x.j), P = E.windowProblem(t, y, win, fit, w.excluded, w.p);
    const m = E.windowModelK(Float64Array.from(w.p), P.tw, P.tc, P.npk, P.ng, P.nb, true, undefined, P.kinds, P.triD), c = m.comp[k];
    let ia = 0; for (let i = 1; i < c.length; i++) if (c[i] > c[ia]) ia = i;
    if (ia === 0 || ia === c.length - 1) continue;
    const d = 0.5*(c[ia - 1] - c[ia + 1])/(c[ia - 1] - 2*c[ia] + c[ia + 1]), apex = P.tw[ia] + d*(P.tw[ia + 1] - P.tw[ia]), A = w.peaks[k].area, u = [], z = [];
    for (let i = 0; i < P.tw.length; i++){ const s = P.tw[i] - apex; if (s >= lo && s <= hi){ u.push(s); z.push((P.yw[i] - (m.total[i] - c[i]))/A); } }
    out.push({ u: Float64Array.from(u), z: Float64Array.from(z), A, noise: w.noise, file: x.file, j: x.j, apex });
  }
  return out;
}
/* The stacks (README §2): the target peak, the chromatograms (gas peaks ≥ 20 sd for H₂, ≥ 10 sd for O₂ and S310
   in that run's fit; the standards by area), the window of offsets kept and the histogram's support. */
const big = (s, f = ()=> true)=> (x, w, k)=> seriesOf(x.file) === s && w.peaks[k].area >= (k === 0 ? 20 : 10)*w.peaks[k].sd && f(x, w);
const ZONE = { h2: [[-6, 14], [-4, 13]], o2: [[-6, 12], [-4, 11]], s310: [[-3, 5], [-2, 4]] };
export const STACKS = Object.fromEntries([
  ['H2 A', 'h2', big(0)], ['H2 B', 'h2', big(1, (x, w)=> w.peaks[0].area < 3000)], ['H2 B large', 'h2', big(1, (x, w)=> w.peaks[0].area > 5000)],
  ['H2 std', 'h2', big(2, (x, w)=> w.peaks[0].area > 1e4)], ['O2 A', 'o2', big(0)], ['O2 B', 'o2', big(1)],
  ['O2 std small', 'o2', big(2, (x, w)=> w.peaks[1].area > 1000 && w.peaks[1].area < 6000)], ['O2 std large', 'o2', big(2, (x, w)=> w.peaks[1].area > 5e4)],
  ['S310 A', 's310', big(0)], ['S310 B', 's310', big(1)]].map(([label, gas, select])=> [label, { label, gas, select, win: ZONE[gas][0], sup: ZONE[gas][1] }]));
// a stack's items from a run (isolate()), aligned on each other by refine() with the Gaussian σ 0.3; → { items, e (the support's edges) }
export async function stackOf(OUT, tag, name){
  const S = STACKS[name], items = await isolate(OUT, tag, S.gas, S.select, ...S.win), e = edges(...S.sup);
  refine([{ items, kern: { sigma: 0.3 } }], e, { iters: 4 });
  return { items, e, gas: S.gas, vf: vfOf(items[0].file) };
}
export const edges = (a, b, h = 0.1)=> Float64Array.from({ length: Math.round((b - a)/h) + 1 }, (_, k)=> a + k*h);
export const fmt = (v, d = 3)=> !Number.isFinite(v) ? '—' : v.toFixed(d);
// a seeded uniform generator on (0, 1) (a linear congruential one: the scripts' draws reproducible)
export const lcg = seed =>{ let s = seed >>> 0 || 1; return ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; }; };
/* A two-stage bootstrap draw (the run-to-run spread with the chromatograms'): the groups (keyOf: a chromatogram's
   file) drawn with replacement, then within each drawn group its members with replacement */
export function resample(list, keyOf, rnd){
  const by = new Map();
  for (const x of list){ const k = keyOf(x); if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
  const groups = [...by.values()], out = [];
  for (let g = 0; g < groups.length; g++){ const G = groups[Math.floor(rnd()*groups.length)]; for (let i = 0; i < G.length; i++) out.push(G[Math.floor(rnd()*G.length)]); }
  return out;
}

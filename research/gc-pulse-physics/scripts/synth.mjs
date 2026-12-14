/* The free-form tools checked on synthetic stacks of known shape (no user data): stacks of 80 peaks sampled at
   0.2 s at random phases and offsets, the detector's correlated noise (white noise through the moving average
   1, 2, 2, 1: lag correlations 0.8, 0.4, 0.1), areas 200–3000 over a noise of 2.7 (the runs' range).
   - τ_max and σ_max (recover.mjs's rule) on G(σ) ⊗ ((1 − w2)Exp(τ1) + w2·Exp(τ2)): does a heavy second tail
     lengthen τ_max past τ1?
   - the transfer kernel (transfer.mjs's) between two stacks: an exponential stretched ×1.5 (its prediction
     +τ_B² − τ_A², +2(τ_B³ − τ_A³)), and a Gaussian added (+s², 0).
     node synth.mjs */
import { design, refine, normal, solve, transferNormal, smooth, moments, edges, fmt } from './lib.mjs';

const lcg = seed =>{ let s = seed >>> 0 || 1; return ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; }; };
const u01 = lcg(20261214), gauss = ()=> Math.sqrt(-2*Math.log(u01()))*Math.cos(2*Math.PI*u01());
const fine = edges(-4, 16, 0.02);
// a shape's histogram on fine bins (area 1): G(σ) is the design's kernel; here the tails' mixture, or Exp ⊗ Exp
const mixture = (t1, t2, w2)=> Float64Array.from({ length: fine.length - 1 }, (_, k)=>{ const a = fine[k], b = fine[k + 1], F = (x, t)=> x <= 0 ? 0 : 1 - Math.exp(-x/t); return (1 - w2)*(F(b, t1) - F(a, t1)) + w2*(F(b, t2) - F(a, t2)); });
function stack(hist, sigma, n = 80){
  return Array.from({ length: n }, ()=>{
    const A = 200 + 2800*u01(), noise = 2.7, d = 0.2*u01() - 0.1, u = Float64Array.from({ length: 101 }, (_, i)=> -6 + 0.2*i + d);
    const B = design(u, fine, { sigma }), K = hist.length, w = Array.from({ length: u.length + 3 }, gauss);
    const z = Float64Array.from(u, (_, i)=>{ let v = 0; for (let k = 0; k < K; k++) v += B[i*K + k]*hist[k]; return v + noise*(w[i] + 2*w[i + 1] + 2*w[i + 2] + w[i + 3])/(Math.sqrt(10)*A); });
    return { u, z, A, noise };
  });
}
const e = edges(-4, 13);
function scan(items){
  refine([{ items, kern: { sigma: 0.3 } }], e, { iters: 3 });
  const n = items.reduce((q, x)=> q + x.u.length, 0), chi = kern => solve(normal(items, e, kern), 1e-6).chi2, tol = 11*chi({ sigma: 0.2 })/n;
  const widest = (vals, kern)=>{ const c = vals.map(v=> chi(kern(v))), m = Math.min(...c); return Math.max(...vals.filter((_, i)=> c[i] - m <= tol)); };
  return { smax: widest(Array.from({ length: 13 }, (_, i)=> 0.2 + 0.05*i), s=> ({ sigma: s })), tmax: widest(Array.from({ length: 25 }, (_, i)=> 0.05*i), t=> ({ sigma: 0.2, tau: t })) };
}
console.log('| truth: σ, τ1, τ2, w2 | σ_max | τ_max |\n|---|---:|---:|');
for (const [s, t1, t2, w2] of [[0.5, 0.54, 3.2, 0], [0.5, 0.54, 3.2, 0.11], [0.45, 0.4, 2.0, 0.06], [0.6, 0.75, 3.2, 0.11]]){
  const r = scan(stack(mixture(t1, t2, w2), s));
  console.log(`| ${s}, ${t1}, ${t2}, ${w2} | ${fmt(r.smax, 2)} | ${fmt(r.tmax, 2)} |`);
}
console.log('\n| change | predicted var, κ₃ | kernel var, κ₃ |\n|---|---:|---:|');
for (const [label, hA, hB, sA, sB, pv, pk] of [
  ['Exp 0.357 → 0.536 (σ 0.45)', mixture(0.357, 3, 0), mixture(0.536, 3, 0), 0.45, 0.45, 0.536**2 - 0.357**2, 2*(0.536**3 - 0.357**3)],
  ['Gaussian 0.45 → 0.55 (Exp 0.4)', mixture(0.4, 3, 0), mixture(0.4, 3, 0), 0.45, 0.55, 0.55**2 - 0.45**2, 0]]){
  const A = stack(hA, sA), B = stack(hB, sB);
  refine([{ items: B, kern: { sigma: 0.3 } }], e, { iters: 3 });
  const rA = refine([{ items: A, kern: { sigma: 0.25 } }], e, { iters: 3 }), eK = edges(-1.5, 4), r = smooth(transferNormal(B, rA.p, e, 0.25, eK)), m = moments(r.p, eK);
  console.log(`| ${label} | ${fmt(pv)}, ${fmt(pk)} | ${fmt(m.k2 - 0.1*0.1/12)}, ${fmt(m.k3)} |`);
}

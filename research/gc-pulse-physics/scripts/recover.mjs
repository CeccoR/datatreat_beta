/* The pulse recovered without assuming its shape (README §2.1–2.2), stack by stack (lib.mjs STACKS, isolated
   from a free-fit run's own model):
   - σ_max: the widest Gaussian kernel the stack takes with a free non-negative histogram (χ² within 11 × χ²ᵣ
     of the best over σ 0.2 … 0.8 s): how much of the peak may be Gaussian;
   - τ_max: the longest exponential the stack takes as a factor (kernel: the Gaussian 0.2 s ⊗ Exp(τ), τ 0 … 1.2 s,
     the same rule): the slowest exponential decay the peak contains, in s and in units of the method's V/F;
   - the histogram with the kernel the Gaussian 0.2 s (the detector's own filter, chain.mjs), and again with
     Exp(V/F) (or Exp(τ_max) where shorter) taken out too: its cumulants, apex, the rise from 10 % to 90 %, the
     distances from the apex to 50, 10 and 5 % behind it, and its profile every 0.2 s from −2 s (% of its top).
     node recover.mjs OUT [--run=f-p2c+tolF6+rebound] [--stacks=H2 A,O2 B,…]
   Prints aggregates only. */
import { STACKS, stackOf, normal, solve, smooth, moments, describe, fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], RUN = arg('run', 'f-p2c+tolF6+rebound'), NAMES = arg('stacks', Object.keys(STACKS).join(',')).split(',');
console.log('| stack | n | χ²ᵣ | V/F (s) | σ_max (s) | τ_max (s; V/F) | kernel | var (s²) | κ₃ (s³) | 10 % → apex (s) | apex → 50 / 10 / 5 % (s) | 10 %: behind / in front | profile every 0.2 s from −2 s (% of the top) |');
console.log('|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---|');
for (const name of NAMES){
  const { items, e, gas, vf } = await stackOf(OUT, RUN, name), n = items.reduce((q, x)=> q + x.u.length, 0);
  const chi = kern => solve(normal(items, e, kern), 1e-6).chi2, c0 = chi({ sigma: 0.2 }), tol = 11*c0/n;
  const widest = (vals, kern)=>{ const c = vals.map(v=> chi(kern(v))), m = Math.min(...c); return Math.max(...vals.filter((_, i)=> c[i] - m <= tol)); };
  const smax = widest(Array.from({ length: 13 }, (_, i)=> 0.2 + 0.05*i), s=> ({ sigma: s }));
  const tmax = widest(Array.from({ length: 25 }, (_, i)=> 0.05*i), t=> ({ sigma: 0.2, tau: t }));
  const kerns = gas === 's310' ? [{ sigma: 0.2 }] : [{ sigma: 0.2 }, { sigma: 0.2, tau: Math.min(vf, tmax) }];
  kerns.forEach((kern, j)=>{
    const r = smooth(normal(items, e, kern), tol), m = moments(r.p, e), d = describe(r.p, e), top = Math.max(...r.p), i0 = Math.round((-2 - e[0])/0.1);
    const prof = Array.from({ length: gas === 's310' ? 26 : 46 }, (_, i)=> Math.round(100*r.p[i0 + 2*i]/top)).join(' ');
    console.log(`| ${j ? '' : name} | ${j ? '' : items.length} | ${j ? '' : fmt(c0/n, 2)} | ${j ? '' : fmt(vf)} | ${j ? '' : fmt(smax, 2)} | ${j ? '' : `${fmt(tmax, 2)}; ${fmt(tmax/vf, 2)}`} | G 0.2${kern.tau ? ` ⊗ Exp ${fmt(kern.tau)}` : ''} | ${fmt(m.k2)} | ${fmt(m.k3)} | ${fmt(d.apex - d.front, 2)} | ${fmt(d.r50, 2)} / ${fmt(d.r10, 2)} / ${fmt(d.r05, 2)} | ${fmt(d.r10/(d.apex - d.front), 2)} | ${prof} |`);
  });
}

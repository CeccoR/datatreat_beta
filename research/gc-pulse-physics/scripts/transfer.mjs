/* What changes between two stacks (README §2.3): the second stack's peaks as the first one's recovered pulse (a
   free histogram ⊗ the Gaussian 0.25 s) convolved with a free non-negative kernel (lib.mjs transferNormal), and
   the kernel's cumulants: its variance and third cumulant are what the change adds to the peak's (Gaussian
   kernels add only variance; an element whose time scale goes as 1/F adds 1.25 times its variance and 2.375
   times its third cumulant from A to B). Against the prediction of an exponential of τ = V/F (0.357 s in A,
   0.536 s in B): +0.160 s², +0.217 s³; and the upstream element implied, if all of the change is one element
   stretched ×1.5: its variance and third cumulant in A, the τ of an exponential with each, its skewness.
     node transfer.mjs OUT [--run=f-p2c+tolF6+rebound]
   Prints aggregates only. */
import { stackOf, refine, transferNormal, smooth, moments, edges, fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], RUN = arg('run', 'f-p2c+tolF6+rebound');
const PAIRS = [['H2 A', 'H2 B', true], ['O2 A', 'O2 B', true], ['S310 A', 'S310 B', true], ['H2 std', 'H2 B'], ['H2 std', 'H2 B large'], ['H2 B', 'H2 B large'], ['O2 std small', 'O2 B'], ['O2 std small', 'O2 std large']];
const cache = new Map(), get = async name =>{ if (!cache.has(name)) cache.set(name, await stackOf(OUT, RUN, name)); return cache.get(name); };
console.log('| from → to | kernel χ²ᵣ | var (s²) | κ₃ (s³) | kernel every 0.1 s (% of its top) | if one element stretched ×1.5: var, κ₃ in A; τ from each; skewness |');
console.log('|---|---:|---:|---:|---|---:|');
for (const [a, b, scaled] of PAIRS){
  const A = await get(a), B = await get(b), rA = refine([{ items: A.items, kern: { sigma: 0.25 } }], A.e, { iters: 2 });
  const eK = edges(-1.5, A.gas === 's310' ? 2 : 4), r = smooth(transferNormal(B.items, rA.p, A.e, 0.25, eK)), m = moments(r.p, eK), top = Math.max(...r.p);
  const v = m.k2 - 0.1*0.1/12, k = m.k3, up = scaled ? `${fmt(v/1.25)}, ${fmt(k/2.375)}; ${fmt(Math.sqrt(v/1.25))}, ${fmt(Math.cbrt(k/2.375/2))}; ${fmt((k/2.375)/(v/1.25)**1.5, 2)}` : '—';
  console.log(`| ${a} → ${b} | ${fmt(r.chi2/r.n, 2)} | ${fmt(v)} | ${fmt(k)} | ${Array.from(r.p, p=> Math.round(100*p/top)).join(' ')} | ${up} |`);
}

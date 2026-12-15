/* The shape variants against R's p2dShape on synthetic peaks (no user data): their largest difference
   (F and the ten derivative columns, over the peak's largest value) on random shapes, and the time of
   one evaluation of a typical gas peak on the window's 291 points (F, then the Jacobian there, as the
   solver asks for them), the engines interleaved:
     node shapetime.mjs OUT --specs="xshare" [--sets=2000] [--reps=3000] [--rounds=7]
   Prints numbers only. */
import path from 'node:path';
import { engine, REF } from './engine.mjs';
import { arg } from '../../gc-p2d-speed/scripts/jobs.mjs';

const OUT = process.argv[2], sets = Number(arg('sets', 2000)), reps = Number(arg('reps', 3000)), rounds = Number(arg('rounds', 7));
const specs = ['', ...arg('specs', 'xshare').split(';')], E = [];
for (const s of specs) E.push((await engine(s ? `${REF},${s}` : REF, path.join(OUT, 'engines'))).E);
const t = Float64Array.from({ length: 291 }, (_, i)=> 268 + 0.2*i), n = t.length, L = Math.log;
let seed = 20261215;
const u = ()=>{ seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed + 0.5)/4294967296; };
const between = (a, b)=> a + (b - a)*u();
const shape = ()=> [1, between(270, 324), between(L(0.15), L(1.2)), between(L(0.05), L(8)), between(0.02, 0.98), between(L(0.05), L(3)), between(L(0.5), L(8)),
  between(0, 0.5), between(0, u() < 0.5 ? 2 : 100), 0];
const cols = ()=> Array.from({ length: 10 }, ()=> new Float64Array(n));
const run = (M, p, e)=>{ const D = cols(); M.p2dShape(D[0], null, t, n, p, 0, e); M.p2dShape(D[0], D, t, n, p, 0, e); return D; };
for (let v = 1; v < E.length; v++){
  let worst = 0;
  for (let r = 0; r < sets; r++){
    const p = shape(), A = run(E[0], p, E[0].p2dCache(n)), B = run(E[v], p, E[v].p2dCache(n));
    A.forEach((c, j)=>{ let mx = 0; for (const x of c) mx = Math.max(mx, Math.abs(x)); if (mx > 0) c.forEach((x, i)=>{ worst = Math.max(worst, Math.abs(B[j][i] - x)/mx); }); });
  }
  console.log(`${specs[v]}: ${sets} shapes, the largest difference from R's (F and the derivatives, over each column's largest value): ${worst.toExponential(2)}`);
}
// the times: three typical peaks (H₂, O₂, S310), slots 1–6 moved each call
const P = [[1, 287.5, -0.55, 1.35, 0.62, -0.1, 1.43, 0.1, 3, 0], [1, 302.5, -1.0, 1.38, 0.63, 0.2, 1.27, 0.06, 0.15, 0], [1, 310.3, -1.58, 1.68, 0.6, -0.5, 1.27, 0.055, 1, 0]];
const ms = E.map(()=> []);
for (let r = 0; r < rounds; r++) E.forEach((_, q)=>{
  const v = (q + r) % E.length, M = E[v], D = cols(), e = M.p2dCache(n), t0 = performance.now();
  for (let k = 0; k < reps; k++){ const p = P[k % 3].slice(); p[1] += 1e-6*(k % 97); M.p2dShape(D[0], null, t, n, p, 0, e); M.p2dShape(D[0], D, t, n, p, 0, e); }
  ms[v].push((performance.now() - t0)/reps*1000);
});
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1];
specs.forEach((s, v)=> console.log(`${s || 'R'}: F then the Jacobian, a peak: ${med(ms[v]).toFixed(1)} µs (×${(med(ms[v].map((x, r)=> x/ms[0][r]))).toFixed(3)})`));

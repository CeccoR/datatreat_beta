/* The solver's SVD (svdThin) alone, as the app has it and as the variants change it: on random
   matrices of the solver's shape (the augmented Jacobian, 312 + 29 rows × 29 columns; some of
   other sizes, with exact zeros and a −0 on the augmented diagonal) every result compared bit for
   bit, and the time of a call.
     node svd.mjs OUT [--sets="svd;qr4;qr8;jacobi;jacobi2"] */
import fs from 'node:fs';
import path from 'node:path';
import { loadEngine, compare, now, fmt } from './lib.mjs';
import { pick } from './variants.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
if (!OUT){ console.error('node svd.mjs OUT [--sets="svd;qr4"]'); process.exit(1); }
const sets = arg('sets', 'svd;qr4;qr8;jacobi;jacobi2').split(';').map(s=> s.split(','));
// an engine's svdThin, exported from a copy of its text
async function svdOf(names){
  const { url } = await loadEngine(pick(names), path.join(OUT, 'engines'));
  const file = path.join(OUT, 'engines', `svd-${names.join('-') || 'app'}.mjs`);
  fs.writeFileSync(file, fs.readFileSync(new URL(url), 'utf8') + '\nexport { svdThin };\n');
  return (await import(file)).svdThin;
}
const app = await svdOf([]), vs = await Promise.all(sets.map(svdOf));
let s = 7;
const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296 - 0.5; };
function matrix(n, m, rep){
  const M = m + n, A = new Float64Array(M*n), b = new Float64Array(M);
  for (let j = 0; j < n; j++){
    for (let i = 0; i < m; i++) A[j*M + i] = rep % 3 === 0 && i % 7 === j % 7 ? 0 : u()*Math.exp(8*u());
    A[j*M + m + j] = rep % 4 === 0 && j % 5 === 0 ? (rep % 8 === 0 ? -0 : 0) : Math.sqrt(Math.abs(u()));
  }
  for (let i = 0; i < m; i++) b[i] = u();
  return { A, b, M, n };
}
const bad = vs.map(()=> 0);
for (let rep = 0; rep < 300; rep++){
  const { A, b, M, n } = matrix([29, 21, 13, 5, 2, 30][rep % 6], 300 + rep % 50, rep);
  const ref = app(Float64Array.from(A), M, n, Float64Array.from(b));
  vs.forEach((f, k)=>{ if (!compare(f(Float64Array.from(A), M, n, Float64Array.from(b)), ref).same) bad[k]++; });
}
const cases = Array.from({ length: 40 }, (_, r)=> matrix(29, 312, r + 1));
const time = f =>{
  const t0 = now(); let reps = 0;
  while (now() - t0 < 3000){ for (const c of cases) f(Float64Array.from(c.A), c.M, c.n, Float64Array.from(c.b)); reps += cases.length; }
  return (now() - t0)/reps;
};
time(app); vs.forEach(time);
const base = time(app);
console.log(`svdThin on 341 × 29: the app's ${fmt(base*1000, 0)} µs a call`);
vs.forEach((f, k)=>{ const t = time(f); console.log(`${sets[k].join('+').padEnd(16)} ${fmt(t*1000, 0).padStart(5)} µs  ×${fmt(base/t, 2)}  ${bad[k] ? `DIFFERENT on ${bad[k]} of 300` : 'bit-identical on 300 matrices'}`); });

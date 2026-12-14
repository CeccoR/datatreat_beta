/* The fast p2d shape (fast.part.js's p2dShape) against gc-fragile's pwlShape, on synthetic peaks
   (no user data), and their times:
     node shapecheck.mjs OUT [--sets=4000] [--reps=4000]
   - the same doubles (Object.is, point by point: F and its ten derivative columns, the held q2's
     included), for random shapes over the kind's limits (q0 from 0 to 100, q2 0 as the kind holds
     it and free, μ anywhere in the window and beyond its ends): F alone; the Jacobian where F was
     last worked out (the kept terms); the Jacobian with nothing kept; the Jacobian at a point that
     differs from F's in the heights and w2 alone (the terms kept, the heights new);
   - the time of one evaluation of a peak on the window's 291 points: F, the Jacobian with nothing
     kept, the Jacobian after F at the same point (as the solver asks for it).
   OUT: a folder for the engines' files. Prints numbers only. */
import path from 'node:path';
import { engine } from './engine.mjs';
import { arg } from './jobs.mjs';

const OUT = process.argv[2], sets = Number(arg('sets', 4000)), reps = Number(arg('reps', 4000));
const { E } = await engine('p2d,cache', path.join(OUT, 'engines'));
const t = Float64Array.from({ length: 291 }, (_, i)=> 268 + 0.2*i), n = t.length, L = Math.log;
let seed = 20261214;
const u = ()=>{ seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed + 0.5)/4294967296; };
const between = (a, b)=> a + (b - a)*u();
const shape = ()=> [1, between(262, 332), between(L(0.05), L(1.2)), between(L(0.05), L(8)), between(0.02, 0.98), between(L(0.05), L(3)), between(L(0.5), L(8)),
  between(0, 0.5), u() < 0.1 ? 0 : between(0, u() < 0.5 ? 2 : 100), u() < 0.8 ? 0 : between(0, 3)];
const cols = ()=> Array.from({ length: 10 }, ()=> new Float64Array(n).fill(NaN));
const same = (a, b)=> a.every((v, i)=> Object.is(v, b[i]));
const ref = (p, withD)=>{ const D = cols(); E.pwlShape(D[0], withD ? D : null, t, n, p, 0, 'p2d'); return withD ? D : [D[0]]; };
const fast = (p, withD, e)=>{ const D = cols(); E.p2dShape(D[0], withD ? D : null, t, n, p, 0, e); return withD ? D : [D[0]]; };
const bad = { F: 0, hit: 0, cold: 0, heights: 0 };
for (let r = 0; r < sets; r++){
  const p = shape(), e = E.p2dCache(n), q = p.slice();
  q[7] = between(0, 0.5); q[8] = between(0, 50); q[9] = p[9] ? between(0, 3) : 0;
  if (!same(ref(p, false)[0], fast(p, false, e)[0])) bad.F++;
  if (!ref(p, true).every((c, j)=> same(c, fast(p, true, e)[j]))) bad.hit++;
  if (!ref(p, true).every((c, j)=> same(c, fast(p, true, E.p2dCache(n))[j]))) bad.cold++;
  if (!ref(q, true).every((c, j)=> same(c, fast(q, true, e)[j]))) bad.heights++;
}
console.log(`${sets} shapes: differing from pwlShape: F ${bad.F}, the Jacobian after F ${bad.hit}, with nothing kept ${bad.cold}, after F with new heights ${bad.heights}\n`);
// the times: a typical gas peak, its slots 1–6 moved by a step each call (as the solver's); the rows interleaved, 10 rounds, the median kept
const P = [1, 301.8, L(0.42), L(3), 0.35, L(0.8), L(3), 0.1, 3, 0], F = new Float64Array(n), D = cols(), e = E.p2dCache(n);
const at = r =>{ const p = P.slice(); p[1] += 1e-6*(r % 97); return p; };
const rows = [
  ['pwlShape: F', r=> E.pwlShape(F, null, t, n, at(r), 0, 'p2d')],
  ['pwlShape: the Jacobian', r=> E.pwlShape(D[0], D, t, n, at(r), 0, 'p2d')],
  ['p2dShape: F (the terms worked out)', r=> E.p2dShape(F, null, t, n, at(r), 0, e)],
  ['p2dShape: the Jacobian with nothing kept', r=>{ e.key = null; E.p2dShape(D[0], D, t, n, at(r), 0, e); }],
  ['p2dShape: F, then the Jacobian there', r=>{ const p = at(r); E.p2dShape(F, null, t, n, p, 0, e); E.p2dShape(D[0], D, t, n, p, 0, e); }],
];
for (const [, fn] of rows) for (let r = 0; r < reps/4; r++) fn(r);
const us = rows.map(()=> []);
for (let round = 0; round < 10; round++) rows.forEach(([, fn], k)=>{ const t0 = performance.now(); for (let r = 0; r < reps/10; r++) fn(r); us[k].push(10000*(performance.now() - t0)/reps); });
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1];
console.log('| one peak on 291 points | µs (median of 10 rounds) |\n|---|---:|');
rows.forEach(([name], k)=> console.log(`| ${name} | ${med(us[k]).toFixed(1)} |`));

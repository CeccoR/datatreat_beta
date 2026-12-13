/* The causes: each fragile fit (moved by more than 0.1 sd between BASE and TWIN, the same points
   fitted) probed on the engine's own problem (windowProblem, the points the fit took):
   - the cost along the straight path between the two solutions (a barrier, or none);
   - both solutions continued to ftol = xtol = gtol = 1e-12 (polished): do they meet?
   - the weakest direction of JᵀJ at the base's solution (x_scale'd): its smallest eigenvalue's
     share and the parameters it moves.
     node probe.mjs DATA OUT BASE TWIN [--spec=a,b]
   Prints aggregates, file and injection names only. */
import path from 'node:path';
import { listFiles, readFile } from '../../gc-speed/scripts/lib.mjs';
import { engine } from './engine.mjs';
import { load, flat, moved, eig, finitePoints, e, med } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT, BASE, TWIN] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const { E, method } = await engine(arg('spec', ''), path.join(OUT, 'engines'));
const fit = E.fitDefaults(method.fit), win = method.windows[0];
const data = Object.fromEntries(listFiles(DATA).map(f=> [f.name, readFile(DATA, f.file)]));
const A = flat(load(OUT, BASE)), B = flat(load(OUT, TWIN));
const NAMES = ['A', 'μ', 'ls', 'dm', 'fc', 'lr1', 'lr2', 'w2'], PK = ['H₂', 'O₂', 'S310'];
const label = i => i < 24 ? `${PK[Math.floor(i/8)]} ${NAMES[i % 8]}` : i < 27 ? `step ${['h', 't0', 'lw'][i - 24]}` : `base ${i - 27}`;

const pts = x => finitePoints(data[x.file], x.j);
const cost = (P, p)=>{ const r = P.residuals(Float64Array.from(p)); let s = 0; for (const v of r) s += v*v; return 0.5*s; };
const rows = [];
A.forEach((a, i)=>{
  const b = B[i], m = moved(a.w, b.w);
  if (!m || !m.same || m.worst <= 0.1) return;
  const { t, y } = pts(a);
  const P = E.windowProblem(t, y, win, fit, a.w.excluded, a.w.p), n = P.nPar;
  // the straight path
  const ca = cost(P, a.w.p), cb = cost(P, b.w.p);
  let top = -Infinity;
  for (let s = 0.05; s < 1; s += 0.05) top = Math.max(top, cost(P, a.w.p.map((v, k)=> v + s*(b.w.p[k] - v))));
  // polished
  const pa = E.fitOnce(t, y, win, fit, { excluded: a.w.excluded, p0: a.w.p, tight: true }), pb = E.fitOnce(t, y, win, fit, { excluded: a.w.excluded, p0: b.w.p, tight: true });
  const meet = Math.max(...[0, 1].map(k=> Math.abs(pa.areas[k] - pb.areas[k])/a.w.peaks[k].sd));
  // the weakest direction at a
  P.residuals(Float64Array.from(a.w.p));
  const J = P.jacobian(Float64Array.from(a.w.p)), G = new Float64Array(n*n);
  for (let r = 0; r < P.m; r++) for (let p = 0; p < n; p++){ const v = J[r*n + p]*P.sc[p]; if (v) for (let q = 0; q < n; q++) G[p*n + q] += v*J[r*n + q]*P.sc[q]; }
  const { val, vec } = eig(G, n), order = val.map((v, k)=> k).sort((p, q)=> val[p] - val[q]), k0 = order[0];
  const dir = Array.from({ length: n }, (_, p)=> [p, vec[p*n + k0]]).sort((p, q)=> Math.abs(q[1]) - Math.abs(p[1])).slice(0, 4);
  // the step between the two solutions, in units of x_scale: the parameters that move most
  const dp = a.w.p.map((v, k)=> [k, (b.w.p[k] - v)/P.sc[k]]).sort((p, q)=> Math.abs(q[1]) - Math.abs(p[1])).slice(0, 4);
  rows.push({ a, m, ca, cb, barrier: top - Math.max(ca, cb), pa, pb, meet, gain: [ca - pa.cost, cb - pb.cost], polishNfev: [pa.nfev, pb.nfev], cond: val[order[n - 1]]/val[k0], dir, dp });
});
console.log(`# Probe: ${rows.length} fragile fits (${BASE} against ${TWIN}, the same points)\n`);
console.log('| file | # | Δ/sd O₂ | cost base, twin − base | barrier on the straight path | polished: cost gain base, twin; evaluations | polished: areas apart (sd) | polished cost twin − base | JᵀJ condition | weakest direction | the step\'s largest moves (x_scale units) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---|---|');
for (const r of rows) console.log(`| ${r.a.file.slice(0, 30)} | ${r.a.j + 1} | ${e(r.m.dz.o2)} | ${e(r.ca, 1)}, ${e(r.cb - r.ca, 3)} | ${e(r.barrier, 3)} | ${e(r.gain[0], 3)}, ${e(r.gain[1], 3)}; ${r.polishNfev.join(', ')} | ${e(r.meet, 3)} | ${e(r.pb.cost - r.pa.cost, 3)} | ${e(r.cond, 0)} | ${r.dir.map(([p, v])=> `${label(p)} ${e(v)}`).join(', ')} | ${r.dp.map(([p, v])=> `${label(p)} ${e(v)}`).join(', ')} |`);
console.log(`\nbarrier > 0: ${rows.filter(r=> r.barrier > 1e-6).length} of ${rows.length}; polished to the same areas (< 0.01 sd): ${rows.filter(r=> r.meet < 0.01).length}; median polish gain ${e(med(rows.flatMap(r=> r.gain)), 4)}`);

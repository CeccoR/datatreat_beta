/* The identical-results check on the user's files: an engine of this study's engine.mjs integrates
   every file as the app does (gc-starts' run.mjs: each file with its noise plan, on the app's pool
   over worker_threads; --free: the free fits alone; the data scaled as its spec says, gc-fragile's
   'scale'), and its results are compared with a run of the
   reference engine (gc-starts' run.mjs, OUT/REF.bin):
     node same.mjs DATA OUT --spec=a,b --ref=REF --save=TAG [--free] [--workers=2] [--split2=REGEX] [--saved]
   (--saved: OUT/TAG.bin as an earlier call kept it compared, without running again)
   - every chromatogram's result bit for bit (gc-speed's compare: every number by Object.is, the
     free fit, the noise areas, the refits, fitPeaks's diag and its counts of evaluations);
   - without --free, each file decided (decideSeries, the app's): each gas's reported area, free
     area, T, U, det and sus;
   and where anything differs, the largest relative difference of the areas, T and U and the
   decisions changed. The results are kept in OUT/TAG.bin (run.mjs's layout); OUT holds the user's
   data and results of them: keep it outside the repository. Prints counts only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { integrateMany } from '../../../gc-tcd-pool.js';
import { planOf, workerOf, compare } from '../../gc-speed/scripts/lib.mjs';
import { load } from '../../gc-fragile/scripts/lib.mjs';
import { engine } from './engine.mjs';
import { methodAt, arg } from './jobs.mjs';

const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const REF = arg('ref'), tag = arg('save'), free = process.argv.includes('--free'), saved = process.argv.includes('--saved'), re2 = new RegExp(arg('split2', '^$'));
if (!DATA || !OUT || !REF || !tag){ console.error('node same.mjs DATA OUT --spec=a,b --ref=REF --save=TAG [--free] [--workers=2] [--split2=REGEX]'); process.exit(1); }
const en = await engine(arg('spec', ''), path.join(OUT, 'engines')), makeWorker = workerOf(en.url), W = Number(arg('workers', 2));
// the files as gc-starts' run.mjs keeps them (OUT/data.bin: the reference's run made it)
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))).filter(f=> !f.d.error);
const t0 = performance.now(), out = saved ? load(OUT, tag) : [];
if (!saved){
  for (const f of files){
    const m = methodAt(en, re2.test(f.name) ? 2 : 1), plan = free ? null : planOf(en.E, f.d, f.std);
    const res = await integrateMany(f.d.cols.map((y, c)=> ({ t: f.d.t, y: en.scale === 1 ? y : Array.from(y, v=> v*en.scale), method: m, plan: plan && plan[c] })), { workers: W, makeWorker });
    out.push({ name: f.name, std: f.std, results: res.results, ms: res.ms, wall: res.wall });
  }
  fs.writeFileSync(path.join(OUT, `${tag}.bin`), v8.serialize(out));
}
const ref = load(OUT, REF), cpu = run => run.reduce((s, f)=> s + f.ms.reduce((q, v)=> q + v, 0), 0);
console.log(`${tag} (${en.spec}${free ? ', free fits' : ''}) against ${REF}: ${out.reduce((s, f)=> s + f.results.length, 0)} chromatograms${saved ? '' : `, wall ${((performance.now() - t0)/1000).toFixed(0)} s`}, cpu ${(cpu(out)/1000).toFixed(0)} s (the reference's ${(cpu(ref)/1000).toFixed(0)} s)`);
const rel = (a, b)=> Number.isFinite(a) && Number.isFinite(b) && a !== b ? Math.abs(a - b)/Math.max(Math.abs(a), Math.abs(b)) : 0;
let n = 0, diff = 0, first = '';
const worst = { area: 0, T: 0, U: 0 }, decided = { gases: 0, same: 0, det: 0 };
out.forEach((f, i)=>{
  const g = ref[i];
  if (g.name !== f.name || g.results.length !== f.results.length) throw new Error(`${f.name}: not the reference's file`);
  f.results.forEach((r, j)=>{ n++; const c = compare(g.results[j], r); if (!c.same){ diff++; first ||= `${f.name} #${j + 1}: ${c.first}`; } });
  if (free) return;
  const [a, b] = [g.results, f.results].map(rs=> en.E.decideSeries(rs));
  a.forEach((ra, j)=>{ for (const [gas, x] of Object.entries((ra && ra.gases) || {})){
    const y = b[j].gases[gas];
    decided.gases++;
    if (['area', 'free', 'T', 'U', 'det', 'sus'].every(k=> Object.is(x[k], y[k]))) decided.same++;
    if (x.det !== y.det) decided.det++;
    worst.area = Math.max(worst.area, rel(x.free, y.free)); worst.T = Math.max(worst.T, rel(x.T, y.T)); worst.U = Math.max(worst.U, rel(x.U, y.U));
  } });
});
console.log(diff ? `${diff} of ${n} results differ (the first: ${first})` : `all ${n} results the same to the bit`);
if (!free) console.log(`decided: ${decided.same} of ${decided.gases} gases the same to the bit (area, free, T, U, det, sus); decisions changed ${decided.det}; the largest relative change: free area ${worst.area.toExponential(1)}, T ${worst.T.toExponential(1)}, U ${worst.U.toExponential(1)}`);
process.exit(0);

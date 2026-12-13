/* The user's files integrated by an engine of this study's engine.mjs, on the app's pool
   (gc-tcd-pool.js integrateMany) over worker_threads, as gc-fragile's run.mjs does with its own:
     node run.mjs DATA OUT --spec=a,b --save=TAG [--free] [--workers=4] [--files=REGEX] [--split2=REGEX]
   --split2: the files whose names match were run at a split of 2:1 (the others 1:1), the GC method's input that a
   spec's injection time scale (gc-fragile's vf options, ../../gc-final) takes per file.
   --free: the free fits alone (no noise plan: no noise fit, no refit), every file's chromatograms
   in one call; else each file as the app integrates it (its noise plan, planOf), one call a file.
   Every result is kept in OUT/TAG.bin (v8 serialised: [{ name, std, results, ms, wall }]), the
   layout gc-fragile's and gc-analytic's scripts read. The files as read are kept in OUT/data.bin,
   read again from there. OUT holds the user's data and results of them: keep it outside the
   repository. Prints timings only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { integrateMany } from '../../../gc-tcd-pool.js';
import { listFiles, readFile, planOf, workerOf, fmt } from '../../gc-speed/scripts/lib.mjs';
import { engine } from './engine.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const tag = arg('save'), free = process.argv.includes('--free');
if (!DATA || !OUT || !tag){ console.error('node run.mjs DATA OUT --spec=a,b --save=TAG [--free] [--workers=4] [--files=REGEX]'); process.exit(1); }
const { spec, E, url, method, scale } = await engine(arg('spec', ''), path.join(OUT, 'engines'));
const W = Number(arg('workers', 4)), re = new RegExp(arg('files', '.')), makeWorker = workerOf(url);
const cache = path.join(OUT, 'data.bin');
if (!fs.existsSync(cache)) fs.writeFileSync(cache, v8.serialize(listFiles(DATA).map(f=> ({ ...f, d: readFile(DATA, f.file) }))));
const files = v8.deserialize(fs.readFileSync(cache)).filter(f=> re.test(f.name) && !f.d.error);
const scaled = y => scale === 1 ? y : Array.from(y, v=> v*scale);
// each file's method: the split ratio set where the spec holds a time scale from the GC method
const re2 = new RegExp(arg('split2', '^$')), methodOf = f =>{ if (!method.fit.x.vf) return method; const m = structuredClone(method); m.fit.x.vf.split = re2.test(f.name) ? 2 : 1; return m; };
const out = [];
const t0 = performance.now();
if (free){
  const jobs = files.flatMap(f=>{ const m = methodOf(f); return f.d.cols.map(y=> ({ t: f.d.t, y: scaled(y), method: m, plan: null })); });
  const res = await integrateMany(jobs, { workers: W, makeWorker });
  let k = 0;
  for (const f of files){ const n = f.d.cols.length; out.push({ name: f.name, std: f.std, results: res.results.slice(k, k + n), ms: res.ms.slice(k, k + n) }); k += n; }
} else for (const f of files){
  const plan = planOf(E, f.d, f.std), m = methodOf(f);
  const res = await integrateMany(f.d.cols.map((y, c)=> ({ t: f.d.t, y: scaled(y), method: m, plan: plan[c] })), { workers: W, makeWorker });
  out.push({ name: f.name, std: f.std, results: res.results, ms: res.ms, wall: res.wall });
}
const cpu = out.reduce((s, f)=> s + f.ms.reduce((q, v)=> q + v, 0), 0);
console.log(`${tag} (${spec || 'the engine'}${free ? ', free fits' : ''}): ${out.reduce((s, f)=> s + f.results.length, 0)} chromatograms, wall ${fmt((performance.now() - t0)/1000)} s, cpu ${fmt(cpu/1000)} s`);
fs.writeFileSync(path.join(OUT, `${tag}.bin`), v8.serialize(out));
process.exit(0);

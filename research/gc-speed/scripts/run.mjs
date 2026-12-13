/* The user's files integrated as the app integrates them: each file's noise plan (planOf), then
   its chromatograms on the app's own pool (gc-tcd-pool.js integrateMany) over worker_threads made
   to look like module Web Workers, one call a file (the timings the user quotes are a file's).
     node run.mjs DATA OUT [--variant=a,b] [--files=REGEX] [--workers=3] [--save=TAG] [--against=TAG] [--limit=K]
   --variant: patches of variants.mjs applied to the engine (none: the app's gc-tcd.js);
   --save: every result kept in OUT/TAG.bin (v8 serialised: NaN, −0 and typed arrays as they are);
   --against: each chromatogram's result and each file's decideSeries compared bit for bit with
   OUT/TAG.bin; --limit: the first K chromatograms of each file only (with the file's whole plan).
   OUT holds results of the user's data: keep it outside the repository. Prints timings and the
   comparison only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { integrateMany } from '../../../gc-tcd-pool.js';
import { listFiles, readFile, planOf, loadEngine, workerOf, compare, now, fmt } from './lib.mjs';
import { pick } from './variants.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
if (!DATA || !OUT){ console.error('node run.mjs DATA OUT [--variant=a,b] [--files=REGEX] [--workers=3] [--save=TAG] [--against=TAG] [--limit=K]'); process.exit(1); }
const names = arg('variant', '').split(',').filter(Boolean);
const patches = pick(names);
const { E, url } = await loadEngine(patches, path.join(OUT, 'engines'));
const W = Number(arg('workers', 3)), limit = Number(arg('limit', 0)), re = new RegExp(arg('files', '.')), makeWorker = workerOf(url);

const files = listFiles(DATA).filter(f=> re.test(f.name)), out = [];
console.log(`engine: ${patches.map(v=> v.name).join(' + ') || 'the app\'s'}; ${W} workers; ${files.length} files`);
let wallAll = 0, cpuAll = 0;
for (const f of files){
  const d = readFile(DATA, f.file);
  if (d.error){ console.log(`${f.name}: ${d.error}`); continue; }
  const t0 = now(), plan = planOf(E, d, f.std), tPlan = now() - t0;
  const cols = limit ? d.cols.slice(0, limit) : d.cols;
  const res = await integrateMany(cols.map((y, c)=> ({ t: d.t, y, method: E.DEFAULT_METHOD, plan: plan[c] })), { workers: W, makeWorker });
  const cpu = res.ms.reduce((s, v)=> s + v, 0);
  wallAll += res.wall + tPlan; cpuAll += cpu;
  out.push({ name: f.name, results: res.results, ms: res.ms, wall: res.wall });
  console.log(`${f.name.slice(0, 48).padEnd(48)} n ${String(cols.length).padStart(2)}  wall ${fmt(res.wall/1000).padStart(6)} s  cpu ${fmt(cpu/1000).padStart(6)} s  plan ${fmt(tPlan, 0)} ms  max ${fmt(Math.max(...res.ms)/1000, 2)} s`);
}
console.log(`total wall ${fmt(wallAll/1000)} s, cpu ${fmt(cpuAll/1000)} s`);
const tag = arg('save'), against = arg('against');
if (tag) fs.writeFileSync(path.join(OUT, `${tag}.bin`), v8.serialize(out));
if (against){
  const ref = v8.deserialize(fs.readFileSync(path.join(OUT, `${against}.bin`)));
  let bad = 0, maxRel = 0;
  for (const f of out){
    const r = ref.find(x=> x.name === f.name);
    if (!r){ console.log(`${f.name}: not in ${against}`); bad++; continue; }
    const raw = f.results.map((x, c)=> compare(x, r.results[c])), dec = compare(E.decideSeries(f.results), E.decideSeries(r.results.slice(0, f.results.length)));
    const n = raw.filter(x=> !x.same).length;
    maxRel = Math.max(maxRel, dec.maxRel, ...raw.map(x=> x.maxRel));
    if (n || !dec.same){ bad++; console.log(`${f.name}: ${n} chromatograms differ (${raw.reduce((s, x)=> s + x.diffs, 0)} values), decisions ${dec.same ? 'the same' : 'differ'}; first ${(raw.find(x=> !x.same) || dec).first}`); }
  }
  console.log(bad ? `DIFFERENT from ${against} in ${bad} files, largest relative difference ${maxRel.toExponential(2)}` : `bit-identical to ${against}: every result and every decision`);
}
process.exit(0);

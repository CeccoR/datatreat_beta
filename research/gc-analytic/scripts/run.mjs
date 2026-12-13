/* The user's files integrated as the app integrates them (each file's noise plan, its
   chromatograms on the app's own pool, one call a file), by an engine of engines.mjs: a
   revision's gc-tcd.js or the working tree's, with variants (gc-speed's recip, the rounding
   null; this study's analytic).
     node run.mjs DATA OUT --save=TAG [--engine=REV:a,b] [--workers=3] [--files=REGEX]
   Every result is kept in OUT/TAG.bin (v8 serialised) for compare.mjs. OUT holds results of the
   user's data: keep it outside the repository. Prints timings only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { integrateMany } from '../../../gc-tcd-pool.js';
import { listFiles, readFile, planOf, workerOf, fmt } from '../../gc-speed/scripts/lib.mjs';
import { engine } from './engines.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const tag = arg('save');
if (!DATA || !OUT || !tag){ console.error('node run.mjs DATA OUT --save=TAG [--engine=REV:a,b] [--workers=3] [--files=REGEX]'); process.exit(1); }
const { name, E, url } = await engine(arg('engine', ':'), path.join(OUT, 'engines'));
const W = Number(arg('workers', 3)), re = new RegExp(arg('files', '.')), makeWorker = workerOf(url);
const files = listFiles(DATA).filter(f=> re.test(f.name)), out = [];
console.log(`engine: ${name}; ${W} workers; ${files.length} files`);
for (const f of files){
  const d = readFile(DATA, f.file);
  if (d.error){ console.log(`${f.name}: ${d.error}`); continue; }
  const plan = planOf(E, d, f.std);
  const res = await integrateMany(d.cols.map((y, c)=> ({ t: d.t, y, method: E.DEFAULT_METHOD, plan: plan[c] })), { workers: W, makeWorker });
  out.push({ name: f.name, results: res.results, ms: res.ms, wall: res.wall });
  console.log(`${f.name.slice(0, 48).padEnd(48)} n ${String(d.cols.length).padStart(2)}  wall ${fmt(res.wall/1000).padStart(6)} s  cpu ${fmt(res.ms.reduce((s, v)=> s + v, 0)/1000).padStart(6)} s`);
}
fs.writeFileSync(path.join(OUT, `${tag}.bin`), v8.serialize(out));
process.exit(0);

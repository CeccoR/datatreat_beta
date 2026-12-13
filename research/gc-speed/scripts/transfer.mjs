/* What the pool's messages cost: a job as gc-tcd-pool.js posts it (the time and the signal as
   plain arrays, the method, the plan) and each result as a worker posts it back, cloned as
   postMessage clones them (structuredClone, the same algorithm), timed; and the main thread's
   work per result (gc-integ-model.js resultsWith: the file's decideSeries again over every
   result so far).
     node transfer.mjs DATA OUT --tag=TAG [--files=REGEX]
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { listFiles, readFile, loadEngine, now, fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const tag = arg('tag'), re = new RegExp(arg('files', '.'));
if (!DATA || !OUT || !tag){ console.error('node transfer.mjs DATA OUT --tag=TAG [--files=REGEX]'); process.exit(1); }
const { E } = await loadEngine([], path.join(OUT, 'engines'));
const saved = v8.deserialize(fs.readFileSync(path.join(OUT, `${tag}.bin`)));
const time = (f, reps)=>{ f(); const t0 = now(); for (let i = 0; i < reps; i++) f(); return (now() - t0)/reps; };
let jobs = 0, jobMs = 0, resMs = 0, decMs = 0, n = 0, bytes = 0;
for (const f of listFiles(DATA).filter(x=> re.test(x.name))){
  const s = saved.find(x=> x.name === f.name), d = readFile(DATA, f.file);
  if (!s || d.error) continue;
  const t = Array.from(d.t);
  d.cols.forEach((y, c)=>{
    const msg = { id: c, t, y: Array.from(y), method: E.DEFAULT_METHOD, plan: { fits: 20, own: false } };
    jobMs += time(()=> structuredClone(msg), 5); jobs++;
    const back = { id: c, type: 'result', res: s.results[c], ms: s.ms[c] };
    resMs += time(()=> structuredClone(back), 5); bytes += v8.serialize(back).length;
  });
  // the main thread, as results come in: the file decided again over those so far
  const work = new Array(s.results.length).fill(null), t0 = now();
  s.results.forEach((r, c)=>{ work[c] = r; E.decideSeries(work); });
  decMs += now() - t0; n += s.results.length;
}
console.log(`${jobs} jobs: posting one ${fmt(jobMs/jobs, 2)} ms; a result back ${fmt(resMs/jobs, 3)} ms (${fmt(bytes/jobs/1024)} kB); decideSeries as each comes in ${fmt(decMs/n, 2)} ms a result`);
console.log(`all messages and decisions: ${fmt((jobMs + resMs + decMs)/1000, 2)} s for the ${jobs} chromatograms`);

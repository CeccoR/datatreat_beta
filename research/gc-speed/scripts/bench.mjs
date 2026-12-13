/* Variants timed against the app's engine on one thread, on a sample of the user's
   chromatograms (every file's, evenly spaced), each with its file's plan capped at --fits noise
   fits (the mix of work stays a real integration's: free fit, noise fits, refits). The engines
   take turns, round after round (their order rotated), and each result is compared bit for bit
   with the app's engine's.
     node bench.mjs DATA OUT --sets="terms;terms,hoist" [--per=1] [--fits=4] [--rounds=3]
   --sets: engines to time, ';' between them, each a list of variants.mjs names.
   Prints timings and the comparison only. */
import path from 'node:path';
import { listFiles, readFile, planOf, loadEngine, compare, now, fmt } from './lib.mjs';
import { pick } from './variants.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const sets = arg('sets', '').split(';').filter(Boolean).map(s=> s.split(',').filter(Boolean));
if (!DATA || !OUT || !sets.length){ console.error('node bench.mjs DATA OUT --sets="a;a,b" [--per=1] [--fits=4] [--rounds=3]'); process.exit(1); }
const per = Number(arg('per', 1)), fits = Number(arg('fits', 4)), rounds = Number(arg('rounds', 3)), re = new RegExp(arg('files', '.'));
const engines = [{ name: 'app', ...(await loadEngine([], path.join(OUT, 'engines'))) }];
for (const s of sets){ const v = pick(s); engines.push({ name: v.map(x=> x.name).join('+'), ...(await loadEngine(v, path.join(OUT, 'engines'))) }); }

const jobs = [];
for (const f of listFiles(DATA).filter(x=> re.test(x.name))){
  const d = readFile(DATA, f.file);
  if (d.error) continue;
  const plan = planOf(engines[0].E, d, f.std), n = d.cols.length;
  for (let i = 0; i < per; i++){
    const c = Math.floor((i + 0.5)*n/per);
    jobs.push({ t: d.t, y: d.cols[c], plan: plan[c].fits ? { ...plan[c], fits: Math.min(plan[c].fits, fits) } : plan[c] });
  }
}
// (round r starts with engine r: the app's first in the first round, the reference)
let ref = null;
const ms = engines.map(()=> []), same = engines.map(()=> true);
for (let r = 0; r < rounds; r++){
  for (let q = 0; q < engines.length; q++){
    const k = (q + r) % engines.length, { E } = engines[k], t0 = now();
    const out = jobs.map(j=> E.integrateChromatogram(j.t, j.y, E.DEFAULT_METHOD, j.plan));
    ms[k].push(now() - t0);
    if (!ref) ref = out;
    else if (k) out.forEach((x, i)=>{ if (!compare(x, ref[i]).same) same[k] = false; });
  }
}
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1], base = med(ms[0]);
console.log(`${jobs.length} chromatograms (${per} a file, noise fits capped at ${fits}), ${rounds} rounds, median of each engine:`);
engines.forEach((e, k)=> console.log(`${e.name.padEnd(40)} ${fmt(med(ms[k])/1000, 2).padStart(7)} s  ×${fmt(base/med(ms[k]), 2)}  ${k ? (same[k] ? 'bit-identical' : 'DIFFERENT') : 'reference'}`));

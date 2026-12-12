/* Engines timed against the first on one thread, interleaved (the machine is shared: only
   ratios count), on one chromatogram of each of the user's files with its file's plan capped at
   --fits noise fits (gc-speed's bench: the mix of work stays a real integration's). Each round
   runs every engine once, the order rotated; a round's ratio is its reference's time over the
   engine's, and the median over rounds is kept, with its range, for all the chromatograms and
   apart for the run files' and the standards'. The free fits' and refits' evaluations are
   counted too (the noise fits keep only their areas), since the analytic Jacobian changes how
   many the solver takes; and each engine's results are compared bit for bit with the engines'
   before it (the analytic Jacobian on v624 and on v625 give the same doubles).
     node bench.mjs DATA OUT --engines="afb5390:;afb5390:analytic" [--fits=4] [--rounds=7] [--per=1] [--files=REGEX]
   --per: chromatograms a file, evenly spaced (all of a file's, at most).
   Prints timings only. */
import path from 'node:path';
import { listFiles, readFile, planOf, compare, now, fmt } from '../../gc-speed/scripts/lib.mjs';
import { engine } from './engines.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const specs = arg('engines', '').split(';').filter(s=> s.length);
if (!DATA || !OUT || specs.length < 2){ console.error('node bench.mjs DATA OUT --engines="REV:a;REV:b" [--fits=4] [--rounds=7] [--per=1] [--files=REGEX]'); process.exit(1); }
const fits = Number(arg('fits', 4)), rounds = Number(arg('rounds', 7)), per = Number(arg('per', 1)), re = new RegExp(arg('files', '.'));
const engines = [];
for (const s of specs) engines.push(await engine(s, path.join(OUT, 'engines')));
const jobs = [];
for (const f of listFiles(DATA).filter(x=> re.test(x.name))){
  const d = readFile(DATA, f.file);
  if (d.error) continue;
  const plan = planOf(engines[0].E, d, f.std), n = d.cols.length, k = Math.min(per, n);
  for (let i = 0; i < k; i++){ const c = Math.floor((i + 0.5)*n/k); jobs.push({ std: f.std, t: d.t, y: d.cols[c], plan: plan[c].fits ? { ...plan[c], fits: Math.min(plan[c].fits, fits) } : plan[c] }); }
}
const GROUPS = { all: ()=> true, runs: j => !j.std, standards: j => j.std };
const ms = engines.map(()=> Object.fromEntries(Object.keys(GROUPS).map(g=> [g, []]))), ev = engines.map(()=> 0), first = [];
for (let r = 0; r < rounds; r++) for (let q = 0; q < engines.length; q++){
  const k = (q + r) % engines.length, { E } = engines[k], t = Object.fromEntries(Object.keys(GROUPS).map(g=> [g, 0]));
  const out = jobs.map(j=>{ const t0 = now(), x = E.integrateChromatogram(j.t, j.y, E.DEFAULT_METHOD, j.plan), dt = now() - t0; for (const g in GROUPS) if (GROUPS[g](j)) t[g] += dt; return x; });
  for (const g in GROUPS) ms[k][g].push(t[g]);
  if (!r){
    first[k] = out;
    ev[k] = out.reduce((s, x)=> s + x.windows.reduce((p, w)=> p + w.nfevTotal, 0) + (x.held || []).reduce((p, h)=> p + Object.values(h || {}).reduce((q, w)=> q + w.nfevTotal, 0), 0), 0);
  }
}
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1];
console.log(`${jobs.length} chromatograms (up to ${per} a file, noise fits capped at ${fits}), ${rounds} rounds interleaved; ratio: the reference's time over the engine's, a round at a time\n`);
console.log('| engine | median time | ×, median [min, max] | run files: × | standards: × | evaluations (free fits and refits) | the same results as |\n|---|---:|---:|---:|---:|---:|---|');
engines.forEach((e, k)=>{
  const x = g => ms[k][g].map((v, r)=> ms[0][g][r]/v);
  const twin = engines.slice(0, k).filter((_, q)=> first[q].every((o, i)=> compare(o, first[k][i]).same)).map(o=> o.name).join(', ') || '—';
  console.log(`| ${e.name} | ${fmt(med(ms[k].all)/1000, 2)} s | ×${fmt(med(x('all')), 3)} [${fmt(Math.min(...x('all')), 3)}, ${fmt(Math.max(...x('all')), 3)}] | ×${fmt(med(x('runs')), 3)} | ×${fmt(med(x('standards')), 3)} | ${ev[k]} | ${twin} |`);
});

/* gc-starts' bench.mjs with this study's engine: the engines timed against the first on one thread,
   interleaved (only ratios count), as gc-fragile's bench.mjs times its own: chromatograms of each file
   with the file's plan capped at --fits noise fits a gas (the mix of free fits, noise fits and refits
   stays a real integration's); each round runs every engine once, the order rotated; a round's ratio is the
   engine's time over the reference's (< 1: faster), the median over the rounds kept with its range.
     node bench.mjs DATA OUT --specs=";cs;cs,csNoWin" [--fits=4] [--rounds=5] [--per=2] [--split2=REGEX]
   (a spec as run.mjs's --spec; the empty one: the engine; --split2 as run.mjs's). Prints timings only. */
import path from 'node:path';
import { listFiles, readFile, planOf, now, fmt } from '../../gc-speed/scripts/lib.mjs';
import { engine } from './engine.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const specs = arg('specs', '').split(';'), fits = Number(arg('fits', 4)), rounds = Number(arg('rounds', 5)), per = Number(arg('per', 2)), re2 = new RegExp(arg('split2', '^$'));
const engines = [];
for (const s of specs) engines.push(await engine(s, path.join(OUT, 'engines')));
// each engine's method at each split ratio (the same where its spec holds no time scale from the GC method)
const methodAt = (en, split)=>{ if (!en.method.fit.x.vf) return en.method; const m = structuredClone(en.method); m.fit.x.vf.split = split; return m; };
const M = engines.map(en=> ({ 1: methodAt(en, 1), 2: methodAt(en, 2) }));
const jobs = [];
for (const f of listFiles(DATA)){
  const d = readFile(DATA, f.file);
  if (d.error) continue;
  const plan = planOf(engines[0].E, d, f.std), n = d.cols.length, k = Math.min(per, n);
  for (let i = 0; i < k; i++){ const c = Math.floor((i + 0.5)*n/k); jobs.push({ std: f.std, split: re2.test(f.name) ? 2 : 1, t: d.t, y: d.cols[c], plan: plan[c].fits ? { ...plan[c], fits: Math.min(plan[c].fits, fits) } : plan[c] }); }
}
const GROUPS = { all: ()=> true, runs: j => !j.std, standards: j => j.std };
const ms = engines.map(()=> Object.fromEntries(Object.keys(GROUPS).map(g=> [g, []])));
for (let r = 0; r < rounds; r++) for (let q = 0; q < engines.length; q++){
  const k = (q + r) % engines.length, { E } = engines[k], t = Object.fromEntries(Object.keys(GROUPS).map(g=> [g, 0]));
  for (const j of jobs){ const t0 = now(); E.integrateChromatogram(j.t, j.y, M[k][j.split], j.plan); const dt = now() - t0; for (const g in GROUPS) if (GROUPS[g](j)) t[g] += dt; }
  for (const g in GROUPS) ms[k][g].push(t[g]);
}
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1];
console.log(`${jobs.length} chromatograms (${per} a file, noise fits capped at ${fits} a gas), ${rounds} rounds interleaved; each one's time over the engine's (< 1: faster)\n`);
console.log('| engine | median time | ×, median [min, max] | run files: × | standards: × |\n|---|---:|---:|---:|---:|');
engines.forEach((e, k)=>{
  const x = g => ms[k][g].map((v, r)=> v/ms[0][g][r]);
  console.log(`| ${e.spec || 'the engine'} | ${fmt(med(ms[k].all)/1000, 2)} s | ×${fmt(med(x('all')), 3)} [${fmt(Math.min(...x('all')), 3)}, ${fmt(Math.max(...x('all')), 3)}] | ×${fmt(med(x('runs')), 3)} | ×${fmt(med(x('standards')), 3)} |`);
});

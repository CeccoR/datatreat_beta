/* This study's engines timed against the first, as gc-starts' bench.mjs times its own (the same
   chromatograms, jobs.mjs), on one thread, interleaved more finely: in each round every
   chromatogram is integrated by every engine in turn, the order rotated with the chromatogram and
   the round, so a load on the machine that changes within a round reaches every engine alike; a
   round's ratio is an engine's time over the reference's in that round (< 1: faster), the median
   over the rounds kept with its range.
     node bench.mjs DATA OUT --specs=";p2d,…;p2d,…,cache" [--fits=4] [--rounds=5] [--per=2] [--split2=REGEX]
   (a spec as engine.mjs's; the empty one: v626). Prints timings only. */
import path from 'node:path';
import { engine } from './engine.mjs';
import { jobsOf, methodAt, arg } from './jobs.mjs';

const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const specs = arg('specs', '').split(';'), rounds = Number(arg('rounds', 5));
const engines = [];
for (const s of specs) engines.push(await engine(s, path.join(OUT, 'engines')));
const jobs = jobsOf(DATA, engines[0].E, { per: Number(arg('per', 2)), fits: Number(arg('fits', 4)), re2: new RegExp(arg('split2', '^$')) });
const M = engines.map(en=> ({ 1: methodAt(en, 1), 2: methodAt(en, 2) }));
const GROUPS = { all: ()=> true, runs: j => !j.std, standards: j => j.std };
const ms = engines.map(()=> Object.fromEntries(Object.keys(GROUPS).map(g=> [g, []])));
for (let r = 0; r < rounds; r++){
  const t = engines.map(()=> Object.fromEntries(Object.keys(GROUPS).map(g=> [g, 0])));
  jobs.forEach((j, i)=>{ for (let q = 0; q < engines.length; q++){
    const k = (q + r + i) % engines.length, t0 = performance.now();
    engines[k].E.integrateChromatogram(j.t, j.y, M[k][j.split], j.plan);
    const dt = performance.now() - t0;
    for (const g in GROUPS) if (GROUPS[g](j)) t[k][g] += dt;
  } });
  engines.forEach((_, k)=>{ for (const g in GROUPS) ms[k][g].push(t[k][g]); });
}
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1], f3 = v => v.toFixed(3);
console.log(`${jobs.length} chromatograms (${arg('per', 2)} a file, noise fits capped at ${arg('fits', 4)} a gas), ${rounds} rounds interleaved; each one's time over the first's (< 1: faster)\n`);
console.log('| engine | median time | all: ×, median [min, max] | run files: × [min, max] | standards: × [min, max] |\n|---|---:|---:|---:|---:|');
engines.forEach((e, k)=>{
  const x = g => ms[k][g].map((v, r)=> v/ms[0][g][r]), cell = g =>{ const v = x(g); return `×${f3(med(v))} [${f3(Math.min(...v))}, ${f3(Math.max(...v))}]`; };
  console.log(`| ${e.spec || 'v626'} | ${(med(ms[k].all)/1000).toFixed(2)} s | ${cell('all')} | ${cell('runs')} | ${cell('standards')} |`);
});

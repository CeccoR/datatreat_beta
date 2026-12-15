/* The user's files integrated by an engine of engine.mjs, as the app integrates them (each file
   with its noise plan, gc-speed's planOf: the app's), one chromatogram after another on this
   thread (one core):
     node run.mjs OUT --spec=a,b --save=TAG [--files=REGEX] [--split2=REGEX] [--fitsx=m]
   OUT/data.bin: the files as gc-starts' run.mjs keeps them (the user's 9 run files and
   CALS_filtrato). --split2: the files run at a split of 2:1 (gc-starts' run.mjs). --fitsx: each
   chromatogram's noise fits × m (the high-precision reference: the pieces are drawn in the same
   order, so its first fits are the plan's own, then m − 1 more sets). The results are kept in
   OUT/TAG.bin (gc-starts' run.mjs's layout: [{ name, std, results, ms }]); OUT holds the user's
   data and results of them: keep it outside the repository. Prints timings and counts only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { planOf } from '../../gc-speed/scripts/lib.mjs';
import { methodAt, arg } from '../../gc-p2d-speed/scripts/jobs.mjs';
import { engine } from './engine.mjs';

const OUT = process.argv.slice(2).find(s=> !s.startsWith('--')), tag = arg('save');
if (!OUT || !tag){ console.error('node run.mjs OUT --spec=a,b --save=TAG [--files=REGEX] [--split2=REGEX] [--fitsx=m]'); process.exit(1); }
const en = await engine(arg('spec', ''), path.join(OUT, 'engines'));
const re = new RegExp(arg('files', '.')), re2 = new RegExp(arg('split2', '^$')), mult = Number(arg('fitsx', 1));
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))).filter(f=> re.test(f.name) && !f.d.error);
const out = [];
const t0 = performance.now();
for (const f of files){
  const m = methodAt(en, re2.test(f.name) ? 2 : 1), plan = planOf(en.E, f.d, f.std), results = [], ms = [];
  f.d.cols.forEach((y, c)=>{
    const p = plan[c].fits ? { ...plan[c], fits: plan[c].fits*mult } : plan[c], t1 = performance.now();
    results.push(en.E.integrateChromatogram(f.d.t, en.scale === 1 ? y : Array.from(y, v=> v*en.scale), m, p));
    ms.push(performance.now() - t1);
  });
  out.push({ name: f.name, std: f.std, results, ms });
}
fs.writeFileSync(path.join(OUT, `${tag}.bin`), v8.serialize(out));
const noise = out.flatMap(f=> f.results.map(r=> (r.diag && r.diag.noise) || {}));
const sum = k => noise.reduce((s, x)=> s + (x[k] || 0), 0);
console.log(`${tag} (${en.spec}${mult !== 1 ? `, noise fits ×${mult}` : ''}): ${out.reduce((s, f)=> s + f.results.length, 0)} chromatograms, ${((performance.now() - t0)/1000).toFixed(0)} s; noise fits ${sum('calls')}, their evaluations ${(sum('nfev')/Math.max(1, sum('calls'))).toFixed(1)} a fit`);
process.exit(0);

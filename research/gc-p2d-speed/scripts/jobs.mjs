/* The chromatograms this study times, as gc-starts' bench.mjs picks them: `per` of each file of the
   data folder, evenly spaced, each with its file's noise plan (gc-speed's planOf, the app's) capped
   at `fits` noise fits a gas, so the mix of free fits, noise fits and refits stays a real
   integration's; `split` 2 for the files whose names match re2 (run at a split of 2:1), else 1.
   And each engine's method at a split ratio (the same where its spec holds no time scale from the
   GC method). */
import { listFiles, readFile, planOf } from '../../gc-speed/scripts/lib.mjs';

export function jobsOf(DATA, E, { per = 2, fits = 4, re2 = /^$/ } = {}){
  const jobs = [];
  for (const f of listFiles(DATA)){
    const d = readFile(DATA, f.file);
    if (d.error) continue;
    const plan = planOf(E, d, f.std), n = d.cols.length, k = Math.min(per, n);
    for (let i = 0; i < k; i++){
      const c = Math.floor((i + 0.5)*n/k);
      jobs.push({ name: f.name, std: f.std, split: re2.test(f.name) ? 2 : 1, t: d.t, y: d.cols[c], plan: plan[c].fits ? { ...plan[c], fits: Math.min(plan[c].fits, fits) } : plan[c] });
    }
  }
  return jobs;
}
export function methodAt(en, split){
  if (!en.method.fit.x.vf) return en.method;
  const m = structuredClone(en.method);
  m.fit.x.vf.split = split;
  return m;
}
export const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };

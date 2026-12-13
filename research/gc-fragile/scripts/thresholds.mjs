/* The thresholds of full integrations (run.mjs without --free) against a reference's (plug.md):
     node thresholds.mjs OUT REF TAG...
   Each file's results decided as the app does (decideSeries). Per gas:
   - a run file's pooled T and U against REF's: median [min, max] of the ratio over the 9 files;
   - a standard's own T against REF's: the median ratio over the standards (with T > 0 in both);
   - the noise areas' RMS against REF's: the median ratio over the files (runs) and the standards;
   - detections: the runs detected, the decisions changed against REF, and H₂ detected in the O₂
     standards (H₂ is absent there: the false rate on real blanks; the standards whose H₂ table value
     is 0);
   - the evaluations by caller (the free fits, the noise fits, the refits) against REF's, from the
     results' diag (fit-core's FIT_STATS), and the workers' cpu against REF's.
   Prints aggregates only. */
import { decideSeries } from '../../../gc-tcd.js';
import { load, fin, med, e } from './lib.mjs';

const [OUT, REF, ...TAGS] = process.argv.slice(2);
const GAS = [['h2', 'H₂'], ['o2', 'O₂']];
const runOf = tag => load(OUT, tag).map(f=> ({ name: f.name, std: f.std, res: f.results, d: decideSeries(f.results), ms: f.ms }));
const ref = runOf(REF);
const rms = a =>{ const s = a.filter(fin); return Math.sqrt(s.reduce((q, v)=> q + v*v, 0)/s.length); };
const noiseOf = (r, g)=> (r && r.gases && r.gases[g] && r.gases[g].noise) || [];
const range = a => `×${e(med(a))} [${e(Math.min(...a))}, ${e(Math.max(...a))}]`;
const nfev = (run, ctx)=> run.reduce((s, f)=> s + f.res.reduce((q, r)=> q + ((r && r.diag && r.diag[ctx] && r.diag[ctx].nfev) || 0), 0), 0);
const cpu = run => run.reduce((s, f)=> s + f.ms.reduce((q, v)=> q + v, 0), 0);
// the O₂ standards: those whose H₂ free area is not detected in REF and whose O₂ is (CALS: 18 of 21)
const blank = (f, j)=> f.std && ref.find(x=> x.name === f.name).d[j].gases.o2.det && !(ref.find(x=> x.name === f.name).d[j].gases.h2.free > 50);

console.log(`# Thresholds against ${REF}\n`);
console.log('| run | gas | pooled T / REF\'s: median [min, max] over the run files | pooled U / REF\'s | standards\' own T / REF\'s, median | noise RMS / REF\'s: runs, standards | runs detected (of n) | decisions changed: runs, standards | H₂ detected in the O₂ standards (blanks) | evaluations / REF\'s: free, noise, refits | cpu / REF\'s |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const tag of [REF, ...TAGS]){
  const run = runOf(tag);
  for (const [g, G] of GAS){
    const T = [], U = [], own = [], nr = [], ns = [];
    let det = 0, n = 0, chR = 0, chS = 0, fp = 0, nb = 0;
    run.forEach((f, fi)=>{
      const a = ref[fi];
      if (!f.std){
        const x = f.d.find(r=> r.gases[g] && !r.own && fin(r.gases[g].T)), y = a.d.find(r=> r.gases[g] && !r.own && fin(r.gases[g].T));
        if (x && y && y.gases[g].T > 0) T.push(x.gases[g].T/y.gases[g].T);
        const xu = f.d.find(r=> r.gases[g] && !r.own && fin(r.gases[g].U)), yu = a.d.find(r=> r.gases[g] && !r.own && fin(r.gases[g].U));
        if (xu && yu) U.push(xu.gases[g].U/yu.gases[g].U);
        nr.push(rms(f.res.flatMap(r=> noiseOf(r, g)))/rms(a.res.flatMap(r=> noiseOf(r, g))));
      }
      f.d.forEach((r, j)=>{
        const x = r.gases[g], y = a.d[j].gases[g];
        if (!x || !fin(x.free)) return;
        if (f.std){ if (x.T > 0 && y.T > 0) own.push(x.T/y.T); ns.push(rms(noiseOf(f.res[j], g))/rms(noiseOf(a.res[j], g))); }
        else { n++; det += x.det; }
        if (x.det !== y.det) f.std ? chS++ : chR++;
        if (g === 'h2' && blank(f, j)){ nb++; fp += x.det; }
      });
    });
    const ev = ['free', 'noise', 'held'].map(c=> `×${e(nfev(run, c)/nfev(ref, c))}`).join(', ');
    console.log(`| ${tag} | ${G} | ${range(T)} | ${range(U)} | ×${e(med(own))} | ×${e(med(nr))}, ×${e(med(ns))} | ${det} of ${n} | ${chR}, ${chS} | ${g === 'h2' ? `${fp} of ${nb}` : ''} | ${g === 'h2' ? ev : ''} | ${g === 'h2' ? `×${e(cpu(run)/cpu(ref))}` : ''} |`);
  }
}

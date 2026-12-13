/* The two-model hybrid (plug.md §5), from two full integrations of the same files: D, the
   decision's model (its free fit's area against its own noise areas: the decision, T and U), and
   F, the reported model (its free fit's area where D detects the gas; else 0, the window shown as
   F's refit with the gas held at 0). Against S, the single model's integration, and REF (today's):
     node hybrid.mjs OUT REF S D F
   - decisions: the hybrid's against S's and REF's (changed, and of them within 15 % of T);
   - inconsistencies: detected by D while F's free area is ≤ 0 or below D's T (by how much), and
     not detected by D while F's area is above F's own pooled T;
   - the scale of U: D's areas against F's where both detect (median ratio, by gas): U is on D's
     scale while the values are F's;
   - the time: the workers' cpu of D's integration less its refits plus F's free fits and refits
     (each integration's cpu split by caller in proportion to its evaluations), against REF's and S's.
   Prints aggregates only. */
import { decideSeries } from '../../../gc-tcd.js';
import { load, fin, med, e } from './lib.mjs';

const [OUT, REF, S, D, F] = process.argv.slice(2);
const GAS = [['h2', 'H₂'], ['o2', 'O₂']];
const runOf = tag =>{ const r = load(OUT, tag); return r.map(f=> ({ name: f.name, std: f.std, res: f.results, d: decideSeries(f.results), ms: f.ms })); };
const [ref, sgl, dec, rep] = [REF, S, D, F].map(runOf);
const state = x => !x || !fin(x.free) ? '—' : x.det ? 'det' : 'not';
// cpu of an integration by caller: each chromatogram's time split by its evaluations
const cpuBy = run =>{
  const out = { free: 0, noise: 0, held: 0 };
  run.forEach(f=> f.res.forEach((r, j)=>{ const dg = (r && r.diag) || {}, tot = ['free', 'noise', 'held'].reduce((s, c)=> s + ((dg[c] && dg[c].nfev) || 0), 0); if (tot) for (const c in out) out[c] += f.ms[j]*((dg[c] && dg[c].nfev) || 0)/tot; }));
  return out;
};
console.log(`# The hybrid: decided by ${D}, reported by ${F}; against ${S} and ${REF}\n`);
console.log('| gas | decisions changed against the single model (within 15 % of T) | against today\'s | detected by D, F\'s area ≤ 0 | detected by D, F\'s area < D\'s T: n, median (T − area)/T | not detected by D, F\'s area > F\'s T | D\'s area / F\'s where both detect: runs, standards |');
console.log('|---|---:|---:|---:|---:|---:|---:|');
for (const [g, G] of GAS){
  let chS = 0, chSb = 0, chR = 0, neg = 0, low = 0, miss = 0;
  const lowBy = [], ratR = [], ratS = [];
  dec.forEach((f, fi)=> f.d.forEach((r, j)=>{
    const x = r.gases[g], y = rep[fi].d[j].gases[g], s = sgl[fi].d[j].gases[g], a = ref[fi].d[j].gases[g];
    if (!x || !fin(x.free) || !y || !fin(y.free)) return;
    if (state(x) !== state(s)){ chS++; chSb += Math.abs(s.free - s.T) <= 0.15*s.T; }
    chR += state(x) !== state(a);
    if (x.det && y.free <= 0) neg++;
    if (x.det && y.free < x.T){ low++; lowBy.push((x.T - y.free)/x.T); }
    if (!x.det && y.det) miss++;
    if (x.det && y.det && y.free > 0) (f.std ? ratS : ratR).push(x.free/y.free);
  }));
  console.log(`| ${G} | ${chS} (${chSb}) | ${chR} | ${neg} | ${low}, ${e(med(lowBy))} | ${miss} | ${e(med(ratR), 4)}, ${e(med(ratS), 4)} |`);
}
const [cR, cS, cD, cF] = [ref, sgl, dec, rep].map(cpuBy), tot = c => c.free + c.noise + c.held;
const hyb = cD.free + cD.noise + cF.free + cF.held;
console.log(`\nThe hybrid's cpu (D's free fits and noise fits, F's free fits and refits): ×${e(hyb/tot(cR))} today's, ×${e(hyb/tot(cS))} the single model's (D alone ×${e(tot(cD)/tot(cR))}, F alone ×${e(tot(cF)/tot(cR))}, the single model ×${e(tot(cS)/tot(cR))}).`);

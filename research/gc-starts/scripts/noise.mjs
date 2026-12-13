/* The estimator: the noise areas of full integrations (run.mjs without --free) against a
   reference's (the engine's), and what started their fits:
     node noise.mjs OUT REF TAG...
   The noise fits sit on the same pieces in every run (their placements are seeded by the
   chromatogram's values), so each run's noise areas are compared with the reference's, by series
   (the two instruments' run files and the standards, series.mjs), file and gas:
   - KS: the two-sample test of a file's noise areas of a gas, the pairs with p < 0.05;
   - the quantiles 5, 25, 50, 75, 95 and 99 %: the largest |Δq| against that quantile's bootstrap sd
     (the reference's areas resampled), as gc-analytic's C3 (run files);
   - a run file's pooled T (decideSeries) against the reference's: the ratio, median [min, max]
     over the files, and |ΔT| against T's bootstrap sd, the largest; the pooled U (T + 1.645 × the
     noise areas' RMS), the median ratio; each standard's own T moved by more than 1 % (of 42);
   - the decisions changed;
   - the analytic starts in the noise fits (fit-core's FIT_STATS in each result's diag): of the
     starts made, the share of the gas left out (csAbsent) and of the peaks present, by peak;
   - the noise fits' evaluations against the reference's;
   and, pooled over a series' run files (each file's areas over the reference's RMS there),
   paired (each piece's area in both runs): the ratio of the RMS (the tails weigh), of the
   interquartile range (the bulk) and of the 95th percentile (T's quantile), and the shift of the
   median (in units of the RMS), each with its 95 % interval by the paired bootstrap
   (the chromatograms resampled within their files, each with all its pieces: they share a
   background). Prints aggregates and counts only. */
import { decideSeries } from '../../../gc-tcd.js';
import { load, fin, med, quant, ks, e } from '../../gc-fragile/scripts/lib.mjs';
import { rng } from '../../gc-negpeaks/scripts/lib.mjs';
import { SERIES } from './series.mjs';

const [OUT, REF, ...TAGS] = process.argv.slice(2);
if (!TAGS.length){ console.error('node noise.mjs OUT REF TAG...'); process.exit(1); }
const GAS = [['h2', 'H₂'], ['o2', 'O₂']], QS = [0.05, 0.25, 0.5, 0.75, 0.95, 0.99], NB = 400;
const R = rng(20261213), resample = a => Array.from(a, ()=> a[Math.floor(R.u()*a.length)]);
const bootSd = (a, f, n = 300)=>{ const v = Array.from({ length: n }, ()=> f(resample(a))), m = v.reduce((s, x)=> s + x, 0)/n; return Math.sqrt(v.reduce((s, x)=> s + (x - m)**2, 0)/(n - 1)); };
const verdictT = a =>{ const s = a.filter(fin).sort((p, q)=> q - p); return s.length ? Math.max(0, s[Math.max(1, Math.floor((s.length + 1)/20)) - 1]) : NaN; };
const rms = a =>{ const s = a.filter(fin); return Math.sqrt(s.reduce((q, v)=> q + v*v, 0)/s.length); };
const noiseOf = (r, g)=> (r && r.gases && r.gases[g] && r.gases[g].noise) || [];
const runOf = tag => load(OUT, tag).map(f=> ({ ...f, d: decideSeries(f.results) }));
const ref = runOf(REF);
const range = a => a.length ? `×${e(med(a), 3)} [${e(Math.min(...a), 3)}, ${e(Math.max(...a), 3)}]` : '—';
const stat = (r, key, k)=> (r && r.diag && r.diag.noise && r.diag.noise[key] && r.diag.noise[key][k]) || 0;
// paired, by file, by chromatogram: [a, b] its pieces' areas over the reference's RMS of their file
const pairsOf = (F, g)=> F.map(([f, a])=>{
  const s = rms(a.results.flatMap(r=> noiseOf(r, g)));
  return f.results.map((r, j)=>{ const x = noiseOf(a.results[j], g), y = noiseOf(r, g); return x.map((v, i)=> [v/s, y[i]/s]).filter(([u, w])=> fin(u) && fin(w)); });
});
const iqr = a => quant(a, 0.75) - quant(a, 0.25);
const pooled = P =>{ const v = P.flat(2), a = v.map(x=> x[0]), b = v.map(x=> x[1]); return [rms(b)/rms(a), iqr(b)/iqr(a), quant(b, 0.95)/quant(a, 0.95), med(b) - med(a)]; };

console.log(`# The noise areas against ${REF}\n`);
console.log('| run | series | KS p < 0.05 (of files × gases) | max \\|Δq\\| / sd(q): H₂, O₂ | pooled T / REF\'s: H₂ | O₂ | max \\|ΔT\\| / sd(T): H₂, O₂ | pooled U / REF\'s: H₂, O₂ (median) | standards\' own T moved > 1 % | decisions changed | analytic starts in the noise fits: the gas left out; H₂, O₂, S310 | noise evaluations × |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
const rows = [];
for (const tag of TAGS){
  const run = runOf(tag);
  for (const [sname, inS] of SERIES){
    const F = run.map((f, fi)=> [f, ref[fi]]).filter(([f])=> inS(f.name)), ps = [], dq = { h2: 0, o2: 0 }, T = { h2: [], o2: [] }, U = { h2: [], o2: [] }, dT = { h2: 0, o2: 0 };
    let own = 0, ch = 0, n = 0;
    for (const [f, a] of F) for (const [g] of GAS){
      const na = a.results.flatMap(r=> noiseOf(r, g)), nb = f.results.flatMap(r=> noiseOf(r, g));
      if (!na.length) continue;
      ps.push(ks(na, nb).p);
      f.d.forEach((r, j)=>{
        const x = a.d[j].gases[g], y = r.gases[g];
        if (!x || !fin(x.free)) return;
        n++; ch += x.det !== y.det;
        if (f.std && x.T > 0 && Math.abs(y.T/x.T - 1) > 0.01) own++;
      });
      if (f.std) continue;
      dq[g] = Math.max(dq[g], ...QS.map(p=> Math.abs(quant(nb, p) - quant(na, p))/bootSd(na, x=> quant(x, p))));
      const pool = res => res.filter(r=> !r.own).flatMap(r=> noiseOf(r, g)), pa = pool(a.results), pb = pool(f.results);
      T[g].push(verdictT(pb)/verdictT(pa));
      U[g].push((verdictT(pb) + 1.645*rms(pb))/(verdictT(pa) + 1.645*rms(pa)));
      dT[g] = Math.max(dT[g], Math.abs(verdictT(pb) - verdictT(pa))/bootSd(pa, verdictT));
    }
    const sum = (k, f)=> F.reduce((s, x)=> s + x[k].results.reduce((q, r)=> q + f(r), 0), 0);
    const fits = sum(0, r=> (r.diag && r.diag.noise && r.diag.noise.calls) || 0), share = v => fits ? `${e(100*v/fits, 1)} %` : '—';
    const abs = sum(0, r=> [0, 1, 2].reduce((q, k)=> q + stat(r, 'csAbsent', k), 0)), made = sum(0, r=> [0, 1, 2].reduce((q, k)=> q + stat(r, 'cs', k), 0));
    const by = [0, 1, 2].map(k=> sum(0, r=> stat(r, 'cs', k)) - sum(0, r=> stat(r, 'csAbsent', k))), nfev = r => (r.diag && r.diag.noise && r.diag.noise.nfev) || 0;
    const isStd = F.every(([f])=> f.std);
    console.log(`| ${tag} | ${sname} | ${ps.filter(p=> p < 0.05).length} of ${ps.length} | ${isStd ? '—' : `${e(dq.h2)}, ${e(dq.o2)}`} | ${range(T.h2)} | ${range(T.o2)} | ${isStd ? '—' : `${e(dT.h2)}, ${e(dT.o2)}`} | ${isStd ? '—' : `×${e(med(U.h2), 3)}, ×${e(med(U.o2), 3)}`} | ${isStd ? `${own} of ${2*F.reduce((q, [f])=> q + f.results.length, 0)}` : '—'} | ${ch} of ${n} | ${made ? `${share(abs)}; ${by.map(share).join(', ')}` : '—'} | ×${e(sum(0, nfev)/sum(1, nfev))} |`);
    if (!isStd) for (const [g, G] of GAS){
      const P = pairsOf(F, g), v = pooled(P), boot = Array.from({ length: NB }, ()=> pooled(P.map(resample)));
      const ci = j =>{ const b = boot.map(x=> x[j]); return `${e(v[j], 3)} [${e(quant(b, 0.025), 3)}, ${e(quant(b, 0.975), 3)}]`; };
      rows.push(`| ${tag} | ${sname} | ${G} | ${P.flat(2).length} | ${ci(0)} | ${ci(1)} | ${ci(2)} | ${ci(3)} |`);
    }
  }
}
console.log('\n(The analytic starts: those analyticStart made in the noise fits, against the noise fits (fitPeaks calls): a fit makes one for its robust pass and one for a restart.)');
console.log('\n## Pooled over a series\' run files, paired: new against the reference, with the 95 % interval of the paired bootstrap\n');
console.log('| run | series | gas | pieces | RMS ratio | IQR ratio | 95th percentile ratio | median shift / RMS |\n|---|---|---|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(r);

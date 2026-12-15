/* A candidate's full integration against the reference's, piece by piece (run.mjs's or gc-starts'
   run.mjs's OUT/TAG.bin; the files matched by name, so a subset of the files will do):
     node paired.mjs OUT REF TAG...
   The noise fits sit on the same pieces in every run (their placements are seeded by the
   chromatogram's values), so each piece's noise area is paired with the reference's. For each run
   and series (the two instruments' run files, the standards):
   - the pieces whose area moved by more than 1e−6 of the file's noise RMS, and the moves' median
     and 95th percentile in that RMS;
   - the run files' pooled T and U (decideSeries) over the reference's: median [min, max] over
     the files; the standards' own T and U the same;
   - the decisions changed (det), the noise fits' evaluations (the results' fit-core counts) and
     the cpu (each chromatogram's time, not interleaved: bench.mjs times) over the reference's;
   and pooled over a series' run files (each piece's area over its file's reference RMS), paired:
   the ratios of the RMS, of the interquartile range and of the 95th percentile, and the median's
   shift in RMS, with the 95 % interval of the paired bootstrap (the chromatograms resampled
   within their files, each with all its pieces). Prints aggregates and counts only. */
import { decideSeries } from '../../../gc-tcd.js';
import { load, fin, med, quant, e } from '../../gc-fragile/scripts/lib.mjs';
import { rng } from '../../gc-negpeaks/scripts/lib.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';

const [OUT, REF, ...TAGS] = process.argv.slice(2);
if (!TAGS.length){ console.error('node paired.mjs OUT REF TAG...'); process.exit(1); }
const GAS = ['h2', 'o2'], NB = 400, R = rng(20261215);
const resample = a => Array.from(a, ()=> a[Math.floor(R.u()*a.length)]);
const rms = a =>{ const s = a.filter(fin); return Math.sqrt(s.reduce((q, v)=> q + v*v, 0)/s.length); };
const iqr = a => quant(a, 0.75) - quant(a, 0.25);
const noiseOf = (r, g)=> (r && r.gases && r.gases[g] && r.gases[g].noise) || [];
// decideSeries's threshold T (the k-th largest, k = ⌊(N + 1)/20⌋, at least 0) and limit U = T + 1.645 × the RMS
const verdict = areas =>{
  const a = areas.filter(fin).sort((p, q)=> q - p), N = a.length;
  if (!N) return { T: NaN, U: NaN };
  const T = Math.max(0, a[Math.max(1, Math.floor((N + 1)/20)) - 1]);
  return { T, U: T + 1.645*rms(a) };
};
const range = a =>{ const v = a.filter(fin); return v.length ? `×${e(med(v), 3)} [${e(Math.min(...v), 3)}, ${e(Math.max(...v), 3)}]` : '—'; };
const ref = Object.fromEntries(load(OUT, REF).map(f=> [f.name, { ...f, d: decideSeries(f.results) }]));
const nfev = f => f.results.reduce((s, r)=> s + ((r.diag && r.diag.noise && r.diag.noise.nfev) || 0), 0);
const cpu = f => f.ms.reduce((s, v)=> s + v, 0);
const pooled = P =>{ const v = P.flat(), a = v.map(x=> x[0]), b = v.map(x=> x[1]); return [rms(b)/rms(a), iqr(b)/iqr(a), quant(b, 0.95)/quant(a, 0.95), med(b) - med(a)]; };

console.log(`# Noise areas, piece by piece, against ${REF}\n`);
console.log('| run | series | pieces moved | move / RMS: median, 95th pct | T / REF: H₂ | O₂ | U / REF: H₂ | O₂ | decisions changed | noise evaluations × | cpu × |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
const rows = [];
for (const tag of TAGS){
  const run = load(OUT, tag).filter(f=> ref[f.name]).map(f=> ({ ...f, d: decideSeries(f.results), a: ref[f.name] }));
  for (const [sname, inS] of SERIES){
    const F = run.filter(f=> inS(f.name));
    if (!F.length) continue;
    const moves = [], T = { h2: [], o2: [] }, U = { h2: [], o2: [] };
    let moved = 0, pieces = 0, ch = 0, n = 0;
    for (const f of F) for (const g of GAS){
      const s = rms(f.a.results.flatMap(r=> noiseOf(r, g)));
      f.results.forEach((r, j)=>{ const x = noiseOf(f.a.results[j], g), y = noiseOf(r, g); x.forEach((v, i)=>{ if (!fin(v) || !fin(y[i])) return; pieces++; const d = Math.abs(y[i] - v)/s; moves.push(d); moved += d > 1e-6; }); });
      f.d.forEach((r, j)=>{
        const x = f.a.d[j] && f.a.d[j].gases[g], y = r && r.gases[g];
        if (!x || !y || !fin(x.free)) return;
        n++; ch += x.det !== y.det;
      });
      // the thresholds: a run file's pooled one (its chromatograms not on their own), each standard's own
      const sets = f.std ? f.results.map((r, j)=> [noiseOf(f.a.results[j], g), noiseOf(r, g)])
        : [[f.a.results, f.results].map(rs=> rs.filter(r=> r && !r.own).flatMap(r=> noiseOf(r, g)))];
      for (const [a, b] of sets){
        const va = verdict(a), vb = verdict(b);
        T[g].push(vb.T/va.T); U[g].push(vb.U/va.U);
      }
    }
    console.log(`| ${tag} | ${sname} | ${moved} of ${pieces} | ${e(med(moves), 3)}, ${e(quant(moves, 0.95), 3)} | ${range(T.h2)} | ${range(T.o2)} | ${range(U.h2)} | ${range(U.o2)} | ${ch} of ${n} | ×${e(F.reduce((s, f)=> s + nfev(f), 0)/F.reduce((s, f)=> s + nfev(f.a), 0), 3)} | ×${e(F.reduce((s, f)=> s + cpu(f), 0)/F.reduce((s, f)=> s + cpu(f.a), 0), 3)} |`);
    if (F.every(f=> f.std)) continue;
    for (const g of GAS){
      const P = F.map(f=>{
        const s = rms(f.a.results.flatMap(r=> noiseOf(r, g)));
        return f.results.map((r, j)=>{ const x = noiseOf(f.a.results[j], g), y = noiseOf(r, g); return x.map((v, i)=> [v/s, y[i]/s]).filter(([u, w])=> fin(u) && fin(w)); });
      });
      const v = pooled(P.flat()), boot = Array.from({ length: NB }, ()=> pooled(P.flatMap(resample)));
      const ci = k =>{ const b = boot.map(x=> x[k]); return `${e(v[k], 3)} [${e(quant(b, 0.025), 3)}, ${e(quant(b, 0.975), 3)}]`; };
      rows.push(`| ${tag} | ${sname} | ${g === 'h2' ? 'H₂' : 'O₂'} | ${P.flat(2).length} | ${ci(0)} | ${ci(1)} | ${ci(2)} | ${ci(3)} |`);
    }
  }
}
console.log('\n(T, U: a run file\'s pooled ones, each standard\'s own, as decideSeries makes them.)');
console.log('\n## The noise fits\' passes (engine.mjs\'s nStat counters, where the run has them)\n');
console.log('| run | series | noise areas | evaluations an area | robust pass | least squares | χ²ᵣ > 4 restarts (won) | rebounds | glitch zones |\n|---|---|---:|---:|---:|---:|---:|---:|---:|');
for (const tag of [REF, ...TAGS]) for (const [sname, inS] of SERIES){
  const D = load(OUT, tag).filter(f=> inS(f.name) && (tag === REF || ref[f.name])).flatMap(f=> f.results.map(r=> ({ ...(r && r.diag && r.diag.noise),
    areas: GAS.reduce((q, g)=> q + noiseOf(r, g).length, 0) })));
  // a fit: a noise area (a fitPeaks call is counted again for its rebound; nBoth's one fit gives two areas)
  const sum = k => D.reduce((q, x)=> q + (x[k] || 0), 0), n = sum('areas');
  if (!n) continue;
  const per = k => e(sum(k)/n, 1), pct = k => `${e(100*sum(k)/n, 1)} %`;
  console.log(`| ${tag} | ${sname} | ${n} | ${per('nfev')} | ${D.some(x=> 'rob' in x) ? per('rob') : '—'} | ${D.some(x=> 'lin' in x) ? per('lin') : '—'} | ${D.some(x=> 'rs' in x) ? `${pct('rs')} (${pct('rsWon')})` : '—'} | ${pct('reb')} | ${pct('excl')} |`);
}
console.log('\n## Pooled over a series\' run files, paired, with the 95 % interval of the paired bootstrap\n');
console.log('| run | series | gas | pieces | RMS ratio | IQR ratio | 95th percentile ratio | median shift / RMS |\n|---|---|---|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(r);

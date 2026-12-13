/* Two full integrations (run.mjs without --free) compared on what the app reports: each file's
   results decided (decideSeries: the free fit's area where detected; a window with a gas not
   detected shown as its refit with that gas held at 0, so that the O₂ standards report O₂ from the
   refit without H₂), per set (runs, standards) and gas: the reported areas moved by ≥ 0.1 and ≥ 1
   of their sd, the decisions changed, the thresholds T and limits U moved (|Δ| / T: a run file's
   pooled one, each standard's own), the fits shown with S310 < 0 (the noise fits keep their areas
   only: their S310 is not seen), and the time (the workers' cpu, against A's).
     node full.mjs OUT A B...
   Prints aggregates only. */
import { decideSeries } from '../../../gc-tcd.js';
import { load, fin, e } from './lib.mjs';

const [OUT, A, ...BS] = process.argv.slice(2);
const dec = tag => load(OUT, tag).map(f=> ({ name: f.name, std: f.std, d: decideSeries(f.results), ms: f.ms }));
const a = dec(A);
console.log(`# Reported results: ${BS.join(', ')} against ${A}\n`);
console.log('| run | set | gas | reported areas moved ≥ 0.1 sd, ≥ 1 sd | max \\|Δ\\| / sd | decisions changed | T moved > 1 %: of, max \\|ΔT\\| / T | U moved > 1 %, max \\|ΔU\\| / U | S310 < 0 shown | cpu, total × |');
console.log('|---|---|---|---:|---:|---:|---:|---:|---:|---:|');
for (const B of BS){
  const b = dec(B);
  for (const [s, inS] of [['runs', f => !f.std], ['standards', f => f.std]]) for (const g of ['h2', 'o2']){
    const z = [], T = [], U = [];
    let ch = 0, s310 = 0, ca = 0, cb = 0;
    a.forEach((f, fi)=>{
      if (!inS(f)) return;
      ca += f.ms.reduce((q, v)=> q + v, 0); cb += b[fi].ms.reduce((q, v)=> q + v, 0);
      const seen = new Set();
      f.d.forEach((r, j)=>{
        const x = r.gases[g], y = b[fi].d[j].gases[g];
        if (!x || !fin(x.free)) return;
        if (x.sd > 0) z.push(Math.abs(y.area - x.area)/x.sd);
        ch += x.det !== y.det || x.sus !== y.sus;
        s310 += g === 'o2' && b[fi].d[j].windows[0].peaks[2].area < 0;
        const key = f.std || r.own ? `${j}` : 'pool';
        if (seen.has(key) || !(x.T > 0)) return;
        seen.add(key);
        T.push(Math.abs(y.T - x.T)/x.T);
        if (fin(x.U) && fin(y.U)) U.push(Math.abs(y.U - x.U)/x.U);
      });
    });
    console.log(`| ${B} | ${s} | ${g === 'h2' ? 'H₂' : 'O₂'} | ${z.filter(v=> v >= 0.1).length}, ${z.filter(v=> v >= 1).length} of ${z.length} | ${e(Math.max(...z))} | ${ch} | ${T.filter(v=> v > 0.01).length} of ${T.length}, ${e(Math.max(...T), 3)} | ${U.filter(v=> v > 0.01).length} of ${U.length}, ${U.length ? e(Math.max(...U), 3) : '—'} | ${g === 'o2' ? s310 : ''} | ${g === 'h2' ? `×${e(cb/ca)}` : ''} |`);
  }
}

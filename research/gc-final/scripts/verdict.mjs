/* A configuration's full integration against v626's, by series (README §5):
     node verdict.mjs OUT REF TAG...     (REF: v626's full run, core; TAG: full-…)
   Each file's results decided as the app does (decideSeries). By series (A, B: their run files; the
   standards), for each TAG:
   - the free fits' χ²ᵣ (median) and the fits with χ²ᵣ > 4;
   - each gas's pooled T and U against REF's (a run file's: the ratio, median [min, max] over the
     series' files; the standards: each one's own T, the median ratio);
   - the reported areas moved by ≥ 0.1 and ≥ 1 of REF's sd, and the median change (% of REF's area,
     both detected); the decisions changed;
   - the workers' cpu against REF's;
   and the six largest standards one by one (the 3 H₂ standards' H₂, the 3 largest O₂ standards' O₂):
   the reported area against REF's (%, and in REF's sd) and the free fit's χ²ᵣ, REF's and each TAG's.
   Prints aggregates only. */
import { decideSeries } from '../../../gc-tcd.js';
import { load, fin, med, e } from '../../gc-fragile/scripts/lib.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';

const [OUT, REF, ...TAGS] = process.argv.slice(2);
const GAS = [['h2', 'H₂'], ['o2', 'O₂']];
const dec = tag => load(OUT, tag).map(f=> ({ name: f.name, std: f.std, d: decideSeries(f.results), ms: f.ms }));
const a = dec(REF), SER = SERIES.map(([n, t])=> [n.split(' ')[0], t]);
const rng = v => v.length ? `×${e(med(v), 3)} [${e(Math.min(...v), 3)}, ${e(Math.max(...v), 3)}]` : '—';
console.log(`# ${TAGS.join(', ')} against ${REF}, by series\n`);
console.log('| run | series | χ²ᵣ median (> 4) | H₂: T / REF\'s | U | O₂: T / REF\'s | U | reported H₂ moved ≥ 0.1, ≥ 1 sd (of n); median change | reported O₂ | decisions changed: H₂, O₂ | cpu × |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const tag of TAGS){
  const b = dec(tag);
  for (const [s, inS] of SER){
    const F = a.map((f, fi)=> [f, b[fi]]).filter(([f])=> inS(f.name)), chi = [], cell = {};
    let ca = 0, cb = 0;
    for (const [f, g] of F){ ca += f.ms.reduce((q, v)=> q + v, 0); cb += g.ms.reduce((q, v)=> q + v, 0); g.d.forEach(r=> chi.push(r.windows[0].chi2r)); }
    for (const [gas] of GAS){
      const T = [], U = [], z = [], rel = [];
      let ch = 0;
      for (const [f, g] of F){
        const seen = new Set();
        f.d.forEach((r, j)=>{
          const x = r.gases[gas], y = g.d[j].gases[gas];
          if (!x || !y) return;
          if (x.sd > 0) z.push(Math.abs(y.area - x.area)/x.sd);
          if (x.det && y.det && x.area) rel.push(100*(y.area/x.area - 1));
          ch += x.det !== y.det;
          const key = f.std || r.own ? `${j}` : 'pool';
          if (seen.has(key) || !(x.T > 0)) return;
          seen.add(key); T.push(y.T/x.T);
          if (fin(x.U) && fin(y.U) && x.U > 0) U.push(y.U/x.U);
        });
      }
      cell[gas] = { T: rng(T), U: U.length ? `×${e(med(U), 3)}` : '—', moved: `${z.filter(v=> v >= 0.1).length}, ${z.filter(v=> v >= 1).length} (${z.length}); ${e(med(rel), 3)} %`, ch };
    }
    console.log(`| ${tag} | ${s} | ${e(med(chi), 3)} (${chi.filter(v=> v > 4).length}) | ${cell.h2.T} | ${cell.h2.U} | ${cell.o2.T} | ${cell.o2.U} | ${cell.h2.moved} | ${cell.o2.moved} | ${cell.h2.ch}, ${cell.o2.ch} | ×${e(cb/ca)} |`);
  }
}
// the six largest standards
const S0 = a.find(f=> f.std), SB = TAGS.map(t=> dec(t).find(f=> f.std));
const big = [...S0.d.map((r, j)=> [j, 0, r.gases.h2.area]).filter(v=> v[2] > 10000), ...S0.d.map((r, j)=> [j, 1, r.gases.o2.area]).sort((u, v)=> v[2] - u[2]).slice(0, 3)];
console.log(`\n## The six largest standards: the reported area against ${REF}'s (%, in its sd) and the free fit's χ²ᵣ\n`);
console.log(`| standard | gas | ${REF}: area, χ²ᵣ | ${TAGS.map(t=> `${t}: ΔA %, sd; χ²ᵣ`).join(' | ')} |\n|---|---|---:|${TAGS.map(()=> '---:').join('|')}|`);
for (const [j, k, area] of big){
  const gas = GAS[k][0], x = S0.d[j].gases[gas];
  const cells = SB.map(f=>{ const y = f.d[j].gases[gas]; return `${e(100*(y.area/x.area - 1), 3)} %, ${e((y.area - x.area)/x.sd, 1)}; ${e(f.d[j].windows[0].chi2r, 3)}`; });
  console.log(`| #${j + 1} | ${GAS[k][1]} | ${e(area, 0)}, ${e(S0.d[j].windows[0].chi2r, 3)} | ${cells.join(' | ')} |`);
}

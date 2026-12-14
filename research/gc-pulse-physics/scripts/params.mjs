/* The fitted tails read physically (README §3.2): every shape here draws its tails as (1 − w2)·Exp(τ1) + w2·Exp(τ2),
   which is the same family as Exp(τ1) ⊗ ((1 − w)δ + w·Exp(c)) with c = τ2 and w = w2·(1 − τ1/τ2): the injection's
   washout τ1 for every molecule, then a slow fraction w held once more for c (the column). By run, series and gas
   (peaks ≥ 10 sd; the standards' large peaks): σ, τ1 (and over V/F), τ2, w2, w, and B over A with its 95 % interval
   (a two-stage bootstrap: the files, then the chromatograms in each), Δσ² = σ_B² − σ_A², τ1's slope with the area
   in each series (d ln τ1 / d ln A, least squares); for the O₂ standards, Spearman ρ of τ1, w2 and w with O₂'s area.
     node params.mjs OUT --runs=f0,f-p2d+tolF6+rebound+cs+csWinSteps+vfT1+vfsd0.1 [--boot=1000]
   Prints aggregates only. */
import { load, flat, med, quant, strideOf } from '../../gc-fragile/scripts/lib.mjs';
import { seriesOf, vfOf, resample, lcg, fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], RUNS = arg('runs', 'f0').split(','), NB = +arg('boot', 1000), rnd = lcg(20261214);
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k)=>{ r[i] = k; }); return r; };
const rho = (a, b)=>{ const x = rank(a), y = rank(b), n = a.length, mx = (n - 1)/2; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < n; i++){ sxy += (x[i] - mx)*(y[i] - mx); sxx += (x[i] - mx)**2; syy += (y[i] - mx)**2; } return sxy/Math.sqrt(sxx*syy); };
const SEL = [()=> true, ()=> true, (w, k)=> k === 0 ? w.peaks[0].area > 1e4 : k === 1 ? w.peaks[1].area > 1000 : true];
console.log('| run | peak | series | n | σ (s) | τ1 (s) | τ1 / V/F | τ2 (s) | w2 | w = w2(1 − τ1/τ2) |\n|---|---|---|---:|---:|---:|---:|---:|---:|---:|');
for (const tag of RUNS){
  const R = flat(load(OUT, tag)).filter(x=> x.w && x.w.p);
  for (const [g, k] of [['H₂', 0], ['O₂', 1], ['S310', 2]]){
    const rows = [0, 1, 2].map(s=>{
      const P = R.filter(x=> seriesOf(x.file) === s && x.w.peaks[k].area >= 10*x.w.peaks[k].sd && SEL[s](x.w, k));
      if (!P.length) return null;
      const st = strideOf(P[0].w), v = (x, i)=> x.w.p[st*k + i];
      const q = P.map(x=>{ const sg = Math.exp(v(x, 2)), t1 = sg*Math.exp(v(x, 5)), t2 = t1 + sg*Math.exp(v(x, 6)), w2 = v(x, 7); return { sg, t1, r1: t1/vfOf(x.file), t2, w2, w: w2*(1 - t1/t2), A: x.w.peaks[k].area, file: x.file }; });
      return { s, q, m: Object.fromEntries(['sg', 't1', 'r1', 't2', 'w2', 'w'].map(c=> [c, med(q.map(o=> o[c]))])) };
    });
    for (const r of rows.filter(Boolean)) console.log(`| ${tag} | ${g} | ${['A', 'B', 'standards'][r.s]} | ${r.q.length} | ${fmt(r.m.sg)} | ${fmt(r.m.t1)} | ${fmt(r.m.r1, 2)} | ${fmt(r.m.t2)} | ${fmt(r.m.w2)} | ${fmt(r.m.w)} |`);
    if (rows[0] && rows[1]){
      const [a, b] = rows, draws = Array.from({ length: NB }, ()=>{ const qa = resample(a.q, o=> o.file, rnd), qb = resample(b.q, o=> o.file, rnd); return c => c === 'ds2' ? med(qb.map(o=> o.sg))**2 - med(qa.map(o=> o.sg))**2 : med(qb.map(o=> o[c]))/med(qa.map(o=> o[c])); });
      const ci = c =>{ const v = draws.map(f=> f(c)), x = c === 'ds2' ? b.m.sg**2 - a.m.sg**2 : b.m[c]/a.m[c], d = c === 'ds2' ? 3 : 2; return `${c === 'ds2' ? '' : '×'}${fmt(x, d)} [${fmt(quant(v, 0.025), d)}, ${fmt(quant(v, 0.975), d)}]`; };
      const slope = q =>{ const x = q.map(o=> Math.log(o.A)), y = q.map(o=> Math.log(o.t1)), mx = x.reduce((u, v)=> u + v, 0)/x.length, my = y.reduce((u, v)=> u + v, 0)/y.length; let sxy = 0, sxx = 0; x.forEach((v, i)=>{ sxy += (v - mx)*(y[i] - my); sxx += (v - mx)**2; }); return sxy/sxx; };
      console.log(`| ${tag} | ${g} | B over A | | ${ci('sg')} | ${ci('t1')} | | ${ci('t2')} | ${ci('w2')} | ${ci('w')} |`);
      console.log(`| ${tag} | ${g} | B − A: Δσ² (s²); τ1's slope with the area, A / B | | ${ci('ds2')} | ${fmt(slope(a.q), 2)} / ${fmt(slope(b.q), 2)} | | | | |`);
    }
    if (k === 1 && rows[2]){ const q = rows[2].q, A = q.map(o=> o.A); console.log(`| ${tag} | O₂ standards: ρ with the area | | ${q.length} | ${fmt(rho(A, q.map(o=> o.sg)), 2)} | ${fmt(rho(A, q.map(o=> o.t1)), 2)} | | ${fmt(rho(A, q.map(o=> o.t2)), 2)} | ${fmt(rho(A, q.map(o=> o.w2)), 2)} | ${fmt(rho(A, q.map(o=> o.w)), 2)} |`); }
  }
}

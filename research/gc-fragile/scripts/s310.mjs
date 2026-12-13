/* Part B: the system peak S310 in the free fits, and the user's account of it (O₂ that has
   permeated into the column: always positive, of a nearly constant area, of O₂'s shape).
     node s310.mjs DATA OUT FREE BOUND TIED
   FREE, BOUND, TIED: free-fit runs (run.mjs --free) of the engine as it is, with S310's area ≥ 0
   (bound), and with S310's shape tied to O₂'s (tied, its area free). Prints aggregates, file and
   injection names only.
   The likelihood-ratio statistics take the fit's own residual variance (χ²ᵣ) and the noise's
   correlation: the detector smooths it, so S310's directions take 2.75 times the variance white
   noise gives them (inflation.mjs: 2.65 by the fits' residuals, 2.84 by the clean stretches), and
   the points count as N/2.75 independent ones. */
import fs from 'node:fs';
import path from 'node:path';
import { decodeText } from '../../../textdata.js';
import { readGc } from '../../../gc-model.js';
import { listFiles, readFile } from '../../gc-speed/scripts/lib.mjs';
import { alignStandards, kOfRuns } from '../../gc-negpeaks/scripts/downstream.mjs';
import { load, flat, fin, e, med, quant, mean, sdOf } from './lib.mjs';

const [DATA, OUT, FREE, BOUND, TIED] = process.argv.slice(2);
const INFL = 2.75, CHI6 = 12.59;
const F = flat(load(OUT, FREE)), B = flat(load(OUT, BOUND)), T = flat(load(OUT, TIED));
const files = [...new Set(F.map(x=> x.file))];

// the points each fit took (the window's finite points less its spikes and excluded zones)
const data = Object.fromEntries(listFiles(DATA).map(f=> [f.name, readFile(DATA, f.file)]));
const nPts = x =>{
  const d = data[x.file], y = d.cols[x.j], sp = new Set(x.w.spikes);
  let n = 0;
  for (let i = 0; i < d.t.length; i++){ const t = d.t[i]; if (t >= 268 && t <= 326 && fin(y[i]) && !sp.has(t) && !x.w.excluded.some(([a, b])=> t >= a && t <= b)) n++; }
  return n;
};
// the tables: injection times; the standards' gas by alignment (gc-negpeaks)
const tableOf = name =>{
  const f = fs.readdirSync(DATA).find(x=> x === `${name}.csv` || x === `${name} (1).csv`);
  if (!f) return null;
  const t = readGc(decodeText(new Uint8Array(fs.readFileSync(path.join(DATA, f)))), true);
  return t.error ? null : { injDates: t.injDates.map(Number), h2: t.gas.h2 ? Array.from(t.gas.h2) : null, o2: t.gas.o2 ? Array.from(t.gas.o2) : null, names: t.names };
};
const tables = Object.fromEntries(files.map(f=> [f, tableOf(f)]));
const byFile = f => F.filter(x=> x.file === f);
const fl = files.map(f=> ({ name: f, cal: /^CALS/i.test(f), table: tables[f], n: byFile(f).length }));
const kH = kOfRuns(fl, fi=> byFile(files[fi]).map(x=> ({ H2: x.w ? x.w.peaks[0].area : NaN })));
const kind = {};
for (const f of fl.filter(f=> f.cal && f.table)){
  const std = alignStandards(f.table, byFile(f.name).map(x=> ({ H2: x.w ? x.w.peaks[0].area : 0, O2: x.w ? x.w.peaks[1].area : 0 })), kH);
  std.forEach(s=> { kind[`${f.name}#${s.i}`] = s.gas; });
}
const group = x => !x.std ? 'runs' : kind[`${x.file}#${x.j}`] === 'O2' ? 'O₂ standards' : kind[`${x.file}#${x.j}`] === 'H2' ? 'H₂ standards' : 'other standards';
const ok = F.map((x, i)=> x.w && x.w.p && B[i].w && B[i].w.p && T[i].w && T[i].w.p ? i : -1).filter(i=> i >= 0);
const S = i => F[i].w.peaks[2], O = i => F[i].w.peaks[1];
const GROUPS = ['runs', 'H₂ standards', 'O₂ standards'];

/* 1. The sign */
console.log(`# S310 (${ok.length} free fits)\n\n## 1. Its sign\n`);
console.log('| group | n | S310 area: median [5 %, 95 %] | its sd, median | < 0 | < 0 by 2 sd | < 0 by 3 sd | well defined (\\|area\\| ≥ 5 sd) | of them < 0 |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const g of GROUPS){
  const I = ok.filter(i=> group(F[i]) === g), a = I.map(i=> S(i).area), z = I.map(i=> S(i).area/S(i).sd);
  console.log(`| ${g} | ${I.length} | ${e(med(a), 1)} [${e(quant(a, 0.05), 1)}, ${e(quant(a, 0.95), 1)}] | ${e(med(I.map(i=> S(i).sd)), 2)} | ${a.filter(v=> v < 0).length} | ${z.filter(v=> v < -2).length} | ${z.filter(v=> v < -3).length} | ${z.filter(v=> Math.abs(v) >= 5).length} | ${z.filter(v=> v <= -5).length} |`);
}
// the negative ones: what the fit does there, and what holding S310 ≥ 0 costs
const LIMS = { ls: [Math.log(0.15), Math.log(1.2)], lr1: [Math.log(0.05), Math.log(3)], lr2: [Math.log(0.5), Math.log(8)], w2: [0, 0.5], fc: [0, 0.9] };
const IN = { ls: 2, fc: 4, lr1: 5, lr2: 6, w2: 7 };
const atLim = (p, k)=> Object.entries(LIMS).filter(([c, [lo, hi]])=> Math.min(p[8*k + IN[c]] - lo, hi - p[8*k + IN[c]]) < 1e-6*(hi - lo)).map(([c])=> c);
const lr = i =>{ const n = nPts(F[i]); return { n, lr: n*(B[i].w.chi2r - F[i].w.chi2r)/F[i].w.chi2r/INFL, same: JSON.stringify(F[i].w.excluded) === JSON.stringify(B[i].w.excluded) }; };
console.log('\nThe fits with S310 < 0 against those with S310 > 0 (medians), and S310 held ≥ 0 (bound): the likelihood ratio 2Δcost of the data, adjusted (χ²ᵣ, ×2.75), against χ²(1) 95 % = 3.84.\n');
console.log('| group | S310 | n | S310 σ (s) | S310 τ₂ (s) | S310 at a shape limit | step h | O₂ area | χ²ᵣ | bound: S310 area | bound: LR adj. median, > 3.84 | bound: Δ O₂ / sd O₂, median [max] | bound: Δ step h |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const g of GROUPS) for (const [lab, f] of [['< 0', v=> v < 0], ['> 0', v=> v > 0]]){
  const I = ok.filter(i=> group(F[i]) === g && f(S(i).area));
  if (!I.length) continue;
  const L = I.map(lr);
  console.log(`| ${g} | ${lab} | ${I.length} | ${e(med(I.map(i=> S(i).params.sigma)))} | ${e(med(I.map(i=> S(i).params.tau2)), 1)} | ${I.filter(i=> atLim(F[i].w.p, 2).length).length} | ${e(med(I.map(i=> F[i].w.steps[0].h)), 1)} | ${e(med(I.map(i=> O(i).area)), 0)} | ${e(med(I.map(i=> F[i].w.chi2r)))} | ${e(med(I.map(i=> B[i].w.peaks[2].area)), 2)} | ${e(med(L.map(x=> x.lr)), 2)}, ${L.filter(x=> x.lr > 3.84).length} | ${e(med(I.map(i=> Math.abs(B[i].w.peaks[1].area - O(i).area)/O(i).sd)), 2)} [${e(Math.max(...I.map(i=> Math.abs(B[i].w.peaks[1].area - O(i).area)/O(i).sd)), 1)}] | ${e(med(I.map(i=> B[i].w.steps[0].h - F[i].w.steps[0].h)), 2)} |`);
}
// S310 against the step, O₂'s tail and the baseline's slope, across the fits (Spearman)
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k)=> { r[i] = k; }); return r; };
const pearson = (a, b)=>{ const ma = mean(a), mb = mean(b); let s = 0, sa = 0, sb = 0; a.forEach((v, i)=>{ s += (v - ma)*(b[i] - mb); sa += (v - ma)**2; sb += (b[i] - mb)**2; }); return s/Math.sqrt(sa*sb); };
const spear = (a, b)=> pearson(rank(a), rank(b));
console.log('\nS310\'s area against the other components, within each group (Spearman ρ):\n');
console.log('| group | step h | O₂ area | O₂ w2 (its long tail\'s weight) | O₂ τ₂ | baseline slope | S310 σ |');
console.log('|---|---:|---:|---:|---:|---:|---:|');
for (const g of GROUPS){
  const I = ok.filter(i=> group(F[i]) === g), a = I.map(i=> S(i).area);
  const nb = F[I[0]].w.p.length;
  console.log(`| ${g} | ${e(spear(a, I.map(i=> F[i].w.steps[0].h)))} | ${e(spear(a, I.map(i=> O(i).area)))} | ${e(spear(a, I.map(i=> O(i).params.w2)))} | ${e(spear(a, I.map(i=> O(i).params.tau2)))} | ${e(spear(a, I.map(i=> F[i].w.p[nb - 1])))} | ${e(spear(a, I.map(i=> S(i).params.sigma)))} |`);
}

/* 2. A constant area? */
console.log('\n## 2. Its area: how constant\n');
console.log('Within a series: the injections\' sd against the fits\' own sd (median); the trend against the injection\'s position and its time (slope over the series, in sd of the series, and its t); against the sample\'s O₂ (Spearman ρ).\n');
console.log('| file | n | median | mean ± sd | CV | sd / fit sd | trend by position: total change / sd, t | by time: t | ρ with O₂ area |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
const slope = (x, y)=>{ const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0; x.forEach((v, i)=>{ sxy += (v - mx)*(y[i] - my); sxx += (v - mx)**2; }); const b = sxy/sxx, r = y.map((v, i)=> v - my - b*(x[i] - mx)); const s2 = r.reduce((q, v)=> q + v*v, 0)/(x.length - 2); return { b, t: b/Math.sqrt(s2/sxx) }; };
const rows = [];
for (const f of files){
  const I = ok.filter(i=> F[i].file === f);
  for (const g of GROUPS){
    const J = I.filter(i=> group(F[i]) === g);
    if (J.length < 3) continue;
    const a = J.map(i=> S(i).area), pos = J.map(i=> F[i].j), tb = tables[f], time = tb && tb.injDates.length >= Math.max(...pos) + 1 ? pos.map(j=> tb.injDates[j]) : null;
    const s = slope(pos, a), st = time ? slope(time, a) : null, sd = sdOf(a);
    const row = { f, g, n: J.length, med: med(a), mean: mean(a), sd, fitSd: med(J.map(i=> S(i).sd)), flow: /1sccm/.test(f) };
    rows.push(row);
    console.log(`| ${f.slice(0, 36)}${g === 'runs' ? '' : ` (${g})`} | ${J.length} | ${e(row.med, 1)} | ${e(row.mean, 1)} ± ${e(sd, 1)} | ${e(sd/Math.abs(row.mean))} | ${e(sd/row.fitSd, 1)} | ${e(s.b*(Math.max(...pos) - Math.min(...pos))/sd)}, ${e(s.t, 1)} | ${st ? e(st.t, 1) : '—'} | ${e(spear(a, J.map(i=> O(i).area)))} |`);
  }
}
const runRows = rows.filter(r=> r.g === 'runs');
console.log(`\nAcross the run series: the series' medians ${e(Math.min(...runRows.map(r=> r.med)), 1)}–${e(Math.max(...runRows.map(r=> r.med)), 1)} (sd of the medians ${e(sdOf(runRows.map(r=> r.med)), 1)}); "1sccm" series ${e(med(runRows.filter(r=> r.flow).map(r=> r.med)), 1)} (${runRows.filter(r=> r.flow).length}), the others ${e(med(runRows.filter(r=> !r.flow).map(r=> r.med)), 1)} (${runRows.filter(r=> !r.flow).length}).`);
for (const g of GROUPS.slice(1)){ const I = ok.filter(i=> group(F[i]) === g); if (I.length) console.log(`${g}: S310 median ${e(med(I.map(i=> S(i).area)), 1)}, sd ${e(sdOf(I.map(i=> S(i).area)), 1)}, ρ with O₂ area ${e(spear(I.map(i=> S(i).area), I.map(i=> O(i).area)))} (n ${I.length}; O₂ ${e(Math.min(...I.map(i=> O(i).area)), 0)}–${e(Math.max(...I.map(i=> O(i).area)), 0)})`); }

/* 3. The same shape as O₂? */
console.log('\n## 3. Its shape against O₂\'s\n');
const WD = ok.filter(i=> S(i).area/S(i).sd >= 5 && O(i).area/O(i).sd >= 5);
console.log(`Where both are well defined (area ≥ 5 sd): ${WD.length} fits (${GROUPS.map(g=> `${g} ${WD.filter(i=> group(F[i]) === g).length}`).join(', ')}). The internal parameters, S310 − O₂, median [25 %, 75 %]; and each one's own median:\n`);
console.log('| parameter | runs: S310 − O₂ | runs: O₂, S310 | standards: S310 − O₂ | standards: O₂, S310 | prior mean ± sd |');
console.log('|---|---:|---:|---:|---:|---:|');
const PRI = { ls: '0.5 → ln: −0.69 ± 0.5', dm: '0 ± 0.7', fc: '0 ± 0.4', lr1: 'ln 1 = 0 ± 0.7', lr2: 'ln 4 = 1.39 ± 0.5', w2: '0.07 ± 0.03' };
['ls', 'dm', 'fc', 'lr1', 'lr2', 'w2'].forEach((c, q)=>{
  const at = (i, k)=> F[i].w.p[8*k + 2 + q], cell = I =>{ const d = I.map(i=> at(i, 2) - at(i, 1)); return [`${e(med(d))} [${e(quant(d, 0.25))}, ${e(quant(d, 0.75))}]`, `${e(med(I.map(i=> at(i, 1))))}, ${e(med(I.map(i=> at(i, 2))))}`]; };
  const R = WD.filter(i=> !F[i].std), Sd = WD.filter(i=> F[i].std);
  console.log(`| ${c} | ${cell(R).join(' | ')} | ${Sd.length ? cell(Sd).join(' | ') : '— | —'} | ${PRI[c]} |`);
});
console.log('\nThe position: S310\'s μ − O₂\'s μ and the apexes\' distance (s), within each series (sd) and over all:\n');
console.log('| file | n | Δμ median | Δμ sd | Δapex median | Δapex sd | O₂ apex sd |');
console.log('|---|---:|---:|---:|---:|---:|---:|');
for (const f of files){
  const I = WD.filter(i=> F[i].file === f);
  if (I.length < 3) continue;
  const dm = I.map(i=> S(i).params.mu - O(i).params.mu), da = I.map(i=> S(i).tApex - O(i).tApex);
  console.log(`| ${f.slice(0, 36)} | ${I.length} | ${e(med(dm), 3)} | ${e(sdOf(dm), 3)} | ${e(med(da), 3)} | ${e(sdOf(da), 3)} | ${e(sdOf(I.map(i=> O(i).tApex)), 3)} |`);
}
// S310 tied to O₂'s shape against free: the data's likelihood ratio (6 parameters fewer), AIC, BIC
console.log('\nS310 tied to O₂\'s shape (TIED) against free (FREE), the same points fitted: the likelihood ratio LR = N·Δχ²ᵣ/χ²ᵣ, adjusted (÷2.75), against χ²(6) 95 % = 12.59; ΔAIC = LR − 12, ΔBIC = LR − 6 ln(N/2.75) (> 0: the free shape preferred).\n');
console.log('| group | n | χ²ᵣ free, tied (median) | cost tied − free: median | LR adj.: median [95 %] | LR > 12.59 | ΔAIC > 0 | ΔBIC > 0 | Σ LR adj. against χ²(6n): z | Δ O₂ / sd: median [max] | tied S310 < 0 |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const g of [...GROUPS, 'all']){
  const I = ok.filter(i=> (g === 'all' || group(F[i]) === g) && JSON.stringify(F[i].w.excluded) === JSON.stringify(T[i].w.excluded));
  const N = I.map(i=> nPts(F[i])), L = I.map((i, q)=> N[q]*(T[i].w.chi2r - F[i].w.chi2r)/F[i].w.chi2r/INFL);
  const aic = L.filter(v=> v - 12 > 0).length, bic = L.filter((v, q)=> v - 6*Math.log(N[q]/INFL) > 0).length;
  const sum = L.reduce((s, v)=> s + v, 0), dof = 6*L.length, z = ((sum/dof)**(1/3) - (1 - 2/(9*dof)))/Math.sqrt(2/(9*dof));
  const dO = I.map(i=> Math.abs(T[i].w.peaks[1].area - O(i).area)/O(i).sd);
  console.log(`| ${g} | ${I.length} | ${e(med(I.map(i=> F[i].w.chi2r)))}, ${e(med(I.map(i=> T[i].w.chi2r)))} | ${e(med(I.map(i=> T[i].w.cost - F[i].w.cost)), 1)} | ${e(med(L), 1)} [${e(quant(L, 0.95), 1)}] | ${L.filter(v=> v > CHI6).length} | ${aic} | ${bic} | ${e(z, 1)} | ${e(med(dO), 2)} [${e(Math.max(...dO), 1)}] | ${I.filter(i=> T[i].w.peaks[2].area < 0).length} |`);
}
// the O₂ standards by their O₂: what S310, the step and χ²ᵣ do, free and tied
console.log('\nThe O₂ standards by their level (medians), free → tied:\n');
console.log('| O₂ area | n | S310 area | S310 / O₂ | step h | χ²ᵣ |');
console.log('|---:|---:|---:|---:|---:|---:|');
const lv = {};
for (const i of ok.filter(i=> group(F[i]) === 'O₂ standards')) (lv[Math.round(4*Math.log10(O(i).area))] ||= []).push(i);
for (const I of Object.values(lv).sort((a, b)=> O(a[0]).area - O(b[0]).area)){
  const m = f => e(med(I.map(f)), 1);
  console.log(`| ${e(med(I.map(i=> O(i).area)), 0)} | ${I.length} | ${m(i=> S(i).area)} → ${m(i=> T[i].w.peaks[2].area)} | ${e(100*med(I.map(i=> S(i).area/O(i).area)), 2)} % | ${m(i=> F[i].w.steps[0].h)} → ${m(i=> T[i].w.steps[0].h)} | ${e(med(I.map(i=> F[i].w.chi2r)))} → ${e(med(I.map(i=> T[i].w.chi2r)))} |`);
}

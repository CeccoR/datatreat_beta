/* Aggregates of the user's data (real-run.mjs's OUT/real.json), never a chromatogram's values:
   counts of negatives by candidate, the blanks' scatter, the calibration lines, k from the
   table and the Production Rate (the card's defaults: rates over 0–24 h), and each run's
   production, with each candidate's areas.   node real-report.mjs OUT */
import path from 'node:path';
import { fitCalibration, transferK, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { newParams, tablesOf, dataTable, computeRates } from '../../../gc-model.js';
import { load, fin, mean, sd, med, fmt } from './lib.mjs';
import { EST, isoCum, pooled, npmle } from './estimators.mjs';

const OUT = process.argv[2];
const { files, shapes, recs } = load(path.join(OUT, 'real.json'));
const STRONG = 60, K = 1.2, GAS = ['H2', 'O2'], gk = g => g.toLowerCase(), pk = g => g === 'H2' ? 0 : 1;
const ok = recs.filter(r=> r.w.p && fin(r.w.peaks[0].area));
const free = (r, g)=> r.w.peaks[pk(g)].area;
const weak = (r, g)=> free(r, g) < STRONG;
const held = (r, g)=> weak(r, g) ? r.lin[g].A : free(r, g);
const sOf = (r, g)=> weak(r, g) ? K*r.lin[g].sdAcf : r.w.peaks[pk(g)].sd;
const hyb = f => (r, g)=> weak(r, g) ? f(r.lin[g].A, K*r.lin[g].sdAcf).v : free(r, g);
const byFile = fi => ok.filter(r=> r.fi === fi).sort((a, b)=> a.j - b.j);
// Every candidate's areas: (file's chromatograms in order, gas) → areas
const CAND = {
  'today: free fit': (R, g)=> R.map(r=> free(r, g)),
  'B: free fit clipped': (R, g)=> R.map(r=> Math.max(0, free(r, g))),
  'E: held shape, unconstrained': (R, g)=> R.map(r=> held(r, g)),
  '1: held shape + NNLS': (R, g)=> R.map(r=> hyb(EST.clip)(r, g)),
  '2: detection 1.645σ': (R, g)=> R.map(r=> hyb(EST.thresh(1.645))(r, g)),
  '1+2: minimax ramp': (R, g)=> R.map(r=> hyb(EST.ramp(1.05, 1.35))(r, g)),
  '3: Bayes flat, median': (R, g)=> R.map(r=> hyb(EST.bayesMedian)(r, g)),
  '4: pooled stretches': (R, g)=> pooled(R.map(r=> held(r, g)), R.map(r=> sOf(r, g))),
  '1+4: empirical Bayes (file)': (R, g)=>{ const eb = npmle(R.map(r=> held(r, g)), R.map(r=> sOf(r, g))); return R.map((r, i)=> weak(r, g) ? eb[i].v : free(r, g)); },
};
const names = Object.keys(CAND);
const values = {};           // values[name][fi] = { H2: [...], O2: [...] } in the file's order
for (const name of names){ values[name] = files.map((_, fi)=>{ const R = byFile(fi); return Object.fromEntries(GAS.map(g=> [g, CAND[name](R, g)])); }); }
const at = (name, fi, j, g)=>{ const i = byFile(fi).findIndex(r=> r.j === j); return i < 0 ? NaN : values[name][fi][g][i]; };

console.log(`# The user's data: ${recs.length} chromatograms (${ok.length} fitted), ${files.length} files\n`);
const tiers = g => ['strong', 'middling', 'reference'].map(t=> `${shapes.filter(s=> s[g].tier === t).length} ${t}`).join(', ');
console.log(`Held shapes, by the file's peaks they come from: H₂ ${tiers('H2')}; O₂ ${tiers('O2')}. Weak (free fit < ${STRONG} area): H₂ ${ok.filter(r=> weak(r, 'H2')).length}, O₂ ${ok.filter(r=> weak(r, 'O2')).length}.\n`);
for (const g of GAS){
  const W = ok.filter(r=> weak(r, g));
  console.log(`- ${g}, weak ones: σ = 1.2·sdAcf median ${fmt(med(W.map(r=> K*r.lin[g].sdAcf)), 2)} area (the engine's formal sd there ${fmt(med(W.map(r=> r.w.peaks[pk(g)].sd)), 2)}); held shape minus free fit: mean ${fmt(mean(W.map(r=> r.lin[g].A - free(r, g))), 2)}, sd ${fmt(sd(W.map(r=> r.lin[g].A - free(r, g))), 2)}`);
}
console.log('\n## Negative areas, and areas changed from today, by candidate\n');
console.log('| candidate | H₂ < 0 | O₂ < 0 | H₂ = 0 | O₂ = 0 | H₂ changed by > 1 area | O₂ changed by > 1 area |');
console.log('|---|---:|---:|---:|---:|---:|---:|');
for (const name of names){
  const n = { H2: 0, O2: 0 }, z = { H2: 0, O2: 0 }, c = { H2: 0, O2: 0 };
  files.forEach((_, fi)=> byFile(fi).forEach((r, i)=> GAS.forEach(g=>{ const v = values[name][fi][g][i]; if (v < 0) n[g]++; if (v === 0) z[g]++; if (Math.abs(v - free(r, g)) > 1) c[g]++; })));
  console.log(`| ${name} | ${n.H2} | ${n.O2} | ${z.H2} | ${z.O2} | ${c.H2} | ${c.O2} |`);
}
console.log('');

// The standards: aligned to the table's rows (more rows than chromatograms), as the GC v2.1
// script did; gas and level from the injection's name (cal_<gas>_<level>%).
const calFi = files.findIndex(f=> f.cal);
const std = calFi >= 0 && files[calFi].table ? alignStandards(files[calFi], byFile(calFi)) : [];
function alignStandards(cf, R){
  const tH = cf.table.h2, tO = cf.table.o2, nm = cf.table.names, nC = R.length, nR = nm.length;
  const runs = ok.filter(r=> !files[r.fi].cal && files[r.fi].table && files[r.fi].table.h2 && files[r.fi].table.h2[r.j] >= 0.02);
  const kH = med(runs.map(r=> free(r, 'H2')/files[r.fi].table.h2[r.j])), kO = 10200;
  const xH = R.map(r=> free(r, 'H2')/kH), xO = R.map(r=> free(r, 'O2')/kO);
  const cost = (j, i)=>{ let e = 0; for (const [x, y, fl] of [[xH[j], tH[i], 0.002], [xO[j], tO[i], 0.003]]) e += ((x - y)/(0.05*Math.max(Math.abs(y), Math.abs(x)) + fl))**2; return Math.min(e, 100); };
  const D = Array.from({ length: nC + 1 }, ()=> new Float64Array(nR + 1).fill(Infinity)), B = Array.from({ length: nC + 1 }, ()=> new Int32Array(nR + 1));
  D[0].fill(0);
  for (let j = 1; j <= nC; j++) for (let i = 1; i <= nR; i++){
    let b = 0; for (let q = 1; q < i; q++) if (D[j - 1][q] < D[j - 1][b]) b = q;
    D[j][i] = D[j - 1][b] + cost(j - 1, i - 1); B[j][i] = b;
  }
  let i = 0; for (let q = 1; q <= nR; q++) if (D[nC][q] < D[nC][i]) i = q;
  const rows = []; for (let j = nC; j > 0; j--){ rows.push(i - 1); i = B[j][i]; }
  rows.reverse();
  return R.map((r, j)=>{ const m = String(nm[rows[j]]).match(/cal_([A-Za-z0-9]+)_([\d.,]+)%/); return { r, row: rows[j], gas: m ? m[1] : null, conc: m ? +m[2].replace(',', '.') : NaN }; });
}
const blanks = std.filter(x=> x.gas === 'O2');
if (blanks.length){
  console.log(`## Blanks: H₂ in the ${blanks.length} O₂ standards (true H₂ near 0; the GC table says ${fmt(1e4*med(blanks.map(x=> files[calFi].table.h2[x.row])), 1)} ppm in median)\n`);
  const W = blanks.filter(x=> weak(x.r, 'H2'));
  console.log(`Their σ (1.2·sdAcf) median ${fmt(med(W.map(x=> K*x.r.lin.H2.sdAcf)), 2)}; the held-shape areas' scatter ${fmt(sd(W.map(x=> x.r.lin.H2.A)), 2)}.\n`);
  console.log('| candidate | mean | sd | negatives |');
  console.log('|---|---:|---:|---:|');
  for (const name of names){ const v = blanks.map(x=> at(name, calFi, x.r.j, 'H2')); console.log(`| ${name} | ${fmt(mean(v), 2)} | ${fmt(sd(v), 2)} | ${v.filter(q=> q < 0).length} |`); }
  console.log('');
}

// Calibration lines
const lines = {};
if (std.length){
  console.log('## Calibration lines (area = slope·%mol + intercept), by candidate\n');
  console.log('| candidate | O₂: slope | O₂: intercept (ppm) | H₂ through 0: slope | H₂ with the blanks at 0: slope | its intercept (ppm) |');
  console.log('|---|---:|---:|---:|---:|---:|');
  for (const name of names){
    const v = (x, g)=> at(name, calFi, x.r.j, g);
    const O = fitCalibration(std.filter(x=> x.gas === 'O2').map(x=> ({ conc: x.conc, area: v(x, 'O2') })));
    const hs = std.filter(x=> x.gas === 'H2').map(x=> ({ conc: x.conc, area: v(x, 'H2') }));
    const H0 = fitCalibration(hs, { zeroIntercept: true }), Hb = fitCalibration(hs.concat(blanks.map(x=> ({ conc: 0, area: v(x, 'H2') }))));
    lines[name] = { O, H0 };
    console.log(`| ${name} | ${fmt(O.slope, 1)} | ${fmt(O.intercept/O.slope*1e4, 1)} | ${fmt(H0.slope, 1)} | ${fmt(Hb.slope, 1)} | ${fmt(Hb.intercept/Hb.slope*1e4, 2)} |`);
  }
  console.log('');
}

// k from the table, the Production Rate's rates (0–24 h) and each run's production
const cumtrapz = (x, y)=>{ const o = [0]; for (let i = 1; i < x.length; i++) o.push(o[i - 1] + 0.5*(y[i] + y[i - 1])*(x[i] - x[i - 1])); return o; };
const runs = files.map((f, fi)=> [f, fi]).filter(([f, fi])=> !f.cal && f.table && f.table.injDates.length === f.n && byFile(fi).length === f.n);
const hoursOf = f => f.table.injDates.map(d=> (d - f.table.injDates[0])/3.6e6);
const convs = name => lines[name] ? { H2: { slope: lines[name].H0.slope, intercept: 0 }, O2: lines[name].O } : null;
function perRun(name){
  return runs.map(([f, fi])=>{
    const out = { k: {}, rate: {}, rateCal: {}, prodCal: {} }, G = {}, Gc = {}, L = convs(name);
    for (const g of GAS){
      const A = values[name][fi][g], tv = f.table[gk(g)];
      if (tv){ const T = transferK(A, tv.map(v=> fin(v) ? v : NaN), DEFAULT_METHOD.transfer[gk(g)]); out.k[g] = T ? T.k : NaN; if (T) G[gk(g)] = A.map(a=> a/T.k); }
      if (L){ Gc[gk(g)] = A.map(a=> (a - L[g].intercept)/L[g].slope); const c = cumtrapz(hoursOf(f), Gc[gk(g)]); out.prodCal[g] = c[c.length - 1]; }
    }
    const f0 = { injDates: f.table.injDates.map(d=> new Date(d)), gas: Object.fromEntries(GAS.filter(g=> f.table[gk(g)]).map(g=> [gk(g), f.table[gk(g)]])), name: f.name };
    const P = newParams([f0]);
    for (const [GG, key] of [[G, 'rate'], [Gc, 'rateCal']]){
      if (!Object.keys(GG).length) continue;
      const [cr] = computeRates(P, [dataTable(tablesOf({ cumtrapz }, P, f0, 0, P.lightOnDates[0], GG), f0)]);
      for (const g in cr.rate) out[key][g.toUpperCase()] = cr.rate[g];
    }
    return out;
  });
}
const res = Object.fromEntries(names.map(n=> [n, perRun(n)]));
// 4. isotonic cumulative production: a total only, from E's concentrations
const L0 = convs('E: held shape, unconstrained');
res['4: isotonic cumulative (total only)'] = runs.map(([f, fi])=> ({ k: {}, rate: {}, rateCal: {}, prodCal: L0 ? Object.fromEntries(GAS.map(g=> [g, isoCum(values['E: held shape, unconstrained'][fi][g].map(a=> (a - L0[g].intercept)/L0[g].slope), hoursOf(f)).total])) : {} }));
const base = res['today: free fit'];
const change = (name, sel)=>{
  const d = res[name].map((x, i)=>{ const a = sel(x), b = sel(base[i]); return fin(a) && fin(b) && b ? 100*(a - b)/Math.abs(b) : NaN; }).filter(fin);
  if (!d.length) return '—';
  const m = d.reduce((p, v)=> Math.abs(v) > Math.abs(p) ? v : p, 0);
  return `${m >= 0 ? '+' : ''}${m.toFixed(2)} (${med(d) >= 0 ? '+' : ''}${med(d).toFixed(2)})`;
};
console.log(`## k from the table, the Production Rate (rates over 0–24 h) and the run's production (calibration), change from today in %: the largest over the ${runs.length} run files (median)\n`);
console.log('| candidate | k H₂ | k O₂ | rate H₂ (k) | rate O₂ (k) | rate H₂ (cal.) | rate O₂ (cal.) | production H₂ (cal.) | production O₂ (cal.) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const name of Object.keys(res)) console.log(`| ${name} | ${change(name, x=> x.k.H2)} | ${change(name, x=> x.k.O2)} | ${change(name, x=> x.rate.H2)} | ${change(name, x=> x.rate.O2)} | ${change(name, x=> x.rateCal.H2)} | ${change(name, x=> x.rateCal.O2)} | ${change(name, x=> x.prodCal.H2)} | ${change(name, x=> x.prodCal.O2)} |`);
const low = runs.map((_, i)=> i).filter(i=> base[i].prodCal.H2 < 0.05*Math.max(...base.map(b=> b.prodCal.H2)));
console.log(`\nThe ${low.length} run files of little H₂ (production under 5 % of the largest), H₂ production (cal.) change from today, % each:\n`);
for (const name of Object.keys(res)) console.log(`- ${name}: ${low.map(i=> fmt(100*(res[name][i].prodCal.H2 - base[i].prodCal.H2)/base[i].prodCal.H2, 1)).join(', ')}`);
console.log(`\n## Cost\n\n- free fit ${fmt(mean(recs.map(r=> r.ms)), 0)} ms a chromatogram (mean, this machine, one thread); the held-shape step ${fmt(mean(recs.filter(r=> fin(r.msLin)).map(r=> r.msLin)), 2)} ms for both gases; restarts ${ok.filter(r=> r.w.restarted).length}, not converged ${ok.filter(r=> !r.w.ok).length}`);

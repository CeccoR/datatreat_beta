/* What a set of areas does downstream, as the app computes it: the standards' calibration lines,
   k from the GC table, the Production Rate's rates (the card's defaults, 0–24 h) and each run's
   production (trapezoids, through the calibration). Shared by real-report.mjs and
   r3-real-report.mjs. */
import { fitCalibration, transferK, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { newParams, tablesOf, dataTable, computeRates } from '../../../gc-model.js';
import { fin, med } from './lib.mjs';

const GAS = ['H2', 'O2'], gk = g => g.toLowerCase();

/* The standards aligned to the table's rows (it has more rows than chromatograms), as the GC
   v2.1 script did: a monotone alignment on H2 and O2 against the table (H2 by kH, O2 by kO);
   gas and level from the injection's name (cal_<gas>_<level>%). free: [{ H2, O2 }] in the
   chromatograms' order. → [{ i (chromatogram), row, gas, conc }] */
export function alignStandards(table, free, kH, kO = 10200){
  const tH = table.h2, tO = table.o2, nm = table.names, nC = free.length, nR = nm.length;
  const xH = free.map(a=> a.H2/kH), xO = free.map(a=> a.O2/kO);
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
  return free.map((_, j)=>{ const m = String(nm[rows[j]]).match(/cal_([A-Za-z0-9]+)_([\d.,]+)%/); return { i: j, row: rows[j], gas: m ? m[1] : null, conc: m ? +m[2].replace(',', '.') : NaN }; });
}
// The run files' k for H2 (median area/%mol over injections ≥ 0.02 %mol), for the alignment.
export const kOfRuns = (files, freeOf)=> med(files.flatMap((f, fi)=> !f.cal && f.table && f.table.h2 ? freeOf(fi).map((a, j)=> f.table.h2[j] >= 0.02 ? a.H2/f.table.h2[j] : NaN) : []));

/* The lines from the standards (std) with areas area(i, gas): O2 with a free intercept, H2
   through 0, H2 with the O2 standards' H2 as level 0 (blanks). */
export function calLines(std, area){
  const O = fitCalibration(std.filter(x=> x.gas === 'O2').map(x=> ({ conc: x.conc, area: area(x.i, 'O2') })));
  const hs = std.filter(x=> x.gas === 'H2').map(x=> ({ conc: x.conc, area: area(x.i, 'H2') }));
  const H0 = fitCalibration(hs, { zeroIntercept: true }), Hb = fitCalibration(hs.concat(std.filter(x=> x.gas === 'O2').map(x=> ({ conc: 0, area: area(x.i, 'H2') }))));
  return { O, H0, Hb };
}

/* A run file f's k (from its table), Production Rate rates over 0–24 h by k and by the lines,
   and production (calibration, trapezoids over the run). A: { H2: [], O2: [] } in injection order. */
export function runEffects(f, A, lines){
  const cumtrapz = (x, y)=>{ const o = [0]; for (let i = 1; i < x.length; i++) o.push(o[i - 1] + 0.5*(y[i] + y[i - 1])*(x[i] - x[i - 1])); return o; };
  const hours = f.table.injDates.map(d=> (d - f.table.injDates[0])/3.6e6);
  const out = { k: {}, rate: {}, rateCal: {}, prodCal: {} }, G = {}, Gc = {};
  const L = lines ? { H2: { slope: lines.H0.slope, intercept: 0 }, O2: lines.O } : null;
  for (const g of GAS){
    const tv = f.table[gk(g)];
    if (tv){ const T = transferK(A[g], tv.map(v=> fin(v) ? v : NaN), DEFAULT_METHOD.transfer[gk(g)]); out.k[g] = T ? T.k : NaN; if (T) G[gk(g)] = A[g].map(a=> a/T.k); }
    if (L){ Gc[gk(g)] = A[g].map(a=> (a - L[g].intercept)/L[g].slope); const c = cumtrapz(hours, Gc[gk(g)]); out.prodCal[g] = c[c.length - 1]; }
  }
  const f0 = { injDates: f.table.injDates.map(d=> new Date(d)), gas: Object.fromEntries(GAS.filter(g=> f.table[gk(g)]).map(g=> [gk(g), f.table[gk(g)]])), name: f.name };
  const P = newParams([f0]);
  for (const [GG, key] of [[G, 'rate'], [Gc, 'rateCal']]){
    if (!Object.keys(GG).length) continue;
    const [cr] = computeRates(P, [dataTable(tablesOf({ cumtrapz }, P, f0, 0, P.lightOnDates[0], GG), f0)]);
    for (const g in cr.rate) out[key][g.toUpperCase()] = cr.rate[g];
  }
  return out;
}
// The largest change from `base` over the runs, in %, with the median: "+0.12 (+0.00)".
export function change(res, base, sel){
  const d = res.map((x, i)=>{ const a = sel(x), b = sel(base[i]); return fin(a) && fin(b) && b ? 100*(a - b)/Math.abs(b) : NaN; }).filter(fin);
  if (!d.length) return '—';
  const m = d.reduce((p, v)=> Math.abs(v) > Math.abs(p) ? v : p, 0), md = med(d);
  return `${m >= 0 ? '+' : ''}${m.toFixed(2)} (${md >= 0 ? '+' : ''}${md.toFixed(2)})`;
}

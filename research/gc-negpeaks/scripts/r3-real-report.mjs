/* Round 3 on the user's data (r3-real.mjs's OUT/r3-real.json): aggregates only. The detection
   rules' counts, the blanks, the thresholds, the calibration lines, k and the Production Rate
   with each rule's areas, the cost.   node r3-real-report.mjs OUT */
import path from 'node:path';
import { load, fin, mean, med, quant, fmt } from './lib.mjs';
import { threshold } from './r3-lib.mjs';
import { alignStandards, kOfRuns, calLines, runEffects, change } from './downstream.mjs';

const OUT = process.argv[2];
const { files, recs } = load(path.join(OUT, 'r3-real.json'));
const ok = recs.filter(r=> !r.beyond && r.free && fin(r.free[0].A));
const GAS = ['H2', 'O2'], gi = g => g === 'H2' ? 0 : 1, PPM = { H2: 1e4/67600, O2: 1e4/9750 };
const rmsOf = a =>{ const b = (a || []).filter(fin); return b.length ? Math.sqrt(b.reduce((s, v)=> s + v*v, 0)/b.length) : NaN; };
/* A gas's free-fit rule: its noise areas' largest (19) as the threshold, times `m` (and the local
   noise ratio when `local`); a gas with no noise areas computed (O2 ≥ 60) is detected. */
function free(r, g, m = 1, local = false){
  const A = r.free[gi(g)].A, nul = r.null[gi(g)];
  if (!nul) return { v: A, det: true, A };
  const T = Math.max(0, threshold(nul, 0.95)*m*(local ? Math.max(1, r.ratio) : 1)), s = rmsOf(nul);
  if (!fin(T)) return { v: Math.max(0, A), det: A > 0, A };
  return A > T ? { v: A, det: true, A, T } : { v: 0, det: false, A, T, ul: T + 1.645*s, sus: A < -2*T - 2*s };
}
// a scan on weak H2 only (free fit < 60 area, as in round 2); clear peaks keep the free fit
const scan = (r, g, k)=>{
  const e = r.scan && r.scan[k];
  if (g !== 'H2' || !e || (k === 'tied' && r.free[1].A < 45)) return free(r, g);
  if (r.free[0].A >= 60) return { v: r.free[0].A, det: true, A: r.free[0].A };
  const T = Math.max(0, e.T95);
  return e.A > T ? { v: e.A, det: true, A: e.A, T } : { v: 0, det: false, A: e.A, T, ul: T + 1.645*e.sd, sus: e.A < -2*T - 2*e.sd };
};
const CAND = {
  'today: free fit': (r, g)=> ({ v: r.free[gi(g)].A, det: null }),
  'free fit clipped': (r, g)=> ({ v: Math.max(0, r.free[gi(g)].A), det: null }),
  'R1: free fit + its noise areas': (r, g)=> free(r, g),
  'R1 with margin (×1.1, local noise)': (r, g)=> free(r, g, 1.1, true),
  'R4: H2 shaped as its O2 (weak H2)': (r, g)=> scan(r, g, 'tied'),
  'R4b: decided as R4, the free fit\'s area': (r, g)=>{ const x = scan(r, g, 'tied'); return x.det ? { ...x, v: Math.max(0, r.free[gi(g)].A) } : x; },
  'R5: the standards\' H2 shape (weak H2)': (r, g)=> scan(r, g, 'cal'),
  'R5b: decided as R5, the free fit\'s area': (r, g)=>{ const x = scan(r, g, 'cal'); return x.det ? { ...x, v: Math.max(0, r.free[gi(g)].A) } : x; },
};
const names = Object.keys(CAND);
const byFile = fi => ok.filter(r=> r.fi === fi).sort((a, b)=> a.j - b.j);
const values = Object.fromEntries(names.map(n=> [n, files.map((_, fi)=> Object.fromEntries(GAS.map(g=> [g, byFile(fi).map(r=> CAND[n](r, g))])))]));

console.log(`# Round 3 on the user's data: ${recs.length} chromatograms (${ok.length} fitted), each alone\n`);
console.log(`- Clean stretches found a chromatogram: median ${fmt(med(ok.map(r=> r.clean)), 0)} s; window-long noise windows: median ${fmt(med(ok.map(r=> r.nWin)), 0)}; noise areas drawn from the AR model (too little clean noise): ${ok.filter(r=> r.sim).length}.`);
console.log(`- Local noise ratio (the window's residuals over the clean stretches, point-to-point): median ${fmt(med(ok.map(r=> r.ratio)), 2)} [q05 ${fmt(quant(ok.map(r=> r.ratio), 0.05), 2)}, q95 ${fmt(quant(ok.map(r=> r.ratio), 0.95), 2)}].`);
for (const [nm, f] of [['free fit (19 noise fits, their largest)', r=> threshold(r.null[0], 0.95)], ['H₂ shaped as its O₂', r=> r.scan.tied && r.scan.tied.T95], ['the standards\' H₂ shape', r=> r.scan.cal && r.scan.cal.T95]]){
  const v = ok.map(f).filter(fin);
  console.log(`- H₂ threshold, ${nm}: median ${fmt(med(v), 1)} area (${fmt(med(v)*PPM.H2, 2)} ppm) [q05 ${fmt(quant(v, 0.05), 1)}, q95 ${fmt(quant(v, 0.95), 1)}]`);
}
console.log('\n## Detection on the user\'s chromatograms\n');
console.log('| rule | H₂ detected | H₂ not detected (0) | H₂ suspicious | O₂ detected | O₂ not detected | negatives | H₂ changed from today by > 1 area |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const n of names){
  const X = g => files.flatMap((_, fi)=> values[n][fi][g]);
  const H = X('H2'), O = X('O2'), F = files.flatMap((_, fi)=> byFile(fi).map(r=> r.free[0].A));
  const det = a => a[0] && a[0].det !== null ? a.filter(x=> x.det).length : '—', nd = a => a[0] && a[0].det !== null ? a.filter(x=> x.det === false).length : '—';
  console.log(`| ${n} | ${det(H)} | ${nd(H)} | ${H.filter(x=> x.sus).length} | ${det(O)} | ${nd(O)} | ${H.concat(O).filter(x=> x.v < 0).length} | ${H.filter((x, i)=> Math.abs(x.v - F[i]) > 1).length} |`);
}
console.log('');

// the standards and the blanks (H2 in the O2 standards)
const calFi = files.findIndex(f=> f.cal);
const freeAreas = fi => byFile(fi).map(r=> ({ H2: r.free[0].A, O2: r.free[1].A }));
const std = calFi >= 0 && files[calFi].table ? alignStandards(files[calFi].table, freeAreas(calFi), kOfRuns(files, freeAreas)) : [];
const blanks = std.filter(x=> x.gas === 'O2');
const lines = {};
if (std.length){
  console.log(`## Blanks: H₂ in the ${blanks.length} O₂ standards (the GC table: ${fmt(1e4*med(blanks.map(x=> files[calFi].table.h2[x.row])), 1)} ppm in median)\n`);
  console.log('| rule | detected | mean value (area) | upper limit when not detected (median, ppm) |');
  console.log('|---|---:|---:|---:|');
  for (const n of names){
    const X = blanks.map(x=> values[n][calFi].H2[x.i]);
    console.log(`| ${n} | ${X[0].det === null ? '—' : X.filter(x=> x.det).length} | ${fmt(mean(X.map(x=> x.v)), 2)} | ${X.some(x=> fin(x.ul)) ? fmt(med(X.map(x=> x.ul).filter(fin))*PPM.H2, 2) : '—'} |`);
  }
  console.log('\n## Calibration lines\n');
  console.log('| rule | O₂: slope | O₂: intercept (ppm) | H₂ through 0: slope | H₂ with the blanks at 0: slope | its intercept (ppm) |');
  console.log('|---|---:|---:|---:|---:|---:|');
  for (const n of names){
    const { O, H0, Hb } = lines[n] = calLines(std, (i, g)=> values[n][calFi][g][i].v);
    console.log(`| ${n} | ${fmt(O.slope, 1)} | ${fmt(O.intercept/O.slope*1e4, 1)} | ${fmt(H0.slope, 1)} | ${fmt(Hb.slope, 1)} | ${fmt(Hb.intercept/Hb.slope*1e4, 2)} |`);
  }
  console.log('');
}
const runs = files.map((f, fi)=> [f, fi]).filter(([f, fi])=> !f.cal && f.table && f.table.injDates.length === f.n && byFile(fi).length === f.n);
const res = Object.fromEntries(names.map(n=> [n, runs.map(([f, fi])=> runEffects(f, Object.fromEntries(GAS.map(g=> [g, values[n][fi][g].map(x=> x.v)])), lines[n]))]));
const base = res['today: free fit'];
console.log(`## k, the Production Rate (0–24 h) and each run's production, change from today in %: the largest over the ${runs.length} run files (median)\n`);
console.log('| rule | k H₂ | k O₂ | rate H₂ (k) | rate O₂ (k) | rate H₂ (cal.) | rate O₂ (cal.) | production H₂ (cal.) | production O₂ (cal.) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const n of names){ const ch = sel => change(res[n], base, sel); console.log(`| ${n} | ${ch(x=> x.k.H2)} | ${ch(x=> x.k.O2)} | ${ch(x=> x.rate.H2)} | ${ch(x=> x.rate.O2)} | ${ch(x=> x.rateCal.H2)} | ${ch(x=> x.rateCal.O2)} | ${ch(x=> x.prodCal.H2)} | ${ch(x=> x.prodCal.O2)} |`); }
const low = runs.map((_, i)=> i).filter(i=> base[i].prodCal.H2 < 0.05*Math.max(...base.map(b=> b.prodCal.H2)));
console.log(`\nThe ${low.length} run files of little H₂: H₂ production (cal.) change from today, % each:\n`);
for (const n of names) console.log(`- ${n}: ${low.map(i=> fmt(100*(res[n][i].prodCal.H2 - base[i].prodCal.H2)/base[i].prodCal.H2, 1)).join(', ')}`);
console.log(`\n## Cost (this machine, one thread)\n\n- free fit ${fmt(mean(ok.map(r=> r.msFit)), 0)} ms a chromatogram; its 19 noise fits ${fmt(mean(ok.map(r=> r.msNull)), 0)} ms (H₂, and O₂ where weak); the scans and the clean-stretch search a few ms.`);

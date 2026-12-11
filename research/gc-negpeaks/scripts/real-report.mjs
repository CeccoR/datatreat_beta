/* Aggregates of the user's data (real-run.mjs's OUT/real.json), never a chromatogram's values:
   counts of negatives by candidate, the blanks' scatter, the calibration lines, k from the
   table and the Production Rate (the card's defaults: rates over 0–24 h), and each run's
   production, with each candidate's areas.   node real-report.mjs OUT */
import path from 'node:path';
import { load, fin, mean, sd, med, fmt } from './lib.mjs';
import { EST, isoCum, pooled, npmle } from './estimators.mjs';
import { alignStandards, kOfRuns, calLines, runEffects, change } from './downstream.mjs';

const OUT = process.argv[2];
const { files, shapes, recs } = load(path.join(OUT, 'real.json'));
const STRONG = 60, K = 1.2, GAS = ['H2', 'O2'], pk = g => g === 'H2' ? 0 : 1;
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

// The standards aligned to the table's rows (downstream.mjs alignStandards).
const calFi = files.findIndex(f=> f.cal);
const freeAreas = fi => byFile(fi).map(r=> ({ H2: free(r, 'H2'), O2: free(r, 'O2') }));
const std = calFi >= 0 && files[calFi].table ? alignStandards(files[calFi].table, freeAreas(calFi), kOfRuns(files, freeAreas)).map(x=> ({ ...x, r: byFile(calFi)[x.i] })) : [];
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
    const { O, H0, Hb } = lines[name] = calLines(std, (i, g)=> values[name][calFi][g][i]);
    console.log(`| ${name} | ${fmt(O.slope, 1)} | ${fmt(O.intercept/O.slope*1e4, 1)} | ${fmt(H0.slope, 1)} | ${fmt(Hb.slope, 1)} | ${fmt(Hb.intercept/Hb.slope*1e4, 2)} |`);
  }
  console.log('');
}

// k from the table, the Production Rate's rates (0–24 h) and each run's production
const runs = files.map((f, fi)=> [f, fi]).filter(([f, fi])=> !f.cal && f.table && f.table.injDates.length === f.n && byFile(fi).length === f.n);
const hoursOf = f => f.table.injDates.map(d=> (d - f.table.injDates[0])/3.6e6);
const perRun = name => runs.map(([f, fi])=> runEffects(f, values[name][fi], lines[name]));
const res = Object.fromEntries(names.map(n=> [n, perRun(n)]));
// 4. isotonic cumulative production: a total only, from E's concentrations
const LE = lines['E: held shape, unconstrained'], L0 = LE ? { H2: { slope: LE.H0.slope, intercept: 0 }, O2: LE.O } : null;
res['4: isotonic cumulative (total only)'] = runs.map(([f, fi])=> ({ k: {}, rate: {}, rateCal: {}, prodCal: L0 ? Object.fromEntries(GAS.map(g=> [g, isoCum(values['E: held shape, unconstrained'][fi][g].map(a=> (a - L0[g].intercept)/L0[g].slope), hoursOf(f)).total])) : {} }));
const base = res['today: free fit'];
console.log(`## k from the table, the Production Rate (rates over 0–24 h) and the run's production (calibration), change from today in %: the largest over the ${runs.length} run files (median)\n`);
console.log('| candidate | k H₂ | k O₂ | rate H₂ (k) | rate O₂ (k) | rate H₂ (cal.) | rate O₂ (cal.) | production H₂ (cal.) | production O₂ (cal.) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const name of Object.keys(res)){ const ch = sel => change(res[name], base, sel); console.log(`| ${name} | ${ch(x=> x.k.H2)} | ${ch(x=> x.k.O2)} | ${ch(x=> x.rate.H2)} | ${ch(x=> x.rate.O2)} | ${ch(x=> x.rateCal.H2)} | ${ch(x=> x.rateCal.O2)} | ${ch(x=> x.prodCal.H2)} | ${ch(x=> x.prodCal.O2)} |`); }
const low = runs.map((_, i)=> i).filter(i=> base[i].prodCal.H2 < 0.05*Math.max(...base.map(b=> b.prodCal.H2)));
console.log(`\nThe ${low.length} run files of little H₂ (production under 5 % of the largest), H₂ production (cal.) change from today, % each:\n`);
for (const name of Object.keys(res)) console.log(`- ${name}: ${low.map(i=> fmt(100*(res[name][i].prodCal.H2 - base[i].prodCal.H2)/base[i].prodCal.H2, 1)).join(', ')}`);
console.log(`\n## Cost\n\n- free fit ${fmt(mean(recs.map(r=> r.ms)), 0)} ms a chromatogram (mean, this machine, one thread); the held-shape step ${fmt(mean(recs.filter(r=> fin(r.msLin)).map(r=> r.msLin)), 2)} ms for both gases; restarts ${ok.filter(r=> r.w.restarted).length}, not converged ${ok.filter(r=> !r.w.ok).length}`);

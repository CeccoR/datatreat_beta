/* Round 4: every chromatogram of the user's runs (and of both calibrations) fitted twice, by the
   engine as it is (free shapes) and with the shapes fixed from the new calibration's standards
   (r4-fixed.mjs); the drift check; a one-ulp reproducibility test; the calibration lines, k and
   the Production Rate from each. Prints aggregates only.
     node r4-compare.mjs DATA CALTCD CALTABLE [workers]
   CALTCD, CALTABLE: the new calibration's files, by their path or by their name in DATA (e.g.
   CALS_TCD_filtrato.csv). r4-run.mjs runs this and r4-drift.mjs in one command. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { integrateChromatogram } from '../../../gc-tcd.js';
import { readTcd } from '../../../gc-tcd-read.js';
import { readGc } from '../../../gc-model.js';
import { decodeText } from '../../../textdata.js';
import { loadPairs, fin, med, quant, mean, sd, fmt } from './lib.mjs';
import { fixedFit, driftQ, templatesFrom } from './r4-fixed.mjs';
import { calLines, runEffects, change } from './downstream.mjs';

const txt = (D, f)=> decodeText(new Uint8Array(fs.readFileSync(path.resolve(D, f))));
// The files, each with its period: the new calibration, the old one, November's runs, March's.
function sets(D, calTcd, calTab){
  const pairs = loadPairs(D);
  const nd = readTcd(txt(D, calTcd)), nt = readGc(txt(D, calTab), true);
  const period = p => p.cal ? 'calibration (old file)' : /^2026\.11/.test(p.name) ? 'November runs' : 'March runs';
  return [...pairs.map(p=> ({ name: p.name, period: period(p), d: p.d, t: p.t, cal: p.cal })), { name: 'new calibration', period: 'new calibration', d: nd, t: nt, cal: true, isNew: true }];
}
function one(t, y, tpl){
  const t0 = performance.now(), w = integrateChromatogram(t, y).windows[0], msFree = performance.now() - t0;
  if (!w.p) return { beyond: true };
  const fx = fixedFit(t, y, tpl), q = driftQ(fx, tpl);
  // reproducibility: the same data times (1 + 1e-12), fitted again both ways
  const y2 = y.map(v=> v*(1 + 1e-12)), w2 = integrateChromatogram(t, y2).windows[0], f2 = fixedFit(t, y2, tpl);
  return { free: { H2: w.peaks[0].area, O2: w.peaks[1].area, chi2r: w.chi2r, nfev: w.nfevTotal, restarted: w.restarted, ms: msFree, H2b: w2.peaks[0].area, O2b: w2.peaks[1].area },
    fixed: { H2: fx.areas.H2, O2: fx.areas.O2, chi2r: fx.ssr/fx.n/w.noise**2, ms: fx.ms, H2b: f2.areas.H2, O2b: f2.areas.O2, apex: fx.apex }, q };
}

if (isMainThread){
  const [DATA, CALTCD, CALTAB, NW = '4'] = process.argv.slice(2);
  if (!CALTAB){ console.error('node r4-compare.mjs DATA CALTCD CALTABLE [workers]'); process.exit(1); }
  const S = sets(DATA, CALTCD, CALTAB), nc = S.find(s=> s.isNew);
  const tpl = templatesFrom(nc.d.t, nc.d.cols, { o2Hi: 10000 });
  const jobs = []; S.forEach((s, si)=> !s.d.error && s.d.cols.forEach((_, j)=> jobs.push([si, j])));
  const res = (await Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((ok, no)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { DATA, CALTCD, CALTAB, tpl, jobs: jobs.filter((_, q)=> q % +NW === k) } });
    w.on('message', ok); w.on('error', no);
  })))).flat().filter(r=> !r.beyond);
  console.log(`# Round 4: free fit against the calibration's fixed shapes (${res.length} chromatograms)\n`);
  console.log(`Templates from the new calibration: H₂ from ${tpl.n.H2} standards, O₂ from ${tpl.n.O2} (0.2–1 %), S310 from ${tpl.n.S310}; the step's width ${fmt(tpl.stepWidth, 2)} s.\n`);
  // areas against peak size, per gas and period
  const periods = [...new Set(S.map(s=> s.period))];
  console.log('## Areas: fixed against free\n');
  console.log('| period | gas | peaks > 1000 area: (fixed − free)/free median [q05, q95] | 100–1000 | < 100: fixed − free, median [q05, q95] (area) | χ²ᵣ free / fixed (median) |');
  console.log('|---|---|---:|---:|---:|---:|');
  for (const p of periods) for (const g of ['H2', 'O2']){
    const R = res.filter(r=> S[r.si].period === p);
    const rel = (lo, hi)=>{ const v = R.filter(r=> r.free[g] > lo && r.free[g] <= hi).map(r=> (r.fixed[g] - r.free[g])/r.free[g]); return v.length ? `${fmt(100*med(v), 2)} % [${fmt(100*quant(v, 0.05), 2)}, ${fmt(100*quant(v, 0.95), 2)}] (${v.length})` : '—'; };
    const small = R.filter(r=> r.free[g] <= 100).map(r=> r.fixed[g] - r.free[g]);
    console.log(`| ${p} | ${g} | ${rel(1000, Infinity)} | ${rel(100, 1000)} | ${small.length ? `${fmt(med(small), 2)} [${fmt(quant(small, 0.05), 1)}, ${fmt(quant(small, 0.95), 1)}] (${small.length})` : '—'} | ${fmt(med(R.map(r=> r.free.chi2r)), 2)} / ${fmt(med(R.map(r=> r.fixed.chi2r)), 2)} |`);
  }
  console.log('\n## The drift check (Q: the residual\'s fall when the peak may shift, widen and change curvature; ≈ 1 where the template fits)\n');
  console.log('| period | gas | clear peaks | Q median | Q q95 | Q > 25 |');
  console.log('|---|---|---:|---:|---:|---:|');
  for (const p of periods) for (const g of ['H2', 'O2']){
    const v = res.filter(r=> S[r.si].period === p).map(r=> r.q[g]).filter(fin);
    if (v.length) console.log(`| ${p} | ${g} | ${v.length} | ${fmt(med(v), 1)} | ${fmt(quant(v, 0.95), 1)} | ${v.filter(x=> x > 25).length} |`);
  }
  // reproducibility: one part in 10^12 on the data
  const rep = k => res.map(r=> Math.max(Math.abs(r[k].H2b - r[k].H2)/Math.max(1, Math.abs(r[k].H2)), Math.abs(r[k].O2b - r[k].O2)/Math.max(1, Math.abs(r[k].O2))));
  console.log(`\n## Reproducibility (the data × (1 + 10⁻¹²), fitted again)\n\n- free fit: H₂ or O₂ moved by > 10⁻⁶ in ${rep('free').filter(v=> v > 1e-6).length} of ${res.length}, by > 1 % in ${rep('free').filter(v=> v > 0.01).length}; largest ${fmt(100*Math.max(...rep('free')), 2)} %`);
  console.log(`- fixed shapes: by > 10⁻⁶ in ${rep('fixed').filter(v=> v > 1e-6).length}, largest ${fmt(100*Math.max(...rep('fixed')), 6)} %`);
  // replicates: the new calibration's three injections a level
  const cal = res.filter(r=> S[r.si].isNew), names = nc.t.names;
  const lv = cal.map(r=>{ const m = String(names[r.j]).match(/cal_([A-Za-z0-9]+)_([\d.,]+)%/); return { r, gas: m[1], conc: +m[2] }; });
  console.log('\n## The new calibration: replicates (CV of the three areas a level) and lines\n');
  console.log('| standard | free: area mean, CV | fixed: area mean, CV | fixed/free |');
  console.log('|---|---:|---:|---:|');
  for (const key of [...new Set(lv.map(x=> `${x.gas} ${x.conc}`))]){
    const X = lv.filter(x=> `${x.gas} ${x.conc}` === key), g = X[0].gas;
    const a = X.map(x=> x.r.free[g]), b = X.map(x=> x.r.fixed[g]);
    console.log(`| ${key} % | ${fmt(mean(a), 1)}, ${fmt(100*sd(a)/mean(a), 2)} % | ${fmt(mean(b), 1)}, ${fmt(100*sd(b)/mean(b), 2)} % | ${fmt(mean(b)/mean(a), 4)} |`);
  }
  const std = lv.map((x, i)=> ({ i, gas: x.gas, conc: x.conc }));
  const lines = Object.fromEntries(['free', 'fixed'].map(k=> [k, calLines(std, (i, g)=> lv[i].r[k][g])]));
  for (const k of ['free', 'fixed']){ const { O, H0 } = lines[k]; console.log(`\n- ${k}: H₂ through 0 slope ${fmt(H0.slope, 1)}; O₂ slope ${fmt(O.slope, 1)}, intercept ${fmt(O.intercept/O.slope*1e4, 1)} ppm, R² ${fmt(O.r2, 6)}; O₂ standards' worst relative deviation from the line ${fmt(100*Math.max(...O.residuals.map(x=> Math.abs(x.relDev))), 2)} %`); }
  // Production Rate on the run files with a table as long as their chromatograms
  const runs = S.map((s, si)=> [s, si]).filter(([s, si])=> !s.cal && s.t && s.t.injDates.length === s.d.cols.length && res.filter(r=> r.si === si).length === s.d.cols.length);
  const eff = k => runs.map(([s, si])=>{ const R = res.filter(r=> r.si === si).sort((a, b)=> a.j - b.j); return runEffects({ name: s.name, table: { injDates: s.t.injDates.map(Number), h2: s.t.gas.h2 ? Array.from(s.t.gas.h2) : null, o2: s.t.gas.o2 ? Array.from(s.t.gas.o2) : null } }, { H2: R.map(r=> r[k].H2), O2: R.map(r=> r[k].O2) }, lines[k]); });
  const base = eff('free'), fx = eff('fixed');
  console.log(`\n## k and the Production Rate (lines from the new calibration), fixed against free, % (largest over ${runs.length} run files (median))\n`);
  console.log(`| k H₂ | k O₂ | rate H₂ (k) | rate O₂ (k) | rate H₂ (cal.) | rate O₂ (cal.) | production H₂ (cal.) | production O₂ (cal.) |`);
  console.log('|---:|---:|---:|---:|---:|---:|---:|---:|');
  const ch = sel => change(fx, base, sel);
  console.log(`| ${ch(x=> x.k.H2)} | ${ch(x=> x.k.O2)} | ${ch(x=> x.rate.H2)} | ${ch(x=> x.rate.O2)} | ${ch(x=> x.rateCal.H2)} | ${ch(x=> x.rateCal.O2)} | ${ch(x=> x.prodCal.H2)} | ${ch(x=> x.prodCal.O2)} |`);
  console.log(`\n## Speed (one thread)\n\n- free fit: ${fmt(mean(res.map(r=> r.free.ms)), 0)} ms a chromatogram (median ${fmt(med(res.map(r=> r.free.ms)), 0)}); restarted ${res.filter(r=> r.free.restarted).length} of ${res.length}\n- fixed shapes: ${fmt(mean(res.map(r=> r.fixed.ms)), 1)} ms (median ${fmt(med(res.map(r=> r.fixed.ms)), 1)})`);
} else {
  const S = sets(workerData.DATA, workerData.CALTCD, workerData.CALTAB), out = [];
  for (const [si, j] of workerData.jobs){ const { t, cols } = S[si].d; out.push({ si, j, ...one(t, cols[j], workerData.tpl) }); }
  parentPort.postMessage(out);
}

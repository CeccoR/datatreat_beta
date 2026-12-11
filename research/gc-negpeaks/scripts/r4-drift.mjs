/* Round 4: how far each period's peaks are from the calibration's shapes. Per chromatogram: the
   free fit's shape of H2 and O2, its distance from the calibration's template (the share of the
   unit area misplaced, ½∫|c − T|), each gas fixed alone (the other from the chromatogram's own
   free fit) against the free fit, and the drift check's delta. Aggregates only.
     node r4-drift.mjs DATA CALTCD [workers]
   CALTCD: the new calibration's raw chromatograms, by their path or by their name in DATA. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { integrateChromatogram, physical } from '../../../gc-tcd.js';
import { readTcd } from '../../../gc-tcd-read.js';
import { decodeText } from '../../../textdata.js';
import { loadPairs, fin, med, quant, fmt } from './lib.mjs';
import { fixedFit, driftQ, templatesFrom, curveOf, template } from './r4-fixed.mjs';

const sets = (D, calTcd)=>{
  const pairs = loadPairs(D).filter(p=> !p.cal);
  return [...pairs.map(p=> ({ period: /^2026\.11/.test(p.name) ? 'November runs' : 'March runs', d: p.d })), { period: 'new calibration', d: readTcd(decodeText(new Uint8Array(fs.readFileSync(path.resolve(D, calTcd))))) }];
};
function one(t, y, tpl){
  const w = integrateChromatogram(t, y).windows[0];
  if (!w.p) return null;
  const out = { free: { H2: w.peaks[0].area, O2: w.peaks[1].area } };
  for (const [k, g] of [[0, 'H2'], [1, 'O2']]){
    const c = curveOf(w.p, k), ph = physical(w.p, 8*k);
    out[g] = { dist: 0.5*c.y.reduce((s, v, i)=> s + Math.abs(v - tpl[g][i]), 0)*0.01, sigma: ph.sigma, dmu: ph.dmu, fc: ph.fc, tau1: ph.tau1, tau2: ph.tau2, w2: ph.w2 };
    // this gas fixed from the calibration, the other from the chromatogram's own free fit
    const own = { ...tpl, [k ? 'H2' : 'O2']: template([curveOf(w.p, 1 - k)]) };
    const fx = fixedFit(t, y, own), q = driftQ(fx, own);
    out[g].fixed = fx.areas[g]; out[g].delta = q[g + 'delta']; out[g].Q = q[g];
  }
  return out;
}
if (isMainThread){
  const [DATA, CALTCD, NW = '4'] = process.argv.slice(2);
  const S = sets(DATA, CALTCD), nc = S[S.length - 1], tpl = templatesFrom(nc.d.t, nc.d.cols, { o2Hi: 10000 });
  const jobs = []; S.forEach((s, si)=> s.d.cols.forEach((_, j)=> jobs.push([si, j])));
  const res = (await Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((ok, no)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { DATA, CALTCD, tpl, jobs: jobs.filter((_, q)=> q % +NW === k) } });
    w.on('message', ok); w.on('error', no);
  })))).flat().filter(r=> r.r);
  console.log('# Round 4: the peaks\' shapes by period, against the new calibration\'s\n');
  console.log('| period | gas | peaks | σ | dmu | fc (shoulder) | τ1 | τ2 | w2 | shape distance from the template (share of area) | this gas fixed: (fixed − free)/free | delta (drift check) median [q95] | delta > 1 % |');
  console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const p of ['new calibration', 'November runs', 'March runs']) for (const [g, lo] of [['H2', 1000], ['O2', 300]]){
    const X = res.filter(r=> S[r.si].period === p && r.r.free[g] > lo && (g === 'H2' || r.r.free[g] < 10000)).map(r=> ({ ...r.r[g], A: r.r.free[g] }));
    if (!X.length) continue;
    const m = k => fmt(med(X.map(x=> x[k])), 3), rel = X.map(x=> (x.fixed - x.A)/x.A), dl = X.map(x=> x.delta).filter(fin);
    console.log(`| ${p} | ${g} | ${X.length} | ${m('sigma')} | ${m('dmu')} | ${m('fc')} | ${m('tau1')} | ${m('tau2')} | ${m('w2')} | ${fmt(100*med(X.map(x=> x.dist)), 1)} % | ${fmt(100*med(rel), 2)} % [${fmt(100*quant(rel, 0.05), 2)}, ${fmt(100*quant(rel, 0.95), 2)}] | ${fmt(100*med(dl), 2)} % [${fmt(100*quant(dl, 0.95), 2)}] | ${dl.filter(v=> v > 0.01).length} |`);
  }
  // the check against the loss: among peaks whose delta stays under 1 %, the area's error
  const all = res.flatMap(r=> ['H2', 'O2'].map(g=> ({ g, A: r.r.free[g], f: r.r[g].fixed, d: r.r[g].delta }))).filter(x=> fin(x.d) && x.A > 300);
  for (const lim of [0.005, 0.01, 0.02]){
    const ok = all.filter(x=> x.d <= lim), bad = all.filter(x=> x.d > lim), e = x => Math.abs(x.f - x.A)/x.A;
    console.log(`\n- delta ≤ ${100*lim} %: ${ok.length} peaks, |area error| median ${fmt(100*med(ok.map(e)), 2)} %, q95 ${fmt(100*quant(ok.map(e), 0.95), 2)} %; above: ${bad.length}, median ${fmt(100*med(bad.map(e)), 2)} %`);
  }
} else {
  const S = sets(workerData.DATA, workerData.CALTCD);
  parentPort.postMessage(workerData.jobs.map(([si, j])=> ({ si, j, r: one(S[si].d.t, S[si].d.cols[j], workerData.tpl) })));
}

/* Equivalence: the user's chromatograms integrated by today's method and by the user's setup as
   a declared method (method.mjs USER_PRESET), with today's H2-O2 edges kept (explicit) and with
   every window derived (auto). Aggregates only.
     node equiv.mjs DATA [workers] */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { integrateChromatogram, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { loadPairs, med, quant, fmt } from '../../gc-negpeaks/scripts/lib.mjs';
import { USER_PRESET, deriveMethod } from './method.mjs';

const METHODS = { today: DEFAULT_METHOD, explicit: deriveMethod(USER_PRESET), auto: deriveMethod({ ...USER_PRESET, windows: null }) };
const slim = r => ({ gases: Object.fromEntries(Object.entries(r.gases).map(([g, x])=> [g, x.area])), wins: r.windows.map(w=> ({ key: w.key, chi2r: w.chi2r, ok: w.ok, beyond: !!w.beyondData })) });

if (isMainThread){
  const [DATA, NW = '4'] = process.argv.slice(2);
  const pairs = loadPairs(DATA), jobs = [];
  pairs.forEach((p, fi)=> !p.d.error && p.d.cols.forEach((_, j)=> jobs.push([fi, j])));
  const T0 = Date.now();
  const res = (await Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((ok, no)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { DATA, jobs: jobs.filter((_, q)=> q % +NW === k) } });
    w.on('message', ok); w.on('error', no);
  })))).flat();
  console.log(`${res.length} chromatograms, 3 methods, ${((Date.now() - T0)/1000).toFixed(0)} s\n`);
  const core = { ...USER_PRESET, peaks: USER_PRESET.peaks.filter(p=> ['H2', 'O2', 'S310'].includes(p.label)) };
  console.log(`- the preset with H2, O2, S310 and the step alone: its method's JSON equal to today's: ${JSON.stringify(deriveMethod(core)) === JSON.stringify(DEFAULT_METHOD)}`);
  console.log(`- the H2O2 window of the full preset equal to today's: ${JSON.stringify(METHODS.explicit.windows.find(w=> w.key === 'H2O2')) === JSON.stringify(DEFAULT_METHOD.windows[0])}`);
  for (const [k, m] of Object.entries(METHODS)) console.log(`- ${k}: ${m.windows.map(w=> `${w.key} ${w.from}–${w.to} s (${w.peaks.map(p=> p.name).join(', ')}${w.steps.length ? ', a step' : ''})`).join('; ')}`);
  const ok = res.filter(r=> Number.isFinite(r.today.gases.h2));
  for (const k of ['explicit', 'auto']){
    console.log(`\n${k} against today (${ok.length} chromatograms fitted):`);
    for (const g of ['h2', 'o2']){
      const same = ok.filter(r=> r[k].gases[g] === r.today.gases[g]).length;
      const big = ok.filter(r=> r.today.gases[g] > 300), rel = big.map(r=> Math.abs(r[k].gases[g] - r.today.gases[g])/r.today.gases[g]);
      const small = ok.filter(r=> Math.abs(r.today.gases[g]) <= 300), abs = small.map(r=> Math.abs(r[k].gases[g] - r.today.gases[g]));
      console.log(`  ${g.toUpperCase()}: identical to the bit ${same}/${ok.length}; above 300 area (${big.length}): |Δ|/A median ${fmt(100*med(rel), 3)} %, q95 ${fmt(100*quant(rel, 0.95), 3)} %, max ${fmt(100*Math.max(0, ...rel), 2)} %; at or below 300 (${small.length}): |Δ| median ${fmt(med(abs), 2)}, q95 ${fmt(quant(abs, 0.95), 2)}, max ${fmt(Math.max(0, ...abs), 1)} area`);
    }
    const ws = [...new Set(ok.flatMap(r=> r[k].wins.map(w=> w.key)))];
    for (const key of ws){
      const W = ok.map(r=> r[k].wins.find(w=> w.key === key)).filter(w=> w && !w.beyond);
      console.log(`  window ${key}: fitted ${W.length}, not converged ${W.filter(w=> !w.ok).length}, χ²ᵣ median ${fmt(med(W.map(w=> w.chi2r)), 2)}, above 4: ${W.filter(w=> w.chi2r > 4).length}`);
    }
  }
  const n2 = ok.map(r=> r.explicit.gases.n2).filter(Number.isFinite);
  console.log(`\nN2 (a new gas, explicit method): area median ${fmt(med(n2), 0)} (q05 ${fmt(quant(n2, 0.05), 0)}, q95 ${fmt(quant(n2, 0.95), 0)}); negative ${n2.filter(v=> v < 0).length}`);
} else {
  const pairs = loadPairs(workerData.DATA), out = [];
  for (const [fi, j] of workerData.jobs){
    const { t, cols } = pairs[fi].d, rec = { fi, j };
    for (const [k, m] of Object.entries(METHODS)) rec[k] = slim(integrateChromatogram(t, cols[j], m));
    out.push(rec);
  }
  parentPort.postMessage(out);
}

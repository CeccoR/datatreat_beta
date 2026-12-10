/* The user's chromatograms: each integrated by the engine as it is (the free fit), then its H2
   and O2 estimated again with the shape and position held (model.mjs linear), the shapes from
   the strong peaks of the same file, else the reference.
     node real-run.mjs DATA OUT [workers] [calPrefix]
   OUT gets real.json, per chromatogram: it holds results of the user's data and stays in the
   container (OUT outside the repository); real-report.mjs prints only aggregates of it. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { integrateChromatogram, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { loadPairs, save } from './lib.mjs';
import { REF, DELTA, runShape, heldMu, linear } from './model.mjs';

const compact = w => ({ key: w.key, p: w.p, tc: w.tc, noise: w.noise, chi2r: w.chi2r, ok: w.ok, nfev: w.nfevTotal, restarted: w.restarted, spikes: w.spikes, excluded: w.excluded,
  beyond: !!w.beyondData, peaks: w.peaks.map(p=> ({ area: p.area, sd: p.sd })) });

if (isMainThread){
  const [DATA, OUT, NW = '4', calPrefix = 'CALS'] = process.argv.slice(2);
  if (!DATA || !OUT){ console.error('node real-run.mjs DATA OUT [workers] [calPrefix]'); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const pairs = loadPairs(DATA, { calPrefix });
  const jobs = []; pairs.forEach((p, fi)=> !p.d.error && p.d.cols.forEach((_, j)=> jobs.push([fi, j])));
  const run = (shapes)=> Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((res, rej)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { DATA, calPrefix, jobs: jobs.filter((_, q)=> q % +NW === k), shapes } });
    w.on('message', res); w.on('error', rej);
  }))).then(parts=> parts.flat().sort((a, b)=> a.fi - b.fi || a.j - b.j));
  const T0 = Date.now();
  const first = await run(null);
  /* each file's shapes: from its strong peaks (≥ 3 of 300 area, O2 150), else from its
     middling ones (≥ 5 of 30 area), else the reference */
  const shapes = pairs.map((p, fi)=>{
    const fits = first.filter(r=> r.fi === fi).map(r=> r.w);
    const ref = g => ({ q: REF[g].q, mu: REF[g].mu, delta: DELTA, n: 0, tier: 'reference' });
    const tiered = (g, strong)=>{ const a = runShape(fits, g, { minArea: strong }); if (a) return { ...a, tier: 'strong' };
      const b = runShape(fits, g, { minArea: 30, min: 5 }); return b ? { ...b, tier: 'middling' } : ref(g); };
    return { H2: tiered('H2', 300), O2: tiered('O2', 150) };
  });
  const recs = await run(shapes);
  save(path.join(OUT, 'real.json'), { files: pairs.map(p=> ({ name: p.name, cal: p.cal, n: p.d.cols ? p.d.cols.length : 0,
    table: p.t ? { injDates: p.t.injDates.map(Number), h2: p.t.gas.h2 ? Array.from(p.t.gas.h2) : null, o2: p.t.gas.o2 ? Array.from(p.t.gas.o2) : null, names: p.t.names } : null })),
  shapes, recs });
  console.log(`${recs.length} chromatograms, ${((Date.now() - T0)/1000).toFixed(0)} s (two passes)`);
} else {
  const pairs = loadPairs(workerData.DATA, { calPrefix: workerData.calPrefix }), out = [];
  for (const [fi, j] of workerData.jobs){
    const { t, cols } = pairs[fi].d, y = cols[j];
    const t0 = performance.now();
    const w = integrateChromatogram(t, y, DEFAULT_METHOD).windows[0];
    const ms = performance.now() - t0, rec = { fi, j, ms, w: compact(w) };
    if (workerData.shapes && w.p){
      const t1 = performance.now();
      rec.lin = {};
      for (const gas of ['H2', 'O2']){
        const sh = workerData.shapes[fi][gas], mu = heldMu(w, gas, sh), l = linear(t, y, w, gas, sh.q, mu);
        rec.lin[gas] = { A: l.A, sdAcf: l.sdAcf, sdWhite: l.sdWhite, mu };
      }
      rec.msLin = performance.now() - t1;
    }
    out.push(rec);
  }
  parentPort.postMessage(out);
}

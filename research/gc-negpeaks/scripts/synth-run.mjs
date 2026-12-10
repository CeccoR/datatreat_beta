/* The synthetic study: chromatograms drawn from the engine's model, of known areas, on real
   noise (peak-free stretches of the runs in DATA) or white noise; each fitted by the engine as
   it is (the free fit), then its weak H2 or O2 estimated again with shape and position held
   (model.mjs linear), the shape taken from the strong peaks of its own synthetic run.
     node synth-run.mjs DATA OUT [workers]
   OUT gets synth.json (every fit: truth, free fit, linear estimates). DATA is read only for its
   noise; OUT must be outside the repository. */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { integrateChromatogram, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { loadPairs, rng, save } from './lib.mjs';
import { T, REF, DELTA, draw, stretches, scaled, runTruth, runShape, heldMu, linear } from './model.mjs';

const H2_LEVELS = [0, 2.5, 5, 10, 15, 25, 50];
const methodWith = fit => fit ? { ...structuredClone(DEFAULT_METHOD), fit: { ...structuredClone(DEFAULT_METHOD.fit), ...fit } } : DEFAULT_METHOD;
const METHODS = { def: null, mu03: { shiftAllowance: 0.3 }, mu06: { shiftAllowance: 0.6 } };

/* The jobs. Each: { sc (scenario), fi (noise file), si (stretch), h2, o2, scale, drift, white,
   method, strong }. Scenarios: H (H2 levels beside O2 200), D (μ drifting 0.3 s), N2 (noise ×2),
   O (O2 weak beside H2 0), OH (O2 weak beside H2 20000), BO (H2 weak beside O2 50000), W (white
   noise, σ 1.55, no data), M3/M6 (the free fit with μ held within ±0.3/±0.6 s), and the strong
   injections each synthetic run takes its shapes from (strong: 6 a run and drift). */
function jobsOf(st){
  const J = [], files = [...new Set(st.map(s=> s.fi))];
  for (const drift of [0.1, 0.3]) for (const fi of files) st.map((s, si)=> [s, si]).filter(([s])=> s.fi === fi && s.S === 346).slice(0, 6)
    .forEach(([, si])=> J.push({ sc: 'strong', fi, si, h2: 5000, o2: 200, scale: 1, drift, strong: true }));
  st.forEach((s, si)=>{
    for (const h2 of H2_LEVELS) J.push({ sc: 'H', fi: s.fi, si, h2, o2: 200, scale: 1, drift: 0.1 });
    for (const h2 of [0, 10]) J.push({ sc: 'D', fi: s.fi, si, h2, o2: 200, scale: 1, drift: 0.3 });
    if (si % 2) return;
    for (const h2 of [0, 10, 20]) J.push({ sc: 'N2', fi: s.fi, si, h2, o2: 200, scale: 2, drift: 0.1 });
    for (const o2 of [0, 5, 10, 25]) J.push({ sc: 'O', fi: s.fi, si, h2: 0, o2, scale: 1, drift: 0.1 });
    for (const o2 of [0, 10]) J.push({ sc: 'OH', fi: s.fi, si, h2: 20000, o2, scale: 1, drift: 0.1 });
    for (const h2 of [0, 10]) J.push({ sc: 'BO', fi: s.fi, si, h2, o2: 50000, scale: 1, drift: 0.1 });
    for (const h2 of [0, 5, 10, 25]) for (const m of ['mu03', 'mu06']) J.push({ sc: m === 'mu03' ? 'M3' : 'M6', fi: s.fi, si, h2, o2: 200, scale: 1, drift: 0.1, method: m });
  });
  for (let r = 0; r < 200; r++) for (const h2 of [0, 2.5, 5, 10]) J.push({ sc: 'W', fi: -1, si: -1, h2, o2: 200, white: 1.55, drift: 0.1, seed: 9001 + 7*r + 1000*h2 });
  return J.map((j, i)=> ({ ...j, i }));
}
// A job's chromatogram: its run's shapes, its own drift, step and S310 (seeded by the job).
function chromOf(j, st){
  const tr = runTruth(1000 + Math.max(j.fi, 0)), r = rng(7919*(j.i + 1));
  const muH2 = tr.mu + j.drift*r.n(), dMuO2 = 0.07*r.n(), stepH = -11.7 + 2.5*r.n(), s310 = 8 + 22*r.u();
  const base = j.white != null ? null : scaled(st[j.si].seg, j.scale);
  return { y: draw({ h2: j.h2, o2: j.o2, s310, stepH, muH2, dMuO2, truth: tr, base, white: j.white, seed: j.seed }), truth: { muH2, muO2: muH2 + DELTA + dMuO2, q: tr } };
}
const compact = w => ({ key: w.key, p: w.p, tc: w.tc, noise: w.noise, chi2r: w.chi2r, ok: w.ok, nfev: w.nfevTotal, restarted: w.restarted, spikes: w.spikes, excluded: w.excluded,
  peaks: w.peaks.map(p=> ({ area: p.area, sd: p.sd })) });

/* The linear estimates of a job's weak gas: the shape and mu held four ways: its run's shape
   with mu from its other gas (run), its run's median mu (runMed), the truth (oracle), the
   reference shape with no strong peak to borrow from (ref). */
function linears(j, y, w, truth, shapes){
  const gas = j.sc === 'O' || j.sc === 'OH' ? 'O2' : 'H2', run = shapes[`${Math.max(j.fi, 0)}|${j.drift}`], sh = run && run[gas];
  const ref = { q: REF[gas].q, mu: REF[gas].mu, delta: DELTA };
  const out = {};
  const put = (k, q, mu)=>{ const l = linear(T, y, w, gas, q, mu); out[k] = { A: l.A, sdAcf: l.sdAcf, sdWhite: l.sdWhite, mu }; };
  if (sh){ put('run', sh.q, heldMu(w, gas, sh)); put('runMed', sh.q, sh.mu); }
  put('oracle', truth.q[gas], gas === 'H2' ? truth.muH2 : truth.muO2);
  put('ref', ref.q, heldMu(w, gas, ref));
  return { gas, lin: out };
}

if (isMainThread){
  const [DATA, OUT, NW = '4'] = process.argv.slice(2);
  if (!DATA || !OUT){ console.error('node synth-run.mjs DATA OUT [workers]'); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const st = stretches(loadPairs(DATA)), jobs = jobsOf(st);
  const runAll = (idx, shapes)=> Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((res, rej)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { DATA, idx: idx.filter((_, q)=> q % +NW === k), shapes } });
    w.on('message', res); w.on('error', rej);
  }))).then(parts=> parts.flat());
  const T0 = Date.now();
  // the strong injections first: each synthetic run's shapes
  const strong = await runAll(jobs.filter(j=> j.strong).map(j=> j.i), {});
  const shapes = {};
  for (const key of new Set(strong.map(r=> `${r.fi}|${r.drift}`))){
    const fits = strong.filter(r=> `${r.fi}|${r.drift}` === key).map(r=> r.w);
    shapes[key] = { H2: runShape(fits, 'H2'), O2: runShape(fits, 'O2', { minArea: 150 }) };
  }
  const rest = await runAll(jobs.filter(j=> !j.strong).map(j=> j.i), shapes);
  save(path.join(OUT, 'synth.json'), { stretches: st.length, shapes, recs: strong.concat(rest).sort((a, b)=> a.i - b.i) });
  console.log(`${jobs.length} fits, ${((Date.now() - T0)/1000).toFixed(0)} s, ${st.length} noise stretches`);
} else {
  const st = stretches(loadPairs(workerData.DATA)), jobs = jobsOf(st), out = [];
  for (const i of workerData.idx){
    const j = jobs[i], { y, truth } = chromOf(j, st);
    const t0 = performance.now();
    const w = integrateChromatogram(T, y, methodWith(METHODS[j.method || 'def'])).windows[0];
    const ms = performance.now() - t0;
    const rec = { ...j, ms, w: compact(w), truth: { muH2: truth.muH2, muO2: truth.muO2 } };
    if (!j.strong && !j.method && w.p) Object.assign(rec, linears(j, y, w, truth, workerData.shapes));
    out.push(rec);
  }
  parentPort.postMessage(out);
}

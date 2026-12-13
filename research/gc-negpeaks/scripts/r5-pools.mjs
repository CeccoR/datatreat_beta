/* Round 5: large pools of the free fit's noise areas, for the budget study (r5-budget.mjs).
   user: round 3's synthetic window in the user's run chromatograms (r3-transplant.mjs, rebuilt
     to the bit: the level-0 area is checked against round 3's), each chromatogram's own noise
     windows at random places in its clean stretches, ⌈4000/n⌉ of them (n: its run's
     chromatograms), fitted again under its level-0 background;
   colour: wholly synthetic series (no user data) of 30 chromatograms for each kind of noise of
     round 3's setups, the window drawn on that noise, its areas at true 0, 10, 15, 20 and 30,
     and 134 independent noise windows of the same kind each.
     node r5-pools.mjs user DATA OUT3 OUT [workers]          (OUT3: round 3's output folder)
     node r5-pools.mjs colour OUT [workers] */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { integrateChromatogram } from '../../../gc-tcd.js';
import { loadPairs, load, rng, save } from './lib.mjs';
import { T, stretches, transplantSpec, transplanted, draw, runTruth } from './model.mjs';
import { background, cleanOf, freeNull } from './r3-lib.mjs';
import { noiseWindows } from './r3-clean.mjs';

const POOL = 4000, LEVELS = [0, 10, 15, 20, 30], NC = 30;
// round 3's noises (r3-setups.mjs): white, moving-averaged white, AR(1), wandering AR(1)
const NOISES = { white: { phi: 0, ma: 1, sd: 1.5 }, smooth: { phi: 0, ma: 5, sd: 3 }, ar: { phi: 0.85, ma: 1, sd: 3 }, wander: { phi: 0.97, ma: 3, sd: 3 } };
function noise(nz, n, r){
  const e = Array.from({ length: n + 300 }, ()=> r.n()), out = new Float64Array(n);
  let prev = 0;
  for (let i = 0; i < n + 300; i++){
    let s = 0; for (let q = 0; q < nz.ma; q++) s += e[Math.max(0, i - q)];
    prev = nz.phi*prev + Math.sqrt(1 - nz.phi*nz.phi)*s/Math.sqrt(nz.ma);
    if (i >= 300) out[i - 300] = nz.sd*prev;
  }
  return out;
}
const fitArea = y =>{ const t0 = performance.now(), w = integrateChromatogram(T, y).windows[0]; return { w, ms: performance.now() - t0 }; };

function userOne(p, fi, j, seg, K, A0){
  const spec = transplantSpec(fi, j), { y, yw } = transplanted(p, j, spec, seg, 0);
  const c = cleanOf(p.d.t, y), { w } = fitArea(yw);
  const all = noiseWindows(c.y, c.stretches, T.length, 1), r = rng(31*(1000*fi + j) + 7);
  const wins = Array.from({ length: Math.min(K, all.length) }, ()=> all[Math.floor(r.u()*all.length)]);
  const t0 = performance.now(), nul = freeNull(T, background(T, w.p, w.tc, 0), wins, 0);
  return { fi, j, same: w.peaks[0].area === A0, null: nul, ms: (performance.now() - t0)/nul.length };
}
function colourOne(name, k){
  const nz = NOISES[name], r = rng(9973*(k + 1) + name.length*101), tr = runTruth(5000 + k);
  const spec = { muH2: tr.mu + 0.1*r.n(), s310: 8 + 22*r.u(), stepH: -11.7 + 2.5*r.n(), dMuO2: 0.07*r.n() };
  const base = Array.from(noise(nz, T.length, r), (v, i)=> -4500 + 0.006*(T[i] - 297) + v);
  const levels = LEVELS.map(L=>{ const { w } = fitArea(draw({ h2: L, o2: 200, ...spec, truth: tr, base })); return { L, A: w.peaks[0].area, w }; });
  const w0 = levels[0].w, bg = background(T, w0.p, w0.tc, 0), wins = Array.from({ length: Math.ceil(POOL/NC) }, ()=>{ const v = noise(nz, T.length, r), m = v.reduce((a, x)=> a + x, 0)/v.length; return v.map(x=> x - m); });
  const t0 = performance.now(), nul = freeNull(T, bg, wins, 0);
  return { noise: name, k, levels: levels.map(({ L, A })=> ({ L, A })), null: nul, ms: (performance.now() - t0)/nul.length };
}

if (isMainThread){
  const [what, ...a] = process.argv.slice(2);
  const run = (jobs, NW, data)=> Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((ok, no)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { what, ...data, jobs: jobs.filter((_, q)=> q % +NW === k) } });
    w.on('message', ok); w.on('error', no);
  }))).then(x=> x.flat());
  const T0 = Date.now();
  if (what === 'user'){
    const [DATA, OUT3, OUT, NW = '4'] = a;
    const P = load(path.join(OUT3, 'r3-transplant.json')).recs.filter(r=> r.free.K === 19);
    const n = {}; P.forEach(r=>{ n[r.fi] = (n[r.fi] || 0) + 1; });
    const jobs = P.map(r=> [r.fi, r.j, Math.ceil(POOL/n[r.fi]), r.levels[0].A]);
    const recs = await run(jobs, NW, { DATA });
    fs.mkdirSync(OUT, { recursive: true }); save(path.join(OUT, 'r5-pools-user.json'), { recs });
    console.log(`user: ${recs.length} chromatograms, ${recs.reduce((s, r)=> s + r.null.length, 0)} noise fits, level-0 areas as round 3's: ${recs.filter(r=> r.same).length}/${recs.length}, ${((Date.now() - T0)/1000).toFixed(0)} s`);
  } else if (what === 'colour'){
    const [OUT, NW = '4'] = a;
    const jobs = Object.keys(NOISES).flatMap(nm=> Array.from({ length: NC }, (_, k)=> [nm, k]));
    const recs = await run(jobs, NW, {});
    fs.mkdirSync(OUT, { recursive: true }); save(path.join(OUT, 'r5-pools-colour.json'), { recs });
    console.log(`colour: ${recs.length} chromatograms, ${((Date.now() - T0)/1000).toFixed(0)} s`);
  } else { console.error('node r5-pools.mjs user DATA OUT3 OUT [workers] | colour OUT [workers]'); process.exit(1); }
} else if (workerData.what === 'user'){
  const pairs = loadPairs(workerData.DATA), st = stretches(pairs, { starts: [346] });
  parentPort.postMessage(workerData.jobs.map(([fi, j, K, A0])=> userOne(pairs[fi], fi, j, st.find(q=> q.fi === fi && q.j === j).seg, K, A0)));
} else parentPort.postMessage(workerData.jobs.map(([nm, k])=> colourOne(nm, k)));

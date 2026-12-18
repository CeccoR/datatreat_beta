/* A candidate's runs on the user's data, kept for gate.mjs (README "How to judge a candidate"):
     node ref.mjs DATA OUT --tag=NAME [--engine=PATH] [--spec=SPEC] [--quick] [--parts=full,twins,synth]
                  [--workers=2] [--null] [--hp-files=REGEX] [--hp-mult=8] [--synth-n=20] [--synth2-only=K,…] [--resume]
   (--engine: an engine factory, gc-p2d-speed's engine.mjs by default; --spec: its spec, R's by
   default: lib.mjs R_SPEC; --quick: the stratified subset, else every chromatogram; --null: a run
   of R perturbed, which gate.mjs takes as a null to calibrate its tolerances.) The parts:
   - full: every chromatogram integrated as the app does (each file's noise plan, noise fits,
     refits; on the app's pool), kept as it comes (less the solver's intermediate vectors) with
     each file decided by the candidate's decideSeries (area, free area, T, U, det, sus by gas),
     and each chromatogram's thread cpu and wall time;
   - twins: the free fits under gc-fragile's twins (lib.mjs TWINS: the data × (1 + 1e−12), the
     start × (1 ± 1e−9), (1 ± 1e−7), (1 + 1e−5)), each the candidate's spec with the twin's option:
     the fragility counts; and the full part's refits made again by each twin (in this thread):
     R's own scatter for the refits;
   - starts: the free fits from gc-fragile's varied starts (startsVar): more minima for the best
     known one;
   - synth: the synthetic series (synth.mjs, made once from R's full run, tag R) integrated as the
     app does: false detections, the areas' bias and RMSE;
   - synth2: gate v2's synthetic series with power (synth2.mjs: about 500 blanks a gas, blank
     pools), full mode, a template at a time (synth2-<k>, resumable; --synth2-only: those templates);
   - hp: the high-precision noise fits (full mode): the files matching --hp-files and the quick
     subset's standards, each chromatogram's noise fits × --hp-mult (the same pieces first, then
     more), for T and U.
   Everything goes to OUT/NAME/ (gzipped v8) with OUT/NAME/meta.json (spec, times); --resume: the
   parts already kept are not made again (a run cut off goes on). Prints counts and times only. */
import os from 'node:os';
import { arg, flag, positional, modeOf, loadFiles, itemsOf, candidate, integrate, jobsOf, slim, save, load, has, metaOf, saveMeta,
  methodOf, R_SPEC, TWINS, GASES, sum, e } from './lib.mjs';
import { makeSynth } from './synth.mjs';
import { synth2Templates, synth2Jobs } from './synth2.mjs';
import { finitePoints } from '../../gc-fragile/scripts/lib.mjs';

const [DATA, OUT] = positional(), tag = arg('tag'), mode = modeOf(), W = Number(arg('workers', 2));
if (!DATA || !OUT || !tag){ console.error('node ref.mjs DATA OUT --tag=NAME [--engine=PATH] [--spec=SPEC] [--quick] [--parts=full,twins,synth,starts,hp]'); process.exit(1); }
const enginePath = arg('engine', ''), spec = arg('spec', R_SPEC), parts = arg('parts', 'full,twins,synth').split(',').filter(Boolean);
const files = loadFiles(DATA, OUT), items = itemsOf(files, mode), en = await candidate(enginePath, spec, OUT);
const meta = metaOf(OUT, tag) || { tag, parts: {} };
if (meta.spec && (meta.spec !== spec || meta.engine !== (enginePath || 'gc-p2d-speed'))) throw new Error(`${tag} holds another candidate's runs (${meta.engine} ${meta.spec})`);
Object.assign(meta, { spec, engine: enginePath || 'gc-p2d-speed', node: process.version, cpus: os.cpus().length, ...(flag('null') ? { null: true } : {}) });
const log = (part, r, n)=>{ const cpu = sum(r.cpu.filter(Number.isFinite))/1000; meta.parts[`${part}.${mode}`] = { n, cpu, wall: r.ms/1000, date: new Date().toISOString() }; saveMeta(OUT, tag, meta); console.log(`${tag} ${part} (${mode === 'q' ? 'quick' : 'full'}): ${n} chromatograms, cpu ${e(cpu, 1)} s, wall ${e(r.ms/1000, 1)} s`); };
// each file's results decided by the candidate (the items of a file in order)
function decide(E, its, results){
  const out = new Array(its.length);
  for (const fi of new Set(its.map(it=> it.fi))){
    const q = its.map((it, k)=> it.fi === fi ? k : -1).filter(k=> k >= 0), d = E.decideSeries(q.map(k=> results[k]));
    q.forEach((k, u)=>{ out[k] = d[u] && d[u].gases ? Object.fromEntries(GASES.filter(g=> d[u].gases[g]).map(g=>{ const x = d[u].gases[g]; return [g, { area: x.area, free: x.free, sd: x.sd, T: x.T, U: x.U, det: x.det, sus: x.sus }]; })) : null; });
  }
  return out;
}
const errors = r => r.results.filter(x=> !x || x.error).length, win0 = x =>{ const s = slim(x); return s && s.windows ? s.windows[0] : null; };
const kept = part => flag('resume') && has(OUT, tag, part, mode);

if (parts.includes('full') && !kept('full')){
  const r = await integrate(en.url, jobsOf(en, files, items), W);
  save(OUT, tag, 'full', mode, { items, results: r.results.map(slim), decided: decide(en.E, items, r.results), cpu: r.cpu, wall: r.wall });
  log('full', r, items.length);
  if (errors(r)) console.log(`  ${errors(r)} chromatograms failed`);
}
/* the refits of the candidate's full run (each chromatogram's gases held, as its full part has
   them) made again by an engine, in this thread: each its window less the held peaks fitted as
   the app's heldFits does (fitPeaks, FIT_STATS.ctx 'held') → [{ held: { p (its own vector),
   excluded, spikes, reduced } }] */
function refitsOf(tw, full){
  return full.items.map((it, q)=>{
    const h = full.results[q] && full.results[q].held && full.results[q].held[0];
    if (!h) return null;
    const f = files[it.fi], m = methodOf(tw, f), win = m.windows[0], fp = finitePoints(f.d, it.j), y = tw.scale === 1 ? fp.y : fp.y.map(v=> v*tw.scale);
    return Object.fromEntries(Object.keys(h).map(k=>{
      const out = k.split(' ');
      tw.E.FIT_STATS.ctx = 'held';
      try { const r = tw.E.fitPeaks(fp.t, y, { ...win, peaks: win.peaks.filter(pk=> !out.includes(pk.gas)) }, tw.E.fitDefaults(m.fit)); return [k, { p: Array.from(r.p), excluded: r.excluded, spikes: r.spikes, reduced: true }]; }
      catch(err){ return [k, null]; }
    }));
  });
}
if (parts.includes('twins')){
  const full = has(OUT, tag, 'full', mode) ? load(OUT, tag, 'full', mode) : null;
  for (const t of TWINS.filter(t=> !kept(`twin-${t}`))){
    const tw = await candidate(enginePath, `${spec},${t}`, OUT), r = await integrate(tw.url, jobsOf(tw, files, items, { plan: 'none' }), W);
    const t0 = performance.now(), held = full ? refitsOf(tw, full) : null;
    save(OUT, tag, `twin-${t}`, mode, { items, windows: r.results.map(win0), held, cpu: r.cpu, heldMs: performance.now() - t0 });
    log(`twin-${t}`, r, items.length);
  }
}
if (parts.includes('starts')){
  const sv = await candidate(enginePath, `${spec},startsVar`, OUT), r = await integrate(sv.url, jobsOf(sv, files, items, { plan: 'none' }), W);
  save(OUT, tag, 'starts', mode, { items, windows: r.results.map(win0), cpu: r.cpu });
  log('starts', r, items.length);
}
if (parts.includes('synth') && !kept('synth')){
  const n = Number(arg('synth-n', mode === 'q' ? 10 : 20));
  if (!has(OUT, '', 'synth-data', mode)){
    if (!has(OUT, 'R', 'full', mode)) throw new Error('the synthetic series are made from R\'s full run: run ref.mjs --tag=R --parts=full first');
    const R = await candidate('', R_SPEC, OUT);
    save(OUT, '', 'synth-data', mode, makeSynth(R, files, load(OUT, 'R', 'full', mode), mode, n));
  }
  const S = load(OUT, '', 'synth-data', mode), jobs = [], idx = [];
  S.forEach((s, si)=>{
    const plan = en.E.noisePlan(s.t, s.cols, en.E.DEFAULT_METHOD), m = methodOf(en, { name: s.file });
    s.cols.forEach((y, i)=>{ jobs.push({ t: s.t, y: en.scale === 1 ? y : Array.from(y, v=> v*en.scale), method: m, plan: plan[i] }); idx.push({ si, i }); });
  });
  const r = await integrate(en.url, jobs, W), out = [];
  S.forEach((s, si)=>{
    const q = idx.map((x, k)=> x.si === si ? k : -1).filter(k=> k >= 0), d = decide(en.E, q.map(()=> ({ fi: si })), q.map(k=> r.results[k]));
    q.forEach((k, u)=>{ const w = r.results[k] && r.results[k].windows ? r.results[k].windows[0] : null; out.push({ si, i: idx[k].i, gases: d[u], chi2r: w ? w.chi2r : NaN, nfev: w ? w.nfevTotal : NaN }); });
  });
  save(OUT, tag, 'synth', mode, { results: out, cpu: r.cpu });
  log('synth', r, jobs.length);
}
if (parts.includes('synth2')){
  if (mode !== 'f') throw new Error('the synthetic series with power are a full-mode part');
  const R = await candidate('', R_SPEC, OUT), tps = synth2Templates(files, load(OUT, 'R', 'full', 'f')), only = arg('synth2-only', '');
  for (const [k, tp] of tps.entries()){
    if (has(OUT, tag, `synth2-${k}`, mode) || (only && !only.split(',').map(Number).includes(k))) continue;
    const { jobs, collect } = synth2Jobs(R, en, files, tp, k), r = await integrate(en.url, jobs, W);
    save(OUT, tag, `synth2-${k}`, mode, { ...collect(r.results), cpu: r.cpu });
    log(`synth2-${k}`, r, jobs.length);
  }
}
if (parts.includes('hp')){
  if (mode !== 'f') throw new Error('the high-precision noise fits are a full-mode part');
  const re = new RegExp(arg('hp-files', '^(2026\\.03\\.02|2026\\.11\\.17|2026\\.11\\.19)')), mult = Number(arg('hp-mult', 8));
  const its = items.filter(it=> files[it.fi].std ? itemsOf([files[it.fi]], 'q').some(x=> x.j === it.j) : re.test(files[it.fi].name));
  const r = await integrate(en.url, jobsOf(en, files, its, { mult }), W);
  save(OUT, tag, 'hp', mode, { items: its, mult, noise: r.results.map(x=> x && x.gases ? Object.fromEntries(GASES.map(g=> [g, x.gases[g] && x.gases[g].noise ? x.gases[g].noise : []])) : null), cpu: r.cpu });
  log('hp', r, its.length);
}
process.exit(0);

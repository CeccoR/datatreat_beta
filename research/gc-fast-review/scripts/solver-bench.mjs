/* gc-fast's bench (bench.mjs: engines interleaved in one process, the order rotated with the
   chromatogram and the round) on another subset and with another clock, to see whether its
   ratios hold off the quick subset the candidates were tuned on:
     node solver-bench.mjs DATA OUT [--cands="[PATH::]SPEC;…"] [--rounds=5] [--fits=0] [--at=1/6,1/2,5/6] [--std=1,5,11,20]
   The chromatograms: each run file's at the fractions --at of its length (the quick subset takes
   1/4 and 3/4) and the standards --std (1-based; the quick subset's are 3, 8, 14, 17), each with
   its file's noise plan as the app makes it (--fits=0: not capped; bench.mjs caps it at 4 a gas).
   Each call is timed three ways: the wall, the thread's cpu (bench.mjs's) and the process's cpu
   (every thread: V8's garbage collector and compiler threads included), so that an engine whose
   garbage is collected off the main thread gains nothing unseen. Prints each engine's time over
   v626's and over R's in each round, median [min, max]: timings only. */
import { arg, positional, loadFiles, candidate, methodOf, R_SPEC, med, e } from '../../gc-fast/scripts/lib.mjs';
import { planOf } from '../../gc-speed/scripts/lib.mjs';

const [DATA, OUT] = positional(), rounds = Number(arg('rounds', 5)), cap = Number(arg('fits', 0));
if (!DATA || !OUT){ console.error('node solver-bench.mjs DATA OUT [--cands="[PATH::]SPEC;…"] [--rounds=5] [--fits=0]'); process.exit(1); }
const AT = arg('at', '1/6,1/2,5/6').split(',').map(s=>{ const [a, b] = s.split('/').map(Number); return a/b; }), STD = arg('std', '1,5,11,20').split(',').map(v=> Number(v) - 1);
const CANDS = arg('cands', '').split(';').filter(Boolean).map(s=>{ const [a, b] = s.includes('::') ? s.split('::') : ['', s]; return { path: a, spec: b }; });
const LIST = [{ path: '', spec: 'v626', name: 'v626' }, { path: '', spec: R_SPEC, name: 'R' }, ...CANDS.map((c, i)=> ({ ...c, name: `C${i + 1}` }))];
const files = loadFiles(DATA, OUT), engines = [];
for (const c of LIST) engines.push(await candidate(c.path, c.spec, OUT));
const jobs = files.flatMap(f=>{
  const n = f.d.cols.length, js = f.std ? STD.filter(j=> j < n) : [...new Set(AT.map(a=> Math.min(n - 1, Math.floor(a*n))))], plan = planOf(engines[0].E, f.d, f.std);
  return js.map(j=>{ const p = plan[j]; return { f, t: f.d.t, y: f.d.cols[j], std: f.std, plan: cap > 0 && p.fits ? { ...p, fits: Math.min(p.fits, cap) } : p }; });
});
const M = engines.map(()=> new Map()), methodFor = (k, f)=>{ if (!M[k].has(f.name)) M[k].set(f.name, methodOf(engines[k], f)); return M[k].get(f.name); };
for (const j of jobs.slice(0, 3)) engines.forEach((en, k)=> en.E.integrateChromatogram(j.t, j.y, methodFor(k, j.f), j.plan));
const KEYS = ['wall', 'thread', 'process'], GROUPS = ['all', 'runs', 'standards'], R = [];
for (let r = 0; r < rounds; r++){
  const t = engines.map(()=> Object.fromEntries(GROUPS.map(g=> [g, Object.fromEntries(KEYS.map(k=> [k, 0]))])));
  jobs.forEach((j, i)=>{ for (let q = 0; q < engines.length; q++){
    const k = (q + r + i) % engines.length, t0 = performance.now(), c0 = process.threadCpuUsage(), p0 = process.cpuUsage();
    engines[k].E.integrateChromatogram(j.t, j.y, methodFor(k, j.f), j.plan);
    const c = process.threadCpuUsage(c0), p = process.cpuUsage(p0), v = { wall: performance.now() - t0, thread: (c.user + c.system)/1000, process: (p.user + p.system)/1000 };
    for (const g of ['all', j.std ? 'standards' : 'runs']) for (const key of KEYS) t[k][g][key] += v[key];
  } });
  R.push(t);
}
const f3 = v => v.toFixed(3), cell = v => `×${f3(med(v))} [${f3(Math.min(...v))}, ${f3(Math.max(...v))}]`, ratio = (k, b, g, key)=> R.map(rd=> rd[k][g][key]/rd[b][g][key]);
console.log(`${jobs.length} chromatograms (each run file's at ${AT.map(a=> a.toFixed(3)).join(', ')} of its length; standards ${STD.map(j=> `#${j + 1}`).join(', ')}; noise fits ${cap > 0 ? `capped at ${cap} a gas` : 'as planned'}), ${rounds} rounds interleaved; each engine's time over R's (and v626's) in each round: median [min, max]\n`);
console.log('| engine | thread cpu s a round | × R: thread cpu, all | runs | standards | × R: process cpu | × R: wall | × v626: thread cpu | × v626: process cpu |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|');
LIST.forEach((c, k)=> console.log(`| ${c.name}${c.name.startsWith('C') ? ` (${c.spec.replace(R_SPEC, 'R')})` : ''} | ${e(med(R.map(rd=> rd[k].all.thread))/1000, 1)} | ${GROUPS.map(g=> cell(ratio(k, 1, g, 'thread'))).join(' | ')} | ${cell(ratio(k, 1, 'all', 'process'))} | ${cell(ratio(k, 1, 'all', 'wall'))} | ${cell(ratio(k, 0, 'all', 'thread'))} | ${cell(ratio(k, 0, 'all', 'process'))} |`));
process.exit(0);

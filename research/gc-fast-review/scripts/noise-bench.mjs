/* The time of v626, R and candidates, interleaved in one process (gc-fast's bench.mjs's rotation), on
   chromatograms other than gc-fast's quick subset, with the whole set's weights and the fairness checks
   of noise.md §1:
     node noise-bench.mjs DATA G --cands="[PATH::]SPEC;…" [--at=0.125,0.5,0.875] [--std=1,5,11,18] [--rounds=5] [--fits=0]
   The chromatograms: in each run file those at the fractions --at of its length (gc-fast's quick
   subset takes 0.25 and 0.75), and the standards --std (0-based; the quick subset's are 2, 7, 13, 16),
   each with its file's noise plan (the app's; --fits caps it, 0: as planned). Each round integrates
   every chromatogram by every engine in turn, the order rotated with the chromatogram and the round;
   R is run twice (R and R′), so that R′ over R shows the bench's own scatter. Each round's ratios:
   cpu (the thread's) and wall, all, run files, standards, and the whole set (each run file's
   chromatograms weighed by its count over the sampled ones, the standards by 21 over theirs). The
   first round also checks that the engines fit the same noise pieces: the noise areas a chromatogram
   has by gas (the plan's), the noise fits' fitPeaks calls (with S310's rebounds) and evaluations
   (fit-core's FIT_STATS), and each candidate's noise areas against R's, piece by piece. Prints
   timings and counts only. */
import { arg, positional, loadFiles, candidate, methodOf, R_SPEC, med, rms, e, GASES } from '../../gc-fast/scripts/lib.mjs';
import { planOf } from '../../gc-speed/scripts/lib.mjs';
import { noiseOf } from './noise-lib.mjs';

const [DATA, G] = positional(), rounds = Number(arg('rounds', 5)), cap = Number(arg('fits', 0));
if (!DATA || !G){ console.error('node noise-bench.mjs DATA G --cands="[PATH::]SPEC;…" [--at=…] [--std=…] [--rounds=5] [--fits=0]'); process.exit(1); }
const AT = arg('at', '0.125,0.5,0.875').split(',').map(Number), STD = arg('std', '1,5,11,18').split(',').map(Number);
const CANDS = arg('cands', '').split(';').filter(Boolean).map(s=>{ const [a, b] = s.includes('::') ? s.split('::') : ['', s]; return { path: a, spec: b }; });
const LIST = [{ path: '', spec: 'v626', name: 'v626' }, { path: '', spec: R_SPEC, name: 'R' }, { path: '', spec: R_SPEC, name: 'R′' }, ...CANDS.map((c, i)=> ({ ...c, name: `C${i + 1}` }))];
const files = loadFiles(DATA, G), engines = [];
for (const c of LIST) engines.push(await candidate(c.path, c.spec, G));
// the chromatograms, each with its weight in the whole set
const jobs = [];
files.forEach(f=>{
  const n = f.d.cols.length, plan = planOf(engines[0].E, f.d, f.std);
  const js = [...new Set(f.std ? STD.filter(j=> j < n) : AT.map(a=> Math.min(n - 1, Math.floor(a*n))))];
  for (const j of js) jobs.push({ f, j, std: f.std, w: n/js.length, t: f.d.t, y: f.d.cols[j], plan: cap > 0 && plan[j].fits ? { ...plan[j], fits: Math.min(plan[j].fits, cap) } : plan[j] });
});
const M = engines.map(()=> new Map());
const methodFor = (k, f)=>{ if (!M[k].has(f.name)) M[k].set(f.name, methodOf(engines[k], f)); return M[k].get(f.name); };
for (const j of jobs.slice(0, 3)) engines.forEach((en, k)=> en.E.integrateChromatogram(j.t, j.y, methodFor(k, j.f), j.plan));
const GROUPS = ['all', 'runs', 'standards', 'whole set'], out = [], chk = engines.map(()=> ({ areas: 0, calls: 0, nfev: 0 })), dev = engines.map(()=> []);
const sameAreas = engines.map(()=> true);
for (let r = 0; r < rounds; r++){
  const t = engines.map(()=> Object.fromEntries(GROUPS.map(g=> [g, { wall: 0, cpu: 0 }])));
  jobs.forEach((j, i)=>{
    const res = [];
    for (let q = 0; q < engines.length; q++){
      const k = (q + r + i) % engines.length, t0 = performance.now(), c0 = process.threadCpuUsage();
      res[k] = engines[k].E.integrateChromatogram(j.t, j.y, methodFor(k, j.f), j.plan);
      const c = process.threadCpuUsage(c0), dt = performance.now() - t0, dc = (c.user + c.system)/1000;
      for (const g of ['all', j.std ? 'standards' : 'runs']){ t[k][g].wall += dt; t[k][g].cpu += dc; }
      t[k]['whole set'].wall += j.w*dt; t[k]['whole set'].cpu += j.w*dc;
    }
    if (r) return;
    // the fairness checks, in the first round: the plan's noise areas, the noise fits' calls and evaluations, the pieces
    res.forEach((x, k)=>{
      const d = (x.diag && x.diag.noise) || {};
      chk[k].areas += GASES.reduce((s, g)=> s + noiseOf(x, g).length, 0); chk[k].calls += d.calls || 0; chk[k].nfev += d.nfev || 0;
      for (const g of GASES){
        const a = noiseOf(res[1], g), b = noiseOf(x, g), s = rms(a);
        if (a.length !== b.length) sameAreas[k] = false;
        a.forEach((v, u)=>{ if (s > 0) dev[k].push(Math.abs(b[u] - v)/s); });
      }
    });
  });
  out.push(t);
}
const f3 = v => v.toFixed(3), cell = v => `×${f3(med(v))} [${f3(Math.min(...v))}, ${f3(Math.max(...v))}]`;
const ratio = (k, b, g, key)=> out.map(rd=> rd[k][g][key]/rd[b][g][key]);
const nRuns = jobs.filter(j=> !j.std).length, nStd = jobs.length - nRuns;
console.log(`${jobs.length} chromatograms (${nRuns} of the run files at ${AT.join(', ')} of each file; standards ${STD.map(j=> `#${j + 1}`).join(', ')}; noise fits ${cap > 0 ? `capped at ${cap} a gas` : 'as planned'}), ${rounds} rounds interleaved; each engine's time over v626's and over R's in each round: median [min, max]; the whole set: each chromatogram weighed by its file's count over the sampled ones\n`);
console.log(`| engine | cpu s a round | × v626, cpu: all | whole set | × R, cpu: all | run files | standards | whole set | × R, wall: whole set |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|`);
LIST.forEach((c, k)=> console.log(`| ${c.name}${c.name.startsWith('C') ? ` (${c.spec.split(',').slice(11).join(',') || c.spec})` : ''} | ${e(med(out.map(rd=> rd[k].all.cpu))/1000, 1)} | ${cell(ratio(k, 0, 'all', 'cpu'))} | ${cell(ratio(k, 0, 'whole set', 'cpu'))} | ${cell(ratio(k, 1, 'all', 'cpu'))} | ${cell(ratio(k, 1, 'runs', 'cpu'))} | ${cell(ratio(k, 1, 'standards', 'cpu'))} | ${cell(ratio(k, 1, 'whole set', 'cpu'))} | ${cell(ratio(k, 1, 'whole set', 'wall'))} |`));
console.log(`\n## The same work? (the first round)\n\n| engine | noise areas (the plan's) | the same count as R's, every chromatogram and gas | noise fitPeaks calls (with rebounds) | evaluations a noise area | moved from R's by > 1e−9, > 0.1, > 1 of the RMS |\n|---|---:|---|---:|---:|---:|`);
LIST.forEach((c, k)=>{ const d = dev[k], n = d.length || 1; console.log(`| ${c.name} | ${chk[k].areas} | ${sameAreas[k] ? 'yes' : 'no'} | ${chk[k].calls} | ${e(chk[k].nfev/Math.max(1, chk[k].areas), 1)} | ${k === 0 ? '— (another model)' : `${e(100*d.filter(v=> v > 1e-9).length/n, 1)} %, ${e(100*d.filter(v=> v > 0.1).length/n, 1)} %, ${e(100*d.filter(v=> v > 1).length/n, 2)} %`} |`); });
console.log(`\n(${nRuns} run chromatograms weigh ${e(jobs.filter(j=> !j.std).reduce((s, j)=> s + j.w, 0), 0)}, ${nStd} standards ${e(jobs.filter(j=> j.std).reduce((s, j)=> s + j.w, 0), 0)} in the whole set)`);
process.exit(0);

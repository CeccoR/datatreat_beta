/* The time: v626, R and candidates, interleaved in one process (gc-p2d-speed's bench.mjs, with the
   threads' cpu time beside the wall time):
     node bench.mjs DATA OUT [--cands="[PATH::]SPEC;…"] [--quick] [--rounds=5] [--fits=4] [--procs=1] [--offset=0] [--save=FILE]
     node bench.mjs DATA OUT [--cands=…] --merge=FILE,FILE,…
   (a candidate: an engine factory's path and its spec, '::' between; the spec alone takes
   gc-p2d-speed's engine.mjs.) The chromatograms: the quick subset (2 a run file, 4 standards) or
   every one, each with its file's noise plan (the app's) capped at --fits noise fits a gas (0: as
   the plan has them), so that the mix of free fits, noise fits and refits stays a real
   integration's. In each round every chromatogram is integrated by every engine in turn, the order
   rotated with the chromatogram and the round, so that a load that changes within a round reaches
   every engine alike; a round's ratio is an engine's time over v626's (and over R's) in that round,
   the median over the rounds kept with its range. --procs=2: the chromatograms split between two
   processes, each interleaving every engine, their rounds summed (for the full set; each process
   one core). --save keeps the rounds' times (JSON) and --merge prints the rounds of several runs
   together (the same engines): a long bench made a round at a time, each with its own --offset of
   the rotation, survives a restart. Prints timings only. */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { arg, flag, positional, modeOf, loadFiles, itemsOf, candidate, methodOf, R_SPEC, med, e } from './lib.mjs';
import { planOf } from '../../gc-speed/scripts/lib.mjs';

import fs from 'node:fs';
const [DATA, OUT] = positional(), mode = modeOf(), nRounds = Number(arg('rounds', 5)), cap = Number(arg('fits', 4)), procs = Number(arg('procs', 1)), shard = arg('shard', ''), offset = Number(arg('offset', 0));
if (!DATA || !OUT){ console.error('node bench.mjs DATA OUT [--cands="[PATH::]SPEC;…"] [--quick] [--rounds=5] [--fits=4] [--procs=1] [--offset=0] [--save=FILE] [--merge=FILE,…]'); process.exit(1); }
const CANDS = arg('cands', '').split(';').filter(Boolean).map(s=>{ const [a, b] = s.includes('::') ? s.split('::') : ['', s]; return { path: a, spec: b }; });
const LIST = [{ path: '', spec: 'v626', name: 'v626' }, { path: '', spec: R_SPEC, name: 'R' }, ...CANDS.map((c, i)=> ({ ...c, name: `C${i + 1}` }))];
const GROUPS = ['all', 'runs', 'standards'];

// one process's rounds: [round][engine] → { all, runs, standards } × { wall, cpu } (ms)
async function measure(part){
  const files = loadFiles(DATA, OUT), engines = [];
  for (const c of LIST) engines.push(await candidate(c.path, c.spec, OUT));
  const plans = new Map(), jobs = itemsOf(files, mode).filter((_, i)=> !part || i % part[1] === part[0]).map(({ fi, j })=>{
    const f = files[fi];
    if (!plans.has(fi)) plans.set(fi, planOf(engines[0].E, f.d, f.std));
    const p = plans.get(fi)[j];
    return { f, t: f.d.t, y: f.d.cols[j], std: f.std, plan: cap > 0 && p.fits ? { ...p, fits: Math.min(p.fits, cap) } : p };
  });
  const M = engines.map(()=> new Map());
  const methodFor = (k, f)=>{ if (!M[k].has(f.name)) M[k].set(f.name, methodOf(engines[k], f)); return M[k].get(f.name); };
  // a warm-up: the first three chromatograms by every engine
  for (const j of jobs.slice(0, 3)) engines.forEach((en, k)=> en.E.integrateChromatogram(j.t, j.y, methodFor(k, j.f), j.plan));
  const out = [];
  for (let r = 0; r < nRounds; r++){
    const t = engines.map(()=> Object.fromEntries(GROUPS.map(g=> [g, { wall: 0, cpu: 0 }])));
    jobs.forEach((j, i)=>{ for (let q = 0; q < engines.length; q++){
      const k = (q + r + offset + i) % engines.length, t0 = performance.now(), c0 = process.threadCpuUsage();
      engines[k].E.integrateChromatogram(j.t, j.y, methodFor(k, j.f), j.plan);
      const c = process.threadCpuUsage(c0), dt = performance.now() - t0, dc = (c.user + c.system)/1000;
      for (const g of ['all', j.std ? 'standards' : 'runs']){ t[k][g].wall += dt; t[k][g].cpu += dc; }
    } });
    out.push(t);
  }
  return { n: jobs.length, rounds: out };
}
if (shard){ process.stdout.write(JSON.stringify(await measure(shard.split('/').map(Number)))); process.exit(0); }

let n, R;
if (arg('merge')){
  const runs = arg('merge').split(',').map(f=> JSON.parse(fs.readFileSync(f, 'utf8')));
  if (runs.some(x=> x.names.join() !== LIST.map(c=> c.spec).join())) throw new Error('--merge: runs of other engines');
  n = runs[0].n; R = runs.flatMap(x=> x.rounds);
} else if (procs > 1){
  const me = fileURLToPath(import.meta.url), parts = await Promise.all([...Array(procs).keys()].map(k=> new Promise((ok, no)=>{
    const ch = spawn(process.execPath, [me, ...process.argv.slice(2).filter(s=> !s.startsWith('--procs=')), `--shard=${k}/${procs}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let s = '';
    ch.stdout.on('data', d=>{ s += d; });
    ch.on('close', c=> c ? no(new Error(`shard ${k} failed`)) : ok(JSON.parse(s)));
  })));
  n = parts.reduce((s, p)=> s + p.n, 0);
  R = parts[0].rounds.map((rd, r)=> rd.map((_, k)=> Object.fromEntries(GROUPS.map(g=> [g, { wall: parts.reduce((s, p)=> s + p.rounds[r][k][g].wall, 0), cpu: parts.reduce((s, p)=> s + p.rounds[r][k][g].cpu, 0) }]))));
} else ({ n, rounds: R } = await measure(null));
if (arg('save')) fs.writeFileSync(arg('save'), JSON.stringify({ n, names: LIST.map(c=> c.spec), rounds: R }));
const rounds = R.length;

const f3 = v => v.toFixed(3), cell = v => `×${f3(med(v))} [${f3(Math.min(...v))}, ${f3(Math.max(...v))}]`;
const ratio = (k, b, g, key)=> R.map(rd=> rd[k][g][key]/rd[b][g][key]);
console.log(`${n} chromatograms (${mode === 'q' ? 'the quick subset' : 'all'}; noise fits ${cap > 0 ? `capped at ${cap} a gas` : 'as planned'}), ${rounds} rounds interleaved${procs > 1 ? `, ${procs} processes` : ''}; each engine's time over v626's and over R's in each round (< 1: faster): median [min, max]\n`);
console.log('| engine | cpu s a round (median) | × v626, cpu: all | run files | standards | × v626, wall: all | × R, cpu: all | run files | standards | × R, wall: all |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
LIST.forEach((c, k)=> console.log(`| ${c.name}${c.name.startsWith('C') ? ` (${c.path ? `${c.path} ` : ''}${c.spec})` : ''} | ${e(med(R.map(rd=> rd[k].all.cpu))/1000, 1)} | ${GROUPS.map(g=> cell(ratio(k, 0, g, 'cpu'))).join(' | ')} | ${cell(ratio(k, 0, 'all', 'wall'))} | ${GROUPS.map(g=> cell(ratio(k, 1, g, 'cpu'))).join(' | ')} | ${cell(ratio(k, 1, 'all', 'wall'))} |`));
if (flag('rounds-detail')) R.forEach((rd, r)=> console.log(`round ${r + 1}: ${LIST.map((c, k)=> `${c.name} ${e(rd[k].all.cpu/1000, 1)} s (wall ${e(rd[k].all.wall/1000, 1)} s)`).join(', ')}`));
console.log(`\ntotal over the ${rounds} rounds, cpu (wall): ${LIST.map((c, k)=> `${c.name} ${e(R.reduce((s, rd)=> s + rd[k].all.cpu, 0)/1000, 1)} s (${e(R.reduce((s, rd)=> s + rd[k].all.wall, 0)/1000, 1)} s)`).join(', ')}`);
process.exit(0);

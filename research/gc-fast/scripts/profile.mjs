/* Where R's time goes (gc-p2d-speed's profile.mjs, with more timers):
     node profile.mjs DATA OUT [--per=4] [--stdEvery=3] [--fits=0] [--rounds=2] [--spec=SPEC] [--variants] [--decide]
   R (or SPEC) with gc-p2d-speed's `prof` timers and counters (each least-squares pass by its kind of
   fit, free, noise or refit, and its pass, robust, linear, the χ²ᵣ > 4 restart, S310's rebound
   apart; in each the residuals, the window's model, the Jacobian, the shapes' derivatives, the
   SVD and its sweeps) and this study's: the SVD's QR apart from its Jacobi sweeps, the analytic
   start, each fit's set-up and wrap-up outside the solver (windowProblem, the sd), and each
   chromatogram's integration (its time outside the fits: the clean stretches, the noise fits'
   backgrounds, the entries). The chromatograms: --per of each run file evenly spaced and every
   --stdEvery-th standard, their noise plans as the app makes them (--fits: capped at so many a gas;
   0, as planned); a warm-up, then --rounds rounds on one thread. The timers wrap calls: the doubles
   are R's. The shares by group (run files, standards) and for the whole set (the groups weighted
   by their chromatograms in it: 421 and 21), and what each part would gain if it cost nothing
   (Amdahl: 1/(1 − its share)). --variants: R without τ1's prior, and without the analytic start,
   one round each, for their evaluations; --decide: decideSeries timed on R's stored full run.
   Prints timings and counts only. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { arg, flag, positional, loadFiles, candidate, methodOf, loadOr, R_SPEC, e, sum } from './lib.mjs';
import { planOf } from '../../gc-speed/scripts/lib.mjs';

const [DATA, OUT] = positional(), per = Number(arg('per', 4)), every = Number(arg('stdEvery', 3)), cap = Number(arg('fits', 0)), rounds = Number(arg('rounds', 2)), spec = arg('spec', R_SPEC);
if (!DATA || !OUT){ console.error('node profile.mjs DATA OUT [--per=4] [--stdEvery=3] [--fits=0] [--rounds=2] [--spec=SPEC] [--variants] [--decide]'); process.exit(1); }
// this study's timers, on top of gc-p2d-speed's prof
const EXTRA = [
  ['fits: 0, fitMs: 0 };', 'fits: 0, fitMs: 0, qr: 0, cs: 0, ncs: 0, once: 0, nonce: 0 };\nconst profNow = ()=> profRow(PROF.group + \'|\' + FIT_STATS.ctx + \'|\' + (PROF.rebound ? \'rebound \' : \'\') + PROF.pass);'],
  ['const t0 = performance.now(), r = svdThinRaw(A, M, n, b);', 'const t0 = PROF.t0svd = performance.now(), r = svdThinRaw(A, M, n, b);'],
  ['  // one-sided Jacobi on the columns of R (column-major W), V accumulated (column-major)', '  PROF.cur.qr += performance.now() - PROF.t0svd;\n  // one-sided Jacobi on the columns of R (column-major W), V accumulated (column-major)'],
  ['p0 = analyticStart(p0, tw, yw, tc, noise, peaks, stepsC, nb, fit, X.cs, kinds); }',
    'const tcs = performance.now(); p0 = analyticStart(p0, tw, yw, tc, noise, peaks, stepsC, nb, fit, X.cs, kinds); const pr = profNow(); pr.cs += performance.now() - tcs; pr.ncs++; }'],
  ["export function fitOnce(t, y, win, fitIn, { loss = 'linear', excluded = [], p0 = null, hold = false, tight = false } = {}){",
    "export function fitOnce(...a){ const t0 = performance.now(), r = fitOnceRaw(...a), c = profNow(); c.once += performance.now() - t0; c.nonce++; return r; }\nfunction fitOnceRaw(t, y, win, fitIn, { loss = 'linear', excluded = [], p0 = null, hold = false, tight = false } = {}){"],
];
function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
async function profEngine(s, extra){
  const base = await candidate('', `${s},prof`, OUT);
  if (!extra) return base;
  let src = fs.readFileSync(fileURLToPath(base.url), 'utf8');
  for (const [a, b] of EXTRA) src = replaceOnce(src, a, b);
  const file = path.join(OUT, 'engines', `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  return { ...base, E: await import(pathToFileURL(file).href) };
}
const files = loadFiles(DATA, OUT), N_ALL = { runs: files.filter(f=> !f.std).reduce((s, f)=> s + f.d.cols.length, 0), standards: files.filter(f=> f.std).reduce((s, f)=> s + f.d.cols.length, 0) };
const jobs = files.flatMap(f=>{
  const n = f.d.cols.length, js = f.std ? [...Array(n).keys()].filter(j=> j % every === Math.floor(every/2)) : [...Array(Math.min(per, n)).keys()].map(i=> Math.floor((i + 0.5)*n/Math.min(per, n)));
  return js.map(j=> ({ f, j, group: f.std ? 'standards' : 'runs' }));
});
const GROUPS = ['runs', 'standards'];
// a spec's rounds: the prof rows by key and the integrations' wall time by group
async function profile(s, extra, nr){
  const en = await profEngine(s, extra), plans = new Map(), BY = {}, wall = { runs: 0, standards: 0 };
  const jobOf = j =>{ if (!plans.has(j.f.name)) plans.set(j.f.name, planOf(en.E, j.f.d, j.f.std)); const p = plans.get(j.f.name)[j.j]; return cap > 0 && p.fits ? { ...p, fits: Math.min(p.fits, cap) } : p; };
  const run = timed =>{
    en.E.PROF.by = timed ? BY : {};
    for (const j of jobs){
      en.E.PROF.group = j.group;
      const t0 = performance.now();
      en.E.integrateChromatogram(j.f.d.t, j.f.d.cols[j.j], methodOf(en, j.f), jobOf(j));
      if (timed) wall[j.group] += performance.now() - t0;
    }
  };
  run(false);
  for (let r = 0; r < nr; r++) run(true);
  return { BY, wall, nj: g => jobs.filter(j=> j.group === g).length*nr };
}
const pc = (a, b)=> `${(100*a/b).toFixed(1)} %`, amdahl = s => s < 1 ? `×${(1/(1 - s)).toFixed(3)}` : '∞';
const rowsOf = (BY, pre)=> Object.entries(BY).filter(([k])=> k.startsWith(pre)).map(([k, v])=> ({ key: k.slice(pre.length), ...v }));
const P = await profile(spec, true, rounds);
console.log(`# Where ${spec === R_SPEC ? 'R' : spec}'s time goes\n\n${jobs.filter(j=> j.group === 'runs').length} run chromatograms (${per} a file) and ${jobs.filter(j=> j.group === 'standards').length} standards (every ${every}), noise fits ${cap > 0 ? `capped at ${cap} a gas` : 'as planned'}, ${rounds} rounds after a warm-up, one thread\n`);
// the parts of a group's time, ms a chromatogram: { name: ms }
function parts(g){
  const { BY, wall, nj } = P, n = nj(g), fits = rowsOf(BY, `${g}|`).filter(r=> r.key.endsWith('|fit')), passes = rowsOf(BY, `${g}|`).filter(r=> !r.key.endsWith('|fit'));
  const S = k => sum(passes.map(r=> r[k])), byPass = (f)=> sum(passes.filter(f).map(r=> r.ms)), byFit = ctx => sum(fits.filter(r=> r.key.startsWith(`${ctx}|`)).map(r=> r.fitMs));
  const solver = S('ms'), fitsMs = sum(fits.map(r=> r.fitMs));
  return { n, total: wall[g]/n, fits, passes,
    layers: {
      'noise fits': byFit('noise')/n, 'free fits': byFit('free')/n, refits: byFit('held')/n,
      'noise fits: robust pass (solver)': byPass(r=> r.key === 'noise|robust')/n, 'noise fits: least squares (solver)': byPass(r=> r.key === 'noise|linear')/n,
      'restarts, χ²ᵣ > 4 (solver, every kind)': byPass(r=> r.key.endsWith('|restart'))/n, 'S310\'s rebound (solver, every pass)': byPass(r=> r.key.includes('|rebound '))/n,
      'the analytic start': S('cs')/n, 'fit set-up and wrap-up outside the solver (windowProblem, sd; the start apart)': (S('once') - solver - S('cs'))/n,
      'fitPeaks outside fitOnce (masking, restarts\' choice)': (fitsMs - S('once'))/n, 'the integration outside the fits (clean stretches, backgrounds, entries)': (wall[g] - fitsMs)/n,
      'solver: the window\'s model': S('fm')/n, 'solver: the residuals\' vector, priors, reduction': (S('f') - S('fm'))/n, 'solver: the shapes\' derivatives': S('js')/n,
      'solver: filling J (steps, baseline, priors)': (S('jf') - S('js'))/n, 'solver: J\'s reduction': (S('j') - S('jf'))/n, 'solver: SVD, Householder QR': S('qr')/n,
      'solver: SVD, Jacobi sweeps and the rest': (S('svd') - S('qr'))/n, 'solver: the rest of the trust-region loop': (solver - S('f') - S('j') - S('svd'))/n },
    counts: { nf: S('nf')/n, nj: S('nj')/n, nsvd: S('nsvd')/n, sweeps: S('sweeps')/S('nsvd'), ncs: S('ncs')/n, solver: solver/n } };
}
const G = Object.fromEntries(GROUPS.map(g=> [g, parts(g)])), W = { runs: N_ALL.runs/(N_ALL.runs + N_ALL.standards), standards: N_ALL.standards/(N_ALL.runs + N_ALL.standards) };
const whole = { total: sum(GROUPS.map(g=> W[g]*G[g].total)), layers: Object.fromEntries(Object.keys(G.runs.layers).map(k=> [k, sum(GROUPS.map(g=> W[g]*G[g].layers[k]))])) };
console.log('## The fits and their passes\n');
for (const g of GROUPS){
  const x = G[g];
  console.log(`### ${g}: ${e(x.total, 1)} ms a chromatogram (${e(x.counts.nf, 0)} residuals, ${e(x.counts.nj, 0)} Jacobians, ${e(x.counts.nsvd, 0)} SVDs of ${e(x.counts.sweeps, 2)} sweeps; ${e(x.counts.ncs, 1)} analytic starts)\n`);
  console.log('| fits | a chromatogram | share | ms a fit | nfev a fit | njev a fit | χ²ᵣ > 4 restarts a fit | rebounds a fit |\n|---|---:|---:|---:|---:|---:|---:|---:|');
  for (const r of x.fits){
    const ctx = r.key.split('|')[0], ps = x.passes.filter(p=> p.key.startsWith(`${ctx}|`)), calls = k => sum(ps.filter(p=> p.key === `${ctx}|${k}`).map(p=> p.calls));
    console.log(`| ${ctx} | ${e(r.fits/x.n, 2)} | ${pc(r.fitMs/x.n, x.total)} | ${e(r.fitMs/r.fits, 1)} | ${e(sum(ps.map(p=> p.nf))/r.fits, 1)} | ${e(sum(ps.map(p=> p.nj))/r.fits, 1)} | ${e(calls('restart')/r.fits, 3)} | ${e(calls('rebound robust')/r.fits, 3)} |`);
  }
  console.log('\n| pass | a fit of its kind | share of the time | ms a pass | nfev a pass | njev a pass |\n|---|---:|---:|---:|---:|---:|');
  for (const p of x.passes){ const nf = x.fits.find(r=> r.key.startsWith(`${p.key.split('|')[0]}|`)).fits; console.log(`| ${p.key.replace('|', ', ')} | ${e(p.calls/nf, 3)} | ${pc(p.ms/x.n, x.total)} | ${e(p.ms/p.calls, 2)} | ${e(p.nf/p.calls, 1)} | ${e(p.nj/p.calls, 1)} |`); }
  console.log('');
}
console.log(`## The layers: share of the time and what each would gain if it cost nothing (Amdahl)\n\n(the whole set: the run files and the standards weighted ${e(W.runs, 3)}, ${e(W.standards, 3)}; ${e(whole.total, 1)} ms a chromatogram)\n`);
console.log('| layer | run files: ms a chromatogram, share | standards | the whole set: share | free: × the whole set |\n|---|---:|---:|---:|---:|');
for (const k of Object.keys(whole.layers)){
  const s = whole.layers[k]/whole.total;
  console.log(`| ${k} | ${e(G.runs.layers[k], 1)}, ${pc(G.runs.layers[k], G.runs.total)} | ${e(G.standards.layers[k], 1)}, ${pc(G.standards.layers[k], G.standards.total)} | ${pc(whole.layers[k], whole.total)} | ${amdahl(s)} |`);
}
if (flag('decide')){
  const full = loadOr(OUT, 'R', 'full', 'f');
  if (full){
    const { E } = await profEngine(spec, false), byFile = [...new Set(full.items.map(it=> it.fi))].map(fi=> full.results.filter((_, q)=> full.items[q].fi === fi));
    const t0 = performance.now();
    for (let r = 0; r < 20; r++) for (const rs of byFile) E.decideSeries(rs);
    console.log(`\ndecideSeries: ${e((performance.now() - t0)/20/full.items.length, 4)} ms a chromatogram (R's full run, every file, 20 times)`);
  }
}
if (flag('variants')){
  console.log('\n## The start and the prior: their evaluations (one round each; these change the results)\n');
  console.log('| spec | run files: ms, nfev, njev a chromatogram | standards: ms, nfev, njev |\n|---|---:|---:|');
  const strip = (s, names)=> s.split(',').filter(n=> !names.includes(n)).join(',');
  for (const [label, s] of [['R', spec], ['R without τ1\'s prior', strip(spec, ['vfT1', 'vfsd0.1'])], ['R without the analytic start', strip(spec, ['cs', 'csWinSteps'])]]){
    const V = await profile(s, false, 1), cell = g =>{ const rs = rowsOf(V.BY, `${g}|`).filter(r=> !r.key.endsWith('|fit')), n = V.nj(g); return `${e(V.wall[g]/n, 1)}, ${e(sum(rs.map(r=> r.nf))/n, 0)}, ${e(sum(rs.map(r=> r.nj))/n, 0)}`; };
    console.log(`| ${label} | ${cell('runs')} | ${cell('standards')} |`);
  }
}
process.exit(0);

/* Where an engine's time goes (engine.mjs's prof timers), on the chromatograms jobs.mjs picks:
     node profile.mjs DATA OUT --specs="A;B" [--per=2] [--fits=4] [--split2=REGEX] [--rounds=2]
   Each spec runs every job once to warm up, then `rounds` times measured, one engine after the
   other, the order rotated each round (the timers sit in one engine, so its shares and counts hold
   under the machine's load; its times against another's are the bench's job). By group (run files,
   standards):
   - the kinds of fit (free, noise, refits): their number, share of the time, time each, the
     least-squares passes' evaluations of the residuals (nfev) and of the Jacobian (njev) a fit;
   - the passes (robust, linear, the χ²ᵣ restart, S310's rebound apart): their number a fit of that
     kind, share of the solver's time, nfev and njev a pass;
   - inside the solver: the residuals (the window's model; the rest: the vector, the reduction), the
     Jacobian (the peak shapes' derivatives; filling J; the reduction), the SVD (its Jacobi sweeps),
     the rest of the trust-region loop; the cost of one evaluation of each.
   Prints timings and counts only. */
import path from 'node:path';
import { engine } from './engine.mjs';
import { jobsOf, methodAt, arg } from './jobs.mjs';

const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const specs = arg('specs', '').split(';'), rounds = Number(arg('rounds', 2));
const engines = [];
for (const s of specs) engines.push(await engine(s ? `${s},prof` : 'prof', path.join(OUT, 'engines')));
const jobs = jobsOf(DATA, engines[0].E, { per: Number(arg('per', 2)), fits: Number(arg('fits', 4)), re2: new RegExp(arg('split2', '^$')) });
const M = engines.map(en=> ({ 1: methodAt(en, 1), 2: methodAt(en, 2) })), GROUPS = { runs: false, standards: true };
// each spec's counters apart (specs that differ by their options alone share one module)
const wall = engines.map(()=> ({ runs: 0, standards: 0 })), BY = engines.map(()=> ({}));
const runAll = (k, timed)=>{
  const { E } = engines[k];
  E.PROF.by = timed ? BY[k] : {};
  for (const j of jobs){
    E.PROF.group = j.std ? 'standards' : 'runs';
    const t0 = performance.now();
    E.integrateChromatogram(j.t, j.y, M[k][j.split], j.plan);
    if (timed) wall[k][E.PROF.group] += performance.now() - t0;
  }
};
engines.forEach((_, k)=> runAll(k, false));
for (let r = 0; r < rounds; r++) for (let q = 0; q < engines.length; q++) runAll((q + r) % engines.length, true);

const f1 = v => v.toFixed(1), f2 = v => v.toFixed(2), pc = (a, b)=> `${(100*a/b).toFixed(1)} %`;
const sum = (rows, key)=> rows.reduce((s, r)=> s + r[key], 0);
console.log(`${jobs.length} chromatograms (${jobs.filter(j=> !j.std).length} of run files, ${jobs.filter(j=> j.std).length} standards), noise fits capped at ${arg('fits', 4)} a gas, ${rounds} rounds\n`);
engines.forEach((_, k)=>{
  const by = BY[k];
  console.log(`## ${specs[k] || 'v626'}\n`);
  for (const [g, std] of Object.entries(GROUPS)){
    const nj = jobs.filter(j=> j.std === std).length*rounds, rowsOf = pre => Object.entries(by).filter(([key])=> key.startsWith(pre)).map(([key, v])=> ({ key: key.slice(pre.length), ...v }));
    const fits = rowsOf(`${g}|`).filter(r=> r.key.endsWith('|fit')), passes = rowsOf(`${g}|`).filter(r=> !r.key.endsWith('|fit'));
    const tot = wall[k][g], solver = sum(passes, 'ms');
    console.log(`### ${g}: ${f1(tot/nj)} ms a chromatogram, the least-squares passes ${pc(solver, tot)} of it\n`);
    console.log('| fits | number a chromatogram | share | ms a fit | nfev a fit | njev a fit |\n|---|---:|---:|---:|---:|---:|');
    for (const r of fits){
      const ctx = r.key.split('|')[0], ps = passes.filter(p=> p.key.startsWith(`${ctx}|`));
      console.log(`| ${ctx} | ${f2(r.fits/nj)} | ${pc(r.fitMs, tot)} | ${f1(r.fitMs/r.fits)} | ${f1(sum(ps, 'nf')/r.fits)} | ${f1(sum(ps, 'nj')/r.fits)} |`);
    }
    console.log('\n| pass | a fit | share of the solver | nfev a pass | njev a pass |\n|---|---:|---:|---:|---:|');
    for (const p of passes){ const nf = fits.find(r=> r.key.startsWith(`${p.key.split('|')[0]}|`)).fits; console.log(`| ${p.key.replace('|', ', ')} | ${f2(p.calls/nf)} | ${pc(p.ms, solver)} | ${f1(p.nf/p.calls)} | ${f1(p.nj/p.calls)} |`); }
    const S = Object.fromEntries(['nf', 'nj', 'f', 'j', 'fm', 'jf', 'js', 'svd', 'nsvd', 'sweeps'].map(c=> [c, sum(passes, c)]));
    console.log('\n| inside the solver | share | ms each |\n|---|---:|---:|');
    console.log(`| residuals: the window's model | ${pc(S.fm, solver)} | ${(S.fm/S.nf).toFixed(3)} |`);
    console.log(`| residuals: the vector, the reduction | ${pc(S.f - S.fm, solver)} | ${((S.f - S.fm)/S.nf).toFixed(3)} |`);
    console.log(`| Jacobian: the peak shapes' derivatives | ${pc(S.js, solver)} | ${(S.js/S.nj).toFixed(3)} |`);
    console.log(`| Jacobian: filling J (steps, baseline, priors) | ${pc(S.jf - S.js, solver)} | ${((S.jf - S.js)/S.nj).toFixed(3)} |`);
    console.log(`| Jacobian: the reduction | ${pc(S.j - S.jf, solver)} | ${((S.j - S.jf)/S.nj).toFixed(3)} |`);
    console.log(`| SVD (${(S.sweeps/S.nsvd).toFixed(2)} Jacobi sweeps each) | ${pc(S.svd, solver)} | ${(S.svd/S.nsvd).toFixed(3)} |`);
    console.log(`| the rest of the loop | ${pc(solver - S.f - S.j - S.svd, solver)} | |`);
    console.log(`\n(${f1(S.nf/nj)} residuals, ${f1(S.nj/nj)} Jacobians, ${f1(S.nsvd/nj)} SVDs a chromatogram)\n`);
  }
});

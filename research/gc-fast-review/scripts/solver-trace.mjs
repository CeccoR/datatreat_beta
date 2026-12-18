/* R's own trust-region matrices on the user's data, sampled wider than gc-fast-solver's lacheck.mjs
   (400 from its 20 bench chromatograms, noise fits capped at 4): every k-th matrix of R's solver
   (gc-fast-solver's engine with 'port': R's doubles) over gc-fast's quick subset with each file's
   noise plan as the app makes it, and the same for the standards of the hp set:
     node solver-trace.mjs DATA OUT [--every=25] [--max=2000]
   On each matrix: cond(J) of the scaled augmented J and of the equilibrated one, the pivots'
   spread of cholF + eq, whether fb fires, H's Gauss–Newton step and boundary step (Δ a tenth of
   the former's norm) against svdThin's where fb stays silent, and how often a condition estimate
   (solver-lib.mjs condEst, LAPACK's dpocon) would hand the iteration to svdThin instead. Prints the distribution by band
   of the equilibrated cond(J): aggregates only. */
import path from 'node:path';
import { engine, R_SPEC } from '../../gc-fast-solver/scripts/engine.mjs';
import { arg, positional, loadFiles, itemsOf, jobsOf, quant } from '../../gc-fast/scripts/lib.mjs';
import { judgeMatrix } from './solver-lib.mjs';

const [DATA, OUT] = positional(), EVERY = Number(arg('every', 25)), MAX = Number(arg('max', 2000));
if (!DATA || !OUT){ console.error('node solver-trace.mjs DATA OUT [--every=25] [--max=2000]'); process.exit(1); }
const files = loadFiles(DATA, OUT), en = await engine(`${R_SPEC},port`, path.join(OUT, 'engines')), E = en.E, K = E.LACHECK, ST = E.SOLVER_STATS;
const g = v => Number.isFinite(v) ? v.toExponential(1) : '—';
ST.on = true; ST.trace = { every: EVERY, max: MAX, list: [] };
const t0 = performance.now(), jobs = jobsOf(en, files, itemsOf(files, 'q'));
for (const j of jobs) E.integrateChromatogram(j.t, j.y, j.method, j.plan);
ST.on = false;
const mats = ST.trace.list.map(t=> judgeMatrix(K, t));
console.log(`${jobs.length} chromatograms (gc-fast's quick subset, noise plans as the app's), ${ST.nla} trust-region iterations, every ${EVERY}th kept: ${mats.length} matrices (${g((performance.now() - t0)/1000)} s)\n`);
const c = mats.map(x=> x.condEq);
console.log(`equilibrated cond(J): median ${g(quant(c, 0.5))}, 90 % ${g(quant(c, 0.9))}, 99 % ${g(quant(c, 0.99))}, max ${g(Math.max(...c))}; cond(J) (scaled, as scipy's): median ${g(quant(mats.map(x=> x.cond), 0.5))}, 90 % ${g(quant(mats.map(x=> x.cond), 0.9))}; spread / equilibrated cond², median ${g(quant(mats.map(x=> x.spread/x.condEq**2), 0.5))}, min ${g(Math.min(...mats.map(x=> x.spread/x.condEq**2).filter(Number.isFinite)))}\n`);
console.log('| equilibrated cond(J) | matrices | fb fires | silent: GN step error median [max] | boundary step median [max] | silent and off by > 1e−6 (> 1e−3) | estimated cond(G) > 1e12 (> 1e10) |\n|---|---:|---:|---:|---:|---:|---:|');
for (const [lo, hi] of [[0, 1e3], [1e3, 1e4], [1e4, 1e5], [1e5, 1e6], [1e6, 1e7], [1e7, Infinity]]){
  const R = mats.filter(x=> x.condEq >= lo && x.condEq < hi), s = R.filter(x=> !x.fb), mx = a => a.length ? Math.max(...a.filter(Number.isFinite)) : NaN;
  console.log(`| ${g(lo)} – ${hi === Infinity ? '∞' : g(hi)} | ${R.length} | ${R.length - s.length} | ${g(quant(s.map(x=> x.eGN), 0.5))} [${g(mx(s.map(x=> x.eGN)))}] | ${g(quant(s.map(x=> x.eTR), 0.5))} [${g(mx(s.map(x=> x.eTR)))}] | ${s.filter(x=> x.eGN > 1e-6 || x.eTR > 1e-6).length} (${s.filter(x=> x.eGN > 1e-3 || x.eTR > 1e-3).length}) | ${R.filter(x=> !(x.est <= 1e12)).length} (${R.filter(x=> !(x.est <= 1e10)).length}) |`);
}
process.exit(0);

/* The identical-results check on synthetic chromatograms (synthetic.mjs's series: no user data):
   each engine integrates the series as the app does (one series, its noise plan, the noise fits
   and the refits; one thread), and its results are compared with the first engine's, bit for bit
   (gc-speed's compare: every number by Object.is, fitPeaks's diag included), and the series
   decided (decideSeries: each gas's area, free area, T, U, det, sus); then the free fits alone of
   the series × (1 + 1e−9) and × (1 − 1e−9), as gc-fragile's nudged twins perturb a fit.
     node synthsame.mjs OUT --specs="A;A,cache" [--fits=K] [--split=1]
   (--fits: each plan capped at K noise fits a gas; --split: the GC method's split ratio, for a
   spec that holds a time scale from it). OUT: a folder for the engines' files. Prints counts. */
import path from 'node:path';
import { compare } from '../../gc-speed/scripts/lib.mjs';
import { engine } from './engine.mjs';
import { methodAt, arg } from './jobs.mjs';
import { T, SERIES } from './synthetic.mjs';

const OUT = process.argv[2], specs = arg('specs', '').split(';'), cap = Number(arg('fits', Infinity)), split = Number(arg('split', 1));
const engines = [];
for (const s of specs) engines.push(await engine(s, path.join(OUT, 'engines')));
const plan = engines[0].E.noisePlan(T, SERIES).map(p=> ({ ...p, fits: Math.min(p.fits, cap) }));
const runOf = (en, cols, plans)=> cols.map((y, c)=> en.E.integrateChromatogram(T, y, methodAt(en, split), plans && plans[c]));
const cases = [['the series, with its noise fits and refits', SERIES, plan],
  ['the free fits × (1 + 1e−9)', SERIES.map(y=> y.map(v=> v*(1 + 1e-9))), null], ['the free fits × (1 − 1e−9)', SERIES.map(y=> y.map(v=> v*(1 - 1e-9))), null]];
for (const [name, cols, plans] of cases){
  const t0 = performance.now(), ref = runOf(engines[0], cols, plans), ms = [performance.now() - t0];
  console.log(`## ${name}: ${cols.length} chromatograms\n`);
  for (const en of engines.slice(1)){
    const t1 = performance.now(), got = runOf(en, cols, plans);
    ms.push(performance.now() - t1);
    const diff = got.filter((r, j)=> !compare(ref[j], r).same).length;
    const [a, b] = [ref, got].map(rs=> en.E.decideSeries(rs)), keys = ['area', 'free', 'T', 'U', 'det', 'sus'];
    const gases = a.flatMap((r, j)=> Object.keys(r.gases).map(g=> keys.every(k=> Object.is(r.gases[g][k], b[j].gases[g][k]))));
    console.log(`- ${en.spec}: ${diff ? `${diff} of ${got.length} results differ` : `all ${got.length} results the same to the bit`}; decided ${gases.filter(Boolean).length} of ${gases.length} gases the same; time ×${(ms[ms.length - 1]/ms[0]).toFixed(2)} of the first's`);
  }
  console.log('');
}

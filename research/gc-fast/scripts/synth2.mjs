/* Gate v2's synthetic series with power (criterion (f2), README "Gate v2"): the false detections on
   about 500 blanks a gas and their rate measured on blank pools, paired with R. Made from R's full
   run as synth.mjs makes its series (its templates: R's free fits of run chromatograms, 4 of each
   instrument; the window's model over the whole time grid and the detector's noise), each template:
   - SERIES series of N chromatograms, planned and decided as the app does a run file: in each, the
     tested gas alternates (H₂ on the even ones, O₂ on the odd), the other at its fitted area; a
     tested gas is blank in 16 of its 20 and at 1, 2, 3 and 5 of the template fit's sd once each, in
     a seeded order: 8 × 4 × 16 = 512 blanks a gas, 32 at each level;
   - a blank pool a gas: POOL chromatograms with that gas at 0 (the other fitted), the free fit
     alone, so that each series' threshold T has its false-detection probability measured, P(a
     blank's free area > T), far more precisely than by counting the series' own blanks.
   No fit of its own: every candidate integrates the same data (made again from R's full run each
   time; nothing of the user's data is kept by it). ref.mjs --parts=synth2 runs a template at a time
   (OUT/TAG/synth2-<k>.f.bin.gz, resumable). */
import { templatesOf, synthesisOf, noiseOf } from './synth.mjs';
import { methodOf, rng, GASES } from './lib.mjs';

export const SYNTH2 = { per: 4, series: 4, n: 40, pool: 150, levels: [1, 2, 3, 5] };
// the levels of a series' tested gas (0: the blank; else in sd), a seeded order a gas: 16 blanks and each level once of 20
function schedule(seed){
  const u = rng(seed).u, half = SYNTH2.n/2;
  return GASES.map(()=>{
    const L = [...Array(half - SYNTH2.levels.length).fill(0), ...SYNTH2.levels];
    for (let i = L.length - 1; i > 0; i--){ const j = Math.floor(u()*(i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    return L;
  });
}
export const synth2Templates = (files, full)=> templatesOf(files, full, SYNTH2.per);

/* template k's jobs for the engine en (its method; its data scale): the series' chromatograms, each
   with its series' noise plan (the app's), then the blank pools' with none → { jobs, collect(results) }:
   collect keeps, by series, each chromatogram's tested gas, its level and its decision (free, T, U, det)
   and the series' pooled noise areas; and each pool's free areas */
export function synth2Jobs(R, en, files, tp, k){
  const { f, t, NP, sd, fitted, target, model } = synthesisOf(R, files, tp), m = methodOf(en, f), sc = y => en.scale === 1 ? y : Float64Array.from(y, v=> v*en.scale);
  const draw = (lv, seed)=>{ const p = Array.from(tp.w.p); p[0] = lv.h2; p[NP] = lv.o2; const z = noiseOf(t.length, seed, target), mo = model(p); return Float64Array.from(mo, (v, i)=> v + z[i]); };
  const series = Array.from({ length: SYNTH2.series }, (_, s)=>{
    const sch = schedule(5003*(k + 1) + 37*s), test = Array.from({ length: SYNTH2.n }, (_, i)=> GASES[i % 2]);
    const level = test.map((_, i)=> sch[i % 2][Math.floor(i/2)]);
    const cols = test.map((g, i)=> draw({ ...fitted, [g]: level[i]*sd[g] }, 104729*(k + 1) + 7919*(SYNTH2.n*s + i) + 5));
    return { test, level, cols };
  });
  const pools = GASES.map((g, gi)=> Array.from({ length: SYNTH2.pool }, (_, i)=> draw({ ...fitted, [g]: 0 }, 15485863 + 1009*k + 3*i + gi)));
  const jobs = [...series.flatMap(S=>{ const plan = en.E.noisePlan(t, S.cols, en.E.DEFAULT_METHOD); return S.cols.map((y, i)=> ({ t, y: sc(y), method: m, plan: plan[i] })); }),
    ...pools.flat().map(y=> ({ t, y: sc(y), method: m, plan: null }))];
  const collect = results =>{
    let q = 0;
    const out = series.map(S=>{
      const res = results.slice(q, q + S.cols.length), d = en.E.decideSeries(res);
      q += S.cols.length;
      return { test: S.test, level: S.level, dec: S.test.map((g, i)=>{ const x = d[i] && d[i].gases && d[i].gases[g]; return x ? { free: x.free, T: x.T, U: x.U, det: x.det } : null; }),
        pooled: Object.fromEntries(GASES.map(g=> [g, res.flatMap(r=> r && r.gases && !r.own && r.gases[g] ? r.gases[g].noise || [] : [])])) };
    });
    const pool = Object.fromEntries(GASES.map((g, gi)=> [g, results.slice(q + gi*SYNTH2.pool, q + (gi + 1)*SYNTH2.pool).map(r=> r && r.gases && r.gases[g] ? r.gases[g].area : NaN)]));
    return { k, template: `${f.name.slice(0, 10)} #${tp.it.j + 1}`, s: tp.s, sd, series: out, pool };
  };
  return { jobs, collect };
}

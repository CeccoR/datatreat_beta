/* The false detections and the power of a candidate against R on synthetic series, paired (the same
   chromatograms decided by both), far more of them than gc-fast's criterion (f) has:
     node starts-null.mjs DATA OUT RUNS --cand=PATH::SPEC [--series=3] [--n=20] [--pool=200] [--noise=1]
                          [--templates=A:3,B:3,O2std:2,H2std:1] [--tag=NAME] [--report]
   (OUT: gc-fast's runs folder with R's full run, the templates' source; RUNS: this script's output
   folder, in the scratchpad.) A template is one of R's free fits (gc-fast's synth.mjs's rule for the
   run files: both gases ≥ 10 of their sd, χ²ᵣ ≤ 4, not restarted, evenly spaced in each series A and
   B; and the standards, the large O₂ ones with H₂ tested, the large H₂ ones with O₂ tested), its
   window's model drawn over the whole time grid with the gases tested set to a level (0, the blank;
   1–5 of the template fit's sd), the other at its fitted area, and the detector's noise (white noise
   through a short moving average, its differences' spread the template's residuals', × --noise). A
   series: n chromatograms of a template, each gas tested half blanks and the rest 1–5 sd in a seeded
   order, the run templates planned as the app plans a run file (pooled), the standards each on its
   own (19 noise fits); every chromatogram integrated by R and by the candidate in this thread
   (integrateChromatogram, then decideSeries): T, U, the free areas and the decisions. A blank pool:
   --pool chromatograms of each template and gas tested at 0, the free fit alone, so that each
   series' threshold has its false-detection probability measured against many blanks (smoothed).
   Each series and pool is kept in RUNS/NAME/ as it is done (resumable). --report prints the
   aggregates: the blanks detected by each, discordant, the exact McNemar p, the smoothed rates, T's
   shift, and the detections at 1–5 sd. */
import fs from 'node:fs';
import path from 'node:path';
import { arg, flag, positional, loadFiles, load, candidate, methodOf, R_SPEC, GASES, fin, mean, sum, rms, quant, e, rng } from '../../gc-fast/scripts/lib.mjs';
import { templatesOf, synthOf } from './starts-lib.mjs';

const [DATA, OUT, RUNS] = positional(), NAME = arg('tag', 'K5'), N = Number(arg('n', 20)), S = Number(arg('series', 3)), M = Number(arg('pool', 200)), NF = Number(arg('noise', 1));
if (!DATA || !OUT || !RUNS || !arg('cand')){ console.error('node starts-null.mjs DATA OUT RUNS --cand=PATH::SPEC [--series=3] [--n=20] [--pool=200] [--noise=1] [--tag=NAME] [--report]'); process.exit(1); }
const DIR = path.join(RUNS, NAME), G = { h2: 'H₂', o2: 'O₂' }, LV = [1, 2, 3, 4, 5];
fs.mkdirSync(DIR, { recursive: true });
const files = loadFiles(DATA, OUT), full = load(OUT, 'R', 'full', 'f');
const templates = templatesOf(files, full, Object.fromEntries(arg('templates', 'A:3,B:3,O2std:2,H2std:1').split(',').map(x=> x.split(':')).map(([k, v])=> [k, Number(v)])));
const ENG = async s =>{ const [p, sp] = s.includes('::') ? s.split('::') : ['', s]; return candidate(p, sp, RUNS); };

if (!flag('report')){
  const R = await candidate('', R_SPEC, RUNS), C = await ENG(arg('cand')), EN = [R, C];
  templates.forEach((tp, ti)=>{
    const { f, t, NP, sd, fitted, draw: drawP } = synthOf(R, files, tp, NF);
    const draw = (lv, seed)=> drawP(p=>{ p[0] = lv.h2; p[NP] = lv.o2; }, seed);
    const key = `${tp.kind}${ti}`, ms = EN.map(en=> methodOf(en, f));
    for (let s = 0; s < S; s++){
      const file = path.join(DIR, `${key}-s${s}.json`);
      if (fs.existsSync(file)) continue;
      const u = rng(9001 + 97*ti + s).u, sch = Object.fromEntries(tp.vary.map(g=>{ const L = [...Array(N - Math.floor(N/2)).fill(0), ...Array.from({ length: Math.floor(N/2) }, (_, i)=> LV[i % LV.length])]; for (let i = L.length - 1; i > 0; i--){ const j = Math.floor(u()*(i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return [g, L]; }));
      const level = Array.from({ length: N }, (_, i)=> Object.fromEntries(GASES.map(g=> [g, sch[g] ? sch[g][i] : null])));
      const truth = level.map(lv=> Object.fromEntries(GASES.map(g=> [g, lv[g] === null ? fitted[g] : lv[g]*sd[g]])));
      const cols = truth.map((tr, i)=> draw(tr, 7919*(1000*ti + 50*s + i) + 11));
      const t0 = performance.now(), out = EN.map((en, k)=>{
        const plan = f.std ? cols.map(c=> ({ ...en.E.noisePlan(t, [c], en.E.DEFAULT_METHOD)[0], own: true })) : en.E.noisePlan(t, cols, en.E.DEFAULT_METHOD);
        const res = cols.map((c, i)=> en.E.integrateChromatogram(t, c, ms[k], plan[i])), d = en.E.decideSeries(res);
        return { dec: d.map(r=> Object.fromEntries(tp.vary.map(g=>{ const x = r.gases[g]; return [g, { free: x.free, T: x.T, U: x.U, det: x.det, noise: r.own ? x.noise : undefined }]; }))),
          pooled: f.std ? null : Object.fromEntries(tp.vary.map(g=> [g, res.flatMap(r=> r.own ? [] : r.gases[g].noise || [])])) };
      });
      fs.writeFileSync(file, JSON.stringify({ kind: tp.kind, template: `${f.name.slice(0, 10)} #${tp.it.j + 1}`, vary: tp.vary, sd, level, truth, R: out[0], C: out[1], ms: performance.now() - t0 }));
      console.log(`${key} series ${s}: ${N} chromatograms, ${e((performance.now() - t0)/1000, 1)} s`);
    }
    for (const g of tp.vary){
      const file = path.join(DIR, `${key}-pool-${g}.json`);
      if (fs.existsSync(file)) continue;
      const t0 = performance.now(), A = EN.map(()=> []);
      for (let i = 0; i < M; i++){
        const c = draw({ ...fitted, [g]: 0 }, 104729*(ti + 1) + 31*i + (g === 'h2' ? 0 : 5));
        EN.forEach((en, k)=>{ const r = en.E.integrateChromatogram(t, c, ms[k], null); A[k].push(r.gases[g].area); });
      }
      fs.writeFileSync(file, JSON.stringify({ g, sd: sd[g], R: A[0], C: A[1], ms: performance.now() - t0 }));
      console.log(`${key} pool ${G[g]}: ${M} blanks, ${e((performance.now() - t0)/1000, 1)} s`);
    }
  });
  process.exit(0);
}
/* --report */
const exactP = (b, c)=>{ const n = b + c; let p = 0; for (let k = Math.max(b, c); k <= n; k++){ let q = 1; for (let i = 0; i < k; i++) q *= (n - i)/(i + 1); p += q/2**n; } return Math.min(1, 2*p); };
const series = fs.readdirSync(DIR).filter(f=> /-s\d+\.json$/.test(f)).map(f=> ({ key: f.split('-s')[0], ...JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) }));
const pools = Object.fromEntries(fs.readdirSync(DIR).filter(f=> /-pool-/.test(f)).map(f=> [f.replace('.json', ''), JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))]));
console.log(`# Synthetic series: ${NAME} (C) against R, ${series.length} series, noise × ${NF}\n`);
console.log('| template | gas | blanks | detected R, C | discordant C only, R only (p) | smoothed rate R, C (blank pool) | T: C / R; (C − R) / RMS | detected at 1, 2, 3, 4, 5 sd: R; C (of) |\n|---|---|---:|---:|---:|---:|---:|---:|');
const tot = { h2: [], o2: [] };
for (const key of [...new Set(series.map(s=> s.key))]){
  const ss = series.filter(s=> s.key === key);
  for (const g of ss[0].vary){
    const rows = ss.flatMap(s=> s.level.map((lv, i)=> ({ lv: lv[g], r: s.R.dec[i][g], c: s.C.dec[i][g] })));
    const bl = rows.filter(x=> x.lv === 0), b = bl.filter(x=> x.c.det && !x.r.det).length, c = bl.filter(x=> x.r.det && !x.c.det).length;
    const pool = pools[`${key}-pool-${g}`], A = pool ? pool.R.filter(fin) : [];
    // each chromatogram's threshold against the template's blank pool: the probability a blank exceeds it
    const smooth = who => A.length ? mean(rows.map(x=> x[who]).filter(x=> fin(x.T)).map(x=> A.filter(a=> a > x.T).length/A.length)) : NaN;
    const thr = ss.flatMap(s=> s.R.dec.map((d, i)=> ({ r: d[g].T, c: s.C.dec[i][g].T, rms: s.R.pooled ? rms(s.R.pooled[g]) : rms(d[g].noise || []) })));
    const det = who => LV.map(l=> rows.filter(x=> x.lv === l && x[who].det).length).join(', ');
    console.log(`| ${key} (${ss[0].template}) | ${G[g]} | ${bl.length} | ${bl.filter(x=> x.r.det).length}, ${bl.filter(x=> x.c.det).length} | ${b}, ${c} (${e(exactP(b, c), 3)}) | ${e(100*smooth('r'), 2)} %, ${e(100*smooth('c'), 2)} % | ${e(Math.exp(mean(thr.filter(x=> x.r > 0 && x.c > 0).map(x=> Math.log(x.c/x.r)))), 4)}; ${e(mean(thr.map(x=> (x.c - x.r)/x.rms)), 3)} | ${det('r')}; ${det('c')} (${rows.filter(x=> x.lv === 1).length} each) |`);
    // each series: the smoothed rates' difference C − R and T's shift in the noise areas' RMS (the series' mean)
    const per = ss.map(x=>{ const rs = x.level.map((_, i)=> ({ r: x.R.dec[i][g], c: x.C.dec[i][g], rms: x.R.pooled ? rms(x.R.pooled[g]) : rms(x.R.dec[i][g].noise || []) })).filter(y=> fin(y.r.T) && fin(y.c.T));
      const p = T => A.length ? A.filter(a=> a > T).length/A.length : NaN;
      return { dS: mean(rs.map(y=> p(y.c.T) - p(y.r.T))), dT: mean(rs.map(y=> (y.c.T - y.r.T)/y.rms)) }; });
    tot[g].push({ std: /std/.test(key), bl, b, c, sR: smooth('r'), sC: smooth('c'), rows, per });
  }
}
// by gas and kind (the run templates, the standards'), the series as units: the mean and a bootstrap interval over them
const U = rng(77), bootCi = a =>{ const m = Array.from({ length: 2000 }, ()=> mean(a.map(()=> a[Math.floor(U.u()*a.length)]))); return `[${e(quant(m, 0.025), 3)}, ${e(quant(m, 0.975), 3)}]`; };
for (const g of GASES) for (const [kind, isStd] of [['run templates', false], ['standards', true]]){
  const T = tot[g].filter(x=> x.std === isStd);
  if (!T.length) continue;
  const b = sum(T.map(x=> x.b)), c = sum(T.map(x=> x.c)), n = sum(T.map(x=> x.bl.length)), rows = T.flatMap(x=> x.rows), per = T.flatMap(x=> x.per);
  const dl = l => [rows.filter(x=> x.lv === l && x.r.det).length, rows.filter(x=> x.lv === l && x.c.det).length, rows.filter(x=> x.lv === l).length];
  console.log(`\n${G[g]}, ${kind} (${per.length} series): ${n} blanks, detected R ${sum(T.map(x=> x.bl.filter(y=> y.r.det).length))}, C ${sum(T.map(x=> x.bl.filter(y=> y.c.det).length))}; discordant ${b}/${c} (exact p ${e(exactP(b, c), 3)}); smoothed rate R ${e(100*mean(T.map(x=> x.sR)), 2)} %, C ${e(100*mean(T.map(x=> x.sC)), 2)} %, C − R by series ${e(100*mean(per.map(x=> x.dS)), 2)} % ${bootCi(per.map(x=> 100*x.dS))}; T's shift (C − R) / RMS ${e(mean(per.map(x=> x.dT)), 3)} ${bootCi(per.map(x=> x.dT))}; detected at ${LV.map(l=>{ const [r, cc, k] = dl(l); return `${l} sd ${r}/${cc} of ${k}`; }).join(', ')}`);
}
const same = Object.values(pools).reduce((s, p)=> s + p.R.filter((v, i)=> v === p.C[i]).length, 0), all = Object.values(pools).reduce((s, p)=> s + p.R.length, 0);
console.log(`\n(the free areas: C's are R's in ${series.reduce((s, x)=> s + x.level.filter((_, i)=> GASES.every(g=> !x.R.dec[i][g] || x.R.dec[i][g].free === x.C.dec[i][g].free)).length, 0)} of ${series.reduce((s, x)=> s + x.level.length, 0)} chromatograms of the series and ${same} of ${all} blanks of the pools; the blank pools' 95th percentile over the template's sd: ${Object.entries(pools).map(([k, p])=> `${k} ${e(quant(p.R, 0.95)/p.sd, 2)}`).join(', ')})`);
process.exit(0);

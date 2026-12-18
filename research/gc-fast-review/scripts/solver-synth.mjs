/* More synthetic series than gate.mjs (f)'s, aimed at the detection threshold, integrated by R
   and the candidates and compared pair by pair:
     node solver-synth.mjs DATA OUT SAVE [--cands="[PATH::]SPEC;…"] [--per=6] [--n=24] [--workers=1]
   The series are gc-fast's synth.mjs's (a template: a run chromatogram's free fit in R's full run,
   both gases ≥ 10 sd, χ²ᵣ ≤ 4; its model over the whole time grid, each gas's area set to a level
   in units of the template's sd, the detector's noise: white noise through the moving average 1,
   1.4, 1, 0.3, scaled to the template's residuals), with other templates (--per a series, A and B,
   at a quarter of each step where synth.mjs takes the middle), other seeds and other levels:
   blank (a third), 1, 2, 3, 5 and 10 sd. SAVE (a folder outside the repository: the series are
   made from the user's data) keeps the series and each engine's decided gases; an engine's are
   made once. Paired against R, by gas: false detections on the blanks (discordant pairs, the
   one-sided sign test), detections at each level, the free area's bias and RMSE at each level
   (in sd; the paired difference's se), and how far each series' T moved (in units of T's
   sampling sd, the series' noise areas resampled). Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { arg, positional, loadFiles, load, candidate, integrate, methodOf, rng, seriesOf, sum, mean, sdOf, rms, fin, GASES, R_SPEC, verdictTU, e } from '../../gc-fast/scripts/lib.mjs';
import { finitePoints, strideOf } from '../../gc-fragile/scripts/lib.mjs';

const [DATA, OUT, SAVE] = positional(), PER = Number(arg('per', 6)), N = Number(arg('n', 24)), W = Number(arg('workers', 1));
if (!DATA || !OUT || !SAVE){ console.error('node solver-synth.mjs DATA OUT SAVE [--cands="[PATH::]SPEC;…"] [--per=6] [--n=24]'); process.exit(1); }
const CANDS = arg('cands', '').split(';').filter(Boolean).map(s=>{ const [a, b] = s.includes('::') ? s.split('::') : ['', s]; return { path: a, spec: b }; });
const LEVELS = ['blank', '1 sd', '2 sd', '3 sd', '5 sd', '10 sd'], MULT = [0, 1, 2, 3, 5, 10], MA = [1, 1.4, 1, 0.3];
fs.mkdirSync(SAVE, { recursive: true });
const files = loadFiles(DATA, OUT), R = await candidate('', R_SPEC, OUT);
const diffSd = a =>{ let q = 0; for (let i = 1; i < a.length; i++) q += (a[i] - a[i - 1])**2; return Math.sqrt(q/(a.length - 1)); };
function noiseOf(n, seed, target){
  const z = rng(seed), white = Array.from({ length: n + 3 }, z.n), v = Float64Array.from({ length: n }, (_, q)=> sum(MA.map((b, l)=> b*white[q + 3 - l])));
  const sc = target/diffSd(v);
  return v.map(x=> sc*x);
}
// n levels in a seeded order: a third blanks, the rest shared by the other levels
function schedule(n, seed){
  const nb = Math.round(n/3), per = Math.floor((n - nb)/(LEVELS.length - 1)), L = [...Array(nb).fill(0), ...LEVELS.slice(1).flatMap((_, l)=> Array(per).fill(l + 1))];
  while (L.length < n) L.push(3);
  const u = rng(seed).u;
  for (let i = L.length - 1; i > 0; i--){ const j = Math.floor(u()*(i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  return L;
}
// the series, made once from R's full run
const SF = path.join(SAVE, 'series.bin');
if (!fs.existsSync(SF)){
  const full = load(OUT, 'R', 'full', 'f'), pool = { A: [], B: [] };
  full.items.forEach((it, q)=>{
    const f = files[it.fi], w = full.results[q] && full.results[q].windows && full.results[q].windows[0];
    if (f.std || !w || !w.p || !(w.chi2r <= 4) || w.restarted) return;
    if ([0, 1].every(k=> w.peaks[k].sd > 0 && w.peaks[k].area >= 10*w.peaks[k].sd)) pool[seriesOf(f)].push({ it, w });
  });
  const out = [];
  for (const s of ['A', 'B']){
    const P = pool[s], k = Math.min(PER, P.length);
    for (let q = 0; q < k; q++){
      const { it, w } = P[Math.floor((q + 0.25)*P.length/k)], f = files[it.fi], m = methodOf(R, f), { t, y } = finitePoints(f.d, it.j);
      const pb = R.E.windowProblem(t, y, m.windows[0], R.E.fitDefaults(m.fit), w.excluded, w.p), NP = strideOf(w);
      const model = p => R.E.windowModelK(Float64Array.from(p), t, pb.tc, pb.npk, pb.ng, pb.nb, false, undefined, pb.kinds, pb.triD).total;
      const inWin = R.E.windowModelK(Float64Array.from(w.p), pb.tw, pb.tc, pb.npk, pb.ng, pb.nb, false, undefined, pb.kinds, pb.triD).total;
      const target = diffSd(Float64Array.from(pb.yw, (v, i)=> v - inWin[i])), sd = { h2: w.peaks[0].sd, o2: w.peaks[1].sd };
      const seed = 5000 + 100*out.length, sch = { h2: schedule(N, seed), o2: schedule(N, seed + 1) }, truth = [], level = [], cols = [];
      for (let i = 0; i < N; i++){
        const tr = { h2: MULT[sch.h2[i]]*sd.h2, o2: MULT[sch.o2[i]]*sd.o2 }, p = Array.from(w.p);
        p[0] = tr.h2; p[NP] = tr.o2;
        const z = noiseOf(t.length, 104729*(seed + i) + 11, target), mo = model(p);
        cols.push(Float64Array.from(mo, (v, k2)=> v + z[k2]));
        truth.push(tr); level.push({ h2: LEVELS[sch.h2[i]], o2: LEVELS[sch.o2[i]] });
      }
      out.push({ file: f.name, t, cols, truth, level, sd });
    }
  }
  fs.writeFileSync(SF, v8.serialize(out));
}
const S = v8.deserialize(fs.readFileSync(SF));
// an engine's decided gases on every series (made once, kept in SAVE by its spec)
async function decidedBy(c){
  const f = path.join(SAVE, `dec-${(c.path ? `${path.basename(path.dirname(path.dirname(c.path)))}-` : '')}${c.spec.replace(R_SPEC, 'R').replace(/[^\w.,-]/g, '_')}.bin`);
  if (fs.existsSync(f)) return v8.deserialize(fs.readFileSync(f));
  const en = await candidate(c.path, c.spec, OUT), jobs = [], idx = [];
  S.forEach((s, si)=>{ const plan = en.E.noisePlan(s.t, s.cols, en.E.DEFAULT_METHOD), m = methodOf(en, { name: s.file }); s.cols.forEach((y, i)=>{ jobs.push({ t: s.t, y, method: m, plan: plan[i] }); idx.push({ si, i }); }); });
  const r = await integrate(en.url, jobs, W), out = S.map(s=> new Array(s.cols.length));
  S.forEach((s, si)=>{
    const q = idx.map((x, k)=> x.si === si ? k : -1).filter(k=> k >= 0), d = en.E.decideSeries(q.map(k=> r.results[k]));
    q.forEach((k, u)=>{ out[si][idx[k].i] = d[u] && d[u].gases ? Object.fromEntries(GASES.map(g=>{ const x = d[u].gases[g]; const rk = r.results[k]; return [g, x ? { free: x.free, det: x.det, T: x.T, noise: rk && rk.gases && rk.gases[g] ? rk.gases[g].noise : null } : null]; })) : null; });
  });
  const res = { dec: out, cpu: sum(r.cpu.filter(fin))/1000 };
  fs.writeFileSync(f, v8.serialize(res));
  return res;
}
const DR = await decidedBy({ path: '', spec: R_SPEC });
console.log(`${S.length} series × ${N} chromatograms (${S.length*N}); R's cpu ${e(DR.cpu, 0)} s\n`);
const R1 = rng(3);
for (const c of CANDS){
  const DC = await decidedBy(c);
  console.log(`## ${c.spec.replace(R_SPEC, 'R')} against R (cpu ${e(DC.cpu, 0)} s, × ${e(DC.cpu/DR.cpu, 3)} of R's)\n`);
  console.log('| gas | level | n | detected C / R (discordant C only, R only) | bias C / R (sd) | paired Δ ± se | RMSE C / R | paired Δ(err²) ± se |\n|---|---|---:|---:|---:|---:|---:|---:|');
  for (const g of GASES){
    for (const [l, lv] of LEVELS.entries()){
      const P = [];
      S.forEach((s, si)=> s.level.forEach((x, i)=>{ const a = DR.dec[si][i], b = DC.dec[si][i]; if (x[g] === lv && a && b && a[g] && b[g]) P.push({ r: a[g], c: b[g], truth: s.truth[i][g], sd: s.sd[g] }); }));
      const dc = P.filter(p=> p.c.det && !p.r.det).length, dr = P.filter(p=> p.r.det && !p.c.det).length;
      let pv = 0;
      for (let k = dc; k <= dc + dr; k++){ let q = 1; for (let i = 0; i < k; i++) q *= (dc + dr - i)/(i + 1); pv += q/2**(dc + dr); }
      const er = P.map(p=> (p.r.free - p.truth)/p.sd), ec = P.map(p=> (p.c.free - p.truth)/p.sd), d = ec.map((v, i)=> v - er[i]), d2 = ec.map((v, i)=> v*v - er[i]*er[i]), n = P.length;
      console.log(`| ${g === 'h2' ? 'H₂' : 'O₂'} | ${lv} | ${n} | ${P.filter(p=> p.c.det).length} / ${P.filter(p=> p.r.det).length} (${dc}, ${dr}${l === 0 && dc + dr ? `; p ${e(pv, 3)}` : ''}) | ${e(mean(ec), 3)} / ${e(mean(er), 3)} | ${e(mean(d), 4)} ± ${e(sdOf(d)/Math.sqrt(n), 4)} | ${e(rms(ec), 3)} / ${e(rms(er), 3)} | ${e(mean(d2), 4)} ± ${e(sdOf(d2)/Math.sqrt(n), 4)} |`);
    }
    // each series' threshold: C's against R's, in units of T's sampling sd (R's pool resampled)
    const zs = S.map((s, si)=>{
      const a = DR.dec[si].flatMap(x=> (x && x[g] && x[g].noise) || []), b = DC.dec[si].flatMap(x=> (x && x[g] && x[g].noise) || []);
      if (!a.length || !b.length) return NaN;
      const sT = sdOf(Array.from({ length: 200 }, ()=> verdictTU(a.map(()=> a[Math.floor(R1.u()*a.length)])).T));
      return (verdictTU(b).T - verdictTU(a).T)/sT;
    }).filter(fin);
    console.log(`| ${g === 'h2' ? 'H₂' : 'O₂'} | series' T, C − R in T's sampling sd: mean ${e(mean(zs), 3)}, RMS ${e(rms(zs), 3)}, largest |·| ${e(Math.max(...zs.map(Math.abs)), 3)} (${zs.length} series) | | | | | | |`);
  }
  console.log('');
}
process.exit(0);

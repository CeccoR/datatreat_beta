/* Synthetic series of known truth (no user data), integrated as the app integrates a run file
   (its noise plan, the app's pool), by the app's engine or a variant; then two runs compared
   with the truth, paired (criterion C6 of ../README.md).
     node synth.mjs OUT --save=TAG [--engine=REV:a,b] [--series=12] [--workers=3]
     node synth.mjs OUT --report=A,B
   A chromatogram: 0–600 s at 0.2 s, a sloping baseline, the window's peaks drawn from the
   engine's own model (H₂ with the runs' shoulder, O₂, S310, the step; each series its own
   shapes, gc-negpeaks model.mjs runTruth, and each injection its own drift), neighbours at 150,
   265 and 334 s, and noise at the user's level: sd 2.7, smoothed as the detector smooths it
   (lag correlations 0.79, 0.37, 0.08, the user's 0.80, 0.40, 0.08). A series of 30: 12 blanks
   (H₂ and O₂ at 0), 12 small (5–30 area each, about the threshold), 3 large (H₂ 3000, O₂ 1000)
   and 3 with a stronger H₂ shoulder (H₂ 300, 1000, 3000; fc 0.35, dm 1.5; O₂ 200). */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { integrateMany } from '../../../gc-tcd-pool.js';
import { workerOf, now, fmt } from '../../gc-speed/scripts/lib.mjs';
import { runTruth, REF, STEP } from '../../gc-negpeaks/scripts/model.mjs';
import { rng, quant } from '../../gc-negpeaks/scripts/lib.mjs';
import { engine } from './engines.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
if (!OUT || !(arg('save') || arg('report'))){ console.error('node synth.mjs OUT --save=TAG [--engine=REV:a,b] [--series=12] [--workers=3] | --report=A,B'); process.exit(1); }
const TW = Array.from({ length: 3001 }, (_, i)=> i/5);
const SMALL = [5, 10, 15, 20, 30, 10, 15, 20, 10, 15, 20, 30], FILTER = [0.45, 1, 1, 0.45], SD = 2.7;

// series k: its chromatograms' truths, then their values (E: an engine module, for its model)
function series(E, k){
  const r = rng(7001 + 104729*k), tr = runTruth(900 + k), shuffle = a =>{ const b = a.slice(); for (let i = b.length - 1; i > 0; i--){ const j = Math.floor(r.u()*(i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const h = shuffle(SMALL), o = shuffle(SMALL), shoulder = [tr.H2[0], 1.5, 0.35, ...tr.H2.slice(3)];
  const spec = [...Array.from({ length: 12 }, ()=> ({ kind: 'blank', h2: 0, o2: 0 })), ...h.map((v, i)=> ({ kind: 'small', h2: v, o2: o[i] })),
    ...Array.from({ length: 3 }, ()=> ({ kind: 'large', h2: 3000, o2: 1000 })), ...[300, 1000, 3000].map(v=> ({ kind: 'shoulder', h2: v, o2: 200, shoulder: true }))];
  const norm = Math.sqrt(FILTER.reduce((s, w)=> s + w*w, 0)), others = [[1500, 150], [400, 265], [3000, 334]].map(([a, mu])=> E.peakShape(TW, E.physical([a, mu, ...REF.S310.q])));
  return shuffle(spec).map(c=>{
    const muH = tr.mu + 0.1*r.n(), muO = muH + 14.96 + 0.07*r.n(), stepH = STEP.h + 2.5*r.n(), s310 = 8 + 22*r.u(), sl = 0.002*r.n();
    const P = [[c.h2, muH, c.shoulder ? shoulder : tr.H2], [c.o2, muO, tr.O2], [s310, REF.S310.mu, tr.S310]].map(([a, mu, q])=> E.peakShape(TW, E.physical([a, mu, ...q])));
    const z = Array.from({ length: TW.length + FILTER.length }, ()=> r.n());
    const y = TW.map((t, i)=> -4500 + sl*(t - 300) + E.step(t, stepH, STEP.t0, STEP.w) + P[0][i] + P[1][i] + P[2][i] + others.reduce((s, q)=> s + q[i], 0)
      + SD*FILTER.reduce((s, w, q)=> s + w*z[i + q], 0)/norm);
    return { ...c, y };
  });
}

if (arg('save')){
  const { name, E, url } = await engine(arg('engine', ':'), path.join(OUT, 'engines'));
  const S = Number(arg('series', 12)), W = Number(arg('workers', 3)), out = [], t0 = now();
  for (let k = 0; k < S; k++){
    const cs = series(E, k), plan = E.noisePlan(TW, cs.map(c=> c.y));
    const res = await integrateMany(cs.map((c, j)=> ({ t: TW, y: c.y, plan: plan[j] })), { workers: W, makeWorker: workerOf(url) });
    out.push({ truth: cs.map(({ y: _y, ...c })=> c), results: res.results, ms: res.ms });
    console.log(`series ${k + 1}/${S}: ${fmt(res.wall/1000)} s`);
  }
  fs.writeFileSync(path.join(OUT, `synth-${arg('save')}.bin`), v8.serialize(out));
  console.log(`${name}: ${S} series, ${fmt((now() - t0)/1000)} s`);
  process.exit(0);
}

/* the report: two runs paired against the truth */
const [TA, TB] = arg('report').split(','), load = tag => v8.deserialize(fs.readFileSync(path.join(OUT, `synth-${tag}.bin`)));
const { decideSeries } = await import('../../../gc-tcd.js');
const SA = load(TA), SB = load(TB), R = rng(424242), GAS = { h2: 'H₂', o2: 'O₂' };
const rows = SA.flatMap((s, k)=>{ const da = decideSeries(s.results), db = decideSeries(SB[k].results); return s.truth.map((c, j)=> ({ c, a: da[j], b: db[j], fa: s.results[j], fb: SB[k].results[j] })); });
const e = (v, d = 2)=> Number.isFinite(v) ? v.toFixed(d) : '—', g2 = v => v === 0 ? '0' : Math.abs(v) < 0.01 ? v.toExponential(1) : v.toFixed(2);
// paired bootstrap 95 % CI of f(rows B) − f(rows A)
function ci(X, f){
  const v = Array.from({ length: 1000 }, ()=>{ const s = Array.from(X, ()=> X[Math.floor(R.u()*X.length)]); return f(s); }).sort((p, q)=> p - q);
  return `[${g2(v[24])}, ${g2(v[974])}]`;
}
const mean = a => a.reduce((s, v)=> s + v, 0)/a.length, rmse = a => Math.sqrt(mean(a.map(v=> v*v)));
const wilson = (k, n)=>{ const p = k/n, z = 1.96, d = 1 + z*z/n, c = (p + z*z/(2*n))/d, h = z*Math.sqrt(p*(1 - p)/n + z*z/(4*n*n))/d; return `${(100*p).toFixed(1)} % [${(100*(c - h)).toFixed(1)}, ${(100*(c + h)).toFixed(1)}]`; };
function binom2(k, n){ if (!n) return 1; let p = 0, c = 1; for (let i = 0; i <= Math.min(k, n - k); i++){ p += c; c = c*(n - i)/(i + 1); } return Math.min(1, 2*p/2**n); }
console.log(`# Synthetic series: ${SB.length} × 30 chromatograms, ${TB} against ${TA}\n`);
console.log('## Bias and RMSE against the truth (the free fit\'s area; the value reported: the area where detected, else 0)\n');
console.log('| gas | case | truth | n | free: bias A, B | Δbias B − A [95 % CI] | RMSE A, B | ΔRMSE [95 % CI] | reported: bias A, B | ΔRMSE reported [95 % CI] |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
const groups = [];
for (const g of Object.keys(GAS)) for (const kind of ['blank', 'small', 'large', 'shoulder']) for (const L of [...new Set(rows.filter(x=> x.c.kind === kind).map(x=> x.c[g]))].sort((p, q)=> p - q)) groups.push([g, kind, L]);
for (const [g, kind, L] of groups){
  const X = rows.filter(x=> x.c.kind === kind && x.c[g] === L && x.a.gases[g] && x.b.gases[g]).map(x=> ({ fa: x.a.gases[g].free - L, fb: x.b.gases[g].free - L, ra: x.a.gases[g].area - L, rb: x.b.gases[g].area - L }));
  if (!X.length) continue;
  const dB = s => mean(s.map(x=> x.fb - x.fa)), dR = (s, a, b)=> rmse(s.map(x=> x[b])) - rmse(s.map(x=> x[a]));
  console.log(`| ${GAS[g]} | ${kind} | ${L} | ${X.length} | ${e(mean(X.map(x=> x.fa)))}, ${e(mean(X.map(x=> x.fb)))} | ${g2(dB(X))} ${ci(X, dB)} | ${e(rmse(X.map(x=> x.fa)))}, ${e(rmse(X.map(x=> x.fb)))} | ${g2(dR(X, 'fa', 'fb'))} ${ci(X, s=> dR(s, 'fa', 'fb'))} | ${e(mean(X.map(x=> x.ra)))}, ${e(mean(X.map(x=> x.rb)))} | ${g2(dR(X, 'ra', 'rb'))} ${ci(X, s=> dR(s, 'ra', 'rb'))} |`);
}
console.log('\n## Detection: false detections on blanks, power at low levels (McNemar on the discordant pairs)\n');
console.log('| gas | truth | n | detected A [95 % CI] | detected B [95 % CI] | A only, B only (p) |');
console.log('|---|---:|---:|---:|---:|---:|');
for (const g of Object.keys(GAS)) for (const L of [0, 5, 10, 15, 20, 30]){
  const X = rows.filter(x=> (L ? x.c.kind === 'small' : x.c.kind === 'blank') && x.c[g] === L && x.a.gases[g] && x.b.gases[g]);
  const ka = X.filter(x=> x.a.gases[g].det).length, kb = X.filter(x=> x.b.gases[g].det).length, ao = X.filter(x=> x.a.gases[g].det && !x.b.gases[g].det).length, bo = X.filter(x=> !x.a.gases[g].det && x.b.gases[g].det).length;
  console.log(`| ${GAS[g]} | ${L} | ${X.length} | ${wilson(ka, X.length)} | ${wilson(kb, X.length)} | ${ao}, ${bo} (${e(binom2(Math.min(ao, bo), ao + bo), 3)}) |`);
}
console.log('\n## The free fits: |Δarea| / sd, different minima, convergence\n');
for (const g of Object.keys(GAS)){
  const X = rows.filter(x=> x.fa.gases[g] && x.fa.gases[g].sd > 0), z = X.map(x=> Math.abs(x.fb.gases[g].area - x.fa.gases[g].area)/x.fa.gases[g].sd);
  const far = X.filter((_, i)=> z[i] >= 1), closer = far.filter(x=> Math.abs(x.fb.gases[g].area - x.c[g]) < Math.abs(x.fa.gases[g].area - x.c[g])).length;
  const lower = far.filter(x=> x.fb.windows[0].cost < x.fa.windows[0].cost).length;
  console.log(`- ${GAS[g]}: |Δarea| / sd median ${e(quant(z, 0.5), 5)}, 99th percentile ${e(quant(z, 0.99), 3)}, max ${e(Math.max(...z))}; ≥ 1 sd in ${far.length} of ${X.length} (B closer to the truth in ${closer}, B's cost lower in ${lower})`);
}
const W = rows.map(x=> [x.fa.windows[0], x.fb.windows[0]]);
console.log(`- not converged A, B: ${W.filter(([a])=> !a.ok).length}, ${W.filter(([, b])=> !b.ok).length}; restarted ${W.filter(([a])=> a.restarted).length}, ${W.filter(([, b])=> b.restarted).length}; χ²ᵣ median ${e(quant(W.map(([a])=> a.chi2r), 0.5), 4)}, ${e(quant(W.map(([, b])=> b.chi2r), 0.5), 4)}; evaluations ${W.reduce((s, [a])=> s + a.nfevTotal, 0)}, ${W.reduce((s, [, b])=> s + b.nfevTotal, 0)}`);
const T = rows.map(x=> [x.a.gases.h2.T, x.b.gases.h2.T]).filter(([a])=> Number.isFinite(a));
console.log(`- T (H₂), the series' pooled threshold: median ${e(quant(T.map(v=> v[0]), 0.5))} (A), ${e(quant(T.map(v=> v[1]), 0.5))} (B); largest |ΔT| ${e(Math.max(...T.map(([a, b])=> Math.abs(b - a))), 3)}`);
console.log(`- CPU, the runs' own (contended, not a speed measure): ${e(SA.reduce((s, x)=> s + x.ms.reduce((p, v)=> p + v, 0), 0)/1000, 0)} s, ${e(SB.reduce((s, x)=> s + x.ms.reduce((p, v)=> p + v, 0), 0)/1000, 0)} s`);

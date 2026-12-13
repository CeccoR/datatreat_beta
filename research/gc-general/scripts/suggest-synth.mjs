/* The auto-suggestion on synthetic setups of known truth (no user data): 5 peaks, 2 of them
   system peaks (a steady area) and 3 gases (a product rising like H2, and two air gases), at
   other places and widths, on a drifting baseline with coloured noise and valve-switch
   disturbances; a GC table with the 3 gases' columns (2 % error, 0 below the software's
   threshold) and 3 decoys (all zeros, noise, a slow drift). Scenarios: basic; the two air gases
   moving together (O2 and N2 from one leak); a gas 1.5 σ from a system peak; the product absent
   from 40 % of the injections; wide peaks; one file only (else two of 40 injections).
     node suggest-synth.mjs [setups per scenario]                    prints the success rates */
import { peakShape, physical } from '../../../gc-tcd.js';
import { rng } from '../../gc-negpeaks/scripts/lib.mjs';
import { detectPeaks, align, areasOf, spearman, assignPooled } from './suggest.mjs';

const DT = 0.2, N = 4501, TT = Array.from({ length: N }, (_, i)=> +(i*DT).toFixed(1));
const SCEN = ['basic', 'coVary', 'overlap', 'absent', 'wide', 'single'];

function setup(seed, sc){
  const r = rng(seed), wide = sc === 'wide';
  // five places, apart by 8 widths at least (the overlapping pair excepted)
  const sig = ()=> wide ? 2 + 4*r.u() : 0.3 + 1.2*r.u();
  const pk = [];
  while (pk.length < 5){
    const t = 60 + 780*r.u(), s = sig();
    if (pk.every(p=> Math.abs(p.t - t) > 8*Math.max(p.s, s) + 10)) pk.push({ t, s });
  }
  pk.sort((a, b)=> a.t - b.t);
  // which are gases: three of the five at random; the others system
  const idx = [0, 1, 2, 3, 4].sort(()=> r.u() - 0.5), gases = idx.slice(0, 3).sort((a, b)=> a - b);
  pk.forEach((p, i)=>{ p.gas = gases.indexOf(i); p.q = [Math.log(p.s), 0.3*r.n(), 0.2*r.u(), Math.log(0.5 + r.u()), Math.log(2 + 4*r.u()), 0.08*r.u()]; p.k = Math.exp(Math.log(5000) + Math.log(10)*r.u()); });
  if (sc === 'overlap'){ const g = pk.find(p=> p.gas >= 0), sy = pk.find(p=> p.gas < 0); g.t = sy.t + 1.5*Math.max(g.s, sy.s)*(r.u() < 0.5 ? -1 : 1); g.s = sy.s; g.q[0] = Math.log(g.s); }
  return { pk, order: pk.filter(p=> p.gas >= 0).map(p=> p.gas) };
}
// One file of n injections: the gases' %mol, the chromatograms, the table's columns.
function file(su, seed, sc, n){
  const r = rng(seed), conc = [[], [], []];
  let air = 0.05 + 0.1*r.u(), air2 = 0.05 + 0.1*r.u();
  for (let j = 0; j < n; j++){
    conc[0].push(j < 4 || (sc === 'absent' && r.u() < 0.4) ? 0 : 0.002 + 0.3*Math.min(1, (j - 4)/15)*(1 + 0.05*r.n()));
    air = Math.abs(air*(1 + 0.25*r.n())); air2 = Math.abs(air2*(1 + 0.25*r.n()));
    conc[1].push(air); conc[2].push(sc === 'coVary' ? 3.7*air*(1 + 0.05*r.n()) : air2);
  }
  const chroms = Array.from({ length: n }, (_, j)=>{
    const waves = [0, 1].map(()=> ({ a: 5 + 10*r.u(), P: 400 + 800*r.u(), ph: 6.3*r.u() }));
    const y = TT.map(t=> -4500 + waves.reduce((s, w)=> s + w.a*Math.sin(6.283*t/w.P + w.ph), 0));
    let e = 0; for (let i = 0; i < N; i++){ e = 0.8*e + 0.6*r.n(); y[i] += 3*e; }
    for (const p of su.pk){
      const A = p.gas >= 0 ? p.k*conc[p.gas][j] : 300 + 2000*(p.s)*(1 + 0.03*r.n());
      const c = peakShape(TT, physical([A, p.t + 0.1*r.n(), ...p.q]));
      for (let i = 0; i < N; i++) y[i] += c[i];
    }
    // a valve switch: a sharp up-down pair
    const tv = 20 + 10*r.u(), iv = Math.round(tv/DT); for (let q = -3; q <= 3; q++) y[iv + q] += 200*Math.sign(q)*Math.exp(-Math.abs(q));
    return y;
  });
  const cols = {};
  su.order.forEach(g=>{ cols[`G${g}`] = conc[g].map(c=> c*su.pk.find(p=> p.gas === g).k < 30 ? 0 : c*(1 + 0.02*r.n())); });
  cols.Z = Array(n).fill(0); cols.R = Array.from({ length: n }, ()=> r.u()); cols.D = Array.from({ length: n }, (_, j)=> j/n + 0.3*r.u());
  return { chroms, cols };
}

function run(seed, sc){
  const su = setup(seed, sc), nFiles = sc === 'single' ? 1 : 2, files = [];
  for (let f = 0; f < nFiles; f++) files.push(file(su, seed*7 + f, sc, 40));
  const per = files.map(F=>{
    const det = F.chroms.map(y=> detectPeaks(TT, y));
    const cl = align(det.map(d=> d.peaks));
    return { cl, areas: cl.map(c=> areasOf(c, det, TT)), cols: F.cols };
  });
  // the files' peaks matched by retention (within 2 s or 2 widths), as suggest-real.mjs does
  const peaks = [];
  per.forEach((F, fi)=> F.cl.forEach((c, ci)=>{ const g = peaks.find(p=> p.sign === c.sign && Math.abs(p.t - c.t) <= 2 && !(fi in p.at)); if (g) g.at[fi] = ci; else peaks.push({ t: c.t, sign: c.sign, at: { [fi]: ci } }); }));
  const cols = Object.keys(per[0].cols);
  const rho = per.map((F, fi)=> peaks.map(p=> cols.map(c=> p.at[fi] == null ? NaN : spearman(F.areas[p.at[fi]], F.cols[c]))));
  const a = assignPooled(rho, per.map(()=> 40));
  // scoring: each true peak matched to the nearest found one (within max(1 s, its width))
  const near = p => peaks.map((q, i)=> [Math.abs(q.t - p.t), i]).filter(([d])=> d <= Math.max(1, 2*p.s)).sort((x, y)=> x[0] - y[0])[0];
  let gasOk = 0, sysOk = 0, found = 0;
  for (const p of su.pk){
    const m = near(p);
    if (!m) continue;
    found++;
    const got = a[m[1]].gas >= 0 ? cols[a[m[1]].gas] : null;
    if (p.gas >= 0 && got === `G${p.gas}`) gasOk++;
    if (p.gas < 0 && got === null) sysOk++;
  }
  const falseGas = a.filter((x, i)=> x.gas >= 0 && !su.pk.some(p=> p.gas >= 0 && cols[x.gas] === `G${p.gas}` && Math.abs(peaks[i].t - p.t) <= Math.max(1, 2*p.s))).length;
  return { found, gasOk, sysOk, falseGas };
}

const M = +(process.argv[2] || 30);
console.log('| scenario | setups | peaks found (of 5) | gases right (of 3) | system peaks right (of 2) | all 5 right | a decoy or wrong column assigned |');
console.log('|---|---:|---:|---:|---:|---:|---:|');
SCEN.forEach((sc, si)=>{
  const R = Array.from({ length: M }, (_, k)=> run(1000*(si + 1) + k, sc));
  const m = f => (R.reduce((s, x)=> s + f(x), 0)/M).toFixed(2);
  console.log(`| ${sc} | ${M} | ${m(x=> x.found)} | ${m(x=> x.gasOk)} | ${m(x=> x.sysOk)} | ${(100*R.filter(x=> x.gasOk === 3 && x.sysOk === 2).length/M).toFixed(0)} % | ${(100*R.filter(x=> x.falseGas > 0).length/M).toFixed(0)} % |`);
});

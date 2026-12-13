/* Two engines' integrations of the user's files (run.mjs's OUT/TAG.bin) compared against the
   criteria set in ../README.md before any result was seen (C1–C5, C7), with a third, the
   rounding null, measured the same way beside the second:
     node compare.mjs DATA OUT A B [NULL]      (A: the app's engine's tag; B, NULL: variants')
   C1 the free fits' areas against their sd; the cases ≥ 1 sd, with which run reached the lower
   cost; C2 the decisions; C3 the noise areas (KS, quantiles against their bootstrap sd, T and U
   against theirs); C4 k, the calibration lines and the Production Rate (downstream as
   gc-negpeaks computes it, the standards aligned to their table with A's areas); C5 convergence,
   restarts, χ²ᵣ, evaluations; C7 the refits. Prints aggregates, counts and file and injection
   names only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { decodeText } from '../../../textdata.js';
import { readGc } from '../../../gc-model.js';
import { decideSeries } from '../../../gc-tcd.js';
import { alignStandards, kOfRuns, calLines, runEffects } from '../../gc-negpeaks/scripts/downstream.mjs';
import { quant, med, fin, rng } from '../../gc-negpeaks/scripts/lib.mjs';

const [DATA, OUT, TA, TB, TN] = process.argv.slice(2);
if (!TB){ console.error('node compare.mjs DATA OUT A B [NULL]'); process.exit(1); }
const load = tag => v8.deserialize(fs.readFileSync(path.join(OUT, `${tag}.bin`)));
const A = load(TA).map(f=> ({ ...f, std: /^CALS/i.test(f.name) })), RUNS = { [TB]: load(TB), ...(TN ? { [TN]: load(TN) } : {}) }, OTHERS = Object.keys(RUNS);
const GAS = ['h2', 'o2'], G = { h2: 'H₂', o2: 'O₂' };
const e = (v, d = 2)=> !fin(v) ? '—' : v === 0 ? '0' : Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5 ? v.toExponential(1) : v.toFixed(d);
const pc = (a, b)=> `${a} (${(100*a/b).toFixed(1)} %)`;
const R = rng(20261212);
const resample = a => Array.from(a, ()=> a[Math.floor(R.u()*a.length)]);
const bootSd = (a, f, n = 300)=>{ const v = Array.from({ length: n }, ()=> f(resample(a))), m = v.reduce((s, x)=> s + x, 0)/n; return Math.sqrt(v.reduce((s, x)=> s + (x - m)**2, 0)/(n - 1)); };
// two-sample Kolmogorov–Smirnov: D and its asymptotic p (Stephens' correction)
function ks(a, b){
  const x = a.filter(fin).sort((p, q)=> p - q), y = b.filter(fin).sort((p, q)=> p - q), n = x.length, m = y.length;
  let i = 0, j = 0, D = 0;
  while (i < n && j < m){ const v = Math.min(x[i], y[j]); while (i < n && x[i] <= v) i++; while (j < m && y[j] <= v) j++; D = Math.max(D, Math.abs(i/n - j/m)); }
  const ne = n*m/(n + m), l = (Math.sqrt(ne) + 0.12 + 0.11/Math.sqrt(ne))*D;
  let p = 0;
  for (let k = 1; k <= 100; k++) p += 2*(k % 2 ? 1 : -1)*Math.exp(-2*k*k*l*l);
  return { D, p: D === 0 ? 1 : Math.min(1, Math.max(0, p)) };
}
// exact two-sided binomial p of k or fewer of n at ½ (sign test, McNemar on the discordant pairs)
function binom2(k, n){
  if (!n) return 1;
  const lo = Math.min(k, n - k);
  let p = 0, c = 1;
  for (let i = 0; i <= lo; i++){ p += c; c = c*(n - i)/(i + 1); }
  return Math.min(1, 2*p/2**n);
}
// the verdict's threshold (gc-tcd.js verdict): T the k-th largest of N, k = max(1, ⌊(N + 1)/20⌋), ≥ 0; s their RMS
const verdictT = a =>{ const s = a.filter(fin).sort((p, q)=> q - p); return s.length ? Math.max(0, s[Math.max(1, Math.floor((s.length + 1)/20)) - 1]) : NaN; };
const rmsOf = a =>{ const s = a.filter(fin); return Math.sqrt(s.reduce((q, v)=> q + v*v, 0)/s.length); };

// every chromatogram's free fit of both runs, paired, with its file and injection
const files = A.map(f=> f.name);
const pairs = tag => A.flatMap((f, fi)=> f.results.map((a, j)=> ({ fi, file: f.name, std: f.std, j, a, b: RUNS[tag][fi].results[j] })));
const win = r => r && r.windows && r.windows[0];
const decided = Object.fromEntries([[TA, A], ...OTHERS.map(t=> [t, RUNS[t]])].map(([t, F])=> [t, F.map(f=> decideSeries(f.results))]));

console.log(`# ${TB} against ${TA}${TN ? ` (the rounding null: ${TN})` : ''}: ${A.reduce((s, f)=> s + f.results.length, 0)} chromatograms in ${files.length} files\n`);

/* C1: the free fit's areas */
console.log('## C1: the free fits\' areas, |Δarea| / the fit\'s sd\n');
console.log('| run | gas | n | median | 99th percentile | max | ≥ 0.1 | ≥ 1 | \\|Δ\\| / \\|area\\|: 99th percentile, max | the sd itself, \\|Δsd\\| / sd: median, 99th percentile |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
const far = {};
const SETS = { all: ()=> true, runs: p => !p.std, standards: p => p.std };
for (const t of OTHERS) for (const g of GAS) for (const [set, inSet] of Object.entries(SETS)){
  const P = pairs(t).filter(p=> inSet(p) && p.a.gases[g] && p.b.gases[g] && fin(p.a.gases[g].area) && fin(p.b.gases[g].area) && p.a.gases[g].sd > 0);
  const z = P.map(p=> Math.abs(p.b.gases[g].area - p.a.gases[g].area)/p.a.gases[g].sd), rel = P.map(p=> Math.abs(p.b.gases[g].area - p.a.gases[g].area)/Math.max(1, Math.abs(p.a.gases[g].area)));
  const ds = P.map(p=> Math.abs(p.b.gases[g].sd - p.a.gases[g].sd)/p.a.gases[g].sd);
  console.log(`| ${t} | ${G[g]}, ${set} | ${P.length} | ${e(med(z), 4)} | ${e(quant(z, 0.99), 4)} | ${e(Math.max(...z))} | ${z.filter(v=> v >= 0.1).length} | ${z.filter(v=> v >= 1).length} | ${e(quant(rel, 0.99))}, ${e(Math.max(...rel))} | ${e(med(ds))}, ${e(quant(ds, 0.99))} |`);
  if (set === 'all') (far[t] ||= []).push(...P.map((p, i)=> ({ ...p, g, z: z[i] })).filter(p=> p.z >= 1));
}
for (const t of OTHERS){
  console.log(`\n### ${t}: the areas moved by 1 sd or more (different minima)\n`);
  if (!far[t].length){ console.log('none'); continue; }
  console.log('| file | injection | gas | \\|Δ\\| / sd | Δ / area | χ²ᵣ A → B | cost B − A | the same points (spikes, exclusions) | restarted A, B (won) | evaluations A → B | lower cost |');
  console.log('|---|---:|---|---:|---:|---:|---:|---|---|---:|---|');
  for (const p of far[t]){
    const a = win(p.a), b = win(p.b), same = JSON.stringify([a.spikes, a.excluded]) === JSON.stringify([b.spikes, b.excluded]);
    const da = p.b.gases[p.g].area - p.a.gases[p.g].area, rel = da/Math.max(1, Math.abs(p.a.gases[p.g].area));
    console.log(`| ${p.file.slice(0, 40)} | ${p.j + 1} | ${G[p.g]} | ${e(p.z, 1)} | ${(100*rel).toFixed(1)} % | ${e(a.chi2r, 3)} → ${e(b.chi2r, 3)} | ${e(b.cost - a.cost, 3)} | ${same ? 'yes' : 'no'} | ${a.restarted ? 'yes' : 'no'}${a.restartWon ? ' (won)' : ''}, ${b.restarted ? 'yes' : 'no'}${b.restartWon ? ' (won)' : ''} | ${a.nfevTotal} → ${b.nfevTotal} | ${!same ? 'not comparable' : b.cost < a.cost ? 'B' : b.cost > a.cost ? 'A' : 'equal'} |`);
  }
}

/* C2: the decisions */
const state = x => !x || !fin(x.free) ? '—' : x.sus ? 'suspicious' : x.det ? 'detected' : 'not detected';
console.log('\n## C2: the decisions\n');
console.log('| run | gas | detected (A) | changed | of them borderline (\\|A − T\\| ≤ \\|ΔA\\| + \\|ΔT\\|) | changes |');
console.log('|---|---|---:|---:|---:|---|');
for (const t of OTHERS) for (const g of GAS){
  let n = 0, det = 0;
  const ch = [];
  A.forEach((f, fi)=> f.results.forEach((_, j)=>{
    const x = decided[TA][fi][j].gases[g], y = decided[t][fi][j].gases[g];
    if (!x || !fin(x.free)) return;
    n++; det += x.det;
    if (state(x) !== state(y)){
      const border = Math.abs(x.free - x.T) <= Math.abs(y.free - x.free) + Math.abs(y.T - x.T);
      ch.push({ file: f.name, j, from: state(x), to: state(y), border, gap: (x.free - x.T)/Math.max(x.T, 1e-9) });
    }
  }));
  console.log(`| ${t} | ${G[g]} | ${det} of ${n} | ${ch.length} | ${ch.filter(c=> c.border).length} | ${ch.map(c=> `${c.file.slice(0, 22)} #${c.j + 1}: ${c.from} → ${c.to} (A − T = ${(100*c.gap).toFixed(0)} % of T)`).join('; ') || '—'} |`);
}

/* C3: the noise areas */
console.log('\n## C3: the noise areas, by file and gas\n');
console.log('Quantiles 5, 25, 50, 75, 95, 99 %: the largest |Δq| over the six, against that quantile\'s bootstrap sd (A\'s noise areas resampled). T and U as decideSeries takes them (a run file: its pooled threshold; a file of standards: each standard\'s own, the largest |ΔT| / sd over them).\n');
console.log('| run | file | gas | noise areas | changed (> 1e-6 s) | max \\|Δ\\| / s | KS D, p | max \\|Δq\\| / sd(q) | \\|ΔT\\| / sd(T) | \\|ΔU\\| / sd(U) | \\|ΔT\\| / T (thresholds moved > 1 %) |');
console.log('|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
const ksP = {};
for (const t of OTHERS) A.forEach((f, fi)=> GAS.forEach(g=>{
  const own = r => !!r.own, noiseOf = r => (r.gases[g] && r.gases[g].noise) || [];
  const groups = f.std ? f.results.map((r, j)=> [j]) : [f.results.map((_, j)=> j).filter(j=> !own(f.results[j]))];
  const na = f.results.flatMap(noiseOf), nb = RUNS[t][fi].results.flatMap(noiseOf);
  if (!na.length) return;
  const s = rmsOf(na), d = na.map((v, i)=> Math.abs(nb[i] - v));
  const k = ks(na, nb);
  (ksP[t] ||= []).push(k.p);
  const qs = [0.05, 0.25, 0.5, 0.75, 0.95, 0.99];
  const dq = Math.max(...qs.map(p=> Math.abs(quant(nb, p) - quant(na, p))/bootSd(na, a=> quant(a, p))));
  let dT = 0, dU = 0, dTrel = 0, nT = 0;
  for (const grp of groups){
    const xa = grp.flatMap(j=> noiseOf(f.results[j])), xb = grp.flatMap(j=> noiseOf(RUNS[t][fi].results[j]));
    if (xa.length < 2) continue;
    const U = a => verdictT(a) + 1.645*rmsOf(a), rT = Math.abs(verdictT(xb) - verdictT(xa))/verdictT(xa);
    dT = Math.max(dT, Math.abs(verdictT(xb) - verdictT(xa))/bootSd(xa, verdictT));
    dU = Math.max(dU, Math.abs(U(xb) - U(xa))/bootSd(xa, U));
    dTrel = Math.max(dTrel, rT); nT += rT > 0.01;
  }
  console.log(`| ${t} | ${f.name.slice(0, 32)} | ${G[g]} | ${na.length} | ${pc(d.filter(v=> v > 1e-6*s).length, na.length)} | ${e(Math.max(...d)/s)} | ${e(k.D, 4)}, ${e(k.p, 3)} | ${e(dq)} | ${e(dT)} | ${e(dU)} | ${e(dTrel, 3)} (${nT}) |`);
}));
for (const t of OTHERS) console.log(`\n${t}: KS p < 0.05 in ${ksP[t].filter(p=> p < 0.05).length} of ${ksP[t].length} (file, gas) pairs; smallest p ${e(Math.min(...ksP[t]), 3)}`);

/* C4: k, the lines, the Production Rate */
const txt = f => decodeText(new Uint8Array(fs.readFileSync(path.join(DATA, f))));
const tableOf = name =>{
  const f = fs.readdirSync(DATA).find(x=> x === `${name}.csv` || x === `${name} (1).csv`);
  if (!f) return null;
  const t = readGc(txt(f), true);
  return t.error ? null : { injDates: t.injDates.map(Number), h2: t.gas.h2 ? Array.from(t.gas.h2) : null, o2: t.gas.o2 ? Array.from(t.gas.o2) : null, names: t.names };
};
const T = files.map(tableOf);
const areasOf = (tag, fi, g)=> decided[tag][fi].map(r=> r.gases[g] ? r.gases[g].area : NaN);
const fl = A.map((f, fi)=> ({ name: f.name, cal: f.std, table: T[fi], n: f.results.length }));
const kH = kOfRuns(fl, fi=> decided[TA][fi].map(r=> ({ H2: r.gases.h2 ? r.gases.h2.free : NaN })));
// a line's slope and intercept with their standard errors (ordinary least squares; through 0 when zero)
function lineSe(pts, zero){
  const P = pts.filter(p=> fin(p.conc) && fin(p.area)), n = P.length;
  if (zero){ const sxx = P.reduce((s, p)=> s + p.conc*p.conc, 0), b = P.reduce((s, p)=> s + p.conc*p.area, 0)/sxx, ss = P.reduce((s, p)=> s + (p.area - b*p.conc)**2, 0); return { b, a: 0, sb: Math.sqrt(ss/(n - 1)/sxx), sa: NaN }; }
  const mx = P.reduce((s, p)=> s + p.conc, 0)/n, my = P.reduce((s, p)=> s + p.area, 0)/n, sxx = P.reduce((s, p)=> s + (p.conc - mx)**2, 0);
  const b = P.reduce((s, p)=> s + (p.conc - mx)*(p.area - my), 0)/sxx, a = my - b*mx, s2 = P.reduce((s, p)=> s + (p.area - a - b*p.conc)**2, 0)/(n - 2);
  return { b, a, sb: Math.sqrt(s2/sxx), sa: Math.sqrt(s2*(1/n + mx*mx/sxx)) };
}
console.log('\n## C4: the calibration lines, k and the Production Rate\n');
const lines = {};
console.log('| run | calibration | line | Δslope / SE | Δintercept / SE |');
console.log('|---|---|---|---:|---:|');
fl.forEach((f, fi)=>{
  if (!f.cal || !f.table) return;
  // (a standard with no area, past the data's end, aligned as an empty one: it takes no line)
  const std = alignStandards(f.table, decided[TA][fi].map(r=> ({ H2: fin(r.gases.h2.free) ? r.gases.h2.free : 0, O2: fin(r.gases.o2.free) ? r.gases.o2.free : 0 })), kH);
  for (const tag of [TA, ...OTHERS]) (lines[tag] ||= {})[f.name] = calLines(std, (i, g)=> areasOf(tag, fi, g.toLowerCase())[i]);
  const pts = (tag, g, withBlanks)=> std.filter(x=> x.gas === g).map(x=> ({ conc: x.conc, area: areasOf(tag, fi, g.toLowerCase())[x.i] }))
    .concat(withBlanks ? std.filter(x=> x.gas === 'O2').map(x=> ({ conc: 0, area: areasOf(tag, fi, 'h2')[x.i] })) : []);
  for (const t of OTHERS) for (const [name, g, zero, blanks] of [['O₂', 'O2', false, false], ['H₂ through 0', 'H2', true, false], ['H₂ with the O₂ standards as blanks', 'H2', false, true]]){
    const a = lineSe(pts(TA, g, blanks), zero), b = lineSe(pts(t, g, blanks), zero);
    console.log(`| ${t} | ${f.name} | ${name} | ${e(Math.abs(b.b - a.b)/a.sb, 4)} | ${zero ? '—' : e(Math.abs(b.a - a.a)/a.sa, 4)} |`);
  }
});
/* k and the rates: their sd from the injections' scatter, each area drawn again with its own
   uncertainty (the larger of its fit's sd and its series' noise-area RMS), 100 times */
const runsK = fl.map((f, fi)=> [f, fi]).filter(([f])=> !f.cal && f.table && f.table.injDates.length === f.n);
const calName = fl.find(f=> f.cal && lines[TA] && lines[TA][f.name]);
const effects = (f, X, tag)=> runEffects(f, { H2: X.h2, O2: X.o2 }, calName ? lines[tag][calName.name] : null);
const KEYS = [['k', 'H2'], ['k', 'O2'], ['rate', 'H2'], ['rate', 'O2'], ['rateCal', 'H2'], ['rateCal', 'O2'], ['prodCal', 'H2'], ['prodCal', 'O2']];
const worst = Object.fromEntries(OTHERS.map(t=> [t, KEYS.map(()=> 0)]));
for (const [f, fi] of runsK){
  const X = tag => Object.fromEntries(GAS.map(g=> [g, areasOf(tag, fi, g)]));
  const sdOf = g => decided[TA][fi].map(r=> Math.max(r.gases[g] && fin(r.gases[g].sd) ? r.gases[g].sd : 0, rmsOf(A[fi].results.flatMap(q=> (q.gases[g] && q.gases[g].noise) || []))));
  const base = effects(f, X(TA), TA), sds = { h2: sdOf('h2'), o2: sdOf('o2') };
  const draws = Array.from({ length: 100 }, ()=> effects(f, Object.fromEntries(GAS.map(g=> [g, X(TA)[g].map((v, i)=> v + sds[g][i]*R.n())])), TA));
  KEYS.forEach(([k, g], q)=>{
    const v = draws.map(d=> d[k][g]).filter(fin);
    if (v.length < 10 || !fin(base[k][g])) return;
    const m = v.reduce((s, x)=> s + x, 0)/v.length, sd = Math.sqrt(v.reduce((s, x)=> s + (x - m)**2, 0)/(v.length - 1));
    for (const t of OTHERS){ const o = effects(f, X(t), t); worst[t][q] = Math.max(worst[t][q], Math.abs(o[k][g] - base[k][g])/sd); }
  });
}
console.log(`\nk and the Production Rate over ${runsK.length} run files (rates over 0–24 h by k and by ${calName ? calName.name : 'no'} calibration's lines, production by the lines): the largest |Δ| / sd\n`);
console.log(`| run | ${KEYS.map(([k, g])=> `${k} ${G[g.toLowerCase()]}`).join(' | ')} |\n|---|${KEYS.map(()=> '---:').join('|')}|`);
for (const t of OTHERS) console.log(`| ${t} | ${worst[t].map(v=> e(v, 4)).join(' | ')} |`);

/* C5: convergence, restarts, χ²ᵣ, evaluations; C7: the refits */
console.log('\n## C5: the free fits\' convergence, restarts, χ²ᵣ and evaluations\n');
console.log('| run | not converged A, B (McNemar p) | restarted A, B (p) | restart won A, B | χ²ᵣ higher / lower in B (sign p) | χ²ᵣ median change | χ²ᵣ > 4 A, B | evaluations B / A (median, total) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const t of OTHERS){
  const P = pairs(t).filter(p=> win(p.a) && win(p.a).p && win(p.b) && win(p.b).p);
  const mc = f =>{ const ab = P.filter(p=> f(win(p.a)) && !f(win(p.b))).length, ba = P.filter(p=> !f(win(p.a)) && f(win(p.b))).length; return `${P.filter(p=> f(win(p.a))).length}, ${P.filter(p=> f(win(p.b))).length} (${e(binom2(Math.min(ab, ba), ab + ba), 3)})`; };
  const up = P.filter(p=> win(p.b).chi2r > win(p.a).chi2r*(1 + 1e-9)).length, dn = P.filter(p=> win(p.b).chi2r < win(p.a).chi2r*(1 - 1e-9)).length;
  const ev = P.map(p=> win(p.b).nfevTotal/win(p.a).nfevTotal), tot = P.reduce((s, p)=> s + win(p.b).nfevTotal, 0)/P.reduce((s, p)=> s + win(p.a).nfevTotal, 0);
  console.log(`| ${t} | ${mc(w=> !w.ok)} | ${mc(w=> w.restarted)} | ${P.filter(p=> win(p.a).restartWon).length}, ${P.filter(p=> win(p.b).restartWon).length} | ${up} / ${dn} (${e(binom2(Math.min(up, dn), up + dn), 3)}) | ${e(100*med(P.map(p=> win(p.b).chi2r/win(p.a).chi2r - 1)), 4)} % | ${P.filter(p=> win(p.a).chi2r > 4).length}, ${P.filter(p=> win(p.b).chi2r > 4).length} | ${e(med(ev), 3)}, ${e(tot, 3)} |`);
}
console.log('\n## C7: the refits with gases held at 0\n');
console.log('| run | refits A, B | the same gases refitted | not converged A, B | other gas\'s area: \\|Δ\\| / sd, 99th percentile, max | ≥ 1 sd |');
console.log('|---|---:|---|---:|---:|---:|');
for (const t of OTHERS){
  const P = pairs(t);
  let na = 0, nb = 0, same = 0, all = 0, oka = 0, okb = 0;
  const z = [];
  for (const p of P){
    const ha = (p.a.held && p.a.held[0]) || {}, hb = (p.b.held && p.b.held[0]) || {};
    na += Object.keys(ha).length; nb += Object.keys(hb).length; all++;
    same += JSON.stringify(Object.keys(ha).sort()) === JSON.stringify(Object.keys(hb).sort());
    for (const k of Object.keys(ha)){
      oka += !ha[k].ok;
      if (!hb[k]) continue;
      okb += !hb[k].ok;
      ha[k].peaks.forEach((pk, i)=>{ if (pk.gas && !ha[k].held.includes(pk.gas) && pk.sd > 0) z.push(Math.abs(hb[k].peaks[i].area - pk.area)/pk.sd); });
    }
  }
  console.log(`| ${t} | ${na}, ${nb} | ${same} of ${all} chromatograms | ${oka}, ${okb} | ${e(quant(z, 0.99), 4)}, ${e(Math.max(...z))} | ${z.filter(v=> v >= 1).length} of ${z.length} |`);
}

/* T and U against a high-precision reference: the reference engine's integration with m times the
   noise fits (run.mjs --fitsx=m: each chromatogram's pieces drawn in the same order, so its first
   K are the plan's own, then m − 1 more sets of K), and the candidates' integrations (the plan's
   K, or ×m too):
     node hp.mjs OUT HP m TAG[:HPTAG]...
   By file and gas (a run file's pooled T and U, each standard's own; decideSeries's estimator):
   - the reference T*, U*: from the sets 1 … m − 1 pooled (independent of the plan's own pieces,
     set 0), the same estimator (the k-th largest, k = ⌊(N + 1)/20⌋) on (m − 1)·N areas;
   - the reference's own scatter: each set i's T over the T* of the others (leave one out);
   - each run's error: its T (and U) over T*, its log; the RMS and the mean over the files and gases
     (the run files; the standards apart), against the reference's own run (set 0);
   - each run's decisions against those at T* of all m sets (the best estimate): a gas detected
     where A > T, the free area A its own; the disagreements;
   - with a candidate's own ×m run (TAG:HPTAG): its T* over the reference's (the bias, pooled over
     all m sets), and its own scatter.
   And the fewer noise fits: each chromatogram's first round(f·K) of the reference's set 0 … with
   the order statistic and with the Harrell–Davis estimator of the 95th percentile, their errors.
   Prints aggregates only. */
import { load, fin, mean } from '../../gc-fragile/scripts/lib.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';

const [OUT, HP, M, ...TAGS] = process.argv.slice(2);
const m = Number(M);
if (!OUT || !HP || !(m >= 2)){ console.error('node hp.mjs OUT HP m TAG[:HPTAG]...'); process.exit(1); }
const GAS = ['h2', 'o2'], Z = 1.645;
const rms = a =>{ const s = a.filter(fin); return Math.sqrt(s.reduce((q, v)=> q + v*v, 0)/s.length); };
// decideSeries's estimator: T the k-th largest (k = ⌊(N + 1)/20⌋, at least the largest), never below 0; U = T + 1.645 × the RMS
const verdict = areas =>{
  const a = areas.filter(fin).sort((p, q)=> q - p), N = a.length;
  if (!N) return { T: NaN, U: NaN };
  const T = Math.max(0, a[Math.max(1, Math.floor((N + 1)/20)) - 1]);
  return { T, U: T + Z*rms(a) };
};
// ln Γ (Stirling's series after the recurrence to x ≥ 7) and the regularised incomplete beta I_x(a, b) (Numerical Recipes' continued fraction)
function lnGamma(x){
  let s = 0, v = x;
  while (v < 7){ s -= Math.log(v); v++; }
  const z = 1/(v*v);
  return s + (v - 0.5)*Math.log(v) - v + 0.5*Math.log(2*Math.PI) + (1/12 - z*(1/360 - z*(1/1260 - z/1680)))/v;
}
function betacf(a, b, x){
  let c = 1, d = 1 - (a + b)*x/(a + 1);
  d = 1/(Math.abs(d) < 1e-300 ? 1e-300 : d);
  let h = d;
  for (let k = 1; k <= 300; k++){
    const k2 = 2*k, a1 = k*(b - k)*x/((a + k2 - 1)*(a + k2)), a2 = -(a + k)*(a + b + k)*x/((a + k2)*(a + k2 + 1));
    d = 1 + a1*d; d = 1/(Math.abs(d) < 1e-300 ? 1e-300 : d); c = 1 + a1/c; c = Math.abs(c) < 1e-300 ? 1e-300 : c; h *= d*c;
    d = 1 + a2*d; d = 1/(Math.abs(d) < 1e-300 ? 1e-300 : d); c = 1 + a2/c; c = Math.abs(c) < 1e-300 ? 1e-300 : c;
    const del = d*c; h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return h;
}
function ibeta(x, a, b){
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a*Math.log(x) + b*Math.log(1 - x));
  return x < (a + 1)/(a + b + 2) ? bt*betacf(a, b, x)/a : 1 - bt*betacf(b, a, 1 - x)/b;
}
// the Harrell–Davis estimator of the p-quantile (0.95 here; U from it the same way), never below 0
const hd = (areas, p = 0.95)=>{
  const a = areas.filter(fin).sort((u, v)=> u - v), n = a.length;
  if (!n) return { T: NaN, U: NaN };
  const A = p*(n + 1), B = (1 - p)*(n + 1);
  let q = 0, prev = 0;
  for (let i = 1; i <= n; i++){ const c = ibeta(i/n, A, B); q += (c - prev)*a[i - 1]; prev = c; }
  const T = Math.max(0, q);
  return { T, U: T + Z*rms(a) };
};
const noiseOf = (r, g)=> (r && r.gases && r.gases[g] && r.gases[g].noise) || [];
// a result's free area of gas g (the free fit's: decideSeries's A)
const freeOf = (r, g)=>{ const x = r && (r.free || r).gases && (r.free || r).gases[g]; return x ? x.area : NaN; };
const hp = Object.fromEntries(load(OUT, HP).map(f=> [f.name, f]));
// a file's sets: for each set (a group of thresholds: the pooled one of a run file, or each standard's own) the
// chromatograms' areas of set i (i of m, each chromatogram's K = its list's length / m)
function setsOf(f, g, mm = m){
  const groups = f.std ? f.results.map((_, j)=> [j]) : [f.results.map((r, j)=> j).filter(j=> f.results[j] && !f.results[j].own)];
  return groups.map(js=> ({ js, set: i => js.flatMap(j=>{ const a = noiseOf(f.results[j], g), K = a.length/mm; return a.slice(i*K, (i + 1)*K); }) }));
}
const series = name => SERIES.findIndex(([, inS])=> inS(name));
const SER = SERIES.map(([n])=> n.split(' ')[0]);
// the reference by file, gas and group: T*, U* (sets 1 … m − 1), T** (all m, for the decisions), the sets' own T, U
const REF = [];
for (const f of Object.values(hp)) for (const g of GAS) setsOf(f, g).forEach(({ js, set }, q)=>{
  const sets = Array.from({ length: m }, (_, i)=> set(i));
  if (!sets[0].length) return;
  const star = verdict(sets.slice(1).flat()), all = verdict(sets.flat());
  const loo = sets.map((s, i)=>{ const o = verdict(sets.filter((_, u)=> u !== i).flat()), v = verdict(s); return { T: v.T/o.T, U: v.U/o.U }; });
  REF.push({ name: f.name, std: f.std, ser: series(f.name), g, q, js, star, all, loo, sets });
});
const lg = v => fin(v) && v > 0 ? Math.log(v) : NaN;
const stats = (rows, key)=>{ const v = rows.map(key).filter(fin); return v.length ? `${(100*rms(v)).toFixed(1)} %, ${(100*mean(v)).toFixed(1)} % (${v.length})` : '—'; };

console.log(`# T and U against the high-precision reference (${HP}: the noise fits ×${m})\n`);
console.log('(error: ln(T / T*), T* from the sets 1 … m − 1; RMS, mean (count) over the files and gases; run files pooled by series, standards each their own)\n');
console.log('| run | series | T: RMS, mean error | U: RMS, mean error | decisions ≠ those at T** (of) |\n|---|---|---:|---:|---:|');
// the reference's own sets (leave one out): its scatter at the plan's N
for (let s = 0; s < SERIES.length; s++){
  const R = REF.filter(x=> x.ser === s);
  if (!R.length) continue;
  console.log(`| the reference, its ${m} sets (leave one out) | ${SER[s]} | ${stats(R.flatMap(x=> x.loo), v=> lg(v.T))} | ${stats(R.flatMap(x=> x.loo), v=> lg(v.U))} | |`);
}
const decide = (f, x, T)=> x.js.reduce((n, j)=>{ const A = freeOf(f.results[j], x.g); return fin(A) && fin(T) && fin(x.all.T) ? n + ((A > T) !== (A > x.all.T)) : n; }, 0);
const count = (f, x)=> x.js.filter(j=> fin(freeOf(f.results[j], x.g))).length;
for (const spec of TAGS){
  const [tag, hpTag] = spec.split(':'), run = Object.fromEntries(load(OUT, tag).map(f=> [f.name, f]));
  const hv = hpTag ? Object.fromEntries(load(OUT, hpTag).map(f=> [f.name, f])) : null;
  for (let s = 0; s < SERIES.length; s++){
    const R = REF.filter(x=> x.ser === s && run[x.name]);
    if (!R.length) continue;
    const rows = R.map(x=>{ const f = run[x.name], v = verdict(setsOf(f, x.g, 1)[x.q].set(0)); return { T: lg(v.T/x.star.T), U: lg(v.U/x.star.U), d: decide(f, x, v.T), n: count(f, x) }; });
    console.log(`| ${tag} | ${SER[s]} | ${stats(rows, v=> v.T)} | ${stats(rows, v=> v.U)} | ${rows.reduce((q, v)=> q + v.d, 0)} (${rows.reduce((q, v)=> q + v.n, 0)}) |`);
    if (hv){
      const B = R.filter(x=> hv[x.name]).map(x=>{
        const S = setsOf(hv[x.name], x.g)[x.q], sets = Array.from({ length: m }, (_, i)=> S.set(i)), all = verdict(sets.flat());
        const loo = sets.map((st, i)=>{ const o = verdict(sets.filter((_, u)=> u !== i).flat()), v = verdict(st); return lg(v.T/o.T); });
        return { bT: lg(all.T/x.all.T), bU: lg(all.U/x.all.U), loo };
      });
      console.log(`| ${hpTag}: its ×${m} against the reference's: T** bias; its sets' scatter | ${SER[s]} | ${stats(B, v=> v.bT)}; ${stats(B.flatMap(v=> v.loo), v=> v)} | ${stats(B, v=> v.bU)} | |`);
    }
  }
}
// how much T's own sampling moves the decisions: each gas's margin |A − T**| in T's scatter at the plan's N (the sd of its
// m sets' T, this file and gas), and the gases decided otherwise by at least one set
console.log(`\n## How much T's sampling moves the decisions (the reference's ${m} sets)\n`);
console.log('| series | gases (with a threshold) | detected at T** | margin < 1 sd of T, < 2 sd | decided otherwise by a set | T\'s scatter: median sd / T** |\n|---|---:|---:|---:|---:|---:|');
for (let s = 0; s < SERIES.length; s++){
  const R = REF.filter(x=> x.ser === s);
  if (!R.length) continue;
  let n = 0, det = 0, m1 = 0, m2 = 0, flip = 0;
  const rel = [];
  for (const x of R){
    const f = hp[x.name], Ts = x.sets.map(st=> verdict(st).T), mu = mean(Ts), sd = Math.sqrt(Ts.reduce((q, v)=> q + (v - mu)**2, 0)/(m - 1));
    rel.push(sd/x.all.T);
    for (const j of x.js){
      const A = freeOf(f.results[j], x.g);
      if (!fin(A) || !fin(x.all.T)) continue;
      n++; det += A > x.all.T; m1 += Math.abs(A - x.all.T) < sd; m2 += Math.abs(A - x.all.T) < 2*sd;
      flip += new Set(Ts.map(T=> A > T)).size > 1;
    }
  }
  const rs = rel.filter(fin).sort((a, b)=> a - b);
  console.log(`| ${SER[s]} | ${n} | ${det} | ${m1}, ${m2} | ${flip} | ${(100*rs[rs.length >> 1]).toFixed(1)} % |`);
}
// fewer noise fits: each chromatogram's first round(f·K) of the reference's sets (each set its own trial)
console.log('\n## Fewer noise fits: each chromatogram\'s first f·K pieces of each set, against T* of the other sets\n');
console.log('| f | estimator | series | T: RMS, mean error | U: RMS, mean error | decisions ≠ those at T** (of) |\n|---:|---|---|---:|---:|---:|');
const sub = (x, i, fr)=>{
  const f = hp[x.name];
  return x.js.flatMap(j=>{ const a = noiseOf(f.results[j], x.g), K = a.length/m; return a.slice(i*K, i*K + Math.max(1, Math.round(fr*K))); });
};
for (const fr of [1, 0.75, 0.5, 0.25]) for (const [ename, est] of [['order statistic', verdict], ['Harrell–Davis', hd]]) for (let s = 0; s < SERIES.length; s++){
  const R = REF.filter(x=> x.ser === s);
  if (!R.length) continue;
  const rows = R.flatMap(x=> Array.from({ length: m }, (_, i)=>{
    const o = verdict(x.sets.filter((_, u)=> u !== i).flat()), v = est(sub(x, i, fr));
    return { T: lg(v.T/o.T), U: lg(v.U/o.U), d: decide(hp[x.name], x, v.T), n: count(hp[x.name], x) };
  }));
  console.log(`| ${fr} | ${ename} | ${SER[s]} | ${stats(rows, v=> v.T)} | ${stats(rows, v=> v.U)} | ${rows.reduce((q, v)=> q + v.d, 0)} (${rows.reduce((q, v)=> q + v.n, 0)}) |`);
}

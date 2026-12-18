/* An audit of gc-fast's gate as it judges a candidate (README "The criteria"), from the stored runs:
     node starts-gate.mjs DATA OUT --cand=TAG [--ref=R]
   1. (b) the bias by type: each twin's per-window ΔA / SE (the free fits, R's SE), its mean (the
      tolerance's source), the window that moves it most and the mean without that window; tighter
      tolerances (the twins' second largest |bias|, their median, the largest bias with each twin's
      worst window left out) and the candidate's bias against each.
   2. (d) T and U: the thresholds of gate.mjs (R's high-precision noise fits, the sampling sd at the
      plan's size, R's nulls' tolerances), and the region of shifts δ of every threshold by δ of its
      sampling sd (T and U shifted alike) that the criterion passes; each shift's false-detection
      rate on the high-precision pools (the fraction of their noise areas above the threshold), and
      the candidate's own.
   3. (f) the power of the false-detection sign test: the probability that it fails a candidate that
      doubles the false detections (its added ones all discordant one way), for the blanks the
      synthetic series have, at R's rates and at the nominal 5 %.
   Prints aggregates only. */
import { arg, positional, loadFiles, load, loadOr, metaOf, freeWin, itemKey, TWINS, GASES, mean, sdOf, rms, quant, e, rng, verdictTU } from '../../gc-fast/scripts/lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const [DATA, OUT] = positional(), RT = arg('ref', 'R'), CT = arg('cand');
if (!DATA || !OUT || !CT){ console.error('node starts-gate.mjs DATA OUT --cand=TAG [--ref=R]'); process.exit(1); }
const files = loadFiles(DATA, OUT), R = load(OUT, RT, 'full', 'f'), C = load(OUT, CT, 'full', 'f'), items = R.items;
const RF = R.results.map(freeWin), CF = C.results.map(freeWin), TWF = Object.fromEntries(TWINS.map(t=> [t, load(OUT, RT, `twin-${t}`, 'f').windows]));
const std = q => files[items[q].fi].std, rA = (q, k)=> RF[q] && RF[q].p ? RF[q].peaks[k].area : NaN, se = (q, k)=> RF[q] && RF[q].p ? RF[q].peaks[k].sd : NaN;
const TYPES = [['H₂ standards', 0, q=> std(q) && rA(q, 0) > 10000], ['O₂ standards', 1, q=> std(q) && rA(q, 1) > 1000], ['runs\' H₂', 0, q=> !std(q)], ['runs\' O₂', 1, q=> !std(q)], ['S310', 2, ()=> true]];
const dOf = (wins, k, sel)=> items.map((_, q)=> q).filter(q=> sel(q) && wins[q] && wins[q].p && se(q, k) > 0).map(q=> ({ q, d: (wins[q].peaks[k].area - rA(q, k))/se(q, k) }));

// 1. (b) the bias by type
console.log(`# The gate's tolerances as they judge ${CT}\n\n## 1. (b) the bias by type (mean ΔA / SE of the free fits against R's)\n`);
console.log('| type | windows | twins\' bias (the worst window\'s ΔA / SE; the bias without it) | tolerance: largest | 2nd largest | median | largest, each twin\'s worst window out | C\'s bias | C passes: largest, 2nd, median, worst out |\n|---|---:|---|---:|---:|---:|---:|---:|---|');
for (const [name, k, sel] of TYPES){
  const tw = TWINS.map(t=>{ const d = dOf(TWF[t], k, sel), w = d.reduce((a, x)=> Math.abs(x.d) > Math.abs(a.d) ? x : a, { d: 0 }); return { t, bias: mean(d.map(x=> x.d)), worst: w.d, out: mean(d.filter(x=> x !== w).map(x=> x.d)), n: d.length }; });
  const ab = tw.map(x=> Math.abs(x.bias)).sort((a, b)=> b - a), tols = [ab[0], ab[1], quant(ab, 0.5), Math.max(...tw.map(x=> Math.abs(x.out)))], cb = mean(dOf(CF, k, sel).map(x=> x.d));
  console.log(`| ${name} | ${tw[0].n} | ${tw.map(x=> `${x.t} ${e(x.bias, 3)} (${e(x.worst, 2)}; ${e(x.out, 3)})`).join(', ')} | ${tols.map(v=> e(v, 4)).join(' | ')} | ${e(cb, 4)} | ${tols.map(v=> Math.abs(cb) <= v ? 'yes' : '**no**').join(', ')} |`);
}

// 2. (d) T and U: the region of shifts the criterion passes, and the false detections they imply
const nulls = fs.readdirSync(OUT).filter(d=> d !== CT && fs.existsSync(path.join(OUT, d, 'meta.json')) && metaOf(OUT, d).null).map(d=> ({ tag: d, full: load(OUT, d, 'full', 'f') }));
const HP = loadOr(OUT, RT, 'hp', 'f');
if (HP){
  const poolOf = (run, q, g)=>{
    const r = run.results[q];
    if (r.own) return (r.gases[g] || {}).noise || [];
    return items.flatMap((it, u)=> it.fi === items[q].fi && !run.results[u].own ? (run.results[u].gases[g] || {}).noise || [] : []);
  };
  const hpIdx = new Map(HP.items.map((it, u)=> [itemKey(it), u])), groups = new Map(), U2 = rng(11), units = [];
  items.forEach((it, q)=>{ if (!hpIdx.has(itemKey(it))) return; const key = R.results[q].own ? `${q}` : `f${it.fi}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(q); });
  for (const [, qs] of groups) for (const g of GASES){
    const big = qs.flatMap(q=> HP.noise[hpIdx.get(itemKey(items[q]))][g] || []), N = poolOf(R, qs[0], g).length;
    if (!N || big.length < 2*N) continue;
    const hp = verdictTU(big), sub = Array.from({ length: 400 }, ()=>{ const a = big.slice(); for (let i = 0; i < N; i++){ const j = i + Math.floor(U2.u()*(a.length - i)); [a[i], a[j]] = [a[j], a[i]]; } return verdictTU(a.slice(0, N)); });
    const sT = sdOf(sub.map(v=> v.T)), sU = sdOf(sub.map(v=> v.U)), at = run => verdictTU(poolOf(run, qs[0], g));
    units.push({ g, own: R.results[qs[0]].own, big, hp, sT, sU, R: at(R), C: at(C), N: nulls.map(n=> at(n.full)) });
  }
  const stats = (key, val)=>{ const z = units.map(u=> (val(u) - u.hp[key])/(key === 'T' ? u.sT : u.sU)); return { rms: rms(z), mean: mean(z) }; };
  const tol = ['T', 'U'].map(key=>{ const r = stats(key, u=> u.R[key]), nl = nulls.map((_, i)=> stats(key, u=> u.N[i][key])); return { r, tR: Math.max(0, ...nl.map(x=> Math.abs(x.rms - r.rms))), tM: Math.max(0, ...nl.map(x=> Math.abs(Math.abs(x.mean) - Math.abs(r.mean)))) }; });
  const passAt = d => ['T', 'U'].every((key, i)=>{ const c = stats(key, u=> u.R[key] + d*u.sT); return c.rms <= tol[i].r.rms + tol[i].tR && Math.abs(c.mean) <= Math.abs(tol[i].r.mean) + tol[i].tM; });
  const fdr = (val, sel = ()=> true)=> 100*mean(units.filter(sel).map(u=> u.big.filter(a=> a > val(u)).length/u.big.length));
  const grid = Array.from({ length: 121 }, (_, i)=> -6 + 0.1*i), ok = grid.filter(passAt);
  const lo = Math.min(...ok), hi = Math.max(...ok), pooled = u=> !u.own;
  console.log(`\n## 2. (d) T and U against the high-precision reference\n\n${units.length} thresholds (${units.filter(pooled).length} pooled, ${units.filter(u=> u.own).length} on their own); R's T: RMS ${e(tol[0].r.rms, 3)}, mean ${e(tol[0].r.mean, 3)} (tolerances +${e(tol[0].tR, 2)}, +${e(tol[0].tM, 2)}); U: RMS ${e(tol[1].r.rms, 3)}, mean ${e(tol[1].r.mean, 3)} (+${e(tol[1].tR, 2)}, +${e(tol[1].tM, 2)}).`);
  console.log(`\nEvery threshold shifted by δ of its sampling sd (T and U alike) passes for δ in [${e(lo, 1)}, ${e(hi, 1)}]${ok.length === Math.round(10*(hi - lo)) + 1 ? '' : ' (not every δ between)'}.`);
  console.log(`Sampling sd of T over the noise areas' RMS (pooled thresholds): median ${e(quant(units.filter(pooled).map(u=> u.sT/rms(u.big)), 0.5), 3)}.\n`);
  console.log('| threshold | false detections on the hp pools: all | pooled thresholds | on their own |\n|---|---:|---:|---:|');
  for (const [name, val] of [['the hp reference itself', u=> u.hp.T], ['R', u=> u.R.T], [CT, u=> u.C.T], ...nulls.map((n, i)=> [n.tag, u=> u.N[i].T]), [`R shifted by δ = ${e(lo, 1)} (the gate's lower edge)`, u=> u.R.T + lo*u.sT], ['R shifted by δ = −1', u=> u.R.T - u.sT], [`R shifted by δ = +${e(hi, 1)} (the upper edge)`, u=> u.R.T + hi*u.sT]])
    console.log(`| ${name} | ${e(fdr(val), 2)} % | ${e(fdr(val, pooled), 2)} % | ${e(fdr(val, u=> u.own), 2)} % |`);
}

// 3. (f) the power of the false-detection sign test
const S = loadOr(OUT, RT, 'synth', 'f'), SD = loadOr(OUT, '', 'synth-data', 'f');
if (S && SD){
  const binom = (n, p, k)=>{ let c = 1; for (let i = 0; i < k; i++) c *= (n - i)/(i + 1); return c*p**k*(1 - p)**(n - k); };
  // the smallest b (C's added false detections, none the other way) at which the one-sided sign test fails (p < 0.05)
  const kFail = (()=>{ let b = 1; while (0.5**b >= 0.05) b++; return b; })();
  console.log(`\n## 3. (f) the power of the false-detection sign test\n\nThe test fails a candidate only at ${kFail} or more blanks it detects and R does not (none the other way). A candidate that doubles the rate p adds about p of the blanks:\n`);
  console.log('| gas | blanks | R\'s rate | power at R\'s rate doubled | at 5 % doubled | at 5 % tripled |\n|---|---:|---:|---:|---:|---:|');
  for (const g of GASES){
    const bl = S.results.filter(x=> SD[x.si].level[x.i][g] === 'blank' && x.gases && x.gases[g]), n = bl.length, p0 = bl.filter(x=> x.gases[g].det).length/n;
    const power = p => 1 - Array.from({ length: kFail }, (_, k)=> binom(n, p, k)).reduce((s, v)=> s + v, 0);
    console.log(`| ${g === 'h2' ? 'H₂' : 'O₂'} | ${n} | ${e(100*p0, 1)} % | ${e(100*power(p0), 1)} % | ${e(100*power(0.05), 1)} % | ${e(100*power(0.1), 1)} % |`);
  }
}
process.exit(0);

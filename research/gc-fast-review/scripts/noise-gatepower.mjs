/* The power of gc-fast's gate against a bias of T (noise.md §4): what it says of a candidate whose noise
   areas are R's own times (1 + b), so that its T and U are R's times (1 + b) exactly, its free fits R's.
     node noise-gatepower.mjs DATA G [--bias=-0.3,-0.2,-0.1,-0.05,0.05,0.1] [--nulls=R-n7,R-nM,R-sc]
   - (d) T and U against R's high-precision ones (gate.mjs's statistic, written again here: the hp
     part's pooled areas of each threshold, file or standard, and gas; T's and U's sampling sd at the
     plan's size from 400 subsamples; a run's (X − X_hp)/sd; over the thresholds, the RMS and the mean,
     against R's plus the nulls' largest |difference|): the bias on every threshold, on the run files'
     alone, and on one file's;
   - (d) decisions: the gases whose decision the bias flips, and how many of them the gate calls
     borderline (the free area within 3 sd of T's sampling scatter of both thresholds), so explained;
   - (f) synthetic: the blanks the bias makes detected (none undone: T only falls, or only rises), the
     gate's one-sided sign test on them.
   Reads R's full, hp and synth parts and the nulls' full parts; prints aggregates and counts only. */
import { arg, positional, loadFiles, load, fin, mean, sdOf, rms, e, rng, verdictTU, itemKey, GASES } from '../../gc-fast/scripts/lib.mjs';

const [DATA, G] = positional(), BIAS = arg('bias', '-0.3,-0.2,-0.1,-0.05,0.05,0.1').split(',').map(Number), NULLS = arg('nulls', 'R-n7,R-nM,R-sc').split(',');
if (!DATA || !G){ console.error('node noise-gatepower.mjs DATA G [--bias=…] [--nulls=…]'); process.exit(1); }
const files = loadFiles(DATA, G), R = load(G, 'R', 'full', 'f'), HP = load(G, 'R', 'hp', 'f'), N0 = NULLS.map(t=> load(G, t, 'full', 'f'));
const items = R.items, Z = rng(11), noiseOf = (run, q, g)=> (run.results[q].gases[g] || {}).noise || [];
// a threshold's pool (gate.mjs poolOf): a run file's chromatograms not on their own, or a chromatogram on its own
const poolOf = (run, q, g)=> run.results[q].own ? noiseOf(run, q, g) : items.flatMap((it, u)=> it.fi === items[q].fi && !run.results[u].own ? noiseOf(run, u, g) : []);
// the hp thresholds, as gate.mjs groups them
const hpIdx = new Map(HP.items.map((it, u)=> [itemKey(it), u])), groups = new Map();
items.forEach((it, q)=>{ if (!hpIdx.has(itemKey(it))) return; const key = R.results[q].own ? `${q}` : `f${it.fi}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(q); });
const TH = [];
for (const [, qs] of groups) for (const g of GASES){
  const big = qs.flatMap(q=> HP.noise[hpIdx.get(itemKey(items[q]))][g] || []), N = poolOf(R, qs[0], g).length;
  if (!N || big.length < 2*N) continue;
  const hp = verdictTU(big), sub = Array.from({ length: 400 }, ()=>{ const a = big.slice(); for (let i = 0; i < N; i++){ const j = i + Math.floor(Z.u()*(a.length - i)); [a[i], a[j]] = [a[j], a[i]]; } return verdictTU(a.slice(0, N)); });
  TH.push({ q: qs[0], g, std: files[items[qs[0]].fi].std, name: files[items[qs[0]].fi].name.slice(0, 10), hp, sT: sdOf(sub.map(v=> v.T)), sU: sdOf(sub.map(v=> v.U)) });
}
const z = (th, run, f = 1)=>{ const v = verdictTU(poolOf(run, th.q, th.g)); return { T: (f*v.T - th.hp.T)/th.sT, U: (f*v.U - th.hp.U)/th.sU }; };
const st = (zs, key)=> ({ rms: rms(zs.map(x=> x[key])), mean: mean(zs.map(x=> x[key])) });
const zR = TH.map(th=> z(th, R)), zN = N0.map(n=> TH.map(th=> z(th, n)));
const tol = key =>{ const r = st(zR, key); return { r, tR: Math.max(0, ...zN.map(zs=> Math.abs(st(zs, key).rms - r.rms))), tM: Math.max(0, ...zN.map(zs=> Math.abs(Math.abs(st(zs, key).mean) - Math.abs(r.mean)))) }; };
const TOL = { T: tol('T'), U: tol('U') };
console.log(`# The gate against a bias of T: the candidate R's noise areas × (1 + b)\n`);
console.log(`(d) T and U: ${TH.length} thresholds (${TH.filter(t=> !t.std).length} of run files: ${[...new Set(TH.filter(t=> !t.std).map(t=> t.name))].join(', ')}; ${TH.filter(t=> t.std).length} of standards); R: T RMS ${e(TOL.T.r.rms, 3)}, mean ${e(TOL.T.r.mean, 3)} (tolerances +${e(TOL.T.tR, 2)}, +${e(TOL.T.tM, 2)}); U RMS ${e(TOL.U.r.rms, 3)}, mean ${e(TOL.U.r.mean, 3)} (+${e(TOL.U.tR, 2)}, +${e(TOL.U.tM, 2)}); T's sampling sd at the plan's size: run files ${e(100*mean(TH.filter(t=> !t.std).map(t=> t.sT/t.hp.T)), 3)} % of T, standards ${e(100*mean(TH.filter(t=> t.std).map(t=> t.sT/t.hp.T)), 3)} %\n`);
console.log('| b | biased thresholds | T: RMS, mean (C) | U: RMS, mean (C) | (d) T and U |\n|---:|---|---:|---:|---|');
const sets = [['every one', ()=> true], ['the run files\'', t=> !t.std], ...[...new Set(TH.filter(t=> !t.std).map(t=> t.name))].map(nm=> [`${nm}'s`, t=> t.name === nm])];
for (const b of BIAS) for (const [label, sel] of sets){
  const zC = TH.map(th=> z(th, R, sel(th) ? 1 + b : 1)), c = { T: st(zC, 'T'), U: st(zC, 'U') };
  const ok = ['T', 'U'].every(k=> c[k].rms <= TOL[k].r.rms + TOL[k].tR && Math.abs(c[k].mean) <= Math.abs(TOL[k].r.mean) + TOL[k].tM);
  console.log(`| ${b >= 0 ? '+' : ''}${(100*b).toFixed(0)} % | ${label} | ${e(c.T.rms, 3)}, ${e(c.T.mean, 3)} | ${e(c.U.rms, 3)}, ${e(c.U.mean, 3)} | ${ok ? 'PASS' : '**FAIL**'} |`);
}
// (d) decisions: the gases a bias flips (every run file and standard), and the gate's borderline rule (Z_T = 3)
const R1 = rng(7), sdT = new Map(), tSd = (q, g)=>{ const key = `${R.results[q].own ? q : `f${items[q].fi}`}|${g}`; if (!sdT.has(key)){ const a = poolOf(R, q, g); sdT.set(key, a.length ? sdOf(Array.from({ length: 200 }, ()=> verdictTU(a.map(()=> a[Math.floor(R1.u()*a.length)])).T)) : NaN); } return sdT.get(key); };
console.log('\n(d) decisions, every chromatogram: the gases a bias of T flips, and those the gate explains as borderline (|A − T| ≤ 3 sd of T\'s sampling scatter for both thresholds)\n');
console.log('| b | flipped | explained (borderline) |\n|---:|---:|---:|');
for (const b of BIAS){
  let fl = 0, ex = 0;
  items.forEach((_, q)=> GASES.forEach(g=>{
    const d = R.decided[q] && R.decided[q][g];
    if (!d || !fin(d.free) || !fin(d.T)) return;
    const T2 = d.T*(1 + b);
    if ((d.free > T2) === d.det) return;
    fl++; ex += Math.abs(d.free - d.T) <= 3*tSd(q, g) && Math.abs(d.free - T2) <= 3*tSd(q, g)*(1 + b);
  }));
  console.log(`| ${b >= 0 ? '+' : ''}${(100*b).toFixed(0)} % | ${fl} | ${ex} |`);
}
// (f): the blanks of R's synthetic series a bias makes detected (b < 0) or undone (b > 0); the gate's sign test on them
const S = load(G, '', 'synth-data', 'f'), SR = load(G, 'R', 'synth', 'f');
console.log('\n(f) synthetic false detections: the blanks the bias decides otherwise; the gate\'s one-sided sign test (fails at p < 0.05)\n');
console.log('| b | H₂: R\'s false, the biased run\'s (of blanks); p | O₂ |\n|---:|---|---|');
for (const b of BIAS){
  const cell = g =>{
    const bl = SR.results.filter(x=> x.gases && x.gases[g] && S[x.si].level[x.i][g] === 'blank' && fin(x.gases[g].free) && fin(x.gases[g].T));
    const fR = bl.filter(x=> x.gases[g].free > x.gases[g].T).length, fC = bl.filter(x=> x.gases[g].free > x.gases[g].T*(1 + b)).length, k = Math.max(0, fC - fR);
    return `${fR}, ${fC} (of ${bl.length}); p ${e(0.5**k, 3)}`;
  };
  console.log(`| ${b >= 0 ? '+' : ''}${(100*b).toFixed(0)} % | ${cell('h2')} | ${cell('o2')} |`);
}
process.exit(0);

/* gate.mjs (d)'s T and U against R's high-precision reference, threshold by threshold, for R and
   other full runs, and their null distribution under the free fit's endpoint perturbed
   (solver-flips.mjs's runs: the hp standards' own pools replaced in R's full run):
     node solver-tu.mjs DATA OUT [--runs=TAG,…] [--flips=FILE]
   Each threshold (a run file's pooled one, or a standard's own, by gas) as gate.mjs has it: its
   high-precision value from R's hp part, its sampling sd at the plan's size from the same 400
   subsamples (the same generator, seed 11, in the same order: R's numbers to the digit), and
   each run's (X − X_hp)/sd. Prints the table, each run's RMS and mean over the thresholds against
   R's, and with --flips the distribution of those differences over the perturbations, and where
   H's falls in it. Aggregates only. */
import fs from 'node:fs';
import v8 from 'node:v8';
import { arg, positional, loadFiles, load, has, itemKey, GASES, rms, mean, sdOf, e, rng, verdictTU, quant } from '../../gc-fast/scripts/lib.mjs';

const [DATA, OUT] = positional(), FL = arg('flips', ''), HT = arg('h', 'S-cholFeqfbnoLastJsdChol');
const TAGS = arg('runs', `${HT},R-n7,R-nM,R-sc,R-fe12,R-feM12`).split(',').filter(t=> has(OUT, t, 'full', 'f'));
const files = loadFiles(DATA, OUT), R = { tag: 'R', full: load(OUT, 'R', 'full', 'f') }, hpR = load(OUT, 'R', 'hp', 'f'), items = R.full.items;
const runs = [R, ...TAGS.map(tag=> ({ tag, full: load(OUT, tag, 'full', 'f') }))];
// a gas's pool for chromatogram q: its own, or its file's chromatograms not on their own (gate.mjs poolOf)
const poolOf = (run, q, g)=>{
  const r = run.full.results[q];
  if (r.own) return (r.gases[g] || {}).noise || [];
  return items.flatMap((it, u)=> it.fi === items[q].fi && !run.full.results[u].own ? (run.full.results[u].gases[g] || {}).noise || [] : []);
};
// the thresholds, in gate.mjs's order, with their hp value and sampling sd
const R2 = rng(11), hpIdx = new Map(hpR.items.map((it, u)=> [itemKey(it), u])), groups = new Map(), TH = [];
items.forEach((it, q)=>{
  if (!hpIdx.has(itemKey(it))) return;
  const key = R.full.results[q].own ? `${q}` : `f${it.fi}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(q);
});
for (const [, qs] of groups) for (const g of GASES){
  const big = qs.flatMap(q=> hpR.noise[hpIdx.get(itemKey(items[q]))][g] || []), N = poolOf(R, qs[0], g).length;
  if (!N || big.length < 2*N) continue;
  const hp = verdictTU(big), sub = Array.from({ length: 400 }, ()=>{ const a = big.slice(); for (let i = 0; i < N; i++){ const j = i + Math.floor(R2.u()*(a.length - i)); [a[i], a[j]] = [a[j], a[i]]; } return verdictTU(a.slice(0, N)); });
  const f = files[items[qs[0]].fi];
  TH.push({ q: qs[0], g, N, hp, sT: sdOf(sub.map(v=> v.T)), sU: sdOf(sub.map(v=> v.U)), name: `${f.std ? `standard #${items[qs[0]].j + 1}` : f.name.slice(0, 10)} ${g === 'h2' ? 'H₂' : 'O₂'}` });
}
const zOf = run => TH.map(t=>{ const v = verdictTU(poolOf(run, t.q, t.g)); return { T: (v.T - t.hp.T)/t.sT, U: (v.U - t.hp.U)/t.sU }; });
const stat = z => ({ T: { rms: rms(z.map(x=> x.T)), mean: mean(z.map(x=> x.T)) }, U: { rms: rms(z.map(x=> x.U)), mean: mean(z.map(x=> x.U)) } });
const Z = runs.map(zOf), ST = Z.map(stat);
console.log(`${TH.length} thresholds; (X − X_hp) / sampling sd, T | U\n`);
console.log(`| threshold | N | ${runs.map(r=> r.tag).join(' | ')} |\n|---|---:|${runs.map(()=> '---:').join('|')}|`);
TH.forEach((t, i)=> console.log(`| ${t.name} | ${t.N} | ${Z.map(z=> `${e(z[i].T, 2)} \\| ${e(z[i].U, 2)}`).join(' | ')} |`));
console.log(`| RMS (mean) | | ${ST.map(s=> `${e(s.T.rms, 3)} (${e(s.T.mean, 3)}) \\| ${e(s.U.rms, 3)} (${e(s.U.mean, 3)})`).join(' | ')} |`);
console.log(`| − R's: RMS (\\|mean\\|) | | ${ST.map(s=> `${e(s.T.rms - ST[0].T.rms, 3)} (${e(Math.abs(s.T.mean) - Math.abs(ST[0].T.mean), 3)}) \\| ${e(s.U.rms - ST[0].U.rms, 3)} (${e(Math.abs(s.U.mean) - Math.abs(ST[0].U.mean), 3)})`).join(' | ')} |`);

/* the perturbations of solver-flips.mjs: R's full run with the hp standards' noise areas replaced
   by each perturbation's (the run files' pools R's: the background moves their pooled thresholds
   by less than 0.01 sd, the nulls show) */
if (FL){
  const F = v8.deserialize(fs.readFileSync(FL)), qs = F.items.map(it=> items.findIndex(x=> itemKey(x) === itemKey(it)));
  const swapped = name =>{
    const results = R.full.results.slice();
    qs.forEach((q, u)=>{ const r = results[q], o = F.runs[name][u]; if (o) results[q] = { ...r, gases: Object.fromEntries(Object.entries(r.gases).map(([g, x])=> [g, o[g] && x.noise ? { ...x, noise: o[g] } : x])) }; });
    return { tag: name, full: { ...R.full, results } };
  };
  const names = Object.keys(F.runs), S = Object.fromEntries(names.map(n=> [n, stat(zOf(swapped(n)))])), d = (n, k)=> S[n][k].rms - S.R[k].rms;
  const seeds = names.filter(n=> /^s\d+$/.test(n)), hd = { T: d('H', 'T'), U: d('H', 'U') };
  console.log(`\nThe hp standards' pools of solver-flips.mjs's integrations${F.K ? ` (${F.K} seeded perturbations of R's free fit, × (1 ± 1e−${F.exp}) a sign a slot)` : ''}, the run files' pools R's: RMS − R's RMS (and the standard #3 O₂ threshold's T)\n`);
  const i3 = TH.findIndex(t=> t.name === 'standard #3 O₂'), z3 = n => i3 < 0 ? NaN : zOf(swapped(n))[i3].T;
  console.log(`| | T | U | standard #3 O₂: T |\n|---|---:|---:|---:|\n${names.filter(n=> !seeds.includes(n)).map(n=> `| ${n} | ${e(d(n, 'T'), 3)} | ${e(d(n, 'U'), 3)} | ${e(z3(n), 2)} |`).join('\n')}`);
  for (const k of seeds.length ? ['T', 'U'] : []){
    const v = seeds.map(n=> d(n, k)), abs = v.map(Math.abs);
    console.log(`| seeds, ${k}: median [5 %, 95 %], largest \\|·\\| | ${e(quant(v, 0.5), 3)} [${e(quant(v, 0.05), 3)}, ${e(quant(v, 0.95), 3)}], ${e(Math.max(...abs), 3)} | H's ${e(hd[k], 3)}: ${v.filter(x=> x >= hd[k]).length} of ${v.length} seeds as high or higher |`);
  }
}
process.exit(0);

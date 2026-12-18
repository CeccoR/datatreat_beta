/* What gate v2's criteria on the noise areas can see (README "Gate v2"): a candidate made of a null
   of R whose noise areas are multiplied by 1 + b (a pure bias of every threshold, T and U × (1 + b),
   the decisions taken again), judged by tu.mjs's criteria against R with the other nulls:
     node power.mjs DATA OUT --refs=DIR [--base=R-feTscale] [--base2=R-n7] [--bias=-0.05,-0.03,…]
   --base: the null the (d) criteria's candidate is made from (its noise pieces R's own, its path
   another: a candidate's scatter beside the bias); --base2: the one for (f2) (its synth2 parts, each
   series' threshold taken again from its pooled noise areas × (1 + b), the blanks decided again).
   Prints, for each bias, each criterion's verdict and its line: the smallest bias each one fails. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import zlib from 'node:zlib';
import { arg, positional, loadFiles, load, has, itemKey, verdictTU, GASES } from './lib.mjs';
import { prepare, pairedOf, critT, critS, critF, critC, critF2 } from './tu.mjs';

const [DATA, OUT] = positional(), BASE = arg('base', 'R-feTscale'), BASE2 = arg('base2', 'R-n7');
const BIAS = arg('bias', '-0.05,-0.03,-0.02,-0.01,-0.005,0.005,0.01,0.02,0.03,0.05').split(',').map(Number);
if (!DATA || !OUT || !arg('refs')){ console.error('node power.mjs DATA OUT --refs=DIR [--base=R-feTscale] [--base2=R-n7] [--bias=…]'); process.exit(1); }
const NULLS = ['R-n7', 'R-sc', 'R-nM', 'R-feTscale'].filter(t=> has(OUT, t, 'full', 'f'));
const files = loadFiles(DATA, OUT), runOf = tag => ({ tag, full: load(OUT, tag, 'full', 'f') }), R = runOf('R'), items = R.full.items;
const read = f => v8.deserialize(zlib.gunzipSync(fs.readFileSync(f))), at = new Map(items.map((it, q)=> [itemKey(it), q]));
const refs = sub =>{
  const m = new Map(), dir = path.join(arg('refs'), sub);
  for (const f of fs.readdirSync(dir).filter(x=> x.endsWith('.bin.gz'))){
    const h = read(path.join(dir, f));
    h.items.forEach((it, u)=>{ const q = at.get(itemKey(it)); if (q !== undefined && h.noise[u] && !(m.has(q) && m.get(q).mult >= h.mult)) m.set(q, { mult: h.mult, noise: h.noise[u] }); });
  }
  return m;
};
const hp = refs('hp'), tight = refs('tight'), synth2Of = tag => [...Array(8).keys()].every(k=> has(OUT, tag, `synth2-${k}`, 'f')) ? [...Array(8).keys()].map(k=> load(OUT, tag, `synth2-${k}`, 'f')) : null;
// the base null's noise areas × (1 + b)
const scaled = (run, b, tag)=> ({ tag, full: { ...run.full, results: run.full.results.map(r=> r && r.gases ? { ...r, gases: Object.fromEntries(Object.entries(r.gases).map(([g, x])=> [g, x && x.noise ? { ...x, noise: x.noise.map(v=> v*(1 + b)) } : x])) } : r) } });
// a synth2 run's thresholds × (1 + b): each series' T from its pooled noise areas × (1 + b), its blanks and levels decided again
const scaled2 = (parts, b)=> parts.map(p=> ({ ...p, series: p.series.map(s=>{
  const T = Object.fromEntries(GASES.map(g=> [g, verdictTU(s.pooled[g].map(v=> v*(1 + b))).T]));
  return { ...s, dec: s.dec.map((d, i)=> d ? { ...d, T: T[s.test[i]], det: d.free > T[s.test[i]] } : d) };
}) }));
const base = runOf(BASE), others = NULLS.filter(t=> t !== BASE).map(runOf), S2 = { R: synth2Of('R') };
for (const n of NULLS) if (n !== BASE2) S2[n] = synth2Of(n);
const base2 = synth2Of(BASE2);
console.log(`# Gate v2's power: ${BASE}'s noise areas × (1 + b) against R (the other nulls: ${others.map(n=> n.tag).join(', ')}); (f2): ${BASE2}'s thresholds × (1 + b)\n`);
console.log('| b | criterion | verdict | numbers |\n|---:|---|---|---|');
for (const b of BIAS){
  const tag = `bias${b}`, runs = [scaled(base, b, tag), ...others], paired = t => pairedOf(R, runs.find(r=> r.tag === t), items);
  const TH = prepare({ files, items, R, hp, tight }, runs), nulls = others.map(n=> n.tag), paths = nulls.filter(paired);
  const res = [critT(TH, tag, nulls), critS(TH, tag, nulls, paths, paired), critF(TH, tag, nulls, paths), critC(TH, tag, nulls, paths, paired)];
  if (base2 && S2.R) res.push(critF2({ ...S2, [tag]: scaled2(base2, b) }, tag, Object.keys(S2).filter(t=> t !== 'R' && S2[t])));
  for (const r of res.flatMap(x=> x.rows)) console.log(`| ${(100*b).toFixed(1)} % | ${r.name} | ${r.ok === null ? 'n/a' : r.ok ? 'PASS' : '**FAIL**'} | ${r.line} |`);
}
process.exit(0);

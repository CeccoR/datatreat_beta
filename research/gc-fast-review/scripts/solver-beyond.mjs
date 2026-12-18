/* gate.mjs (a)'s count of free fits "worse than R beyond R's own scatter", looked at from both
   sides, for candidates and for more of R's own perturbations:
     node solver-beyond.mjs DATA OUT SAVE [--cands=TAG,…] [--make=5M,4,4M,3] [--workers=1]
   OUT: gc-fast's runs; SAVE: a folder outside the repository for R's extra twins (--make: R's free
   fits with the start × (1 + 10^−k), M: × (1 − 10^−k), as gc-fragile's nudge; made once, then
   read). For each run (a candidate's full part, R's six twins left out one at a time as gate.mjs
   does, the extra twins), on R's points and with gate.mjs's definitions (R's cost of every fit;
   a window's scatter the largest |Δcost| of R's six twins there, at least 1e−6 of its cost):
   better and worse by > 1e−6 (the sign test's p), worse beyond the scatter (the gate's count)
   and better beyond it (the same count the other way), worse by > 1 in cost, the largest Δcost,
   Δcost over the cost (in units of the least-squares pass's ftol, 1e−6) and the areas' moves in
   units of R's sd (H₂, O₂) on the windows beyond. Aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { arg, positional, loadFiles, load, candidate, costEval, integrate, jobsOf, slim, pointsKey, R_SPEC, TWINS, fin, quant, e } from '../../gc-fast/scripts/lib.mjs';

const [DATA, OUT, SAVE] = positional(), W = Number(arg('workers', 1));
if (!DATA || !OUT || !SAVE){ console.error('node solver-beyond.mjs DATA OUT SAVE [--cands=TAG,…] [--make=5M,4,4M,3]'); process.exit(1); }
const CANDS = arg('cands', 'S-cholFeqfbnoLastJsdChol,S-cholFeqfbrobF6noLastJsdChol').split(',').filter(Boolean), MAKE = arg('make', '').split(',').filter(Boolean);
const files = loadFiles(DATA, OUT), R = load(OUT, 'R', 'full', 'f'), items = R.items, REN = await candidate('', R_SPEC, OUT), ev = costEval(REN, files);
fs.mkdirSync(SAVE, { recursive: true });
// R's cost of a run's free windows, from gate.mjs's cache where it has them
const cached = (tag, part)=>{ const f = path.join(OUT, tag, `cost.${part}.f.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).free : null; };
const costsOf = wins => wins.map((w, q)=>{ const v = ev(items[q], w); return v ? v.cost : null; });
const run = (tag, wins, cost)=> ({ tag, wins, cost: cost || costsOf(wins) });
const RR = run('R', R.results.map(r=> r.windows[0]), cached('R', 'full'));
const TW = TWINS.map(t=>{ const w = load(OUT, 'R', `twin-${t}`, 'f').windows; return run(`twin-${t}`, w, cached('R', `twin-${t}`)); });
// R's extra twins: made once (free fits only, the start nudged), kept in SAVE
const extra = [];
for (const k of MAKE){
  const f = path.join(SAVE, `twin-n${k}.bin`), nudge = (k.endsWith('M') ? -1 : 1)*10**-Number(k.replace('M', ''));
  if (!fs.existsSync(f)){
    const en = await candidate('', R_SPEC, OUT);
    en.method = structuredClone(en.method);
    en.method.fit.x.nudge = nudge;
    const r = await integrate(en.url, jobsOf(en, files, items, { plan: 'none' }), W);
    fs.writeFileSync(f, v8.serialize(r.results.map(x=>{ const s = slim(x); return s && s.windows ? s.windows[0] : null; })));
  }
  extra.push(run(`R, start × (1 ${nudge > 0 ? '+' : '−'} 1e−${k.replace('M', '')})`, v8.deserialize(fs.readFileSync(f))));
}
const ok = v => v !== null && fin(v), same = (a, b)=> a && b && a.p && b.p && pointsKey(a) === pointsKey(b);
const scatterOf = (q, skip)=> Math.max(0, ...TW.filter(P=> P.tag !== skip && same(P.wins[q], RR.wins[q]) && ok(P.cost[q])).map(P=> Math.abs(P.cost[q] - RR.cost[q])));
const signP = (k, n)=>{ let p = 0; for (let i = k; i <= n; i++){ let c = 1; for (let u = 0; u < i; u++) c *= (n - u)/(u + 1); p += c/2**n; } return Math.min(1, p); };
function judge(V, skip = null){
  const o = { better: 0, worse: 0, wb: [], bb: [], big: 0, maxD: 0 };
  items.forEach((_, q)=>{
    const r = RR.cost[q], c = V.cost[q];
    if (!ok(r) || !ok(c) || !same(V.wins[q], RR.wins[q])) return;
    const d = c - r, s = Math.max(scatterOf(q, skip), 1e-6*r);
    o.better += d < -1e-6*r; o.worse += d > 1e-6*r; o.big += d > 1; o.maxD = Math.max(o.maxD, d);
    if (d > s) o.wb.push(q); if (-d > s) o.bb.push(q);
  });
  const rel = o.wb.map(q=> (V.cost[q] - RR.cost[q])/RR.cost[q]/1e-6);
  const dA = k => o.wb.map(q=> Math.abs(V.wins[q].peaks[k].area - RR.wins[q].peaks[k].area)/RR.wins[q].peaks[k].sd).filter(fin);
  return `| ${V.tag} | ${o.better} / ${o.worse} (p ${e(signP(o.worse, o.better + o.worse), 3)}) | **${o.wb.length}** | ${o.bb.length} | ${o.big} | ${e(o.maxD, 3)} | ${e(quant(rel, 0.5), 2)} [${e(Math.max(0, ...rel), 2)}] | ${e(quant(dA(0), 0.5), 2)} [${e(Math.max(0, ...dA(0)), 2)}] | ${e(quant(dA(1), 0.5), 2)} [${e(Math.max(0, ...dA(1)), 2)}] |`;
}
console.log(`${items.length} free fits; scatter: R's six twins' largest |Δcost| on R's points (≥ 1e−6 of the cost)\n`);
console.log('| run | better / worse by > 1e−6 (sign test) | worse beyond R\'s scatter | better beyond it | worse by > 1 | largest Δcost | beyond: Δcost / cost in 1e−6, median [max] | beyond: \\|ΔA\\| / sd H₂, median [max] | O₂ |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const t of TW) console.log(judge(t, t.tag).replace(`| ${t.tag} |`, `| R's ${t.tag} (against the other five) |`));
for (const t of extra) console.log(judge(t));
for (const tag of CANDS) console.log(judge(run(tag, load(OUT, tag, 'full', 'f').results.map(r=> r.windows[0]), cached(tag, 'full'))));
process.exit(0);

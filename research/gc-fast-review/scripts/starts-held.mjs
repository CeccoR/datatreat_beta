/* The refits' areas (the windows refitted with gases held at 0: what the app shows for a gas not
   detected, the other gas's area and S310's among it) of a candidate against R's, and against R's own
   twins' refits (gc-fast's ref.mjs twins part: the same refits made again by each twin), from the
   stored full runs; then the reported areas (decideSeries's, as ref.mjs keeps them):
     node starts-held.mjs DATA OUT --cand=TAG [--ref=R]
   Each kept peak of each refit: ΔA / sd (sd: R's refit's own sd of that peak), by type (the runs'
   O₂ with H₂ held, the runs' H₂ with O₂ held, S310 in every refit, the standards' gases): the mean
   (bias), the mean |ΔA| / sd, the largest, and how many moved by more than 0.1 and 1 sd; the same for
   each twin, whose largest |bias| and mean |ΔA| / sd are the scatter a change of path makes. Prints
   aggregates, counts and file names with injection numbers only. */
import { arg, positional, loadFiles, load, TWINS, GASES, fin, mean, e } from '../../gc-fast/scripts/lib.mjs';

const [DATA, OUT] = positional(), RT = arg('ref', 'R'), CT = arg('cand'), NP = 10;
if (!DATA || !OUT || !CT){ console.error('node starts-held.mjs DATA OUT --cand=TAG [--ref=R]'); process.exit(1); }
const files = loadFiles(DATA, OUT), R = load(OUT, RT, 'full', 'f'), C = load(OUT, CT, 'full', 'f');
const TW = Object.fromEntries(TWINS.map(t=> [t, load(OUT, RT, `twin-${t}`, 'f').held]));
const items = R.items, name = q => `${files[items[q].fi].name.slice(0, 22)} #${items[q].j + 1}`;
const typeOf = (q, k, gas)=> files[items[q].fi].std ? (gas ? `standards' ${gas === 'h2' ? 'H₂' : 'O₂'}` : 'standards\' S310') : !gas ? 'runs\' S310' : `runs' ${gas === 'h2' ? 'H₂' : 'O₂'} (${k} held)`;
// a refit's areas by kept peak (its entry: the held peaks at 0 in place; a twin's reduced vector: the kept ones only)
const areasOf = (w, peaks, held)=>{
  if (!w || !w.p) return null;
  if (!w.reduced) return peaks.map((pk, i)=> held.includes(pk.gas) ? null : w.p[NP*i]);
  let u = 0;
  return peaks.map(pk=> held.includes(pk.gas) ? null : w.p[NP*u++]);
};
const rows = [];
items.forEach((_, q)=>{
  const hr = R.results[q] && R.results[q].held && R.results[q].held[0], hc = C.results[q] && C.results[q].held && C.results[q].held[0];
  if (!hr) return;
  for (const k of Object.keys(hr)){
    const wr = hr[k], held = k.split(' '), peaks = wr.peaks, ar = areasOf(wr, peaks, held), ac = hc ? areasOf(hc[k], peaks, held) : null;
    peaks.forEach((pk, i)=>{
      if (held.includes(pk.gas) || !(pk.sd > 0) || !fin(ar[i])) return;
      const d = x => x && fin(x[i]) ? (x[i] - ar[i])/pk.sd : NaN;
      rows.push({ q, k, type: typeOf(q, k, pk.gas), c: d(ac), tw: Object.fromEntries(TWINS.map(t=> [t, d(TW[t] && TW[t][q] ? areasOf(TW[t][q][k], peaks, held) : null)])) });
    });
  }
});
const stat = a =>{ const b = a.filter(fin); return { n: b.length, bias: mean(b), mad: mean(b.map(Math.abs)), max: Math.max(0, ...b.map(Math.abs)), m01: b.filter(v=> Math.abs(v) > 0.1).length, m1: b.filter(v=> Math.abs(v) > 1).length }; };
console.log(`# The refits' areas: ${CT} against ${RT}, and R's twins against R (ΔA / R's refit sd)\n`);
console.log(`| type | refits' peaks | C: bias; mean \\|Δ\\|; largest; moved > 0.1, > 1 sd | twins: largest \\|bias\\|; largest mean \\|Δ\\|; largest; moved > 0.1, > 1 sd (the most of any twin) |\n|---|---:|---:|---:|`);
for (const type of [...new Set(rows.map(r=> r.type))].sort()){
  const rs = rows.filter(r=> r.type === type), c = stat(rs.map(r=> r.c)), t = TWINS.map(tw=> stat(rs.map(r=> r.tw[tw])));
  console.log(`| ${type} | ${c.n} | ${e(c.bias, 4)}; ${e(c.mad, 4)}; ${e(c.max, 3)}; ${c.m01}, ${c.m1} | ${e(Math.max(...t.map(x=> Math.abs(x.bias))), 4)}; ${e(Math.max(...t.map(x=> x.mad)), 4)}; ${e(Math.max(...t.map(x=> x.max)), 3)}; ${Math.max(...t.map(x=> x.m01))}, ${Math.max(...t.map(x=> x.m1))} |`);
}
const big = rows.filter(r=> Math.abs(r.c) > 1).sort((a, b)=> Math.abs(b.c) - Math.abs(a.c));
if (big.length) console.log(`\nMoved by more than 1 sd: ${big.map(r=> `${name(r.q)} (${r.k} held) ${r.type} ${e(r.c, 2)} (twins' largest there ${e(Math.max(...TWINS.map(t=> Math.abs(r.tw[t])).filter(fin)), 2)})`).join('; ')}`);
// the refits the app shows (the set of gases R finds not detected): their costs (the fits' own, on the same points)
const shown = items.flatMap((_, q)=>{
  const k = GASES.filter(g=> R.decided[q] && R.decided[q][g] && R.decided[q][g].det === false).join(' '), a = k && R.results[q].held && R.results[q].held[0] && R.results[q].held[0][k], b = k && C.results[q].held && C.results[q].held[0] && C.results[q].held[0][k];
  return a && b ? [{ q, k, same: JSON.stringify([a.spikes, a.excluded]) === JSON.stringify([b.spikes, b.excluded]), d: b.cost - a.cost, tol: 1e-6*Math.abs(a.cost), std: files[items[q].fi].std }] : [];
});
for (const [label, sel] of [['run files', x=> !x.std], ['standards', x=> x.std]]){
  const v = shown.filter(sel), s = v.filter(x=> x.same);
  console.log(`\nThe refits shown (${label}): ${v.length}${v.length - s.length ? ` (${v.length - s.length} on other points)` : ''}; C lower / higher in cost (> 1e−6) ${s.filter(x=> x.d < -x.tol).length} / ${s.filter(x=> x.d > x.tol).length}, by > 1 ${s.filter(x=> x.d < -1).length} / ${s.filter(x=> x.d > 1).length}; Σ Δcost ${e(s.reduce((a, x)=> a + x.d, 0), 3)}${s.some(x=> x.d > 1) ? `; higher by > 1: ${s.filter(x=> x.d > 1).map(x=> `${name(x.q)} (${x.k} held) +${e(x.d, 3)}`).join(', ')}` : ''}`);
}
// the reported areas (decideSeries's), by gas: how many differ, by how much (in the free fit's sd), and why
const rep = [];
items.forEach((_, q)=> GASES.forEach(g=>{
  const a = R.decided[q] && R.decided[q][g], b = C.decided[q] && C.decided[q][g];
  if (!a || !b || !fin(a.area) || !fin(b.area) || a.area === b.area) return;
  rep.push({ q, g, d: (b.area - a.area)/(a.sd > 0 ? a.sd : NaN), why: a.det !== b.det ? 'the decision' : a.free !== b.free ? 'the free fit' : 'a refit shown' });
}));
console.log(`\nReported areas that differ: ${rep.length} of ${items.length*2}; by cause: ${[...new Set(rep.map(r=> r.why))].map(w=>{ const x = rep.filter(r=> r.why === w); return `${w} ${x.length} (mean |Δ| ${e(mean(x.map(r=> Math.abs(r.d))), 3)} sd, largest ${e(Math.max(...x.map(r=> Math.abs(r.d)).filter(fin)), 3)})`; }).join('; ')}`);
for (const r of rep.filter(x=> Math.abs(x.d) > 0.5)) console.log(`  ${name(r.q)} ${r.g === 'h2' ? 'H₂' : 'O₂'}: ${e(r.d, 3)} sd (${r.why})`);
process.exit(0);

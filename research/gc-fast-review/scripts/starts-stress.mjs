/* Synthetic stress cases for the refits' warm start (wHeldAll) and S310's rebound as one
   least-squares pass (rbLSs), R against a candidate on the same chromatograms:
     node starts-stress.mjs DATA OUT RUNS --cand=PATH::SPEC [--draws=10] [--templates=A:2,B:2,O2std:2] [--cases=REGEX] [--tag=NAME] [--report]
   (OUT: gc-fast's runs folder, R's full run the templates' source; RUNS: the output folder.) Each case
   edits a template's vector (starts-lib.mjs) before the noise is drawn: H₂ or O₂ negative (−3, −6,
   −10 of its sd: the free fit's peak below 0, so its refit, the gas held at 0, starts far from where
   the free fit sits), H₂ at 0 under a large O₂ (the O₂ standards' refits), S310 at 0, at −2 of its sd
   (the free fit's S310 negative: the rebound), S310 moved 3 and 5 s towards O₂ and the step (its
   overlap), S310 doubled in the standards. Every chromatogram is integrated by both engines with a
   plan that refits every set of gases and makes no noise fit ({ fits: 0, own: false }): the free fit
   (with its rebound where S310 comes out negative) and the three refits. Compared on the same points
   (the same spikes and excluded zones; else counted apart): the costs (the fits' own, the same
   problem in both), C better and worse by more than 1e−6 of the cost and by more than 1 (Δχ² > 2:
   another minimum), Σ Δcost, the largest; the rebounds each made; the areas' moves in the free fits
   in units of R's sd. Each case is kept in RUNS/NAME/stress-*.json (resumable; --cases: those whose
   name matches REGEX only); --report prints the aggregates. */
import fs from 'node:fs';
import path from 'node:path';
import { arg, flag, positional, loadFiles, load, candidate, methodOf, R_SPEC, fin, sum, e } from '../../gc-fast/scripts/lib.mjs';
import { templatesOf, synthOf } from './starts-lib.mjs';

const [DATA, OUT, RUNS] = positional(), NAME = arg('tag', 'K5'), K = Number(arg('draws', 10));
if (!DATA || !OUT || !RUNS || !arg('cand')){ console.error('node starts-stress.mjs DATA OUT RUNS --cand=PATH::SPEC [--draws=10] [--templates=A:2,B:2,O2std:2] [--tag=NAME] [--report]'); process.exit(1); }
const DIR = path.join(RUNS, NAME);
fs.mkdirSync(DIR, { recursive: true });
/* the cases: [name, the kinds of template, edit(p, s) with s the synthesis (NP, sd, fitted), the refits
   that matter (the gases the app could find not detected there: the others are large)] */
const CASES = [
  ...[3, 6, 10].map(k=> [`H₂ at −${k} sd`, ['A', 'B'], (p, s)=>{ p[0] = -k*s.sd.h2; }, ['h2']]),
  ...[3, 6, 10].map(k=> [`O₂ at −${k} sd`, ['A', 'B'], (p, s)=>{ p[s.NP] = -k*s.sd.o2; }, ['o2']]),
  ['H₂ at 0, O₂ large', ['O2std'], p=>{ p[0] = 0; }, ['h2']],
  ['S310 at 0', ['A', 'B', 'O2std'], (p, s)=>{ p[2*s.NP] = 0; }, []],
  ['S310 at −2 sd', ['A', 'B'], (p, s)=>{ p[2*s.NP] = -2*s.sd.sys; }, []],
  ...[3, 5].map(d=> [`S310 ${d} s nearer O₂`, ['A', 'B', 'O2std'], (p, s)=>{ p[2*s.NP + 1] -= d; }, []]),
  ['S310 × 2', ['O2std'], (p, s)=>{ p[2*s.NP] *= 2; }, []],
];
const slug = name => name.replace(/[^A-Za-z0-9]+/g, '_');

if (!flag('report')){
  const files = loadFiles(DATA, OUT), full = load(OUT, 'R', 'full', 'f');
  const templates = templatesOf(files, full, Object.fromEntries(arg('templates', 'A:2,B:2,O2std:2').split(',').map(x=> x.split(':')).map(([k, v])=> [k, Number(v)])));
  const [cp, cs] = arg('cand').split('::'), EN = [await candidate('', R_SPEC, RUNS), await candidate(cp, cs, RUNS)];
  const synth = templates.map(tp=> synthOf(EN[0], files, tp)), plan = { fits: 0, own: false };
  const only = new RegExp(arg('cases', '.'));
  CASES.forEach(([name, kinds, edit], ci)=>{
    const file = path.join(DIR, `stress-${slug(name)}.json`);
    if (fs.existsSync(file) || !only.test(name)) return;
    const t0 = performance.now(), out = [];
    templates.forEach((tp, ti)=>{
      if (!kinds.includes(tp.kind)) return;
      const s = synth[ti], ms = EN.map(en=> methodOf(en, s.f));
      for (let d = 0; d < K; d++){
        const y = s.draw(p=> edit(p, s), 15485863*(ci + 1) + 7907*ti + 13*d + 1);
        const [r, c] = EN.map((en, k)=> en.E.integrateChromatogram(s.t, y, ms[k], plan));
        const pts = w => JSON.stringify([w.spikes, w.excluded]), one = (a, b)=> a && b && a.p && b.p ? { r: a.cost, c: b.cost, same: pts(a) === pts(b) } : null;
        const wr = r.windows[0], wc = c.windows[0], sd = wr.peaks.map(pk=> pk.sd);
        out.push({ kind: tp.kind, ti, free: { ...one(wr, wc), rbR: !!(wr.diag || {}).s310Rebound, rbC: !!(wc.diag || {}).s310Rebound,
          dA: wr.peaks.map((pk, k)=> (wc.peaks[k].area - pk.area)/sd[k]) },
          held: Object.fromEntries(Object.keys(r.held[0] || {}).map(k=> [k, one(r.held[0][k], c.held[0] && c.held[0][k])])) });
      }
    });
    fs.writeFileSync(file, JSON.stringify({ name, keys: CASES[ci][3], rows: out, ms: performance.now() - t0 }));
    console.log(`${name}: ${out.length} chromatograms, ${e((performance.now() - t0)/1000, 1)} s`);
  });
  process.exit(0);
}

/* --report */
const cmp = xs =>{
  const v = xs.filter(x=> x && x.same && fin(x.r) && fin(x.c)), d = v.map(x=> x.c - x.r), rel = v.map(x=> 1e-6*Math.abs(x.r));
  return { n: v.length, other: xs.filter(x=> x && !x.same).length, better: d.filter((x, i)=> x < -rel[i]).length, worse: d.filter((x, i)=> x > rel[i]).length,
    better1: d.filter(x=> x < -1).length, worse1: d.filter(x=> x > 1).length, sum: sum(d), max: Math.max(0, ...d) };
};
const cell = s => `${s.n}${s.other ? ` (+${s.other} other points)` : ''}: ${s.better}/${s.worse}; ${s.better1}/${s.worse1}; Σ ${e(s.sum, 2)}; worst +${e(s.max, 2)}`;
console.log(`# Stress cases: ${NAME} (C) against R (C better / worse by > 1e−6 of the cost; by > 1; Σ Δcost; C's worst)\n`);
console.log('| case | chromatograms | rebounds R, C | free fits | free fits: largest \\|ΔA\\| / sd (H₂, O₂, S310) | the refits that matter (the gas held) |\n|---|---:|---:|---:|---:|---:|');
for (const f of fs.readdirSync(DIR).filter(x=> x.startsWith('stress-')).sort()){
  const { name, keys, rows } = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  const big = [0, 1, 2].map(k=> Math.max(0, ...rows.map(r=> Math.abs(r.free.dA[k])).filter(fin)));
  console.log(`| ${name} | ${rows.length} | ${rows.filter(r=> r.free.rbR).length}, ${rows.filter(r=> r.free.rbC).length} | ${cell(cmp(rows.map(r=> r.free)))} | ${big.map(v=> e(v, 2)).join(', ')} | ${keys.length ? cell(cmp(rows.flatMap(r=> keys.map(k=> r.held[k])))) : '—'} |`);
}
process.exit(0);

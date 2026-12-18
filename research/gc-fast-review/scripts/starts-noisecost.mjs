/* The noise fits of a candidate against R's, fit by fit (the same chromatograms, pieces and order),
   with their costs: does the warm start reach lower minima, and do they hold larger or smaller areas
   of the gas left out?
     node starts-noisecost.mjs DATA OUT --cand=PATH::SPEC [--per=4] [--fits=10] [--std=3,8,14,17]
   (OUT: gc-fast's runs folder, R's full run there gives each file's noise RMS.) Each engine's module
   is its factory's with fitPeaks wrapped to record each call (its caller, the gas left out, cost,
   χ²ᵣ, areas, excluded zones, evaluations, rebound), written under OUT/engines by its hash; the
   doubles are untouched. The chromatograms: --per of each run file, evenly spaced, and the standards
   --std (1-based), each with its file's noise plan capped at --fits a gas. Paired noise fits on the
   same points (the same excluded zones): C's cost lower or higher by > 1e−6 of it and by > 1 (Δχ² > 2,
   another minimum), and the gas's area moved by more than 1 of the file's noise RMS, crossed with
   which is lower in cost and which area is larger in magnitude. Prints counts only. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { arg, positional, loadFiles, load, candidate, methodOf, R_SPEC, GASES, rms, e } from '../../gc-fast/scripts/lib.mjs';
import { planOf } from '../../gc-speed/scripts/lib.mjs';

const [DATA, OUT] = positional(), PER = Number(arg('per', 4)), FITS = Number(arg('fits', 10)), STD = arg('std', '3,8,14,17').split(',').map(Number);
if (!DATA || !OUT || !arg('cand')){ console.error('node starts-noisecost.mjs DATA OUT --cand=PATH::SPEC [--per=4] [--fits=10] [--std=3,8,14,17]'); process.exit(1); }
const HEAD = 'export function fitPeaks(t, y, win, fitIn, start = null){';
// an engine with fitPeaks recorded (LOG, exported)
async function recorded(en){
  const src = fs.readFileSync(fileURLToPath(en.url), 'utf8'), at = src.indexOf(HEAD);
  if (at < 0 || src.indexOf(HEAD, at + 1) >= 0) throw new Error('fitPeaks not found once');
  const wrap = `export const LOG = [];
${HEAD}
  const r = fitPeaksRec(t, y, win, fitIn, start);
  LOG.push({ ctx: FIT_STATS.ctx, absent: FIT_STATS.absent, cost: r.cost, chi2r: r.chi2r, areas: r.areas.slice(), excl: JSON.stringify([r.spikes, r.excluded]), nfev: r.nfevTotal, rebound: !!(r.diag || {}).s310Rebound });
  return r;
}
function fitPeaksRec(t, y, win, fitIn, start = null){`;
  const out = src.slice(0, at) + wrap + src.slice(at + HEAD.length), file = path.join(OUT, 'engines', `gc-tcd.rec.${createHash('sha1').update(out).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, out);
  return { ...en, E: await import(pathToFileURL(file).href) };
}
const files = loadFiles(DATA, OUT), full = load(OUT, 'R', 'full', 'f');
const [cp, cs] = arg('cand').split('::'), EN = [await recorded(await candidate('', R_SPEC, OUT)), await recorded(await candidate(cp, cs, OUT))];
// each file's noise RMS by gas (R's full run, the pooled pieces)
const RMS = new Map();
full.items.forEach((it, q)=> GASES.forEach(g=>{ const k = `${it.fi}|${g}`; if (!RMS.has(k)) RMS.set(k, []); RMS.get(k).push(...((full.results[q].gases[g] || {}).noise || [])); }));
const jobs = files.flatMap((f, fi)=>{
  const n = f.d.cols.length, plan = planOf(EN[0].E, f.d, f.std), js = f.std ? STD.map(j=> j - 1).filter(j=> j < n) : Array.from({ length: Math.min(PER, n) }, (_, i)=> Math.floor((i + 0.5)*n/Math.min(PER, n)));
  return js.map(j=> ({ fi, j, std: f.std, plan: plan[j].fits ? { ...plan[j], fits: Math.min(plan[j].fits, FITS) } : plan[j] }));
});
const pairs = [];
for (const jb of jobs){
  const f = files[jb.fi], logs = EN.map(en=>{ en.E.LOG.length = 0; en.E.integrateChromatogram(f.d.t, f.d.cols[jb.j], methodOf(en, f), jb.plan); return en.E.LOG.filter(x=> x.ctx === 'noise'); });
  if (logs[0].length !== logs[1].length) throw new Error('the noise fits differ in number');
  logs[0].forEach((a, i)=>{ const b = logs[1][i], k = GASES.indexOf(a.absent); pairs.push({ std: jb.std, a, b, k, s: rms(RMS.get(`${jb.fi}|${a.absent}`)) }); });
}
console.log(`# Noise fits: C against R, paired (${jobs.length} chromatograms, ${PER} a run file and standards #${STD.join(', #')}, at most ${FITS} noise fits a gas)\n`);
console.log('| group | noise fits | other points | C lower / higher (> 1e−6) | by > 1 | Σ Δcost | area moved > 1 RMS | of them: C lower in cost, its \\|area\\| larger; C lower, smaller; C higher, larger; C higher, smaller; same cost | rebounds R, C | evaluations C / R |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const [name, sel] of [['runs, H₂ left out', p=> !p.std && p.k === 0], ['runs, O₂ left out', p=> !p.std && p.k === 1], ['standards, H₂ left out', p=> p.std && p.k === 0], ['standards, O₂ left out', p=> p.std && p.k === 1]]){
  const P = pairs.filter(sel), same = P.filter(p=> p.a.excl === p.b.excl), d = same.map(p=> p.b.cost - p.a.cost), rel = same.map(p=> 1e-6*Math.abs(p.a.cost));
  const big = same.filter(p=> Math.abs(p.b.areas[p.k] - p.a.areas[p.k]) > p.s), cls = p=>{ const dc = p.b.cost - p.a.cost, tol = 1e-6*Math.abs(p.a.cost), lg = Math.abs(p.b.areas[p.k]) > Math.abs(p.a.areas[p.k]); return dc < -tol ? (lg ? 0 : 1) : dc > tol ? (lg ? 2 : 3) : 4; };
  const c = [0, 1, 2, 3, 4].map(v=> big.filter(p=> cls(p) === v).length);
  console.log(`| ${name} | ${P.length} | ${P.length - same.length} | ${d.filter((x, i)=> x < -rel[i]).length} / ${d.filter((x, i)=> x > rel[i]).length} | ${d.filter(x=> x < -1).length} / ${d.filter(x=> x > 1).length} | ${e(d.reduce((s, x)=> s + x, 0), 2)} | ${big.length} (${e(100*big.length/Math.max(1, same.length), 1)} %) | ${c.join('; ')} | ${P.filter(p=> p.a.rebound).length}, ${P.filter(p=> p.b.rebound).length} | ${e(P.reduce((x, p)=> x + p.b.nfev, 0)/P.reduce((x, p)=> x + p.a.nfev, 0), 3)} |`);
}
process.exit(0);

/* A stored run made again from the code in this tree: are the candidate's results the stored
   ones, to the bit? (The study's runs were made from a snapshot of its scripts since deleted.)
     node solver-same.mjs DATA OUT --tag=TAG [--engine=PATH] [--every=10]
   Every --every-th chromatogram of the full set is integrated again in this thread by TAG's spec
   on --engine (default gc-fast-solver's engine.mjs), with its file's noise plan, and compared
   with OUT/TAG's full run: the free window's vector, cost and areas, each gas's noise areas, the
   refits' vectors, by Object.is. Prints counts only. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { arg, positional, loadFiles, load, metaOf, candidate, jobsOf, slim } from '../../gc-fast/scripts/lib.mjs';

const [DATA, OUT] = positional(), TAG = arg('tag'), EVERY = Number(arg('every', 10));
const EN = arg('engine', path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../gc-fast-solver/scripts/engine.mjs'));
if (!DATA || !OUT || !TAG){ console.error('node solver-same.mjs DATA OUT --tag=TAG [--engine=PATH] [--every=10]'); process.exit(1); }
const files = loadFiles(DATA, OUT), full = load(OUT, TAG, 'full', 'f'), en = await candidate(EN, metaOf(OUT, TAG).spec, OUT);
const qs = full.items.map((_, q)=> q).filter(q=> q % EVERY === 0), jobs = jobsOf(en, files, qs.map(q=> full.items[q]));
const same = (a, b)=> JSON.stringify(a, (k, v)=> typeof v === 'number' && !Number.isFinite(v) ? String(v) : v) === JSON.stringify(b, (k, v)=> typeof v === 'number' && !Number.isFinite(v) ? String(v) : v);
const eq = (a, b)=> a.length === b.length && Array.from(a).every((v, i)=> Object.is(v, b[i]));
let ok = 0;
const bad = [];
qs.forEach((q, u)=>{
  const j = jobs[u], r = slim(en.E.integrateChromatogram(j.t, j.y, j.method, j.plan)), s = full.results[q];
  const w = r.windows[0], v = s.windows[0];
  const parts = { free: eq(w.p, v.p) && Object.is(w.cost, v.cost), noise: ['h2', 'o2'].every(g=> eq((r.gases[g] || {}).noise || [], (s.gases[g] || {}).noise || [])),
    held: same(Object.keys(r.held[0] || {}), Object.keys(s.held[0] || {})) && Object.keys(r.held[0] || {}).every(k=> eq(r.held[0][k].p, s.held[0][k].p)) };
  if (Object.values(parts).every(Boolean)) ok++; else bad.push(`${files[full.items[q].fi].name.slice(0, 10)} #${full.items[q].j + 1}: ${Object.entries(parts).filter(([, x])=> !x).map(([k])=> k).join(', ')}`);
});
console.log(`${TAG} (${metaOf(OUT, TAG).spec}) on ${path.relative(process.cwd(), EN)}: ${ok} of ${qs.length} chromatograms the stored results to the bit${bad.length ? `; differ: ${bad.join('; ')}` : ''}`);
process.exit(0);

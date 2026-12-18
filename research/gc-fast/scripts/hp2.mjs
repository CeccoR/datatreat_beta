/* The references gate v2 reads (README "Gate v2"): R's noise fits × m on every run file and every
   standard (the high-precision reference, hp), and R's noise fits run to convergence (the tight
   reference), each set of chromatograms in its own file of DIR:
     node hp2.mjs DATA OUT DIR --name=NAME --files=REGEX [--mult=4] [--skip-quick] [--ctx=JSON] [--workers=4]
     node hp2.mjs DATA OUT DIR --name=NAME --from=FILE [--files=REGEX]
   The first form integrates the chromatograms of the files matching REGEX (--skip-quick: less the
   quick subset's standards) as the app does, R's engine with each chromatogram's noise fits × m (the
   plan's own pieces first, then m − 1 sets more, drawn in the same order); --ctx is merged into the
   noise fits' options (fit.x.ctx.noise: {"tol":{"ftol":1e-10,"xtol":1e-10,"gtol":1e-10}} for the
   tight reference, m 1). The second imports such a run made before: gate.mjs's R/hp part or
   R-hpPt's (gc-fast's layout: items, mult, noise) or gc-fast-review's noise-hp.mjs file (files of
   items), the chromatograms of the files matching REGEX. Kept: DIR/NAME.bin.gz, { name, spec, ctx,
   mult, items: [{ fi, j }], noise: [{ h2, o2 }] }; a name already there is not made again. Set 0 of
   every chromatogram is checked against R's full run (the plan's pieces: the same to the bit).
   DIR holds results of the user's data: keep it outside the repository. Prints counts and times. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import zlib from 'node:zlib';
import { arg, flag, positional, loadFiles, itemsOf, itemKey, candidate, integrate, jobsOf, load, R_SPEC, GASES, sum, e } from './lib.mjs';

const [DATA, OUT, DIR] = positional(), name = arg('name'), re = new RegExp(arg('files', '.')), W = Number(arg('workers', 4));
if (!DATA || !OUT || !DIR || !name){ console.error('node hp2.mjs DATA OUT DIR --name=NAME (--files=REGEX [--mult=4] [--skip-quick] [--ctx=JSON] | --from=FILE [--files=REGEX])'); process.exit(1); }
const file = path.join(DIR, `${name}.bin.gz`);
if (fs.existsSync(file)){ console.log(`${name}: kept already`); process.exit(0); }
const files = loadFiles(DATA, OUT), quick = new Set(itemsOf(files, 'q').map(itemKey));
const read = f => v8.deserialize(zlib.gunzipSync(fs.readFileSync(f)));
let out;
if (arg('from')){
  const src = read(arg('from')), at = new Map(files.map((f, fi)=> [f.name, fi]));
  // noise-hp.mjs's files of items, or gc-fast's items with their noise
  const rows = src.files ? src.files.flatMap(f=> f.items.map(x=> ({ it: { fi: at.get(f.name), j: x.j }, noise: x.noise })))
    : src.items.map((it, u)=> ({ it, noise: src.noise[u] }));
  const keep = rows.filter(x=> x.noise && re.test(files[x.it.fi].name));
  out = { name, spec: src.spec || R_SPEC, ctx: src.ctx || {}, mult: src.mult, from: path.basename(arg('from')), items: keep.map(x=> x.it), noise: keep.map(x=> x.noise) };
} else {
  const mult = Number(arg('mult', 4)), ctx = JSON.parse(arg('ctx', '{}')), en = await candidate('', R_SPEC, OUT);
  if (Object.keys(ctx).length){ const x = en.method.fit.x; x.ctx = { ...x.ctx, noise: { ...(x.ctx || {}).noise, ...ctx } }; }
  const its = itemsOf(files, 'f').filter(it=> re.test(files[it.fi].name) && !(flag('skip-quick') && quick.has(itemKey(it))));
  const r = await integrate(en.url, jobsOf(en, files, its, { mult }), W);
  out = { name, spec: R_SPEC, ctx, mult, items: its, noise: r.results.map(x=> x && x.gases ? Object.fromEntries(GASES.map(g=> [g, (x.gases[g] && x.gases[g].noise) || []])) : null), cpu: sum(r.cpu.filter(Number.isFinite))/1000, wall: r.ms/1000 };
}
// set 0 against R's full run: the plan's own pieces, the same to the bit
const R = load(OUT, 'R', 'full', 'f'), atR = new Map(R.items.map((it, q)=> [itemKey(it), q]));
let n = 0, same = 0;
out.items.forEach((it, u)=>{
  const r = R.results[atR.get(itemKey(it))];
  for (const g of GASES){
    const a = (r && r.gases[g] && r.gases[g].noise) || [], b = (out.noise[u] && out.noise[u][g]) || [];
    for (let i = 0; i < a.length && i < b.length; i++){ n++; same += Object.is(a[i], b[i]); }
  }
});
fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(file, zlib.gzipSync(v8.serialize(out)));
const areas = sum(out.noise.map(x=> x ? x.h2.length + x.o2.length : 0));
console.log(`${name}: ${out.items.length} chromatograms (${[...new Set(out.items.map(it=> files[it.fi].name.slice(0, 10)))].join(', ')}), × ${out.mult}${Object.keys(out.ctx).length ? `, ctx ${JSON.stringify(out.ctx)}` : ''}, ${areas} noise areas; set 0 the same to the bit as R's full run in ${same} of ${n}${out.cpu ? `; cpu ${e(out.cpu, 1)} s, wall ${e(out.wall, 1)} s` : ''}`);
process.exit(0);

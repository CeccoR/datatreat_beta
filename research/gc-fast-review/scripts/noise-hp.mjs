/* A run's noise fits × m on some run files (the high-precision noise areas of noise.md §2), kept in
   OUT for noise-tshift.mjs --hp:
     node noise-hp.mjs DATA G OUT --name=NAME --files=REGEX [--mult=8] [--engine=PATH] [--spec=SPEC] [--ctx=JSON] [--workers=1]
   G: gc-fast's runs folder (its data.bin: the user's files as gc-fast reads them); --engine, --spec: a
   candidate as gc-fast's ref.mjs takes it (gc-p2d-speed's engine.mjs and R's spec by default); --ctx: a
   JSON object merged into method.fit.x.ctx.noise (fit-core's options for the noise fits alone, e.g.
   {"tol":{"ftol":1e-10}}: a tighter reference). Each chromatogram of the files is integrated as the app
   does with its plan's noise fits × m (the pieces drawn in the same order: the first K are the plan's
   own, then m − 1 more sets of K), on gc-fast's pool (one worker by default). Kept: OUT/NAME.bin.gz,
   { spec, ctx, mult, files: [{ name, items: [{ j, own, free: { h2, o2 }, noise: { h2: [K·m], o2 } }] }],
   cpu }. OUT holds results of the user's data: keep it outside the repository. Prints counts and times. */
import path from 'node:path';
import { arg, positional, loadFiles, itemsOf, candidate, integrate, jobsOf, sum, e, R_SPEC, GASES } from '../../gc-fast/scripts/lib.mjs';
import { saveGz } from './noise-lib.mjs';

const [DATA, G, OUT] = positional(), name = arg('name'), re = new RegExp(arg('files', '^$')), mult = Number(arg('mult', 8)), W = Number(arg('workers', 1));
if (!DATA || !G || !OUT || !name){ console.error('node noise-hp.mjs DATA G OUT --name=NAME --files=REGEX [--mult=8] [--engine=PATH] [--spec=SPEC] [--ctx=JSON] [--workers=1]'); process.exit(1); }
const files = loadFiles(DATA, G), en = await candidate(arg('engine', ''), arg('spec', R_SPEC), path.join(OUT));
const ctx = JSON.parse(arg('ctx', '{}'));
if (Object.keys(ctx).length){ const x = en.method.fit.x; x.ctx = { ...x.ctx, noise: { ...(x.ctx || {}).noise, ...ctx } }; }
const its = itemsOf(files, 'f').filter(it=> !files[it.fi].std && re.test(files[it.fi].name));
const t0 = performance.now(), r = await integrate(en.url, jobsOf(en, files, its, { mult }), W);
const out = [];
its.forEach((it, u)=>{
  const f = files[it.fi], x = r.results[u];
  if (!out.length || out[out.length - 1].name !== f.name) out.push({ name: f.name, items: [] });
  const g = x && x.gases ? x.gases : {};
  out[out.length - 1].items.push({ j: it.j, own: !!(x && x.own), free: Object.fromEntries(GASES.map(k=> [k, g[k] ? g[k].area : NaN])),
    noise: Object.fromEntries(GASES.map(k=> [k, g[k] && g[k].noise ? g[k].noise : []])) });
});
saveGz(OUT, name, { spec: en.spec, ctx, mult, files: out, cpu: r.cpu });
const nAreas = out.reduce((s, f)=> s + f.items.reduce((q, x)=> q + x.noise.h2.length + x.noise.o2.length, 0), 0);
console.log(`${name} (${en.spec}${Object.keys(ctx).length ? `, noise ctx ${JSON.stringify(ctx)}` : ''}, noise fits ×${mult}): ${out.length} files, ${its.length} chromatograms, ${nAreas} noise areas; cpu ${e(sum(r.cpu.filter(Number.isFinite))/1000, 1)} s, wall ${e((performance.now() - t0)/1000, 1)} s`);
process.exit(0);

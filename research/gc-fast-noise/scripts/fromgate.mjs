/* A run of gc-fast's ref.mjs (OUT/TAG/full.f.bin.gz, or its hp part with the full part's free
   areas) written in run.mjs's layout (OUT2/NAME.bin: [{ name, std, results }], each result's gases
   with their free area and noise areas, and whether it is on its own), so that paired.mjs and
   hp.mjs read it:
     node fromgate.mjs DATA GATEOUT OUT2 TAG NAME [--part=full|hp] [--quick] [--hp-items=TAG2]
   With --part=hp only the hp part's chromatograms are kept (its files' and standards'), their noise
   areas the hp's (× its mult), their free areas and own flags the full part's; with --hp-items, the
   full part's chromatograms that TAG2's hp part has (to pair a candidate's run with R's hp). Writes the user's
   results to OUT2: keep it outside the repository. Prints counts only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { loadFiles, load, itemKey, GASES, arg, flag, positional } from '../../gc-fast/scripts/lib.mjs';

const [DATA, GOUT, OUT2, TAG, NAME] = positional(), part = arg('part', 'full'), mode = flag('quick') ? 'q' : 'f';
if (!NAME){ console.error('node fromgate.mjs DATA GATEOUT OUT2 TAG NAME [--part=full|hp] [--quick] [--hp-items=TAG2]'); process.exit(1); }
const files = loadFiles(DATA, GOUT), full = load(GOUT, TAG, 'full', mode), hp = part === 'hp' ? load(GOUT, TAG, 'hp', mode) : null;
const like = arg('hp-items', ''), at = new Map(full.items.map((it, q)=> [itemKey(it), q]));
const its = hp ? hp.items : like ? load(GOUT, like, 'hp', mode).items : full.items;
const byFile = new Map();
its.forEach((it, u)=>{
  const r = full.results[at.get(itemKey(it))];
  if (!r || !r.gases) return;
  const gases = Object.fromEntries(GASES.filter(g=> r.gases[g]).map(g=> [g, { area: r.gases[g].area, ...(hp ? { noise: (hp.noise[u] && hp.noise[u][g]) || [] } : r.gases[g].noise ? { noise: r.gases[g].noise } : {}) }]));
  if (!byFile.has(it.fi)) byFile.set(it.fi, []);
  byFile.get(it.fi).push({ r: { gases, own: !!r.own, diag: r.diag, windows: r.windows }, cpu: full.cpu[at.get(itemKey(it))] });
});
const out = [...byFile].map(([fi, rs])=> ({ name: files[fi].name, std: files[fi].std, results: rs.map(x=> x.r), ms: rs.map(x=> x.cpu) }));
fs.writeFileSync(path.join(OUT2, `${NAME}.bin`), v8.serialize(out));
console.log(`${NAME}: ${TAG}'s ${part} part (${mode === 'q' ? 'quick' : 'full'}), ${out.length} files, ${out.reduce((s, f)=> s + f.results.length, 0)} chromatograms`);

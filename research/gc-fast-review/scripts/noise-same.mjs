/* Two of gc-fast's runs of the same chromatograms compared bit for bit (noise.md §1: the study's
   stored run of a candidate against this review's own run of it):
     node noise-same.mjs G TAG1 TAG2 [--part=full] [--quick]
   For the full part: each chromatogram's free fit (its window's vector), its noise areas by gas,
   its refits' vectors and its decided gases (area, T, U, det); for a twin part: the free windows'
   vectors. Prints counts only. */
import { arg, flag, positional, load, GASES } from '../../gc-fast/scripts/lib.mjs';

const [G, A, B] = positional(), part = arg('part', 'full'), mode = flag('quick') ? 'q' : 'f';
if (!G || !B){ console.error('node noise-same.mjs G TAG1 TAG2 [--part=full] [--quick]'); process.exit(1); }
const a = load(G, A, part, mode), b = load(G, B, part, mode);
const same = (x, y)=> x.length === y.length && x.every((v, i)=> Object.is(v, y[i]));
const vec = w => (w && w.p) || [];
const c = { items: a.items.length, free: 0, noise: 0, noiseOf: 0, held: 0, heldOf: 0, decided: 0, decidedOf: 0 };
if (part === 'full'){
  a.results.forEach((r, q)=>{
    const s = b.results[q];
    c.free += same(vec(r.windows[0]), vec(s.windows[0]));
    for (const g of GASES){
      const x = (r.gases[g] || {}).noise || [], y = (s.gases[g] || {}).noise || [];
      c.noiseOf += x.length; c.noise += x.filter((v, i)=> Object.is(v, y[i])).length;
      const d = a.decided[q] && a.decided[q][g], e = b.decided[q] && b.decided[q][g];
      if (d){ c.decidedOf++; c.decided += !!e && ['area', 'T', 'U', 'det'].every(k=> Object.is(d[k], e[k])); }
    }
    const h = (r.held && r.held[0]) || {}, k = (s.held && s.held[0]) || {};
    for (const key of Object.keys(h)){ c.heldOf++; c.held += !!k[key] && same(vec(h[key]), vec(k[key])); }
  });
  console.log(`${A} against ${B} (${part}): ${c.items} chromatograms; free fits the same ${c.free}; noise areas the same ${c.noise} of ${c.noiseOf}; refits the same ${c.held} of ${c.heldOf}; decided gases the same ${c.decided} of ${c.decidedOf}`);
} else {
  a.windows.forEach((w, q)=>{ c.free += same(vec(w), vec(b.windows[q])); });
  console.log(`${A} against ${B} (${part}): ${c.items} chromatograms; free windows the same ${c.free}`);
}
process.exit(0);

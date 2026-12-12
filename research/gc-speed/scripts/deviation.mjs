/* How far a variant that is not bit-identical moves the results (run.mjs --save of each): per
   gas, the free fit's area (largest relative change where |area| ≥ 10, largest absolute change
   below), the threshold T, the detections that flip, the noise areas; the evaluations the fits
   took. Over the files both runs hold.
     node deviation.mjs OUT --a=TAG --b=TAG
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { decideSeries } from '../../../gc-tcd.js';
import { fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
if (!OUT || !arg('a') || !arg('b')){ console.error('node deviation.mjs OUT --a=TAG --b=TAG'); process.exit(1); }
const read = tag => v8.deserialize(fs.readFileSync(path.join(OUT, `${tag}.bin`)));
const A = read(arg('a')), B = read(arg('b'));
const st = {}, at = g => st[g] || (st[g] = { n: 0, moved: 0, rel: 0, big: 0, abs: 0, T: 0, flips: 0, noise: 0 });
let n = 0, nfevA = 0, nfevB = 0;
for (const fb of B){
  const fa = A.find(x=> x.name === fb.name);
  if (!fa) continue;
  const k = fb.results.length, da = decideSeries(fa.results.slice(0, k)), db = decideSeries(fb.results);
  for (let c = 0; c < k; c++){
    n++;
    nfevA += fa.results[c].windows[0].nfevTotal; nfevB += fb.results[c].windows[0].nfevTotal;
    for (const g of Object.keys(db[c].gases)){
      const x = da[c].gases[g], y = db[c].gases[g], s = at(g);
      s.n++;
      if (!Object.is(x.free, y.free)) s.moved++;
      const d = Math.abs(x.free - y.free);
      if (Number.isFinite(d) && Math.abs(x.free) >= 10){ s.rel = Math.max(s.rel, d/Math.abs(x.free)); if (d > 1e-3*Math.abs(x.free)) s.big++; }
      else if (Number.isFinite(d)) s.abs = Math.max(s.abs, d);
      if (Number.isFinite(x.T) && x.T > 0) s.T = Math.max(s.T, Math.abs(x.T - y.T)/x.T);
      if (x.det !== y.det) s.flips++;
      (x.noise || []).forEach((v, i)=>{ s.noise = Math.max(s.noise, Math.abs(v - y.noise[i])); });
    }
  }
}
console.log(`${n} chromatograms`);
for (const [g, s] of Object.entries(st)) console.log(`${g}: free area moved in ${s.moved}/${s.n}, by ≤ ${s.rel.toExponential(1)} relative where |area| ≥ 10 (by more than 0.1 % in ${s.big}), ≤ ${fmt(s.abs, 3)} absolute below; T by ≤ ${s.T.toExponential(1)} relative; detections flipped ${s.flips}; noise areas by ≤ ${fmt(s.noise, 3)}`);
console.log(`evaluations: ${nfevA} → ${nfevB} (${fmt(100*(nfevB - nfevA)/nfevA, 2)} %)`);

/* Two runs compared bit for bit, fitPeaks's diag (this study's, fit-core.part.js) left out: that the
   spliced copy with no option gives the app's engine's doubles.
     node check.mjs OUT A B */
import { compare } from '../../gc-speed/scripts/lib.mjs';
import { load } from './lib.mjs';

const [OUT, A, B] = process.argv.slice(2);
const strip = v => Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' && !ArrayBuffer.isView(v)
  ? Object.fromEntries(Object.entries(v).filter(([k])=> k !== 'diag').map(([k, x])=> [k, strip(x)])) : v;
const a = load(OUT, A), b = load(OUT, B);
let diff = 0, n = 0;
a.forEach((f, i)=> f.results.forEach((r, j)=>{ n++; const c = compare(strip(r), strip(b[i].results[j])); if (!c.same){ diff++; if (diff <= 3) console.log(`${f.name} #${j + 1}: ${c.first}`); } }));
console.log(diff ? `${diff} of ${n} results differ` : `all ${n} results the same to the bit`);

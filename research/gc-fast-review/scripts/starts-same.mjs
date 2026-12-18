/* Two runs of one candidate (gc-fast's ref.mjs parts, each in its own runs folder) compared part by
   part, the times left out: is a rerun the same to the bit?
     node starts-same.mjs OUT_A TAG_A OUT_B TAG_B [--mode=f]
   For each part both hold: how many chromatograms' results (full: the result and its decided gases;
   twins: the free window and the refits; synth: the decided gases) are identical. Prints counts only. */
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { arg, positional, load } from '../../gc-fast/scripts/lib.mjs';

const [OA, TA, OB, TB] = positional(), mode = arg('mode', 'f');
if (!OA || !TA || !OB || !TB){ console.error('node starts-same.mjs OUT_A TAG_A OUT_B TAG_B [--mode=f]'); process.exit(1); }
const parts = fs.readdirSync(path.join(OA, TA)).filter(f=> f.endsWith(`.${mode}.bin.gz`) && fs.existsSync(path.join(OB, TB, f))).map(f=> f.split('.')[0]);
// each part's per-chromatogram records, the times left out
const records = (O, T, part)=>{
  const x = load(O, T, part, mode);
  if (part === 'full') return x.results.map((r, q)=> [r, x.decided[q]]);
  if (part === 'synth') return x.results;
  return x.windows.map((w, q)=> [w, x.held ? x.held[q] : null]);
};
for (const part of parts){
  const a = records(OA, TA, part), b = records(OB, TB, part), same = a.filter((v, q)=> isDeepStrictEqual(v, b[q])).length;
  console.log(`${part}: ${same} of ${a.length} the same${a.length === b.length ? '' : ` (${b.length} in ${TB})`}`);
}
process.exit(0);

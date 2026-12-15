/* The least-squares problems of an integration, kept for replay.mjs: the chromatograms jobs.mjs
   picks (gc-p2d-speed's bench set: `per` of each file, the noise fits capped at `fits` a gas) are
   integrated by R (engine.mjs's R_SPEC with capture), and each fitPeaks call (the free fit, the noise
   fits, the refits; S310's rebound inside its call) is kept with its inputs:
     node capture.mjs DATA OUT [--per=2] [--fits=4] [--split2=REGEX] [--save=problems]
   OUT/SAVE.bin holds the user's data (the windows' points): keep OUT outside the repository.
   Prints counts only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { engine, R_SPEC } from './engine.mjs';
import { jobsOf, methodAt, arg } from '../../gc-p2d-speed/scripts/jobs.mjs';

const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
if (!DATA || !OUT){ console.error('node capture.mjs DATA OUT [--per=2] [--fits=4] [--split2=REGEX] [--save=problems]'); process.exit(1); }
const en = await engine(`${R_SPEC},capture`, path.join(OUT, 'engines'));
const jobs = jobsOf(DATA, en.E, { per: Number(arg('per', 2)), fits: Number(arg('fits', 4)), re2: new RegExp(arg('split2', '^$')) });
const list = [];
jobs.forEach((j, c)=>{
  en.E.CAPTURE.list = [];
  en.E.integrateChromatogram(j.t, j.y, methodAt(en, j.split), j.plan);
  for (const p of en.E.CAPTURE.list) list.push({ ...p, chrom: c, std: j.std });
});
fs.writeFileSync(path.join(OUT, `${arg('save', 'problems')}.bin`), v8.serialize(list));
const by = {};
for (const p of list) by[`${p.std ? 'standards' : 'runs'} ${p.ctx}`] = (by[`${p.std ? 'standards' : 'runs'} ${p.ctx}`] || 0) + 1;
console.log(`${jobs.length} chromatograms, ${list.length} fitPeaks calls:`, by);

/* The pool's scheduling, replayed from the times a run measured (run.mjs --save: each
   chromatogram's time in its worker): each file alone (one call a file) and a whole project in
   one call (the app's job, v578), on W workers taking the chromatograms in order as the pool does,
   or longest first; the idle the end of a call leaves, against the time the work itself takes.
     node schedule.mjs OUT --tag=TAG [--workers=3,4] [--scale=1]
   --scale: every time multiplied (a faster engine). Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const tag = arg('tag'), Ws = arg('workers', '3,4').split(',').map(Number), scale = Number(arg('scale', 1));
if (!OUT || !tag){ console.error('node schedule.mjs OUT --tag=TAG [--workers=3,4] [--scale=1]'); process.exit(1); }
const files = v8.deserialize(fs.readFileSync(path.join(OUT, `${tag}.bin`)));

// The wall time of jobs (ms each) on W workers, each taking the next as it ends one.
function wall(ms, W){
  const free = new Array(W).fill(0);
  for (const m of ms){ let k = 0; for (let i = 1; i < W; i++) if (free[i] < free[k]) k = i; free[k] += m; }
  return Math.max(...free);
}
const lpt = ms => ms.slice().sort((a, b)=> b - a);
const s = ms => ms.map(v=> v*scale);
console.log(`file (measured wall on 3 workers) | per W: in order, longest first, the work alone (cpu/W); s`);
for (const f of files){
  const ms = s(f.ms), cpu = ms.reduce((q, v)=> q + v, 0);
  console.log(`${f.name.slice(0, 40).padEnd(40)} ${fmt(f.wall/1000).padStart(6)} | ${Ws.map(W=> `W ${W}: ${fmt(wall(ms, W)/1000).padStart(6)} ${fmt(wall(lpt(ms), W)/1000).padStart(6)} ${fmt(cpu/W/1000).padStart(6)}`).join(' | ')}`);
}
const all = s(files.flatMap(f=> f.ms)), cpu = all.reduce((q, v)=> q + v, 0);
console.log(`\nproject, one call a file: ${Ws.map(W=> `W ${W} ${fmt(files.reduce((q, f)=> q + wall(s(f.ms), W), 0)/1000)} s`).join(', ')}`);
console.log(`project, one call (the app's job): ${Ws.map(W=> `W ${W} ${fmt(wall(all, W)/1000)} s (longest first ${fmt(wall(lpt(all), W)/1000)}, the work alone ${fmt(cpu/W/1000)})`).join(', ')}`);
console.log(`chromatograms ${all.length}, time each: median ${fmt(all.slice().sort((a, b)=> a - b)[all.length >> 1]/1000, 2)} s, max ${fmt(Math.max(...all)/1000, 2)} s`);

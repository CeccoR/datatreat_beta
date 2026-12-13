/* The variants against the app's engine on synthetic chromatograms only (the repository's kind
   of fixture): whole chromatograms drawn from the model as tests/gctcd-engine.test.mjs draws them
   (0–600 s at 0.2 s, the window's peaks and step, the system peaks and other gases, a sloping
   baseline, seeded white noise), over the cases the engine branches on: no gas, weak and strong
   gases, an electrical spike, a narrow glitch (excluded by the robust pass), a noisier
   chromatogram (on its own), one that ends before the window, and standards each on their own.
   Every result and every decision compared bit for bit.
     node golden.mjs OUT --variant=a,b [--workers=4] */
import path from 'node:path';
import { integrateMany } from '../../../gc-tcd-pool.js';
import { loadEngine, workerOf, compare, now, fmt } from './lib.mjs';
import { pick } from './variants.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const names = arg('variant', '').split(',').filter(Boolean), W = Number(arg('workers', 4));
if (!OUT || !names.length){ console.error('node golden.mjs OUT --variant=a,b [--workers=4]'); process.exit(1); }
const A = await loadEngine([], path.join(OUT, 'engines')), B = await loadEngine(pick(names), path.join(OUT, 'engines'));
const G = A.E;

// the tests' generator and shapes
function normal(seed){
  let s = seed >>> 0;
  const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
  return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
}
const shape = (a, mu)=> ({ A: a, mu, sigma: 0.5, dmu: 0.35, fc: 0.25, tau1: 0.7, tau2: 4.0, w2: 0.06 });
const TW = Array.from({ length: 3001 }, (_, i)=> i/5);
const OTHERS = [[300, 310.1], [400, 265], [3000, 334], [1500, 150]].map(([a, mu])=> G.peakShape(TW, shape(a, mu)));
function whole({ h2 = 0, o2 = 800, noise = 1, seed = 1, spike = null, glitch = null, end = Infinity } = {}){
  const z = normal(seed), H = G.peakShape(TW, shape(h2, 287.0)), O = G.peakShape(TW, shape(o2, 302.0));
  return TW.map((t, i)=>{
    if (t > end) return NaN;
    let v = -5000 + 0.3*(t - 300) + G.step(t, -12, 305.6, 0.8) + H[i] + O[i] + OTHERS.reduce((q, p)=> q + p[i], 0) + noise*z();
    if (spike != null && Math.abs(t - spike) < 0.05) v += 150;
    if (glitch != null && Math.abs(t - glitch) < 0.5) v += 400*(1 - Math.abs(t - glitch)/0.5);
    return v;
  });
}
const series = [
  { h2: 0, o2: 0, seed: 1 }, { h2: 12, o2: 6, seed: 2 }, { h2: 40, o2: 800, seed: 3 }, { h2: 2000, o2: 30, seed: 4, spike: 295 },
  { h2: 600, o2: 1500, seed: 5, glitch: 281 }, { h2: 5000, o2: 0, seed: 6, noise: 2.2 }, { h2: 0, o2: 300, seed: 7, end: 320 }, { h2: -15, o2: 2000, seed: 8 },
];
const stds = [{ h2: 8000, o2: 0, seed: 21 }, { h2: 0, o2: 4000, seed: 22 }, { h2: 30, o2: 15, seed: 23, glitch: 300 }];
const cases = [
  { name: 'series', cols: series.map(whole), plan: E => E.noisePlan(TW, series.map(whole)) },
  { name: 'standards', cols: stds.map(whole), plan: E => stds.map(o=> ({ ...E.noisePlan(TW, [whole(o)])[0], own: true })) },
  { name: 'no plan', cols: series.slice(0, 4).map(whole), plan: ()=> [null, null, null, null] },
];
let bad = 0;
const seen = { spikes: 0, excluded: 0, restarted: 0, refits: 0, own: 0, beyond: 0 };
for (const c of cases){
  const run = async ({ E, url })=>{ const plan = c.plan(E), t0 = now(); const r = await integrateMany(c.cols.map((y, j)=> ({ t: TW, y, plan: plan[j] })), { workers: W, makeWorker: workerOf(url) }); return { r: r.results, ms: now() - t0, E }; };
  const a = await run(A), b = await run(B);
  const raw = a.r.map((x, j)=> compare(x, b.r[j])), dec = compare(G.decideSeries(a.r), b.E.decideSeries(b.r));
  const n = raw.filter(x=> !x.same).length;
  if (n || !dec.same) bad++;
  a.r.forEach(r=>{
    const w = r.windows[0];
    seen.spikes += w.spikes.length > 0; seen.excluded += w.excluded.length > 0; seen.restarted += !!w.restarted; seen.beyond += !!w.beyondData;
    seen.refits += r.held && r.held[0] ? Object.keys(r.held[0]).length : 0; seen.own += !!r.own;
  });
  console.log(`${c.name.padEnd(10)} ${c.cols.length} chromatograms: ${n ? `${n} differ (first ${raw.find(x=> !x.same).first})` : 'every result the same'}, decisions ${dec.same ? 'the same' : 'differ'}; ${fmt(a.ms/1000)} s → ${fmt(b.ms/1000)} s`);
}
console.log(`branches taken (chromatograms; refits: fits): ${Object.entries(seen).map(([k, v])=> `${k} ${v}`).join(', ')}`);
console.log(bad ? `${pick(names).map(v=> v.name).join(' + ')}: DIFFERENT in ${bad} cases` : `${pick(names).map(v=> v.name).join(' + ')}: bit-identical on every synthetic case`);
process.exit(bad ? 1 : 0);

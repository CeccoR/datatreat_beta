/* Shared helpers: the user's pairs read with the app's own readers, and statistics.
   Nothing here holds a path to the user's files: the data folder is an argument. */
import fs from 'node:fs';
import path from 'node:path';
import { readTcd } from '../../../gc-tcd-read.js';
import { readGc } from '../../../gc-model.js';
import { decodeText } from '../../../textdata.js';

/* Every <stem>_TCD.csv of `dir` with its table <stem>.csv (or "<stem> (1).csv"), read as the
   app reads them. `cal`: the pair whose stem starts with calPrefix (the standards). */
export function loadPairs(dir, { calPrefix = 'CALS' } = {}){
  const txt = f => decodeText(new Uint8Array(fs.readFileSync(path.join(dir, f))));
  const files = fs.readdirSync(dir);
  return files.filter(f=> /_TCD\.csv$/i.test(f)).sort().map(f=>{
    const stem = f.replace(/_TCD\.csv$/i, '');
    const tab = files.find(x=> x !== f && (x === stem + '.csv' || x === stem + ' (1).csv'));
    const d = readTcd(txt(f)), t = tab ? readGc(txt(tab), true) : null;
    return { name: stem, d, t: t && !t.error ? t : null, cal: stem.startsWith(calPrefix) };
  });
}

export const fin = Number.isFinite;
export const mean = a =>{ const b = a.filter(fin); return b.reduce((s, v)=> s + v, 0)/b.length; };
export const sd = a =>{ const b = a.filter(fin), m = mean(b); return Math.sqrt(b.reduce((s, v)=> s + (v - m)**2, 0)/(b.length - 1)); };
export const quant = (a, p)=>{
  const s = a.filter(fin).sort((x, y)=> x - y);
  if (!s.length) return NaN;
  const h = (s.length - 1)*p, lo = Math.floor(h);
  return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo])*(h - lo);
};
export const med = a => quant(a, 0.5);
export const rms = a => Math.sqrt(mean(a.map(v=> v*v)));
export const fmt = (v, d = 2)=> fin(v) ? v.toFixed(d) : '—';
// A seeded generator (LCG) and its normal deviates (Box–Muller), as the engine's tests use.
export function rng(seed){
  let s = seed >>> 0;
  const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
  return { u, n: ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()) };
}
// A JSON file written with NaN as null, read back with null as NaN.
export const save = (file, obj)=> fs.writeFileSync(file, JSON.stringify(obj));
export const load = file => JSON.parse(fs.readFileSync(file, 'utf8'), (k, v)=> v === null ? NaN : v);

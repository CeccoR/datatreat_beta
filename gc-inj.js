/* =========================================================
   GC — THE INTEGRATION CARD'S INJECTION METHODS (v631), with no page (tests/gcinj.test.mjs calls
   them in Node): the GC method's injection (its four numbers), the carrier gas as the GC software
   is told it (declared) and as it is (real) and the correction between them, the methods a card
   holds (Standard, today's, and the user's own, made in its Options window, gc-opts.js; no name is
   read from the files) and which of its files each one integrates, as a project holds them; and the
   injection the engine is handed. gc-integ-model.js builds the card's method on them.

   THE GAS CORRECTION. The loop is swept by the inlet's whole flow F = column × (1 + split) +
   purge, which the GC software meters with a thermal mass-flow sensor calibrated for the gas it is
   told: F_real = F_shown × K_real / K_declared, K a gas's thermal mass-flow factor relative to N₂
   (CARRIERS). Each gas's τ₁ is drawn to the loop's washout (gc-tcd.js, ln τ₁ ~ N(ln(V/F), 0.1)),
   whose centre is anchored where the engine's prior was calibrated, on the user's instrument (N₂
   declared, argon real: τ₁ 0.94–1.08 V/F as shown): centre = 1.40 × V/F_real = V/F as shown ×
   1.40 × K_declared / K_real. So 1 × V/F as shown for N₂ declared with argon real, the stirred loop
   at 1.79 atm and 100 °C (research/gc-pulse-physics §8.4: 1.43 V/F_real) where the declared gas is
   the real one. An inference, checked only for N₂ declared with argon real. The engine is handed
   it as an effective injection (effective): the flows (column, purge) scaled so that its V/F is
   that centre, the loop and the split as shown; the engine itself (gc-tcd.js) is unchanged, and
   for N₂ declared with argon real its method is today's to the byte: the same results' keys.
========================================================= */
import { DEFAULT_METHOD, loopTime } from './gc-tcd.js';

const fin = v => Number.isFinite(v);
/* The GC method's injection (v627, gc-tcd.js DEFAULT_METHOD.injection), its four numbers as the
   Options window shows them: each its key, its words, its unit, its least value (MIN: above 0) and
   its decimals in the CSVs; emptied, none (null), but the purge, 0. */
const MIN = Number.MIN_VALUE;
export const INJECTION = [
  { k: 'loop', label: 'Loop', unit: 'mL', title: 'the sample loop\'s volume', min: MIN, dec: 3 },
  { k: 'column', label: 'Column', unit: 'mL/min', title: 'the column\'s flow', min: MIN, dec: 2 },
  { k: 'split', label: 'Split', unit: ':1', title: 'the split ratio (0 splitless)', min: 0, dec: 2 },
  { k: 'purge', label: 'Purge', unit: 'mL/min', title: 'the inlet\'s purge (septum or other flows through the inlet)', min: 0, none: 0, dec: 2 },
];
// Its numbers as a project holds them (v627): each within its rule, else none (the purge 0).
export const injIn = j => Object.fromEntries(INJECTION.map(f=>{ const v = j[f.k]; return [f.k, fin(v) && v >= f.min ? v : f.none ?? null]; }));

/* The carrier gases: each its words, its CSVs' and its thermal mass-flow factor K relative to N₂
   (a thermal sensor calibrated for N₂ reads a flow of the gas as its real flow over K). He, H₂ and
   CH₄ from MKS Instruments' gas correction factors for thermal-based mass-flow controllers (He
   1.454, H₂ 1.011, CH₄ 0.719); argon 1.40, the ratio of the molar heat capacities that
   research/gc-pulse-physics §8.3–8.4 uses (MKS: 1.395); the GC software's Ar/CH₄, P5 (95/5), by
   1/K = Σ xᵢ/Kᵢ: 1.337. The GC software is told one of N₂, He, H₂ and Ar/CH₄ (DECLARED: the usual
   Agilent set, no pure argon); the real gas is one of those or argon (REAL). */
const K_AR = 1.40;
export const CARRIERS = {
  n2: { label: 'N₂', csv: 'N2', K: 1 },
  he: { label: 'He', csv: 'He', K: 1.454 },
  h2: { label: 'H₂', csv: 'H2', K: 1.011 },
  ar: { label: 'Ar', csv: 'Ar', K: K_AR },
  arch4: { label: 'Ar/CH₄', csv: 'Ar/CH4', K: 1/(0.95/K_AR + 0.05/0.719) },
};
export const DECLARED = ['n2', 'he', 'h2', 'arch4'], REAL = ['n2', 'he', 'h2', 'ar', 'arch4'];
// (the factors as the card's words give them: "He 1.454, H₂ 1.011, Ar 1.4, Ar/CH₄ 1.337")
export const FACTORS_TEXT = ['he', 'h2', 'ar', 'arch4'].map(g=> `${CARRIERS[g].label} ${+CARRIERS[g].K.toFixed(3)}`).join(', ');
/* The flows the engine is handed over those shown (the header): K_real / (1.40 × K_declared),
   1 for N₂ declared with argon real. */
export const flowScale = m => CARRIERS[m.real].K/(K_AR*CARRIERS[m.decl].K);
/* The injection the engine is handed for method m: its column's flow and purge times flowScale,
   its loop and split as shown, in DEFAULT_METHOD.injection's order; a number left empty stays so
   (no τ₁ prior). */
export function effective(m){
  const r = flowScale(m), j = m.injection, sc = v => fin(v) ? v*r : v;
  return { loop: j.loop, column: sc(j.column), split: j.split, purge: sc(j.purge) };
}
// The loop's washout as shown (V/F, s), and τ₁'s centre the engine is handed (s): null, no prior.
export const vfOf = m => loopTime(m.injection);
export const tauOf = m => loopTime(effective(m));

/* ---- The methods ----
   A method: { name, injection, decl, real }. A card holds Standard first (today's: the user's
   standard GC method, gc-tcd.js DEFAULT_METHOD.injection, N₂ declared, argon real; its name fixed,
   never deleted), then the user's own; and which of its files are on one of the user's (`files`,
   a run's raw chromatograms by their name; `stds`, its calibration's standards by theirs: a name →
   the method's place, 1 the first of the user's). Every other file is on Standard, a file new to
   the card too. */
export const STANDARD = 'Standard';
export const standard = (injection = DEFAULT_METHOD.injection)=> ({ name: STANDARD, injection: { ...injection }, decl: 'n2', real: 'ar' });
const NO_GAS = { decl: 'n2', real: 'ar' };
const choice = (v, list, def)=> list.includes(v) ? v : def;
// (a name the user types: trimmed, neither empty nor another method's, Standard's included, in any case)
export const nameTaken = (methods, name, but = -1)=> methods.some((m, i)=> i !== but && m.name.toLowerCase() === name.toLowerCase());
const freeName = methods =>{ let n = methods.length + 1; while (nameTaken(methods, `Method ${n}`)) n++; return `Method ${n}`; };
// (a map of files to methods as it should be: its names in order, each on a method of the user's)
const mapIn = (U, o, n)=> Object.fromEntries(Object.keys(U.isObj(o) ? o : {}).filter(k=> k && Number.isInteger(o[k]) && o[k] >= 1 && o[k] < n).sort().map(k=> [k, o[k]]));
/* The methods a project holds (`saved`, its `methods`, beside its method whose injection is
   Standard's, `stdInj`): Standard's gases (`gas`, where not N₂ for argon), the user's own (`list`:
   each its name, its injection by injIn, its gases; a name that is none or another's taken as the
   next "Method n"), the files on them (`files`, `stds`). What it does not hold, or holds otherwise,
   takes its default (CLAUDE.md): a project of v630 or before, Standard alone and every file on it.
   → { methods, files, stds }. */
export function methodsIn(U, saved, stdInj){
  const o = U.isObj(saved) ? saved : {}, g = U.isObj(o.gas) ? o.gas : NO_GAS;
  const methods = [{ ...standard(stdInj), decl: choice(g.decl, DECLARED, 'n2'), real: choice(g.real, REAL, 'ar') }];
  (Array.isArray(o.list) ? o.list : []).filter(U.isObj).forEach(x=>{
    const t = typeof x.name === 'string' ? x.name.trim() : '';
    methods.push({ name: t && !nameTaken(methods, t) ? t : freeName(methods), injection: injIn(U.isObj(x.injection) ? x.injection : DEFAULT_METHOD.injection),
      decl: choice(x.decl, DECLARED, 'n2'), real: choice(x.real, REAL, 'ar') });
  });
  return { methods, files: mapIn(U, o.files, methods.length), stds: mapIn(U, o.stds, methods.length) };
}
// What a project holds of them (methodsIn's), or null: Standard alone, N₂ for argon, holding every file.
export function methodsOut(s){
  const [std, ...list] = s.methods, gas = std.decl !== 'n2' || std.real !== 'ar';
  const out = { ...(gas && { gas: { decl: std.decl, real: std.real } }), ...(list.length && { list: list.map(m=> ({ name: m.name, injection: { ...m.injection }, decl: m.decl, real: m.real })) }),
    ...(Object.keys(s.files).length && { files: { ...s.files } }), ...(Object.keys(s.stds).length && { stds: { ...s.stds } }) };
  return Object.keys(out).length ? out : null;
}
// The method a card's file is integrated with (s: the card's method; std: a standard): its place.
export function methodAt(s, rec, std){
  const i = (std ? s.stds : s.files)[rec.name];
  return Number.isInteger(i) && i > 0 && i < s.methods.length ? i : 0;
}

/* ---- The Options window's changes: each a new method (a copy of s, gc-integ-model.js's, with
   its methods, files and standards changed), as edited (pending until Integrate) ---- */
const copy = s => structuredClone(s);
// A method of the user's added, a copy of Standard's numbers and gases, named "Method n".
export function withMethod(s){
  const n = copy(s);
  n.methods.push({ ...copy(n.methods[0]), name: freeName(n.methods) });
  return n;
}
// Method i's name (a user's: name, as it should be, nameTaken), a number of its injection or a gas.
export function withValue(s, i, k, v){
  const n = copy(s), m = n.methods[i];
  if (k === 'name') m.name = v; else if (k === 'decl' || k === 'real') m[k] = v; else m.injection[k] = v;
  return n;
}
// A method of the user's deleted: its files back on Standard, those of the methods after it kept on theirs.
export function withoutMethod(s, i){
  const n = copy(s), move = o => Object.fromEntries(Object.entries(o).filter(([, j])=> j !== i).map(([k, j])=> [k, j > i ? j - 1 : j]));
  n.methods.splice(i, 1);
  n.files = move(n.files); n.stds = move(n.stds);
  return n;
}
// Files (runs' raw chromatograms, by name) and standards (by name) put on method i, in one change.
export function assigned(s, runs, stds, i){
  const n = copy(s), put = (o, names)=> names.forEach(k=>{ if (i > 0) o[k] = i; else delete o[k]; });
  put(n.files, runs); put(n.stds, stds);
  return n;
}

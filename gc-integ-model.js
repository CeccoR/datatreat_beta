/* =========================================================
   GC — the Integration cards' calculations, which touch no page (gc-integ.js wires them to
   the cards; tests/integmodel.test.mjs calls them in Node): the method (the engine's, its
   windows' edges the card's; v631 its injection methods and the files on them, gc-inj.js, the
   engine's method of each) as a project holds it and its key, the results' keys (the engine's
   id in each, v588; each file's under its own injection method's, v631), a result as the store
   keeps it, the calibration (its unit,
   intercepts, files and levels) as a project holds it; the raw chromatograms and a
   calibration's table read once per file; the results held, taken from a state and saved, the states a result is written
   into, what the job integrates (the files in view first), what a card's run has left; the
   pairs and files a card shows, their results under the method they come from, the
   standards' names, rows and lines, a gas's areas turned
   into concentrations (the standards' line, else the GC software's scale; a gas not detected
   0, v623), what Analysis takes of a sample; a file's noise fits and its gases decided by the
   rule of their noise (v623: gc-tcd.js noisePlan, decideSeries); the suspicious rule (judge); the chromatogram over its residuals (its
   ranges, curves, legend, the points left out), the run overview (its points, ranges and
   what a point says), the status line, the alerts' facts, the CSVs; the calibration
   window's files dropped and paired, a level typed, a standard's line and its levels; the
   card's state saved and put back. Taken out of v559's gc-integ.js with their operations in
   their order: the same numbers to the last bit.

   utils.js's, modkit.js's and plot.js's helpers, which need a page to load, are handed in
   as one object, U = { isObj, oneOf, num, esc, exactKey, bytesKey, objId, fmtNum, csvLine,
   niceTicks } (gc-integ.js U).

   The instance's state is S (gc-integ.js createInteg): its context ctx, the gases (GAS by
   key, gasOf, C_FIT), the raw chromatograms read (read) and the calibrations' tables
   (tabs), by their bytes, the results (store) and the job (job, failed); a card's is C
   (gc-integ.js makeCard): its method (the one its results come from: applied), its windows
   as edited (edit: the same while nothing is pending, v578), its run (Integrate's: the
   windows it integrates, or null), whether one was stopped (stopped) and whether a Stop holds
   its files (halted: its own, v581; to v580 the instance's, every card's) with the results
   they had then (stopRes, heldOf: v582), its
   calibration (cal), the overview's gas and y (ovGas, ovY), what it shows (selName, selK)
   and Analysis's values kept (valuesKept).
========================================================= */
import { DEFAULT_METHOD, ENGINE_ID, windowCurves, fitCalibration, transferK, noisePlan, decideSeries } from './gc-tcd.js';
import { injIn, methodsIn, methodsOut, methodAt, effective, INJECTION, CARRIERS } from './gc-inj.js';
import { readTcd, NOTE_ISSUE } from './gc-tcd-read.js';
import { decodeText } from './textdata.js';
import { looksTcd, pairUp, pairByHand, pairedLines, unpaired, NEITHER } from './gc-pair.js';
import { fixed } from './db.js';
import { outOfOrderWhy, outOfOrderAt, OUT_OF_ORDER } from './gc-model.js';
import { lineItem, fileLine } from './alerts.js';

/* ---- The colours, the marks and the rules (pure: the module's, for every instance) ---- */
export const PEAK_COLORS = ['#9b7bff', '#4cc9a0', '#e3b341', '#d95fd0'];
export const C_RAW = '#8a95a3', C_MODEL = '#e0457b', C_BASE = '#d4a72c', C_EDGE = '#4cc9a0', C_BAD = '#ff3b3b', C_TABLE = '#9aa3ad';
/* The run overview's marks: every gas's fits in one colour (H₂'s blue, C_FIT), the
   suspicious red; a fit's dot of radius OV_R, the GC table's grey cross smaller (OV_CROSS,
   its arms' half-span: under a dot, hidden by it); a point hovered or on show drawn again
   OV_HL_R times as large as the dot is seen (its radius plus half the 1 px stroke plot.js
   rings it with), OV_HL_TINT of the way to white. */
export const OV_R = 3.2, OV_CROSS = 1.75, OV_HL_R = 1.5, OV_HL_TINT = 0.4;
export const MARGIN = 4;            // s shown either side of the windows (and of their neighbours)
/* The peaks beside the H₂/O₂ window that its model has no peak for: the system peak at
   262–267.5 s and N₂ from about 330.5 s. Drawn on the chromatogram; an edge of a window
   inside one is said: on real runs an edge moved by 1–2 s changes H₂ by 0.01–0.02 % at high
   levels and by about one formal sd at low ones, but by 5 s it reaches these and the fit
   degrades. */
export const NEIGHBOURS = [{ name: 'S264', from: 262, to: 267.5 }, { name: 'N2', from: 330.5, to: 337.6 }];
/* What marks a chromatogram as suspicious for a gas (judge), any of:
   1. a χ²ᵣ above 4, after the fit's restart (the robust pass stops at 100 evaluations, and
      its worst outcome reads χ²ᵣ 41; a clean real run reads 2–3.5);
   2. a fit that did not converge (or a chromatogram the engine could not fit);
   3. its area out of proportion with the GC software's table: over the run (the pair), at
      each injection with a table value r_i = A_i / T_i, k = median(r_i) (transferK's
      quantity, with no threshold); suspicious where |A_i − k·T_i| > max(10 % of k·T_i,
      k × 15 ppm), the floor in the table's unit (0.0015 %mol, or 15 ppm for the .txt
      export). No comparison where the table has no value. Areas, not concentrations: with
      O₂'s free intercept every calibrated O₂ would differ from the table by one factor.
      (10 % from v546: at 3 % nearly every O₂ of a real run was marked, the GC software
      ignoring H₂'s tail under O₂, which the fit models.) The free fit's areas (v623).
   4. its free fit's area negative beyond its noise, below −2T − 2s (v623, gc-tcd.js
      decideSeries: reported as 0; a fit to check).
   A glitch zone left out of the fit is not one (v544 marked it). */
export const PROP_TOL = 0.10, PROP_FLOOR = { '%mol': 0.0015, ppm: 15 };
export const CHI2_HIGH = 4;
/* The method's fields: the windows' edges, numbers that are its source of truth (exact,
   kept with the method, the same for every injection), the lines on the chromatogram an aid
   that snaps to the data's 0.2 s and writes into them. */
export const SNAP = 0.2, snap = v => Math.round(v/SNAP)*SNAP, round2 = v => +v.toFixed(2);
export const UNITS = ['%mol', 'ppm'];
export const toPct = (v, unit)=> unit === 'ppm' ? v/1e4 : v;
export const fin = v => Number.isFinite(v);
export const plural = (n, w)=> `${n} ${w}${n === 1 ? '' : 's'}`;
export const sig = (v, n = 4)=> fin(v) ? (Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-3 && v) ? v.toExponential(n - 1) : String(+v.toPrecision(n))) : '—';
// The gases (gc.js GASES), by key; a peak of another gas, should a window name one, drawn so.
export function gasTable(U, gases){
  const GAS = Object.fromEntries(gases.map(g=> [g.key, g]));
  return { GAS, gasOf: k => GAS[k] || { label: U.esc(k), txt: k, csv: k, color: '#4cc9a0' }, C_FIT: GAS.h2.color };
}

/* ---- The method: the engine's own, its windows' edges and its injection methods the card's ----
   A card's method (applied, and as edited: gc-integ.js C.method, C.edit), v631: the engine's less
   its injection (windows, transfer, fit: DEFAULT_METHOD's, the windows' edges the card's), its
   injection methods (`methods`: Standard and the user's own, gc-inj.js) and the files on the
   user's (`files`, `stds`). Each file is integrated with the engine's method of its own injection
   method (engineFor): the windows, and that method's injection as the engine is handed it
   (gc-inj.js effective: Standard's, N₂ declared with argon real, today's to the byte). */
// (DEFAULT_METHOD is deep-frozen: a card's method is a copy)
export const clone = m => structuredClone(m);
const ENGINE_KEYS = Object.keys(DEFAULT_METHOD);
/* A method as a project holds it (RESTORED: its `method`, or its `edit`, setupOut's): the default's
   (or `base`'s: an edit's are its card's method's) windows, each window's edges where the saved one
   has that window with edges that are numbers, its start before its end; Standard's injection
   where it has one (v627), each of its numbers within its rule (gc-inj.js injIn: the purge 0; the
   loop, column or split emptied, no τ1 prior), else the default's (or base's: a project saved with
   none, to v626, the default's, CLAUDE.md's new parameter at its default: the user's standard GC
   method); its methods (gc-inj.js methodsIn: a project of v630 or before, Standard alone, every file
   on it). What else a method holds is the engine's (a v544 project's trapezoids ignored). */
export function setupIn(U, m, base = null){
  const o = U.isObj(m) ? m : {}, out = {};
  ENGINE_KEYS.forEach(k=>{ if (k !== 'injection') out[k] = clone(k === 'windows' && base ? base.windows : DEFAULT_METHOD[k]); });
  const ws = Array.isArray(o.windows) ? o.windows : [];
  out.windows.forEach(w=>{
    const x = ws.find(y=> U.isObj(y) && y.key === w.key);
    if (x && fin(x.from) && fin(x.to) && x.from < x.to){ w.from = x.from; w.to = x.to; }
  });
  const inj = U.isObj(o.injection) ? injIn(o.injection) : { ...(base ? base.methods[0].injection : DEFAULT_METHOD.injection) };
  return Object.assign(out, methodsIn(U, o.methods, inj));
}
// What a project holds of a method (setupIn reads it): the engine's for Standard as shown (v630's whole), its methods where not Standard's alone.
export function setupOut(s){
  const out = {}, ms = methodsOut(s);
  ENGINE_KEYS.forEach(k=>{ out[k] = k === 'injection' ? { ...s.methods[0].injection } : s[k]; });
  return ms ? { ...out, methods: ms } : out;
}
// The engine's method of method i: the windows, transfer and fit, method i's injection as handed (DEFAULT_METHOD's keys, in its order).
export const engineOf = (s, i)=> Object.fromEntries(ENGINE_KEYS.map(k=> [k, k === 'injection' ? effective(s.methods[i]) : s[k]]));
export const engineFor = (s, rec, std)=> engineOf(s, methodAt(s, rec, std));
// The windows' default (Windows' Default), the methods kept; whether a method's windows are it.
export const defaultWindows = s =>{ const d = clone(s); d.windows = clone(DEFAULT_METHOD.windows); return d; };
export const isDefault = s => JSON.stringify(s.windows) === JSON.stringify(DEFAULT_METHOD.windows);
/* A window's name (v578, gc-integ-html.js's to v581): by its gases' peaks, a hyphen between,
   as shown (`as` 'txt': "H₂-O₂") or in a CSV's ASCII ('csv': "H2-O2", v582; to v581 the CSVs
   and the chromatogram's lines named it by its key, "H2O2"); a window with no gas's peak, by
   its key. A result's window (its key alone: the curves' wr) by method m's of that key
   (curveName). A peak's as shown: a gas's by the gas's words (H₂), another's as it is (S310),
   in Windows, the chromatogram's legend and lines (the composer's series) and its peaks'
   places (v584: to v583 the engine's "H2", "O2" there; gc-integ-html.js's to v583). The keys
   themselves, the state's and the results', and the CSVs' headers stay as they are. */
export const windowName = (gasOf, w, as = 'txt')=>{ const gs = (w.peaks || []).filter(pk=> pk.gas); return gs.length ? gs.map(pk=> gasOf(pk.gas)[as]).join('-') : w.key; };
export const peakName = (gasOf, pk)=> pk.gas ? gasOf(pk.gas).txt : pk.name;
export const curveName = (gasOf, m, wr, as)=> windowName(gasOf, m.windows.find(w=> w.key === wr.key) || wr, as);
// (a stored result's null, JSON's NaN, read back as NaN, never as 0)
export const deNull = (U, v)=> v === null ? NaN : Array.isArray(v) ? v.map(x=> deNull(U, x)) : U.isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x])=> [k, deNull(U, x)])) : v;
// (an engine's method's key, part of its results'; a card's method's, all of it: its sources' key)
const methodParts = m => m.windows.map(w=> [w.key, w.from, w.to]).concat([JSON.stringify(m)]);
export const methodKey = (U, m)=> U.exactKey(methodParts(m));
export const setupKey = (U, s)=> U.exactKey([JSON.stringify(s)]);
// (windows or methods edited and not integrated yet: Integrate's to apply, v578)
export const isPending = (U, C)=> setupKey(U, C.edit) !== setupKey(U, C.method);
/* A result as the store keeps it (and the project): JSON's (a NaN is null, read back as
   none), its numbers to 8 digits, a peak's physical parameters left out (the window's `p`
   gives them, windowCurves draws from it). */
export const r8 = v => typeof v === 'number' && fin(v) ? +v.toPrecision(8) : v;
export const compact = (U, r)=> r && deNull(U, JSON.parse(JSON.stringify(r, (k, v)=> k === 'params' ? undefined : typeof v === 'number' ? r8(v) : ArrayBuffer.isView(v) ? Array.from(v, r8) : v)));

/* ---- The calibration (a card's): its unit, intercept modes, files and levels ----
   Its files (v549; v618 a list as the module's, gc.js: any number of them, paired by their
   names or what they hold, gc-pair.js pairUp, and by hand), a row each: a pair, the standards'
   raw chromatograms (name, rawBytes: what is integrated, its results keyed by these bytes as any
   file's) with the GC software's table of the same injections (`table`: { name, rawBytes }),
   read for one thing only, each injection's name, and a level per chromatogram (`levels`),
   typed by hand; or a file alone, a table or raw chromatograms (their levels kept), told by
   what it holds, waiting for its partner, left out of the standards (v618: to v617 a file alone
   waited in the window, not in the project, and a file of no table, v544–v548's, was left out
   with its levels: v588). A row's `label` (the list's; none: its table's name, or its own),
   `included` (false: left out of the standards) and `hand` (paired or parted by hand: never
   paired again by a drop). */
export const blankLevel = ()=> ({ h2: null, o2: null, on: true });
// (a row as a state holds it: its bytes there, and a pair's table's, kept; its names)
const bytesIn = (U, f)=> U.isObj(f) && f.rawBytes instanceof Uint8Array;
const calKept = (U, f)=> bytesIn(U, f) && (!U.isObj(f.table) || bytesIn(U, f.table));
const calName = f => typeof f.name === 'string' && f.name ? f.name : 'calibration.csv';
const tableName = t => typeof t.name === 'string' && t.name ? t.name : 'calibration table.csv';
export function calIn(U, c){
  const s = U.isObj(c) ? c : {}, z = U.isObj(s.zero) ? s.zero : {}, lv = v => U.num(v, null);
  const files = Array.isArray(s.files) ? s.files.filter(f=> calKept(U, f)).map(f=> ({
    name: calName(f), rawBytes: f.rawBytes,
    ...(Array.isArray(f.levels) || U.isObj(f.table) ? { levels: Array.isArray(f.levels) ? f.levels.map(x=> U.isObj(x) ? { h2: lv(x.h2), o2: lv(x.o2), on: x.on !== false } : blankLevel()) : [] } : {}),
    ...(U.isObj(f.table) ? { table: { name: tableName(f.table), rawBytes: f.table.rawBytes } } : {}),
    ...(typeof f.label === 'string' ? { label: f.label } : {}), ...(f.included === false ? { included: false } : {}), ...(f.hand === true ? { hand: true } : {}) })) : [];
  return { unit: U.oneOf(s.unit, UNITS), zero: { h2: z.h2 === true, o2: z.o2 === true }, files };
}
/* The files of a calibration a state holds that calIn leaves out, their data not in the project
   (bytes not stored, a pair's or its table's), named as its window names them: said as the
   project opens (gc-integ-html.js calLostLine; v591: to v590 left out with no word). */
export const calLost = (U, c)=> U.isObj(c) && Array.isArray(c.files)
  ? c.files.filter(f=> U.isObj(f) && !calKept(U, f)).map(f=> U.isObj(f.table) ? `${tableName(f.table)} + ${calName(f)}` : calName(f)) : [];
export const calCopy = c => ({ unit: c.unit, zero: { ...c.zero }, files: c.files.map(f=> f.levels ? { ...f, levels: f.levels.map(l=> ({ ...l })) } : { ...f }) });
// The rows whose standards count: the pairs, included.
const isUsed = f => !!f.table && f.included !== false;
export const calUsed = C => C.cal.files.filter(isUsed);

/* ---- The raw chromatograms, read once per file (by its bytes) ---- */
export function dataOf(S, rec){
  const b = rec && rec.rawBytes;
  if (!(b instanceof Uint8Array)) return { error: 'its bytes are not stored in this browser any more' };
  let d = S.read.get(b);
  if (!d){
    try { d = readTcd(decodeText(b)); } catch(e){ d = { error: String(e && e.message || e) }; }
    S.read.set(b, d);
  }
  return d;
}
// (a file a drop read, gc.js's or the calibration window's: what it read kept, not read again)
export const prime = (S, bytes, d)=>{ S.read.set(bytes, d); };
export const fileKey = (U, rec)=> rec.rawBytes instanceof Uint8Array ? U.bytesKey(rec.rawBytes) : 'name:' + rec.name;
/* ---- A calibration's table (v549), read once per file (by its bytes) as gc.js reads a
   GC table (ctx.readTable), its injections' names with it ---- */
export function tableOf(S, b){
  if (!(b instanceof Uint8Array)) return null;
  let t = S.tabs.get(b);
  if (!t){
    try { t = S.ctx.readTable(decodeText(b)); } catch(e){ t = null; }
    if (!t || t.error) t = { error: t && t.error || NEITHER };
    S.tabs.set(b, t);
  }
  return t;
}

/* ---- The results ----
   A file's under a method kept by its bytes, the engine's id (gc-tcd.js ENGINE_ID, v588) and
   the method, a `|` between each; a calibration's file (std, its standards) apart from a run's,
   the method's parts after "standards" (v624: a standard judged by its own noise alone,
   planOf). */
export const keyOf = (U, rec, m, std = false)=> `${fileKey(U, rec)}|${ENGINE_ID}|${std ? U.exactKey(['standards', ...methodParts(m)]) : methodKey(U, m)}`;
// A card's file's key under a card's method s (v631: the engine's method of its own injection method, engineFor).
export const recKey = (U, s, rec, std = false)=> keyOf(U, rec, engineFor(s, rec, std), std);
// Whether a card's file is a calibration's (its standards), not a run's (v624).
export const isStd = (C, rec)=> C.cal.files.includes(rec);
// (the job's own, as they come, over the store's)
export const resultsAt = (S, key)=> (S.job && S.job.works.get(key)) || S.store.get(key) || null;
/* A Stop holding a card's files (v582): every result there is then (the store's, the job's so
   far over them), each a copy: a key → results. While it holds them they are the card's
   (resIn), a key it has not, none: whatever another card integrating the same files with the
   same windows brings meanwhile, the card stays stopped and takes none of it (to v581 shown as
   it came, the card stopped, then done), a file it comes to show after its Stop (brought back
   by an undo, taken in again) as it was then, with nothing come since (v584: to v583 the
   store's, as they came), until Integrate on it or files dropped let it go. */
export function heldOf(S){
  const out = new Map();
  S.store.forEach((res, key)=> out.set(key, res.slice()));
  if (S.job) S.job.works.forEach((res, key)=> out.set(key, res.slice()));
  return out;
}
// A card's results of a key: those a Stop holds (stopRes), else the job's as they come and the
// store's (`stored`: the store's alone).
function resIn(S, C, key, stored){
  if (C.stopRes) return C.stopRes.get(key) || null;
  return stored ? S.store.get(key) || null : resultsAt(S, key);
}
export const integCards = S => S.ctx.cards().filter(a=> a.type === 'integ').map(a=> S.ctx.inst(a.id)).filter(Boolean);
export function usedKeys(U, S){
  const out = new Set();
  integCards(S).forEach(c=> c.tcdRecs().forEach(r=> out.add(recKey(U, c.method(), r, c.isStd(r)))));
  return out;
}
// The module state's `integ`: the results the cards use, none where there are none.
export function savedResults(U, S){
  const out = {};
  usedKeys(U, S).forEach(k=>{ const v = S.store.get(k); if (v && v.some(Boolean)) out[k] = v; });
  return Object.keys(out).length ? out : null;
}
/* A state's results taken in (RESTORED: an array of objects or nulls under each key), merged
   with those held (a result held is never taken away). Those of another engine, or of none (a
   key of no engine's id: saved to v587), are not taken: their chromatograms are integrated
   again, with the windows their card's results come from (v588; to v587 every result as it
   was saved, v544's keys read as v545's). A file's gases decided again over what it then holds
   (v623, decideSeries: the results merged may come from two series' parts). */
export function loadResults(U, store, obj){
  if (!U.isObj(obj)) return;
  for (const k of Object.keys(obj)){
    const v = obj[k];
    if (!Array.isArray(v) || k.split('|')[1] !== ENGINE_ID) continue;
    const had = store.get(k), arr = v.map(x=> U.isObj(x) && U.isObj(x.gases) && Array.isArray(x.windows) ? deNull(U, x) : null);
    if (had && had.length === arr.length) store.set(k, decideSeries(had.map((x, i)=> x || arr[i])));
    else if (!had || !had.some(Boolean)) store.set(k, decideSeries(arr));
  }
}
// Whether a state holds the file of this bytes' key (its rows, a pair's mate, a card's
// calibration): the states a result is written into.
export function holds(U, s, fk){
  if (!U.isObj(s)) return false;
  const has = r => U.isObj(r) && r.rawBytes instanceof Uint8Array && U.bytesKey(r.rawBytes) === fk;
  if (Array.isArray(s.files) && s.files.some(f=> has(f) || (U.isObj(f) && has(f.mate)))) return true;
  return Array.isArray(s.cards) && s.cards.some(c=> U.isObj(c) && U.isObj(c.cal) && Array.isArray(c.cal.files) && c.cal.files.some(has));
}
// A state with a result written in, where it holds its file (holds).
export const withResult = (U, s, fk, key, arr)=> holds(U, s, fk) ? { ...s, integ: { ...(U.isObj(s.integ) ? s.integ : {}), [key]: arr } } : s;
/* Files' bytes taken back (v604, alerts.js BYTES BACK): whether results are kept by the key of
   these bytes (their file told the same by it: a project holds no data of raw chromatograms but
   their results); and a state with the results the cards use written in, for the files it holds
   (those taken back too, the state the live one is), each where it does not hold that one yet. */
export const keptFor = (U, S, bytes)=>{ const fk = U.bytesKey(bytes) + '|'; return [...S.store].some(([k, v])=> k.startsWith(fk) && v.some(Boolean)); };
export function withUsed(U, S, s){
  let t = s;
  usedKeys(U, S).forEach(k=>{ const v = S.store.get(k); if (v && v.some(Boolean) && !(U.isObj(t.integ) && t.integ[k] === v)) t = withResult(U, t, k.slice(0, k.indexOf('|')), k, v); });
  return t;
}
/* ---- The job: every (file, method) a card uses with a chromatogram not integrated ----
   First each card's files under the method its results come from (shown as they come: the
   files of a project first loaded, a file or a standard added since, the rest of a run
   stopped part way), unless a Stop on that card holds them (its `halted`: v581, to v580 a Stop
   on any card held every card's); then the windows a card's run
   integrates (Integrate: applied all at once when its every file is, gc-integ.js swap). A
   card's files in view first (c.inView(): the chromatogram on show, the standard on show in
   its calibration's window), each its chromatogram on show first, then the rest in list
   order (v578; to v577 the files in list order, the method's alone). Each file with the engine's
   method of its own injection method (v631, engineFor). */
export function wanted(U, S){
  const out = [], seen = new Set(), cards = integCards(S);
  const add = (c, s)=>{
    const view = c.inView(), recs = c.tcdRecs(), at = r => view.find(v=> v.rec === r);
    [...new Set([...view.map(v=> v.rec).filter(r=> recs.includes(r)), ...recs])].forEach(r=>{
      const std = c.isStd(r), m = engineFor(s, r, std), key = keyOf(U, r, m, std);
      if (seen.has(key)) return;
      seen.add(key);
      const d = dataOf(S, r);
      if (d.error) return;
      const have = S.store.get(key) || [], v = at(r);
      const miss = d.cols.map((_, j)=> j).filter(j=> !have[j]), first = v ? miss.indexOf(v.k) : -1;
      if (first > 0) miss.unshift(...miss.splice(first, 1));
      if (miss.length) out.push({ key, rec: r, method: m, std, miss, d });
    });
  };
  cards.forEach(c=>{ if (!c.halted()) add(c, c.method()); });
  cards.forEach(c=>{ const m = c.runMethod(); if (m) add(c, m); });
  return out;
}
// How many of a card's chromatograms are not integrated with method m, in the store (its
// run's left; its files' under the method its results come from), a file used twice once.
export function leftUnder(U, S, C, m){
  const seen = new Set();
  return tcdRecs(S, C).reduce((s, r)=>{
    const key = recKey(U, m, r, isStd(C, r)), d = dataOf(S, r);
    if (seen.has(key) || d.error) return s;
    seen.add(key);
    const have = resIn(S, C, key, true) || [];
    return s + d.cols.reduce((n, _, j)=> n + (have[j] ? 0 : 1), 0);
  }, 0);
}
// (how many chromatograms the files wanted miss)
export const missing = w => w.reduce((s, g)=> s + g.miss.length, 0);
// A file's results as the job begins it: those held, else none yet.
export function workOf(S, g){
  const prev = S.store.get(g.key);
  return prev && prev.length === g.d.cols.length ? prev.slice() : new Array(g.d.cols.length).fill(null);
}
// (a chromatogram the engine could not fit is a result too, its error said: else it
// would be wanted again at once, and fail again)
export const resultIn = (U, r)=> r && !r.error ? compact(U, r) : { error: String(r && r.error || 'the integration failed'), gases: {}, windows: [] };
/* A file's results with chromatogram c's come in (r: resultIn's), its gases decided again over
   them all (v623: a series' threshold pools its chromatograms' noise; while some are still to
   come, from those there). */
export function resultsWith(work, c, r){
  const out = work.slice();
  out[c] = r;
  return decideSeries(out);
}
/* The noise fits of a file wanted (wanted's g), worked out once for its read, method and role,
   when its first chromatogram goes to a worker (about 1.5 ms a chromatogram, on the page's
   thread): a run's file a series (gc-tcd.js noisePlan); a calibration's (g.std), each standard
   alone (v624, the user's decision: to v623 its file a series, whose largest O₂ standards set the
   threshold of the H₂ standards' small O₂), its own 19 as a series of one, on its own (`own`:
   decideSeries judges it by them, out of any pool). */
const plans = new WeakMap();
export function planOf(g){
  let m = plans.get(g.d);
  if (!m) plans.set(g.d, m = new Map());
  if (!m.has(g.key)) m.set(g.key, g.std ? g.d.cols.map(y=> ({ ...noisePlan(g.d.t, [y], g.method)[0], own: true })) : noisePlan(g.d.t, g.d.cols, g.method));
  return m.get(g.key);
}
export const status = S => ({ job: S.job, failed: S.failed });

/* ---- A card: the pairs and files of raw chromatograms it shows ----
   One entry each, in list order (the row's included). A table with its raw chromatograms:
   the table's label, its dates (as many as the chromatograms: a pair is no other, v622; to
   v621 a project's of two counts, told by `rows`); raw chromatograms alone, with no time
   (v621: to v620 two files of them paired too, each by itself, a project's). */
export function entriesOf(S){
  const out = [], { ctx } = S;
  ctx.all.forEach(r=>{
    if (r.included === false) return;
    if (ctx.isTcd(r)) out.push({ name: r.name, label: r.label, tcd: r, table: null });
    else if (ctx.isTcd(r.mate)) out.push({ name: r.mate.name, label: r.label, tcd: r.mate, table: r });
  });
  return out.map(e=>{ const d = dataOf(S, e.tcd); return { ...e, d, n: d.error ? 0 : d.cols.length }; });
}
export const tcdRecs = (S, C)=> [...entriesOf(S).map(e=> e.tcd), ...calUsed(C)];
export const curOf = (S, C)=>{ const es = entriesOf(S); return es.find(e=> e.name === C.selName) || es[0] || null; };
export const aligned = e => !!(e && e.table && !e.d.error);
// The results of a file: under the method they come from (to v577, the windows changed and
// the file not integrated again, the method's before them, said: no more, v578), and its
// injection method's place there (i, v631). (std: a calibration's file, its standards' results: v624)
export const resOf = (U, S, C, rec, std = false)=> ({ res: resIn(S, C, recKey(U, C.method, rec, std)), m: C.method, i: methodAt(C.method, rec, std) });
// (the file's and the chromatogram's on show, its selectors' choice: a step of d, around)
export function stepFile(S, C, d){
  const es = entriesOf(S), c = curOf(S, C), i = c ? es.findIndex(x=> x.name === c.name) : -1;
  if (es.length < 2) return false;
  C.selName = es[(i + d + es.length) % es.length].name; C.selK = 0;
  return true;
}
export function stepK(S, C, d){
  const e = curOf(S, C);
  if (!e || e.n < 2) return false;
  C.selK = (C.selK + d + e.n) % e.n;
  return true;
}

/* ---- Concentrations: the standards' line per gas, else the software's scale ---- */
/* A standard's name (v549): its injection's in the table (its Analysis column), else (none
   there, or a table no longer read) its injection's number. */
export function stdName(S, f, j){
  const t = tableOf(S, f.table.rawBytes), n = !t.error && Array.isArray(t.names) && typeof t.names[j] === 'string' ? t.names[j].trim() : '';
  return n || `injection ${j + 1}`;
}
export function calRows(U, S, C){
  const rows = [];
  C.cal.files.forEach((f, fi)=>{
    if (!isUsed(f)) return;
    const d = dataOf(S, f), res = d.error ? null : resIn(S, C, recKey(U, C.method, f, true)), mi = methodAt(C.method, f, true);
    const n = d.error ? 0 : d.cols.length;
    for (let j = 0; j < n; j++) rows.push({ f, fi, j, d, mi, lv: f.levels[j] || blankLevel(), r: res && res[j], name: stdName(S, f, j) });
  });
  return rows;
}
// (a standard's whole name: its injection's, its files' and its column)
export const fullName = x => `${x.name} (${x.f.table.name}, ${x.f.name}, column ${x.j + 1})`;
/* The standards of gas g that its line takes: ticked, with a level and a fitted area, on injection
   method i (v631: a standard's response holds for the split and the makeup it was measured with,
   so the standards of a method are its files' alone; one with none takes its tables' k). */
export const calPoints = (U, S, C, g, i)=> calRows(U, S, C).filter(x=> x.mi === i && x.lv.on && fin(x.lv[g]) && x.r && x.r.gases && x.r.gases[g] && fin(x.r.gases[g].area));
export function calFit(U, S, C, g, i){
  const pts = calPoints(U, S, C, g, i).map(x=> ({ conc: x.lv[g], area: x.r.gases[g].area }));
  let fit;
  try { fit = pts.length ? fitCalibration(pts, { zeroIntercept: C.cal.zero[g] }) : null; } catch(e){ fit = null; }
  return fit && fin(fit.slope) && fit.slope ? { ...fit, pts } : null;
}
export const calKey = (U, C)=> U.exactKey([C.cal.unit, C.cal.zero, calUsed(C).map(f=> [fileKey(U, f), f.levels, methodAt(C.method, f, true)])]);
/* A gas's concentration (c: convOf's with f; x: the gas's result): a gas not detected is 0 (v623),
   whatever the line's intercept would make of an area of 0; else its area through f. */
export const concOf = (c, x)=> x.det === false ? 0 : c.f(x.area);
// The free fit's area of a gas's result (v623: the area reported is 0 where not detected).
export const freeArea = x => 'free' in x ? x.free : x.area;
/* How a gas's areas become %mol for an entry on injection method i: { how: 'cal', f } with that
   method's standards, else { how: 'transfer', k, n, f } from the table (`tableVals`, %mol, the
   injections'), else { why }. */
export function convOf(U, S, C, g, areas, tableVals, i){
  const L = calFit(U, S, C, g, i);
  if (L) return { how: 'cal', fit: L, f: A => toPct((A - L.intercept)/L.slope, C.cal.unit) };
  if (!tableVals) return { why: `no standards for ${S.gasOf(g).txt}, and no GC table for the GC software's scale (k)` };
  let T = null;
  try { T = transferK(areas, Array.from(tableVals, v=> fin(v) ? v : NaN), C.method.transfer[g]); } catch(e){ T = null; }
  if (!T || !fin(T.k) || !T.k) return { why: `no standards for ${S.gasOf(g).txt}, and too few injections above the threshold to take the GC software's scale (k)` };
  return { how: 'transfer', k: T.k, n: T.n, f: A => A/T.k };
}
// Each gas's conversion for entry e (its areas from `res`), by its method's standards.
export function convAll(U, S, C, e, res){
  const out = {}, i = methodAt(C.method, e.tcd, false);
  Object.keys(S.GAS).forEach(g=>{
    const areas = (res || []).map(x=> x && x.gases && x.gases[g] && fin(x.gases[g].area) ? x.gases[g].area : NaN);
    out[g] = convOf(U, S, C, g, areas, aligned(e) ? e.table.gas[g] : null, i);
  });
  return out;
}
/* What Analysis takes for a table record f (a sample) paired with its raw chromatograms,
   or null for one with none (the table, nothing said): { gas: { h2, o2 } in %mol (an
   array fixed, kept while nothing changes), how: { gas: 'cal' | 'transfer' | 'table' },
   why: { gas: why the table }, k } or { why } (the table for every gas). Its results not
   all there, why as the card's status says it: its integration failed (`failed`, the job's
   message: v584, to v583 "not done yet", the cards below not told), stopped by its Stop
   (v582), or not done yet. */
export function valuesFor(U, S, C, f){
  const tcd = f && f.mate && S.ctx.isTcd(f.mate) ? f.mate : null;
  if (!tcd) return null;
  const d = dataOf(S, tcd);
  if (d.error) return { why: `its raw chromatograms could not be read: ${d.error.replace(/\.$/, '')}` };
  const key = recKey(U, C.method, tcd), i = methodAt(C.method, tcd, false), res = resIn(S, C, key);
  if (!res || res.some(x=> !x)){
    if (progressOf(U, S, C).state === 'failed') return { why: 'its integration failed', failed: S.failed };
    return { why: C.halted ? 'its integration was stopped before its end' : 'its integration is not done yet' };
  }
  const vk = U.exactKey([key, i, calKey(U, C), Object.keys(f.gas).map(k=> [k, U.objId(f.gas[k])]), U.objId(res)]);
  if (C.valuesKept.has(vk)) return C.valuesKept.get(vk);
  const out = sampleValues(U, S, C, f, res, i);
  if (C.valuesKept.size > 64) C.valuesKept.delete(C.valuesKept.keys().next().value);
  C.valuesKept.set(vk, out);
  return out;
}
function sampleValues(U, S, C, f, res, i){
  const gas = {}, how = {}, why = {}, k = {};
  Object.keys(S.GAS).forEach(g=>{
    const xs = res.map(x=> x.gases && x.gases[g] && fin(x.gases[g].area) ? x.gases[g] : null);
    const c = convOf(U, S, C, g, xs.map(x=> x ? x.area : NaN), f.gas[g], i);
    if (c.f){ gas[g] = fixed(xs.map(x=> x ? concOf(c, x) : NaN)); how[g] = c.how; if (c.how === 'transfer') k[g] = { k: c.k, n: c.n }; }
    else if (f.gas[g]){ gas[g] = f.gas[g]; how[g] = 'table'; why[g] = c.why; }
  });
  return { gas, how, why, k, areas: Object.fromEntries(Object.keys(S.GAS).map(g=> [g, res.map(x=> x.gases && x.gases[g] ? x.gases[g].area : NaN)])) };
}

/* ---- The selectors' names: an injection's (its time where the table is aligned) ---- */
export const pad = v => String(v).padStart(2, '0');
export const clock = d =>{ const x = new Date(d); return fin(+x) ? `${pad(x.getDate())}/${pad(x.getMonth() + 1)} ${pad(x.getHours())}:${pad(x.getMinutes())}` : ''; };
// (integration.csv's injection date: local time, as the table logged it)
export const isoLocal = d =>{ const x = new Date(d); return fin(+x) ? `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())} ${pad(x.getHours())}:${pad(x.getMinutes())}:${pad(x.getSeconds())}` : ''; };
// (the selector's name short, its count beside it; the tooltip and the overview's label whole)
export const injName = (e, k)=> `Injection ${k + 1}${aligned(e) ? ' · ' + clock(e.table.injDates[k]) : ''}`;
export const injShort = (e, k)=> aligned(e) ? `#${k + 1} · ${clock(e.table.injDates[k])}` : `Injection ${k + 1}`;
// (a file's line in its selector and its tooltip)
export const fileLabel = x => x ? x.label + (x.table ? '' : ' (no table)') : '';
export const fileTitle = x => x ? `${x.label}${x.table ? ` (${x.table.name} + ${x.tcd.name})` : ` (${x.tcd.name}, no table)`}` : '';

/* ---- The suspicious rule ---- */
// The fit's own marks of a result r, the window of gas g's (any window, g omitted).
export function fitMarks(r, g){
  if (!r) return [];
  if (typeof r.error === 'string') return [`not integrated: ${r.error}`];
  const ws0 = Array.isArray(r.windows) ? r.windows : [], wk = g && r.gases && r.gases[g] ? r.gases[g].window : null;
  const ws = wk ? ws0.filter(x=> x.key === wk) : ws0, out = [];
  const w = ws.find(x=> fin(x.chi2r) && x.chi2r > CHI2_HIGH);
  if (w) out.push(`χ²ᵣ ${w.chi2r.toFixed(2)}, above ${CHI2_HIGH}${w.restarted ? ' (after a restart)' : ''}`);
  if (ws.some(x=> x.ok === false && !x.beyondData)) out.push('the fit did not converge');
  // (a column that ends before its window does, as a real standard's at 309 s: no fit)
  if (ws.some(x=> x.beyondData === true)) out.push('the chromatogram ends before its window does: not fitted');
  return out;
}
// A result's gases (gs: those, else all) negative beyond their noise, said (v623, gc-tcd.js
// decideSeries: reported as 0).
export const susMarks = (gasOf, r, gs = Object.keys(r.gases || {}))=> gs.filter(g=> r.gases && r.gases[g] && r.gases[g].sus === true)
  .map(g=>{ const x = r.gases[g]; return `${gasOf(g).txt}: area ${sig(x.free, 4)}, negative beyond its noise (threshold ${sig(x.T, 3)}): reported as 0`; });
// The run's proportion with the table for each gas (judge's J.prop): { k, n, areas, tv } or null.
// The free fit's areas (v623): a check of the fit, a gas not detected as much as another.
function propOf(S, tab, res){
  const prop = {};
  Object.keys(S.GAS).forEach(g=>{
    const tv = tab && tab.gas[g];
    prop[g] = null;
    if (!tv) return;
    const areas = res.map(x=> x && x.gases && x.gases[g] && fin(freeArea(x.gases[g])) ? freeArea(x.gases[g]) : NaN);
    let T;
    try { T = transferK(areas, Array.from(tv, v=> fin(v) ? v : NaN), { minValue: 0, minCount: 1 }); } catch(err){ T = null; }
    if (T && fin(T.k) && T.k > 0) prop[g] = { k: T.k, n: T.n, areas, tv };
  });
  return prop;
}
/* The judge of entry e's results `res` (see PROP_TOL): J(k, gases) the reasons that mark
   injection k (none: []), J.bad(k, g) whether it is suspicious for gas g (any gas: g
   omitted), J.off(k, g) its area's relative deviation from k × its table value where
   that is out of proportion (else null), J.prop[g] the run's { k, n } (null without a
   table value). */
export function judge(S, e, res){
  res = res || [];
  const tab = aligned(e) ? e.table : null, ppm = !!(tab && tab.altExport === true);
  const prop = propOf(S, tab, res);
  // (in the table's unit: %mol, or ppm for the .txt export; k per that unit)
  const off = (k, g)=>{
    const P = prop[g];
    if (!P) return null;
    const A = P.areas[k], T = P.tv[k];
    if (!fin(A) || !fin(T)) return null;
    const per = ppm ? 1e4 : 1, ku = P.k/per, want = ku*T*per, floor = ku*PROP_FLOOR[ppm ? 'ppm' : '%mol'];
    return Math.abs(A - want) > Math.max(PROP_TOL*Math.abs(want), floor) ? (want ? (A - want)/want : Infinity) : null;
  };
  const offText = (k, g)=>{ const d = off(k, g); return d == null ? null : `${S.gasOf(g).txt}: ${fin(d) ? (d > 0 ? '+' : '') + (100*d).toFixed(1) + ' %' : 'not 0'} off the GC table's proportion (k = ${sig(prop[g].k, 5)})`; };
  const J = (k, gases = Object.keys(S.GAS))=>{
    const r = res[k];
    if (!r) return [];
    const out = fitMarks(r);
    if (typeof r.error !== 'string') gases.forEach(g=>{ out.push(...susMarks(S.gasOf, r, [g])); const t = offText(k, g); if (t) out.push(t); });
    return out;
  };
  J.bad = (k, g)=>{
    const r = res[k];
    if (!r) return false;
    if (g == null) return J(k).length > 0;
    return fitMarks(r, g).length > 0 || (typeof r.error !== 'string' && (off(k, g) != null || susMarks(S.gasOf, r, [g]).length > 0));
  };
  J.off = off; J.prop = prop;
  return J;
}

/* ---- The chromatogram over its residuals ---- */
// The H₂/O₂ zone the plot opens on: the windows and their neighbours (NEIGHBOURS), a margin round them.
export const span = m =>[Math.min(...m.windows.map(w=> w.from)), Math.max(...m.windows.map(w=> w.to))];
export const range = m =>{ const [a, b] = span(m); return [Math.min(a, ...NEIGHBOURS.map(z=> z.from)) - MARGIN, Math.max(b, ...NEIGHBOURS.map(z=> z.to)) + MARGIN]; };
/* The two panels meet: a tick's number on the edge they share (the chromatogram's foot,
   side −1; the residuals' top, side 1) would be cut in two. The range moved off it, by
   `f` of itself, where its outermost tick lies within that of it. */
export function offEdge(U, y0, y1, side, f){
  const t = U.niceTicks(y0, y1, 5), d = y1 - y0, k = side > 0 ? t[t.length - 1] : t[0];
  if (!fin(k) || !(d > 0)) return [y0, y1];
  return side > 0 ? (y1 - k < f*d ? [y0, k + 1.4*f*d] : [y0, y1]) : (k - y0 < f*d ? [k - 1.4*f*d, y1] : [y0, y1]);
}
/* What the pair of panels draws of chromatogram k of a read d under the card's method:
   { fail: 'read' } (no read, or one in error), { fail: 'empty' } (no point in the windows),
   else its points (tt, yy), x range (lo, hi), the chromatogram's y range (c0, c1), its
   results (R, r) and the windows' curves on the points their fit used (curves). o: { d, k,
   R } (gc-integ.js drawPair's). */
export function chromOf(U, o, method){
  if (!o.d || o.d.error) return { fail: 'read' };
  const k = o.k, { t, cols } = o.d, y = cols[k], [lo, hi] = range(method), [wa, wb] = span(method);
  const tt = [], yy = [];
  for (let i = 0; i < t.length; i++) if (fin(t[i]) && fin(y[i])){ tt.push(t[i]); yy.push(y[i]); }
  // (the y range the windows' own: a neighbour, N₂ above all, may run off the top)
  const inW = yy.filter((_, i)=> tt[i] >= wa && tt[i] <= wb);
  if (!inW.length) return { fail: 'empty' };
  const R = o.R || { res: null, m: method, i: 0 }, r = R.res && R.res[k];
  let curves = [];
  // (the windows' curves on the points their fit used; a peak's on its baseline)
  if (r) try { curves = (r.windows || []).map(wr=> ({ wr, c: windowCurves(t, y, R.m, wr) })).filter(x=> x.c && x.c.t && x.c.t.length); } catch(err){ curves = []; }
  let ymin = Math.min(...inW), ymax = Math.max(...inW);
  curves.forEach(({ c })=> [c.model, c.base].forEach(arr=> arr && arr.forEach(v=>{ if (fin(v)){ ymin = Math.min(ymin, v); ymax = Math.max(ymax, v); } })));
  const pad5 = (ymax - ymin)*0.06 || 1;
  const [c0, c1] = offEdge(U, ymin - pad5, ymax + pad5, -1, 0.03);
  return { k, tt, yy, lo, hi, c0, c1, R, r, curves };
}
// A chromatogram drawn (chromOf's), as its CSV takes it (chromCsv): { k, t, y, curves, m (their method), i (its injection method's place) }.
export const drawnOf = D => ({ k: D.k, t: D.tt, y: D.yy, curves: D.curves, m: D.R.m, i: D.R.i });
/* The chromatogram on show (curOf's entry, its chromatogram selK) as the card draws it
   (drawnOf), or null where none is drawn (no entry, one not read, no point in its windows).
   Worked out from the card, drawn or not: a card folded, a project's CSVs from the Projects
   list (v592: to v591 the card's last drawing, so none for those). */
export function shownChrom(U, S, C){
  const e = curOf(S, C);
  if (!e || e.d.error) return null;
  const D = chromOf(U, { d: e.d, k: Math.max(0, Math.min(C.selK, e.n - 1)), R: resOf(U, S, C, e.tcd) }, C.method);
  return D.fail ? null : drawnOf(D);
}
/* A window's peaks as drawn, each on the baseline (`name`, the engine's, `label` as shown
   (peakName), `y`, its colour `col`: a gas's, another's the next of PEAK_COLORS, `pc.ci`
   counting them, dotted), the legend's entries ([colour, label, mark]) taken into `items` as
   they come. A gas not detected, its window refitted without it (wr.held, v624), none. */
export function peakLines(S, wr, c, items, pc){
  const held = wr.held || [], pkOf = name => (wr.peaks || []).find(x=> x.name === name) || { name };
  return Object.entries(c.peaks || {}).filter(([name])=> !held.includes(pkOf(name).gas)).map(([name, cv])=>{
    const pk = pkOf(name), g = pk.gas, col = g ? S.gasOf(g).color : PEAK_COLORS[pc.ci++ % PEAK_COLORS.length];
    const label = peakName(S.gasOf, pk);
    if (!items.some(x=> x[1] === label)) items.push([col, label, g ? '' : 'mk-dots']);
    return { name, label, y: c.base ? cv.map((v, i)=> v + c.base[i]) : cv, col, dash: g ? undefined : '2,3' };
  });
}
// The points the fit left out: a spike's (sp) a cross, a glitch zone's (ex) a ring.
export function droppedOf(curves){
  const sp = { x: [], y: [] }, ex = { x: [], y: [] };
  curves.forEach(({ c })=>{ const d = c.dropped; if (d && Array.isArray(d.t)) d.t.forEach((x, i)=>{ const q = d.kind && d.kind[i] === 'spike' ? sp : ex; q.x.push(x); q.y.push(d.y[i]); }); });
  return { sp, ex };
}
// The legend's entries whole: the model and the baseline after the raw data, the points left out, the fit window.
export function legendItems(items, curves, { sp, ex }){
  if (curves.length){ items.splice(1, 0, [C_MODEL, 'model', ''], [C_BASE, 'baseline (with its step)', 'mk-dash']); }
  if (sp.x.length) items.push([C_BAD, 'spike left out', '']);
  if (ex.x.length) items.push([C_BAD, 'glitch zone left out (band)', 'mk-dots']);
  items.push([C_EDGE, 'fit window', '']);
  return items;
}
// The residuals, inside the fit window only (blank outside it), and their y range.
export function residOf(U, curves){
  const rx = [], ry = [];
  curves.forEach(({ c })=>{ if (c.residual) c.t.forEach((x, i)=>{ if (fin(c.residual[i])){ rx.push(x); ry.push(c.residual[i]); } }); });
  const rm = ry.length ? Math.max(...ry.map(Math.abs)) : 1;
  const [r0, r1] = offEdge(U, -rm*1.1 || -1, rm*1.1 || 1, 1, 0.1);
  return { rx, ry, r0, r1 };
}
// The glitch zones a window's fit left out, as bands ([from, to]).
export const bandsOf = curves =>{ const out = []; curves.forEach(({ wr })=> (wr.excluded || []).forEach(z=>{ if (Array.isArray(z) && fin(z[0]) && fin(z[1])) out.push(z); })); return out; };
// A window reaching a neighbour the model has no peak for, said (not refused): each { w, z }
// (gc-integ-html.js intrusionText).
export const intrusions = m => m.windows.flatMap(w=> NEIGHBOURS.filter(z=> w.from < z.to && w.to > z.from).map(z=> ({ w, z })));
// A method's window that does not start 5 s before it ends (refused), or none.
export const tooShort = m => m.windows.find(x=> !(x.from < x.to - 5));
// A line dragged snaps to the data's grid (0.2 s).
export const edgeAt = v => round2(snap(v));

/* ---- Peaks: the values of the chromatogram on show (gc-integ-html.js valuesHtml) ----
   null (nothing to show), { wait } (not integrated yet), { error }, else the result r,
   each gas's conversion and the judge, the gases it has, their units, and a row per gas (a gas
   not detected, its upper limit as a concentration too: uShown, v623). */
export function peaksOf(U, S, C, e){
  if (!e || e.d.error) return null;
  const R = resOf(U, S, C, e.tcd), r = R.res && R.res[C.selK];
  if (!r) return { wait: true };
  if (typeof r.error === 'string') return { error: r.error };
  const conv = convAll(U, S, C, e, R.res), J = judge(S, e, R.res);
  const gs = Object.keys(S.GAS).filter(g=> r.gases && r.gases[g]);
  const unitOf = g =>{ const c = conv[g]; return c && c.how === 'cal' ? C.cal.unit : '%mol'; };
  const units = [...new Set(gs.filter(g=> conv[g] && conv[g].f).map(unitOf))], tUnit = e.table && e.table.altExport === true ? 'ppm' : '%mol';
  const rows = gs.map(g=>{
    const x = r.gases[g], c = conv[g];
    const mul = c && c.how === 'cal' && C.cal.unit === 'ppm' ? 1e4 : 1;
    const shown = c && c.f && fin(x.area) ? concOf(c, x)*mul : NaN, uShown = c && c.f && fin(x.U) ? c.f(x.U)*mul : NaN;
    const tv = aligned(e) && e.table.gas[g] ? e.table.gas[g][C.selK] : NaN, tShown = tUnit === 'ppm' ? tv*1e4 : tv;
    return { g, x, shown, uShown, tShown, off: J.off(C.selK, g) != null };
  });
  return { R, conv, gs, unitOf, units, tUnit, rows, fl: J(C.selK), aligned: aligned(e), keys: Object.keys(S.GAS) };
}

/* ---- The run overview: one gas at a time, every injection's fit and the GC table's value ----
   For entry e (with chromatograms): the gas shown (g), its conversion (c) and its words (G),
   area or concentration (mode), the x of each injection (xs: hours from the first, or its
   number), the fits (fit) and the table's values (table: its concentration, or the area it
   stands for at the run's k), the suspicious (bad), those not detected (nd: drawn hollow,
   v623), the axes, the points (pts) and what a point says (look). */
export function overviewOf(U, S, C, e){
  const R = resOf(U, S, C, e.tcd), res = R.res || [];
  const conv = convAll(U, S, C, e, res), J = judge(S, e, res);
  const g = S.GAS[C.ovGas] ? C.ovGas : 'h2', c = conv[g], G = S.gasOf(g);
  const mode = C.ovY === 'conc' && c && c.f ? 'conc' : 'area';
  const t0 = aligned(e) ? Math.min(...e.table.injDates.map(Number)) : 0;
  const xOf = k => aligned(e) ? (e.table.injDates[k] - t0)/3600e3 : k + 1;
  const xs = Array.from({ length: e.n }, (_, k)=> xOf(k));
  const unit = c && c.how === 'cal' ? C.cal.unit : '%mol', mul = unit === 'ppm' ? 1e4 : 1;
  // (an area as shown; a gas's result as shown, 0 where not detected)
  const val = A => mode === 'conc' ? (fin(A) ? c.f(A)*mul : NaN) : A;
  const valOf = x => mode === 'conc' && fin(x.area) ? concOf(c, x)*mul : val(x.area);
  const fit = res.map(x=> x && x.gases && x.gases[g] ? valOf(x.gases[g]) : NaN);
  while (fit.length < e.n) fit.push(NaN);
  const tv = aligned(e) && e.table.gas[g] ? Array.from(e.table.gas[g]) : null, P = J.prop[g];
  const table = !tv ? null : mode === 'conc' ? tv.map(v=> fin(v) ? v*mul : NaN) : P ? tv.map(v=> fin(v) ? v*P.k : NaN) : null;
  const bad = xs.map((_, k)=> J.bad(k, g)), nd = xs.map((_, k)=> !!(res[k] && res[k].gases && res[k].gases[g] && res[k].gases[g].det === false));
  const O = { res, g, c, G, mode, xs, unit, fit, tv, table, bad, nd, val, ...overviewAxes(fit, table, xs) };
  O.ylabel = mode === 'conc' ? `${G.txt} (${unit})` : `${G.txt} area`;
  O.pts = [];
  fit.forEach((v, k)=>{ if (fin(v)) O.pts.push({ k, x: xs[k], y: v, color: bad[k] ? C_BAD : S.C_FIT }); });
  O.look = overviewLook(e, O);
  return O;
}
function overviewAxes(fit, table, xs){
  const all = [...fit, ...(table || [])].filter(fin);
  const xmin = Math.min(...xs), xmax = Math.max(...xs), dx = (xmax - xmin)*0.04 || 0.5;
  const ylo = all.length ? Math.min(0, ...all) : 0, yhi = all.length ? Math.max(...all) : 1;
  return { xr: [xmin - dx, xmax + dx], yr: [ylo, yhi*1.08 || 1] };
}
// What a point hovered says: its injection and time, the fit (not detected: 0, v623), the
// threshold T and the upper limit U, the table's value, χ²ᵣ.
function overviewLook(e, O){
  const tUnit = e.table && e.table.altExport === true ? 'ppm' : '%mol';
  const fmtV = v => !fin(v) ? '—' : O.mode === 'conc' ? `${sig(v, 4)} ${O.unit}` : sig(v, 5);
  return k =>{
    const r = O.res[k], x = r && r.gases && r.gases[O.g], tvk = O.tv ? O.tv[k] : NaN;
    const lines = [injName(e, k), `fit: ${fmtV(O.fit[k])}${O.nd[k] ? ', not detected' : ''}`];
    if (x && fin(x.T)) lines.push(`threshold T: ${fmtV(O.val(x.T))}`);
    if (x && fin(x.U)) lines.push(`upper limit U: ${fmtV(O.val(x.U))}`);
    if (O.tv) lines.push(`GC table: ${fin(tvk) ? sig(tUnit === 'ppm' ? tvk*1e4 : tvk, 4) + ' ' + tUnit : 'n.a.'}`);
    lines.push(`χ²ᵣ: ${x && fin(x.chi2r) ? x.chi2r.toFixed(2) : '—'}`);
    if (O.bad[k]) lines.push('suspicious');
    return lines;
  };
}
// A lighter tint of a colour (#rrggbb): `f` of the way to white.
export const tint = (hex, f)=>{ const n = parseInt(hex.slice(1), 16), ch = s => Math.round(((n >> s) & 255) + (255 - ((n >> s) & 255))*f); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; };
// The injection nearest a point (cx, cy) of plot P on screen, within 14 px (−1: none).
export function nearest(P, pts, cx, cy){
  let best = -1, bd = 14;
  pts.forEach(q=>{ if (q.x < P.xmin || q.x > P.xmax) return; const d = Math.hypot(P.px(q.x) - cx, P.py(q.y) - cy); if (d < bd){ bd = d; best = q.k; } });
  return best;
}

/* ---- The status, the card's alerts ---- */
/* What the status line says and how Integrate stands (gc-integ.js paintStatus): { st
   (status), left (this card's chromatograms not integrated with the method its results come
   from), pending (its windows edited and not integrated), m (that method), pct, state:
   'running' (the job, while it has something of this card's to do: its run, its files
   left that no Stop on it holds) | 'failed' | 'stopped' (its Stop holding its files left, or
   its run stopped with the windows still edited) | 'pending' | 'left' | 'done' | 'none' }. (v578: to v577 'soon', the
   method changed and integrated again a moment after.) */
export function progressOf(U, S, C){
  const st = status(S), left = leftUnder(U, S, C, C.method), pending = isPending(U, C);
  const total = entriesOf(S).reduce((s, e)=> s + e.n, 0), busy = !!st.job && (!!C.run || (left > 0 && !C.halted));
  const pct = busy && st.job.total ? Math.round(100*st.job.done/st.job.total) : 0;
  // (windows edited with no chromatogram at all: no result shown to say whose)
  const state = busy ? 'running' : st.failed && (left || pending) ? 'failed' : (C.halted && left) || (C.stopped && pending) ? 'stopped'
    : pending && (total || calUsed(C).length) ? 'pending' : left ? 'left' : total ? 'done' : 'none';
  return { st, left, pending, m: C.method, pct, state };
}
/* The facts the card's alerts say (gc-integ-html.js alertsHtml): the files that could not
   be read (errs); what to check (warn: what the reading of a file said, v615, its note, raw
   chromatograms alone, a gas's injections outside its standards' range; v622 no count that
   differs: a pair is no other); the injection methods with files and no standards of their own
   while another has some (noStds, v631: their names; their files take their tables' k). */
export function alertFacts(U, S, C){
  const es = entriesOf(S), warn = [], used = new Set(calUsed(C).map(f=> methodAt(C.method, f, true)));
  const runs = [...new Set(es.map(e=> methodAt(C.method, e.tcd, false)))].sort((a, b)=> a - b);
  const noStds = used.size ? runs.filter(i=> !used.has(i)).map(i=> C.method.methods[i].name) : [];
  es.forEach(e=>{
    if (e.d.error) return;
    if (e.d.note) warn.push({ kind: 'read', e, note: e.d.note });
    if (!e.table) warn.push({ kind: 'alone', e });
  });
  /* A gas calibrated by standards whose injections fall outside the standards' range:
     extrapolated, said (below the lowest standard the intercept weighs most: the real O₂
     runs, about 0.03 %mol, lie far under the 0.2 %mol standard). */
  Object.keys(S.GAS).forEach(g=> runs.forEach(i=>{
    const L = calFit(U, S, C, g, i);
    if (!L) return;
    const cs = L.pts.map(q=> toPct(q.conc, C.cal.unit)), lo = Math.min(...cs), hi = Math.max(...cs);
    es.forEach(e=>{
      const R = resOf(U, S, C, e.tcd);
      if (e.d.error || !R.res || R.i !== i) return;
      // (a gas not detected is below the range of no standard: v623)
      const v = R.res.map(x=> x && x.gases && x.gases[g] && fin(x.gases[g].area) && x.gases[g].det !== false ? toPct((x.gases[g].area - L.intercept)/L.slope, C.cal.unit) : NaN).filter(fin);
      const out = v.filter(c=> c < lo || c > hi).length;
      if (out) warn.push({ kind: 'out', e, g, out, n: v.length, lo, hi, below: v.some(c=> c < lo), L });
    });
  }));
  return { errs: es.filter(e=> e.d.error), warn, noStds };
}

/* ---- Its CSVs ----
   Each row ends with the method its results come from: its injection method (v631: its name, its
   injection, blank where none (v627), its declared and real gases) and its windows (v578: the
   method applied, never windows edited and not integrated; to v577 none, and the windows changed,
   chromatogram.csv gave the previous method's model with no word of it, integration.csv no
   values). */
const INJ_HEADS = ['Method', 'Loop volume (mL)', 'Column flow (mL/min)', 'Split ratio', 'Purge (mL/min)', 'Declared gas', 'Real gas'];
const winHeads = (gasOf, m)=> [...INJ_HEADS, ...m.windows.flatMap(w=>{ const n = windowName(gasOf, w, 'csv'); return [`${n} window from (s)`, `${n} window to (s)`]; })];
// (s: the card's method, i: the file's injection method's place there)
const winCells = (U, s, i)=>{
  const x = s.methods[i];
  return [x.name, ...INJECTION.map(f=>{ const v = x.injection[f.k]; return fin(v) ? U.fmtNum(v, f.dec) : ''; }), CARRIERS[x.decl].csv, CARRIERS[x.real].csv, ...s.windows.flatMap(w=> [U.fmtNum(w.from, 2), U.fmtNum(w.to, 2)])];
};
/* integration.csv: every chromatogram's values (the run overview's); each gas detected or not,
   its threshold and, not detected, its upper limit, as area and %mol (v623: its area and %mol
   then 0). */
export function integrationCsv(U, S, C, es){
  const gs = Object.keys(S.GAS), gasOf = S.gasOf;
  let t = U.csvLine(['File', 'Table', 'Injection', 'Injection date', ...gs.flatMap(g=>{ const n = gasOf(g).csv; return [`${n} area`, `${n} detected`, `${n} threshold (area)`, `${n} upper limit (area)`, `${n} area sd`, `${n} apex (s)`, `${n} chi2r`,
    `${n} (%mol)`, `${n} upper limit (%mol)`, `${n} source`, `${n} table (%mol)`, `${n} suspicious`]; }), 'Flags', ...winHeads(gasOf, C.method)]);
  es.forEach(e=>{
    if (e.d.error) return;
    const R = resOf(U, S, C, e.tcd), res = R.res || [], conv = convAll(U, S, C, e, res), J = judge(S, e, res), win = winCells(U, C.method, R.i);
    for (let k = 0; k < e.n; k++){
      const r = res[k], times = aligned(e) ? e.table.injDates : null;
      t += U.csvLine([e.tcd.name, e.table ? e.table.name : '', String(k + 1), times ? isoLocal(times[k]) : '', ...gs.flatMap(g=>{
        const x = r && r.gases && r.gases[g], c = conv[g];
        return [U.fmtNum(x ? x.area : NaN, 6), x && typeof x.det === 'boolean' ? (x.det ? 'yes' : 'no') : '', U.fmtNum(x ? x.T : NaN, 6), U.fmtNum(x ? x.U : NaN, 6),
          U.fmtNum(x ? x.sd : NaN, 6), U.fmtNum(x ? x.tApex : NaN, 3), U.fmtNum(x ? x.chi2r : NaN, 4),
          x && c && c.f ? U.fmtNum(concOf(c, x), 6) : '', x && c && c.f && fin(x.U) ? U.fmtNum(c.f(x.U), 6) : '', c && c.f ? (c.how === 'cal' ? 'calibration' : `transfer (k = ${sig(c.k, 6)})`) : '', aligned(e) && e.table.gas[g] ? U.fmtNum(e.table.gas[g][k], 6) : '',
          r ? (J.bad(k, g) ? 'yes' : 'no') : ''];
      }), J(k).join('; '), ...win]);
    }
  });
  return t;
}
// A chromatogram drawn (drawnOf, its method `m`): the whole of it, its model and
// parts and its residuals, these blank outside the fit window; each window's named in ASCII,
// as the legend names it ("model (H2-O2)": v582, to v581 "model H2O2").
export function chromCsv(U, gasOf, d){
  const at = new Map(), cols = [], heads = [];
  const put = (h, xs, ys)=>{ const m = new Map(); xs.forEach((x, i)=> m.set(x, ys[i])); cols.push(m); heads.push(h); };
  d.curves.forEach(({ wr, c })=>{
    const n = curveName(gasOf, d.m, wr, 'csv');
    if (c.model) put(`model (${n})`, c.t, c.model);
    if (c.base) put(`baseline (${n})`, c.t, c.base);
    Object.entries(c.peaks || {}).forEach(([name, cv])=> put(`${name} (on the baseline)`, c.t, c.base ? cv.map((v, i)=> v + c.base[i]) : cv));
    if (c.residual) put(`residual (${n})`, c.t, c.residual);
  });
  d.t.forEach((x, i)=> at.set(x, d.y[i]));
  const win = winCells(U, d.m, d.i);
  let ct = U.csvLine(['Time (s)', 'TCD signal', ...heads, ...winHeads(gasOf, d.m)]);
  d.t.forEach(x=>{ ct += U.csvLine([U.fmtNum(x, 4), U.fmtNum(at.get(x), 6), ...cols.map(m=> m.has(x) ? U.fmtNum(m.get(x), 6) : ''), ...win]); });
  return ct;
}

/* What the reading of raw chromatograms said (gc-tcd-read.js readTcd's note), about a file: an
   item (alerts.js groupedLines, v643), grouped by the kinds a note says (NOTE_ISSUE), each file's
   note its own; under the module's drop zone, the Integration card's and the Calibration window's. */
export const tcdItem = (name, note)=> lineItem(name, NOTE_ISSUE, { line: fileLine(name, note), detail: note.replace(/[.]$/, '') });

/* ---- The calibration's window ---- */
/* A file dropped, told by what it holds (v549): raw chromatograms (gc-pair.js looksTcd),
   { kind: 'tcd', name, bytes, d }, or a GC table (gc.js's reader), { kind: 'table', name,
   bytes, t }; else { bad } (why it is not loaded: an item, alerts.js lineItem). */
export function takeDropped(S, name, bytes){
  let text;
  try { text = decodeText(bytes); } catch(e){ return { bad: lineItem(name, 'not text') }; }
  if (looksTcd(text)){
    let d;
    try { d = readTcd(text); } catch(e){ d = { error: String(e && e.message || e) }; }
    if (d.error) return { bad: lineItem(name, `raw chromatograms that cannot be read: ${d.error}`) };
    return { kind: 'tcd', name, bytes, d };
  }
  const t = tableOf(S, bytes);
  // (a GC table with no injection to read, its why: v571; to v570 "neither raw chromatograms
  // nor a GC table" all the same; v618 why it is neither, gc-pair.js NEITHER)
  if (t.error) return { bad: lineItem(name, t.error) };
  return { kind: 'table', name, bytes, t };
}
/* The calibration's files as the module's list shows them (v618, gc-integ.js calList, utils.js
   renderUnifiedFileList), a row each. Its parts (FILE's lines, gc-pair.js's files): a pair's
   table, its label, included and mark with it, then its raw chromatograms, their levels; a file
   alone, told by what it holds (kindOf, by its bytes, once), waiting (`warn`). A part's count:
   its table's injections (its rows with a date), or the chromatograms (calCount; 0 where its
   bytes no longer read). */
const kinds = new WeakMap();
function kindOf(b){
  if (!kinds.has(b)){ let k; try { k = looksTcd(decodeText(b)) ? 'tcd' : 'table'; } catch(e){ k = 'table'; } kinds.set(b, k); }
  return kinds.get(b);
}
const own = f => ({ ...(f.label != null ? { label: f.label } : {}), ...(f.included === false ? { included: false } : {}), ...(f.hand ? { hand: true } : {}) });
export const calParts = f => f.table
  ? [{ kind: 'table', name: f.table.name, rawBytes: f.table.rawBytes, ...own(f) }, { kind: 'tcd', name: f.name, rawBytes: f.rawBytes, levels: f.levels, ...(f.hand ? { hand: true } : {}) }]
  : [{ kind: kindOf(f.rawBytes), ...f }];
export function calCount(S, x){
  if (x.kind === 'tcd'){ const d = dataOf(S, x); return d.error ? 0 : d.cols.length; }
  const t = tableOf(S, x.rawBytes);
  return t && !t.error ? t.injDates.length : 0;
}
// A row of parts made a file of the calibration again: a table and raw chromatograms a pair, else the file alone.
function calRow(r){
  const t = r.find(x=> x.kind === 'table'), c = r.find(x=> x.kind === 'tcd');
  const { kind: _k, ...x } = r[0];
  return r.length > 1 ? { name: c.name, rawBytes: c.rawBytes, levels: c.levels, table: { name: t.name, rawBytes: t.rawBytes }, ...own(t), ...(c.hand ? { hand: true } : {}) } : x;
}
const stem = name => name.replace(/\.[^.]+$/, '');
export const calListRow = f => ({ name: f.table ? f.table.name : f.name, label: f.label != null ? f.label : stem(f.table ? f.table.name : f.name), ...(f.included === false ? { included: false } : {}),
  ...(f.table ? { rawFiles: [{ name: f.table.name, bytes: f.table.rawBytes }, { name: f.name, bytes: f.rawBytes }] } : { rawBytes: f.rawBytes }) });
export const calPartsList = f => calParts(f).map(x=> ({ name: x.name, warn: f.table ? '' : x.kind === 'tcd' ? 'raw chromatograms waiting for their GC table: left out of the standards until paired' : 'a GC table waiting for its raw chromatograms: left out of the standards until paired' }));
/* A file dragged by its grip onto another (gc-pair.js pairByHand, the module's list's rule): the
   calibration with its rows so, or why not. */
export function calByHand(S, cal, from, to){
  const rows = cal.files.map(calParts), P = pairByHand(rows, from, to, x => x.kind, x => calCount(S, x));
  return P.why || P.rows === rows ? { cal, why: P.why } : { cal: { ...cal, files: P.rows.map(calRow) }, why: '' };
}
/* A calibration a state holds, its pairs taken by the rule (v621, the user's decision: a project
   saved before v620 may hold two of a kind, or a table and raw chromatograms of two counts, paired
   by their names; to v620 opened so): each file told by what it holds, a pair that cannot be one
   unpaired, its files waiting in its place (gc-pair.js unpaired: the module's rule), raw
   chromatograms with their levels; and why, as a drop says it. → { cal, said } (cal the same
   where none). */
export function calUnpaired(S, cal){
  const rows = cal.files.map(f=> calParts(f).map(x=> ({ ...x, kind: kindOf(x.rawBytes) }))), P = unpaired(rows, x => x.kind, x => calCount(S, x));
  if (!P.said.length) return { cal, said: [] };
  const was = new Map(rows.map((r, i)=> [r, cal.files[i]]));
  const alone = ({ kind, levels, ...x })=> kind === 'tcd' ? { ...x, levels: levels || [] } : x;
  return { cal: { ...cal, files: P.rows.map(r=> was.get(r) || alone(r[0])) }, said: P.said };
}
/* The files dropped on the window (`got`, takeDropped's), the calibration after (v618): the files
   not in it yet (by name: `dup`) loaded, paired as the module's list pairs them (gc-pair.js
   pairUp: by their names, else by what they hold), with each other and with its files alone not
   parted by hand: a file alone takes its partner in its place, then the drop's rows; a file left
   alone, a pair by name of two counts too (v620, the user's decision: to v619 not loaded), is
   loaded, waiting. `bad` is takeDropped's alone. What the reading of a file loaded said, said too:
   raw chromatograms' (v615), a table's injections out of time order (v620, kept so).
   Said to check (`check`, items: alerts.js lineItem, v643): what the pairing left (pairedLines),
   the files waiting, each its count, what the reading of raw chromatograms loaded said (v615:
   tcdItem). → { cal (the same where nothing is
   loaded), dup, check, made: the raw chromatograms of the pairs made } (to v617 a file alone
   waited in the window, `held`, not in the project). */
// (a file of a drop waiting for its partner, n its injections or chromatograms)
function waitItem(x, n){
  const [what, count, why] = x.kind === 'tcd' ? ['raw chromatograms', plural(n, 'chromatogram'), 'without their GC table: waiting for it, left out of the standards; drop it too, or drag a file by its own grip onto its partner']
    : ['a GC table', plural(n, 'injection'), 'without its raw chromatograms: waiting for them, left out of the standards; drop them too, or drag a file by its own grip onto its partner'];
  return lineItem(x.name, `${what} ${why}`, { line: fileLine(x.name, `${what} (${count}) ${why}`), detail: count });
}
export function calDrop(S, cal, got){
  const loaded = new Set(cal.files.flatMap(f=> f.table ? [f.name, f.table.name] : [f.name])), count = x => calCount(S, x);
  const dup = got.filter(x=> loaded.has(x.name)).map(x=> x.name), news = got.filter(x=> !loaded.has(x.name)), check = [];
  news.forEach(x=>{ if (x.kind === 'tcd') prime(S, x.bytes, x.d); });
  const fresh = news.map(x=> x.kind === 'tcd' ? { kind: 'tcd', name: x.name, rawBytes: x.bytes, levels: x.d.cols.map(blankLevel) } : { kind: 'table', name: x.name, rawBytes: x.bytes });
  const noteOf = new Map(news.map((x, k)=> [fresh[k], x.kind === 'tcd' ? x.d.note && tcdItem(x.name, x.d.note)
    : outOfOrderWhy(x.t) && lineItem(x.name, OUT_OF_ORDER, { line: fileLine(x.name, outOfOrderWhy(x.t)), detail: outOfOrderAt(x.t) })]));
  const rows = cal.files.map(calParts), P = pairUp(rows.filter(r=> r.length === 1 && !r[0].hand).map(r=> r[0]), fresh, x => x.kind, count);
  const pairOf = new Map(), made = new Set();
  P.pairs.forEach(p=>{ p.forEach(x=> pairOf.set(x, p)); made.add(p[1].name); });
  const out = rows.map(r=> r.length === 1 && pairOf.has(r[0]) ? pairOf.get(r[0]) : r), placed = new Set(out.flat()), told = new Set([...P.twins.flatMap(x=> x.files), ...P.apart.flat()]);
  check.push(...pairedLines(P, x => x.kind, count));
  for (const x of fresh){
    if (placed.has(x)) continue;
    const row = pairOf.get(x) || [x];
    row.forEach(y=> placed.add(y));
    out.push(row);
    if (row.length < 2 && !told.has(x)) check.push(waitItem(x, count(x)));
  }
  fresh.forEach(x=>{ if (placed.has(x) && noteOf.get(x)) check.push(noteOf.get(x)); });
  return { cal: fresh.some(x=> placed.has(x)) ? { ...cal, files: out.map(calRow) } : cal, dup, check, made };
}
/* The injection methods the calibration window draws the lines of (v631): those with files, a run's
   or a standard (their places, in order); chips choose among them where they are more than one. */
export const calMethods = (S, C)=> [...new Set([...entriesOf(S).map(e=> methodAt(C.method, e.tcd, false)), ...calUsed(C).map(f=> methodAt(C.method, f, true))])].sort((a, b)=> a - b);
// How many of the standards' chromatograms are not integrated with the card's method.
export const stdsLeft = (U, S, C)=> calUsed(C).reduce((s, f)=>{ const r = resIn(S, C, recKey(U, C.method, f, true)); return s + (r ? r.filter(x=> !x).length : dataOf(S, f).error ? 0 : dataOf(S, f).cols.length); }, 0);
// A thumbnail's polyline of a standard's chromatogram over the windows (range lo–hi), or ''.
export function thumbPoints(d, j, lo, hi, W, H){
  const t = d.t, y = d.cols[j], xs = [], ys = [];
  for (let i = 0; i < t.length; i += 2) if (t[i] >= lo && t[i] <= hi && fin(y[i])){ xs.push(t[i]); ys.push(y[i]); }
  if (xs.length < 2) return '';
  const y0 = Math.min(...ys), y1 = Math.max(...ys) || y0 + 1;
  return xs.map((x, i)=> `${((x - lo)/(hi - lo)*W).toFixed(1)},${(H - 1 - (ys[i] - y0)/((y1 - y0) || 1)*(H - 2)).toFixed(1)}`).join(' ');
}
/* A gas's standards of injection method i as its plot draws them: the line (L, or null), the
   standards (pts), their levels (xs) and areas (ys), the plot's x top (xmax) and y range (ylo, ymax). */
export function calGasOf(U, S, C, g, i){
  const L = calFit(U, S, C, g, i), pts = calPoints(U, S, C, g, i);
  if (!pts.length) return { L, pts };
  const xs = pts.map(x=> x.lv[g]), ys = pts.map(x=> x.r.gases[g].area);
  const xmax = Math.max(...xs) || 1, ymax = Math.max(...ys, L ? L.slope*xmax + L.intercept : 0) || 1;
  return { L, pts, xs, ys, xmax, ymax, ylo: Math.min(0, ...ys, L ? L.intercept : 0) };
}
// A line's levels: [concentration, the standards at it (each with its fitted area)], in order.
export function levelsOf(L){
  const levels = new Map();
  (L.residuals || []).forEach(r=>{ const k = String(r.conc); if (!levels.has(k)) levels.set(k, []); levels.get(k).push(r); });
  return [...levels.entries()].sort((a, b)=> a[0] - b[0]);
}

/* ---- The card's state: saved and put back ---- */
// (ovGas a list of one gas, as every version from v544 writes it)
// (and the method as edited where it is not the one applied: `edit`, v578; each as setupOut writes it, v631)
export const snapshotOf = (U, C)=> ({ method: clone(setupOut(C.method)), ...(isPending(U, C) ? { edit: clone(setupOut(C.edit)) } : {}), cal: calCopy(C.cal), ovGas: [C.ovGas], ovY: C.ovY });
/* A state put back: the method its results come from, the method as edited (a window an
   edit lacks, the method's; none, the method's), its calibration with its pairs taken by the
   rule (why those unpaired: calApart, v621; its files left out: calLost), the overview's gas
   and y; no stop said. */
export function restoreCard(U, S, C, s0){
  const s = U.isObj(s0) ? s0 : {};
  C.method = setupIn(U, s.method);
  C.edit = U.isObj(s.edit) ? setupIn(U, s.edit, C.method) : clone(C.method);
  const P = calUnpaired(S, calIn(U, s.cal));
  C.cal = P.cal; C.calApart = P.said;
  C.calLost = calLost(U, s.cal);
  C.ovGas = (Array.isArray(s.ovGas) ? Object.keys(S.GAS).find(g=> s.ovGas.includes(g)) : null) || 'h2';
  C.ovY = U.oneOf(s.ovY, ['conc', 'area']);
  C.stopped = false;
  C.valuesKept.clear();
}
/* Whether every file of a card has the same key under methods a and b (v631: a method renamed, a
   method with no file changed, a file put on a method of the same injection: nothing to integrate). */
export const sameWork = (U, S, C, a, b)=> tcdRecs(S, C).every(r=>{ const std = isStd(C, r); return recKey(U, a, r, std) === recKey(U, b, r, std); });
/* A method edited (setMethod: its windows, v631 its injection methods and their files, the
   Options window's): taken as the card's (normalized: setupIn), pending until Integrate applies it
   (v578: to v577 applied at once, integrated a moment after); on a card with no result of the
   method applied (none of its files and standards integrated yet, or none loaded), nothing to
   keep: applied as it is (v581; to v580 pending all the same, the files loaded after them
   integrated with the windows before); and so where it changes no file's key (sameWork, v631).
   → whether applied. */
export function takeEdit(U, S, C, m){
  const none = !tcdRecs(S, C).some(r=> (resIn(S, C, recKey(U, C.method, r, isStd(C, r))) || []).some(Boolean));
  C.edit = setupIn(U, setupOut(m), C.method);
  const now = none || sameWork(U, S, C, C.edit, C.method);
  if (now) C.method = clone(C.edit);
  return now;
}
/* The files on a method of the user's that are no longer the card's let go (v631): a file new to
   the card is on Standard, though one of its name was on another before (its raw chromatograms
   in the tab's list, included or not; its standards in the calibration). In place; → whether any. */
export function prune(S, C){
  const runs = new Set(S.ctx.all.flatMap(r=> [r, r.mate]).filter(r=> r && S.ctx.isTcd(r)).map(r=> r.name)), stds = new Set(C.cal.files.map(f=> f.name));
  let any = false;
  const keep = (o, has)=>{ const n = Object.fromEntries(Object.entries(o).filter(([k])=> has.has(k))); any = any || Object.keys(n).length < Object.keys(o).length; return n; };
  [C.method, C.edit].forEach(s=>{ s.files = keep(s.files, runs); s.stds = keep(s.stds, stds); });
  return any;
}
/* The files the Options window lists under method s (v631, gc-opts-html.js filesHtml): the runs'
   raw chromatograms (entriesOf's: their label, their files' names in the tooltip), then the
   standards (the calibration's pairs used), each { key ('r:' or 's:' and its name), label, title,
   std, m: its method's place }. */
export function optsFiles(S, C, s){
  const runs = entriesOf(S).map(e=> ({ key: 'r:' + e.tcd.name, label: e.label, title: fileTitle(e), std: false, m: methodAt(s, e.tcd, false) }));
  return runs.concat(calUsed(C).map(f=>{ const l = calListRow(f).label; return { key: 's:' + f.name, label: l, title: `${l} (${f.table.name} + ${f.name}, standards)`, std: true, m: methodAt(s, f, true) }; }));
}
// (what gc.js shows of a card beside its state, and what it gives back)
export const showsOf = (S, C)=>{ const e = curOf(S, C); return e ? { file: e.name, k: C.selK } : null; };
export function showNext(U, C, v){ if (U.isObj(v) && typeof v.file === 'string'){ C.selName = v.file; C.selK = Number.isInteger(v.k) && v.k >= 0 ? v.k : 0; } }

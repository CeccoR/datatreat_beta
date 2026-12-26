/* =========================================================
   XRPD — what the module's host of its cards works out that touches no page (xrd.js wires
   it to the drop zone, the file list, the cards, the standard's two windows and the
   history; tests/xrdmodel.test.mjs calls it in Node): a file's scans made patterns (each
   scan one, 2θ ascending, their arrays fixed and shared), read again from a project's
   bytes (kept by them); a file and a project as a restore takes them (the files read
   again, those left out, the sample on show, a kind's settings, the cards' records, those
   of a new project where it has none); the per-sample slots of the cards' settings; what a
   run wrote patched into the states of the history; the cards' states saved; the patterns a drop loads; what the tab shows beside its state
   and what it is given back. Taken out of v562's xrd.js (createXrd, one closure of 488
   lines, and the functions round it) with their operations in their order: the same
   values to the last bit.

   utils.js's and modkit.js's helpers, and the page's reading of a file's bytes, are handed
   in as one object, U = { isObj, colorOf, scansOf } (xrd.js U; scansOf(bytes, x, name): a
   file's bytes read, an XRDML file parsed as XML, xrd-instr.js readXrdmlScans' scans, a text
   file read with the options x, xrd-text.js readXrdText's (v635), or why not).
========================================================= */
import { fixed, own, setOwn, isObj } from './db.js';
import { keepSeen, thrownWhy, sameKeys } from './alerts.js';
import { cifRef, cifIn, newEntry, cifList, listIn } from './xrd-peaks-model.js';
import { optsIn, optsFor } from './importopts-model.js';
import { samplesOf, fileOf } from './filelist-model.js';
import { IMPORT, OWN, readKey } from './xrd-text.js';

export { OWN };

/* A file's scans as read, kept by its bytes for every instance (the file's bytes are the
   same array in the tabs, their histories and their parked states): a tab woken, or an
   undo, reads none again, and its patterns are the same arrays as before, shared by its
   history (to v517 one cache, the module's one instance's). An XRDML file's under '',
   whatever the options; a text file's under the key of the options it is read with (v635,
   xrd-text.js readKey): the same bytes read once per options, as importopts-model.js
   readingsBy keeps the other modules' (a tab's states, its undo, two tabs of other options). */
const reread = new WeakMap();
/* The scans of a file's bytes, read once a bytes and options (U.scansOf; a reader that throws
   gives why, alerts.js thrownWhy), whose patterns are the same arrays each time: a drop's, a
   restore's (readAgain), the options changed. x: the options the file is read with
   (importopts-model.js optsFor's); name: the file's. */
export function readingOf(U, b, x, name){
  let m = reread.get(b);
  if (!m) reread.set(b, m = new Map());
  const k = m.has('') ? '' : readKey(x, name);
  if (m.has(k)) return m.get(k);
  let all, key = k;
  try { all = U.scansOf(b, x, name); if (!all.some(sc=> sc.text)) key = ''; } catch (e){ all = [{ error: thrownWhy(e) }]; }
  m.set(key, all);
  return all;
}
// The scans a pattern's file was read into, under the options x (what the reading said of it,
// xrd-html.js fileNotes); null where none are (no bytes, or not read with these options).
export const keptScans = (f, x)=>{ const m = f.rawBytes && typeof f.rawBytes === 'object' ? reread.get(f.rawBytes) : null; return m ? m.get('') || m.get(readKey(x, fileOf(f))) || null : null; };
/* A pattern's scan among those its file was read into (`all`): its own (f.scan; the first,
   none given), or why it has none: its file not read at all, why (v589: to v588 every pattern
   but the first of such a file "no such scan"); its scan past those the file holds, how many
   it holds (v591: to v590 "no such scan"). */
export function scanOf(all, f){
  const k = Number.isInteger(f.scan) && f.scan >= 0 ? f.scan : 0;
  if (all[k]) return all[k];
  return all.length === 1 && all[0].error ? all[0] : { error: `the file holds ${all.length === 1 ? 'one scan' : all.length + ' scans'}, not scan ${k + 1}` };
}

/* ---- A file read, and a state put back (pure: the module's, for every instance) ---- */
// A scan run downwards (start above end) turned round: the plots, the peak search and
// the Rietveld card take 2θ ascending (rawBytes keep the file as it was).
export const ascending = f => f.x.length > 1 && f.x[0] > f.x[f.x.length-1]
  ? { ...f, x: f.x.slice().reverse(), y: f.y.slice().reverse(), ...(f.varMul ? { varMul: f.varMul.slice().reverse() } : {}) } : f;
/* A pattern's 2θ, intensities and variance factors never change once read (a file read
   again gives new ones): fixed (db.js; to v517 frozen, which holds a double in twice the
   memory), so that the undo history's key of a state (stateKey) takes each once, by a
   hash kept for it, a state parked shares them, and a view drawn from them is not drawn
   again for a state that holds the same (to v490 every edit wrote them out, 25 ms with 12
   patterns, and every restore, an undo too, copied them anew, each view drawn again).
   A scan's arrays are made so once, 2θ ascending, and shared by the pattern loaded and
   every restore of it; a file's of a project with no bytes are fixed where restored. */
export const fixedArrs = f => { ['x', 'y', 'varMul'].forEach(k=> fixed(f[k])); return f; };
export const scanArrays = sc => sc.arrs || (sc.arrs = fixedArrs(ascending({ x: sc.x, y: sc.y, ...(sc.varMul ? { varMul: sc.varMul } : {}) })));

// A text file's instrument, as its reading (xrd-text.js) makes it from its header and the options,
// on its pattern (xrd-rv-model.js instrOf: an XRDML file's from its header, whatever a record holds).
const instrIn = sc => sc.instr ? { instr: sc.instr } : {};
/* A file's scans, each a pattern of its own (v635: a text file's series side by side so too,
   named as below): one scan, the file as it was read up to
   v483; several (a series measured in one go), "<file> (scan k)" each (labelled with the
   sample's name the file gives in place of the file's, v532), k counting every
   scan of the file, its name the file's with " (scan k)" before the extension (a key of
   the cards' results: one per pattern), the file's bytes shared, and scan (k − 1) and
   src (the file's name) kept for reading it again and for the "already loaded" test (to
   v483 the first scan alone was read, the others never seen). A scan that cannot be read
   is left out (skipped says why); none readable, the file is refused with the reasons.
   → { pats: [{ f, k, notes }], skipped, n } or { error } */
export function patternsOf(name, rawBytes, scans, sample = ''){
  const n = scans.length, base = name.replace(/\.[^.]+$/, ''), ext = name.slice(base.length), own = sample || base;
  const ok = scans.map((sc, k)=> ({ sc, k })).filter(q=> !q.sc.error);
  if (!ok.length) return { error: n > 1 ? scans.map((sc, k)=> `scan ${k+1}: ${sc.error}`).join('; ') : scans[0].error };
  // (a text file's patterns side by side, v635: named as every module's samples of a file are,
  // filelist-model.js samplesOf, each labelled with its series' name where it has one)
  const named = (sc, k)=> sc.text ? samplesOf(name, { samples: [{ k, ...(sc.name ? { label: sc.name } : {}) }] })[0] : { name: `${base} (scan ${k+1})${ext}`, label: `${own} (scan ${k+1})` };
  const pats = ok.map(({ sc, k })=>{ const a = scanArrays(sc), nm = n > 1 ? named(sc, k) : { name, label: own };
    return { k, notes: sc.notes, f: { name: nm.name, label: nm.label,
      x: a.x, y: a.y, rawBytes, ...(n > 1 ? { src: name, scan: k } : {}), ...(sc.meas ? { meas: sc.meas } : {}), ...(a.varMul ? { varMul: a.varMul } : {}), ...instrIn(sc) } }; });
  return { pats, n, skipped: scans.map((sc, k)=> sc.error ? `scan ${k+1} not read: ${sc.error}` : null).filter(Boolean) };
}
// A file's patterns a drop loads: those whose names are not in the list (`existing`); a
// scan whose name is (one of the file's, dropped again after others were removed, or a
// file loaded under that name: its results by it) stays as it is.
export const freshOf = (r, existing)=> r.pats.filter(q=> !(q.f.src && existing.has(q.f.name)));
/* A pattern of a file loaded again (v604, alerts.js BYTES BACK): x, the record of that pattern
   without its file's bytes whose 2θ and intensities are the ones its scan reads as (q, a pattern
   patternsOf gives), given back with them; else null. */
export const backOf = (q, x)=> x.name === q.f.name && !(x.rawBytes instanceof Uint8Array) && sameKeys(x, q.f, ['x', 'y']) ? { ...x, rawBytes: q.f.rawBytes } : null;

/* What the Import Options window says of a pattern (v630, importopts.js): its 2θ range and
   points, its scan where its file has several; an XRDML file's intensities' unit (counts, or a
   rate: counts per second) and what its scan's reading noted, nothing to set; a text file's
   (v635) how it was read (its columns, its unit, its weights) and its own fields (OWN), or why
   it does not read with these options (its data as read before), a row its file's (`more`, its
   other patterns side by side: v635). scans: its file's under the options it is read with
   (keptScans), none: its record alone. `std`: the instrumental standard's. */
export function importRow(f, scans, std = false, more = 0){
  const sc = scans && scanOf(scans, f), n = f.x ? f.x.length : 0, text = f.instr && f.instr.text;
  const range = n ? `2θ ${+f.x[0].toFixed(3)}–${+f.x[n - 1].toFixed(3)}° (${n} points)` : 'no points';
  const pre = `${std ? 'The instrumental standard. ' : ''}${Number.isInteger(f.scan) && !text ? `Scan ${f.scan + 1} of ${f.src || 'its file'}: ` : ''}`;
  const also = more ? ` (its first pattern; ${more} more side by side)` : '';
  if (text) return { name: fileOf(f), own: OWN, bad: !!(sc && sc.error), read: sc && sc.error ? `${pre}Not read with these options: ${sc.error}; the pattern read before is kept (${range}).` : `${pre}${range}${also}; ${sc ? sc.notes.join('; ') : 'read as text'}.` };
  const unit = sc && !sc.error ? `; intensities${sc.unit ? ` in ${sc.unit}` : ''}, read as ${sc.rate ? 'counts per second' : 'counts'}` : '';
  const notes = sc && !sc.error && sc.notes && sc.notes.length ? `; ${sc.notes.join('; ')}` : '';
  return { name: f.name, own: [], read: `${pre}${range}${unit}${notes}.` };
}
/* The patterns other options read otherwise (v635: a text file's 2θ, intensities, their
   variance factors or its instrument; an XRDML file's never): s, the state with those options
   (readsOf); files and std, the patterns and the standard as they are. → { names (the samples'),
   std (whether the standard's) } */
export function changedReads(U, s, files, std){
  const R = readsOf(U, s), moved = (f, was)=> !!f && !!was && f.name === was.name && f.rawBytes === was.rawBytes && !sameKeys(f, was, ['x', 'y', 'varMul', 'instr']);
  return { names: new Set(R.reads.filter(f=> f && moved(f, files.find(g=> g.name === f.name))).map(f=> f.name)), std: moved(R.stdRead, std) };
}
/* A state without the Rietveld results of the patterns other options read otherwise (ch,
   changedReads: they were refined on the reading before): every card's (its Rietveld settings,
   kept while it is a Scherrer card too), the standard's. → { s (a copy; the state itself where
   none goes), names (the patterns whose results went), std (whether the standard's did) } */
export function withoutResults(s, ch){
  const names = new Set(), cut = (rv, out)=>{
    const gone = rv && isObj(rv.results) ? Object.keys(rv.results).filter(out) : [];
    gone.forEach(k=> names.add(k));
    return gone.length ? { ...rv, results: Object.fromEntries(Object.entries(rv.results).filter(([k])=> !out(k))) } : rv;
  };
  const cards = (Array.isArray(s.cards) ? s.cards : []).map(c=>{
    const rv = isObj(c) && isObj(c.states) ? c.states.rietveld : null, r = cut(rv, k=> ch.names.has(k));
    return r !== rv ? { ...c, states: { ...c.states, rietveld: r } } : c;
  });
  const std = ch.std && isObj(s.stdRv) && isObj(s.stdRv.results) && Object.keys(s.stdRv.results).length > 0, stdRv = std ? { ...s.stdRv, results: {} } : s.stdRv;
  return { s: cards.some((c, i)=> c !== s.cards[i]) || stdRv !== s.stdRv ? { ...s, cards, stdRv } : s, names, std };
}
/* Restored, a file is read again from its own bytes (rawBytes), as a file loaded now is:
   its arrays those of its scan, whatever the project held; one whose bytes were not kept,
   or do not read as that scan, is used as it was (said under the drop zone: xrd-html.js
   openedNote, fileNotes: its bytes no longer read, why, its data those the project holds). A
   reader that throws gives why (alerts.js thrownWhy, as a drop's, v589: to v588 its message
   alone). The readings are kept by their bytes, so an undo does not read a
   file again. A pattern is its scan of the file (f.scan; the first, none given), so a file
   of several gives its scans again, in their order. (reread: the module's, above) Whatever
   its name: the reader takes an XRDML measurement by what it holds (xrd.js readFile; v587: to
   v586 a file not named .xrdml or .xml, loaded so, was not read again). A text file (v635) is
   read with the options x (importopts-model.js optsFor's), its instrument with it (instrIn); one
   that does not read with them keeps its data (and its instrument) as read before. */
export function readAgain(U, f, x){
  const b = f.rawBytes;
  if (!(b instanceof Uint8Array)) return fixedArrs(ascending({ ...f }));
  const sc = scanOf(readingOf(U, b, x, fileOf(f)), f);
  if (sc.error) return fixedArrs(ascending({ ...f }));
  const { varMul: _, ...rest } = f, a = scanArrays(sc);
  return { ...rest, x: a.x, y: a.y, ...(a.varMul ? { varMul: a.varMul } : {}), ...instrIn(sc) };
}
/* A project read in may hold anything (an imported .json): the restore takes what it reads
   only as what it should be — a file an object with its pattern, 2θ and intensities as
   many and two at least (else it is left out, with a note), its name and label text, its
   marks of what was said seen those that are one (alerts.js seenIn, v573); an index an
   integer in range; arrays where arrays are kept; the cards of a known kind (no list, those
   of a new project: START) — and anything else as its default (up to v484 a curIdx that was
   no number made the index NaN, and the cards read files[NaN].label; a file not an object,
   or with no arrays, threw before anything was drawn). */
export const isArr = v => Array.isArray(v) || ArrayBuffer.isView(v);
// The cards' kinds, as the menu lists them; the cards a new project starts with.
export const KINDS = { scherrer: 'Scherrer', rietveld: 'Rietveld' };
export const START = ['scherrer', 'rietveld'];
// (a kind of KINDS' own: 'constructor', 'toString' and the like are none)
export const isKind = k => Object.prototype.hasOwnProperty.call(KINDS, k);
export function keptFile(U, f, i, color, x){
  if (!U.isObj(f)) return null;
  const name = typeof f.name === 'string' && f.name ? f.name : `file ${i+1}`;
  const g = keepSeen({ ...f, name, label: typeof f.label === 'string' ? f.label : name.replace(/\.[^.]+$/, ''), color: typeof f.color === 'string' ? f.color : color });
  // (its bytes a Uint8Array, else none: numbers in their place are no file's)
  if (g.rawBytes != null && !(g.rawBytes instanceof Uint8Array)) g.rawBytes = null;
  if (!(isArr(g.varMul) && isArr(g.y) && g.varMul.length === g.y.length)) delete g.varMul;
  let r;
  try { r = readAgain(U, g, x); } catch (e){ return null; }
  return isArr(r.x) && isArr(r.y) && r.x.length === r.y.length && r.x.length > 1 ? r : null;
}
// A kind's settings, the card's or kept while it is the other kind: an object, and the
// Scherrer one's per-sample lists arrays (the file list keeps them aligned: slots), its
// samples' CIFs among them, the entries of the included files left out (gone: their places
// among the included) taken out, so each file after them keeps its own.
export function keptState(U, k, v, gone){
  if (!U.isObj(v)) return null;
  if (k !== 'scherrer') return v;
  const arr = a => Array.isArray(a) ? a.filter((_, i)=> !gone.has(i)) : [];
  return { ...v, shared: U.isObj(v.shared) ? v.shared : {}, perParams: arr(v.perParams), manualPeaks: arr(v.manualPeaks), removedPeaks: arr(v.removedPeaks), cif: arr(v.cif) };
}
/* Its files read again (each its default colour by its place: U.colorOf; null, one left
   out; the CIFs a file left out holds, whole again: heldIn), the standard's, how many are
   lost, and the places among the included of the files left out (an entry that is no file
   counts as included: it holds no included:false), whose entries the cards' per-sample
   lists drop. Each with the options its state holds for it (v635: a text file's, optsOf).
   → { reads, stdRead, lost, gone } */
export function readsOf(U, s){
  const xOf = optsOf(s), raw = Array.isArray(s.files) ? s.files : [], at = cifStates(U, cardsIn(U, s));
  const reads = raw.map((f, i)=> heldIn(U, keptFile(U, f, i, U.colorOf(i), xOf(f)), at));
  const stdRead = s.std ? keptFile(U, s.std, 0, '#d4a72c', xOf(s.std)) : null, lost = reads.filter(r=> !r).length;
  const gone = new Set();
  raw.reduce((j, f, i)=>{ if (U.isObj(f) && f.included === false) return j; if (!reads[i]) gone.add(j); return j + 1; }, 0);
  return { reads, stdRead, lost, gone };
}
/* The options a state's files are read with (v635, importopts-model.js: those it holds, the
   defaults where it holds none, as a project of v633 or older): f → its own over the module's,
   by its file's name (filelist-model.js fileOf: a pattern of a file of several scans, src; an
   entry that is no file, none). */
function optsOf(s){
  const o = optsIn(IMPORT, s.importOpts);
  return f => optsFor(IMPORT, o, f && typeof f === 'object' ? fileOf(f) : '');
}
// The sample on show stays the one it was, or the one now in its place (n: the samples).
export function curIdxOf(s, gone, n){
  const ci = Number.isFinite(s.curIdx) ? Math.max(0, Math.trunc(s.curIdx)) : 0;
  return Math.min(ci - [...gone].filter(j=> j < ci).length, Math.max(0, n-1));
}
// The cards a state holds, of a known kind (or none given; no list, a new project's: START),
// and each one's settings by kind as the deck reads its record (cards.js load's read).
export const cardsIn = (U, s)=> Array.isArray(s.cards) ? s.cards.filter(c=> U.isObj(c) && (c.type == null || isKind(c.type))) : START.map((type, i)=> ({ id: i + 1, type }));
export const cardIn = (U, src, gone)=> ({ states: Object.fromEntries(Object.entries(clone(U.isObj(src.states) ? src.states : {})).filter(([k])=> isKind(k)).map(([k, v])=> [k, keptState(U, k, v, gone)]).filter(([, v])=> v)) });

/* ---- The cards' states ---- */
// A slot's entries copied.
export const copyArr = v => Array.isArray(v) ? v.slice() : [];
/* The per-sample slots of the Scherrer settings a Rietveld card keeps (s), under its key, its
   samples' CIFs among them. A CIF's entry refers to the state's pool of texts (v576:
   xrd-peaks-model.js cifRef): a file left out holds it whole (out), as the pool of the state
   it comes back to may be another (the card a Scherrer one again meanwhile, saved anew); it
   comes back into the pool (made where there is none). */
const textsOf = s => Array.isArray(s.cifTexts) ? s.cifTexts : (s.cifTexts = []);
export const keptSlots = (key, s)=> [{ key: key + ':params', arr: s.perParams, make: v=> v ? {...v} : newEntry(s.shared) },
  { key: key + ':manual', arr: s.manualPeaks, make: copyArr },
  { key: key + ':removed', arr: s.removedPeaks, make: copyArr },
  { key: key + ':cif', arr: s.cif, make: v=>{ const q = cifIn(v, s.cifTexts); return q && cifRef(q, textsOf(s)); }, out: v=> cifIn(v, s.cifTexts) }];
// A file added: its entries in those settings, as a Scherrer card's own (xrd-peaks-model.js addEntry).
export const keptAdd = s =>{ s.perParams.push(newEntry(s.shared)); s.manualPeaks.push([]); s.removedPeaks.push([]); s.cif.push(null); };
/* Every file gone: their entries in those settings, the card's list of CIFs kept (v606), the
   samples' with it, as a Scherrer card's own (xrd-peaks-model.js clearEntries), the texts in its
   pool those of the list alone (to v605 none). */
export function keptClear(s){
  const list = cifList(listIn(s), s.cif.map(v=> cifIn(v, s.cifTexts))), texts = [];
  Object.assign(s, { perParams: [], manualPeaks: [], removedPeaks: [], cif: [] });
  delete s.cifList; delete s.cifTexts;
  if (list.length) Object.assign(s, { cifList: list.map(q=> cifRef(q, texts)), cifTexts: texts });
}
/* A file left out holds its sample's CIF whole while the page has it (held, under its card's
   key: a reference to the text the card's samples share), and the state saved holds it as
   a sample's (v577; to v576 its text whole, one copy more in the state, the history's steps
   and the project for each such file): its file's name and its text's place in the pool of
   its card's Scherrer settings (heldOut: cifRef, the text added there where it is not yet);
   under the key of no card, whole. Read back (heldIn, readsOf) it is whole again. cifStates:
   the cards' Scherrer settings, by the key their held CIFs are under. */
const cifStates = (U, cards)=> new Map(cards.filter(c=> U.isObj(c) && U.isObj(c.states) && U.isObj(c.states.scherrer))
  .map(c=> ['A' + c.id + ':cif', c.states.scherrer]));
// The files and cards of a state being saved, its own copies (a file's held is the page's:
// one with a CIF made anew).
export function heldOut(U, files, cards){
  const at = cifStates(U, cards);
  files.forEach(f=>{
    if (!U.isObj(f.held)) return;
    let held = null;
    at.forEach((s, key)=>{ const q = cifIn(f.held[key]); if (q) (held = held || { ...f.held })[key] = cifRef(q, textsOf(s)); });
    if (held) f.held = held;
  });
}
// A file read (f, its own copy; its held the state's, made anew), its held CIFs whole.
function heldIn(U, f, at){
  if (!f || !U.isObj(f.held)) return f;
  let held = null;
  at.forEach((s, key)=>{ const v = f.held[key]; if (U.isObj(v) && Number.isInteger(v.ref)) (held = held || { ...f.held })[key] = cifIn(v, s.cifTexts); });
  if (held) f.held = held;
  return f;
}
// A card's element ids by its kind.
export const prefixOf = a => (a.type === 'scherrer' ? 'xrdA' : 'xrdR') + a.id;
// A Rietveld state with what a run wrote for the patterns named (runPatch), put where it
// goes; null where nothing new goes.
export function withResults(rv, names, wrote, put){
  const old = rv.results || {}, add = Object.entries(wrote).filter(([k, r])=> names.has(k) && own(old, k) !== r);
  return add.length ? put({ ...rv, results: { ...old, ...Object.fromEntries(add) } }) : null;
}
// A card's settings copied whole (JSON: they are plain data).
export const clone = o => JSON.parse(JSON.stringify(o));
// A card's settings of the kinds other than its own, copied, in their order (its own goes
// last: xrd.js snapshot).
export function otherStates(a){
  const states = {};
  Object.entries(a.states).forEach(([k, s])=>{ if (k !== a.type && s) states[k] = clone(s); });
  return states;
}
/* What a run wrote (file name → result) in a state of the history: in its card's Rietveld
   settings (by id: the card of that kind, or one switched to the other that keeps them,
   states.rietveld), or the standard's (id null), each pattern where its file is (by name).
   With it each file's instrument as read from its header (f.instr, which the run keeps on
   the live file as it reads it: a cache, the same for the file's own bytes; left out, the
   run's end saw it as a change, a step with nothing to see), the samples' from their list
   (all) and the standard's from its own (std: it may bear a sample's name). A copy, the
   state itself where nothing goes: the states' objects and the results, frozen and shared
   by them, are never changed. */
export function runPatch(U, id, wrote, all, std){
  const read = l =>{ const m = new Map(l.filter(f=> 'instr' in f).map(f=> [f.name, f]));
    return f =>{ const g = U.isObj(f) && m.get(f.name); return g && g.rawBytes === f.rawBytes && g.instr !== f.instr ? { ...f, instr: g.instr } : f; }; };
  const withIns = read(all), stdIns = read(std);
  return s =>{
    const f0 = s.files || [], files = f0.map(withIns), std = s.std && stdIns(s.std);
    if (std !== s.std || files.some((f, i)=> f !== f0[i])) s = { ...s, files, std };
    if (id == null) return s.std && s.stdRv && withResults(s.stdRv, new Set([s.std.name]), wrote, r=> ({ ...s, stdRv: r })) || s;
    const c = (s.cards || []).find(x=> x.id === id), rv = c && c.states && c.states.rietveld;
    return rv && withResults(rv, new Set((s.files || []).map(f=> f.name)), wrote, r=> ({ ...s, cards: s.cards.map(x=> x === c ? { ...c, states: { ...c.states, rietveld: r } } : x) })) || s;
  };
}

/* A result of another engine computed again (xrd-rv.js recompute: fresh), or gone (fresh
   null), in a state of the history: in its card's Rietveld settings (by id, as runPatch) or
   the standard's (id null), where the state's result of the pattern named is still that one
   (was(r)). A copy, the state itself where it holds another. */
export function resultPatch(id, name, was, fresh){
  const put = rv =>{
    if (!rv || !rv.results || !was(own(rv.results, name))) return null;
    const results = { ...rv.results };
    if (fresh) setOwn(results, name, fresh); else delete results[name];
    return { ...rv, results };
  };
  return s =>{
    if (id == null){ const r = put(s.stdRv); return r ? { ...s, stdRv: r } : s; }
    const c = (s.cards || []).find(x=> x.id === id), r = c && c.states && put(c.states.rietveld);
    return r ? { ...s, cards: s.cards.map(x=> x === c ? { ...c, states: { ...c.states, rietveld: r } } : x) } : s;
  };
}

/* ---- What it shows beside its state (tabs.js, utils.js shownOf) ----
   The pattern on show (f), by its name, each card's own, by its id (out), and the
   standard's window's two alike (std), or null. */
export function showsOf(f, out, std){
  const has = o => Object.keys(o).length > 0;
  const v = { ...(f ? { pattern: f.name } : {}), ...(has(out) ? { cards: out } : {}), ...(has(std) ? { std } : {}) };
  return has(v) ? v : null;
}
// …given back as its tab wakes or the page is reloaded: what its cards, the pattern and the
// standard's windows showed.
export const showNextIn = (U, v)=> ({ cards: U.isObj(v) && U.isObj(v.cards) ? v.cards : null,
  pattern: U.isObj(v) && typeof v.pattern === 'string' ? v.pattern : null, std: U.isObj(v) && U.isObj(v.std) ? v.std : null });

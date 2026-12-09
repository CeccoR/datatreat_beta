/* =========================================================
   GC: A TABLE AND ITS RAW CHROMATOGRAMS, PAIRED (v544; v618)
   The pure part of the pairing that is GC's own: what a file is by its content, a name as the
   pairing reads it, and the pairing of tables and raw chromatograms, by their names where they
   follow the convention, else by what they hold (pairUp, v618: the module's file list,
   gc-model.js pairRows, and the Calibration window, gc-integ-model.js calDrop), and by hand, a
   file dragged by its grip onto another (pairByHand, both lists; what it does to the rows is the
   list's, EPR's pairs alike, filelist-model.js dropPart: v581), and what is said of them. A row
   is an array of one or two file records, in the order the list shows them; gc.js keeps a row
   as one record, the first file's, the second its `mate`; the Calibration window one of its
   files, a pair's raw chromatograms with their table.
========================================================= */
import { dropPart } from './filelist-model.js';

/* A file of raw chromatograms (TCD), told by its content, never by its name: no header, its
   first lines all numbers (the time, then a value per injection), `;` between them with a
   decimal comma or point (the instrument's), or a tab or `,` with a point, as gc-tcd-read.js's
   readTcd reads them; a line may end with its separator. A GC table's first line names its
   columns. */
export function looksTcd(text){
  const s = String(text).replace(/^\ufeff/, '');
  const lines = s.slice(0, 20000).split(/\r?\n/).filter(l=> l.trim()).slice(0, 3);
  if (lines.length < 2) return false;
  const probe = lines.join('\n'), sep = probe.includes(';') ? ';' : probe.includes('\t') ? '\t' : ',';
  const cell = sep === ',' ? /^\s*[-+]?(\d+(\.\d*)?|\.\d+)([eE][-+]?\d+)?\s*$/ : /^\s*[-+]?(\d+([.,]\d*)?|[.,]\d+)([eE][-+]?\d+)?\s*$/;
  return lines.every(l=>{
    const f = l.split(sep);
    if (f.length > 1 && !f[f.length - 1].trim()) f.pop();
    return f.length >= 2 && f.every((c, k)=> (k > 0 && !c.trim()) || cell.test(c));
  });
}

/* Why a file is neither (v618: the module's drop and the Calibration window's alike; to v617
   the module said "not a GC table" alone). */
export const NEITHER = 'neither a GC table (no injection date and H₂ or O₂ column under a header) nor raw chromatograms (its first lines not all numbers)';

/* A name as the pairing reads it: its extension off, a browser's mark of a second download
   (" (1)") off, any case. `tcd`: it ends with _TCD, which is off its stem too (" (1)" is
   off before and after it: "run (1)_TCD.csv", "run_TCD (1).csv"). */
const DUP = /\s*\(\d+\)\s*$/;
function stemOf(name){
  let s = String(name).replace(/\.[^.\\/]*$/, '').replace(DUP, '');
  const tcd = /_tcd$/i.test(s);
  if (tcd) s = s.slice(0, -4).replace(DUP, '');
  return { stem: s.toLowerCase(), tcd };
}

/* ---- Tables and raw chromatograms paired (v618, the user's request: by what they hold; to
   v617 by their names alone, filelist-model.js autoPair, files named otherwise left alone or
   waiting) ----
   `alone`, the files waiting for a partner (a row of one file of the list; a file the window
   holds), `got`, a drop's, in their order, each told by kindOf(f), 'table' or 'tcd' (what it
   holds: its reader's), and countOf(f), a table's injections (its rows with a date) or the
   chromatograms of raw ones:
   1. by name, as to v617: a table and raw chromatograms whose names are the same but for a
      final _TCD on the raw chromatograms' (stemOf), one of them dropped (the first waiting of a
      name); their counts not the same, not paired, said (`apart`; v620, the user's decision: to
      v619 paired all the same), and left alone; a name not of the convention (a table's ending
      _TCD, raw chromatograms' not) pairs by content;
   2. by content: a table and raw chromatograms with as many injections as chromatograms, the
      only two of that count among the files left, one of them dropped;
   3. else said: a count more than one table or more than one file of raw chromatograms has
      among the files left, one of them dropped (`twins`, { n, files }: which goes with which
      cannot be told), and the only table and the only raw chromatograms left, one of them
      dropped, their counts not the same (`apart`, after those of a name).
   → { pairs: [[table, tcd]], twins: [{ n, files }], apart: [[table, tcd]] }; the other files are
   left alone. */
export function pairUp(alone, got, kindOf, countOf){
  const pairs = [], apart = [], fresh = new Set(got), used = new Set(), pair = (a, b)=> kindOf(a) === 'table' ? [a, b] : [b, a];
  const put = (a, b)=>{ (countOf(a) === countOf(b) ? pairs : apart).push(pair(a, b)); used.add(a); used.add(b); };
  const waiting = new Map(), key = (tcd, stem)=> (tcd ? 'B:' : 'A:') + stem;
  for (const f of [...alone, ...got]){
    const { stem, tcd } = stemOf(f.name);
    if (tcd !== (kindOf(f) === 'tcd')) continue;
    const w = waiting.get(key(!tcd, stem));
    if (w && (fresh.has(f) || fresh.has(w))){ waiting.delete(key(!tcd, stem)); put(f, w); }
    else if (!waiting.has(key(tcd, stem))) waiting.set(key(tcd, stem), f);
  }
  const left = [...alone, ...got].filter(f=> !used.has(f)), twins = [];
  for (const n of new Set(left.map(countOf))){
    const fs = left.filter(f=> countOf(f) === n), T = fs.filter(f=> kindOf(f) === 'table'), C = fs.filter(f=> kindOf(f) === 'tcd');
    if (!T.length || !C.length || !fs.some(f=> fresh.has(f))) continue;
    if (T.length === 1 && C.length === 1) put(T[0], C[0]); else twins.push({ n, files: fs });
  }
  const rest = left.filter(f=> !used.has(f) && !twins.some(x=> x.files.includes(f)));
  const T = rest.filter(f=> kindOf(f) === 'table'), C = rest.filter(f=> kindOf(f) === 'tcd');
  if (T.length === 1 && C.length === 1 && (fresh.has(T[0]) || fresh.has(C[0]))) apart.push([T[0], C[0]]);
  return { pairs, twins, apart };
}
const plural = (n, w)=> `${n} ${w}${n === 1 ? '' : 's'}`;
// (a table's injections and raw chromatograms' chromatograms, as the lines below say them)
const counts = (t, c, countOf)=> `${plural(countOf(t), 'injection')} in the table, ${plural(countOf(c), 'chromatogram')}`;
/* What a drop's pairing left to check (pairUp's twins and apart: the module's list and the
   Calibration window alike, ALERTS-REVIEW.md R4), plain lines: a count several tables or files
   of raw chromatograms share, none of them paired, which can be paired by hand, by a file's
   grip; a table and raw chromatograms of a name, or the only two left, of two counts, not
   paired, they cannot be (v620: to v619 the only two said with the hand's remedy). */
const MANY = 'they must be as many';
export const pairedLines = ({ twins, apart }, countOf)=> [
  ...twins.map(({ n, files })=> `${files.map(f=> f.name).join(', ')}: ${n === 1 ? '1 injection or chromatogram' : `${n} injections or chromatograms`} each, which table goes with which raw chromatograms cannot be told: not paired; drop one pair at a time, or drag a file by its own grip onto its partner.`),
  ...apart.map(([t, c])=> `${t.name} + ${c.name}: ${counts(t, c, countOf)}: not paired; ${MANY}.`)];

/* A file dragged by its own grip and dropped (v618: the module's list and the Calibration
   window alike; filelist-model.js dropPart: paired, swapped, or alone): `rows` the list's (arrays
   of files), from and to dropPart's. A row so made must be a table and raw chromatograms with as
   many injections as chromatograms; else nothing changes, and why, said under the file it was
   dropped on as a value refused is (utils.js flashFieldInvalid; v620, the user's decision: to
   v619 a banner, and two of a kind paired in the module's list). The files of the rows changed (a
   partner gained, lost or swapped) are copies marked `hand`: no drop pairs them again (pairUp's
   callers leave them out). → { rows, why } (rows the same where nothing changed). */
export function pairByHand(rows, from, to, kindOf, countOf){
  const out = dropPart(rows, from, to), was = new Map(rows.flatMap(r=> r.map(f=> [f, r])));
  if (out === rows) return { rows };
  const moved = new Set(out.flatMap(r=> r.some(f=> was.get(f).length !== r.length || was.get(f).some(x=> !r.includes(x))) ? r : []));
  for (const r of out){
    if (r.length < 2 || !r.some(f=> moved.has(f))) continue;
    const [t, c] = kindOf(r[0]) === 'table' ? r : [r[1], r[0]];
    if (kindOf(t) === kindOf(c)) return { rows, why: `“${r[0].name}” + “${r[1].name}”: two ${kindOf(t) === 'table' ? 'GC tables' : 'raw-chromatogram files'}: not paired; a GC table pairs with raw chromatograms.` };
    if (countOf(t) !== countOf(c)) return { rows, why: `“${t.name}” + “${c.name}”: ${counts(t, c, countOf)}: not paired; ${MANY}.` };
  }
  return { rows: out.map(r=> r.map(f=> moved.has(f) ? { ...f, hand: true } : f)), why: '' };
}

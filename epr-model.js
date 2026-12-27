/* =========================================================
   EPR — what the module works out that touches no page (epr.js wires it to the drop zone
   and the Stacked Spectra cards; tests/eprmodel.test.mjs calls it in Node): a pair's .DSC
   read (its parameters, the field axis rescaled to 9.5 GHz), its .DTA's values as IRFMT
   and IKKF store them, the spectrum with its baseline taken off, or why it cannot be; the
   list's rows (v581, as GC's: a .DTA and its .DSC, paired by their names or by a file's grip,
   a half alone waiting for its partner), each one's record, what it reads as and what is said
   of it; a spectrum's arrays fixed; a file and a card as a
   project holds them (a row read again from its files' bytes) and the state saved;
   the smoothing width typed and the points it spans; the stacking each normalisation draws,
   the plot's options and range; the CSV's columns. Taken out of v562's epr.js (createEpr,
   one closure of 245 lines, and the functions round it) with their operations in their
   order: the same values to the last bit. A spectrum in a text file (v636, the user's
   request: readText), a row of its own, its field's unit and the microwave frequency from its
   header, else from Import Options.

   utils.js's and modkit.js's helpers, which need a page to load, are handed in as one
   object, U = { num, normOf, finitePairs, cardList, maxArr, minArr, fmtNum, fmtData }
   (epr.js U).
========================================================= */
import { meanStep, widthText, ptsNum, ptsText } from './smooth.js';
import { fixed } from './db.js';
import { decodeText, textReader, textLines, readBlock, keyValues, nameUnit, parseNum, readSeries } from './textdata.js';
import { sampleOf } from './filelist-model.js';
import { colChoices, readingsBy, isAuto } from './importopts-model.js';
import { heldLine, sameKeys } from './alerts.js';

/* ---- A spectrum fixed ----
   Its field and intensities, which nothing changes once read: fixed (db.js), the same
   arrays in a tab's states and its parked state (and in every tab of the pair's bytes: its
   reading is kept by them, readRow). */
const fixedSpectrum = f =>{ fixed(f.b); fixed(f.a); return f; };

/* ---- Reading a pair, .DTA and .DSC ---- */
// A .DSC's parameters, a name and its value a line.
export function parseDsc(text){
  const p = {};
  for (const line of text.split(/\r?\n/)){
    const m = line.match(/^(\w+)\s+(.*)/);
    if (m) p[m[1]] = m[2].trim();
  }
  return p;
}

// A .DSC value without the quotes it may be written in ('G', 'mT').
export const dscWord = v => String(v || '').replace(/['"]/g, '').trim();
/* The field axis in mT, rescaled to 9.5 GHz. XMIN/XWID are in the unit XUNI
   names, Gauss unless it says mT; with no MWFQ there is no frequency to rescale
   by, and the field is the one measured, but where the Import Options give one (`ghz`,
   v630: the frequency typed for the spectra whose .DSC has none). */
// h·(9.5 GHz)/μ_B, in mT: the field of g = 1 at 9.5 GHz, so that g = G_AT_95 / B.
export const G_AT_95 = 6.62607015e-34 * 9.5e9 / 9.2740100783e-24 * 1e3;
// The frequency a spectrum is rescaled by, in Hz: its .DSC's MWFQ, else the one typed (GHz), else none (NaN).
const freqOf = (p, ghz)=>{ const f = parseFloat(p.MWFQ); return f > 0 ? f : ghz > 0 ? ghz*1e9 : NaN; };
// The factor from Gauss to mT at 9.5 GHz for a frequency in Hz (none: the field measured, in mT).
const scaleOf = mwfq => mwfq > 0 ? 9.5e8 / mwfq : 0.1;
export function buildBAxis(p, ghz){
  const npts  = parseInt(p.XPTS);
  const toG   = dscWord(p.XUNI).toLowerCase() === 'mt' ? 10 : 1;
  const xmin  = parseFloat(p.XMIN) * toG;  // Gauss
  const xwid  = parseFloat(p.XWID) * toG;  // Gauss
  const mwfq  = freqOf(p, ghz);            // Hz
  const k     = scaleOf(mwfq);
  const b = [];
  for (let i = 0; i < npts; i++)
    b.push((xmin + xwid * i / (npts - 1)) * k);
  return b;
}

/* Why a pair cannot be read from its .DSC alone, or null: a field axis needs two points at
   least and its start and width (with XPTS 1 every field was NaN, to v483). */
export function dscError(p){
  const npts = parseInt(p.XPTS);
  if (!(npts >= 2)) return p.XPTS == null ? 'its .DSC gives no XPTS, the number of points' : `XPTS ${dscWord(p.XPTS)}: a spectrum needs two points at least`;
  if (!isFinite(parseFloat(p.XMIN)) || !isFinite(parseFloat(p.XWID))) return 'its .DSC gives no field axis (XMIN and XWID)';
  return null;
}
/* The .DTA's values as IRFMT stores them (64-bit floats unless it says otherwise), and
   for complex data (IKKF CPLX) the real part of each real/imaginary pair: read
   as plain doubles, those came out as garbage or stretched over twice the axis.
   The data must be in a format the reader knows and as long as XPTS says. `bytes` the
   .DTA's (a Uint8Array). → { s } or { error }. */
export function dtaValues(p, bytes){
  const npts = parseInt(p.XPTS);
  const bigEndian = (p.BSEQ || 'BIG') !== 'LIT';
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fmt = dscWord(p.IRFMT).split(',')[0].toUpperCase() || 'D';
  const READ = { D: [8, (o, le)=> view.getFloat64(o, le)], F: [4, (o, le)=> view.getFloat32(o, le)],
                 I: [4, (o, le)=> view.getInt32(o, le)],   S: [2, (o, le)=> view.getInt16(o, le)], C: [1, o=> view.getInt8(o)] };
  if (!READ[fmt]) return { error: `IRFMT ${fmt}: a data format not read` };
  const [size, read] = READ[fmt];
  const stride = dscWord(p.IKKF).split(',')[0].toUpperCase() === 'CPLX' ? 2 : 1;
  if (bytes.byteLength < npts * stride * size) return { error: `its .DTA holds fewer than the ${npts} points its .DSC gives` };
  const s = [];
  for (let i = 0; i < npts; i++)
    s.push(read(i * stride * size, !bigEndian));
  return { s };
}
/* A pair read (its .DSC's parameters p, its .DTA's bytes; ghz the frequency typed where the
   .DSC has none): the spectrum, { b, a, rescaled, ghz (the frequency typed it is rescaled by,
   where it is) }, or { error } saying why it cannot be. */
export function spectrumOf(p, bytes, ghz){
  const v = dtaValues(p, bytes);
  if (v.error) return v;
  const b = buildBAxis(p, ghz), a = baseline(b, v.s);
  // Whether the field was rescaled to 9.5 GHz: with no frequency it is the one measured.
  const own = parseFloat(p.MWFQ) > 0;
  return { b, a, rescaled: own || ghz > 0, ...(!own && ghz > 0 ? { ghz } : {}) };
}
// The intensities s on the field b less the straight line through their first and last points.
function baseline(b, s){
  const n = s.length;
  const slope = (s[n-1] - s[0]) / (b[n-1] - b[0] || 1);
  return s.map((v, i) => v - (s[0] + slope * (b[i] - b[0])));
}
/* EPR's Import Options (v630, importopts-model.js): the microwave frequency of the spectra whose
   file gives none (a .DSC with no MWFQ: BACKLOG, "Spectra with and without MWFQ on one axis"; a
   text file with none in its header, v636), for all of them and a spectrum's own; empty, none,
   and such a spectrum is plotted on the field measured. A text file's (v636: readText) field
   unit where its header says none (for all, and its own), and its columns; the text format. */
const GHZ = { key: 'ghz', label: 'Frequency where the file has none (GHz)', title: 'The microwave frequency of a spectrum whose file gives none (a .DSC with no MWFQ, a text file with no frequency in its header): its field rescaled to 9.5 GHz by it, as the others. Empty: none, plotted on the field measured, with no g axis',
  num: { min: Number.MIN_VALUE, max: 1e4 }, def: null };
const UNIT = { key: 'unit', label: "Field's unit where the file has none", title: "A text file's field unit, where its header names none (its field column's unit, a line XUNI). Automatic: none, and such a file is not read",
  choices: [['', 'Automatic'], ['G', 'G (gauss)'], ['mT', 'mT'], ['T', 'T']] };
const FCOL = { key: 'fcol', label: 'Field column', title: "A text file's column of the field. Automatic: the one its header names (Field, B, X), else the first that is no index", choices: colChoices('Automatic') };
const ICOL = { key: 'icol', label: 'Intensity column', title: "A text file's column of the intensity. Automatic: the one its header names (Intensity, Signal, Y), else the first after the field", choices: colChoices('Automatic') };
export const IMPORT = { text: true, fields: [GHZ, UNIT, FCOL, ICOL], per: [{ ...GHZ, label: 'Its frequency (GHz)' }, { ...UNIT, label: "Its field's unit" }] };
// A file's extension as the alerts name it: '.DTA' or '.DSC'.
export const extOf = name => '.' + name.split('.').pop().toUpperCase();

/* ---- The list's rows (v581: as GC's; filelist-model.js autoPair and dropPart, modkit.js
   pairs) ----
   A row is one file or two, each { name, bytes } (its record's rawFiles, in the list's order:
   a pair's .DTA first). Its record is a spectrum where its files are a .DTA and a .DSC that
   read as one (b, a: plotted); else it has none, waits in the list, not plotted, and is said
   (rowNote): a half alone (to v580 refused: "drop the two together"), two files of one kind,
   a pair that cannot be read (to v580 refused as it was dropped). Files dropped pair by their
   names, the same but for the extension (sideOf), with each other or with a half waiting in
   the list; a file dragged by its own grip onto another pairs or swaps them, whatever their
   names. A text file (v636) is a row alone, its record the spectrum it reads as (readText), one
   of its spectra side by side a row each, its entry { name, bytes, k } (its place); with another
   file it reads as none, said. */
// A file's kind by its extension: 'dta', 'dsc', or any other, 'txt' (v636: a spectrum in a text
// file, a row alone; to v635 '', refused); a name that is none, ''.
export const kindOf = name =>{ const m = /\.(dta|dsc)$/i.exec(String(name)); return m ? m[1].toLowerCase() : name ? 'txt' : ''; };
const kindAt = x => x && typeof x === 'object' && typeof x.name === 'string' ? kindOf(x.name) : '';
const stemOf = name => String(name).replace(/\.[^.]+$/, '');
// How a file pairs by its name (filelist-model.js autoPair): its stem, a .DTA first; a text file
// pairs by its name with none (its entry's whole name, after a character no name holds).
export const sideOf = f => kindOf(f.name) === 'txt' ? { stem: '\0' + entryName(f), first: true } : { stem: stemOf(f.name), first: kindOf(f.name) === 'dta' };
/* A row's entry by its name: a file's; one of a text file's spectra side by side, the file's and
   its place (k, v636: as every module's samples of a file are named, filelist-model.js samplesOf,
   "<file> · k"). */
const entryName = f => Number.isInteger(f.k) ? `${f.name} · ${f.k + 1}` : f.name;
// The name a row's options go by (importopts-model.js optsFor): a text file's its file's, a pair's
// its name (rowName).
const optsKey = fs => fs.length === 1 && kindAt(fs[0]) === 'txt' ? fs[0].name : rowName(fs);
// A row's files in the list's order: a .DTA first beside its .DSC.
export const ordered = fs => fs.length === 2 && kindAt(fs[0]) === 'dsc' && kindAt(fs[1]) === 'dta' ? [fs[1], fs[0]] : fs;
/* A record's files: those of its rawFiles that are a .DTA, a .DSC or a text file; none (a
   project read in may hold anything), a stand-in named as the record, so that its row is one of
   the list's. */
export const rowFiles = r =>{ const fs = Array.isArray(r.rawFiles) ? r.rawFiles.filter(kindAt) : []; return fs.length ? fs : [{ name: String(r.name) }]; };
// A record plotted: a spectrum.
export const isSpectrum = r => Array.isArray(r.b);
/* What a row's files read as (the same files read once, by their bytes): { title } (its .DSC's
   TITL, '' with none) and the spectrum (spectrumOf), or { why } it has none (`alone`: a half). */
const dscs = new WeakMap(), pairs = new WeakMap();
function dscOf(f){
  if (!(f.bytes instanceof Uint8Array)) return null;
  if (!dscs.has(f.bytes)) dscs.set(f.bytes, parseDsc(decodeText(f.bytes)));
  return dscs.get(f.bytes);
}
// (x: the options the row is read with, importopts-model.js optsFor's: its frequency typed, `ghz`;
// a text file's text format, unit and columns. A text file is a row alone, read by readText.)
export function readRow(files, x){
  const kinds = files.map(kindAt), dta = files[kinds.indexOf('dta')], dsc = files[kinds.indexOf('dsc')], txt = files[kinds.indexOf('txt')];
  if (txt) return files.length > 1 ? { title: '', why: `${txt.name} is a spectrum of its own: drag the other file off it` } : textRow(txt, x);
  const p = dsc ? dscOf(dsc) : null, title = p ? dscWord(p.TITL) : '';
  if (files.length < 2) return { title, why: `its ${dta ? '.DSC' : '.DTA'} is missing`, alone: true };
  if (!dta || !dsc) return { title, why: `two ${extOf(files[0].name)} files paired` };
  if (!p || !(dta.bytes instanceof Uint8Array)) return { title, why: 'its bytes are not stored in this browser any more' };
  let m = pairs.get(dta.bytes);
  if (!m) pairs.set(dta.bytes, m = new WeakMap());
  if (!m.has(dsc.bytes)) m.set(dsc.bytes, new Map());
  // (the frequency typed matters only where the .DSC has none)
  const k = parseFloat(p.MWFQ) > 0 ? 0 : x && x.ghz > 0 ? x.ghz : 0, by = m.get(dsc.bytes);
  if (!by.has(k)){ const bad = dscError(p); by.set(k, bad ? { error: bad } : spectrumOf(p, dta.bytes, k)); }
  const r = by.get(k);
  return r.error ? { title, why: r.error } : { title, ...r };
}
/* ---- A spectrum in a text file (v636, the user's request): readText ---- */
const TEXT_X = { text: null, ghz: null, unit: '', fcol: '', icol: '' };
const texts = readingsBy();
/* A text file's row read (readRow): its spectrum (readText, kept by its bytes and options), the
   one of its spectra side by side its entry names (k: filelist-model.js sampleOf, labelled by its
   series' name, else its file's, numbered), or why not. */
function textRow(f, x = TEXT_X){
  if (!(f.bytes instanceof Uint8Array)) return { title: '', why: 'its bytes are not stored in this browser any more' };
  const r = sampleOf(readingOf(f.bytes, x), f);
  return r.error ? { title: '', why: r.error } : Number.isInteger(f.k) ? { ...r, title: r.label || `${stemOf(f.name)} · ${f.k + 1}` } : r;
}
// A text file's bytes read with the options x (readText), once a bytes and options (a drop's, a
// restore's, the options changed); `text` the bytes decoded, where a drop has it.
export const readingOf = (bytes, x = TEXT_X, text)=> texts(bytes, x, ()=> readText(text === undefined ? textReader(x.text).text(bytes) : text, x));
const UNITS = { g: 'G', gauss: 'G', mt: 'mT', t: 'T', tesla: 'T' }, TO_G = { G: 1, mT: 10, T: 1e4 };
const unitOf = s => UNITS[String(s || '').trim().replace(/['"]/g, '').toLowerCase()] || '';
// A frequency in Hz as a header writes it: MWFQ in Hz; in GHz, MHz or Hz as its name or value
// says; else by its size (GHz under 1000).
const hzOf = (key, value, v)=>{ const t = key + ' ' + value; return key === 'mwfq' ? v : /ghz/i.test(t) ? v*1e9 : /mhz/i.test(t) ? v*1e6 : /hz/i.test(t) ? v : v < 1e3 ? v*1e9 : v; };
/* The settings a text file's header writes (textdata.js keyValues) that the reading takes: the
   microwave frequency (Bruker's MWFQ in Hz, a line "Frequency: 9.43 GHz", in GHz, MHz or Hz as
   written, else by its size), the field's unit (XUNI, a "Field unit" or "X unit" line), its title
   (TITL, Title). → { hz, unit, title } (those found) */
function headOf(top){
  const h = {};
  for (const { key, value } of keyValues(top)){
    const w = key.split('_'), v = parseNum(value);
    if ((w.includes('mwfq') || w.some(t=> /^freq/.test(t))) && v > 0 && !h.hz) h.hz = hzOf(key, value, v);
    else if ((key === 'xuni' || (w.includes('unit') && (w.includes('x') || w.includes('field')))) && !h.unit) h.unit = unitOf(value);
    else if ((key === 'titl' || key === 'title') && !h.title) h.title = value.replace(/^['"]|['"]$/g, '');
  }
  return h;
}
const NAMED = { f: /^(field|b$|b0|bfield|magnetic|x$|h$)/i, i: /^(intens|signal|y$|amplitude|real|deriv|dI)/i, index: /^(index|point|pt|no\.?|#|n)$/i };
// A column's role by its header's name (textdata.js readSeries' `kind`): a field an x, an intensity a y,
// an index 'i' (a role no series reads, nor said as not read).
const roleOf = s =>{ const n = nameUnit(s).name; return NAMED.index.test(n) ? 'i' : NAMED.f.test(n) ? 'x' : NAMED.i.test(n) ? 'y' : ''; };
/* The columns' roles (readSeries' rolesOf; t its table, first the roles it found: those the
   header names, where it names a field and an intensity, else the field the first column and
   every other an intensity, a spectrum each): a first column counting the lines from 0 or 1 (0,
   1, 2…) before two others, where no header names them, an index ('i', the field the next); then
   Import Options' (x: '1'…
   '6'): the field column, the intensity column alone. → the roles, or { error }. */
function rolesOf(t, first, x, R){
  for (const [k, c] of [['field', x.fcol], ['intensity', x.icol]]) if (c > t.n) return { error: `no column ${c} for the ${k}: the file has ${t.n}` };
  if (x.fcol && x.fcol === x.icol) return { error: `the field and the intensity in one column (column ${x.fcol})` };
  let r = first.slice();
  const named = !!t.head && t.head.some(c=> roleOf(c) === 'x') && t.head.some(c=> roleOf(c) === 'y');
  const i0 = R.parseNum(t.rows[0][0]);
  if (!named && t.n >= 3 && (i0 === 0 || i0 === 1) && t.rows.every((row, i)=> R.parseNum(row[0]) === i0 + i)){ r[0] = 'i'; r[1] = 'x'; }
  if (x.fcol){ r = r.map(v=> v === 'x' ? '' : v); r[x.fcol - 1] = 'x'; }
  if (x.icol && r[x.icol - 1] === 'x') return { error: `the field and the intensity in one column (column ${x.icol})` };
  if (x.icol){ r = r.map(v=> v === 'y' ? '' : v); r[x.icol - 1] = 'y'; }
  return r;
}
/* Spectra in a text file: their field and intensity in columns under any header (textdata.js
   readBlock), read by the series reader every module shares (readSeries, v633's: the roles
   rolesOf gives), several side by side several spectra (a reading of samples, filelist-model.js
   samplesOf: a row each); the field's unit and the microwave frequency where the file writes
   them (headOf, the field column's own unit first: "Field [G]", "B (mT)"), else where Import
   Options set them (x: unit, ghz). A field whose unit nothing says is not guessed: the file is
   refused, for Import Options to say it. Each field in mT, rescaled to 9.5 GHz where a frequency is
   known (buildBAxis's factor), else the one measured; its points whose field and intensity are
   numbers, in the field's order, ascending; its intensities less their baseline as a pair's are.
   → one: { b, a, rescaled, ghz (the frequency typed, where it is the one used), title, how,
   hasHz, hasUnit }; several: { samples: [{ k, label, ...one's }], skipped (those not read, why) };
   or { error } */
export function readText(text, x = TEXT_X){
  const R = textReader(x.text), blk = readBlock(textLines(text), 2, R);
  if (!blk) return { error: 'neither a .DTA/.DSC pair nor columns of numbers (field and intensity) as text' };
  let bad = null;
  const h = headOf(blk.top), t = readSeries(blk.body, R, roleOf, (tb, first)=>{ const r = rolesOf(tb, first, x, R); if (r.error){ bad = r.error; return []; } return r; });
  if (bad) return { error: bad };
  if (!t || !t.series.length) return { error: 'no column of intensities' };
  const all = t.series.map(s=> ({ s, r: spectrumIn(s, t, h, x) }));
  if (all.length === 1) return all[0].r;
  const ok = all.filter(q=> !q.r.error);
  if (!ok.length) return all[0].r;
  return { samples: ok.map(({ s, r })=> ({ k: all.findIndex(q=> q.s === s), ...(s.name ? { label: s.name } : {}), ...r })),
    skipped: all.filter(q=> q.r.error).map(q=> `spectrum ${all.indexOf(q) + 1}${q.s.name ? ` (${q.s.name})` : ''} not read: ${q.r.error}`) };
}
// One series of a text file read as a spectrum (readText).
function spectrumIn(s, t, h, x){
  const head = t.head, col = c => `column ${c + 1}${head && head[c] ? ` (${head[c]})` : ''}`;
  const colU = unitOf(head && head[s.x] ? nameUnit(head[s.x]).unit : ''), unit = colU || h.unit || x.unit;
  if (!unit) return { error: "the field's unit is not given (no G, mT or T in its header): Import Options… sets it" };
  const pts = s.xs.map((u, i)=> [u, s.ys[i]]);
  if (pts.length < 2) return { error: 'fewer than two points with a number for the field and the intensity' };
  if (pts[0][0] > pts[pts.length - 1][0]) pts.reverse();
  const hz = h.hz || (x.ghz > 0 ? x.ghz*1e9 : NaN), k = scaleOf(hz), b = pts.map(([u])=> u*TO_G[unit]*k), a = baseline(b, pts.map(([, v])=> v));
  const more = t.roles.map((v, i)=> v === '' ? i + 1 : 0).filter(Boolean), out = s.rows.length - pts.length;
  const how = `the field ${col(s.x)} in ${unit}${colU || h.unit ? '' : ', as set'}, the intensity ${col(s.col)}; ${h.hz ? `${+(h.hz/1e9).toPrecision(7)} GHz in the file: rescaled to 9.5 GHz` : x.ghz > 0 ? `no frequency in the file: rescaled to 9.5 GHz from ${x.ghz} GHz, as set` : 'no frequency in the file: plotted on the field measured, with no g axis'}`
    + (more.length ? `; ${more.length > 1 ? 'columns' : 'column'} ${more.join(', ')} not read` : '') + (out ? `; ${out} of ${s.rows.length} lines left out, their field or intensity not a number` : '');
  return { b, a, rescaled: hz > 0, ...(!h.hz && x.ghz > 0 ? { ghz: x.ghz } : {}), title: h.title || '', how, hasHz: !!h.hz, hasUnit: !!(colU || h.unit) };
}

/* A row's name (its record's, the key the list and the plots know it by): a pair's its
   .DTA's stem (as to v580), any other row its first file's entry (entryName). */
export function rowName(files){
  const d = files.find(f=> kindAt(f) === 'dta');
  return d && files.some(f=> kindAt(f) === 'dsc') ? stemOf(d.name) : entryName(files[0]);
}
// A row's label as it starts: as its .DSC names it (TITL, from v532), else its name's stem.
export const labelOf = (files, r = readRow(files))=> r.title || stemOf(rowName(files));
/* A file's label renamed, in the records `was` (v582, as GC keeps a label a file: its pair's
   second its own record, gc-model.js rowFiles): the label of the row it headed where that was
   renamed (not its files' label as it started), else the one its entry in a row's files keeps
   as that row's second; none, null. A row's label is its first file's. */
function labelIn(was, name){
  for (const r of was){
    const fs = rowFiles(r), k = fs.findIndex(f=> entryName(f) === name);
    if (k > 0) return typeof fs[k].label === 'string' ? fs[k].label : null;
    if (!k) return r.label !== labelOf(fs) ? r.label : null;
  }
  return null;
}
/* A row's record made of its files (regroup): the spectrum they read as, or none; named and
   labelled anew, not coloured yet (regroup colours it), but where `base`, the record its first
   file headed, gives them: its colour and whether it is included. Each file its label renamed
   (labelIn): the first file's the row's, a second's kept on its entry ({ name, bytes, label }),
   so that the pair split gives it back (v582: to v581 a second file's label renamed was lost,
   the row it headed again labelled anew). */
const entry = (f, l)=>{ if (l != null) return { ...f, label: l }; if (!('label' in f)) return f; const { label: _l, ...g } = f; return g; };
// (a spectrum's record from what its files read as: its frequency typed kept where it has one)
const spectrumRec = (g, r)=>{ const { ghz: _g, ...h } = g; return fixedSpectrum({ ...h, b: r.b, a: r.a, rescaled: r.rescaled, ...(r.ghz ? { ghz: r.ghz } : {}) }); };
function rowRec(files, was, xOf){
  const fs = ordered(files), r = readRow(fs, xOf(optsKey(fs))), own = fs.map(f=> labelIn(was, entryName(f))), base = was.find(x=> entryName(rowFiles(x)[0]) === entryName(fs[0]));
  const rawFiles = fs.map((f, k)=> entry(f, k ? own[k] : null));
  // (one of a text file's spectra: its file the options' and the download's, src, v636)
  const rec = { name: rowName(fs), label: own[0] != null ? own[0] : labelOf(fs, r), color: null, rawFiles, ...(Number.isInteger(fs[0].k) && fs.length === 1 ? { src: fs[0].name } : {}) };
  if (base){
    rec.color = base.color;
    if (base.included === false){ rec.included = false; rec.held = base.held; }
  }
  return r.b ? spectrumRec(rec, r) : rec;
}
/* The rows given anew (arrays of files): the list's records (`all`, in place) made of them. A
   row of the files a record has (by their names, in the list's order) is that record as it
   is; any other a new one (rowRec), from the records before; one that none gives its colour
   coloured `colorOf(the records coloured)`, in order (utils.js nextColor: one no other row
   wears). xOf(name): the options a row of that name is read with (importopts-model.js optsFor's). */
export function regroup(all, rows, colorOf, xOf = ()=> null){
  const was = all.slice(), names = fs => ordered(fs).map(entryName).join('\n');
  const out = rows.filter(r=> r.length).map(fs=>{
    const k = names(fs);
    return was.find(r=> names(rowFiles(r)) === k) || rowRec(fs, was, xOf);
  });
  out.forEach(r=>{ if (!r.color) r.color = colorOf(out.filter(x=> x.color)); });
  all.splice(0, all.length, ...out);
}
// FILE's lines for a row (modkit.js pairs' parts): its files, each marked where the row is not plotted, with why.
// (xo: the options the row is read with, importopts-model.js optsFor's: a text file's reading takes them)
export function partsOf(r, xo){
  const fs = rowFiles(r), x = isSpectrum(r) ? null : readRow(fs, xo);
  return fs.map(f=> ({ name: f.name, warn: x ? x.why + ': not plotted' : '' }));
}
/* What is said of a row not plotted, to check (epr.js notes; ALERTS-REVIEW.md R4, E02, v581),
   or null: { key, item, issue, of } (plain text: its files and what is said of them, its line
   alerts.js fileLine's, `{item}: {issue}.`; v643 its box groups the rows by the issue, alerts.js
   groupedLines; `of`, 'pairs' for a pair), its key the issue it names (alerts.js markOf, as GC's
   pairs: `alone`, or the file paired with it), so that a × marks that issue alone. */
export function rowNote(r, xo){
  if (isSpectrum(r)) return null;
  const fs = rowFiles(r), x = readRow(fs, xo);
  if (x.alone) return { key: 'alone', item: fs[0].name, issue: `${x.why}: not plotted until it is paired; drop it, or drag one onto it by its own grip` };
  if (fs.length < 2) return { key: 'text', item: entryName(fs[0]), issue: `${x.why}: not plotted` };
  return { key: 'pair:' + fs[1].name, item: `${fs[0].name} + ${fs[1].name}`, issue: `${x.why}: not plotted${x.why.startsWith('two ') ? '; drag a file by its own grip to pair it' : ''}`, of: 'pairs' };
}
/* Files loaded again whose names the list holds (v604, alerts.js BYTES BACK): whether a row holds
   one of that name (any case, as a drop matches them) without its bytes; and `files` those dropped
   ({ name, bytes }), x a row plotted whose files without bytes are among them given back with
   their bytes where, with them, its files read as the spectrum it holds (else null); xOf(name)
   the options a row is read with. */
const named = (e, name)=> String(e.name).toLowerCase() === name.toLowerCase();
export const lacks = (rows, name)=> rows.some(r=> rowFiles(r).some(e=> named(e, name) && !(e.bytes instanceof Uint8Array)));
export function backOf(files, x, xOf = ()=> null){
  if (!isSpectrum(x) || !Array.isArray(x.rawFiles)) return null;
  let took = false;
  const fs = x.rawFiles.map(e=>{
    const d = kindAt(e) && !(e.bytes instanceof Uint8Array) && files.find(f=> named(e, f.name));
    if (!d) return e;
    took = true;
    return { ...e, bytes: d.bytes };
  });
  const r = took && fs.every(e=> !kindAt(e) || e.bytes instanceof Uint8Array) ? readRow(ordered(fs.filter(kindAt)), xOf(optsKey(fs.filter(kindAt)))) : null;
  return r && r.b && sameKeys(x, r, ['b', 'a']) ? { ...x, rawFiles: fs } : null;
}
/* What a project opened says of a row plotted from the spectrum it holds, not read again from
   its files' bytes (fileIn: none stored, or none the reader takes), or null: named by its files,
   { item, issue } as rowNote's. */
export function heldNote(r, xo){
  if (!isSpectrum(r)) return null;
  const fs = rowFiles(r), x = readRow(fs, xo), held = fs.every(f=> f.bytes instanceof Uint8Array);
  // (a text file's not read with options set: its data as read before, v636)
  return x.b ? null : { item: fs.map(entryName).join(' + '), issue: heldLine(held ? x.why : null, held && fs.some(f=> kindAt(f) === 'txt') && !!xo && !isAuto(xo)) };
}
/* How a file was read, said under the drop zone (utils.js FILE ALERTS, v567: to v566 with
   no word), or null: a spectrum with no microwave frequency is drawn on the field measured, and
   the plot has no g axis. Named by its .DSC, as its record keeps it (rawFiles), else by its
   name. A text file's (v636), how it was read (readText): its columns, its field's unit and its
   frequency; xo the options it is read with. { item, issue } as rowNote's. */
export const readNote = (f, xo)=>{
  const t = Array.isArray(f.rawFiles) && f.rawFiles.length === 1 && kindAt(f.rawFiles[0]) === 'txt' ? readRow(f.rawFiles, xo) : null;
  if (t) return t.how ? { item: entryName(f.rawFiles[0]), issue: `read as text: ${t.how}` } : null;
  if (f.rescaled !== false && !(f.ghz > 0)) return null;
  const d = Array.isArray(f.rawFiles) && f.rawFiles.find(x=> kindAt(x) === 'dsc' && typeof x.name === 'string'), n = d ? d.name : f.name;
  return { item: n, issue: f.ghz > 0 ? `no microwave frequency (MWFQ): rescaled to 9.5 GHz from the ${f.ghz} GHz set in Import Options` : 'no microwave frequency (MWFQ): plotted on the field measured, not at 9.5 GHz; no g axis' };
};
/* What the Import Options window says of a row (importopts.js rows): the frequency its field is
   rescaled by and where it comes from, its own frequency's field where its .DSC has none (own);
   a text file's (v636) how it was read, its own frequency and unit where its header has none, a
   row its file's (`more`, its other spectra side by side); a row not plotted, why (a text file's
   own fields beside). x: the options it is read with. */
export function importRow(r, x, more = 0){
  const fs = rowFiles(r), k = readRow(fs, x), p = fs.find(f=> kindAt(f) === 'dsc'), d = p ? dscOf(p) : null, mw = d ? parseFloat(d.MWFQ) : NaN, name = optsKey(fs);
  const txt = fs.length === 1 && kindAt(fs[0]) === 'txt', also = more ? ` (its first spectrum; ${more} more side by side)` : '';
  if (!k.b) return { name, read: `Not plotted: ${k.why}.`, bad: !k.alone, own: txt ? ['ghz', 'unit'] : [] };
  if (txt) return { name, own: [...(k.hasHz ? [] : ['ghz']), ...(k.hasUnit ? [] : ['unit'])], read: `Read as text${also}: ${k.how}.` };
  if (mw > 0) return { name, own: [], read: `MWFQ ${+(mw/1e9).toPrecision(7)} GHz in its .DSC: the field rescaled to 9.5 GHz.` };
  return { name, own: ['ghz'], read: k.ghz ? `No MWFQ in its .DSC: the field rescaled to 9.5 GHz from ${k.ghz} GHz, as set here.` : 'No MWFQ in its .DSC: plotted on the field measured, with no g axis. Type its frequency to rescale it.' };
}

/* ---- A card's kinds and defaults; the state ---- */
export const KINDS = { spectra: 'Stacked Spectra' };
// (the smoothing a width in mT, 0.2 about 10 points of a 1024-point, 20-mT sweep)
export const DEF = { norm: 'global', smoothW: 0.2 };
/* A file as a restore takes it (modkit RESTORED): its files in the list's order, the bytes of
   each a Uint8Array or none (null); what they read as (readRow), its spectrum read again from
   them, or a row not plotted. Where they read as none and the file holds its field and
   intensities (bytes not stored, or ones the reader refuses: heldNote says so), those are its
   spectrum, the points where both are numbers, two at least; none of either, it is left out
   (a text file's row without its bytes too: it waits for nothing, v636). A spectrum fixed
   (fixedSpectrum). */
const bytesIn = x => x && typeof x === 'object' && x.bytes != null && !(x.bytes instanceof Uint8Array) ? { ...x, bytes: null } : x;
export function fileIn(U, f, x){
  const g = Array.isArray(f.rawFiles) ? { ...f, rawFiles: ordered(f.rawFiles.map(bytesIn)) } : f;
  const fs = Array.isArray(g.rawFiles) ? g.rawFiles.filter(kindAt) : [], r = fs.length ? readRow(ordered(fs), x) : null;
  if (r && r.b) return spectrumRec(g, r);
  const p = U.finitePairs(g.b, g.a);
  if (p && p[0].length > 1) return fixedSpectrum({ ...g, b: p[0], a: p[1], rescaled: g.rescaled !== false });
  if (!fs.length || (fs.length === 1 && kindAt(fs[0]) === 'txt' && !(fs[0].bytes instanceof Uint8Array))) return null;
  const { b: _b, a: _a, rescaled: _r, ghz: _g, ...w } = g;
  return w;
}
// The cards a state holds; none, one of the defaults, as a new project starts.
export const cardsIn = (U, s)=> U.cardList(s.cards, KINDS) || [{ id: 1, type: 'spectra' }];
// A card's settings in the history: its normalization and smoothing width (stateOf), a
// number from 0, else the default.
export const readCard = (U, s)=> ({ norm: U.normOf(s.norm), smoothW: U.num(s.smoothW, DEF.smoothW, v=> v >= 0) });
// The module's state saved: each card's record (cards.js saved) with its settings.
export const stateOf = (recs, saved)=> ({ cards: recs.map(a=> ({ ...saved(a), norm: a.norm, smoothW: a.smoothW })) });

/* ---- The smoothing width ---- */
/* What a width spans in points of the spectra, at each one's step: one number, or the
   range when the steps differ (off at 0, nothing with no spectrum or no value), and its
   tooltip. → { t, tip } */
export function ptsOf(files, w){
  const ps = files.map(f=> w/meanStep(f.b)).filter(p=> p >= 0 && isFinite(p));
  let t = '', tip = '';
  if (ps.length && ps.length === files.length){
    const lo = Math.min(...ps), hi = Math.max(...ps);
    t = !w ? 'off' : ptsNum(lo) === ptsNum(hi) ? ptsText(lo) : `≈ ${ptsNum(lo)}–${ptsNum(hi)} pts`;
    tip = !w ? 'No smoothing' : files.map((f, k)=> `${f.label}: ${widthText(ps[k])} steps of ${widthText(meanStep(f.b))} mT`).join('\n');
  }
  return { t, tip };
}

/* ---- What a card draws ---- */
/* The smoothed column: the box w wide (smooth.js; to v510 a moving average over N
   points), then the user's normalisation — the background taken as the first point and
   divided by the peak-to-peak (local = own, global = largest across samples), matching
   the on-screen divisor; none: the smoothed trace as it is, background and all. */
export function smoothedOut(U, sms, norm){
  if (norm==='none') return sms;
  const ppks = sms.map(sm => (U.maxArr(sm)-U.minArr(sm)) || 1);
  const gPP = Math.max(...ppks);
  return sms.map((sm, k)=>{ const bg = sm[0] ?? 0, div = norm==='local' ? ppks[k] : gPP; return sm.map(v=>(v-bg)/div); });
}
/* The field is each spectrum's rescaled to 9.5 GHz (buildBAxis), so the axis says so
   and carries g along the top: g = hν/(μ_B·B) at that ν, 678.753 mT / B. A file
   without its frequency is on its measured field, where g cannot be read. */
export const plotOpts = at95 => ({xlabel: at95 ? 'Magnetic Field at 9.5 GHz (mT)' : 'Magnetic Field (mT)', ylabel:'Intensity (a. u.)', noYTickLabels:true,
  ...(at95 ? { topAxis: { label:'g', of: B=> G_AT_95/B, at: g=> G_AT_95/g, fmt: v=> v.toFixed(4) }, margin:{l:55,r:20,t:48,b:40} } : {})});
/* The smoothed spectra Y stacked as the normalisation draws them, and the plot's range in
   y: → { Y, lo, hi }. */
export function stackOf(U, Y, norm){
  const { maxArr, minArr } = U, n = Y.length;
  // (none: the spectra as they are, each centred in a slot as tall as the largest
  // peak-to-peak — the plot's unit — as global draws them divided by it)
  const gPP0 = Math.max(...Y.map(y=> maxArr(y) - minArr(y))) || 1, unit = norm==='none' ? gPP0 : 1;
  const baseOf = k => (n-1-k)*1.1*unit;
  if (norm==='local'){
    Y = Y.map((y,k)=>{ const mn=minArr(y),mx=maxArr(y); const sc=mx===mn?0:1.0/(mx-mn); return y.map(v=>(v-mn)*sc+baseOf(k)+0.05); });
  } else if (norm==='none'){
    Y = Y.map((y,k)=>{ const mid=(maxArr(y)+minArr(y))/2; return y.map(v=>v-mid+baseOf(k)+0.55*unit); });
  } else {
    Y = Y.map(y=>{ const m=minArr(y); return y.map(v=>v-m); });
    // Spectra all flat have no peak-to-peak to divide by: drawn as they are, each a line
    // in its slot (to v494 0/0 drew nothing).
    const gmax = Math.max(...Y.map(maxArr)), g = gmax > 0 && isFinite(gmax) ? gmax : 1;
    Y = Y.map((y,k)=>{ const mid=maxArr(y)/(2*g); return y.map(v=>v/g+baseOf(k)+0.55-mid); });
  }
  return { Y, lo: baseOf(n-1), hi: baseOf(0)+1.1*unit };
}
/* A card's CSV's columns: per sample the (already g-corrected) field, the raw intensity —
   already baseline-centred at import — and the processed smoothed trace (`out`,
   smoothedOut). */
export function csvCols(U, files, out, a){
  // (as they are, intensities of any scale keep their digits, as the raw ones: fmtData)
  const fmt = a.norm==='none' ? U.fmtData : U.fmtNum;
  const cols = [];
  files.forEach((f,k)=>{
    // Rescaled to 9.5 GHz, which the header says: it is not the field measured.
    cols.push({h:(f.rescaled !== false ? 'Bfield_mT_at_9.5GHz_' : 'Bfield_mT_')+f.label, v:f.b.map(v=>U.fmtNum(v,6))});
    // Intensities of any scale keep their digits (fmtData): a tiny one is not 0.
    cols.push({h:'Raw_'+f.label,                   v:f.a.map(v=>U.fmtData(v,6))});
    // (the width in mT as its field shows it; to v510 the points, N=)
    cols.push({h:`Smoothed_${f.label} (w=${widthText(a.smoothW)} mT)`,   v:out[k].map(v=>fmt(v,6))});
  });
  return cols;
}

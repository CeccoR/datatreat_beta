/* =========================================================
   IMPORT OPTIONS (v630) — what a module's Import Options… window sets, with no page: the
   window's markup is importopts-html.js's, its wiring importopts.js's, its place in a module
   modkit.js's (tests/importopts.test.mjs calls this file in Node).

   How a module's files are read, beside the files: a generic part, the text format
   (textdata.js textReader: the encoding, the delimiter, the decimal mark, the lines skipped at
   the top), for the modules that read text; the module's own fields (DRS's quantity and x
   axis, GC's date order, EPR's frequency, Iodometry's time unit; from v635 XRPD's text files'
   columns and instrument, from v636 EPR's text files' unit and columns); and the module's fields
   of a file of its own (DRS's quantity, EPR's frequency and unit, XRPD's intensities, time, anode
   and Kα₁), which override those for that file. Each
   is Automatic (an empty choice, 0 lines, no number) by default: the reading the module does by
   itself, as to v628.

   A module describes its fields as data, { key, label, title, choices: [[value, label]] } (a
   select, its first choice Automatic, '') or { key, label, title, num: takeNum's rules, def,
   empty } (a numeric field, utils.js takeNum; def its default, none: null; empty, the words of
   an empty one, 'none' by default); `sec`, the title of the section a module's field is in (v635:
   XRPD's columns and its instrument; none, the module's name). Its spec:
   { text (whether the text format applies), fields, per }.

   The options in memory: { text: { enc, sep, dec, skip }, mod: { key: value }, per: Map(file
   name → { key: value }) }, every field there, as it should be (optsIn). A project holds only
   what is not Automatic (optsOut, null when nothing is), so that a tab of none saves as to
   v628; a project of v628, or one that holds anything else, opens with the defaults
   (CLAUDE.md: a parameter it does not hold takes its default).
========================================================= */
import { textReader } from './textdata.js';

// The text format, the generic part (textdata.js textReader).
export const TEXT_FIELDS = [
  { key: 'enc', label: 'Encoding', title: 'How the bytes are read as text. Automatic: UTF-16 by its mark or by its zero bytes, else UTF-8, else (not valid UTF-8) Windows-1252',
    choices: [['', 'Automatic'], ['utf-8', 'UTF-8'], ['utf-16le', 'UTF-16 LE'], ['utf-16be', 'UTF-16 BE'], ['windows-1252', 'Windows-1252 (Western)']] },
  { key: 'sep', label: 'Delimiter', title: 'What separates the columns. Automatic: the one of ; tab , spaces under which the most lines read as the module expects',
    choices: [['', 'Automatic'], [';', 'Semicolon ;'], ['\t', 'Tab'], [',', 'Comma ,'], [' ', 'Spaces']] },
  { key: 'dec', label: 'Decimal mark', title: "Automatic: '.' always; ',' where the number has no '.' (0,5). Set, the other mark only groups thousands",
    choices: [['', 'Automatic'], ['.', 'Point .'], [',', 'Comma ,']] },
  { key: 'skip', label: 'Lines to skip', title: 'The lines at the top of each file not read (a preamble). 0: none', num: { min: 0, max: 1e6, whole: true }, def: 0 },
];
export const TEXT_AUTO = Object.freeze({ enc: '', sep: '', dec: '', skip: 0 });
// The choices of a column of a text file (v635: XRPD's and EPR's): Automatic (`auto`, what the
// module finds), then those of `more` ([value, label]), then the first six columns by number.
export const colChoices = (auto, more = [])=> [['', auto], ...more, ...[1, 2, 3, 4, 5, 6].map(i=> [String(i), 'Column ' + i])];

const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const defOf = f => f.choices ? '' : f.def ?? null;
// (a number takeNum's rules take: utils.js takeNum, here without a page)
const numOk = (r, v)=> Number.isFinite(v) && !(r.min != null && v < r.min) && !(r.max != null && v > r.max) && (!r.whole || Number.isInteger(v));
// A field's value as it should be: one of its choices, or a number its rules take; else its default.
export const valueIn = (f, v)=> f.choices ? (f.choices.some(c=> c[0] === v) ? v : '') : numOk(f.num, v) ? v : defOf(f);
const fieldsIn = (defs, o)=> Object.fromEntries(defs.map(f=> [f.key, valueIn(f, isObj(o) ? o[f.key] : undefined)]));
// Those of a set of fields that are not their default (null: none).
function changed(defs, o){
  const out = {};
  for (const f of defs) if (o[f.key] !== defOf(f)) out[f.key] = o[f.key];
  return Object.keys(out).length ? out : null;
}

/* The options a state holds (any value: a project read in may hold anything), as they should
   be: every field of the spec, each as valueIn takes it; a file's own fields only where one is
   not its default, by its name. `s.per` is an array of { name, ...fields } (optsOut). */
export function optsIn(spec, s){
  const o = isObj(s) ? s : {}, per = new Map(), perDefs = spec.per || [];
  for (const e of Array.isArray(o.per) ? o.per : []){
    if (!isObj(e) || typeof e.name !== 'string' || !e.name) continue;
    const v = fieldsIn(perDefs, e);
    if (changed(perDefs, v)) per.set(e.name, v);
  }
  return { text: spec.text ? fieldsIn(TEXT_FIELDS, o.text) : { ...TEXT_AUTO }, mod: fieldsIn(spec.fields || [], o.mod), per };
}
// What a project holds of them: the fields not their default, or null for none.
export function optsOut(spec, o){
  const text = spec.text ? changed(TEXT_FIELDS, o.text) : null, mod = changed(spec.fields || [], o.mod);
  const per = [...o.per].map(([name, v])=> ({ name, ...changed(spec.per || [], v) })).filter(e=> Object.keys(e).length > 1);
  const out = { ...(text && { text }), ...(mod && { mod }), ...(per.length && { per }) };
  return Object.keys(out).length ? out : null;
}
// The options with one field changed: in the text format (`part` 'text'), the module's ('mod'),
// or a file's own (a file's name); a file's own all at their default, the file has none.
export function withField(spec, o, part, key, v){
  if (part === 'text' || part === 'mod') return { ...o, [part]: { ...o[part], [key]: v } };
  const per = new Map(o.per), defs = spec.per || [], f = { ...fieldsIn(defs, per.get(part)), [key]: v };
  if (changed(defs, f)) per.set(part, f); else per.delete(part);
  return { ...o, per };
}
/* What a file is read with: { text (its format), ...the module's fields, its own over them
   where they are not their default }. */
export function optsFor(spec, o, name){
  const own = o.per.get(name), x = { text: o.text, ...o.mod };
  if (own) for (const f of spec.per || []) if (own[f.key] !== defOf(f)) x[f.key] = own[f.key];
  return x;
}
// Whether a file's options are all Automatic (a text format of none is), and a key that tells two
// apart (a reading kept by it).
const textOf = x => Object.keys(TEXT_AUTO).map(t=> (x.text || TEXT_AUTO)[t]);
export const isAuto = x => Object.entries(x).every(([k, v])=> k === 'text' ? textOf(x).every((v, i)=> v === Object.values(TEXT_AUTO)[i]) : v === '' || v == null);
export const keyOf = x => isAuto(x) ? '' : JSON.stringify(Object.keys(x).sort().map(k=> [k, k === 'text' ? textOf(x) : x[k]]));
// The reader of a file's text format (textdata.js textReader).
export const readerOf = x => textReader(x && x.text);

/* What a file's bytes read as under some options, kept by its bytes and the options' key: the
   same bytes read once per options (a tab's states, its undo, a tab woken, two tabs holding the
   file), each reading a pure function of the two. → get(bytes, x, read(bytes, x)). */
export function readingsBy(){
  const by = new WeakMap();
  return (bytes, x, read)=>{
    let m = by.get(bytes);
    if (!m) by.set(bytes, m = new Map());
    const k = keyOf(x);
    if (!m.has(k)) m.set(k, read(bytes, x));
    return m.get(k);
  };
}

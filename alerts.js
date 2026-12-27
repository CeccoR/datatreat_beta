import { setOwn } from './db.js';
/* =========================================================
   The alert boxes' markup that needs no page (v571, ALERTS-REVIEW.md R1): each kind's
   icon, and the compact box an analysis card says things in, beside what it speaks of.
   utils.js's alertHtml (the boxes with a header and a ×, under the drop zones) takes its
   icons from here; the modules' words-and-markup files (xrd-rv-html.js, gc-integ-html.js,
   iodo-html.js…) take the compact box, which they can import in Node too. And the marks of
   the files' notes seen (v572), which the modules and their tests take alike; a box's lines
   grouped by their issue (v643).
========================================================= */
// 'bad' an error (✕), 'warn' a warning (⚠), 'info' what is worth knowing and needs no
// check (a circled i, drawn in the text's colour, as wide as a character with its space).
export const ALERT_ICON = {
  bad: '✕ ', warn: '⚠ ',
  info: '<svg class="alert-ic" viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true"><circle cx="8" cy="8" r="6.9" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="4.75" r="1.05" fill="currentColor"/><path d="M8 7.4v4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};
/* Text put into markup (innerHTML, an attribute, an SVG string) goes through esc: file
   names, labels, project and card names, and anything else a file or an imported project
   brings (a project's .json can carry any text in any field). Up to v469 a file named
   <img src=x onerror=…>.csv ran its script as soon as it was listed. (Here from v643, for the
   lines below; utils.js gives it to the page as before.) */
export const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
// A line of the alerts about files (utils.js FILE ALERTS), plain text: the file, what is said
// of it, and a full stop.
export const fileLine = (name, why)=> `${name}: ${why}${/[.?!]$/.test(why) ? '' : '.'}`;

/* ---- A box's lines grouped by their issue (v643, the user's request: "le lunghe liste … che
   elencano file e/o serie … raggruppale per tipo di warning e falle spawnare collassate, ma
   apribili") ----
   A line that names one file or one series (a sample, a chromatogram, a spectrum, a pattern, a
   CIF, a pair of files) comes as an item, { line, issue, item, detail, of }: line, the line alone,
   as it was before (markup); issue, what it says of its file, the same words for every file it
   is said of (markup; by it the items are grouped); item, the file's or series' name (markup);
   detail, what is its own beside the issue (a count, a value: markup; none, nothing); of, what
   the items are, in the plural ('files' where none is given). The items of one issue,
   GROUP_MIN of them or more, are one line, in place of the first: a disclosure, closed, its
   summary the issue and how many ("Raw chromatograms with no table: … (14 files)."), opened, the
   list of them, each with its detail ("a.csv: 3 rows"); fewer, each its own line. Any other line
   (markup; an object with no issue, its line: a note that names no list) stays as it is. A group
   opened stays open as its box is drawn anew (an undo, every draw), and one closed stays closed:
   the groups open are kept by their tab (groupScope: the tab on show as they are drawn and
   opened), their box (`box`: its × button's action, or its header) and their issue, in memory,
   for the page's life (groupToggled: utils.js, as a group is opened or closed). */
const GROUP_MIN = 2;
const opened = new Set();
let scopeOf = ()=> '';
export const groupScope = f =>{ scopeOf = f; };
export const groupToggled = (key, open)=>{ if (open) opened.add(key); else opened.delete(key); };
// An item from plain text, escaped here: `name` the file's or series', `why` what is said of it,
// its line fileLine's; o: { line (plain: the line alone, where it is not fileLine's; why then the
// issue alone), detail (plain), of }.
export const lineItem = (name, why, o = {})=> ({ line: esc(o.line || fileLine(name, why)), issue: esc(why), item: esc(name),
  ...(o.detail ? { detail: esc(o.detail) } : {}), ...(o.of ? { of: o.of } : {}) });
const isItem = l => !!l && typeof l === 'object' && typeof l.issue === 'string';
const GROUP = '<details class="alert-group"';
function groupHtml(xs, box){
  const key = [scopeOf() || '', box, xs[0].issue].join('\n'), t = xs[0].issue.replace(/[.\s]+$/, ''), n = `${xs.length} ${xs[0].of || 'files'}`;
  return `${GROUP} data-group="${esc(key)}"${opened.has(key) ? ' open' : ''}><summary>${t ? `${t.charAt(0).toUpperCase()}${t.slice(1)} (${n})` : n}.</summary>`
    + `<ul class="alert-group-list">${xs.map(x=> `<li>${x.item}${x.detail ? ': ' + x.detail : ''}</li>`).join('')}</ul></details>`;
}
// The lines of a box (markup, items, notes), each item alone or in its group: markup, a line each.
export function groupedLines(lines, box = ''){
  const by = new Map();
  for (const l of lines) if (isItem(l)){ if (!by.has(l.issue)) by.set(l.issue, []); by.get(l.issue).push(l); }
  return lines.flatMap(l=>{
    if (!isItem(l)) return l && typeof l === 'object' ? [l.line] : l ? [l] : [];
    const g = by.get(l.issue);
    return g.length < GROUP_MIN ? [l.line] : g[0] === l ? [groupHtml(g, box)] : [];
  });
}
// Those lines in a box: a <br> between two lines, none beside a group (a block of its own).
export const linesHtml = (lines, box)=> groupedLines(lines, box).reduce((t, l, i, a)=> t + (i && !l.startsWith(GROUP) && !a[i - 1].startsWith(GROUP) ? '<br>' : '') + l, '');
/* A compact box (style.css .alert.compact: the same icon and colours as the others, less
   padding, smaller type), with no ×: a card's boxes are worked out again with what they
   speak of (R3), a × would hold only until the next drawing. `lines` markup (the caller
   escapes what it puts in them), or items, one or several, a header as the first; none, ''.
   `cls`: more classes for its place. */
export function boxHtml(kind, lines, cls = ''){
  const l = [].concat(lines).filter(Boolean);
  return l.length ? `<div class="alert ${kind} compact${cls ? ' ' + cls : ''}">${ALERT_ICON[kind]}${linesHtml(l, [kind, cls, typeof l[0] === 'string' ? l[0] : ''].join('\n'))}</div>` : '';
}

/* ---- What the reading of the files said, seen (v572, ALERTS-REVIEW.md R3, U3) ----
   What a file's reading said (to check, how it was read, what a project opened found in it)
   is worked out from the files in the list at each draw, as notes, each { what: its box
   ('check', 'opened' or 'read': utils.js FILE ALERTS), key (the issue it names where that can
   change while its file stays: GC's raw chromatograms with no table, `alone`; to v620 a pair
   too, by the file paired with it; none where the file's bytes fix it), line (markup), files (the records it speaks of),
   and its issue, item and detail (v643: an item of groupedLines, above, by which its box groups it) }: it comes back with its
   files (a project reopened, an undo) and goes with them. A box's × marks the files of its
   notes seen for them, in each record's `seen` (markOf: the box's name, and the note's key
   after a colon where it has one): a note shows while one of its files is unmarked, so a new
   issue of a file marked for another shows (v573: to v572 the box's name alone, which kept a
   pair hidden when it was made wrong again). To v571 a flag of the module's for the whole box
   (DRS, EPR), or the drop's words kept until the next undo (XRPD), or a line of the history
   (SEM): an undo, or the project reopened, said them again or lost them. */
const markOf = n => n.key ? n.what + ':' + n.key : n.what;
export const seenFor = (f, mark)=> !!f && Array.isArray(f.seen) && f.seen.includes(mark);
// The notes a box shows.
export const notesFor = (notes, what)=> notes.filter(n=> n.what === what && n.files.some(f=> !seenFor(f, markOf(n))));
/* `seen` as a state read in holds it (a project may hold anything, an imported .json): the
   marks that are one (a string: a box's name, alone or before a colon and a key), each once;
   none, undefined. Only ever compared, never markup, but kept clean all the same (v573: to
   v572 kept as it came). The same array where it is so already. */
const MARK = /^(check|opened|read)(:[\s\S]+)?$/;
function seenIn(v){
  if (!Array.isArray(v)) return undefined;
  const ok = v.filter((m, i)=> typeof m === 'string' && MARK.test(m) && v.indexOf(m) === i);
  return ok.length === v.length ? v : ok.length ? ok : undefined;
}
// A record a restore reads (its own copy of the state's, changed in place), its `seen` so.
export const keepSeen = g =>{ const s = seenIn(g.seen); if (s) g.seen = s; else delete g.seen; return g; };
// A record marked: a copy, a state's own objects never changed.
const withMarks = (f, marks)=> ({ ...f, seen: [...(Array.isArray(f.seen) ? f.seen : []), ...marks] });
/* What a project opened says of a file whose data it holds, not read again from the file's own
   bytes (ALERTS-REVIEW.md U8; in the box 'opened', `{file}: {what}.`): bytes not stored (`why`
   none: gone from this browser, or never held as bytes: the file loaded again takes them back,
   v604, BYTES BACK below), or bytes the reader refuses (`why` its reason; `opts`, with the Import
   Options set, v630: its data as read before). Its data are then those the project holds. */
export const heldLine = (why, opts)=> why ? opts ? `not read with these import options: ${why}: its data are as read before` : `its bytes no longer read: ${why}: its data are those the project holds`
  : 'its bytes are not stored: its data are those the project holds; load it again to take its bytes back';
// Why a file's reader gave nothing where it threw (e): a drop's refusal (modkit.js dropText,
// xrd.js), or the reason a project's file is said with (heldLine).
export const thrownWhy = e => `could not be read: ${e && e.message || e}`;
// A live record and one of a state the same file: its name, and its bytes where it has them.
export const sameFile = (a, b)=> a.name === b.name && (a.rawBytes || null) === (b.rawBytes || null);
// The records a state holds under its keys (each a list of them or one), marked by `mark`
// (markSeen's `put`): the state itself where none changed.
export const inKeys = keys => (s, mark)=> s && typeof s === 'object' ? keys.reduce((t, k)=>{ const v = mark(s[k]); return v === s[k] ? t : { ...t, [k]: v }; }, s) : s;
/* A box's ×: the files of the notes it shows (`notes`, all of them as drawn) marked for them,
   in the list (the live records, in place) and in every state of the history that holds them
   (utils.js UndoStack.patch, as no step of its own): an undo or a redo keeps the marks, and
   the project saves them (a change to save, as a label's, the user's: v599). o: { same, how a live record and
   one of a state are told the same file (sameFile); put(state, mark), the state with its
   records marked, where `mark` gives a record or a list of them marked (the same where none
   is): inKeys(['files']), XRPD's inKeys(['files', 'std']), its standard's window
   inKeys(['std']) }. */
export function markSeen(hist, notes, what, { same = sameFile, put = inKeys(['files']) } = {}){
  const add = new Map();
  for (const n of notesFor(notes, what)) for (const f of n.files) if (!seenFor(f, markOf(n))) add.set(f, new Set([...(add.get(f) || []), markOf(n)]));
  if (!add.size) return;
  add.forEach((m, f)=>{ f.seen = withMarks(f, [...m]).seen; });
  const one = g =>{
    if (!g || typeof g !== 'object' || Array.isArray(g)) return g;
    const e = [...add].find(([f])=> same(f, g)), m = e ? [...e[1]].filter(x=> !seenFor(g, x)) : [];
    return m.length ? withMarks(g, m) : g;
  };
  const mark = v =>{ if (!Array.isArray(v)) return one(v); const w = v.map(one); return w.some((g, i)=> g !== v[i]) ? w : v; };
  hist.patch(s => put(s, mark), true);
}

/* ---- BYTES BACK (v604, the user's request) ----
   A file loaded again whose bytes the project no longer stores (a record of the list without
   them, said by heldLine): where it is the same file, its bytes are taken back, its analysis left
   as it is, in place of "Already loaded" (to v603 refused so). The same file: its name, and its
   bytes read by the module's reader as the data the project holds of it (its pattern, spectrum,
   injections: sameData; SEM's images and GC's raw chromatograms, whose data a project does not
   hold, by a hash of the bytes the project keeps beside them). A module tells its records by
   `put(x)`: x, any object of a state, the record of such a file without its bytes, given back
   with them (a copy); else null. */
// (a number JSON writes as null: NaN or ±∞, a project file's)
const noNum = v => v === null || (typeof v === 'number' && !Number.isFinite(v));
// Two values of data the same: numbers to the bit (but one JSON lost: noNum), dates by their time,
// arrays and typed arrays item by item, objects key by key.
export function sameData(a, b){
  if (a === b || Object.is(a, b) || (noNum(a) && noNum(b))) return true;
  if (a instanceof Date || b instanceof Date) return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const list = x => Array.isArray(x) || ArrayBuffer.isView(x);
  if (list(a) || list(b)){
    if (!list(a) || !list(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!sameData(a[i], b[i])) return false;
    return true;
  }
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every(k=> Object.prototype.hasOwnProperty.call(b, k) && sameData(a[k], b[k]));
}
// The keys `keys` of a record and of what the reader gave (`data`) all the same (sameData).
export const sameKeys = (x, data, keys)=> keys.every(k=> sameData(x[k], data[k]));
// A value (a state, a record, a list) with the records put(x) gives in place of theirs (and
// within those, theirs: a pair's second): copies along the way to them, the value itself where
// there is none.
export function withBytes(v, put){
  const go = x =>{
    if (!x || typeof x !== 'object' || ArrayBuffer.isView(x) || x instanceof Date) return x;
    if (Array.isArray(x)){
      if (!x.some(e=> e && typeof e === 'object')) return x;
      let o = null;
      for (let i = 0; i < x.length; i++){ const e = go(x[i]); if (e !== x[i] && !o) o = x.slice(0, i); if (o) o.push(e); }
      return o || x;
    }
    let o = put(x);
    const y = o || x;
    for (const k in y){ const e = go(y[k]); if (e !== y[k]){ if (!o) o = { ...y }; setOwn(o, k, e); } }
    return o || x;
  };
  return go(v);
}
// The files of one drop taken back, each by its put: a value with all of them (withBytes).
export const backFix = puts => v => withBytes(v, x =>{ for (const p of puts){ const y = p(x); if (y) return y; } return null; });

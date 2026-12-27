/* The trace list's calculations (filelist-model.js) and markup (filelist-html.js) in Node, no
   browser (v564, out of v563's utils.js renderUnifiedFileList, the list every module shows):
   a trace's original files (its bytes under its file's own name, a pair's files, none; a file
   whose bytes are gone; v583: the decoded text older sessions held, none), what its download
   gives (the file, a zip of a pair's, or why not), the list's zip (each file once, by its
   bytes, the ones not available left out); where a row dragged lands (the gaps beside it none), a point outside a
   row, which of a row's two files a point is on, a press that moved; the head (the include-all
   box, the palette's button or its place, the note's header escaped), a row (its box, its
   colour or its place, its name's field and tooltip, FILE as its file or its parts with their
   grips and warnings, the note), the line said when every trace is left out. Then 40 cases
   (random lists: names and labels with markup, colours or none, traces left out, a file's own
   name, bytes shared, pairs, legacy text, bytes gone; tips, parts, notes and a header or
   none): the markup, each trace's download and the list's, where a row dragged from each
   place to each gap lands, the include-all box's state and what a press on it asks, as v563's
   utils.js gave them, run from its source on a page of stubs: SHA-256 digests in
   tests/golden/filelistmodel.json (npm run test:update writes them anew after a change meant
   to alter them; v579's rows take the focus and have a menu, tabindex and aria-haspopup, the
   rest as it was). utils.js's esc and its icons, which need a page to load, are taken from
   its source as they stand there. v579: a row's actions, the one list its controls and its
   menu are made from, the menu's items, keys and markup. v633: a file of several samples, a
   record each (samplesOf), the sample a record is (sampleOf), the list by file (bySource), the
   name of a trace's file (fileOf, from utils.js). Under a second. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as M from '../filelist-model.js';
import * as H from '../filelist-html.js';
import { esc } from '../alerts.js';

const UPDATE = !!process.env.UPDATE_GOLDEN || process.env.npm_lifecycle_event === 'test:update';
const GOLDEN = new URL('./golden/filelistmodel.json', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');
// A const of utils.js as it stands there: to its line's end.
function constDecl(name){
  const src = fs.readFileSync(new URL('../utils.js', import.meta.url), 'utf8');
  const i = src.search(new RegExp(`^const ${name} = `, 'm'));
  assert.ok(i >= 0, name + ' in utils.js');
  return src.slice(i, src.indexOf('\n', i));
}
const PAGE = { esc, ...new Function(['X_SVG', 'DL_SVG'].map(constDecl).join('\n') + '\nreturn { X_SVG, DL_SVG };')() };
export const U = { ...PAGE, isIncluded: f => f.included !== false, fileOf: M.fileOf };
export const canon = v => JSON.stringify(v, function(k, x){ const o = this[k];
  if (o instanceof Uint8Array){ let h = 0; for (const b of o) h = (Math.imul(h, 31) + b) >>> 0; return 'U8:' + o.length + ':' + h; }
  if (typeof o === 'number') return Object.is(o, -0) ? '#-0' : '#' + o;
  if (typeof o === 'function') return 'fn';
  return x; });
const B = (...a) => Uint8Array.from(a);

test('a trace\'s files, its download, the list\'s zip', ()=>{
  const bytes = B(1, 2, 3);
  assert.deepEqual(M.originalsOf(U, { name: 'a.csv', rawBytes: bytes }), [{ name: 'a.csv', bytes }]);
  assert.deepEqual(M.originalsOf(U, { name: 'Sample (scan 2)', src: 'run.xy', rawBytes: bytes }), [{ name: 'run.xy', bytes }], 'under its file\'s own name');
  assert.deepEqual(M.originalsOf(U, { name: 'a', src: '', rawBytes: bytes }), [{ name: 'a', bytes }], 'an empty src: its own name');
  // (the decoded text of older sessions, `raw`, a part's `data` or `text`: no bytes, none)
  const pair = { name: 's', rawFiles: [{ name: 's.dsc', bytes }, { name: 's.dta', data: 'D' }, { name: 's.x', text: 'T' }, { name: 's.gone' }] };
  assert.deepEqual(M.originalsOf(U, pair), [{ name: 's.dsc', bytes }, { name: 's.dta' }, { name: 's.x' }, { name: 's.gone' }]);
  assert.deepEqual(M.lostOf(U, pair), ['s.dta', 's.x', 's.gone']);
  assert.deepEqual([M.originalsOf(U, { name: 'n' }), M.originalsOf(U, { name: 'n', rawFiles: [], rawBytes: null, raw: 'text' })], [[], []]);
  // the download: the file, a zip of several, or why not (the first not available; none: the trace's name)
  assert.deepEqual(M.downloadOf(U, { name: 'a.csv', rawBytes: bytes }), { one: { name: 'a.csv', bytes } });
  assert.deepEqual(M.downloadOf(U, { name: 'a.csv', raw: '' }), { missing: true, name: 'a.csv' });
  assert.deepEqual(M.downloadOf(U, { name: 'p', rawFiles: [{ name: 'p.dsc', bytes }, { name: 'p.dta', bytes }] }), { zip: 'p.zip', entries: [{ name: 'p.dsc', bytes }, { name: 'p.dta', bytes }] });
  assert.deepEqual(M.downloadOf(U, pair), { missing: true, name: 's.dta' });
  assert.deepEqual(M.downloadOf(U, { name: 'n' }), { missing: true, name: 'n' });
  assert.deepEqual(M.downloadOf(U, {}), { missing: true, name: undefined }, 'no name at all: still missing');
  // the zip: each file once (the same bytes), none of a trace with a file gone
  const other = B(9);
  assert.deepEqual(M.zipEntries(U, [{ name: 'a', rawBytes: bytes }, { name: 'b', src: 'a', rawBytes: bytes }, { name: 'c', rawBytes: other }, pair, { name: 't', raw: 'x' }]),
    [{ name: 'a', bytes }, { name: 'c', bytes: other }]);
  assert.deepEqual(M.zipEntries(U, [{ name: 'n' }, pair]), []);
});

/* v633: a file of several samples side by side (a reader's { samples }), a record each: named after
   the file and its place, its file in src, its place in k, labelled with its name else the file's
   and its place; a reading of one, one record named after its file; the sample a record is in a
   reading again (by k; one gone, or the reading's error, why); the list by file; the file's name. */
test('a file of several samples: a record each, the sample a record is, the list by file (v633)', ()=>{
  assert.deepEqual(M.samplesOf('run.csv', { wl: [1], label: 'S1' }), [{ name: 'run.csv', label: 'S1', wl: [1] }]);
  assert.deepEqual(M.samplesOf('run.csv', { wl: [1] }), [{ name: 'run.csv', label: 'run', wl: [1] }]);
  const data = { samples: [{ k: 0, wl: [1], label: 'S1' }, { k: 2, wl: [2] }] }, recs = M.samplesOf('run.csv', data);
  assert.deepEqual(recs, [{ name: 'run.csv · 1', src: 'run.csv', label: 'S1', k: 0, wl: [1] }, { name: 'run.csv · 3', src: 'run.csv', label: 'run · 3', k: 2, wl: [2] }]);
  assert.deepEqual(recs.map(r=> M.fileOf(r)), ['run.csv', 'run.csv']);
  assert.deepEqual([M.fileOf({ name: 'a' }), M.fileOf({ name: 'a', src: '' })], ['a', 'a']);
  assert.equal(M.sampleOf(data, recs[1]), data.samples[1]);
  assert.deepEqual(M.sampleOf(data, { k: 1 }), { error: 'its sample 2 is not read in it' });
  assert.deepEqual(M.sampleOf({ error: 'no' }, recs[0]), { error: 'no' });
  const single = { wl: [3] };
  assert.deepEqual([M.sampleOf(single, { name: 'x' }), M.sampleOf(single, { k: 0 }), M.sampleOf(single, { k: 1 })], [single, single, { error: 'its sample 2 is not read in it' }]);
  assert.deepEqual(M.sampleOf(data, { name: 'x' }), data.samples[0], 'a record of none: the first');
  const all = [recs[0], { name: 'b.csv' }, recs[1]];
  assert.deepEqual(M.bySource(all), [['run.csv', [recs[0], recs[1]]], ['b.csv', [all[1]]]]);
  // (the download, under its file's name; the list's zip, the bytes once)
  const bytes = B(1), got = recs.map(r=> ({ ...r, rawBytes: bytes }));
  assert.deepEqual([M.downloadOf(U, got[1]), M.zipEntries(U, got)], [{ one: { name: 'run.csv', bytes } }, [{ name: 'run.csv', bytes }]]);
});

test('a row dragged, a file dragged by its grip', ()=>{
  // from row 2 of 5: the gaps 2 and 3 are its own; 0, 1 above it, 4, 5 below
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(g => M.gapFor(g, 2)), [0, 1, null, null, 4, 5]);
  assert.deepEqual([0, 1, 4, 5].map(g => M.landing(g, 2)), [0, 1, 3, 4]);
  assert.deepEqual([M.gapFor(0, 0), M.gapFor(1, 0), M.gapFor(2, 0), M.landing(2, 0)], [null, null, 2, 1]);
  const b = { left: 10, right: 110, top: 50, bottom: 70 };
  assert.deepEqual([[10, 50], [110, 70], [60, 60], [9, 60], [111, 60], [60, 49], [60, 71]].map(([x, y]) => M.outside(b, x, y)), [false, false, false, true, true, true, true]);
  const two = [{ top: 0, bottom: 20 }, { top: 20, bottom: 50 }];
  assert.deepEqual([0, 22.4, 22.5, 40].map(y => M.halfAt(two, y)), [0, 0, 1, 1], 'split between their middles (10 and 35)');
  assert.deepEqual([[0, 0, 3, 3], [0, 0, 4, 0], [0, 0, 3, 4], [5, 5, 5, 0]].map(a => M.movedFrom(...a)), [true, false, true, true], 'more than 4 px');
});

/* v581: a row of several files, GC's and EPR's alike (out of v580's gc-pair.js): files dropped
   paired by their names (a file alone in the list taking its partner, the first side first, a
   name every object has as any other: bug 23), and a file dragged by its own grip. */
test('rows of several files: paired by their names, a file dragged by its grip (v581)', ()=>{
  const f = n => ({ name: n }), sideOf = x =>{ const m = /^(.*)\.(a|b)$/.exec(x.name); return { stem: m[1], first: m[2] === 'a' }; };
  const names = rows => rows.map(r=> r.map(x=> x.name).join('+'));
  const lone = [f('w.b')], had = [[f('p.a'), f('p.b')], lone, [f('z.a')]];
  const out = M.autoPair(had, [f('w.a'), f('constructor.b'), f('__proto__.a'), f('z.a'), f('constructor.a'), f('toString.b'), f('__proto__.b'), f('w.b')], sideOf);
  assert.deepEqual(names(out), ['p.a+p.b', 'w.a+w.b', 'z.a', 'constructor.a+constructor.b', '__proto__.a+__proto__.b', 'z.a', 'toString.b', 'w.b']);
  assert.deepEqual([lone.length, had[1].length, out[1] === had[1]], [1, 1, false], 'the rows given are not changed');
  assert.deepEqual([({}).a, Object.getPrototypeOf(out[3]) === Array.prototype], [undefined, true]);
  // a file dragged by its grip: onto one alone (paired), onto one paired (swapped), its partner, off every file
  const rows = [[f('a1'), f('a2')], [f('b1')], [f('c1'), f('c2')]];
  assert.deepEqual(names(M.dropPart(rows, { i: 0, p: 1 }, { i: 1, p: 0 })), ['a1', 'b1+a2', 'c1+c2']);
  assert.deepEqual(names(M.dropPart(rows, { i: 1, p: 0 }, { i: 2, p: 1 })), ['a1+a2', 'c2', 'c1+b1']);
  assert.deepEqual(names(M.dropPart(rows, { i: 0, p: 0 }, { i: 0, p: 1 })), ['a2+a1', 'b1', 'c1+c2']);
  assert.deepEqual(names(M.dropPart(rows, { i: 2, p: 0 }, null)), ['a1+a2', 'b1', 'c2', 'c1']);
  for (const [from, to] of [[{ i: 1, p: 0 }, null], [{ i: 0, p: 0 }, { i: 0, p: 0 }], [{ i: 5, p: 0 }, null], [{ i: 0, p: 0 }, { i: 9, p: 0 }]]) assert.equal(M.dropPart(rows, from, to), rows, JSON.stringify([from, to]));
});

test('the markup: the head, a row, its parts, the list', ()=>{
  const h = H.headHtml(0, false, 'A <&> "b"', U);
  assert.ok(h.startsWith('<div class="table-wrap-box"><table class="file-table"><colgroup>') && h.endsWith('</tr></thead><tbody>'));
  assert.ok(h.includes('<input type="checkbox" class="incl-all" title=') && !h.includes('incl-all" checked'));
  assert.ok(h.includes('<span class="palette-pick-btn swatch-gap" aria-hidden="true"></span>'), 'no colour: the palette\'s place');
  assert.ok(h.includes('<th class="note-cell" title="A &lt;&amp;&gt; &quot;b&quot;">A &lt;&amp;&gt; &quot;b&quot;</th>'));
  const h2 = H.headHtml(2, true, undefined, U);
  assert.ok(h2.includes('class="incl-all" checked') && h2.includes('<button class="palette-pick-btn" title="Apply color palette"></button>') && h2.includes('<th class="note-cell"></th>'));
  assert.ok(h2.includes(PAGE.DL_SVG(15)) && h2.includes(PAGE.X_SVG(15)));
  const f = { name: 'a<b>.csv', label: 'x "y"', color: '#123456', included: false };
  const asked = [];
  const cb = { tip: (t, i) => { asked.push('tip' + i); return 'λ <450>'; }, parts: (t, i) => { asked.push('parts' + i); return null; } };
  const row = H.rowHtml(f, 3, cb, (t, i) => { asked.push('note' + i); return '<b>n</b>'; }, U);
  assert.deepEqual(asked, ['tip3', 'parts3', 'note3'], 'asked in that order');
  assert.ok(row.startsWith('<tr class="file-row is-excluded" data-i="3" tabindex="-1" aria-haspopup="menu">') && row.endsWith('</tr>'));
  assert.ok(row.includes('<input type="checkbox" class="file-incl" data-i="3" title="Include in the analysis">'));
  assert.ok(row.includes('<td class="trace-cell" title="λ &lt;450&gt;"><span class="trace-inner"><button class="color-swatch" data-i="3" data-color="#123456" style="background:#123456" title="Pick color"></button><input type="text" class="label-input file-label" data-i="3" value="x &quot;y&quot;" aria-label="Trace name"></span></td>'));
  assert.ok(row.includes('<td class="fname" title="a&lt;b&gt;.csv"><span class="fname-inner"><span class="fname-text">a&lt;b&gt;.csv</span></span></td><td class="note-cell"><b>n</b></td>'));
  const plain = H.rowHtml({ name: 'n', src: 'file.xy', label: '' }, 0, {}, null, U);
  assert.ok(plain.includes('<span class="color-swatch swatch-gap" aria-hidden="true"></span>') && plain.includes('title="file.xy"') && plain.includes('<td class="note-cell"></td>') && plain.includes('class="trace-cell">'));
  const parts = H.partsHtml([{ name: 't.txt' }, { name: 'r<1>', warn: 'two "tables"' }], 4, U);
  assert.ok(parts.startsWith('<td class="fname fname-parts" title="t.txt + r&lt;1&gt;"><span class="fname-inner fparts">'));
  assert.ok(parts.includes('<span class="fpart" data-i="4" data-p="0" title="t.txt"><span class="fpart-grip"') && parts.includes('<span class="fpart is-warn" data-i="4" data-p="1" title="r&lt;1&gt;: two &quot;tables&quot;">'));
  assert.equal((parts.match(/fpart-grip/g) || []).length, 2);
  assert.ok(parts.includes(H.FGRIP));
  assert.ok(H.listHtml([f], {}, null, '', 0, U).endsWith('</tbody></table></div><p class="txt-meta file-none">No trace is included in the analysis.</p>'));
  assert.ok(H.listHtml([{ ...f, included: true }], {}, null, '', 1, U).endsWith('</tbody></table></div>'));
});

/* v579: a row's actions, the one list its controls and its menu are made from (ROW_ACTS); its
   menu (rowMenu: the box's item ticked as the trace is in, those that take it away last, after
   a line), the keys in it (menuKey) and its markup (menuHtml). */
test('a row\'s actions: its controls and its menu made from one list (v579)', ()=>{
  assert.deepEqual(M.ROW_ACTS.map(a=> [a.ctl, a.title, !!a.box, !!a.danger]),
    [['file-incl', 'Include in the analysis', true, false], ['dl-file', 'Download its file', false, false], ['row-del', 'Remove', false, true]]);
  // the row's controls: an action's each, in their order, the action's title theirs
  const row = H.rowHtml({ name: 'a.csv', label: 'a' }, 2, {}, null, U), own = c => M.ROW_ACTS.some(a=> a.ctl === c);
  const ctls = [...row.matchAll(/<(?:input|button) [^>]*?class="([^"]*)"[^>]*?title="([^"]*)"/g)].map(m=> [m[1].split(' ').find(own), m[2]]).filter(c=> c[0]);
  assert.deepEqual(ctls, M.ROW_ACTS.map(a=> [a.ctl, a.title]));
  assert.ok(row.includes('<td class="incl-cell"><input type="checkbox" class="file-incl" data-i="2" checked title="Include in the analysis"></td>'));
  assert.ok(row.includes(`<button class="dl-file del-bare dl-bare idle-dim" data-i="2" title="Download its file">${PAGE.DL_SVG(15)}</button><button class="del del-bare row-del is-danger idle-dim" data-i="2" title="Remove">${PAGE.X_SVG(15)}</button></td>`), 'the remove red');
  // the menu: an item an action, the box's ticked as the trace is in, the remove last after a line
  assert.deepEqual(M.rowMenu(U, { name: 'a' }), [{ ctl: 'file-incl', label: 'Include in the analysis', checked: true }, { ctl: 'dl-file', label: 'Download its file' }, { sep: true }, { ctl: 'row-del', label: 'Remove', danger: true }]);
  assert.equal(M.rowMenu(U, { name: 'a', included: false })[0].checked, false);
  const acts = [{ ctl: 'x', title: 'X', danger: true }, { ctl: 'a', title: 'A' }, { ctl: 'y', title: 'Y', danger: true }, { ctl: 'b', title: 'B', box: true }];
  const seen = list => list.map(m=> m.sep ? '|' : m.ctl + (m.checked != null ? ':' + m.checked : '') + (m.danger ? '!' : ''));
  assert.deepEqual(seen(M.rowMenu(U, { name: 'a', included: false }, acts)), ['a', 'b:false', '|', 'x!', 'y!'], 'those that take the trace away last, in their order, after a line');
  assert.deepEqual([seen(M.rowMenu(U, {}, acts.filter(a=> a.danger))), seen(M.rowMenu(U, {}, acts.filter(a=> !a.danger)))], [['x!', 'y!'], ['a', 'b:true']], 'a line only between the two');
  // the keys: ↓ ↑ round, Home End the ends, ← → where it is (none focused: the first), others none
  assert.deepEqual(['ArrowDown', 'ArrowUp', 'Home', 'End', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Tab'].map(k=> [-1, 0, 1, 2].map(at=> M.menuKey(k, at, 3))),
    [[0, 1, 2, 0], [2, 2, 0, 1], [0, 0, 0, 0], [2, 2, 2, 2], [0, 0, 1, 2], [0, 0, 1, 2], [null, null, null, null], [null, null, null, null], [null, null, null, null]]);
  assert.equal(M.LONG_PRESS_MS, 500);
  // its markup: a button an item pressing its control, its icon the control's (the box's: its tick, or its place)
  const html = H.menuHtml(M.rowMenu(U, { name: 'a' }), U), off = H.menuHtml(M.rowMenu(U, { name: 'a', included: false }), U);
  const parts = html.split(/(?=<button|<div)/);
  assert.equal(parts.length, 4);
  assert.ok(parts[0].startsWith('<button type="button" role="menuitemcheckbox" aria-checked="true" data-ctl="file-incl"><span class="rm-ic" aria-hidden="true"><svg ') && parts[0].includes('<polyline') && parts[0].endsWith('</svg></span>Include in the analysis</button>'), 'ticked');
  assert.ok(off.startsWith('<button type="button" role="menuitemcheckbox" aria-checked="false" data-ctl="file-incl"><span class="rm-ic" aria-hidden="true"></span>Include in the analysis</button>'), 'not ticked: its place');
  assert.equal(parts[1], `<button type="button" role="menuitem" data-ctl="dl-file"><span class="rm-ic" aria-hidden="true">${PAGE.DL_SVG(15)}</span>Download its file</button>`);
  assert.equal(parts[2], '<div class="an-menu-sep" role="separator"></div>');
  assert.equal(parts[3], `<button type="button" role="menuitem" class="is-danger" data-ctl="row-del"><span class="rm-ic" aria-hidden="true">${PAGE.X_SVG(15)}</span>Remove</button>`, 'red');
  const classes = new Set([...row.matchAll(/class="([^"]*)"/g)].flatMap(m=> m[1].split(' ')));
  assert.deepEqual([...html.matchAll(/data-ctl="([^"]*)"/g)].map(m=> classes.has(m[1])), [true, true, true], 'each item a control of the row');
  assert.ok(H.menuHtml([{ ctl: 'dl-file', label: 'a <b> & "c"' }], U).includes('</span>a &lt;b&gt; &amp; &quot;c&quot;</button>'), 'its words escaped');
  /* v585: every list's (utils.js wireRowMenu, ctlMenu): the order on its own (menuOrder), the red
     last after a line; an item of a round button (menuitemradio), of a control disabled
     (aria-disabled), with its control's tooltip (escaped) and its own icon (`ic`, the control's
     markup, for a button of a list but the trace list's). */
  assert.deepEqual(seen(M.menuOrder([{ ctl: 'x', danger: true }, { ctl: 'a' }, { ctl: 'b', checked: false }])), ['a', 'b:false', '|', 'x!']);
  assert.deepEqual([M.menuOrder([]), seen(M.menuOrder([{ ctl: 'x', danger: true }]))], [[], ['x!']], 'a line only between the two');
  assert.equal(H.menuHtml([{ ctl: '0', label: 'Pick', checked: true, radio: true }, { ctl: '1', label: 'Get', ic: '<svg class="mine"></svg>' }, { sep: true }, { ctl: '2', label: 'Drop', ic: '<i></i>', danger: true, disabled: true, title: 'Built in: <no>' }], U),
    '<button type="button" role="menuitemradio" aria-checked="true" data-ctl="0"><span class="rm-ic" aria-hidden="true">' + html.split('"><span class="rm-ic" aria-hidden="true">')[1].split('</span>')[0] + '</span>Pick</button>'
    + '<button type="button" role="menuitem" data-ctl="1"><span class="rm-ic" aria-hidden="true"><svg class="mine"></svg></span>Get</button><div class="an-menu-sep" role="separator"></div>'
    + '<button type="button" role="menuitem" aria-disabled="true" title="Built in: &lt;no&gt;" class="is-danger" data-ctl="2"><span class="rm-ic" aria-hidden="true"><i></i></span>Drop</button>');
});

/* =========================================================
   40 CASES, as utils.js's list did them: the markup, each trace's download and the list's,
   every row dragged to every gap, the include-all box. Their digests are those of v563's
   utils.js, run from its source on a page of stubs, the downloads and the drops done
   through its buttons and handles; v579's, its rows' tabindex and aria-haspopup beside them
   (written anew with those alone: the same 40 matched v563's without them).
========================================================= */
function rnd(seed){ let s = seed >>> 0 || 1; return ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
export function caseOf(seed){
  const r = rnd(seed * 7919 + 17), pick = a => a[Math.floor(r()*a.length)], chance = p => r() < p, int = n => Math.floor(r()*n);
  const bytes = () => Uint8Array.from({ length: 1 + int(5) }, () => int(256)), shared = bytes();
  const files = Array.from({ length: 1 + int(5) }, (_, k)=>{
    const f = { name: pick([`f${k}.csv`, 'a<b>.csv', 'same.csv', `s${k}`]), label: pick([`Trace ${k}`, '', 'x <i>&"\'']) };
    if (chance(0.8)) f.color = pick(['#3aa0ff', '#ff7a59', '"><x>', '']);
    if (chance(0.3)) f.included = pick([false, true, 0]);
    if (chance(0.3)) f.src = pick([`src${k}.dat`, '', 'same.csv']);
    const q = r();
    if (q < 0.4) f.rawBytes = chance(0.3) ? shared : bytes();
    else if (q < 0.6) f.rawFiles = Array.from({ length: int(3) }, (_, j)=> pick([{ name: `p${j}.dsc`, bytes: bytes() }, { name: `p${j}.dta`, data: 'txt' }, { name: `p${j}.x`, text: 'T' }, { name: `p${j}.gone` }, { name: 'same.csv', bytes: shared }]));
    else if (q < 0.75) f.raw = pick(['legacy text', '']);
    return f;
  });
  return { files, tip: chance(0.4), parts: chance(0.4), note: chance(0.4), head: chance(0.3) ? pick(['SAMPLE', 'A <&> "b"']) : undefined };
}
// The callbacks a case's list is given (tip, parts, note: what GC and Iodometry give, made up).
export function callbacksOf(c){
  const cb = {};
  if (c.tip) cb.tip = (f, i) => i % 2 ? 'λ = 450 nm <b>' : '';
  if (c.parts) cb.parts = (f, i) => i % 3 === 2 ? null : [{ name: `t${i}.txt` }, ...(i % 2 ? [{ name: `r${i}_TCD.csv`, warn: 'not <b>' }] : [])];
  return { cb, note: c.note ? (f, i) => `<select data-i="${i}"><option>${i}</option></select>` : null };
}
export function runCase(c){
  const { files } = c, n = files.length, { cb, note } = callbacksOf(c), nIn = files.filter(U.isIncluded).length;
  const o = { html: H.listHtml(files, cb, note, c.head, nIn, U), indeterminate: nIn > 0 && nIn < n, includeAll: nIn < n };
  o.dl = files.map(f=>{
    const d = M.downloadOf(U, f);
    if (d.missing) return ['banner', '“' + d.name + '”: its original bytes are not stored in this browser any more: it cannot be downloaded.'];
    if (d.one) return d.one.bytes != null ? ['bytes', d.one.name, d.one.bytes] : ['blob', d.one.name, d.one.text];
    return ['zip', d.zip, d.entries];
  });
  const all = M.zipEntries(U, files);
  o.all = all.length ? ['zip', 'files.zip', all] : ['banner', 'None of these files has its original bytes stored: nothing to download.'];
  o.drags = files.map((_, from)=> Array.from({ length: n + 1 }, (_, g)=> M.gapFor(g, from) == null ? null : [from, M.landing(g, from)]));
  return canon(o);
}
export const CASES = 40;

test('40 cases as v563\'s utils.js gave them (golden digests)', ()=>{
  const got = { cases: Array.from({ length: CASES }, (_, i)=> sha(runCase(caseOf(i + 1)))) };
  if (UPDATE){ fs.writeFileSync(GOLDEN, JSON.stringify(got, null, 1) + '\n'); return; }
  const want = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  const off = got.cases.map((h, i)=> h === want.cases[i] ? null : i).filter(i=> i !== null);
  assert.deepEqual(off, [], 'cases whose digest differs');
  assert.equal(got.cases.length, want.cases.length);
});

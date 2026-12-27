/* GC's Integration cards: their calculations (gc-integ-model.js) and their words and markup
   that need no page (gc-integ-html.js), in Node: no browser (v560). The method as a project
   holds it (windows' edges kept or refused, the engine's own settings) and its key, the
   results' keys with the engine's id (v588), a result as the store keeps it (8 digits, NaN
   through JSON, no parameters), the calibration read back (every value made valid, a file with
   no table none, v588); the raw chromatograms
   and the calibration's tables read once per file; the results taken in (merged, a result
   never taken away, malformed ones and those of another engine or of none dropped) and saved,
   the states a result is written into; an old project (v588: results of no engine's id and of
   another's, a calibration of v544–v548 with no table) integrated again with the windows
   applied, nothing of it taken, and one of this engine's (an undo's, a tab's) nothing;
   what the job integrates; the entries a card shows (pairs, a count that differs, raw
   chromatograms alone and paired, files left out, bytes not stored), their results under
   the method applied, never the windows edited (v578: to v577 the one before it, stale);
   what the job integrates first (the chromatograms in view, then a run's windows), what a
   card has left; the standards' names (the table's Analysis
   column, its number), rows and lines; a gas's concentration by the
   standards' line (%mol and ppm, through zero), by the GC software's scale (k) or none, and
   what Analysis takes of a sample, kept while nothing changes; the suspicious rule against a
   hand calculation (χ²ᵣ, a fit that did not converge, a column that ends early, an area out
   of proportion with the table, in %mol and in the .txt export's ppm); the selectors' names;
   the chromatogram over its residuals (ranges off the panels' shared edge, curves, peaks,
   the points left out, the legend), the run overview (its points, axes and what a point
   says), the point nearest the pointer, the status line in every state, the alerts' facts,
   integration.csv and chromatogram.csv (v592: the chromatogram on show's, drawn or not); the
   calibration window's files told by what they hold and paired (waiting, refused, already
   loaded), a level as typed, the thumbnails, a gas's line and its levels; the card's state
   saved and put back; every name in the markup escaped. Then 60 cases (random rows of every kind, a state of
   every version and malformed, results real and made up, v544's and malformed, then eight
   steps each: a file or a chromatogram chosen or stepped, the overview's gas and y, a
   window's edge typed or reset, the calibration window opened and closed, files dropped in
   it, levels typed and ticked, a row picked, the unit, an intercept, a file removed, results
   loaded, a file left out or unpaired, a state put back, showNext, clear; at each, the status
   line, the alerts, the selectors' names, the chromatogram's and the overview's plot calls,
   notices and legends, Peaks, Windows, the CSVs, the state, sig, what Analysis takes, the
   results saved and, while it is open, the calibration window's files, rows,
   status, fit, lines and what a drop said) and four scenes (an old calibration, of no table,
   with standards added after it; methods changed, refused and reset; rows of every kind chosen,
   left out and unpaired; v578: windows edited, applied as Integrate applies them, a state
   with windows pending put back) as v559's gc-integ.js gave them, a window's edges pending
   until applied from v578 (a window edited, its results the method's applied; with no
   standards, the calibration window its files alone), the results of no engine's id and a
   calibration's files of no table none from v588, run from its source on a
   page of stubs: their digests in tests/golden/integmodel.json (npm run
   test:update writes them anew after a change meant to alter them). utils.js's, modkit.js's,
   modcharts.js's, plot.js's and snav.js's helpers, which need a page to load, are taken
   from their source as they stand there. About two seconds. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { rng } from './fixtures.mjs';
import * as G from '../gc-tcd.js';
import { readTcd } from '../gc-tcd-read.js';
import * as GM from '../gc-model.js';
import * as M from '../gc-integ-model.js';
import * as H from '../gc-integ-html.js';
import * as I from '../gc-inj.js';
import { boxHtml, linesHtml, lineItem } from '../alerts.js';
import { fieldNum } from '../textdata.js';

// The page's dates are local: the tests' time zone, as the browser tests' (helpers.mjs).
process.env.TZ = 'UTC';
const UPDATE = !!process.env.UPDATE_GOLDEN || process.env.npm_lifecycle_event === 'test:update';
const GOLDEN = new URL('./golden/integmodel.json', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');

// A declaration of the page's modules as it stands there: a function to its closing brace,
// a const to the next line at the margin (a closing one taken with it).
function decl(file, name){
  const src = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  let i = src.search(new RegExp(`^(export )?function ${name}\\(`, 'm'));
  if (i >= 0){
    let k = src.indexOf(')', i), d = 0;
    for (k = src.indexOf('{', k); k < src.length; k++){ if (src[k] === '{') d++; else if (src[k] === '}' && !--d) break; }
    return src.slice(i, k + 1).replace(/^export /, '');
  }
  i = src.search(new RegExp(`^(export )?const ${name} = `, 'm'));
  assert.ok(i >= 0, name + ' in ' + file);
  const rest = src.slice(i), m = /\n(?=\S)/.exec(rest);
  let end = m ? m.index : rest.length;
  if (m && /^[}\])]/.test(rest.slice(end + 1))) end = rest.indexOf('\n', end + 1);
  return rest.slice(0, end).replace(/^export /, '');
}
const UN = ['esc', 'fmtNum', 'csvField', 'csvJoin', 'csvLine', 'X_SVG', 'ALERT_ICON', 'alertHtml', 'FILE_ALERT', 'dupItem', 'fileAlertHtml', 'exactKey', '_bytesKey', 'bytesKey'];
const KN = ['isObj', 'num', 'oneOf'], CN = ['PLOT_DL_ICON', 'plotWrap', 'chipRow'];
const settings = { decimal: '.', field: ';' };
const PAGE = new Function('settings', 'linesHtml', [...UN.map(n=> decl(['ALERT_ICON', 'esc'].includes(n) ? 'alerts.js' : 'utils.js', n)), ...KN.map(n=> decl('modkit.js', n)), ...CN.map(n=> decl('modcharts.js', n)),
  decl('snav.js', 'snavHtml'), decl('plot.js', 'niceStep'), decl('plot.js', 'niceRun'), decl('plot.js', 'niceTicks'), decl('cards.js', 'cardInfo')].join('\n')
  + `\nreturn { ${[...UN, ...KN, ...CN, 'snavHtml', 'niceTicks', 'cardInfo'].join(', ')} };`)(settings, linesHtml);
const ids = new WeakMap();
let nid = 0;
const objId = o => o == null || typeof o !== 'object' ? String(o) : ids.get(o) || (ids.set(o, ++nid), nid);
const U = { isObj: PAGE.isObj, oneOf: PAGE.oneOf, num: PAGE.num, esc: PAGE.esc, exactKey: PAGE.exactKey, bytesKey: PAGE.bytesKey, objId, fmtNum: PAGE.fmtNum, csvLine: PAGE.csvLine, niceTicks: PAGE.niceTicks };
const HU = { esc: PAGE.esc, alertHtml: PAGE.alertHtml, fileAlertHtml: PAGE.fileAlertHtml, X_SVG: PAGE.X_SVG, snavHtml: PAGE.snavHtml, plotWrap: PAGE.plotWrap, chipRow: PAGE.chipRow, PLOT_DL_ICON: PAGE.PLOT_DL_ICON };
const GASES = GM.GASES.map(g=> ({ key: g.key, label: g.label, txt: GM.gasTxt(g), csv: g.csv, color: g.bar }));
export const canon = v => JSON.stringify(v, function(k, x){ const o = this[k];
  if (o instanceof Date) return 'D' + o.getTime();
  if (o instanceof Uint8Array) return PAGE.bytesKey(o);
  if (typeof o === 'number') return Object.is(o, -0) ? '#-0' : '#' + o;
  if (typeof o === 'function') return 'fn';
  return x; });
const near = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol*Math.max(1, Math.abs(b)), `${what}: ${a} against ${b}`);

/* ---- The files (made up): raw chromatograms from the engine's own peak model ---- */
function normal(seed){
  let s = seed >>> 0;
  const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
  return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
}
const shape = (A, mu)=> ({ A, mu, sigma: 0.4, W: 1.6, u: 0.5, q0: 0.4, tau1: 0.5, tau2: 3.5, w2: 0.07 });
const TT = Array.from({ length: 451 }, (_, i)=> (1250 + i)/5);
function chromatogram(h2, o2, seed, o = {}){
  const z = normal(seed), P = [G.peakShape(TT, shape(h2, 287.0)), G.peakShape(TT, shape(o2, 302.0)), G.peakShape(TT, shape(300, 310.1))];
  return TT.map((t, i)=>{
    if (o.end && t > o.end) return NaN;
    let v = -5000 + 0.8*(t - 297) + G.step(t, -12, 305.6, 0.8) + P[0][i] + P[1][i] + P[2][i] + z();
    if (o.spike && Math.abs(t - o.spike) < 0.01) v += 400;
    if (o.glitch && t >= o.glitch && t <= o.glitch + 1.2) v += 60*Math.sin(5*t);
    return v;
  });
}
const S_H2 = 40000, S_O2 = 12000;
const truth = (n, a, b)=> Array.from({ length: n }, (_, k)=> [a + 0.01*k, b + 0.002*k]);
const areas = rows => rows.map(([h, o])=> [h*S_H2, o*S_O2]);
const tableRows = (sw, rows)=> rows.map(([h, o])=> [+(h*sw).toFixed(6), +(o*sw).toFixed(6)]);
const bytes = s => new Uint8Array(Buffer.from(s));
function tcdBytes(name, cols, opts = []){
  const ys = cols.map(([h2, o2], k)=> chromatogram(h2, o2, 101 + 7*k + name.length, opts[k] || {}));
  const n = v => Number.isFinite(v) ? String(+v.toFixed(5)).replace('.', ',') : '';
  return bytes(TT.map((t, i)=> [n(t), ...ys.map(y=> n(y[i]))].join(';') + ';').join('\r\n') + '\r\n');
}
const when = (k, day)=>{ const m = 10*60 + 20*k; return `11/${day}/2026 ${Math.floor(m/60)}:${String(m % 60).padStart(2, '0')}:00`; };
const tableText = (rows, day = 13)=> 'Injection Date,H2 (A) [%Mol],O2 (A) [%Mol]\n' + rows.map(([h2, o2], k)=> `${when(k, day)},${h2},${o2}\n`).join('');
function altText(rows){
  const TB = '\t', head = [['No. ', 'Inject Time ', 'Area', 'Area', 'Area ', 'Amount', 'Amount ', 'Amount '].join(TB),
    TB + ['', '', 'pA*min', 'pA*min', 'pA*min', '', '', ''].join(TB), TB + ['', '', ...Array(6).fill('PDD_Ch_1')].join(TB),
    TB + ['', '', 'Hydrogen', 'Nitrogen', 'Oxygen', 'Hydrogen', 'Nitrogen', 'Oxygen'].join(TB)];
  const lines = rows.map(([h2, o2], k)=> [String(k + 1), `13/Nov/2026 ${when(k, 13).slice(11, 16)}`, '1', '1', '1', String(+(h2*1e4).toFixed(4)), '300', String(+(o2*1e4).toFixed(4))].join(TB));
  return [...head, ...lines].join('\r\n') + '\r\n';
}
const STD = [[0.05, 0], [0.1, 0], [0.2, 0], [0, 0.02], [0, 0.05], [0, 0.1]];
const calTable = names =>{
  const head = '"Analysis";"Injection date";"CH4 (A) [%Mol]";"H2 (B) [%Mol]";"O2 (B) [%Mol]";"N2 (B) [%Mol]";"Total (%)";';
  const rows = names.map((nm, k)=>{ const m = 10*60 + 33*k, h = Math.floor(m/60); return `"${nm}";10/29/2026 ${h % 12 || 12}:${String(m % 60).padStart(2, '0')}:36 ${h < 12 ? 'AM' : 'PM'};0.00000;${(7 + k).toFixed(5)};${(3 + k).toFixed(5)};57.87601;157.68375;`; });
  return new Uint8Array(Buffer.from('﻿' + [head, ...rows].join('\r\n') + '\r\n', 'utf16le'));
};
const RUN = truth(12, 0.05, 0.03), MINI = truth(3, 0.07, 0.04), ALT = truth(5, 0.06, 0.035);
const TEXT = { 'run.csv': tableText(tableRows(1.1, RUN)), 'mini.csv': tableText(tableRows(1, MINI), 15),
  'alt.txt': altText(tableRows(1, ALT)), 'solo.csv': tableText(tableRows(1, MINI), 16) };
export const BYTES = {
  'run_TCD.csv': tcdBytes('run_TCD.csv', areas(RUN)), 'short_TCD.csv': tcdBytes('short_TCD.csv', areas(RUN.slice(0, 11))),
  'mini_TCD.csv': tcdBytes('mini_TCD.csv', areas(MINI), [{}, { spike: 287.4 }, { glitch: 296 }]), 'alt_TCD.csv': tcdBytes('alt_TCD.csv', areas(ALT)),
  'lone_TCD.csv': tcdBytes('lone_TCD.csv', areas(truth(3, 0.2, 0.1))), 'twinA_TCD.csv': tcdBytes('twinA_TCD.csv', areas(truth(2, 0.1, 0.05))),
  'twinB_TCD.csv': tcdBytes('twinB_TCD.csv', areas(truth(2, 0.12, 0.06))), 'end_TCD.csv': tcdBytes('end_TCD.csv', areas(truth(2, 0.1, 0.05)), [{}, { end: 300.2 }]),
  'broken_TCD.csv': bytes('1;2;\r\n1;3;\r\n0;4;\r\n'),
  'standards.csv': calTable(['cal_H2_0.05%_001', 'cal_H2_0.1%_001', 'cal_H2_0.2%_001 <b>&', 'cal_O2_0.02%_001', '', 'cal_O2_0.1%_001 and a long remark']),
  'standards_TCD.csv': tcdBytes('standards_TCD.csv', STD.map(([h, o])=> [h*S_H2, o*S_O2])),
  'stds2.csv': calTable(['a', 'b', 'c', 'd', 'e']), 'stds2_TCD.csv': tcdBytes('stds2_TCD.csv', STD.map(([h, o])=> [h*S_H2*1.02, o*S_O2*0.97])),
  'old (1)_TCD.csv': tcdBytes('old (1)_TCD.csv', STD.slice(0, 4).map(([h, o])=> [h*S_H2, o*S_O2])), 'old.csv': calTable(['o1', 'o2 "q"', 'o3', 'o4']), 'old (2).csv': calTable(['p1', 'p2', 'p3']),
  'notext.csv': new Uint8Array([0xff, 0xfe, 0x00, 0xd8, 0x00, 0x00, 0x41]), 'nothing.csv': bytes('hello\nworld\n'),
};
for (const [k, t] of Object.entries(TEXT)) BYTES[k] = bytes(t);
const label = name => name.replace(/\.[^.]+$/, '');
const tableRec = name => ({ name, label: label(name), color: '#3aa0ff', ...GM.readGc(TEXT[name]) });
const tcdRec = name =>{ const d = readTcd(new TextDecoder().decode(BYTES[name])); return { name, label: label(name), color: '#ff7a59', rawBytes: BYTES[name], tcd: { n: d.error ? 0 : d.cols.length } }; };
// The rows of a file list (each made afresh): pairs, raw chromatograms alone, a table alone, bytes not stored
// (v621: a list holds no raw chromatograms paired with raw ones; to v620 a project's, the sixth row;
// v622 no pair of two counts either: to v621 a project's, the second row, short.csv with them).
export const ROWS = [
  ()=> ({ ...tableRec('run.csv'), mate: tcdRec('run_TCD.csv') }),
  ()=> tcdRec('short_TCD.csv'),
  ()=> ({ ...tableRec('mini.csv'), mate: tcdRec('mini_TCD.csv') }),
  ()=> ({ ...tableRec('alt.txt'), mate: tcdRec('alt_TCD.csv') }),
  ()=> tcdRec('lone_TCD.csv'),
  ()=> tcdRec('twinA_TCD.csv'),
  ()=> tcdRec('end_TCD.csv'),
  ()=> tcdRec('broken_TCD.csv'),
  ()=> tableRec('solo.csv'),
  ()=> ({ name: 'gone_TCD.csv', label: 'gone <i>', color: '#888', rawBytes: null, tcd: { n: 3 } }),
];

/* ---- Results: the engine's for mini_TCD.csv (its three chromatograms, the default method:
   a clean one, a spike, a glitch zone; as the job keeps them, with their file's noise fits,
   none in 90 s, and decided, v623), made up for the others (their areas, sd, apex, χ²ᵣ
   and windows' marks, some not integrated, some the engine could not fit) ---- */
const DEF = M.setupIn(U, null), ALT_M = M.setupIn(U, { windows: [{ key: 'H2O2', from: 270, to: 326 }] });
// (their engine's methods: Standard's, every file's here, v631)
const DEF_E = M.engineOf(DEF, 0), ALT_E = M.engineOf(ALT_M, 0);
const MINI_RES = (()=>{
  const d = readTcd(new TextDecoder().decode(BYTES['mini_TCD.csv'])), plan = G.noisePlan(d.t, d.cols, DEF_E);
  return d.cols.reduce((res, y, c)=> M.resultsWith(res, c, M.resultIn(U, G.integrateChromatogram(d.t, y, DEF_E, plan[c]))), [null, null, null]);
})();
function madeUp(R, rows, o = {}){
  return rows.map(([A, B], k)=>{
    if (o.err && k === o.err) return { error: 'the integration failed <x>', gases: {}, windows: [] };
    const chi = R.u() < 0.12 ? 6.25 + R.u() : 1 + 2*R.u(), w = { key: 'H2O2', chi2r: chi, ok: R.u() > 0.08, restarted: R.u() < 0.3, ...(o.end === k ? { beyondData: true } : {}) };
    const g = (A0, t)=> ({ area: A0*(1 + 0.02*R.n()), sd: 3 + R.u(), tApex: t + 0.05*R.n(), chi2r: chi, window: 'H2O2' });
    return { gases: { h2: g(A, 287.3), o2: g(B, 302.3) }, windows: [w] };
  });
}
function resultsFor(R, whole = false){
  // (a calibration's files under their standards' key, v624)
  const out = {}, key = (name, m = DEF)=> M.keyOf(U, { rawBytes: BYTES[name], name }, M.engineOf(m, 0), /^(standards|stds2|old \(1\))_TCD/.test(name));
  out[key('mini_TCD.csv')] = MINI_RES.map(r=> R.u() < 0.1 ? null : r);
  out[key('run_TCD.csv')] = madeUp(R, areas(RUN).map(([a, b], k)=> k === 4 ? [a*1.4, b] : [a, b]), { err: R.u() < 0.3 ? 7 : -1 });
  if (whole || R.u() < 0.5) out[key('run_TCD.csv', ALT_M)] = madeUp(R, areas(RUN));
  out[key('short_TCD.csv')] = madeUp(R, areas(RUN.slice(0, 11)));
  out[key('alt_TCD.csv')] = madeUp(R, areas(ALT).map(([a, b], k)=> k === 2 ? [a, b*0.5] : [a, b]));
  out[key('lone_TCD.csv')] = madeUp(R, areas(truth(3, 0.2, 0.1)));
  out[key('twinA_TCD.csv')] = madeUp(R, areas(truth(2, 0.1, 0.05)));
  out[key('end_TCD.csv')] = madeUp(R, areas(truth(2, 0.1, 0.05)), { end: 1 });
  out[key('standards_TCD.csv')] = madeUp(R, STD.map(([h, o])=> [h*S_H2 - 30, o*S_O2 - 500*S_O2/1e4]));
  out[key('stds2_TCD.csv')] = madeUp(R, STD.map(([h, o])=> [h*S_H2*1.02, o*S_O2*0.97]));
  out[key('old (1)_TCD.csv')] = madeUp(R, STD.slice(0, 4).map(([h, o])=> [h*S_H2, o*S_O2]));
  if (!whole) for (const k of Object.keys(out)) if (R.u() < 0.15) delete out[k];
  return out;
}

/* ---- An instance and a card as gc-integ.js makes them (S, C), with no page ---- */
function instance(all, cards){
  const apis = new Map();
  const S = { ctx: { all, cards: ()=> cards, inst: id => apis.get(id), isTcd: GM.isTcd, readTable: t => GM.readGc(t, true), gases: GASES },
    ...M.gasTable(U, GASES), read: new WeakMap(), tabs: new WeakMap(), store: new Map(), job: null, failed: '', dead: false };
  const card = (a, view = ()=> [])=>{
    const C = { a, method: M.setupIn(U, null), edit: M.setupIn(U, null), run: null, stopped: false, halted: false, cal: M.calIn(U, null), ovGas: 'h2', ovY: 'conc', selName: null, selK: 0, valuesKept: new Map(), calSel: 0, drawn: null, calDrawn: null, calMeth: 0 };
    apis.set(a.id, { tcdRecs: ()=> M.tcdRecs(S, C), isStd: r => M.isStd(C, r), method: ()=> C.method, runMethod: ()=> C.run ? C.run.m : null, inView: view, halted: ()=> C.halted });
    return C;
  };
  return { S, card };
}

test('the method, its key and the results\' with the engine\'s id (v588); a result as the store keeps it; the calibration read back', ()=>{
  const m = M.setupIn(U, { windows: [{ key: 'H2O2', from: 270.4, to: 330 }, { key: 'X', from: 1, to: 2 }], trapezoid: 1 });
  assert.deepEqual([m.windows.length, m.windows[0].from, m.windows[0].to, 'trapezoid' in m], [1, 270.4, 330, false]);
  for (const bad of [null, 'x', { windows: 'x' }, { windows: [{ key: 'H2O2', from: 330, to: 270 }] }, { windows: [{ key: 'H2O2', from: '1', to: 300 }] }, { windows: [null, { key: 'H2O2', from: NaN, to: 300 }] }])
    assert.equal(M.setupKey(U, M.setupIn(U, bad)), M.setupKey(U, DEF), JSON.stringify(bad));
  assert.notEqual(M.methodKey(U, ALT_E), M.methodKey(U, DEF_E));
  assert.ok(M.isDefault(DEF) && !M.isDefault(ALT_M));
  /* v631: the engine's method of Standard, N₂ declared with argon real, by default: v630's own to
     the byte (DEFAULT_METHOD's JSON, the user's standard injection), so that no result's key
     changes; a method saved (setupOut) is v630's as well, and read back the same. */
  assert.equal(JSON.stringify(DEF_E), JSON.stringify(G.DEFAULT_METHOD));
  assert.equal(JSON.stringify(M.setupOut(DEF)), JSON.stringify(G.DEFAULT_METHOD));
  assert.equal(M.setupKey(U, M.setupIn(U, M.setupOut(ALT_M))), M.setupKey(U, ALT_M));
  /* v627: the GC method's injection, kept where each number is within its rule (the loop and the
     column above 0, the split and the purge at least 0), else none (the purge 0: a v627 project
     saved with them empty keeps them so); in the key; Windows' Default the windows alone, the
     injection kept. v628: by default the user's standard GC method's (0.25 mL, 14 mL/min, split
     1:1, purge 0), τ₁'s prior at V/F 15/28 s: a new card's, and an older project's (none saved) */
  const STD = { loop: 0.25, column: 14, split: 1, purge: 0 }, inj = s => s.methods[0].injection, vf = s => I.vfOf(s.methods[0]);
  for (const old of [null, {}, { windows: ALT_M.windows }, { windows: ALT_M.windows, injection: 'x' }])
    assert.deepEqual([inj(M.setupIn(U, old)), vf(M.setupIn(U, old))], [STD, 15/28], JSON.stringify(old));
  const mi = M.setupIn(U, { windows: ALT_M.windows, injection: { loop: 0.25, column: 14, split: 1, purge: 2 } });
  assert.deepEqual([inj(mi), vf(mi)], [{ loop: 0.25, column: 14, split: 1, purge: 2 }, 0.5]);
  assert.deepEqual(inj(M.setupIn(U, { injection: { loop: 0, column: -1, split: '1', purge: null } })), { loop: null, column: null, split: null, purge: 0 });
  assert.deepEqual(inj(M.setupIn(U, { injection: { split: 0, purge: 0 } })), { loop: null, column: null, split: 0, purge: 0 }, 'splitless');
  assert.deepEqual(inj(M.setupIn(U, { windows: ALT_M.windows }, mi)), inj(mi), 'an edit without one: its base\'s');
  assert.notEqual(M.methodKey(U, M.engineOf(mi, 0)), M.methodKey(U, ALT_E));
  assert.deepEqual([M.defaultWindows(mi).windows, inj(M.defaultWindows(mi)), M.isDefault(M.defaultWindows(mi)), M.isDefault(mi), vf(DEF)], [DEF.windows, inj(mi), true, false, 15/28]);
  assert.notEqual(M.clone(DEF), DEF); assert.ok(Object.isFrozen(G.DEFAULT_METHOD) && !Object.isFrozen(M.clone(DEF)));
  // a result's key: its file's bytes, the engine's id, the method (v588: to v587 no engine's)
  assert.equal(M.keyOf(U, { rawBytes: BYTES['run_TCD.csv'] }, DEF_E), `${PAGE.bytesKey(BYTES['run_TCD.csv'])}|${G.ENGINE_ID}|${M.methodKey(U, DEF_E)}`);
  // a result kept: 8 digits, NaN as JSON's null and back, no parameters, typed arrays plain
  const r = M.compact(U, { gases: { h2: { area: 1.234567891234, sd: NaN, params: [1, 2] } }, windows: [{ p: new Float64Array([1/3, 2]), chi2r: -0 }] });
  assert.deepEqual([r.gases.h2.area, Number.isNaN(r.gases.h2.sd), 'params' in r.gases.h2, r.windows[0].p], [1.2345679, true, false, [0.33333333, 2]]);
  assert.equal(M.compact(U, null), null);
  assert.deepEqual(M.deNull(U, [null, { a: null, b: [1, null] }]).map(x=> canon(x)), ['"#NaN"', '{"a":"#NaN","b":["#1","#NaN"]}']);
  /* the calibration: every value made valid; a file of no bytes, or a table of none, none; a file
     with no table (v618) alone, waiting for its table, its levels kept (v588–v617 none; to v587
     kept with no table, as v544–v548 saved them, its standards named by column); the mark its
     window's × left (`seen`) none */
  const c = M.calIn(U, { unit: 'ppm', zero: { h2: 1, o2: true }, files: [null, { name: '', rawBytes: BYTES['lone_TCD.csv'], levels: [{ h2: 0.1, o2: 'x', on: 0 }, 5, { o2: Infinity, on: false }], table: { name: 7, rawBytes: BYTES['mini.csv'] }, seen: ['opened'] }, { rawBytes: [1] },
    { name: 'n', rawBytes: BYTES['run.csv'], levels: 'x', table: { rawBytes: 'no' } }, { name: 'old (1)_TCD.csv', rawBytes: BYTES['old (1)_TCD.csv'], levels: [{ h2: 0.05 }, { h2: 0.1 }] }] });
  assert.equal(canon(c), canon({ unit: 'ppm', zero: { h2: false, o2: true }, files: [
    { name: 'calibration.csv', rawBytes: BYTES['lone_TCD.csv'], levels: [{ h2: 0.1, o2: null, on: true }, { h2: null, o2: null, on: true }, { h2: null, o2: null, on: false }], table: { name: 'calibration table.csv', rawBytes: BYTES['mini.csv'] } },
    { name: 'old (1)_TCD.csv', rawBytes: BYTES['old (1)_TCD.csv'], levels: [{ h2: 0.05, o2: null, on: true }, { h2: 0.1, o2: null, on: true }] }] }));
  assert.deepEqual(M.calIn(U, 'x'), { unit: '%mol', zero: { h2: false, o2: false }, files: [] });
  // (those it leaves out, their data not in the project, named as its window names them: said as
  // the project opens, v591; to v590 left out with no word)
  const lostOf = { files: [null, { name: 'a_TCD.csv', rawBytes: BYTES['lone_TCD.csv'], table: { name: 'a.csv', rawBytes: BYTES['run.csv'] } }, { rawBytes: [1] },
    { name: 'n', rawBytes: BYTES['run.csv'], table: { name: 'n.csv', rawBytes: 'no' } }, { name: 'old (1)_TCD.csv', rawBytes: BYTES['old (1)_TCD.csv'] }] };
  assert.deepEqual([M.calLost(U, lostOf), M.calLost(U, 'x'), M.calLost(U, { files: 5 })], [['calibration.csv', 'n.csv + n'], [], []], 'a file with no table kept (v618)');
  // (an item a file, v643: grouped by the calibration's issue; to v638 one line a card)
  assert.deepEqual([H.calLostLines(HU, 'Integration <1>', ['old.csv']), H.calLostLines(HU, 'I', ['a', 'b']).map(x=> [x.item, x.issue]), H.calLostLines(HU, 'I', [])],
    [[{ line: 'Calibration of Integration &lt;1&gt;, old.csv: its data are not in the project, so it could not be computed again: calibrate again.',
      issue: 'Calibration of Integration &lt;1&gt;: its data are not in the project, so it could not be computed again: calibrate again', item: 'old.csv' }],
    ['a', 'b'].map(n=> [n, 'Calibration of I: its data are not in the project, so it could not be computed again: calibrate again']), []]);
  const cc = M.calCopy(c); cc.files[0].levels[0].h2 = 9; cc.zero.h2 = true;
  assert.deepEqual([c.files[0].levels[0].h2, c.zero.h2, cc.files[0].rawBytes === c.files[0].rawBytes], [0.1, false, true]);
  // the card's state saved and put back
  const { S, card } = instance([], []), C = card({ id: 1 });
  const ALT_S = M.setupOut(ALT_M), DEF_S = M.setupOut(DEF);
  M.restoreCard(U, S, C, { method: ALT_S, cal: c, ovGas: ['co2', 'o2', 'h2'], ovY: 'area' });
  assert.deepEqual([C.method.windows[0].from, C.ovGas, C.ovY], [270, 'h2', 'area'], 'a list of more than one: its first gas in the module\'s order');
  M.restoreCard(U, S, C, { method: ALT_S, cal: c, ovGas: ['co2', 'o2'], ovY: 'area' });
  assert.equal(canon(M.snapshotOf(U, C)), canon({ method: ALT_S, cal: M.calCopy(C.cal), ovGas: ['o2'], ovY: 'area' }));
  /* v578: the windows as edited, pending until Integrate: `edit` beside the method applied, in
     the state only where they differ; a window an edit lacks (or one refused) the method's; no
     edit (a state of before, or none pending), the method's; a stop said let go. */
  assert.ok(!M.isPending(U, C) && C.edit !== C.method, 'the same windows, its own copy');
  /* v581: windows edited on a card with no result of the windows applied (none of its files
     and standards integrated: here its calibration's) applied as they are, nothing to keep; with
     one, pending as v578 made them. */
  assert.equal(M.takeEdit(U, S, C, DEF), true);
  assert.deepEqual([M.isPending(U, C), M.isDefault(C.method), C.method !== C.edit], [false, true, true], 'applied, each its own copy');
  C.method = M.clone(ALT_M); C.edit = M.clone(ALT_M);
  S.store.set(M.keyOf(U, C.cal.files[0], ALT_E, true), [null, null]);
  assert.equal(M.takeEdit(U, S, C, ALT_M), true, 'no chromatogram integrated: none yet');
  C.method = M.clone(ALT_M); C.edit = M.clone(ALT_M);
  S.store.set(M.keyOf(U, C.cal.files[0], ALT_E, true), [null, { gases: {}, windows: [] }]);
  assert.equal(M.takeEdit(U, S, C, { ...M.clone(DEF), extra: 1 }), false);
  assert.deepEqual([M.isPending(U, C), M.setupKey(U, C.edit) === M.setupKey(U, DEF), 'extra' in C.edit, C.method.windows[0].from], [true, true, false, 270]);
  assert.equal(canon(M.snapshotOf(U, C)), canon({ method: ALT_S, edit: DEF_S, cal: M.calCopy(C.cal), ovGas: ['o2'], ovY: 'area' }));
  /* v631: an edit that changes no file's key applied at once (a method of the user's added, with no
     file; here the card's standards on Standard) */
  C.edit = M.clone(C.method);
  assert.equal(M.takeEdit(U, S, C, I.withMethod(C.method)), true);
  assert.deepEqual([M.isPending(U, C), C.method.methods.map(x=> x.name)], [false, ['Standard', 'Method 2']]);
  assert.equal(M.takeEdit(U, S, C, I.assigned(C.method, [], [C.cal.files[0].name], 1)), true, 'its standard on a method of the same injection: the same key');
  assert.equal(M.takeEdit(U, S, C, I.withValue(C.method, 1, 'split', 2)), false, 'that method\'s split changed: its standard to integrate again');
  assert.deepEqual([M.isPending(U, C), C.method.methods[1].injection.split, C.edit.methods[1].injection.split], [true, 1, 2]);
  C.method = M.clone(ALT_M); C.edit = M.clone(ALT_M);
  C.stopped = true;
  M.restoreCard(U, S, C, { method: DEF_S, edit: { windows: [{ key: 'H2O2', from: 270 }] } });
  assert.deepEqual([M.isPending(U, C), C.edit.windows[0].from, C.stopped], [false, 268, false], 'a window refused: the method\'s');
  M.restoreCard(U, S, C, { method: ALT_S, edit: { windows: [{ key: 'H2O2', from: 268, to: 331 }] } });
  assert.deepEqual([M.isPending(U, C), C.method.windows[0].from, C.edit.windows[0].to], [true, 270, 331]);
  M.restoreCard(U, S, C, { method: ALT_S, edit: 'junk' }); assert.equal(M.isPending(U, C), false);
  M.restoreCard(U, S, C, 'junk'); assert.deepEqual([M.isPending(U, C), M.isDefault(C.method), C.ovGas, C.ovY], [false, true, 'h2', 'conc']);
  /* v628: a project saved with no injection (to v626) put back with the default's, its windows
     edited too, τ₁'s prior at V/F 15/28 s; one of v627 saved with them empty keeps them so, no
     prior */
  M.restoreCard(U, S, C, { method: { windows: ALT_M.windows }, edit: { windows: DEF.windows } });
  assert.deepEqual([inj(C.method), inj(C.edit), vf(C.method), M.isPending(U, C), C.method.windows[0].from], [STD, STD, 15/28, true, 270]);
  M.restoreCard(U, S, C, { method: { ...ALT_S, injection: { loop: null, column: null, split: null, purge: 0 } } });
  assert.deepEqual([inj(C.method), vf(C.method), M.isPending(U, C)], [{ loop: null, column: null, split: null, purge: 0 }, null, false]);
  assert.deepEqual(M.setupIn(U, { windows: [{ key: 'H2O2', from: 'x', to: 9 }] }, ALT_M).windows[0].from, 270, 'a base\'s edges where its own are none');
  /* v621 (the user's decision): a calibration put back takes its pairs by the rule (calUnpaired):
     each file told by what it holds, one that cannot be one (two counts, two of a kind, by name or
     by hand) unpaired, its files waiting in its place (raw chromatograms with their levels, a
     table with none; the hand's mark off, a row left out both out), said as a drop says it; one
     that can be, by hand too, as it is. To v620 opened as saved. */
  const pair = (tcd, table, x = {})=> ({ name: tcd, rawBytes: BYTES[tcd], levels: [], table: { name: table, rawBytes: BYTES[table] }, ...x });
  const good = pair('standards_TCD.csv', 'standards.csv', { hand: true });
  M.restoreCard(U, S, C, { cal: { files: [pair('lone_TCD.csv', 'run.csv', { levels: [{ h2: 0.2 }], label: 'L', included: false }), pair('twinA_TCD.csv', 'twinB_TCD.csv', { hand: true }), good, pair('stds2.csv', 'old.csv', { levels: [{ h2: 1 }] })] } });
  assert.equal(canon(C.cal.files), canon([{ name: 'run.csv', rawBytes: BYTES['run.csv'], label: 'L', included: false }, { name: 'lone_TCD.csv', rawBytes: BYTES['lone_TCD.csv'], included: false, levels: [{ h2: 0.2, o2: null, on: true }] },
    { name: 'twinB_TCD.csv', rawBytes: BYTES['twinB_TCD.csv'], levels: [] }, { name: 'twinA_TCD.csv', rawBytes: BYTES['twinA_TCD.csv'], levels: [] }, good,
    { name: 'old.csv', rawBytes: BYTES['old.csv'] }, { name: 'stds2.csv', rawBytes: BYTES['stds2.csv'] }]));
  assert.deepEqual(C.calApart.map(x=> x.line), ['run.csv + lone_TCD.csv: 12 injections in the table, 3 chromatograms: not paired; they must be as many.',
    'twinB_TCD.csv + twinA_TCD.csv: two raw-chromatogram files: not paired; a GC table pairs with raw chromatograms.', 'old.csv + stds2.csv: two GC tables: not paired; a GC table pairs with raw chromatograms.']);
  assert.deepEqual(H.calApartLine(HU, 'I <1>', { line: 'a + b: c.', issue: 'c', item: 'a + b', of: 'pairs' }), { line: 'Calibration of I &lt;1&gt;, a + b: c.', issue: 'Calibration of I &lt;1&gt;: c', item: 'a + b', of: 'pairs' });
  M.restoreCard(U, S, C, { cal: { files: [good] } });
  assert.deepEqual([canon(C.cal.files), C.calApart], [canon([good]), []], 'none: as it is, nothing said');
});

test('the results taken in, saved and written into the states that hold their file; what the job integrates', ()=>{
  const all = [ROWS[0](), ROWS[4](), ROWS[7]()], cards = [{ id: 1, type: 'integ' }, { id: 2, type: 'rate' }];
  const { S, card } = instance(all, cards), C = card(cards[0]);
  const kRun = M.keyOf(U, all[0].mate, DEF_E), kLone = M.keyOf(U, all[1], DEF_E);
  assert.equal(M.fileKey(U, { name: 'x' }), 'name:x');
  /* malformed results dropped, JSON's null a NaN, a key of no engine's id none (v588); a result
     held never taken away; a longer array replaces one with none */
  const kEnd = M.keyOf(U, { rawBytes: BYTES['end_TCD.csv'] }, DEF_E);
  M.loadResults(U, S.store, { [kRun]: [null, { gases: {}, windows: [] }, { gases: 1, windows: [] }, 5], [kLone]: 'x', [kEnd]: [{ gases: { h2: { area: null } }, windows: [] }], a: [{ gases: {}, windows: [] }] });
  assert.equal(canon(S.store.get(kRun)), canon([null, { gases: {}, windows: [] }, null, null]));
  assert.deepEqual([Number.isNaN(S.store.get(kEnd)[0].gases.h2.area), S.store.has('a')], [true, false]);
  M.loadResults(U, S.store, { [kRun]: [{ gases: {}, windows: [1] }, { gases: { h2: {} }, windows: [] }, null, null] });
  assert.equal(canon(S.store.get(kRun)), canon([{ gases: {}, windows: [1] }, { gases: {}, windows: [] }, null, null]));
  M.loadResults(U, S.store, { [kRun]: [null, null] });
  assert.equal(S.store.get(kRun).length, 4);
  M.loadResults(U, S.store, 'x');
  // saved: only the keys a card uses, with a result
  assert.deepEqual(Object.keys(M.savedResults(U, S)), [kRun]);
  // what is wanted: each file's chromatograms not integrated (the broken file none)
  const w = M.wanted(U, S);
  assert.deepEqual(w.map(g=> [g.key === kRun, g.key === kLone, g.miss]), [[true, false, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]], [false, true, [0, 1, 2]]]);
  assert.equal(M.missing(w), 13);
  assert.deepEqual(M.workOf(S, w[0]).map(Boolean), Array(12).fill(false), 'held, but not one a chromatogram: none');
  S.store.set(kRun, [{ gases: {}, windows: [] }, ...Array(11).fill(null)]);
  const wk = M.workOf(S, w[0]);
  assert.deepEqual([wk.map(Boolean).join(), wk === S.store.get(kRun)], [[true, ...Array(11).fill(false)].join(), false]);
  assert.deepEqual(M.workOf(S, w[1]), [null, null, null]);
  assert.deepEqual(M.resultIn(U, { error: 'no' }), { error: 'no', gases: {}, windows: [] });
  assert.deepEqual(M.resultIn(U, null), { error: 'the integration failed', gases: {}, windows: [] });
  // the job's own results over the store's, while it runs (v578: its files' each)
  S.job = { works: new Map([[kLone, [1]]]) };
  assert.deepEqual([M.resultsAt(S, kLone), M.resultsAt(S, kRun) === S.store.get(kRun), M.status(S).job === S.job, 'soon' in M.status(S)], [[1], true, true, false]);
  S.job = null;
  // the states written into: those holding the file (a row, a pair's mate, a card's calibration)
  const fk = kRun.slice(0, kRun.indexOf('|'));
  const states = [{ files: [all[0]] }, { files: [{ ...all[0].mate }] }, { files: [{ name: 'x' }], cards: [{ cal: { files: [{ rawBytes: BYTES['run_TCD.csv'] }] } }] }, { files: [all[1]] }, 'x', { files: 3, cards: [null, { cal: 5 }] }];
  assert.deepEqual(states.map(s=> M.holds(U, s, fk)), [true, true, true, false, false, false]);
  assert.deepEqual(M.withResult(U, { files: [all[0]], integ: { a: 1 } }, fk, kRun, [2]).integ, { a: 1, [kRun]: [2] });
  assert.equal(M.withResult(U, states[3], fk, kRun, [2]), states[3]);
  // the card's raw chromatograms with its calibration's
  C.cal = M.calIn(U, { files: [{ name: 's', rawBytes: BYTES['standards_TCD.csv'], table: { name: 'standards.csv', rawBytes: BYTES['standards.csv'] } }] });
  assert.deepEqual(M.tcdRecs(S, C).map(r=> r.name), ['run_TCD.csv', 'lone_TCD.csv', 'broken_TCD.csv', 's']);
  /* v578: the chromatograms in view first (the standard on show, then the card's), each its
     chromatogram on show first, then the rest in list order; a run's windows after the
     method's, every file of the card, a Stop holding the method's alone; what a card has left
     under a method (the store's, a file used twice once). */
  const view = [], two = instance(all, cards), C2 = two.card(cards[0], ()=> view), S2 = two.S;
  C2.cal = C.cal;
  const kStd = M.keyOf(U, C2.cal.files[0], DEF_E, true), ks = [kRun, kLone, kStd], alt = r => M.keyOf(U, r, ALT_E, M.isStd(C2, r)), recs = [all[0].mate, all[1], C2.cal.files[0]];
  const W2 = ()=> M.wanted(U, S2).map(g=> [ks.indexOf(g.key) >= 0 ? ks.indexOf(g.key) : 'alt' + recs.findIndex(r=> alt(r) === g.key), g.miss.join()]);
  const all12 = '0,1,2,3,4,5,6,7,8,9,10,11';
  assert.deepEqual(W2(), [[0, all12], [1, '0,1,2'], [2, '0,1,2,3,4,5']]);
  view.push({ rec: C2.cal.files[0], k: 4 }, { rec: all[1], k: 2 }, { rec: all[1], k: 2 });
  assert.deepEqual(W2(), [[2, '4,0,1,2,3,5'], [1, '2,0,1'], [0, all12]], 'in view first, its chromatogram first');
  S2.store.set(kLone, [{ gases: {}, windows: [] }, null, null]);
  C2.run = { m: ALT_M };
  assert.deepEqual(W2(), [[2, '4,0,1,2,3,5'], [1, '2,1'], [0, all12], ['alt2', '4,0,1,2,3,5'], ['alt1', '2,0,1'], ['alt0', all12]], 'the run\'s after');
  C2.halted = true;
  assert.deepEqual(W2().map(g=> g[0]), ['alt2', 'alt1', 'alt0'], 'a Stop holds the method\'s alone');
  assert.deepEqual([M.leftUnder(U, S2, C2, DEF), M.leftUnder(U, S2, C2, ALT_M)], [20, 21]);
  recs.forEach(r=> S2.store.set(alt(r), new Array(M.dataOf(S2, r).cols.length).fill({ gases: {}, windows: [] })));
  assert.deepEqual([M.leftUnder(U, S2, C2, ALT_M), M.wanted(U, S2)], [0, []]);
  C2.cal = M.calIn(U, { files: [C.cal.files[0], { ...C.cal.files[0], name: 't' }] });
  assert.equal(M.leftUnder(U, S2, C2, DEF), 20, 'a file used twice counted once');
  // read once per file, by its bytes; a table read so too; primed
  const d = M.dataOf(S, all[0].mate);
  assert.equal(M.dataOf(S, all[0].mate), d);
  assert.deepEqual(M.dataOf(S, { rawBytes: null }), { error: 'its bytes are not stored in this browser any more' });
  assert.match(M.dataOf(S, all[2]).error, /never increases/);
  const b = new Uint8Array([1]); M.prime(S, b, { t: [], cols: [] }); assert.deepEqual(M.dataOf(S, { rawBytes: b }), { t: [], cols: [] });
  const t = M.tableOf(S, BYTES['standards.csv']);
  assert.deepEqual([t === M.tableOf(S, BYTES['standards.csv']), t.names.length, M.tableOf(S, null), M.tableOf(S, BYTES['nothing.csv']).error.slice(0, 10)], [true, 6, null, 'neither a ']);
});

/* v588, CLAUDE.md's backward compatibility: an old project (synthetic: its results this engine's
   own, made here) holding them under keys of no engine's id (as saved to v587) and of another
   engine's, its card's windows applied and others edited, its calibration of v544–v548 (raw
   chromatograms with no table, levels typed): nothing of them taken, the calibration none (the
   window its drop zone alone), every chromatogram wanted again with the windows applied, not
   those edited; integrated (the engine's results), saved and opened again (an undo, a tab woken,
   the project reopened: the same keys), all taken, nothing wanted. */
test('an old project: results of no engine\'s id or of another\'s integrated again with the windows applied, a calibration of no table waiting for it (v618); one saved now taken, nothing integrated (v588)', ()=>{
  const all = [ROWS[2](), ROWS[4]()], cards = [{ id: 1, type: 'integ' }], mini = all[0].mate, lone = all[1];
  const state = { method: DEF, edit: ALT_M, ovGas: ['h2'], ovY: 'conc',
    cal: { unit: '%mol', files: [{ name: 'old (1)_TCD.csv', rawBytes: BYTES['old (1)_TCD.csv'], levels: [{ h2: 0.05 }, { h2: 0.1 }, { o2: 0.02 }, { o2: 0.05 }] }] } };
  const stamp = `|${G.ENGINE_ID}|`, kMini = M.keyOf(U, mini, DEF_E), kLone = M.keyOf(U, lone, DEF_E), kOld = M.keyOf(U, { rawBytes: BYTES['old (1)_TCD.csv'] }, DEF_E);
  const lones = madeUp(rng(3), areas(truth(3, 0.2, 0.1)));
  // (v623: the engine before the gases' areas were decided by their noise, tcd-3, too)
  const old = { [kMini.replace(stamp, '|')]: MINI_RES, [kMini.replace(stamp, '|tcd-3|')]: MINI_RES, [kLone.replace(stamp, '|tcd-0|')]: lones, [kOld.replace(stamp, '|')]: madeUp(rng(4), STD.slice(0, 4).map(([h, o])=> [h*S_H2, o*S_O2])) };
  assert.ok(Object.keys(old).every(k=> !k.includes(stamp)), 'no key of this engine\'s');
  const open = saved =>{
    const { S, card } = instance(all, cards), C = card(cards[0]);
    M.loadResults(U, S.store, saved);
    M.restoreCard(U, S, C, state);
    return { S, C };
  };
  const { S, C } = open(old);
  assert.deepEqual([S.store.size, C.cal.files.length, M.calUsed(C).length, M.calRows(U, S, C).length, M.isPending(U, C), M.isDefault(C.method)], [0, 1, 0, 0, true, true],
    'nothing taken; the calibration\'s file waiting for its table (v618: to v617 none), no standard; its windows edited still');
  const w = M.wanted(U, S);
  assert.deepEqual(w.map(g=> [g.rec.name, g.key, g.miss]), [['mini_TCD.csv', kMini, [0, 1, 2]], ['lone_TCD.csv', kLone, [0, 1, 2]]], 'every chromatogram, the windows applied');
  assert.deepEqual([M.progressOf(U, S, C).left, M.peaksOf(U, S, C, M.curOf(S, C))], [6, { wait: true }], 'nothing shown of what it held');
  // integrated by the engine (the job's results, as gc-integ.js write keeps them): its values
  S.store.set(kMini, MINI_RES); S.store.set(kLone, lones);
  const v = M.peaksOf(U, S, C, M.curOf(S, C));
  assert.deepEqual([v.rows.map(x=> x.x.area), M.wanted(U, S), M.progressOf(U, S, C).left], [[MINI_RES[0].gases.h2.area, MINI_RES[0].gases.o2.area], [], 0]);
  // saved now, opened again: every result taken, nothing integrated
  const now = M.savedResults(U, S);
  assert.deepEqual(Object.keys(now), [kMini, kLone]);
  const again = open(JSON.parse(JSON.stringify(now)));
  assert.deepEqual([again.S.store.size, M.wanted(U, again.S), canon(M.resOf(U, again.S, again.C, mini).res) === canon(MINI_RES)], [2, [], true]);
});

/* v581: a Stop holds its own card's files alone (to v580 the instance's `halted`, every card's):
   two Integration cards of other windows, one stopped, the other's files still wanted and its
   job its own; the one stopped said stopped, not running, while the job goes on for the other;
   what Analysis takes of a file under the card stopped says so, under the other not. */
test('a Stop holds its own card\'s files alone (v581)', ()=>{
  const all = [ROWS[0](), ROWS[4]()], cards = [{ id: 1, type: 'integ' }, { id: 2, type: 'integ' }];
  const { S, card } = instance(all, cards), A = card(cards[0]), B = card(cards[1]);
  B.method = M.clone(ALT_M); B.edit = M.clone(ALT_M);
  const keys = ()=> M.wanted(U, S).map(g=> [g.key === M.keyOf(U, g.rec, DEF_E) ? 'A' : g.key === M.keyOf(U, g.rec, ALT_E) ? 'B' : '?', g.rec.name]);
  assert.deepEqual(keys(), [['A', 'run_TCD.csv'], ['A', 'lone_TCD.csv'], ['B', 'run_TCD.csv'], ['B', 'lone_TCD.csv']]);
  A.halted = true;
  assert.deepEqual(keys(), [['B', 'run_TCD.csv'], ['B', 'lone_TCD.csv']], 'A\'s Stop holds A\'s alone');
  S.job = { total: 15, done: 3, name: 'run_TCD.csv', works: new Map() };
  assert.deepEqual([M.progressOf(U, S, A).state, M.progressOf(U, S, B).state], ['stopped', 'running']);
  assert.deepEqual([M.valuesFor(U, S, A, all[0]).why, M.valuesFor(U, S, B, all[0]).why], ['its integration was stopped before its end', 'its integration is not done yet']);
  S.job = null; A.halted = false; B.halted = true;
  assert.deepEqual(keys(), [['A', 'run_TCD.csv'], ['A', 'lone_TCD.csv']], 'B\'s Stop, B\'s alone');
  assert.deepEqual([M.progressOf(U, S, A).state, M.progressOf(U, S, B).state], ['left', 'stopped']);
  assert.ok(!('halted' in M.status(S)), 'no Stop of the instance\'s');
});

/* v582: two cards of the same windows, the first stopped part way: its results those it had at
   its Stop (heldOf: copies, the job's so far among them), whatever the job and the store bring
   for the second; still stopped, as many left, Analysis's values for its file still waiting;
   let go (stopRes null), the store's (to v581 the store's all along, the card done at the
   second's end). */
test('a Stop holds its card\'s results as they were: another card of the same windows applies nothing to it (v582)', ()=>{
  const all = [ROWS[2]()], cards = [{ id: 1, type: 'integ' }, { id: 2, type: 'integ' }];
  const { S, card } = instance(all, cards), A = card(cards[0]), B = card(cards[1]);
  const tcd = all[0].mate, key = M.keyOf(U, tcd, DEF_E), work = [MINI_RES[0], null, null];
  S.job = { total: 6, done: 1, name: 'mini_TCD.csv', works: new Map([[key, work]]) };
  A.halted = true; A.stopRes = M.heldOf(S);
  assert.deepEqual([[...A.stopRes.keys()], A.stopRes.get(key), A.stopRes.get(key) === work], [[key], [MINI_RES[0], null, null], false], 'a copy of what it had');
  work[1] = MINI_RES[1];
  assert.deepEqual([M.resOf(U, S, A, tcd).res, M.resOf(U, S, B, tcd).res], [[MINI_RES[0], null, null], [MINI_RES[0], MINI_RES[1], null]], 'the job going on for B, not for A');
  S.job = null; S.store.set(key, MINI_RES.slice());
  assert.deepEqual([M.leftUnder(U, S, A, A.method), M.leftUnder(U, S, B, B.method)], [2, 0]);
  assert.deepEqual([M.progressOf(U, S, A).state, M.progressOf(U, S, B).state], ['stopped', 'done']);
  assert.deepEqual([M.valuesFor(U, S, A, all[0]).why, typeof M.valuesFor(U, S, B, all[0]).why], ['its integration was stopped before its end', 'object'], 'B\'s values from its results (each gas why the table)');
  A.halted = false; A.stopRes = null;
  assert.deepEqual([M.resOf(U, S, A, tcd).res, M.leftUnder(U, S, A, A.method), M.progressOf(U, S, A).state], [MINI_RES, 0, 'done'], 'let go: the store\'s');
});

/* v584: a file the card stopped did not have at its Stop (taken out then, back since: an undo, its
   box ticked again) as it was then: none of the results come since, the job's or the store's (to
   v583 the store's, as they came, the card still stopped); one that had results then, those. */
test('a Stop holds what there was at it: a file the card did not have then comes back with nothing come since (v584)', ()=>{
  const all = [ROWS[2](), ROWS[0]()], cards = [{ id: 1, type: 'integ' }, { id: 2, type: 'integ' }];
  const { S, card } = instance(all, cards), A = card(cards[0]), B = card(cards[1]);
  const mini = all[0].mate, run = all[1].mate, kMini = M.keyOf(U, mini, DEF_E), kRun = M.keyOf(U, run, DEF_E), n = M.dataOf(S, run).cols.length;
  const some = new Array(n).fill(null); some[0] = { gases: {}, windows: [] };
  S.store.set(kMini, [MINI_RES[0], null, null]); S.store.set(kRun, some);
  all[1].included = false;
  A.halted = true; A.stopRes = M.heldOf(S);
  all[1].included = true;
  const full = new Array(n).fill({ gases: {}, windows: [] }), work = MINI_RES.slice();
  S.job = { total: 3, done: 3, name: 'mini_TCD.csv', works: new Map([[kMini, work]]) }; S.store.set(kRun, full);
  assert.deepEqual([M.resOf(U, S, A, run).res, M.resOf(U, S, B, run).res === full], [some, true], 'the file back: what it had at the Stop, the store\'s for the other card');
  assert.deepEqual([M.resOf(U, S, A, mini).res, M.resOf(U, S, B, mini).res === work], [[MINI_RES[0], null, null], true]);
  S.job = null;
  assert.deepEqual([M.leftUnder(U, S, A, A.method), M.progressOf(U, S, A).state, M.valuesFor(U, S, A, all[1]).why], [2 + n - 1, 'stopped', 'its integration was stopped before its end']);
  S.store.delete(kRun);
  const C = card({ id: 3, type: 'integ' });
  C.halted = true; C.stopRes = M.heldOf(S);
  S.store.set(kRun, full);
  assert.deepEqual([M.resOf(U, S, C, run).res, M.leftUnder(U, S, C, C.method)], [null, 2 + n], 'none there at its Stop: none');
  A.halted = false; A.stopRes = null;
  assert.deepEqual([M.resOf(U, S, A, run).res === full, M.progressOf(U, S, A).state], [true, 'left'], 'let go: the store\'s');
});

/* v584: an integration that failed: what Analysis takes of a file not integrated says it failed,
   with the job's message (the cards below told at once, gc-integ.js runFailed; to v583 "not done
   yet"), as the card's status says it; a job running again, not done yet; stopped, stopped. */
test('a failure told to the cards below, with its message, as the card\'s status says it (v584)', ()=>{
  const all = [ROWS[2]()], cards = [{ id: 1, type: 'integ' }];
  const { S, card } = instance(all, cards), A = card(cards[0]);
  S.failed = 'out of <memory>'; A.halted = true; A.stopRes = M.heldOf(S);
  assert.equal(M.progressOf(U, S, A).state, 'failed');
  // (v585: nothing more: v584's `waiting`, read by none, gone)
  assert.deepEqual(M.valuesFor(U, S, A, all[0]), { why: 'its integration failed', failed: 'out of <memory>' });
  S.failed = ''; A.halted = false; A.stopRes = null; S.job = { total: 3, done: 0, name: 'mini_TCD.csv', works: new Map() };
  assert.deepEqual([M.progressOf(U, S, A).state, M.valuesFor(U, S, A, all[0]).why], ['running', 'its integration is not done yet']);
  S.job = null; A.halted = true; A.stopRes = M.heldOf(S);
  assert.deepEqual([M.progressOf(U, S, A).state, M.valuesFor(U, S, A, all[0]).why, 'failed' in M.valuesFor(U, S, A, all[0])], ['stopped', 'its integration was stopped before its end', false]);
  // (its words in a line after a sample's name: no capital, no full stop; the card's status's as before)
  assert.deepEqual(['The integration failed', 'The integration worker failed.', 'out of memory', '', null].map(H.failedWhy),
    ['the integration failed', 'the integration worker failed', 'the integration failed: out of memory', 'the integration failed', 'the integration failed']);
});

test('the entries, their results and names; the concentrations; what Analysis takes; the suspicious rule', ()=>{
  const all = ROWS.map(f=> f()), cards = [{ id: 1, type: 'integ' }];
  all[8].included = false;
  const { S, card } = instance(all, cards), C = card(cards[0]);
  const es = M.entriesOf(S);
  assert.deepEqual(es.map(e=> [e.name, e.label, e.table ? e.table.name : null, e.n, M.aligned(e)]), [
    ['run_TCD.csv', 'run', 'run.csv', 12, true], ['short_TCD.csv', 'short_TCD', null, 11, false], ['mini_TCD.csv', 'mini', 'mini.csv', 3, true],
    ['alt_TCD.csv', 'alt', 'alt.txt', 5, true], ['lone_TCD.csv', 'lone_TCD', null, 3, false], ['twinA_TCD.csv', 'twinA_TCD', null, 2, false],
    ['end_TCD.csv', 'end_TCD', null, 2, false], ['broken_TCD.csv', 'broken_TCD', null, 0, false], ['gone_TCD.csv', 'gone <i>', null, 0, false]]);
  assert.deepEqual([M.fileLabel(es[0]), M.fileTitle(es[0]), M.fileLabel(es[4]), M.fileTitle(es[4]), M.fileLabel(null)], ['run', 'run (run.csv + run_TCD.csv)', 'lone_TCD (no table)', 'lone_TCD (lone_TCD.csv, no table)', '']);
  assert.deepEqual([M.injName(es[0], 2), M.injShort(es[0], 2), M.injName(es[1], 2), M.injShort(es[4], 0), M.clock('x'), M.isoLocal(es[0].table.injDates[1])], ['Injection 3 · 13/11 10:40', '#3 · 13/11 10:40', 'Injection 3', 'Injection 1', '', '2026-11-13 10:20:00']);
  // the selectors stepped, around; what is shown given back
  assert.equal(M.curOf(S, C).name, 'run_TCD.csv');
  assert.ok(M.stepFile(S, C, -1)); assert.equal(C.selName, 'gone_TCD.csv');
  C.selName = 'mini_TCD.csv'; C.selK = 2; assert.ok(M.stepK(S, C, 1)); assert.equal(C.selK, 0);
  assert.deepEqual(M.showsOf(S, C), { file: 'mini_TCD.csv', k: 0 });
  M.showNext(U, C, { file: 'alt_TCD.csv', k: -1 }); assert.deepEqual([C.selName, C.selK], ['alt_TCD.csv', 0]);
  M.showNext(U, C, { file: 3, k: 2 }); M.showNext(U, C, null); M.showNext(U, C, { file: 'lone_TCD.csv', k: 2 }); assert.deepEqual([C.selName, C.selK], ['lone_TCD.csv', 2]);
  // results: none, those of the method applied, never the windows edited (v578: to v577 the
  // method before's, stale, the method changed)
  const R = rng(5), res = resultsFor(R), kMini = M.keyOf(U, all[2].mate, DEF_E);
  M.loadResults(U, S.store, { [kMini]: MINI_RES });
  assert.equal(M.resOf(U, S, C, all[0].mate).res, null);
  M.takeEdit(U, S, C, ALT_M);
  assert.deepEqual([M.resOf(U, S, C, all[2].mate).res === S.store.get(kMini), M.resOf(U, S, C, all[2].mate).m === C.method, 'stale' in M.resOf(U, S, C, all[2].mate)], [true, true, false]);
  C.method = ALT_M;
  assert.deepEqual([M.resOf(U, S, C, all[2].mate).res, M.resOf(U, S, C, all[2].mate).m], [null, ALT_M]);
  C.method = DEF; C.edit = M.clone(DEF);
  // the suspicious rule: by hand, in %mol (run, the 5th injection 40 % over) and ppm (alt, O₂ at the 3rd half)
  M.loadResults(U, S.store, res);
  const run = es[0], rr = M.resOf(U, S, C, run.tcd).res, J = M.judge(S, run, rr);
  const ratios = rr.map((x, k)=> x && x.gases && x.gases.h2 ? x.gases.h2.area/run.table.gas.h2[k] : NaN).filter(Number.isFinite).sort((a, b)=> a - b);
  const kH = ratios.length % 2 ? ratios[(ratios.length - 1)/2] : (ratios[ratios.length/2 - 1] + ratios[ratios.length/2])/2;
  near(J.prop.h2.k, kH, 1e-12, 'k, the median of area/table');
  rr.forEach((x, k)=>{
    if (!x || typeof x.error === 'string') return;
    const want = kH*run.table.gas.h2[k], off = Math.abs(x.gases.h2.area - want) > Math.max(0.1*want, kH*0.0015);
    assert.equal(J.off(k, 'h2') != null, off, 'injection ' + k);
    assert.equal(J.bad(k, 'h2'), off || M.fitMarks(x, 'h2').length > 0);
  });
  assert.ok(J.off(4, 'h2') > 0.3 && J(4).some(s=> /^H₂: \+\d+\.\d % off the GC table's proportion \(k = /.test(s)));
  const alt = es[3], ja = M.judge(S, alt, M.resOf(U, S, C, alt.tcd).res);
  assert.ok(ja.off(2, 'o2') < -0.4 && ja.bad(2) && !ja.bad(2, 'h2') === (M.fitMarks(M.resOf(U, S, C, alt.tcd).res[2], 'h2').length === 0));
  assert.deepEqual(M.judge(S, es[4], null)(0), []);
  // the rule's edges: 10.5 % off marked, 9.5 % not; a table value so small that k × 15 ppm is the floor
  const at = { ...es[0], table: { ...es[0].table, gas: { h2: [0.1, 0.1, 0.1, 0.1, 0.1, 0.0001, ...Array(6).fill(0.1)] } } };
  const ar = [1000, 1000, 1000, 1105, 950, 9, 1000, 1000, 1000, 1000, 1000, 1000].map(A=> ({ gases: { h2: { area: A, window: 'H2O2' } }, windows: [{ key: 'H2O2', chi2r: 1 }] }));
  const jb = M.judge(S, at, ar);
  assert.deepEqual([jb.prop.h2.k, jb.off(3, 'h2'), jb.off(4, 'h2'), jb.off(5, 'h2'), jb.bad(3), jb.bad(4)], [10000, 0.105, null, null, true, false]);
  // the fit's own marks
  assert.deepEqual(M.fitMarks({ error: 'x' }), ['not integrated: x']);
  assert.deepEqual(M.fitMarks({ gases: { h2: { window: 'A' } }, windows: [{ key: 'A', chi2r: 5.234, restarted: true, ok: false }, { key: 'B', beyondData: true, ok: false }] }),
    ['χ²ᵣ 5.23, above 4 (after a restart)', 'the fit did not converge', 'the chromatogram ends before its window does: not fitted']);
  assert.deepEqual(M.fitMarks({ gases: { h2: { window: 'A' } }, windows: [{ key: 'A', chi2r: 2 }, { key: 'B', chi2r: 9 }] }, 'h2'), []);
  assert.deepEqual([M.fitMarks(null), M.fitMarks({ windows: 'x' })], [[], []]);
  // concentrations: no standards, the software's scale for the run (12 injections), none for mini (3)
  const conv = M.convAll(U, S, C, run, rr);
  assert.equal(conv.h2.how, 'transfer'); near(conv.h2.f(1000), 1000/conv.h2.k, 1e-15, 'A/k');
  assert.match(M.convAll(U, S, C, es[2], M.resOf(U, S, C, es[2].tcd).res).h2.why, /too few injections above the threshold/);
  assert.match(M.convAll(U, S, C, es[4], []).o2.why, /^no standards for O₂, and no GC table for the GC software's scale \(k\)$/);
  // the standards: their names (Analysis, its number where blank or where the table no longer reads), rows and lines, in %mol and ppm
  C.cal = M.calIn(U, { files: [{ name: 'standards_TCD.csv', rawBytes: BYTES['standards_TCD.csv'], table: { name: 'standards.csv', rawBytes: BYTES['standards.csv'] },
    levels: [{ h2: 0.05 }, { h2: 0.1 }, { h2: 0.2 }, { o2: 0.02 }, { o2: 0.05 }, { o2: 0.1, on: false }] }, { name: 'old (1)_TCD.csv', rawBytes: BYTES['old (1)_TCD.csv'], table: { name: 'nothing.csv', rawBytes: BYTES['nothing.csv'] }, levels: [] }] });
  const rows = M.calRows(U, S, C);
  assert.deepEqual(rows.map(x=> x.name), ['cal_H2_0.05%_001', 'cal_H2_0.1%_001', 'cal_H2_0.2%_001 <b>&', 'cal_O2_0.02%_001', 'injection 5', 'cal_O2_0.1%_001 and a long remark', 'injection 1', 'injection 2', 'injection 3', 'injection 4']);
  assert.equal(M.fullName(rows[1]), 'cal_H2_0.1%_001 (standards.csv, standards_TCD.csv, column 2)');
  assert.equal(M.fullName(rows[6]), 'injection 1 (nothing.csv, old (1)_TCD.csv, column 1)');
  const L = M.calFit(U, S, C, 'h2', 0), pts = rows.slice(0, 3).map(x=> ({ conc: x.lv.h2, area: x.r.gases.h2.area }));
  const mx = pts.reduce((s, p)=> s + p.conc, 0)/3, my = pts.reduce((s, p)=> s + p.area, 0)/3;
  const slope = pts.reduce((s, p)=> s + (p.conc - mx)*(p.area - my), 0)/pts.reduce((s, p)=> s + (p.conc - mx)**2, 0);
  near(L.slope, slope, 1e-9, 'slope'); near(L.intercept, my - slope*mx, 1e-9, 'intercept');
  // (v623: its two O₂ standards ticked, made up at −360 and 0 area, are not detected: 0, no line)
  assert.deepEqual([M.calFit(U, S, C, 'o2', 0), M.calPoints(U, S, C, 'o2', 0).map(x=> [x.r.gases.o2.area, x.r.gases.o2.det])], [null, [[0, false], [0, false]]]);
  const cv = M.convOf(U, S, C, 'h2', [], null, 0); near(cv.f(5000), (5000 - L.intercept)/L.slope, 1e-12, 'a concentration');
  C.cal.unit = 'ppm'; near(M.convOf(U, S, C, 'h2', [], null, 0).f(5000), (5000 - L.intercept)/L.slope/1e4, 1e-12, 'ppm → %mol');
  C.cal.zero.h2 = true; assert.equal(M.calFit(U, S, C, 'h2', 0).intercept, 0);
  C.cal.unit = '%mol'; C.cal.zero.h2 = false;
  assert.equal(M.calPoints(U, S, C, 'o2', 0).length, 2);
  assert.equal(M.stdsLeft(U, S, C), res[M.keyOf(U, { rawBytes: BYTES['old (1)_TCD.csv'] }, DEF_E, true)] ? 0 : 4);
  // what Analysis takes: the standards' line for H₂ (O₂ none: the GC software's scale); none for a table alone; waiting; stopped; kept (v622: no count that differs)
  const v = M.valuesFor(U, S, C, all[0]);
  assert.deepEqual([v.how.h2, v.how.o2, Object.isFrozen(v.gas.h2) || Array.isArray(v.gas.h2)], ['cal', 'transfer', true]);
  assert.equal(M.valuesFor(U, S, C, all[0]), v, 'kept while nothing changes');
  near(v.gas.h2[1], M.convOf(U, S, C, 'h2', [], null, 0).f(v.areas.h2[1]), 1e-12, 'a sample\'s H₂');
  assert.equal(M.valuesFor(U, S, C, all[8]), null);
  C.method = ALT_M;
  assert.deepEqual(M.valuesFor(U, S, C, all[0]), res[M.keyOf(U, all[0].mate, ALT_E)] ? M.valuesFor(U, S, C, all[0]) : { why: 'its integration is not done yet' });
  C.halted = true; if (!res[M.keyOf(U, all[0].mate, ALT_E)]) assert.equal(M.valuesFor(U, S, C, all[0]).why, 'its integration was stopped before its end');
  C.halted = false; C.method = DEF;
  C.cal = M.calIn(U, null);
  const vt = M.valuesFor(U, S, C, all[0]);
  assert.deepEqual([vt.how, Object.keys(vt.k)], [{ h2: 'transfer', o2: 'transfer' }, ['h2', 'o2']]);
  const vm = M.valuesFor(U, S, C, all[2]);
  assert.deepEqual([vm.how, vm.gas.h2 === all[2].gas.h2], [{ h2: 'table', o2: 'table' }, true]);
  assert.match(vm.why.h2, /too few injections/);
});

test('what the plots draw: the chromatogram over its residuals, the run overview, the point nearest the pointer', ()=>{
  const all = [ROWS[2](), ROWS[0](), ROWS[4]()], cards = [{ id: 1, type: 'integ' }];
  const { S, card } = instance(all, cards), C = card(cards[0]);
  M.loadResults(U, S.store, { [M.keyOf(U, all[0].mate, DEF_E)]: MINI_RES });
  const es = M.entriesOf(S), e = es[0];
  assert.deepEqual([M.span(DEF), M.range(DEF)], [[268, 326], [258, 341.6]]);
  assert.deepEqual(M.intrusions(DEF), []);
  assert.deepEqual(M.intrusions(M.setupIn(U, { windows: [{ key: 'H2O2', from: 264, to: 331 }] })).length, 2);
  assert.equal(M.tooShort(M.setupIn(U, { windows: [{ key: 'H2O2', from: 300, to: 304 }] })).key, 'H2O2');
  assert.equal(M.tooShort(DEF), undefined);
  assert.deepEqual([M.edgeAt(270.11), M.edgeAt(264.05), M.snap(1.31)], [270.2, 264.0, 1.4000000000000001]);
  // the panels' shared edge: a tick's number moved off it
  const [a0] = M.offEdge(U, -0.01, 10, -1, 0.03), [, b1] = M.offEdge(U, -10, 10.05, 1, 0.1);
  assert.ok(a0 < -0.01 && b1 > 10, [a0, b1].join());
  assert.deepEqual(M.offEdge(U, 1, 1, 1, 0.1), [1, 1]);
  // a chromatogram with its curves: the clean one, the spike, the glitch zone
  const D = M.chromOf(U, { d: e.d, k: 1, R: M.resOf(U, S, C, e.tcd) }, DEF);
  assert.deepEqual([D.fail, D.lo, D.hi, D.tt.length, D.curves.length, D.c0 < D.c1], [undefined, 258, 341.6, 451, 1, true]);
  const items = [[M.C_RAW, 'raw', '']], pc = { ci: 0 }, lines = M.peakLines(S, D.curves[0].wr, D.curves[0].c, items, pc);
  // (v584: each named as Windows names it, H₂, its key the engine's name; to v583 "H2" shown)
  assert.deepEqual(lines.map(l=> [l.name, l.label, l.col, l.dash]), [['H2', 'H₂', GASES[0].color, undefined], ['O2', 'O₂', GASES[1].color, undefined], ['S310', 'S310', M.PEAK_COLORS[0], '2,3']]);
  assert.deepEqual(DEF.windows[0].peaks.map(pk=> M.peakName(S.gasOf, pk)), ['H₂', 'O₂', 'S310']);
  assert.equal(lines[0].y[100], D.curves[0].c.peaks.H2[100] + D.curves[0].c.base[100]);
  const dr = M.droppedOf(D.curves), ext = M.chromOf(U, { d: e.d, k: 2, R: M.resOf(U, S, C, e.tcd) }, DEF);
  assert.ok(dr.sp.x.includes(287.4), 'the spike left out');
  assert.ok(M.droppedOf(ext.curves).ex.x.length > 0 || M.bandsOf(ext.curves).length > 0, 'the glitch zone');
  assert.deepEqual(M.legendItems(items, D.curves, dr).map(x=> x[1]), ['raw', 'model', 'baseline (with its step)', 'H₂', 'O₂', 'S310', 'spike left out', 'fit window']);
  const rs = M.residOf(U, D.curves);
  assert.ok(rs.rx.length > 200 && rs.r0 < 0 && rs.r1 > 0);
  assert.deepEqual([M.chromOf(U, { d: null }, DEF).fail, M.chromOf(U, { d: { error: 'x' } }, DEF).fail], ['read', 'read']);
  assert.equal(M.chromOf(U, { d: { t: [1, 2], cols: [[1, 2]] }, k: 0 }, DEF).fail, 'empty');
  const none = M.chromOf(U, { d: e.d, k: 0, R: null }, DEF);
  assert.deepEqual([none.r, none.curves, none.R], [null, [], { res: null, m: DEF, i: 0 }]);
  // the overview: H₂ against the time (mini: no k, area), O₂, a gas that is none; the run: its injections' numbers when no table
  C.ovY = 'conc';
  const O = M.overviewOf(U, S, C, e);
  assert.deepEqual([O.g, O.mode, O.xs, O.ylabel, O.table.length, O.bad.length], ['h2', 'area', [0, 1/3, 2/3], 'H₂ area', 3, 3]);
  near(O.table[1], O.tv[1]*M.judge(S, e, MINI_RES).prop.h2.k, 1e-15, 'the table\'s value as area, times k');
  assert.deepEqual(O.pts.map(q=> q.k), [0, 1, 2]);
  assert.deepEqual(O.look(1).slice(0, 2), ['Injection 2 · 15/11 10:20', `fit: ${M.sig(MINI_RES[1].gases.h2.area, 5)}`]);
  assert.equal(O.look(0)[O.look(0).length - 1].slice(0, 4), 'χ²ᵣ:');
  C.ovGas = 'co2'; assert.equal(M.overviewOf(U, S, C, e).g, 'h2');
  C.ovGas = 'o2'; C.ovY = 'area'; assert.equal(M.overviewOf(U, S, C, es[2]).xs.join(), '1,2,3');
  const P = { xmin: 0, xmax: 10, px: x => x*10, py: y => 100 - y };
  assert.deepEqual([M.nearest(P, [{ k: 0, x: 1, y: 50 }, { k: 4, x: 2, y: 52 }], 19, 49), M.nearest(P, [{ k: 0, x: 1, y: 50 }], 40, 40), M.nearest(P, [{ k: 0, x: 11, y: 50 }], 110, 50)], [4, -1, -1]);
  assert.equal(M.tint('#3aa0ff', 0.4), 'rgb(137,198,255)');
  assert.deepEqual([M.tint(S.C_FIT, M.OV_HL_TINT), M.tint(M.C_BAD, M.OV_HL_TINT), +((M.OV_R + 0.5)*M.OV_HL_R).toFixed(3)], ['rgb(137,198,255)', 'rgb(255,137,137)', 5.55], 'a point hovered: lighter, half again as large');
  // Peaks: the values of the chromatogram on show
  C.selName = e.name; C.selK = 1;
  const pv = M.peaksOf(U, S, C, e);
  assert.deepEqual([pv.gs, pv.units, pv.tUnit, pv.rows.length, pv.aligned], [['h2', 'o2'], [], '%mol', 2, true]);
  assert.deepEqual([M.peaksOf(U, S, C, null), M.peaksOf(U, S, C, es[2]), M.peaksOf(U, S, C, { d: { error: 'x' } })], [null, { wait: true }, null]);
});

test('the status, the alerts\' facts, the CSVs; the calibration window\'s files dropped, paired and named, a level as typed', ()=>{
  const all = [ROWS[0](), ROWS[1](), ROWS[5](), tcdRec('twinB_TCD.csv'), ROWS[4](), ROWS[7]()], cards = [{ id: 1, type: 'integ' }];
  const { S, card } = instance(all, cards), C = card(cards[0]);
  // the status line in every state
  const st = ()=> M.progressOf(U, S, C).state;
  assert.equal(st(), 'left');
  C.halted = true; assert.equal(st(), 'stopped'); C.halted = false;
  S.failed = 'x'; assert.equal(st(), 'failed'); S.failed = '';
  S.job = { total: 3, done: 1, name: 'a' }; assert.deepEqual([st(), M.progressOf(U, S, C).pct], ['running', 33]); S.job = null;
  const R = rng(3), res = resultsFor(R);
  for (const name of ['run_TCD.csv', 'short_TCD.csv', 'twinA_TCD.csv', 'twinB_TCD.csv', 'lone_TCD.csv']){ const k = M.keyOf(U, { rawBytes: BYTES[name] }, DEF_E); res[k] = madeUp(R, Array.from({ length: name === 'run_TCD.csv' ? 12 : name === 'short_TCD.csv' ? 11 : name === 'lone_TCD.csv' ? 3 : 2 }, ()=> [4000, 400])); }
  M.loadResults(U, S.store, res);
  assert.equal(st(), 'done');
  const noneS = instance([], cards); assert.equal(M.progressOf(U, noneS.S, noneS.card(cards[0])).state, 'none');
  /* v578: the windows edited (pending: the method applied named); a job going on is this card's
     only while it has its run or its files left; a run stopped with the windows still edited;
     a failure said where something is left or edited. */
  M.takeEdit(U, S, C, ALT_M);
  let x = M.progressOf(U, S, C);
  assert.deepEqual([x.state, x.pending, x.left, x.m === C.method], ['pending', true, 0, true]);
  S.job = { total: 4, done: 3, name: 'b' }; assert.equal(st(), 'pending', 'another card\'s job');
  C.run = { m: ALT_M }; x = M.progressOf(U, S, C); assert.deepEqual([x.state, x.pct], ['running', 75]);
  C.run = null; S.job = null; C.stopped = true; assert.equal(st(), 'stopped');
  C.halted = true; S.failed = 'x'; assert.equal(st(), 'failed');
  C.edit = M.clone(C.method); assert.equal(st(), 'done', 'nothing left, nothing edited: no failure said, no stop');
  C.halted = false; S.failed = ''; C.stopped = false;
  // the alerts' facts: unreadable, raw chromatograms alone (v621: no more two of them paired; v622 no count that differs); transfer
  const f = M.alertFacts(U, S, C);
  // (v567: the GC software's scale is said by the Production Rate cards, gc-html.js srcAlertsHtml)
  assert.deepEqual([f.errs.map(e=> e.name), f.warn.map(w=> [w.kind, w.e.name]), f.transfer], [['broken_TCD.csv'], [['alone', 'short_TCD.csv'], ['alone', 'twinA_TCD.csv'], ['alone', 'twinB_TCD.csv'], ['alone', 'lone_TCD.csv']], undefined]);
  // integration.csv: every chromatogram's values; chromatogram.csv: the whole chromatogram, the model blank outside its window
  // (each row ending with the windows applied, v578: never those edited)
  const es = M.entriesOf(S), csv = M.integrationCsv(U, S, C, es).split('\n');
  // (v623: each gas detected, its threshold and upper limit)
  assert.equal(csv[0], 'File;Table;Injection;Injection date;H2 area;H2 detected;H2 threshold (area);H2 upper limit (area);H2 area sd;H2 apex (s);H2 chi2r;H2 (%mol);H2 upper limit (%mol);H2 source;H2 table (%mol);H2 suspicious;'
    + 'O2 area;O2 detected;O2 threshold (area);O2 upper limit (area);O2 area sd;O2 apex (s);O2 chi2r;O2 (%mol);O2 upper limit (%mol);O2 source;O2 table (%mol);O2 suspicious;Flags;'
    + 'Method;Loop volume (mL);Column flow (mL/min);Split ratio;Purge (mL/min);Declared gas;Real gas;H2-O2 window from (s);H2-O2 window to (s)');
  assert.equal(csv.length, 1 + 12 + 11 + 2 + 2 + 3 + 1);
  // (v631: its injection method's name and gases with its numbers)
  assert.match(csv[1], /^run_TCD\.csv;run\.csv;1;2026-11-13 10:00:00;\d+\.\d{6};yes;;;\d+\.\d{6};287\.\d{3};.*;Standard;0\.250;14\.00;1\.00;0\.00;N2;Ar;268\.00;326\.00$/, 'v628: the default injection');
  assert.ok(csv.some(l=> /transfer \(k = /.test(l)));
  M.takeEdit(U, S, C, ALT_M);
  assert.equal(M.integrationCsv(U, S, C, es), csv.join('\n'), 'windows edited: the same, the windows applied');
  C.edit = M.clone(C.method);
  const mini = instance([ROWS[2]()], cards), Cm = mini.card(cards[0]);
  M.loadResults(U, mini.S.store, { [M.keyOf(U, mini.S.ctx.all[0].mate, DEF_E)]: MINI_RES });
  const em = M.entriesOf(mini.S)[0], D = M.chromOf(U, { d: em.d, k: 0, R: M.resOf(U, mini.S, Cm, em.tcd) }, DEF);
  // (v582: each window named in ASCII as the legend names it, H2-O2; to v581 by its key, H2O2)
  const cc = M.chromCsv(U, mini.S.gasOf, M.drawnOf(D)).split('\n');
  assert.equal(cc[0], 'Time (s);TCD signal;model (H2-O2);baseline (H2-O2);H2 (on the baseline);O2 (on the baseline);S310 (on the baseline);residual (H2-O2);'
    + 'Method;Loop volume (mL);Column flow (mL/min);Split ratio;Purge (mL/min);Declared gas;Real gas;H2-O2 window from (s);H2-O2 window to (s)');
  assert.equal(cc.length, 451 + 2);
  assert.match(cc[1], /^250\.0000;-?\d+\.\d{6};{7}Standard;0\.250;14\.00;1\.00;0\.00;N2;Ar;268\.00;326\.00$/);
  // (v627: the injection the results come from, at the row's end before the windows; empty where none;
  // v631 its method's, by its place i: its name, numbers and gases)
  const injRow = (m, i = 0)=> M.chromCsv(U, mini.S.gasOf, { ...M.drawnOf(D), m, i }).split('\n')[1];
  const m15 = I.withValue(I.withValue(D.R.m, 0, 'split', 1.5), 0, 'purge', 2);
  assert.match(injRow(m15), /;Standard;0\.250;14\.00;1\.50;2\.00;N2;Ar;268\.00;326\.00$/);
  assert.match(injRow(I.withValue(I.withValue(I.withValue(D.R.m, 0, 'loop', null), 0, 'column', null), 0, 'split', null)), /^250\.0000;-?\d+\.\d{6};{7}Standard;;;;0\.00;N2;Ar;268\.00;326\.00$/);
  const two = I.withValue(I.withValue(I.withValue(I.withMethod(m15), 1, 'name', 'B; 2'), 1, 'decl', 'arch4'), 1, 'real', 'h2');
  assert.match(injRow(two, 1), /;"B; 2";0\.250;14\.00;1\.50;2\.00;Ar\/CH4;H2;268\.00;326\.00$/, 'a method of the user\'s, its name quoted');
  // the calibration window: a file told by what it holds
  const T = M.takeDropped(S, 'x_TCD.csv', BYTES['standards_TCD.csv']), Tb = M.takeDropped(S, 'b.csv', BYTES['broken_TCD.csv']);
  // (what is said, an item a file or a pair, v643: its line)
  const lines = xs => xs.map(x=> x.line);
  assert.deepEqual([T.kind, T.d.cols.length, Tb.bad.line, M.takeDropped(S, 'n.csv', BYTES['notext.csv']).bad.line, M.takeDropped(S, 'h.csv', BYTES['nothing.csv']).bad.line.slice(0, 40), M.takeDropped(S, 's.csv', BYTES['standards.csv']).kind],
    ['tcd', 6, 'b.csv: raw chromatograms that cannot be read: no regular time: in the first column (lines 1–3) the time never increases from one line to the next.', 'n.csv: neither a GC table (no injection date and H₂ or O₂ column under a header) nor raw chromatograms (its first lines not all numbers).', 'h.csv: neither a GC table (no injection ', 'table']);
  const take = names => names.map(n=> M.takeDropped(S, n, new Uint8Array(BYTES[n])));
  // a lone file loaded, waiting (v618: in the calibration, its list's; to v617 held by the window);
  // its partner pairs it in its place; a pair by name of two counts loaded unpaired, said (v620:
  // to v619 not loaded); already loaded
  const R1 = M.calDrop(S, M.calIn(U, null), take(['standards_TCD.csv']));
  assert.deepEqual([R1.cal.files.map(f=> [f.name, !!f.table, f.levels.length]), lines(R1.check), [...R1.made]], [[['standards_TCD.csv', false, 6]],
    ['standards_TCD.csv: raw chromatograms (6 chromatograms) without their GC table: waiting for it, left out of the standards; drop it too, or drag a file by its own grip onto its partner.'], []]);
  const R2 = M.calDrop(S, R1.cal, take(['standards.csv', 'stds2.csv', 'stds2_TCD.csv', 'old.csv']));
  assert.deepEqual(R2.cal.files.map(f=> [f.name, f.table ? f.table.name : null, f.levels ? f.levels.length : null]),
    [['standards_TCD.csv', 'standards.csv', 6], ['stds2.csv', null, null], ['stds2_TCD.csv', null, 6], ['old.csv', null, null]]);
  assert.deepEqual([lines(R2.check), [...R2.made]], [['stds2.csv + stds2_TCD.csv: 5 injections in the table, 6 chromatograms: not paired; they must be as many.',
    'old.csv: a GC table (4 injections) without its raw chromatograms: waiting for them, left out of the standards; drop them too, or drag a file by its own grip onto its partner.'], ['standards_TCD.csv']]);
  assert.ok(S.read.has(R2.cal.files[0].rawBytes), 'its read primed');
  assert.deepEqual([R1.cal.files.length, M.calIn(U, R2.cal).files.map(f=> f.name)], [1, ['standards_TCD.csv', 'stds2.csv', 'stds2_TCD.csv', 'old.csv']], 'a copy; the files alone kept in the state');
  // by name, the first waiting of the stem: old (1)_TCD.csv beside old.csv, 4 each; old (2).csv left waiting;
  // stds2's two, both waiting already, not paired by a drop of others
  const R3 = M.calDrop(S, R2.cal, take(['old (2).csv', 'old (1)_TCD.csv', 'standards.csv']));
  assert.deepEqual([R3.dup, R3.cal.files.map(f=> [f.name, f.table ? f.table.name : null])],
    [['standards.csv'], [['standards_TCD.csv', 'standards.csv'], ['stds2.csv', null], ['stds2_TCD.csv', null], ['old (1)_TCD.csv', 'old.csv'], ['old (2).csv', null]]]);
  // a thumbnail; a gas's line and its levels
  const d = M.dataOf(S, { rawBytes: BYTES['standards_TCD.csv'] });
  assert.equal(M.thumbPoints(d, 0, 258, 341.6, 72, 22).split(' ').length, 206, 'every other point, 258 s to 340 s');
  assert.equal(M.thumbPoints({ t: [1, 2], cols: [[1, NaN]] }, 0, 0, 3, 72, 22), '');
  C.cal = M.calCopy(R2.cal); C.cal.files[0].levels =[{ h2: 0.05, o2: null, on: true }, { h2: 0.1, o2: null, on: true }, { h2: 0.1, o2: null, on: true }, { h2: null, o2: 0.02, on: true }, { h2: null, o2: null, on: true }, { h2: null, o2: 0.1, on: true }];
  M.loadResults(U, S.store, { [M.keyOf(U, { rawBytes: BYTES['standards_TCD.csv'] }, DEF_E, true)]: madeUp(rng(9), STD.map(([h, o])=> [h*S_H2, o*S_O2])) });
  const Gh = M.calGasOf(U, S, C, 'h2', 0), lv = M.levelsOf(Gh.L);
  assert.deepEqual([Gh.xs, lv.map(([c, rs])=> [c, rs.length])], [[0.05, 0.1, 0.1], [['0.05', 1], ['0.1', 2]]]);
  assert.deepEqual(M.calGasOf(U, S, C, 'co2', 0), { L: null, pts: [] });
});

/* v592: the chromatogram on show as its CSV takes it (shownChrom), worked out from the card,
   drawn or not: as the card draws it (chromOf, drawnOf) for the file and chromatogram chosen,
   the first file's first where none is (a card never drawn: a project's CSVs from the Projects
   list), the file's last for one past it; none for a file not read or no file. Fails on v591
   (no such function: chromatogram.csv was the card's last drawing, none for a card not drawn). */
/* v618 (the user's request): the calibration's files as the module's list holds them, any number,
   paired as it pairs them (gc-pair.js pairUp: by name, else by what they hold) and by hand
   (pairByHand: a table with raw chromatograms of as many chromatograms only); a file alone
   waiting, out of the standards; the standards every pair's injections, each named by its
   table; a file paired or parted by hand never paired again by a drop. */
test('the calibration\'s files (v618): three pairs of unrelated names by their counts, every pair\'s standards; counts shared said, files waiting; by hand: paired, parted, refused', ()=>{
  const { S, card } = instance([], [{ id: 1, type: 'integ' }]), C = card({ id: 1, type: 'integ' });
  const tab = (name, n)=> M.takeDropped(S, name, calTable(Array.from({ length: n }, (_, k)=> `${name} ${k + 1}`))), raw = (name, from)=> M.takeDropped(S, name, BYTES[from]);
  // three pairs over six files, none named after another: 6, 4 and 3 injections and chromatograms
  let R = M.calDrop(S, C.cal, [tab('monday.csv', 6), raw('x1.csv', 'standards_TCD.csv'), tab('tuesday.csv', 4), raw('x2.csv', 'old (1)_TCD.csv'), tab('later.csv', 3), raw('x3.csv', 'lone_TCD.csv')]);
  assert.deepEqual([R.check, R.cal.files.map(f=> [f.name, f.table ? f.table.name : null])], [[], [['x1.csv', 'monday.csv'], ['x2.csv', 'tuesday.csv'], ['x3.csv', 'later.csv']]]);
  C.cal = R.cal;
  const rows = M.calRows(U, S, C);
  assert.deepEqual([rows.length, rows.map(x=> x.name).filter((_, k)=> [0, 6, 10].includes(k))], [13, ['monday.csv 1', 'tuesday.csv 1', 'later.csv 1']], 'the standards every pair\'s, named by its table');
  assert.deepEqual([M.tcdRecs(S, C).map(r=> r.name), M.calListRow(C.cal.files[0]).label, M.calPartsList(C.cal.files[0])], [['x1.csv', 'x2.csv', 'x3.csv'], 'monday', [{ name: 'monday.csv', warn: '' }, { name: 'x1.csv', warn: '' }]]);
  // a count two tables share: none paired, said; the only table and raw chromatograms left of two counts: said; both waiting
  R = M.calDrop(S, M.calIn(U, null), [tab('a.csv', 6), tab('b.csv', 6), raw('y.csv', 'standards_TCD.csv')]);
  assert.deepEqual([R.cal.files.map(f=> [f.name, !!f.table]), R.check.map(x=> [x.item, x.detail])], [[['a.csv', false], ['b.csv', false], ['y.csv', false]],
    ['a.csv', 'b.csv', 'y.csv'].map(n=> [n, '6 injections or chromatograms'])]);
  assert.equal(new Set(R.check.map(x=> x.issue)).size, 1, 'an item a file, grouped by its issue (v643: to v638 one line)');
  const R4 = M.calDrop(S, M.calIn(U, null), [tab('c.csv', 6), raw('z.csv', 'old (1)_TCD.csv')]);
  assert.deepEqual([R4.cal.files.length, R4.check.map(x=> x.line)], [2, ['c.csv + z.csv: 6 injections in the table, 4 chromatograms: not paired; they must be as many.']]);
  assert.deepEqual([M.calPartsList(R4.cal.files[0]), M.calPartsList(R4.cal.files[1])], [[{ name: 'c.csv', warn: 'a GC table waiting for its raw chromatograms: left out of the standards until paired' }],
    [{ name: 'z.csv', warn: 'raw chromatograms waiting for their GC table: left out of the standards until paired' }]]);
  // by hand: y.csv dragged onto b.csv, paired (b.csv's row the pair, the table first); a.csv alone
  const H1 = M.calByHand(S, R.cal, { i: 2, p: 0 }, { i: 1, p: 0 });
  assert.deepEqual([H1.why, H1.cal.files.map(f=> [f.name, f.table ? f.table.name : null, !!f.hand])], ['', [['a.csv', null, false], ['y.csv', 'b.csv', true]]]);
  // a.csv onto y.csv (paired): the two swap, b.csv alone, marked; two counts refused; two tables refused
  const H2 = M.calByHand(S, H1.cal, { i: 0, p: 0 }, { i: 1, p: 0 });
  assert.deepEqual(H2.cal.files.map(f=> [f.name, f.table ? f.table.name : null, !!f.hand]), [['b.csv', null, true], ['y.csv', 'a.csv', true]]);
  assert.deepEqual([M.calByHand(S, R4.cal, { i: 1, p: 0 }, { i: 0, p: 0 }).why, M.calByHand(S, R.cal, { i: 1, p: 0 }, { i: 0, p: 0 }).why],
    ['“c.csv” + “z.csv”: 6 injections in the table, 4 chromatograms: not paired; they must be as many.', '“a.csv” + “b.csv”: two GC tables: not paired; a GC table pairs with raw chromatograms.']);
  // off every file: parted, both marked; a drop never pairs them again, the files not parted by hand it does
  const H3 = M.calByHand(S, H2.cal, { i: 1, p: 1 }, null);
  assert.deepEqual(H3.cal.files.map(f=> [f.name, !!f.table, !!f.hand]), [['b.csv', false, true], ['a.csv', false, true], ['y.csv', false, true]]);
  const R5 = M.calDrop(S, H3.cal, [raw('w.csv', 'standards_TCD.csv'), tab('d.csv', 6)]);
  assert.deepEqual(R5.cal.files.map(f=> [f.name, f.table ? f.table.name : null]), [['b.csv', null], ['a.csv', null], ['y.csv', null], ['w.csv', 'd.csv']]);
  // kept in the state as made, the marks and the files alone with them
  assert.equal(canon(M.calIn(U, H3.cal)), canon(H3.cal));
  // a table out of time order (v620): kept in its order, its standards so, said at its drop
  const back = M.takeDropped(S, 'back.csv', bytes('"Analysis";"Injection date";"H2 (B) [%Mol]";"O2 (B) [%Mol]";\r\n"late";10/29/2026 3:22:36 PM;1;2;\r\n"early";10/29/2026 10:07:36 AM;1;2;\r\n'));
  const R6 = M.calDrop(S, M.calIn(U, null), [back, raw('two.csv', 'twinA_TCD.csv')]);
  assert.deepEqual([R6.cal.files.map(f=> [f.name, f.table ? f.table.name : null]), R6.check.map(x=> x.line)], [[['two.csv', 'back.csv']], ['back.csv: its injections are not in time order (line 3, 10:07 after 15:22 on 29 Oct): kept in the file&#39;s order.']]);
  C.cal = R6.cal;
  assert.deepEqual(M.calRows(U, S, C).map(x=> x.name), ['late', 'early'], 'in the file\'s order');
});

/* v615: what the reading of raw chromatograms said (gc-tcd-read.js: lines left out, gaps in the
   time, points that are no number; v616 one note a file), to check: in the card's alerts after
   the file's name, as a file that cannot be read is said there; in the calibration window, under
   the drop that loaded them. */
test('what the reading of raw chromatograms said, to check: the card\'s alerts, a line a file; the calibration window\'s drop (v615; v616)', ()=>{
  const l = new TextDecoder().decode(BYTES['mini_TCD.csv']).split('\r\n'), x = l[202].split(';');
  l.splice(100, 2); x[2] = 'abc'; l[200] = x.join(';');
  const odd = bytes(l.join('\r\n')), notes = ['1 gap in the time (line 101, 2 points), 1 point left out (chromatogram 2 (column 3): line 201).'];
  const cards = [{ id: 3, type: 'integ', name: 'Integ' }], { S, card } = instance([{ ...tableRec('mini.csv'), mate: { name: 'odd_TCD.csv', label: 'odd_TCD', color: '#f00', rawBytes: odd, tcd: { n: 3 } } }], cards);
  const f = M.alertFacts(U, S, card(cards[0]));
  assert.deepEqual(f.warn.map(w=> [w.kind, w.e.name, w.note]), notes.map(n=> ['read', 'odd_TCD.csv', n]));
  assert.equal(H.alertsHtml(HU, S.gasOf, f), boxHtml('warn', ['Raw chromatograms to check:', ...notes.map(n=> 'odd_TCD.csv: ' + PAGE.esc(n))]));
  // dropped on the calibration window with its table: loaded, its note said
  const P = M.calDrop(S, M.calIn(U, null), [M.takeDropped(S, 'odd_TCD.csv', odd), M.takeDropped(S, 'odd.csv', calTable(['a', 'b', 'c']))]);
  assert.deepEqual([P.cal.files.map(a=> a.name), P.check.map(x=> x.line)], [['odd_TCD.csv'], notes.map(n=> 'odd_TCD.csv: ' + PAGE.esc(n))]);
  assert.deepEqual(M.calDrop(S, M.calIn(U, null), [M.takeDropped(S, 'std_TCD.csv', BYTES['standards_TCD.csv']), M.takeDropped(S, 'std.csv', BYTES['standards.csv'])]).check, [], 'a regular file: nothing to say');
});

test('the chromatogram on show for its CSV, drawn or not: the one chosen, the first where none is, the last for one past it; none for a file not read (v592)', ()=>{
  const cards = [{ id: 1, type: 'integ' }], { S, card } = instance([ROWS[2](), ROWS[7]()], cards), C = card(cards[0]);
  M.loadResults(U, S.store, { [M.keyOf(U, S.ctx.all[0].mate, DEF_E)]: MINI_RES });
  const [e, broken] = M.entriesOf(S), at = k => M.drawnOf(M.chromOf(U, { d: e.d, k, R: M.resOf(U, S, C, e.tcd) }, DEF));
  assert.deepEqual([C.selName, C.selK], [null, 0], 'none chosen');
  const first = M.shownChrom(U, S, C);
  assert.deepEqual(first, at(0));
  assert.ok(first.curves.length > 0 && first.t.length === 451, 'the whole chromatogram, its model');
  C.selName = e.name; C.selK = 2;
  assert.deepEqual(M.shownChrom(U, S, C), at(2), 'the one chosen');
  C.selK = 7;
  assert.deepEqual(M.shownChrom(U, S, C), at(2), 'past the last: the last, as the card draws it');
  C.selName = broken.name; C.selK = 0;
  assert.equal(M.shownChrom(U, S, C), null, 'a file not read');
  assert.equal(M.shownChrom(U, instance([], cards).S, C), null, 'no file');
});

/* v623: the gases' areas never negative, as the card says them. A run's results with their
   noise areas, decided as the store keeps them (loadResults: gc-tcd.js decideSeries), a weak H₂
   (3 area) and one negative beyond its noise (−40); the standards', their O₂ standards' H₂ a
   blank (1 area) typed 0: Peaks "0 · not detected · < U" (area and concentration, the threshold
   in its tooltip), the run overview's ring at 0 and what a point says, the suspicious mark,
   integration.csv's columns, 0 %mol for Analysis whatever the line's intercept, the blanks at 0
   in the line, the standards' "0 · n.d." and fit line, the range check leaving them out. */
test('a gas not detected: 0 · not detected · < U in Peaks, a ring at 0 in the overview, 0 · n.d. among the standards, its CSV columns, 0 %mol whatever the intercept; negative beyond its noise suspicious (v623)', ()=>{
  const all = [ROWS[0]()], cards = [{ id: 1, type: 'integ' }];
  const { S, card } = instance(all, cards), C = card(cards[0]), R = rng(9), z = ()=> 2*R.n();
  const noisy = rows => madeUp(R, rows).map(r=> ({ ...r, own: false, gases: Object.fromEntries(Object.entries(r.gases).map(([g, x])=> [g, { ...x, noise: Array.from({ length: 20 }, z) }])) }));
  const kRun = M.keyOf(U, all[0].mate, DEF_E), kStd = M.keyOf(U, { rawBytes: BYTES['standards_TCD.csv'] }, DEF_E, true);
  M.loadResults(U, S.store, { [kRun]: noisy(areas(RUN).map(([a, b], k)=> [k === 2 ? 3 : k === 5 ? -40 : a, b])), [kStd]: noisy(STD.map(([h, o])=> [h ? h*S_H2 - 30 : 1, o*S_O2])) });
  const res = S.store.get(kRun), h2 = res.map(r=> r.gases.h2), { T } = h2[0], noise = h2.flatMap(x=> x.noise);
  const s = Math.sqrt(noise.slice().sort((a, b)=> b - a).reduce((q, v)=> q + v*v, 0)/240);
  assert.deepEqual([T, h2.every(x=> x.T === T), T > 0], [Math.max(0, noise.slice().sort((a, b)=> b - a)[11]), true, true], 'the 12th largest of 240');
  assert.deepEqual([h2[2].area, h2[2].free, h2[2].det, h2[2].U, h2[2].sus], [0, h2[2].free, false, T + 1.645*s, false]);
  assert.deepEqual([h2[5].area, h2[5].det, h2[5].sus, h2[0].det, Number.isNaN(h2[0].U)], [0, false, true, true, true]);
  assert.ok(res.every(r=> r.gases.h2.area >= 0 && r.gases.o2.area >= 0), 'never negative');
  // Peaks: 0 · not detected · < U, as area and concentration (the GC software's scale), the threshold in its tooltip
  const e = M.entriesOf(S)[0], conv = M.convAll(U, S, C, e, res), k = conv.h2.k;
  C.selName = e.name; C.selK = 2;
  const pv = M.peaksOf(U, S, C, e), row = pv.rows[0], html = H.valuesHtml(HU, S.gasOf, pv);
  assert.deepEqual([row.shown, row.uShown], [0, h2[2].U/k]);
  assert.ok(html.includes(`<td class="gci-bad gci-nd" title="Out of proportion with the GC table. Not detected: the fit&#39;s area ${M.sig(h2[2].free, 3)}, not above the threshold T = ${M.sig(T, 3)} that its noise gives; upper limit U = ${M.sig(h2[2].U, 3)}">0 · not detected · &lt; ${M.sig(h2[2].U, 3)}</td>`), html);
  assert.ok(html.includes(`<td class="gci-nd">0 · &lt; ${(h2[2].U/k).toPrecision(3)}</td>`), html);
  C.selK = 0;
  assert.match(H.valuesHtml(HU, S.gasOf, M.peaksOf(U, S, C, e)), new RegExp(`title="Detected: above the threshold T = ${M.sig(T, 3)} that its noise gives">${M.sig(h2[0].area, 5).replace('.', '\\.')} ± `));
  C.selK = 5;
  assert.match(H.valuesHtml(HU, S.gasOf, M.peaksOf(U, S, C, e)), new RegExp(`class="gci-bad gci-nd"[^>]*>0 · not detected · &lt; .*Suspicious: H₂: area ${M.sig(h2[5].free, 4)}, negative beyond its noise \\(threshold `));
  // the run overview: a ring at 0 where not detected (red where suspicious), what a point says, its legend
  C.ovGas = 'h2'; C.ovY = 'area';
  const O = M.overviewOf(U, S, C, e);
  // (the 3rd out of proportion with its table, the 6th negative beyond its noise too: both red)
  assert.deepEqual([O.fit[2], O.fit[5], O.nd.map((d, i)=> d ? i : -1).filter(i=> i >= 0), O.bad[5], O.bad[2], O.bad[0]], [0, 0, [2, 5], true, true, false]);
  assert.deepEqual(O.look(2).slice(1, 4), ['fit: 0, not detected', `threshold T: ${M.sig(T, 5)}`, `upper limit U: ${M.sig(h2[2].U, 5)}`]);
  assert.deepEqual(O.look(0).slice(1, 3), [`fit: ${M.sig(h2[0].area, 5)}`, `threshold T: ${M.sig(T, 5)}`]);
  assert.ok(H.overLegendHtml(O, S.C_FIT, M.C_BAD).includes('<i class="gci-mk gci-mk-ring" style="color:' + S.C_FIT + '"></i>not detected (0)</span>'));
  C.ovY = 'conc';
  assert.deepEqual([M.overviewOf(U, S, C, e).fit[2], M.overviewOf(U, S, C, e).look(2)[3]], [0, `upper limit U: ${M.sig(h2[2].U/k, 4)} %mol`]);
  assert.deepEqual(M.judge(S, e, res)(5).filter(t=> /noise/.test(t)), [`H₂: area ${M.sig(h2[5].free, 4)}, negative beyond its noise (threshold ${M.sig(T, 3)}): reported as 0`]);
  // integration.csv: detected, threshold, upper limit (area, %mol); the area and %mol 0
  const csv = M.integrationCsv(U, S, C, M.entriesOf(S)).trim().split(/\r?\n/).map(l=> l.split(';')), head = csv[0], at = (r, h)=> csv[r][head.indexOf(h)];
  assert.deepEqual(head.slice(4, 16), ['H2 area', 'H2 detected', 'H2 threshold (area)', 'H2 upper limit (area)', 'H2 area sd', 'H2 apex (s)', 'H2 chi2r', 'H2 (%mol)', 'H2 upper limit (%mol)', 'H2 source', 'H2 table (%mol)', 'H2 suspicious']);
  assert.deepEqual(['H2 area', 'H2 detected', 'H2 (%mol)', 'H2 upper limit (area)', 'H2 upper limit (%mol)'].map(h=> at(3, h)), [PAGE.fmtNum(0, 6), 'no', PAGE.fmtNum(0, 6), PAGE.fmtNum(h2[2].U, 6), PAGE.fmtNum(h2[2].U/k, 6)]);
  assert.deepEqual(['H2 detected', 'H2 upper limit (area)', 'H2 upper limit (%mol)', 'O2 detected'].map(h=> at(1, h)), ['yes', '', '', 'yes']);
  assert.equal(at(6, 'H2 suspicious'), 'yes');
  // the standards: the O₂ standards' H₂ blanks (1 area) not detected, at 0 in the line; 0 %mol for Analysis whatever the intercept
  C.cal = M.calIn(U, { files: [{ name: 'standards_TCD.csv', rawBytes: BYTES['standards_TCD.csv'], table: { name: 'standards.csv', rawBytes: BYTES['standards.csv'] },
    levels: [{ h2: 0.05 }, { h2: 0.1 }, { h2: 0.2 }, { h2: 0, o2: 0.02 }, { h2: 0, o2: 0.05 }, { h2: 0, o2: 0.1 }] }] });
  const rows = M.calRows(U, S, C), L = M.calFit(U, S, C, 'h2', 0);
  assert.deepEqual([rows.map(x=> x.r.gases.h2.det), L.pts.map(p=> p.area).slice(3)], [[true, true, true, false, false, false], [0, 0, 0]]);
  assert.ok(L.intercept < 0 && M.convOf(U, S, C, 'h2', [], null, 0).f(0) > 0, 'an area of 0 through the line: above 0');
  const v = M.valuesFor(U, S, C, all[0]);
  assert.deepEqual([v.how.h2, v.gas.h2[2], v.gas.h2[5], v.gas.h2[0] > 0], ['cal', 0, 0, true]);
  assert.ok(H.levelRowsHtml(HU, S.gasOf, rows, 0, 258, 341.6).includes(`<td class="gci-cal-a"><span title="Not detected: the fit&#39;s area 1, not above the threshold T = ${M.sig(rows[3].r.gases.h2.T, 3)}`));
  assert.match(H.levelRowsHtml(HU, S.gasOf, rows, 0, 258, 341.6), />0 · n\.d\.<\/span><\/td>/);
  assert.match(H.calFitHtml(HU, S.gasOf, ['h2', 'o2'], rows[3]), /^H<sub>2<\/sub>: area 0 · not detected · &lt; [\d.]+, χ²<sub>r<\/sub> [\d.]+ · O<sub>2<\/sub>: area [\d.]+ ± /);
  // the range check leaves out what is not detected (the standards to 0.1 %mol: the run's later injections above)
  C.cal.files[0].levels[2].on = false;
  const out = M.alertFacts(U, S, C).warn.find(w=> w.kind === 'out' && w.g === 'h2');
  assert.deepEqual([out.n, out.out > 0], [10, true], 'ten detected of twelve');
});

/* v631: the injection methods of a card's files (the user's request: made in its Options window, no
   name read from the files). Two methods in one tab: two V/F, two keys, each file integrated with
   its own method's injection (the engine's method of Standard v630's, so its results stay); a file
   put on another method the only one integrated again, a method changed its files alone; nothing
   to integrate, applied at once; standards counting for the files of their own method alone (one
   with none its tables' k, said); the window's chips; a project of v630 put back the same, its
   results taken, nothing to integrate; empty injection numbers kept so; the state written as v630's
   where Standard alone holds every file, with the methods otherwise, read back the same; the files
   gone let go of their methods. */
test('injection methods per file (v631): two V/F and two keys in one tab, a file moved integrated alone, standards for their own method, a project of v630 the same', ()=>{
  const all = [ROWS[0](), ROWS[2]()], cards = [{ id: 1, type: 'integ' }], { S, card } = instance(all, cards), C = card(cards[0]);
  const run = all[0].mate, mini = all[1].mate, R = rng(31);
  C.cal = M.calIn(U, { files: [{ name: 'standards_TCD.csv', rawBytes: BYTES['standards_TCD.csv'], table: { name: 'standards.csv', rawBytes: BYTES['standards.csv'] },
    levels: [{ h2: 0.05 }, { h2: 0.1 }, { h2: 0.2 }, { o2: 0.02 }, { o2: 0.05 }, { o2: 0.1 }] }] });
  const std = C.cal.files[0], recs = [run, mini, std], isS = r => M.isStd(C, r);
  const stdRes = ()=> madeUp(R, STD.map(([h, o])=> [h*S_H2, o*S_O2])), runRes = ()=> madeUp(R, areas(RUN));
  const keysOf = s => recs.map(r=> M.recKey(U, s, r, isS(r)));
  // a project of v630: its Standard's keys v630's own, its results taken, nothing wanted
  const v630 = { method: JSON.parse(JSON.stringify(G.DEFAULT_METHOD)), cal: M.calCopy(C.cal) };
  const k0 = [M.keyOf(U, run, G.DEFAULT_METHOD), M.keyOf(U, mini, G.DEFAULT_METHOD), M.keyOf(U, std, G.DEFAULT_METHOD, true)];
  M.loadResults(U, S.store, { [k0[0]]: runRes(), [k0[1]]: MINI_RES, [k0[2]]: stdRes() });
  M.restoreCard(U, S, C, withBytes(JSON.parse(JSON.stringify({ ...v630, cal: { files: [{ name: 'standards_TCD.csv', rawBytes: 'standards_TCD.csv', table: { name: 'standards.csv', rawBytes: 'standards.csv' }, levels: std.levels }] } }))));
  const std2 = C.cal.files[0];
  recs[2] = std2;
  assert.deepEqual([keysOf(C.method).map((k, i)=> k === k0[i]), M.wanted(U, S), [...M.usedKeys(U, S)].sort()], [[true, true, true], [], [...k0].sort()], 'v630\'s keys, nothing to integrate');
  assert.equal(canon(M.snapshotOf(U, C).method), canon(v630.method), 'written as v630 wrote it');
  // a method of the user's, split 2:1, the run put on it: pending, the run alone integrated again
  let m = I.withValue(I.withValue(I.withMethod(C.edit), 1, 'name', 'split 2:1'), 1, 'split', 2);
  assert.equal(M.takeEdit(U, S, C, m), true, 'a method with no file: nothing to integrate, applied');
  assert.equal(M.takeEdit(U, S, C, I.assigned(C.edit, [run.name], [], 1)), false, 'the run on it: pending');
  const ke = recs.map(r=> M.recKey(U, C.edit, r, isS(r)));
  assert.deepEqual([M.isPending(U, C), ke[0] !== k0[0], ke[1] === k0[1], ke[2] === k0[2]], [true, true, true, true], 'its key alone another');
  assert.deepEqual([I.vfOf(C.edit.methods[I.methodAt(C.edit, run)]), I.vfOf(C.edit.methods[I.methodAt(C.edit, mini)])], [0.25/(14*3/60), 15/28], 'two V/F');
  C.run = { m: M.clone(C.edit) };
  const w = M.wanted(U, S);
  assert.deepEqual(w.map(g=> [g.rec.name, g.key === ke[0], JSON.stringify(g.method.injection), G.loopTime(g.method.injection)]), [['run_TCD.csv', true, '{"loop":0.25,"column":14,"split":2,"purge":0}', 0.25/(14*3/60)]], 'the run alone, with its method\'s injection');
  // Integrate's swap: applied; both keys used; the run's state written with its method
  S.store.set(ke[0], runRes()); C.method = C.run.m; C.run = null;
  assert.deepEqual([M.isPending(U, C), M.wanted(U, S), [...M.usedKeys(U, S)].sort()], [false, [], [ke[0], k0[1], k0[2]].sort()]);
  const snap = M.snapshotOf(U, C);
  assert.equal(canon(snap.method.methods), canon({ list: [{ name: 'split 2:1', injection: { loop: 0.25, column: 14, split: 2, purge: 0 }, decl: 'n2', real: 'ar' }], files: { 'run_TCD.csv': 1 } }));
  assert.equal(M.setupKey(U, M.setupIn(U, JSON.parse(JSON.stringify(snap.method)))), M.setupKey(U, C.method), 'read back the same');
  // its split changed: its files alone (the run) again; mini's and the standards' kept
  M.takeEdit(U, S, C, I.withValue(C.edit, 1, 'split', 3)); C.run = { m: M.clone(C.edit) };
  assert.deepEqual(M.wanted(U, S).map(g=> g.rec.name), ['run_TCD.csv']);
  C.edit = M.clone(C.method); C.run = null;
  // a rename changes no key: applied at once
  assert.equal(M.takeEdit(U, S, C, I.withValue(C.edit, 1, 'name', 'A')), true);
  assert.deepEqual([C.method.methods[1].name, M.isPending(U, C)], ['A', false]);
  // the standards on Standard: Standard's files (mini) by them, the run (A, none) by its table's k, said
  const e = M.entriesOf(S), cv = (x, g)=> M.convAll(U, S, C, x, M.resOf(U, S, C, x.tcd).res)[g];
  assert.deepEqual([cv(e[1], 'h2').how, cv(e[0], 'h2').how, M.alertFacts(U, S, C).noStds, M.calMethods(S, C)], ['cal', 'transfer', ['A'], [0, 1]]);
  assert.equal(M.valuesFor(U, S, C, all[0]).how.h2, 'transfer', 'Analysis: the run by its table');
  assert.ok(M.calGasOf(U, S, C, 'h2', 0).L && !M.calGasOf(U, S, C, 'h2', 1).L, 'the lines: Standard\'s, none for A');
  assert.ok(H.calMethHtml(HU, M.calMethods(S, C), C.method.methods.map(x=> x.name), 1).includes('class="mode-chip plot-chip gci-meth-chip is-on" data-m="1"'));
  assert.equal(H.calMethHtml(HU, [0], ['Standard'], 0), '', 'one method: no chip');
  // the standards on A: integrated again with A's injection, then the run calibrated by them, mini by its table
  M.takeEdit(U, S, C, I.assigned(C.edit, [], [std2.name], 1)); C.run = { m: M.clone(C.edit) };
  const ws = M.wanted(U, S);
  assert.deepEqual(ws.map(g=> [g.rec.name, g.std]), [['standards_TCD.csv', true]], 'the standards alone');
  S.store.set(ws[0].key, stdRes()); C.method = C.run.m; C.run = null;
  assert.deepEqual([cv(e[0], 'h2').how, cv(e[1], 'h2').why, M.alertFacts(U, S, C).noStds], ['cal', 'no standards for H₂, and too few injections above the threshold to take the GC software\'s scale (k)', ['Standard']]);
  assert.match(H.levelRowsHtml(HU, S.gasOf, M.calRows(U, S, C), 0, 258, 341.6, C.method.methods.map(x=> x.name)), /<span class="gci-cal-meth"> · A<\/span>/);
  // a CSV row each its method's
  const csv = M.integrationCsv(U, S, C, e).split('\n');
  assert.ok(/;A;0\.250;14\.00;2\.00;0\.00;N2;Ar;268\.00;326\.00$/.test(csv[1]) && /;Standard;0\.250;14\.00;1\.00;0\.00;N2;Ar;268\.00;326\.00$/.test(csv[13]), csv[1] + '\n' + csv[13]);
  // A deleted: its files back on Standard, their keys v630's again (their results there still)
  M.takeEdit(U, S, C, I.withoutMethod(C.edit, 1));
  assert.deepEqual([C.edit.methods.length, recs.map(r=> M.recKey(U, C.edit, r, isS(r))).every((k, i)=> k === k0[i])], [1, true]);
  // the files gone let go of their methods: a file new to the card is on Standard
  C.edit = M.clone(C.method);
  S.ctx.all.splice(0, 1);
  assert.equal(M.prune(S, C), true);
  assert.deepEqual([C.method.files, C.edit.files, C.method.stds], [{}, {}, { 'standards_TCD.csv': 1 }]);
  assert.equal(M.prune(S, C), false, 'nothing more');
  // empty injection numbers kept so: no τ₁ prior, the engine handed none
  M.restoreCard(U, S, C, { method: { ...G.DEFAULT_METHOD, injection: { loop: null, column: null, split: null, purge: 0 } } });
  assert.deepEqual([M.engineOf(C.method, 0).injection, I.tauOf(C.method.methods[0])], [{ loop: null, column: null, split: null, purge: 0 }, null]);
  // the gases: Standard declared He, really He: τ₁'s centre at 1.40 V/F, every file to integrate again (one key more each)
  const he = I.withValue(I.withValue(M.setupIn(U, null), 0, 'decl', 'he'), 0, 'real', 'he');
  assert.deepEqual([G.loopTime(M.engineOf(he, 0).injection)/(15/28), M.keyOf(U, mini, M.engineOf(he, 0)) !== k0[1]], [1.4, true]);
  assert.equal(canon(M.setupOut(he).methods), canon({ gas: { decl: 'he', real: 'he' } }));
});

/* v624: a calibration's file judges each standard alone (the user's decision; to v623 its file a
   series, whose large O₂ standards set the threshold of the H₂ standards' trace of O₂): its
   results under a key of their own (a run's of the same bytes apart), its plan 19 noise fits a
   gas for each standard on its own; a standards' file with a large O₂ standard (its noise areas
   wide) beside an H₂ standard with a trace of O₂: the trace detected on its own threshold, where
   pooled it would not be; a run's file as in v623 (its key and its series' plan). */
test('a calibration\'s file: each standard judged alone by its own 19 noise fits, under a key of its own; a run\'s file as before (v624)', ()=>{
  const all = [ROWS[0]()], cards = [{ id: 1, type: 'integ' }], { S, card } = instance(all, cards), C = card(cards[0]);
  C.cal = M.calIn(U, { files: [{ name: 'standards_TCD.csv', rawBytes: BYTES['standards_TCD.csv'], table: { name: 'standards.csv', rawBytes: BYTES['standards.csv'] },
    levels: [{ h2: 0.05 }, { h2: 0.1 }, { h2: 0.2 }, { o2: 0.02 }, { o2: 0.05 }, { o2: 0.1 }] }] });
  const f = C.cal.files[0], run = all[0].mate, kStd = M.keyOf(U, f, DEF_E, true), kRun = M.keyOf(U, run, DEF_E);
  // the keys: a run's as before, a calibration's its own, the same bytes apart
  assert.equal(kRun, `${PAGE.bytesKey(BYTES['run_TCD.csv'])}|${G.ENGINE_ID}|${M.methodKey(U, DEF_E)}`);
  assert.equal(kStd, `${PAGE.bytesKey(BYTES['standards_TCD.csv'])}|${G.ENGINE_ID}|${PAGE.exactKey(['standards', ...JSON.parse(M.methodKey(U, DEF_E))])}`);
  assert.notEqual(M.keyOf(U, { rawBytes: BYTES['run_TCD.csv'] }, DEF_E, true), kRun);
  assert.deepEqual([M.isStd(C, f), M.isStd(C, run)], [true, false]);
  assert.deepEqual(M.wanted(U, S).map(g=> [g.rec.name, g.std, g.key === (g.std ? kStd : kRun)]), [['run_TCD.csv', false, true], ['standards_TCD.csv', true, true]]);
  assert.deepEqual([...M.usedKeys(U, S)].sort(), [kRun, kStd].sort());
  // the plans, on whole chromatograms (0–600 s, quiet either side of the window): each standard its own 19; a run's file the series'
  const t = Array.from({ length: 3001 }, (_, i)=> i/5), z = normal(77), P = [[400, 265], [3000, 334], [300, 310.1]].map(([A, mu])=> G.peakShape(t, shape(A, mu)));
  const col = (h2, o2)=>{ const H = G.peakShape(t, shape(h2, 287)), O = G.peakShape(t, shape(o2, 302)); return t.map((x, i)=> -5000 + 0.3*(x - 300) + G.step(x, -12, 305.6, 0.8) + H[i] + O[i] + P.reduce((q, p)=> q + p[i], 0) + z()); };
  const d = { t, cols: [col(2000, 40), col(0, 9000), col(1000, 0), col(0, 4000)] };
  assert.deepEqual(M.planOf({ key: 'std', d, method: DEF, std: true }), d.cols.map(()=> ({ fits: 19, own: true })), 'each standard: 19 of its own');
  assert.deepEqual(M.planOf({ key: 'run', d, method: DEF, std: false }), G.noisePlan(t, d.cols, DEF), 'a run\'s file: the series\' (v623)');
  assert.deepEqual(M.planOf({ key: 'run', d, method: DEF, std: false }).map(p=> p.fits), [20, 20, 20, 19]);
  // a standards' file as the engine gives it for that plan: an H₂ standard with a trace of O₂ (55 area, its noise ±5) beside large O₂ standards (their noise ±300)
  const R = rng(13), noise = sd => Array.from({ length: 19 }, ()=> sd*R.n());
  const res = madeUp(R, STD.map(([h, o])=> [h*S_H2, o*S_O2])).map((r, j)=> ({ ...r, own: true, gases: { h2: { ...r.gases.h2, noise: noise(5) }, o2: { ...r.gases.o2, area: j === 0 ? 55 : 20*r.gases.o2.area, noise: noise(j < 3 ? 5 : 300) } } }));
  M.loadResults(U, S.store, { [kStd]: res });
  const rows = M.calRows(U, S, C), o2 = rows[0].r.gases.o2;
  assert.deepEqual([o2.det, o2.area, o2.T], [true, 55, Math.max(...res[0].gases.o2.noise)], 'the trace of O₂ detected on its own threshold');
  assert.ok(rows.every((x, j)=> x.r.gases.o2.T === Math.max(0, ...res[j].gases.o2.noise)), 'each standard its own largest');
  assert.ok(rows.slice(3).every(x=> x.r.gases.o2.det) && rows.slice(3).every(x=> x.r.gases.h2.det === false), 'the O₂ standards\' O₂ detected, their H₂ not');
  // pooled, as a file of v623: the trace buried under the large standards' noise
  const pooled = G.decideSeries(res.map(r=> ({ ...r, own: false })));
  assert.ok(pooled[0].gases.o2.det === false && pooled[0].gases.o2.T > 100, `pooled: T ${pooled[0].gases.o2.T}`);
});

test('the markup: the instructions, the card\'s and the window\'s bodies, Windows, Peaks, the status, the alerts, the legends, the window\'s rows and lines, every name escaped', ()=>{
  const info = H.integInfo(PAGE.cardInfo(false, false));
  assert.ok(info.startsWith('The <b>Integration</b> card integrates again') && info.includes('<h4 class="instr-math-head">From the area to the concentration</h4>') && info.endsWith(PAGE.cardInfo(false, false)));
  assert.ok(H.CAL_INFO.startsWith('The standards come in pairs of files'));
  const body = H.cardHtml(HU, 'gc7');
  // (v578: Integrate, its words and progress, under Peaks over Calibration…; no status bar over the card)
  for (const id of ['gc7Status', 'gc7ProgWrap', 'gc7ProgBar', 'gc7Integrate', 'gc7Alerts', 'gc7Notice', 'gc7FileIdx', 'gc7Chrom', 'gc7Resid', 'gc7ChromLegend', 'gc7InjIdx', 'gc7Over', 'gc7OverLegend', 'gc7Method', 'gc7Values', 'gc7Cal', 'gc7Opts']) assert.ok(body.includes(`id="${id}"`), id);
  assert.ok(body.includes('class="txt-mini param-head aligned cap-title gci-head gci-win-head"') && !/gc7(Bar|Run|Stop)"/.test(body));
  const at = id => body.indexOf(`id="${id}"`);
  assert.ok(at('gc7Values') < at('gc7Status') && at('gc7Status') < at('gc7ProgWrap') && at('gc7ProgWrap') < at('gc7Integrate') && at('gc7Integrate') < at('gc7Cal'), 'under Peaks, over Calibration…');
  // (v631: Options… beside Calibration…, in one row)
  assert.ok(body.includes('<div class="gci-btns"><button type="button" class="btn plot-action-btn gci-cal" id="gc7Cal"') && at('gc7Cal') < at('gc7Opts') && body.includes('>Options…</button></div>'));
  assert.ok(body.includes('<div id="gc7Status" class="txt-meta rv-status gci-status" role="status"></div>') && body.includes('<div id="gc7ProgWrap" class="rv-prog" style="display:none"><div id="gc7ProgBar"></div></div>')
    && body.includes('<div class="rv-btns"><button type="button" class="btn gci-integ" id="gc7Integrate">Integrate</button></div>'), 'the Rietveld card\'s component');
  const cal = H.calHtml(HU, 'gc7');
  for (const s of ['id="gc7CalTitle"', 'id="gc7CalChrom"', 'id="gc7CalResid"', 'id="gc7CalLegend"', '<option value="%mol">%mol</option><option value="ppm">ppm</option>', 'gci-cal-levels', 'id="gc7CalStatus" class="txt-meta rv-status gci-cal-status"', 'id="gc7CalIntegrate"']) assert.ok(cal.includes(s), s);
  assert.ok(cal.indexOf('gci-cal-levels') < cal.indexOf('id="gc7CalIntegrate"'), 'under the standards\' table');
  const gasOf = M.gasTable(U, GASES).gasOf, noInj = x => ['loop', 'column', 'split'].reduce((y, k)=> I.withValue(y, 0, k, null), x);
  const m = M.setupIn(U, { windows: [{ key: 'H2O2', from: 264, to: 331 }] });
  const mh = H.methodHtml(HU, gasOf, { ...m, windows: [{ ...m.windows[0], key: 'K<b>', peaks: m.windows[0].peaks.map(pk=> pk.gas ? pk : { ...pk, name: 'S<1>' }) }] }, [{ w: { key: 'a <i>', from: 1, to: 2 }, z: { name: 'z', from: 1, to: 2 } }]);
  // (v571: the windows' intrusions a compact warning, G08; a window not taken its rule in red
  // under it, C19 and G11; v578: a window named by its gases, H₂-O₂, its gases' peaks too, the
  // others as they are)
  /* v627–v630: under the windows and their warning, the GC method's injection's four fields; v631 a
     line of the card's injection methods instead (their numbers in the Options window), each its
     name and V/F as shown (v628's default, the user's standard method: 0.536 s), τ₁'s centre beside
     it where the gases make it another, no τ₁ prior where a number is empty; whole in its tooltip */
  const injHtml = t => `<div class="gci-inj" title="Injection: ${t}"><span class="gci-inj-name">Injection</span><span class="gci-inj-sum">${t}</span></div>`;
  const injStd = injHtml('Standard (V/F 0.536 s)');
  assert.ok(mh.includes('<span class="gci-win-name">H₂-O₂ fit</span>') && mh.includes('aria-label="H₂-O₂ window from (s)"') && mh.includes('aria-label="H₂-O₂ window to (s)"') && mh.includes('value="264"')
    && mh.endsWith('<div class="alert warn compact gci-flag">⚠ The a &lt;i&gt; window (1–2 s) reaches z (1–2 s), which its model has no peak for: the fit degrades there.</div>' + injStd), mh);
  const none = H.methodHtml(HU, gasOf, I.withValue(m, 0, 'split', null), []);
  assert.ok(none.endsWith(injHtml('Standard (no τ₁ prior)')), none);
  const two = I.withValue(I.withValue(I.withValue(I.withMethod(m), 1, 'split', 2), 1, 'name', 'A <2>'), 1, 'real', 'he');
  assert.ok(H.methodHtml(HU, gasOf, two, []).endsWith(injHtml('Standard (V/F 0.536 s) · A &lt;2&gt; (V/F 0.357 s, τ₁ 0.344 s)')), 'two methods, the second He for N₂: τ₁ at V/F × 1.40/1.454');
  assert.equal(H.injText(I.withValue(two, 1, 'decl', 'he')), 'Standard (V/F 0.536 s) · A <2> (V/F 0.357 s, τ₁ 0.5 s)', 'declared as it is: τ₁ at 1.40 V/F');
  /* v581: the window's red rule and its edge in a neighbour named as Windows names it (H₂-O₂),
     not by its key (H2O2); a window of no gas by its key. */
  const ins = M.intrusions(m), wh = H.methodHtml(HU, gasOf, m, ins);
  assert.deepEqual([ins.length, ins.every(x=> x.w === m.windows[0])], [2, true]);
  assert.ok(ins.every(x=> wh.includes(H.intrusionText(gasOf, x))) && wh.includes('⚠ The H₂-O₂ window (264–331 s) reaches ') && !wh.includes('H2O2'), wh);
  assert.equal(H.tooShortText(gasOf, m.windows[0]), 'The H₂-O₂ window must start at least 5 s before it ends.');
  assert.equal(H.intrusionText(gasOf, { w: { key: 'K', from: 1, to: 9 }, z: { name: 'Z', from: 2, to: 3 } }), 'The K window (1–9 s) reaches Z (2–3 s), which its model has no peak for: the fit degrades there.');
  assert.ok(mh.includes('H₂ 287.3 · O₂ 302.3 · S&lt;1&gt; 310.2') && !mh.includes('field-rule'), mh);
  const nogas = H.methodHtml(HU, gasOf, { ...m, windows: [{ key: 'K<b>', from: 1, to: 9, peaks: [{ name: 'X2', t: 3 }] }] }, []);
  assert.ok(nogas.includes('<span class="gci-win-name">K&lt;b&gt; fit</span>') && nogas.includes('X2 3.0'), 'no gas: its key, its peaks as they are');
  const refused = H.methodHtml(HU, gasOf, m, [], { wi: 0, text: H.tooShortText(gasOf, { key: 'K<b>' }) });
  assert.ok(refused.endsWith('</div><p class="field-rule gci-win-rule" role="alert">The K&lt;b&gt; window must start at least 5 s before it ends.</p>' + injStd) && !refused.includes('alert warn'), refused);
  assert.equal(H.methodHtml(HU, gasOf, m, [], { wi: 1, text: 'x' }).includes('field-rule'), false, 'the rule under its own window');
  // Peaks
  assert.equal(H.valuesHtml(HU, gasOf, null), '');
  assert.equal(H.valuesHtml(HU, gasOf, { wait: true }), '<p class="txt-meta">Not integrated yet.</p>');
  assert.equal(H.valuesHtml(HU, gasOf, { error: 'a <b>' }), '<div class="alert warn compact gci-flag">⚠ Not integrated: a &lt;b&gt;</div>');
  const conv = { h2: { how: 'transfer', k: 41234.567, n: 12, f: A => A }, o2: { why: 'none <x>' } };
  const vh = H.valuesHtml(HU, gasOf, { R: {}, conv, gs: ['h2'], unitOf: ()=> '%mol', units: ['%mol'], tUnit: '%mol', aligned: true, keys: ['h2', 'o2'], fl: ['χ²ᵣ <9>'],
    rows: [{ g: 'h2', x: { area: 1234.5678, sd: 2.345, tApex: 287.345, chi2r: 5.5 }, shown: 0.123456, tShown: 0.12, off: true }] });
  assert.ok(vh.includes('<td class="gci-bad" title="Out of proportion with the GC table">1234.6 ± 2.3</td>') && vh.includes('<td>287.35</td><td class="gci-bad">5.50</td><td>0.1235</td><td>0.1200</td>'));
  assert.ok(vh.includes('Conc. and GC table in %mol.') && vh.includes('Concentration from the GC software\'s scale (k): k = 41235 area per %mol (H<sub>2</sub>, median of 12 injections).'));
  // (v571: suspicious, a compact warning, G08; the previous method's said by the notice alone, G10)
  assert.ok(vh.includes('<div class="alert warn compact gci-flag">⚠ Suspicious: χ²ᵣ &lt;9&gt;</div>') && vh.endsWith('O₂: none &lt;x&gt;.</p>') && !vh.includes('previous method'));
  // the status, the alerts, the notices, the legends
  const st = { job: { done: 2, total: 5, name: 'a<b>' }, failed: 'f<x>' };
  // (v578: the words alone, the progress Integrate's own bar, utils.js runProgress; to v577 a bar in the line)
  assert.equal(H.statusHtml(HU, gasOf, { st, state: 'running', pct: 40 }), '<span>Integrating… 2 / 5 chromatograms · a&lt;b&gt;</span>');
  // (v571: a run that failed, a compact error, C17; v578: windows edited, the ones the results
  // come from named, facts alone (R1–R4); a Stop says what is left and what is edited)
  // (v628: the method's injection the default's, named with its windows)
  const ed = { st, m, pending: true }, from = 'H₂-O₂ fit 264–331 s, injection 0.25 mL at 14 mL/min, split 1:1, purge 0 mL/min';
  assert.deepEqual(['failed', 'stopped', 'left', 'done', 'none'].map(s=> H.statusHtml(HU, gasOf, { st, left: 1, state: s })), ['<div class="alert bad compact">✕ The integration failed: f&lt;x&gt;.</div>', '<span>Stopped: 1 chromatogram not integrated.</span>',
    '<span>1 chromatogram to integrate.</span>', '', '<span class="txt-meta">No raw chromatograms (TCD) loaded: drop them beside their tables.</span>']);
  assert.deepEqual([H.statusHtml(HU, gasOf, { ...ed, state: 'pending', left: 0 }), H.statusHtml(HU, gasOf, { ...ed, state: 'stopped', left: 0 }), H.statusHtml(HU, gasOf, { ...ed, state: 'stopped', left: 3 }, ' of the standards')],
    [`<span>The results shown come from ${from}, not from these windows.</span>`, `<span>Stopped: the results shown come from ${from}, not from these windows.</span>`,
      `<span>Stopped: 3 chromatograms of the standards not integrated; the results shown come from ${from}, not from these windows.</span>`]);
  assert.ok(['pending', 'stopped', 'left', 'running'].every(s=> !/[!—]|v\d{3}/.test(H.statusHtml(HU, gasOf, { ...ed, state: s, left: 2 }))), 'R4: no "!", no "—", no version');
  assert.equal(H.windowsText(gasOf, { ...noInj(m), windows: [{ key: 'A<', from: 1, to: 2 }, m.windows[0]] }), 'A< fit 1–2 s, H₂-O₂ fit 264–331 s');
  // (v627: the injection the results come from, where it has one)
  assert.equal(H.windowsText(gasOf, I.withValue(m, 0, 'split', 2)), 'H₂-O₂ fit 264–331 s, injection 0.25 mL at 14 mL/min, split 2:1, purge 0 mL/min');
  // (v631: each injection method by its name where there are more than Standard, its gases where not N₂ declared for argon)
  assert.equal(H.windowsText(gasOf, I.withValue(I.withValue(I.withMethod(m), 1, 'split', 2), 1, 'real', 'he')),
    'H₂-O₂ fit 264–331 s, Standard 0.25 mL at 14 mL/min, split 1:1, purge 0 mL/min; Method 2 0.25 mL at 14 mL/min, split 2:1, purge 0 mL/min, N₂ declared for He');
  assert.equal(H.windowsText(gasOf, m), from, 'the default\'s');
  assert.equal(H.windowsText(gasOf, noInj(m)), 'H₂-O₂ fit 264–331 s', 'none: the windows alone');
  // Integrate's tooltip, every state
  assert.deepEqual([{ state: 'running' }, { state: 'pending', pending: true }, { state: 'stopped', left: 2 }, { state: 'done' }].map(H.integrateTitle), ['Stop the integration: what is shown stays as it is',
    'Integrate every file and standard with the windows as edited: all of it changes at once when they are done', 'Integrate the chromatograms not integrated yet', 'Every chromatogram is integrated with these windows']);
  const e = { label: 'L<b>', n: 1, tcd: { name: 't<i>' }, d: { error: 'e<>' } };
  const ah = H.alertsHtml(HU, gasOf, { errs: [e], warn: [{ kind: 'read', e, note: 'line 5, <empty>: left out.' }, { kind: 'alone', e }, { kind: 'out', e, g: 'o2', out: 2, n: 5, lo: 0.02, hi: 0.1, below: true, L: { intercept: -123.456 } }], noStds: [] });
  for (const s of ['t&lt;i&gt;: e&lt;&gt;', '⚠ Raw chromatograms to check:<br>t&lt;i&gt;: line 5, &lt;empty&gt;: left out.<br>L&lt;b&gt;: no GC table: shown here, left out of Analysis, with no injection times.<br>L&lt;b&gt;: 2 of 5',
    'L&lt;b&gt;: 2 of 5 injections\' O<sub>2</sub> outside the standards\' range (0.02–0.1 %mol): extrapolated, below the lowest standard, where the intercept (-123.5) weighs most.']) assert.ok(ah.includes(s), s);
  // (v645: raw chromatograms with no table to check here too, as under the drop zone; v567–v644 a
  // grey line; the GC software's scale said by the Production Rate cards)
  assert.ok(ah.endsWith('most.</div>') && !ah.includes('software') && !ah.includes('txt-meta'), ah);
  /* several with no table, one closed group of the box, its summary the issue and how many, their
     names inside (alerts.js groupedLines); one, a line of its own (above) */
  const alone = ['a<1>', 'b'].map(label=> ({ kind: 'alone', e: { label } }));
  const gh = H.alertsHtml(HU, gasOf, { errs: [], warn: [{ kind: 'read', e, note: 'n.' }, ...alone], noStds: [] });
  assert.ok(gh.startsWith('<div class="alert warn compact">⚠ Raw chromatograms to check:<br>t&lt;i&gt;: n.<details class="alert-group" data-group=') && gh.split('<details').length === 2 && !gh.includes(' open>')
    && gh.endsWith('><summary>No GC table: shown here, left out of Analysis, with no injection times (2 files).</summary><ul class="alert-group-list"><li>a&lt;1&gt;</li><li>b</li></ul></details></div>'), gh);
  assert.equal(H.alertsHtml(HU, gasOf, { errs: [], warn: [], noStds: [] }), '');
  /* v631: the injection methods with files and no standards of their own, while another has some:
     their files take the GC software's scale (k), said in an info box */
  assert.equal(H.alertsHtml(HU, gasOf, { errs: [], warn: [], noStds: ['A<1>'] }), boxHtml('info', 'Standards count only for the files of their own injection method: A&lt;1&gt; has none of its own, so its files&#39; concentrations come from the GC software&#39;s scale (k) of their tables.', 'gci-nostds'));
  assert.equal(H.noStdsText(['A', 'B', 'C']), 'Standards count only for the files of their own injection method: A, B and C have none of their own, so their files\' concentrations come from the GC software\'s scale (k) of their tables.');
  // (v571: the card's boxes compact, with no ×, G07)
  assert.ok(ah.startsWith('<div class="alert bad compact">✕ Raw chromatograms that could not be read:<br>t&lt;i&gt;: e&lt;&gt;</div><div class="alert warn compact">⚠ Raw chromatograms to check:<br>') && !ah.includes('alert-dismiss'), ah);
  assert.deepEqual(['The integration failed', 'The integration worker failed.', 'out of memory', '', null].map(H.failedText),
    ['The integration failed.', 'The integration worker failed.', 'The integration failed: out of memory.', 'The integration failed.', 'The integration failed.']);
  const o = { d: { error: 'bad<' }, file: 'f<', what: 'w<' };
  // (v578: no "previous method's" notice any more)
  assert.deepEqual([H.pairNotice(HU, o, { fail: 'read' }), H.pairNotice(HU, { d: null }, { fail: 'read' }), H.pairNotice(HU, o, { fail: 'empty' }), H.pairNotice(HU, o, { r: null, R: {} }), H.pairNotice(HU, o, { r: {}, R: {} })],
    [boxHtml('bad', 'f&lt;: bad&lt;'), '', boxHtml('warn', 'w&lt;: no point in the windows.'), boxHtml('info', 'w&lt;: not integrated yet: the model is drawn once it is.'), '']);
  assert.equal(H.chromLegendHtml(HU, [['#1', 'a<', ''], ['#2', 'b', 'mk-dots']]), '<span><i style="background:#1"></i>a&lt;</span><span><i class="mk-dots" style="color:#2"></i>b</span><span><i class="mk-box gci-mk-nb"></i>peaks the model leaves out</span>');
  assert.equal(H.ovGasHtml(gasOf, ['h2', 'o2'], 'o2'), '<button type="button" class="mode-chip plot-chip gci-ov-chip" data-g="h2" aria-pressed="false" title="Show H₂ (one gas at a time)">H<sub>2</sub></button><button type="button" class="mode-chip plot-chip gci-ov-chip is-on" data-g="o2" aria-pressed="true" title="Show O₂ (one gas at a time)">O<sub>2</sub></button>');
  assert.ok(H.ovYHtml(HU, { mode: 'area', c: null, G: gasOf('h2') }).includes('title="No calibration of H₂ and no table to take a scale from" disabled>Conc.</button>'));
  assert.equal(H.overLegendHtml({ G: gasOf('h2'), bad: [false, true], nd: [false, false], table: [1], mode: 'area' }, '#f', '#b'), '<span><i class="gci-mk gci-mk-dot" style="color:#f"></i>H₂ fit</span><span><i class="gci-mk gci-mk-dot" style="color:#b"></i>suspicious</span><span><i class="gci-mk gci-mk-x"></i>GC table × k</span>');
  // (v623: a ring for those not detected)
  assert.equal(H.overLegendHtml({ G: gasOf('h2'), bad: [false, false], nd: [true, false], table: null, mode: 'area' }, '#f', '#b'), '<span><i class="gci-mk gci-mk-dot" style="color:#f"></i>H₂ fit</span><span><i class="gci-mk gci-mk-ring" style="color:#f"></i>not detected (0)</span>');
  // the window's files, status, rows, fit, lines (v588: no box of a calibration of no table, none being kept)
  assert.equal(H.dropAlertHtml(HU, []), '');
  assert.equal(H.dropAlertHtml(HU, [lineItem('a<b', 'why')], ['c<']), PAGE.alertHtml('bad', 'Not loaded:', ['a&lt;b: why.']) + PAGE.alertHtml('info', 'Already loaded, not loaded again:', ['c&lt;.']));
  // (v615: what the reading of raw chromatograms loaded said, to check, between the two)
  assert.equal(H.dropAlertHtml(HU, [lineItem('a<b', 'why')], ['c<'], [lineItem('d<', 'line 5, empty: left out')]), PAGE.alertHtml('bad', 'Not loaded:', ['a&lt;b: why.'])
    + PAGE.alertHtml('warn', 'Loaded, to check:', ['d&lt;: line 5, empty: left out.']) + PAGE.alertHtml('info', 'Already loaded, not loaded again:', ['c&lt;.']));
  // (v618: the files' rows the module's list's, utils.js renderUnifiedFileList, which escapes them: their names as they are)
  const b1 = new Uint8Array([1]), b2 = new Uint8Array([2]);
  assert.deepEqual([M.calListRow({ name: 'f<1>.csv', rawBytes: b1, levels: [], table: { name: 't&.csv', rawBytes: b2 } }), M.calListRow({ name: 'g".csv', rawBytes: b1, label: 'G', included: false })],
    [{ name: 't&.csv', label: 't&', rawFiles: [{ name: 't&.csv', bytes: b2 }, { name: 'f<1>.csv', bytes: b1 }] }, { name: 'g".csv', label: 'G', included: false, rawBytes: b1 }]);
  assert.ok(!cal.includes('gci-cal-warn') && !H.CAL_INFO.includes('named by column'), 'no box for it');
  /* The window's run line (v578: its Integrate the card's): the card's run, failure and windows;
     its standards' counts; stopped, nothing running, never "Integrating" (v569); all integrated,
     how many (to v577 a line beside the unit, "No standards…" with none: now nothing). */
  const cs = (state, left, rows, o = {})=> H.calStatusHtml(HU, gasOf, { st, m, pending: false, left: 9, state, ...o }, left, rows);
  assert.deepEqual([cs('running', 3, 6), cs('failed', 3, 6), cs('pending', 0, 6, { pending: true }), cs('stopped', 3, 6), cs('stopped', 1, 6), cs('stopped', 0, 6), cs('stopped', 0, 6, { pending: true }), cs('left', 3, 6), cs('left', 0, 1), cs('done', 0, 6), cs('none', 0, 6)],
    ['<span>Integrating… 2 / 5 chromatograms · a&lt;b&gt;</span>', '<div class="alert bad compact">✕ The integration failed: f&lt;x&gt;.</div>', `<span>The results shown come from ${from}, not from these windows.</span>`,
      '<span>Stopped: 3 chromatograms of the standards not integrated.</span>', '<span>Stopped: 1 chromatogram of the standards not integrated.</span>', '<span>6 chromatograms integrated.</span>',
      `<span>Stopped: the results shown come from ${from}, not from these windows.</span>`, '<span>3 chromatograms of the standards to integrate.</span>', '<span>1 chromatogram integrated.</span>', '<span>6 chromatograms integrated.</span>', '<span>6 chromatograms integrated.</span>']);
  assert.equal(H.levelRowsHtml(HU, gasOf, [], 0, 0, 1), '<tr><td colspan="8" class="txt-meta">Drop the standards\' GC table and its raw chromatograms above.</td></tr>');
  const d = { t: [0, 0.5, 1, 1.5, 2], cols: [[1, 2, 3, 2, 1]] };
  const row = { f: { name: 'f<', table: { name: 't>' } }, fi: 0, j: 0, d, lv: { h2: 0.05, o2: null, on: false }, r: { error: 'x' }, name: 'n<b>' };
  const lh = H.levelRowsHtml(HU, gasOf, [row], 0, 0, 2);
  // (v585: the levels named H₂ and O₂, as the window's display names them, to v584 "H2", "O2"; a
  // row focusable, with a menu of its Use: gc-integ.js wireCalEdits)
  for (const s of ['class="peak-row selected is-excluded" data-row="0" tabindex="-1" aria-haspopup="menu"', '<td class="gci-cal-src gci-bad" title="n&lt;b&gt; (t&gt;, f&lt;, column 1)"><span class="gci-cal-name">n&lt;b&gt;</span>', '<td class="gci-cal-a">…</td>',
    'data-g="h2" value="0.05" aria-label="H₂ concentration of n&lt;b&gt;"', 'data-g="o2" value="" aria-label="O₂ concentration of n&lt;b&gt;"', 'data-g="on" aria-label="Use n&lt;b&gt;"', '<polyline points="0.0,21.0 36.0,1.0 72.0,21.0"']) assert.ok(lh.includes(s), s);
  assert.ok(!/aria-label="[HO]2 /.test(lh), 'no H2 nor O2');
  assert.equal(H.thumbHtml(d, 0, 0, 2), '<svg class="gci-thumb" viewBox="0 0 72 22" width="72" height="22" aria-hidden="true"><polyline points="0.0,21.0 36.0,1.0 72.0,21.0" fill="none" stroke="currentColor" stroke-width="1"/></svg>');
  // (v571: what makes the standard suspicious, the card's compact warning under its line, G09)
  assert.equal(H.calFitHtml(HU, gasOf, ['h2', 'o2'], { r: { gases: { h2: { area: 1234.5, sd: 1.2, chi2r: 5 } }, windows: [{ key: 'A', chi2r: 5 }] } }), 'H<sub>2</sub>: area 1234.5 ± 1.2, χ²<sub>r</sub> 5.00<div class="alert warn compact gci-flag">⚠ Suspicious: χ²ᵣ 5.00, above 4</div>');
  assert.equal(H.calFitHtml(HU, gasOf, ['h2'], null), '');
  const fits = H.calFitsHtml(HU, gasOf, ['h2', 'o2'], 'gc7', { h2: false, o2: true });
  assert.ok(fits.includes('id="gc7Calh2"') && fits.includes('data-dl-name="GC_calibration_O2.svg"') && fits.includes('class="mode-chip plot-chip gci-zero-chip is-on" data-g="o2" data-zero="1"'));
  assert.equal(H.calStatsHtml(HU, gasOf, 'o2', { pts: [] }, '%mol', false), '<p class="txt-meta">No standard for O<sub>2</sub>: each pair takes the GC software\'s scale (k).</p>');
  assert.equal(H.calStatsHtml(HU, gasOf, 'o2', { pts: [1], xs: [0.1], L: null }, '%mol', false), '<p class="txt-meta">1 standard at one concentration: a free intercept needs two concentrations at least; a zero intercept fits one.</p>');
  const L = { slope: 40000.123, intercept: -12.3456, r2: 0.999876, n: 3, residuals: [{ conc: 0.1, area: 4100, fitted: 4000 }, { conc: 0.05, area: 1900, fitted: 2000 }, { conc: 0.1, area: 4000, fitted: 4000 }] };
  const sh = H.calStatsHtml(HU, gasOf, 'h2', { pts: [1, 2, 3], xs: [0.1, 0.05, 0.1], L }, 'p<m', true);
  assert.ok(sh.startsWith('<p class="gci-cal-line">slope <b>40000.1</b> area/p&lt;m, intercept <b>-12.346</b> (fixed), R² = <b>0.99988</b>, n = 3</p>'));
  assert.ok(sh.includes('<tr><td>0.05</td><td>1</td><td>1900</td><td>2000</td><td class="gci-bad">-5.00 %</td></tr><tr><td>0.1</td><td>2</td><td>4050</td><td>4000</td><td class="">+1.25 %</td></tr>'));
});

/* ---- Cases as v559's gc-integ.js gave them ----
   Random rows of the list, an Integration card (beside a Production Rate card or not)
   with a state of every version or malformed and results (the engine's, made up, v544's,
   malformed), then eight steps each, done as gc-integ.js does them (its wiring, in short,
   below); after the state and each step, what the card shows and gives (outputs). Their
   digests: tests/golden/integmodel.json. */
const DROPS = ['standards.csv', 'standards_TCD.csv', 'stds2.csv', 'stds2_TCD.csv', 'old.csv', 'old (2).csv', 'lone_TCD.csv', 'run.csv', 'broken_TCD.csv', 'notext.csv', 'nothing.csv'];
export function caseOf(n){
  const R = rng(5600 + n), u = R.u, pick = a => a[Math.floor(u()*a.length)], int = (a, b)=> a + Math.floor(u()*(b - a + 1));
  const junk = ()=> pick([null, 'x', -1, 0, [], {}, true]);
  const rows = Array.from({ length: int(1, 6) }, ()=> int(0, ROWS.length - 1));
  const lv = ()=> ({ h2: pick([0.05, 0.1, 0.2, null, 'x']), o2: pick([0.02, 0.05, null, -1]), on: u() < 0.85 });
  const files = [];
  if (u() < 0.5) files.push({ name: 'standards_TCD.csv', rawBytes: 'standards_TCD.csv', levels: Array.from({ length: int(0, 7) }, ()=> u() < 0.1 ? junk() : lv()), ...(u() < 0.8 ? { table: { name: 'standards.csv', rawBytes: 'standards.csv' } } : {}) });
  if (u() < 0.3) files.push({ name: 'old (1)_TCD.csv', rawBytes: 'old (1)_TCD.csv', levels: [lv(), lv()] });
  if (u() < 0.1) files.push(junk());
  const state = u() < 0.08 ? junk() : { method: u() < 0.1 ? junk() : { windows: [{ key: 'H2O2', from: pick([268, 270, 264, 'a']), to: pick([326, 331, 200]) }], ...(u() < 0.2 ? { trapezoid: {} } : {}) },
    cal: u() < 0.1 ? junk() : { unit: pick(['%mol', 'ppm', 'x']), zero: { h2: u() < 0.3, o2: u() < 0.5 }, files }, ovGas: pick([['h2'], ['o2'], ['o2', 'h2'], 'o2', null]), ovY: pick(['conc', 'area', 'x']) };
  const steps = Array.from({ length: 8 }, ()=>{
    const op = pick(OPS);
    if (op === 'sel' || op === 'inj' || op === 'row' || op === 'del') return [op, int(0, 11)];
    if (op === 'stepFile' || op === 'stepK') return [op, pick([-1, 1])];
    if (op === 'gas') return [op, pick(['h2', 'o2', 'co2'])];
    if (op === 'y') return [op, pick(['area', 'conc', 'x'])];
    if (op === 'edge') return [op, pick(['from', 'to']), pick(['270', '268', '264', '326', '331', '331,0', 'abc', '', '300', '322'])];
    if (op === 'drop') return [op, Array.from({ length: int(1, 3) }, ()=> pick(DROPS)).concat(u() < 0.5 ? pick([['standards.csv', 'standards_TCD.csv'], ['stds2.csv', 'stds2_TCD.csv'], ['old.csv']]) : [])];
    if (op === 'level') return [op, int(0, 11), pick(['h2', 'o2', 'on']), pick(['0.05', '0,1', '', '-1', 'x', '0.2', '0.02', ' 0.1 '])];
    if (op === 'unit') return [op, pick(['%mol', 'ppm', 'zz'])];
    if (op === 'zero') return [op, pick(['h2', 'o2', 'co2']), u() < 0.5];
    if (op === 'include') return [op, int(0, 6), u() < 0.5];
    if (op === 'load') return [op, int(1, 1e6)];
    if (op === 'restore') return [op, u() < 0.5 ? state : { method: { windows: [{ key: 'H2O2', from: 270, to: 326 }] }, ovGas: ['o2'] }];
    if (op === 'showNext') return [op, pick([{ file: pick(['run_TCD.csv', 'mini_TCD.csv', 'x']), k: pick([0, 2, -1, 1.5]) }, null])];
    return [op];
  });
  // (the case's open: at least one step in three)
  return { rows, results: int(1, 1e6), state, steps };
}
/* And four scenes: a calibration of v544–v548 (no table: none from v588; to v587 named by the
   table dropped after) and standards added after it; methods
   changed, refused and reset (v578: edited, pending, the results the method's applied);
   rows of every kind chosen, left out and unpaired; windows edited, applied (Integrate's
   swap), a state put back with windows pending, applied again and reset (v578). */
const SCENES = [
  { rows: [0], results: -1, state: { cal: { files: [{ name: 'old (1)_TCD.csv', rawBytes: 'old (1)_TCD.csv', levels: [{ h2: 0.05 }, { h2: 0.1 }, { o2: 0.02 }, { o2: 0.05 }] }] } },
    steps: [['open'], ['row', 2], ['drop', ['standards.csv', 'standards_TCD.csv']], ['level', 4, 'h2', '0,05'], ['level', 5, 'h2', '0.1'], ['level', 6, 'h2', '0.2'], ['level', 7, 'o2', '0.02'],
      ['drop', ['old (2).csv']], ['drop', ['old.csv']], ['unit', 'ppm'], ['zero', 'o2', true], ['level', 8, 'on'], ['row', 1], ['del', 1], ['close']] },
  { rows: [2, 0, 3, 4], results: -2, state: null,
    steps: [['sel', 1], ['inj', 4], ['edge', 'from', '270'], ['gas', 'o2'], ['y', 'area'], ['edge', 'from', '322'], ['edge', 'to', 'abc'], ['stepK', -1], ['stepFile', 1], ['reset'],
      ['showNext', { file: 'mini_TCD.csv', k: 2 }], ['inj', 1], ['clear']] },
  { rows: [5, 4, 6, 7, 9, 1, 8], results: -3, state: { ovGas: ['o2'], ovY: 'area' },
    steps: [['sel', 0], ['sel', 1], ['sel', 3], ['sel', 5], ['include', 0, false], ['unpair'], ['sel', 2], ['include', 0, true], ['sel', 6], ['inj', 10]] },
  { rows: [0, 2], results: -2, state: null,
    steps: [['edge', 'from', '270'], ['gas', 'o2'], ['open'], ['apply'], ['edge', 'to', '331'], ['close'],
      ['restore', { method: { windows: [{ key: 'H2O2', from: 270, to: 326 }] }, edit: { windows: [{ key: 'H2O2', from: 268, to: 331 }] } }], ['apply'], ['reset'], ['apply']] },
];
// Every case: the 60 random ones, then the scenes.
export const allCases = ()=> [...Array.from({ length: 60 }, (_, n)=> caseOf(n)), ...SCENES];
const OPS = ['sel', 'inj', 'stepFile', 'stepK', 'gas', 'y', 'edge', 'edge', 'reset', 'open', 'open', 'close', 'drop', 'drop', 'level', 'level', 'level', 'row', 'unit', 'zero', 'del', 'load', 'include', 'unpair', 'restore', 'showNext', 'clear'];
// (bytes named in a case's state, as a project holds them)
export const withBytes = s => JSON.parse(JSON.stringify(s), (k, v)=> k === 'rawBytes' && typeof v === 'string' ? BYTES[v] : v);
// The results put in: made up and the engine's, some under v544's keys (the method's trapezoids,
// no engine's id: to v587 read as v545's, from v588 none), some malformed.
// (a negative seed: every file's results, as they are)
export function resultsOf(seed){
  const R = rng(Math.abs(seed)), out = resultsFor(R, seed < 0);
  if (seed < 0) return out;
  for (const k of Object.keys(out)) if (R.u() < 0.2){
    const i = k.indexOf('|'), a = JSON.parse(k.slice(k.indexOf('|', i + 1) + 1)), m = JSON.parse(a[a.length - 1]);
    m.trapezoid = { on: 1 }; m.fit.spikes.roundsTrapezoid = 3; a[a.length - 1] = JSON.stringify(m);
    out[k.slice(0, i + 1) + U.exactKey(a)] = out[k].map(x=> x && x.gases ? { ...x, gases: Object.fromEntries(Object.entries(x.gases).map(([g, v])=> [g, { ...v, trap: 1 }])) } : x); delete out[k];
  }
  if (R.u() < 0.3) out.x = [{ gases: 5, windows: [] }];
  return out;
}

// gc-integ.js's wiring of a case, in short: the instance S, its card C, its window W.
export function caseEnv(c){
  const all = c.rows.map(i=> ROWS[i]()), cards = [{ id: 3, type: 'integ', name: 'Integ <1>' }];
  const { S, card } = instance(all, cards), C = card(cards[0]);
  return { S, C, W: { open: false, alerts: '', rows: [] }, all };
}
const renderSel = (S, C)=>{ const e = M.curOf(S, C); if (e){ C.selName = e.name; if (C.selK >= e.n) C.selK = Math.max(0, e.n - 1); } return e; };
// (v578: windows edited, pending; applied by Integrate's swap, its run's windows the card's: 'apply')
// (v581: on a card with no result of the windows applied, applied as they are: takeEdit)
function setMethod(S, C, m){ if (M.tooShort(m) || M.setupKey(U, M.setupIn(U, M.setupOut(m), C.edit)) === M.setupKey(U, C.edit)) return; M.takeEdit(U, S, C, m); }
export function step(E, [op, a, b, x]){
  const { S, C, W, all } = E;
  const calChanged = ()=> C.valuesKept.clear();
  if (op === 'sel'){ const f = M.entriesOf(S)[a]; if (f){ C.selName = f.name; C.selK = 0; } }
  else if (op === 'inj'){ const e = M.curOf(S, C); if (e && e.n) C.selK = a % e.n; }
  else if (op === 'stepFile') M.stepFile(S, C, a);
  else if (op === 'stepK') M.stepK(S, C, a);
  else if (op === 'gas'){ if (S.GAS[a] && a !== C.ovGas) C.ovGas = a; }
  else if (op === 'y'){ if (a !== C.ovY) C.ovY = U.oneOf(a, ['conc', 'area']); }
  else if (op === 'edge'){ const v = fieldNum(b), m = M.clone(C.edit); if (v != null){ m.windows[0][a] = v; setMethod(S, C, m); } }
  else if (op === 'reset') setMethod(S, C, M.defaultWindows(C.edit));
  else if (op === 'apply'){ C.method = M.clone(C.edit); calChanged(); }
  else if (op === 'open') W.open = true;
  else if (op === 'close'){ if (W.open){ W.open = false; W.alerts = ''; } }
  else if (op === 'drop'){
    const bad = [], got = [];
    for (const name of a){ const t = M.takeDropped(S, name, new Uint8Array(BYTES[name])); if (t.bad) bad.push(t.bad); else got.push(t); }
    const R = M.calDrop(S, C.cal, got);
    W.alerts = H.dropAlertHtml(HU, bad, R.dup, R.check);
    if (R.cal !== C.cal){ C.cal = R.cal; const at = M.calRows(U, S, C).findIndex(x=> R.made.has(x.f.name)); if (at >= 0) C.calSel = at; calChanged(); }
  }
  else if (op === 'level'){
    if (!W.open || !W.rows.length) return;
    const row = W.rows[a % W.rows.length], c = M.calCopy(C.cal), f = c.files[row.fi], j = row.j;
    if (!f) return;
    while (f.levels.length <= j) f.levels.push(M.blankLevel());
    if (b === 'on') f.levels[j].on = !W.checked(row);
    // (a numeric field, utils.js takeNum: blank, none; a number at least 0, else refused)
    else { const v = fieldNum(x); if (v === undefined || v < 0) return; f.levels[j][b] = v; }
    C.cal = c; calChanged();
  }
  else if (op === 'row'){ if (W.open && W.rows.length){ const r = a % W.rows.length; if (r !== C.calSel) C.calSel = r; } }
  else if (op === 'unit'){ const c = M.calCopy(C.cal); c.unit = U.oneOf(a, M.UNITS); C.cal = c; calChanged(); }
  else if (op === 'zero'){ const c = M.calCopy(C.cal), z = b; if (c.zero[a] !== z){ c.zero[a] = z; C.cal = c; calChanged(); } }
  else if (op === 'del'){ const c = M.calCopy(C.cal); c.files.splice(a, 1); C.cal = c; calChanged(); }
  else if (op === 'load') M.loadResults(U, S.store, resultsOf(a));
  else if (op === 'include'){ const f = all[a]; if (f) f.included = b ? undefined : false; }
  else if (op === 'unpair'){ const f = all.find(r=> r.mate); if (f){ const m = f.mate; delete f.mate; all.splice(all.indexOf(f) + 1, 0, m); } }
  else if (op === 'restore') M.restoreCard(U, S, C, withBytes(a));
  else if (op === 'showNext') M.showNext(U, C, a);
  else if (op === 'clear'){ C.selName = null; C.selK = 0; }
}
// A plot's calls as a page of stubs records them: each its name and arguments, arrays by digest.
const arr = v => Array.isArray(v) || ArrayBuffer.isView(v);
export const callOf = (name, args)=> [name, ...args.map(v=> arr(v) ? sha(canon(Array.from(v))).slice(0, 16) : v)];
// What the card's draw writes (gc-integ.js draw), the window's paint (paintWindow) while it is open, and what it gives.
export function outputs(E){
  const { S, C, W, all } = E, o = {};
  const e = renderSel(S, C), es = M.entriesOf(S);
  const J = e && !e.d.error ? M.judge(S, e, M.resOf(U, S, C, e.tcd).res) : null;
  o.files = es.map(x=> [M.fileLabel(x), M.fileTitle(x)]);
  o.injs = e ? Array.from({ length: Math.min(e.n, 40) }, (_, k)=> [M.injShort(e, k), `${M.injName(e, k)} of ${e.n}${J && J.bad(k) ? ' (suspicious)' : ''}`, !!(J && J.bad(k))]) : [];
  const x = M.progressOf(U, S, C);
  o.status = [x.state, H.statusHtml(HU, S.gasOf, x)];
  o.alerts = H.alertsHtml(HU, S.gasOf, M.alertFacts(U, S, C));
  // the chromatogram over its residuals (gc-integ.js drawPair)
  const pc = { d: e ? e.d : null, k: C.selK, R: e && !e.d.error ? M.resOf(U, S, C, e.tcd) : null, file: e ? e.tcd.name : '', what: e ? `${e.label}, chromatogram ${C.selK + 1}` : '' };
  const D = M.chromOf(U, pc, C.method), ch = [], re = [];
  o.legend = '';
  if (!D.fail){
    ch.push(callOf('setRange', [D.lo, D.hi, D.c0, D.c1]));
    M.bandsOf(D.curves).forEach(z=> ch.push(callOf('vband', [z[0], z[1], M.C_BAD, 0.14])));
    ch.push(callOf('line', [D.tt, D.yy, M.C_RAW, 1.2, 'undefined', 'raw', 'raw']));
    const items = [[M.C_RAW, 'raw', '']], pk = { ci: 0 };
    D.curves.forEach(({ wr, c })=>{
      const nm = M.curveName(S.gasOf, D.R.m, wr);
      if (c.base) ch.push(callOf('line', [c.t, c.base, M.C_BASE, 1.1, '5,4', `baseline (${nm})`, 'base ' + wr.key]));
      if (c.model) ch.push(callOf('line', [c.t, c.model, M.C_MODEL, 1.4, 'undefined', `model (${nm})`, 'model ' + wr.key]));
      M.peakLines(S, wr, c, items, pk).forEach(l=> ch.push(callOf('line', [c.t, l.y, l.col, 1.3, String(l.dash), l.name, 'peak ' + l.name])));
    });
    const dr = M.droppedOf(D.curves);
    if (dr.sp.x.length) ch.push(callOf('points', [dr.sp.x, dr.sp.y, M.C_BAD, 4]));
    if (dr.ex.x.length) ch.push(callOf('points', [dr.ex.x, dr.ex.y, M.C_BAD, 2.2]));
    o.legend = H.chromLegendHtml(HU, M.legendItems(items, D.curves, dr));
    const rs = M.residOf(U, D.curves);
    re.push(callOf('setRange', [D.lo, D.hi, rs.r0, rs.r1]));
    M.bandsOf(D.curves).forEach(z=> re.push(callOf('vband', [z[0], z[1], M.C_BAD, 0.14])));
    if (rs.rx.length) re.push(callOf('line', [[rs.rx[0], rs.rx[rs.rx.length - 1]], [0, 0], M.C_TABLE, 1, '3,3', 'zero', 'zero']), callOf('line', [rs.rx, rs.ry, M.C_MODEL, 1, 'undefined', 'residual', 'residual']));
  }
  o.chrom = [ch, re, H.pairNotice(HU, pc, D)];
  // the run overview (gc-integ.js drawOverview)
  if (!e || e.d.error || !e.n) o.over = ['', '', ''];
  else {
    const O = M.overviewOf(U, S, C, e), ov = [callOf('setRange', [O.xr[0], O.xr[1], O.yr[0], O.yr[1]]), O.ylabel];
    if (O.table) ov.push(callOf('points', [O.xs, O.table, M.C_TABLE, M.OV_CROSS]));
    ov.push(callOf('points', [O.xs, O.fit.map((v, k)=> O.bad[k] ? NaN : v), S.C_FIT, M.OV_R]));
    if (O.bad.some(Boolean)) ov.push(callOf('points', [O.xs, O.fit.map((v, k)=> O.bad[k] ? v : NaN), M.C_BAD, M.OV_R]));
    o.over = [H.ovGasHtml(S.gasOf, Object.keys(S.GAS), O.g), H.ovYHtml(HU, O), H.overLegendHtml(O, S.C_FIT, M.C_BAD), ov];
  }
  o.values = H.valuesHtml(HU, S.gasOf, M.peaksOf(U, S, C, e));
  o.method = [H.methodHtml(HU, S.gasOf, C.edit, M.intrusions(C.edit)), M.isDefault(C.edit)];
  if (W.open) o.cal = calOutputs(E);
  // what it gives gc.js: its CSVs, state, sig, Analysis's values, the results saved
  const n = 'Card', out = !es.length ? (W.open && C.calDrawn ? [[`${n} - standard_chromatogram.csv`, M.chromCsv(U, S.gasOf, C.calDrawn)]] : []) : [[`${n} - integration.csv`, M.integrationCsv(U, S, C, es)]];
  const d = es.length ? M.shownChrom(U, S, C) : null;
  if (d) out.push([`${n} - chromatogram.csv`, M.chromCsv(U, S.gasOf, d)]);
  if (es.length && W.open && C.calDrawn) out.push([`${n} - standard_chromatogram.csv`, M.chromCsv(U, S.gasOf, C.calDrawn)]);
  o.csv = out.map(([k, t])=> [k, sha(t)]);
  o.state = M.snapshotOf(U, C);
  o.sig = U.exactKey([M.setupKey(U, C.method), M.calKey(U, C)]);
  o.valuesFor = all.filter(GM.isTable).map(f=> M.valuesFor(U, S, C, f));
  o.saved = M.savedResults(U, S);
  return o;
}
// The calibration's window as paintWindow leaves it (its standard's plot, drawStd, as its CSV
// takes it); with no standards, its files alone (v578; v588: no box of a calibration of no table).
function calOutputs(E){
  const { S, C, W } = E, o = {};
  o.files = C.cal.files.map(f=> [M.calListRow(f), M.calPartsList(f)]);
  if (!M.calUsed(C).length){ W.rows = []; C.calDrawn = null; o.alerts = W.alerts; return o; }
  const rows = W.rows = M.calRows(U, S, C);
  W.checked = row => row.lv.on;
  if (C.calSel >= rows.length) C.calSel = Math.max(0, rows.length - 1);
  o.status = H.calStatusHtml(HU, S.gasOf, M.progressOf(U, S, C), M.stdsLeft(U, S, C), rows.length);
  const [lo, hi] = M.range(C.method);
  o.rows = H.levelRowsHtml(HU, S.gasOf, rows, C.calSel, lo, hi, M.calMethods(S, C).length > 1 ? C.method.methods.map(x=> x.name) : null);
  const x = rows[C.calSel] || null, pc = { d: x ? x.d : null, k: x ? x.j : 0, R: x ? M.resOf(U, S, C, x.f, true) : null, file: x ? x.f.name : '', what: x ? x.name : '' };
  const D = M.chromOf(U, pc, C.method);
  C.calDrawn = x && !D.fail ? { x, ...M.drawnOf(D) } : null;
  o.notice = H.pairNotice(HU, pc, D);
  o.fit = H.calFitHtml(HU, S.gasOf, Object.keys(S.GAS), x);
  // (v631: the lines of the injection method chosen, gc-integ.js paintFits)
  const ms = M.calMethods(S, C);
  if (!ms.includes(C.calMeth)) C.calMeth = ms.length ? ms[0] : 0;
  o.meths = H.calMethHtml(HU, ms, C.method.methods.map(x=> x.name), C.calMeth);
  o.stats = Object.keys(S.GAS).map(g=> H.calStatsHtml(HU, S.gasOf, g, M.calGasOf(U, S, C, g, C.calMeth), C.cal.unit, C.cal.zero[g]));
  o.fits = H.calFitsHtml(HU, S.gasOf, Object.keys(S.GAS), 'gc3', C.cal.zero);
  o.alerts = W.alerts;
  return o;
}
export function runCase(c){
  const E = caseEnv(c), out = [];
  M.loadResults(U, E.S.store, resultsOf(c.results));
  M.restoreCard(U, E.S, E.C, withBytes(c.state));
  out.push(outputs(E));
  for (const s of c.steps){ step(E, s); out.push(outputs(E)); }
  return canon(out);
}

test('60 cases and four scenes as v559\'s gc-integ.js gave them, v578\'s windows applied on demand (golden digests)', ()=>{
  const got = { cases: allCases().map(c=> sha(runCase(c))) };
  if (UPDATE){ fs.writeFileSync(GOLDEN, JSON.stringify(got, null, 1) + '\n'); return; }
  const want = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  const off = got.cases.map((h, i)=> h === want.cases[i] ? null : i).filter(i=> i !== null);
  assert.deepEqual(off, [], 'cases whose digest differs');
  assert.equal(got.cases.length, want.cases.length);
});

/* Every numeric field of the app alike (v619, CLAUDE.md, the user's request): a sweep that
   opens every module, its cards, its settings windows, GC's Calibration and Options windows, the figure
   composers and the colour picker, finds every numeric field on show (a text box with
   inputmode decimal or numeric; an <input type="number"> as well, which none may be any more),
   and types into each, as it holds a value (one in its range, whatever its rules):
   - the value with the other decimal mark ('1,5' for 1.5; 25 as '25,0') and Enter: taken, and
     shown as the app writes a number (textdata.js numText);
   - the value with a point first or a zero before it ('.2' for 0.2, '025'), and the field
     left: the same;
   - '1.234,5' and '1,234.5' (Enter, then left): no number, refused as the field refuses one,
     flashed and shown as it was (Iodometry's calibration, a draft, keeps what was typed to be
     put right); a whole number's field '1.000' too (it may mean a thousand).
   A field holding none (a level, a calibration's line) takes the user's own examples, '1,5'
   and '.2'. Then the user's examples where the state shows the value taken: '1,5' is 1.5
   and '.2' 0.2 in GC's m and Calibration levels, Iodometry's line, EPR's width, XRPD's K, SEM's
   gamma, Custom's scale, the composer's width and Settings; Iodometry's Enter (its window's
   Apply) taking its fields so. Fails on v617: Tauc's and Settings' fields are number inputs
   (a ',' cannot be typed), and GC's levels, Iodometry's calibration and the SEM figure's
   fields show what was typed. Every file here is made up for the test. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start, openModule, loadFiles, settle, moduleState } from './helpers.mjs';
import { fieldNum, numText } from '../textdata.js';
import { eprText } from './fixtures.mjs';

let env, dir;
before(async ()=>{
  env = await start();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'datatreat-numfields-'));
  fs.writeFileSync(path.join(dir, 'kin.csv'), caryFile());
  fs.writeFileSync(path.join(dir, 'xy.csv'), 'Time (s),Signal (mV)\r\n' + [1, 2, 3, 4, 5].map(t=> `${t},${10 + 1.5*t}`).join('\r\n') + '\r\n');
});
after(()=>{ if (dir) fs.rmSync(dir, { recursive: true, force: true }); return env && env.close(); });

/* ---- The files ---- */
// A Cary Kinetics CSV of one trace (as iodo.test.mjs writes them): its injection at 15.05 s.
function caryFile(){
  const T = Array.from({ length: 1501 }, (_, j)=> +(0.05 + 0.2*j).toFixed(2));
  const A = T.map((t, j)=> 0.16 + (t >= 15.05 ? 0.9*(1 - Math.exp(-(t - 15.05)/120)) : 0) + (j === 75 ? 0.1 : 0) + 0.0004*Math.sin(j));
  return 'blank1,,\r\nTime (sec),Abs,\r\n' + T.map((t, j)=> `${t.toFixed(2)},${A[j].toFixed(10)},`).join('\r\n') + '\r\n\r\n'
    + 'blank1,\r\nblank1\r\nCollection Time: 7/23/2025 10:17:45 AM\r\nOperator Name  :\r\nKinetics Version 5.3.0.1079\r\nParameter List :\r\nInstrument  Cary 60\r\n'
    + 'Wavelength (nm)  350.0\r\nOrdinate mode  Abs\r\nAve Time (sec)  0.1000\r\nMethod Log     :\r\nEnd Method Modifications\r\n<Current Wavelength> , 350.0\r\n<Cycle Count> , 1\r\n\r\n';
}
// GC's raw chromatograms (as gctcd-ui.test.mjs writes them: ';', a decimal comma, no header):
// a gaussian H₂ at 287 s and O₂ at 302 s of the areas given, a chromatogram each.
const TT = Array.from({ length: 451 }, (_, i)=> (1250 + i)/5);
const gauss = (t, A, mu)=> A*Math.exp(-(((t - mu)/0.5)**2)/2)/(0.5*Math.sqrt(2*Math.PI));
function tcd(name, areas){
  const n = v => String(+v.toFixed(5)).replace('.', ',');
  const text = TT.map(t=> [n(t), ...areas.map(([h, o])=> n(-5000 + gauss(t, h, 287) + gauss(t, o, 302)))].join(';') + ';').join('\r\n') + '\r\n';
  return { name, mimeType: 'text/csv', buffer: Buffer.from(text) };
}
const when = k =>{ const m = 10*60 + 20*k; return `11/13/2026 ${Math.floor(m/60)}:${String(m % 60).padStart(2, '0')}:00`; };
const RUN = [[0.05, 0.03], [0.06, 0.032], [0.07, 0.034], [0.08, 0.036]];
const runTable = ()=> ({ name: 'run.csv', mimeType: 'text/csv', buffer: Buffer.from('Injection Date,H2 (A) [%Mol],O2 (A) [%Mol]\n' + RUN.map(([h, o], k)=> `${when(k)},${h},${o}\n`).join('')) });
// The standards' GC table as the GC software writes a calibration's (UTF-16 LE, an Analysis column).
const STD = [[0.05, 0], [0.1, 0], [0, 0.02]];
function stdTable(){
  const head = '"Analysis";"Injection date";"H2 (B) [%Mol]";"O2 (B) [%Mol]";';
  const rows = STD.map((_, k)=> `"std_${k + 1}";10/29/2026 10:${String(10 + 20*k)}:36 AM;0.00000;0.00000;`);
  return { name: 'std.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿' + [head, ...rows].join('\r\n') + '\r\n', 'utf16le') };
}

/* ---- The sweep ---- */
const FIELDS = 'input[inputmode="decimal"], input[inputmode="numeric"], input[type="number"]';
// Every numeric field on show under root, enabled and not read-only (those of a window over it
// left to the window's own sweep, unless `inside`): a selector and its place among those on
// show, its text, whether a whole number's, whether a draft's (Iodometry's calibration).
const fieldsIn = (page, root, inside = false)=> page.evaluate(([root, F, inside])=>{
  const vis = e => e.getClientRects().length > 0, R = document.querySelector(root);
  if (!R) return [];
  const sel = e => e.id ? '#' + CSS.escape(e.id) : root + ' input' + [...e.classList].filter(c=> c !== 'field-invalid').map(c=> '.' + CSS.escape(c)).join('')
    + [...e.attributes].filter(a=> a.name.startsWith('data-') && !/^data-(min|max|whole|num)$/.test(a.name)).map(a=> `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  return [...R.querySelectorAll(F)].filter(e=> vis(e) && !e.disabled && !e.readOnly && (inside || !e.closest('.modal-backdrop, .fig-backdrop, .cp-popup'))).map(e=>{
    const s = sel(e);
    return { sel: s, nth: [...document.querySelectorAll(s)].filter(vis).indexOf(e), text: e.value, whole: e.inputMode === 'numeric', draft: !!e.closest('.iodo-cal') };
  });
}, [root, FIELDS, inside]);
// A field's value typed two other ways, and what it shows once taken (the value as the app
// writes a number); a field holding none, the user's examples.
function typings(text, whole){
  const v = fieldNum(text), s = numText(v);
  if (v == null) return [['1,5', '1.5'], ['.2', '0.2']];
  if (whole) return v < 0 ? [['-0' + -v, s], ['-00' + -v, s]] : [['+' + s, s], ['00' + s, s]];
  const comma = s.includes('.') ? s.replace('.', ',') : s.replace(/(e.*)?$/, ',0$1');
  const first = /^-?0\.\d+$/.test(s) ? s.replace('0.', '.') : v < 0 ? '-0' + s.slice(1) : '0' + s;
  return [[comma, s], [first, s]];
}
// (each class change to field-invalid counted: a field refusing a value flashes)
const watchFlash = page => page.evaluate(()=>{
  window.__flash = 0;
  new MutationObserver(ms=>{ for (const m of ms) if (m.target.classList && m.target.classList.contains('field-invalid')) window.__flash++; })
    .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });
});
const at = (page, f)=> page.locator(f.sel).filter({ visible: true }).nth(f.nth);
// Text typed into a field and confirmed (Enter, or the field left): what it shows then.
async function put(page, f, text, how){
  const el = at(page, f);
  await el.fill(text);
  if (how === 'Enter') await el.press('Enter'); else await el.evaluate(e=> e.blur());
  await settle(page);
  return at(page, f).inputValue();
}
async function sweepField(page, f){
  const what = `${f.sel} (${f.nth})`;
  // (Iodometry's calibration: Enter is its window's Apply, tried apart)
  const enter = f.draft ? 'blur' : 'Enter';
  const [[a, sa], [b, sb]] = typings(f.text, f.whole);
  assert.equal(await put(page, f, a, enter), sa, `${what}: "${a}" taken as ${sa}`);
  assert.equal(await put(page, f, b, 'blur'), sb, `${what}: "${b}" taken as ${sb}`);
  for (const [k, bad] of ['1.234,5', '1,234.5', ...(f.whole ? ['1.000'] : [])].entries()){
    await page.evaluate(()=>{ window.__flash = 0; });
    const got = await put(page, f, bad, k % 2 ? 'blur' : enter);
    assert.ok(await page.evaluate(()=> window.__flash > 0), `${what}: "${bad}" refused, the field flashed`);
    assert.equal(got, f.draft ? bad : sb, `${what}: "${bad}" refused, ${f.draft ? 'kept to be put right' : 'the field back to ' + sb}`);
    if (f.draft) await put(page, f, sb, 'blur');
  }
}
// Every field on show under root swept (those swept already, `seen`, left): their selectors.
async function sweep(page, root, seen, inside = false){
  const fs = (await fieldsIn(page, root, inside)).filter(f=> !seen.has(f.sel + '#' + f.nth));
  for (const f of fs){ seen.add(f.sel + '#' + f.nth); await sweepField(page, f); }
  return fs.map(f=> f.sel);
}
// As many fields swept as `n` (at least n with `least`), named where they are not.
const count = (got, n, what, least = false)=> assert.ok(least ? got.length >= n : got.length === n, `${what}: ${got.length} fields, ${least ? 'at least ' : ''}${n} wanted (${got.join(', ')})`);
// The user's example typed in a field (Enter), then what it shows.
async function typed(page, sel, text){
  const el = page.locator(sel).filter({ visible: true }).first();
  await el.fill(text); await el.press('Enter'); await settle(page);
  return el.inputValue();
}
const MODAL = '.modal-backdrop[style*="flex"]', IO = '.io-modal:not([style*="none"])';
const escape = async page =>{ await page.keyboard.press('Escape'); await settle(page); };
async function uncheck(page, sel){
  for (const b of await page.locator(sel).filter({ visible: true }).all()) if (await b.isChecked() && await b.isEnabled()){ await b.uncheck(); await settle(page); }
}

test('Settings, DRS, EPR, Iodometry, Custom and the colour picker: every numeric field reads either decimal mark, no grouping, and shows the value taken as the app writes it', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await watchFlash(page);
    const seen = new Set();
    // Settings: the minutes and the tabs awake (a whole number).
    await page.click('#nav button[data-tab="settings"]'); await settle(page);
    count(await sweep(page, '#tab-settings', seen), 2, 'Settings: its two fields');
    assert.equal(await typed(page, '#settingSleepMin', '1,5'), '1.5');
    assert.equal(await page.evaluate(async ()=> (await import('./utils.js')).settings.sleepMin), 1.5);
    assert.equal(await typed(page, '#settingSleepMin', '10'), '10');
    // DRS: a Tauc card and an Urbach card, their windows whole numbers.
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', env.fx.files.tauc);
    await page.click('#taucAddAn'); await page.click('.an-menu:not([hidden]) [data-kind="urbach"]'); await settle(page);
    count(await sweep(page, '#tab-tauc', seen), 7, 'DRS: Tauc\'s four windows, Urbach\'s three');
    // EPR: the smoothing width.
    await openModule(page, 'epr');
    await loadFiles(page, 'epr', env.fx.files.epr.slice(0, 2));
    count(await sweep(page, '#tab-epr', seen), 1, 'EPR: the smoothing width');
    assert.equal(await typed(page, '#epr1Smooth', '.2'), '0.2');
    assert.equal(await typed(page, '#epr1Smooth', '1,5'), '1.5');
    assert.equal((await moduleState(page, 'epr')).cards[0].smoothW, 1.5);
    // its Import Options (v636): the lines skipped, the frequency for all, a text file's own (its header has none)
    await loadFiles(page, 'epr', [{ name: 't.csv', mimeType: 'text/csv', buffer: eprText({ unit: 'mT' }) }], 1);
    await page.click('#eprImportOpts'); await page.waitForSelector(IO);
    count(await sweep(page, IO, seen, true), 3, 'EPR\'s Import Options: lines skipped, the frequency for all, a text file\'s own');
    assert.equal(await typed(page, `${IO} [data-part="t.csv"][data-key="ghz"]`, '9,5'), '9.5');
    assert.equal((await moduleState(page, 'epr')).importOpts.per[0].ghz, 9.5);
    await escape(page);
    // Iodometry: the reading's time and the prominence; the calibration's line and standards.
    await openModule(page, 'iodo');
    await loadFiles(page, 'iodo', [path.join(dir, 'kin.csv')], 1);
    count(await sweep(page, '#tab-iodo', seen), 2, 'Iodometry: its two parameters');
    const CAL = '.iodo-cal:not([style*="none"])';
    await page.click('#iodoCalBtn'); await page.waitForSelector(CAL);
    await page.selectOption('#iodoCalMode', 'line'); await settle(page);
    count(await sweep(page, CAL, seen, true), 2, 'the line: its slope and intercept');
    await page.selectOption('#iodoCalMode', 'std'); await settle(page);
    await page.click(`${CAL} [data-add-std]`); await settle(page);
    count(await sweep(page, CAL, seen, true), 2, 'a standard: its concentration and absorbance', true);
    // Enter, the window's Apply: the line as typed, read so, and shown so as it opens again.
    await page.selectOption('#iodoCalMode', 'line'); await settle(page);
    await page.fill('#iodoCalSlope', '1,5'); await page.fill('#iodoCalIcpt', '.2'); await page.press('#iodoCalIcpt', 'Enter'); await settle(page);
    assert.equal(await page.locator(CAL).count(), 0, 'applied, the window closed');
    const cal = (await moduleState(page, 'iodo')).cal;
    assert.deepEqual([cal.mode, cal.slope, cal.intercept], ['line', 1.5, 0.2]);
    await page.click('#iodoCalBtn'); await page.waitForSelector(CAL);
    assert.deepEqual([await page.inputValue('#iodoCalSlope'), await page.inputValue('#iodoCalIcpt')], ['1.5', '0.2']);
    await page.click(`${CAL} [data-cancel]`); await settle(page);
    // Custom: a series' scale and offset; the colour picker of the trace list's swatch.
    await openModule(page, 'fig');
    await loadFiles(page, 'fig', [path.join(dir, 'xy.csv')], 1);
    await page.click('#figAddAn'); await page.click('.an-menu:not([hidden]) [data-kind="xy"]'); await settle(page);
    await page.click('#fig1Add'); await page.locator('.fig-pick:not([style*="none"]) label.fig-pick-row:not(.fig-pick-head) input').first().check();
    await page.click('.fig-pick:not([style*="none"]) [data-done]'); await settle(page);
    count(await sweep(page, '#tab-fig', seen), 2, 'Custom: the series\' scale and offset');
    assert.equal(await typed(page, '#fig1List [data-op="scale"]', '1,5'), '1.5');
    assert.equal((await moduleState(page, 'fig')).cards[0].series[0].scale, 1.5);
    await page.locator('#figFileTableWrap button.color-swatch').first().click();
    await page.waitForSelector('.cp-popup .cp-num', { state: 'visible' });
    count(await sweep(page, '.cp-popup', seen, true), 6, 'the colour picker: R, G, B, H, S, L');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('XRPD: the Scherrer card\'s settings and its window, its standard\'s, the Rietveld card\'s settings and its standard\'s, Import Options: every numeric field alike', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await watchFlash(page);
    const seen = new Set();
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    count(await sweep(page, '#tab-xrd', seen), 5, 'the Scherrer card: its widths and its peak search');
    // The Scherrer card's settings: the widths, the peak search, K, λ (Custom), the window's ends (Partial).
    await page.click('#xrdA1Settings'); await page.waitForSelector(MODAL);
    // (λ on Custom, at a value no preset has: one a preset has takes the preset, the field locked)
    await page.selectOption('#xrdA1LambdaSel', 'custom'); await settle(page);
    await page.fill('#xrdA1Lambda', '1.6'); await page.press('#xrdA1Lambda', 'Enter'); await settle(page);
    await page.selectOption('#xrdA1Win', 'part'); await settle(page);
    count(await sweep(page, `${MODAL}:has(#xrdA1K)`, seen, true), 4, 'its settings: K, λ, the window\'s two ends');
    assert.equal(await typed(page, '#xrdA1K', '1,5'), '1.5');
    assert.equal((await moduleState(page, 'xrd')).cards[0].states.scherrer.shared.K, 1.5);
    assert.equal(await typed(page, '#xrdA1K', '.9'), '0.9');
    await escape(page);
    // Its standard's window, its settings.
    await page.click('#xrdA1Std');
    await page.setInputFiles('#xrdStdPeaksFiles', env.fx.std);
    await page.waitForSelector('#xrdStdPeaks .xrd-std-name'); await settle(page);
    count(await sweep(page, `${MODAL}:has(#xrdStdASmooth)`, seen, true), 5, 'the standard: its widths and its peak search');
    await page.click('#xrdStdASettings'); await page.waitForSelector('#xrdStdAWin', { state: 'visible' });
    await page.selectOption('#xrdStdAWin', 'part'); await settle(page);
    count(await sweep(page, `${MODAL}:has(#xrdStdAWin)`, seen, true), 2, 'its settings: the window\'s two ends');
    await escape(page); await escape(page);
    // A Rietveld card: its settings (the Refinement's numbers) and its window's ends.
    await page.click('#xrdAddAn'); await page.click('.an-menu:not([hidden]) [data-kind="rietveld"]'); await settle(page);
    count(await sweep(page, '#tab-xrd', seen), 0, 'none on the Rietveld card itself');
    await page.click('#xrdR2Settings'); await page.waitForSelector(MODAL);
    await page.selectOption('#xrdR2Win', 'part'); await settle(page);
    count(await sweep(page, `${MODAL}:has(#xrdR2Win)`, seen, true), 8, 'Rietveld: its settings and its window', true);
    await escape(page);
    // Its standard's.
    await page.click('#xrdR2Std'); await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await page.click('#xrdStdRSettings'); await page.waitForSelector('#xrdStdRFit_maxIter', { state: 'visible' });
    count(await sweep(page, `${MODAL}:has(#xrdStdRFit_maxIter)`, seen, true), 4, 'the standard\'s Rietveld settings', true);
    await escape(page); await escape(page);
    // Import Options (v635): the text format's lines skipped, the text files' counting time and
    // instrument, a text file's own time and Kα₁ (the ratio, the radius and the Sollers given a value
    // in their range first: '1,5' and '.2' are not)
    await loadFiles(page, 'xrd', [{ name: 'p.xy', mimeType: 'text/plain', buffer: Buffer.from(Array.from({ length: 50 }, (_, i)=> `${20 + i/10} ${100 + (i % 7)}`).join('\n')) }]);
    await page.click('#xrdImportOpts'); await page.waitForSelector(IO);
    for (const [k, v] of [['ratio', '0.5'], ['radius', '240'], ['sollerI', '0.04'], ['sollerD', '0.04']]) await typed(page, `${IO} [data-part="mod"][data-key="${k}"]`, v);
    count(await sweep(page, IO, seen, true), 10, 'XRPD\'s Import Options: lines skipped, the time, the instrument\'s seven, a text file\'s time and Kα₁');
    assert.equal(await typed(page, `${IO} [data-part="mod"][data-key="lam1"]`, '1,5'), '1.5');
    assert.equal(await typed(page, `${IO} [data-part="p.xy"][data-key="time"]`, '.2'), '0.2');
    const io = (await moduleState(page, 'xrd')).importOpts;
    assert.deepEqual([io.mod.lam1, io.per[0].time], [1.5, 0.2]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('GC: the parameters, the Integration card\'s windows, its Options window\'s injection, the Calibration window\'s standards, and the plots\' figure composer: every numeric field alike', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await watchFlash(page);
    const seen = new Set();
    await openModule(page, 'gc');
    await page.setInputFiles('#gcFiles', [runTable(), tcd('run_TCD.csv', RUN.map(([h, o])=> [h*40000, o*12000]))]);
    await page.waitForFunction(()=> document.querySelectorAll('#gcFileTableWrap tr.file-row').length === 1 && !document.querySelector('.dz-loading'), null, { timeout: 20000 });
    await settle(page);
    // The injection delay by hand; the raw chromatograms' Integration card made with them.
    await uncheck(page, '#tab-gc .gcDelayAuto');
    count(await sweep(page, '#tab-gc', seen), 9, 'GC: the Integration card\'s window\'s two edges; the delay, m, Q, T, p, the interval\'s two ends');
    // Its Options window (v631; to v630 its injection's four numbers on the card): Standard's four, a
    // method of the user's four more (v628's default 0.25 mL, 14 mL/min, split 1:1, purge 0, swept
    // in their other forms ('0,25', '.25'): left as they were, the method as applied)
    const integ = page.locator('#tab-gc .an-card').filter({ has: page.locator('.gci-opts') }).first();
    await integ.locator('.gci-opts').click();
    await page.waitForSelector('.gco-modal', { state: 'visible' });
    await page.locator('.gco-modal .gco-add').click(); await settle(page);
    count(await sweep(page, '.gco-modal', seen, true), 8, 'Options: each method\'s loop, column, split and purge');
    assert.deepEqual(await Promise.all(['loop', 'column', 'split', 'purge'].map(k=> page.locator(`.gco-modal input[data-m="0"][data-k="${k}"]`).inputValue())), ['0.25', '14', '1', '0']);
    assert.equal(await typed(page, '.gco-modal input[data-m="1"][data-k="loop"]', '0,5'), '0.5');
    assert.equal(await typed(page, '.gco-modal input[data-m="1"][data-k="split"]', '.2'), '0.2');
    const om = (await moduleState(page, 'gc')).cards.find(c=> c.type === 'integ').method.methods.list[0].injection;
    assert.deepEqual([om.loop, om.split], [0.5, 0.2]);
    await escape(page);
    assert.equal(await typed(page, '#tab-gc .gcShared[data-f="m"]', '1,5'), '1.5');
    assert.equal(await typed(page, '#tab-gc .gcShared[data-f="q"]', '.2'), '0.2');
    const P = (await moduleState(page, 'gc')).cards.find(c=> c.type === 'rate');
    assert.deepEqual([P.mShared, P.qShared], [1.5, 0.2]);
    // The Calibration window: each standard's H₂ and O₂.
    const card = page.locator('#tab-gc .an-card').filter({ has: page.locator('.gci-cal') }).first();
    await card.locator('.gci-cal').click();
    const M = '.gci-cal-modal';
    await page.waitForSelector(M, { state: 'visible' });
    await page.locator(`${M} .gci-cal-in`).setInputFiles([stdTable(), tcd('std_TCD.csv', STD.map(([h, o])=> [h*40000, o*12000]))]);
    await page.waitForFunction(n=> document.querySelectorAll('.gci-cal-modal .gci-cal-levels input[data-g="h2"]').length === n, STD.length, { timeout: 20000 });
    // (integrated first: the rows drawn anew as they are, a field typed in keeping its text)
    await page.waitForFunction(()=> /integrated/.test(document.querySelector('.gci-cal-modal .gci-cal-status').textContent), null, { timeout: 60000 });
    await settle(page);
    count(await sweep(page, M, seen, true), 2*STD.length, 'Calibration: each standard\'s H₂ and O₂');
    assert.equal(await typed(page, `${M} input[data-g="h2"]`, '1,5'), '1.5');
    assert.equal(await typed(page, `${M} input[data-g="o2"]`, '.2'), '0.2');
    const lv = (await moduleState(page, 'gc')).cards.find(c=> c.type === 'integ').cal.files[0].levels[0];
    assert.deepEqual([lv.h2, lv.o2], [1.5, 0.2]);
    await escape(page);
    // The figure composer of the rates' plot, its automatic settings off.
    await page.locator('#tab-gc button[title="Figure composer (advanced export)"]').filter({ visible: true }).first().click();
    await page.waitForSelector('.fig-backdrop .fig-svg path');
    await uncheck(page, '.fig-backdrop .fig-controls input[type="checkbox"][data-k$="Auto"], .fig-backdrop .fig-controls input[type="checkbox"][data-rauto]');
    count(await sweep(page, '.fig-backdrop', seen, true), 15, 'the composer: its sizes, ranges, steps, fonts, widths, panels', true);
    assert.equal(await typed(page, '.fig-backdrop input[data-k="wmm"]', '150,5'), '150.5');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('SEM: the crop, the intensity, the image\'s own, and a group\'s figure composer: every numeric field alike', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await watchFlash(page);
    const seen = new Set();
    await openModule(page, 'sem');
    await loadFiles(page, 'sem', env.fx.files.sem);
    await uncheck(page, '#semCropDef'); await uncheck(page, '#semIntDef'); await uncheck(page, '#semAdjDef');
    count(await sweep(page, '#tab-sem', seen), 12, 'SEM: the crop\'s four, the intensity\'s five, the image\'s three');
    assert.equal(await typed(page, '#semG', '1,5'), '1.5');
    assert.equal(await typed(page, '#semC', '.2'), '0.2');
    await page.evaluate(()=> document.querySelector('#semGroups .sem-group-fig:not([disabled])').click());
    await page.waitForSelector('.fig-backdrop .fig-controls');
    await uncheck(page, '.fig-backdrop .fig-controls input[type="checkbox"][data-p$="Auto"], .fig-backdrop .fig-controls input[type="checkbox"][data-bark="auto"]');
    count(await sweep(page, '.fig-backdrop', seen, true), 12, 'the SEM figure: its sizes, grid, gaps, names, letters, scale bar', true);
    assert.equal(await typed(page, '.fig-backdrop input[data-p="gap"]', '1,5'), '1.5');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

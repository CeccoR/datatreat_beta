/* GC's raw chromatograms (v544; v545: the card's layout, its selectors, the chromatogram over
   its residuals, the run overview, no trapezoids, the suspicious rule; v546: the toolbar back
   over the plot, the chromatogram's selector over the overview, the boxes aligned, Peaks'
   notes, the overview's marks, the 10 % rule): the TCD files beside
   their tables, paired in the trace list, integrated again by the Integration card, and the
   Production Rate cards below it taking the re-integrated values. Every file here is made up for the test: the
   chromatograms drawn from the engine's own peak model (gc-tcd.js) with known areas, a
   seeded noise, on 250–340 s (the H₂/O₂ window, 268–326 s, inside).
   - Tables alone: a grip a file (v581: to v580 none, as v543), two tables paired by hand
     refused (v620); no Integration card, "+" adds a Production Rate card with no
     menu, no key more in the state.
   - Auto-pairing by name: a final _TCD, any case, a browser's " (1)" on either name, the .txt
     table; a file of raw chromatograms told by its content (no _TCD in its name); one row a
     pair, both names in FILE, the table's label, one Sample select (none for raw
     chromatograms alone), the row's download both files.
   - The two grips: a file onto a file alone pairs (its partner left alone), onto a paired one
     swaps, off every file stands alone; the row's ≡ reorders; each a step, "*", undone.
   - A project of before v620 with two tables paired and two files of raw chromatograms paired
     (v621): opened unpaired, each its own row, said in "Opened, to check"; raw chromatograms
     alone. v574: a note dismissed marks its file where a state holds it as a pair's second
     too: undone to it, not said.
   - v581: a Stop holds its own card's files alone, another Integration card's go on; windows
     edited on a card with no result applied as they are, the files loaded after integrated
     with them; the window's red rule and an edge in a neighbour name it H₂-O₂.
   - A count that differs: of a name loaded unpaired, a project's pair so opened unpaired (v621),
     said; raw chromatograms counted as their bytes read now, a pair the project recorded as many
     opened unpaired, their bytes not stored paired until loaded again, then unpaired (v622).
   - The Integration card: its two selectors (the file's over the chromatogram, the plot's
     toolbar at the right of their line as a Tauc plot's; the chromatogram's over the run
     overview, the overview's toolbar at the right of theirs; no "Run overview" title) and
     arrows, Windows aligned (v549: its title's top on the plot frame's, CLAUDE.md; Default
     on its line), the chromatogram over its residuals (their x linked, each its own y), the
     overview one gas at a time (one colour for every gas's fits, the table's crosses half
     the size; a point hovered and clicked drawn lighter and half again as large, nothing
     round it, the one on show too), no trapezoid anywhere.
   - The suspicious rule (10 %): one injection out of proportion with the table marked (red
     in the selector and its list, on the overview, said in Peaks and the CSV), one within
     10 % not, a scale off alike at every injection none.
   - The calibration window: levels typed, free and zero intercept, %mol and ppm, its line.
     v549: its standards a GC table and its raw chromatograms, dropped together (either alone
     not loaded, said, waiting for its partner; counts that differ refused, nothing
     integrated); each standard named by the table's Analysis column (a UTF-16 table; the
     .txt export's by number), in its row and in the selector over its chromatogram, drawn
     as the card's (row click, selector, arrows, ← →), its title's top on the plot frame's;
     at 375 px nothing scrolls sideways. (A calibration of v544–v548, raw chromatograms alone,
     is none from v588: oldprojects.test.mjs.) With no standards, the drop zone alone, nothing of
     the standards removed left in the window, hidden or not (v588).
   - No standards: the GC software's scale taken over (k = median of area/table value), said
     in the rate card (each sample's k; v644 nothing there of samples on the standards), the
     file's k under its Peaks, the units said plainly, no superscript.
   - The rates from the re-integrated values against a hand calculation from the known areas.
   - No sample (v569): every table left out, or removed with raw chromatograms left: the
     Production Rate card as one that never had any, no CSV of its. After a Stop (v569):
     standards dropped in the Calibration window integrated; stopped with standards left, the
     window says so.
   - The project saved and reloaded: pairs, method, calibration and results, nothing fitted
     again (its results this engine's: v588); a method changed (a step) and undone, nothing
     fitted again; results coming in no step. (A project of v544, or any whose results are of
     no engine's id or another's, is integrated again as it opens from v588:
     oldprojects.test.mjs.) v591: a reload within the autosave's 5 s of the last result keeps
     every result, nothing integrated again. v592: a saved project's CSVs from the Projects
     list the project bar's, chromatogram.csv among them.
   - v631: the card's Options window (its injection methods, their gases, the files on them;
     each change a step pending until Integrate, a file moved integrated alone), Windows' line of
     the methods, Calibration… and Options… side by side. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { start, openModule, settle, moduleState, history, undo, download, readZip, parseCsv, tabLabels, activeLabel, saveAs, ready, ROOT, exportProject, projectFile, importProject, openProject, firstTop, until, idb } from './helpers.mjs';

const G = await import(pathToFileURL(path.join(ROOT, 'gc-tcd.js')).href);

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

/* ---- The files ---- */
function normal(seed){
  let s = seed >>> 0;
  const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
  return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
}
const shape = (A, mu)=> ({ A, mu, sigma: 0.4, W: 1.6, u: 0.5, q0: 0.4, tau1: 0.5, tau2: 3.5, w2: 0.07 });
const T = Array.from({ length: 451 }, (_, i)=> (1250 + i)/5);         // 250–340 s, step 0.2 s
// A chromatogram of known H₂ and O₂ areas (the system peak and the step as the real ones).
function chromatogram(h2, o2, seed){
  const z = normal(seed), P = [G.peakShape(T, shape(h2, 287.0)), G.peakShape(T, shape(o2, 302.0)), G.peakShape(T, shape(300, 310.1))];
  return T.map((t, i)=> -5000 + 0.8*(t - 297) + G.step(t, -12, 305.6, 0.8) + P[0][i] + P[1][i] + P[2][i] + z());
}
// A TCD file as the instrument writes it: `;`, a decimal comma, no header, every line ending
// with `;` (`tab`: tab-separated with a decimal point, as the engine reads too).
function tcd(name, cols, tab = false){
  const ys = cols.map(([h2, o2], k)=> chromatogram(h2, o2, 101 + 7*k + name.length));
  const n = v => tab ? String(+v.toFixed(5)) : String(+v.toFixed(5)).replace('.', ',');
  const text = T.map((t, i)=> tab ? [n(t), ...ys.map(y=> n(y[i]))].join('\t') : [n(t), ...ys.map(y=> n(y[i]))].join(';') + ';').join('\r\n') + '\r\n';
  return { name, mimeType: 'text/csv', buffer: Buffer.from(text) };
}
// Raw chromatograms with a line that is no numbers (its 101st): left out as they are read, said (v615).
const lineOut = f => ({ ...f, buffer: Buffer.from(f.buffer.toString().split('\r\n').map((l, i)=> i === 100 ? 'x;y;' : l).join('\r\n')) });
// A GC table (the default layout): an injection every 20 min from 13 Nov 2026, 10:00.
const when = k =>{ const m = 10*60 + 20*k; return `11/13/2026 ${Math.floor(m/60)}:${String(m % 60).padStart(2, '0')}:00`; };
function table(name, rows){
  const text = 'Injection Date,H2 (A) [%Mol],O2 (A) [%Mol]\n' + rows.map(([h2, o2], k)=> `${when(k)},${h2},${o2}\n`).join('');
  return { name, mimeType: 'text/csv', buffer: Buffer.from(text) };
}
// The alternative export (.txt, ppm), as gcalt.test.mjs writes it.
function altTable(name, rows){
  const TB = '\t', head = [['No. ', 'Inject Time ', 'Area', 'Area', 'Area ', 'Amount', 'Amount ', 'Amount '].join(TB),
    TB + ['', '', 'pA*min', 'pA*min', 'pA*min', '', '', ''].join(TB), TB + ['', '', ...Array(6).fill('PDD_Ch_1')].join(TB),
    TB + ['', '', 'Hydrogen', 'Nitrogen', 'Oxygen', 'Hydrogen', 'Nitrogen', 'Oxygen'].join(TB)];
  const lines = rows.map(([h2, o2], k)=> [String(k + 1), `13/Nov/2026 ${when(k).slice(11, 16)}`, '1', '1', '1', String(h2*1e4), '300', String(o2*1e4)].join(TB));
  return { name, mimeType: 'text/plain', buffer: Buffer.from([...head, ...lines].join('\r\n') + '\r\n') };
}
/* A run: 12 injections, H₂ rising (0.05 + 0.01 k %mol) and O₂ (0.03 + 0.002 k %mol), their
   areas on a known scale (S_H2, S_O2 area per %mol); the table's values those concentrations
   times `sw` (tableRows: a software calibration off by that much). */
const S_H2 = 40000, S_O2 = 12000, N = 12;
const truth = Array.from({ length: N }, (_, k)=> [0.05 + 0.01*k, 0.03 + 0.002*k]);
const areas = (rows = truth)=> rows.map(([h, o])=> [h*S_H2, o*S_O2]);
const tableRows = (sw = 1, rows = truth)=> rows.map(([h, o])=> [+(h*sw).toFixed(6), +(o*sw).toFixed(6)]);
// A table of N injections and raw chromatograms of N − 1, of a name: why they are no pair (v620).
const SHORT = `short.csv + short_TCD.csv: ${N} injections in the table, ${N - 1} chromatograms: not paired; they must be as many.`;
// The standards: H₂ at 0.05, 0.1, 0.2 %mol (no O₂), O₂ at 0.02, 0.05, 0.1 %mol (no H₂).
const STD = [[0.05, 0], [0.1, 0], [0.2, 0], [0, 0.02], [0, 0.05], [0, 0.1]];
const stdTcd = name => tcd(name, STD.map(([h, o])=> [h*S_H2, o*S_O2]));
/* Their GC table (v549) as the GC software writes a calibration's: UTF-16 LE with its mark,
   ';' between quoted names and the cells, CRLF, an Analysis column naming each injection
   (the last name long, to be cut in its column), other gases beside H₂ and O₂. Only the
   names are read: the values here, nonsense on purpose, must go nowhere. */
const STD_NAMES = ['cal_H2_0.05%_001', 'cal_H2_0.1%_001', 'cal_H2_0.2%_001', 'cal_O2_0.02%_001', 'cal_O2_0.05%_001', 'cal_O2_0.1%_001 and a long remark the software kept'];
function calTable(name, names = STD_NAMES){
  const head = '"Analysis";"Injection date";"CH4 (A) [%Mol]";"H2 (B) [%Mol]";"O2 (B) [%Mol]";"N2 (B) [%Mol]";"Total (%)";';
  const rows = names.map((nm, k)=>{ const m = 10*60 + 33*k, h = Math.floor(m/60); return `"${nm}";10/29/2026 ${h % 12 || 12}:${String(m % 60).padStart(2, '0')}:36 ${h < 12 ? 'AM' : 'PM'};0.00000;${(7 + k).toFixed(5)};${(3 + k).toFixed(5)};57.87601;157.68375;`; });
  return { name, mimeType: 'text/csv', buffer: Buffer.from('\ufeff' + [head, ...rows].join('\r\n') + '\r\n', 'utf16le') };
}
// A standard's chromatogram as the browser reads it back from stdTcd(name)'s file (k: its column).
const stdY = (name, k)=> chromatogram(STD[k][0]*S_H2, STD[k][1]*S_O2, 101 + 7*k + name.length).map(v=> +v.toFixed(5));

/* ---- The page ---- */
const rowsOf = page => page.$$eval('#gcFileTableWrap tr.file-row', trs=> trs.map(tr=> ({
  label: tr.querySelector('.file-label').value, files: [...tr.querySelectorAll('.fname-text')].map(e=> e.textContent),
  grips: tr.querySelectorAll('.fpart-grip').length, sample: !!tr.querySelector('select.file-sample'), warn: [...tr.querySelectorAll('.fpart.is-warn .fname-text')].map(e=> e.textContent) })));
async function load(page, files, rows){
  await page.setInputFiles('#gcFiles', files);
  await page.waitForFunction(n=> document.querySelectorAll('#gcFileTableWrap tr.file-row').length === n && !document.querySelector('.dz-loading'), rows, { timeout: 20000 });
  await settle(page);
}
// Every Integration card idle with nothing left to integrate (its calibration's too): its
// status line says nothing (v545: no "N chromatograms integrated"), or that there is none.
async function integrated(page){
  await page.waitForFunction(()=>{
    const st = [...document.querySelectorAll('#tab-gc .gci-status')];
    return st.length && st.every(s=> s.dataset.state === 'done' || s.dataset.state === 'none');
  }, null, { timeout: 60000 });
  await settle(page);
}
// A selector's list (snav.js): opened by its name, its items read, closed by Escape.
async function listOf(page, sel){
  await page.locator(`${sel} .snav-pick`).click();
  await page.waitForSelector('.snav-menu');
  const items = await page.$$eval('.snav-menu [data-i]', bs=> bs.map(b=> ({ text: b.querySelector('.snav-item').textContent, bad: b.classList.contains('is-bad'), cur: b.classList.contains('is-current') })));
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=> !document.querySelector('.snav-menu'));
  return items;
}
const idxOf = (card, which)=> card.locator(`[id$="${which}Idx"]`).textContent();
/* Integrate (v578): its button's label, whether disabled and highlighted; the job seen running
   (a card's status, or the calibration window's); every chromatogram's integration slowed by
   `ms` (its message to its worker held back: a run to stop under way; 0, as before); a press
   past the button's turn (utils.js quickPress takes none within 600 ms of it). */
const integ = loc => loc.evaluate(b=> [b.textContent, b.disabled, b.classList.contains('primary')]);
const running = (page, sel = '#tab-gc .gci-status')=> page.waitForFunction(s=> document.querySelector(s)?.dataset.state === 'running', sel, { timeout: 20000 });
// (each chromatogram handed to a worker noted, its first values: window.__posts)
const slow = (page, ms)=> page.evaluate(ms=>{
  const W = window.__Worker || (window.__Worker = window.Worker);
  window.__posts = [];
  window.Worker = class extends W { postMessage(d){ window.__posts.push(Array.from(d.y.slice(0, 4))); if (ms) setTimeout(()=> super.postMessage(d), ms); else super.postMessage(d); } };
}, ms);
async function pressAfterTurn(page, btn){ await page.waitForTimeout(650); await btn.click(); await settle(page); }
/* A Stop pressed while another card's run goes on: the chromatograms integrated at the press,
   counted in the click's task before the card's own listener holds what there is then (read
   after the press, the other card's run had brought more meanwhile: v591, the count raced with
   it, 17 said against 15 counted under load). */
async function stopAt(page, btn){
  await page.evaluate(async ()=>{ const { kept } = await import('./utils.js'); document.addEventListener('click', ()=>{ window.__atStop = kept.made['gc-tcd'] || 0; }, { capture: true, once: true }); });
  await pressAfterTurn(page, btn);
  return page.evaluate(()=> window.__atStop);
}
const chroms = n => `${n} chromatogram${n === 1 ? '' : 's'}`;
// The default method as the status names it where its results are shown (v628: with its injection, the user's standard method's)
const FROM = 'H₂-O₂ fit 268–326 s, injection 0.25 mL at 14 mL/min, split 1:1, purge 0 mL/min';
const fitted = page => page.evaluate(async ()=> (await import('./utils.js')).kept.made['gc-tcd'] || 0);
const alerts = (page, sel = '#gcAlerts')=> page.$$eval(`${sel} .alert`, els=> els.map(e=> e.innerText.replace(/\s+/g, ' ').trim()));
const starred = async page => (await tabLabels(page))[0].endsWith('*');
const steps = async page => (await history(page, 'gc')).index;
// A zip of CSVs, each by its name without its card's, read as rows; the project bar's.
const zipped = buf => Object.fromEntries(readZip(buf).map(e=> [e.name.replace(/^.* - /, ''), parseCsv(e.data.toString('utf8').replace(/^﻿/, ''), ';')]));
const zip = async page => zipped((await download(page, ()=> page.click('.proj-csv'))).buf);
const column = (rows, h)=>{ const j = rows[0].indexOf(h); assert.ok(j >= 0, `no column ${h} in ${rows[0].join(' | ')}`); return rows.slice(1).map(r=> r[j]); };
const num = s => parseFloat(String(s).replace(',', '.'));
// A file's own grip dragged onto another file (`to`: its name), or off every file (null).
// (a file's part in a list: the module's, or `wrap`'s, the Calibration window's: v618)
const part = (page, name, wrap = '#gcFileTableWrap')=> page.locator(`${wrap} .fpart`).filter({ has: page.locator('.fname-text', { hasText: new RegExp(`^${name.replace(/[.()]/g, '\\$&')}$`) }) });
async function dragFile(page, name, to, wrap = '#gcFileTableWrap'){
  // (a file shaking from a drop refused, v620, still: its grip moves under the pointer)
  await page.waitForFunction(()=> !document.querySelector('.fpart.field-invalid'));
  const g = await part(page, name, wrap).locator('.fpart-grip').boundingBox();
  const b = to ? await part(page, to, wrap).boundingBox() : await page.locator(`${wrap} thead th`).nth(3).boundingBox();
  await page.mouse.move(g.x + g.width/2, g.y + g.height/2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width/2 + 10, g.y + g.height/2 + 6, { steps: 3 });
  await page.mouse.move(b.x + b.width/2, b.y + b.height/2, { steps: 8 });
  const lit = await page.$$eval(`${wrap} .fpart.drop-on .fname-text, ${wrap} .fpart.drop-alone .fname-text`, els=> els.map(e=> e.textContent));
  await page.mouse.up();
  await settle(page);
  return lit;
}
/* A drop by a file's grip refused (v620): the file dropped on shaken in red as a value refused
   (utils.js flashFieldInvalid: its class), why said under it; read right after the drop. */
const flash = page => page.evaluate(()=>{ const r = document.querySelector('.field-rule-float');
  return { on: [...document.querySelectorAll('.fpart.field-invalid .fname-text')].map(e=> e.textContent), rule: r ? r.textContent : null }; });
/* A project as an older version saved it, rows of files paired as v620 no longer pairs them (two
   of a kind, or two counts: `pairs`, [head, second] by name), opened: from the files loaded, its
   state exported and so changed (`edit`, its files then). */
async function pairedOld(page, title, pairs, edit = ()=>{}){
  const { obj } = await exportProject(page), files = obj.state.files;
  for (const [a, b] of pairs){ const i = files.findIndex(f=> f.name === b), { included: _i, held: _h, ...B } = files[i]; files.splice(i, 1); files.find(f=> f.name === a).mate = B; }
  edit(files);
  await importProject(page, projectFile(env, title + '.datatreat', { ...obj, title }, { sign: true }));
  await openProject(page, 'gc', title); await settle(page);
}
async function dragRow(page, from, to){
  const h = await page.locator('#gcFileTableWrap tr.file-row').nth(from).locator('.drag-handle').boundingBox();
  const r = await page.locator('#gcFileTableWrap tr.file-row').nth(to).boundingBox();
  await page.mouse.move(h.x + h.width/2, h.y + h.height/2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width/2, r.y + r.height*0.2, { steps: 8 });
  await page.mouse.up();
  await settle(page);
}

/* ---- By hand: the rates of a run (gcalt.test.mjs's): m 15 mg, Q 2 mL/min, 25 °C, 1 atm, the
   injection delay 60.6 s, light-on at the first injection, the interval 0–24 h ---- */
const R = 8.314462618/101.325, F = 2/1000*60/(R*298.15);
const rateOfPct = pct => 1e3*pct/100*F*1e6/15;      // µmol g⁻¹ h⁻¹
function meanRate(pcts){
  const t = [0, ...pcts.map((_, k)=> (20*60*k + 60.6)/3600)], r = [0, ...pcts.map(rateOfPct)];
  let s = 0; for (let i = 1; i < t.length; i++) s += (t[i] - t[i - 1])*(r[i] + r[i - 1])/2;
  return s/t[t.length - 1];
}

test('tables alone: a grip each (v581), one dragged onto the other refused (v620: to v619 paired), nothing changed; no Integration card, "+" a Production Rate card with no menu, the state as v543\'s', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('plain.csv', tableRows()), altTable('plain-alt.txt', tableRows())], 2);
    assert.deepEqual((await rowsOf(page)).map(r=> [r.files, r.grips]), [[['plain.csv'], 1], [['plain-alt.txt'], 1]], 'a grip a file (to v580 none)');
    assert.equal(await page.locator('#tab-gc .an-card').count(), 1);
    assert.equal(await page.locator('#tab-gc .an-card .gci-body').count(), 0, 'no Integration card');
    assert.equal(await page.locator('#tab-gc .an-card .an-type.is-fixed').count(), 1, 'the title names its kind');
    const st = await moduleState(page, 'gc');
    assert.deepEqual(Object.keys(st).sort(), ['cards', 'files']);
    assert.ok(st.files.every(f=> !('mate' in f) && !('tcd' in f)));
    assert.equal(await fitted(page), 0);
    assert.equal(await page.locator('#tab-gc .gc-src .alert').count(), 0, 'nothing said of a source');
    // Two tables dragged one onto the other: refused, the file dropped on shaken in red with why
    // under it, nothing changed, no step (v620, the user's decision: to v619 paired, the first used).
    const h0 = await history(page, 'gc'), files = async ()=> (await rowsOf(page)).map(r=> r.files.join(' + '));
    await dragFile(page, 'plain-alt.txt', 'plain.csv');
    assert.deepEqual(await flash(page), { on: ['plain.csv'], rule: '“plain.csv” + “plain-alt.txt”: two GC tables: not paired; a GC table pairs with raw chromatograms.' });
    assert.deepEqual([await files(), await history(page, 'gc')], [['plain.csv', 'plain-alt.txt'], h0], 'nothing paired, nothing in the history');
    assert.deepEqual((await rowsOf(page)).map(r=> r.grips), [1, 1], 'the grips still there');
    assert.equal(await page.locator('#tab-gc .an-card .gci-body').count(), 0, 'still no Integration card');
    await page.click('#gcAddAn'); await settle(page);
    assert.equal(await page.locator('.an-menu:not([hidden])').count(), 0, 'no menu');
    assert.equal(await page.locator('#tab-gc .an-card').count(), 2, 'a Production Rate card added');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('auto-pairing: _TCD in any case, " (1)" on either name, the .txt table; raw chromatograms told by content; one row, both names, one label, one Sample; the row\'s download both files', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    const files = [table('runA.csv', tableRows()), tcd('runA_TCD.csv', areas()),
      table('runB (1).csv', tableRows()), tcd('runB_tcd.csv', areas()),
      altTable('runC.txt', tableRows()), tcd('runC_TCD (1).csv', areas()),
      tcd('mystery.csv', areas(truth.slice(0, 10)), true), table('lonely.csv', tableRows())];
    await load(page, files, 5);
    // (v618: the only table and raw chromatograms the names leave, of two counts: not paired, said)
    assert.ok((await alerts(page)).some(a=> a.includes('lonely.csv + mystery.csv: 12 injections in the table, 10 chromatograms: not paired; they must be as many.')));
    const rows = await rowsOf(page);
    assert.deepEqual(rows.map(r=> r.files), [['runA.csv', 'runA_TCD.csv'], ['runB (1).csv', 'runB_tcd.csv'], ['runC.txt', 'runC_TCD (1).csv'], ['mystery.csv'], ['lonely.csv']]);
    assert.deepEqual(rows.map(r=> r.label), ['runA', 'runB (1)', 'runC', 'mystery', 'lonely'], 'the table\'s label');
    assert.deepEqual(rows.map(r=> r.sample), [true, true, true, false, true], 'a Sample select but for raw chromatograms alone');
    assert.deepEqual(rows.map(r=> r.grips), [2, 2, 2, 1, 1], 'a grip a file');
    const st = await moduleState(page, 'gc');
    assert.deepEqual(st.files.map(f=> [f.name, f.mate ? f.mate.name : null, f.tcd ? f.tcd.n : null]),
      [['runA.csv', 'runA_TCD.csv', null], ['runB (1).csv', 'runB_tcd.csv', null], ['runC.txt', 'runC_TCD (1).csv', null], ['mystery.csv', null, 10], ['lonely.csv', null, null]]);
    assert.equal(st.cards[0].type, 'integ', 'an Integration card, before the Production Rate card');
    assert.equal(st.cards[1].type, 'rate');
    // A pair's download: both its files, byte for byte.
    const d = await download(page, ()=> page.locator('#gcFileTableWrap tr.file-row').nth(0).locator('.dl-file').click());
    const z = Object.fromEntries(readZip(d.buf).map(e=> [e.name, e.data]));
    assert.deepEqual(Object.keys(z).sort(), ['runA.csv', 'runA_TCD.csv']);
    assert.ok(z['runA_TCD.csv'].equals(files[1].buffer) && z['runA.csv'].equals(files[0].buffer));
    // Raw chromatograms alone: said under the drop zone, left out of Analysis (four samples).
    assert.ok((await alerts(page)).some(a=> a.includes('mystery.csv: raw chromatograms with no table')));
    assert.equal(await page.locator('#tab-gc .an-card').nth(1).locator('.gc-row').count(), 4);
    // A file dropped later pairs with one alone of its name.
    await load(page, [tcd('lonely_TCD.csv', areas())], 5);
    assert.deepEqual((await rowsOf(page))[4].files, ['lonely.csv', 'lonely_TCD.csv']);
    await integrated(page);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v618 (the user's request): files told by what they hold, paired by their names, else by their
   counts (as many injections as chromatograms, the only two of that count); a count several share,
   none paired, said; a file neither a table nor raw chromatograms, not loaded, said why; by hand
   (a file's grip), raw chromatograms onto a table of another count refused (v620: the file dropped on shaken, why under it); a file
   paired or parted by hand never paired again by a drop; all of it a step, undone, saved and
   opened again as it was. */
test('pairs by content (v618): unrelated names by their counts, a count shared said, a file of neither kind refused; by hand refused of two counts; parted by hand never paired again; undone, saved and opened', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    const names = async ()=> (await rowsOf(page)).map(r=> r.files.join(' + ')), ten = truth.slice(0, 10);
    await load(page, [table('monday.csv', tableRows()), tcd('x1.csv', areas()), table('tuesday.csv', tableRows(1, ten)), tcd('x2.csv', areas(ten)), { name: 'notes.csv', mimeType: 'text/csv', buffer: Buffer.from('hello\n') }], 2);
    assert.deepEqual(await names(), ['monday.csv + x1.csv', 'tuesday.csv + x2.csv'], 'two pairs by their counts, 12 and 10');
    assert.deepEqual(await alerts(page), ['✕ Not loaded: notes.csv: neither a GC table (no injection date and H₂ or O₂ column under a header) nor raw chromatograms (its first lines not all numbers).']);
    await load(page, [table('a.csv', tableRows()), table('b.csv', tableRows(1.1)), tcd('y.csv', areas())], 5);
    // (the files of a count shared, one group, each its count: v643, to v638 one line)
    assert.deepEqual(await alerts(page), ['⚠ Loaded, to check: Which table goes with which raw chromatograms cannot be told: not paired; drop one pair at a time, or drag a file by its own grip onto its partner (3 files). y.csv: raw chromatograms with no table: shown in Integration, left out of Analysis, with no injection times.']);
    assert.deepEqual(await page.locator('#gcAlerts details.alert-group').first().locator('li').allTextContents(), ['a.csv', 'b.csv', 'y.csv'].map(n=> n + ': 12 injections or chromatograms'));
    const s0 = await steps(page);
    // by hand: 10 chromatograms onto a table of 12, refused; y.csv onto b.csv, paired, a step
    await dragFile(page, 'x2.csv', 'a.csv');
    assert.deepEqual(await flash(page), { on: ['a.csv'], rule: '“a.csv” + “x2.csv”: 12 injections in the table, 10 chromatograms: not paired; they must be as many.' }, 'the file dropped on shaken, why under it (v620: to v619 a banner)');
    assert.deepEqual([await names(), await steps(page)], [['monday.csv + x1.csv', 'tuesday.csv + x2.csv', 'a.csv', 'b.csv', 'y.csv'], s0]);
    await dragFile(page, 'y.csv', 'b.csv');
    assert.deepEqual([(await names()).slice(2), await steps(page)], [['a.csv', 'b.csv + y.csv'], s0 + 1]);
    // parted by hand: neither paired again by a drop; a.csv, not touched by hand, is
    await dragFile(page, 'y.csv', null);
    await load(page, [tcd('z.csv', areas())], 5);
    assert.deepEqual((await names()).slice(2), ['a.csv + z.csv', 'b.csv', 'y.csv']);
    const st = await moduleState(page, 'gc');
    assert.deepEqual(st.files.map(f=> [f.name, f.hand === true, f.mate ? [f.mate.name, f.mate.hand === true] : null]),
      [['monday.csv', false, ['x1.csv', false]], ['tuesday.csv', false, ['x2.csv', false]], ['a.csv', false, ['z.csv', false]], ['b.csv', true, null], ['y.csv', true, null]]);
    // undone: z.csv out, then b.csv and y.csv paired again; redone; saved and opened again as it was
    await undo(page); await undo(page);
    assert.deepEqual((await names()).slice(2), ['a.csv', 'b.csv + y.csv']);
    await undo(page, true); await undo(page, true);
    assert.deepEqual((await names()).slice(2), ['a.csv + z.csv', 'b.csv', 'y.csv']);
    await integrated(page);
    await saveAs(page, 'pairs v618');
    await openProject(page, 'gc', 'pairs v618'); await settle(page);
    assert.deepEqual(await names(), ['monday.csv + x1.csv', 'tuesday.csv + x2.csv', 'a.csv + z.csv', 'b.csv', 'y.csv']);
    assert.deepEqual((await moduleState(page, 'gc')).files.map(f=> f.hand === true), [false, false, false, true, true], 'the marks kept');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v620 (the user's request: "don't impose it, but if the table is not in chronological order,
   take it as it is and warn"): a table whose injections go back in time loaded in the file's
   order, said to check where it first goes back; one in order, nothing. */
test('a table out of time order (v620): loaded in the file\'s order, said where it goes back; one in order, nothing', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    const csv = (name, times)=> ({ name, mimeType: 'text/csv', buffer: Buffer.from('Injection Date,H2 (A) [%Mol],O2 (A) [%Mol]\n' + times.map((t, k)=> `11/3/2026 ${t},0.0${k + 1},0.02\n`).join('')) });
    await load(page, [csv('back.csv', ['9:00:00 AM', '3:22:00 PM', '10:07:00 AM']), csv('fine.csv', ['9:00:00 AM', '10:07:00 AM', '3:22:00 PM'])], 2);
    assert.deepEqual((await alerts(page)).filter(a=> a.includes('time order')), ['⚠ Loaded, to check: back.csv: its injections are not in time order (line 4, 10:07 after 15:22 on 3 Nov): kept in the file\'s order.']);
    const st = await moduleState(page, 'gc');
    assert.deepEqual(st.files.map(f=> f.injDates.map(d=> new Date(d).getUTCHours())), [[9, 15, 10], [9, 10, 15]], 'kept in the file\'s order');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('the two grips: pair, swap, stand alone, reorder; each a step and a change, undone', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('A.csv', tableRows()), tcd('A_TCD.csv', areas()), table('B.csv', tableRows()), tcd('C_TCD.csv', areas())], 2);
    await integrated(page);
    const names = async ()=> (await rowsOf(page)).map(r=> r.files.join(' + '));
    // (v618: B.csv and C_TCD.csv, the only two the names leave, as many: paired by their counts)
    assert.deepEqual(await names(), ['A.csv + A_TCD.csv', 'B.csv + C_TCD.csv']);
    await dragFile(page, 'C_TCD.csv', null);
    await saveAs(page, 'grips');
    assert.deepEqual(await names(), ['A.csv + A_TCD.csv', 'B.csv', 'C_TCD.csv']);
    const s0 = await steps(page);
    // Onto a file alone: paired with it; its partner left alone, in its row.
    assert.deepEqual(await dragFile(page, 'A_TCD.csv', 'B.csv'), ['B.csv'], 'the whole target file lit');
    assert.deepEqual(await names(), ['A.csv', 'B.csv + A_TCD.csv', 'C_TCD.csv']);
    assert.equal(await steps(page), s0 + 1); assert.ok(await starred(page));
    // Onto a file paired: the two swap.
    await dragFile(page, 'C_TCD.csv', 'A_TCD.csv');
    assert.deepEqual(await names(), ['A.csv', 'B.csv + C_TCD.csv', 'A_TCD.csv']);
    // A table onto raw chromatograms alone: the table first in their row, its label the row's.
    await dragFile(page, 'A.csv', 'A_TCD.csv');
    assert.deepEqual(await names(), ['B.csv + C_TCD.csv', 'A.csv + A_TCD.csv']);
    assert.deepEqual((await rowsOf(page)).map(r=> r.label), ['B', 'A']);
    // Off every file: it stands alone, under its row.
    assert.deepEqual(await dragFile(page, 'C_TCD.csv', null), ['C_TCD.csv'], 'the file itself lit, dashed');
    assert.deepEqual(await names(), ['B.csv', 'C_TCD.csv', 'A.csv + A_TCD.csv']);
    // The row's grip moves the row, its pair with it.
    await dragRow(page, 2, 0);
    assert.deepEqual(await names(), ['A.csv + A_TCD.csv', 'B.csv', 'C_TCD.csv']);
    assert.equal(await steps(page), s0 + 5);
    // A press on a grip, no move: nothing.
    const g = await part(page, 'A_TCD.csv').locator('.fpart-grip').boundingBox();
    await page.mouse.click(g.x + g.width/2, g.y + g.height/2); await settle(page);
    assert.equal(await steps(page), s0 + 5);
    for (let i = 0; i < 5; i++) await undo(page);
    assert.deepEqual(await names(), ['A.csv + A_TCD.csv', 'B.csv', 'C_TCD.csv']);
    assert.equal(await starred(page), false, 'back to the saved project');
    await undo(page, true);
    assert.deepEqual(await names(), ['A.csv', 'B.csv + A_TCD.csv', 'C_TCD.csv']);
    // The per-sample values follow the tables (a mass typed for B stays B's).
    const st = await moduleState(page, 'gc');
    assert.deepEqual(st.files.map(f=> f.name), ['A.csv', 'B.csv', 'C_TCD.csv']);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v621 (the user's decision): a project of before v620 holding pairs that cannot be one, two
   tables and two files of raw chromatograms, opens with them unpaired, each file a row of its own
   in its place (the second table a sample of its own; the raw chromatograms each alone in
   Integration), said in "Opened, to check" as a drop says it, nothing unsaved; paired again by
   hand, refused. Fails on v620 (opened paired: of two tables the first used, the second ignored,
   two files of raw chromatograms shown together, said under the drop zone). */
test('a project of before v620 with two tables paired and two files of raw chromatograms paired (v621): opened unpaired, each its own row, said; by hand refused', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    // (twin_TCD.csv is a table: misnamed, not paired by its name, v618; two tables and two files of
    // raw chromatograms of 12 each: none paired by their counts, said)
    await load(page, [table('twin.csv', tableRows()), table('twin_TCD.csv', tableRows(2)), tcd('P_TCD.csv', areas()), tcd('Q_TCD.csv', areas())], 4);
    assert.ok((await alerts(page)).some(a=> a.includes('Which table goes with which raw chromatograms cannot be told: not paired; drop one pair at a time, or drag a file by its own grip onto its partner (4 files).')));
    assert.deepEqual(await page.locator('#gcAlerts details.alert-group').first().locator('li').allTextContents(), ['twin.csv', 'twin_TCD.csv', 'P_TCD.csv', 'Q_TCD.csv'].map(n=> n + ': 12 injections or chromatograms'));
    await pairedOld(page, 'two of a kind', [['twin.csv', 'twin_TCD.csv'], ['P_TCD.csv', 'Q_TCD.csv']]);
    assert.deepEqual((await rowsOf(page)).map(r=> [r.files, r.sample]), [[['twin.csv'], true], [['twin_TCD.csv'], true], [['P_TCD.csv'], false], [['Q_TCD.csv'], false]], 'each its own row, in its place');
    assert.ok((await alerts(page)).includes('⚠ Opened, to check: twin.csv + twin_TCD.csv: two GC tables: not paired; a GC table pairs with raw chromatograms. '
      + 'P_TCD.csv + Q_TCD.csv: two raw-chromatogram files: not paired; a GC table pairs with raw chromatograms.'), (await alerts(page)).join(' / '));
    assert.equal((await activeLabel(page)).endsWith('*'), false, 'opened so: nothing unsaved');
    // Analysis: both tables samples; Integration: each file of raw chromatograms alone.
    assert.equal(await page.locator('#tab-gc .an-card').nth(1).locator('.gc-row').count(), 2);
    assert.deepEqual((await listOf(page, '#tab-gc .gci-fsel')).map(x=> x.text), ['P_TCD (no table)', 'Q_TCD (no table)']);
    await integrated(page);
    const raw = (await zip(page))['gc_raw.csv'];
    assert.deepEqual(column(raw, 'H2 (%mol) [twin_TCD]').slice(1, 3).map(num), tableRows(2).slice(0, 2).map(r=> r[0]), 'the second table its own sample');
    // Paired again by hand: refused (v620), nothing in the history.
    const h = await history(page, 'gc');
    await dragFile(page, 'twin_TCD.csv', 'twin.csv');
    assert.deepEqual([await flash(page), await history(page, 'gc')], [{ on: ['twin.csv'], rule: '“twin.csv” + “twin_TCD.csv”: two GC tables: not paired; a GC table pairs with raw chromatograms.' }, h]);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* A file's note dismissed while it heads its row (v574): marked in every state, those that hold
   it as a pair's second too; undone to one, not said again (to v573 marked there only where it
   headed a row, and said again). Raw chromatograms whose reading left a line out, said paired or
   alone (v615). (To v620 a project's table paired with a table, v621 none.) */
test('a note dismissed marks its file where a state holds it paired: undone to that state, not said again', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('odd.csv', tableRows()), lineOut(tcd('odd_TCD.csv', areas()))], 1);
    const note = async ()=> (await alerts(page)).filter(a=> a.includes('odd_TCD.csv: 1 line left out'));
    assert.deepEqual([(await rowsOf(page)).map(r=> r.files), (await note()).length], [[['odd.csv', 'odd_TCD.csv']], 1], 'paired: said');
    await dragFile(page, 'odd_TCD.csv', null);
    assert.deepEqual([(await rowsOf(page)).map(r=> r.files), (await note()).length], [[['odd.csv'], ['odd_TCD.csv']], 1], 'heading its row: said');
    const h = await history(page, 'gc');
    await page.click('#gcAlerts [data-action="gc-dismiss-check"]'); await settle(page);
    assert.equal((await note()).length, 0, 'dismissed');
    assert.deepEqual(await history(page, 'gc'), h, 'no step of the history');
    await undo(page);
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['odd.csv', 'odd_TCD.csv']]);
    assert.ok((await moduleState(page, 'gc')).files[0].mate.seen.includes('check'), 'the pair\'s second marked in the state undone to');
    assert.equal((await note()).length, 0, 'paired again: seen');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* Counts that differ (v620; v621): a table and raw chromatograms of a name, loaded unpaired, said;
   by hand refused; a project of before v620 that paired them opens with them unpaired, said in
   "Opened, to check" (v621: to v620 paired). */
test('counts that differ (v620; v621): of a name, loaded unpaired, said; by hand refused; a project of before that paired them opens unpaired, said', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('short.csv', tableRows()), tcd('short_TCD.csv', areas().slice(0, N - 1))], 2);
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['short.csv'], ['short_TCD.csv']], 'not paired (v620: to v619 paired all the same)');
    assert.ok((await alerts(page)).some(a=> a.startsWith('⚠ Loaded, to check: ' + SHORT)), 'said with the two counts');
    await dragFile(page, 'short_TCD.csv', 'short.csv');
    assert.deepEqual([await flash(page), (await rowsOf(page)).length], [{ on: ['short.csv'], rule: SHORT.replace('short.csv', '“short.csv”').replace('short_TCD.csv', '“short_TCD.csv”') }, 2], 'by hand refused');
    await pairedOld(page, 'short', [['short.csv', 'short_TCD.csv']]);
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['short.csv'], ['short_TCD.csv']], 'a project\'s pair of two counts opened unpaired (v621)');
    assert.ok((await alerts(page)).includes('⚠ Opened, to check: ' + SHORT), (await alerts(page)).join(' / '));
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v622 (the user's decision, CLAUDE.md's backward compatibility): raw chromatograms counted as
   their bytes read now, not as the project recorded them. A project whose pair the count it
   recorded fits, its bytes reading fewer: opened unpaired, said in "Opened, to check" (to v621
   paired, "not aligned" in Integration, Analysis keeping the table). Fails on v621. */
test('raw chromatograms counted as their bytes read now (v622): a project\'s pair as many by its recorded count opens unpaired, said', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('short.csv', tableRows()), tcd('short_TCD.csv', areas().slice(0, N - 1))], 2);
    await pairedOld(page, 'recorded', [['short.csv', 'short_TCD.csv']], fs=>{ fs[0].mate.tcd.n = N; });
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['short.csv'], ['short_TCD.csv']], 'counted as they read: unpaired');
    assert.ok((await alerts(page)).includes('⚠ Opened, to check: ' + SHORT), (await alerts(page)).join(' / '));
    await integrated(page);
    assert.equal((await alerts(page, '#tab-gc .gci-alerts')).filter(a=> a.includes('not aligned')).length, 0);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v622: raw chromatograms whose bytes are not stored (v604) counted as the project recorded them
   until they are loaded again; taken back (by the key of their bytes), counted as they read, the
   pair they no longer fit unpaired in the list and in the history, said under the drop zone, no
   step, nothing unsaved (to v621 not taken back, of another count than recorded: "Already
   loaded", the pair kept). Fails on v621. */
test('raw chromatograms whose bytes are not stored (v622): paired by the recorded count until loaded again; taken back, counted as they read, unpaired, said, no step', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    const raw = tcd('short_TCD.csv', areas().slice(0, N - 1));
    await load(page, [table('short.csv', tableRows()), raw], 2);
    await integrated(page);
    await pairedOld(page, 'no bytes', [['short.csv', 'short_TCD.csv']], fs=>{ Object.assign(fs[0].mate, { tcd: { n: N }, rawBytes: null }); });
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['short.csv', 'short_TCD.csv']], 'its bytes not stored: the project\'s count');
    const h = await history(page, 'gc');
    await load(page, [raw], 2);
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['short.csv'], ['short_TCD.csv']], 'taken back, counted as they read: unpaired');
    const al = await alerts(page);
    assert.ok(al.some(a=> a.startsWith('⚠ Loaded, to check: ' + SHORT)) && !al.some(a=> a.includes('Already loaded')), al.join(' / '));
    assert.deepEqual([await history(page, 'gc'), (await activeLabel(page)).endsWith('*')], [h, false], 'no step, nothing unsaved');
    assert.ok((await moduleState(page, 'gc', true)).files[1].rawBytes, 'its bytes back');
    const states = await page.evaluate(async ()=>{ const u = await import('./utils.js'); return u.getModuleHistory('gc').states.map(s=> s.files.map(f=> [f.name, f.mate ? f.mate.name : null])); });
    assert.deepEqual(states, [[['short.csv', null], ['short_TCD.csv', null]]], 'the history\'s state unpaired too');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('raw chromatograms alone: an Integration card, no sample, said; its overview by injection', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [tcd('alone_TCD.csv', areas())], 1);
    await integrated(page);
    assert.ok(await page.locator('#gcAnalyses').isVisible(), 'the cards shown');
    assert.equal(await page.locator('#tab-gc .an-card').count(), 2);
    assert.ok((await alerts(page)).some(a=> a.includes('alone_TCD.csv: raw chromatograms with no table: shown in Integration, left out of Analysis')));
    // in the Integration card's "to check" too, one file a line of its own (v645: to v644 a grey line)
    assert.deepEqual([await alerts(page, '#tab-gc .gci-alerts'), await page.locator('#tab-gc .gci-alerts details').count()],
      [['⚠ Raw chromatograms to check: alone_TCD: no GC table: shown here, left out of Analysis, with no injection times.'], 0]);
    assert.equal(await page.locator('#tab-gc .an-card').nth(1).locator('.gc-row').count(), 0, 'no sample');
    const card = page.locator('#tab-gc .an-card').nth(0);
    assert.equal(await card.locator('svg.plot[id$="Over"] .plot-label').first().textContent(), 'Injection');
    // No table, no standards: areas only.
    assert.equal(await card.locator('.gci-ovy-chip[data-y="conc"]').isDisabled(), true);
    assert.equal(await page.locator('#gcResultsBar').isVisible(), false);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* A Production Rate card with no sample (v569): every table left out, or removed with raw
   chromatograms left, lets go of the tables it had, as a card that never had any: its
   plots, legends and chips empty, its Results hidden, no CSV of its in the project's (to
   v568 the last tables stayed: in the project's CSVs, and on show beside the raw
   chromatograms). */
const rateCard = page => page.locator('#tab-gc .an-card').filter({ has: page.locator('svg[id$="Svg1"]') });
const blankCard = page => rateCard(page).evaluate((card)=>{
  const res = document.querySelector(`#gcResList [data-an="${card.dataset.an}"]`);
  const svgs = [...card.querySelectorAll('svg.plot'), ...(res ? res.querySelectorAll('svg.plot') : [])];
  const legends = [...card.querySelectorAll('.legend'), ...(res ? res.querySelectorAll('.legend') : [])];
  return { drawn: svgs.filter(s=> s.childElementCount).length, tools: card.querySelectorAll('.plot-tool-btns').length, dl: card.querySelectorAll('.plot-wrap > .plot-dl-btn').length,
    legends: legends.map(l=> l.textContent).join(''), chips: card.querySelectorAll('.gc-gas-chip').length, src: card.querySelector('.gc-src').textContent };
});
const BLANK = { drawn: 0, tools: 0, dl: 1, legends: '', chips: 0, src: '' };
async function csvNames(page){
  const [d] = await Promise.all([page.waitForEvent('download', { timeout: 2500 }).catch(()=> null), page.click('.proj-csv')]);
  return d ? readZip(fs.readFileSync(await d.path())).map(e=> e.name.replace(/^.* - /, '')).sort() : null;
}

test('no sample (v569): every table left out, or the table removed with raw chromatograms left, the Production Rate card lets go of its tables: no plot, no legend, no CSV', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('one.csv', tableRows()), table('two.csv', tableRows(2))], 2);
    assert.ok((await blankCard(page)).drawn > 0, 'drawn');
    assert.deepEqual(await csvNames(page), ['gc_info.csv', 'gc_raw.csv', 'gc_results.csv', 'mean_rates.csv']);
    // Every table left out: the card as one that never had any, no CSV.
    await page.locator('#gcFileTableWrap .incl-all').click(); await settle(page);
    assert.equal(await page.locator('#gcFileTableWrap tr.file-row.is-excluded').count(), 2);
    assert.equal(await csvNames(page), null, 'no CSV of the tables left out');
    assert.deepEqual(await blankCard(page), BLANK);
    // Taken back in (an undo, then the box again): drawn and written again.
    await undo(page);
    assert.deepEqual(await csvNames(page), ['gc_info.csv', 'gc_raw.csv', 'gc_results.csv', 'mean_rates.csv']);
    assert.ok((await blankCard(page)).drawn > 0, 'drawn again');
    await undo(page, true);
    assert.deepEqual(await blankCard(page), BLANK);
    await page.locator('#gcFileTableWrap .incl-all').click(); await settle(page);
    assert.equal((await blankCard(page)).tools, 1, 'its toolbar back');
    assert.deepEqual(await csvNames(page), ['gc_info.csv', 'gc_raw.csv', 'gc_results.csv', 'mean_rates.csv']);
    // A table and raw chromatograms of another run; the tables removed, the raw chromatograms left.
    await load(page, [tcd('zz_TCD.csv', areas())], 3);
    await integrated(page);
    for (let k = 0; k < 2; k++){ await page.locator('#gcFileTableWrap .row-del').first().click(); await settle(page); }
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['zz_TCD.csv']]);
    assert.ok(await page.locator('#gcAnalyses').isVisible(), 'the cards shown (Integration\'s)');
    assert.deepEqual(await blankCard(page), BLANK);
    assert.equal(await rateCard(page).locator('[id$="Legend"]').first().textContent(), '', 'no "one H₂ / one O₂" left');
    const left = await csvNames(page);
    assert.ok(!left || !left.some(n=> /^(gc_raw|gc_results|mean_rates|gc_info)\.csv$/.test(n)), String(left));
    assert.equal(await page.locator('#gcResultsBar').isVisible(), false);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('the Integration card: its two selectors, the chromatogram over its residuals (their x linked), the overview one gas at a time, hovered and clicked; no trapezoid', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('one.csv', tableRows()), tcd('one_TCD.csv', areas()), table('two.csv', tableRows()), tcd('two_TCD.csv', areas())], 2);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0);
    // The selectors (v546): the file's over the plot at its left, the chromatogram's over the
    // run overview at its left; each `‹ n/N ›` then its name.
    assert.deepEqual((await listOf(page, '#tab-gc .gci-fsel')).map(x=> x.text), ['one', 'two']);
    const inj = await listOf(page, '#tab-gc .gci-ksel');
    assert.equal(inj.length, N);
    assert.equal(inj[0].text, '#1 · 13/11 10:00'); assert.ok(inj[0].cur);
    assert.equal(await card.locator('.gci-ksel .snav-name').getAttribute('title'), 'Injection 1 · 13/11 10:00 of 12', 'its tooltip whole');
    assert.deepEqual(inj.filter(x=> x.bad), [], 'nothing suspicious: the table proportional to the areas');
    /* Where they sit: the file's on the line over the chromatogram, at its left, the plot's
       toolbar at the right of that line, as a Tauc plot's (to v545 between the selectors);
       the chromatogram's on the line over the run overview (under the chromatogram's
       legend), at its left, the overview's toolbar at the right of its line; each plot 6 px
       under its line; no "Run overview" title. Then Windows: its title's top (its letters')
       on the chromatogram frame's top edge (CLAUDE.md, v549; v546–v548 on the selector's
       line), its box under it, right of the plot. */
    const geo = await card.evaluate(c=>{
      const r = s => c.querySelector(s).getBoundingClientRect(), mid = b => (b.top + b.bottom)/2;
      const nav = r('.gci-nav'), ovn = r('.gci-ov-nav'), tb = r('.gci-pair > .plot-btn-col'), otb = r('.plot-wrap:has(> svg.gci-over) > .plot-btn-col');
      const ch = r('svg.gci-chrom'), ov = r('svg.gci-over'), lg = r('[id$="ChromLegend"]');
      return { order: [r('.gci-fsel .snav-steps').right <= r('.gci-fsel .snav-pick').left, r('.gci-ksel .snav-steps').right <= r('.gci-ksel .snav-pick').left],
        f: [r('.gci-fsel').left - ch.left, mid(r('.gci-fsel')) - mid(nav), mid(tb) - mid(nav), tb.right - ch.right, ch.top - nav.bottom].map(v=> Math.round(v*10)/10),
        k: [r('.gci-ksel').left - ov.left, mid(r('.gci-ksel')) - mid(ovn), mid(otb) - mid(ovn), otb.right - ov.right, ov.top - ovn.bottom].map(v=> Math.round(v*10)/10),
        below: ovn.top - lg.bottom, steps: [r('.gci-fsel .snav-steps').width, r('.gci-ksel .snav-steps').width],
        caps: [...c.querySelectorAll('.txt-caption')].map(x=> x.textContent), text: c.innerText,
        win: [r('.gci-win-box').top - ch.top, r('.gci-win-box').left - ch.right] };
    });
    assert.deepEqual(geo.order, [true, true], 'the arrows first, then the name');
    const zero = (xs, what)=> xs.forEach((v, i)=> assert.ok(Math.abs(v - [0, 0, 0, 0, 6][i]) <= 1, `${what}: ${xs}`));
    zero(geo.f, 'the file\'s selector over the chromatogram at its left, the plot\'s toolbar at the right of its line');
    zero(geo.k, 'the chromatogram\'s selector over the overview at its left, the overview\'s toolbar at the right of its line');
    assert.ok(geo.below > 0, 'the overview\'s line under the chromatogram\'s legend');
    assert.ok(geo.steps[0] === geo.steps[1] && geo.steps[0] > 100, `the arrows' groups one width: ${geo.steps}`);
    assert.ok(!geo.caps.includes('Run overview') && !/Run overview/i.test(geo.text), 'no "Run overview" title');
    const wt = await firstTop(page, '#tab-gc .an-card:nth-child(1)', { frame: 'svg.gci-chrom', head: '.gci-win-head' });
    assert.ok(Math.abs(wt.top - wt.frame) <= 1 && wt.text === 'WINDOWS', `Windows: its title's top on the frame's: ${JSON.stringify(wt)}`);
    assert.ok(geo.win[0] > 10 && geo.win[1] > 0, `its box under its title, right of the plot: ${geo.win}`);
    // The chromatogram: the raw data, the model, the baseline, H₂, O₂ and S310, the window's lines;
    // its residuals under it. One plot: the two touch, together as tall as a standard plot.
    const chrom = card.locator('svg.plot[id$="Chrom"]'), resid = card.locator('svg.plot[id$="Resid"]');
    assert.ok(await chrom.locator('.plot-gdata path').count() >= 6, 'its curves');
    assert.equal(await chrom.locator('.plot-goverlay circle').count(), 2, 'the window\'s two edges, draggable');
    assert.ok(await resid.locator('.plot-gdata path').count() >= 2, 'the residual');
    const box = await card.evaluate(c=>{ const a = c.querySelector('svg.gci-chrom').getBoundingClientRect(), b = c.querySelector('svg.gci-resid').getBoundingClientRect(), o = c.querySelector('svg.gci-over').getBoundingClientRect(); return { w: a.width, h: a.height + b.height, gap: b.top - a.bottom, ratio: a.height/b.height, wb: b.width, ow: o.width, oh: o.height }; });
    assert.ok(Math.abs(box.h - box.w/1.618) < 1 && Math.abs(box.gap) < 0.5 && Math.abs(box.ratio - 3) < 0.02 && box.wb === box.w, `a standard plot's size, 3 : 1: ${JSON.stringify(box)}`);
    assert.ok(box.ow === box.w && Math.abs(box.oh - box.h/2) < 1, 'the overview as wide, half as tall');
    assert.equal(await card.locator('.gci-pair .plot-tool-btn[title="Zoom area"]').count(), 1, 'one toolbar for both, the plot\'s own');
    assert.equal(await card.locator('.gci-tools').count(), 0);
    // Only the residuals' axis carries the time's numbers and title; the two y axes aligned.
    const ax = await card.evaluate(c=>{ const P = c.querySelector('svg.gci-chrom')._plot, Q = c.querySelector('svg.gci-resid')._plot;
      const labels = s => [...c.querySelector(s).querySelectorAll('.plot-gaxes .plot-label')].map(t=> t.textContent);
      return { cl: labels('svg.gci-chrom'), rl: labels('svg.gci-resid'), ct: P.noXTickLabels, rt: Q.noXTickLabels, ml: [P.margin.l, Q.margin.l], mb: P.margin.b, mt: Q.margin.t,
        raw: P._stored.find(e=> e.key === 'raw').xs, view: [P.xmin, P.xmax], res: Q._stored.find(e=> e.key === 'residual').xs }; });
    assert.deepEqual(ax.cl, ['TCD signal']); assert.deepEqual(ax.rl, ['Retention time (s)', 'Residual']);
    assert.ok(ax.ct && !ax.rt && ax.ml[0] === ax.ml[1] && ax.mb === 0 && ax.mt === 0);
    // The whole chromatogram held, the view on the H₂/O₂ zone; the residuals in the fit window only.
    assert.ok(ax.raw[0] === T[0] && ax.raw[ax.raw.length - 1] === T[T.length - 1] && ax.view[0] > T[0], `the whole chromatogram, the zone shown: ${ax.view}`);
    assert.ok(ax.res[0] >= 268 && ax.res[ax.res.length - 1] <= 326, 'residuals inside the fit window');
    // Zoomed in one panel (the one under the pointer): the other's x follows, its y does not.
    const views = ()=> card.evaluate(c=> ['svg.gci-chrom', 'svg.gci-resid'].map(s=>{ const P = c.querySelector(s)._plot; return [P.xmin, P.xmax, P.ymin, P.ymax]; }));
    const at = (sel, x, y)=> card.evaluate((c, [sel, x, y])=>{ const s = c.querySelector(sel), r = s.getBoundingClientRect(), P = s._plot; return { x: r.left + P.px(x), y: r.top + P.py(y) }; }, [sel, x, y]);
    const v0 = await views();
    await card.locator('.gci-pair .plot-tool-btn[title="Zoom area"]').click();
    assert.equal(await resid.evaluate(s=> s._plot._mode), 'zoom', 'the tool armed in both');
    const [cy0, cy1] = [v0[0][2] + 0.3*(v0[0][3] - v0[0][2]), v0[0][2] + 0.8*(v0[0][3] - v0[0][2])];
    await chrom.scrollIntoViewIfNeeded();
    let a = await at('svg.gci-chrom', 284, cy1), b = await at('svg.gci-chrom', 306, cy0);
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up(); await settle(page);
    const v1 = await views();
    assert.ok(Math.abs(v1[0][0] - 284) < 0.3 && Math.abs(v1[0][1] - 306) < 0.3, `the chromatogram zoomed: ${v1[0]}`);
    assert.deepEqual(v1[1].slice(0, 2), v1[0].slice(0, 2), 'the residuals\' x with it');
    assert.deepEqual(v1[1].slice(2), v0[1].slice(2), 'their y not');
    const ry = [v1[1][2]*0.5, v1[1][3]*0.5];
    await resid.scrollIntoViewIfNeeded();
    a = await at('svg.gci-resid', 290, ry[1]); b = await at('svg.gci-resid', 300, ry[0]);
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up(); await settle(page);
    const v2 = await views();
    assert.ok(Math.abs(v2[1][0] - 290) < 0.3 && Math.abs(v2[1][1] - 300) < 0.3, `the residuals zoomed: ${v2[1]} (${JSON.stringify([a, b])})`);
    assert.deepEqual(v2[0].slice(0, 2), v2[1].slice(0, 2), 'the chromatogram\'s x with the residuals\'');
    assert.deepEqual(v2[0].slice(2), v1[0].slice(2), 'its y not');
    // A reset (double click with the tool on): the zone again, in both.
    await chrom.scrollIntoViewIfNeeded();
    a = await at('svg.gci-chrom', 295, (v2[0][2] + v2[0][3])/2);
    await page.mouse.dblclick(a.x, a.y); await settle(page);
    const v3 = await views();
    assert.deepEqual(v3[0], v0[0]); assert.deepEqual(v3[1].slice(0, 2), v0[0].slice(0, 2));
    await card.locator('.gci-pair .plot-tool-btn[title="Zoom area"]').click();
    // One toolbar for both: the image (current view) of the two, stacked; the CSV of both, the
    // whole chromatogram; the composer takes them as two panels, either of which can go.
    const png = await download(page, ()=> card.locator('.gci-pair .plot-tool-btn[title="Download current view"]').click());
    assert.ok(png.buf.readUInt32BE(20)/2 > box.h, `the image as tall as the two: ${png.buf.readUInt32BE(20)/2} px for ${box.h}`);
    const cz = await download(page, ()=> card.locator('.gci-pair .plot-csv-btn').click());
    const crows = parseCsv(cz.buf.toString('utf8').replace(/^\uFEFF/, ''), ';');
    // (v582: each window named in ASCII as the legend names it, H2-O2; to v581 by its key, H2O2)
    assert.ok(cz.name.endsWith('chromatogram.csv') && ['Time (s)', 'TCD signal', 'model (H2-O2)', 'baseline (H2-O2)', 'residual (H2-O2)', 'H2-O2 window from (s)'].every(h=> crows[0].includes(h)) && !crows[0].some(h=> h.includes('H2O2')), crows[0].join(' | '));
    assert.equal(crows.length - 1, T.length, 'the whole chromatogram');
    await card.locator('.gci-pair .plot-tool-btn[title="Figure composer (advanced export)"]').click();
    await page.waitForSelector('.fig-backdrop .fig-svg path');
    const groups = ()=> page.$$eval('.fig-backdrop .fig-group', gs=> gs.map(g=> [...g.querySelectorAll('.fig-slabel')].map(i=> i.value)));
    let gr = await groups();
    assert.equal(gr.length, 2, 'two panels');
    assert.ok(gr[0].includes('raw') && gr[1].includes('residual') && !gr[0].includes('residual'), JSON.stringify(gr));
    // (v582: the window's lines named as Windows names it, H₂-O₂; to v581 by its key, "model (H2O2)")
    assert.ok(gr[0].includes('model (H₂-O₂)') && gr[0].includes('baseline (H₂-O₂)') && !gr.flat().some(n=> n.includes('H2O2')), JSON.stringify(gr));
    // (v584: its peaks named as Windows names them, H₂ and O₂, there, in its legend and at their
    // places on the chromatogram; to v583 the engine's "H2", "O2")
    assert.ok(['H₂', 'O₂', 'S310'].every(n=> gr[0].includes(n)) && !gr.flat().some(n=> /\b[HO]2\b/.test(n)), JSON.stringify(gr));
    const shownNames = await card.evaluate(c=> [c.querySelector('.gci-legend').textContent, [...c.querySelectorAll('svg.gci-chrom text.gci-ov:not(.gci-nb-lb)')].map(t=> t.textContent)]);
    assert.ok(/H₂.*O₂.*S310/.test(shownNames[0]) && !/[HO]2/.test(shownNames[0]), shownNames[0]);
    assert.deepEqual(shownNames[1], ['H₂', 'O₂', 'S310'], 'the peaks\' places');
    assert.deepEqual(await page.$$eval('.fig-backdrop .fig-panel input[data-pk="ylabel"]', xs=> xs.map(x=> x.value)), ['TCD signal', 'Residual'], 'each its own Y title');
    await page.locator('.fig-backdrop [data-del-panel="1"]').click();
    gr = await groups();
    assert.ok(gr.length === 1 && !gr[0].includes('residual') && gr[0].includes('raw'), 'the residuals left out with their panel');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=> !document.querySelector('.fig-backdrop'));
    // The values of the chromatogram on show (Peaks): H₂ and O₂, area within the fit's error of the truth.
    const vals = await card.locator('table.gci-values tbody tr').evaluateAll(trs=> trs.map(tr=> [...tr.cells].map(c=> c.textContent)));
    assert.deepEqual(vals.map(v=> v[0]), ['H2', 'O2']);
    assert.ok(Math.abs(num(vals[0][1]) - areas()[0][0]) < 0.01*areas()[0][0], `H₂ area ${vals[0][1]}`);
    // No trapezoid anywhere: neither in the Windows, nor in Peaks, nor in the CSV, nor on the plot.
    // (v631: the injection's numbers in the Options window, a line of its methods here)
    assert.deepEqual(await card.locator('.gci-method input').evaluateAll(xs=> xs.map(x=> x.dataset.k)), ['w0:from', 'w0:to']);
    assert.deepEqual(await card.locator('table.gci-values th').allTextContents(), ['Gas', 'Area ± sd', 'Apex (s)', 'χ²r', 'Conc.', 'GC table']);
    assert.equal(await card.locator('.gci-win-head > span').textContent(), 'Windows');
    assert.equal(await card.locator('.gci-values-head > span').textContent(), 'Peaks');
    const integ = (await zip(page))['integration.csv'];
    assert.ok(!integ[0].some(h=> /trap/i.test(h)), integ[0].join(' | '));
    assert.ok(!/trap/i.test(await card.locator('.gci-legend').first().textContent()));
    // Calibration… and Options… at the foot of the side column, side by side, together as wide as it (v631).
    const cb = await card.evaluate(c=>{ const s = c.querySelector('.gci-side').getBoundingClientRect(), [a, b] = [...c.querySelectorAll('.gci-side > .gci-btns > .btn')].map(x=> x.getBoundingClientRect());
      return [a.left - s.left, s.right - b.right, a.top - b.top, Math.abs(a.width - b.width), a.height]; });
    assert.ok(Math.abs(cb[0]) < 1 && Math.abs(cb[1]) < 1 && Math.abs(cb[2]) < 1 && cb[3] < 1 && cb[4] > 30 && cb[4] < 36, `the buttons ${cb}`);
    assert.deepEqual(await card.locator('.gci-side > .gci-btns > .btn').allTextContents(), ['Calibration…', 'Options…']);
    // The arrows: the next chromatogram (the keys too), the next file; the list straight to one.
    await card.locator('.gci-knext').click(); await settle(page);
    assert.equal(await idxOf(card, 'Inj'), '2/12');
    await page.keyboard.press('ArrowRight'); await settle(page);
    assert.equal(await idxOf(card, 'Inj'), '3/12', '→ steps the chromatograms');
    await card.locator('.gci-fnext').click(); await settle(page);
    assert.equal(await idxOf(card, 'File'), '2/2');
    assert.equal(await card.locator('[id$="File"]').textContent(), 'two');
    assert.equal(await idxOf(card, 'Inj'), '1/12');
    await card.locator('.gci-ksel .snav-pick').click(); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await settle(page);
    assert.equal(await idxOf(card, 'Inj'), '12/12', 'the list: the last one');
    await card.locator('.gci-knext').click(); await settle(page);
    assert.equal(await idxOf(card, 'Inj'), '1/12');
    // The overview: one gas at a time; each injection's fit and the table's value.
    const over = card.locator('svg.plot[id$="Over"]');
    const chips = ()=> card.locator('.gci-ov-chip').evaluateAll(cs=> cs.map(c=> c.classList.contains('is-on')));
    assert.deepEqual(await chips(), [true, false]);
    assert.ok(await over.locator('.plot-gdata circle').count() >= N, 'the fits');
    assert.ok(await over.locator('.plot-gdata path').count() >= N, 'the table\'s values');
    assert.equal(await over.locator('.plot-gdata rect').count(), 0, 'no trapezoids');
    await card.locator('.gci-ov-chip[data-g="o2"]').click(); await settle(page);
    assert.deepEqual(await chips(), [false, true], 'O₂ alone');
    assert.match(await over.evaluate(s=> s._plot.ylabel), /^O₂/);
    // One colour for every gas's fits (H₂'s blue, v546), on the plot and on its key; the GC
    // table's crosses half the size they were (v545: 3.5), under the fits' dots.
    const marks = await over.evaluate(s=>{ const st = s._plot._stored, f = st.find(x=> x.key === 'o2 fit'), t = st.find(x=> x.key === 'o2 table'); return { fit: f.color, r: f.r, cross: [t.shape, t.r, t.sw, t.color] }; });
    assert.equal(marks.fit, '#3aa0ff', 'O₂\'s fits blue');
    assert.equal(await card.locator('[id$="OverLegend"] .gci-mk-dot').first().evaluate(i=> getComputedStyle(i).color), 'rgb(58, 160, 255)', 'its key too');
    assert.deepEqual(marks.cross, ['cross', 1.75, 1.4, '#9aa3ad'], 'the crosses half the size, grey');
    assert.ok(marks.cross[1] + marks.cross[2]/2 < marks.r, 'a cross under a dot hidden by it');
    await card.locator('.gci-ov-chip[data-g="h2"]').click(); await settle(page);
    // As area, the table's value times the run's k: on the fits' scale.
    await card.locator('.gci-ovy-chip[data-y="area"]').click(); await settle(page);
    const sc = await over.evaluate(s=>{ const st = s._plot._stored; return { fit: st.find(e=> e.key === 'h2 fit').ys, tab: st.find(e=> e.key === 'h2 table').ys }; });
    sc.fit.forEach((v, k)=> assert.ok(Math.abs(sc.tab[k] - v) < 0.02*v, `injection ${k + 1}: table × k ${sc.tab[k]}, fit ${v}`));
    /* Hovered (v546): its point alone drawn again, in a lighter shade of its colour and
       half again as large (v548; a tenth larger to v547), with no halo, no ring, no white
       centre, its label as before; the one on show too. */
    const hl = ()=> over.evaluate(s=>{ const g = s.querySelector('.gci-hl'); return g ? { sel: g.dataset.sel, hov: g.dataset.hov, pts: [...g.querySelectorAll('.gci-hl-pt')].map(c=> c.getAttribute('fill')),
      r: [...g.querySelectorAll('.gci-hl-pt')].map(c=> +c.getAttribute('r') + (c.getAttribute('stroke') && c.getAttribute('stroke') !== 'none' ? (+c.getAttribute('stroke-width') || 1)/2 : 0)), stroke: [...g.querySelectorAll('.gci-hl-pt')].map(c=> c.getAttribute('stroke')), more: g.querySelectorAll('circle:not(.gci-hl-pt), .gci-hl-halo').length,
      label: g.querySelector('.plot-pick-label') ? g.querySelector('.plot-pick-label').textContent : '' } : null; });
    /* Sizes as seen (v547): a radius plus half its stroke, read from the drawn circles (to
       v546 the r attributes alone were compared, and the dot's ring outgrew the point). */
    const fitR = await over.evaluate(s=>{ const c = s._plot._stored.find(x=> x.key === 'h2 fit')._el.querySelector('circle'), st = c.getAttribute('stroke');
      return +c.getAttribute('r') + (st && st !== 'none' ? (+c.getAttribute('stroke-width') || 1)/2 : 0); });
    const h0 = await hl(), lit = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(h0.pts[0] || '');
    assert.ok(Math.abs(h0.r[0]/fitR - 1.5) <= 0.01, `the point on show half again as large as the dot as seen: ${h0.r[0]} against ${fitR}`);
    assert.deepEqual({ ...h0, pts: h0.pts.length, r: h0.r.length }, { sel: '0', hov: '', pts: 1, r: 1, stroke: ['none'], more: 0, label: '' }, 'the chromatogram on show: lighter, half again as large, nothing round it');
    assert.ok(lit && [0x3a, 0xa0, 0xff].every((c, i)=> +lit[i + 1] >= c) && +lit[1] > 0x3a + 40 && +lit[1] < 0xd0 && +lit[2] < 0xf0, `a lighter shade of the fits' blue, not white: ${h0.pts[0]}`);
    const pt = k => over.evaluate((s, k)=>{ const P = s._plot, b = s.getBoundingClientRect(), e = P._stored.find(x=> x.key === 'h2 fit'); return { x: b.left + P.px(e.xs[k]), y: b.top + P.py(e.ys[k]) }; }, k);
    let q = await pt(3);
    await page.mouse.move(q.x + 2, q.y - 2); await settle(page);
    let h = await hl();
    assert.equal(h.hov, '3'); assert.equal(h.pts.length, 2);
    assert.ok(Math.abs(h.r[1]/fitR - 1.5) <= 0.01, `hovered: half again as large as the dot as seen: ${h.r[1]} against ${fitR}`);
    assert.deepEqual([h.r[1], h.stroke[1], h.more, h.pts[1]], [h0.r[0], 'none', 0, h0.pts[0]], 'hovered: as the one on show');
    assert.match(h.label, /^Injection 4 · 13\/11 11:00fit: [\d.]+GC table: 0\.08 %molχ²ᵣ: [\d.]+$/);
    q = await pt(7);
    await page.mouse.click(q.x, q.y); await settle(page);
    assert.equal(await idxOf(card, 'Inj'), '8/12', 'the injection clicked shown');
    await page.mouse.move(5, 5); await settle(page);
    h = await hl();
    assert.equal(h.sel, '7'); assert.equal(h.hov, ''); assert.equal(h.pts.length, 1, 'its brightening kept');
    // Chosen by the arrows: its point brightened. The old dashed line is gone.
    await card.locator('.gci-knext').click(); await settle(page);
    assert.equal((await hl()).sel, '8');
    assert.equal(await over.locator('.gc-int-hl').count(), 0);
    // The Windows' numbers: an edge in a neighbour said; a step, undone.
    const s0 = await steps(page), field = k => card.locator(`.gci-method input[data-k="${k}"]`);
    await field('w0:from').fill('263'); await field('w0:from').press('Enter'); await settle(page);
    // (v581: the window named as Windows names it, H₂-O₂; to v580 by its key, H2O2)
    assert.equal(await card.locator('.gci-method .gci-flag').textContent(), '⚠ The H₂-O₂ window (263–326 s) reaches S264 (262–267.5 s), which its model has no peak for: the fit degrades there.');
    // (a compact warning, v571, G08: to v570 an amber line)
    assert.equal(await card.locator('.gci-method .alert.warn.compact.gci-flag').count(), 1);
    assert.equal(await steps(page), s0 + 1);
    await undo(page);
    assert.equal(await card.locator('.gci-method .gci-flag').count(), 0);
    assert.equal(await steps(page), s0);
    // A window made too short: not taken, its field flashing, its rule in red under the window
    // (v571, C19 and G11: to v570 a warning box "Not taken:" over the chromatogram); no step; the
    // next drawing lets it go. Windows' title still on the plot frame's top.
    const was = await field('w0:from').inputValue(), to = +(await field('w0:to').inputValue());
    await field('w0:from').fill(String(to - 2)); await field('w0:from').press('Enter');
    await page.waitForSelector('#tab-gc .gci-method input[data-k="w0:from"].field-invalid');
    await settle(page);
    assert.equal(await card.locator('.gci-method .gci-win-rule').textContent(), 'The H₂-O₂ window must start at least 5 s before it ends.');
    assert.equal(await field('w0:from').inputValue(), was, 'the edge as it was');
    assert.equal(await card.locator('.gci-notice .alert').count(), 0, 'no box over the chromatogram');
    assert.equal(await steps(page), s0, 'no step');
    const rt = await firstTop(page, '#tab-gc .an-card:nth-child(1)', { frame: 'svg.gci-chrom', head: '.gci-win-head' });
    assert.ok(Math.abs(rt.top - rt.frame) <= 1, `Windows' top on the frame's with the rule under a window: ${JSON.stringify(rt)}`);
    await card.locator('.gci-knext').click(); await settle(page);
    assert.equal(await card.locator('.gci-method .gci-win-rule').count(), 0, 'gone at the next drawing');
    /* v631: under the windows, a line of the card's injection methods (their numbers in the Options
       window): Standard's, v628's default (0.25 mL, 14 mL/min, split 1:1: V/F 0.536 s), whole in
       its tooltip; Windows' title still on the plot frame's top, the line inside the side column. */
    assert.equal(await card.locator('.gci-inj-sum').textContent(), 'Standard (V/F 0.536 s)');
    assert.equal(await card.locator('.gci-inj').getAttribute('title'), 'Injection: Standard (V/F 0.536 s)');
    const it = await firstTop(page, '#tab-gc .an-card:nth-child(1)', { frame: 'svg.gci-chrom', head: '.gci-win-head' });
    assert.ok(Math.abs(it.top - it.frame) <= 1, `Windows' top on the frame's with the injection's line: ${JSON.stringify(it)}`);
    assert.ok(await card.evaluate(c=>{ const s = c.querySelector('.gci-side').getBoundingClientRect(), b = c.querySelector('.gci-inj').getBoundingClientRect(); return b.left >= s.left - 0.5 && b.right <= s.right + 0.5; }), 'inside the side column');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v631: the card's Options window (the user's request: its settings that are not dragged on the
   plot, the declared and the real gas, and injection methods of the user's own put on files; no
   name read from the files). Opened from Options… beside Calibration…, the focus in it; Standard's
   numbers v630's; a number a numeric field of the app's (',' read and rewritten, refused out of
   its rule, the purge emptied 0), the real gas moving τ₁'s centre and not V/F; each change a step,
   pending until Integrate, undone with the window open; + Method (Standard's copy, its name to
   type), renamed (another's name refused, any case), changed with no file on it: applied at once;
   a file ticked and put on it, pending, Integrate integrating that file alone; its CSV rows by
   their method; files ticked with Shift+click, put back on Standard: nothing to integrate; a
   method deleted, its files back on Standard; the card's line of methods following; Escape closing
   it, the focus back on Options…. */
test('the Options window (v631): methods made, renamed, changed and deleted, files ticked and put on one (that file alone integrated), each a step, undone', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('one.csv', tableRows()), tcd('one_TCD.csv', areas()), table('two.csv', tableRows()), tcd('two_TCD.csv', areas())], 2);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), W = page.locator('.gco-modal');
    const sum = ()=> card.locator('.gci-inj-sum').textContent(), state = ()=> card.locator('.gci-status').getAttribute('data-state');
    const f = (m, k)=> W.locator(`[data-m="${m}"][data-k="${k}"]`), cell = (m, c)=> W.locator(`tr[data-m="${m}"] .${c}`).textContent();
    const vals = m => Promise.all(['loop', 'column', 'split', 'purge'].map(k=> f(m, k).inputValue()));
    const type = async (m, k, v)=>{ await f(m, k).fill(v); await f(m, k).press('Enter'); await settle(page); };
    const rows = ()=> W.locator('.gco-file').evaluateAll(rs=> rs.map(r=> [r.querySelector('.gco-fname').textContent, r.querySelector('.gco-fmeth').selectedOptions[0].textContent, r.querySelector('.gco-tick').checked]));
    const n0 = await fitted(page), s0 = await steps(page);
    const open = async ()=>{ await card.locator('.gci-opts').click(); await page.waitForSelector('.gco-modal .modal-box', { state: 'visible' }); };
    // (Integrate on the card, the window closed by Done, then opened again)
    const integrate = async ()=>{ await W.locator('.dt-modal-foot [data-done]').click(); await page.waitForSelector('.gco-modal', { state: 'hidden' }); await card.locator('.gci-integ').click(); await integrated(page); };
    await open();
    assert.equal(await page.evaluate(()=> !!document.activeElement.closest('.gco-modal .modal-box')), true, 'the focus in it');
    assert.deepEqual(await W.locator('.gco-meths tbody tr').evaluateAll(trs=> trs.map(tr=> [...tr.cells].map(c=>{ const i = c.querySelector('input, select'); return i ? (i.tagName === 'SELECT' ? i.selectedOptions[0].textContent : i.value) : c.textContent; }))),
      [['Standard', '0.25', '14', '1', '0', 'N₂', 'Ar', '0.536', '0.536', '']], 'Standard, v630\'s');
    assert.ok(await W.evaluate(w=>{ const b = w.querySelector('.modal-box').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }), 'within the page');
    // a number: ',' read and rewritten, a step, pending; refused out of its rule; the purge emptied 0, no step
    await type(0, 'loop', '0,3');
    assert.deepEqual([await f(0, 'loop').inputValue(), await steps(page), await state(), await sum()], ['0.3', s0 + 1, 'pending', 'Standard (V/F 0.643 s)']);
    await f(0, 'loop').fill('0'); await f(0, 'loop').press('Enter');
    await page.waitForSelector('.gco-modal input[data-k="loop"].field-invalid');
    assert.equal(await page.locator('.field-rule-float').textContent(), 'A number, above 0.');
    await settle(page);
    assert.equal(await f(0, 'loop').inputValue(), '0.3', 'refused: as it was');
    await type(0, 'purge', '');
    assert.deepEqual([await f(0, 'purge').inputValue(), await steps(page)], ['0', s0 + 1], 'the purge emptied: 0, no step');
    // the real gas He for N₂ declared: τ₁'s centre × 1.40 / 1.454, V/F as shown the same
    await f(0, 'real').selectOption('he'); await settle(page);
    assert.deepEqual([await cell(0, 'gco-vf'), await cell(0, 'gco-tau'), await sum(), await steps(page)], ['0.643', '0.619', 'Standard (V/F 0.643 s, τ₁ 0.619 s)', s0 + 2]);
    await undo(page); await undo(page);
    assert.deepEqual([await vals(0), await f(0, 'real').inputValue(), await steps(page), await state(), await sum()], [['0.25', '14', '1', '0'], 'ar', s0, 'done', 'Standard (V/F 0.536 s)'], 'undone, the window open: v630\'s, nothing pending');
    assert.equal(await W.isVisible(), true);
    // + Method: Standard's copy, "Method 2", its name to type; no file on it: applied at once
    await W.locator('.gco-add').click(); await settle(page);
    assert.equal(await page.evaluate(()=> document.activeElement.dataset.k), 'name', 'its name to type');
    assert.deepEqual([await f(1, 'name').inputValue(), await vals(1), await steps(page), await state()], ['Method 2', ['0.25', '14', '1', '0'], s0 + 1, 'done']);
    await type(1, 'name', ' split 2:1 ');
    assert.deepEqual([await f(1, 'name').inputValue(), await steps(page), await sum()], ['split 2:1', s0 + 2, 'Standard (V/F 0.536 s) · split 2:1 (V/F 0.536 s)']);
    await f(1, 'name').fill('STANDARD'); await f(1, 'name').press('Enter');
    await page.waitForSelector('.gco-modal input[data-k="name"].field-invalid');
    assert.equal(await page.locator('.field-rule-float').textContent(), 'A name no other method has.');
    await settle(page);
    assert.deepEqual([await f(1, 'name').inputValue(), await steps(page)], ['split 2:1', s0 + 2], 'another\'s name: refused');
    await type(1, 'split', '2');
    assert.deepEqual([await cell(1, 'gco-vf'), await steps(page), await state()], ['0.357', s0 + 3, 'done'], 'a method with no file: applied at once');
    // the files: two ticked and put on split 2:1, one step, pending; Integrate: two's chromatograms alone
    assert.deepEqual(await rows(), [['one', 'Standard', false], ['two', 'Standard', false]]);
    await W.locator('.gco-file').nth(1).locator('.gco-tick').click(); await settle(page);
    assert.equal(await W.locator('.gco-assign option').first().textContent(), 'Put the 1 file ticked on…');
    await W.locator('.gco-assign').selectOption('1'); await settle(page);
    assert.deepEqual([await rows(), await steps(page), await state()], [[['one', 'Standard', false], ['two', 'split 2:1', true]], s0 + 4, 'pending']);
    await integrate();
    assert.deepEqual([await fitted(page) - n0, await steps(page)], [N, s0 + 5], 'two alone integrated, applied in one step');
    const integ = (await zip(page))['integration.csv'];
    assert.deepEqual([column(integ, 'Method').slice(N - 1, N + 1), column(integ, 'Split ratio').slice(N - 1, N + 1), column(integ, 'Real gas')[0]], [['Standard', 'split 2:1'], ['1.00', '2.00'], 'Ar'], 'each file\'s row its method\'s');
    await open();
    assert.equal((await rows())[1][2], true, 'the files ticked kept');
    await W.locator('.gco-file').nth(1).locator('.gco-tick').click(); await settle(page);
    // both ticked (a click, then Shift+click), put on Standard: nothing to integrate, its results there still
    await W.locator('.gco-file').nth(0).locator('.gco-tick').click(); await settle(page);
    await W.locator('.gco-file').nth(1).locator('.gco-tick').click({ modifiers: ['Shift'] }); await settle(page);
    assert.deepEqual((await rows()).map(r=> r[2]), [true, true], 'Shift+click: the rows between alike');
    await W.locator('.gco-assign').selectOption('0'); await settle(page);
    assert.deepEqual([(await rows()).map(r=> r[1]), await state()], [['Standard', 'Standard'], 'pending']);
    await integrate();
    assert.equal(await fitted(page) - n0, N, 'nothing more fitted');
    await open();
    // two back on split 2:1 by its own choice, then split 2:1 deleted: two back on Standard, nothing pending
    await W.locator('.gco-file').nth(1).locator('.gco-fmeth').selectOption('1'); await settle(page);
    assert.equal(await state(), 'pending');
    await W.locator('[data-del="1"]').click(); await settle(page);
    assert.deepEqual([await W.locator('.gco-meths tbody tr').count(), (await rows()).map(r=> r[1]), await state(), await sum()], [1, ['Standard', 'Standard'], 'done', 'Standard (V/F 0.536 s)']);
    const sDel = await steps(page);
    await undo(page);
    assert.deepEqual([await W.locator('.gco-meths tbody tr').count(), (await rows()).map(r=> r[1]), await state(), await steps(page)], [2, ['Standard', 'split 2:1'], 'pending', sDel - 1], 'undone: the method and its file back');
    // Escape closes it, the focus back on Options…
    await page.keyboard.press('Escape');
    await page.waitForSelector('.gco-modal', { state: 'hidden' });
    assert.equal(await page.evaluate(()=> document.activeElement.classList.contains('gci-opts')), true);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('suspicious: an injection out of proportion with the GC table (beyond 10 %) marked, in red, one within 10 % not, a scale off alike at every injection none', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    /* Both tables 10 % high (the software's own scale off); "odd" with its 6th H₂ 20 % higher
       still (its area 16.7 % under k × its table value: marked) and its 3rd 6 % higher (5.7 %
       under: within v546's 10 %, which v545's 3 % marked). */
    const odd = tableRows(1.1).map(([hh, o], k)=> [k === 5 ? +(hh*1.2).toFixed(6) : k === 2 ? +(hh*1.06).toFixed(6) : hh, o]);
    await load(page, [table('even.csv', tableRows(1.1)), tcd('even_TCD.csv', areas()), table('odd.csv', odd), tcd('odd_TCD.csv', areas())], 2);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), over = card.locator('svg.plot[id$="Over"]');
    const reds = gas => over.evaluate((s, g)=>{ const e = s._plot._stored.find(x=> x.key === g + ' suspicious'); return e ? e.ys.map((v, k)=> Number.isFinite(v) ? k : -1).filter(k=> k >= 0) : []; }, gas);
    // A scale off alike: nothing.
    assert.deepEqual((await listOf(page, '#tab-gc .gci-ksel')).filter(x=> x.bad), []);
    assert.deepEqual(await reds('h2'), []);
    // One injection off: it alone, for H₂ alone; its name red in the selector and in the list.
    await card.locator('.gci-fsel .snav-pick').click(); await page.locator('.snav-menu [data-i="1"]').click(); await settle(page);
    assert.equal(await card.locator('[id$="File"]').textContent(), 'odd');
    assert.deepEqual((await listOf(page, '#tab-gc .gci-ksel')).map((x, k)=> x.bad ? k : -1).filter(k=> k >= 0), [5]);
    assert.deepEqual(await reds('h2'), [5], 'its fit red on the overview');
    assert.equal(await over.evaluate(s=> s._plot._stored.find(x=> x.key === 'h2 table').color), '#9aa3ad', 'the table\'s values grey');
    assert.equal(await card.locator('.gci-ksel .snav-name.is-bad').count(), 0);
    for (let i = 0; i < 5; i++) await card.locator('.gci-knext').click();
    await settle(page);
    assert.equal(await idxOf(card, 'Inj'), '6/12');
    assert.equal(await card.locator('.gci-ksel .snav-name.is-bad').count(), 1, 'its name red');
    assert.equal(await card.locator('.gci-ksel .snav-name').evaluate(e=> getComputedStyle(e).color), await page.evaluate(()=> { const d = document.createElement('i'); d.style.color = 'var(--bad)'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; }));
    const flag = await card.locator('.gci-values-box .gci-flag').textContent();
    assert.match(flag, /H₂: -1[67]\.\d % off the GC table's proportion \(k = /, flag);
    // (a compact warning, v571, G08; the previous method's not said here, G10)
    assert.match(await card.locator('.gci-values-box .alert.warn.compact.gci-flag').textContent(), /^⚠ Suspicious: H₂: /);
    assert.equal(await card.locator('table.gci-values tbody tr').first().locator('td').nth(1).evaluate(td=> td.classList.contains('gci-bad')), true);
    await card.locator('.gci-ov-chip[data-g="o2"]').click(); await settle(page);
    assert.deepEqual(await reds('o2'), [], 'O₂ in proportion');
    const integ = (await zip(page))['integration.csv'], rows = integ.slice(1).filter(r=> r[0] === 'odd_TCD.csv');
    assert.deepEqual(rows.map(r=> r[integ[0].indexOf('H2 suspicious')]), Array.from({ length: N }, (_, k)=> k === 5 ? 'yes' : 'no'));
    assert.ok(rows.every(r=> r[integ[0].indexOf('O2 suspicious')] === 'no'));
    // The 3rd, 5.7 % off: not marked, nothing said in its Peaks.
    for (let i = 0; i < 9; i++) await card.locator('.gci-knext').click();
    await settle(page);
    assert.equal(await idxOf(card, 'Inj'), '3/12');
    assert.equal(await card.locator('.gci-ksel .snav-name.is-bad').count(), 0);
    assert.equal(await card.locator('.gci-values-box .gci-flag').count(), 0);
    // The rule as the card's instructions give it.
    assert.match(await card.evaluate(c=> c.querySelector('.instr-block').textContent), /further from k × its table value than 10 % of that, and than k × 15 ppm/);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('calibration: standards typed by hand, free and zero intercept, %mol and ppm; the rates by hand from the known areas', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    // The software's table 10 % high: the standards' scale is the truth.
    await load(page, [table('cal.csv', tableRows(1.1)), tcd('cal_TCD.csv', areas())], 1);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0);
    await card.locator('.gci-cal').click();
    const m = page.locator('.gci-cal-modal');
    await m.waitFor({ state: 'visible' });
    await m.locator('.gci-cal-in').setInputFiles([calTable('standards.csv'), stdTcd('standards_TCD.csv')]);
    await page.waitForFunction(()=> /integrated/.test(document.querySelector('.gci-cal-modal .gci-cal-status').textContent), null, { timeout: 60000 });
    assert.equal(await m.locator('.gci-cal-levels tbody tr').count(), 6, 'a row a standard');
    assert.equal(await m.locator('.gci-cal-levels tbody tr svg.gci-thumb').count(), 6, 'each its thumbnail');
    const type = async (i, g, v)=>{ const f = m.locator(`input[data-j="${i}"][data-g="${g}"]`); await f.fill(String(v)); await f.press('Enter'); await settle(page); };
    for (const [i, [h, o]] of STD.entries()){ if (h) await type(i, 'h2', h); if (o) await type(i, 'o2', o); }
    const line = async g => (await m.locator(`.gci-cal-gas[data-g="${g}"] .gci-cal-line`).textContent()).replace(/\s+/g, ' ');
    const parse = s =>({ slope: num(/slope (\S+)/.exec(s)[1]), icpt: num(/intercept (\S+)/.exec(s)[1]), r2: num(/R² = (\S+)/.exec(s)[1]) });
    const h = parse(await line('h2')), o = parse(await line('o2'));
    assert.ok(Math.abs(h.slope - S_H2) < 0.01*S_H2 && Math.abs(o.slope - S_O2) < 0.02*S_O2, `slopes ${h.slope}, ${o.slope}`);
    assert.ok(h.r2 > 0.9999 && o.r2 > 0.999);
    assert.equal(await m.locator('.gci-cal-gas[data-g="h2"] .gci-cal-dev tbody tr').count(), 3, 'a deviation a level');
    // Zero intercept: 0, fixed.
    await m.locator('.gci-cal-gas[data-g="h2"] .gci-zero-chip[data-zero="1"]').click(); await settle(page);
    assert.match(await line('h2'), /intercept 0 \(fixed\)/);
    await m.locator('.gci-cal-gas[data-g="h2"] .gci-zero-chip[data-zero="0"]').click(); await settle(page);
    // A standard left out: n one less.
    await m.locator('input[data-j="1"][data-g="on"]').uncheck(); await settle(page);
    assert.match(await line('h2'), /n = 2/);
    await m.locator('input[data-j="1"][data-g="on"]').check(); await settle(page);
    await page.keyboard.press('Escape'); await settle(page);
    // The rates: from the re-integration, calibrated by the standards, the times from the table:
    // the normal case, nothing said (v644: to v643 an info, "cal: H₂ calibrated by the standards; …").
    assert.deepEqual(await alerts(page, '#tab-gc .gc-src'), []);
    let z = await zip(page);
    const raw = z['gc_raw.csv'], A = column(raw, 'H2 area [cal]').slice(1).map(num), c = column(raw, 'H2 reintegrated (%mol) [cal]').slice(1).map(num);
    assert.ok(column(raw, 'H2 source [cal]').slice(1).every(s=> s === 'reintegrated, calibrated by the standards'));
    A.forEach((a, k)=> assert.ok(Math.abs(c[k] - (a - h.icpt)/h.slope) < 2e-5 + 1e-4*c[k], `injection ${k + 1}: ${c[k]} for (${a} − b)/s`));
    A.forEach((a, k)=> assert.ok(Math.abs(a - areas()[k][0]) < 0.01*areas()[k][0], `area ${k + 1}: ${a} for ${areas()[k][0]}`));
    // (mean_rates.csv: each gas's rate as measured, then per g, v589)
    const mean = z['mean_rates.csv'][1], want = meanRate(truth.map(r=> r[0])), wantO = meanRate(truth.map(r=> r[1]));
    assert.ok(Math.abs(num(mean[2]) - want) < 0.01*want, `H₂ mean ${mean[2]} for ${want} by hand`);
    assert.ok(Math.abs(num(mean[4]) - wantO) < 0.02*wantO, `O₂ mean ${mean[4]} for ${wantO} by hand`);
    assert.ok(Math.abs(num(mean[2]) - 1.1*want) > 0.05*want, 'not the table\'s');
    // ppm: the same standards typed in ppm, the same concentrations.
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' });
    await m.locator('.gci-cal-unit-in').selectOption('ppm'); await settle(page);
    for (const [i, [hh, oo]] of STD.entries()){ if (hh) await type(i, 'h2', hh*1e4); if (oo) await type(i, 'o2', oo*1e4); }
    const hp = parse(await line('h2'));
    assert.ok(Math.abs(hp.slope*1e4 - h.slope) < 1e-3*h.slope, `per ppm ${hp.slope}, per %mol ${h.slope}`);
    await m.locator('.xrd-std-x').click(); await settle(page);
    z = await zip(page);
    assert.ok(Math.abs(num(z['mean_rates.csv'][1][2]) - num(mean[2])) < 1e-6*num(mean[2]) + 1e-9, 'the same rates');
    // Peaks: the concentration in the calibration's unit, said under the table.
    assert.equal(await card.locator('.gci-values-box .gci-units').textContent(), 'Conc. in ppm; GC table in %mol.');
    assert.equal(await card.locator('.gci-values-box .gci-from').count(), 0, 'standards: nothing taken from the software');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

const calDone = page => page.waitForFunction(()=> /^\d+ chromatograms? integrated\.$/.test(document.querySelector('.gci-cal-modal .gci-cal-status').textContent), null, { timeout: 60000 });
test('the calibration window (v549; v618 its files the module\'s list): tables and raw chromatograms paired by name, by count, by hand, a file waiting listed; each standard named by the table, drawn as the card\'s chromatogram, chosen by its row, the selector, the arrows and ← →; its title aligned; 375 px', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('run.csv', tableRows()), tcd('run_TCD.csv', areas())], 1);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), m = page.locator('.gci-cal-modal');
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' });
    const n0 = await fitted(page), s0 = await steps(page);
    const said = async ()=> (await m.locator('.gci-cal-alerts .alert').allInnerTexts()).map(t=> t.replace(/\s+/g, ' ').trim());
    const rows = ()=> m.locator('.gci-cal-levels tbody tr[data-row]').count();
    // (v618: the window's files the module's list, utils.js renderUnifiedFileList: a row each, its files, those waiting marked)
    const files = ()=> m.locator('.gci-cal-files tr.file-row').evaluateAll(trs=> trs.map(tr=> [[...tr.querySelectorAll('.fname-text')].map(e=> e.textContent).join(' + '), [...tr.querySelectorAll('.fpart.is-warn')].length > 0]));
    const W = '.gci-cal-modal .gci-cal-files';
    // Raw chromatograms alone (v618): loaded, listed, marked as waiting, said to check; no standard,
    // nothing integrated (to v617 not loaded, said in red, waiting in the window).
    await m.locator('.gci-cal-in').setInputFiles([stdTcd('std_TCD.csv')]); await settle(page);
    let a = await said();
    assert.deepEqual(a, ['⚠ Loaded, to check: std_TCD.csv: raw chromatograms (6 chromatograms) without their GC table: waiting for it, left out of the standards; drop it too, or drag a file by its own grip onto its partner.']);
    assert.deepEqual([await files(), await rows(), await fitted(page), await steps(page)], [[['std_TCD.csv', true]], 0, n0, s0 + 1], 'listed, waiting, a step; no standard');
    assert.equal(await m.locator('.gci-cal-status').isVisible(), false);
    // A pair by name whose counts differ (5 injections in the table, 6 chromatograms): loaded unpaired,
    // waiting, said (v620, the user's decision: to v619 not loaded); removed by their ×.
    await m.locator('.gci-cal-in').setInputFiles([calTable('five.csv', STD_NAMES.slice(0, 5)), stdTcd('five_TCD.csv')]); await settle(page);
    assert.deepEqual([await said(), await files()], [['⚠ Loaded, to check: five.csv + five_TCD.csv: 5 injections in the table, 6 chromatograms: not paired; they must be as many.'],
      [['std_TCD.csv', true], ['five.csv', true], ['five_TCD.csv', true]]]);
    for (let k = 0; k < 2; k++){ await m.locator('.gci-cal-files tr.file-row').nth(1).locator('.row-del').click(); await settle(page); }
    assert.deepEqual(await files(), [['std_TCD.csv', true]]);
    // A table of another count, the only one: not paired with the raw chromatograms waiting, said; listed, waiting.
    await m.locator('.gci-cal-in').setInputFiles([calTable('four.csv', STD_NAMES.slice(0, 4))]); await settle(page);
    assert.deepEqual(await said(), ['⚠ Loaded, to check: four.csv + std_TCD.csv: 4 injections in the table, 6 chromatograms: not paired; they must be as many.']);
    assert.deepEqual([await files(), await rows(), await fitted(page)], [[['std_TCD.csv', true], ['four.csv', true]], 0, n0]);
    // Paired by hand with it: refused, the file dropped on shaken, its two counts said under it (v620:
    // to v619 a banner); nothing changes, nothing in the history.
    const s1 = await steps(page), h1 = await history(page, 'gc');
    await dragFile(page, 'four.csv', 'std_TCD.csv', W);
    assert.deepEqual(await flash(page), { on: ['std_TCD.csv'], rule: '“four.csv” + “std_TCD.csv”: 4 injections in the table, 6 chromatograms: not paired; they must be as many.' });
    assert.deepEqual([await files(), await history(page, 'gc')], [[['std_TCD.csv', true], ['four.csv', true]], h1]);
    // The table of the raw chromatograms waiting dropped: paired by name in their place, one step, integrated.
    await m.locator('.gci-cal-in').setInputFiles([calTable('std.csv')]);
    await calDone(page); await settle(page);
    assert.deepEqual(await said(), [], 'nothing to check');
    assert.equal(await steps(page), s1 + 1, 'one step');
    assert.equal(await fitted(page), n0 + 6, 'its six chromatograms integrated');
    assert.deepEqual(await files(), [['std.csv + std_TCD.csv', false], ['four.csv', true]]);
    // Each standard named by the table's Analysis column (UTF-16 LE, ';', quoted); nothing
    // else read from it: no concentration.
    assert.deepEqual(await m.locator('.gci-cal-levels tbody .gci-cal-name').allTextContents(), STD_NAMES);
    assert.deepEqual(await m.locator('.gci-cal-levels thead th').allTextContents(), ['#', '', 'Injection', 'H2 area', 'O2 area', 'H2 (%mol)', 'O2 (%mol)', 'Use']);
    const long = await m.locator('.gci-cal-levels tbody tr').nth(5).locator('td.gci-cal-src').evaluate(td=>{ const n = td.querySelector('.gci-cal-name'); return { cut: n.scrollWidth > n.clientWidth + 0.5, title: td.title }; });
    assert.ok(long.cut && long.title === `${STD_NAMES[5]} (std.csv, std_TCD.csv, column 6)`, `the long name cut, whole in its tooltip: ${JSON.stringify(long)}`);
    assert.deepEqual(await m.locator('.gci-cal-levels tbody input[type="text"]').evaluateAll(xs=> xs.map(x=> x.value)), Array(12).fill(''), 'no concentration read');
    // The standard on show: the selector's name the table's, the plot its chromatogram
    // (the file's own values), the model, its residuals; the windows' edges fixed.
    const shown = ()=> page.evaluate(()=>{
      const M = document.querySelector('.gci-cal-modal'), P = M.querySelector('svg.gci-chrom')._plot, Q = M.querySelector('svg.gci-resid')._plot, raw = P._stored.find(e=> e.key === 'raw');
      return { ys: raw ? Array.from(raw.ys.slice(100, 106)) : null, model: P._stored.some(e=> /^model /.test(e.key || '')), resid: Q._stored.some(e=> e.key === 'residual'),
        idx: M.querySelector('.gci-csel .nav-count').textContent, name: M.querySelector('.gci-csel .snav-name').textContent, sel: [...M.querySelectorAll('tbody tr.selected')].map(tr=> +tr.dataset.row),
        grips: M.querySelectorAll('svg.gci-chrom .plot-goverlay circle').length, edges: P._stored.filter(e=> e.type === 'vline').length, fit: M.querySelector('.gci-cal-fit').textContent };
    });
    const showing = async (k, what)=>{
      const v = await shown();
      assert.deepEqual(v.ys, stdY('std_TCD.csv', k).slice(100, 106), `${what}: standard ${k + 1}'s chromatogram`);
      assert.ok(v.model && v.resid, `${what}: its model and residuals`);
      assert.deepEqual([v.idx, v.name, v.sel], [`${k + 1}/6`, STD_NAMES[k], [k]], what);
      assert.ok(v.grips === 0 && v.edges === 2, `${what}: the window's two edges, fixed`);
      // (v623: never negative; a gas not detected 0)
      assert.match(v.fit, /^H2: area ([\d.]+ ± [\d.]+|0 · not detected( · < [\d.]+)?), χ²r [\d.]+ · O2: area ([\d.]+ ± |0 · not detected)/, what);
    };
    await showing(0, 'loaded: the first standard');
    await m.locator('.gci-cal-levels tbody tr').nth(2).locator('td').first().click(); await settle(page);
    await showing(2, 'its row clicked');
    await m.locator('.gci-cnext').click(); await settle(page);
    await showing(3, 'the selector\'s next arrow');
    await m.locator('.gci-cal-box').focus();
    await page.keyboard.press('ArrowRight'); await settle(page);
    await showing(4, '→');
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await settle(page);
    await showing(2, '← twice');
    // (a field of a row taken shows its standard; ← → there move in the field, not the standards)
    await m.locator('input[data-j="1"][data-g="o2"]').click(); await settle(page);
    await showing(1, 'a field of its row taken');
    await page.keyboard.press('ArrowRight'); await settle(page);
    await showing(1, '→ in a field');
    assert.equal(await card.locator('.gci-ksel .nav-count').textContent(), '1/12', 'the card behind the window unmoved');
    const list = await listOf(page, '.gci-cal-modal .gci-csel');
    assert.deepEqual(list.map(x=> x.text), STD_NAMES, 'its list: the table\'s names');
    await page.locator('.gci-cal-modal .gci-csel .snav-pick').click();
    await page.locator('.snav-menu [data-i="5"]').click(); await settle(page);
    await showing(5, 'the list');
    // The toolbar the card's: one for both panels; the CSV the standard's whole chromatogram.
    assert.equal(await m.locator('.gci-cal-pair .plot-tool-btn[title="Zoom area"]').count(), 1);
    const cz = await download(page, ()=> m.locator('.gci-cal-pair .plot-csv-btn').click());
    const crows = parseCsv(cz.buf.toString('utf8').replace(/^﻿/, ''), ';');
    assert.ok(cz.name.endsWith(' - standard_chromatogram.csv') && ['Time (s)', 'TCD signal', 'model (H2-O2)', 'residual (H2-O2)'].every(h=> crows[0].includes(h)), `${cz.name}: ${crows[0].join(' | ')}`);
    assert.equal(crows.length - 1, T.length);
    assert.ok(Math.abs(num(crows[101][1]) - stdY('std_TCD.csv', 5)[100]) < 1e-3, 'the standard on show\'s');
    // CLAUDE.md: the plot on the left, the table on the right: Standards' top (its letters') on
    // the plot frame's, the toolbar on the selector's line, the column down to the plot's foot:
    // the table's box, then Integrate (v578: to v577 the table's box to the foot).
    const st = await firstTop(page, '.gci-cal-modal', { frame: '.gci-cal-pair svg.gci-chrom', head: '.gci-cal-side > .param-head' });
    assert.ok(Math.abs(st.top - st.frame) <= 1 && st.text === 'STANDARDS', `Standards' top on the frame's: ${JSON.stringify(st)}`);
    const lay = await m.evaluate(M=>{ const r = s => M.querySelector(s).getBoundingClientRect(), mid = b => (b.top + b.bottom)/2;
      return { tb: mid(r('.gci-cal-pair > .plot-btn-col')) - mid(r('.gci-cal-nav')), foot: r('.gci-cal-side .gci-integ').bottom - r('.gci-cal-pair svg.gci-resid').bottom,
        under: r('.gci-cal-side .gci-integ').top - r('.gci-cal-table').bottom, left: r('.gci-cal-side').left - r('.gci-cal-pair svg.gci-chrom').right }; });
    assert.ok(Math.abs(lay.tb) <= 1 && Math.abs(lay.foot) <= 1 && lay.under > 0 && lay.left > 0, JSON.stringify(lay));
    // The .txt export's table, no name column: its standards by number.
    await m.locator('.gci-cal-in').setInputFiles([altTable('alt.txt', [[0.1, 0], [0, 0.05]]), tcd('alt_TCD.csv', [[0.1*S_H2, 0], [0, 0.05*S_O2]])]);
    await page.waitForFunction(()=> document.querySelectorAll('.gci-cal-modal tbody tr[data-row]').length === 8);
    await calDone(page); await settle(page);
    assert.deepEqual((await m.locator('.gci-cal-levels tbody .gci-cal-name').allTextContents()).slice(6), ['injection 1', 'injection 2']);
    assert.equal(await m.locator('.gci-csel .nav-count').textContent(), '7/8', 'the first new standard shown');
    // A third pair, its files' names saying nothing (v618): paired by their counts, three standards more, named by its table.
    await m.locator('.gci-cal-in').setInputFiles([calTable('monday.csv', ['m1', 'm2', 'm3']), tcd('x 12.10.csv', [[0.05*S_H2, 0], [0.2*S_H2, 0], [0, 0.1*S_O2]])]);
    await page.waitForFunction(()=> document.querySelectorAll('.gci-cal-modal tbody tr[data-row]').length === 11);
    await calDone(page); await settle(page);
    assert.deepEqual([await files(), (await m.locator('.gci-cal-levels tbody .gci-cal-name').allTextContents()).slice(8)],
      [[['std.csv + std_TCD.csv', false], ['four.csv', true], ['alt.txt + alt_TCD.csv', false], ['monday.csv + x 12.10.csv', false]], ['m1', 'm2', 'm3']]);
    // Parted by hand (off every file): both waiting, its standards out, a step; undone: paired again, nothing integrated.
    const s2 = await steps(page), n2 = await fitted(page);
    await dragFile(page, 'x 12.10.csv', null, W);
    assert.deepEqual([(await files()).slice(3), await rows(), await steps(page)], [[['monday.csv', true], ['x 12.10.csv', true]], 8, s2 + 1]);
    await undo(page);
    assert.deepEqual([(await files())[3], await rows(), await fitted(page)], [['monday.csv + x 12.10.csv', false], 11, n2]);
    // 375 px: nothing scrolls sideways, neither the window nor its table; the plot over the
    // table; the names in their column.
    await page.setViewportSize({ width: 375, height: 800 }); await settle(page);
    const narrow = await m.evaluate(M=>{ const sc = M.querySelector('.xrd-std-scroll'), tb = M.querySelector('.gci-cal-table'), r = s => M.querySelector(s).getBoundingClientRect();
      return { sc: sc.scrollWidth - sc.clientWidth, page: document.documentElement.scrollWidth - window.innerWidth, tb: tb.scrollWidth - tb.clientWidth, below: r('.gci-cal-side').top - r('.gci-cal-pair svg.gci-resid').bottom,
        name: M.querySelector('tbody tr .gci-cal-name').clientWidth, right: r('.gci-cal-table').right - window.innerWidth }; });
    assert.ok(narrow.sc <= 0 && narrow.page <= 0 && narrow.tb <= 0 && narrow.right <= 0, `no sideways scroll: ${JSON.stringify(narrow)}`);
    assert.ok(narrow.below > 0 && narrow.name > 90, `the table under the plot, the names shown: ${JSON.stringify(narrow)}`);
    // Closed and opened again: what a drop said let go; the file waiting kept, the calibration's (v618: to v617 let go).
    await page.keyboard.press('Escape'); await settle(page);
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' });
    assert.deepEqual([await said(), (await files())[1]], [[], ['four.csv', true]]);
    // Two raw-chromatogram files, one dragged onto the other: refused, the one dropped on shaken, why under it; nothing changes (v620).
    await m.locator('.gci-cal-in').setInputFiles([stdTcd('e1_TCD.csv'), stdTcd('e2_TCD.csv')]); await settle(page);
    const h2 = await history(page, 'gc'), f2 = await files();
    await dragFile(page, 'e2_TCD.csv', 'e1_TCD.csv', W);
    assert.deepEqual(await flash(page), { on: ['e1_TCD.csv'], rule: '“e1_TCD.csv” + “e2_TCD.csv”: two raw-chromatogram files: not paired; a GC table pairs with raw chromatograms.' });
    assert.deepEqual([await files(), await history(page, 'gc')], [f2, h2]);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v621 (the user's decision): a calibration a project of before v620 holds, its pairs that cannot
   be one (a table and raw chromatograms of two counts, two files of raw chromatograms) opened
   unpaired, their files waiting in their place, raw chromatograms with their levels, said in the
   module's "Opened, to check" as a drop says it, the card named, nothing unsaved; one that can be,
   paired by hand, as it was, its standards the calibration's. Fails on v620 (opened as saved,
   nothing said). */
test('the calibration window, a project of before v620 (v621): its pairs of two counts and of two raw-chromatogram files open unpaired, waiting, said; one by hand that can be, as it was', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('run.csv', tableRows()), tcd('run_TCD.csv', areas())], 1);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), m = page.locator('.gci-cal-modal');
    const files = ()=> m.locator('.gci-cal-files tr.file-row').evaluateAll(trs=> trs.map(tr=> [[...tr.querySelectorAll('.fname-text')].map(e=> e.textContent).join(' + '), [...tr.querySelectorAll('.fpart.is-warn')].length > 0]));
    const open = async ()=>{ await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' }); await settle(page); };
    await open();
    await m.locator('.gci-cal-in').setInputFiles([calTable('std.csv'), stdTcd('std_TCD.csv'), calTable('five.csv', STD_NAMES.slice(0, 5)), stdTcd('P_TCD.csv'), stdTcd('Q_TCD.csv'), stdTcd('R_TCD.csv')]);
    await calDone(page); await settle(page);
    const waiting = [['five.csv', true], ['P_TCD.csv', true], ['Q_TCD.csv', true], ['R_TCD.csv', true]];
    assert.deepEqual(await files(), [['std.csv + std_TCD.csv', false], ...waiting]);
    await m.locator('.xrd-std-x').click(); await settle(page);
    // (as v619 paired by name, or by hand to v617: two counts, two of a kind; the pair that can be, by hand)
    const { obj } = await exportProject(page), cal = obj.state.cards.find(c=> c.type === 'integ').cal, by = n => cal.files.find(f=> f.name === n);
    const pair = (tcd, tab)=> ({ ...by(tcd), table: { name: tab, rawBytes: by(tab).rawBytes } });
    cal.files = [{ ...cal.files[0], hand: true }, pair('P_TCD.csv', 'five.csv'), pair('R_TCD.csv', 'Q_TCD.csv')];
    // (P's levels as many as the table's injections: a calibration's raw chromatograms counted as their bytes read, v621 already)
    cal.files[1].levels = [{ h2: 0.05, o2: null, on: true }, ...cal.files[1].levels.slice(1, 5)];
    await importProject(page, projectFile(env, 'cal old.datatreat', { ...obj, title: 'cal old' }, { sign: true }));
    await openProject(page, 'gc', 'cal old'); await settle(page);
    const said = (await alerts(page)).find(a=> a.startsWith('⚠ Opened, to check:'));
    assert.match(said || '', /^⚠ Opened, to check: Calibration of (.+), five\.csv \+ P_TCD\.csv: 5 injections in the table, 6 chromatograms: not paired; they must be as many\. Calibration of \1, Q_TCD\.csv \+ R_TCD\.csv: two raw-chromatogram files: not paired; a GC table pairs with raw chromatograms\.$/);
    assert.equal((await activeLabel(page)).endsWith('*'), false, 'opened so: nothing unsaved');
    const st = (await moduleState(page, 'gc')).cards.find(c=> c.type === 'integ').cal.files;
    assert.deepEqual(st.map(f=> [f.table ? `${f.table.name} + ${f.name}` : f.name, f.hand === true, (f.levels || []).length]), [['std.csv + std_TCD.csv', true, 6], ['five.csv', false, 0], ['P_TCD.csv', false, 5], ['Q_TCD.csv', false, 0], ['R_TCD.csv', false, 6]],
      'unpaired in their place, the hand\'s mark off; the pair by hand as it was');
    assert.equal(st[2].levels[0].h2, 0.05, 'its levels kept');
    await open();
    assert.deepEqual([await files(), await m.locator('.gci-cal-levels tbody tr[data-row]').count()], [[['std.csv + std_TCD.csv', false], ...waiting], 6], 'listed waiting; the standards the pair\'s');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('after a Stop (v569): standards dropped in the Calibration window are integrated, as files dropped on the module are; the window never says "Integrating" while nothing runs; v578: Stop is Integrate while it runs, the window\'s the card\'s', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await slow(page, 400);
    await load(page, [table('run.csv', tableRows()), tcd('run_TCD.csv', areas())], 1);
    const card = page.locator('#tab-gc .an-card').nth(0), m = page.locator('.gci-cal-modal');
    // Stopped part way (Integrate is Stop while it runs, highlighted): what is done kept, the rest said.
    await running(page);
    assert.deepEqual(await integ(card.locator('.gci-integ')), ['Stop', false, true]);
    await pressAfterTurn(page, card.locator('.gci-integ'));
    const n0 = await fitted(page);
    assert.ok(n0 < N, `stopped part way: ${n0}`);
    assert.equal(await card.locator('.gci-status').getAttribute('data-state'), 'stopped');
    assert.equal(await card.locator('.gci-status').textContent(), `Stopped: ${chroms(N - n0)} not integrated.`);
    assert.deepEqual(await integ(card.locator('.gci-integ')), ['Integrate', false, true]);
    await page.waitForTimeout(600);
    assert.equal(await fitted(page), n0, 'nothing runs');
    // The window opened, standards dropped: integrated, and the card's rest with them.
    await slow(page, 0);
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' });
    await m.locator('.gci-cal-in').setInputFiles([calTable('std.csv'), stdTcd('std_TCD.csv')]);
    await calDone(page); await integrated(page);
    assert.equal(await fitted(page), N + 6, 'the standards and the card\'s rest integrated');
    assert.equal(await m.locator('.gci-cal-status').textContent(), '6 chromatograms integrated.');
    assert.equal(await card.locator('.gci-status').getAttribute('data-state'), 'done');
    assert.deepEqual(await integ(m.locator('.gci-integ')), ['Integrate', true, false], 'nothing to integrate: quiet');
    // Stopped from the window with standards left: it says so, not "Integrating"; nothing runs;
    // its Integrate, the card's, integrates them.
    await slow(page, 400);
    await m.locator('.gci-cal-in').setInputFiles([calTable('second.csv'), stdTcd('second_TCD.csv')]);
    await running(page, '.gci-cal-modal .gci-cal-status');
    assert.deepEqual(await integ(m.locator('.gci-integ')), ['Stop', false, true]);
    await pressAfterTurn(page, m.locator('.gci-integ'));
    const n1 = await fitted(page);
    assert.ok(n1 < N + 12, `stopped part way: ${n1}`);
    assert.equal(await m.locator('.gci-cal-status').textContent(), `Stopped: ${chroms(N + 12 - n1)} of the standards not integrated.`);
    assert.equal(await card.locator('.gci-status').textContent(), `Stopped: ${chroms(N + 12 - n1)} not integrated.`);
    await page.waitForTimeout(600);
    assert.equal(await fitted(page), n1, 'nothing runs');
    await slow(page, 0);
    await m.locator('.gci-integ').click();
    await page.waitForFunction(()=> document.querySelector('.gci-cal-modal .gci-cal-status').textContent === '12 chromatograms integrated.', null, { timeout: 60000 });
    assert.equal(await fitted(page), N + 12, 'the standards left integrated');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v571 (ALERTS-REVIEW.md C17, X07; the review's (iii)): a run that fails (no worker can be
   made here) says why, a compact error in the card's status line (to v570 red text with no
   box) and in the calibration window's (to v570 "Stopped…", as a stop); Windows' title still
   on the plot frame's top. */
test('an integration that fails says why: a compact error in the card\'s status and in the calibration window\'s, not "Stopped" (v571)', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await page.evaluate(()=>{ window.Worker = class { constructor(){ throw new Error('no worker here (test)'); } }; });
    await load(page, [table('run.csv', tableRows()), tcd('run_TCD.csv', areas())], 1);
    await page.waitForFunction(()=> document.querySelector('#tab-gc .gci-status')?.dataset.state === 'failed', null, { timeout: 30000 });
    await settle(page);
    const card = page.locator('#tab-gc .an-card').nth(0), m = page.locator('.gci-cal-modal');
    const said = '✕ The integration failed: no worker here (test).';
    assert.equal(await card.locator('.gci-status .alert.bad.compact').textContent(), said);
    assert.equal(await card.locator('.gci-status .gci-bad').count(), 0, 'no red text with no box');
    // (v584: the Production Rate card under it told at once, with why, a compact error; to v583
    // "its integration is not done yet" to the end)
    const src = page.locator('#tab-gc .an-card').nth(1).locator('.gc-src');
    assert.equal(await src.locator('.alert.bad.compact').textContent(), '✕ The GC software\'s table used instead of the re-integration (Integration):run: the integration failed: no worker here (test).');
    assert.ok(!/not done yet/.test(await src.textContent()), await src.textContent());
    const wt = await firstTop(page, '#tab-gc .an-card:nth-child(1)', { frame: 'svg.gci-chrom', head: '.gci-win-head' });
    assert.ok(Math.abs(wt.top - wt.frame) <= 1, `Windows' top on the frame's: ${JSON.stringify(wt)}`);
    // The standards dropped: none integrated, the window says why, not that it was stopped.
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' });
    await m.locator('.gci-cal-in').setInputFiles([calTable('std.csv'), stdTcd('std_TCD.csv')]);
    await page.waitForFunction(()=> document.querySelectorAll('.gci-cal-modal tbody tr[data-row]').length === 6);
    await page.waitForFunction(()=> !!document.querySelector('.gci-cal-modal .gci-cal-status .alert.bad.compact'), null, { timeout: 30000 });
    await settle(page);
    assert.equal(await m.locator('.gci-cal-status').textContent(), said);
    assert.ok(!/Stopped/.test(await m.locator('.gci-cal-status').textContent()));
    const st = await firstTop(page, '.gci-cal-modal', { frame: '.gci-cal-pair svg.gci-chrom', head: '.gci-cal-side > .param-head' });
    assert.ok(Math.abs(st.top - st.frame) <= 1, `Standards' top on the frame's: ${JSON.stringify(st)}`);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('no standards: the GC software\'s scale taken over (k, the median of area/table value), said in an info alert; the rates the table\'s', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('sw.csv', tableRows(1.1)), tcd('sw_TCD.csv', areas())], 1);
    await integrated(page);
    // No alert in the card (v567: the Production Rate card says it, with where its risks are
    // written); the file's k under its Peaks, the units said plainly, no superscript on the values.
    assert.deepEqual(await alerts(page, '#tab-gc .gci-alerts'), []);
    const vbox = page.locator('#tab-gc .an-card .gci-values-box'), from = await vbox.locator('.gci-from').textContent();
    assert.match(from, /^Concentrations from the GC software's scale \(k\): k = [\d.]+ area per %mol \(H2, median of 12 injections\), [\d.]+ \(O2, median of 12 injections\)\.$/, from);
    assert.equal(await vbox.locator('.gci-units').textContent(), 'Conc. and GC table in %mol.');
    assert.ok(!/ᵗ/.test(await vbox.textContent()), 'no superscript t');
    const k = num(/k = ([\d.]+) area/.exec(from)[1]);
    const z = await zip(page), integ = z['integration.csv'];
    const A = column(integ, 'H2 area').map(num), tv = tableRows(1.1).map(r=> r[0]);
    const ratios = A.map((a, i)=> a/tv[i]).sort((x, y)=> x - y), med = (ratios[5] + ratios[6])/2;
    assert.ok(Math.abs(k - med) < 1e-4*med, `k ${k}, by hand ${med}`);
    assert.ok(column(integ, 'H2 source').every(s=> s.startsWith('transfer (k = ')));
    const ra = (await alerts(page, '#tab-gc .gc-src')).join(' ');
    assert.match(ra, /^Concentrations from the GC software's scale \(k\), no standards: sw: H₂ k = [\d.]+, O₂ k = [\d.]+\. The GC software's scale \(k\): its risks are in the instructions of Integration\.$/, ra);
    // Area / k: the table's scale, so the table's rates within the fit's noise.
    const mean = z['mean_rates.csv'][1], want = meanRate(tableRows(1.1).map(r=> r[0]));
    assert.ok(Math.abs(num(mean[2]) - want) < 0.01*want, `H₂ ${mean[2]} for ${want}`);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('the project: saved and reloaded with its pairs, method, calibration and results, nothing fitted again; a method changed a step, Integrate a step, undone, no step for results', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('keep.csv', tableRows()), tcd('keep_TCD.csv', areas())], 1);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0);
    const n0 = await fitted(page), s0 = await steps(page);
    assert.equal(n0, N);
    // A window's edge typed: a step, pending (v578); Integrate a step, results coming in none of their own.
    const to = card.locator('.gci-method input[data-k="w0:to"]');
    await to.fill('328'); await to.press('Enter'); await settle(page);
    assert.equal(await steps(page), s0 + 1);
    // Default shown (not the engine's windows) on Windows' line, centred on its letters; the
    // title's top still on the chromatogram frame's (CLAUDE.md).
    const wt = await firstTop(page, '#tab-gc .an-card:nth-child(1)', { frame: 'svg.gci-chrom', head: '.gci-win-head' });
    const def = await card.evaluate(c=>{ const b = c.querySelector('.gci-reset'), r = b.getBoundingClientRect(), t = c.querySelector('.gci-win-head > span').getBoundingClientRect(); return { hidden: b.hidden, mid: (r.top + r.bottom)/2 - (t.top + t.bottom)/2, right: c.querySelector('.gci-side').getBoundingClientRect().right - r.right }; });
    assert.ok(!def.hidden && Math.abs(def.mid) <= 1 && Math.abs(def.right) <= 1, `Default on the title's line, at its right: ${JSON.stringify(def)}`);
    assert.ok(Math.abs(wt.top - wt.frame) <= 1, `the title's top on the frame's: ${JSON.stringify(wt)}`);
    assert.equal(await card.locator('.gci-status').getAttribute('data-state'), 'pending');
    assert.equal(await fitted(page), N);
    await pressAfterTurn(page, card.locator('.gci-integ'));
    await integrated(page);
    assert.equal(await fitted(page), 2*N);
    assert.equal(await steps(page), s0 + 2, 'the swap a step, results coming in none');
    // Undone: the first method's results, kept, nothing fitted; the edit pending again, then gone.
    await undo(page);
    assert.equal(await card.locator('.gci-method input[data-k="w0:to"]').inputValue(), '328');
    assert.equal(await card.locator('.gci-status').getAttribute('data-state'), 'pending');
    await undo(page);
    assert.equal(await card.locator('.gci-method input[data-k="w0:to"]').inputValue(), '326');
    await settle(page);
    assert.equal(await fitted(page), 2*N);
    await undo(page, true); await undo(page, true);
    assert.equal(await card.locator('.gci-status').getAttribute('data-state'), 'done');
    // Standards and a level: then saved, the page reloaded.
    await card.locator('.gci-cal').click();
    const m = page.locator('.gci-cal-modal');
    await m.locator('.gci-cal-in').setInputFiles([calTable('std.csv'), stdTcd('std_TCD.csv')]);
    await page.waitForFunction(()=> /integrated/.test(document.querySelector('.gci-cal-modal .gci-cal-status').textContent), null, { timeout: 60000 });
    for (const [i, [h]] of STD.entries()) if (h){ const f = m.locator(`input[data-j="${i}"][data-g="h2"]`); await f.fill(String(h)); await f.press('Enter'); await settle(page); }
    await m.locator('.xrd-std-x').click(); await settle(page);
    const rates = (await zip(page))['mean_rates.csv'][1];
    await saveAs(page, 'tcd-keep');
    const st = await moduleState(page, 'gc');
    assert.ok(st.integ && Object.keys(st.integ).length >= 2, 'the results in the state');
    assert.ok(Object.keys(st.integ).every(k=> k.split('|')[1] === G.ENGINE_ID), 'kept under the engine\'s id (v588)');
    assert.ok(JSON.stringify(st.integ).length < 60000, 'compact');
    await page.reload(); await ready(page);
    await page.waitForSelector('#tab-gc.active'); await settle(page);
    await integrated(page);
    assert.equal(await fitted(page), 0, 'nothing fitted again');
    const after = await moduleState(page, 'gc');
    assert.equal(after.files[0].mate.name, 'keep_TCD.csv');
    assert.equal(after.cards[0].method.windows[0].to, 328);
    assert.deepEqual(after.cards[0].cal.files[0].levels.map(l=> l.h2), [0.05, 0.1, 0.2, null, null, null]);
    assert.deepEqual([after.cards[0].cal.files[0].name, after.cards[0].cal.files[0].table.name], ['std_TCD.csv', 'std.csv'], 'the pair kept, its table too');
    assert.deepEqual((await zip(page))['mean_rates.csv'][1], rates, 'the same rates');
    assert.equal(await page.locator('#tab-gc .an-card').nth(0).locator('table.gci-values tbody tr').count(), 2, 'its curves and values drawn from the results');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* ---- Integrate (v578): windows edited are pending, integrated on demand, applied at once ----
   What the card shows, the cards below it and its calibration window (while open), read from the
   page (`shown`): Peaks, the run overview's fits, the chromatogram's model, the first Production
   Rate card's plot, the window's areas and H₂ line; sampled at every frame while a run goes on
   (`sampling`, `samples`: each with the card's state then). */
async function sampling(page){
  await page.evaluate(()=>{
    const sum = st => st.filter(e=> e.ys).map(e=> e.key + ':' + Array.from(e.ys).reduce((a, b)=> a + (Number.isFinite(b) ? b : 0), 0).toFixed(6)).join('|');
    const plotOf = el => el && el._plot ? el._plot._stored : [];
    window.__shown = ()=>{
      const cards = document.querySelectorAll('#tab-gc .an-card'), card = cards[0], m = document.querySelector('.gci-cal-modal'), open = !!m && m.style.display !== 'none';
      if (!card) return null;
      return [card.querySelector('[id$="Values"]').textContent, sum(plotOf(card.querySelector('svg.gci-over'))), sum(plotOf(card.querySelector('svg.gci-chrom')).filter(e=> /^model /.test(e.key || ''))),
        cards[1] ? sum(plotOf(cards[1].querySelector('svg.plot'))) : '', open ? [...m.querySelectorAll('.gci-cal-levels td.gci-cal-a')].map(td=> td.textContent).join() : '',
        open ? (m.querySelector('.gci-cal-gas[data-g="h2"] .gci-cal-line') || {}).textContent || '' : ''];
    };
    window.__samples = []; window.__sampling = true;
    const tick = ()=>{ if (!window.__sampling) return; const st = document.querySelector('#tab-gc .gci-status'); window.__samples.push({ st: st && st.dataset.state, v: window.__shown() }); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
}
const shown = page => page.evaluate(()=> window.__shown());
const samples = page => page.evaluate(()=>{ window.__sampling = false; return window.__samples; });
// Every sample the state before or the state after, whole, never parts of each; some while it ran.
function oneSwap(all, was, now, what){
  const same = (a, b)=> JSON.stringify(a) === JSON.stringify(b);
  assert.ok(all.some(x=> x.st === 'running'), `${what}: sampled while it ran`);
  all.forEach((x, i)=> assert.ok(same(x.v, was) || same(x.v, now), `${what}: sample ${i} (${x.st}) neither before nor after: ${JSON.stringify(x.v).slice(0, 400)}`));
  const at = all.findIndex(x=> same(x.v, now));
  assert.ok(at > 0 && all.slice(at).every(x=> same(x.v, now)), `${what}: before, then after, once`);
}
const edge = async (card, k, v)=>{ const f = card.locator(`.gci-method input[data-k="${k}"]`); await f.fill(String(v)); await f.press('Enter'); };
const AB = ()=> [table('a.csv', tableRows()), tcd('a_TCD.csv', areas()), table('bb.csv', tableRows(1.05)), tcd('bb_TCD.csv', areas())];
const integCard = async page => (await moduleState(page, 'gc')).cards.find(c=> c.type === 'integ');
// (a calibration's key with "standards" before the method's parts: v624)
const applied = (keys, to)=> keys.every(k=> k.includes(`["H2O2",268,${to}],`));

/* v591: the tab's record written as the page goes, in that task (db.js putRecNow): a reload
   within the autosave's 5 s of the last result keeps every result, nothing integrated again (to
   v590 the record's write began after the page was gone: the results that came since its last
   write were lost, integrated again as the tab came back). */
test('a reload within the autosave\'s 5 s of the last result: every result kept, nothing integrated again (v591)', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, AB(), 2);
    await integrated(page);
    assert.equal(await fitted(page), 2*N);
    // (the record as the autosave last wrote it: the files' drop, none of the results yet)
    assert.deepEqual((await idb(page, 'tabs')).map(r=> Object.keys(r.state.integ || {}).length), [0], 'within the autosave\'s 5 s');
    await page.reload(); await ready(page);
    await page.waitForSelector('#tab-gc.active'); await integrated(page);
    await page.waitForTimeout(1000);
    assert.equal(await fitted(page), 0, 'nothing integrated again');
    assert.equal(Object.keys((await moduleState(page, 'gc')).integ || {}).length, 2, 'both files\' results');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v592: a saved project's CSVs from the Projects list are its open tab's, the chromatogram on
   show's among them (chromatogram.csv): the first file's first, as the project opened shows it
   (gc-integ-model.js shownChrom; to v591 none, the card of no tab never drawn). Fails on v591. */
test('the Projects list\'s CSVs of a saved project: the open tab\'s, the chromatogram on show\'s among them (v592)', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, AB(), 2);
    await integrated(page);
    await saveAs(page, 'Chrom list');
    const bar = await zip(page);
    assert.ok(bar['chromatogram.csv'].length > 400, 'the open tab\'s: the whole chromatogram');
    await page.click('#nav button[data-tab="projects"]');
    const row = page.locator('#sessListWrap tr.sess-row').filter({ has: page.locator('input.proj-rename[value="Chrom list"]') });
    const listed = zipped((await download(page, ()=> row.locator('.pr-csv').click(), 60000)).buf);
    assert.deepEqual(Object.keys(listed).sort(), Object.keys(bar).sort());
    assert.deepEqual(listed, bar);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('a window edited (v578): not integrated, pending, said in grey, Integrate highlighted; the results, plots, rates and CSVs the windows applied; a file added integrated with them', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, AB(), 2);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), btn = card.locator('.gci-integ');
    assert.equal(await btn.count(), 1, 'an Integrate button');
    assert.deepEqual(await integ(btn), ['Integrate', true, false], 'nothing pending: quiet, disabled');
    await sampling(page);
    const n0 = await fitted(page), s0 = await steps(page), was = await shown(page), z0 = await zip(page);
    await edge(card, 'w0:to', 328);
    await page.waitForTimeout(1600);
    await settle(page);
    assert.equal(await fitted(page), n0, 'nothing integrated (to v577 integrated again a second after)');
    assert.deepEqual(await shown(page), was, 'the results, plots and rates as they were');
    assert.equal(await steps(page), s0 + 1, 'the edit a step');
    const c0 = await integCard(page);
    assert.deepEqual([c0.method.windows[0].to, c0.edit.windows[0].to], [326, 328], 'the method applied, the windows as edited');
    assert.equal(await card.locator('.gci-status').getAttribute('data-state'), 'pending');
    const line = await card.locator('.gci-status').textContent();
    assert.equal(line, `The results shown come from ${FROM}, not from these windows.`);
    assert.ok(!/[!—]|v\d{3}/.test(line), 'facts alone (ALERTS-REVIEW.md R4)');
    assert.equal(await card.locator('.gci-status .alert').count(), 0, 'grey, no box');
    assert.deepEqual(await integ(btn), ['Integrate', false, true], 'highlighted, enabled');
    assert.equal(await card.locator('.gci-notice .alert').count(), 0, 'no notice over the chromatogram');
    assert.ok(!/previous method|Method changed/.test(await card.innerText()));
    // The Windows: the edit, its name and peaks with their subscripts, its line on the chromatogram.
    assert.equal(await card.locator('.gci-method input[data-k="w0:to"]').inputValue(), '328');
    assert.deepEqual([await card.locator('.gci-win-name').textContent(), await card.locator('.gci-win-peaks').textContent(), await card.locator('.gci-method input[data-k="w0:from"]').getAttribute('aria-label')],
      ['H₂-O₂ fit', 'H₂ 287.3 · O₂ 302.3 · S310 310.2', 'H₂-O₂ window from (s)']);
    assert.deepEqual(await card.locator('svg.gci-chrom').evaluate(s=> s._plot._stored.filter(e=> e.type === 'vline').map(e=> e.xv)), [268, 328]);
    // The CSVs: the results shown with the windows applied, never the edited ones.
    const z1 = await zip(page);
    for (const f of ['integration.csv', 'chromatogram.csv', 'gc_raw.csv', 'mean_rates.csv']) assert.deepEqual(z1[f], z0[f], f);
    for (const f of ['integration.csv', 'chromatogram.csv']){
      assert.deepEqual(z1[f][0].slice(-2), ['H2-O2 window from (s)', 'H2-O2 window to (s)'], f);
      assert.ok(z1[f].slice(1).every(r=> r.slice(-2).join() === '268.00,326.00'), `${f}: the windows applied`);
    }
    // Back to the windows applied: nothing pending, quiet; a step.
    await edge(card, 'w0:to', 326); await settle(page);
    assert.deepEqual([await card.locator('.gci-status').getAttribute('data-state'), await card.locator('.gci-status').isVisible(), await integ(btn), await steps(page)], ['done', false, ['Integrate', true, false], s0 + 2]);
    assert.ok(!('edit' in (await integCard(page))), 'none in the state');
    // A file added with the windows edited: integrated with those applied, the card's results one method's.
    await edge(card, 'w0:to', 328); await settle(page);
    await load(page, [table('ccc.csv', tableRows()), tcd('ccc_TCD.csv', areas())], 3);
    await until(async ()=> (await fitted(page)) === n0 + N, { what: 'the file added integrated' });
    await settle(page);
    assert.equal(await card.locator('.gci-status').getAttribute('data-state'), 'pending', 'still pending');
    const keys = Object.keys((await moduleState(page, 'gc')).integ);
    assert.ok(keys.length === 3 && applied(keys, 326), 'every result the windows applied');
    await card.locator('.gci-fsel .snav-pick').click(); await page.locator('.snav-menu [data-i="2"]').click(); await settle(page);
    assert.equal(await card.locator('table.gci-values tbody tr').count(), 2, 'its values drawn');
    assert.equal((await zip(page))['integration.csv'].filter(r=> r[0] === 'ccc_TCD.csv' && r.slice(-2).join() === '268.00,326.00').length, N);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('Integrate (v578): every file and standard with the windows edited, the chromatogram in view first, its progress beside it; applied at once, no state between, one step; undone and redone with nothing fitted', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, AB(), 2);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), btn = card.locator('.gci-integ'), m = page.locator('.gci-cal-modal');
    assert.equal(await btn.count(), 1, 'an Integrate button');
    // Standards and their H₂ levels: the calibration takes part in the swap.
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' });
    await m.locator('.gci-cal-in').setInputFiles([calTable('std.csv'), stdTcd('std_TCD.csv')]);
    await calDone(page);
    for (const [i, [h]] of STD.entries()) if (h){ const f = m.locator(`input[data-j="${i}"][data-g="h2"]`); await f.fill(String(h)); await f.press('Enter'); await settle(page); }
    await m.locator('.xrd-std-x').click(); await settle(page);
    await edge(card, 'w0:to', 328); await settle(page);
    // The chromatogram in view: the second file's 5th.
    await card.locator('.gci-fnext').click();
    for (let i = 0; i < 4; i++) await card.locator('.gci-knext').click();
    await settle(page);
    assert.equal(await idxOf(card, 'Inj'), '5/12');
    const inView = await card.locator('svg.gci-chrom').evaluate(s=> Array.from(s._plot._stored.find(e=> e.key === 'raw').ys.slice(0, 4)));
    await sampling(page);
    const n0 = await fitted(page), s0 = await steps(page), was = await shown(page), z0 = await zip(page);
    await slow(page, 60);
    await pressAfterTurn(page, btn);
    await running(page);
    // Its progress where the Rietveld card's is: its words, its bar (.rv-prog), the button turned into Stop.
    assert.match(await card.locator('.gci-status').textContent(), /^Integrating… \d+ \/ 30 chromatograms · (a|bb|std)_TCD\.csv$/);
    assert.deepEqual(await integ(btn), ['Stop', false, true]);
    assert.ok(await card.locator('.gci-side > .rv-prog').isVisible(), 'its bar');
    const wt = await firstTop(page, '#tab-gc .an-card:nth-child(1)', { frame: 'svg.gci-chrom', head: '.gci-win-head' });
    assert.ok(Math.abs(wt.top - wt.frame) <= 1, `Windows' top on the frame's while it runs: ${JSON.stringify(wt)}`);
    await integrated(page);
    const all = await samples(page), now = await shown(page);
    assert.equal(await fitted(page), n0 + 2*N + 6, 'every file and standard');
    assert.deepEqual((await page.evaluate(()=> window.__posts))[0], inView, 'the chromatogram in view first');
    assert.ok(now[0] !== was[0] && now[1] !== was[1] && now[2] !== was[2], 'Peaks, the overview and the model changed');
    oneSwap(all, was, now, 'Integrate');
    assert.equal(await steps(page), s0 + 1, 'one step');
    const c1 = await integCard(page);
    assert.deepEqual([c1.method.windows[0].to, 'edit' in c1], [328, false]);
    assert.ok(applied(Object.keys((await moduleState(page, 'gc')).integ), 328), 'the results saved the windows applied');
    assert.deepEqual([await card.locator('.gci-status').textContent(), await integ(btn)], ['', ['Integrate', true, false]]);
    const z1 = await zip(page);
    assert.ok(z1['integration.csv'].slice(1).every(r=> r.slice(-2).join() === '268.00,328.00'));
    assert.notDeepEqual(z1['integration.csv'], z0['integration.csv']);
    // Undone: the results before, the edit pending again; redone: those after; nothing fitted.
    await undo(page);
    assert.deepEqual(await shown(page), was, 'undone: the results before');
    assert.deepEqual([await card.locator('.gci-status').getAttribute('data-state'), await card.locator('.gci-method input[data-k="w0:to"]').inputValue(), await integ(btn)], ['pending', '328', ['Integrate', false, true]]);
    assert.deepEqual((await zip(page))['integration.csv'], z0['integration.csv']);
    await undo(page, true);
    assert.deepEqual(await shown(page), now, 'redone: the results after');
    assert.equal(await card.locator('.gci-status').getAttribute('data-state'), 'done');
    await page.waitForTimeout(400);
    assert.equal(await fitted(page), n0 + 2*N + 6, 'nothing fitted by undo or redo');
    // Integrate again after an undo: the results held, applied at once, nothing fitted.
    await undo(page);
    await pressAfterTurn(page, btn);
    assert.deepEqual([await shown(page), await fitted(page), await steps(page)], [now, n0 + 2*N + 6, s0 + 1]);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('Stop (v578): Integrate stopped part way keeps everything as it was, its results not applied, no step; its words say so; Integrate after it takes up what it did', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, AB(), 2);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), btn = card.locator('.gci-integ');
    assert.equal(await btn.count(), 1, 'an Integrate button');
    await edge(card, 'w0:to', 328); await settle(page);
    await sampling(page);
    const n0 = await fitted(page), h0 = await history(page, 'gc'), was = await shown(page), z0 = await zip(page);
    await slow(page, 300);
    await pressAfterTurn(page, btn);
    await running(page);
    // CLAUDE.md, the side's order: Windows' top on the frame's; Peaks, the words, the bar, the button, Calibration… and Options… (v631).
    const lay = await card.evaluate(c=>{ const r = s => c.querySelector(s).getBoundingClientRect(), side = r('.gci-side');
      const ys = ['.gci-values-box', '.gci-side > .rv-status', '.gci-side > .rv-prog', '.gci-side > .rv-btns', '.gci-side > .gci-btns'].map(s=> [r(s).top, r(s).bottom]);
      return { order: ys.every((y, i)=> !i || y[0] >= ys[i - 1][1] - 0.5), wide: r('.gci-integ').width - side.width, h: r('.gci-integ').height }; });
    assert.ok(lay.order && Math.abs(lay.wide) < 1 && Math.abs(lay.h - 33) < 1, JSON.stringify(lay));
    const wt = await firstTop(page, '#tab-gc .an-card:nth-child(1)', { frame: 'svg.gci-chrom', head: '.gci-win-head' });
    assert.ok(Math.abs(wt.top - wt.frame) <= 1, `Windows' top on the frame's: ${JSON.stringify(wt)}`);
    await until(async ()=> (await fitted(page)) > n0, { what: 'a chromatogram done' });
    await pressAfterTurn(page, btn);
    assert.deepEqual(await shown(page), was, 'everything as it was');
    assert.ok((await samples(page)).every(x=> JSON.stringify(x.v) === JSON.stringify(was)), 'all along');
    const n1 = await fitted(page);
    assert.ok(n1 > n0 && n1 < n0 + 2*N, `stopped part way: ${n1 - n0}`);
    assert.deepEqual(await history(page, 'gc'), h0, 'no step, the history as it was');
    const c0 = await integCard(page);
    assert.deepEqual([c0.method.windows[0].to, c0.edit.windows[0].to], [326, 328]);
    assert.ok(applied(Object.keys((await moduleState(page, 'gc')).integ), 326), 'none of its results in the state');
    const z1 = await zip(page);
    for (const f of ['integration.csv', 'chromatogram.csv', 'mean_rates.csv']) assert.deepEqual(z1[f], z0[f], f);
    assert.deepEqual([await card.locator('.gci-status').getAttribute('data-state'), await card.locator('.gci-status').textContent(), await integ(btn), await card.locator('.gci-side > .rv-prog').isVisible()],
      ['stopped', `Stopped: the results shown come from ${FROM}, not from these windows.`, ['Integrate', false, true], false]);
    await page.waitForTimeout(700);
    assert.equal(await fitted(page), n1, 'nothing runs');
    // Integrate again: what the stopped run did taken up, the rest integrated, applied.
    await slow(page, 0);
    await btn.click();
    await integrated(page);
    assert.equal(await fitted(page), n0 + 2*N, 'every chromatogram once');
    assert.equal((await integCard(page)).method.windows[0].to, 328);
    assert.notDeepEqual(await shown(page), was);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v581: a Stop holds its own card's files alone (to v580 every Integration card's of the tab):
   two cards integrating the same files, the first stopped, the second's run on, every
   chromatogram integrated once. v582: the first stays stopped to the end and applies nothing,
   its results those it had at its Stop (its words, integration.csv and the Production Rate card
   under it the same), none of what the second's run brought (to v581 shown as they came, the
   card done at its end); Integrate on it then takes them, nothing fitted again. */
const cardCsv = async (page, name)=> readZip((await download(page, ()=> page.click('.proj-csv'))).buf).find(e=> e.name.endsWith(` - ${name}`)).data.toString('utf8');
test('Stop (v581, v582): a card\'s Stop holds its own files alone, applying nothing; another Integration card\'s run on', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await slow(page, 250);
    await load(page, AB(), 2);
    await page.click('#gcAddAn'); await page.click('.an-menu:not([hidden]) [data-kind="integ"]'); await settle(page);
    const cs = page.locator('#tab-gc .an-card'), c1 = cs.nth(0), c2 = cs.nth(2);
    assert.equal(await c2.locator('.gci-body').count(), 1, 'a second Integration card');
    await running(page);
    await until(async ()=> (await fitted(page)) > 0, { what: 'a chromatogram done' });
    const n1 = await stopAt(page, c1.locator('.gci-integ'));
    assert.ok(n1 < 2*N, `stopped part way: ${n1}`);
    assert.deepEqual([await c1.locator('.gci-status').getAttribute('data-state'), await c2.locator('.gci-status').getAttribute('data-state')], ['stopped', 'running'], 'the first stopped, the second running');
    const said = await c1.locator('.gci-status').textContent(), csv1 = await cardCsv(page, 'integration.csv'), rate = await cs.nth(1).locator('.gc-src').textContent();
    assert.match(said, /^Stopped: \d+ chromatograms? not integrated\.$/);
    assert.ok(/its integration was stopped before its end/i.test(rate), 'the card under it says so at once (alone, or grouped: v643): ' + rate);
    await until(async ()=> (await fitted(page)) === 2*N, { timeout: 60000, what: 'the second card\'s files integrated' });
    await until(async ()=> (await c2.locator('.gci-status').getAttribute('data-state')) === 'done', { what: 'the second card done' });
    await settle(page);
    assert.equal(await fitted(page), 2*N, 'every chromatogram once');
    assert.deepEqual([await c1.locator('.gci-status').getAttribute('data-state'), await c2.locator('.gci-status').getAttribute('data-state'), await c1.locator('.gci-status').textContent()],
      ['stopped', 'done', said], 'the first still stopped, saying as much, the second done');
    assert.deepEqual([await cardCsv(page, 'integration.csv'), await cs.nth(1).locator('.gc-src').textContent()], [csv1, rate], 'its results those of its Stop, the card under it the same');
    // Integrate on it: the second's results taken, nothing fitted again.
    await c1.locator('.gci-integ').click(); await settle(page); await integrated(page);
    assert.deepEqual([await fitted(page), await c1.locator('.gci-status').getAttribute('data-state')], [2*N, 'done']);
    assert.notEqual(await cardCsv(page, 'integration.csv'), csv1, 'its results now the run\'s');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v581: windows edited on a card with no result (here its raw chromatograms taken out of the
   list, the table kept) applied as they are, nothing pending; the raw chromatograms dropped
   again integrated with them (to v580 pending, the files loaded after them integrated with the
   windows before). */
/* v584: a card stopped holds what there was at its Stop for a file it did not have then too: its
   second file removed, the card stopped, the removal undone, the second card integrating the file
   brought back: the first takes none of it (to v583 the store's, as they came: its results, the
   card still stopped), the card under it says so; Integrate on it takes them, nothing fitted again. */
test('Stop (v584): a file an undo brings back to a stopped card applies nothing of another card\'s run', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    // (v627: each chromatogram held 1 s, not 250 ms: tcd-8's faster fits had the first file done before its Stop)
    await slow(page, 1000);
    await load(page, AB(), 2);
    await page.click('#gcAddAn'); await page.click('.an-menu:not([hidden]) [data-kind="integ"]'); await settle(page);
    const cs = page.locator('#tab-gc .an-card'), c1 = cs.nth(0), c2 = cs.nth(2);
    await running(page);
    await page.locator('#gcFileTableWrap tr.file-row').nth(1).locator('.row-del').click(); await settle(page);
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['a.csv', 'a_TCD.csv']], 'the second file removed');
    await until(async ()=> (await fitted(page)) > 0, { what: 'a chromatogram done' });
    const n1 = await stopAt(page, c1.locator('.gci-integ'));
    assert.ok(n1 < N, `stopped part way through the first file: ${n1}`);
    await undo(page);
    assert.equal((await rowsOf(page)).length, 2, 'the second file back');
    await until(async ()=> (await fitted(page)) === 2*N, { timeout: 60000, what: 'the second card\'s files integrated' });
    await until(async ()=> (await c2.locator('.gci-status').getAttribute('data-state')) === 'done', { what: 'the second card done' });
    await settle(page);
    assert.deepEqual([await c1.locator('.gci-status').getAttribute('data-state'), await c1.locator('.gci-status').textContent()],
      ['stopped', `Stopped: ${chroms(2*N - n1)} not integrated.`], 'the first still stopped, the file brought back not integrated on it');
    const rate = await cs.nth(1).locator('.gc-src').textContent();
    // (both samples so: one group, v643)
    assert.ok(rate.includes('Its integration was stopped before its end (2 samples).'), 'the card under it: ' + rate);
    assert.deepEqual((await cs.nth(1).locator('.gc-src details.alert-group li').allTextContents()).sort(), ['a', 'bb']);
    // Integrate on it: the second's results taken, nothing fitted again.
    await c1.locator('.gci-integ').click(); await settle(page); await integrated(page);
    assert.deepEqual([await fitted(page), await c1.locator('.gci-status').getAttribute('data-state')], [2*N, 'done']);
    assert.ok(!(await cs.nth(1).locator('.gc-src').textContent()).includes('stopped'));
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('a window edited on a card with no result (v581): applied as it is, the files loaded after it integrated with it', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('a.csv', tableRows()), tcd('a_TCD.csv', areas())], 1);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), n0 = await fitted(page);
    await dragFile(page, 'a_TCD.csv', null);
    await page.locator('#gcFileTableWrap tr.file-row').nth(1).locator('.row-del').click(); await settle(page);
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['a.csv']], 'its raw chromatograms out of the list');
    const s0 = await steps(page);
    await edge(card, 'w0:to', 328); await settle(page);
    const c = await integCard(page);
    assert.deepEqual([c.method.windows[0].to, 'edit' in c, await steps(page)], [328, false, s0 + 1], 'applied, a step, nothing pending');
    assert.notEqual(await card.locator('.gci-status').getAttribute('data-state'), 'pending');
    // (v618: a.csv parted by hand, never paired again by a drop: the raw chromatograms alone)
    await load(page, [tcd('a_TCD.csv', areas())], 2);
    assert.deepEqual((await rowsOf(page)).map(r=> r.files), [['a.csv'], ['a_TCD.csv']]);
    await integrated(page);
    assert.equal(await fitted(page), n0 + N, 'integrated again, with the windows edited');
    const keys = Object.keys((await moduleState(page, 'gc')).integ);
    assert.ok(keys.length === 1 && applied(keys, 328), 'its results the windows edited: ' + keys.map(k=> k.slice(-60)).join());
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('the project (v578): saved with its windows pending, opened again as it was, nothing fitted, Integrate highlighted; one saved while v576 showed the previous method\'s results opens as any project, its windows the method, and integrates', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, AB(), 2);
    await integrated(page);
    let card = page.locator('#tab-gc .an-card').nth(0);
    assert.equal(await card.locator('.gci-integ').count(), 1, 'an Integrate button');
    await edge(card, 'w0:to', 328); await settle(page);
    await sampling(page);
    const was = await shown(page);
    await saveAs(page, 'pending');
    await page.locator('#tabBar .ptab.is-on .ptab-x').click(); await settle(page);
    const n0 = await fitted(page);
    await openProject(page, 'gc', 'pending');
    await page.waitForTimeout(600); await settle(page);
    card = page.locator('#tab-gc .an-card').nth(0);
    await sampling(page);
    assert.deepEqual(await shown(page), was, 'the results as saved');
    assert.equal(await fitted(page), n0, 'nothing fitted');
    assert.deepEqual([await card.locator('.gci-status').getAttribute('data-state'), await card.locator('.gci-method input[data-k="w0:to"]').inputValue(), await integ(card.locator('.gci-integ'))], ['pending', '328', ['Integrate', false, true]]);
    await card.locator('.gci-integ').click();
    await integrated(page);
    assert.equal(await fitted(page), n0 + 2*N);
    /* As v576 saved a project while it showed the previous method's results: its windows the
       method (328), the results of the files done with them (a's), none of the others' (bb's,
       shown then with the method before's, which it never saved). It opens as any project
       (CLAUDE.md, backward compatibility: no path of its own): its windows the method, nothing
       pending, nothing said, integrated on loading with the current engine. */
    const { obj } = await exportProject(page), st = obj.state;
    const aKey = await page.evaluate(async ()=>{ const u = await import('./utils.js'), s = u.getModuleState('gc'); return u.bytesKey(s.files.find(f=> f.name === 'a.csv').mate.rawBytes) + '|'; });
    const aOnly = Object.fromEntries(Object.entries(st.integ).filter(([k])=> k.startsWith(aKey)));
    assert.equal(Object.keys(aOnly).length, 1);
    const old = { ...st, cards: st.cards.map(c=> c.type === 'integ' ? { ...c, method: { windows: [{ key: 'H2O2', from: 268, to: 328 }] } } : c), integ: aOnly };
    await importProject(page, projectFile(env, 'v576.datatreat', { ...obj, title: 'Old v576', appVersion: 'v576', state: old }, { sign: true }));
    const n1 = await fitted(page);
    await openProject(page, 'gc', 'Old v576');
    await integrated(page);
    card = page.locator('#tab-gc .an-card').nth(0);
    assert.ok(await fitted(page) >= n1 + N, 'integrated on loading');
    const c = await integCard(page);
    assert.deepEqual([c.method.windows[0].to, 'edit' in c], [328, false], 'its windows the method');
    // (v628: its method's injection none: the default's, the user's standard method, its τ₁ prior at V/F 0.536 s; v631 Standard's, no other method)
    assert.deepEqual([c.method.injection, 'methods' in c.method, await card.locator('.gci-inj-sum').textContent()],
      [{ loop: 0.25, column: 14, split: 1, purge: 0 }, false, 'Standard (V/F 0.536 s)']);
    assert.deepEqual([await card.locator('.gci-status').getAttribute('data-state'), await integ(card.locator('.gci-integ')), await card.locator('.gci-notice .alert').count()], ['done', ['Integrate', true, false], 0]);
    assert.ok(applied(Object.keys((await moduleState(page, 'gc')).integ), 328));
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* The calibration window (v578): with no standards, the drop zone alone (and what a drop said),
   nothing drawn; with them, its Integrate the card's (one method, one run, one swap). */
const visibleIn = m => m.evaluate(M=> [...M.querySelectorAll('.xrd-std-scroll > *')].filter(e=> e.offsetHeight > 0).map(e=> e.className));
const stdCsv = async m => parseCsv((await download(m.page(), ()=> m.locator('.gci-cal-pair .plot-csv-btn').click())).buf.toString('utf8').replace(/^﻿/, ''), ';');
test('the calibration window (v578): with no standards the drop zone alone; its Integrate the card\'s: an edit not integrated, its areas, line and CSV the windows applied; the standard in view first, one swap with the card, one step; Stop; undo and redo', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [table('a.csv', tableRows()), tcd('a_TCD.csv', areas())], 1);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), m = page.locator('.gci-cal-modal'), wbtn = m.locator('.gci-integ');
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' }); await settle(page);
    // No standards: the drop zone alone; no table, plot, line, button or words, nothing drawn.
    assert.deepEqual(await visibleIn(m), ['dropzone xrd-std-dz gci-cal-dz'], 'the drop zone alone');
    assert.deepEqual(await m.evaluate(M=> [M.querySelectorAll('.gci-cal-fits *').length, M.querySelector('svg.gci-chrom').childElementCount, [...M.querySelectorAll('svg.plot, table, button.gci-integ, .gci-cal-status')].filter(e=> e.getClientRects().length).length]), [0, 0, 0]);
    // What a drop said: shown, and nothing else.
    await m.locator('.gci-cal-in').setInputFiles([stdTcd('std_TCD.csv')]); await settle(page);
    assert.deepEqual(await visibleIn(m), ['dropzone xrd-std-dz gci-cal-dz', 'xrd-std-alerts gci-cal-alerts', 'gci-cal-files'], 'and the file waiting, listed (v618)');
    await m.locator('.gci-cal-in').setInputFiles([calTable('std.csv')]);
    await calDone(page); await settle(page);
    assert.deepEqual(await visibleIn(m), ['dropzone xrd-std-dz gci-cal-dz', 'gci-cal-files', 'gci-cal-unit', 'pside gci-cal-pside', 'row gci-cal-fits']);
    for (const [i, [h, o]] of STD.entries()) for (const [g, v] of [['h2', h], ['o2', o]]) if (v){ const f = m.locator(`input[data-j="${i}"][data-g="${g}"]`); await f.fill(String(v)); await f.press('Enter'); await settle(page); }
    assert.deepEqual([await m.locator('.gci-cal-status').textContent(), await integ(wbtn)], ['6 chromatograms integrated.', ['Integrate', true, false]]);
    await sampling(page);
    const n0 = await fitted(page), was = await shown(page), c0 = await stdCsv(m);
    assert.ok(was[4] && was[5].startsWith('slope'), 'its areas and line read');
    // The card's windows edited: nothing integrated; the window says so, its Integrate highlighted;
    // its areas, its line and its standard's CSV the windows applied.
    await m.locator('.xrd-std-x').click(); await settle(page);
    await edge(card, 'w0:to', 328); await page.waitForTimeout(1500); await settle(page);
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' }); await settle(page);
    assert.equal(await fitted(page), n0, 'nothing integrated');
    assert.deepEqual(await shown(page), was, 'its areas, line and the card as they were');
    assert.deepEqual([await m.locator('.gci-cal-status').textContent(), await integ(wbtn)], [`The results shown come from ${FROM}, not from these windows.`, ['Integrate', false, true]]);
    const c1 = await stdCsv(m);
    assert.deepEqual(c1, c0, 'its CSV as it was');
    assert.ok(c1[0].slice(-2).join() === 'H2-O2 window from (s),H2-O2 window to (s)' && c1.slice(1).every(r=> r.slice(-2).join() === '268.00,326.00'), 'the windows applied');
    // Integrate here: the standard in view first; the window and the card at once, one step.
    await m.locator('.gci-cal-levels tbody tr').nth(3).locator('td').first().click(); await settle(page);
    const inView = await m.locator('svg.gci-chrom').evaluate(s=> Array.from(s._plot._stored.find(e=> e.key === 'raw').ys.slice(0, 4)));
    await sampling(page);
    const s0 = await steps(page);
    await slow(page, 60);
    await pressAfterTurn(page, wbtn);
    await running(page, '.gci-cal-modal .gci-cal-status');
    assert.match(await m.locator('.gci-cal-status').textContent(), /^Integrating… \d+ \/ 18 chromatograms · (a|std)_TCD\.csv$/);
    assert.deepEqual(await integ(wbtn), ['Stop', false, true]);
    assert.deepEqual(await integ(card.locator('.gci-integ')), ['Stop', false, true], 'the card\'s the same run');
    assert.ok(await m.locator('.gci-cal-side > .rv-prog').isVisible(), 'its bar');
    const st = await firstTop(page, '.gci-cal-modal', { frame: '.gci-cal-pair svg.gci-chrom', head: '.gci-cal-side > .param-head' });
    assert.ok(Math.abs(st.top - st.frame) <= 1, `Standards' top on the frame's while it runs: ${JSON.stringify(st)}`);
    await page.waitForFunction(()=> document.querySelector('.gci-cal-modal .gci-cal-status').textContent === '6 chromatograms integrated.', null, { timeout: 60000 });
    await integrated(page);
    const all = await samples(page), now = await shown(page);
    assert.deepEqual((await page.evaluate(()=> window.__posts))[0], inView, 'the standard in view first');
    assert.equal(await fitted(page), n0 + N + 6);
    assert.ok(now[4] !== was[4] && now[5] !== was[5] && now[0] !== was[0], 'its areas, its line and the card changed');
    oneSwap(all, was, now, 'Integrate in the window');
    assert.equal(await steps(page), s0 + 1, 'one step');
    assert.ok((await stdCsv(m)).slice(1).every(r=> r.slice(-2).join() === '268.00,328.00'));
    // Undone and redone with the window open: its areas and line before, the edit pending; after.
    await undo(page);
    assert.deepEqual([await shown(page), await m.locator('.gci-cal-status').textContent()], [was, `The results shown come from ${FROM}, not from these windows.`]);
    await undo(page, true);
    assert.deepEqual(await shown(page), now);
    assert.equal(await fitted(page), n0 + N + 6, 'nothing fitted');
    // Stopped from the window: everything as it was, no step, said.
    await undo(page);
    const h0 = await history(page, 'gc');
    await sampling(page);
    await slow(page, 300);
    await m.locator('.gci-cal-levels tbody tr').nth(0).locator('td').first().click(); await settle(page);
    const was2 = await shown(page);
    // (its results held from the run undone: the windows tried here are others)
    await m.locator('.xrd-std-x').click(); await settle(page);
    await edge(card, 'w0:to', 330); await settle(page);
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' }); await settle(page);
    const h1 = await history(page, 'gc');
    assert.equal(h1.index, h0.index + 1);
    await pressAfterTurn(page, wbtn);
    await running(page, '.gci-cal-modal .gci-cal-status');
    await pressAfterTurn(page, wbtn);
    assert.deepEqual(await shown(page), was2, 'everything as it was');
    assert.deepEqual(await history(page, 'gc'), h1, 'no step');
    assert.deepEqual([await m.locator('.gci-cal-status').textContent(), await integ(wbtn), await m.locator('.gci-cal-side > .rv-prog').isVisible()],
      [`Stopped: the results shown come from ${FROM}, not from these windows.`, ['Integrate', false, true], false]);
    // Its standards removed: the drop zone alone again, nothing of them left in the window, hidden
    // or not (v588: to v587 their rows, plot and words stayed under it, hidden); undone, all back.
    await slow(page, 0);
    await m.locator('.gci-cal-files tr.file-row').first().locator('.row-del').click(); await settle(page);
    assert.deepEqual(await visibleIn(m), ['dropzone xrd-std-dz gci-cal-dz']);
    const left = ()=> m.evaluate(M=> [M.querySelectorAll('.gci-cal-levels tbody tr').length, M.querySelector('svg.gci-chrom').childElementCount + M.querySelector('svg.gci-resid').childElementCount,
      ['.gci-cal-legend', '.gci-cal-fit', '.gci-cal-notice', '.gci-cal-status', '.gci-cal-fits'].map(s=> M.querySelector(s).innerHTML).join('')]);
    assert.deepEqual(await left(), [0, 0, ''], 'nothing of them in the window');
    await undo(page);
    const back = await left();
    assert.ok(back[0] === 6 && back[1] > 0, JSON.stringify(back));
    assert.match(await m.locator('.gci-cal-status').textContent(), new RegExp(`the results shown come from ${FROM}, not from these windows\\.$`, 'i'), 'its words again');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* Speed (v578): Integrate on 36 chromatograms (three pairs of 12), from the press to the swap
   drawn: no task of the page's thread over 100 ms (PerformanceObserver, longtask: Chromium's
   tasks over 50 ms; alone none was, the swap's script about 30 ms); the selectors answer while
   it runs. A machine busy with something else can stretch a task now and then (once 165 ms in
   a full run beside another suite): a run with one over 100 ms is run again, other windows, and
   the better of the two must be under it, neither over 250. */
test('Integrate on 36 chromatograms (v578): no task of the page\'s thread over 100 ms from the press to the swap drawn; the selector answers while it runs', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await load(page, [...AB(), table('ccc.csv', tableRows()), tcd('ccc_TCD.csv', areas())], 3);
    await integrated(page);
    const card = page.locator('#tab-gc .an-card').nth(0), btn = card.locator('.gci-integ');
    assert.equal(await btn.count(), 1, 'an Integrate button');
    const once = async to =>{
      await edge(card, 'w0:to', to); await settle(page);
      await page.evaluate(()=>{ window.__long = []; new PerformanceObserver(l=> l.getEntries().forEach(e=> window.__long.push(Math.round(e.duration)))).observe({ type: 'longtask' }); });
      await pressAfterTurn(page, btn);
      await running(page);
      const k0 = await idxOf(card, 'Inj');
      await card.locator('.gci-knext').click(); await settle(page);
      assert.notEqual(await idxOf(card, 'Inj'), k0, 'the selector answers while it runs');
      await integrated(page);
      await settle(page);
      assert.equal((await integCard(page)).method.windows[0].to, to, 'applied');
      return page.evaluate(()=> window.__long);
    };
    const runs = [await once(328)];
    if (Math.max(0, ...runs[0]) > 100) runs.push(await once(330));
    const worst = runs.map(l=> Math.max(0, ...l));
    assert.ok(Math.min(...worst) <= 100 && Math.max(...worst) <= 250, `the page's thread's long tasks (ms), each run: ${JSON.stringify(runs)}`);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v585: the Calibration window's lists have the trace list's row menu (utils.js wireRowMenu,
   rowmenu.test.mjs): a standard's row, its Use (ticked as it is, a step, undone; the window kept
   open by Escape), read off its control; a file's row, its × (red), removing the standards, a
   step, undone. The levels named by the window's display names, H₂ and O₂ (to v584 "H2", "O2").
   Where the Production Rate card's values come from: compact boxes with no × (ALERTS-REVIEW.md
   R1–R3; to v584 the info and the warning the drop zone's, with a ×). */
test('v585: the calibration window\'s rows: a standard\'s menu of its Use, a file\'s of the list\'s actions (v618); the levels named H₂ and O₂; the card\'s sources in compact boxes', async ()=>{
  const { page, errors, csp, close } = await env.page();
  const menuItems = ()=> page.$$eval('.row-menu > *', els=> els.map(e=> e.getAttribute('role') === 'separator' ? 'sep' : [e.getAttribute('role'), e.lastChild.textContent, e.getAttribute('aria-checked'), e.classList.contains('is-danger')]));
  const opened = ()=> page.locator('.row-menu').count();
  try {
    await openModule(page, 'gc');
    await load(page, [table('run.csv', tableRows()), tcd('run_TCD.csv', areas())], 1);
    await integrated(page);
    const src = page.locator('#tab-gc .an-card').nth(1).locator('.gc-src .alert');
    assert.ok(await src.count() >= 1, 'the GC software\'s scale said');
    assert.deepEqual(await src.evaluateAll(as=> as.map(a=> [a.classList.contains('compact'), !!a.querySelector('.alert-dismiss, .close-x, button')])), Array(await src.count()).fill([true, false]), 'compact, no ×');
    const card = page.locator('#tab-gc .an-card').nth(0), m = page.locator('.gci-cal-modal');
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' });
    await m.locator('.gci-cal-in').setInputFiles([calTable('std.csv'), stdTcd('std_TCD.csv')]);
    await calDone(page); await settle(page);
    // The levels' names.
    const labels = await m.locator('.gci-cal-levels tbody input[type="text"]').evaluateAll(is=> is.map(i=> i.getAttribute('aria-label')));
    assert.equal(labels.length, 12);
    assert.ok(labels.every((l, k)=> l === `${k % 2 ? 'O₂' : 'H₂'} concentration of ${labels[k - k % 2].replace(/^H₂ concentration of /, '')}`) && !labels.some(l=> /^[HO]2 /.test(l)), labels.join(' | '));
    // A standard's row: its Use.
    const ROW = m.locator('.gci-cal-levels tbody tr[data-row]').nth(1), use = ROW.locator('input[type="checkbox"]'), s0 = await steps(page);
    const full = await ROW.locator('.gci-cal-src').getAttribute('title');
    await ROW.locator('.gci-cal-name').click({ button: 'right' });
    assert.deepEqual(await menuItems(), [['menuitemcheckbox', await use.getAttribute('aria-label'), 'true', false]]);
    assert.deepEqual(await page.$eval('.row-menu', e=> [e.getAttribute('role'), e.getAttribute('aria-label')]), ['menu', full]);
    assert.deepEqual(await ROW.evaluate(r=> [r.getAttribute('aria-haspopup'), r.getAttribute('aria-expanded'), r.classList.contains('menu-on')]), ['menu', 'true', true]);
    await page.keyboard.press('Escape');
    assert.deepEqual([await opened(), await m.isVisible(), await ROW.evaluate(r=> document.activeElement === r)], [0, true, true], 'Escape: the menu closed, the window open, the focus on the row');
    await page.keyboard.press('Shift+F10'); await page.keyboard.press('Space'); await settle(page);
    assert.deepEqual([await use.isChecked(), await ROW.evaluate(r=> r.classList.contains('is-excluded')), await steps(page)], [false, true, s0 + 1], 'Space: left out, a step');
    await ROW.locator('.gci-cal-name').click({ button: 'right' });
    assert.equal((await menuItems())[0][2], 'false', 'its item unticked');
    await page.keyboard.press('Control+z'); await settle(page);
    assert.deepEqual([await opened(), await use.isChecked(), await steps(page)], [0, true, s0], 'Ctrl+Z: closed, undone');
    // A file's row (v618: the module's list's, its menu the list's): its Remove, red; the standards removed, a step, undone.
    const FILE = m.locator('.gci-cal-files tr.file-row').first();
    await FILE.locator('.fname-text').first().click({ button: 'right' });
    const items = await menuItems();
    assert.ok(items.some(x=> Array.isArray(x) && x[1] === 'Remove' && x[3] === true) && items.some(x=> Array.isArray(x) && x[0] === 'menuitemcheckbox'), JSON.stringify(items));
    assert.equal(await page.$eval('.row-menu', e=> e.getAttribute('aria-label')), 'std');
    await page.locator('.row-menu [data-ctl="row-del"]').click(); await settle(page);
    assert.deepEqual([await m.locator('.gci-cal-files tr.file-row').count(), await m.locator('.gci-cal-levels tbody tr[data-row]:visible').count(), await steps(page), await m.isVisible()], [0, 0, s0 + 1, true], 'removed, a step');
    await page.keyboard.press('Control+z'); await settle(page);
    assert.deepEqual([await m.locator('.gci-cal-files tr.file-row').count(), await m.locator('.gci-cal-levels tbody tr[data-row]:visible').count()], [1, 6], 'undone');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v585: a run that fails with no reason (its promise rejected with nothing, a worker's
   postMessage throwing undefined here) says so in words, not "undefined" (to v584
   String(undefined)). */
test('v585: an integration that fails with no reason says its workers gave none, not "undefined"', async ()=>{
  const { page, errors, csp, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await page.evaluate(()=>{ window.Worker = class { addEventListener(){} removeEventListener(){} terminate(){} postMessage(){ throw undefined; } }; });
    await load(page, [table('run.csv', tableRows()), tcd('run_TCD.csv', areas())], 1);
    await page.waitForFunction(()=> document.querySelector('#tab-gc .gci-status')?.dataset.state === 'failed', null, { timeout: 30000 });
    await settle(page);
    const said = await page.locator('#tab-gc .an-card').nth(0).locator('.gci-status .alert.bad.compact').textContent();
    assert.equal(said, '✕ The integration failed: its workers gave no reason.');
    const src = await page.locator('#tab-gc .an-card').nth(1).locator('.gc-src .alert.bad.compact').textContent();
    assert.ok(src.endsWith('run: the integration failed: its workers gave no reason.') && !/undefined/.test(src), src);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

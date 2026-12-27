/* What the page says of the files dropped (v567, ALERTS-REVIEW.md R1–R4), in every module.
   Every file here is made up for the test.
   - A file whose bytes cannot be read when the module reads them (chosen, then deleted from
     the disk before the drop is read: the browser's NotFoundError, as a file moved or no
     longer accessible gives) is refused with why, "Not loaded:" and "{file}: could not be
     read from the disk (moved, deleted or not accessible).", in DRS, GC, GC's Calibration
     window, Custom, SEM, Iodometry, XRPD (the samples' zone and the standard's window) and
     EPR; the other files of the same drop are loaded, those before it and those after (to
     v566 DRS, GC, Custom, SEM, Iodometry and the Calibration window ended the drop there
     with no word, an unhandled rejection; XRPD and EPR said the browser's own message, EPR
     naming the pair's stem). No page error.
   - Each drop's alerts replace the last drop's, its refusals and its files already loaded,
     a drop that loads nothing too (to v566 an earlier drop's alert stayed after a drop that
     failed, as if it spoke of the new files).
   - The words (R4): one box a kind under the drop zone, error, warning, info in that order;
     "Not loaded:" with "{file}: {why}.", a file the reader cannot take with why (GC's, a
     file neither .DTA nor .DSC); "Already loaded, not loaded again:" an info; "Loaded, to
     check:" and "How these files were read:" (DRS's points left out and its formats, XRPD's
     scans, Iodometry's pairs of columns left out, EPR's spectrum with no microwave
     frequency, a half pair refused saying which half is missing).
   - What the reading of the files said is worked out from the files there are (v572, R3, U3:
     DRS, EPR, Iodometry, XRPD, SEM; GC in gcdate and gcalt): said again after an undo and a
     redo, its box's × marking its files (no step of the history, a change to save), the mark
     kept through undo and redo and in the project saved and opened again, a file dropped
     since said, a file removed taking its own (to v571 a flag of the module's or the drop's
     words, gone or back at the next undo, lost or back at a reopening). XRPD's standard window
     the same, from the standard there is (v573: to v572 its drop's words); a drop's line of
     several files first in its box, before the file's notes (v574: to v573 after them).
   - A save the browser's storage refuses: said, the tab left unsaved (to v566 nothing).
   - SEM's figure composer that cannot load: a banner, as the plots' (v571; to v570 nothing). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start, openModule, loadFiles, settle, moduleState, banner, answer, tabLabels, firstTop, undo, history, saveAs, openProject } from './helpers.mjs';
import { drsCsv, gcCsv, xrdml, eprPair, tif } from './fixtures.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const GONE = 'could not be read from the disk (moved, deleted or not accessible).';
const csv = (name, text)=> ({ name, mimeType: 'text/csv', buffer: Buffer.isBuffer(text) ? text : Buffer.from(text) });
/* Files given to a module's file input (`input`, a selector) as a drop would: written to a
   folder of their own, chosen in an input of the test's, those named in `gone` deleted from
   the disk, then handed to the module's input (a File keeps its disk's file: reading one
   deleted since fails). Done when the drop zone has read them. */
async function drop(page, input, files, gone = []){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'datatreat-gone-'));
  try {
    const paths = files.map(f=>{ const p = path.join(dir, f.name); fs.writeFileSync(p, f.buffer); return p; });
    await page.evaluate(()=>{ const i = document.createElement('input'); i.type = 'file'; i.multiple = true; i.id = 'testPick'; i.style.display = 'none'; document.body.appendChild(i); });
    await page.setInputFiles('#testPick', paths);
    for (const n of gone) fs.rmSync(path.join(dir, n));
    await page.evaluate(sel=>{
      const src = document.getElementById('testPick'), dst = document.querySelector(sel), dt = new DataTransfer();
      for (const f of src.files) dt.items.add(f);
      src.remove();
      dst.files = dt.files;
      dst.dispatchEvent(new Event('change'));
    }, input);
    await page.waitForFunction(()=> !document.querySelector('.dz-loading'), null, { timeout: 30000 });
    await settle(page);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
// The boxes under a drop zone (`sel`, their container), in order: their kind and their lines (a
// group of lines said alike, v643: its summary, closed).
const boxes = (page, sel)=> page.$$eval(`${sel} .alert`, els=> els.map(e=> [e.classList[1], ...e.innerText.split('\n').map(s=> s.trim()).filter(Boolean)]));

/* ---- Each module: three files it reads, one it refuses, the names it loads them under ---- */
// Iodometry: two pairs of columns (time, absorbance), the second of `short` points.
function kinetics(name, short = 40, k = 0){
  let s = 'A,,B,,\r\nTime (sec),Abs,Time (sec),Abs,\r\n';
  for (let j = 0; j < 40; j++) s += `${(0.05 + j).toFixed(2)},${(0.1 + 0.01*k + (j > 10 ? 0.2 : 0) + (j === 10 ? 0.4 : 0)).toFixed(4)},${j < short ? `${(0.05 + j).toFixed(2)},0.1${j}` : ','},\r\n`;
  return csv(name, s);
}
const tifs = ['i1.tif', 'i2.tif', 'i3.tif', 'gone.tif', 'gone2.tif'].map((n, k)=> tif(n, { sign: 'S' + k, seed: 1 + k }));
const pairs = k =>{ const e = eprPair({ title: 't' + k, seed: 11 + k }); return [{ name: `e${k}.DSC`, buffer: e.dsc }, { name: `e${k}.DTA`, buffer: e.dta }]; };
const MODS = {
  tauc: { name: 'DRS', files: k => [csv(`d${k}.csv`, drsCsv({ Eg: 2.8 + 0.1*k, seed: 3 + k }))], junk: csv('junk.csv', 'hello\n'),
    why: 'no header naming its columns (the wavelength, and F(R), %R, Abs or %T), and no two columns of numbers', names: st => st.files.map(f=> f.name) },
  gc: { name: 'GC', files: k => [csv(`g${k}.csv`, gcCsv({ seed: 7 + k }))], junk: csv('junk.csv', 'hello\n'),
    why: 'neither a GC table (no injection date and H₂ or O₂ column under a header) nor raw chromatograms (its first lines not all numbers)', names: st => st.files.map(f=> f.name) },
  fig: { name: 'Custom', files: k => [csv(`c${k}.csv`, `x,y\n1,${k}\n2,${k + 2}\n3,${k + 1}\n`)], junk: csv('junk.csv', 'hello\n'),
    why: 'no column of numbers found', names: st => st.files.map(f=> f.name) },
  sem: { name: 'SEM', files: k => [tifs[k]], junk: csv('junk.txt', 'hello'), why: 'not a TIFF', names: st => st.files.map(f=> f.name) },
  iodo: { name: 'Iodometry', files: k => [kinetics(`k${k}.csv`, 40, k)], junk: csv('junk.csv', 'hello\n'),
    why: 'no columns of time and absorbance found', names: st => [...new Set(st.files.map(f=> f.src || f.name))] },
  xrd: { name: 'XRPD', files: k => [{ name: `s${k}.xrdml`, buffer: xrdml(k, { n: 400 }) }], junk: csv('junk.xrdml', 'hello'),
    why: 'neither XRDML nor columns of numbers (2θ and intensity) as text', names: st => st.files.map(f=> f.name) },
  epr: { name: 'EPR', files: pairs, junk: csv('junk.txt', 'hello'), why: 'neither a .DTA/.DSC pair nor columns of numbers (field and intensity) as text', names: st => st.files.map(f=> f.name) },
};
// The unreadable file of a module's drop, and the lines it gives (EPR: its partner, loaded,
// waits in the list, said to check: v581; to v580 refused, its .DSC not read).
const EPR_ALONE = f => `${f}: its .DSC is missing: not plotted until it is paired; drop it, or drag one onto it by its own grip.`;
const goneOf = (mod, n)=> mod === 'sem' ? n + '.tif' : mod === 'epr' ? n + '.DSC' : mod === 'xrd' ? n + '.xrdml' : n + '.csv';
const goneFiles = (mod, n)=> mod === 'sem' ? [tifs[n === 'gone' ? 3 : 4]] : mod === 'epr' ? [{ name: n + '.DSC', buffer: eprPair({ title: n }).dsc }, { name: n + '.DTA', buffer: eprPair({ title: n }).dta }]
  : mod === 'xrd' ? [{ name: n + '.xrdml', buffer: xrdml(5) }] : mod === 'iodo' ? [kinetics(n + '.csv')] : MODS[mod].files(9).map(f=> ({ ...f, name: n + '.csv' }));
const goneLines = (mod, n)=> [`${goneOf(mod, n)}: ${GONE}`];
const loadedName = (mod, f)=> mod === 'epr' ? f.name.replace(/\.[^.]+$/, '') : f.name;
// (EPR: the halves whose partner was gone waiting, said to check; two or more one group, v643)
const waiting = (mod, ns)=> mod === 'epr' ? [['warn', '⚠ Loaded, to check:', ...(ns.length > 1 ? [`Its .DSC is missing: not plotted until it is paired; drop it, or drag one onto it by its own grip (${ns.length} files).`] : ns.map(n=> EPR_ALONE(n + '.DTA')))]] : [];

for (const [mod, M] of Object.entries(MODS)){
  test(`${M.name}: a file gone from the disk refused with why, the rest of its drop loaded; each drop's alerts replace the last's`, async ()=>{
    const { page, errors, close } = await env.page();
    try {
      await openModule(page, mod);
      const input = `#${mod}Files`, alerts = `#${mod}Alerts`, [f0, f1, f2] = [0, 1, 2].map(M.files);
      // A drop with a file refused and one already loaded: both said.
      await drop(page, input, f0);
      await drop(page, input, [...f0, M.junk]);
      // (EPR's pair, two files: one group, v643)
      assert.deepEqual(await boxes(page, alerts), [['bad', '✕ Not loaded:', `${M.junk.name}: ${M.why}.`], ['info', 'Already loaded, not loaded again:', ...(f0.length > 1 ? [`${f0.length} files.`] : f0.map(f=> f.name + '.'))]]);
      // A file gone from the disk between two others: refused with why, the others loaded; the
      // last drop's alerts gone.
      await drop(page, input, [...f1, ...goneFiles(mod, 'gone'), ...f2], mod === 'epr' ? ['gone.DSC'] : [goneOf(mod, 'gone')]);
      const st = await moduleState(page, mod);
      const want = [...new Set([...f0, ...f1, ...f2].map(f=> loadedName(mod, f)))];
      if (mod === 'epr') want.splice(2, 0, 'gone.DTA');
      assert.deepEqual(M.names(st), want, 'the files before and after it loaded');
      assert.deepEqual(await boxes(page, alerts), [['bad', '✕ Not loaded:', ...goneLines(mod, 'gone')], ...waiting(mod, ['gone'])], 'said, with why; the last drop\'s alerts gone');
      // A drop that loads nothing: its own alert, the last drop's gone.
      await drop(page, input, goneFiles(mod, 'gone2'), mod === 'epr' ? ['gone2.DSC'] : [goneOf(mod, 'gone2')]);
      assert.deepEqual(await boxes(page, alerts), [['bad', '✕ Not loaded:', ...goneLines(mod, 'gone2')], ...waiting(mod, ['gone', 'gone2'])]);
      assert.equal(M.names(await moduleState(page, mod)).length, M.names(st).length + (mod === 'epr' ? 1 : 0), 'nothing more loaded (EPR: its half waiting)');
      assert.deepEqual(errors, [], 'no page error (to v566 an unhandled rejection)');
    } finally { await close(); }
  });
}

/* ---- GC's Calibration window and XRPD's standard's window: the same ---- */
// A GC table and its raw chromatograms (no header, the time and one column a chromatogram).
const T = Array.from({ length: 200 }, (_, i)=> 250 + 0.5*i);
const tcdFile = (name, n)=> csv(name, T.map(t=> [t, ...Array.from({ length: n }, (_, k)=> (100*Math.exp(-(((t - 287)/1.5)**2))*(k + 1) + 50*Math.exp(-(((t - 302)/1.5)**2))).toFixed(4))].join(';') + ';').join('\r\n') + '\r\n');
const gcTable = (name, n)=> csv(name, 'Injection Date,H2 (A) [%Mol],O2 (A) [%Mol]\n' + Array.from({ length: n }, (_, k)=> `11/13/2026 10:${String(10*k).padStart(2, '0')}:00,0.0${k + 1},0.02\n`).join(''));

test('GC\'s Calibration window: a file gone from the disk refused with why, the rest of its drop read; a standard already loaded an info; each drop\'s alerts replace the last\'s', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await loadFiles(page, 'gc', [gcTable('run.csv', 3), tcdFile('run_TCD.csv', 3)], 1);
    const m = page.locator('.gci-cal-modal');
    await page.locator('#tab-gc .an-card .gci-cal').first().click(); await m.waitFor({ state: 'visible' });
    const said = ()=> boxes(page, '.gci-cal-modal .gci-cal-alerts');
    await drop(page, '.gci-cal-modal .gci-cal-in', [gcTable('std.csv', 2), tcdFile('std_TCD.csv', 2)]);
    assert.deepEqual(await said(), [], 'a pair loaded');
    await drop(page, '.gci-cal-modal .gci-cal-in', [gcTable('std.csv', 2), csv('junk.csv', 'hello\n')]);
    assert.deepEqual(await said(), [['bad', '✕ Not loaded:', 'junk.csv: neither a GC table (no injection date and H₂ or O₂ column under a header) nor raw chromatograms (its first lines not all numbers).'],
      ['info', 'Already loaded, not loaded again:', 'std.csv.']]);
    await drop(page, '.gci-cal-modal .gci-cal-in', [gcTable('two.csv', 2), csv('gone.csv', 'x'), tcdFile('two_TCD.csv', 2)], ['gone.csv']);
    assert.deepEqual(await said(), [['bad', '✕ Not loaded:', `gone.csv: ${GONE}`]]);
    assert.deepEqual(await m.locator('.gci-cal-files tr.file-row').evaluateAll(trs=> trs.map(tr=> [...tr.querySelectorAll('.fname-text')].map(e=> e.textContent).join(' + '))), ['std.csv + std_TCD.csv', 'two.csv + two_TCD.csv'], 'the pair around it loaded');
    await drop(page, '.gci-cal-modal .gci-cal-in', [csv('gone2.csv', 'x')], ['gone2.csv']);
    assert.deepEqual(await said(), [['bad', '✕ Not loaded:', `gone2.csv: ${GONE}`]]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v615: what the reading of raw chromatograms said (gc-tcd-read.js), to check, wherever they are
   read: under GC's drop zone (its × marking the file), in the Integration card's alerts (compact,
   no ×), under the Calibration window's drop that loads them, in one line a file (v616). A file
   whose first chromatogram ends first, its time from 0 again past its end (Soprane's export),
   loaded, nothing said: v616, a first chromatogram of 2 points (to v615 its 2 lines left out). */
// (lines 31–32 timed out of step, the second chromatogram's line 101 no number)
function oddTcd(name, n){
  const l = tcdFile(name, n).buffer.toString().split('\r\n'), x = l[100].split(';');
  l[30] = l[30].replace(/^[^;]*/, '1'); l[31] = l[31].replace(/^[^;]*/, '2');
  x[2] = 'n/a'; l[100] = x.join(';');
  return csv(name, l.join('\r\n'));
}
// (the first chromatogram ending at line 2, the time from 0 again after it)
function restartTcd(name, n){
  const l = tcdFile(name, n).buffer.toString().split('\r\n').map((s, i)=>{ if (i < 2 || !s) return s; const x = s.split(';'); x[0] = String(0.5*(i - 2)); x[1] = ''; return x.join(';'); });
  return csv(name, l.join('\r\n'));
}
test('GC\'s raw chromatograms: what their reading said, under the drop zone, in the Integration card, under the Calibration window\'s drop; the time from 0 again past the first\'s end, nothing (v615; v616)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'gc');
    const said = ['run_TCD.csv: 2 lines left out (31–32), 1 point left out (chromatogram 2 (column 3): line 101).'];
    await loadFiles(page, 'gc', [gcTable('run.csv', 3), oddTcd('run_TCD.csv', 3), gcTable('again.csv', 3), restartTcd('again_TCD.csv', 3)], 2);
    assert.deepEqual(await boxes(page, '#gcAlerts'), [['warn', '⚠ Loaded, to check:', ...said]], 'under the drop zone; the restart unsaid');
    const card = '#tab-gc .an-card .gci-alerts';
    await page.waitForFunction(sel=> document.querySelector(sel) && document.querySelector(sel).textContent.includes('Raw chromatograms to check'), card);
    assert.deepEqual(await boxes(page, card), [['warn', '⚠ Raw chromatograms to check:', ...said]], 'in the Integration card');
    await page.click('#gcAlerts [data-action="gc-dismiss-check"]'); await settle(page);
    assert.deepEqual([await boxes(page, '#gcAlerts'), (await boxes(page, card)).length], [[], 1], 'the drop zone\'s box dismissed, the card\'s worked out again');
    const m = page.locator('.gci-cal-modal');
    await page.locator('#tab-gc .an-card .gci-cal').first().click(); await m.waitFor({ state: 'visible' });
    await drop(page, '.gci-cal-modal .gci-cal-in', [gcTable('std.csv', 3), oddTcd('std_TCD.csv', 3)]);
    assert.deepEqual(await boxes(page, '.gci-cal-modal .gci-cal-alerts'), [['warn', '⚠ Loaded, to check:', ...said.map(l=> l.replace('run', 'std'))]], 'under the Calibration window\'s drop');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('XRPD\'s standard window: a file gone from the disk refused with why (not the browser\'s words); a drop of several, the first taken, said as an info', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 1));
    await page.click('#xrdR2Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    const said = ()=> boxes(page, '#xrdStdRv .xrd-std-alerts');
    await drop(page, '#xrdStdRvFiles', [{ name: 'g.xrdml', buffer: xrdml(11) }], ['g.xrdml']);
    assert.deepEqual(await said(), [['bad', '✕ Not loaded:', `g.xrdml: ${GONE}`]]);
    await drop(page, '#xrdStdRvFiles', [{ name: 'std.xrdml', buffer: xrdml(11) }, { name: 'other.xrdml', buffer: xrdml(12) }]);
    assert.deepEqual(await said(), [['info', 'How these files were read:', '2 files dropped: the first, std.xrdml, is the standard; the others are not used.']]);
    assert.match(await page.locator('#xrdStdRv .xrd-std-file').textContent(), /std\.xrdml/);
    // The drop's line its box's first, before what the reading of the file said (v574: to v573 after).
    const one = xrdml(13, { n: 400 }).toString('utf8'), scan = one.slice(one.indexOf('<scan '), one.indexOf('</scan>') + 7);
    await drop(page, '#xrdStdRvFiles', [{ name: 'two.xrdml', buffer: Buffer.from(one.replace(scan, scan + scan)) }, { name: 'other.xrdml', buffer: xrdml(12) }]);
    assert.deepEqual(await said(), [['info', 'How these files were read:', '2 files dropped: the first, two.xrdml, is the standard; the others are not used.',
      'two.xrdml: 2 scans: the standard is the first; the others are not used.']]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- The words, R4 ---- */
test('DRS: error, warning, info in that order, one box a kind: refused with why, points left out to check, a format read, a file already loaded', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'tauc');
    const ref = drsCsv({ Eg: 3.2 }).toString('utf8'), rows = ref.split('\n'), body = rows.slice(2);
    await drop(page, '#taucFiles', [csv('ref.csv', ref)]);
    // (a header naming F(R) on the first line: no standard format; three values that are no point)
    await drop(page, '#taucFiles', [csv('ref.csv', ref), csv('junk.csv', 'hello\n'), csv('nonstd.csv', 'Wavelength (nm),F(R)\n' + body.join('\n')),
      csv('bad.csv', 'Wavelength (nm),F(R)\n' + body.map((l, i)=> i < 3 ? l.replace(/,.*/, ',-1') : l).join('\n'))]);
    assert.deepEqual(await boxes(page, '#taucAlerts'), [
      ['bad', '✕ Not loaded:', 'junk.csv: no header naming its columns (the wavelength, and F(R), %R, Abs or %T), and no two columns of numbers.'],
      ['warn', '⚠ Loaded, to check:', 'bad.csv: 3 points left out: 3 with F(R) < 0.'],
      ['info', 'How these files were read:', 'Not a standard format: its header names F(R) (“F(R)”), read as F(R) (2 files).'],
      ['info', 'Already loaded, not loaded again:', 'ref.csv.']]);
    // Each its own ×: the info dismissed, the warning stays.
    await page.click('#taucAlerts [data-action="tauc-dismiss-read"]'); await settle(page);
    assert.deepEqual((await boxes(page, '#taucAlerts')).map(b=> b[1]), ['✕ Not loaded:', '⚠ Loaded, to check:', 'Already loaded, not loaded again:']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* (v581, the user's decision U2: a half waits in the list, said to check which half is missing,
   as a pair that cannot be read, named by its files: to v580 both refused) */
test('EPR: a half pair waiting, saying which half is missing; a pair that cannot be read named by its files; a spectrum with no microwave frequency said, an info', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'epr');
    const a = eprPair({ title: 'a' }), b = eprPair({ title: 'b' }), dsc = a.dsc.toString('latin1');
    await drop(page, '#eprFiles', [{ name: 'a.DSC', buffer: a.dsc }, { name: 'a.DTA', buffer: a.dta }, { name: 'lone.DTA', buffer: b.dta }, { name: 'solo.DSC', buffer: b.dsc },
      { name: 'x.txt', buffer: Buffer.from('x') }, { name: 'bad.DSC', buffer: Buffer.from(dsc.replace(/XPTS 1024\n/, ''), 'latin1') }, { name: 'bad.DTA', buffer: a.dta },
      { name: 'nf.DSC', buffer: Buffer.from(dsc.replace(/MWFQ .*\n/, ''), 'latin1') }, { name: 'nf.DTA', buffer: a.dta }]);
    assert.deepEqual((await moduleState(page, 'epr')).files.map(f=> [f.name, Array.isArray(f.b)]), [['a', true], ['lone.DTA', false], ['solo.DSC', false], ['bad', false], ['nf', true]]);
    assert.deepEqual(await boxes(page, '#eprAlerts'), [
      ['bad', '✕ Not loaded:', 'x.txt: neither a .DTA/.DSC pair nor columns of numbers (field and intensity) as text.'],
      ['warn', '⚠ Loaded, to check:', EPR_ALONE('lone.DTA'), 'solo.DSC: its .DTA is missing: not plotted until it is paired; drop it, or drag one onto it by its own grip.',
        'bad.DTA + bad.DSC: its .DSC gives no XPTS, the number of points: not plotted.'],
      ['info', 'How these files were read:', 'nf.DSC: no microwave frequency (MWFQ): plotted on the field measured, not at 9.5 GHz; no g axis.']]);
    assert.equal(await page.locator('#eprPendingWrap').count(), 0, 'no box of its own for the halves (to v566)');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('Iodometry and XRPD: what was left out to check, how the files were read as an info', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'iodo');
    await drop(page, '#iodoFiles', [kinetics('k.csv', 2)]);
    assert.deepEqual(await boxes(page, '#iodoAlerts'), [['warn', '⚠ Loaded, to check:', 'k.csv: 1 pair of columns left out: fewer than 3 points.']]);
    assert.deepEqual((await moduleState(page, 'iodo')).files.map(f=> f.name), ['k.csv (1)']);
    // A reading time past the trace's end: n/a, why in a compact warning under the read-outs, the
    // column's title still on the plot frame's top edge (CLAUDE.md).
    await page.fill('#iodoTRead', '500'); await page.press('#iodoTRead', 'Enter'); await settle(page);
    assert.equal(await page.textContent('#iodoA'), 'n/a');
    assert.match(await page.locator('#iodoAWarn .alert.warn.compact').innerText(), /^⚠ The trace ends [\d.]+ s after the injection: no reading at 500 s\.$/);
    const t = await firstTop(page, '#iodoAnalysis', { frame: 'svg.plot', head: ':scope .col.mw280 > .param-head' });
    assert.ok(Math.abs(t.top - t.frame) <= 1, `the title's top ${t.top}, the plot frame's ${t.frame}`);
    // XRPD: a file of two scans, the second not read: how it was read, an info; the scan not
    // read, to check.
    await openModule(page, 'xrd');
    const one = xrdml(0, { n: 400 }).toString('utf8'), scan = one.slice(one.indexOf('<scan '), one.indexOf('</scan>') + 7);
    const two = one.replace(scan, scan + scan.replace(/<intensities[\s\S]*?<\/intensities>/, ''));
    await drop(page, '#xrdFiles', [{ name: 'two.xrdml', buffer: Buffer.from(two) }]);
    assert.deepEqual(await boxes(page, '#xrdAlerts'), [['warn', '⚠ Loaded, to check:', 'two.xrdml: scan 2 not read: no <intensities> or <counts>.'],
      ['info', 'How these files were read:', 'two.xrdml: 2 scans, 1 of them loaded, each a pattern of its own.']]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- What the reading of the files said, from the files there are (v572, R3) ----
   A module walked through: files dropped (`first`), said (A), and so after an undo and a redo;
   a box's × (`what`): the rest (B), no step of the history, its files marked in the state; so
   after an undo and a redo; a file dropped since (`more`) said (C); a file removed (row `gone`)
   taking its own (D), back with its undo (C); the project saved, its tab closed, opened again
   (C); a box's × there a change to save. */
const CHECK = '⚠ Loaded, to check:', READ = 'How these files were read:';
async function walk(page, { mod, first, more, what, gone, A, B, C, D }){
  const box = ()=> boxes(page, `#${mod}Alerts`), name = 'Seen ' + mod, saved = '.proj-save.is-saved';
  await openModule(page, mod);
  await drop(page, `#${mod}Files`, first);
  assert.deepEqual(await box(), A, 'dropped');
  await undo(page); await undo(page, true);
  assert.deepEqual(await box(), A, 'undone and redone: said, from the files there are');
  const h = await history(page, mod);
  await page.click(`#${mod}Alerts [data-action="${mod}-dismiss-${what}"]`); await settle(page);
  assert.deepEqual(await box(), B, 'dismissed');
  assert.deepEqual(await history(page, mod), h, 'no step of the history');
  assert.ok((await moduleState(page, mod)).files.some(f=> Array.isArray(f.seen) && f.seen.includes(what)), 'its files marked in the state');
  await undo(page); await undo(page, true);
  assert.deepEqual(await box(), B, 'undone and redone: dismissed still');
  await drop(page, `#${mod}Files`, more);
  assert.deepEqual(await box(), C, 'a file dropped since: said');
  await page.locator(`#${mod}FileTableWrap tr.file-row`).nth(gone).locator('.row-del').click(); await settle(page);
  assert.deepEqual(await box(), D, 'a file removed: its own with it');
  await undo(page);
  assert.deepEqual(await box(), C, 'its removal undone: back');
  await saveAs(page, name);
  await page.locator('#tabBar .ptab.is-on .ptab-x').click(); await settle(page);
  await openProject(page, mod, name);
  assert.deepEqual(await box(), C, 'the project opened again: as saved');
  assert.equal(await page.locator(saved).count(), 1);
  await page.click(`#${mod}Alerts [data-action="${mod}-dismiss-${what}"]`); await settle(page);
  assert.equal(await page.locator(saved).count(), 0, 'a × a change to save');
}

test('R3, DRS and EPR: each file\'s note until its box\'s × marks it, through undo and redo and the project reopened; a file removed takes its own', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const body = drsCsv({ Eg: 3.2 }).toString('utf8').split('\n').slice(2), fr = n => csv(n, 'Wavelength (nm),F(R)\n' + body.join('\n'));
    const FR = n => `${n}: not a standard format: its header names F(R) (“F(R)”), read as F(R).`, LEFT = 'bad.csv: 3 points left out: 3 with F(R) < 0.';
    await walk(page, { mod: 'tauc', first: [fr('nonstd.csv'), csv('bad.csv', 'Wavelength (nm),F(R)\n' + body.map((l, i)=> i < 3 ? l.replace(/,.*/, ',-1') : l).join('\n'))], more: [fr('nonstd2.csv')], what: 'read', gone: 1,
      A: [['warn', CHECK, LEFT], ['info', READ, 'Not a standard format: its header names F(R) (“F(R)”), read as F(R) (2 files).']], B: [['warn', CHECK, LEFT]], C: [['warn', CHECK, LEFT], ['info', READ, FR('nonstd2.csv')]], D: [['info', READ, FR('nonstd2.csv')]] });
    const a = eprPair({ title: 'a' }), dsc = a.dsc.toString('latin1'), nf = n => [{ name: n + '.DSC', buffer: Buffer.from(dsc.replace(/MWFQ .*\n/, ''), 'latin1') }, { name: n + '.DTA', buffer: a.dta }];
    const MW = n => `${n}.DSC: no microwave frequency (MWFQ): plotted on the field measured, not at 9.5 GHz; no g axis.`;
    await walk(page, { mod: 'epr', first: [{ name: 'a.DSC', buffer: a.dsc }, { name: 'a.DTA', buffer: a.dta }, ...nf('nf')], more: nf('nf2'), what: 'read', gone: 2,
      A: [['info', READ, MW('nf')]], B: [], C: [['info', READ, MW('nf2')]], D: [] });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('R3, Iodometry, XRPD and SEM: each file\'s note until its box\'s × marks it, through undo and redo and the project reopened; a file removed takes its own', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const PAIR = n => `${n}: 1 pair of columns left out: fewer than 3 points.`;
    await walk(page, { mod: 'iodo', first: [kinetics('k.csv', 2)], more: [kinetics('k2.csv', 1, 1)], what: 'check', gone: 1,
      A: [['warn', CHECK, PAIR('k.csv')]], B: [], C: [['warn', CHECK, PAIR('k2.csv')]], D: [] });
    const one = xrdml(0, { n: 400 }).toString('utf8'), scan = one.slice(one.indexOf('<scan '), one.indexOf('</scan>') + 7);
    const two = n => ({ name: n, buffer: Buffer.from(one.replace(scan, scan + scan.replace(/<intensities[\s\S]*?<\/intensities>/, ''))) });
    const NOT = n => `${n}: scan 2 not read: no <intensities> or <counts>.`, SCANS = n => `${n}: 2 scans, 1 of them loaded, each a pattern of its own.`;
    await walk(page, { mod: 'xrd', first: [two('two.xrdml')], more: [two('two2.xrdml')], what: 'read', gone: 1,
      A: [['warn', CHECK, NOT('two.xrdml')], ['info', READ, SCANS('two.xrdml')]], B: [['warn', CHECK, NOT('two.xrdml')]],
      C: [['warn', CHECK, 'Scans not read: no <intensities> or <counts> (2 scans).'], ['info', READ, SCANS('two2.xrdml')]], D: [['warn', CHECK, NOT('two.xrdml')]] });
    // (an info bar said to be 2 rows taller than it is: the row above it is the image's)
    const w = n => tif(n, { W: 60, H: 50, strip: 6, sign: n, seed: 3, extraMain: 'ImageStripSize=8\r\n' });
    const BAR = n => `${n}: the row under the image (row 43) is not the info bar's uniform border: the bar may not be where Tescan puts it, so check the image's bottom edge.`;
    await walk(page, { mod: 'sem', first: [w('w.tif')], more: [w('w2.tif')], what: 'check', gone: 1, A: [['warn', CHECK, BAR('w.tif')]], B: [], C: [['warn', CHECK, BAR('w2.tif')]], D: [] });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* XRPD's standard window (v573, R3): what the reading of the standard's file said, worked out
   from the file there is (to v572 the drop's words, gone at the next undo or restore): said
   again after an undo and a redo of its drop; a box's × (no step, the standard marked in the
   state) kept through undo and redo and in the project saved and opened again; the standard
   removed taking it, back with the removal undone. */
test('R3, XRPD\'s standard window: the standard\'s note until its box\'s × marks it, through undo and redo and the project reopened; removed with it', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 1));
    const open = async ()=>{ await page.click('#xrdR2Std'); await page.waitForSelector('#xrdStdRv', { state: 'visible' }); };
    await open();
    const said = ()=> boxes(page, '#xrdStdRv .xrd-std-alerts');
    // A file of two scans, three points of the first no number.
    const one = xrdml(11, { n: 400 }).toString('utf8'), scan = one.slice(one.indexOf('<scan '), one.indexOf('</scan>') + 7);
    const nan = scan.replace(/<intensities unit="counts">\S+ \S+ \S+ /, '<intensities unit="counts">NaN NaN NaN ');
    await drop(page, '#xrdStdRvFiles', [{ name: 'std.xrdml', buffer: Buffer.from(one.replace(scan, nan + scan)) }]);
    const CHECKED = ['warn', CHECK, 'std (scan 1).xrdml: 3 of 400 points left out, their intensity not a finite number.'], READ2 = ['info', READ, 'std.xrdml: 2 scans: the standard is the first; the others are not used.'];
    assert.deepEqual(await said(), [CHECKED, READ2], 'dropped');
    await undo(page);
    assert.deepEqual(await said(), [], 'its drop undone: no standard');
    await undo(page, true);
    assert.deepEqual(await said(), [CHECKED, READ2], 'redone: said, from the file there is');
    const h = await history(page, 'xrd');
    await page.click('#xrdStdRv [data-action="xrd-std-dismiss-check"]'); await settle(page);
    assert.deepEqual(await said(), [READ2], 'dismissed');
    assert.deepEqual(await history(page, 'xrd'), h, 'no step of the history');
    assert.deepEqual((await moduleState(page, 'xrd')).std.seen, ['check'], 'the standard marked in the state');
    await undo(page); await undo(page, true);
    assert.deepEqual(await said(), [READ2], 'undone and redone: dismissed still');
    await page.click('#xrdStdRv .xrd-std-x');
    await saveAs(page, 'Seen std');
    await page.locator('#tabBar .ptab.is-on .ptab-x').click(); await settle(page);
    await openProject(page, 'xrd', 'Seen std');
    await open();
    assert.deepEqual(await said(), [READ2], 'the project opened again: as saved');
    await page.click('#xrdStdRv [data-std-del]'); await settle(page);
    assert.deepEqual(await said(), [], 'the standard removed: its notes with it');
    await undo(page);
    assert.deepEqual(await said(), [READ2], 'its removal undone: back');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a save the browser\'s storage refuses: said, the tab left unsaved', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', env.fx.files.tauc);
    await page.evaluate(()=>{ const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function(...a){ if (this.name === 'sessions') throw new DOMException('quota (test)', 'QuotaExceededError'); return put.apply(this, a); }; });
    await page.fill('.project-name-input', 'Full');
    await page.click('.proj-save');
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, '“Full” could not be saved (this browser\'s storage is full): your work is still in its tab.');
    await answer(page, 'ok');
    assert.ok((await tabLabels(page))[0].endsWith('*'), 'still unsaved');
    assert.equal(await page.locator('.proj-save.is-saved').count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- Where nothing was said (C15, C16) ---- */
test('a project renamed to another\'s name, a palette saved under one that exists: asked first; not taken, as it was', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    for (const name of ['A', 'B']){ await openModule(page, 'tauc'); await loadFiles(page, 'tauc', env.fx.files.tauc.slice(0, 1)); await page.fill('.project-name-input', name); await page.click('.proj-save'); await page.waitForSelector('.proj-save.is-saved'); }
    await page.click('#nav button[data-tab="projects"]');
    await page.waitForSelector('#sessListWrap tr.sess-row');
    const titles = ()=> page.$$eval('#sessListWrap input.proj-rename', s=> s.map(e=> e.value).sort());
    const inp = ()=> page.locator('#sessListWrap input.proj-rename[value="B"]');
    await inp().fill('a'); await inp().press('Enter');
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, 'Another UV-Vis DRS project is named “A”. Rename it anyway?');
    await answer(page, 'x');
    assert.deepEqual(await titles(), ['A', 'B'], 'not taken');
    await inp().fill('a'); await inp().press('Enter');
    await answer(page, 'ok');
    await page.waitForFunction(()=> [...document.querySelectorAll('#sessListWrap input.proj-rename')].some(e=> e.value === 'a'));
    assert.deepEqual(await titles(), ['A', 'a'], 'taken when asked');
    // The palette: saved, then saved again under its name.
    await page.locator('#tabBar .ptab').first().locator('.ptab-label').click(); await settle(page);
    const save = async ()=>{ await page.click('#taucFileTableWrap button.palette-pick-btn'); await page.fill('.pp-popup .pp-save-name', 'Mine'); await page.click('.pp-popup .pp-save-btn'); };
    await save();
    assert.equal(await page.locator('.pwa-confirm.show').count(), 0, 'a new name: nothing asked');
    await page.keyboard.press('Escape');
    if (await page.locator('.pp-popup').isVisible()) await page.click('#taucFileTableWrap button.palette-pick-btn');
    await save();
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, 'A palette named “Mine” exists. Replace it?');
    await answer(page, 'x');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a plot\'s Copy image that fails says so beside it; the figure composer that cannot load says so', async ()=>{
  const { page, errors, close } = await env.page({ clipboard: true });
  try {
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', env.fx.files.tauc);
    await page.evaluate(()=>{ navigator.clipboard.write = ()=> Promise.reject(new DOMException('denied (test)', 'NotAllowedError')); });
    const wrap = page.locator('#tab-tauc .an-card .plot-wrap').first();
    await wrap.hover();
    await wrap.locator('.plot-tool-btn[title="Copy image"]').click();
    await page.waitForSelector('#tab-tauc .plot-tool-say');
    assert.equal(await page.locator('#tab-tauc .plot-tool-say').textContent(), 'Copy failed');
    await page.waitForFunction(()=> !document.querySelector('.plot-tool-say'), null, { timeout: 5000 });
    // (figure.js not served: offline with an old cache, say)
    await page.route('**/figure.js', r=> r.abort());
    await wrap.hover();
    await wrap.locator('button[title="Figure composer (advanced export)"]').click();
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, 'The figure composer could not be loaded: reload the page.');
    await answer(page, 'ok');
    assert.deepEqual(errors.filter(e=> !/figure composer failed to load|figure\.js|net::ERR_FAILED/.test(e)), []);
  } finally { await close(); }
});

/* v571 (the alerts review's (ii)): SEM's figure composer that cannot load (sem-figure.js not
   served: offline with an old cache, say) says so as the plots' does, a banner (to v570 the
   console alone); the group's button works again once it can. */
test('SEM\'s figure composer that cannot load says so, a banner as the plots\' (v571)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'sem');
    await loadFiles(page, 'sem', env.fx.files.sem);
    await page.route('**/sem-figure.js', r=> r.abort());
    await page.locator('#semGroups .sem-group-fig:not([disabled])').first().click();
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, 'The figure composer could not be loaded: reload the page.');
    await answer(page, 'ok');
    assert.equal(await page.locator('.fig-backdrop').count(), 0);
    assert.deepEqual(errors.filter(e=> !/SEM figure failed to load|sem-figure\.js|net::ERR_FAILED/.test(e)), []);
  } finally { await close(); }
});

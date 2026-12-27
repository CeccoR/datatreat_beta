/* Text files in XRPD (v635) and EPR (v636) (the user's request: "an import of text files for every
   module but SEM, above all XRPD, which reads only XML, and EPR"), in the page. XRPD: a two-column .xy, a
   PANalytical CSV (its sample's name the trace's, its header's wavelengths), intensities per
   second under ';' with a decimal comma (the time estimated from the noise), each said under the
   drop zone; the Rietveld card's instrument under the pattern, its assumptions in their boxes, and
   its Import Options… button opening the window on its file; the anode set for all files (its
   lines), a file's own Kα₁, undone; a refinement's result cleared as its file's reading changes,
   said, brought back by an undo; the window locked while a refinement runs; a text file refused
   (per second, nothing to estimate the time from) loaded as its own time is typed; the standard a
   text file; the project opened again with its options; at a phone's width, no sideways
   scroll. EPR: text spectra beside a pair, their unit and frequency from their header or Import
   Options (a file's own frequency bringing the g axis back), one of no unit loaded as the unit is
   set, the project opened again. XRPD, v646: a pattern in Q by its header, one in d by its own x
   quantity, then 2θ for all, undone; a UXD file of counts alone and a RAS file through its
   attenuator, each said. Every file here is made up. The readers in Node:
   tests/textimport.test.mjs. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, settle, moduleState, undo } from './helpers.mjs';
import { xyText, eprText, eprPair } from './fixtures.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const IO = '.io-modal:not([style*="none"])';
const P = '#xrdR2';
const file = (name, buffer)=> ({ name, mimeType: 'text/plain', buffer });
async function drop(page, mod, files, rows){
  await page.setInputFiles(`#${mod}Files`, files);
  await page.waitForFunction(([sel, n])=> document.querySelectorAll(sel).length >= n && !document.querySelector('.dz-loading'), [`#${mod}FileTableWrap tr.file-row`, rows], { timeout: 20000 });
  await settle(page);
}
async function setField(page, part, key, v){
  const el = page.locator(`${IO} [data-part="${part}"][data-key="${key}"]`);
  if (await el.evaluate(e=> e.tagName === 'SELECT')) await el.selectOption(v);
  else { await el.fill(v); await el.press('Enter'); }
  await settle(page);
}
const instr = page => page.textContent(P + 'Instr');
const notes = page => page.locator(P + 'InstrNotes').innerText();
const rvResults = async page => Object.keys(((await moduleState(page, 'xrd')).cards.find(c=> c.id === 2) || {}).states?.rietveld?.results || {});
const idle = page => page.waitForFunction(s=> document.querySelector(s).textContent === 'Refine', P + 'Refine', { timeout: 180000 });
// A refinement without the standard (its question answered so), done.
async function refine(page){
  await page.waitForTimeout(650);
  await page.click(P + 'Refine');
  await page.waitForSelector('.confirm-modal');
  await page.click('.confirm-modal .btn:not(.primary)');
  await page.waitForFunction(()=> !document.querySelector('.confirm-modal'));
}

test('XRPD: text patterns read, said, their instrument set in Import Options (from the Rietveld card too), a result cleared as the reading changes', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    // (the file choosers offer text files: the samples' and the standard's)
    for (const id of ['#xrdFiles', '#xrdStdPeaksFiles', '#xrdStdRvFiles']) assert.match(await page.getAttribute(id, 'accept'), /^\.xrdml,\.xml,\.xy,\.xye,\.txt,\.csv,/, id);
    await drop(page, 'xrd', [file('p0.xy', xyText(0, { n: 1500, lo: 20, hi: 50 })), file('p1.csv', xyText(1, { form: 'csv', n: 1500, lo: 20, hi: 50 })), file('p2.txt', xyText(2, { form: 'cps', n: 1500, lo: 20, hi: 50 }))], 3);
    const st = await moduleState(page, 'xrd', true);
    assert.deepEqual(st.files.map(f=> [f.name, f.label, f.x.length]), [['p0.xy', 'p0', 1500], ['p1.csv', 'perovskite 1', 1500], ['p2.txt', 'p2', 1500]]);
    assert.equal(st.importOpts, undefined, 'nothing set: nothing saved');
    const said = await page.locator('#xrdAlerts').innerText();
    assert.match(said, /p0\.xy: read as text: 2θ \(°\) column 1, intensities column 2 in counts \(not said by the file\), the weights from the counts\./);
    assert.match(said, /p1\.csv: read as text: 2θ \(°\) column 1 \(Angle\), intensities column 2 \(Intensity\)/);
    assert.match(said, /p2\.txt: intensities in counts per second with no counting time: [\d.]+ s per point estimated from the noise, for the weights\./);
    // The Rietveld card: the instrument assumed, said in its boxes, Import Options… beside
    await page.click(P + 'Next'); await page.click(P + 'Prev'); await settle(page);
    assert.equal(await instr(page), 'Cu Kα₁ 1.540598 Å, Kα₂ 1.544426 Å (×0.5) · R 240 mm');
    assert.match(await notes(page), /^⚠ No wavelength in the file: Cu Kα assumed \(Kα₁ 1\.540598 Å, Kα₂ 1\.544426 Å, Kα₂\/Kα₁ 0\.5\)\.\n.*Not in a text file, assumed: a 240 mm goniometer, no monochromator/s);
    await page.click(`${P}InstrNotes [data-io]`);
    await page.waitForSelector(IO);
    assert.equal(await page.evaluate(()=> document.activeElement.closest('.io-file') && document.activeElement.closest('.io-file').dataset.file), 'p0.xy', 'opened on its file, the focus in its own fields');
    // The anode for all: Co's lines on the card; a file's own Kα₁, one line; undone, Cu again
    await setField(page, 'mod', 'anode', 'Co');
    assert.equal(await instr(page), 'Co Kα₁ 1.788965 Å, Kα₂ 1.79285 Å (×0.5) · R 240 mm');
    assert.deepEqual((await moduleState(page, 'xrd')).importOpts, { mod: { anode: 'Co' } });
    await setField(page, 'p0.xy', 'lam1', '0,72932');
    assert.equal(await page.inputValue(`${IO} [data-part="p0.xy"][data-key="lam1"]`), '0.72932');
    assert.equal(await instr(page), 'Co Kα₁ 0.72932 Å · R 240 mm');
    await page.keyboard.press('Escape'); await settle(page);
    await undo(page); await undo(page); await settle(page);
    assert.equal(await instr(page), 'Cu Kα₁ 1.540598 Å, Kα₂ 1.544426 Å (×0.5) · R 240 mm');
    // A result refined, then the file's reading changed: the result cleared, said; undone, back
    await page.setInputFiles(P + 'CifInput', env.fx.cif);
    await page.waitForSelector(P + 'PhaseList input[data-on]');
    await refine(page);
    // (locked while it runs)
    await page.click('#xrdImportOpts'); await page.waitForSelector(IO);
    if (await page.textContent(P + 'Refine') !== 'Refine'){
      assert.match(await page.textContent(`${IO} .io-lock`), /^A refinement is running/);
      assert.equal(await page.locator(`${IO} [data-key]:not([disabled])`).count(), 0, 'every field disabled');
    }
    await idle(page); await settle(page);
    assert.equal(await page.locator(`${IO} .io-lock`).isVisible(), false, 'unlocked as it ends');
    assert.deepEqual(await rvResults(page), ['p0.xy']);
    await setField(page, 'mod', 'radius', '200');
    assert.deepEqual(await rvResults(page), [], 'cleared');
    assert.match(await page.locator('#xrdAlerts').innerText(), /Rietveld results of pattern "p0\.xy" cleared: refined on a reading the import options changed \(undo brings them back\)\./);
    assert.match(await instr(page), /R 200 mm$/);
    await page.keyboard.press('Escape'); await settle(page);
    await undo(page); await settle(page);
    assert.deepEqual(await rvResults(page), ['p0.xy'], 'undone: back');
    assert.match(await instr(page), /R 240 mm$/);
    // A setting that changes nothing read (the esd column of files with none): no result cleared
    await page.click('#xrdImportOpts'); await page.waitForSelector(IO);
    await setField(page, 'mod', 'esd', 'none');
    assert.deepEqual(await rvResults(page), ['p0.xy']);
    await page.keyboard.press('Escape'); await settle(page);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('XRPD: a text file of two patterns side by side, a trace each (v635, the shared series reader), one row in Import Options', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    const a = xyText(0, { n: 600, lo: 20, hi: 50 }).toString().trim().split('\r\n'), b = xyText(1, { n: 600, lo: 20, hi: 50 }).toString().trim().split('\r\n');
    await drop(page, 'xrd', [file('two.txt', Buffer.from('2Theta\tS1\tS2\n' + a.map((l, i)=> `${l.replace(' ', '\t')}\t${b[i].split(' ')[1]}`).join('\n') + '\n'))], 2);
    const st = await moduleState(page, 'xrd');
    assert.deepEqual(st.files.map(f=> [f.name, f.label, f.src, f.scan]), [['two.txt · 1', 'S1', 'two.txt', 0], ['two.txt · 2', 'S2', 'two.txt', 1]]);
    await page.click('#xrdImportOpts'); await page.waitForSelector(IO);
    assert.deepEqual(await page.$$eval(`${IO} .io-file`, rs=> rs.map(r=> r.dataset.file)), ['two.txt'], 'one row, its file\'s');
    assert.match(await page.locator(`${IO} .io-file .io-read`).innerText(), /\(its first pattern; 1 more side by side\); read as text: 2θ \(°\) column 1 \(2Theta\), intensities column 2 \(S1\)/);
    // its own Kα₁: both patterns' (an instrument of no anode, its line as an XRDML file's of none)
    await setField(page, 'two.txt', 'lam1', '0.8');
    await page.keyboard.press('Escape'); await settle(page);
    assert.equal(await instr(page), ' Kα₁ 0.8 Å · R 240 mm');
    await page.click(P + 'Next'); await settle(page);
    assert.equal(await instr(page), ' Kα₁ 0.8 Å · R 240 mm');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('XRPD: a text file refused, loaded as its own time is set; the standard a text file; the project opened again with its options; a phone\'s width', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    const flat = 'x;y (cps)\n' + Array.from({ length: 60 }, (_, i)=> `${20 + i/10};5`).join('\n') + '\n';
    await drop(page, 'xrd', [file('p0.xy', xyText(0, { n: 800, lo: 20, hi: 50 })), file('flat.csv', Buffer.from(flat))], 1);
    assert.match(await page.locator('#xrdAlerts').innerText(), /flat\.csv: intensities in counts per second with no counting time, and none could be estimated \(Import Options… sets it\)\./);
    await page.click('#xrdImportOpts'); await page.waitForSelector(IO);
    assert.match(await page.locator(`${IO} .io-file[data-file="flat.csv"] .io-read`).innerText(), /^Not loaded: /);
    await setField(page, 'flat.csv', 'time', '2');
    await page.waitForFunction(()=> document.querySelectorAll('#xrdFileTableWrap tr.file-row').length === 2);
    const st = await moduleState(page, 'xrd', true);
    assert.deepEqual([st.files[1].name, st.files[1].varMul[0], st.importOpts], ['flat.csv', 0.5, { per: [{ name: 'flat.csv', time: 2 }] }]);
    assert.doesNotMatch(await page.locator('#xrdAlerts').innerText(), /none could be estimated/, 'no longer said');
    await page.keyboard.press('Escape'); await settle(page);
    // The standard, a text file: in its window, its row in Import Options
    await page.click(P + 'Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await page.setInputFiles('#xrdStdRvFiles', file('lab6.xye', xyText(11, { form: 'xye', n: 800, lo: 20, hi: 50 })));
    await page.waitForFunction(()=> /lab6\.xye/.test(document.querySelector('#xrdStdRv .xrd-std-file').textContent));
    assert.equal(await page.textContent('#xrdStdRInstr'), 'Cu Kα₁ 1.540598 Å, Kα₂ 1.544426 Å (×0.5) · R 240 mm');
    // its Import Options… over its window
    await page.click('#xrdStdRInstrNotes [data-io]'); await page.waitForSelector(IO);
    assert.match(await page.locator(`${IO} .io-file[data-file="lab6.xye"] .io-read`).innerText(), /^The instrumental standard\. 2θ 20–50° \(800 points\); read as text: .* the weights from the esd in column 3\.$/);
    const top = await page.evaluate(()=> document.elementFromPoint(innerWidth/2, innerHeight/2).closest('.modal-backdrop').className);
    assert.match(top, /io-modal/, 'over the standard\'s window');
    await setField(page, 'mod', 'mono', 'graphite');
    assert.match(await page.textContent('#xrdStdRInstr'), /diffracted graphite\(002\) monochromator \(K 0\.\d{3}\)$/);
    await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await settle(page);
    // Kept with the project: opened again (after an undo to no monochromator), its options, its files read so
    const saved = await page.evaluate(async ()=>{ const u = await import('./utils.js'), db = await import('./db.js'); return db.encode(u.getModuleState('xrd')); });
    await undo(page);
    assert.doesNotMatch(await instr(page), /monochromator/);
    await page.evaluate(async s=>{ const u = await import('./utils.js'), db = await import('./db.js'); await u.restoreModuleState('xrd', db.decode(s)); }, saved);
    await settle(page);
    const back = await moduleState(page, 'xrd');
    assert.deepEqual(back.importOpts, { mod: { mono: 'graphite' }, per: [{ name: 'flat.csv', time: 2 }] });
    assert.deepEqual(back.files.map(f=> f.name), ['p0.xy', 'flat.csv']);
    assert.match(await instr(page), /diffracted graphite\(002\) monochromator/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
  // At a phone's width: the window and its files' rows within the screen
  const ph = await env.page({ viewport: { width: 360, height: 740 } });
  try {
    await openModule(ph.page, 'xrd');
    await drop(ph.page, 'xrd', [file('a-long-name-of-a-pattern.xy', xyText(0, { n: 400 })), file('b.csv', xyText(1, { form: 'csv', n: 400 }))], 2);
    await ph.page.click('#xrdImportOpts'); await ph.page.waitForSelector(IO);
    const m = await ph.page.evaluate(()=>{ const b = document.querySelector('.io-modal:not([style*="none"]) .modal-box').getBoundingClientRect(); return { l: b.left, r: b.right, sw: document.documentElement.scrollWidth, w: innerWidth, inner: [...document.querySelectorAll('.io-modal:not([style*="none"]) .modal-box *')].filter(e=>{ const q = e.getBoundingClientRect(); return q.width && q.right > b.right + 1; }).length }; });
    assert.ok(m.l >= 0 && m.r <= m.w && m.sw <= m.w && m.inner === 0, JSON.stringify(m));
    assert.deepEqual(ph.errors, []);
  } finally { await ph.close(); }
});

test('XRPD (v646): a pattern in Q by its header, one in d by the x quantity set in Import Options (its own, then for all), a UXD file of counts alone, a RAS file through its attenuator', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    const R = { n: 601, lo: 20, hi: 50 }, d = xyText(1, { form: 'd', ...R }).toString().trim().split('\r\n').slice(1).map(l=> l.split('\t').slice(0, 2).join(' '));
    await drop(page, 'xrd', [file('q.csv', xyText(0, { form: 'q', lam: 0.72932, ...R })), file('bare.xy', Buffer.from(d.join('\n') + '\n')), file('c.uxd', xyText(2, { form: 'uxd', ...R })), file('a.ras', xyText(3, { form: 'ras', ...R }))], 4);
    const range = f => [+f.x[0].toFixed(3), +f.x.at(-1).toFixed(3), f.x.length], [d0, d1] = [d[0], d.at(-1)].map(l=> +(+l.split(' ')[0]).toFixed(3));
    let st = await moduleState(page, 'xrd', true);
    assert.deepEqual(st.files.map(f=> [f.name, f.label, range(f)]), [['q.csv', 'q', [20, 50, 601]], ['bare.xy', 'bare', [d0, d1, 601]], ['c.uxd', 'perovskite 2', [20, 50, 601]], ['a.ras', 'perovskite 3', [20, 50, 601]]]);
    assert.ok(st.files[3].varMul.some(m=> m > 1), 'the attenuator\'s factors in the weights');
    const said = await page.locator('#xrdAlerts').innerText();
    assert.match(said, /q\.csv: read as text: 2θ \(°\) from Q \(Å⁻¹\) column 1 \(Q \(1\/Å\)\) at λ 0\.72932 Å, intensities column 2 \(Intensity\)/);
    assert.match(said, /c\.uxd: read as text: 2θ \(°\) from _START 20 by _STEPSIZE 0\.05, intensities its _COUNTS in counts, the weights from the counts\./);
    assert.match(said, /a\.ras: read as text: 2θ \(°\) column 1, intensities column 2 in counts \(not said by the file\), each times its attenuator factor \(column 3\), the weights from the counts\./);
    // Import Options: the x quantity for all, and a text file's own; bare.xy's own d: its 2θ 20–50°, said; undone, its d again
    await page.click('#xrdImportOpts'); await page.waitForSelector(IO);
    assert.deepEqual(await page.$$eval(`${IO} [data-part="mod"][data-key="xq"] option`, os=> os.map(o=> [o.value, o.textContent])), [['', 'Automatic'], ['tt', '2θ (°)'], ['d', 'd (Å)'], ['q', 'Q (Å⁻¹)']]);
    assert.equal(await page.locator(`${IO} [data-part="bare.xy"][data-key="xq"]`).count(), 1);
    await setField(page, 'bare.xy', 'xq', 'd');
    st = await moduleState(page, 'xrd', true);
    assert.deepEqual([range(st.files[1]), st.importOpts], [[20, 50, 601], { per: [{ name: 'bare.xy', xq: 'd' }] }]);
    assert.match(await page.locator(`${IO} .io-file[data-file="bare.xy"] .io-read`).innerText(), /^2θ 20–50° \(601 points\); read as text: 2θ \(°\) from d \(Å\) column 1, as set, at λ 1\.540598 Å/);
    // 2θ for all: q.csv's Q read as 2θ, bare.xy's own d kept; undone, Q again
    await setField(page, 'mod', 'xq', 'tt');
    st = await moduleState(page, 'xrd', true);
    assert.deepEqual([range(st.files[0])[0] < 3, range(st.files[1])], [true, [20, 50, 601]]);
    await page.keyboard.press('Escape'); await settle(page);
    await undo(page); await settle(page);
    assert.deepEqual(range((await moduleState(page, 'xrd', true)).files[0]), [20, 50, 601]);
    await undo(page); await settle(page);
    st = await moduleState(page, 'xrd', true);
    assert.deepEqual([range(st.files[1]), st.importOpts], [[d0, d1, 601], undefined]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('EPR: text spectra beside a pair, their unit and frequency from their header or Import Options; one refused loaded as the unit is set; kept with the project', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'epr');
    assert.match(await page.getAttribute('#eprFiles', 'accept'), /\.dta,.*\.txt,\.csv,\.asc/, 'the file chooser offers text files');
    const e = eprPair({ title: 'pair' });
    await drop(page, 'epr', [{ name: 'e.DSC', mimeType: 'text/plain', buffer: e.dsc }, { name: 'e.DTA', mimeType: 'application/octet-stream', buffer: e.dta },
      file('bare.txt', eprText({ form: 'bare' })), file('named.csv', eprText({ unit: 'mT', B0: 3395 })), file('xepr.txt', eprText({ form: 'xepr', ghz: 9.8, B0: 3500 }))], 3);
    let st = await moduleState(page, 'epr');
    assert.deepEqual(st.files.map(f=> [f.name, f.label, f.rescaled]), [['e', 'pair', true], ['named.csv', 'named', false], ['xepr.txt', 'text one', true]]);
    let said = await page.locator('#eprAlerts').innerText();
    assert.match(said, /bare\.txt: the field's unit is not given \(no G, mT or T in its header\): Import Options… sets it\./);
    assert.match(said, /named\.csv: read as text: the field column 1 \(Field \[mT\]\) in mT, the intensity column 2 \(Intensity\); no frequency in the file: plotted on the field measured, with no g axis\./);
    assert.match(said, /xepr\.txt: read as text: the field column 2 \(BField \[G\]\) in G, the intensity column 3 \(Intensity \[\]\); 9\.8 GHz in the file: rescaled to 9\.5 GHz\./);
    const xlabel = ()=> page.evaluate(()=> [...document.querySelectorAll('#epr1Svg text')].map(t=> t.textContent).find(t=> /Magnetic Field/.test(t)));
    assert.equal(await xlabel(), 'Magnetic Field (mT)', 'one spectrum on the field measured: no g axis');
    // named.csv's own frequency: every spectrum at 9.5 GHz, the g axis back
    await page.click('#eprImportOpts'); await page.waitForSelector(IO);
    assert.deepEqual(await page.$$eval(`${IO} .io-file`, rs=> rs.map(r=> [r.dataset.file, [...r.querySelectorAll('[data-key]')].map(e=> e.dataset.key).join()])),
      [['e', ''], ['named.csv', 'ghz'], ['xepr.txt', ''], ['bare.txt', 'ghz,unit']]);
    await setField(page, 'named.csv', 'ghz', '9,5');
    assert.equal(await xlabel(), 'Magnetic Field at 9.5 GHz (mT)');
    // the unit for all: bare.txt loaded, no longer said
    await setField(page, 'mod', 'unit', 'G');
    await page.waitForFunction(()=> document.querySelectorAll('#eprFileTableWrap tr.file-row').length === 4);
    st = await moduleState(page, 'epr');
    assert.deepEqual(st.importOpts, { mod: { unit: 'G' }, per: [{ name: 'named.csv', ghz: 9.5 }] });
    assert.deepEqual(st.files.map(f=> [f.name, f.rescaled]), [['e', true], ['named.csv', true], ['xepr.txt', true], ['bare.txt', false]]);
    said = await page.locator('#eprAlerts').innerText();
    assert.doesNotMatch(said, /field's unit is not given/);
    assert.match(said, /bare\.txt: read as text: the field column 1 in G, as set, the intensity column 2; no frequency in the file/);
    await page.keyboard.press('Escape'); await settle(page);
    // kept with the project: opened again after an undo, as it was
    const saved = await page.evaluate(async ()=>{ const u = await import('./utils.js'), db = await import('./db.js'); return db.encode(u.getModuleState('epr')); });
    await undo(page);
    assert.equal(await page.locator('#eprFileTableWrap tr.file-row').count(), 3, 'undone: bare.txt out');
    await page.evaluate(async s=>{ const u = await import('./utils.js'), db = await import('./db.js'); await u.restoreModuleState('epr', db.decode(s)); }, saved);
    await settle(page);
    st = await moduleState(page, 'epr');
    assert.deepEqual([st.files.map(f=> f.name), st.importOpts], [['e', 'named.csv', 'xepr.txt', 'bare.txt'], { mod: { unit: 'G' }, per: [{ name: 'named.csv', ghz: 9.5 }] }]);
    assert.equal(await xlabel(), 'Magnetic Field (mT)', 'bare.txt on the field measured');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('EPR: a text file of two spectra side by side, a row each (v636, the shared series reader), one row in Import Options', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'epr');
    const a = eprText({ form: 'bare' }).toString().trim().split('\n'), b = eprText({ form: 'bare', B0: 3420, seed: 31 }).toString().trim().split('\n');
    await drop(page, 'epr', [file('two.txt', Buffer.from('# Frequency: 9.5 GHz\nField [G]\tS1\tS2\n' + a.map((l, i)=> `${l}\t${b[i].split('\t')[1]}`).join('\n') + '\n'))], 2);
    const st = await moduleState(page, 'epr');
    assert.deepEqual(st.files.map(f=> [f.name, f.label, f.src, f.rescaled]), [['two.txt · 1', 'S1', 'two.txt', true], ['two.txt · 2', 'S2', 'two.txt', true]]);
    let said = await page.locator('#eprAlerts').innerText();
    assert.match(said, /two\.txt · 1: read as text: the field column 1 \(Field \[G\]\) in G, the intensity column 2 \(S1\); 9\.5 GHz in the file: rescaled to 9\.5 GHz\./);
    assert.match(said, /two\.txt · 2: read as text: .* the intensity column 3 \(S2\);/);
    await page.click('#eprImportOpts'); await page.waitForSelector(IO);
    assert.deepEqual(await page.$$eval(`${IO} .io-file`, rs=> rs.map(r=> r.dataset.file)), ['two.txt'], 'one row, its file\'s');
    // its intensity column set for all: one spectrum (the file's first, its third column), the second kept as read before, said
    await setField(page, 'mod', 'icol', '3');
    said = await page.locator('#eprAlerts').innerText();
    assert.match(said, /two\.txt · 2: not read with these import options: its sample 2 is not read in it: its data are as read before\./);
    assert.match(said, /two\.txt · 1: read as text: the field column 1 \(Field \[G\]\) in G, the intensity column 3 \(S2\); .*; column 2 not read\./);
    await page.keyboard.press('Escape'); await settle(page);
    await undo(page);
    assert.doesNotMatch(await page.locator('#eprAlerts').innerText(), /not read with these import options/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

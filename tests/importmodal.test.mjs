/* Import Options (v630, the user's request): every module's file list has its Import Options…
   button, there before any file is loaded, which opens a window (importopts.js): its sections
   (the text format, the module's own), the files as each was read (and those the last drop did
   not load), each file's own fields; Escape, ×, Done and a click beside it close it, the focus
   goes into it, stays in it (Tab and Shift+Tab go round) and back on the button; at a phone's
   width the page does not scroll sideways. A change reads the files again from their bytes and
   recomputes, a step of the history, kept with the project; the last drop's files it did not
   load are tried again. In each module: DRS (a file with no header refused, then read as the
   quantity set and loaded; a JASCO export, the Cary's Y Mode, headers in Italian and in German
   in Windows-1252, a wavelength in eV; a file's own quantity from its note; its export read
   back; v633: files of several samples side by side, a sample each, their file's row), GC (the dates' order), EPR (the frequency typed for a spectrum with none, a value
   refused), Iodometry (the time's unit; a delimiter under which a file does not read, kept as
   read before), Custom (its Data card gone, its columns in the window; a project of v628 with
   its roles, names and the roles alike opened as it was; lines skipped), XRPD and SEM (what each
   file was read as, nothing of its own to set; XRPD's text files: tests/textimportui.test.mjs). The reading itself in Node: tests/importopts.test.mjs. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, loadFiles, settle, undo, moduleState, history, download, readZip, injected, PAYLOAD } from './helpers.mjs';
import { drsCsv, caryCsv, gcCsv, eprPair, tif } from './fixtures.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const IO = '.io-modal:not([style*="none"])';
const file = (name, text, type = 'text/csv')=> ({ name, mimeType: type, buffer: Buffer.isBuffer(text) ? text : Buffer.from(text) });
async function openIO(page, mod){ await page.click(`#${mod}ImportOpts`); await page.waitForSelector(IO); await settle(page); }
const rows = page => page.$$eval(`${IO} .io-file`, rs=> rs.map(r=> [r.dataset.file, r.querySelector('.io-read').textContent, r.classList.contains('is-bad')]));
async function set(page, part, key, v){
  const el = page.locator(`${IO} [data-part="${part}"][data-key="${key}"]`);
  if (await el.evaluate(e=> e.tagName === 'SELECT')) await el.selectOption(v);
  else { await el.fill(v); await el.press('Enter'); }
  await settle(page);
}
const ref = drsCsv({ Eg: 3.2 }).toString('utf8'), D = ref.trim().split('\n').slice(2).map(l=> l.split(',').map(Number));
const Rp = F => +(100*(1 + F - Math.sqrt(F*F + 2*F))).toFixed(6);
const body = (cells, sep = ',')=> D.map(([w, f])=> cells(w, f).join(sep)).join('\n') + '\n';

test('every module: its Import Options… button with no file, its window: Escape, ×, Done, a click beside it; the focus in it and back; a phone\'s width', async ()=>{
  const mods = ['tauc', 'xrd', 'gc', 'epr', 'sem', 'fig', 'iodo'];
  const { page, errors, close } = await env.page();
  try {
    for (const mod of mods){
      await openModule(page, mod);
      assert.equal(await page.locator(`#${mod}ImportOpts`).isVisible(), true, mod + ': the button with no file');
      await openIO(page, mod);
      assert.equal(await page.locator(`${IO} [role="dialog"][aria-modal="true"]`).count(), 1, mod);
      assert.match(await page.textContent(`${IO} .confirm-head h3`), /^Import Options /);
      assert.equal(await page.evaluate(()=> !!document.activeElement.closest('.io-modal')), true, mod + ': the focus in the window');
      // Tab and Shift+Tab go round its controls, never out of it.
      for (const key of ['Tab', 'Shift+Tab']) for (let k = 0; k < 25; k++){
        await page.keyboard.press(key);
        assert.equal(await page.evaluate(()=> !!document.activeElement.closest('.io-modal .modal-box')), true, `${mod}: ${key} ${k} in the window`);
      }
      await page.keyboard.press('Escape'); await settle(page);
      assert.equal(await page.locator(IO).count(), 0, mod + ': Escape closes it');
      assert.equal(await page.evaluate(()=> document.activeElement.id), `${mod}ImportOpts`, mod + ': the focus back on the button');
      for (const how of ['× ', 'Done', 'beside']){
        await openIO(page, mod);
        if (how === 'beside') await page.mouse.click(4, 4);
        else await page.click(`${IO} ${how === 'Done' ? '.dt-modal-foot [data-done]' : '.confirm-x'}`);
        await settle(page);
        assert.equal(await page.locator(IO).count(), 0, `${mod}: ${how} closes it`);
      }
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
  // At a phone's width: the window within the screen, no sideways scroll of the page.
  const ph = await env.page({ viewport: { width: 360, height: 740 } });
  try {
    for (const mod of mods){
      await openModule(ph.page, mod);
      await openIO(ph.page, mod);
      const m = await ph.page.evaluate(()=>{ const b = document.querySelector('.io-modal:not([style*="none"]) .modal-box').getBoundingClientRect(); return { l: b.left, r: b.right, sw: document.documentElement.scrollWidth, w: innerWidth, inner: [...document.querySelectorAll('.io-modal:not([style*="none"]) .modal-box *')].filter(e=>{ const q = e.getBoundingClientRect(); return q.width && q.right > b.right + 1 && !e.closest('.fig-head-wrap'); }).length }; });
      assert.ok(m.l >= 0 && m.r <= m.w && m.sw <= m.w && m.inner === 0, `${mod} at 360 px: ${JSON.stringify(m)}`);
      await ph.page.keyboard.press('Escape'); await settle(ph.page);
    }
    assert.deepEqual(ph.errors, []);
  } finally { await ph.close(); }
});

test('DRS: a file with no header read as the quantity set, its drop tried again; JASCO, Y Mode, Italian, German in Windows-1252, eV; a file\'s own quantity from its note; kept with the project', async ()=>{
  const cary = caryCsv().buffer.toString('utf8').replace('Wavelength (nm),%R,', 'Wavelength (nm),S1,');
  const german = Buffer.concat([Buffer.from('Wellenl'), Buffer.from([0xe4]), Buffer.from('nge [nm]\tReflexion (%)\n'), Buffer.from(body((w, f)=> [w, Rp(f)], '\t'))]);
  const files = [file('headerless.csv', body((w, f)=> [w, f])), file('jasco.csv', 'TITLE,x\nXUNITS,NANOMETERS\nYUNITS,%R\nXYDATA\n' + body((w, f)=> [w, Rp(f)])),
    file('cary.csv', cary), file('italian.csv', "Lunghezza d'onda (nm);Riflettanza (%)\n" + body((w, f)=> [w, String(Rp(f)).replace('.', ',')], ';')),
    file('german.txt', german), file('ev.csv', 'Energy (eV),F(R)\n' + body((w, f)=> [(1239.842/w).toFixed(6), f])), file(PAYLOAD + '.csv', body((w, f)=> [w, f]))];
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'tauc');
    await page.setInputFiles('#taucFiles', files);
    await page.waitForFunction(()=> document.querySelectorAll('#taucFileTableWrap tr.file-row').length === 5 && !document.querySelector('.dz-loading')); await settle(page);
    let st = await moduleState(page, 'tauc', true);
    assert.deepEqual(st.files.map(f=> [f.name, f.read || 'F']), [['jasco.csv', 'R%'], ['cary.csv', 'R%'], ['italian.csv', 'R%'], ['german.txt', 'R%'], ['ev.csv', 'F']]);
    for (const f of st.files.filter(f=> f.name !== 'cary.csv')){
      assert.equal(f.wl.length, D.length, f.name);
      f.wl.forEach((w, i)=> assert.ok(Math.abs(w - D[i][0]) < 1e-3, `${f.name}: ${w} nm`));
    }
    st.files.filter(f=> f.name !== 'cary.csv').forEach(f=> f.FR.forEach((v, i)=> assert.ok(Math.abs(v - D[i][1]) < 1e-4*Math.max(1, D[i][1]), `${f.name}: F(R) ${v} for ${D[i][1]}`)));
    // (two files refused alike: one group, v643)
    assert.match(await page.locator('#taucAlerts').innerText(), /Not loaded:\s*No header naming its columns .*: set the quantity in Import Options \(2 files\)\./);
    assert.deepEqual(await page.locator('#taucAlerts .alert.bad details.alert-group li').allTextContents(), ['headerless.csv', PAYLOAD + '.csv']);
    // The window: how each was read, the files not loaded after them.
    await openIO(page, 'tauc');
    const r0 = await rows(page);
    assert.deepEqual(r0.map(r=> [r[0], r[2]]), [['jasco.csv', false], ['cary.csv', false], ['italian.csv', false], ['german.txt', false], ['ev.csv', false], ['headerless.csv', true], [PAYLOAD + '.csv', true]]);
    assert.equal(r0[1][1], 'its line “Y Mode %R” names the reflectance in %, read as %R');
    assert.equal(r0[3][1], 'its header names the reflectance in % (“Reflexion (%)”), read as %R');
    assert.match(r0[4][1], /; its x in eV \(“Energy \(eV\)”\), converted to nm$/);
    assert.deepEqual(await injected(page), [], 'no element made from a name');
    // The quantity set, F(R): every file read so (the %R ones too), the files not loaded loaded, a step each.
    const h0 = await history(page, 'tauc');
    await set(page, 'mod', 'q', 'F');
    st = await moduleState(page, 'tauc', true);
    assert.deepEqual(st.files.map(f=> f.name), ['jasco.csv', 'cary.csv', 'italian.csv', 'german.txt', 'ev.csv', 'headerless.csv', PAYLOAD + '.csv']);
    assert.deepEqual(st.importOpts, { mod: { q: 'F' } });
    assert.deepEqual(st.files[2].FR.slice(0, 2), D.slice(0, 2).map(r=> Rp(r[1])), 'italian.csv\'s %R values read as F(R)');
    assert.deepEqual(st.files[5].FR, D.map(r=> r[1]));
    assert.equal((await history(page, 'tauc')).index, h0.index + 2, 'the options a step, the files loaded another');
    assert.doesNotMatch(await page.locator('#taucAlerts').innerText(), /Not loaded/);
    assert.equal(await page.inputValue(`${IO} [data-part="mod"][data-key="q"]`), 'F', 'the window open, drawn anew');
    // Undone: the files loaded out, then the options.
    await undo(page); await undo(page);
    st = await moduleState(page, 'tauc', true);
    assert.deepEqual([st.files.length, st.importOpts, st.files[2].read], [5, undefined, 'R%']);
    assert.equal(await page.inputValue(`${IO} [data-part="mod"][data-key="q"]`), '', 'the window follows the undo');
    await page.keyboard.press('Escape'); await settle(page);
    // A file's own quantity, from its note in the list: the window opens on it.
    await page.click('#taucFileTableWrap tr.file-row:nth-child(3) td.note-cell .io-note');
    await page.waitForSelector(IO);
    assert.equal(await page.evaluate(()=> document.activeElement.dataset.part), 'italian.csv', 'the focus on its own field');
    await page.selectOption(`${IO} [data-part="italian.csv"][data-key="q"]`, 'F'); await settle(page);
    st = await moduleState(page, 'tauc', true);
    assert.deepEqual(st.importOpts, { per: [{ name: 'italian.csv', q: 'F' }] });
    assert.deepEqual(st.files.map(f=> f.read || 'F'), ['R%', 'R%', 'F', 'R%', 'F'], 'that file alone');
    assert.equal(await page.textContent('#taucFileTableWrap tr.file-row:nth-child(3) td.note-cell'), 'F(R)');
    assert.match(await page.getAttribute('#taucFileTableWrap tr.file-row:nth-child(3) .io-note', 'title'), /^Import Options set its quantity, read as F\(R\); not a standard format\./);
    // Kept with the project: opened again as it was.
    const saved = await page.evaluate(async ()=>{ const u = await import('./utils.js'), db = await import('./db.js'); return db.encode(u.getModuleState('tauc')); });
    await page.keyboard.press('Escape'); await settle(page);
    await page.evaluate(async s=>{ const u = await import('./utils.js'), db = await import('./db.js'); u.restoreModuleState('tauc', db.decode(s)); }, saved);
    await settle(page);
    assert.deepEqual(await moduleState(page, 'tauc', true), st);
    // Its export of a sample read back as it was (v630: its F(R) column named FR_<sample>).
    const z = await download(page, ()=> page.click('.proj-csv'));
    const fr = readZip(z.buf).find(e=> e.name.endsWith('reflectance_FR.csv')).data.toString('utf8').replace(/^\uFEFF/, '');
    const one = fr.split(/\r?\n/).filter(Boolean).map(l=> l.split(';').slice(0, 2).join(';')).join('\n');
    assert.match(one, /^wavelength_nm_jasco;FR_jasco\n/);
    await page.setInputFiles('#taucFiles', [file('back.csv', one)]); await settle(page);
    const back = (await moduleState(page, 'tauc', true)).files.find(f=> f.name === 'back.csv');
    assert.ok(back, 'loaded: ' + await page.locator('#taucAlerts').innerText());
    back.FR.forEach((v, i)=> assert.ok(Math.abs(v - st.files[0].FR[i]) <= 1e-5*Math.max(1, v), `back: F(R) ${v} for ${st.files[0].FR[i]}`));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v633 (the user's request): a file of several samples side by side, a sample each in the list,
   read by Custom's reader (textdata.js readSeries): the Cary's export of two (their names over
   their pairs, the second 100 rows shorter, its cells empty, the parameters after the data),
   DataTreat's own export of two (reflectance_R.csv, ';', its columns named by the samples, the
   second shorter), a header naming F(R) and %R under one wavelength (no names: the file's and its
   place). Each sample a row, labelled, its FILE the file, read as that file of one sample is; one
   line of how a file's samples were read where they were read alike; the file dropped again,
   loaded already; a sample's download the whole file, byte for byte; the Import Options window a
   row for the file, opened on it from a sample's note, its own quantity its samples'; a sample
   removed, the other kept; kept with the project. */
test('DRS: files of several samples side by side, a sample each: its row, its file, its download, its Import Options, its removal, kept (v633)', async ()=>{
  const one = caryCsv(), a = one.buffer.toString('utf8').split('\r\n'), b = caryCsv({ name: 'S2', seed: 5 }).buffer.toString('utf8').split('\r\n');
  const side = a.map((l, i)=> i < 1103 ? l + b[i] : i < 1203 ? l + ',,' : l).join('\r\n');
  const dt = ['wavelength_nm_A;R_percent_A;wavelength_nm_B;R_percent_B', ...D.map(([w, f], i)=> [w, Rp(f), ...(i < 300 ? [w, Rp(f)] : ['', ''])].join(';'))].join('\n') + '\n';
  const files = [file('cary.csv', one.buffer), file('side.csv', side), file('dt.csv', dt), file('both.csv', 'Wavelength (nm),F(R),%R\n' + body((w, f)=> [w, f, Rp(f)]))];
  const near = (xs, ys, tol, what)=>{ assert.equal(xs.length, ys.length, what); xs.forEach((v, i)=> assert.ok(Math.abs(v - ys[i]) <= tol*Math.max(1, Math.abs(ys[i])), `${what}: ${v} for ${ys[i]}`)); };
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', files, 7);
    let st = await moduleState(page, 'tauc', true);
    assert.deepEqual(st.files.map(f=> [f.name, f.label, f.src, f.k]), [['cary.csv', 'S1', undefined, undefined], ['side.csv · 1', 'S1', 'side.csv', 0], ['side.csv · 2', 'S2', 'side.csv', 1],
      ['dt.csv · 1', 'A', 'dt.csv', 0], ['dt.csv · 2', 'B', 'dt.csv', 1], ['both.csv · 1', 'both · 1', 'both.csv', 0], ['both.csv · 2', 'both · 2', 'both.csv', 1]]);
    const by = Object.fromEntries(st.files.map(f=> [f.name, f])), Fs = D.map(r=> r[1]);
    assert.deepEqual([by['side.csv · 1'].wl, by['side.csv · 1'].FR, by['side.csv · 1'].read], [by['cary.csv'].wl, by['cary.csv'].FR, 'R%'], 'as the file of one');
    assert.deepEqual([by['side.csv · 2'].wl.length, by['side.csv · 2'].read, by['dt.csv · 2'].wl.length], [1101, 'R%', 300]);
    near(by['dt.csv · 1'].FR, Fs, 1e-4, 'dt.csv · 1'); near(by['both.csv · 1'].FR, Fs, 0, 'both.csv · 1'); near(by['both.csv · 2'].FR, Fs, 1e-4, 'both.csv · 2');
    assert.deepEqual(await page.$$eval('#taucFileTableWrap td.fname', s=> s.map(e=> e.textContent)), ['cary.csv', 'side.csv', 'side.csv', 'dt.csv', 'dt.csv', 'both.csv', 'both.csv']);
    const said = await page.locator('#taucAlerts').innerText();
    // (side.csv's samples said alike, one line, the file's; both.csv's second said as they are: one group, v643)
    assert.match(said, /How these files were read:\nNot a standard format: its header names the reflectance in % \(“%R”\), read as %R; one of 2 samples side by side \(2 files\)\.\ndt\.csv · 1: not a standard format: its header names the reflectance in % \(“R_percent_A”\), read as %R; one of 2 samples side by side\.\n/);
    assert.deepEqual(await page.locator('#taucAlerts .alert.info details.alert-group li').allTextContents(), ['side.csv', 'both.csv · 2']);
    // The file again: loaded already.
    await page.setInputFiles('#taucFiles', [file('side.csv', side)]); await settle(page);
    assert.match(await page.locator('#taucAlerts').innerText(), /Already loaded, not loaded again:\s*side\.csv\./);
    assert.equal((await moduleState(page, 'tauc')).files.length, 7);
    // A sample's download: its whole file.
    const d = await download(page, ()=> page.locator('#taucFileTableWrap .dl-file[data-i="2"]').click());
    assert.deepEqual([d.name, d.buf.equals(Buffer.from(side))], ['side.csv', true]);
    // The window, from S2's note: on its file's row, a row a file.
    await page.click('#taucFileTableWrap tr.file-row:nth-child(3) td.note-cell .io-note');
    await page.waitForSelector(IO); await settle(page);
    assert.deepEqual(await page.evaluate(()=> [document.activeElement.dataset.part, document.activeElement.dataset.key]), ['side.csv', 'q'], 'the focus on its file\'s own field');
    const r0 = await rows(page);
    assert.deepEqual(r0.map(r=> r[0]), ['cary.csv', 'side.csv', 'dt.csv', 'both.csv']);
    assert.equal(r0[1][1], 'S1, S2: its header names the reflectance in % (“%R”), read as %R; one of 2 samples side by side');
    assert.equal(r0[3][1], 'both · 1: its header names F(R) (“F(R)”), read as F(R); one of 2 samples side by side; both · 2: its header names the reflectance in % (“%R”), read as %R; one of 2 samples side by side');
    // Its own quantity: its samples', the other files as they were.
    await set(page, 'side.csv', 'q', 'F');
    st = await moduleState(page, 'tauc', true);
    assert.deepEqual(st.importOpts, { per: [{ name: 'side.csv', q: 'F' }] });
    assert.deepEqual(st.files.map(f=> f.read || 'F'), ['R%', 'F', 'F', 'R%', 'R%', 'F', 'R%']);
    assert.deepEqual([st.files[1].FR, st.files[1].label], [one.R, 'S1'], 'the %R values read as F(R), its label kept');
    await page.keyboard.press('Escape'); await settle(page);
    // S1 removed: S2 stays, its file with it.
    await page.locator('#taucFileTableWrap .row-del[data-i="1"]').click(); await settle(page);
    st = await moduleState(page, 'tauc', true);
    assert.deepEqual(st.files.map(f=> f.name), ['cary.csv', 'side.csv · 2', 'dt.csv · 1', 'dt.csv · 2', 'both.csv · 1', 'both.csv · 2']);
    await openIO(page, 'tauc');
    assert.equal((await rows(page))[1][1], 'S2: Import Options set its quantity, read as F(R); one of 2 samples side by side');
    await page.keyboard.press('Escape'); await settle(page);
    // Kept with the project: opened again as it was.
    const saved = await page.evaluate(async ()=>{ const u = await import('./utils.js'), db = await import('./db.js'); return db.encode(u.getModuleState('tauc')); });
    await page.evaluate(async s=>{ const u = await import('./utils.js'), db = await import('./db.js'); u.restoreModuleState('tauc', db.decode(s)); }, saved);
    await settle(page);
    assert.deepEqual(await moduleState(page, 'tauc', true), st);
    assert.deepEqual(await injected(page), []);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v634 (the user's request): files whose quantity is an absorbance or a transmittance, refused to
   v633. A %T file (the Cary's standard export in %T: its name, no word) analysed on its absorbance
   A = −log₁₀ T, a %R file beside it: the notes %T and %R; the card's axis and field [A·hν] on the
   %T sample, [F(R)·hν] on the other; the Results' captions and axes naming both (Kubelka-Munk
   Function or Absorbance, R or T (%)), the percent plot the %T as it was; the CSVs' columns
   A_transmission_ and T_percent_. An Abs file read as log₁₀(1/R), said; set in Import Options to
   be a transmission's, its note Abs (T), its F(R) its absorbance; the Urbach card's axis ln[A]. */
test('DRS: an absorbance and a transmittance read, a transmission analysed on its absorbance, said so everywhere (v634)', async ()=>{
  const pct = s => s.replace(/^(\d+(\.\d+)?),(\d+(\.\d+)?),/gm, (l, w, _a, r)=> `${w},${(100*(1 - +r/100)**0.5).toFixed(6)},`);
  const cary = caryCsv({ name: 'film' }).buffer.toString('utf8').replace('Wavelength (nm),%R,', 'Wavelength (nm),%T,').split('\r\n').join('\n');
  const tfile = pct(cary), Ts = tfile.split('\n').filter(l=> /^\d/.test(l)).map(l=> +l.split(',')[1]);
  const abs = 'Wavelength (nm),Abs\n' + body((w, f)=> [w, (1 - Math.log10(Rp(f))).toFixed(6)]);
  const { page, errors, close } = await env.page();
  const labels = sel => page.$$eval(sel + ' .plot-label', s=> s.map(e=> e.textContent));
  try {
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', [file('film.csv', tfile), file('powder.csv', caryCsv({ name: 'powder' }).buffer), file('abs.csv', abs)], 3);
    let st = await moduleState(page, 'tauc', true);
    assert.deepEqual(st.files.map(f=> [f.label, f.read, f.warn]), [['film', 'T%', false], ['powder', 'R%', false], ['abs', 'A', true]]);
    st.files[0].FR.forEach((v, i)=> assert.ok(Math.abs(v + Math.log10(Ts[i]/100)) < 1e-12, `A at ${i}: ${v}`));
    assert.deepEqual(await page.$$eval('#taucFileTableWrap td.note-cell', s=> s.map(e=> e.textContent)), ['%T', '%R', 'Abs']);
    assert.match(await page.locator('#taucAlerts').innerText(), /How these files were read:\s*abs\.csv: not a standard format: its header names an absorbance \(“Abs”\), read as log₁₀\(1\/R\) of a reflectance, R = 10\^−A\./);
    // The card on the %T sample: [A·hν]; on the %R one: [F(R)·hν].
    const card = '#tab-tauc .an-card';
    assert.deepEqual([(await labels(card))[1], await page.textContent(card + ' [id$="NQ"]')], ['[A·hν]0.5 (a. u.)', 'A']);
    await page.click(card + ' .an-next'); await settle(page);
    assert.deepEqual([(await labels(card))[1], await page.textContent(card + ' [id$="NQ"]')], ['[F(R)·hν]0.5 (a. u.)', 'F(R)']);
    // The Results: both named; the percent plot the %T as it was.
    assert.deepEqual(await page.$$eval('#taucResCap0, #taucResCapR, #taucResCapLog', s=> s.map(e=> e.textContent)),
      ['Kubelka-Munk Function or Absorbance', 'Reflectance or Transmittance', 'Kubelka-Munk Function or Absorbance vs Energy, log scale']);
    assert.deepEqual([(await labels('#taucResSvg0'))[1], (await labels('#taucResSvgR'))[1], (await labels('#taucResSvgLog'))[1]], ['F(R) or A (a. u.)', 'R or T (%)', 'F(R) or A (a. u.)']);
    assert.equal((await labels('#taucResList'))[1], '[(F(R) or A)·hν]0.5 (a. u.)');
    // The CSVs: a transmission's columns its own.
    const z = readZip((await download(page, ()=> page.click('.proj-csv'))).buf), csv = n => z.find(e=> e.name.endsWith(n)).data.toString('utf8').replace(/^\uFEFF/, '');
    assert.match(csv('reflectance_FR.csv'), /^wavelength_nm_film;A_transmission_film;wavelength_nm_powder;FR_powder;wavelength_nm_abs;FR_abs\r?\n/);
    const tp = csv('reflectance_R.csv').split(/\r?\n/);
    assert.match(tp[0], /^wavelength_nm_film;T_percent_film;/);
    assert.ok(tp.slice(1, 50).every((l, i)=> Math.abs(+l.split(';')[1] - Ts[i]) < 1e-5), 'T back in %');
    // The Abs set to be a transmission's: its own quantity, its note, its spectrum its absorbance.
    await page.click('#taucFileTableWrap tr.file-row:nth-child(3) td.note-cell .io-note');
    await page.waitForSelector(IO); await settle(page);
    assert.ok((await page.$$eval(`${IO} [data-part="abs.csv"][data-key="q"] option`, o=> o.map(e=> e.textContent))).includes('Abs: absorbance (transmission)'));
    await set(page, 'abs.csv', 'q', 'At');
    await page.keyboard.press('Escape'); await settle(page);
    st = await moduleState(page, 'tauc', true);
    assert.deepEqual([st.files[2].read, st.importOpts], ['At', { per: [{ name: 'abs.csv', q: 'At' }] }]);
    assert.deepEqual(st.files[2].FR.slice(0, 3), D.slice(0, 3).map(([, f])=> +(1 - Math.log10(Rp(f))).toFixed(6)));
    assert.equal(await page.textContent('#taucFileTableWrap tr.file-row:nth-child(3) td.note-cell'), 'Abs (T)');
    // An Urbach card on the %T sample: ln[A].
    await page.click('#taucAddAn'); await page.click('.an-menu [data-kind="urbach"]'); await settle(page);
    await page.click(card + ' .an-prev'); await settle(page);
    const urb = await page.$$eval('#tab-tauc .an-card', cs=> cs.map(c=> [...c.querySelectorAll('.plot-label')].map(e=> e.textContent)[1]));
    assert.deepEqual(urb, ['[A·hν]0.5 (a. u.)', 'ln[A] (a. u.)']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('GC: the dates\' order set, the tables read again; EPR: the frequency typed for a spectrum with none', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'gc');
    // (every day 12 or less: month/day by itself)
    const t = gcCsv({ start: 9, n: 6 }).toString('utf8').replace(/\d+\/\d+\/(\d{4})/g, '3/4/$1');
    await loadFiles(page, 'gc', [file('dates.csv', t)]);
    const months = async ()=> (await moduleState(page, 'gc', true)).files[0].injDates.map(d=> new Date(d).getMonth());
    const m0 = await months();
    assert.ok(m0.every(m=> m === 2), 'March, month/day');
    await openIO(page, 'gc');
    assert.match((await rows(page))[0][1], /^A table: 6 injections, dates read month\/day\.$/);
    await set(page, 'mod', 'date', 'dm');
    assert.ok((await months()).every(m=> m === 3), 'day/month: April');
    assert.match((await rows(page))[0][1], /dates read day\/month\.$/);
    assert.match(await page.locator('#gcAlerts').innerText(), /dates\.csv: dates read as day\/month\./);
    await undo(page);
    assert.deepEqual(await months(), m0);
    await page.keyboard.press('Escape'); await settle(page);

    await openModule(page, 'epr');
    const e = eprPair({ title: 'nofreq' }), dsc = e.dsc.toString('latin1').replace(/^MWFQ.*\r?\n/m, '');
    await loadFiles(page, 'epr', [file('n.DSC', Buffer.from(dsc, 'latin1'), 'application/octet-stream'), file('n.DTA', e.dta, 'application/octet-stream')]);
    let st = await moduleState(page, 'epr', true);
    assert.equal(st.files[0].rescaled, false);
    assert.match(await page.locator('#eprAlerts').innerText(), /n\.DSC: no microwave frequency \(MWFQ\): plotted on the field measured/);
    const b0 = st.files[0].b[0];
    await openIO(page, 'epr');
    assert.match((await rows(page))[0][1], /^No MWFQ in its \.DSC: plotted on the field measured/);
    // A value refused: the field shaken and set back, nothing changed.
    await set(page, 'n', 'ghz', 'abc');
    assert.equal(await page.inputValue(`${IO} [data-part="n"][data-key="ghz"]`), '');
    assert.equal((await moduleState(page, 'epr')).importOpts, undefined);
    await set(page, 'n', 'ghz', '9,0');
    st = await moduleState(page, 'epr', true);
    assert.deepEqual([st.files[0].rescaled, st.files[0].ghz, st.importOpts], [true, 9, { per: [{ name: 'n', ghz: 9 }] }]);
    assert.ok(Math.abs(st.files[0].b[0] - b0*9.5/9) < 1e-9, 'rescaled to 9.5 GHz from 9');
    assert.equal(await page.inputValue(`${IO} [data-part="n"][data-key="ghz"]`), '9', 'the value shown as the app writes it');
    assert.match(await page.locator('#eprAlerts').innerText(), /n\.DSC: no microwave frequency \(MWFQ\): rescaled to 9\.5 GHz from the 9 GHz set in Import Options\./);
    assert.deepEqual(await page.$$eval('#tab-epr .an-card .plot-label', s=> s.map(e=> e.textContent)), ['g', 'Magnetic Field at 9.5 GHz (mT)', 'Intensity (a. u.)'], 'its g axis too');
    // Emptied: none, as before.
    await set(page, 'n', 'ghz', '');
    assert.equal((await moduleState(page, 'epr', true)).files[0].rescaled, false);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('Iodometry: the time\'s unit set; a delimiter under which a file does not read, kept as read before', async ()=>{
  const k = ['s1,,s2,,', 'Time (sec),Abs,Time (sec),Abs,', ...Array.from({ length: 60 }, (_, i)=> `${i},${(0.1 + i*0.001 + (i === 20 ? 0.05 : 0)).toFixed(4)},${i},${(0.2 + i*0.001 + (i === 30 ? 0.05 : 0)).toFixed(4)},`)].join('\r\n') + '\r\n';
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'iodo');
    await loadFiles(page, 'iodo', [file('k.csv', k)], 2);
    assert.equal(await page.textContent('#iodoInj'), '20.00 s');
    await openIO(page, 'iodo');
    assert.equal((await rows(page))[0][1], '2 traces (pairs of columns time, absorbance); the time in sec (“Time (sec)”).');
    await set(page, 'mod', 'time', 'min');
    assert.equal(await page.textContent('#iodoInj'), '1200.00 s', 'its time in minutes');
    assert.deepEqual((await moduleState(page, 'iodo')).files.map(f=> f.fmt && f.fmt.time), ['min', 'min']);
    // ';' set: the file does not read so, its traces kept as read before, said.
    await set(page, 'text', 'sep', ';');
    assert.deepEqual([(await moduleState(page, 'iodo')).files.length, (await rows(page))[0][2]], [2, true]);
    assert.match((await rows(page))[0][1], /^Not read with these options: no columns of time and absorbance found; its traces as read before are kept\.$/);
    assert.equal(await page.textContent('#iodoInj'), '1200.00 s');
    await set(page, 'text', 'sep', '');
    assert.equal((await rows(page))[0][2], false);
    await undo(page); await undo(page); await undo(page);
    assert.equal(await page.textContent('#iodoInj'), '20.00 s');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('Custom: no Data card, its columns in the window; a project of v628 with its roles, names and roles alike opened as it was; the lines skipped', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'fig');
    assert.equal(await page.locator('#figDataCard').count(), 0);
    // As v628 saved it: a file's roles and a name typed, the roles alike, an XY plot of a series.
    const text = 'Time (s),A,errA,B\n1,2,0.1,5\n2,3,0.2,6\n3,4,0.3,7\n';
    const v628 = { files: [{ name: 't.csv', label: 't', color: '#3aa0ff', rawBytes: Buffer.from(text).toString('base64'), roles: ['x', 'y', 'ey', 'y'], names: { 3: 'Typed B' }, colors: { 1: '#123456' } }],
      same: true, cards: [{ id: 1, type: 'xy', name: 'Plot 1', series: [{ file: 't.csv', col: 3, scale: 2, offset: 0 }], norm: 'none', fig: null }] };
    const r = await page.evaluate(async s=>{
      const u = await import('./utils.js'), db = await import('./db.js');
      s.files[0].rawBytes = { __t: 'u8', v: s.files[0].rawBytes };
      try { u.restoreModuleState('fig', db.decode(s)); } catch(e){ return 'threw: ' + e.message; }
      return 'ok';
    }, v628);
    assert.equal(r, 'ok'); await settle(page);
    const st = await moduleState(page, 'fig');
    assert.deepEqual([st.files[0].roles, st.files[0].names, st.files[0].colors, st.same, st.cards[0].series, st.importOpts], [['x', 'y', 'ey', 'y'], { 3: 'Typed B' }, { 1: '#123456' }, true, [{ file: 't.csv', col: 3, scale: 2, offset: 0 }], undefined]);
    assert.deepEqual(await page.$$eval('#figFileTableWrap .file-label', s=> s.map(e=> e.value)), ['A', 'Typed B']);
    // The window: its columns as the Data card showed them.
    await openIO(page, 'fig');
    assert.deepEqual(await page.$$eval(`${IO} #figHead thead select`, s=> s.map(e=> e.value)), ['x', 'y', 'ey', 'y']);
    assert.equal(await page.inputValue(`${IO} #figHead thead input[data-col="3"]`), 'Typed B');
    assert.equal(await page.isChecked(`${IO} #figSame`), true);
    assert.equal((await rows(page))[0][1], '4 columns and 3 rows, split by commas; its header: Time (s), A, errA, B.');
    // A role changed there: a step, undone.
    await page.selectOption(`${IO} #figHead select[data-col="2"]`, 'y'); await settle(page);
    assert.deepEqual((await moduleState(page, 'fig')).files[0].roles, ['x', 'y', 'y', 'y']);
    await undo(page);
    assert.deepEqual(await page.$$eval(`${IO} #figHead thead select`, s=> s.map(e=> e.value)), ['x', 'y', 'ey', 'y']);
    // A line skipped: the header read as the first row's place, the columns the same, the roles kept.
    await set(page, 'text', 'skip', '1');
    assert.equal((await rows(page))[0][1], '4 columns and 3 rows, split by commas; no header.');
    assert.deepEqual((await moduleState(page, 'fig')).files[0].fmt, { text: { enc: '', sep: '', dec: '', skip: 1 } });
    await set(page, 'text', 'skip', '-1');
    assert.equal(await page.inputValue(`${IO} [data-part="text"][data-key="skip"]`), '1', 'a value refused: set back');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('XRPD and SEM: what each file was read as; nothing of its own to set (an XRDML file, v635)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 1));
    await openIO(page, 'xrd');
    assert.equal(await page.locator(`${IO} .io-file [data-key]`).count(), 0, 'nothing of its own to set');
    assert.match((await rows(page))[0][1], /^2θ 10–80° \(5384 points\); intensities in counts, read as counts\.$/);
    await page.keyboard.press('Escape'); await settle(page);
    await openModule(page, 'sem');
    await loadFiles(page, 'sem', [tif('i1.tif', { sign: 'S1', pixelNm: 25, mag: 5000 })]);
    await openIO(page, 'sem');
    assert.match((await rows(page))[0][1], /^256 × 256 px, 25 nm a pixel \(PixelSizeX in its Tescan metadata\), magnification 5000×; its info bar, 10 rows, left out\.$/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

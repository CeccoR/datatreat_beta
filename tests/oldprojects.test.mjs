/* v583, CLAUDE.md's backward compatibility: an old project opens as this version reads it. The
   modules with no saved results (GC's Production Rate, DRS, EPR, SEM's figure), each from a
   project of now made here and reshaped as older versions saved theirs (synthetic: never a
   user's file), signed and imported through Projects › Import: it opens with no error, its old
   fields ignored (settings at the top level, before the cards; old keys and units), the
   defaults in their place, its data read again from its files' bytes where it holds other
   arrays (an older reader's), what the cards show worked out anew from them (the CSVs those of
   the same files loaded now), and a file whose bytes are numbers (to v483) one of no bytes:
   its data the project's, said under the drop zone (ALERTS-REVIEW.md U8), its download none.
   v586: the card made for a project that has none a new card (DRS: its lines suggested, E_g
   worked out; to v585 the default lines), as the cards of the same files loaded now; XRPD (a
   project from before the cards, the standard named among the samples, arrays an older version
   read, an instrument an older reader read; a Scherrer card's widths in points, the steps'
   note, no CIFs): a new project's cards, the arrays and the instrument read from the bytes,
   the default widths, nothing said of the old ones. v588: GC's Integration card (results of no
   engine's id, to v587, and of another engine's, a calibration of v544–v548 with no table):
   every chromatogram integrated again with the windows applied, the calibration none, nothing
   said; an undo, a redo and the page reloaded integrate nothing. v589: a DRS project opened with
   every file left out, its cards waiting for their lines: suggested as a file is taken in. v590:
   Rietveld's results of no engine's id and of another's computed again at their saved
   parameters, one that cannot be gone (below). v591: the GC calibration left out said under the
   drop zone; both old projects' CSVs from the Projects list once their results are worked out
   again; a project of this engine opened in no long task; a worker failing as a result is
   computed again (below). v592: the GC one's from the Projects list hold the chromatogram on
   show's too (chromatogram.csv), as the project bar's. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { start, openModule, loadFiles, settle, moduleState, history, exportProject, projectFile, importProject, openProject, download, readZip, banner, answer, undo, ready, until, saveAs, firstTop, ROOT,
  switchTab, drain, hold, release } from './helpers.mjs';

const TCD = await import(pathToFileURL(path.join(ROOT, 'gc-tcd.js')).href);
// The Rietveld engine's id the app served stamps its results with (rv-1 to v600).
const { ENGINE_ID: RV_ENGINE } = await import(pathToFileURL(path.join(ROOT, 'xrd-rietveld.js')).href);

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

// The project bar's CSVs, by name.
const zipped = d => Object.fromEntries(readZip(d.buf).map(e=> [e.name, e.data.toString('utf8')]));
const csvs = async page => zipped(await download(page, ()=> page.click('.proj-csv')));
/* A saved project's CSVs from the Projects list (by its name's end), and the main thread's
   longest task meanwhile: what an older version saved computed again first, its row's button a
   spinner till then (v591: to v590 read out at once, without them). */
async function listCsvs(page, nameEnd){
  await page.click('#nav button[data-tab="projects"]');
  await page.evaluate(()=>{ window.__long = []; if (!window.__seen){ window.__seen = true; new PerformanceObserver(l=> l.getEntries().forEach(e=> window.__long.push([performance.now(), e.duration]))).observe({ type: 'longtask' }); } });
  const btn = page.locator('#sessListWrap tr.sess-row').filter({ has: page.locator(`input.proj-rename[value$="${nameEnd}"]`) }).first().locator('.pr-csv');
  const d = await download(page, async ()=>{ await btn.click(); assert.ok(await btn.evaluate(b=> b.classList.contains('is-busy')), 'its button a spinner meanwhile'); }, 60000);
  assert.ok(!(await btn.evaluate(b=> b.classList.contains('is-busy'))), 'and no more');
  return { csv: zipped(d), long: await page.evaluate(()=> Math.max(0, ...window.__long.map(([, t])=> t))) };
}
// A file's bytes as an export holds them ({ __t: 'u8', v }), as numbers (a .json of v473–v483).
const numbers = b => [...Buffer.from(b.v, 'base64')];
/* `files` loaded into a new tab of `mod`, its CSVs taken, the project exported, reshaped by
   `old` (its state, in place), signed again, imported as `title` and opened. → { now: the state
   exported, csv: the CSVs of the files loaded now } */
async function reopenOld(page, mod, files, title, old){
  await openModule(page, mod);
  await loadFiles(page, mod, files);
  const csv = await csvs(page), { obj } = await exportProject(page), st = JSON.parse(JSON.stringify(obj.state));
  old(st);
  await importProject(page, projectFile(env, title + '.datatreat', { ...obj, title, state: st }, { sign: true }));
  await openProject(page, mod, title);
  return { now: obj.state, csv };
}
// What the drop zone's alerts say a project opened holds of no bytes (U8): the names said so.
async function heldSaid(page, mod){
  const t = await page.locator(`#${mod}Alerts`).innerText();
  return [...t.matchAll(/^(.*): its bytes are not stored: its data are those the project holds; load it again to take its bytes back\.$/gm)].map(m=> m[1]);
}
// A file's download, its bytes not there: said so, nothing downloaded.
async function noDownload(page, mod, i, name){
  await page.locator(`#${mod}FileTableWrap .dl-file`).nth(i).click();
  await page.waitForSelector('.pwa-confirm.show');
  assert.equal((await banner(page)).text, `“${name}”: its original bytes are not stored in this browser any more: it cannot be downloaded; load it again to take its bytes back.`);
  await answer(page, 'ok');
}

test('GC: a project from before the cards, one interval, the paired modes, the single gas selector, no T; a table read again, one of no bytes', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const { now, csv } = await reopenOld(page, 'gc', env.fx.files.gc, 'GC old', st=>{
      const c = st.cards[0];
      delete st.cards;
      Object.assign(st, { plateauStart: '0.5', plateauEnd: '3', mqMode: 'one', intMode: 'one', gasMode: { a: 'h2' }, ms: c.ms.map(()=> 10) });
      st.files[0].gas.h2 = st.files[0].gas.h2.map(v=> v == null ? v : v*2);
      st.files[1].rawBytes = numbers(st.files[1].rawBytes);
    });
    const s = await moduleState(page, 'gc', true), c = s.cards;
    assert.deepEqual(c.map(k=> [k.type, k.mMode, k.qMode, k.startMode, k.endMode, k.startShared, k.endShared, k.tShared, k.ms]),
      [['rate', 'all', 'all', 'all', 'all', 0, 24, 25, [15, 15]]], 'one card of the defaults: 25 °C, all, every gas');
    assert.deepEqual(c[0].gasSel, { a: ['h2', 'o2'], r: ['h2', 'o2'] });
    assert.deepEqual(c, now.cards, 'a new card, as the files loaded now have (v586)');
    assert.deepEqual(s.files[0].gas, now.files[0].gas, 'read again from its bytes');
    assert.deepEqual([s.files[1].rawBytes, s.files[1].gas], [null, now.files[1].gas]);
    assert.deepEqual(await heldSaid(page, 'gc'), ['beta.csv']);
    assert.deepEqual(await csvs(page), csv, 'the rates of those files loaded now');
    await noDownload(page, 'gc', 1, 'beta.csv');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('DRS: a project from before the cards, its fields by their ids, its lines at the top, widths in eV, energies held; a spectrum read again, one of no bytes', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const { now, csv } = await reopenOld(page, 'tauc', env.fx.files.tauc, 'DRS old', st=>{
      const t = st.analyses[0].states.tauc;
      delete st.analyses;
      Object.assign(st, { mode: 'per', shared: { a: 2, w: 0.03, W: 0.25 }, vlines: t.sharedVlines, params: { taucA: '2', taucN: '4' }, urbachOn: true, urbach: { shared: { W: 0.2 } } });
      st.files[0].FR = st.files[0].FR.map(v=> v*2);
      st.files[0].hv = [1, 2];
      st.files[1].rawBytes = numbers(st.files[1].rawBytes);
    });
    const s = await moduleState(page, 'tauc', true), a = s.analyses;
    assert.deepEqual(a.map(k=> [k.type, k.states.tauc.mode, k.states.tauc.shared]), [['tauc', 'shared', { a: 0.5, N: 1, N2: 20, M: 25, M2: 100 }]], 'one Tauc card of the defaults');
    // (v586: a new card, its lines suggested as on the files loaded now, its E_g theirs; to v585
    // the default lines, E_g none where they fell outside the edge)
    assert.deepEqual([a, a[0].states.tauc.suggested], [now.analyses, true], 'a new card');
    assert.deepEqual(await csvs(page), csv, 'the CSVs of those files loaded now');
    assert.deepEqual([s.files[0].FR, 'hv' in s.files[0]], [now.files[0].FR, false], 'read again from its bytes');
    assert.deepEqual([s.files[1].rawBytes, s.files[1].FR], [null, now.files[1].FR]);
    assert.deepEqual(await heldSaid(page, 'tauc'), ['drs2.csv']);
    const eg = Object.entries(await csvs(page)).find(([k])=> k.endsWith(' - Eg.csv'))[1].trim().split('\n');
    assert.deepEqual(eg.slice(1).map(r=> r.split(';')[0]), ['drs1', 'drs2'], 'E_g worked out for each');
    await noDownload(page, 'tauc', 1, 'drs2.csv');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('EPR: a project from before the cards, its smoothing in points; a spectrum read again, a pair of no bytes', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const { now, csv } = await reopenOld(page, 'epr', env.fx.files.epr, 'EPR old', st=>{
      delete st.cards;
      Object.assign(st, { smooth: '4', norm: 'local' });
      st.files[0].a = st.files[0].a.map(v=> v + 1);
      st.files[1].rawFiles = st.files[1].rawFiles.map(f=> ({ ...f, bytes: numbers(f.bytes) }));
    });
    const s = await moduleState(page, 'epr', true);
    assert.deepEqual(s.cards.map(k=> [k.type, k.norm, k.smoothW, 'smooth' in k]), [['spectra', 'global', 0.2, false]], 'one card of the defaults');
    assert.deepEqual(s.cards, now.cards, 'a new card, as the files loaded now have (v586)');
    assert.deepEqual(s.files[0].a, now.files[0].a, 'read again from its bytes');
    assert.deepEqual([s.files[1].rawFiles.map(f=> f.bytes), s.files[1].a], [[null, null], now.files[1].a]);
    assert.deepEqual(await heldSaid(page, 'epr'), ['e2.DTA + e2.DSC']);
    assert.deepEqual(await csvs(page), csv, 'the spectra of those files loaded now');
    await noDownload(page, 'epr', 1, 'e2.DTA');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('SEM: a figure of v439–v449 (positions as corners and sides, the middle row as m, a height from the layout) and one for every group: the composer opens on the defaults', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await reopenOld(page, 'sem', env.fx.files.sem, 'SEM old', st=>{
      st.figures = Object.fromEntries(st.groups.map(g=> [g.id, { wmm: 120, align: 'mc', hAuto: false, hmm: 50, label: { pos: 'tl' }, letter: { on: true, pos: 'below' }, bar: { pos: 'left' } }]));
      st.figure = { wmm: 99 };
    });
    await page.waitForFunction(()=> document.querySelectorAll('#semThumbs .sem-thumb').length === 3);
    await page.locator('#semGroups .sem-group-fig:not([disabled])').first().click();
    await page.waitForSelector('.fig-backdrop .fig-svg image');
    await settle(page);
    // (the names placed by row, the letters and the bars inside, as a new figure's)
    const pos = await page.$$eval('.fig-backdrop select[data-p$=".pos"]', ss=> ss.map(s=> [s.dataset.p, s.value]));
    assert.deepEqual(pos, [['label.pos', 'auto'], ['letter.pos', 'in'], ['bar.pos', 'in']], 'the old positions none: the defaults');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=> !document.querySelector('.fig-backdrop'));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v587: an Urbach card as versions to v568 saved it: its lines common (sharedVlines), none of
   its samples' own, no flag. Its common lines no parameter any more: the card's state a new
   card's, its lines suggested on its reference's regions as those of a card added now (to v586
   its common lines counted as placed: the default lines, kept with them). */
test('DRS: an Urbach card of common lines (to v568): its lines suggested as a card added now has them (v587)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await reopenOld(page, 'tauc', env.fx.files.tauc, 'Urbach old', st=>{
      const t = st.analyses[0];
      st.analyses.push({ ...t, id: 2, type: 'urbach', ref: 1, refAuto: true, states: { urbach: { mode: 'shared', shared: {}, sharedVlines: { v1: 2.5, v2: 2.7 }, per: t.states.tauc.per.map(()=> ({})) } } });
    });
    await page.click('#taucAddAn'); await page.click('.an-menu:not([hidden]) [data-kind="urbach"]'); await settle(page);
    const a = (await moduleState(page, 'tauc')).analyses, old = a[1].states.urbach, added = a[2].states.urbach;
    assert.deepEqual([a.map(k=> [k.type, k.ref]), old.sharedVlines, old.suggested], [[['tauc', null], ['urbach', 1], ['urbach', 1]], {}, true]);
    assert.deepEqual(old.per.map(q=> q.vlines), added.per.map(q=> q.vlines), 'its lines a new card\'s');
    assert.ok(old.per.every(q=> q.vlines && Number.isFinite(q.vlines.v1)));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v589: a DRS project opened with every file left out, its cards waiting for their lines: the
   Tauc card's state a new card's (no lines, no flag: the one made for a project with none, or an
   older version's), an Urbach card's as v587 saved a card added with no file there (no lines, its
   flag false). Hidden while no file is in; a file taken back in, their lines suggested as those
   of the cards added now (to v588 the default lines: their suggestion only as the project
   opened, with no file to suggest from). */
test('DRS: a project opened with every file left out, its cards waiting for their lines: suggested as a file is taken in, as cards added now (v589)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await reopenOld(page, 'tauc', env.fx.files.tauc, 'DRS left out', st=>{
      st.files.forEach(f=>{ f.included = false; f.held = {}; });
      const t = st.analyses[0];
      t.states = { tauc: { mode: 'shared', shared: {}, sharedVlines: {}, per: [] } };
      st.analyses.push({ ...t, id: 2, type: 'urbach', ref: 1, refAuto: true, states: { urbach: { mode: 'shared', shared: {}, per: [], suggested: false } } });
    });
    assert.equal(await page.locator('#taucAnalyses').isVisible(), false, 'no file in: the cards hidden');
    await page.locator('#taucFileTableWrap .incl-all').click(); await settle(page);
    // Cards added now, on the same files: a Tauc card (3), an Urbach card read against it (4).
    for (const k of ['tauc', 'urbach']){ await page.click('#taucAddAn'); await page.click(`.an-menu:not([hidden]) [data-kind="${k}"]`); await settle(page); }
    const a = (await moduleState(page, 'tauc')).analyses, st = (i, k)=> a[i].states[k];
    assert.deepEqual(a.map(x=> [x.id, x.type, x.ref]), [[1, 'tauc', null], [2, 'urbach', 1], [3, 'tauc', null], [4, 'urbach', 3]]);
    assert.ok(Number.isFinite(st(2, 'tauc').sharedVlines.v1) && st(3, 'urbach').per.every(q=> q.vlines && Number.isFinite(q.vlines.v1)), 'the cards added: lines');
    assert.deepEqual([st(0, 'tauc').suggested, st(0, 'tauc').sharedVlines], [true, st(2, 'tauc').sharedVlines], 'the Tauc card: a card added\'s lines');
    assert.deepEqual([st(1, 'urbach').suggested, st(1, 'urbach').per.map(q=> q.vlines)], [true, st(3, 'urbach').per.map(q=> q.vlines)], 'the Urbach card: a card added\'s lines');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v586: an XRPD project from before the cards (to v459: one Analysis's settings at the top
   level, the standard a sample named in standardName, a Rietveld at `rv`), a pattern whose
   intensities the project holds with their minimum subtracted (to v262), one whose instrument
   an older reader read (other values, no measurement's index). */
test('XRPD: a project from before the cards, arrays and an instrument an older version read: a new project\'s cards, the bytes\' arrays and instrument, nothing said (v586)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const { now, csv } = await reopenOld(page, 'xrd', env.fx.files.xrd, 'XRPD old', st=>{
      const sc = st.cards[0].states.scherrer;
      delete st.cards; delete st.stdPeaks; delete st.stdRv;
      Object.assign(st, { standardName: st.files[1].name, stdParams: { smoothW: 0 }, perParams: sc.perParams.map(q=> ({ ...q, pkHeight: 9 })), manualPeaks: [[30], [], []],
        removedPeaks: [[], [], []], shared: { ...sc.shared, smoothW: 0.5 }, paramMode: sc.paramMode, rv: { results: {}, fit: { maxIter: 3 } }, curIdx: 2 });
      const y = st.files[0].y, lo = Math.min(...y);
      st.files[0].y = y.map(v=> v - lo);
      st.files[2].instr = { lam1: 1.6, lam2: 1.61, ratio: 0.4, radius: 200, monochromator: false, monochromators: [], warnings: [] };
    });
    const s = await moduleState(page, 'xrd', true);
    // (v587: a sample's own settings in a Scherrer card made with the files there the shared
    // values, as in the first card of a tab, there before them: the same state; to v586 {blOn: true})
    assert.deepEqual(s.cards, now.cards, 'a new project\'s cards, its settings ignored');
    assert.deepEqual([s.std, s.files.map(f=> f.name)], [null, now.files.map(f=> f.name)], 'the standard named a sample');
    assert.deepEqual(s.files[0].y, now.files[0].y, 'read again from its bytes');
    assert.equal(await page.locator('#xrdAlerts .alert').count(), 0, 'nothing said');
    assert.deepEqual(await csvs(page), csv, 'the CSVs of those files loaded now');
    // s02 on show: its instrument read from its file's bytes, not the one the project held
    await page.waitForFunction(()=> /\S/.test(document.querySelector('#xrdR2Instr').textContent));
    assert.match(await page.textContent('#xrdR2Instr'), /Kα₁ 1\.540598 Å/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v586: a Scherrer card's settings as older versions saved them: the widths in points (N, blWin,
   to v510), the note of patterns at different steps and the points held for files left out
   (v511-v585), and no samples' CIFs, its peaks matched across its samples (to v574). */
test('XRPD: a Scherrer card\'s widths in points, the steps\' note, no CIFs: the default widths, no CIF, nothing said (v586)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const { now, csv } = await reopenOld(page, 'xrd', env.fx.files.xrd, 'Scherrer old', st=>{
      const sc = st.cards[0].states.scherrer, pts = ({ smoothPts: _s, snipPts: _w, ...q })=> ({ ...q, N: 10, blWin: 150 });
      delete sc.cif; delete sc.cifTexts;
      Object.assign(sc, { shared: pts(sc.shared), perParams: sc.perParams.map(pts), stepNote: ['N', 'blWin'], heldPts: { N: 9, blWin: 120, blOn: false }, oldGroups: true, sizeBy: 'peak' });
    });
    const sc = (await moduleState(page, 'xrd')).cards[0].states.scherrer, was = now.cards[0].states.scherrer;
    assert.deepEqual([sc.shared, sc.perParams, sc.paramMode, sc.cif], [was.shared, was.perParams.map(({ smoothPts: _s, snipPts: _w, ...q })=> q), was.paramMode, [null, null, null]]);
    assert.ok(['stepNote', 'heldPts', 'oldGroups', 'N', 'blWin'].every(k=> !(k in sc) && !(k in sc.shared)), 'the old fields none');
    assert.deepEqual([await page.locator('#xrdA1StepNote').count(), await page.innerHTML('#xrdA1CifNote')], [0, ''], 'nothing said in the card');
    assert.deepEqual(await csvs(page), csv, 'the CSVs of those files loaded now');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v608: a Scherrer card's widths in °2θ, as v511–v607 saved them (smoothW, snipW, the SNIP's its
   half-width), shared and each sample's under one: settings of another meaning, not read (a width
   in °2θ is no number of points): the default widths, 20 and 400 points, its other settings kept,
   nothing said; the state saved holds none of them. */
test('XRPD: a Scherrer card\'s widths in °2θ (v511–v607): not read, the default points, nothing said (v608)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const { now, csv } = await reopenOld(page, 'xrd', env.fx.files.xrd, 'Scherrer degrees', st=>{
      const sc = st.cards[0].states.scherrer, deg = (w, s)=> ({ smoothPts: _s, snipPts: _w, ...q })=> ({ ...q, smoothW: w, snipW: s });
      Object.assign(sc, { shared: deg(0.5, 1.5)(sc.shared), perParams: sc.perParams.map(deg(0.05, 0.4)), paramMode: { ...sc.paramMode, N: 'per', blWin: 'per' } });
    });
    const sc = (await moduleState(page, 'xrd')).cards[0].states.scherrer, was = now.cards[0].states.scherrer;
    assert.deepEqual([sc.shared.smoothPts, sc.shared.snipPts, sc.paramMode.N, sc.paramMode.blWin], [20, 400, 'per', 'per']);
    assert.deepEqual(sc.perParams, was.perParams.map(({ smoothPts: _s, snipPts: _w, ...q })=> q), 'each sample\'s: the shared points');
    assert.ok([sc.shared, ...sc.perParams].every(q=> !('smoothW' in q) && !('snipW' in q)), 'the old fields none');
    assert.deepEqual([await page.inputValue('#xrdA1Smooth'), await page.inputValue('#xrdA1BlWin')], ['20', '400']);
    assert.equal(await page.locator('#xrdAlerts .alert').count(), 0, 'nothing said');
    assert.deepEqual(await csvs(page), csv, 'the CSVs of those files loaded now');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v649: a Scherrer card whose baseline's box was unticked (v463–v648: the pattern read from zero),
   shared and a sample's own under one: a setting that no longer exists, not read; the baseline
   taken off as in a project of now, its CSVs those of the files loaded now (the curve less Kα₂
   among them), nothing said; the state saved holds no box. */
test('XRPD: a Scherrer card with its baseline\'s box unticked (v463–v648): not read, the baseline taken off, nothing said (v649)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const { now, csv } = await reopenOld(page, 'xrd', env.fx.files.xrd, 'Scherrer no baseline', st=>{
      const sc = st.cards[0].states.scherrer;
      Object.assign(sc, { shared: { ...sc.shared, blOn: false }, perParams: sc.perParams.map(q=> ({ ...q, blOn: false })), paramMode: { ...sc.paramMode, blWin: 'per' } });
    });
    const sc = (await moduleState(page, 'xrd')).cards[0].states.scherrer, was = now.cards[0].states.scherrer;
    assert.deepEqual([sc.shared, sc.perParams, sc.paramMode.blWin], [was.shared, was.perParams, 'per']);
    assert.ok([sc.shared, ...sc.perParams].every(q=> !('blOn' in q)), 'no box in the state');
    assert.equal(await page.locator('#xrdA1BlOn').count(), 0);
    assert.equal(await page.locator('#xrdAlerts .alert').count(), 0, 'nothing said');
    const c = await csvs(page);
    assert.deepEqual(c, csv, 'the CSVs of those files loaded now');
    assert.ok(Object.values(c).some(t=> JSON.stringify(t).includes('Ka1_Rachinger_')), 'the curve less Kα₂ among them');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- GC's raw chromatograms (synthetic, as gctcd-ui.test.mjs draws them): the engine's own peak
   model at known areas, a seeded noise, on 250–340 s; the GC table of the same injections, one
   every 20 min; the standards' table (UTF-16, its Analysis column) ---- */
const TT = Array.from({ length: 451 }, (_, i)=> (1250 + i)/5);
const gcRuns = (k0, n)=> Array.from({ length: n }, (_, k)=> [0.05 + 0.01*(k + k0), 0.03 + 0.002*(k + k0)]);
function tcdFile(name, rows){
  const shape = (A, mu)=> ({ A, mu, sigma: 0.4, W: 1.6, u: 0.5, q0: 0.4, tau1: 0.5, tau2: 3.5, w2: 0.07 });
  let s = 7919*name.length;
  const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; }, z = ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const ys = rows.map(([h, o])=>{ const P = [TCD.peakShape(TT, shape(h*40000, 287.0)), TCD.peakShape(TT, shape(o*12000, 302.0)), TCD.peakShape(TT, shape(300, 310.1))]; return TT.map((t, i)=> -5000 + 0.8*(t - 297) + TCD.step(t, -12, 305.6, 0.8) + P[0][i] + P[1][i] + P[2][i] + z()); });
  const n = v => String(+v.toFixed(5)).replace('.', ',');
  return { name, mimeType: 'text/csv', buffer: Buffer.from(TT.map((t, i)=> [n(t), ...ys.map(y=> n(y[i]))].join(';') + ';').join('\r\n') + '\r\n') };
}
const gcTable = (name, rows)=> ({ name, mimeType: 'text/csv', buffer: Buffer.from('Injection Date,H2 (A) [%Mol],O2 (A) [%Mol]\n'
  + rows.map(([h, o], k)=>{ const m = 600 + 20*k; return `11/13/2026 ${Math.floor(m/60)}:${String(m % 60).padStart(2, '0')}:00,${h},${o}\n`; }).join('')) });
const STD = [[0.05, 0], [0.1, 0], [0.2, 0], [0, 0.02], [0, 0.05], [0, 0.1]];
const stdTable = name => ({ name, mimeType: 'text/csv', buffer: Buffer.from('﻿' + ['"Analysis";"Injection date";"H2 (B) [%Mol]";"O2 (B) [%Mol]";',
  ...STD.map((_, k)=> `"cal_${k + 1}";10/29/2026 10:${String(10 + 5*k).padStart(2, '0')}:36 AM;0.00000;0.00000;`)].join('\r\n') + '\r\n', 'utf16le') });
const fitted = page => page.evaluate(async ()=> (await import('./utils.js')).kept.made['gc-tcd'] || 0);
const winTo = async (card, v)=>{ const f = card.locator('.gci-method input[data-k="w0:to"]'); await f.fill(String(v)); await f.press('Enter'); };
const stateOf = card => card.locator('.gci-status').getAttribute('data-state');

/* v588: an Integration card's project as older versions saved it, made here from one of now: its
   results (areas made double, so that any taken would show) under keys of no engine's id (as to
   v587) and of another engine's, its windows applied (to 328 s) and others edited (330 s), its
   calibration of v544–v548 (raw chromatograms alone, levels typed). It opens with every
   chromatogram of its files integrated again, once, with the windows applied (its CSVs those of
   the same files integrated now, before the standards), the windows edited still pending, the
   calibration none (its window the drop zone alone), nothing said; its results this engine's
   from then on: an undo, a redo and the page reloaded integrate nothing. Fails on v586. */
test('GC Integration: results of no engine\'s id and of another\'s integrated again with the windows applied, a calibration of no table waiting for it (v618; v591–v617 none, said); the Projects list\'s CSVs after them, the chromatogram on show\'s among them; then nothing integrated (v588, v591, v592)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await loadFiles(page, 'gc', [gcTable('a.csv', gcRuns(0, 4)), tcdFile('a_TCD.csv', gcRuns(0, 4)), gcTable('bb.csv', gcRuns(4, 4)), tcdFile('bb_TCD.csv', gcRuns(4, 4))], 2);
    const card = page.locator('#tab-gc .an-card').nth(0), m = page.locator('.gci-cal-modal');
    await until(async ()=> await stateOf(card) === 'done', { timeout: 60000, what: 'the files integrated' });
    await winTo(card, 328); await settle(page);
    await page.waitForTimeout(650); await card.locator('.gci-integ').click();
    await until(async ()=> await stateOf(card) === 'done', { timeout: 60000, what: 'Integrate' });
    await settle(page);
    const csv = await csvs(page);
    await card.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' });
    await m.locator('.gci-cal-in').setInputFiles([stdTable('std.csv'), tcdFile('std_TCD.csv', STD)]);
    await page.waitForFunction(()=> /^6 chromatograms integrated\.$/.test(document.querySelector('.gci-cal-modal .gci-cal-status').textContent), null, { timeout: 60000 });
    for (const j of [0, 1, 2]){ const f = m.locator(`input[data-j="${j}"][data-g="h2"]`); await f.fill(String(STD[j][0])); await f.press('Enter'); await settle(page); }
    await m.locator('.xrd-std-x').click(); await settle(page);
    assert.notDeepEqual(await csvs(page), csv, 'the standards\' line taken');
    await winTo(card, 330); await settle(page);
    const n0 = await fitted(page), { obj } = await exportProject(page), st = obj.state, stamp = `|${TCD.ENGINE_ID}|`, keys = Object.keys(st.integ);
    // (v624: the calibration's file under its standards' key)
    assert.ok(keys.length === 3 && keys.every(k=> k.includes(stamp + '[["H2O2",268,328],') || k.includes(stamp + '["standards",["H2O2",268,328],')), keys.join(' '));
    const twice = rs => rs.map(r=> r && { ...r, gases: Object.fromEntries(Object.entries(r.gases).map(([g, x])=> [g, { ...x, area: 2*x.area }])) });
    st.integ = Object.fromEntries(keys.map((k, i)=> [k.replace(stamp, i ? '|tcd-0|' : '|'), twice(st.integ[k])]));
    const c0 = st.cards.find(c=> c.type === 'integ');
    c0.cal.files = c0.cal.files.map(({ table: _t, ...f })=> f);
    assert.ok(c0.cal.files[0].levels.some(l=> l.h2 === 0.1), 'its levels typed');
    await importProject(page, projectFile(env, 'GC integ old.datatreat', { ...obj, title: 'GC integ old', state: st }, { sign: true }));
    // (its CSVs from the Projects list: its chromatograms integrated again first, v591)
    const listed = await listCsvs(page, 'GC integ old');
    console.log(`v591 GC: the longest task of the Projects list's CSVs ${listed.long.toFixed(0)} ms`);
    // (the chromatogram on show's too, the first file's first, as the project opened shows it:
    // v592, to v591 none)
    assert.deepEqual([listed.csv, await fitted(page) - n0], [csv, 8], 'the Projects list\'s CSVs those of the files integrated now');
    assert.ok(listed.long < 100, `a long task of ${listed.long} ms`);
    await openProject(page, 'gc', 'GC integ old');
    const card2 = page.locator('#tab-gc .an-card').nth(0);
    await until(async ()=> (await fitted(page)) >= n0 + 16, { timeout: 60000, what: 'its chromatograms integrated' });
    await page.waitForTimeout(1000); await settle(page);
    assert.equal(await fitted(page), n0 + 16, 'each chromatogram of its files once, no standard (as the list\'s CSVs did)');
    const s = await moduleState(page, 'gc'), integ = s.cards.find(c=> c.type === 'integ');
    assert.ok(Object.keys(s.integ).length === 2 && Object.keys(s.integ).every(k=> k.includes(stamp + '[["H2O2",268,328],')), 'this engine\'s, the windows applied: ' + Object.keys(s.integ).join(' '));
    assert.deepEqual([integ.method.windows[0].to, integ.edit.windows[0].to, integ.cal.files.map(f=> [f.name, 'table' in f, f.levels.length]), await stateOf(card2)], [328, 330, [['std_TCD.csv', false, 6]], 'pending'],
      'the windows edited pending still; the calibration\'s raw chromatograms waiting for their table, their levels kept (v618: to v617 left out)');
    assert.deepEqual(await csvs(page), csv, 'the CSVs of those files integrated now');
    // (nothing left out to say under the drop zone: v618; v591–v617 the calibration left out said)
    assert.deepEqual(await page.$$eval('#gcAlerts .alert', els=> els.length), 0, 'nothing left out');
    await card2.locator('.gci-cal').click(); await m.waitFor({ state: 'visible' }); await settle(page);
    assert.deepEqual(await m.evaluate(M=> [M.classList.contains('gci-cal-none'), M.querySelectorAll('.gci-cal-levels tbody tr, .alert').length,
      [...M.querySelectorAll('.gci-cal-files tr.file-row')].map(tr=> [tr.querySelector('.fname-text').textContent, !!tr.querySelector('.fpart.is-warn')])]), [true, 0, [['std_TCD.csv', true]]], 'no standard; the file listed, waiting');
    await m.locator('.xrd-std-x').click(); await settle(page);
    // an undo and a redo (the overview's gas, a step), then the project saved and the page
    // reloaded: nothing integrated
    await card2.locator('.gci-ov-chip[data-g="o2"]').click(); await settle(page);
    await undo(page); await undo(page, true); await page.waitForTimeout(500);
    assert.equal(await fitted(page), n0 + 16, 'undo and redo: nothing');
    await saveAs(page, 'GC integ old');
    await page.reload(); await ready(page);
    await page.waitForSelector('#tab-gc.active'); await page.waitForTimeout(1000); await settle(page);
    assert.deepEqual([await fitted(page), Object.keys((await moduleState(page, 'gc')).integ)], [0, Object.keys(s.integ)], 'reloaded: nothing');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v599: results of an older version worked out again as a tab wakes (GC's integrations, as above) are
   no change of the user's: written, they keep the record's revision (tabs.js settling, utils.js
   derived). Two windows hold the project's tab, read on one revision: the first works its results
   out as it shows it, then a label changed there, its write held behind a file's hash; the second
   shows it, works the same out and writes it; the first's write let go: made on the revision both
   read, no conflict. Fails on v598 (the second's write, later in time, won: the first in conflict). */
test('GC Integration: results worked out again as a tab wakes write no revision of their own: a change made meanwhile in another window, on the revision both read, saved with no conflict (v599)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  const card = p => p.locator('#tab-gc .an-card').nth(0), label = p => p.locator('#gcFileTableWrap .file-label').first();
  const done = p => until(async ()=> await stateOf(card(p)) === 'done', { timeout: 60000, what: 'integrated' });
  try {
    await openModule(A, 'gc');
    await loadFiles(A, 'gc', [gcTable('a.csv', gcRuns(0, 4)), tcdFile('a_TCD.csv', gcRuns(0, 4))], 1);
    await done(A);
    const { obj } = await exportProject(A), st = obj.state, stamp = `|${TCD.ENGINE_ID}|`;
    st.integ = Object.fromEntries(Object.entries(st.integ).map(([k, v])=> [k.replace(stamp, '|'), v]));
    await importProject(A, projectFile(env, 'GC woken.datatreat', { ...obj, title: 'GC woken', state: st }, { sign: true }));
    // (opened in the background: its tab asleep, its record of its results as an older version saved them)
    await A.click('#nav button[data-tab="projects"]');
    await A.locator('#sessListWrap tr.sess-row').filter({ has: A.locator('input.proj-rename[value="GC woken"]') }).locator('td').nth(3).click();
    await A.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 2);
    await drain(A);
    const B = await ctx.newPage(), errs2 = [];
    B.on('pageerror', e=> errs2.push(e.message));
    await B.goto(env.base + '/index.html'); await ready(B); await settle(B);
    // A shows it (worked out again), then changes a label, its write held behind a file's hash in another tab
    await switchTab(A, 1); await done(A); await drain(A);
    await openModule(A, 'xrd'); await hold(A); await loadFiles(A, 'xrd', [env.fx.files.xrd[0]]);
    await switchTab(A, 1); await label(A).fill('A1'); await label(A).press('Enter'); await settle(A);
    await A.evaluate(async ()=>{ const T = await import('./tabs.js'); T.persistTab(T.activeTab()); });
    // B shows it: worked out again, written
    await switchTab(B, 1); await done(B); await B.waitForTimeout(500); await drain(B);
    await release(A); await drain(A);
    assert.equal(await A.locator('#tabBar .ptab-conflict').count(), 0, 'no conflict');
    const recs = await A.evaluate(()=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{ const r = q.result.transaction('tabs').objectStore('tabs').getAll(); r.onsuccess = ()=>{ q.result.close(); res(r.result); }; }; }));
    assert.ok(JSON.stringify(recs.find(r=> r.title === 'GC woken').state).includes('"A1"'), 'A\'s change saved');
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

/* v590: Rietveld. A project's results of no engine's id (to v589: one with an older version's
   statistics and words-alone warnings) and of another engine's, each computed again by this
   engine at its saved parameters as the project opens, in the pool's workers, shown as each
   comes (the others said to be being recomputed meanwhile), with the grey line that says so; one
   that cannot be (a parameter v420's ellipsoid refined, which this engine's model has not) gone,
   its pattern not refined. Their parameters those the refinement gave; their statistics within
   10⁻⁴ and esds within 2 % of its (the axial divergence's quadrature counted at the values, where
   the run held the counts of its last refinement's start: the curve drawn is the same); no step
   of the history; an undo, a redo, the page reloaded and a project of this engine compute
   nothing; the results' boxes' top on the plot's frame. The main thread's long tasks meanwhile
   measured (none over 100 ms as the results come). v591: the old project's CSVs from the
   Projects list, its results computed again first, those of the project bar then, in no long
   task; the project of this engine put back in no long task, its cards drawn one a task after
   the restore and its refined patterns in the Results one a task (to v590 110–200 ms). */
const RV = '#xrdR2';
// The workers' messages counted by kind, the answers to 'evaluate' held while __hold (delivered by
// __next(), the earliest posted first), the main thread's long tasks kept: on every load.
const WATCH = ()=>{
  const W = window.Worker; window.__posts = { evaluate: 0, refine: 0 }; window.__kind = new Map(); window.__held = []; window.__hold = false; window.__long = [];
  try { new PerformanceObserver(l=> l.getEntries().forEach(e=> window.__long.push([performance.now(), e.duration]))).observe({ type: 'longtask', buffered: false }); } catch(e){ /* none */ }
  window.Worker = class extends W {
    postMessage(m, ...a){ const k = m && m.type === 'evaluate' ? 'evaluate' : 'refine'; window.__posts[k]++; window.__kind.set(m && m.id, k); return super.postMessage(m, ...a); }
    addEventListener(t, fn, o){
      if (t !== 'message') return super.addEventListener(t, fn, o);
      const g = e=>{ const d = e.data; if (window.__hold && d && d.type !== 'progress' && window.__kind.get(d.id) === 'evaluate'){ window.__held.push([d.id, ()=> fn(e)]); return; } fn(e); };
      (this.__m || (this.__m = new Map())).set(fn, g); return super.addEventListener(t, g, o);
    }
    removeEventListener(t, fn, o){ return super.removeEventListener(t, (t === 'message' && this.__m && this.__m.get(fn)) || fn, o); }
  };
  window.__next = ()=>{ window.__held.sort((a, b)=> a[0] - b[0]); const h = window.__held.shift(); if (h) h[1](); return !!h; };
};
const rvResults = async page => ((await moduleState(page, 'xrd')).cards.find(c=> c.id === 2) || {}).states.rietveld.results;
const posts = page => page.evaluate(()=> ({ ...window.__posts }));
const rvTop = async page =>{
  const t = await firstTop(page, '#tab-xrd .an-card:nth-child(2)', { frame: 'svg.plot', block: '.pside-col > .rv-boxes' });
  assert.ok(Math.abs(t.top - t.frame) <= 1, `the boxes' top ${t.top}, the plot frame's ${t.frame}`);
};
const toPattern = async (page, k)=>{ for (let i = 0; i < 3 && (await moduleState(page, 'xrd')).curIdx !== k; i++) await page.locator(RV + 'Next').click(); await settle(page); };
const GREY = 'Recomputed at its saved parameters by the current engine: refine again to see the run\'s stages and checks.';
// The largest relative difference of b's numbers from a's, by name (a name missing: Infinity).
const relOff = (a, b)=> Math.max(0, ...Object.keys(a).filter(k=> Number.isFinite(a[k])).map(k=> Math.abs(b[k] - a[k])/Math.max(Math.abs(a[k]), 1e-300)));

// The fixtures' three patterns refined from the CIF in a new tab: their results, the project
// exported (kept for the tests after the first: REFINED).
let REFINED = null;
async function refined(page){
  if (REFINED) return REFINED;
  await openModule(page, 'xrd');
  await loadFiles(page, 'xrd', env.fx.files.xrd);
  await page.setInputFiles(RV + 'CifInput', env.fx.cif);
  await page.waitForSelector(RV + 'PhaseList input[data-on]');
  await page.waitForTimeout(700);
  await page.click(RV + 'RefineAll');
  await page.waitForSelector('.confirm-modal');
  await page.click('.confirm-modal .btn:not(.primary)');
  await page.waitForFunction(p=> document.querySelector(p + 'Refine').textContent === 'Cancel', RV);
  await page.waitForFunction(p=> document.querySelector(p + 'Refine').textContent === 'Refine', RV, { timeout: 180000 });
  await settle(page);
  const fresh = await rvResults(page), { obj } = await exportProject(page);
  return (REFINED = { fresh, obj });
}

test('XRPD Rietveld: results of no engine\'s id and of another\'s computed again at their parameters as the project opens, shown as each comes; one that cannot be gone; then nothing computed; the Projects list\'s CSVs after them; a project of this engine opened in no long task (v590, v591)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await page.addInitScript(WATCH);
    await page.evaluate(WATCH);
    REFINED = null;
    const { fresh, obj } = await refined(page);
    assert.deepEqual(Object.keys(fresh), ['s00.xrdml', 's01.xrdml', 's02.xrdml']);
    assert.ok(Object.values(fresh).every(r=> r.engine === RV_ENGINE && !r.recomputed && Array.isArray(r.stages)), 'stamped, not recomputed');
    // As older versions saved them: no id (an older engine's numbers, its warnings as words), another id, v420's ellipsoid.
    const st = JSON.parse(JSON.stringify(obj.state)), res = st.cards.find(c=> c.id === 2).states.rietveld.results;
    const { engine: _e, ...r0 } = res['s00.xrdml'];
    res['s00.xrdml'] = { ...r0, stats: { ...r0.stats, Rwp: 0.999, chi2: 99 }, esd: { ...r0.esd, 'p1.a': 1 }, warnings: ['An older version\'s words.'] };
    res['s01.xrdml'] = { ...res['s01.xrdml'], engine: 'rv-0' };
    res['s02.xrdml'] = { ...res['s02.xrdml'], engine: undefined, free: [...res['s02.xrdml'].free, 'p1.L11'], params: { ...res['s02.xrdml'].params, 'p1.L11': 0.1 } };
    await page.evaluate(()=>{ window.__hold = true; window.__posts.evaluate = 0; window.__long = []; });
    await importProject(page, projectFile(env, 'XRPD rv old.datatreat', { ...obj, title: 'XRPD rv old', state: st }, { sign: true }));
    const t0 = await page.evaluate(()=> performance.now());
    await openProject(page, 'xrd', 'XRPD rv old');
    await until(()=> page.evaluate(()=> window.__held.length === 3), { timeout: 60000, what: 'three computed again' });
    const opened = await page.evaluate(()=> performance.now());
    // none shown meanwhile: each said to be being recomputed, the status how many
    assert.match(await page.textContent(RV + 'Results'), /^Being recomputed at its saved parameters by the current engine…/);
    assert.equal(await page.textContent(RV + 'Status'), 'Recomputing 3 saved results at their saved parameters by the current engine: 0 of 3 done…');
    assert.equal(await page.locator(RV + 'Legend').textContent(), 'observedSrTiO3', 'drawn as not refined');
    const hist0 = await history(page, 'xrd');
    // each shown as it comes, the others still being recomputed
    const got = [];
    for (const k of [0, 1, 2]){
      await page.evaluate(()=> window.__next());
      await settle(page);
      const now = await rvResults(page);
      got.push(Object.keys(now).map(n=> [n, now[n].engine === RV_ENGINE, !!now[n].recomputed]));
      if (k < 2){ await toPattern(page, k + 1); assert.match(await page.textContent(RV + 'Results'), /^Being recomputed/, 'the next one still being recomputed'); }
    }
    assert.deepEqual(got, [[['s00.xrdml', true, true], ['s01.xrdml', false, false], ['s02.xrdml', false, false]], [['s00.xrdml', true, true], ['s01.xrdml', true, true], ['s02.xrdml', false, false]],
      [['s00.xrdml', true, true], ['s01.xrdml', true, true]]], 'one at a time; the third gone');
    const done = await rvResults(page);
    for (const n of ['s00.xrdml', 's01.xrdml']){
      assert.deepEqual([done[n].params, done[n].free, done[n].models], [fresh[n].params, fresh[n].free, fresh[n].models], n + ': the refinement\'s parameters');
      const off = { stats: relOff(fresh[n].stats, done[n].stats), esd: relOff(fresh[n].esd, done[n].esd) };
      console.log(`v590 ${n} computed again against its refinement, largest relative difference: statistics ${off.stats.toExponential(1)}, esds ${off.esd.toExponential(1)}`);
      assert.ok(off.stats < 1e-4 && off.esd < 0.02, JSON.stringify(off));
      assert.ok(!('stages' in done[n]) && !('converged' in done[n]) && done[n].warnings.every(w=> typeof w === 'object'), n + ': no run\'s record, its messages computed');
    }
    assert.equal(await page.textContent(RV + 'Status'), '', 'said no more');
    assert.deepEqual(await history(page, 'xrd'), hist0, 'no step of its own');
    await toPattern(page, 0);
    const box = await page.textContent(RV + 'Results');
    assert.ok(box.includes(GREY) && !box.includes('An older version') && box.includes('Rwp'), box);
    await rvTop(page);
    await toPattern(page, 2);
    assert.match(await page.textContent(RV + 'Results'), /^Not refined yet\./, 'the third: not refined');
    const long = await page.evaluate(([t0, t1])=> ({ open: Math.max(0, ...window.__long.filter(([t])=> t >= t0 && t < t1).map(([, d])=> d)), after: Math.max(0, ...window.__long.filter(([t])=> t >= t1).map(([, d])=> d)) }), [t0, opened]);
    console.log(`v590 long tasks (ms): opening ${long.open.toFixed(0)}, the results as they came ${long.after.toFixed(0)}`);
    assert.ok(long.after < 100, `a long task of ${long.after} ms as the results came`);
    // an undo and a redo (Clear, a step), the project saved and the page reloaded: nothing computed
    await page.evaluate(()=>{ window.__hold = false; });
    await toPattern(page, 0);
    await page.click(RV + 'Clear'); await settle(page);
    await undo(page); await undo(page, true); await undo(page);
    assert.deepEqual((await rvResults(page))['s02.xrdml'], undefined);
    assert.deepEqual(await rvResults(page), done, 'undone: as computed');
    await page.waitForTimeout(500);
    assert.equal((await posts(page)).evaluate, 3, 'undo and redo: nothing');
    await saveAs(page, 'XRPD rv old');
    await page.reload(); await ready(page);
    await page.waitForSelector('#tab-xrd.active'); await page.waitForTimeout(1500); await settle(page);
    assert.deepEqual([(await posts(page)).evaluate, await rvResults(page)], [0, done], 'reloaded: nothing');
    assert.ok((await page.textContent(RV + 'Results')).includes(GREY));
    // its CSVs (as computed again) those of the old project from the Projects list, its results
    // computed again first, in no long task (v591: to v590 without them)
    const barCsv = await csvs(page);
    await importProject(page, projectFile(env, 'XRPD rv csv.datatreat', { ...obj, title: 'XRPD rv csv', state: st }, { sign: true }));
    const listed = await listCsvs(page, 'XRPD rv csv');
    console.log(`v591 XRPD: the longest task of the Projects list's CSVs ${listed.long.toFixed(0)} ms`);
    assert.deepEqual([listed.csv, (await posts(page)).evaluate], [barCsv, 3], 'the Projects list\'s CSVs, computed again (the third refused, as above)');
    assert.ok(listed.long < 100, `a long task of ${listed.long} ms`);
    // a project of this engine: nothing, its run's record kept; put back in no long task, its
    // cards drawn one a task after it, its refined patterns in the Results one a task (v591:
    // to v590 all in the restore, 110–200 ms)
    await importProject(page, projectFile(env, 'XRPD rv now.datatreat', { ...obj, title: 'XRPD rv now' }, { sign: true }));
    await page.evaluate(()=>{ window.__posts.evaluate = 0; window.__long = []; });
    await openProject(page, 'xrd', 'XRPD rv now');
    const nowLong = await page.evaluate(()=> Math.max(0, ...window.__long.map(([, d])=> d)));
    console.log(`v591 long tasks (ms): a project of this engine opened ${nowLong.toFixed(0)}`);
    assert.ok(nowLong < 100, `a long task of ${nowLong} ms as it opened`);
    assert.equal(await page.locator('#xrdR2ResLegend span').count(), 3, 'every refined pattern in the Results');
    await page.waitForTimeout(1500); await settle(page);
    assert.deepEqual([(await posts(page)).evaluate, await rvResults(page)], [0, fresh], 'this engine\'s: nothing');
    assert.ok(!(await page.textContent(RV + 'Results')).includes(GREY));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v591: a worker that fails (its own failure, not the engine's refusal) as a saved result is
   computed again: once more, on another worker (the pool terminates the one that failed); failed
   again, its pattern says so in a warning, with why, the result kept in the state (not shown,
   nothing written), so that the project opened again computes it (to v590 not tried again, said
   to be being recomputed till the project was opened again). The failure forced: the workers'
   'evaluate' messages answered by an error event, `window.__crash` times (localStorage's
   count at each load). */
const CRASH = ()=>{
  const W = window.Worker; window.__crash = +localStorage.getItem('dt-crash') || 0; window.__crashed = 0;
  window.Worker = class extends W {
    postMessage(m, ...a){
      if (m && m.type === 'evaluate' && window.__crash > 0){ window.__crash--; window.__crashed++; setTimeout(()=> this.dispatchEvent(Object.assign(new Event('error'), { message: 'out of memory' })), 20); return; }
      return super.postMessage(m, ...a);
    }
  };
};
test('XRPD Rietveld: a worker that fails as a saved result is computed again: once more on another; failed again, said on its pattern, the result kept, computed at the next opening (v591)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await page.addInitScript(WATCH); await page.addInitScript(CRASH);
    await page.evaluate(WATCH); await page.evaluate(CRASH);
    const { obj } = await refined(page);
    const st = JSON.parse(JSON.stringify(obj.state)), res = st.cards.find(c=> c.id === 2).states.rietveld.results;
    res['s01.xrdml'] = { ...res['s01.xrdml'], engine: 'rv-0' };
    await importProject(page, projectFile(env, 'XRPD rv crash.datatreat', { ...obj, title: 'XRPD rv crash', state: st }, { sign: true }));
    // Its worker failing twice: said on its pattern, kept.
    await page.evaluate(()=>{ window.__crash = 2; window.__crashed = 0; window.__posts.evaluate = 0; });
    await openProject(page, 'xrd', 'XRPD rv crash');
    await toPattern(page, 1);
    await page.waitForFunction(p=> /could not be computed again/.test(document.querySelector(p + 'Results').textContent), RV, { timeout: 30000 });
    await settle(page);
    assert.deepEqual((await page.$$eval(RV + 'Results .alert', els=> els.map(e=> [e.className, e.textContent])))[0],
      ['alert warn compact rv-wide', '⚠ Its saved result could not be computed again: out of memory. Refine again.'], 'said, a warning (its CIF\'s boxes under it)');
    assert.deepEqual([await page.evaluate(()=> window.__crashed), (await posts(page)).evaluate], [2, 0], 'tried twice, both failed');
    assert.equal(await page.textContent(RV + 'Status'), '', 'the status said no more');
    assert.equal(await page.locator(RV + 'Legend').textContent(), 'observedSrTiO3', 'drawn as not refined');
    const kept = await rvResults(page);
    assert.deepEqual([kept['s01.xrdml'].engine, kept['s01.xrdml'].params], ['rv-0', res['s01.xrdml'].params], 'its result kept as it was');
    assert.ok(kept['s00.xrdml'].engine === RV_ENGINE && !kept['s00.xrdml'].recomputed, 'the others as they were');
    // Saved, the page reloaded, its worker failing once: tried again on another, computed.
    await saveAs(page, 'XRPD rv crash');
    await page.evaluate(()=> localStorage.setItem('dt-crash', '1'));
    await page.reload(); await ready(page);
    await page.waitForSelector('#tab-xrd.active');
    await until(async ()=> (await moduleState(page, 'xrd')) && ((await rvResults(page))['s01.xrdml'] || {}).engine === RV_ENGINE, { timeout: 60000, what: 'computed again at the next opening' });
    await page.evaluate(()=> localStorage.removeItem('dt-crash'));
    await toPattern(page, 1);
    assert.deepEqual([await page.evaluate(()=> window.__crashed), (await posts(page)).evaluate, (await rvResults(page))['s01.xrdml'].recomputed], [1, 1, true], 'failed once, then computed on another worker');
    assert.ok((await page.textContent(RV + 'Results')).includes(GREY) && !(await page.textContent(RV + 'Results')).includes('could not be computed'));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

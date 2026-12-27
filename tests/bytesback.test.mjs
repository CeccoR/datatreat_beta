/* A file whose bytes this browser no longer stores, loaded again (v604, the user's request:
   alerts.js BYTES BACK): the same file (its name, and its bytes read as the data the project
   holds; SEM's images by the id the project keeps beside them) takes its bytes back, in place of
   "Already loaded, not loaded again"; its analysis left as it is: no step of the history, the
   module's state as it was, the tab not unsaved, its record and its project's on their revisions,
   the bytes stored by their key, the project's record holding them where it held the file without
   them. The warnings say to load them again, the file leaves "Opened, to check:" as it takes its
   bytes back. A file of that name with other content is refused as ever; a drop of files to take
   back, files already loaded and new files does each its own. In Node: the identity (sameData)
   and the walk that puts the bytes in (withBytes, backFix). In the browser: XRPD (a pattern, and
   the standard), DRS, GC, EPR and SEM. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { start, ready, settle, openModule, loadFiles, saveAs, tabLabels, banner, answer, moduleState, history, idb, drain, download, until, readZip, ROOT } from './helpers.mjs';
import { xrdml } from './fixtures.mjs';

const at = f => import(pathToFileURL(path.join(ROOT, f)).href);
const A = await at('alerts.js'), G = await at('gc-tcd.js');
const sha = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex');

/* ---- Node ---- */
test('sameData: numbers to the bit (NaN and ±∞ as JSON keeps them, null), dates by their time, arrays and typed arrays item by item', ()=>{
  assert.ok(A.sameData([1, 2.5, -0.125], new Float64Array([1, 2.5, -0.125])));
  assert.ok(!A.sameData([1, 2.5], [1, 2.5000000000000004]));
  assert.ok(A.sameData([1, NaN, Infinity], [1, null, null]));
  assert.ok(A.sameData({ h2: [new Date(5)], o2: [1] }, { o2: [1], h2: [new Date(5)] }));
  assert.ok(!A.sameData({ h2: [1] }, { h2: [1], o2: [] }));
  assert.ok(!A.sameData(new Date(5), 5));
  assert.ok(!A.sameData([1, 2], [1, 2, 3]));
  assert.ok(A.sameKeys({ wl: [1, 2], FR: [3, 4], label: 'a' }, { wl: [1, 2], FR: [3, 4], label: 'b' }, ['wl', 'FR']));
});

test('withBytes: the records put gives, copies along the way, the rest the same objects; a pair\'s second within a record taken too', ()=>{
  const b1 = new Uint8Array([1]), b2 = new Uint8Array([2]), nums = [1, 2, 3];
  const put = (name, b)=> x => x.name === name && x.rawBytes === null ? { ...x, rawBytes: b } : null;
  const s = { files: [{ name: 'a', rawBytes: null, x: nums, mate: { name: 'm', rawBytes: null } }, { name: 'b', rawBytes: b2 }], cards: [{ id: 1 }], n: nums };
  const t = A.backFix([put('a', b1), put('m', b2)])(s);
  assert.notEqual(t, s);
  assert.equal(t.files[0].rawBytes, b1); assert.equal(t.files[0].mate.rawBytes, b2);
  assert.equal(t.files[0].x, nums, 'arrays of numbers as they are');
  assert.equal(t.files[1], s.files[1]); assert.equal(t.cards, s.cards); assert.equal(t.n, nums);
  assert.equal(s.files[0].rawBytes, null, 'the value given unchanged');
  assert.equal(A.withBytes(s, put('z', b1)), s, 'none: the value itself');
  // (a key of every object's: its own, not the prototype)
  const p = A.withBytes(JSON.parse('{"__proto__": {"name": "a", "rawBytes": null}}'), put('a', b1));
  assert.equal(Object.getPrototypeOf(p), Object.prototype);
  assert.equal(p.__proto__.rawBytes, b1);
});

/* ---- The browser ---- */
let env;
before(async ()=>{ env = await start(); });
after(async ()=>{ await env.close(); });

// The bytes of these files deleted from the store, as a browser clearing them would.
const unstore = (page, files)=> page.evaluate(hs=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{
  const t = q.result.transaction('bytes', 'readwrite'); hs.forEach(h=> t.objectStore('bytes').delete(h)); t.oncomplete = ()=>{ q.result.close(); res(); }; }; }), files.map(sha));
const stored = page => page.evaluate(()=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{
  const k = q.result.transaction('bytes').objectStore('bytes').getAllKeys(); k.onsuccess = ()=>{ q.result.close(); res(k.result); }; }; }));
// Reloaded, its banner answered: what it said.
async function reload(page){
  await page.reload(); await ready(page);
  await page.waitForSelector('.pwa-confirm.show');
  const b = await banner(page);
  await answer(page, 'ok'); await settle(page);
  return b.text;
}
// Files given to the module's picker, the drop done (the list may not grow: taken back).
async function drop(page, mod, files){
  await page.setInputFiles(`#${mod}Files`, files);
  await page.waitForFunction(()=> !document.querySelector('.dz-loading'));
  await settle(page);
}
const alertsOf = (page, mod)=> page.locator(`#${mod}Alerts`).innerText();
// A module's state as JSON without its files' bytes (none or some: the same analysis), nor what
// XRPD reads of a file's instrument from them (as a pattern drawn takes it).
const content = async (page, mod)=> JSON.parse(JSON.stringify(await moduleState(page, mod), (k, v)=> k === 'rawBytes' || k === 'bytes' || k === 'instr' ? undefined : v));
const dl = (page, mod, i)=> download(page, ()=> page.locator(`#${mod}FileTableWrap .dl-file`).nth(i).click());
// The open tab's and the project's records: their revisions, the hashes they hold.
async function records(page){
  await drain(page);
  const [t] = await idb(page, 'tabs'), ps = await idb(page, 'sessions');
  return { tab: { rev: t.rev, refs: t.refs, dirty: t.dirty }, projects: ps.map(p=> ({ title: p.title, rev: p.rev, refs: p.refs })) };
}
// A copy of a fixture with other content under the same name.
const otherCopy = (p, text)=>{ const d = fs.mkdtempSync(path.join(env.fx.dir, 'other-')), q = path.join(d, path.basename(p)); fs.writeFileSync(q, text); return q; };

test('XRPD: a pattern loaded again takes its bytes back, its analysis as it was, the tab saved and on its revision; the warnings say to load it', async ()=>{
  const { page, errors, close } = await env.page();
  const [s0, s1] = env.fx.files.xrd;
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [s0, s1]); await saveAs(page, 'P');
    await drain(page);
    await unstore(page, [s0]);
    assert.equal(await reload(page), 'Your open tabs: 1 of their files is not stored in this browser any more: it comes back without its bytes; load it again to take its bytes back.');
    assert.match(await alertsOf(page, 'xrd'), /Opened, to check:\s*s00: its bytes are not stored: its data are those the project holds; load it again to take its bytes back\./);
    await page.locator('#xrdFileTableWrap .dl-file').nth(0).click();
    assert.equal((await banner(page)).text, '“s00.xrdml”: its original bytes are not stored in this browser any more: it cannot be downloaded; load it again to take its bytes back.');
    await answer(page, 'ok');
    const was = { state: await content(page, 'xrd'), hist: await history(page, 'xrd'), rec: await records(page) };
    assert.ok(!was.rec.tab.refs.includes(sha(s0)) || !(await stored(page)).includes(sha(s0)));
    await drop(page, 'xrd', [s0]);
    const said = await alertsOf(page, 'xrd');
    assert.ok(!/Already loaded|its bytes are not stored|Opened, to check/.test(said), said);
    assert.equal(await page.locator('#xrdFileTableWrap tr.file-row').count(), 2);
    assert.deepEqual(await tabLabels(page), ['XRPD · P']);
    assert.ok(await page.locator('.proj-save.is-saved').isVisible(), 'saved, not unsaved');
    assert.deepEqual(await content(page, 'xrd'), was.state, 'the analysis as it was');
    assert.deepEqual(await history(page, 'xrd'), was.hist, 'no step');
    assert.ok((await dl(page, 'xrd', 0)).buf.equals(fs.readFileSync(s0)));
    const now = await records(page);
    assert.equal(now.tab.rev, was.rec.tab.rev, 'the tab\'s record on its revision');
    assert.equal(now.tab.dirty, false);
    assert.ok(now.tab.refs.includes(sha(s0)));
    assert.deepEqual(now.projects.map(p=> p.rev), was.rec.projects.map(p=> p.rev), 'the project on its revision');
    assert.ok(now.projects[0].refs.includes(sha(s0)));
    assert.ok((await stored(page)).includes(sha(s0)));
    // A reload: nothing missing, nothing said.
    await page.reload(); await ready(page); await settle(page);
    assert.equal(await banner(page), null);
    assert.ok(!/Opened, to check/.test(await alertsOf(page, 'xrd')));
    assert.deepEqual(await tabLabels(page), ['XRPD · P']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('XRPD: a file of that name with other content refused as ever, the warning kept; the standard loaded again takes its bytes back, its analysis as it was', async ()=>{
  const { page, errors, close } = await env.page();
  const [s0] = env.fx.files.xrd, other = otherCopy(s0, xrdml(5));
  const W = '#xrdStdPeaks';
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [s0]);
    await page.click('#xrdA1Std'); await page.setInputFiles('#xrdStdPeaksFiles', env.fx.std);
    await page.waitForSelector(`${W} .xrd-std-name`); await settle(page);
    await page.keyboard.press('Escape'); await settle(page);
    await saveAs(page, 'Q');
    await drain(page);
    await unstore(page, [s0, env.fx.std]);
    assert.equal(await reload(page), 'Your open tabs: 2 of their files are not stored in this browser any more: they come back without their bytes; load them again to take their bytes back.');
    const was = { state: await content(page, 'xrd'), hist: await history(page, 'xrd'), rec: await records(page) };
    // (v603 and before: every one of them so)
    await drop(page, 'xrd', [other]);
    const said = await alertsOf(page, 'xrd');
    assert.match(said, /Already loaded, not loaded again:\s*s00\.xrdml\./);
    // (the sample's and the standard's, under the samples' drop zone: one group, v643)
    assert.match(said, /Opened, to check:\s*Its bytes are not stored: its data are those the project holds; load it again to take its bytes back \(2 files\)\./);
    assert.deepEqual(await page.locator('#xrdAlerts details.alert-group li').allTextContents(), ['s00', 's11']);
    await page.click('#xrdA1Std'); await settle(page);
    await page.setInputFiles('#xrdStdPeaksFiles', env.fx.std); await settle(page);
    await page.keyboard.press('Escape'); await settle(page);
    assert.ok(!/s11: its bytes/.test(await alertsOf(page, 'xrd')));
    assert.deepEqual(await content(page, 'xrd'), was.state, 'the standard\'s analysis as it was');
    assert.deepEqual(await history(page, 'xrd'), was.hist);
    assert.deepEqual(await tabLabels(page), ['XRPD · Q']);
    const now = await records(page);
    assert.equal(now.tab.rev, was.rec.tab.rev);
    assert.ok(now.tab.refs.includes(sha(env.fx.std)) && !now.tab.refs.includes(sha(s0)));
    assert.ok(now.projects[0].refs.includes(sha(env.fx.std)));
    assert.match(await alertsOf(page, 'xrd'), /Opened, to check:\s*s00: its bytes are not stored/, 's00 still without its bytes');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* The project saved after the bytes were gone holds the file without them: its record takes them
   too, on its revision; a drop of a file to take back, one of that name with other content and a
   new file does each its own (the new one a step, the tab unsaved; undone, saved again: the
   project's record compared, its bytes back in it). */
test('DRS: a mixed drop (taken back, refused, loaded); the project saved without the bytes takes them, on its revision; undone, the tab is saved again', async ()=>{
  const { page, errors, close } = await env.page();
  const [d1, d2] = env.fx.files.tauc, other = otherCopy(d2, fs.readFileSync(d1)), d3 = env.fx.put('drs3.csv', fs.readFileSync(d1));
  try {
    await openModule(page, 'tauc'); await loadFiles(page, 'tauc', [d1, d2]); await saveAs(page, 'D');
    await drain(page);
    await unstore(page, [d1, d2]);
    assert.equal(await reload(page), 'Your open tabs: 2 of their files are not stored in this browser any more: they come back without their bytes; load them again to take their bytes back.');
    // Saved again, a label changed: the project holds the two without their bytes.
    const l = page.locator('#taucFileTableWrap .file-label').first();
    await l.fill('one'); await l.press('Enter'); await settle(page);
    await page.click('.proj-save'); await page.waitForSelector('.proj-save.is-saved');
    const was = { state: await content(page, 'tauc'), hist: await history(page, 'tauc'), rec: await records(page) };
    assert.ok(!was.rec.projects[0].refs.includes(sha(d1)));
    assert.match(await alertsOf(page, 'tauc'), /Opened, to check:\s*Its bytes are not stored: its data are those the project holds; load it again to take its bytes back \(2 files\)\./);
    assert.deepEqual(await page.locator('#taucAlerts details.alert-group li').allTextContents(), ['drs1.csv', 'drs2.csv'], 'one group, v643');
    await drop(page, 'tauc', [d1, other, d3]);
    const said = await alertsOf(page, 'tauc');
    assert.match(said, /Already loaded, not loaded again:\s*drs2\.csv\./);
    assert.match(said, /Opened, to check:\s*drs2\.csv: its bytes are not stored/);
    assert.ok(!/drs1\.csv: its bytes/.test(said), said);
    assert.equal(await page.locator('#taucFileTableWrap tr.file-row').count(), 3, 'drs3 loaded');
    assert.deepEqual(await tabLabels(page), ['UV-Vis DRS · D*'], 'a file loaded: a change');
    assert.deepEqual(await history(page, 'tauc'), { index: was.hist.index + 1, n: was.hist.n + 1 }, 'one step, drs3\'s');
    assert.ok((await dl(page, 'tauc', 0)).buf.equals(fs.readFileSync(d1)));
    await until(async ()=> (await records(page)).projects[0].refs.includes(sha(d1)), { what: 'the project\'s record holding drs1' });
    const now = await records(page);
    assert.equal(now.projects[0].rev, was.rec.projects[0].rev, 'the project on its revision');
    // Undone: what is saved again, drs1's bytes in it.
    await page.evaluate(()=> document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Control+z'); await settle(page);
    assert.equal(await page.locator('#taucFileTableWrap tr.file-row').count(), 2);
    assert.deepEqual(await tabLabels(page), ['UV-Vis DRS · D']);
    assert.deepEqual(await content(page, 'tauc'), was.state);
    assert.ok((await dl(page, 'tauc', 0)).buf.equals(fs.readFileSync(d1)), 'the undo keeps the bytes');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('SEM: an image loaded again comes back at its place with its name and crop as the project held them, drawn; nothing unsaved, no step', async ()=>{
  const { page, errors, close } = await env.page();
  const S = env.fx.files.sem;
  const thumbs = n => page.waitForFunction(n=> document.querySelectorAll('#semThumbs .sem-thumb').length === n, n);
  try {
    await openModule(page, 'sem'); await loadFiles(page, 'sem', S.slice(0, 2));
    const l = page.locator('#semFileTableWrap .file-label').first();
    await l.fill('mine'); await l.press('Enter'); await settle(page);
    await saveAs(page, 'S');
    const full = await content(page, 'sem');
    await drain(page);
    await unstore(page, [S[0]]);
    assert.equal(await reload(page), 'Your open tabs: 1 of their files is not stored in this browser any more: it comes back without its bytes; load it again to take its bytes back.');
    await thumbs(1);
    assert.match(await alertsOf(page, 'sem'), /Opened, to check:\s*1 file left out: its stored bytes no longer read; load it again to take it back\./);
    assert.equal(await page.locator('#semFileTableWrap tr.file-row').count(), 1);
    const was = { hist: await history(page, 'sem'), rec: await records(page) };
    await drop(page, 'sem', [S[0]]);
    await thumbs(2);
    assert.ok(!/left out|Already loaded/.test(await alertsOf(page, 'sem')));
    assert.deepEqual(await page.locator('#semFileTableWrap .file-label').evaluateAll(ls=> ls.map(l=> l.value)), ['mine', 'S2']);
    assert.deepEqual(await content(page, 'sem'), full, 'as the project held it');
    assert.deepEqual(await history(page, 'sem'), was.hist, 'no step');
    assert.deepEqual(await tabLabels(page), ['SEM · S']);
    assert.ok((await dl(page, 'sem', 0)).buf.equals(fs.readFileSync(S[0])));
    const now = await records(page);
    assert.equal(now.tab.rev, was.rec.tab.rev);
    assert.ok(now.tab.refs.includes(sha(S[0])) && now.projects[0].refs.includes(sha(S[0])));
    // A third image, after: a change of its own; the image taken back stays.
    await loadFiles(page, 'sem', [S[2]]);
    assert.deepEqual(await tabLabels(page), ['SEM · S*']);
    await page.reload(); await ready(page); await settle(page); await thumbs(3);
    assert.equal(await banner(page), null);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('EPR: a .DTA loaded again takes its bytes back, its row\'s spectrum the one its files read as; nothing unsaved', async ()=>{
  const { page, errors, close } = await env.page();
  const E = env.fx.files.epr;
  try {
    await openModule(page, 'epr'); await loadFiles(page, 'epr', E); await saveAs(page, 'E');
    await drain(page);
    await unstore(page, [E[1]]);
    assert.equal(await reload(page), 'Your open tabs: 1 of their files is not stored in this browser any more: it comes back without its bytes; load it again to take its bytes back.');
    assert.match(await alertsOf(page, 'epr'), /Opened, to check:\s*e1\.DTA \+ e1\.DSC: its bytes are not stored/);
    const was = { state: await content(page, 'epr'), hist: await history(page, 'epr'), rec: await records(page) };
    // (another name's .DTA under this one's: its row would not read as the spectrum held)
    await drop(page, 'epr', [otherCopy(E[1], fs.readFileSync(E[3]))]);
    assert.match(await alertsOf(page, 'epr'), /Already loaded, not loaded again:\s*e1\.DTA\./);
    await drop(page, 'epr', [E[1]]);
    assert.ok(!/Opened, to check|Already loaded/.test(await alertsOf(page, 'epr')));
    assert.deepEqual(await content(page, 'epr'), was.state);
    assert.deepEqual(await history(page, 'epr'), was.hist);
    assert.deepEqual(await tabLabels(page), ['EPR · E']);
    const now = await records(page);
    assert.equal(now.tab.rev, was.rec.tab.rev);
    assert.ok(now.tab.refs.includes(sha(E[1])) && now.projects[0].refs.includes(sha(E[1])));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* GC: a table, and raw chromatograms (gctcd-ui.test.mjs's model: the engine's own peaks, a
   seeded noise), whose data a project does not hold but their results, by the key of their
   bytes: taken back by it, none integrated again (the engine's count). */
const T = Array.from({ length: 451 }, (_, i)=> (1250 + i)/5);
function chromatogram(h2, o2, seed){
  let s = seed >>> 0;
  const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
  const z = ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  const shape = (A, mu)=> ({ A, mu, sigma: 0.4, W: 1.6, u: 0.5, q0: 0.4, tau1: 0.5, tau2: 3.5, w2: 0.07 });
  const P = [G.peakShape(T, shape(h2, 287.0)), G.peakShape(T, shape(o2, 302.0)), G.peakShape(T, shape(300, 310.1))];
  return T.map((t, i)=> -5000 + 0.8*(t - 297) + G.step(t, -12, 305.6, 0.8) + P[0][i] + P[1][i] + P[2][i] + z());
}
const RUN = Array.from({ length: 4 }, (_, k)=> [0.05 + 0.01*k, 0.03 + 0.002*k]);
const tcdText = seed =>{ const ys = RUN.map(([h, o], k)=> chromatogram(h*40000, o*12000, seed + 7*k)); return T.map((t, i)=> [t, ...ys.map(y=> y[i])].map(v=> String(+v.toFixed(5)).replace('.', ',')).join(';') + ';').join('\r\n') + '\r\n'; };
const tableText = ()=> 'Injection Date,H2 (A) [%Mol],O2 (A) [%Mol]\n' + RUN.map(([h, o], k)=> `11/13/2026 ${10 + k}:00:00,${h},${o}\n`).join('');
const integrated = page => page.waitForFunction(()=>{ const st = [...document.querySelectorAll('#tab-gc .gci-status')]; return st.length && st.every(s=> s.dataset.state === 'done' || s.dataset.state === 'none'); }, null, { timeout: 60000 });
const fitted = page => page.evaluate(async ()=> (await import('./utils.js')).kept.made['gc-tcd'] || 0);

test('GC: a table and its raw chromatograms loaded again take their bytes back, none integrated again; raw chromatograms of other content refused', async ()=>{
  const { page, errors, close } = await env.page();
  const tab = env.fx.put('run.csv', tableText()), raw = env.fx.put('run_TCD.csv', tcdText(101)), other = otherCopy(raw, tcdText(555));
  try {
    await openModule(page, 'gc');
    await page.setInputFiles('#gcFiles', [tab, raw]);
    await page.waitForFunction(()=> document.querySelectorAll('#gcFileTableWrap tr.file-row').length === 1 && !document.querySelector('.dz-loading'));
    await integrated(page); await settle(page);
    assert.equal(await fitted(page), RUN.length);
    await saveAs(page, 'G');
    const full = await content(page, 'gc');
    await drain(page);
    await unstore(page, [tab, raw]);
    assert.equal(await reload(page), 'Your open tabs: 2 of their files are not stored in this browser any more: they come back without their bytes; load them again to take their bytes back.');
    await integrated(page); await settle(page);
    assert.match(await alertsOf(page, 'gc'), /Opened, to check:\s*run\.csv: its bytes are not stored: its data are those the project holds; load it again to take its bytes back\./);
    const was = { state: await content(page, 'gc'), hist: await history(page, 'gc'), rec: await records(page) };
    await drop(page, 'gc', [other]);
    assert.match(await alertsOf(page, 'gc'), /Already loaded, not loaded again:\s*run_TCD\.csv\./);
    await drop(page, 'gc', [tab, raw]);
    await integrated(page); await settle(page);
    assert.ok(!/Opened, to check|Already loaded/.test(await alertsOf(page, 'gc')), await alertsOf(page, 'gc'));
    assert.equal(await fitted(page), 0, 'none integrated again');
    assert.notDeepEqual(was.state, full, 'without their bytes, their results not in the state');
    assert.deepEqual(await content(page, 'gc'), full, 'the results the project held, by their bytes');
    assert.deepEqual(await history(page, 'gc'), was.hist);
    assert.deepEqual(await tabLabels(page), ['GC · G']);
    const z = readZip((await dl(page, 'gc', 0)).buf);
    assert.deepEqual(z.map(e=> e.name), ['run.csv', 'run_TCD.csv']);
    assert.ok(z[0].data.equals(fs.readFileSync(tab)) && z[1].data.equals(fs.readFileSync(raw)));
    const now = await records(page);
    assert.equal(now.tab.rev, was.rec.tab.rev);
    assert.ok([tab, raw].every(p=> now.tab.refs.includes(sha(p)) && now.projects[0].refs.includes(sha(p))));
    // Reloaded: the results by the bytes' key, none integrated.
    await page.reload(); await ready(page); await settle(page); await integrated(page);
    assert.equal(await banner(page), null);
    assert.equal(await fitted(page), 0);
    assert.deepEqual(await tabLabels(page), ['GC · G']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

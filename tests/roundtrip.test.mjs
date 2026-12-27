/* Projects keep their files' bytes: a saved project (IndexedDB: the record holds each file's
   SHA-256, the bytes a store of their own, v517), the page reloaded, a .datatreat export
   (signed, base64) imported back, all give each file back byte for byte from its download
   button. A record in the old format (bytes as an array of numbers, to v470) and a v473–v483
   .json export (bytes as arrays, no header) open with files of no bytes (v583: to v582 read
   as bytes): their patterns from the data the project holds, said so, their download none.
   Files that are not a project are refused, doubtful ones asked about. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { start, openModule, loadFiles, saveAs, tabLabels, download, idb, ready, settle, exportProject, signature,
  projectFile, importProject, openProject, banner, answer } from './helpers.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const dlFile = (page, mod, i = 0)=> download(page, ()=> page.locator(`#${mod}FileTableWrap .dl-file`).nth(i).click());
const same = (buf, p, what)=> assert.ok(buf.equals(fs.readFileSync(p)), what + ': not byte for byte the original');
// The state with every file's bytes as an array of numbers (the old forms).
const asArrays = v => Array.isArray(v) ? v.map(asArrays) : v && typeof v === 'object'
  ? (v.__t === 'u8' ? [...Buffer.from(v.v, 'base64')] : Object.fromEntries(Object.entries(v).map(([k, x])=> [k, asArrays(x)]))) : v;

// A project of bytes as arrays opened: its two patterns there, each said to be the project's
// data (ALERTS-REVIEW.md U8), its download none.
async function noBytes(page){
  await settle(page);
  assert.equal(await page.locator('#xrdFileTableWrap tr.file-row').count(), 2);
  const said = await page.locator('#xrdAlerts').innerText();
  assert.match(said, /Opened, to check:/);
  // (the two said alike: one group, v643, alerts.js groupedLines)
  assert.match(said, /Its bytes are not stored: its data are those the project holds; load it again to take its bytes back \(2 files\)\./, said);
  assert.equal(await page.locator('#xrdAlerts details.alert-group li').count(), 2);
  await page.locator('#xrdFileTableWrap .dl-file').nth(0).click();
  await page.waitForSelector('.pwa-confirm.show');
  assert.equal((await banner(page)).text, '“s00.xrdml”: its original bytes are not stored in this browser any more: it cannot be downloaded; load it again to take its bytes back.');
  await answer(page, 'ok');
}

test('XRPD: saved, reloaded, exported, imported, old formats: the originals byte for byte, or none', async ()=>{
  const { page, errors, close } = await env.page();
  const [s0, s1] = env.fx.files.xrd;
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', [s0, s1]);
    await saveAs(page, 'RT');
    // IndexedDB: the record holds the bytes' SHA-256 (in its state and its refs), the bytes
    // themselves the 'bytes' store, under it.
    const [rec] = await idb(page);
    const h0 = createHash('sha256').update(fs.readFileSync(s0)).digest('hex');
    assert.deepEqual(rec.state.files[0].rawBytes, { __t: 'u8', h: h0 });
    assert.ok(rec.refs.includes(h0));
    const kept = await page.evaluate(h=> new Promise(res=>{ const r = indexedDB.open('datatreat'); r.onsuccess = ()=>{ const q = r.result.transaction('bytes').objectStore('bytes').get(h); q.onsuccess = ()=>{ res([...q.result]); r.result.close(); }; }; }), h0);
    assert.ok(Buffer.from(kept).equals(fs.readFileSync(s0)), 'stored bytes');
    // Reloaded: the tab comes back saved, its file downloads whole.
    await page.reload(); await ready(page); await settle(page);
    assert.deepEqual(await tabLabels(page), ['XRPD · RT']);
    const d0 = await dlFile(page, 'xrd', 0), d1 = await dlFile(page, 'xrd', 1);
    assert.equal(d0.name, 's00.xrdml');
    same(d0.buf, s0, 'after a reload, s00'); same(d1.buf, s1, 'after a reload, s01');
    // The export: a signed .datatreat, its bytes base64.
    const ex = await exportProject(page);
    assert.match(ex.name, /^xrd_RT\.datatreat$/);
    assert.equal(ex.obj.format, 'datatreat-project');
    assert.equal(ex.obj.signature.value, signature(ex.obj.module, ex.obj.state), 'the signature is SHA-256 of [module, state]');
    assert.ok(Buffer.from(ex.obj.state.files[0].rawBytes.v, 'base64').equals(fs.readFileSync(s0)), 'exported bytes');
    // Imported back with no question, opened: the same bytes.
    const f = projectFile(env, 'rt-copy.datatreat', { ...ex.obj, title: 'RT copy' });
    assert.equal(await importProject(page, f), null, 'a signed file imports with no question');
    await openProject(page, 'xrd', 'RT copy');
    same((await dlFile(page, 'xrd', 1)).buf, s1, 'imported .datatreat, s01');
    // A v473–v483 .json export (bytes as arrays, no header, no signature): asked, opens; its
    // files of no bytes, their patterns the project's, said so; their download none.
    const old = { datatreat_session: 1, module: 'xrd', title: 'RT v483', createdAt: 1, updatedAt: 1, state: asArrays(ex.obj.state) };
    const asked = await importProject(page, projectFile(env, 'xrd_RT_v483.json', old), { expectDoubt: true });
    assert.match(asked.text, /does not end in \.datatreat.*no DataTreat signature/);
    await openProject(page, 'xrd', 'RT v483');
    await noBytes(page);
    // A record stored in the old format (to v470: bytes as arrays): the same.
    await page.evaluate(async rec=>{
      const db = await new Promise(res=>{ const r = indexedDB.open('datatreat'); r.onsuccess = ()=> res(r.result); });
      await new Promise(res=>{ const t = db.transaction('sessions', 'readwrite'); t.objectStore('sessions').put(rec); t.oncomplete = res; });
      db.close();
    }, { ...rec, id: 'oldfmt', title: 'Old format', refs: [], state: asArrays(ex.obj.state) });
    await page.click('#nav button[data-tab="home"]');
    await openProject(page, 'xrd', 'Old format');
    await noBytes(page);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('SEM: a saved project gives its TIFFs back byte for byte after a reload', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'sem');
    await loadFiles(page, 'sem', env.fx.files.sem);
    await saveAs(page, 'Images');
    await page.reload(); await ready(page); await settle(page);
    await page.waitForFunction(()=> document.querySelectorAll('#semThumbs .sem-thumb').length === 3);
    for (let i = 0; i < 3; i++) same((await dlFile(page, 'sem', i)).buf, env.fx.files.sem[i], 'SEM image ' + i);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('import: not a project refused; changed after signing, or newer, asked', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'gc');
    await loadFiles(page, 'gc', env.fx.files.gc);
    const ex = await exportProject(page);
    let said = await importProject(page, env.fx.put('junk.datatreat', 'not json {'), { refused: true });
    assert.match(said.text, /“junk\.datatreat” is not a DataTreat project/);
    said = await importProject(page, projectFile(env, 'arr.datatreat', { ...ex.obj, state: [1, 2] }), { refused: true });
    assert.match(said.text, /“arr\.datatreat” is not a DataTreat project: it cannot be read as one\./);
    const edited = { ...ex.obj, title: 'Edited', state: { ...ex.obj.state, files: ex.obj.state.files.slice(0, 1) } };
    said = await importProject(page, projectFile(env, 'edited.datatreat', edited), { expectDoubt: true, answerDoubt: 'x' });
    assert.match(said.text, /its content changed after DataTreat signed it/);
    assert.equal(await page.locator('#sessListWrap tr.sess-row').count(), 0, 'not imported when not confirmed');
    said = await importProject(page, projectFile(env, 'newer.datatreat', { ...ex.obj, title: 'Newer', formatVersion: 99, appVersion: 'v999' }), { expectDoubt: true });
    // (v567: no version number in the words)
    assert.match(said.text, /it was written by a newer version of DataTreat/);
    assert.doesNotMatch(said.text, /v999/);
    assert.equal(await page.locator('#sessListWrap tr.sess-row').count(), 1);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

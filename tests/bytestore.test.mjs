/* The files' bytes in a store of their own (v517, db.js): a record of a project or a tab
   holds each file's SHA-256, in its state and in refs, and the bytes are stored once, in
   the same transaction; the page holds them as the module's arrays (park), never as
   base64. In Node: park, stored and decode's forms. In the browser: records small and
   holding hashes, the bytes once, a later write putting none; the files back byte for
   byte after a save, a reload, a switch, an open and an import, and the list's export the
   bar's (state and signature); a database of v516 (version 3) upgraded with its records
   untouched, read as they are and written anew at their next write; the sweep, also with
   two pages on one database; one transaction (a bytes put that fails writes no record);
   bytes missing or unreadable; no WebCrypto; a newer version opened elsewhere; the upgrade
   held back by an older window while a tab is opened; no hashing again after a GC; a save
   that waits on the database (a second press, Save as twice, a tab shown, an edit or a name
   typed, a close that saves, meanwhile); v592, the record written as the page goes with a file
   not hashed yet and a tab just opened; v593, those records alone, a tab unchanged never (two
   pages on one database), a project opened in the background from the Projects list among them;
   v595, a tab closed just before the page goes or is hidden stays closed; v596, a project deleted
   so too, its tab with it, and what the window kept as it went kept again where it goes while its
   next load reads the records; v597, a project whose delete is refused kept, said so, its tab back
   as it was, and a save, a rename from the list and an import just before the page goes kept; v598,
   two windows writing one record (the newer app version, else the later change), what is written as
   a page goes put in the journal, the window that lost in conflict, a delete losing to a later
   change, the bytes a window open holds kept by the sweep, no bytes the store holds put again. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { start, ready, settle, openModule, loadFiles, saveAs, switchTab, tabLabels, activeLabel, fileRows, download, banner, answer, moduleState, undo, until,
  exportProject, signature, projectFile, importProject, openProject, readZip, serve, ROOT, drain, hold, release } from './helpers.mjs';
import { xrdml } from './fixtures.mjs';

globalThis.btoa ??= s => Buffer.from(s, 'binary').toString('base64');
globalThis.atob ??= s => Buffer.from(s, 'base64').toString('binary');
const db = await import('../db.js');
const sha = b => createHash('sha256').update(b).digest('hex');
const shaOf = p => sha(fs.readFileSync(p));
// A SEM-like RawRef: a file's bytes as base64, written in JSON as its id alone.
class Raw { constructor(id, b64){ this.id = id; this.b64 = b64; } toJSON(){ return 'raw:' + this.id; } }

/* ---- Node: the forms ---- */
test('park keeps the bytes and the text holders as they are, the rest as encode; decode gives them back', ()=>{
  const a = new Uint8Array([1, 2, 3]), r = new Raw('ab-3', Buffer.from([7, 8, 9]).toString('base64'));
  const v = { files: [{ raw: a }, { raw: a }], img: r, d: new Date(5), f: new Float64Array([1.5, -2]), u: undefined, n: null };
  const k = db.park(v);
  assert.equal(k.files[0].raw, a); assert.equal(k.files[1].raw, a); assert.equal(k.img, r);
  assert.deepEqual([k.d, k.f, k.n, 'u' in k], [{ __t: 'date', v: 5 }, [1.5, -2], null, true]);
  assert.equal(JSON.stringify(db.park({ d: v.d, f: v.f, n: null })), JSON.stringify(db.encode({ d: v.d, f: v.f, n: null })));
  const back = db.decode(k);
  assert.equal(back.files[0].raw, a); assert.equal(back.files[1].raw, a); assert.equal(back.img, r);
  assert.ok(back.d instanceof Date);
  // a plain copy of a holder (as a record or a file has it) is copied, as before
  const plain = { id: 'ab-3', b64: r.b64 };
  assert.notEqual(db.decode({ img: plain }).img, plain);
});

test('stored: hashes in the record, the ids of shared bytes, texts by their bytes, a text not canonical inline', async ()=>{
  const a = new Uint8Array(3000).map((_, i)=> i*7), b = Uint8Array.from(a), c = new Uint8Array([9]);
  const t4 = Buffer.from([1, 2, 3, 4]), text = new Raw('t-1', t4.toString('base64')), odd = { id: 'o', b64: 'AAEC\n' };
  const k = db.park({ files: [{ raw: a }, { raw: a }, { raw: b }, { raw: c }], sem: [{ name: 'i', raw: text }, { name: 'j', raw: odd }], n: [1, 2] });
  const s = await db.stored(k);
  const ha = sha(a), hc = sha(c), ht = sha(t4);
  // bytes in several places: the hash and encode's id at each, never encode's ref or the bytes
  assert.deepEqual(s.state.files.map(f=> f.raw), [{ __t: 'u8', h: ha, id: 0 }, { __t: 'u8', h: ha, id: 0 }, { __t: 'u8', h: ha }, { __t: 'u8', h: hc }]);
  assert.deepEqual(Object.keys(s.state.sem[0].raw), ['id', 'b64']);
  assert.deepEqual(s.state.sem[0].raw, { id: 't-1', b64: { __t: 'b64', h: ht } });
  assert.deepEqual(s.state.sem[1].raw, odd, 'a text toB64 does not write back is kept inline');
  assert.equal(s.state.n, k.n, 'what holds no bytes is the parked state\'s own');
  assert.deepEqual(s.refs, [ha, hc, ht]);
  assert.equal(s.put.get(ha)(), a);
  assert.deepEqual([...s.put.get(ht)()], [1, 2, 3, 4]);
  assert.ok(!/"ref"|"v":/.test(JSON.stringify(s.state)));
  assert.deepEqual((await db.stored(s.state)).state, s.state, 'a stored form is kept as it is');
  assert.equal(await db.stored(k), s, 'once per parked state');
});

test('stored without WebCrypto is encode\'s form; without WeakRef it still works', async ()=>{
  const d = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  const v = { files: [{ raw: new Uint8Array([5, 6]) }, { raw: new Uint8Array([5, 6]) }], img: new Raw('x-2', 'BQY=') };
  Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true, enumerable: true });
  try {
    const s = await db.stored(db.park(v));
    assert.equal(JSON.stringify(s.state), JSON.stringify(db.encode(v)));
    assert.deepEqual(s.refs, []);
  } finally { Object.defineProperty(globalThis, 'crypto', d); }
  const W = globalThis.WeakRef;
  delete globalThis.WeakRef;
  try {
    const s = await db.stored(db.park({ img: new Raw('y-2', 'BQc=') }));
    assert.deepEqual(s.state.img, { id: 'y-2', b64: { __t: 'b64', h: sha(Buffer.from([5, 7])) } });
  } finally { globalThis.WeakRef = W; }
});

test('a reference that reaches decode unread is null and said; a project file\'s references are no bytes', async ()=>{
  const said = [], ce = console.error;
  console.error = (...a)=> said.push(a.join(' '));
  try {
    assert.equal(db.decode({ __t: 'u8', h: 'ab' }), null);
    assert.deepEqual(db.decode({ raw: { id: 'x', b64: { __t: 'b64', h: 'cd' } } }), { raw: { id: 'x', b64: null } });
  } finally { console.error = ce; }
  assert.equal(said.length, 2);
  const [st] = await db.hydrate([{ a: { __t: 'u8', h: 'ab' }, b: { __t: 'u8', v: 'AQI=' }, c: { id: 'i', b64: { __t: 'b64', h: 'cd' } }, d: { id: 'j', b64: 'AQI=' } }], true);
  assert.equal(st.a, null);
  assert.deepEqual([...st.b], [1, 2]);
  assert.deepEqual(st.c, { id: 'i', b64: null });
  assert.deepEqual(st.d, { id: 'j', b64: 'AQI=' });
});

/* ---- The browser ---- */
let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

// Every record of the app's database; the bytes store as { hash: its length (-1: not bytes) }.
const dumpDb = page => page.evaluate(()=> new Promise((res, rej)=>{
  const r = indexedDB.open('datatreat');
  r.onerror = ()=> rej(r.error);
  r.onsuccess = ()=>{
    const d = r.result, names = [...d.objectStoreNames], out = { version: d.version };
    const t = d.transaction(names);
    names.forEach(n=>{ const os = t.objectStore(n), q = os.getAll(), k = os.getAllKeys(); q.onsuccess = ()=>{ k.onsuccess = ()=>{
      out[n] = n === 'bytes' ? Object.fromEntries(k.result.map((h, i)=> [h, q.result[i] instanceof Uint8Array ? q.result[i].length : -1])) : q.result; }; }; });
    t.oncomplete = ()=>{ d.close(); res(out); };
  };
}));
// Every write and delete asked so far done (a sweep is queued behind them), and swept.
// What a record holds that is not where it should be: a hash of its state not in its
// refs, one of its refs not in the bytes store.
function unheld(D){
  const miss = [];
  for (const s of ['sessions', 'tabs']) for (const r of D[s] || []){
    for (const [, h] of JSON.stringify(r.state).matchAll(/"h":"([0-9a-f]{64})"/g)) if (!(r.refs || []).includes(h)) miss.push(s + ' ' + r.title + ': not in refs');
    for (const h of r.refs || []) if (!(h in D.bytes)) miss.push(s + ' ' + r.title + ': not stored ' + h.slice(0, 8));
  }
  return miss;
}
const dl = (page, mod, i)=> download(page, ()=> page.locator(`#${mod}FileTableWrap .dl-file`).nth(i).click());
async function same(page, mod, paths){
  for (let i = 0; i < paths.length; i++){ const d = await dl(page, mod, i); assert.ok(d.buf.equals(fs.readFileSync(paths[i])), mod + ' ' + d.name + ': not byte for byte'); }
}
const thumbs = (page, n)=> page.waitForFunction(n=> document.querySelectorAll('#semThumbs .sem-thumb').length === n, n);
const relabel = async (page, mod, v)=>{ const l = page.locator(`#${mod}FileTableWrap .file-label`).first(); await l.fill(v); await l.press('Enter'); await settle(page); };
const row = (page, name)=> page.locator('#sessListWrap tr.sess-row').filter({ has: page.locator(`input.proj-rename[value="${name}"]`) });
// An XRDML of two scans (v485: patterns of one file share its bytes).
const twoScans = ()=>{
  const s = xrdml(0).toString('utf8'), a = s.indexOf('  <scan '), b = s.indexOf('</scan>') + 7;
  return s.slice(0, b) + '\n' + s.slice(a, b).replace('appendNumber="0"', 'appendNumber="1"') + s.slice(b);
};
// A page of a context of our own (as env.page() makes one), opened on `at`; init: a script run before the app's.
async function ownPage(at = '/manifest.webmanifest', init){
  const ctx = await env.browser.newContext({ viewport: { width: 1400, height: 900 }, timezoneId: 'UTC', locale: 'en-US', serviceWorkers: 'block', acceptDownloads: true });
  const errors = [], page = await ctx.newPage();
  const watch = p =>{
    p.on('pageerror', e=> errors.push('pageerror: ' + e.message));
    p.on('console', m=>{ if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
    p.on('dialog', d=> d.dismiss());
  };
  watch(page);
  await ctx.addInitScript(()=> window.addEventListener('unhandledrejection', e=> console.error('unhandledrejection: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason))));
  if (init) await ctx.addInitScript(init);
  await page.goto(env.base + at);
  return { ctx, page, errors, watch, close: ()=> ctx.close() };
}
// A database as v516 left it (version 3), with these records.
const v3 = (page, recs, hold = false)=> page.evaluate(([recs, hold])=> new Promise((res, rej)=>{
  const q = indexedDB.open('datatreat', 3);
  q.onupgradeneeded = ()=>{ const d = q.result; d.createObjectStore('sessions', { keyPath: 'id' }).createIndex('module', 'module', { unique: false }); d.createObjectStore('tabs', { keyPath: 'id' }); };
  q.onsuccess = ()=>{
    const d = q.result, t = d.transaction(['sessions', 'tabs'], 'readwrite');
    (recs.sessions || []).forEach(r=> t.objectStore('sessions').put(r)); (recs.tabs || []).forEach(r=> t.objectStore('tabs').put(r));
    t.oncomplete = ()=>{ if (hold) window.__hold = d; else d.close(); res(); };   // (held: an older window's connection, which keeps it)
    t.onerror = ()=> rej(t.error);
  };
}), [recs, hold]);

test('saved: records small, holding hashes, each file\'s bytes once; back byte for byte after a reload, a switch, an open, an import; the list\'s export the bar\'s', async ()=>{
  const { page, errors, close } = await env.page();
  const multi = env.fx.put('multi.xrdml', twoScans());
  const X = [...env.fx.files.xrd, multi], X5 = [...X, multi], S = env.fx.files.sem;
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', X, 5); await saveAs(page, 'X');
    const barX = await exportProject(page);
    await openModule(page, 'sem'); await loadFiles(page, 'sem', S); await saveAs(page, 'S');
    const barS = await exportProject(page);
    await drain(page);
    let D = await dumpDb(page);
    assert.equal(D.version, 5);
    assert.deepEqual(D.bytes, Object.fromEntries([...X, ...S].map(p=> [shaOf(p), fs.statSync(p).size])), 'each file once, as its bytes');
    const rx = D.sessions.find(r=> r.title === 'X'), rs = D.sessions.find(r=> r.title === 'S'), hm = shaOf(multi);
    const forms = rx.state.files.map(f=> JSON.stringify(f.rawBytes)).sort();
    assert.deepEqual(forms, [...env.fx.files.xrd.map(p=> ({ __t: 'u8', h: shaOf(p) })), { __t: 'u8', h: hm, id: 0 }, { __t: 'u8', h: hm, id: 0 }].map(o=> JSON.stringify(o)).sort());
    assert.deepEqual(rs.state.files.map(f=> f.raw.b64), S.map(p=> ({ __t: 'b64', h: shaOf(p) })));
    for (const r of [...D.sessions, ...D.tabs]) assert.ok(!/[A-Za-z0-9+/]{200}/.test(JSON.stringify(r.state)), r.title + ': base64 in the record');
    for (const r of D.sessions.concat(D.tabs).filter(r=> r.module === 'sem')) assert.ok(JSON.stringify(r).length < 20000, r.title + ': ' + JSON.stringify(r).length + ' characters');
    assert.deepEqual(unheld(D), []);
    // A write after an edit, and a switch there and back, put no bytes.
    await page.evaluate(()=>{ const put = IDBObjectStore.prototype.put; window.__puts = []; IDBObjectStore.prototype.put = function(...a){ window.__puts.push(this.name); return put.apply(this, a); }; });
    await relabel(page, 'sem', 'relabelled');
    await switchTab(page, 0); await switchTab(page, 1);
    await drain(page);
    const puts = await page.evaluate(()=> window.__puts);
    assert.ok(puts.includes('tabs') && !puts.includes('bytes'), JSON.stringify(puts));
    // Reloaded: both tabs, every file byte for byte, across a switch.
    await page.reload(); await ready(page); await settle(page);
    assert.deepEqual(await tabLabels(page), ['XRPD · X', 'SEM · S*']);
    await thumbs(page, 3); await same(page, 'sem', S);
    await switchTab(page, 0); await same(page, 'xrd', X5);
    await switchTab(page, 1); await thumbs(page, 3); await same(page, 'sem', S);
    // The list's exports: the bar's, state and signature.
    await page.click('#nav button[data-tab="projects"]');
    for (const [name, bar] of [['X', barX], ['S', barS]]){
      const o = JSON.parse((await download(page, ()=> row(page, name).locator('.pr-json').click())).buf.toString());
      assert.deepEqual(o.state, bar.obj.state, name + ': the list\'s export is not the bar\'s');
      assert.equal(o.signature.value, bar.obj.signature.value);
      assert.equal(o.signature.value, signature(o.module, o.state));
    }
    // Closed, opened from the list; S's export imported as S2: no bytes stored again, opened whole.
    await page.locator('#tabBar .ptab').nth(0).locator('.ptab-x').click();
    await page.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 1);
    await openProject(page, 'xrd', 'X'); await same(page, 'xrd', X5);
    assert.equal(await importProject(page, projectFile(env, 's2.datatreat', { ...barS.obj, title: 'S2' })), null);
    await drain(page);
    D = await dumpDb(page);
    assert.equal(Object.keys(D.bytes).length, 7, 'an import of files stored already stores no bytes again');
    assert.deepEqual(D.sessions.find(r=> r.title === 'S2').refs, rs.refs);
    await openProject(page, 'sem', 'S2'); await thumbs(page, 3); await same(page, 'sem', S);
    assert.deepEqual(unheld(await dumpDb(page)), []);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a database of v516 (version 3): upgraded with its records untouched, read as they are, written anew at their next write', async ()=>{
  let E;
  { const { page, close } = await env.page(); try { await openModule(page, 'xrd'); await loadFiles(page, 'xrd', env.fx.files.xrd); E = (await exportProject(page)).obj; } finally { await close(); } }
  const { page, errors, close } = await ownPage();
  try {
    await v3(page, { sessions: [{ id: 'old1', module: 'xrd', title: 'Old', state: E.state, createdAt: 1, updatedAt: 1 }],
      tabs: [{ id: 'tab1', module: 'xrd', title: 'Old', projectId: 'old1', dirty: false, order: 0, active: true, state: E.state, updatedAt: 1 }] });
    const before = await dumpDb(page);
    assert.equal(before.version, 3);
    await page.goto(env.base + '/index.html'); await ready(page); await settle(page);
    const up = await dumpDb(page);
    assert.equal(up.version, 5);
    assert.deepEqual(up.bytes, {});
    assert.deepEqual([up.sessions, up.tabs], [before.sessions, before.tabs], 'the upgrade changed a record');
    assert.deepEqual(await page.evaluate(()=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{ const t = q.result.transaction(['sessions', 'tabs']);
      res([[...t.objectStore('sessions').indexNames], [...t.objectStore('tabs').indexNames]]); q.result.close(); }; })), [['module', 'refs'], ['refs']]);
    assert.deepEqual(await tabLabels(page), ['XRPD · Old']);
    await same(page, 'xrd', env.fx.files.xrd);
    // The old record exported from the list: as v516 exported it.
    await page.click('#nav button[data-tab="projects"]');
    let o = JSON.parse((await download(page, ()=> row(page, 'Old').locator('.pr-json').click())).buf.toString());
    assert.deepEqual([o.state, o.signature.value], [E.state, E.signature.value]);
    // An edit: the tab's record written anew, its project's left as it was.
    await switchTab(page, 0);
    await relabel(page, 'xrd', 'edited');
    await drain(page);
    let D = await dumpDb(page);
    assert.deepEqual(D.tabs[0].refs.sort(), env.fx.files.xrd.map(shaOf).sort());
    assert.deepEqual(D.sessions, before.sessions);
    assert.deepEqual(unheld(D), []);
    // Saved: the project's record too; its export the bar's.
    await page.click('.proj-save'); await page.waitForSelector('.proj-save.is-saved');
    const bar = await exportProject(page);
    await drain(page);
    D = await dumpDb(page);
    assert.equal(D.sessions[0].refs.length, 3);
    await page.click('#nav button[data-tab="projects"]');
    o = JSON.parse((await download(page, ()=> row(page, 'Old').locator('.pr-json').click())).buf.toString());
    assert.deepEqual([o.state, o.signature.value], [bar.obj.state, bar.obj.signature.value]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the sweep: the bytes no record holds go, those a record or another page\'s tab holds stay or come back', async ()=>{
  const { ctx, page, errors, close } = await env.page();
  const [s0, s1, s2] = env.fx.files.xrd, [h0, h1, h2] = [s0, s1, s2].map(shaOf);
  const keys = async p => Object.keys((await dumpDb(p)).bytes).sort();
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [s0, s1]); await saveAs(page, 'A');
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [s2]); await saveAs(page, 'B');
    await page.locator('#tabBar .ptab').nth(0).locator('.ptab-x').click();   // (A saved: closed at once)
    await page.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 1);
    await drain(page);
    assert.deepEqual(await keys(page), [h0, h1, h2].sort(), 'A\'s project still holds its bytes');
    // A deleted: its bytes go, B's stay.
    await page.click('#nav button[data-tab="projects"]');
    await row(page, 'A').locator('.pr-del').click(); await answer(page, 'ok');
    await drain(page);
    assert.deepEqual(await keys(page), [h2]);
    // A file loaded then removed from B's tab: its bytes go once written without it.
    await page.locator('#tabBar .ptab').nth(0).locator('.ptab-label').click(); await settle(page);
    await loadFiles(page, 'xrd', [s0]);
    await drain(page);
    assert.deepEqual(await keys(page), [h0, h2].sort());
    await page.locator('#xrdFileTableWrap .row-del').nth(1).click(); await settle(page);
    await page.evaluate(async ()=>{ const T = await import('./tabs.js'); T.persistTab(T.activeTab()); });
    await drain(page);
    assert.deepEqual(await keys(page), [h2]);
    // Its bytes deleted by hand while the tab holds the file: written again at the next write.
    const kill = (p, h)=> p.evaluate(h=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{ const t = q.result.transaction('bytes', 'readwrite'); t.objectStore('bytes').delete(h); t.oncomplete = ()=>{ q.result.close(); res(); }; }; }), h);
    await kill(page, h2);
    await relabel(page, 'xrd', 'again');
    await drain(page);
    assert.deepEqual(await keys(page), [h2]);
    // Two pages on one database: B deleted in the first (its tab closed there, its bytes swept)
    // while the second shows it; the second's next write puts them back, and a reload there has them.
    const errs2 = [], page2 = await ctx.newPage();
    page2.on('pageerror', e=> errs2.push(e.message));
    page2.on('console', m=>{ if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errs2.push(m.text()); });
    await page2.goto(env.base + '/index.html'); await ready(page2); await settle(page2);
    assert.deepEqual(await tabLabels(page2), ['XRPD · B*']);
    await page.click('#nav button[data-tab="projects"]');
    await row(page, 'B').locator('.pr-del').click(); await answer(page, 'ok');
    await drain(page);
    assert.deepEqual(await keys(page), [], 'no record holds B\'s bytes any more');
    await relabel(page2, 'xrd', 'kept');
    await drain(page2);
    assert.deepEqual(await keys(page2), [h2]);
    assert.deepEqual(unheld(await dumpDb(page2)), []);
    await page2.reload(); await ready(page2); await settle(page2);
    await same(page2, 'xrd', [s2]);
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('one transaction: a bytes put that fails writes no record', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    const res = await page.evaluate(async ()=>{
      const db = await import('./db.js'), put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function(){ if (this.name === 'bytes') throw new Error('disk full (test)'); return put.apply(this, arguments); };
      try { await db.putTabRec({ id: 'atomic', module: 'gc', title: 'Atomic', order: 0, state: db.park({ files: [{ name: 'n', rawBytes: new Uint8Array([1, 2, 3, 99]) }] }) }); return 'written'; }
      catch(e){ return 'refused'; }
      finally { IDBObjectStore.prototype.put = put; }
    });
    assert.equal(res, 'refused');
    const D = await dumpDb(page);
    assert.deepEqual([D.tabs, D.bytes], [[], {}]);
    assert.deepEqual(errors, ['pageerror: disk full (test)']);
  } finally { await close(); }
});

test('bytes missing or unreadable: the other files and tabs back, said so; XRPD and SEM without them; the list\'s export says it', async ()=>{
  const { page, errors, close } = await env.page();
  const said = [];
  page.on('dialog', d=> said.push(d.message()));
  const [s0, s1] = env.fx.files.xrd, S = env.fx.files.sem;
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [s0, s1]);
    await openModule(page, 'sem'); await loadFiles(page, 'sem', S); await saveAs(page, 'S');
    await drain(page);
    // s0's and img1's bytes gone, img2's not bytes any more
    await page.evaluate(([a, b, c])=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{ const t = q.result.transaction('bytes', 'readwrite');
      t.objectStore('bytes').delete(a); t.objectStore('bytes').delete(b); t.objectStore('bytes').put('not bytes', c); t.oncomplete = ()=>{ q.result.close(); res(); }; }; }), [shaOf(s0), shaOf(S[0]), shaOf(S[1])]);
    await page.reload(); await ready(page);
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, 'Your open tabs: 3 of their files are not stored in this browser any more: they come back without their bytes; load them again to take their bytes back.');
    await answer(page, 'ok');
    await thumbs(page, 1);
    assert.equal(await page.locator('#semFileTableWrap tr.file-row').count(), 1);
    // (v567: counted, a warning of the project opened, utils.js FILE ALERTS)
    assert.match(await page.locator('#semAlerts').innerText(), /Opened, to check:\s*2 files left out: their stored bytes no longer read; load them again to take them back\./);
    await same(page, 'sem', [S[2]]);
    await switchTab(page, 0);
    assert.equal(await page.locator('#xrdFileTableWrap tr.file-row').count(), 2);
    // (v567: a banner; to v566 the browser's alert())
    await page.locator('#xrdFileTableWrap .dl-file').nth(0).click();
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, '“s00.xrdml”: its original bytes are not stored in this browser any more: it cannot be downloaded; load it again to take its bytes back.');
    await answer(page, 'ok');
    assert.deepEqual(said, [], 'no dialog of the browser');
    assert.ok((await dl(page, 'xrd', 1)).buf.equals(fs.readFileSync(s1)));
    // The project's record still holds the three: its export says two are not stored, and holds them as null.
    await page.click('#nav button[data-tab="projects"]');
    const d = await download(page, ()=> row(page, 'S').locator('.pr-json').click());
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, '“S”: 2 of its files are not stored in this browser any more: the file holds them without their bytes; load them again to take their bytes back.');
    await answer(page, 'ok');
    assert.deepEqual(JSON.parse(d.buf.toString()).state.files.map(f=> f.raw.b64 === null), [true, true, false]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v572 (ALERTS-REVIEW.md X06): a pattern a project opens without its file (its bytes not stored
   any more, said as it opens) is not taken for a file of no instrument description: nothing
   assumed is said under it, where to v571 "No instrument description could be read from the
   file" was; a pattern whose file is held says what it read. */
test('XRPD: a pattern back without its bytes is said so, not as a file of no instrument description', async ()=>{
  const { page, errors, close } = await env.page();
  const [s0, s1] = env.fx.files.xrd, P = '#xrdR2';
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [s0, s1]);
    // (the second never on show in the Rietveld card: its instrument not read, nor kept)
    assert.deepEqual((await moduleState(page, 'xrd')).files.map(f=> 'instr' in f), [true, false]);
    await drain(page);
    await page.evaluate(h=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{ const t = q.result.transaction('bytes', 'readwrite');
      t.objectStore('bytes').delete(h); t.oncomplete = ()=>{ q.result.close(); res(); }; }; }), shaOf(s1));
    await page.reload(); await ready(page);
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, 'Your open tabs: 1 of their files is not stored in this browser any more: it comes back without its bytes; load it again to take its bytes back.');
    await answer(page, 'ok'); await settle(page);
    const notes = ()=> page.$$eval(P + 'InstrNotes .alert', as=> as.map(a=> [a.className, a.innerText]));
    assert.deepEqual((await notes()).map(n=> n[0]), ['alert info compact'], 's00, held: what its file says');
    await page.click(P + 'Next'); await settle(page);
    assert.equal(await page.textContent(P + 'Label'), (await moduleState(page, 'xrd')).files[1].label, 'on s01');
    assert.deepEqual(await notes(), [], 's01, not held: nothing assumed said');
    assert.equal(await page.textContent(P + 'Instr'), '');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('an EPR pair whose .DTA bytes are not stored: its download says so, not a zip with an empty file', async ()=>{
  const { page, errors, close } = await env.page();
  const said = [], E = env.fx.files.epr;
  page.on('dialog', d=> said.push(d.message()));
  try {
    await openModule(page, 'epr'); await loadFiles(page, 'epr', E);
    await drain(page);
    await page.evaluate(h=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{ const t = q.result.transaction('bytes', 'readwrite');
      t.objectStore('bytes').delete(h); t.oncomplete = ()=>{ q.result.close(); res(); }; }; }), shaOf(E[1]));
    await page.reload(); await ready(page);
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, 'Your open tabs: 1 of their files is not stored in this browser any more: it comes back without its bytes; load it again to take its bytes back.');
    await answer(page, 'ok');
    // (v583, U8: its spectrum the one the tab holds, said under the drop zone)
    assert.match(await page.locator('#eprAlerts').innerText(), /Opened, to check:\s*e1\.DTA \+ e1\.DSC: its bytes are not stored: its data are those the project holds; load it again to take its bytes back\./);
    let got = null;
    page.once('download', ()=> got = 'downloaded');
    await page.locator('#eprFileTableWrap .dl-file').nth(0).click();
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, '“e1.DTA”: its original bytes are not stored in this browser any more: it cannot be downloaded; load it again to take its bytes back.');
    await answer(page, 'ok');
    assert.deepEqual([said, got], [[], null]);
    const z = readZip((await dl(page, 'epr', 1)).buf);
    // (a pair's files in the list's order, its .DTA first: v581)
    assert.deepEqual(z.map(e=> e.name), ['e2.DTA', 'e2.DSC']);
    assert.ok(z[0].data.equals(fs.readFileSync(E[3])) && z[1].data.equals(fs.readFileSync(E[2])));
    const all = readZip((await download(page, ()=> page.click('#eprFileTableWrap .download-all'))).buf);
    assert.deepEqual(all.map(e=> e.name), ['e2.DTA', 'e2.DSC']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('no WebCrypto (a page over plain http): records hold the bytes as before, nothing in the bytes store, all back after a reload', async ()=>{
  const { page, errors, close } = await ownPage('/index.html', ()=> Object.defineProperty(Crypto.prototype, 'subtle', { get(){ return undefined; }, configurable: true }));
  try {
    await ready(page);
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', env.fx.files.xrd); await saveAs(page, 'NX');
    await openModule(page, 'sem'); await loadFiles(page, 'sem', env.fx.files.sem); await saveAs(page, 'NS');
    await drain(page);
    const D = await dumpDb(page);
    assert.deepEqual(D.bytes, {});
    for (const r of [...D.sessions, ...D.tabs]){ assert.ok(!JSON.stringify(r.state).includes('"h":"'), r.title); assert.deepEqual(r.refs, []); }
    await page.reload(); await ready(page); await settle(page);
    await thumbs(page, 3); await same(page, 'sem', env.fx.files.sem);
    await switchTab(page, 0); await same(page, 'xrd', env.fx.files.xrd);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a newer version opened in another window: this one writes out its last edit, lets go at once, and says to reload', async ()=>{
  const { ctx, page, errors, close } = await env.page();
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', env.fx.files.gc);
    await relabel(page, 'gc', 'first'); await relabel(page, 'gc', 'last-edit');   // (the second within the autosave's 5 s)
    const other = await ctx.newPage();
    await other.goto(env.base + '/manifest.webmanifest');
    const got = await other.evaluate(()=> new Promise(res=>{
      const t0 = performance.now(), q = indexedDB.open('datatreat', 6);
      q.onsuccess = ()=>{ const d = q.result, r = d.transaction('tabs').objectStore('tabs').getAll(); r.onsuccess = ()=>{ d.close(); res({ ms: performance.now() - t0, labels: r.result.map(x=> x.state.files[0].label) }); }; };
      setTimeout(()=> res('still waiting'), 5000);
    }));
    assert.deepEqual(got.labels, ['last-edit']);
    assert.ok(got.ms < 2500, got.ms + ' ms');
    await page.waitForSelector('.pwa-confirm.show');
    assert.match((await banner(page)).text, /DataTreat was updated in another window: reload this one/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the upgrade held back by an older window: said; a tab opened meanwhile keeps its work when the restored tabs come', async ()=>{
  let E;
  { const { page, close } = await env.page(); try { await openModule(page, 'xrd'); await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2)); E = (await exportProject(page)).obj; } finally { await close(); } }
  const { ctx, page: old, watch, errors, close } = await ownPage();
  try {
    await v3(old, { tabs: [{ id: 'tab1', module: 'xrd', title: 'Old', projectId: null, dirty: true, order: 0, active: true, state: E.state, updatedAt: 1 }] }, true);
    const page = await ctx.newPage(); watch(page);
    await page.goto(env.base + '/index.html'); await ready(page);
    await page.waitForSelector('.pwa-confirm.show');
    assert.match((await banner(page)).text, /DataTreat is open in another window of an older version/);
    await answer(page, 'ok');
    assert.deepEqual(await tabLabels(page), []);
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [env.fx.files.xrd[2]]);
    await page.fill('.project-name-input', 'Mine'); await page.click('.proj-save');
    assert.match((await banner(page)).text, /Projects cannot be saved yet/);
    await answer(page, 'ok');
    await old.evaluate(()=> window.__hold.close());   // (the older window closed)
    await page.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 2);
    await settle(page);
    assert.deepEqual(await tabLabels(page), ['XRPD · Old*', 'XRPD · Mine*']);
    assert.equal(await page.locator('#tabBar .ptab.is-on').textContent(), 'XRPD · Mine*');
    await same(page, 'xrd', [env.fx.files.xrd[2]]);
    await switchTab(page, 0); await same(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    await switchTab(page, 1);
    await drain(page);
    await page.reload(); await ready(page); await settle(page);
    assert.deepEqual(await tabLabels(page), ['XRPD · Old*', 'XRPD · Mine*']);
    await same(page, 'xrd', [env.fx.files.xrd[2]]);
    assert.deepEqual((await dumpDb(page)).sessions, [], 'nothing saved while held back');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('no hashing again: a GC, a switch there and back, a reload; the record written at once', async ()=>{
  const { page, errors, close } = await env.page();
  const cdp = await page.context().newCDPSession(page);
  const gc = async ()=>{ await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); };
  // (the digests of more than 4 kB: a file's, not a signature's)
  const count = ()=> page.evaluate(()=>{ const d = SubtleCrypto.prototype.digest; window.__dig = 0; SubtleCrypto.prototype.digest = function(a, b){ if (b.byteLength > 4096) window.__dig++; return d.call(this, a, b); }; });
  const digests = ()=> page.evaluate(()=> window.__dig);
  const flush = ()=> page.evaluate(async ()=>{ const T = await import('./tabs.js'), db = await import('./db.js'), t0 = performance.now(); T.persistTab(T.activeTab()); await db.sweep(); return performance.now() - t0; });
  try {
    await openModule(page, 'sem'); await loadFiles(page, 'sem', env.fx.files.sem);
    await drain(page);
    await count();
    await gc(); await flush();
    assert.equal(await digests(), 0, 'after a GC');
    await openModule(page, 'gc'); await switchTab(page, 0); await gc(); await flush();
    assert.equal(await digests(), 0, 'after a switch');
    await page.reload(); await ready(page); await settle(page); await thumbs(page, 3);
    await count(); await gc();
    assert.ok(await flush() < 1000);
    assert.equal(await digests(), 0, 'after a reload');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v592: the record written at once as the page goes (db.js putRecNow) holds what it could not
   before. A file dropped within the autosave's 5 s, whose hash is not taken yet: its bytes in
   the record as encode writes them, the record marked inline, then taken into the bytes store
   by their hash, by the ordinary write asked for after it where the page stays (hidden), by the
   record written again as the page loads after a reload. A tab just opened, never written: its
   record. Fails on v591 (the file, the tab, lost at the reload; the record as the autosave last
   wrote it when hidden). */
const zipOf = async page => readZip((await download(page, ()=> page.click('.proj-csv'))).buf).map(e=> [e.name, e.data.toString('utf8')]);
const filesIn = r => ({ module: r.module, files: r.state.files.length, inline: !!r.inline, b64: /"v":"/.test(JSON.stringify(r.state)), refs: (r.refs || []).length });
// The page hidden (another tab of the browser shown: visibilitychange) and, `going`, gone too
// (pagehide): a store's records (the tabs') read in the task that did it, from a connection of the
// test's opened before (its read, asked for after the writes begun then, waits for them).
const hidden = (page, going, store = 'tabs')=> page.evaluate(([going, store])=> new Promise((res, rej)=>{
  const q = indexedDB.open('datatreat');
  q.onerror = ()=> rej(q.error);
  q.onsuccess = ()=>{
    const d = q.result;
    Object.defineProperty(document, 'visibilityState', { get: ()=> 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.visibilityState;
    if (going) window.dispatchEvent(new Event('pagehide'));
    const r = d.transaction(store).objectStore(store).getAll();
    r.onsuccess = ()=>{ d.close(); res(r.result); };
    r.onerror = ()=> rej(r.error);
  };
}), [going, store]);
// (v598: what the page wrote at once is in the journal, and, v599, in sessionStorage ({ k, e }): its
// whole records of a store, its deletes' ids)
const entries = J => J.map(x=> x.e || x);
const putsIn = (J, store)=> entries(J).filter(e=> e.op === 'put' && e.store === store).map(e=> e.rec);
const deletesIn = (J, store)=> entries(J).filter(e=> e.op === 'delete' && e.store === store).map(e=> e.id);
test('a file dropped within the autosave\'s 5 s: back after a reload with its results, its bytes then stored by their hash; the page hidden, its record written at once (v592)', async ()=>{
  const { page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc, X = env.fx.files.xrd;
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]); await drain(page);
    await loadFiles(page, 'gc', [b]);
    const zip = await zipOf(page);
    assert.deepEqual((await dumpDb(page)).tabs.map(filesIn), [{ module: 'gc', files: 1, inline: false, b64: false, refs: 1 }], 'as the autosave last wrote it');
    await page.reload(); await ready(page); await settle(page);
    assert.equal(await fileRows(page, 'gc'), 2);
    await same(page, 'gc', [a, b]);
    assert.deepEqual(await zipOf(page), zip, 'its results');
    await drain(page);
    let D = await dumpDb(page);
    assert.deepEqual(D.tabs.map(filesIn), [{ module: 'gc', files: 2, inline: false, b64: false, refs: 2 }], 'written again as the page loaded, by its hashes');
    assert.deepEqual(D.bytes, Object.fromEntries([a, b].map(p=> [shaOf(p), fs.statSync(p).size])), 'each file once, no other bytes');
    assert.deepEqual(unheld(D), []);
    // The page hidden (another tab of the browser shown): read in the task that hid it, the record
    // holds the file not hashed yet inline; then its ordinary write, by its hash.
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [X[0]]); await drain(page);
    await loadFiles(page, 'xrd', [X[1]]);
    const recs = putsIn(await hidden(page, false, 'journal'), 'tabs').filter(x=> x.module === 'xrd');
    assert.deepEqual(recs.map(filesIn), [{ module: 'xrd', files: 2, inline: true, b64: true, refs: 1 }], 'written at once, the file not hashed inline');
    await drain(page);
    D = await dumpDb(page);
    assert.deepEqual(D.tabs.filter(r=> r.module === 'xrd').map(filesIn), [{ module: 'xrd', files: 2, inline: false, b64: false, refs: 2 }], 'then by its hashes');
    assert.equal(Object.keys(D.bytes).length, 4);
    assert.deepEqual(unheld(D), []);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a tab just opened, the page reloaded at once: it comes back (v592); another chosen so: on show after the reload, as v592 had it (v593)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 1)); await drain(page);
    await page.click('#nav button[data-tab="home"]');
    // (opened and the page reloaded in one task: no write of its record but the one as the page goes)
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=>{ document.querySelector('.home-card[data-go="gc"]').click(); location.reload(); }).catch(()=>{})]);
    await ready(page); await settle(page);
    assert.deepEqual(await tabLabels(page), ['XRPD · Untitled project*', 'GC · Untitled project']);
    assert.equal(await activeLabel(page), 'GC · Untitled project');
    await page.waitForSelector('#tab-gc.active');
    // (the other tab chosen and the page reloaded in one task: the two records, unchanged but
    // for their being on show, written as the page goes, as v592's tab on show)
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=>{ document.querySelector('#tabBar .ptab .ptab-label').click(); location.reload(); }).catch(()=>{})]);
    await ready(page); await settle(page);
    assert.equal(await activeLabel(page), 'XRPD · Untitled project*');
    await page.waitForSelector('#tab-xrd.active');
    assert.deepEqual((await dumpDb(page)).tabs.sort((a, b)=> a.order - b.order).map(r=> [r.module, r.active]), [['xrd', true], ['gc', false]]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a rename from the list writes the title alone, and brings back no project another page deleted; a connection lost is opened again; a name typed as the list is drawn again is kept', async ()=>{
  const { ctx, page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', env.fx.files.xrd); await saveAs(page, 'R');
    await drain(page);
    const r0 = (await dumpDb(page)).sessions[0];
    await page.click('#nav button[data-tab="projects"]');
    let inp = row(page, 'R').locator('input.proj-rename');
    await inp.fill('R2'); await inp.press('Enter');
    await page.waitForFunction(()=> document.querySelector('#tabBar .ptab').textContent.includes('R2'));
    await drain(page);
    const r1 = (await dumpDb(page)).sessions[0];
    assert.equal(r1.title, 'R2');
    assert.deepEqual([r1.state, r1.refs, r1.createdAt], [r0.state, r0.refs, r0.createdAt]);
    // Another page's list, drawn before this page deletes the project: a rename there brings it not back.
    const p2 = await ctx.newPage();
    await p2.goto(env.base + '/index.html'); await ready(p2); await settle(p2);
    await p2.click('#nav button[data-tab="projects"]'); await p2.waitForSelector('#sessListWrap tr.sess-row');
    await row(page, 'R2').locator('.pr-del').click(); await answer(page, 'ok');
    await drain(page);
    inp = row(p2, 'R2').locator('input.proj-rename');
    await inp.fill('R3'); await inp.press('Enter');
    await p2.waitForSelector('.pwa-confirm.show');
    assert.match((await banner(p2)).text, /“R2” is no longer among your projects: it was deleted in another window/);
    await drain(p2);
    assert.deepEqual((await dumpDb(page)).sessions, []);
    // A connection the browser closed without a word (InvalidStateError): opened again, the write done.
    const done = await page.evaluate(async ()=>{
      const db = await import('./db.js'), tx = IDBDatabase.prototype.transaction;
      let once = true;
      IDBDatabase.prototype.transaction = function(){ if (once){ once = false; throw new DOMException('closed (test)', 'InvalidStateError'); } return tx.apply(this, arguments); };
      try { await db.putTabRec({ id: 'again', module: 'gc', title: 'Again', order: 9, state: db.park({ files: [] }) }); return true; }
      catch(e){ return e.message; }
      finally { IDBDatabase.prototype.transaction = tx; }
    });
    assert.equal(done, true);
    assert.ok((await dumpDb(page)).tabs.some(t=> t.id === 'again'));
    // Another row's name clicked as a rename is written: the list drawn again then keeps that
    // field, focus and text (v526; to v525 the focus was lost, what was typed after too).
    await page.evaluate(async ()=>{
      const db = await import('./db.js');
      for (const [id, title, at] of [['a', 'A', 2], ['b', 'B', 1]]) await db.putProject({ id, module: 'gc', title, state: db.park({ files: [] }), createdAt: at, updatedAt: at });
    });
    await page.click('#nav button[data-tab="projects"]'); await row(page, 'B').waitFor();
    await row(page, 'A').locator('input.proj-rename').fill('A2');
    await row(page, 'B').locator('input.proj-rename').click();
    await row(page, 'A2').waitFor();
    assert.deepEqual(await page.evaluate(()=> [document.activeElement.closest('tr').dataset.id, document.activeElement.value]), ['b', 'B']);
    await page.keyboard.press('End'); await page.keyboard.type('2'); await page.keyboard.press('Enter');
    await row(page, 'B2').waitFor(); await drain(page);
    assert.deepEqual((await dumpDb(page)).sessions.map(r=> r.title).sort(), ['A2', 'B2']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- A save that waits on the database ----
   The database's writes held (helpers.mjs hold): the next file hashed waits for release(), as
   the autosave of files just dropped holds them a second or so for eight big SEM images, the page
   answering meanwhile (v517; to v516 the encoding held the page). */
const press = page => page.evaluate(()=> document.querySelector('.proj-save').click());
const records = async (page, title)=> (await dumpDb(page)).sessions.filter(r=> r.title === title);

test('a save waiting on the database: a second press makes no second project and asks nothing twice; Save as pressed twice makes one copy', async ()=>{
  const { page, errors, close } = await env.page();
  const [s0, s1, s2] = env.fx.files.xrd, s3 = env.fx.put('s03.xrdml', xrdml(3));
  try {
    await openModule(page, 'xrd'); await page.fill('.project-name-input', 'Twice');
    await hold(page); await loadFiles(page, 'xrd', [s0, s1]);
    await press(page); await page.waitForTimeout(100); await press(page);
    await page.waitForTimeout(200); await release(page);
    await page.waitForSelector('.proj-save.is-saved'); await drain(page);
    assert.equal((await records(page, 'Twice')).length, 1, 'two projects of one name');
    // A second tab of that name: the question asked once, its answer the second press's too.
    await openModule(page, 'xrd'); await page.fill('.project-name-input', 'Twice');
    await hold(page); await loadFiles(page, 'xrd', [s2]);
    await press(page); await page.waitForTimeout(100); await press(page);
    await page.waitForSelector('.pwa-confirm.show');
    assert.match((await banner(page)).text, /named “Twice” already exists\. Overwrite it\?/);
    await answer(page, 'x');
    await release(page); await drain(page); await page.waitForTimeout(300);
    assert.equal(await banner(page), null, 'asked again');
    assert.deepEqual((await records(page, 'Twice')).map(r=> r.refs.sort()), [[s0, s1].map(shaOf).sort()]);
    // Save as, its OK pressed twice while the copy waits.
    await hold(page); await loadFiles(page, 'xrd', [s3]);
    await page.click('.proj-saveas'); await page.fill('#projSaveAsInput', 'Copy');
    await page.press('#projSaveAsInput', 'Enter'); await page.press('#projSaveAsInput', 'Enter');
    await page.waitForTimeout(200); await release(page);
    await page.waitForFunction(()=> [...document.querySelectorAll('#tabBar .ptab')].some(t=> t.textContent === 'XRPD · Copy'));
    await drain(page); await page.waitForTimeout(300);
    assert.equal(await banner(page), null);
    assert.equal((await records(page, 'Copy')).length, 1, 'two copies');
    assert.deepEqual(await tabLabels(page), ['XRPD · Twice', 'XRPD · Twice*', 'XRPD · Copy']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('what changes while a save waits stays unsaved: another tab shown then, an edit, a name typed; a close that saves keeps a tab changed meanwhile', async ()=>{
  const { page, errors, close } = await env.page();
  const [s0, s1, s2] = env.fx.files.xrd, s3 = env.fx.put('s03.xrdml', xrdml(3)), s4 = env.fx.put('s04.xrdml', xrdml(4));
  const rec = async title => (await records(page, title))[0];
  const labels = rec => rec.state.files.map(f=> f.label);
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', env.fx.files.gc); await saveAs(page, 'G');
    await relabel(page, 'gc', 'unsaved');
    // Another tab shown while the save waits: that one keeps its change, unsaved, and asks at its close.
    await openModule(page, 'xrd'); await page.fill('.project-name-input', 'A');
    await hold(page); await loadFiles(page, 'xrd', [s0]);
    await press(page); await switchTab(page, 0); await release(page); await drain(page);
    assert.deepEqual(await tabLabels(page), ['GC · G*', 'XRPD · A']);
    await page.locator('#tabBar .ptab').nth(0).locator('.ptab-x').click();
    await page.waitForSelector('.pwa-confirm.show');
    assert.match((await banner(page)).text, /^Save “G” before closing\?/);
    await answer(page, 'x');
    // An edit while the save waits: the record is what the press saw, the tab unsaved; saved again, the edit too.
    await switchTab(page, 1);
    await hold(page); await loadFiles(page, 'xrd', [s1]);
    await press(page); await relabel(page, 'xrd', 'late'); await release(page); await drain(page);
    assert.deepEqual(await tabLabels(page), ['GC · G*', 'XRPD · A*']);
    let r = await rec('A');
    assert.equal(r.state.files.length, 2); assert.notEqual(labels(r)[0], 'late');
    await press(page); await page.waitForSelector('.proj-save.is-saved'); await drain(page);
    assert.equal(labels(await rec('A'))[0], 'late');
    // A name typed while the save waits: the tab's, unsaved; the record keeps the name saved.
    await hold(page); await loadFiles(page, 'xrd', [s2]);
    await press(page); await page.fill('.project-name-input', 'A2'); await release(page); await drain(page);
    assert.deepEqual(await tabLabels(page), ['GC · G*', 'XRPD · A2*']);
    assert.equal((await rec('A')).state.files.length, 3);
    // Closed with Save, an edit made while that save waits: the tab stays, the edit in it, unsaved.
    await hold(page); await loadFiles(page, 'xrd', [s3]);
    await page.locator('#tabBar .ptab').nth(1).locator('.ptab-x').click();
    await page.waitForSelector('.pwa-confirm.show'); await answer(page, 'ok');
    await relabel(page, 'xrd', 'later'); await release(page); await drain(page);
    assert.deepEqual(await tabLabels(page), ['GC · G*', 'XRPD · A2*']);
    r = await rec('A2');
    assert.deepEqual([r.state.files.length, labels(r)[0]], [4, 'late']);
    // Saved, then closed with Save while that save waits: closed, saved.
    await hold(page); await loadFiles(page, 'xrd', [s4]);
    await press(page);
    await page.locator('#tabBar .ptab').nth(1).locator('.ptab-x').click();
    await page.waitForSelector('.pwa-confirm.show'); await answer(page, 'ok');
    await release(page); await drain(page);
    await page.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 1);
    r = await rec('A2');
    assert.deepEqual([r.state.files.length, labels(r)[0]], [5, 'later']);
    assert.equal((await dumpDb(page)).sessions.length, 2);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v593: the page hidden or going writes at once the tabs changed in it since it wrote or read
   their records (tabs.js owed), and those alone. Two pages on one database: a tab changed in the
   first, its record written; the second, which holds it unchanged, hidden and gone, writes
   nothing over it. A project opened in the background from the Projects list, the page reloaded
   in the task that opens it, the writes before it waiting on a file's hash: it comes back. Each
   fails on v592 (the second page's tab on show written over the first's change; the tab opened
   in the background, neither on show nor waiting on the autosave, lost). */
test('two pages on one database: a tab changed and written in the first; the second, holding it unchanged, hidden and gone, writes nothing over it (v593)', async ()=>{
  const { ctx, page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc, errs2 = [];
  try {
    // (the autosave's trailing write done: the record holds the tab's results)
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]);
    await page.waitForTimeout(5600); await drain(page);
    const [r0] = (await dumpDb(page)).tabs;
    const p2 = await ctx.newPage();
    p2.on('pageerror', e=> errs2.push(e.message));
    p2.on('console', m=>{ if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errs2.push(m.text()); });
    await p2.goto(env.base + '/index.html'); await ready(p2); await settle(p2); await drain(p2);
    assert.equal(await fileRows(p2, 'gc'), 1);
    assert.equal((await dumpDb(page)).tabs[0].updatedAt, r0.updatedAt, 'the second page\'s load writes nothing');
    // The first page's change: a file more, its record written by the autosave.
    await loadFiles(page, 'gc', [b]);
    await page.waitForTimeout(5600); await drain(page);
    const [r1] = (await dumpDb(page)).tabs;
    assert.deepEqual(filesIn(r1), { module: 'gc', files: 2, inline: false, b64: false, refs: 2 });
    // The second page hidden and gone (its window closed), its tab on show the one changed.
    const recs = await hidden(p2, true);
    await p2.close();
    assert.deepEqual(recs, [r1], 'the record as the first page wrote it');
    assert.deepEqual((await dumpDb(page)).tabs, [r1]);
    await page.reload(); await ready(page); await settle(page);
    assert.equal(await fileRows(page, 'gc'), 2);
    await same(page, 'gc', [a, b]);
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('a project opened in the background from the Projects list, the page reloaded at once: it comes back (v593)', async ()=>{
  const { page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc;
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]); await saveAs(page, 'P');
    await page.locator('#tabBar .ptab .ptab-x').click();   // (saved: closed at once)
    await page.waitForFunction(()=> !document.querySelector('#tabBar .ptab'));
    await drain(page);
    // Another tab, a file dropped in it whose hash is being taken (held): the writes asked for
    // after wait on it, the tab of the project opened among them.
    await openModule(page, 'gc'); await hold(page); await loadFiles(page, 'gc', [b]);
    await page.click('#nav button[data-tab="projects"]'); await page.waitForSelector('#sessListWrap tr.sess-row');
    // (the page reloaded in the task its tab comes into the bar in)
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=>{
      new MutationObserver((m, o)=>{ if (document.querySelectorAll('#tabBar .ptab').length === 2){ o.disconnect(); location.reload(); } })
        .observe(document.getElementById('tabBar'), { childList: true });
      document.querySelector('#sessListWrap tr.sess-row').querySelectorAll('td')[3].click();
    })]);
    await ready(page); await settle(page);
    assert.deepEqual(await tabLabels(page), ['GC · Untitled project*', 'GC · P']);
    await switchTab(page, 1);
    assert.equal(await fileRows(page, 'gc'), 1);
    await same(page, 'gc', [a]);
    await page.waitForSelector('.proj-save.is-saved');
    await switchTab(page, 0);
    await same(page, 'gc', [b]);
    await drain(page);
    assert.deepEqual(unheld(await dumpDb(page)), []);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v595: a tab closed, its record's delete waiting on a write asked for before it (a file's hash
   being taken, held). The page reloaded in the task of the close: deleted at once as the page goes
   (db.js deleteTabRecsNow), gone after the reload and after the next, its bytes swept. The page
   hidden (read in the task that hid it): deleted at once, and its own write asked for before the
   close, made once the hash is taken, not made after it. The connection lost as the page goes (a
   transaction refused): kept in this window's sessionStorage, deleted by the next load before it
   restores the tabs. Fails on v594 (the delete never made: the tab back after the reload). */
test('a tab closed and the page reloaded or hidden at once, its delete waiting on a file\'s hash: gone, its bytes swept; the connection lost then, deleted by the next load (v595)', async ()=>{
  const { page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc, [x] = env.fx.files.xrd;
  const reload = async ()=>{ await page.reload(); await ready(page); await settle(page); };
  // The XRPD tab and its file alone, in the bar and in the store, no GC file's bytes there.
  const xrdAlone = async what =>{
    await drain(page);
    const D = await dumpDb(page);
    assert.deepEqual([await tabLabels(page), D.tabs.map(r=> r.module)], [['XRPD · Untitled project*'], ['xrd']], what);
    assert.deepEqual(D.bytes, { [shaOf(x)]: fs.statSync(x).size }, what + ': the bytes');
    assert.deepEqual(unheld(D), []);
  };
  // (a GC tab whose first file's hash is held: its write, and those asked for after it, wait on
  // it; the tab's close asked, its id)
  const gcHeld = async ()=>{
    await openModule(page, 'gc'); await hold(page); await loadFiles(page, 'gc', [b]);
    const id = await page.evaluate(async ()=> (await import('./tabs.js')).activeTab().id);
    await page.locator('#tabBar .ptab').nth(1).locator('.ptab-x').click();
    await page.waitForSelector('.pwa-confirm.show');
    return id;
  };
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]); await drain(page);
    await openModule(page, 'xrd'); await hold(page); await loadFiles(page, 'xrd', [x]);
    // The GC tab closed ("Don't save") and the page reloaded in that task.
    await page.locator('#tabBar .ptab').nth(0).locator('.ptab-x').click();
    await page.waitForSelector('.pwa-confirm.show');
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=>{ document.querySelector('.pwa-confirm.show .btn:not(.primary)').click(); location.reload(); })]);
    await ready(page); await settle(page);
    assert.equal(await fileRows(page, 'xrd'), 1);
    await xrdAlone('after the reload');
    await reload();
    await xrdAlone('after the next reload');

    // The page hidden: its delete at once; the hash then taken: the closed tab's write asked for
    // before the close not made (no record of it put again).
    const g2 = await gcHeld();
    await page.evaluate(()=>{
      const put = IDBObjectStore.prototype.put;
      window.__puts = [];
      IDBObjectStore.prototype.put = function(v){ if (this.name === 'tabs') window.__puts.push(v.id); return put.apply(this, arguments); };
      document.querySelector('.pwa-confirm.show .btn:not(.primary)').click();
    });
    await settle(page);
    assert.deepEqual(deletesIn(await hidden(page, false, 'journal'), 'tabs'), [g2], 'deleted in the task that hid the page');
    await release(page); await drain(page);
    assert.ok(!(await page.evaluate(()=> window.__puts)).includes(g2), 'its write asked for before the close not made');
    await xrdAlone('hidden');
    await reload();
    await xrdAlone('hidden, after a reload');

    // The connection lost as the page goes: kept for the next load, which deletes it first.
    const g3 = await gcHeld();
    await page.addInitScript(()=>{ window.__went = window.sessionStorage.getItem('datatreat-journal'); });
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=>{
      IDBDatabase.prototype.transaction = ()=>{ throw new DOMException('The database connection is closing.', 'InvalidStateError'); };
      document.querySelector('.pwa-confirm.show .btn:not(.primary)').click(); location.reload();
    })]);
    await ready(page); await settle(page);
    assert.deepEqual(deletesIn(JSON.parse(await page.evaluate(()=> window.__went)), 'tabs'), [g3], 'kept in sessionStorage as the page went');
    await xrdAlone('the connection lost');
    await reload();
    await xrdAlone('the connection lost, after the next reload');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v596: a project deleted, its delete waiting on a write asked for before it (a file's hash being
   taken, held), as v595's tab closed. Deleted from the Projects list with its tab open, the page
   reloaded in that task: deleted at once as the page goes (db.js deleteProjectsNow), its tab closed
   in the task its delete is asked in, both gone after the reload and after the next, its file's
   bytes swept. Two deleted together (Delete selected) and the page hidden (read in the task that
   hid it): both deleted at once, a write of one asked for before their delete, made once the hash
   is taken, not made after it. One deleted from its bar, the connection lost as the page goes:
   kept in this window's sessionStorage, deleted by the next load before it draws the list, its tab
   too. Fails on v595 (the delete never made: the project and its tab back after the reload). */
test('a project deleted and the page reloaded or hidden at once, its delete waiting on a file\'s hash: gone, its tab too; the connection lost then, deleted by the next load before the list is drawn (v596)', async ()=>{
  const { page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc, [x, y] = env.fx.files.xrd;
  const reload = async ()=>{ await page.reload(); await ready(page); await settle(page); };
  // The projects in the list as the load drew it and in the store, `names`; the tabs, `labels`.
  const left = async (names, labels, what)=>{
    await page.waitForFunction(()=> document.getElementById('sessListWrap').children.length);
    const drawn = await page.$$eval('#sessListWrap input.proj-rename', s=> s.map(e=> e.value));
    await drain(page);
    const D = await dumpDb(page);
    assert.deepEqual([drawn, D.sessions.map(r=> r.title).sort(), await tabLabels(page)], [names, names, labels], what);
    assert.deepEqual(unheld(D), []);
    return D;
  };
  // (the banner answered and the page reloaded in that task; `lost`, every transaction refused then)
  const okReload = lost => Promise.all([page.waitForEvent('load'), page.evaluate(lost=>{
    if (lost) IDBDatabase.prototype.transaction = ()=>{ throw new DOMException('The database connection is closing.', 'InvalidStateError'); };
    document.querySelector('.pwa-confirm.show .btn.primary').click(); location.reload();
  }, lost)]);
  const G = ['GC · Untitled project*'], GX = [...G, 'XRPD · Untitled project*'];
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]); await saveAs(page, 'P');
    await page.evaluate(async ()=>{
      const db = await import('./db.js');
      for (const [id, title, at] of [['q', 'Q', 3], ['s', 'S', 2], ['t', 'T', 1]]) await db.putProject({ id, module: 'gc', title, state: db.park({ files: [] }), createdAt: at, updatedAt: at });
    });
    // Another tab, a file dropped in it whose hash is held: the writes asked for after it wait on it.
    await openModule(page, 'gc'); await hold(page); await loadFiles(page, 'gc', [b]);
    // P deleted from the list, its tab open, and the page reloaded in the task of the answer.
    await page.click('#nav button[data-tab="projects"]'); await row(page, 'P').locator('.pr-del').click();
    await page.waitForSelector('.pwa-confirm.show');
    await okReload(false);
    await ready(page); await settle(page);
    const D = await left(['Q', 'S', 'T'], G, 'after the reload');
    assert.deepEqual(D.bytes, { [shaOf(b)]: fs.statSync(b).size }, 'P\'s file swept');
    await reload();
    await left(['Q', 'S', 'T'], G, 'after the next reload');

    // Q and S deleted together and the page hidden: both deleted at once; the hash then taken, a
    // write of Q asked for before their delete not made after it.
    await openModule(page, 'xrd'); await hold(page); await loadFiles(page, 'xrd', [x]);
    await page.click('#nav button[data-tab="projects"]');
    for (const n of ['Q', 'S']) await row(page, n).locator('.sess-check').click();
    await page.click('#sessDeleteSelected'); await page.waitForSelector('.pwa-confirm.show');
    await page.evaluate(async ()=>{
      const db = await import('./db.js'), put = IDBObjectStore.prototype.put;
      window.__puts = [];
      IDBObjectStore.prototype.put = function(v){ if (this.name === 'sessions') window.__puts.push(v.id); return put.apply(this, arguments); };
      db.putProject({ id: 'q', module: 'gc', title: 'Q', state: db.park({ files: [] }), createdAt: 3, updatedAt: 4 });
      document.querySelector('.pwa-confirm.show .btn.primary').click();
    });
    assert.deepEqual(deletesIn(await hidden(page, false, 'journal'), 'sessions').sort(), ['q', 's'], 'deleted in the task that hid the page');
    await release(page); await drain(page);
    assert.deepEqual(await page.evaluate(()=> window.__puts), [], 'the write asked for before their delete not made');
    assert.deepEqual((await dumpDb(page)).sessions.map(r=> r.title), ['T']);
    await reload();
    await left(['T'], GX, 'hidden, after a reload');

    // R deleted from its bar, the connection lost as the page goes: kept for the next load, which
    // deletes it before it draws the list (and its tab, closed with it, before it restores the tabs).
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]); await saveAs(page, 'R');
    const rid = await page.evaluate(async ()=> (await import('./tabs.js')).activeTab().projectId);
    await switchTab(page, 1); await hold(page); await loadFiles(page, 'xrd', [y]);
    await switchTab(page, 2); await page.click('.proj-del'); await page.waitForSelector('.pwa-confirm.show');
    await page.addInitScript(()=>{ window.__gone = window.sessionStorage.getItem('datatreat-journal'); });
    await okReload(true);
    await ready(page); await settle(page);
    assert.deepEqual(deletesIn(JSON.parse(await page.evaluate(()=> window.__gone)), 'sessions'), [rid], 'kept in sessionStorage as the page went');
    await left(['T'], GX, 'the connection lost');
    await reload();
    await left(['T'], GX, 'the connection lost, after the next reload');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v596: what this window kept as it went (a tab's being on show, its write not done: to v597 in
   sessionStorage, WENT_KEY; from v598 in the journal), the next load gone too while it reads the
   records (its database held, as an upgrade an older window holds back): kept as that load goes,
   taken by the one after it, written (to v595 removed as the load began: lost, the tab on show the
   records' first). Fails on v595. */
test('the page gone while its load reads the records: what the window kept as it went before is kept for the next load (v596)', async ()=>{
  const { ctx, page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc, [x] = env.fx.files.xrd;
  const XR = 'XRPD · Untitled project*';
  try {
    // (a load flagged: its database never opened)
    await page.addInitScript(()=>{
      if (!window.sessionStorage.getItem('test-held')) return;
      window.sessionStorage.removeItem('test-held');
      indexedDB.open = ()=>{ window.__reading = true; return {}; };
    });
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]);
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [x]);
    // A third tab whose file's hash is held: the writes asked for after it wait on it. The XRPD tab
    // chosen and the page reloaded in that task: kept on show as it went, no record on show (the
    // third tab's written at once as it went, not on show; the XRPD tab's write not done).
    await openModule(page, 'gc'); await hold(page); await loadFiles(page, 'gc', [b]);
    const onShow = async ()=> (await dumpDb(page)).tabs.sort((p, q)=> p.order - q.order).map(r=> [r.module, r.active]);
    assert.deepEqual(await onShow(), [['gc', false], ['xrd', false], ['gc', true]]);
    const xid = await page.evaluate(async ()=> (await import('./tabs.js')).TABS[1].id);
    // (its being on show kept in the journal, v598: read from another page of the context)
    const probe = await ctx.newPage(); await probe.goto(env.base + '/manifest.webmanifest');
    const keptOn = async ()=> (await dumpDb(probe)).journal.some(e=> e.op === 'patch' && e.id === xid && e.fields.active === true);
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=>{
      window.sessionStorage.setItem('test-held', '1');
      document.querySelectorAll('#tabBar .ptab .ptab-label')[1].click(); location.reload();
    })]);
    await page.waitForFunction(()=> window.__reading);
    assert.equal(await keptOn(), true, 'kept as the page went, while the load reads the records');
    // That load gone while it reads the records: kept, taken by the next.
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=> location.reload())]);
    await ready(page); await settle(page);
    assert.equal(await activeLabel(page), XR);
    await drain(page);
    assert.deepEqual(await onShow(), [['gc', false], ['xrd', true], ['gc', false]], 'written');
    assert.deepEqual((await dumpDb(page)).journal, [], 'let go once written');
    await page.reload(); await ready(page); await settle(page);
    assert.equal(await activeLabel(page), XR);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v597: a project whose delete the browser's storage refuses (forced: its transaction aborted, as by
   a disk error) stays, said so, and its tab, closed in the task the delete is asked in (v596), comes
   back as it was: in its place in the bar, with its state and its unsaved mark, on show again where
   it was. Deleted from the Projects list, from its bar, and with Delete selected beside another
   project, which is deleted. Nothing deletes it after (the page going, the next load), and no
   rejection goes unhandled. Fails on v596 (the tab lost, an unhandled rejection, nothing said). */
test('a project whose delete is refused: kept and said so, its tab back as it was; from the list, from its bar, with Delete selected (v597)', async ()=>{
  const { page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc, [x] = env.fx.files.xrd;
  const P = 'GC · P*', bar = ['XRPD · Untitled project*', P, 'GC · Untitled project*'];
  const label = ()=> page.locator('#gcFileTableWrap .file-label').first().inputValue();
  // (P's delete refused, said; then the bar as it was, `shown` on show (null: the Projects list),
  // P's tab holding its file and its label, P among the projects stored, `names` in the list)
  const asItWas = async (shown, names, what)=>{
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, '“P” was not deleted: this browser\'s storage refused it. Its tab is back as it was.', what);
    await answer(page, 'ok');
    assert.deepEqual([await tabLabels(page), await activeLabel(page)], [bar, shown], what);
    if (!shown) await page.waitForFunction(n=> [...document.querySelectorAll('#sessListWrap input.proj-rename')].map(e=> e.value).sort().join() === n, names.join());
    await switchTab(page, 1);
    assert.deepEqual([await fileRows(page, 'gc'), await label(), await activeLabel(page)], [1, 'L1', P], what + ': its state');
    await drain(page);
    const D = await dumpDb(page);
    assert.deepEqual(D.sessions.map(r=> r.title).sort(), names, what + ': stored');
    assert.deepEqual(D.tabs.filter(r=> r.title === 'P').map(r=> [r.dirty, r.order]), [[true, 1]], what + ': its record');
    assert.deepEqual(unheld(D), []);
  };
  try {
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [x]);
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]); await saveAs(page, 'P');
    await relabel(page, 'gc', 'L1');
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [b]);
    const pid = await page.evaluate(async ()=> (await import('./tabs.js')).TABS[1].projectId);
    // (every delete of P's record refused: its transaction aborted)
    await page.evaluate(pid=>{
      const del = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function(k){ if (this.name === 'sessions' && k === pid) throw new DOMException('refused (test)', 'UnknownError'); return del.apply(this, arguments); };
    }, pid);
    // From the list (P not on show).
    await page.click('#nav button[data-tab="projects"]'); await row(page, 'P').locator('.pr-del').click();
    await answer(page, 'ok');
    await asItWas(null, ['P'], 'from the list');
    // From its bar (P on show: on show again).
    await page.click('.proj-del'); await answer(page, 'ok');
    await asItWas(P, ['P'], 'from its bar');
    // Delete selected, P and Q: Q deleted, P kept (P not on show).
    await page.evaluate(async ()=>{ const db = await import('./db.js'); await db.putProject({ id: 'q', module: 'gc', title: 'Q', state: db.park({ files: [] }), createdAt: 1, updatedAt: 1 }); });
    await switchTab(page, 2); await page.click('#nav button[data-tab="projects"]');
    for (const n of ['P', 'Q']) await row(page, n).locator('.sess-check').click();
    await page.click('#sessDeleteSelected'); await answer(page, 'ok');
    await asItWas(null, ['P'], 'Delete selected');
    // Nothing deletes it after: the page gone (its deletes at once) and the next load.
    await page.reload(); await ready(page); await settle(page);
    assert.deepEqual(await tabLabels(page), bar);
    await page.waitForFunction(()=> document.querySelectorAll('#sessListWrap input.proj-rename').length);
    await switchTab(page, 1);
    assert.deepEqual([await fileRows(page, 'gc'), await label()], [1, 'L1'], 'after a reload');
    await drain(page);
    assert.deepEqual((await dumpDb(page)).sessions.map(r=> r.title), ['P'], 'after a reload: stored');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v597: a project's save, a rename from the Projects list and an import, each waiting on a file's
   hash (held, as above), the page reloaded or hidden then: written at once as the page goes or is
   hidden (db.js putProjectsNow), a file not hashed yet in the record itself, written again by its
   hash as the next page reads the projects (rehashProject); the save's tab saved with it (its
   project, no "*"); a rename alone (it reads the record first) kept for the next load (to v597 in the
   window's sessionStorage, from v598 in the journal) and made by it before it draws the list, its tab
   renamed in the task it is asked in;
   a rename asked for after a save not done yet made with that save, the save's name not put back.
   An older write never made after: the save's own, held, not made once the hash is taken. Each fails
   on v596 (the save, the name, the import lost; the tab back unsaved). */
test('a save, a rename from the list and an import waiting on a file\'s hash, the page reloaded or hidden then: kept, the save\'s tab saved (v597)', async ()=>{
  const { page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc, [x, y, z] = env.fx.files.xrd;
  const reload = async ()=>{ await Promise.all([page.waitForEvent('load'), page.evaluate(()=> location.reload())]); await ready(page); await settle(page); };
  // (the next read of the projects ended, a task on: a save's, its write asked for by then)
  const pressRead = async ()=>{
    await page.evaluate(()=>{
      const tx = IDBDatabase.prototype.transaction;
      window.__read = false;
      IDBDatabase.prototype.transaction = function(stores, mode){
        const t = tx.apply(this, arguments);
        if (stores === 'sessions' && mode === 'readonly'){ IDBDatabase.prototype.transaction = tx; t.addEventListener('complete', ()=> setTimeout(()=>{ window.__read = true; }, 0)); }
        return t;
      };
    });
    await press(page); await page.waitForFunction(()=> window.__read);
  };
  // (a project of the list renamed and the page reloaded in that task)
  const renameReload = async (from, to)=>{
    await page.click('#nav button[data-tab="projects"]'); await row(page, from).waitFor();
    // (what the page puts in the journal as it goes kept for the next load to read: __named)
    await Promise.all([page.waitForEvent('load'), page.evaluate(([from, to])=>{
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function(v){
        if (this.name === 'journal') window.sessionStorage.setItem('test-journal', JSON.stringify([...JSON.parse(window.sessionStorage.getItem('test-journal') || '[]'), v]));
        return put.apply(this, arguments);
      };
      const inp = [...document.querySelectorAll('#sessListWrap input.proj-rename')].find(e=> e.value === from);
      inp.focus(); inp.value = to; inp.blur(); location.reload();
    }, [from, to])]);
    await ready(page); await settle(page);
  };
  const by = (D, title)=> D.sessions.filter(r=> r.title === title);
  const hashed = { module: 'gc', files: 1, inline: false, b64: false, refs: 1 };
  try {
    await page.addInitScript(()=>{ window.__named = window.sessionStorage.getItem('test-journal'); window.sessionStorage.removeItem('test-journal'); });
    const named = async ()=> JSON.parse(await page.evaluate(()=> window.__named)).filter(e=> e.op === 'patch' && e.store === 'sessions').map(e=> [e.id, e.fields.title]);
    // Saved, its own file's hash held, the page reloaded: S written inline as the page went, then by
    // its hash; its tab back saved, S's.
    await openModule(page, 'gc'); await hold(page); await loadFiles(page, 'gc', [a]); await page.fill('.project-name-input', 'S');
    await pressRead();
    await reload();
    assert.deepEqual(await tabLabels(page), ['GC · S'], 'the save\'s tab saved');
    await page.waitForSelector('.proj-save.is-saved');
    await page.waitForFunction(()=> document.querySelectorAll('#sessListWrap input.proj-rename').length);
    await drain(page);
    let D = await dumpDb(page);
    assert.deepEqual(D.sessions.map(r=> [r.title, filesIn(r)]), [['S', hashed]], 'S stored, by its hash');
    const sid = D.sessions[0].id;
    assert.deepEqual(D.tabs.map(r=> [r.projectId, r.dirty]), [[sid, false]]);
    assert.deepEqual(D.bytes, { [shaOf(a)]: fs.statSync(a).size });
    assert.deepEqual(unheld(D), []);
    await same(page, 'gc', [a]);

    // Saved, the page hidden: S2 written in the task that hid it, inline, its tab saved; the hash
    // then taken, the save's own write, asked for before, not made (one write after, by its hash).
    await openModule(page, 'gc'); await hold(page); await loadFiles(page, 'gc', [b]); await page.fill('.project-name-input', 'S2');
    await pressRead();
    const H = putsIn(await hidden(page, false, 'journal'), 'sessions').filter(r=> r.title === 'S2');
    assert.deepEqual(H.map(filesIn), [{ module: 'gc', files: 1, inline: true, b64: true, refs: 0 }], 'written in the task that hid the page');
    assert.deepEqual(await tabLabels(page), ['GC · S', 'GC · S2'], 'its tab saved');
    await page.evaluate(()=>{
      const put = IDBObjectStore.prototype.put;
      window.__puts = [];
      IDBObjectStore.prototype.put = function(v){ if (this.name === 'sessions') window.__puts.push(v.title); return put.apply(this, arguments); };
    });
    await release(page); await drain(page);
    assert.deepEqual(await page.evaluate(()=> window.__puts), ['S2'], 'one write after, the one asked for after it');
    D = await dumpDb(page);
    assert.deepEqual(by(D, 'S2').map(filesIn), [hashed], 'then by its hash');
    assert.equal(D.tabs.find(r=> r.title === 'S2').projectId, H[0].id);

    // S renamed in the list, a write held: kept in the journal as the page went, made by the next
    // load before it draws the list; its tab renamed, saved.
    await openModule(page, 'xrd'); await hold(page); await loadFiles(page, 'xrd', [x]);
    await renameReload('S', 'S3');
    assert.deepEqual(await named(), [[sid, 'S3']], 'kept in the journal');
    await page.waitForFunction(()=> document.querySelectorAll('#sessListWrap input.proj-rename').length);
    assert.deepEqual(await page.$$eval('#sessListWrap input.proj-rename', s=> s.map(e=> e.value).sort()), ['S2', 'S3'], 'the list as the load drew it');
    assert.deepEqual(await tabLabels(page), ['GC · S3', 'GC · S2', 'XRPD · Untitled project*']);
    await drain(page);
    assert.deepEqual((await dumpDb(page)).sessions.map(r=> r.title).sort(), ['S2', 'S3']);
    assert.deepEqual((await dumpDb(page)).journal, [], 'let go once made');

    // S3 changed and saved, then renamed in the list, both waiting: written as the page went, the
    // save then the rename (v599: its own write, to v598 merged into the save's); its state the
    // save's, its name the rename's; its tab S4, saved. (the page reloaded on the Projects list
    // shows it again, v614: the XRPD tab shown from it)
    await switchTab(page, 2); await hold(page); await loadFiles(page, 'xrd', [y]);
    await switchTab(page, 0); await relabel(page, 'gc', 'L2');
    await pressRead();
    await renameReload('S3', 'S4');
    assert.deepEqual(await named(), [[sid, 'S4']], 'the rename, after the save');
    assert.deepEqual(await tabLabels(page), ['GC · S4', 'GC · S2', 'XRPD · Untitled project*']);
    await drain(page);
    D = await dumpDb(page);
    assert.deepEqual(by(D, 'S4').map(r=> [r.id, /"L2"/.test(JSON.stringify(r.state))]), [[sid, true]], 'the save\'s state, the rename\'s name');
    assert.deepEqual(D.tabs.filter(r=> r.projectId === sid).map(r=> [r.title, r.dirty]), [['S4', false]]);
    await switchTab(page, 0);
    await page.waitForSelector('.proj-save.is-saved');
    assert.equal(await page.locator('#gcFileTableWrap .file-label').first().inputValue(), 'L2');

    // An import, a write held, the page reloaded in the task its question is answered in: written
    // inline as the page went, then by its hash; its file back, byte for byte.
    const { signature: _sig, ...o } = (await exportProject(page)).obj;
    const file = projectFile(env, 'I.json', { ...o, title: 'Imported' });
    await switchTab(page, 2); await hold(page); await loadFiles(page, 'xrd', [z]);
    await page.click('#nav button[data-tab="projects"]');
    await page.setInputFiles('#sessImportFile', file); await page.waitForSelector('.pwa-confirm.show');
    await Promise.all([page.waitForEvent('load'), page.evaluate(()=>{ document.querySelector('.pwa-confirm.show .btn.primary').click(); location.reload(); })]);
    await ready(page); await settle(page);
    await page.waitForFunction(()=> document.querySelectorAll('#sessListWrap input.proj-rename').length);
    assert.deepEqual(await page.$$eval('#sessListWrap input.proj-rename', s=> s.map(e=> e.value).sort()), ['Imported', 'S2', 'S4']);
    await drain(page);
    D = await dumpDb(page);
    assert.deepEqual(by(D, 'Imported').map(filesIn), [hashed], 'imported, by its hash');
    assert.deepEqual(unheld(D), []);
    await openProject(page, 'gc', 'Imported');
    await same(page, 'gc', [a]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- v598: two windows writing one record ----
   The user's rule (db.js): each record carries the time of the latest change it holds and the
   version of the app that wrote it; the newer version wins, else the later change, a write that
   loses not made. Two pages on one database: the page that lost keeps its changes, its tab in
   conflict (a dot on it, its reason in its tooltip), its changes kept in the journal in place of its
   record, said by a banner at its Save, its close and its window's close, a Save as or a discard
   alone ending it; what is written at once as a page goes is put in the journal and applied by the
   rule after; a delete loses to a later change; the sweep keeps the bytes a window open holds (a SEM
   tab asleep's history); a write made at once puts no bytes the store holds. Each fails on v597. */
// A second window of the app on the page's database (its dialogs auto-dismissed: Playwright's, none listened to).
async function second(ctx){
  const errors = [], page = await ctx.newPage();
  page.on('pageerror', e=> errors.push('pageerror: ' + e.message));
  page.on('console', m=>{ if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(env.base + '/index.html'); await ready(page); await settle(page);
  return { page, errors };
}
// (the app's version, its footer's number)
const versionOf = page => page.evaluate(()=> +document.querySelector('.app-version').textContent.slice(1));
let _fresh = 0;
const fresh = ()=> env.fx.put('fresh' + (++_fresh) + '.xrdml', xrdml(30 + _fresh));
const gcLabel = page => page.locator('#gcFileTableWrap .file-label').first().inputValue();
const holds = (r, v)=> !!r && JSON.stringify(r.state).includes('"' + v + '"');
const dot = (page, i)=> page.locator('#tabBar .ptab').nth(i).locator('.ptab-conflict').count();
const conflicts = async page => (await dumpDb(page)).journal.filter(e=> e.op === 'conflict');
// (the tab on show written at once, the autosave's trailing write not waited for, and done; after a label changed)
const written = async page =>{ await page.evaluate(async ()=>{ const T = await import('./tabs.js'); T.persistTab(T.activeTab()); }); await drain(page); };
const change = async (page, mod, v)=>{ await relabel(page, mod, v); await written(page); };
// (B's change of its tab iB, its write held behind a file's hash in B's XRPD tab; then A's change of
// it, iA there, later, written; B's write let go: it loses)
async function lose(A, iA, B, iB, la, lb){
  await switchTab(B, (await tabLabels(B)).findIndex(l=> l.startsWith('XRPD'))); await hold(B); await loadFiles(B, 'xrd', [fresh()]);
  await switchTab(B, iB); await relabel(B, 'gc', lb);
  await B.evaluate(async ()=>{ const T = await import('./tabs.js'); T.persistTab(T.activeTab()); });
  await switchTab(A, iA); await change(A, 'gc', la);
  await release(B); await drain(B);
}
const TIME = name => `“${name}”: the changes made here are not saved: it was changed in another window since this one opened it. Save them as a new project to keep them.`;
const TIME_BTNS = ['Discard and load most recent save', 'Save as', 'Cancel'];
// (a Save as of the banner's: its name, OK, the copy's tab opened)
async function saveCopy(page, name){
  await page.waitForSelector('#projSaveAsModal[style*="flex"]');
  await page.fill('#projSaveAsInput', name); await page.click('#projSaveAsOk');
  await page.waitForFunction(n=> [...document.querySelectorAll('#tabBar .ptab')].some(t=> t.textContent.startsWith('GC · ' + n)), name);
  await settle(page);
}

test('two windows, one tab: the first change saved wins; the window that started from the copy it superseded keeps its changes in conflict, said at its Save: ×, every Save again, Discard and load most recent save, Save as (v598-v599)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  const recX = async ()=> (await dumpDb(A)).tabs.find(r=> r.module === 'gc');
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [env.fx.files.gc[0]]); await saveAs(A, 'P');
    await openModule(A, 'xrd'); await drain(A);
    const { page: B, errors: errs2 } = await second(ctx);
    // B's change saved first, A's, on the copy read before it, after: B's kept (v599: to v598 the
    // later change won), A in conflict; discarded, A has B's.
    await switchTab(B, 0); await change(B, 'gc', 'B0');
    await switchTab(A, 0); await change(A, 'gc', 'A0');
    assert.ok(holds(await recX(), 'B0'), 'the first saved kept');
    assert.deepEqual([await gcLabel(A), await dot(A, 0)], ['A0', 1]);
    await A.click('.proj-save'); await answer(A, 'alt');
    await A.waitForFunction(()=> !document.querySelector('#tabBar .ptab-conflict'));
    await settle(A);
    assert.equal(await gcLabel(A), 'B0');
    // B's change, its write held, A's after, written first: A's kept; B keeps its changes, its tab
    // marked, nothing said.
    await lose(A, 0, B, 0, 'A1', 'B1');
    assert.ok(holds(await recX(), 'A1'), 'the later change kept');
    assert.deepEqual([await gcLabel(B), await dot(B, 0), await dot(B, 1)], ['B1', 1, 0]);
    assert.match(await B.locator('#tabBar .ptab').first().getAttribute('title'), /· not saved: changed in another window$/);
    assert.equal(await banner(B), null, 'an autosave that loses says nothing');
    // Its Save: said; × keeps its changes, written as its conflict, not over the record; every Save says it again.
    await B.click('.proj-save');
    assert.deepEqual(await banner(B), { text: TIME('P'), buttons: TIME_BTNS });
    await answer(B, 'x');
    await change(B, 'gc', 'B2');
    assert.ok(holds(await recX(), 'A1'), 'its autosaves write nothing over it');
    assert.deepEqual((await conflicts(A)).map(e=> holds(e.rec, 'B2')), [true], 'kept as its conflict');
    await B.click('.proj-save');
    assert.equal((await banner(B)).text, TIME('P'), 'a Save again: said again');
    assert.equal((await dumpDb(A)).sessions.filter(r=> holds(r, 'B2')).length, 0, 'nothing saved');
    // Discard and load most recent save: A's, the conflict over.
    await answer(B, 'alt');
    await B.waitForFunction(()=> !document.querySelector('#tabBar .ptab-conflict'));
    await settle(B);
    assert.equal(await gcLabel(B), 'A1');
    assert.deepEqual(await conflicts(A), []);
    // Save as: B's changes a new project; its tab given A's.
    await lose(A, 0, B, 0, 'A3', 'B3');
    await B.click('.proj-save'); await answer(B, 'ok');
    await saveCopy(B, 'P from B');
    await drain(B);
    const D = await dumpDb(A);
    assert.ok(holds(D.sessions.find(r=> r.title === 'P from B'), 'B3'), 'the copy holds B\'s changes');
    assert.ok(holds(D.tabs.find(r=> r.id === (D.tabs.find(r=> holds(r, 'A3')) || {}).id), 'A3'), 'the record A\'s');
    assert.deepEqual(D.journal, []);
    await switchTab(B, 0);
    assert.deepEqual([await gcLabel(B), await dot(B, 0)], ['A3', 0]);
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('a window in conflict reloaded: the browser asks first, its changes and its conflict back; a write made as the page went that loses: kept so, back after the reload (v598)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  const recX = async ()=> (await dumpDb(A)).tabs.find(r=> r.module === 'gc');
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [env.fx.files.gc[0]]); await saveAs(A, 'P');
    await openModule(A, 'xrd'); await drain(A);
    const { page: B, errors: errs2 } = await second(ctx);
    await lose(A, 0, B, 0, 'A1', 'B1');
    // Reloaded: the browser's question first (left), then its changes, its mark, said at its Save.
    const asked = [];
    B.on('dialog', d=>{ asked.push(d.type()); d.accept(); });
    await B.reload(); await ready(B); await settle(B);
    assert.deepEqual(asked, ['beforeunload']);
    await switchTab(B, 0);
    assert.deepEqual([await gcLabel(B), await dot(B, 0)], ['B1', 1]);
    assert.ok(holds(await recX(), 'A1'));
    await B.click('.proj-save');
    assert.equal((await banner(B)).text, TIME('P'));
    await answer(B, 'alt');
    await B.waitForFunction(()=> !document.querySelector('#tabBar .ptab-conflict'));
    assert.equal(await gcLabel(B), 'A1');
    // B's change, its write held, A's later one written, B reloaded: B's written at once as it went,
    // in the journal; it loses as the next load applies it: kept as B's conflict, back so.
    await switchTab(B, 1); await hold(B); await loadFiles(B, 'xrd', [fresh()]);
    await switchTab(B, 0); await relabel(B, 'gc', 'B2');
    await B.evaluate(async ()=>{ const T = await import('./tabs.js'); T.persistTab(T.activeTab()); });
    await change(A, 'gc', 'A2');
    await B.reload(); await ready(B); await settle(B);
    assert.deepEqual(asked, ['beforeunload'], 'not asked: no conflict yet');
    await switchTab(B, 0);
    assert.deepEqual([await gcLabel(B), await dot(B, 0)], ['B2', 1]);
    assert.ok(holds(await recX(), 'A2'), 'the later change kept');
    await B.click('.proj-save');
    assert.equal((await banner(B)).text, TIME('P'));
    await answer(B, 'x');
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('a record a newer version of the app wrote is never written over, of the revision read too; an older version\'s is: Discard, update, and load most recent save; Save as and update (v598)', async ()=>{
  const { page, errors, close } = await env.page();
  const rec = async ()=> (await dumpDb(page)).tabs.find(r=> r.module === 'gc');
  // (the GC tab's record as another version of the app wrote it, of the revision the page read: its version, a label)
  const another = async (appVer, label)=>{
    const r = await rec();
    r.state.files[0].label = label;
    await page.evaluate(r=> new Promise((res, rej)=>{
      const q = indexedDB.open('datatreat');
      q.onsuccess = ()=>{ const t = q.result.transaction('tabs', 'readwrite'); t.objectStore('tabs').put(r); t.oncomplete = ()=>{ q.result.close(); res(); }; t.onerror = ()=> rej(t.error); };
    }), { ...r, appVer });
  };
  const V = '“P”: the changes made here are not saved: it was saved by a newer version of DataTreat. Save them as a new project to keep them.';
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[0]]); await saveAs(page, 'P');
    await drain(page);
    const ver = await versionOf(page);
    // An older version's: written over.
    await another(ver - 2, 'OLD');
    await change(page, 'gc', 'mine1');
    assert.deepEqual([holds(await rec(), 'mine1'), (await rec()).appVer], [true, ver]);
    // A newer version's: kept; the tab in conflict, by version.
    await another(ver + 1, 'NEW');
    await change(page, 'gc', 'mine2');
    assert.ok(holds(await rec(), 'NEW'));
    assert.equal(await dot(page, 0), 1);
    assert.match(await page.locator('#tabBar .ptab').first().getAttribute('title'), /· not saved: saved by a newer version of DataTreat$/);
    await page.click('.proj-save');
    assert.deepEqual(await banner(page), { text: V, buttons: ['Discard, update, and load most recent save', 'Save as and update', 'Cancel'] });
    // Discard, update, and load most recent save: the app reloaded (no service worker here), the tab its record's.
    await Promise.all([page.waitForEvent('load'), page.click('.pwa-confirm.show .btn:not(.primary)')]);
    await ready(page); await settle(page);
    assert.deepEqual([await gcLabel(page), await dot(page, 0)], ['NEW', 0]);
    assert.deepEqual(await conflicts(page), []);
    // Save as and update: the copy written, then reloaded; the tab its record's, the copy its changes.
    await change(page, 'gc', 'mine3');
    assert.equal(await dot(page, 0), 1);
    await page.click('.proj-save'); await answer(page, 'ok');
    await page.waitForSelector('#projSaveAsModal[style*="flex"]');
    await page.fill('#projSaveAsInput', 'Mine');
    await Promise.all([page.waitForEvent('load'), page.click('#projSaveAsOk')]);
    await ready(page); await page.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 2); await settle(page);
    assert.deepEqual(await tabLabels(page), ['GC · P*', 'GC · Mine'], 'P as its record has it');
    await switchTab(page, 0);
    assert.deepEqual([await gcLabel(page), await dot(page, 0)], ['NEW', 0]);
    await switchTab(page, 1);
    assert.equal(await gcLabel(page), 'mine3');
    assert.ok(holds((await dumpDb(page)).sessions.find(r=> r.title === 'Mine'), 'mine3'));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a tab in conflict closed: said as its Save is, × keeps it; Discard and load most recent save, Save as: closed after (v598)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc;
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [a]); await saveAs(A, 'P');
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [b]); await saveAs(A, 'Q');
    await openModule(A, 'xrd'); await drain(A);
    const { page: B, errors: errs2 } = await second(ctx);
    const x = i => B.locator('#tabBar .ptab').nth(i).locator('.ptab-x').click();
    await lose(A, 0, B, 0, 'A1', 'B1');
    await x(0);
    assert.deepEqual(await banner(B), { text: TIME('P'), buttons: TIME_BTNS });
    await answer(B, 'x');
    assert.deepEqual(await tabLabels(B), ['GC · P*', 'GC · Q', 'XRPD · Untitled project*'], '×: kept open');
    await x(0); await answer(B, 'alt');
    await B.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 2);
    assert.deepEqual(await tabLabels(B), ['GC · Q', 'XRPD · Untitled project*']);
    assert.deepEqual(await conflicts(A), []);
    // Q: Save as, then closed.
    await lose(A, 1, B, 0, 'A2', 'B2');
    await x(0); await answer(B, 'ok');
    await saveCopy(B, 'Q from B');
    await B.waitForFunction(()=> ![...document.querySelectorAll('#tabBar .ptab')].some(t=> t.textContent.startsWith('GC · Q*')));
    assert.deepEqual(await tabLabels(B), ['XRPD · Untitled project*', 'GC · Q from B']);
    await drain(B);
    assert.ok(holds((await dumpDb(A)).sessions.find(r=> r.title === 'Q from B'), 'B2'));
    assert.deepEqual(await conflicts(A), []);
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('the window closed while a tab is in conflict: held by the browser\'s question, only then; stayed, said: Save as and close, Discard and close anyway (v598)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  // (whether the page holds its going: a beforeunload of its own dispatched)
  const holdsGoing = p => p.evaluate(()=>{ const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  const W = '“P”: the changes made here are not saved: it was changed in another window since this one opened it. Save them as a new project, or discard them, to close this window.';
  // (closed by its banner's button: the window closed, or, where the browser keeps it, said it can be)
  const closed = async p =>{
    const r = await Promise.race([p.waitForEvent('close').then(()=> 'closed'), p.waitForFunction(()=> /this window can now be closed/.test(document.querySelector('.pwa-confirm.show span')?.textContent || '')).then(()=> 'said')]);
    assert.ok(r === 'closed' || r === 'said', r);
  };
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [env.fx.files.gc[0]]); await saveAs(A, 'P');
    await openModule(A, 'xrd'); await drain(A);
    for (const [i, button, label] of [[0, 'ok', 'A1'], [1, 'alt', 'A2']]){
      const { page: B, errors: errs2 } = await second(ctx);
      assert.equal(await holdsGoing(B), false, 'nothing held with no conflict');
      await lose(A, 0, B, 0, label, 'B' + i);
      assert.equal(await holdsGoing(B), true);
      await answer(B, 'esc').catch(()=>{});   // (the banner of that test dispatch, stayed)
      // Closed: the browser's question, stayed (dismissed), then the banner.
      const asked = [];
      B.on('dialog', d=>{ asked.push(d.type()); d.dismiss(); });
      await B.close({ runBeforeUnload: true });
      await B.waitForSelector('.pwa-confirm.show');
      assert.deepEqual(asked, ['beforeunload']);
      assert.deepEqual(await banner(B), { text: W, buttons: ['Discard and close anyway', 'Save as and close', 'Cancel'] });
      if (button === 'ok'){
        await B.click('.pwa-confirm.show .btn.primary');
        await B.waitForSelector('#projSaveAsModal[style*="flex"]');
        await B.fill('#projSaveAsInput', 'P kept'); await B.click('#projSaveAsOk');
      } else await B.click('.pwa-confirm.show .btn:not(.primary)');
      await closed(B);
      // (one the browser keeps: closed with its context)
      if (!B.isClosed()) assert.equal(await holdsGoing(B), false, 'no longer held');
      assert.deepEqual(errs2, []);
    }
    await drain(A);
    const D = await dumpDb(A);
    assert.ok(holds(D.sessions.find(r=> r.title === 'P kept'), 'B0'), 'Save as and close: the copy');
    assert.ok(holds(D.tabs.find(r=> r.module === 'gc' && r.title === 'P'), 'A2'));
    assert.deepEqual(D.journal, []);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a delete not made on a record changed since: a tab closed, a project deleted, in one window, changed after in another (v598-v599)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [env.fx.files.gc[0]]); await saveAs(A, 'P');
    await openModule(A, 'xrd'); await drain(A);
    const { page: B, errors: errs2 } = await second(ctx);
    const pid = await A.evaluate(async ()=> (await import('./tabs.js')).TABS[0].projectId);
    // A closes P's tab (saved: at once), its delete held; B changes it after: the record kept.
    await switchTab(A, 1); await hold(A); await loadFiles(A, 'xrd', [fresh()]);
    await A.locator('#tabBar .ptab').nth(0).locator('.ptab-x').click();
    await A.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 1);
    await switchTab(B, 0); await change(B, 'gc', 'later');
    await release(A); await drain(A);
    assert.deepEqual((await dumpDb(A)).tabs.filter(r=> r.module === 'gc').map(r=> holds(r, 'later')), [true], 'its record kept');
    await A.reload(); await ready(A); await settle(A);
    assert.deepEqual(await tabLabels(A), ['GC · P*', 'XRPD · Untitled project*'], 'back after a reload');
    // A deletes P from the list, its delete held; B saves it after: kept, said, its tab back.
    await switchTab(A, 1); await hold(A); await loadFiles(A, 'xrd', [fresh()]);
    await A.click('#nav button[data-tab="projects"]'); await row(A, 'P').locator('.pr-del').click(); await answer(A, 'ok');
    await relabel(B, 'gc', 'saved later'); await B.click('.proj-save'); await B.waitForSelector('.proj-save.is-saved'); await drain(B);
    await release(A);
    await A.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(A)).text, '“P” was not deleted: it was changed in another window since. Its tab is back as it was.');
    await answer(A, 'ok'); await drain(A);
    const D = await dumpDb(A);
    assert.deepEqual(D.sessions.map(r=> [r.id, holds(r, 'saved later')]), [[pid, true]]);
    assert.equal((await tabLabels(A)).length, 2);
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('the sweep keeps the bytes a window open holds: a SEM tab asleep in one window, its history\'s file, after the other\'s write without it (v598)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  const S = env.fx.files.sem, h2 = shaOf(S[2]);
  try {
    await openModule(A, 'sem'); await loadFiles(A, 'sem', S); await drain(A);
    const { page: B, errors: errs2 } = await second(ctx);
    // B: its third file removed (its history's alone), the tab put to sleep, its bytes let go.
    await B.locator('#semFileTableWrap .row-del[data-i="2"]').click(); await settle(B); await written(B);
    await openModule(B, 'gc');
    await B.evaluate(async ()=> (await import('./tabs.js')).sleepTick(Date.now() + 1e9));
    await B.waitForFunction(async ()=>{ const T = await import('./tabs.js'), db = await import('./db.js'); return !T.TABS[0].inst && db.unread(T.TABS[0].hist.states); });
    await drain(B);
    // A, reloaded (B's record read: v599, a write on an older copy is not made), a label changed, its
    // record written whole, without that file; swept: its bytes kept, B open.
    await A.reload(); await ready(A); await settle(A); await switchTab(A, 0); await thumbs(A, 2);
    await relabel(A, 'sem', 'a'); await written(A);
    const D = await dumpDb(A);
    assert.ok(!D.tabs.find(r=> r.module === 'sem').refs.includes(h2), 'no record holds it');
    assert.ok(h2 in D.bytes, 'its bytes kept');
    // B: woken, its removal undone: the file back, byte for byte.
    await switchTab(B, 0); await thumbs(B, 2);
    await undo(B); await thumbs(B, 3);
    await same(B, 'sem', S);
    // B gone (its lock let go by the browser): what it held let go by the next sweep, A's kept.
    const wins = async ()=> new Set((await dumpDb(A)).held.map(e=> e.win)).size;
    assert.equal(await wins(), 2);
    await B.close();
    await until(async ()=>{ await drain(A); return await wins() === 1; }, { what: 'what the window closed held let go' });
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('the project of the tab behind the Projects list deleted there: the list stays on show, the tab next shown from it (v598)', async ()=>{
  const { page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc;
  const onList = ()=> page.evaluate(()=> [document.querySelector('#tab-projects').classList.contains('active'), document.querySelectorAll('#tabBar .ptab.is-on').length]);
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]); await saveAs(page, 'P');
    await openModule(page, 'xrd');
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [b]); await saveAs(page, 'Q');
    await page.click('#nav button[data-tab="projects"]'); await row(page, 'Q').locator('.pr-del').click(); await answer(page, 'ok');
    assert.deepEqual(await onList(), [true, 0], 'the list on show');
    assert.deepEqual(await tabLabels(page), ['GC · P', 'XRPD · Untitled project']);
    await page.locator('#tabBar .ptab').nth(1).locator('.ptab-label').click(); await settle(page);
    assert.deepEqual([await activeLabel(page), await page.locator('#projectBar').getAttribute('data-module'), await page.inputValue('.project-name-input')],
      ['XRPD · Untitled project', 'xrd', 'Untitled project']);
    // P, behind the list, deleted: the list stays, the XRPD tab behind it.
    await switchTab(page, 0);
    await page.click('#nav button[data-tab="projects"]'); await row(page, 'P').locator('.pr-del').click(); await answer(page, 'ok');
    assert.deepEqual(await onList(), [true, 0]);
    assert.deepEqual(await tabLabels(page), ['XRPD · Untitled project']);
    await page.locator('#tabBar .ptab .ptab-label').click(); await settle(page);
    assert.equal(await activeLabel(page), 'XRPD · Untitled project');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a project another window saved, opened here and written at once as the page is hidden: none of its bytes put again (v598)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  try {
    await openModule(A, 'sem'); await loadFiles(A, 'sem', env.fx.files.sem); await saveAs(A, 'S');
    await A.locator('#tabBar .ptab .ptab-x').click();   // (saved: closed at once)
    await A.waitForFunction(()=> !document.querySelector('#tabBar .ptab')); await drain(A);
    const { page: B, errors: errs2 } = await second(ctx);
    await B.click('#nav button[data-tab="projects"]'); await B.waitForSelector('#sessListWrap tr.sess-row');
    // (opened in the background, the page hidden in the task its tab comes into the bar in: the stores written then)
    const puts = await B.evaluate(()=> new Promise(res=>{
      new MutationObserver((m, o)=>{
        if (!document.querySelector('#tabBar .ptab')) return;
        o.disconnect();
        const put = IDBObjectStore.prototype.put, out = [];
        IDBObjectStore.prototype.put = function(v){ out.push(this.name + (this.name === 'journal' ? ' ' + v.op : '')); return put.apply(this, arguments); };
        Object.defineProperty(document, 'visibilityState', { get: ()=> 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        delete document.visibilityState;
        IDBObjectStore.prototype.put = put;
        res(out);
      }).observe(document.getElementById('tabBar'), { childList: true });
      document.querySelector('#sessListWrap tr.sess-row').querySelectorAll('td')[3].click();
    }));
    assert.deepEqual(puts, ['journal put'], 'its record written at once, no bytes');
    await drain(B);
    assert.deepEqual(unheld(await dumpDb(B)), []);
    await switchTab(B, 0); await thumbs(B, 3);
    await same(B, 'sem', env.fx.files.sem);
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

/* ---- v599: the revision a window is based on ----
   Each record's revision, a new one at each change of the user's alone (db.js); a window writes or
   deletes only on the one it read or last wrote: the first saved wins (the v598 tests above, rewritten
   so). A name its own revision: renamed in one window, saved in the other on the revision read, the
   name kept; a rename on a name renamed since not made. A write of no change of the user's (a tab
   shown or moved, by its hashes) keeps the revision and the version: a newer version's window puts no
   older one in conflict. A window duplicated takes none of its original's; a window closed leaves its
   conflicts, let go a minute on; the lock taken again after a beforeunload stayed; what is written at
   once as the page goes kept in sessionStorage too, whole records with the database closed, a
   transaction not done; the version checked first at a load. Each fails on v598. */
const sessionOf = page => page.evaluate(()=> Object.fromEntries(Object.keys(window.sessionStorage).map(k=> [k, window.sessionStorage.getItem(k)])));

test('a project renamed in one window and saved in the other on the revision it read: saved, the name kept; renamed again on a name renamed since: not made, said (v599)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  const rename = async (page, from, to)=>{ const i = row(page, from).locator('input.proj-rename'); await i.fill(to); await i.press('Enter'); };
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [env.fx.files.gc[0]]); await saveAs(A, 'P'); await drain(A);
    const { page: B, errors: errs2 } = await second(ctx);
    await B.click('#nav button[data-tab="projects"]'); await rename(B, 'P', 'Q'); await row(B, 'Q').waitFor(); await drain(B);
    // A, its tab named P still, changes it and saves it: made, B's name kept (to v598 the later save's name)
    await relabel(A, 'gc', 'A1'); await A.click('.proj-save'); await A.waitForSelector('.proj-save.is-saved'); await drain(A);
    assert.deepEqual((await dumpDb(A)).sessions.map(r=> [r.title, holds(r, 'A1')]), [['Q', true]], 'saved, its name kept');
    assert.deepEqual(await tabLabels(A), ['GC · Q'], 'its tab named as stored');
    // A's list drawn, B renames it again, A renames it from its list: not made, said
    await A.click('#nav button[data-tab="projects"]'); await row(A, 'Q').waitFor();
    await B.click('#nav button[data-tab="projects"]'); await row(B, 'Q').waitFor(); await rename(B, 'Q', 'R'); await row(B, 'R').waitFor(); await drain(B);
    await rename(A, 'Q', 'S');
    await A.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(A)).text, '“Q” was not renamed: it was changed in another window since.');
    await answer(A, 'ok'); await drain(A);
    assert.deepEqual((await dumpDb(A)).sessions.map(r=> r.title), ['R']);
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('writes of no change of the user\'s keep the revision and the version: a newer version\'s window opening, showing the tabs, writing one by its hashes, puts no older window in conflict (v599)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc;
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [a]); await openModule(A, 'xrd'); await loadFiles(A, 'xrd', [env.fx.files.xrd[0]]); await drain(A);
    // (the GC tab's file dropped, its hash held, A hidden: its record in the journal by its bytes, inline)
    await switchTab(A, 0); await hold(A); await loadFiles(A, 'gc', [b]); await hidden(A);
    const revs = async ()=> (await dumpDb(A)).tabs.map(r=> [r.module, r.rev, r.appVer]).sort();
    // B, of a newer version (its footer's), opening (A's entry applied, its record written again by its hashes), showing each tab
    const B = await ctx.newPage(), errs2 = [];
    B.on('pageerror', e=> errs2.push(e.message));
    await B.route('**/index.html', async route=>{ const r = await route.fetch(); route.fulfill({ response: r, body: (await r.text()).replace(/>v\d+<\/span>/, '>v9999</span>') }); });
    await B.goto(env.base + '/index.html'); await ready(B); await settle(B);
    const r0 = await revs();
    await switchTab(B, 0); await switchTab(B, 1); await switchTab(B, 0); await drain(B);
    assert.deepEqual(await revs(), r0, 'its revisions and versions as they were');
    assert.ok(r0.every(([, , v])=> v < 9999), 'no record of the newer version');
    assert.ok((await dumpDb(A)).tabs.every(r=> !r.inline), 'written by its hashes');
    // A, its write held let go, then a change: made, no conflict
    await release(A); await drain(A);
    await switchTab(A, 0); await change(A, 'gc', 'mine');
    assert.ok(holds((await dumpDb(A)).tabs.find(r=> r.module === 'gc'), 'mine'), 'A\'s change written');
    assert.deepEqual([await dot(A, 0), await dot(A, 1)], [0, 0]);
    assert.deepEqual([errors, errs2], [[], []]);
  } finally { await close(); }
});

test('a window duplicated, its sessionStorage copied, its original open: a new window, its original\'s conflicts and what it kept as it went not taken, let go in it (v599)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [env.fx.files.gc[0]]); await saveAs(A, 'P');
    await openModule(A, 'xrd'); await drain(A);
    const { page: B } = await second(ctx);
    await lose(A, 0, B, 0, 'A1', 'B1');
    assert.equal(await dot(B, 0), 1);
    await B.evaluate(()=> window.dispatchEvent(new Event('pagehide')));   // (its conflict written in the journal)
    const x = (await dumpDb(A)).tabs.find(r=> r.module === 'gc');
    // C: B duplicated (its sessionStorage, and a delete of the GC tab's record kept as by B's last page)
    const kept = await sessionOf(B);
    kept['datatreat-journal'] = JSON.stringify([{ k: [kept['datatreat-window'], 1e9], e: { win: kept['datatreat-window'], n: 1e9, store: 'tabs', id: x.id, op: 'delete', appVer: await versionOf(B), base: x.rev } }]);
    const C = await ctx.newPage(), errs3 = [];
    C.on('pageerror', e=> errs3.push(e.message));
    await C.addInitScript(kept=>{ if (!window.sessionStorage.getItem('test-dup')){ window.sessionStorage.setItem('test-dup', '1'); Object.entries(kept).forEach(([k, v])=> window.sessionStorage.setItem(k, v)); } }, kept);
    await C.goto(env.base + '/index.html'); await ready(C); await settle(C);
    await switchTab(C, 0);
    assert.deepEqual([await gcLabel(C), await dot(C, 0)], ['A1', 0], 'the record\'s, no conflict of B\'s');
    assert.ok((await dumpDb(A)).tabs.some(r=> r.id === x.id), 'what B kept not made');
    assert.equal((await sessionOf(C))['datatreat-journal'], undefined, 'let go');
    assert.deepEqual((await conflicts(A)).map(e=> e.win), [kept['datatreat-window']], 'B\'s still');
    assert.equal(await dot(B, 0), 1);
    assert.deepEqual([errors, errs3], [[], []]);
  } finally { await close(); }
});

test('a window closed in conflict: its conflict not taken by another window, which opens what was saved; let go a minute on by the sweep (v599)', async ()=>{
  const { ctx, page: A, errors, close } = await env.page();
  try {
    await openModule(A, 'gc'); await loadFiles(A, 'gc', [env.fx.files.gc[0]]); await saveAs(A, 'P');
    await openModule(A, 'xrd'); await drain(A);
    const { page: B } = await second(ctx);
    await lose(A, 0, B, 0, 'A1', 'B1');
    await B.evaluate(()=> window.dispatchEvent(new Event('pagehide')));
    assert.equal((await conflicts(A)).length, 1);
    await B.close();
    const { page: C, errors: errs3 } = await second(ctx);
    await switchTab(C, 0);
    assert.deepEqual([await gcLabel(C), await dot(C, 0)], ['A1', 0], 'what was saved, no conflict');
    // (B's conflict a minute old: let go by the next sweep)
    await C.evaluate(()=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{ const t = q.result.transaction('journal', 'readwrite'), j = t.objectStore('journal');
      const g = j.openCursor(); g.onsuccess = ()=>{ const c = g.result; if (!c) return; if (c.value.op === 'conflict') c.update({ ...c.value, at: Date.now() - 61000 }); c.continue(); }; t.oncomplete = ()=>{ q.result.close(); res(); }; }; }));
    await drain(C);
    assert.deepEqual(await conflicts(A), [], 'let go');
    assert.deepEqual([errors, errs3], [[], []]);
  } finally { await close(); }
});

test('the window\'s lock let go at beforeunload, taken again by itself three seconds on where the page stays (v599)', async ()=>{
  const { page, errors, close } = await env.page();
  const held = ()=> page.evaluate(async ()=>{ const w = window.sessionStorage.getItem('datatreat-window'); return (await navigator.locks.query()).held.some(l=> l.name === 'datatreat-window ' + w); });
  try {
    await openModule(page, 'gc'); await settle(page);
    assert.equal(await held(), true);
    await page.evaluate(()=> window.dispatchEvent(new Event('beforeunload')));
    assert.equal(await held(), false, 'let go');
    await until(held, { timeout: 6000, what: 'the lock taken again, no press nor key' });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('what is written at once as the page goes kept in its sessionStorage too: a reload whose transaction is not done keeps it; the database closed then, a whole record kept; one too large said lost; begun at beforeunload (v599)', async ()=>{
  const { page, errors, close } = await env.page();
  const [a, b] = env.fx.files.gc;
  const reload = async how =>{ await Promise.all([page.waitForEvent('load'), page.evaluate(how)]); await ready(page); await settle(page); await switchTab(page, 0); };
  // (the GC tab's label changed, its write held behind a file's hash in the XRPD tab)
  const pending = async label =>{ await drain(page); await switchTab(page, 1); await hold(page); await loadFiles(page, 'xrd', [fresh()]); await switchTab(page, 0); await relabel(page, 'gc', label); };
  try {
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [a]); await openModule(page, 'xrd'); await switchTab(page, 0); await drain(page);
    // Begun at beforeunload: the record in the journal in that task.
    await hold(page); await loadFiles(page, 'gc', [b]);
    const J = await page.evaluate(()=> new Promise(res=>{ const q = indexedDB.open('datatreat'); q.onsuccess = ()=>{ const d = q.result;
      window.dispatchEvent(new Event('beforeunload'));
      const r = d.transaction('journal').objectStore('journal').getAll(); r.onsuccess = ()=>{ d.close(); res(r.result); }; }; }));
    assert.deepEqual(putsIn(J, 'tabs').map(r=> r.state.files.length), [2], 'written at beforeunload');
    await release(page); await drain(page);
    // A reload whose journal's transaction writes nothing (as one not done in time): kept by sessionStorage.
    await pending('L1');
    await reload(()=>{ const put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function(){ if (this.name === 'journal') return {}; return put.apply(this, arguments); }; location.reload(); });
    assert.equal(await gcLabel(page), 'L1', 'kept');
    // The database closed as the page goes: the whole record kept so.
    await pending('L2');
    await reload(()=>{ IDBDatabase.prototype.transaction = ()=>{ throw new DOMException('The database connection is closing.', 'InvalidStateError'); }; location.reload(); });
    assert.equal(await gcLabel(page), 'L2', 'kept with the database closed');
    // One too large for sessionStorage (a file of some 4 MB not hashed yet, inline: a long note on each row), the database closed: said.
    await drain(page);
    const big = env.fx.put('big.csv', 'Injection Date,H2 (A) [%Mol],O2 (A) [%Mol],Note\n' + Array.from({ length: 2000 }, (_, k)=> `11/${String(1 + Math.floor(k/144)).padStart(2, '0')}/2026 ${Math.floor(k % 144/6)}:${k % 6}0:00,0.05,0.03,${'n'.repeat(2000)}\n`).join(''));
    await hold(page); await loadFiles(page, 'gc', [big]);
    await reload(()=>{ IDBDatabase.prototype.transaction = ()=>{ throw new DOMException('The database connection is closing.', 'InvalidStateError'); }; location.reload(); });
    await page.waitForSelector('.pwa-confirm.show');
    assert.equal((await banner(page)).text, '“Untitled project”: its latest changes were lost as the page went: too large to keep while this browser\'s storage was closed.');
    await answer(page, 'ok');
    assert.equal(await fileRows(page, 'gc'), 2, 'as last written');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the app\'s version checked first as a page loads: a newer one taken and the page reloaded into it, nothing written by the older; a slow network held 3 s at most, its prompt after; offline not held; no polling (v599)', async ()=>{
  // (a copy of the app served apart, made newer on the disk: its worker and its footer)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-sw-'));
  for (const f of fs.readdirSync(ROOT)) if (/\.(js|html|css|webmanifest|png|svg|woff2)$/.test(f)) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  let slow = 0;
  const srv = await serve(dir, p => p === '/sw.js' ? slow : 0), ctx = await env.browser.newContext({ viewport: { width: 1400, height: 900 }, serviceWorkers: 'allow' });
  const page = await ctx.newPage(), errors = [], swAsked = [];
  page.on('pageerror', e=> errors.push(e.message));
  ctx.on('request', r=>{ if (r.url().endsWith('/sw.js')) swAsked.push(Date.now()); });
  const footer = ()=> page.evaluate(()=> document.querySelector('.app-version').textContent);
  try {
    await page.goto(srv.base + '/index.html');
    await page.waitForFunction(()=> navigator.serviceWorker.controller, null, { timeout: 20000 });
    // (its first install reloads the page as it takes it over)
    await page.waitForTimeout(1500); await ready(page); await settle(page);
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[0]]); await drain(page);
    const v = await footer();
    // (each store's write logged by the version of the page that made it)
    await ctx.addInitScript(()=>{
      const log = (op, store)=>{ const f = document.querySelector('.app-version'), a = JSON.parse(window.sessionStorage.getItem('test-writes') || '[]'); a.push([f ? f.textContent : '?', op, store]); window.sessionStorage.setItem('test-writes', JSON.stringify(a)); };
      for (const op of ['put', 'add', 'delete', 'clear']){ const f = IDBObjectStore.prototype[op]; IDBObjectStore.prototype[op] = function(){ log(op, this.name); return f.apply(this, arguments); }; }
    });
    const newer = v => ['sw.js', 'index.html'].forEach(f=> fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(dir, f), 'utf8').replace(/v\d+(['<])/g, v + '$1')));
    newer('v9999');
    await page.reload();
    await page.waitForFunction(()=> document.querySelector('.app-version') && document.querySelector('.app-version').textContent === 'v9999', null, { timeout: 30000 });
    await ready(page); await settle(page);
    const writes = JSON.parse(await page.evaluate(()=> window.sessionStorage.getItem('test-writes') || '[]'));
    assert.deepEqual(writes.filter(([w])=> w === v), [], 'nothing written by the older version');
    assert.equal(await fileRows(page, 'gc'), 1, 'its tab back');
    // A slow network (the worker's script answered in 5 s): the start held 3 s, the page then not
    // reloaded by the newer version once it is ready, its prompt shown (with no Web Locks either,
    // which would tell it of its own window).
    await ctx.addInitScript(()=>{ if (window.sessionStorage.getItem('test-nolocks')) delete Navigator.prototype.locks; });
    newer('v10000'); slow = 5000;
    await page.evaluate(()=> window.sessionStorage.setItem('test-nolocks', '1'));
    await page.reload(); await ready(page);
    assert.ok(Math.abs(await page.evaluate(()=> window.dtFreshMs) - 3000) < 500, 'held 3 s');
    await page.waitForSelector('#pwaUpdateToast.show', { timeout: 15000 });
    assert.equal(await footer(), 'v9999', 'not reloaded');
    slow = 0;
    await page.evaluate(()=> window.sessionStorage.removeItem('test-nolocks'));
    await Promise.all([page.waitForEvent('load'), page.click('#pwaUpdateBtn')]);
    await page.waitForFunction(()=> document.querySelector('.app-version') && document.querySelector('.app-version').textContent === 'v10000');
    await ready(page); await settle(page);
    // Online, nothing newer: the check's time; then no polling.
    const ms = [];
    for (let i = 0; i < 3; i++){ await page.reload(); await ready(page); await settle(page); ms.push(await page.evaluate(()=> window.dtFreshMs)); }
    console.log(`v599: the version check held the start ${ms.map(x=> x.toFixed(0)).join(', ')} ms (online, nothing newer)`);
    const n = swAsked.length;
    await page.waitForTimeout(5000);
    assert.equal(swAsked.length, n, 'no polling');
    // Offline: not held.
    await ctx.setOffline(true);
    await page.reload(); await ready(page); await settle(page);
    const off = await page.evaluate(()=> window.dtFreshMs);
    console.log(`v599: offline, ${off.toFixed(0)} ms`);
    assert.ok(off < 1000, off + ' ms');
    assert.equal(await fileRows(page, 'gc'), 1);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); await srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
});

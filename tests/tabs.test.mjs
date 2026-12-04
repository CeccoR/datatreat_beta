/* Tabs: closing an inactive tab with "Save" saves that tab's project; the unsaved marker
   follows the state across a switch, an undo and a reload; a running job (a busy guard
   registered by hand), holding no mark of the history, leaves undo doing nothing,
   silently, goes on in its tab left (v518: GC made per tab), which never sleeps while it
   runs, and is asked about before its tab is closed. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, loadFiles, saveAs, switchTab, tabLabels, activeLabel, undo, banner, answer, idb, settle, ready, moduleState } from './helpers.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

// Two saved GC projects, Alpha and Beta, Beta on show.
async function twoGc(page){
  await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[0]]); await saveAs(page, 'Alpha');
  await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[1]]); await saveAs(page, 'Beta');
}
const label = page => page.locator('#gcFileTableWrap .file-label').first();
async function relabel(page, v){ await label(page).fill(v); await label(page).press('Enter'); await settle(page); }

test('closing an inactive tab with unsaved changes, answering Save, saves that tab', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await twoGc(page);
    await switchTab(page, 0);
    await relabel(page, 'alpha-edited');
    await switchTab(page, 1);
    assert.deepEqual(await tabLabels(page), ['GC · Alpha*', 'GC · Beta']);
    await page.locator('#tabBar .ptab').nth(0).locator('.ptab-x').click();
    assert.match((await banner(page)).text, /Save “Alpha” before closing/);
    await answer(page, 'ok');
    await page.waitForFunction(()=> document.querySelectorAll('#tabBar .ptab').length === 1);
    assert.deepEqual(await tabLabels(page), ['GC · Beta']);
    const recs = await idb(page);
    const files = Object.fromEntries(recs.map(r=> [r.title, r.state.files.map(f=> f.name + '/' + f.label)]));
    assert.deepEqual(files, { Alpha: ['alpha.csv/alpha-edited'], Beta: ['beta.csv/beta'] });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the unsaved marker: an edit after a switch marks it, its undo clears it, a reload keeps it clear', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await twoGc(page);
    await switchTab(page, 0);
    assert.deepEqual(await tabLabels(page), ['GC · Alpha', 'GC · Beta']);
    await relabel(page, 'changed');
    assert.deepEqual(await tabLabels(page), ['GC · Alpha*', 'GC · Beta']);
    await undo(page);
    assert.equal(await label(page).inputValue(), 'alpha');
    assert.deepEqual(await tabLabels(page), ['GC · Alpha', 'GC · Beta']);
    await page.reload(); await ready(page); await settle(page);
    assert.deepEqual(await tabLabels(page), ['GC · Alpha', 'GC · Beta']);
    // and the same through a redo and a value set back by hand
    await undo(page, true);
    await relabel(page, 'changed again');
    assert.deepEqual(await tabLabels(page), ['GC · Alpha*', 'GC · Beta']);
    await relabel(page, 'alpha');
    assert.deepEqual(await tabLabels(page), ['GC · Alpha', 'GC · Beta']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a running job: undo does nothing, its tab left goes on and stays awake, closing it asks, Stop it and close stops it', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    for (const f of env.fx.files.gc){ await openModule(page, 'gc'); await loadFiles(page, 'gc', [f]); }
    // A job of the second GC tab's instance, registered by hand by its key (the tab's id):
    // running while window.__running.
    const job = i => page.evaluate(async i=>{
      const u = await import('./utils.js'), key = (await import('./tabs.js')).TABS[i].id;
      window.__running = true; window.__stops = window.__stops || 0;
      u.registerBusy(key, { busy: ()=> window.__running ? 'A test job' : null, stop: ()=>{ window.__running = false; window.__stops++; } });
      u.busyChanged(key);
    }, i);
    await job(1);
    const stops = ()=> page.evaluate(()=> window.__stops);
    const awake = ()=> page.evaluate(async ()=> (await import('./tabs.js')).tabsNow().map(t=> t.awake));
    // 1) undo while it runs: nothing undone (the files' load, the step before), nothing said
    // (a job that holds no mark of the history; to v508 a banner said undo waited)
    await page.evaluate(()=> document.activeElement && document.activeElement.blur());
    const files = (await moduleState(page, 'gc')).files.map(f=> f.name);
    assert.equal(files.length, 1);
    await page.keyboard.press('Control+z');
    await settle(page);
    assert.equal(await banner(page), null, 'no banner');
    assert.equal(await page.locator('.confirm-modal').count(), 0, 'no question either');
    assert.deepEqual((await moduleState(page, 'gc')).files.map(f=> f.name), files, 'nothing undone');
    // 2) another tab chosen: nothing asked, the job going on in the tab left (v518: each GC
    // tab an instance of its own; to v517 leaving asked to stop it)
    await switchTab(page, 0);
    assert.equal(await banner(page), null, 'nothing asked');
    assert.equal(await activeLabel(page), 'GC · Untitled project*'); assert.equal(await stops(), 0);
    // 3) hidden past Settings' minutes while it runs: awake
    await page.evaluate(async ()=> (await import('./tabs.js')).sleepTick(Date.now() + 11*60e3));
    assert.deepEqual(await awake(), [true, true], 'a busy tab never sleeps');
    // 4) closed: asked; × keeps it; Stop it and close, then asked to save it (Don't save),
    // closes it and stops its job
    await page.locator('#tabBar .ptab').nth(1).locator('.ptab-x').click();
    const b = await page.waitForSelector('.pwa-confirm.show').then(()=> banner(page));
    assert.match(b.text, /A test job is running in “Untitled project 2”: closing this tab stops it/);
    assert.ok(b.buttons.includes('Stop it and close'));
    await answer(page, 'x');
    assert.equal((await tabLabels(page)).length, 2); assert.equal(await stops(), 0);
    // (the question to save follows at once, shown a frame later: waited for by its words,
    // not by no banner being on show, which that frame may already have ended)
    await page.locator('#tabBar .ptab').nth(1).locator('.ptab-x').click();
    await page.click('.pwa-confirm.show .btn.primary');
    await page.waitForFunction(()=> /Save “Untitled project 2” before closing/.test((document.querySelector('.pwa-confirm.show span') || {}).textContent || ''));
    await answer(page, 'alt');
    assert.deepEqual(await tabLabels(page), ['GC · Untitled project*']);
    assert.equal(await stops(), 1);
    // 5) running in the tab on show, a new project asked for: nothing asked, it opens on show
    await job(0);
    await page.click('#nav button[data-tab="home"]'); await page.click('.home-card[data-go="tauc"]');
    await page.waitForSelector('#tab-tauc.active'); await settle(page);
    assert.equal(await banner(page), null, 'nothing asked');
    assert.deepEqual(await tabLabels(page), ['GC · Untitled project*', 'UV-Vis DRS · Untitled project']);
    assert.equal(await activeLabel(page), 'UV-Vis DRS · Untitled project');
    assert.equal(await stops(), 1);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v614: a page with tabs to restore starts under the module loader (boot-body.js, tabs.js
   restored), Home never on show before the tab on show; the section of the address (Home,
   Projects, Settings) shown as the page went shown again; with no tab to restore, Home at once,
   no loader; a restore that fails or never ends, Home. The page's frames are watched from its
   first (FRAMES): whether it is on show (html.app-booting gone), the section active, the loader
   on show, the buttons marked; the database's first open answered `slow` ms late, or never
   (`hang`), the open tabs' records unreadable (`fail`), as the window's sessionStorage asks. To
   v613 the page was revealed as it loaded, Home on show till the records came (a version check
   of up to 3 s first, a database slow to open). */
const FRAMES = ()=>{
  const o = JSON.parse(window.sessionStorage.getItem('test-boot') || '{}'), log = window.__frames = [];
  if (o.slow || o.hang){
    const open = IDBFactory.prototype.open, d = Object.getOwnPropertyDescriptor(IDBRequest.prototype, 'onsuccess');
    let first = true;
    IDBFactory.prototype.open = function(){
      const r = open.apply(this, arguments);
      if (first){ first = false; Object.defineProperty(r, 'onsuccess', { get: ()=> d.get.call(r), set: f =>{ if (!o.hang) d.set.call(r, e=> setTimeout(()=> f.call(r, e), o.slow)); } }); }
      return r;
    };
  }
  if (o.fail){
    const c = IDBObjectStore.prototype.openCursor;
    IDBObjectStore.prototype.openCursor = function(){ if (this.name === 'tabs') throw new DOMException('unreadable', 'UnknownError'); return c.apply(this, arguments); };
  }
  let last = '';
  const look = ()=>{
    const f = { on: !document.documentElement.classList.contains('app-booting'), sec: (document.querySelector('main > .tab.active') || {}).id || null,
      loader: !!document.querySelector('.module-loader.show'), marked: [...document.querySelectorAll('#nav button.is-on, #tabBar .ptab.is-on')].map(b=> b.dataset.tab || 'tab') };
    const k = JSON.stringify(f);
    if (k !== last){ last = k; log.push({ t: Math.round(performance.now()), ...f }); }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
// (the page reloaded so; its frames once fn says it is done)
async function reloadWith(page, o, done = async ()=>{ await ready(page); await settle(page); }){
  await page.evaluate(o=> window.sessionStorage.setItem('test-boot', JSON.stringify(o)), o);
  await page.reload(); await done();
  return page.evaluate(()=> window.__frames);
}
const homeShown = fs => fs.filter(f=> f.on && f.sec === 'tab-home' && !f.loader);

test('a reload with a tab on show, the database slow to answer: Home never on show, the loader from the first frame till the tab; on Projects, Projects again, its tab behind it till shown (v614)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await page.context().addInitScript(FRAMES);
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[0]]); await page.waitForTimeout(300);
    let fs = await reloadWith(page, { slow: 1200 });
    assert.deepEqual(homeShown(fs), [], 'Home never on show');
    const first = fs.find(f=> f.on);
    assert.deepEqual([first.loader, first.marked], [true, []], 'on show first under the loader, nothing marked');
    assert.deepEqual(fs.filter(f=> f.on && !f.loader).map(f=> [f.sec, f.marked]), [['tab-gc', ['tab']]], 'then the tab, at once');
    assert.equal(await activeLabel(page), 'GC · Untitled project*');
    // On Projects as the page went: Projects again, the tab behind it, woken as it is shown from there.
    await page.click('#nav button[data-tab="projects"]'); await page.waitForTimeout(300);
    fs = await reloadWith(page, { slow: 1200 });
    assert.deepEqual(fs.filter(f=> f.on && !f.loader).map(f=> [f.sec, f.marked]), [['tab-projects', ['projects']]], 'Projects, never Home nor the tab');
    assert.deepEqual((await page.evaluate(async ()=> (await import('./tabs.js')).tabsNow())).map(t=> [t.module, t.awake]), [['gc', false]], 'the tab behind it, asleep');
    await page.locator('#tabBar .ptab .ptab-label').click(); await settle(page);
    assert.deepEqual([await activeLabel(page), await page.locator('#gcFileTableWrap tr.file-row').count()], ['GC · Untitled project*', 1]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the loader while the tabs are restored: the module tabs\' own, under the header, the bar and the header on show, no button marked; the project bar with the tab (v614)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await page.context().addInitScript(FRAMES);
    await openModule(page, 'xrd'); await loadFiles(page, 'xrd', [env.fx.files.xrd[0]]); await page.waitForTimeout(300);
    await page.evaluate(()=> window.sessionStorage.setItem('test-boot', JSON.stringify({ slow: 1500 })));
    await page.reload();
    await page.waitForTimeout(700);
    const mid = await page.evaluate(()=>{
      const l = document.querySelector('.module-loader.show'), r = l && l.getBoundingClientRect(), bar = document.getElementById('topbar').getBoundingClientRect();
      const at = document.elementFromPoint(innerWidth/2, (bar.bottom + innerHeight)/2);
      return { booting: document.documentElement.classList.contains('app-booting'), loader: !!l, spin: !!(l && l.querySelector('.module-loader-spin')),
        top: r && Math.round(r.top) === Math.round(bar.bottom), over: !!(at && l && l.contains(at)), header: getComputedStyle(document.querySelector('header')).visibility,
        marked: document.querySelectorAll('#nav button.is-on').length, loaders: document.querySelectorAll('.module-loader').length };
    });
    assert.deepEqual(mid, { booting: false, loader: true, spin: true, top: true, over: true, header: 'visible', marked: 0, loaders: 1 });
    await ready(page); await settle(page);
    assert.deepEqual([await activeLabel(page), await page.locator('#projectBar').isVisible(), await page.locator('.module-loader.show').count()], ['XRPD · Untitled project*', true, 0]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a first visit, and a reload with every tab closed: Home at once, no loader (v614)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await page.context().addInitScript(FRAMES);
    let fs = await reloadWith(page, { slow: 800 });
    assert.deepEqual([fs.some(f=> f.loader), fs.find(f=> f.on).sec, fs.find(f=> f.on).t < 600], [false, 'tab-home', true], 'Home, before the database answers');
    await openModule(page, 'gc'); await page.locator('#tabBar .ptab .ptab-x').click(); await page.waitForFunction(()=> !document.querySelector('#tabBar .ptab'));
    fs = await reloadWith(page, { slow: 800 });
    assert.deepEqual([fs.some(f=> f.loader), fs.find(f=> f.on).sec, fs.find(f=> f.on).t < 600], [false, 'tab-home', true], 'every tab closed');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a restore that fails: under the loader, then Home, said; one that never ends: Home 6 s on, no loader (v614)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await page.context().addInitScript(FRAMES);
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[0]]); await page.waitForTimeout(300);
    // The open tabs' records unreadable (the database slow too).
    let fs = await reloadWith(page, { slow: 800, fail: true }, ()=> page.waitForSelector('.pwa-confirm.show'));
    assert.equal((await banner(page)).text, 'Your open tabs could not be read from this browser\'s storage: they are kept as they are for the next load.');
    assert.deepEqual([fs.find(f=> f.on).loader, fs.filter(f=> f.on && !f.loader).map(f=> [f.sec, f.marked])], [true, [['tab-home', ['home']]]], 'the loader, then Home');
    await answer(page, 'ok');
    // The database never answering: Home 6 s on.
    fs = await reloadWith(page, { hang: true }, ()=> page.waitForFunction(()=> !document.querySelector('.module-loader.show'), null, { timeout: 9000 }));
    const home = fs.find(f=> f.on && !f.loader);
    assert.deepEqual([fs.find(f=> f.on).loader, home.sec, home.marked, home.t > 5500 && home.t < 7500], [true, 'tab-home', ['home'], true], 'Home, ' + home.t + ' ms on');
    // Back to a database that answers: the tab, its record kept.
    await reloadWith(page, {});
    assert.equal(await activeLabel(page), 'GC · Untitled project*');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

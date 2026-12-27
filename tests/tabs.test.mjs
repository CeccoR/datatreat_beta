/* Tabs: closing an inactive tab with "Save" saves that tab's project; the unsaved marker
   follows the state across a switch, an undo and a reload; a running job (a busy guard
   registered by hand), holding no mark of the history, leaves undo doing nothing,
   silently, goes on in its tab left (v518: GC made per tab), which never sleeps while it
   runs, and is asked about before its tab is closed. A project asked again from the
   Projects list, open already, blinks its tab where it is (v638); one opened from it, in
   the background, blinks its new tab (v639). The tabs past the strip's width page by an
   arrow at each end (v641). A tab's menu, by a right-click or a finger held (v642). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, loadFiles, saveAs, switchTab, tabLabels, activeLabel, undo, banner, answer, idb, settle, ready, moduleState, MODS } from './helpers.mjs';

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

/* ---- A project asked from the Projects list: open already (v638), or opened now (v639) ---- */
// A row of the list pressed by its project's name (its date: not a control).
const row = (page, name)=> page.locator('#sessListWrap tr.sess-row').filter({ has: page.locator(`input.proj-rename[value="${name}"]`) });
const pressRow = (page, name)=> row(page, name).locator('td').nth(3).click();
// Each tab: its label, its blink's name ('' for none) and how far it is in it (ms).
const blinks = page => page.evaluate(()=> [...document.querySelectorAll('#tabBar .ptab')].map(el=>{
  const a = el.classList.contains('ptab-blink') && el.getAnimations().find(x=> x.animationName);
  return [el.querySelector('.ptab-label').textContent, a ? a.animationName : '', a ? Math.round(a.effect.getComputedTiming().progress * 1200) : null];
}));
// What is on show: the section, the tabs marked, the tab behind the list, the focus in the bar.
const where = page => page.evaluate(async ()=> ({ section: document.querySelector('main > .tab.active').id, marked: document.querySelectorAll('#tabBar .ptab.is-on').length,
  shown: (await import('./tabs.js')).tabsNow().find(t=> t.shown).title, focus: !!document.activeElement.closest('#tabBar') }));
const blinkOver = page => page.waitForFunction(()=> !document.querySelector('#tabBar .ptab-blink'), null, { timeout: 3000 });
async function toList(page){ await page.click('#nav button[data-tab="projects"]'); await page.waitForSelector('#tab-projects.active'); await settle(page); }
const tabCount = (page, n)=> page.waitForFunction(n=> document.querySelectorAll('#tabBar .ptab').length === n, n);
// Alpha and Beta open, Beta on show; Gamma saved and closed; the list on show.
async function gammaClosed(page){
  await twoGc(page);
  await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[0]]); await saveAs(page, 'Gamma');
  await page.locator('#tabBar .ptab').nth(2).locator('.ptab-x').click();
  await tabCount(page, 2);
  await toList(page);
}
const still = { section: 'tab-projects', marked: 0, shown: 'Beta', focus: false };

test('a project opened again from Projects, open already: its tab blinks where it is, nothing put on show; again, from the start; several together, one opened now with them; less motion, one glow; a restore blinks none (v638, v639)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await gammaClosed(page);
    // 1) Alpha's row: Alpha's tab blinks, Beta's does not; no tab opened, none on show, the list kept.
    await pressRow(page, 'Alpha');
    let b = await blinks(page);
    assert.deepEqual(b.map(x=> x.slice(0, 2)), [['GC · Alpha', 'ptab-blink'], ['GC · Beta', '']]);
    assert.deepEqual(await where(page), still);
    // 2) Asked again half-way: it starts again from its first pulse.
    await page.waitForTimeout(500);
    const half = (await blinks(page))[0][2];
    await pressRow(page, 'Alpha');
    b = await blinks(page);
    assert.ok(half >= 400 && b[0][1] === 'ptab-blink' && b[0][2] < 150, 'started again: ' + half + ' → ' + b[0][2] + ' ms');
    // 3) The bar drawn anew meanwhile: on from where it was.
    await page.waitForTimeout(300);
    const [was, now] = await page.evaluate(async ()=>{
      const m = await import('./tabs.js'), far = ()=> document.querySelector('#tabBar .ptab').getAnimations().find(x=> x.animationName).effect.getComputedTiming().progress * 1200;
      const t0 = far(); m.renderTabs(); return [t0, far()];
    });
    assert.ok(was > 200 && Math.abs(now - was) < 40, 'carried on: ' + was + ' → ' + now + ' ms');
    await blinkOver(page);
    // 4) Alpha, Beta and Gamma ticked, Open selected: Gamma opens behind the list, and the three blink
    // together once it is in the bar (v639: to v638 Alpha and Beta at once, Gamma not).
    for (const n of ['Alpha', 'Beta', 'Gamma']) await row(page, n).locator('.sess-check').check();
    await page.click('#sessOpenSelected');
    await tabCount(page, 3);
    b = await blinks(page);
    assert.deepEqual(b.map(x=> x.slice(0, 2)), [['GC · Alpha', 'ptab-blink'], ['GC · Beta', 'ptab-blink'], ['GC · Gamma', 'ptab-blink']]);
    const far = b.map(x=> x[2]);
    assert.ok(Math.max(...far) - Math.min(...far) < 20, 'together: ' + far);
    assert.deepEqual(await where(page), still);
    await blinkOver(page);
    // 5) Less motion asked: one glow.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await pressRow(page, 'Beta');
    assert.deepEqual((await blinks(page)).map(x=> x[1]), ['', 'ptab-glow', '']);
    await blinkOver(page);
    // 6) The tabs restored by a reload, one of them blinking as the page went: none blinks.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await pressRow(page, 'Alpha');
    assert.equal((await blinks(page))[0][1], 'ptab-blink');
    await page.reload(); await ready(page); await settle(page);
    assert.equal(await page.locator('#tabBar .ptab').count(), 3);
    assert.equal(await page.locator('#tabBar .ptab-blink').count(), 0, 'restored');
    // 7) openTab of a project open already (one opened meanwhile by another press): the tab given
    // back, nothing blinking (the list blinks it, openProjects).
    const back = await page.evaluate(async ()=>{
      const m = await import('./tabs.js'), t = m.TABS[0];
      return [await m.openTab({ module: t.module, projectId: t.projectId, focus: false }) === t, !!document.querySelector('#tabBar .ptab-blink')];
    });
    assert.deepEqual(back, [true, false]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a project opened from Projects, not open yet: its new tab blinks behind the list, the tab on show the same; one opened on show (from Home, the bar\'s +, Save as) blinks none (v639)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await gammaClosed(page);
    // 1) Gamma's row: its tab comes in the bar and blinks, Alpha's and Beta's not; Beta still the
    // tab behind the list, none marked, the focus not in the bar.
    await pressRow(page, 'Gamma');
    await tabCount(page, 3);
    assert.deepEqual((await blinks(page)).map(x=> x.slice(0, 2)), [['GC · Alpha', ''], ['GC · Beta', ''], ['GC · Gamma', 'ptab-blink']]);
    assert.deepEqual(await where(page), still);
    await blinkOver(page);
    // 2) A tab opened on show blinks not: there is nothing to find. From Home, from the bar's +, by
    // Save as (Gamma's copy).
    const none = async (n, how)=>{ await tabCount(page, n); await settle(page); assert.equal(await page.locator('#tabBar .ptab-blink').count(), 0, how); };
    await openModule(page, 'gc');
    await none(4, 'from Home');
    await page.click('#tabBar .ptab-add'); await page.click('#projNewModal [data-new-module="tauc"]');
    await page.waitForSelector('#tab-tauc.active');
    await none(5, 'from the bar\'s +');
    await switchTab(page, 2);
    await page.click('.proj-saveas'); await page.fill('#projSaveAsInput', 'Gamma copy'); await page.click('#projSaveAsOk');
    await none(6, 'by Save as');
    assert.equal(await activeLabel(page), 'GC · Gamma copy');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a tab past the strip\'s view, its project asked again: scrolled into the strip as it blinks, the page not moved (v638)', async ()=>{
  const { page, errors, close } = await env.page({ viewport: { width: 640, height: 500 } });
  try {
    await twoGc(page);
    for (let i = 0; i < 3; i++) await openModule(page, 'tauc');
    await toList(page);
    const view = ()=> page.evaluate(()=>{
      const bar = document.getElementById('tabBar'), b = bar.getBoundingClientRect(), r = bar.querySelector('.ptab').getBoundingClientRect();
      return { over: bar.scrollWidth > bar.clientWidth, left: bar.scrollLeft, seen: r.left >= b.left - 0.5 && r.right <= b.right + 0.5, page: [scrollX, scrollY] };
    });
    await page.evaluate(()=>{ const bar = document.getElementById('tabBar'); bar.scrollLeft = bar.scrollWidth; scrollTo(0, 0); });
    const before = await view();
    assert.deepEqual([before.over, before.seen], [true, false], 'Alpha out of the strip\'s view: ' + JSON.stringify(before));
    await pressRow(page, 'Alpha');
    const after = await view();
    assert.deepEqual([after.seen, after.left, after.page], [true, 0, [0, 0]], JSON.stringify(after));
    assert.equal((await blinks(page))[0][1], 'ptab-blink');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- The tabs past the strip's width: an arrow at each end (v641) ---- */
// Each arrow shown ([prev, next]: in the page, not hidden at its end); where the strip is
// scrolled, of how far it goes.
const arrows = page => page.evaluate(()=>{
  const bar = document.getElementById('tabBar'), on = a => getComputedStyle(a).display !== 'none' && getComputedStyle(a).visibility !== 'hidden';
  return { shown: [on(document.querySelector('.tab-page-prev')), on(document.querySelector('.tab-page-next'))], left: Math.round(bar.scrollLeft), max: bar.scrollWidth - bar.clientWidth,
    room: getComputedStyle(document.querySelector('.tab-page-prev')).display !== 'none' };
});
// A tab's start on the strip's left edge.
const onEdge = page => page.evaluate(()=>{ const bar = document.getElementById('tabBar'), b = bar.getBoundingClientRect(); return [...bar.children].some(e=> Math.abs(e.getBoundingClientRect().left - b.left) < 1); });
// Every × in the strip's view reached where it is: no arrow over it.
const xsFree = page => page.evaluate(()=>{
  const b = document.getElementById('tabBar').getBoundingClientRect();
  return [...document.querySelectorAll('#tabBar .ptab-x')].every(x=>{
    const r = x.getBoundingClientRect(), cx = r.left + r.width/2;
    return cx < b.left || cx > b.right || x.contains(document.elementFromPoint(cx, r.top + r.height/2));
  });
});
// An arrow pressed, its page turned to its end (the strip's scrollend).
async function turn(page, which){
  await page.evaluate(()=>{ window.__turned = new Promise(f=> document.getElementById('tabBar').addEventListener('scrollend', f, { once: true })); });
  await page.click('.tab-page-' + which);
  await page.evaluate(()=> window.__turned);
  await settle(page);
}

test('the tabs past the strip\'s width: the next arrow at the start, both in the middle, the previous at the end; a click a page, onto a tab\'s edge; the window resized and the tabs closed till they fit, none (v641)', async ()=>{
  const { page, errors, close } = await env.page({ viewport: { width: 640, height: 500 } });
  try {
    await openModule(page, 'gc');
    let a = await arrows(page);
    assert.deepEqual([a.shown, a.room], [[false, false], false], 'one tab: no arrow, no room for them');
    for (let i = 0; i < 5; i++) await openModule(page, MODS[i % MODS.length]);
    // The last opened on show, scrolled into the strip: the + past it, the next arrow there too.
    a = await arrows(page);
    assert.ok(a.room && a.shown[0], 'scrolled to the tab on show: the previous arrow ' + JSON.stringify(a));
    // At the start: the next arrow alone.
    await page.evaluate(()=>{ document.getElementById('tabBar').scrollLeft = 0; });
    await settle(page);
    assert.deepEqual((await arrows(page)).shown, [false, true], 'at the start');
    assert.ok(await xsFree(page), 'every × reached at the start');
    // A page on: a tab's start on the edge, both arrows; on to the end: the previous alone.
    await turn(page, 'next');
    a = await arrows(page);
    assert.ok(a.left > 0 && a.left < a.max && await onEdge(page), 'a page on, onto a tab\'s edge: ' + JSON.stringify(a));
    assert.deepEqual(a.shown, [true, true], 'in the middle');
    assert.ok(await xsFree(page), 'every × reached in the middle');
    for (let i = 0; i < 6 && (await arrows(page)).shown[1]; i++) await turn(page, 'next');
    a = await arrows(page);
    assert.deepEqual([a.shown, a.left], [[true, false], a.max], 'at the end');
    assert.ok(await xsFree(page), 'every × reached at the end');
    // A page back: onto a tab's edge, both arrows.
    await turn(page, 'prev');
    a = await arrows(page);
    assert.ok(a.left < a.max && await onEdge(page), 'a page back, onto a tab\'s edge: ' + JSON.stringify(a));
    assert.deepEqual(a.shown, [true, true]);
    // The window wide enough for every tab: no arrow, no room for them; narrow again, back.
    await page.setViewportSize({ width: 1400, height: 500 }); await settle(page);
    a = await arrows(page);
    assert.deepEqual([a.shown, a.room, a.max <= 1], [[false, false], false, true], 'wide: ' + JSON.stringify(a));
    await page.setViewportSize({ width: 640, height: 500 }); await settle(page);
    assert.equal((await arrows(page)).room, true, 'narrow again');
    // The tabs closed (empty: nothing asked) till they fit: no arrow, no room for them.
    while ((await arrows(page)).room) await page.locator('#tabBar .ptab').last().locator('.ptab-x').click();
    a = await arrows(page);
    assert.ok(await page.locator('#tabBar .ptab').count() >= 2, 'two tabs at least fit');
    assert.deepEqual([a.shown, a.max <= 1], [[false, false], true], 'closed till they fit: ' + JSON.stringify(a));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- A tab's menu (v642) ---- */
const menuOn = page => page.locator('.row-menu').count();
// The menu's items: [its words, disabled].
const menuItems = page => page.evaluate(()=> [...document.querySelectorAll('.row-menu [data-ctl]')].map(b=> [b.textContent, b.getAttribute('aria-disabled') === 'true']));
const tabAt = (page, i)=> page.locator('#tabBar .ptab').nth(i);
// A tab's item chosen from its menu, opened by a right-click.
async function pick(page, i, ctl){ await tabAt(page, i).click({ button: 'right' }); await page.click(`.row-menu [data-ctl="${ctl}"]`); await settle(page); }
const section = page => page.evaluate(()=> document.querySelector('main > .tab.active').id);

test('a tab\'s menu: a right-click opens it on that tab, the tab on show the same; Escape closes it; what does not apply disabled; Save, Show in Projects, Rename, Save as… act on that tab (v642)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await twoGc(page);
    await relabel(page, 'B1');   // (Beta changed)
    await switchTab(page, 0);
    // 1) Alpha's (on show, saved): named by it, lit, nothing to save; Beta's menu-less, Alpha on show.
    await tabAt(page, 0).click({ button: 'right' });
    assert.equal(await menuOn(page), 1);
    assert.equal(await page.locator('.row-menu').getAttribute('aria-label'), 'GC · Alpha');
    assert.deepEqual(await menuItems(page), [['Rename', false], ['Save', true], ['Save as…', false], ['Show in Projects', false], ['Close', false], ['Close others', false], ['Close tabs to the right', false], ['Close all', false]]);
    assert.deepEqual(await page.evaluate(()=> [...document.querySelectorAll('#tabBar .ptab')].map(el=> el.classList.contains('menu-on'))), [true, false]);
    // 2) Escape: closed, nothing else.
    await page.keyboard.press('Escape');
    assert.deepEqual([await menuOn(page), await activeLabel(page)], [0, 'GC · Alpha']);
    // 3) Beta's (hidden, changed, the last): Save to make, no tab to its right. Save: Beta saved, Alpha
    // still on show.
    await tabAt(page, 1).click({ button: 'right' });
    assert.deepEqual((await menuItems(page)).filter(x=> x[1]).map(x=> x[0]), ['Close tabs to the right']);
    await page.click('.row-menu [data-ctl="save"]');
    await page.waitForFunction(()=> !document.querySelector('#tabBar .ptab-star'));
    assert.deepEqual([await tabLabels(page), await activeLabel(page)], [['GC · Alpha', 'GC · Beta'], 'GC · Alpha']);
    // 4) Show in Projects, by the keys: the list on show, Beta's row given the focus.
    await tabAt(page, 1).click({ button: 'right' });
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=> document.activeElement.matches('tr.sess-row'));
    assert.deepEqual([await section(page), await page.evaluate(()=> document.activeElement.querySelector('.proj-rename').value)], ['tab-projects', 'Beta']);
    // 5) Rename, Alpha's behind the list: Alpha on show, its name field chosen, its name selected.
    await pick(page, 0, 'rename');
    assert.equal(await section(page), 'tab-gc');
    assert.deepEqual(await page.evaluate(()=>{ const el = document.activeElement; return [el.classList.contains('project-name-input'), el.value, el.selectionStart, el.selectionEnd]; }), [true, 'Alpha', 0, 5]);
    assert.equal(await activeLabel(page), 'GC · Alpha');
    // 6) Save as…, Beta's (hidden): its name offered; a copy of Beta opens on show.
    await pick(page, 1, 'saveas');
    assert.equal(await page.inputValue('#projSaveAsInput'), 'Beta');
    await page.fill('#projSaveAsInput', 'Beta copy'); await page.click('#projSaveAsOk');
    await tabCount(page, 3);
    assert.equal(await activeLabel(page), 'GC · Beta copy');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a tab\'s menu: Close, Close others, Close tabs to the right and Close all close as its ×, each tab asked about as it is, one kept by the answer staying; the tab on show closed last (v642)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await twoGc(page);
    await relabel(page, 'B1');   // (Beta changed)
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[0]]);   // (never saved)
    await openModule(page, 'tauc');   // (empty, on show)
    assert.deepEqual(await tabLabels(page), ['GC · Alpha', 'GC · Beta*', 'GC · Untitled project*', 'UV-Vis DRS · Untitled project']);
    // 1) Close tabs to the right of Alpha: Beta asked, kept (×); the untitled GC asked, not saved; the
    // empty one on show closed last, unasked: on show the one before it, Beta.
    await pick(page, 0, 'right');
    assert.equal((await banner(page)).text, 'Save “Beta” before closing?');
    await answer(page, 'x');
    assert.equal((await banner(page)).text, 'Save “Untitled project” before closing?');
    await answer(page, 'alt');
    await tabCount(page, 2);
    assert.deepEqual([await tabLabels(page), await activeLabel(page)], [['GC · Alpha', 'GC · Beta*'], 'GC · Beta*']);
    // 2) Close others of Alpha: Beta (on show) asked, saved, closed; Alpha on show.
    await pick(page, 0, 'others');
    assert.equal((await banner(page)).text, 'Save “Beta” before closing?');
    await answer(page, 'ok');
    await tabCount(page, 1);
    assert.equal(await activeLabel(page), 'GC · Alpha');
    assert.ok(await page.evaluate(async ()=> JSON.stringify((await (await import('./db.js')).allProjects()).find(r=> r.title === 'Beta').state).includes('B1')), 'Beta saved with its change');
    // 3) Close, an empty tab's: closed, unasked, the one before it on show.
    await openModule(page, 'gc'); await loadFiles(page, 'gc', [env.fx.files.gc[1]]);
    await openModule(page, 'xrd');
    await pick(page, 2, 'close');
    await tabCount(page, 2);
    assert.equal(await activeLabel(page), 'GC · Untitled project*');
    // 4) Close all, from Alpha's: Alpha closed unasked, the untitled one (on show, last) asked, not saved: Home.
    await pick(page, 0, 'all');
    assert.equal((await banner(page)).text, 'Save “Untitled project” before closing?');
    await answer(page, 'alt');
    await tabCount(page, 0);
    assert.equal(await section(page), 'tab-home');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a tab\'s menu: a finger held on a tab opens it at the finger, the tab on show the same, the click it ends with eaten; an item tapped done (v642)', async ()=>{
  const { page, ctx, errors, close } = await env.page({ touch: true });
  try {
    await openModule(page, 'gc'); await openModule(page, 'tauc');
    const cdp = await ctx.newCDPSession(page);
    const b = await tabAt(page, 0).locator('.ptab-label').boundingBox(), p = { x: b.x + b.width/2, y: b.y + b.height/2 };
    const touch = (type, q)=> cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q.x, y: q.y, id: 1 }] : [] });
    await touch('touchStart', p); await page.waitForTimeout(750); await touch('touchEnd'); await settle(page);
    assert.equal(await menuOn(page), 1, 'held: the menu');
    const m = await page.locator('.row-menu').boundingBox();
    assert.ok(Math.abs(m.x - p.x) < 1 && Math.abs(m.y - p.y) < 1, 'at the finger: ' + JSON.stringify([m, p]));
    assert.equal(await page.locator('.row-menu').getAttribute('aria-label'), 'GC · Untitled project');
    assert.equal(await activeLabel(page), 'UV-Vis DRS · Untitled project', 'the tab on show the same');
    const it = await page.locator('.row-menu [data-ctl="others"]').boundingBox();
    await page.touchscreen.tap(it.x + it.width/2, it.y + it.height/2); await settle(page);
    assert.deepEqual([await tabLabels(page), await activeLabel(page)], [['GC · Untitled project'], 'GC · Untitled project']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

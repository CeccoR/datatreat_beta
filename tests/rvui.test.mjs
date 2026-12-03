/* The Rietveld card's dealings with the instrumental standard.
   A: Refine and Refine all with no refined standard ask in a window at the centre of the
   screen (utils.js confirmModal), not a banner: its primary focused, Tab kept inside,
   Escape, × and a click beside it answering neither, the focus back on the button that
   asked; "Load a standard…" opens the standard's window, "Refine without the standard"
   refines the pattern alone, "Refine the standard first" the standard and then it.
   B: the standard's Settings hold only what applies to it, nothing disabled for good;
   the samples' keep every row.
   C: while the standard refines, its window closed, every Rietveld card's "Instrumental
   standard…" says so (a card added meanwhile, after Home and back, another project opened
   and the XRPD tab shown again, nothing asked: v518, that card undone and redone, an undo
   stopped at the run's start), and stops saying so when the run ends or is stopped.
   D (v568): Settings… on a card with no phase, its window built (its start, its Refinement
   settings: 17, to v567 empty), and built again when an undo takes the phases away (to v567
   the removed phase's rows stayed); a result whose statistics are missing (χ² null, as a NaN
   or ∞ comes back from JSON; no stats) restored with a dash for them (16, to v567 the restore
   threw); a project whose Rietveld phases are no list restored whole, with no phase (18, to
   v567 it stopped halfway).
   E (v611, the user's request): the standard's window laid out as the card, from its markup: the
   side beside the plot spanning its frame, its boxes' top on the frame's top, its buttons the
   card's first of each row (Refine, Settings…, Clear), alone in theirs and the side's width, as
   high as the card's; at 375 px stacked, the side's width still, nothing wider than the window.
   Fails on v610 (its Refine, Settings… and Clear in one row of three).
   F (v612, the user's request): the built-in LaB6's lot, first in its section of the standard's
   Settings… (SRM 660a, 660b, 660c): 660b by default, its name, its certified cell and the line of
   what Refine will refine saying it; another chosen, its section renamed with the focus kept, its
   row, details and state the lot's; an undo and a redo. The standard refined on 660c, then 660b
   chosen: the result kept and drawn on 660c's cell, its line saying 660c, no curve lost. A project of none (to v611), another lot chosen before it: 660b, the result as it was.
   Fails on v611 (660c alone, no lot). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, loadFiles, moduleState, until, settle, banner, undo, firstTop } from './helpers.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const P = '#xrdR2';   // the default deck's second card, a Rietveld one
const modal = page => page.evaluate(()=>{
  const m = document.querySelector('.confirm-modal');
  if (!m) return null;
  const b = m.querySelector('.modal-box'), r = b.getBoundingClientRect(), a = document.activeElement;
  return { role: b.getAttribute('role'), modal: b.getAttribute('aria-modal'), text: m.querySelector('.confirm-msg').textContent,
    buttons: [...m.querySelectorAll('button')].map(x=> x.textContent || x.getAttribute('aria-label')),
    focus: a && b.contains(a) ? (a.textContent || a.getAttribute('aria-label')) : null,
    dx: Math.abs(r.x + r.width/2 - document.documentElement.clientWidth/2), dy: Math.abs(r.y + r.height/2 - innerHeight/2) };
});
const gone = page => page.waitForFunction(()=> !document.querySelector('.confirm-modal'));
const focusId = page => page.evaluate(()=> document.activeElement && document.activeElement.id);
const banners = page => page.locator('.pwa-confirm').count();
const label = (page, id = 'Refine')=> page.textContent(P + id);
const card = async (page, id = 2)=> ((await moduleState(page, 'xrd')).cards.find(c=> c.id === id) || {}).states?.rietveld || {};
// (a press within 600 ms of the last is not taken: a double click)
const press = async (page, sel)=>{ await page.waitForTimeout(650); await page.click(sel); await page.waitForSelector('.confirm-modal'); };
const idle = (page, sel, timeout = 120000)=> page.waitForFunction(s=> document.querySelector(s).textContent === 'Refine', sel, { timeout });
// The settings modal on show (each card has its own, the hidden ones in the page too).
const shownBox = page => page.waitForFunction(()=> [...document.querySelectorAll('.rvs-box')].some(b=> b.closest('.modal-backdrop').style.display === 'flex' && b.querySelector('[data-row]')));

async function setup(page){
  await openModule(page, 'xrd');
  await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
  await page.setInputFiles(P + 'CifInput', env.fx.cif);
  await page.waitForSelector(P + 'PhaseList input[data-on]');
}
// The standard's file, given in its window (opened from the card), the window closed after.
async function loadStd(page){
  await page.click(P + 'Std');
  await page.waitForSelector('#xrdStdRv', { state: 'visible' });
  await page.setInputFiles('#xrdStdRvFiles', env.fx.std);
  await page.waitForFunction(()=> /s11/.test(document.querySelector('#xrdStdRv .xrd-std-file').textContent));
  await page.keyboard.press('Escape');
  await page.waitForSelector('#xrdStdRv', { state: 'hidden' });
  await settle(page);
}

test('A: the question about the standard is a centred modal: its three answers, Escape, ×, focus', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await setup(page);
    // No standard loaded: asked, in a window, the primary focused.
    await page.click(P + 'Refine');
    await page.waitForSelector('.confirm-modal');
    let m = await modal(page);
    assert.equal(m.role, 'alertdialog'); assert.equal(m.modal, 'true');
    assert.match(m.text, /No instrumental standard is loaded/);
    assert.deepEqual(m.buttons, ['Cancel', 'Refine without the standard', 'Load a standard…']);
    assert.equal(m.focus, 'Load a standard…');
    assert.ok(m.dx < 20 && m.dy < 20, `centred (off by ${m.dx}, ${m.dy} px)`);
    assert.equal(await banners(page), 0, 'no banner');
    // Tab goes round its buttons only.
    for (let i = 0; i < 4; i++){ await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab'); assert.ok((await modal(page)).focus, 'the focus kept in the window'); }
    // Escape: neither, the focus back on Refine.
    await page.keyboard.press('Escape');
    await gone(page);
    assert.equal(await label(page), 'Refine');
    assert.equal(await focusId(page), 'xrdR2Refine');
    // ×, from Refine all: neither, the focus back on Refine all.
    await press(page, P + 'RefineAll');
    await page.click('.confirm-modal .confirm-x');
    await gone(page);
    assert.equal(await focusId(page), 'xrdR2RefineAll');
    // A click beside the box: neither.
    await press(page, P + 'Refine');
    await page.mouse.click(8, 450);
    await gone(page);
    assert.equal(await label(page), 'Refine');
    assert.deepEqual(Object.keys((await card(page)).results || {}), [], 'nothing refined');
    // "Load a standard…" (Enter on the primary): the standard's window.
    await press(page, P + 'Refine');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await page.setInputFiles('#xrdStdRvFiles', env.fx.std);
    await page.waitForFunction(()=> /s11/.test(document.querySelector('#xrdStdRv .xrd-std-file').textContent));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#xrdStdRv', { state: 'hidden' });
    // Loaded, not refined: "Refine without the standard" refines the pattern alone.
    await press(page, P + 'Refine');
    m = await modal(page);
    assert.match(m.text, /The instrumental standard is not refined/);
    assert.deepEqual(m.buttons, ['Cancel', 'Refine without the standard', 'Refine the standard first']);
    assert.equal(m.focus, 'Refine the standard first');
    await page.click('.confirm-modal .btn:not(.primary)');
    await gone(page);
    assert.equal(await focusId(page), 'xrdR2Refine');
    await idle(page, P + 'Refine');
    await settle(page);
    let st = await moduleState(page, 'xrd');
    assert.deepEqual(Object.keys((await card(page)).results), ['s00.xrdml']);
    assert.deepEqual(Object.keys(st.stdRv.results || {}), [], 'the standard not refined');
    // "Refine the standard first": the standard, then the pattern on show.
    await page.click(P + 'Next');
    await press(page, P + 'Refine');
    await page.click('.confirm-modal .btn.primary');
    await gone(page);
    await until(async ()=> Object.keys((await moduleState(page, 'xrd')).stdRv.results || {}).length, { timeout: 120000, what: 'the standard refined' });
    await idle(page, P + 'Refine');
    await settle(page);
    st = await moduleState(page, 'xrd');
    assert.deepEqual(Object.keys(st.stdRv.results), ['s11.xrdml']);
    assert.deepEqual(Object.keys((await card(page)).results).sort(), ['s00.xrdml', 's01.xrdml']);
    assert.ok((await card(page)).results['s01.xrdml'].irf, 'refined with the standard\'s profile');
    // Refined: no question.
    await page.waitForTimeout(650);
    await page.click(P + 'Refine');
    await page.waitForTimeout(300);
    assert.equal(await modal(page), null);
    await page.click(P + 'Refine');   // (Cancel)
    await idle(page, P + 'Refine');
    assert.equal(await banners(page), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('B: the standard\'s Settings show only what applies to it; the samples\' every row', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await setup(page);
    await loadStd(page);
    const box = ()=> page.evaluate(()=>{
      const b = [...document.querySelectorAll('.rvs-box')].find(x=> x.closest('.modal-backdrop').style.display === 'flex');
      const keys = a => [...b.querySelectorAll(`[${a}]`)].map(e=> e.getAttribute(a));
      return { rows: keys('data-row'), holds: keys('data-hold'), fits: keys('data-fit-row'), na: b.querySelectorAll('.is-na').length,
        // (v608: its window, the first section, apart: its fields disabled while it is Whole, xrdwindow.test.mjs)
        disabled: [...b.querySelectorAll('input, select, button')].filter(c=> c.disabled && !c.closest('.rvs-win')).map(c=> c.dataset.on || c.dataset.depth || c.dataset.hold || c.dataset.fit || c.dataset.fitAuto || c.dataset.start || c.textContent),
        win: !!b.querySelector('.rvs-win select') };
    });
    await page.click(P + 'Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await page.click('#xrdStdRSettings');
    await shownBox(page);
    let s = await box();
    assert.deepEqual([s.rows, s.win], [['adp', 'po'], true], 'the standard\'s rows, its window');
    assert.deepEqual(s.holds, ['linear', 'cell', 'instrument', 'adp', 'texture'], 'the groups it can hold');
    assert.deepEqual(s.fits, ['maxIter', 'shiftTol', 'lambda', 'bgDegree', 'bgInv', 'zeroRange'], 'its Refinement settings');
    assert.equal(s.na, 0);
    // What is disabled now is so only until chosen: the texture's depth, the holds (the start
    // the CIF), the 1/2θ term's value (automatic) and Defaults (nothing changed).
    assert.deepEqual(s.disabled.sort(), ['Defaults', 'adp', 'bgInv', 'cell', 'instrument', 'linear', 'po', 'texture'].sort());
    await page.check('.modal-backdrop[style*="flex"] .rvs-box [data-on="po"]');
    await page.click('.modal-backdrop[style*="flex"] .rvs-box [data-start="last"]');
    await page.uncheck('.modal-backdrop[style*="flex"] .rvs-box [data-fit-auto="bgInv"]');
    await settle(page);
    s = await box();
    assert.deepEqual(s.disabled, [], 'nothing disabled once chosen');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#xrdStdRv', { state: 'hidden' });
    // The samples' Settings: every row, every group, the cell search and the shape's.
    await page.click(P + 'Settings');
    await shownBox(page);
    s = await box();
    assert.deepEqual(s.rows, ['size', 'wppm', 'strain', 'faults', 'adp', 'occ', 'po']);
    assert.deepEqual(s.holds, ['linear', 'cell', 'instrument', 'sizestrain', 'shape', 'faults', 'adp', 'occ', 'texture']);
    assert.deepEqual(s.fits, ['maxIter', 'shiftTol', 'lambda', 'bgDegree', 'bgInv', 'cellRange', 'shapeFull', 'shapeTiltSets', 'shapeLine']);
    // (v528: the shape's size line, a list: Lorentzian by default, the exact line kept in the card's state)
    const lineSel = '.modal-backdrop[style*="flex"] [data-fit="shapeLine"]', fitNow = async ()=> (await moduleState(page, 'xrd')).cards.find(c=> c.id === 2).states.rietveld.fit || {};
    assert.equal(await page.$eval(lineSel, e=> e.value), 'lorentz');
    await page.selectOption(lineSel, 'exact');
    await settle(page);
    assert.deepEqual(await fitNow(), { shapeLine: 'exact' });
    await page.selectOption(lineSel, 'lorentz');
    await settle(page);
    assert.deepEqual(await fitNow(), {});
    await page.keyboard.press('Escape');
    // The standard's settings kept whole (the rows not shown off, the groups kept).
    const st = (await moduleState(page, 'xrd')).stdRv;
    assert.deepEqual(st.std.on, { size: false, wppm: false, strain: false, faults: false, adp: true, occ: false, po: true });
    assert.deepEqual(st.hold, ['cell', 'instrument', 'sizestrain', 'shape', 'faults', 'adp', 'occ', 'texture']);
    // Defaults: on a sample's as before, enabled by any key kept (the zero scan's, which it
    // does not show, too); on the standard's, by a key it shows only (the shape's kept so).
    const defaults = async (w, fit)=>{
      await page.evaluate(async ([w, fit])=>{
        const u = await import('./utils.js'), s = structuredClone(u.getModuleState('xrd'));
        if (w === 'std') s.stdRv.fit = fit; else s.cards.find(c=> c.id === 2).states.rietveld.fit = fit;
        u.restoreModuleState('xrd', s); u.redrawAll();
      }, [w, fit]);
      await settle(page);
      if (w === 'std'){ await page.click(P + 'Std'); await page.waitForSelector('#xrdStdRv', { state: 'visible' }); await page.click('#xrdStdRSettings'); }
      else await page.click(P + 'Settings');
      await shownBox(page);
      const def = '.modal-backdrop[style*="flex"] [data-fit-def]', dis = await page.$eval(def, b=> b.disabled);
      if (!dis) await page.click(def);
      await page.keyboard.press('Escape');
      if (w === 'std'){ await page.keyboard.press('Escape'); await page.waitForSelector('#xrdStdRv', { state: 'hidden' }); }
      const s = await moduleState(page, 'xrd');
      return [dis, w === 'std' ? s.stdRv.fit : (s.cards.find(c=> c.id === 2).states.rietveld.fit || {})];
    };
    assert.deepEqual(await defaults('sample', { zeroRange: 2 }), [false, {}]);
    assert.deepEqual(await defaults('std', { shapeFull: 5 }), [true, { shapeFull: 5 }]);
    assert.deepEqual(await defaults('std', { zeroRange: 2 }), [false, {}]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('C: the standard refining, its window closed: every card\'s Instrumental standard… says so until it ends', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await setup(page);
    await loadStd(page);
    // The worker's answers held until released: a run as long as the test needs.
    await page.evaluate(()=>{
      const W = window.Worker; window.__held = [];
      window.Worker = class extends W {
        addEventListener(t, fn, o){
          if (t !== 'message') return super.addEventListener(t, fn, o);
          const g = e=>{ if (window.__hold && e.data && e.data.type === 'result') window.__held.push(()=> fn(e)); else fn(e); };
          (this.__m || (this.__m = new Map())).set(fn, g);
          return super.addEventListener(t, g, o);
        }
        removeEventListener(t, fn, o){ return super.removeEventListener(t, (t === 'message' && this.__m && this.__m.get(fn)) || fn, o); }
      };
      window.__hold = true;
      window.__release = ()=>{ window.__hold = false; window.__held.splice(0).forEach(f=> f()); };
    });
    const btn = id => page.evaluate(id=>{ const b = document.getElementById(id);
      return { run: b.classList.contains('rv-std-run'), busy: b.getAttribute('aria-busy'), name: b.getAttribute('aria-label'), title: b.title }; }, id);
    const idleTitle = (await btn('xrdR2Std')).title;
    const busyNow = async (id, what)=>{ const b = await btn(id);
      assert.ok(b.run, what + ': the spinner'); assert.equal(b.busy, 'true', what + ': aria-busy');
      assert.match(b.name, /^Instrumental standard… \(refining/, what + ': its name'); assert.match(b.title, /being refined/, what + ': its title'); };
    const idleNow = async (id, what)=>{ assert.deepEqual(await btn(id), { run: false, busy: null, name: null, title: idleTitle }, what); };
    await idleNow('xrdR2Std', 'before');
    // Refined from its window, the window closed.
    await page.click(P + 'Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await page.click('#xrdStdRRefine');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#xrdStdRv', { state: 'hidden' });
    await busyNow('xrdR2Std', 'running');
    await until(()=> page.evaluate(()=> window.__held.length), { timeout: 60000, what: 'the worker\'s answer' });
    await busyNow('xrdR2Std', 'its answer held');
    assert.match((await btn('xrdR2Std')).name, /\d+ %\)$/, 'its progress');
    // A card added meanwhile.
    await page.click('#xrdAddAn');
    await page.click('.an-menu [data-kind="rietveld"]');
    await page.waitForSelector('#xrdR3Std');
    await busyNow('xrdR3Std', 'a card added');
    // Home and back.
    await page.click('#nav button[data-tab="home"]');
    await page.locator('#tabBar .ptab').first().locator('.ptab-label').click();
    await page.waitForSelector('#tab-xrd.active');
    await settle(page);
    await busyNow('xrdR2Std', 'Home and back');
    // Another project opened: nothing asked, it opens on show, the run going on in the XRPD
    // tab left (v518: each XRPD tab an instance of its own; to v517 leaving asked to stop it).
    await page.click('#nav button[data-tab="home"]');
    await page.click('.home-card[data-go="tauc"]');
    await page.waitForSelector('#tab-tauc.active');
    assert.equal(await banner(page), null, 'nothing asked');
    await page.locator('#tabBar .ptab').first().locator('.ptab-label').click();
    await page.waitForSelector('#tab-xrd.active');
    await settle(page);
    assert.equal(await page.locator('#tabBar .ptab').count(), 2);
    await busyNow('xrdR2Std', 'the tab left and shown again');
    // Undo during the run: the card added meanwhile goes (a step taken during it); a second
    // stops at the run's start, nothing more undone, nothing said (to v508 a banner said undo
    // waited); a redo brings the card back, showing the run. Still running.
    await page.evaluate(()=> document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Control+z');
    await page.waitForSelector('#xrdR3Std', { state: 'detached' });
    await settle(page);
    const atStart = await moduleState(page, 'xrd');
    await page.keyboard.press('Control+z');
    await settle(page);
    assert.deepEqual(await moduleState(page, 'xrd'), atStart, 'nothing undone below the run\'s start');
    assert.equal(await page.locator('.pwa-confirm.show, .confirm-modal').count(), 0, 'nothing said');
    await busyNow('xrdR2Std', 'an undo stopped at the run\'s start');
    await page.keyboard.press('Control+y');
    await page.waitForSelector('#xrdR3Std');
    await settle(page);
    await busyNow('xrdR3Std', 'the card added, back by a redo');
    // The window opened again shows the run.
    await page.click(P + 'Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    assert.equal(await page.textContent('#xrdStdRRefine'), 'Cancel');
    assert.ok(await page.isVisible('#xrdStdRProgWrap'));
    await page.keyboard.press('Escape');
    await page.waitForSelector('#xrdStdRv', { state: 'hidden' });
    // The run ends: every card's button as before.
    await page.evaluate(()=> window.__release());
    await idle(page, '#xrdStdRRefine');
    await settle(page);
    await idleNow('xrdR2Std', 'ended'); await idleNow('xrdR3Std', 'ended, the card added');
    assert.deepEqual(Object.keys((await moduleState(page, 'xrd')).stdRv.results), ['s11.xrdml']);
    // Another run, stopped from its window: as before at once.
    await page.evaluate(()=>{ window.__hold = true; });
    await page.click(P + 'Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await page.waitForTimeout(650);   // (a press within 600 ms of Cancel turning back to Refine is not taken)
    await page.click('#xrdStdRRefine');
    await busyNow('xrdR2Std', 'a second run');
    await page.waitForTimeout(650);
    await page.click('#xrdStdRRefine');   // (Cancel)
    await idle(page, '#xrdStdRRefine');
    await idleNow('xrdR2Std', 'stopped');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(async ()=> (await import('./utils.js')).moduleBusy('xrd')), null);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('D: Settings… with no phase; a result without its statistics; phases that are no list', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    const body = ()=> page.evaluate(()=>{
      const b = [...document.querySelectorAll('.rvs-box')].find(x=> x.closest('.modal-backdrop').style.display === 'flex');
      return b ? { secs: b.querySelectorAll('[data-sec]').length, starts: b.querySelectorAll('[data-start]').length, fits: b.querySelectorAll('[data-fit-row]').length } : null;
    });
    // No phase: its window built, the start and the Refinement settings in it.
    await page.click(P + 'Settings');
    const none = await body();
    assert.ok(none && none.secs === 0 && none.starts === 2 && none.fits > 0, 'built with no phase: ' + JSON.stringify(none));
    await page.keyboard.press('Escape');
    // A phase added, its window open, the addition undone: its rows gone with it.
    await page.setInputFiles(P + 'CifInput', env.fx.cif);
    await page.waitForSelector(P + 'PhaseList input[data-on]');
    await page.click(P + 'Settings');
    assert.equal((await body()).secs, 1, 'the phase\'s rows');
    await undo(page);
    assert.deepEqual(await body(), { ...none }, 'undone: no phase\'s rows, the rest there');
    await page.keyboard.press('Escape');
    await undo(page, true);
    // A result with χ² null, one with no statistics: restored, a dash for each number missing.
    // (the state edited in the page: its Rietveld card's results, of this engine — v590: one of
    // another is computed again as it is put back —, and phases, the Scherrer card's height)
    const put = (page, { results, phases, height })=> page.evaluate(async ({ results, phases, height })=>{
      const u = await import('./utils.js'), s = structuredClone(u.getModuleState('xrd')), rv = s.cards.find(c=> c.id === 2).states.rietveld;
      const { ENGINE_ID } = await import('./xrd-rietveld.js');
      if (results) rv.results = Object.fromEntries(Object.entries(results).map(([k, r])=> [k, { ...r, engine: ENGINE_ID }]));
      if (phases !== undefined){ rv.phases = phases; s.cards.find(c=> c.id === 1).states.scherrer.shared.pkHeight = height; }
      try { u.restoreModuleState('xrd', s); u.redrawAll(); } catch(e){ return 'threw: ' + e.message; }
      return 'ok';
    }, { results, phases, height });
    const fit = ()=> page.$$eval(P + 'Results .pg-stat b', bs=> bs.slice(0, 3).map(b=> b.textContent));
    assert.equal(await put(page, { results: { 's00.xrdml': { params: { 'p1.scale': 1 }, stats: { Rwp: 0.12, Rexp: 0.05, chi2: null }, phases: [1], at: 1 } } }), 'ok');
    await settle(page);
    assert.deepEqual(await fit(), ['12.00%', '5.00%', '—']);
    assert.equal(await put(page, { results: { 's00.xrdml': { params: { 'p1.scale': 1 }, phases: [1], at: 2 } } }), 'ok');
    await settle(page);
    assert.deepEqual(await fit(), ['—', '—', '—']);
    // Phases that are no list: the project restored whole, the card with no phase.
    const before = await moduleState(page, 'xrd');
    for (const [i, junk] of ['x', 5, {}].entries()){
      assert.equal(await put(page, { phases: junk, height: 7 + i }), 'ok', JSON.stringify(junk));
      await settle(page);
      const st = await moduleState(page, 'xrd');
      assert.deepEqual([st.files.map(f=> f.name), st.cards.map(c=> c.id), st.cards.find(c=> c.id === 2).states.rietveld.phases, st.cards.find(c=> c.id === 1).states.scherrer.shared.pkHeight],
        [before.files.map(f=> f.name), [1, 2], [], 7 + i], JSON.stringify(junk));
      assert.equal(await page.locator(P + 'PhaseList input[data-on]').count(), 0);
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('E: the standard\'s window as the card: its side spanning the plot, its boxes on the frame\'s top, its buttons the first of the card\'s rows, one per row', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await setup(page);
    await loadStd(page);
    const W = '#xrdStdRv .xrd-std-box';
    const geo = root => page.evaluate(root=>{
      const b = document.querySelector(root), r = e => e.getBoundingClientRect(), side = b.querySelector('.pside > .pside-col.rv-side'), plot = r(b.querySelector('.pside-plot svg.plot'));
      return { side: [r(side).left, r(side).right, r(side).top, r(side).bottom], plot: [plot.top, plot.bottom],
        rows: [...side.querySelectorAll(':scope > .rv-btns')].map(row=> [...row.children].map(x=> ({ t: x.textContent, x: r(x).left, w: r(x).width, h: r(x).height }))),
        wide: b.scrollWidth <= b.clientWidth };
    }, root);
    const card = await geo('#tab-xrd .an-card:nth-child(2)');
    assert.deepEqual(card.rows.map(q=> q.map(x=> x.t)), [['Refine', 'Refine all'], ['Settings…', 'Instrumental standard…'], ['Clear', 'Clear all']], 'the card\'s');
    await page.click(P + 'Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await settle(page);
    const fits = (g, what)=>{
      assert.deepEqual(g.rows.map(q=> q.map(x=> x.t)), [['Refine'], ['Settings…'], ['Clear']], what + ': its rows');
      for (const [b] of g.rows) assert.ok(Math.abs(b.x - g.side[0]) < 1 && Math.abs(b.w - (g.side[1] - g.side[0])) < 1 && Math.abs(b.h - card.rows[0][0].h) < 1, `${what}: ${b.t} the side's width, the card's height: ${JSON.stringify(g)}`);
      assert.ok(g.wide, what + ': nothing wider than the window');
    };
    const g = await geo(W);
    fits(g, 'desktop');
    assert.ok(Math.abs(g.side[2] - g.plot[0]) <= 1 && Math.abs(g.side[3] - g.plot[1]) <= 1, `the side spanning the plot's frame: ${JSON.stringify(g)}`);
    const t = await firstTop(page, W, { frame: 'svg.plot', block: '.pside-col > .rv-boxes' });
    assert.ok(Math.abs(t.top - t.frame) <= 1, `its boxes on the frame's top: ${JSON.stringify(t)}`);
    await page.setViewportSize({ width: 375, height: 800 });
    await settle(page);
    const n = await geo(W);
    fits(n, '375 px');
    assert.ok(n.side[2] >= n.plot[1], 'stacked under the plot: ' + JSON.stringify(n));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('F: the built-in LaB6\'s lot in the standard\'s Settings…: 660b by default; another chosen; a result refined on another lot kept and drawn, saying it; a project of none 660b', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await setup(page);
    await loadStd(page);
    const W = '#xrdStdR';
    const shows = ()=> page.evaluate(()=>{
      const t = s => (document.querySelector(s) || {}).textContent;
      return { row: document.querySelector('#xrdStdRPhaseList .rv-cif').title, name: t('#xrdStdRCellInfo .rv-ci-name'), cell: t('#xrdStdRCellInfo .rv-ci-file'),
        fit: t('#xrdStdRFitSet'), legend: t('#xrdStdRLegend'), lost: /cannot be drawn/.test(t('#xrdStdRResults')) };
    });
    const lotNow = async ()=> (await moduleState(page, 'xrd')).stdRv.lot;
    const choose = async lot =>{
      await page.click(W + 'Settings'); await shownBox(page);
      await page.focus(W + 'Lot'); await page.selectOption(W + 'Lot', lot); await settle(page);
      const at = await page.evaluate(()=>{ const l = document.querySelector('#xrdStdRLot'); return [document.activeElement.id, l.value, l.closest('.rvs-sec').querySelector('.rvs-head b').textContent]; });
      await page.keyboard.press('Escape'); await settle(page);
      return at;
    };
    await page.click(P + 'Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await settle(page);
    let s = await shows();
    assert.deepEqual([s.row, s.name, s.cell, await lotNow()], ['LaB₆ (NIST SRM 660b) · built in', 'LaB₆ (NIST SRM 660b)', 'built in, the certified cell of its lot: a = 4.15691(8) Å at 22.5 °C', '660b']);
    assert.match(s.fit, /^LaB₆ \(NIST SRM 660b\): /, 'what Refine will refine');
    // Its row: first in the LaB6's section, the three lots.
    await page.click(W + 'Settings'); await shownBox(page);
    assert.deepEqual(await page.evaluate(()=>{ const l = document.querySelector('#xrdStdRLot'), row = l.closest('.rvs-row'), sec = l.closest('.rvs-sec');
      return [l.value, [...l.options].map(o=> o.textContent), row.querySelector('label').textContent, sec.querySelector('.rvs-row') === row, sec.dataset.sec, document.querySelectorAll('[data-lot]').length]; }),
    ['660b', ['SRM 660a', 'SRM 660b', 'SRM 660c'], 'LaB₆ lot', true, '0', 1]);
    await page.keyboard.press('Escape'); await settle(page);
    // Another lot: its section renamed, the focus kept; its name, cell and state; undone, redone.
    assert.deepEqual(await choose('660c'), ['xrdStdRLot', '660c', 'LaB₆ (NIST SRM 660c)']);
    s = await shows();
    assert.deepEqual([s.row, s.cell, await lotNow()], ['LaB₆ (NIST SRM 660c) · built in', 'built in, the certified cell of its lot: a = 4.156826(80) Å at 22.5 °C', '660c']);
    await undo(page);
    assert.deepEqual([(await shows()).name, await lotNow()], ['LaB₆ (NIST SRM 660b)', '660b'], 'undone');
    await undo(page, true);
    assert.deepEqual([(await shows()).name, await lotNow()], ['LaB₆ (NIST SRM 660c)', '660c'], 'redone');
    // Refined on 660c, then 660b chosen: the result kept, drawn on its own lot, saying it.
    await page.click(W + 'Refine');
    await idle(page, W + 'Refine');
    await settle(page);
    s = await shows();
    const r = (await moduleState(page, 'xrd')).stdRv.results['s11.xrdml'], at = r.at;
    assert.match(s.fit, /^LaB₆ \(NIST SRM 660c\): /);
    assert.deepEqual([r.cells, /calculated/.test(s.legend), s.lost], [{ 0: '4.156826,4.156826,4.156826,90,90,90' }, true, false], 'refined in 660c\'s cell');
    await choose('660b');
    s = await shows();
    assert.deepEqual([s.row, await lotNow()], ['LaB₆ (NIST SRM 660b) · built in', '660b']);
    assert.match(s.fit, /^LaB₆ \(NIST SRM 660c\): /, 'the result\'s line: its lot');
    assert.deepEqual([/calculated/.test(s.legend), s.lost], [true, false], 'drawn, on 660c\'s cell');
    // A project of none (to v611), 660a chosen before it: 660b, the result as it was.
    await choose('660a');
    await page.evaluate(async ()=>{
      const u = await import('./utils.js'), st = structuredClone(u.getModuleState('xrd'));
      delete st.stdRv.lot; u.restoreModuleState('xrd', st); u.redrawAll();
    });
    await settle(page);
    s = await shows();
    const st = (await moduleState(page, 'xrd')).stdRv;
    assert.deepEqual([s.row, st.lot, st.results['s11.xrdml'].at], ['LaB₆ (NIST SRM 660b) · built in', '660b', at]);
    assert.match(s.fit, /^LaB₆ \(NIST SRM 660c\): /);
    assert.deepEqual([/calculated/.test(s.legend), s.lost], [true, false]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

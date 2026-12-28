/* The analysis cards and the XRPD Scherrer card:
   - + Add peak left as its card is folded by the arrow, clicked or by Enter (the button
     off, the guide gone, no peak placed), not by a move's folds; and as the standard's
     window closes (4b);
   - the baseline's width undone and redone, step by step, the field and the state together, in
     both all / one modes and in the standard's window, with no box beside it (v649: the baseline
     always taken off, the Kα₁ curve drawn); a select undone with the focus on it; Ctrl+Z with the
     focus still on a box just ticked, a file's in the list (5b: the key is the history's on a
     box, utils.js; to v648 the baseline's);
   - a card an undo or a redo brings back (closed by its ×, or added) brought into view, in
     every module with cards (XRPD, DRS, GC, EPR), whole over a scrollbar along the page's foot
     (v584); not on a tab switch nor a project opened (N1);
   - a Scherrer card zoomed and folded, unfolded after another card's arrow stepped the
     sample: the new sample at its full range, as when stepped unfolded (21, v568; to v567 at
     the zoom the card had on the other); with nothing stepped, the zoom kept; a file left out,
     taken in or removed, or an undo, while it is folded, the same (21b, v569);
   - a card's kinds' menu closed by an undo or a redo; a kind picked for a card gone does
     nothing (22, v569); closed with its card closed from the keyboard, a scroll leaving it
     closed (22b, v570); by the keys as the row menu, the focus back on its anchor, and inside
     the page short of its scrollbar (22c, v582). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, loadFiles, settle, moduleState, history, undo, switchTab } from './helpers.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

// The add-peak mode of a Scherrer panel (prefix p): its button, its guide, the plot's
// readout (held off while a peak is placed).
const addMode = (page, p)=> page.evaluate(p=>{
  const svg = document.getElementById(p + 'Svg');
  return { on: document.getElementById(p + 'AddPeak').classList.contains('is-on'), guide: svg.querySelectorAll('.add-guide').length, readout: !svg._suppressReadout };
}, p);
const OFF = { on: false, guide: 0, readout: true };
async function arm(page, p){
  await page.click('#' + p + 'AddPeak');
  const b = await page.locator('#' + p + 'Svg').boundingBox();
  await page.mouse.move(b.x + b.width*0.5, b.y + b.height*0.5);
  await page.mouse.move(b.x + b.width*0.55, b.y + b.height*0.5);
  const m = await addMode(page, p);
  assert.ok(m.on && m.guide > 0 && !m.readout, 'armed, its guide drawn: ' + JSON.stringify(m));
}
const card = (mod, id)=> `#tab-${mod} .an-card[data-an="${id}"]`;
// Fold or unfold a card by its arrow, the animation over.
async function foldBtn(page, mod, id){ await page.click(card(mod, id) + ' .an-fold'); await page.waitForTimeout(450); await settle(page); }

test('4b: + Add peak is left as its card folds, and as the standard\'s window closes', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    await arm(page, 'xrdA1');
    await foldBtn(page, 'xrd', 1);
    assert.deepEqual(await addMode(page, 'xrdA1'), OFF, 'folded: the mode left');
    await foldBtn(page, 'xrd', 1);
    assert.deepEqual(await addMode(page, 'xrdA1'), OFF, 'unfolded again: still off');
    // A move folds every card for a while: no fold of the user's, the mode stays.
    await arm(page, 'xrdA1');
    const g = await page.locator(card('xrd', 1) + ' .an-grip').boundingBox();
    await page.mouse.move(g.x + g.width/2, g.y + g.height/2);
    await page.mouse.down(); await page.waitForTimeout(150); await page.mouse.up();
    await page.waitForTimeout(500); await settle(page);
    assert.equal((await addMode(page, 'xrdA1')).on, true, 'a move leaves it on');
    await page.click('#xrdA1AddPeak');
    assert.deepEqual(await addMode(page, 'xrdA1'), OFF, 'its button again: off');
    // By the keyboard: the guide moved by → (the mode's), Shift+Tab to the arrow, Enter folds
    // it and places no peak (to v499 Enter placed one there and the card stayed open).
    await arm(page, 'xrdA1');
    await page.keyboard.press('ArrowRight'); await settle(page);
    const h1 = await history(page, 'xrd');
    for (let i = 0; i < 40 && !(await page.evaluate(()=> document.activeElement.classList.contains('an-fold'))); i++) await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(()=> document.activeElement.closest('.an-card').dataset.an), '1', 'on the card\'s arrow');
    assert.equal((await addMode(page, 'xrdA1')).on, true, 'Tab leaves it on');
    await page.keyboard.press('Enter'); await page.waitForTimeout(450); await settle(page);
    assert.equal(await page.isVisible(card('xrd', 1) + '.is-folded'), true, 'folded by Enter');
    assert.deepEqual(await addMode(page, 'xrdA1'), OFF, 'folded by Enter: the mode left');
    assert.deepEqual((await moduleState(page, 'xrd')).cards[0].states.scherrer.manualPeaks[0], [], 'no peak placed');
    assert.equal((await history(page, 'xrd')).index, h1.index + 1, 'one step, the fold\'s');
    await page.keyboard.press('Enter'); await page.waitForTimeout(450); await settle(page);
    assert.equal(await page.isVisible(card('xrd', 1) + '.is-folded'), false, 'unfolded by Enter');
    // A button clicked while armed (an all / one chip) does not keep Enter once → moved the
    // guide: Enter places the peak.
    await page.evaluate(()=> document.activeElement.blur());
    await arm(page, 'xrdA1');
    await page.click('#xrdA1ModeBl'); await settle(page);
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await settle(page);
    assert.deepEqual(await addMode(page, 'xrdA1'), OFF, 'placed: the mode left');
    assert.equal((await moduleState(page, 'xrd')).cards[0].states.scherrer.manualPeaks[0].length, 1, 'Enter placed the peak');
    // The standard's window: closed by its × or a click beside it, the mode is left.
    await page.click('#xrdA1Std');
    await page.setInputFiles('#xrdStdPeaksFiles', env.fx.std);
    await page.waitForSelector('#xrdStdPeaks .xrd-std-name');
    await settle(page);
    await arm(page, 'xrdStdA');
    await page.click('#xrdStdPeaks .xrd-std-x'); await settle(page);
    assert.deepEqual(await addMode(page, 'xrdStdA'), OFF, 'window closed by ×: the mode left');
    await page.click('#xrdA1Std'); await settle(page);
    assert.deepEqual(await addMode(page, 'xrdStdA'), OFF, 'opened again: off');
    await arm(page, 'xrdStdA');
    await page.mouse.click(8, 450); await settle(page);
    assert.equal(await page.isVisible('#xrdStdPeaks'), false, 'closed by a click beside it');
    assert.deepEqual(await addMode(page, 'xrdStdA'), OFF, 'window closed by a click beside it: the mode left');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// The baseline's width on show and the state's, of the card's shared values (or the sample's own);
// (v649) no box, the baseline drawn.
const blState = async (page, p = 'xrdA1')=>{
  const s = await moduleState(page, 'xrd');
  const sc = p === 'xrdStdA' ? s.stdPeaks : s.cards[0].states.scherrer;
  const own = sc.paramMode && sc.paramMode.blWin === 'per';
  assert.equal(await page.locator('#' + p + 'BlOn').count(), 0, 'no baseline box');
  return { field: await page.inputValue('#' + p + 'BlWin'), state: own ? sc.perParams[s.curIdx].snipPts : sc.shared.snipPts };
};
const W400 = { field: '400', state: 400 }, W250 = { field: '250', state: 250 };
const setWidth = async (page, v, p = 'xrdA1')=>{ await page.fill('#' + p + 'BlWin', v); await page.press('#' + p + 'BlWin', 'Enter'); await settle(page); };
// The live state is the one the history holds at its index: an undo re-committed nothing.
const inStep = page => page.evaluate(async ()=>{
  const u = await import('./utils.js'), h = u.getModuleHistory('xrd');
  return u.stateKey(u.getModuleState('xrd')) === u.stateKey(h.states[h.index]);
});

// A plot's view and its full range (plot.js keeps the plot on its svg).
const viewOf = (page, id)=> page.evaluate(id=>{ const p = document.getElementById(id)._plot; return { x: [p.xmin, p.xmax], home: [p._origXmin, p._origXmax] }; }, id);
const zoomTo = (page, id, x0, x1)=> page.evaluate(([id, x0, x1])=>{ const p = document.getElementById(id)._plot; p.xmin = x0; p.xmax = x1; p._refresh(); }, [id, x0, x1]);

test('21: a Scherrer card folded while zoomed, the sample stepped by another card: unfolded at the full range', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    const label = ()=> page.locator('#xrdA1CurrentLabel').textContent();
    // Unfolded: a step draws the next sample whole (as v567 did).
    await zoomTo(page, 'xrdA1Svg', 30, 35);
    await page.click('#xrdR2Next'); await settle(page);
    let v = await viewOf(page, 'xrdA1Svg');
    assert.deepEqual(v.x, v.home, 'stepped unfolded: the full range');
    // Folded with nothing stepped: the zoom kept.
    await zoomTo(page, 'xrdA1Svg', 30, 35);
    await foldBtn(page, 'xrd', 1); await foldBtn(page, 'xrd', 1);
    assert.deepEqual((await viewOf(page, 'xrdA1Svg')).x, [30, 35], 'nothing changed: the zoom kept');
    // Folded, the Rietveld card's arrow steps the sample: unfolded, the new one whole.
    const was = await label();
    await foldBtn(page, 'xrd', 1);
    await page.click('#xrdR2Next'); await settle(page);
    await foldBtn(page, 'xrd', 1);
    assert.notEqual(await label(), was, 'another sample on show');
    v = await viewOf(page, 'xrdA1Svg');
    assert.deepEqual(v.x, v.home, 'stepped folded: the full range, not the zoom on the other sample');
    // And zoomed on it again, folded and unfolded: kept.
    await zoomTo(page, 'xrdA1Svg', 40, 45);
    await foldBtn(page, 'xrd', 1); await foldBtn(page, 'xrd', 1);
    assert.deepEqual((await viewOf(page, 'xrdA1Svg')).x, [40, 45]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* 21b (v569): a file left out or removed, or an undo, while the Scherrer card is folded: unfolded
   at the full range, as the card unfolded is drawn on these and as DRS's, GC's and EPR's cards
   are (to v568 it unfolded at the zoom it had, on the pattern now on show). */
test('21b: a Scherrer card folded while zoomed, a file left out or removed, or an undo: unfolded at the full range, as unfolded', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    const full = async what =>{ const v = await viewOf(page, 'xrdA1Svg'); assert.deepEqual(v.x, v.home, what); };
    const folded = async act =>{ await zoomTo(page, 'xrdA1Svg', 30, 35); await foldBtn(page, 'xrd', 1); await act(); await settle(page); await foldBtn(page, 'xrd', 1); };
    // Unfolded, each draws the full range (as v568 did).
    await zoomTo(page, 'xrdA1Svg', 30, 35);
    await page.locator('#xrdFileTableWrap .file-incl').nth(2).click(); await settle(page);
    await full('left out, unfolded');
    // Folded: the same.
    await folded(()=> page.locator('#xrdFileTableWrap .file-incl').nth(2).click());
    await full('taken back in while folded');
    await folded(()=> page.locator('#xrdFileTableWrap .file-incl').nth(0).click());
    await full('the sample on show left out while folded');
    await folded(()=> key(page));
    await full('an undo while folded');
    await folded(()=> page.locator('#xrdFileTableWrap .row-del').nth(2).click());
    await full('a file removed while folded');
    // Nothing changed: the zoom kept.
    await folded(async ()=>{});
    assert.deepEqual((await viewOf(page, 'xrdA1Svg')).x, [30, 35], 'nothing changed: the zoom kept');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('5b: the baseline\'s width undone and redone, step by step, in all / one and in the standard\'s window', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    const h0 = await history(page, 'xrd');
    assert.deepEqual(await blState(page), W400);
    // (v649) The baseline drawn, and the curve less Kα₂ (the fixture's XRDML names its two lines), its legend's entry shown.
    assert.deepEqual([await page.locator('#xrdA1Svg path[stroke-dasharray="5,3"]').count(), await page.locator('#tab-xrd .an-card[data-an="1"] .lg-ka1:not([hidden])').count()], [1, 1]);
    await setWidth(page, '250');
    assert.deepEqual(await blState(page), W250);
    assert.equal((await history(page, 'xrd')).index, h0.index + 1, 'one step');
    for (const [redo, want, idx] of [[false, W400, 0], [true, W250, 1], [false, W400, 0], [true, W250, 1]]){
      await undo(page, redo);
      assert.deepEqual(await blState(page), want, (redo ? 'redo' : 'undo') + ' → ' + JSON.stringify(want));
      assert.equal((await history(page, 'xrd')).index, h0.index + idx);
      assert.ok(await inStep(page), 'the live state is the step\'s');
    }
    // Another edit after an undo drops the redo; undone, the width as it was before it.
    await undo(page);
    await page.fill('#xrdA1PkHeight', '7'); await page.press('#xrdA1PkHeight', 'Enter'); await settle(page);
    assert.equal((await history(page, 'xrd')).n, h0.index + 2);
    await undo(page, true);
    assert.equal((await history(page, 'xrd')).index, h0.index + 1, 'nothing to redo');
    await setWidth(page, '250');
    assert.deepEqual(await blState(page), W250);
    await undo(page);
    assert.deepEqual(await blState(page), W400);
    assert.equal(await page.inputValue('#xrdA1PkHeight'), '7');
    await undo(page);
    assert.equal(await page.inputValue('#xrdA1PkHeight'), '5');
    assert.deepEqual(await blState(page), W400);
    // One per sample: the sample's own width.
    await page.click('#xrdA1ModeBl'); await settle(page);
    await setWidth(page, '250');
    assert.deepEqual(await blState(page), W250);
    await undo(page);
    assert.deepEqual(await blState(page), W400);
    await undo(page, true);
    assert.deepEqual(await blState(page), W250);
    assert.ok(await inStep(page));
    // A select keeps the focus as a box does: undone with the focus on it.
    await page.focus('#xrdA1Norm');
    await page.selectOption('#xrdA1Norm', 'local'); await settle(page);
    assert.equal(await page.evaluate(()=> document.activeElement.id), 'xrdA1Norm');
    await page.keyboard.press('Control+z'); await settle(page);
    assert.equal(await page.inputValue('#xrdA1Norm'), 'global', 'the select undone with the focus on it');
    // The standard's window, its own width.
    await page.click('#xrdA1Std');
    await page.setInputFiles('#xrdStdPeaksFiles', env.fx.std);
    await page.waitForSelector('#xrdStdPeaks .xrd-std-name'); await settle(page);
    assert.deepEqual(await blState(page, 'xrdStdA'), W400);
    await setWidth(page, '250', 'xrdStdA');
    assert.deepEqual(await blState(page, 'xrdStdA'), W250);
    await undo(page);
    assert.deepEqual(await blState(page, 'xrdStdA'), W400);
    await undo(page, true);
    assert.deepEqual(await blState(page, 'xrdStdA'), W250);
    assert.ok(await inStep(page));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// A box has no undo of its own, so Ctrl+Z is the history's with the focus on one (up to v499
// utils.js left it to any INPUT with the focus, and nothing happened): a file's in the list,
// clicked, the focus on it (the list drawn again; v649: to v648 the Scherrer card's baseline box,
// gone, which kept the focus clicked).
test('5b: Ctrl+Z at once, the focus still on the box just clicked', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    const box = ()=> page.locator('#xrdFileTableWrap .file-incl').nth(1);
    await box().click(); await settle(page);
    await box().focus();
    assert.equal(await box().evaluate(e=> e === document.activeElement), true);
    assert.equal(await box().isChecked(), false);
    await page.keyboard.press('Control+z'); await settle(page);
    assert.equal(await box().isChecked(), true, 'undone with the focus on the box');
    await box().focus();
    await page.keyboard.press('Control+y'); await settle(page);
    assert.equal(await box().isChecked(), false, 'redone with the focus on the box');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- N1: a card brought back by an undo or a redo, into view ---- */
// The page at rest: no smooth scroll going on.
async function still(page){
  let y = -1, n = 0;
  for (let i = 0; i < 100 && n < 4; i++){ const v = await page.evaluate(()=> scrollY); n = v === y ? n + 1 : 0; y = v; await page.waitForTimeout(50); }
  await settle(page);
  return y;
}
// Whether a card's head is whole on screen, under the sticky bar (null: no such card).
const headInView = (page, mod, id)=> page.evaluate(sel=>{
  const c = document.querySelector(sel);
  if (!c) return null;
  const h = c.querySelector('.an-head').getBoundingClientRect(), top = document.getElementById('topbar').getBoundingClientRect().bottom;
  return h.top >= top && h.bottom <= innerHeight;
}, card(mod, id));
const ids = (page, mod)=> page.$$eval(`#tab-${mod} .an-card`, cs=> cs.map(c=> +c.dataset.an));
const toBottom = async page =>{ await page.evaluate(()=> window.scrollTo(0, document.documentElement.scrollHeight)); return still(page); };
// Ctrl+Z / Ctrl+Y, no field focused.
async function key(page, redo){ await page.evaluate(()=> document.activeElement && document.activeElement.blur && document.activeElement.blur()); await page.keyboard.press(redo ? 'Control+y' : 'Control+z'); return still(page); }
async function close1(page, mod, id){
  await page.locator(card(mod, id) + ' .an-close').scrollIntoViewIfNeeded();
  await page.click(card(mod, id) + ' .an-close'); await settle(page);
}

test('N1: a card an undo or a redo brings back comes into view (XRPD, DRS, GC, EPR)', async ()=>{
  // (a window short enough for EPR's page, two spectra, to scroll the cards out of view)
  const { page, errors, close } = await env.page({ viewport: { width: 1400, height: 640 } });
  try {
    for (const mod of ['xrd', 'tauc', 'gc', 'epr']){
      await openModule(page, mod);
      await loadFiles(page, mod, env.fx.files[mod]);
      // A second card, added by "+" (the first kind of the menu, where there is one).
      await page.click(`#${mod}AddAn`);
      if (await page.locator('.an-menu:not([hidden]) [data-kind]').count()) await page.locator('.an-menu:not([hidden]) [data-kind]').first().click();
      await page.waitForTimeout(500); await settle(page);
      const list = await ids(page, mod), first = list[0], last = list[list.length - 1];
      // The first card closed, the page scrolled to its end, away from where the card was.
      await close1(page, mod, first);
      await toBottom(page);
      assert.equal(await page.evaluate(m=> document.getElementById(m + 'Analyses').getBoundingClientRect().top < 0, mod), true, mod + ': the cards out of view, above');
      await key(page);
      assert.equal(await headInView(page, mod, first), true, mod + ': the card closed, back by an undo, is in view');
      // Redo closes it again; undo brings it back again, in view (it is already).
      await key(page, true);
      assert.equal(await headInView(page, mod, first), null, mod + ': closed again by the redo');
      await key(page);
      assert.equal(await headInView(page, mod, first), true);
      // The card added: undone (gone), the page at its top, redone: back, and in view.
      await key(page);
      assert.equal(await headInView(page, mod, last), null, mod + ': the card added, undone');
      await page.evaluate(()=> window.scrollTo(0, 0)); await still(page);
      assert.equal(await page.evaluate(m=> document.getElementById(m + 'AddBar').getBoundingClientRect().top > innerHeight, mod), true, mod + ': the end of the cards out of view, below');
      await key(page, true);
      assert.equal(await headInView(page, mod, last), true, mod + ': the card added, redone, is in view');
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v584: the screen's bottom the page's, over a scrollbar along it (cards.js revealBy, utils.js
   viewport: to v583 the window's innerHeight, the card's foot under the scrollbar). A browser
   that draws its scrollbars, the page wider than the window; a card a redo brings back below
   the screen, short enough to come whole: its foot 12 px over the page's, not the window's. */
test('N1 (v584): a card a redo brings back comes whole over a scrollbar along the page\'s foot', async ()=>{
  const { page, errors, close } = await env.page({ scrollbars: true });
  try {
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', env.fx.files.tauc);
    await page.evaluate(()=>{ const d = document.createElement('div'); d.style.cssText = 'width:3000px;height:1px'; document.body.appendChild(d); });
    const g = await page.evaluate(()=> innerHeight - document.documentElement.clientHeight);
    assert.ok(g > 0, `a scrollbar along the page's foot: ${g} px`);
    await page.click('#taucAddAn');
    await page.locator('.an-menu:not([hidden]) [data-kind="urbach"]').click();
    await page.waitForTimeout(500); await settle(page);
    const last = (await ids(page, 'tauc')).pop();
    await key(page);
    assert.equal(await headInView(page, 'tauc', last), null, 'the card added, undone');
    await page.evaluate(()=> window.scrollTo(0, 0)); await still(page);
    await key(page, true);
    const at = await page.evaluate(sel=>{
      const r = document.querySelector(sel).getBoundingClientRect(), top = document.getElementById('topbar').getBoundingClientRect().bottom;
      return { top: r.top, bottom: r.bottom, h: r.height, bar: top, ch: document.documentElement.clientHeight };
    }, card('tauc', last));
    assert.ok(at.h + 24 <= at.ch - at.bar, `short enough to come whole: ${JSON.stringify(at)}`);
    assert.ok(Math.abs(at.bottom - (at.ch - 12)) < 1, `its foot 12 px over the page's (${at.ch}), not the window's: ${JSON.stringify(at)}`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('N1: a tab switched to, or a project opened, that has a card more brings nothing into view', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    // Tab 1 with both cards; tab 2 with the first closed (an undo and a redo of it first:
    // the history's keys are behind it), the page at its end.
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    // (kept in the page as a project holds it: db.js encode)
    await page.evaluate(async ()=>{ const u = await import('./utils.js'), db = await import('./db.js'); window.__both = db.encode(u.getModuleState('xrd')); });
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    await close1(page, 'xrd', 1);
    await key(page); await key(page, true);
    assert.deepEqual(await ids(page, 'xrd'), [2]);
    let y0 = await toBottom(page);
    await switchTab(page, 0);
    const y1 = await still(page);
    assert.deepEqual(await ids(page, 'xrd'), [1, 2]);
    assert.equal(await headInView(page, 'xrd', 1), false, 'tab switch: the card not brought into view');
    // (the page kept where it was, or lower: the card put in above the window pushes it)
    assert.ok(y1 >= y0, `tab switch: not scrolled up to the card (${y0} → ${y1})`);
    // A project opened (the restore a tab makes of it) in tab 2: nothing scrolled either.
    await switchTab(page, 1);
    assert.deepEqual(await ids(page, 'xrd'), [2]);
    y0 = await toBottom(page);
    await page.evaluate(async ()=>{ const u = await import('./utils.js'), db = await import('./db.js'); u.restoreModuleState('xrd', db.decode(window.__both)); });
    const y2 = await still(page);
    assert.deepEqual(await ids(page, 'xrd'), [1, 2]);
    assert.equal(await headInView(page, 'xrd', 1), false, 'project opened: the card not brought into view');
    assert.ok(y2 >= y0, `project opened: not scrolled up to the card (${y0} → ${y2})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- 22 (v569): a card's kinds' menu through an undo or a redo ----
   Open on a card's title, Ctrl+Z or Ctrl+Y closes it: the step may take its card away or
   bring its id back as another kind (to v568 it stayed open: a kind picked then threw where
   the card was gone, or rebuilt the card for a record no longer in the deck, what was typed
   in it after lost). A pick on a card gone otherwise (closed from the keyboard) does nothing. */
test('22: a card\'s kinds\' menu closed by an undo or a redo; a kind picked for a card gone does nothing', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', env.fx.files.tauc);
    const open = ()=> page.locator('.an-menu:not([hidden])').count();
    const menuOn = async id =>{ await page.click(card('tauc', id) + ' .an-type'); assert.equal(await open(), 1, 'the menu open'); };
    // An Urbach card added; its menu open; the add undone: the menu closed, no error.
    await page.click('#taucAddAn'); await page.click('.an-menu:not([hidden]) [data-kind="urbach"]'); await page.waitForTimeout(500); await settle(page);
    assert.deepEqual(await ids(page, 'tauc'), [1, 2]);
    await menuOn(2);
    await key(page);
    assert.deepEqual([await ids(page, 'tauc'), await open()], [[1], 0], 'the card gone, its menu closed');
    // Redone, its menu open again; the redo undone again: closed.
    await key(page, true);
    await menuOn(2);
    await key(page);
    assert.equal(await open(), 0, 'closed by the undo');
    await key(page, true);
    // The first card turned into an Urbach one, its menu open, the switch undone: closed; the
    // card's name typed after reaches the state.
    await page.click(card('tauc', 1) + ' .an-type'); await page.click('.an-menu:not([hidden]) [data-kind="urbach"]'); await settle(page);
    await menuOn(1);
    await key(page);
    assert.equal(await open(), 0, 'closed by the undo of the switch');
    assert.equal(await page.textContent(card('tauc', 1) + ' .an-type'), 'Tauc Plot');
    await page.fill(card('tauc', 1) + ' .an-name', 'mine'); await page.press(card('tauc', 1) + ' .an-name', 'Enter'); await settle(page);
    assert.deepEqual((await moduleState(page, 'tauc')).analyses.map(a=> [a.id, a.type, a.base, a.nameAuto]), [[1, 'tauc', 'mine', false], [2, 'urbach', (await moduleState(page, 'tauc')).analyses[1].base, true]]);
    // The second card closed from the keyboard, its menu open: a kind picked does nothing.
    await menuOn(2);
    const s0 = (await history(page, 'tauc')).index;
    await page.focus(card('tauc', 2) + ' .an-close'); await page.keyboard.press('Enter'); await settle(page);
    assert.deepEqual(await ids(page, 'tauc'), [1]);
    if (await open()) await page.click('.an-menu:not([hidden]) [data-kind="tauc"]');
    await settle(page);
    assert.deepEqual([await ids(page, 'tauc'), (await history(page, 'tauc')).index], [[1], s0 + 1], 'nothing switched, no step but the close');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- 22b (v570): a card's kinds' menu closed with its card ----
   Open on a card's title, the card closed from the keyboard (its × reached and Enter): the menu
   closes with it, its anchor let go (to v569 it stayed open, a kind picked doing nothing, and a
   scroll put it at the window's top left, its anchor gone). A scroll and a resize then leave it
   closed; the other card's menu opens on its own title as before. */
test('22b: a card\'s kinds\' menu closes with its card closed from the keyboard; a scroll leaves it closed', async ()=>{
  const { page, errors, close } = await env.page({ viewport: { width: 1400, height: 640 } });
  try {
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', env.fx.files.tauc);
    const open = ()=> page.locator('.an-menu:not([hidden])').count();
    await page.click('#taucAddAn'); await page.click('.an-menu:not([hidden]) [data-kind="urbach"]'); await page.waitForTimeout(500); await settle(page);
    assert.deepEqual(await ids(page, 'tauc'), [1, 2]);
    await page.locator(card('tauc', 2) + ' .an-type').scrollIntoViewIfNeeded();
    await page.click(card('tauc', 2) + ' .an-type');
    assert.equal(await open(), 1, 'the menu open');
    await page.focus(card('tauc', 2) + ' .an-close'); await page.keyboard.press('Enter'); await settle(page);
    assert.deepEqual(await ids(page, 'tauc'), [1]);
    assert.equal(await open(), 0, 'closed with its card');
    assert.equal(await page.locator('#tab-tauc .cp-anchored, .cp-anchored').count(), 0, 'no anchor lit');
    await page.evaluate(()=> window.scrollBy(0, 200)); await still(page);
    await page.setViewportSize({ width: 1300, height: 600 }); await settle(page);
    assert.equal(await open(), 0, 'closed after a scroll and a resize');
    // The first card's menu, as before: under its title.
    await page.locator(card('tauc', 1) + ' .an-type').scrollIntoViewIfNeeded();
    await page.click(card('tauc', 1) + ' .an-type');
    assert.equal(await open(), 1);
    const [m, t] = await Promise.all(['.an-menu:not([hidden])', card('tauc', 1) + ' .an-type'].map(s=> page.locator(s).boundingBox()));
    assert.ok(m.y >= t.y + t.height - 1 || m.y + m.height <= t.y + 1, JSON.stringify([m, t]));
    await page.keyboard.press('Escape');
    assert.equal(await open(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* ---- 22c (v582): the kinds' menu by the keys, inside the page short of its scrollbar ----
   Its keys are the row menu's (utils.js menuKeys): open, the focus on its kind (the "+" bar's,
   on its first), ↓ ↑ Home End round its kinds, ← → kept from the samples, Enter or Space pick,
   Escape or Tab close it, the focus back on its anchor (to v581 Escape alone, the focus left on
   the anchor, the arrows the page's). Placed inside the page's width, short of its scrollbar
   (as the row menu, cards-model.js menuAt with the page's clientWidth: to v581 the window's
   innerWidth, its right edge under the scrollbar). A browser that draws its scrollbars. */
test('22c: the kinds\' menu by the keys, the focus back on its anchor; inside the page, short of its scrollbar', async ()=>{
  const { page, errors, close } = await env.page({ scrollbars: true });
  try {
    await openModule(page, 'tauc');
    await loadFiles(page, 'tauc', env.fx.files.tauc);
    const open = ()=> page.locator('.an-menu:not([hidden])').count(), title = card('tauc', 1) + ' .an-type';
    const focused = ()=> page.evaluate(t=>{ const a = document.activeElement; return a.closest('.an-menu') ? 'kind ' + a.dataset.kind : a === document.querySelector(t) ? 'title' : a.id || a.tagName; }, title);
    const count = ()=> page.locator(card('tauc', 1) + ' .nav-count').first().textContent(), n0 = await count();
    // The "+" bar from the keyboard: its first kind focused, the arrows round them, Escape back to "+".
    await page.focus('#taucAddAn'); await page.keyboard.press('Enter');
    assert.equal(await open(), 1);
    const walk = [await focused()];
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'Home', 'ArrowRight']){ await page.keyboard.press(k); walk.push(await focused()); }
    assert.deepEqual(walk, ['kind tauc', 'kind urbach', 'kind tauc', 'kind urbach', 'kind urbach', 'kind tauc', 'kind tauc']);
    assert.equal(await count(), n0, '← → do not step the samples under the menu');
    await page.keyboard.press('Escape');
    assert.deepEqual([await open(), await focused()], [0, 'taucAddAn'], 'Escape: closed, the focus back on +');
    // Enter on a kind: the card added.
    await page.keyboard.press('Enter'); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await page.waitForTimeout(500); await settle(page);
    assert.deepEqual([await ids(page, 'tauc'), await open()], [[1, 2], 0]);
    // A card's title: its own kind focused; Tab closes it, the focus on the title; Space picks.
    await page.focus(title); await page.keyboard.press('Enter');
    assert.equal(await focused(), 'kind tauc', 'its own kind focused');
    await page.keyboard.press('Tab');
    assert.deepEqual([await open(), await focused()], [0, 'title'], 'Tab: closed, the focus on its title');
    await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space'); await settle(page);
    assert.deepEqual([await open(), await page.textContent(title)], [0, 'Urbach Energy'], 'Space picks');
    // Its anchor at the page's right edge: the menu inside the page by 8 px, short of the scrollbar.
    const bar = await page.evaluate(()=> innerWidth - document.documentElement.clientWidth);
    assert.ok(bar > 0, `a scrollbar drawn: ${bar} px`);
    await page.evaluate(()=> Object.assign(document.getElementById('taucAddAn').style, { position: 'fixed', right: '0px', top: '200px', width: '40px' }));
    await page.click('#taucAddAn');
    const m = await page.locator('.an-menu:not([hidden])').boundingBox(), cw = await page.evaluate(()=> document.documentElement.clientWidth);
    assert.ok(Math.abs(m.x + m.width - (cw - 8)) < 1, `its right edge 8 px short of the page's (${cw}), not of the window's: ${JSON.stringify(m)}`);
    await page.keyboard.press('Escape');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

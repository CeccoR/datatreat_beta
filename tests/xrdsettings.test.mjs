/* v608 (the user's request): the Scherrer card's settings window. Its Settings… among its buttons,
   + Add peak the side's width over Settings… and Instrumental standard…, half each; the window
   (xrd-setmodal.js, the Rietveld card's code) holding the settings used less often, each with its
   all / one chip as the card had them: the window, the shape factor K, the wavelength λ; above
   them whose a value under one is (the sample on show). Opened and closed as the Rietveld card's
   (the button marked while open; Done, Escape, a click beside it; the focus back on the button);
   K, λ and their chips working from it as from the card; the window's lines on the plot dragged
   with it closed. The card's side, the rest of its parameters, under the plot frame's top and
   ending above the legend's foot (v606–v607 some 54 px below it). Fails on v607, whose card
   holds them.
   v609 (the user's request): the standard's window laid out as the card, from its markup: the
   card's frame (the plot's column, its legend; the side, PARAMETERS on the frame's top, ending
   above the legend's foot), its rows but the normalisation, with no chip (one file), the widths
   in points with their °2θ, the Caglioti fit where the card has its CIFs; + Add peak the side's
   width, Settings… under it; its settings window its window alone (no chip, K, λ, no sample
   line), Escape closing it alone, the standard's window still open, its lines dragged with it
   closed. Fails on v608 (its frame of its own, its window among its parameters). */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, loadFiles, settle, moduleState, undo, firstTop } from './helpers.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const scherrer = async page => (await moduleState(page, 'xrd')).cards.find(c=> c.id === 1).states.scherrer;
const open = async page =>{ await page.click('#xrdA1Settings'); await page.waitForSelector('#xrdA1K', { state: 'visible' }); };
const isOpen = page => page.isVisible('#xrdA1SetTitle');

test('the Scherrer card\'s buttons: + Add peak the side\'s width, Settings… and Instrumental standard… half each under it; the side under the frame\'s top, above the legend\'s foot', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    const g = await page.evaluate(()=>{
      const card = document.querySelector('#tab-xrd .an-card'), r = e => e.getBoundingClientRect(), side = card.querySelector('.xrd-side');
      const b = [...card.querySelectorAll('.xrd-pk-btns > button')].map(x=> ({ t: x.textContent, x: r(x).left, y: r(x).top, w: r(x).width, cls: x.className }));
      return { b, side: [r(side).left, r(side).right, r(side).bottom], legend: r(card.querySelector('.col.mw520 .legend')).bottom,
        grid: [...side.querySelectorAll('.param-grid > .txt-label, .param-grid > .pg-title')].map(e=> e.textContent.replace(/\s+/g, ' ').trim()) };
    });
    assert.deepEqual(g.b.map(q=> q.t), ['+ Add peak', 'Settings…', 'Instrumental standard…']);
    assert.ok(g.b.every(q=> /\bbtn plot-action-btn\b/.test(q.cls)), 'the app\'s buttons');
    const [add, set, std] = g.b;
    assert.ok(Math.abs(add.x - g.side[0]) < 1 && Math.abs(add.x + add.w - g.side[1]) < 1, 'the side\'s width: ' + JSON.stringify([add, g.side]));
    assert.ok(Math.abs(set.y - std.y) < 1 && set.y > add.y + 20, 'side by side, under it');
    assert.ok(Math.abs(set.w - std.w) < 1 && Math.abs(add.w - (set.w + std.w + 8)) < 1, 'half each: ' + JSON.stringify(g.b));
    assert.ok(Math.abs(set.x - add.x) < 1 && Math.abs(std.x + std.w - (add.x + add.w)) < 1);
    // The rest of the parameters in the card; the window, K and λ none there.
    assert.deepEqual(g.grid, ['Normalization', 'Smoothing width (pts) all', 'Baseline SNIP width (pts) all', 'Peak min. height (%) one', 'Peak min. prominence (%) one', 'Peak min. distance (°2θ) one']);
    assert.equal(await page.locator('#tab-xrd .an-card:nth-child(1) #xrdA1K, #tab-xrd .an-card:nth-child(1) #xrdA1Win, #tab-xrd .an-card:nth-child(1) #xrdA1Lambda').count(), 0);
    assert.ok(g.side[2] <= g.legend, `the side ends above the legend's foot: ${g.side[2]} against ${g.legend}`);
    const t = await firstTop(page, '#tab-xrd .an-card:nth-child(1)', { frame: 'svg.plot', head: ':scope .col.mw280 > .param-head' });
    assert.ok(Math.abs(t.top - t.frame) <= 1, `PARAMETERS on the plot frame's top: ${JSON.stringify(t)}`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the Scherrer card\'s settings window: the window, K and λ with their chips, whose a value under one is; opened and closed as the Rietveld card\'s; its lines dragged with it closed', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    assert.equal(await isOpen(page), false);
    assert.equal(await page.getAttribute('#xrdA1Settings', 'aria-haspopup'), 'dialog');
    await open(page);
    // Its rows, each with its chip as in the card; whose a value under one is.
    const rows = await page.$$eval('.modal-backdrop[style*="flex"] .param-grid > .pg-title', ts=> ts.map(t=> t.textContent.replace(/\s+/g, ' ').trim()));
    assert.deepEqual(rows, ['Window (°2θ) all', 'Shape factor K all', 'Wavelength λ (\u212B) all']);
    assert.deepEqual([await page.getAttribute('.modal-backdrop[style*="flex"] .modal-box', 'role'), await page.textContent('#xrdA1SetTitle')], ['dialog', 'Settings']);
    assert.equal(await page.textContent('#xrdA1SetWho'), 'Under one, the values are the sample on show\'s: s00 (1 of 2). Under all, every sample\'s.');
    assert.deepEqual([await page.evaluate(()=> document.querySelector('#xrdA1Settings').classList.contains('is-on')), await page.evaluate(()=> document.activeElement.classList.contains('modal-box'))], [true, true]);
    // Closed by Escape, the focus back on its button.
    await page.keyboard.press('Escape'); await settle(page);
    assert.deepEqual([await isOpen(page), await page.evaluate(()=> document.activeElement.id), await page.evaluate(()=> document.querySelector('#xrdA1Settings').classList.contains('is-on'))], [false, 'xrdA1Settings', false]);
    await open(page);
    // K from it: the sizes; λ's preset; under one (its chip), the sample on show's alone.
    const size = ()=> page.$$eval('#xrdA1PeakTableWrap tr.peak-row td', td=> td.map(c=> c.textContent));
    const before = await size();
    await page.fill('#xrdA1K', '0.94'); await page.press('#xrdA1K', 'Enter'); await settle(page);
    assert.equal((await scherrer(page)).shared.K, 0.94);
    assert.notDeepEqual(await size(), before, 'the sizes with K');
    await page.selectOption('#xrdA1LambdaSel', '1.789010'); await settle(page);
    assert.deepEqual([(await scherrer(page)).shared.lambda, await page.inputValue('#xrdA1Lambda')], [1.78901, '1.78901']);
    await page.click('#xrdA1ModeK'); await settle(page);
    assert.equal(await page.textContent('#xrdA1ModeK'), 'one');
    await page.fill('#xrdA1K', '1'); await page.press('#xrdA1K', 'Enter'); await settle(page);
    let sc = await scherrer(page);
    assert.deepEqual([sc.paramMode.K, sc.perParams[0].K, sc.perParams[1].K], ['per', 1, 0.94], 'the sample on show\'s alone');
    // Closed by Escape; by Done; by a click beside it.
    await page.keyboard.press('Escape'); await settle(page);
    assert.equal(await isOpen(page), false);
    await page.click('#xrdA1Next'); await settle(page);
    await open(page);
    assert.equal(await page.textContent('#xrdA1SetWho'), 'Under one, the values are the sample on show\'s: s01 (2 of 2). Under all, every sample\'s.');
    assert.equal(await page.inputValue('#xrdA1K'), '0.94', 'the sample on show\'s own');
    await page.click('.modal-backdrop[style*="flex"] [data-done]'); await settle(page);
    assert.equal(await isOpen(page), false);
    await open(page);
    await page.mouse.click(5, 5); await settle(page);
    assert.equal(await isOpen(page), false, 'a click beside it');
    // Partial chosen in it; closed, its lines on the plot dragged, its fields following.
    await open(page);
    await page.selectOption('#xrdA1Win', 'part'); await settle(page);
    await page.keyboard.press('Escape'); await settle(page);
    const grip = await page.evaluate(()=>{ document.getElementById('xrdA1Svg').scrollIntoView({ block: 'center' }); const b = document.querySelector('#xrdA1Svg circle.xrd-win').getBoundingClientRect(); return [b.x + b.width/2, b.y + b.height/2]; });
    await page.mouse.move(...grip); await page.mouse.down(); await page.mouse.move(grip[0] + 80, grip[1], { steps: 5 }); await page.mouse.up(); await settle(page);
    sc = await scherrer(page);
    assert.ok(sc.shared.win.on && sc.shared.win.lo > 20, 'dragged with the window closed: ' + JSON.stringify(sc.shared.win));
    assert.equal(await page.inputValue('#xrdA1WinLo'), String(sc.shared.win.lo), 'its field in the window following');
    // An undo: the step back, the window's fields with it.
    await undo(page);
    assert.equal((await scherrer(page)).shared.win.lo, 17);
    assert.equal(await page.inputValue('#xrdA1WinLo'), '17');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the Scherrer standard\'s window as the card (v609): its frame, rows and buttons; its settings window its window alone', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    await page.click('#xrdA1Std'); await page.setInputFiles('#xrdStdPeaksFiles', env.fx.std);
    await page.waitForSelector('#xrdStdPeaks .xrd-std-name'); await settle(page);
    const W = '#xrdStdPeaks .xrd-std-box';
    const g = await page.evaluate(W=>{
      const box = document.querySelector(W), r = e => e.getBoundingClientRect(), side = box.querySelector('.row > .col.mw280.xrd-side');
      return { plotCol: !!box.querySelector('.row > .col.mw520 > .plot-wrap > svg.plot'), side: side && [r(side).left, r(side).right, r(side).bottom],
        legend: (q => q && r(q).bottom)(box.querySelector('.col.mw520 > .legend')), chips: box.querySelectorAll('.mode-chip').length,
        grid: [...box.querySelectorAll('.xrd-side > .param-grid > .pg-title, .xrd-side > .param-grid > .txt-label')].map(e=> e.textContent.replace(/\s+/g, ' ').trim()),
        cag: !!box.querySelector('.xrd-side > .param-grid + .xrd-cag'),
        b: [...box.querySelectorAll('.xrd-side > .xrd-pk-btns > button')].map(x=> ({ t: x.textContent, x: r(x).left, y: r(x).top, w: r(x).width })) };
    }, W);
    assert.ok(g.plotCol && g.side, 'the card\'s frame: ' + JSON.stringify(g));
    assert.deepEqual([g.grid, g.chips, g.cag], [['Smoothing width (pts)', 'Baseline SNIP width (pts)', 'Peak min. height (%)', 'Peak min. prominence (%)', 'Peak min. distance (°2θ)'], 0, true]);
    assert.deepEqual([await page.inputValue('#xrdStdASmooth'), await page.textContent('#xrdStdASmoothDeg'), await page.inputValue('#xrdStdABlWin'), await page.textContent('#xrdStdABlWinDeg')], ['0', 'off', '400', '≈ 5.2°']);
    assert.deepEqual(g.b.map(q=> q.t), ['+ Add peak', 'Settings…']);
    const [add, set] = g.b;
    assert.ok(Math.abs(add.x - g.side[0]) < 1 && Math.abs(add.w - (g.side[1] - g.side[0])) < 1 && Math.abs(set.x - add.x) < 1 && Math.abs(set.w - add.w) < 1 && set.y > add.y + 20, 'the side\'s width each, Settings… under it: ' + JSON.stringify(g.b));
    assert.ok(g.side[2] <= g.legend, `the side ends above the legend's foot: ${g.side[2]} against ${g.legend}`);
    const t = await firstTop(page, W, { frame: 'svg.plot', head: '.xrd-side > .param-head' });
    assert.ok(Math.abs(t.top - t.frame) <= 1, `PARAMETERS on the plot frame's top: ${JSON.stringify(t)}`);
    assert.equal(await page.locator(W + ' #xrdStdAWin').count(), 0, 'its window not in it');
    // Its settings window: its window alone, no chip; Escape closes it, the standard's stays.
    await page.click('#xrdStdASettings'); await page.waitForSelector('#xrdStdAWin', { state: 'visible' });
    assert.equal(await page.textContent('#xrdStdASetTitle'), 'Settings: instrumental standard');
    const rows = await page.$$eval('.modal-backdrop[style*="flex"] .rvs-box .param-grid > .pg-title', ts=> ts.map(e=> e.textContent.replace(/\s+/g, ' ').trim()));
    assert.deepEqual([rows, await page.locator('#xrdStdAK, #xrdStdALambda, #xrdStdASetWho, #xrdStdAModeW').count()], [['Window (°2θ)'], 0]);
    await page.selectOption('#xrdStdAWin', 'part'); await settle(page);
    assert.deepEqual((await moduleState(page, 'xrd')).stdPeaks.shared.win, { on: true, lo: 17, hi: 73 });
    await page.keyboard.press('Escape'); await settle(page);
    assert.deepEqual([await page.isVisible('#xrdStdAWin'), await page.isVisible(W)], [false, true], 'its settings closed, the standard\'s window open');
    const grip = await page.evaluate(()=>{ const b = document.querySelector('#xrdStdASvg circle.xrd-win').getBoundingClientRect(); return [b.x + b.width/2, b.y + b.height/2]; });
    await page.mouse.move(...grip); await page.mouse.down(); await page.mouse.move(grip[0] + 80, grip[1], { steps: 5 }); await page.mouse.up(); await settle(page);
    const w = (await moduleState(page, 'xrd')).stdPeaks.shared.win;
    assert.ok(w.on && w.lo > 20 && String(w.lo) === await page.inputValue('#xrdStdAWinLo'), 'dragged with it closed: ' + JSON.stringify(w));
    await page.keyboard.press('Escape'); await settle(page);
    assert.equal(await page.isVisible(W), false, 'the standard\'s window closed by the next Escape');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

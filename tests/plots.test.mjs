/* The plots, against their golden hashes: every plot SVG of each module with its fixtures
   loaded, every card unfolded and stepped once (tests/golden/<module>.json). A plot that
   draws differently fails with its name, and its new markup is written to
   tests/out/plots/<module>/ for a look; after an intended change, npm run test:update
   writes the hashes again. The markup is taken with the fonts loaded, at 1400 × 900, in
   UTC, after the redraw a window resize makes (a plot's first drawing, made while the page
   is still laid out, can differ in its last digit from run to run): the hashes hold for
   this Chromium and these fonts. v592: a log axis over a range no data give (2^52 decades
   out), drawn and exported at once. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, loadFiles, poke, plotSvgs, golden, settle, download, UPDATE } from './helpers.mjs';

// Every plot drawn again for the page as it is, through the app's resize path (its full
// redraw comes 180 ms after the last resize event).
async function redraw(page){
  await page.evaluate(()=> window.dispatchEvent(new Event('resize')));
  await page.waitForTimeout(300);
  await settle(page);
}

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

for (const mod of ['tauc', 'xrd', 'gc', 'epr']){
  test(`${mod}: plots match their golden hashes`, async t=>{
    const { page, errors, close } = await env.page();
    try {
      await openModule(page, mod);
      await loadFiles(page, mod, env.fx.files[mod]);
      await poke(page);
      await page.evaluate(()=> document.fonts.ready);
      await redraw(page);
      const plots = await plotSvgs(page, mod);
      assert.ok(Object.keys(plots).length > 0, 'no plot found');
      // Drawn again as it is, the same: what the hash takes is settled.
      await redraw(page);
      const again = await plotSvgs(page, mod);
      for (const k in plots) assert.equal(again[k] && again[k].svg, plots[k].svg, `${k} changed with nothing done`);
      const diff = golden(mod, plots);
      if (UPDATE) t.diagnostic(`${mod}: ${Object.keys(plots).length} hashes written`);
      assert.deepEqual(diff, [], 'plots differing from tests/golden/' + mod + '.json (new markup in tests/out/plots/' + mod + '/)');
      assert.deepEqual(errors, []);
    } finally { await close(); }
  });
}

/* v592: plot.js's own log axis (DRS's log plot, opts.yLog) over a range 2^52 decades out, which
   no data give (a malformed project's): ticked and drawn at once, by nice values of the
   exponent (plot.js byDecades, as the composer's since v580), and exported, its tick marks on
   every side; a range of decades as ever. To v591 its decades were counted for ever (n++ no
   longer moves n there), the page hung: each step is run against a clock, a page that hangs
   failing the test. Fails on v591. */
test('a log axis 2^52 decades out: ticked, drawn and exported at once (v592)', async ()=>{
  const { page, errors, close } = await env.page();
  const timed = (p, what)=> Promise.race([p, new Promise((_, no)=> setTimeout(()=> no(new Error(what + ': the page hung')), 10000).unref())]);
  try {
    const out = await timed(page.evaluate(async ()=>{
      const { Plot } = await import('./plot.js'), u = await import('./utils.js');
      u.settings.plotFmt = 'svg';   // (the export as an SVG, its tick marks read)
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'logFar'; svg.style.cssText = 'width:600px;height:300px'; document.body.appendChild(svg);
      const P = new Plot(svg, { yLog: true, xlabel: 'x', ylabel: 'y' });
      const out = [[2 ** 52, 2 ** 52 + 3], [-3, 1], [2 ** 53, 2 ** 53 + 1000]].map(([lo, hi])=>{
        P.setRange(0, 1, lo, hi); P.drawAxes();
        return { lo, hi, ticks: P.yTicksIn(lo, hi), drawn: svg.querySelectorAll('.plot-gaxes .plot-tick').length };
      });
      const b = document.createElement('button'); b.id = 'logFarDl'; b.dataset.dlSvg = 'logFar'; b.dataset.dlName = 'far.svg'; document.body.appendChild(b);
      return out;
    }), 'drawn');
    assert.deepEqual(out[0].ticks, [2 ** 52], 'the nice values of the exponent where they stop: one');
    assert.deepEqual(out[1].ticks, [-3, -2, -1, 0, 1], 'decades as ever');
    const far = out[2];
    assert.ok(far.ticks.length >= 2 && far.ticks.every(t=> t >= far.lo && t <= far.hi), JSON.stringify(far.ticks));
    assert.ok(out.every(o=> o.drawn >= o.ticks.length), 'labelled');
    // (exported at its full range, the last: the minors between nice values, not the 2…9 of each decade)
    const d = await timed(download(page, ()=> page.evaluate(()=> document.getElementById('logFarDl').click())), 'exported');
    const svg = d.buf.toString('utf8');
    assert.ok(d.name === 'far.svg' && svg.includes('<svg'), d.name);
    assert.ok((svg.match(/<line /g) || []).length > 4 * far.ticks.length, 'its tick marks on every side');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

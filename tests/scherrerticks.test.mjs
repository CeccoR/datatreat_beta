/* XRPD's Scherrer card: the hkl ticks of a sample's CIF on its plot (v629, BACKLOG's "Scherrer: a
   sample's CIF" (1)), drawn as the Rietveld card draws its phases' before a refinement, by the
   same code (xrd-rv-model.js tickFrame, drawTicks).
   - no CIF: no tick, no legend entry, the plot from 0 as before;
   - the fixture's SrTiO₃ read into the empty list (every sample's): a row of ticks under the
     pattern at its reflections in the scan where the assignment puts them (its 2θ at λ), each
     named peak's calculated 2θ among them; named in the legend; the plot's range down to the
     row's foot; (v631) drawn over the peaks' lines (a layer over the plot's overlay), and so in
     the plot's SVG download; in the card's own colour of its species, the same in the list's key,
     on the ticks and in the size chart;
   - the Rietveld card beside it, the same CIF: the same 2θ (the file's Kα1, the card's λ), the
     same width, the same row's height for the pattern's span, its own colour (v631: the two
     cards' colours apart); zoomed alike, the same ticks drawn;
   - the tetragonal CIF chosen for the sample, zoomed in: its ticks, its colour, its name, the
     zoom kept; None: none, the legend's entry gone, the height back to the pattern's, the 2θ zoom
     kept; undone, the tetragonal ticks back;
   - another sample on show: its own CIF's ticks; λ the Cu Kα mean: the ticks at its 2θ;
   - (v631) s02, its cell 0.07 % smaller than the CIF's (its Kα2 taken in at Kα1): the shift
     taken, its ticks and its hkl's titles where it puts the reflections, the line under the
     table; s01 (0.035 % smaller), none beyond 3 sd, as the CIF's.
   No page error, no CSP violation. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { start, openModule, loadFiles, settle, undo, download } from './helpers.mjs';
import { TETRA_CIF } from './fixtures.mjs';
import { prepOf, phaseReflections } from '../xrd-rv-model.js';
import { readXrdmlScanText } from '../xrd-instr.js';
import * as M from '../xrd-peaks-model.js';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const P = '#xrdA1', R = '#xrdR2';
/* A card's plot: its ticks' rows as stored (each its key, name, colour, width, 2θ and its first
   segment's ends), the ticks drawn in the view (the path's moves), its range and its view, the
   pattern's span (the first line's), and the legend's entries for them (the Scherrer card's
   .lg-ticks; the Rietveld card's after "observed"). */
const plotOf = (page, p)=> page.evaluate(p=>{
  const svg = document.querySelector(p + 'Svg'), Q = svg._plot, seg = Q._stored.filter(e=> e.type === 'segments'), line = Q._stored.find(e=> e.type === 'line');
  const paths = [...svg.querySelectorAll('path')].filter(e=> e.getAttribute('stroke-width') === '1.2' && seg.some(s=> s.color === e.getAttribute('stroke')));
  const col = svg.closest('.col'), lg = col && col.querySelector('.lg-ticks');
  return { rows: seg.map(e=> ({ key: e.key, name: e.label, color: e.color, width: e.width, tt: e.xs.filter((_, i)=> i % 2 === 0), y: [e.ys[0], e.ys[1]] })),
    drawn: paths.map(e=> (e.getAttribute('d').match(/M/g) || []).length),
    range: [Q._origXmin, Q._origXmax, Q._origYmin, Q._origYmax], view: [Q.xmin, Q.xmax, Q.ymin, Q.ymax],
    span: Math.max(...line.ys) - Math.min(...line.ys),
    legend: lg ? (lg.hidden ? null : [...lg.querySelectorAll('span')].map(s=> [s.textContent, s.querySelector('i').getAttribute('style')])) : null };
}, p);
// The plot's 2θ view set, as the zoom and the pan set it (plot.js _viewMoved).
const zoomTo = (page, p, a, b)=> page.evaluate(([p, a, b])=>{ const Q = document.querySelector(p + 'Svg')._plot; Q.xmin = a; Q.xmax = b; Q._viewMoved(); }, [p, a, b]);
// The list's rows: each its formula and its key's colour.
const keys = page => page.$$eval(P + 'PhaseList .rv-cif:not(.rv-cif-none)', rs=> rs.map(r=>{ const k = r.querySelector('.rv-key'); return [r.querySelector('.rv-cif-f').textContent, k ? k.getAttribute('style') : null]; }));
// The calculated 2θ the peaks' hkl cells give (their titles), each to 3 decimals.
const calc = page => page.$$eval(P + 'PeakTableWrap td[title^="Calculated 2θ"]', td=> td.flatMap(c=> c.title.replace(/^Calculated 2θ: |°$/g, '').split(', ')));
// CIFs read by the list's drop zone (none yet) or + CIF, the file chooser given them.
async function addCif(page, file){
  const zone = await page.isVisible(P + 'CifDz') ? P + 'CifDz' : P + 'AddCif';
  const fc = page.waitForEvent('filechooser');
  await page.click(zone);
  if (await page.locator('.an-menu:not([hidden]) [data-kind="files"]').count()) await page.click('.an-menu:not([hidden]) [data-kind="files"]');
  await (await fc).setFiles(file);
  await settle(page);
}
const choose = async (page, f)=>{ await page.locator(P + 'PhaseList .rv-cif').filter({ has: page.locator('.rv-cif-f', { hasText: new RegExp('^' + f + '$') }) }).locator('input').click(); await settle(page); };
const r9 = v => +v.toFixed(9);
// The reflections of a CIF in the scan [lo, hi] at λ: where the card's assignment puts them (to
// 10⁻⁹°: Node's and the browser's Math round their last digits apart). A page's ticks so.
const want = (text, file, lam, [lo, hi])=> phaseReflections(prepOf(text, file), lam, lo, hi).map(r=> r9(r.tt));
const ttOf = g => g.tt.map(r9);
// A fixture's assignment as the card makes it (its default settings, λ): its cell's shift refined.
const U = { maxArr: a => a.reduce((m, v)=> v > m ? v : m, -Infinity), minArr: a => a.reduce((m, v)=> v < m ? v : m, Infinity) };
function cardAssign(path, cif, lam){
  const sc = readXrdmlScanText(new Uint8Array(fs.readFileSync(path))), f = { x: sc.x, y: sc.y, varMul: sc.varMul }, fp = { ...M.fileParams({}, M.modeDef(false), M.sharedDef(false)), lambda: lam };
  return M.refinedAssign(f, M.processingOf(f, M.smoothingOf(f.x, f.y, fp), fp, [], [], U), lam, { file: 'SrTiO3.cif', cif });
}
// The ticks' paths drawn over every peak's line (after them in the page, in the layer over the overlay).
const overPeaks = (page, p)=> page.evaluate(p=>{
  const svg = document.querySelector(p + 'Svg'), t = svg.querySelector('.plot-gfront path'), lines = [...svg.querySelectorAll('.plot-goverlay line')].filter(l=> l._value !== undefined && !l._fwhm);
  return { layer: !!t, peaks: lines.length, after: !!t && lines.every(l=> l.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) };
}, p);
// The size chart's boxes' colours, each once.
const boxes = page => page.$$eval(P + 'SizeBarSvg rect', rs=> [...new Set(rs.map(r=> r.getAttribute('fill')).filter(c=> /^#/.test(c)))]);

test('the hkl ticks of a sample\'s CIF on its plot, as the Rietveld card draws its own: at the assignment\'s reflections, over the peaks\' lines, its colour across the card and name; the CIF changed, None, undone; λ; zoomed alike; the cell shift (v629, v631)', async ()=>{
  const { page, errors, csp, close } = await env.page({ viewport: { width: 1400, height: 1000 } });
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    let s = await plotOf(page, P);
    assert.deepEqual([s.rows, s.drawn, s.legend, s.range[2], s.range[3]], [[], [], null, 0, 1.1], 'no CIF: no tick, the plot from 0');
    const scan = s.range.slice(0, 2), STO = fs.readFileSync(env.fx.cif, 'utf8');
    // SrTiO₃, every sample's: a row under the pattern at its reflections at λ (Cu Kα1, the default).
    await addCif(page, env.fx.cif);
    s = await plotOf(page, P);
    const sto = want(STO, 'SrTiO3.cif', 1.540598, scan);
    assert.equal(sto.length, 10);
    assert.deepEqual(s.rows.map(g=> ({ ...g, tt: ttOf(g) })), [{ key: 'ticks/SrTiO3', name: 'SrTiO3', color: '#e05f8a', width: 1.2, tt: sto, y: s.rows[0].y }]);
    assert.deepEqual([s.rows[0].y.map(r9), r9(s.range[2]), s.range[3], s.drawn], [[-0.065, -0.02], -0.105, 1.1, [10]], 'under the pattern (0 to 1), the range down to its foot, every tick drawn');
    // (v649: the size chart's Kα₁ boxes, Rachinger's, its lighter one beside it)
    assert.deepEqual([s.legend, await keys(page), await boxes(page)], [[['SrTiO3', 'background:#e05f8a']], [['SrTiO₃', 'background:#e05f8a']], ['#e05f8a', '#eea7bf']], 'named in the legend; its colour the list key\'s and the size chart\'s');
    assert.deepEqual(await overPeaks(page, P), { layer: true, peaks: 7, after: true }, 'over the peaks\' lines');
    // In the plot's SVG download (which empties the overlay): the ticks there, in their colour.
    await page.evaluate(()=> import('./utils.js').then(u=>{ u.settings.plotFmt = 'svg'; }));
    const svgOut = (await download(page, ()=> page.click(`[data-dl-svg="${P.slice(1)}Svg"]`))).buf.toString('utf8');
    assert.ok(/<g class="plot-gfront"[^>]*><path d="(M[^"]+){1}" fill="none" stroke="#e05f8a" stroke-width="1.2"/.test(svgOut) && (svgOut.match(/stroke="#e05f8a"/g) || []).length === 1, 'the ticks in the image');
    const named = await calc(page);
    assert.ok(named.length >= 7 && named.every(t=> s.rows[0].tt.some(x=> x.toFixed(3) === t)), `each named peak's calculated 2θ ticked: ${named}`);
    // The Rietveld card, the same CIF: the same ticks (the file's Kα1), colour and width, the row
    // as tall for the pattern's span; zoomed alike, as many drawn.
    await page.setInputFiles(R + 'CifInput', env.fx.cif);
    await page.waitForSelector(R + 'PhaseList input[data-on]'); await settle(page);
    const rv = await plotOf(page, R);
    assert.deepEqual(rv.rows.map(g=> [g.key, g.name, g.width, g.tt]), s.rows.map(g=> [g.key, g.name, g.width, g.tt]), 'the Rietveld card\'s ticks: the same, to the last digit');
    assert.deepEqual([rv.rows[0].color, s.rows[0].color, await keys(page)], ['#d4a72c', '#e05f8a', [['SrTiO₃', 'background:#e05f8a']]], 'each card its own colours (v631)');
    assert.equal(await page.$eval(R + 'PhaseList .rv-key', k=> k.getAttribute('style')), 'background:#d4a72c', 'the Rietveld card\'s key as before');
    assert.deepEqual(await overPeaks(page, R), { layer: false, peaks: 0, after: false }, 'the Rietveld card\'s with its data, as before');
    assert.deepEqual([r9((rv.rows[0].y[1] - rv.rows[0].y[0])/rv.span), r9(s.rows[0].y[1] - s.rows[0].y[0])], [0.045, 0.045], 'the row 4.5 % of the pattern\'s span on both');
    await zoomTo(page, P, 30, 50); await zoomTo(page, R, 30, 50);
    const inView = sto.filter(t=> t >= 30 && t <= 50).length;
    assert.deepEqual([(await plotOf(page, P)).drawn, (await plotOf(page, R)).drawn], [[inView], [inView]], 'zoomed: the ticks in view, alike');
    // The tetragonal CIF chosen for s00, zoomed in: its ticks, colour and name; the zoom kept.
    await addCif(page, env.fx.tetra);
    await choose(page, 'BaTiO₃');
    s = await plotOf(page, P);
    const tet = want(TETRA_CIF, 'BaTiO3_tetra.cif', 1.540598, scan);
    assert.deepEqual([s.rows.map(g=> [g.name, g.color, ttOf(g)]), s.legend, s.view.slice(0, 2), r9(s.range[2])], [[['BaTiO3', '#2bb5a8', tet]], [['BaTiO3', 'background:#2bb5a8']], [30, 50], -0.105]);
    assert.ok(tet.length > sto.length);
    assert.deepEqual([await keys(page), await boxes(page)], [[['SrTiO₃', 'background:#e05f8a'], ['BaTiO₃', 'background:#2bb5a8']], ['#2bb5a8', '#8ad6cf', '#e05f8a', '#eea7bf']], 'each its colour in the list, on the ticks, in the chart');
    // None: no tick, the legend's entry gone, the height back to the pattern's, the 2θ zoom kept.
    await choose(page, 'None');
    s = await plotOf(page, P);
    assert.deepEqual([s.rows, s.drawn, s.legend, s.range.slice(2), s.view], [[], [], null, [0, 1.1], [30, 50, 0, 1.1]]);
    await undo(page);
    s = await plotOf(page, P);
    assert.deepEqual([s.rows.map(g=> g.name), ttOf(s.rows[0]), s.legend[0][0]], [['BaTiO3'], tet, 'BaTiO3'], 'undone: the tetragonal ticks back');
    // s01 (SrTiO₃) on show: its ticks; λ the Cu Kα mean: at its 2θ there.
    await page.click(P + 'Next'); await settle(page);
    s = await plotOf(page, P);
    const k1 = want(STO, 'SrTiO3.cif', 1.540598, s.range.slice(0, 2));
    assert.deepEqual([s.rows.map(g=> [g.name, g.color]), ttOf(s.rows[0])], [[['SrTiO3', '#e05f8a']], k1]);
    assert.equal(await page.textContent(P + 'PeakTableWrap .xrd-shift'), 'The CIF\'s cell kept: no shift beyond 3 sd from its 7 peaks named with confidence.');
    // s02 (v631): its cell's shift taken (its cell 0.07 % smaller): the
    // ticks where it puts the reflections, as the card's model puts them; its hkl's titles the
    // shifted 2θ and the CIF's; the line under the table.
    await page.click(P + 'Next'); await settle(page);
    s = await plotOf(page, P);
    const A2 = cardAssign(env.fx.files.xrd[2], STO, 1.540598), cif2 = want(STO, 'SrTiO3.cif', 1.540598, s.range.slice(0, 2));
    assert.deepEqual([A2.shift.why, A2.shift.par, Math.abs(A2.shift.c + 0.0007) < 3*A2.shift.sd.c], [undefined, 'c', true]);
    assert.deepEqual(ttOf(s.rows[0]), A2.refl.map(q=> r9(q.tt)), 'the ticks where the shift puts the reflections');
    assert.ok(ttOf(s.rows[0]).every((t, i)=> t > cif2[i]), 'each above its CIF 2θ: a smaller cell');
    assert.equal(await page.textContent(P + 'PeakTableWrap .xrd-shift'), `The cell shifted from the CIF's: cell −${(-A2.shift.c*100).toFixed(3)} % (± ${(A2.shift.sd.c*100).toFixed(3)}), from 7 peaks named with confidence.`);
    assert.match(await page.getAttribute(P + 'PeakTableWrap td[title^="Calculated 2θ"]', 'title'), /^Calculated 2θ, the cell shifted: 22\.7\d\d \(CIF 22\.754\)°$/);
    await page.click(P + 'Prev'); await settle(page);
    await page.click(P + 'Settings'); await settle(page);
    await page.selectOption(P + 'LambdaSel', '1.541838'); await settle(page);
    await page.keyboard.press('Escape'); await settle(page);
    s = await plotOf(page, P);
    const mean = want(STO, 'SrTiO3.cif', 1.541838, s.range.slice(0, 2));
    assert.deepEqual(ttOf(s.rows[0]), mean, 'λ the Kα mean: the ticks at its 2θ');
    assert.ok(mean.length === k1.length && mean.every((t, i)=> t > k1[i]), 'each above its Kα1 2θ');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

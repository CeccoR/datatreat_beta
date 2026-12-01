/* v600: an XRPD card's window (xrd-win.js): the whole pattern (Whole) or the part between two
   2θ (Partial), on the Scherrer and the Rietveld cards and the standards' windows.
   In Node, on synthetic patterns: a Scherrer card's peaks searched within it, the minimum
   height in % of the highest there, its smoothing and baseline and a peak's width the whole
   pattern's, a peak added by hand outside it left out; its settings (all / one, a state of
   v599 Whole, one malformed); the peaks' CSV naming it. A Rietveld refinement within it
   (xrd-rv-model.js payloadFor, the worker's model and autoRefine): a pattern with junk below
   it (a foreign peak and a hump) refined Partial gives the clean pattern's result bit for bit,
   Whole does not; the background mapped over it, the 1/2θ term's rule read at its start; a
   reflection whose centre lies just below it computed all the same, out of the peak widths,
   one at its high edge an end-of-pattern peak; the result keeps its range, its curves drawn
   within it (none outside), computed again on it (the worker's evaluate: resultAt), said by
   its title and in the CSV; a start from a result of another window refining the scales and
   background; the state saved with it, one of v599 Whole.
   In the page: the Scherrer card's selector, its lines dragged and its fields typed (each
   following the other, clamped to the pattern and the least span, a value that is no number
   set back), all / one, Whole keeping the ends, a peak placed by hand outside it refused, an
   undo; the Rietveld card's, locked while it refines, the result within it and saying so; a
   project saved with windows opened again with them, and one of v599 (no window) Whole.
   Each fails on v599 (DT_ROOT, or this file in a copy of v599's tree).
   v602 (the user's request): Whole or Partial in a list, its two fields always there, disabled
   on the pattern's range while it is Whole; the lines on a Rietveld pattern refined, its peak
   widths measured (stepped away and back, a peak of the widths' table picked and unpicked,
   Partial chosen on a result of Whole, the project opened again), and on the standard's. The
   page tests fail on v601 and v600 (their chips; their lines off a refined pattern).
   v608 (the user's request): the list and its fields in the card's Settings… window (the
   Rietveld card's its first section, read only while it refines; the Scherrer standard's still
   among its parameters), the lines dragged with it closed; failing on v607, its list in the card. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { start, openModule, loadFiles, settle, moduleState, undo, exportProject, projectFile, importProject, openProject } from './helpers.mjs';
import { CIF } from './fixtures.mjs';
import * as R from '../xrd-rietveld.js';
import * as M from '../xrd-rv-model.js';
import * as H from '../xrd-rv-html.js';
import * as PM from '../xrd-peaks-model.js';
import { measureWidths } from '../xrd-widths.js';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const WHOLE = { on: false, lo: null, hi: null };

/* ---- Scherrer, in Node ---- */
const U = { maxArr: a => a.reduce((m, v)=> isFinite(v) && v > m ? v : m, -Infinity), fmtNum: (v, d)=> (+v).toFixed(d), csvLine: r => r.join(';') + '\n' };
const gauss = (x, c, h, w)=> h*Math.exp(-4*Math.LN2*((x - c)/w)**2);
const detected = pr => pr.peaks.filter(pk=> !pk.removed && !pk.manual).map(pk=> +pk.pos.toFixed(2));

test('Scherrer: the peaks searched within the window, its smoothing, baseline and widths the whole pattern\'s; a peak by hand outside it left out', ()=>{
  // Junk at 15° (25 times the others' height), peaks at 30°, 45° and 59.8°, the last one 0.2°
  // under the window's end.
  const x = Array.from({ length: 3501 }, (_, i)=> 10 + i*0.02), y = x.map(t=> 50 + gauss(t, 15, 5000, 0.3) + gauss(t, 30, 200, 0.25) + gauss(t, 45, 200, 0.25) + gauss(t, 59.8, 200, 0.3));
  const f = { x, y }, DEF = PM.fileParams({}, PM.modeDef(false), PM.sharedDef(false)), win = { on: true, lo: 25, hi: 60 };
  assert.deepEqual(DEF.win, WHOLE, 'Whole by default');
  const sm = PM.smoothingOf(x, y, DEF), manual = [16, 45.5];
  const whole = PM.processingOf(f, sm, DEF, manual, [], U), part = PM.processingOf(f, sm, { ...DEF, win }, manual, [], U);
  assert.deepEqual(detected(whole), [15], 'Whole: the junk alone over 5 % of the highest');
  assert.deepEqual(detected(part), [30, 45, 59.8], 'Partial: the window\'s peaks, 5 % of the highest there');
  assert.deepEqual(part.peaks.filter(pk=> pk.manual).map(pk=> pk.pos), [45.5], 'the peak by hand outside it left out');
  assert.deepEqual(whole.peaks.filter(pk=> pk.manual).map(pk=> pk.pos), [16, 45.5], 'Whole: both');
  assert.equal(part.subtracted, whole.subtracted, 'one smoothing and baseline, the whole pattern\'s');
  // The width of the peak by the window's end read on the whole pattern: as Whole reads it.
  const low = PM.processingOf(f, sm, { ...DEF, pkHeight: 1 }, [], [], U), at = pr => pr.peaks.find(pk=> Math.abs(pk.pos - 59.8) < 0.01).fwhmClassic;
  assert.equal(at(part), at(low));
  assert.notEqual(PM.procKeys(f, { ...DEF, win }, [], [], String).k2, PM.procKeys(f, DEF, [], [], String).k2, 'kept apart from Whole');
  // The peaks' CSV says the window in their 2θ's head (the standard's, in its one file).
  const csv = PM.csvTables('', { files: [{ ...f, label: 's', name: 's' }], procs: [part], fps: [{ ...DEF, win }], asg: [null], m: null, norm: 'global', std: true }, U);
  assert.match(csv[0].text.split('\n')[0], /;Peak_2Theta_s \(window 2θ 25–60°\);/);
});

test('Scherrer: the window\'s settings, all / one, saved and read back; a state of v599 Whole, a malformed one too', ()=>{
  const W1 = { on: true, lo: 20, hi: 50 }, W2 = { on: false, lo: 30, hi: 70 };
  const t = PM.readState(JSON.parse(JSON.stringify({ shared: { win: W1 }, paramMode: { win: 'per' }, perParams: [{ win: W2 }, {}] })), false, 2);
  assert.deepEqual([t.shared.win, t.paramMode.win, t.perParams[0].win], [W1, 'per', W2]);
  assert.deepEqual(PM.fileParams(t.perParams[0], t.paramMode, t.shared).win, W2, 'one: its own (Whole, its ends kept)');
  assert.deepEqual(PM.fileParams(t.perParams[1], t.paramMode, t.shared).win, W1, 'one, none of its own: the shared');
  assert.deepEqual(PM.fileParams(t.perParams[0], { ...t.paramMode, win: 'shared' }, t.shared).win, W1, 'all: the shared');
  const S = { std: false, shared: {}, paramMode: {}, panel: {} };
  PM.takeState(S, t, 'global');
  const back = PM.readState(JSON.parse(JSON.stringify(PM.stateOf(S))), false, 2);
  assert.deepEqual([back.shared.win, back.paramMode.win, back.perParams[0].win], [W1, 'per', W2], 'saved and read back');
  // A state of v599: no window, Whole; a window malformed, Whole (its ends kept where they are two in order).
  const old = PM.readState({ shared: { pkHeight: 4 }, paramMode: { N: 'per' }, perParams: [{ pkHeight: 7 }] }, false, 1);
  assert.deepEqual([old.shared.win, old.paramMode.win, PM.fileParams(old.perParams[0], old.paramMode, old.shared).win], [WHOLE, 'shared', WHOLE]);
  for (const [v, want] of [[{ on: true, lo: 50, hi: 40 }, WHOLE], [{ on: true, lo: 'a', hi: 40 }, WHOLE], [5, WHOLE], [{ on: 'yes', lo: 1, hi: 2 }, { on: false, lo: 1, hi: 2 }]])
    assert.deepEqual(PM.readState({ shared: { win: v } }, false, 0).shared.win, want, JSON.stringify(v));
  // Its chip: to one, every sample the window on show; to all, the shared one the one on show.
  const C = { paramMode: PM.modeDef(false), shared: { ...PM.sharedDef(false) }, perParams: [{}, {}] };
  assert.equal(PM.switchMode(C, 'win', { win: W1 }, 2), 'per');
  assert.deepEqual(C.perParams.map(q=> q.win), [W1, W1]);
  assert.equal(PM.switchMode(C, 'win', { win: W2 }, 2), 'shared');
  assert.deepEqual(C.shared.win, W2);
});

/* ---- Rietveld, in Node: a pattern drawn by the engine, with seeded noise; junk below 29° ---- */
const SRT = M.prepPhase(fs.readFileSync(CIF, 'utf8'), 'SrTiO3.cif');
const LAM1 = 1.540598, X = Array.from({ length: 2251 }, (_, i)=> +(10 + i*0.04).toFixed(6));
const INSTR = { lam1: LAM1, lam2: 1.544426, ratio: 0.5, radius: 240, monochromator: false };
const PROF = { U: 0.0012, V: -0.0008, W: 0.0006, X: 0.006, Y: 0.012, asym: 0.03, zero: 0, transp: 0 };
const IRF = { ...PROF, lam1: LAM1, radius: 240 };
const PHASE = { id: 1, color: '#d4a72c', prep: SRT, ...M.defSettings(), off: {} };
const runWith = (win, more = {})=> ({ ph: [PHASE], std: null, start: 'cif', hold: [], fit: {}, win, irf: IRF, fell: [], bgFreed: [], n: 1, done: 0, ...more });
function draw(junk){
  let s = 7;
  const u = ()=> (s = (s*1103515245 + 12345) % 2147483648)/2147483648, n = ()=>{ let t = 0; for (let i = 0; i < 12; i++) t += u(); return t - 6; };
  const m = R.buildModel({ x: X, y: X.map(()=> 1), instr: INSTR, phases: M.payloadFor({ name: 'd', label: 'd', x: X, y: X, instr: INSTR }, runWith(null), {}, false).phases });
  const yc = R.calc(m, { ...R.getParams(m), bg0: 0, ...PROF, 'p1.a': 3.9071, 'p1.Ys': R.K_SCHERRER*LAM1/250*180/Math.PI, 'p1.scale': 1 }).yc, sc = 2e4/Math.max(...yc);
  return X.map((t, i)=>{
    let l = yc[i]*sc + 200 + 30*Math.exp(-(t - 10)/30);
    if (junk && t < 29) l += 9000*Math.exp(-(((t - 26.6)/0.1)**2)) + 600*Math.exp(-(((t - 19)/3)**2));
    return Math.max(0, Math.round(l + Math.sqrt(l)*n()));
  });
}
// A pattern refined as the card's worker refines it: its payload (within the run's window), the
// model built from it, autoRefine, the record the card keeps.
function refine(y, win, more){
  const f = { name: 's.xrdml', label: 's', x: X, y, instr: INSTR }, run = runWith(win, more);
  const pay = M.payloadFor(f, run, more && more.results || {}, false), fit = R.fitSettings(pay.opts.fit);
  const model = R.buildModel({ x: pay.x, y: pay.y, varMul: pay.varMul, instr: pay.instr, phases: pay.phases, bgDegree: fit.bgDegree, bgInv: fit.bgInv, cellRange: fit.cellRange, shapeLine: fit.shapeLine });
  const res = R.autoRefine(model, { standard: false, irf: pay.opts.irf, fit, start: pay.opts.start || null, hold: pay.opts.hold || [] });
  return { f, run, pay, model, res, r: M.resultRecord({ ...res, irfRefused: false }, [PHASE], false, 1, pay.range) };
}
const CLEAN = draw(false), JUNK = draw(true), WIN = { on: true, lo: 30, hi: 100 };

test('Rietveld: junk outside the window: Partial gives the clean pattern\'s result, Whole does not; the background on the window, its 1/2θ rule at its start', ()=>{
  const part = refine(JUNK, WIN), clean = refine(CLEAN, WIN), whole = refine(JUNK, null), cleanWhole = refine(CLEAN, null);
  assert.deepEqual(part.res.params, clean.res.params, 'Partial: the clean pattern\'s, bit for bit');
  assert.deepEqual(part.res.stats, clean.res.stats);
  assert.ok(part.res.stats.chi2 < 1.2, 'within the noise: ' + part.res.stats.chi2);
  const D = r => R.K_SCHERRER*LAM1/(r.params['p1.Ys']*Math.PI/180)/10;
  assert.ok(Math.abs(D(part.res) - 25) < 0.5 && Math.abs(part.res.params['p1.a'] - 3.9071) < 2e-4, `the true size and cell: ${D(part.res)} nm, ${part.res.params['p1.a']} Å`);
  assert.ok(whole.res.stats.chi2 > 10 && cleanWhole.res.stats.chi2 < 1.2, `Whole: the junk misfitted, χ² ${whole.res.stats.chi2} (clean: ${cleanWhole.res.stats.chi2})`);
  assert.notDeepEqual(whole.res.params, cleanWhole.res.params, 'Whole: not the clean pattern\'s');
  // The points within it alone, the Chebyshev series mapped over them, the 1/2θ term off at 30°.
  assert.deepEqual([part.pay.x[0], part.pay.x.length, part.model.x0, part.model.x1, part.model.useInv], [30, 1751, 30, 100, false]);
  assert.deepEqual([whole.pay.x.length, whole.model.x0, whole.model.useInv], [2251, 10, true]);
  assert.deepEqual(part.r.range, [30, 100], 'the result keeps its range');
  assert.equal('range' in whole.r, false, 'Whole: none, as v599\'s');
});

test('Rietveld: a reflection just below the window computed; one at its high edge an end-of-pattern peak; none outside in the peak widths', ()=>{
  // SrTiO3's (110) at 32.39°, 0.06° below the window; (220) at 67.78°, 0.07° under its end.
  const { res, model, pay } = refine(CLEAN, { on: true, lo: 32.45, hi: 67.85 });
  assert.ok(res.stats.chi2 < 1.2, 'the (110)\'s tail in the window fitted: χ² ' + res.stats.chi2);
  const c = R.calc(model, res.params);
  assert.ok(c.yc[0] - c.bg[0] > 0.5*pay.y[0], `the (110) drawn at the window's first point, ${pay.x[0]}°: ${c.yc[0] - c.bg[0]} of ${pay.y[0]} counts`);
  const rows = measureWidths(model, res, { irf: res.irf || null, isoParams: res.isoParams || null, shapeIds: [] }).phases[0].rows;
  assert.deepEqual(rows.map(w=> [w.label, w.edge]), [['111', false], ['200', false], ['210', false], ['211', false], ['220', true]]);
});

test('Rietveld: the result\'s range: its curves, computed again on it, said by its title and in the CSV; a start from another window frees the background; the state', ()=>{
  const { f, r, res } = refine(JUNK, WIN);
  const c = M.curvesFrom(f, r, [PHASE], false), i30 = X.indexOf(30);
  assert.equal(c.yc.length, X.length);
  assert.ok(c.yc.slice(0, i30).every(Number.isNaN) && c.yc.slice(i30).every(Number.isFinite) && c.bg.slice(0, i30).every(Number.isNaN), 'none outside it, every point within');
  // Computed again (the worker's evaluate): on its range, its statistics as refined.
  const pay = M.evalPayload(f, r, [PHASE], false), fit = R.fitSettings(pay.opts.fit);
  assert.deepEqual([pay.x[0], pay.x.length], [30, 1751]);
  const m = R.buildModel({ x: pay.x, y: pay.y, varMul: pay.varMul, instr: pay.instr, phases: pay.phases, bgDegree: fit.bgDegree, bgInv: fit.bgInv, cellRange: fit.cellRange, shapeLine: fit.shapeLine });
  const at = R.resultAt(m, pay.at, { ...pay.opts, fit });
  assert.deepEqual(at.stats, res.stats);
  const again = M.recomputedRecord({ ...at, irfRefused: false }, r, 2);
  assert.deepEqual(again.range, [30, 100], 'kept as computed again');
  // Its title, after the phase's line: the window; in the results CSV, its ends.
  assert.deepEqual(M.fitUsed(r).map(u=> u.said), ['window 2θ 30–100°']);
  assert.match(H.fitLineHtml([PHASE], r, true, M.fitUsed(r), false), /title="The window this result was refined on, [^"]*">window 2θ 30–100°<\/span>$/);
  const csv = M.csvTables('', [f], { [f.name]: r }, { curves: (g, x)=> ({ c: M.curvesFrom(g, x, [PHASE], false) }), stale: ()=> false }, { data: (v, d)=> Number.isFinite(v) ? v.toFixed(d) : '', line: a => a.join(';') + '\n', decimal: '.' });
  const rows = csv.find(e=> e.name === 'rietveld_results.csv').text.split('\n').filter(l=> /window/.test(l)).map(l=> l.split(';').slice(2, 4));
  assert.deepEqual(rows, [['window_from_deg', '30'], ['window_to_deg', '100']]);
  const pat = csv.find(e=> e.name === 'rietveld_pattern.csv').text.split('\n');
  assert.deepEqual([pat[1].split(';')[2], pat[1 + i30].split(';')[2] !== ''], ['', true], 'calculated: blank outside it');
  // From this result on another window: its scales and background refined, not held.
  const run = runWith({ on: true, lo: 35, hi: 100 }, { start: 'last', hold: M.HOLD_KEYS.slice() });
  M.payloadFor(f, run, { [f.name]: r }, false);
  assert.deepEqual(run.bgFreed, ['s']);
  const same = runWith(WIN, { start: 'last', hold: M.HOLD_KEYS.slice() });
  M.payloadFor(f, same, { [f.name]: r }, false);
  assert.deepEqual(same.bgFreed, [], 'on its own window: held');
  // The automatic 1/2θ term as the settings say it: where the window starts.
  assert.match(M.autoInvOf(f, WIN).why, /automatic gives off: s's window starts at 30°\.$/);
  // A window outside the pattern: said, nothing sent.
  assert.throws(()=> M.payloadFor(f, runWith({ on: true, lo: 120, hi: 130 }), {}, false), /^Error: The window, 2θ 120–130°, lies outside s, from 10 to 100°$/);
  // The card's state: its window, read back; one of v599 Whole, and saved as v599's.
  const st = M.stateOf({ phases: [], std: false, hold: [], fit: {}, win: WIN, results: {} });
  assert.deepEqual(M.readState(JSON.parse(JSON.stringify(st)), false).win, WIN);
  assert.deepEqual(M.readState({}, false).win, WHOLE);
  assert.equal('win' in M.stateOf({ phases: [], std: false, hold: [], fit: {}, win: WHOLE, results: {} }), false);
});

/* ---- In the page ---- */
// A card's window as shown (p: its ids' prefix): where its list is (v608: in the card's settings
// window, Settings…, but on the Scherrer standard's; v602–v607 in the card), its value (v602: to
// v601 a pair of chips), its fields (always there: v602; typed while Partial, ends), the plot's
// lines (their grips: dragged), its bands, the legend's entry.
const winUi = (page, p)=> page.evaluate(p=>{
  const $ = id => document.getElementById(p + id), svg = $('Svg'), card = svg.closest('.an-card, .xrd-std-box'), pick = $('Win');
  return { at: !pick ? null : card.contains(pick) ? 'card' : pick.closest('.modal-backdrop') ? 'settings' : '?',
    pick: pick && pick.tagName === 'SELECT' ? pick.value : null, lo: $('WinLo').value, hi: $('WinHi').value,
    ends: !$('WinLo').disabled && !$('WinHi').disabled, off: !!pick && pick.disabled,
    lines: svg.querySelectorAll('line.xrd-win[stroke]:not([stroke="transparent"])').length, grips: svg.querySelectorAll('circle.xrd-win').length,
    bands: svg.querySelectorAll('rect[fill="#8a95a3"]').length, legend: [...card.querySelectorAll('.legend span')].some(s=> s.textContent === 'window' && !s.hidden) };
}, p);
// A card's settings window opened (Settings…, v608) where its window's list is not on show; any
// closed (Escape).
async function openSet(page, p){
  if (await page.isVisible('#' + p + 'Win') || !(await page.locator('#' + p + 'Settings').count())) return;
  await closeSet(page);
  await page.click('#' + p + 'Settings'); await page.waitForSelector('#' + p + 'Win', { state: 'visible' });
}
async function closeSet(page){ if (await page.locator('.modal-backdrop[style*="flex"] .rvs-box').count()){ await page.keyboard.press('Escape'); await settle(page); } }
// Whole or Partial chosen in its list (its settings window left open).
const choose = async (page, p, v)=>{ await openSet(page, p); await page.selectOption('#' + p + 'Win', v); await settle(page); };
// (a line's grip, its plot brought to the middle of the window: clear of the bars over the page)
const grip = (page, p, k)=> page.evaluate(([p, k])=>{
  document.getElementById(p + 'Svg').scrollIntoView({ block: 'center' });
  const b = document.querySelectorAll(`#${p}Svg circle.xrd-win`)[k].getBoundingClientRect();
  return [b.x + b.width/2, b.y + b.height/2];
}, [p, k]);
// (a window's end in its card's settings window, opened first)
const typeIn = async (page, sel, v)=>{ const w = sel.match(/^#(\w+?)Win(Lo|Hi)$/); if (w) await openSet(page, w[1]); await page.fill(sel, v); await page.press(sel, 'Enter'); await settle(page); };
const scherrer = async page => (await moduleState(page, 'xrd')).cards.find(c=> c.id === 1).states.scherrer;
const peaks = (page, p)=> page.$$eval(`#${p}PeakTableWrap tr.peak-row`, rs=> rs.map(r=> +r.dataset.pos));

test('page: the Scherrer card\'s window: Whole and Partial, its lines and fields each following the other, clamped, all / one, a peak by hand outside it refused, undone', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    const p = 'xrdA1';
    // Whole: the list in the settings window (v608), the fields there, disabled, the pattern's range; no line.
    assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'whole', lo: '10', hi: '80', ends: false, off: false, lines: 0, grips: 0, bands: 0, legend: false }, 'Whole');
    const all = await peaks(page, p);
    assert.ok(all.some(v=> v > 75) && all.some(v=> v < 23), 'the fixture\'s peaks from 22.8° to 77.2°: ' + all);
    // Partial: at 10 % and 90 % of 10–80°, the lines dragged, the bands outside it, the peaks within it.
    await choose(page, p, 'part');
    assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'part', lo: '17', hi: '73', ends: true, off: false, lines: 2, grips: 2, bands: 2, legend: true });
    assert.deepEqual((await scherrer(page)).shared.win, { on: true, lo: 17, hi: 73 });
    assert.deepEqual(await peaks(page, p), all.filter(v=> v >= 17 && v <= 73));
    // The low line dragged, the settings window closed: its field follows as it moves, the window
    // as it is released.
    await closeSet(page);
    const [gx, gy] = await grip(page, p, 0);
    await page.mouse.move(gx, gy); await page.mouse.down();
    await page.mouse.move(gx + 60, gy, { steps: 4 }); await page.mouse.move(gx + 120, gy, { steps: 4 });
    const during = await page.inputValue('#' + p + 'WinLo');
    assert.ok(+during > 24 && +during < 30, 'the field as the line moves: ' + during);
    assert.equal((await scherrer(page)).shared.win.lo, 17, 'not yet taken');
    await page.mouse.up(); await settle(page);
    const lo = (await scherrer(page)).shared.win.lo;
    assert.equal(String(lo), await page.inputValue('#' + p + 'WinLo'));
    assert.ok(!(await peaks(page, p)).some(v=> v < 23), 'the 22.8° peak out');
    // Typed: the line follows; beyond the pattern, its end; closer than 1° to the other end, 1°
    // from it; each said as the field flashes; a value that is no number set back.
    await typeIn(page, '#' + p + 'WinHi', '200');
    assert.deepEqual([await page.inputValue('#' + p + 'WinHi'), (await scherrer(page)).shared.win.hi], ['80', 80]);
    assert.match(await page.textContent('.field-rule-float'), /^Within the pattern's 10–80°, at least 1° from the other end: 80 taken\.$/);
    assert.ok((await peaks(page, p)).some(v=> v > 75), 'the 77.2° peak in');
    const lineAt = ()=> page.evaluate(()=> document.querySelector('#xrdA1Svg')._plot._stored.filter(e=> e.type === 'vline' && e.cls === 'xrd-win').map(e=> e.xv));
    assert.deepEqual(await lineAt(), [lo, 80], 'the lines where the fields say');
    await typeIn(page, '#' + p + 'WinLo', '79.6');
    assert.deepEqual([await page.inputValue('#' + p + 'WinLo'), (await scherrer(page)).shared.win.lo], ['79', 79]);
    await typeIn(page, '#' + p + 'WinLo', '30,5');
    assert.equal((await scherrer(page)).shared.win.lo, 30.5, 'a comma read as the point');
    await typeIn(page, '#' + p + 'WinLo', 'abc');
    assert.deepEqual([await page.inputValue('#' + p + 'WinLo'), (await scherrer(page)).shared.win.lo], ['30.5', 30.5], 'no number: set back');
    // + Add peak: a click outside the window places none, the mode left on; inside, one.
    await closeSet(page);
    await page.click('#' + p + 'AddPeak');
    const box = await page.locator('#' + p + 'Svg').boundingBox(), xAt = v => page.evaluate(v=> document.querySelector('#xrdA1Svg')._plot.px(v), v);
    await page.mouse.move(box.x + await xAt(20), box.y + box.height/2);
    assert.equal(await page.locator('#' + p + 'Svg .add-guide').count(), 0, 'no guide outside it');
    await page.mouse.click(box.x + await xAt(20), box.y + box.height/2); await settle(page);
    assert.deepEqual([(await scherrer(page)).manualPeaks[0], await page.evaluate(()=> document.querySelector('#xrdA1AddPeak').classList.contains('is-on'))], [[], true]);
    await page.mouse.click(box.x + await xAt(50), box.y + box.height/2); await settle(page);
    assert.equal((await scherrer(page)).manualPeaks[0].length, 1, 'inside: placed');
    // Whole: the lines gone, the fields disabled on the pattern's range, every peak back; Partial
    // again: its ends kept, in the fields.
    await choose(page, p, 'whole');
    assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'whole', lo: '10', hi: '80', ends: false, off: false, lines: 0, grips: 0, bands: 0, legend: false });
    assert.deepEqual((await scherrer(page)).shared.win, { on: false, lo: 30.5, hi: 80 });
    await choose(page, p, 'part');
    assert.deepEqual((await scherrer(page)).shared.win, { on: true, lo: 30.5, hi: 80 });
    assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'part', lo: '30.5', hi: '80', ends: true, off: false, lines: 2, grips: 2, bands: 2, legend: true });
    // all: the next sample has it too. one (its chip): each its own, the other kept; the settings
    // window says whose a value under one is (the sample on show).
    await closeSet(page);
    await page.click('#' + p + 'Next'); await settle(page);
    assert.deepEqual([(await winUi(page, p)).pick, await page.inputValue('#' + p + 'WinLo'), (await winUi(page, p)).lines], ['part', '30.5', 2], 'all: the shared window');
    await openSet(page, p);
    assert.equal(await page.textContent('#' + p + 'SetWho'), 'Under one, the values are the sample on show\'s: s01 (2 of 2). Under all, every sample\'s.');
    await page.click('#' + p + 'ModeW'); await settle(page);
    assert.equal(await page.textContent('#' + p + 'ModeW'), 'one');
    await choose(page, p, 'whole');
    let sc = await scherrer(page);
    assert.deepEqual([sc.paramMode.win, sc.perParams[0].win, sc.perParams[1].win], ['per', { on: true, lo: 30.5, hi: 80 }, { on: false, lo: 30.5, hi: 80 }]);
    await closeSet(page);
    await page.click('#' + p + 'Prev'); await settle(page);
    assert.deepEqual([(await winUi(page, p)).pick, (await winUi(page, p)).lines], ['part', 2], 'the first sample keeps its own');
    // Back to all: the one on show's for every sample. An undo: one again, each its own.
    await openSet(page, p);
    assert.equal(await page.textContent('#' + p + 'SetWho'), 'Under one, the values are the sample on show\'s: s00 (1 of 2). Under all, every sample\'s.');
    await page.click('#' + p + 'ModeW'); await settle(page);
    sc = await scherrer(page);
    assert.deepEqual([sc.paramMode.win, sc.shared.win], ['shared', { on: true, lo: 30.5, hi: 80 }]);
    await closeSet(page);
    await undo(page);
    sc = await scherrer(page);
    assert.deepEqual([sc.paramMode.win, sc.perParams[1].win.on, await page.textContent('#' + p + 'ModeW')], ['per', false, 'one']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const rietveld = async (page, id = 2)=> (await moduleState(page, 'xrd')).cards.find(c=> c.id === id).states.rietveld;
// Refine the pattern on show without the standard (asked first), till it ends.
async function refineAlone(page, p, during){
  await page.waitForTimeout(650);
  await page.click(p + 'Refine');
  await page.waitForSelector('.confirm-modal');
  await page.click('.confirm-modal .btn:not(.primary)');
  await page.waitForFunction(s=> document.querySelector(s).textContent === 'Cancel', p + 'Refine');
  if (during) await during();
  await page.waitForFunction(s=> document.querySelector(s).textContent === 'Refine', p + 'Refine', { timeout: 120000 });
  await settle(page);
}

test('page: the Rietveld card\'s window: locked while it refines, the result within it and saying so, its lines on a refined pattern (v602), Whole again', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    await page.setInputFiles('#xrdR2CifInput', env.fx.cif);
    await page.waitForSelector('#xrdR2PhaseList input[data-on]');
    await settle(page);
    const p = 'xrdR2';
    // (v608: its window in its Settings…, its own section first; to v607 over the buttons)
    assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'whole', lo: '10', hi: '80', ends: false, off: false, lines: 0, grips: 0, bands: 0, legend: false });
    assert.equal(await page.locator('#tab-xrd .an-card:nth-child(2) select').count(), 0, 'no list in the card');
    assert.equal('win' in await rietveld(page), false, 'never Partial: not in the state, as v599\'s');
    await choose(page, p, 'part');
    assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'part', lo: '17', hi: '73', ends: true, off: false, lines: 2, grips: 2, bands: 2, legend: true });
    assert.ok(await page.$eval('#xrdR2Win', e=>{ const sec = e.closest('.rvs-sec'); return !!sec && sec.nextElementSibling.classList.contains('rvs-body'); }), 'its own section, over the phases\'');
    // The high line dragged, the settings window closed: its field as it moves.
    await closeSet(page);
    const [gx, gy] = await grip(page, p, 1);
    await page.mouse.move(gx, gy); await page.mouse.down();
    await page.mouse.move(gx - 40, gy, { steps: 5 });
    const during = await page.inputValue('#' + p + 'WinHi');
    await page.mouse.up(); await settle(page);
    assert.ok(+during < 72 && String((await rietveld(page)).win.hi) === during, 'dragged: ' + during);
    await typeIn(page, '#' + p + 'WinLo', '28');
    await typeIn(page, '#' + p + 'WinHi', '73');
    assert.deepEqual((await rietveld(page)).win, { on: true, lo: 28, hi: 73 });
    // Refined: the controls and lines locked while it runs (read only in its settings window).
    await closeSet(page);
    await refineAlone(page, '#' + p, async ()=>{
      const u = await winUi(page, p);
      assert.deepEqual([u.off, u.grips, u.lines, u.ends], [true, 0, 2, false], 'locked while it refines');
      await page.click('#' + p + 'Settings'); await page.waitForSelector('#' + p + 'Win', { state: 'visible' });
      assert.deepEqual([await page.isDisabled('#' + p + 'Win'), await page.isDisabled('#' + p + 'WinLo')], [true, true], 'read only in its settings window');
      await closeSet(page);
    });
    let r = (await rietveld(page)).results['s00.xrdml'];
    assert.deepEqual(r.range, [28, 73]);
    assert.match(await page.textContent('#' + p + 'FitSet'), /window 2θ 28–73°$/);
    assert.deepEqual((await winUi(page, p)).grips, 2, 'dragged again');
    // Drawn within it: the calculated curve and the difference; the peak widths there.
    const drawn = await page.evaluate(()=>{ const st = document.querySelector('#xrdR2Svg')._plot._stored, of = k =>{ const e = st.find(q=> q.key === k), xs = e.xs.filter((_, i)=> Number.isFinite(e.ys[i])); return [Math.min(...xs), Math.max(...xs)]; }; return [of('calculated'), of('difference'), of('s00.xrdml')]; });
    assert.ok(drawn[0][0] >= 28 && drawn[0][1] <= 73 && drawn[1][0] >= 28 && drawn[1][1] <= 73, JSON.stringify(drawn));
    assert.deepEqual(drawn[2], [10, 80], 'the observed whole');
    const tts = await page.$$eval('#xrdR2PkWrap tr.rv-pk', rs=> rs.map(r=> +r.dataset.tt));
    assert.ok(tts.length && tts.every(v=> v >= 28 && v <= 73), 'the peak widths within it: ' + tts);
    // Whole again: refined on every point, nothing said; the fields the pattern's range.
    await choose(page, p, 'whole'); await closeSet(page);
    await refineAlone(page, '#' + p);
    r = (await rietveld(page)).results['s00.xrdml'];
    assert.equal('range' in r, false);
    assert.doesNotMatch(await page.textContent('#' + p + 'FitSet'), /window/);
    assert.deepEqual((await rietveld(page)).win, { on: false, lo: 28, hi: 73 }, 'its ends kept');
    assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'whole', lo: '10', hi: '80', ends: false, off: false, lines: 0, grips: 0, bands: 0, legend: false });
    // Partial on that result, its peak widths measured: its lines drawn (v602: to v601 none).
    await choose(page, p, 'part');
    assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'part', lo: '28', hi: '73', ends: true, off: false, lines: 2, grips: 2, bands: 2, legend: true });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

/* v602, the user's report ("su rietvald non appaiono gli slider"): a Rietveld pattern refined,
   its peak widths measured, lost its window's lines, as the peaks' marks (markPeaks, drawn as the
   widths' table is) took every line off the plot (plot.js clearOverlay): on the pattern stepped
   away and back, a peak picked in the table, the project opened again. Its window made Partial
   through the state, with no control of either version's, so that this fails on v601 for that. */
test('page: the Rietveld card\'s window lines on a refined pattern, its peak widths measured: stepped away and back, a peak picked and unpicked, opened again (v602)', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    await page.setInputFiles('#xrdR2CifInput', env.fx.cif);
    await page.waitForSelector('#xrdR2PhaseList input[data-on]');
    await settle(page);
    const open = async (obj, title)=>{ await importProject(page, projectFile(env, title + '.datatreat', { ...obj, title }, { sign: true })); await openProject(page, 'xrd', title); };
    const { obj } = await exportProject(page);
    obj.state.cards.find(c=> c.id === 2).states.rietveld.win = { on: true, lo: 28, hi: 73 };
    await open(obj, 'Partial');
    const p = 'xrdR2', lines = async ()=>{ const u = await winUi(page, p); return [u.lines, u.grips]; }, marks = ()=> page.locator('#xrdR2Svg line.rv-pk-mark').count();
    assert.deepEqual(await lines(), [2, 2], 'Partial');
    await refineAlone(page, '#' + p);
    assert.ok(await page.locator('#xrdR2PkWrap tr.rv-pk').count(), 'its peak widths');
    assert.deepEqual(await lines(), [2, 2], 'refined');
    await page.click('#' + p + 'Next'); await settle(page);
    assert.deepEqual(await lines(), [2, 2], 'the other pattern');
    await page.click('#' + p + 'Prev'); await settle(page);
    assert.deepEqual(await lines(), [2, 2], 'the refined one again');
    // a peak picked: its line beside the window's; unpicked: the window's alone
    await page.click('#xrdR2PkWrap tr.rv-pk'); await page.mouse.move(0, 0); await settle(page);
    assert.deepEqual([await marks(), ...await lines()], [1, 2, 2], 'a peak picked');
    await page.click('#xrdR2PkWrap tr.rv-pk'); await page.mouse.move(0, 0); await settle(page);
    assert.deepEqual([await marks(), ...await lines()], [0, 2, 2], 'unpicked');
    await open((await exportProject(page)).obj, 'Refined');
    assert.ok((await rietveld(page)).results['s00.xrdml'].params, 'its result');
    assert.deepEqual(await lines(), [2, 2], 'opened again');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('page: a project saved with windows opens with them; one of v599, with none, opens Whole', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd.slice(0, 2));
    await choose(page, 'xrdA1', 'part');
    await typeIn(page, '#xrdA1WinLo', '25');
    await choose(page, 'xrdR2', 'part');
    await typeIn(page, '#xrdR2WinHi', '60');
    // The Rietveld standard's window has its own (in its own Settings…).
    await closeSet(page);
    await page.click('#xrdR2Std');
    await page.waitForSelector('#xrdStdRv', { state: 'visible' });
    await page.setInputFiles('#xrdStdRvFiles', env.fx.std);
    await page.waitForFunction(()=> /s11/.test(document.querySelector('#xrdStdRv .xrd-std-file').textContent));
    await choose(page, 'xrdStdR', 'part');
    assert.deepEqual(await winUi(page, 'xrdStdR'), { at: 'settings', pick: 'part', lo: '17', hi: '73', ends: true, off: false, lines: 2, grips: 2, bands: 2, legend: true }, 'the standard\'s');
    await closeSet(page);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#xrdStdRv', { state: 'hidden' });
    const { obj } = await exportProject(page), st = obj.state, card = id => st.cards.find(c=> c.id === id).states;
    assert.deepEqual([card(1).scherrer.shared.win, card(2).rietveld.win, st.stdRv.win], [{ on: true, lo: 25, hi: 73 }, { on: true, lo: 17, hi: 60 }, { on: true, lo: 17, hi: 73 }]);
    await importProject(page, projectFile(env, 'Windows.datatreat', { ...obj, title: 'Windows' }));
    await openProject(page, 'xrd', 'Windows');
    const [a1, r2] = [await winUi(page, 'xrdA1'), await winUi(page, 'xrdR2')];
    assert.deepEqual([a1.lo, a1.pick, a1.lines, r2.hi, r2.pick, r2.lines], ['25', 'part', 2, '60', 'part', 2], 'opened with them');
    const back = await moduleState(page, 'xrd');
    assert.deepEqual(back.stdRv.win, { on: true, lo: 17, hi: 73 }, 'the standard\'s too');
    // As v599 saved it: no window anywhere. Whole, nothing said.
    const old = JSON.parse(JSON.stringify(st)), sc = old.cards.find(c=> c.id === 1).states.scherrer;
    delete sc.shared.win; delete sc.paramMode.win; sc.perParams.forEach(q=> delete q.win);
    delete old.cards.find(c=> c.id === 2).states.rietveld.win; delete old.stdRv.win;
    if (old.stdPeaks && old.stdPeaks.shared) delete old.stdPeaks.shared.win;
    await importProject(page, projectFile(env, 'Old.datatreat', { ...obj, title: 'Old', state: old }, { sign: true }));
    await openProject(page, 'xrd', 'Old');
    for (const p of ['xrdA1', 'xrdR2']) assert.deepEqual(await winUi(page, p), { at: 'settings', pick: 'whole', lo: '10', hi: '80', ends: false, off: false, lines: 0, grips: 0, bands: 0, legend: false }, p);
    const now = await moduleState(page, 'xrd'), nsc = now.cards.find(c=> c.id === 1).states.scherrer;
    assert.deepEqual([nsc.shared.win, nsc.paramMode.win, 'win' in now.cards.find(c=> c.id === 2).states.rietveld, 'win' in now.stdRv], [WHOLE, 'shared', false, false]);
    assert.equal(await page.locator('#xrdAlerts .alert').count(), 0, 'nothing said');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

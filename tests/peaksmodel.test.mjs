/* The Peaks / Scherrer card's calculations (xrd-peaks-model.js) and its words and markup that
   need no page (xrd-peaks-html.js), in Node: no browser. On synthetic peaks: the peak search
   (height, prominence, the minimum distance keeping the taller), the half-maximum FWHM and
   the marker's geometry, the width's counting uncertainty against seeded noise; a pattern
   processed as the card does (the baseline on and off, peaks added and removed by hand, a
   position that is no number skipped). The Caglioti fit (exact data, weighted or not, too
   few peaks), the instrumental width from it or between the peaks, Scherrer's size and the
   instrument taken off in quadrature; the sizes summarised, a sample's (with a CIF, its
   assigned peaks') and by species, by sample and by reflection (v575; to v574 by reflection
   the samples' peaks matched by position), the chart's series, a species each. The settings:
   a sample's own, a malformed state, the standard's, the state saved and read back, the
   samples' CIFs with it; v586: an old project's (its widths in points, to v510; the steps'
   note; no CIFs, to v574), its old fields ignored. A sample's CIF
   (v575): read, its phase's reflections (a cubic cell, a face-centred one, a tetragonal one),
   its peaks assigned (the nearest, several, none, the tolerance's ends), the pool. Then the
   fixture's three samples and its standard, at their defaults, as the page analyses them:
   the CSVs, the peak tables, the Caglioti box, the size chart's chips, each as HEAD v551's
   page wrote them (xrd-peaks.js before the split; from v575 the species and hkl columns
   beside v551's, and with the fixture's CIF the sizes by peak v551's numbers). And the words:
   the warnings, the chips, the note under the chart, the hkl, the CIF selector, every label
   escaped. Then (v561) what the card's
   wiring works out (xrd-peaks-model.js, below THE CARD'S WIRING): a field read and written,
   a width's hint, the λ preset, the processing's keys, the plot's curves, marks and their
   colours, the Results' stack, the size chart's layout, the chips switched, peaks removed
   and placed, the per-sample arrays, a state taken; the card's markup (xrd-peaks-html.js);
   and 60 cases of a card (a sample's, with a standard or none; the standard's), each a
   state of any version or malformed and eight steps done as xrd-peaks.js does them (its
   wiring, in short, below), what the card shows after each step as v560's xrd-peaks.js
   gave it: their digests in tests/golden/peaksmodel.json (npm run test:update writes them
   anew), checked against v560's xrd-peaks.js run from its source on a page of stubs; v575
   wrote the 40 anew with the samples' CIFs (none chosen: what they show otherwise v574's,
   checked so) and added 20 whose steps choose CIFs; v576 wrote 10 of those 20 anew (the
   CIFs' pool, the peaks at Kα2), checked field by field against v575's. And (v576) the CIFs'
   texts saved once each; the names under the size chart by peak, the hkl alone. And (v603) no
   Kα2 rule (v576 to v602's peaks named "(hkl) Kα2" and left out of the sizes, gone): each peak
   the reflections within its tolerance at λ, a resolved Kα2 peak as any other (the fixture's
   perovskite from 100° to 140°, at Cu Kα1 and at the Kα mean); every peak on its tick (the
   Rietveld card's, at Cu Kα1) assigned to it, in patterns made of cubic, tetragonal, hexagonal
   and triclinic cells, Kα1 alone and with Kα2, narrow and broad lines; the assignment alike in
   a pattern scaled by 1 to 64 and its heights moved (the user's report: a peak assigned in some
   samples and not in others). And (v606) the card's list of CIFs (the Rietveld card's phases'
   list): its CIFs and every sample's, each once, taken in and removed, saved and read back (a state
   of before, the samples' alone), its rows; the 60 cases written anew, the CIFs' selector's
   options become the list's rows and the state holding the list, checked field by field
   against v605's: nothing else changed. And (v608) the widths in points, at each pattern's mean
   step: the fixture's analysis at v607's widths (0.25° and 5°, in points at its step) v551's but
   the diffractograms' and the standard's headers; their hints in °2θ; the window, K and λ in the
   settings window's markup, + Add peak over Settings… and Instrumental standard…. And (v617) a
   CIF added: into an empty list the first every sample's, the others none's; into a list holding
   some, none's; the None row at the list's top, its round button the choice of a sample with no
   CIF, no download, no ×.
   utils.js's, snav.js's and modcharts.js's helpers, which need a page to load, are taken
   from their source as they stand there. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { xrdml, rng, CIF, TETRA_CIF, PEROV_HI } from './fixtures.mjs';
import { readXrdmlScanText } from '../xrd-instr.js';
import { boxSmooth, meanStep } from '../smooth.js';
import { fieldNum, numText } from '../textdata.js';
import * as M from '../xrd-peaks-model.js';
import * as H from '../xrd-peaks-html.js';
import * as XM from '../xrd-model.js';
import { phaseRowsHtml } from '../xrd-rv-html.js';
import { prepOf, phaseReflections, readCifs, tickRows, tickFrame, drawTicks, PHASE_COLORS } from '../xrd-rv-model.js';

// The page's declarations as they stand there (utils.js, snav.js, modcharts.js need a page to
// load): a function to its closing brace, a const to its line's end; the CSVs' settings as a
// fresh page has them.
function decl(name, file = 'utils.js'){
  const src = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  let i = src.search(new RegExp(`^(export )?function ${name}\\(`, 'm'));
  if (i >= 0){
    let k = src.indexOf('{', src.indexOf(')', i)), d = 0;
    for (; k < src.length; k++){ if (src[k] === '{') d++; else if (src[k] === '}' && !--d) break; }
    return src.slice(i, k + 1).replace(/^export /, '');
  }
  i = src.search(new RegExp(`^(export )?const ${name} = `, 'm'));
  assert.ok(i >= 0, name + ' in ' + file);
  return src.slice(i, src.indexOf('\n', i)).replace(/^export /, '');
}
const NAMES = ['maxArr', 'minArr', 'meanArr', 'stdArr', 'boxStats', 'fmtNum', 'csvField', 'csvJoin', 'csvLine', 'esc', 'X_SVG', 'DL_SVG', 'linspace', 'interpLinear', 'NORM_OPTIONS',
  'BAR_NAME_MAX', 'TILT_MIN', 'cutToWidth', 'tiltFits', 'tiltFor', 'barNames'];
const U = new Function('settings', NAMES.map(n=> decl(n, n === 'esc' ? 'alerts.js' : undefined)).join('\n') + '\n' + decl('snavHtml', 'snav.js') + '\n' + decl('PLOT_DL_ICON', 'modcharts.js') + '\n' + decl('CSV_ICON', 'modcharts.js')
  + '\nreturn { maxArr, minArr, meanArr, stdArr, boxStats, fmtNum, csvLine, esc, X_SVG, DL_SVG, linspace, interpLinear, NORM_OPTIONS, barNames, snavHtml, PLOT_DL_ICON, CSV_ICON };')({ decimal: '.', field: ';' });
const sha = s => createHash('sha1').update(s).digest('hex');
// A CSV's column j, its head left out.
const col = (t, j)=> t.split('\n').slice(1, -1).map(r=> r.split(';')[j]);
const near = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);
// A Gaussian peak of height h and full width w at c.
const gauss = (x, c, h, w)=> h*Math.exp(-4*Math.LN2*((x - c)/w)**2);
const axis = (a, step, n)=> Array.from({ length: n }, (_, i)=> a + i*step);
const DEF = M.fileParams({}, M.modeDef(false), M.sharedDef(false));
// The widths v511–v607 took by default, 0.25° (the standard's none) and 5° across, as points at
// a pattern's step (v608: the widths in points): its analysis as those versions gave it.
const degWidths = (x, std = false)=> ({ smoothPts: (std ? 0 : 0.25)/meanStep(x), snipPts: 5/meanStep(x) });
/* (v649) The samples' readings as the card hands them on (pipesOf: the doublet's and, where a Kα₂
   is taken off, the Kα₁'s), from their processings, settings, the standard's model and the
   assignments (asg1: the Kα₁'s); the CSVs, the sizes' rows and a sample's table from them, as the
   card makes them (a processing made with no lines, as to v648: the doublet's alone). */
const pipes = (procs, fps, m, asg = [], asg1 = [])=> procs.map((pr, k)=> M.pipesOf(pr, fps[k], m, asg[k] || null, asg1[k] || null));
const tables = (pre, o)=> M.csvTables(pre, { ...o, pipes: o.std ? [] : pipes(o.procs, o.fps, o.m, o.asg, o.asg1) }, U);
const sizeRowsOf = (by, fs, A, procs, fps, m, A1)=> M.sizeRows(by, fs, pipes(procs, fps, m, A, A1), U);
function tableOf(pks, pr, { std = false, m = null, fp, picked = null, A = null, A1 = null }){
  const P = M.pipesOf(pr, fp, m, A, A1), q = P.ka1;
  return H.peakTableHtml(pks, { std, fp, picked, A, pr, P, st: std ? null : M.sampleSizes(pr, fp, m, false, U, A), st1: std || !q ? null : M.sampleSizes(q.pr, q.fp, q.m, false, U, A1, 'ka1') }, U);
}
// A table less its line of the lines Rachinger takes off (v649), as to v648.
const noLines = t => t.replace(/<p class="txt-meta xrd-lines">[^<]*<\/p>/, '');

test('the peak search, the half-maximum FWHM and the marker, the width\'s counting uncertainty', ()=>{
  const x = axis(10, 0.01, 3001);
  // A tall peak with a narrow one on its flank, a broad one, a weak one (3 % of the tallest).
  const y = x.map(t=> gauss(t, 15, 1000, 0.3) + gauss(t, 15.2, 500, 0.1) + gauss(t, 25, 600, 0.5) + gauss(t, 35, 30, 0.4));
  const pos = pks => pks.map(pk=> +pk.pos.toFixed(2));
  assert.deepEqual(pos(M.findPeaks(x, y, 5, 3, 0.3, U)), [15, 25], 'the narrow one within 0.3° of the taller: left out; the weak one under 5 %');
  assert.deepEqual(pos(M.findPeaks(x, y, 2, 2, 0.1, U)), [15, 15.18, 25, 35], 'a shorter distance, a lower height and prominence: all four');
  assert.deepEqual(pos(M.findPeaks(x, y, 2, 20, 0.1, U)), [15, 25], 'the narrow one stands out of the flank by under 20 % of the tallest');
  const pk = M.findPeaks(x, y, 5, 3, 0.3, U)[1];
  assert.deepEqual([pk.idx, pk.height, pk.prominence], [1500, 600, 600]);
  assert.deepEqual(M.findPeaks(x, x.map(()=> 0), 5, 3, 0.3, U), [], 'nothing above zero: none');
  // The FWHM by the half-maximum crossings, and the marker's geometry from the same walk.
  const w = M.computeFWHM(x, y, 1503);
  near(w, 0.5, 2e-4, 'the broad peak\'s FWHM');
  const g = M.fwhmGeom(x, y, 1503);
  assert.deepEqual([g.idx, g.half, g.xr - g.xl], [1500, 300, w]);
  // No crossing on one side (a peak at the end): none.
  const edge = x.map(t=> gauss(t, 40, 100, 0.5));
  assert.ok(Number.isNaN(M.computeFWHM(x, edge, 3000)) && M.fwhmGeom(x, edge, 3000) === null && Number.isNaN(M.fwhmSigma(x, edge, 3000, edge, 0, null)));
  // The counting uncertainty: four times the counts halve it, a variance factor of 2 takes
  // it √2 times; against 400 noisy patterns (seeded), smoothed by a box 0.05° wide, the spread
  // of their FWHMs within 15 % (0.92 of it).
  const clean = x.map(t=> gauss(t, 25, 10000, 0.5) + 100), sm = boxSmooth(x, clean, 0.05), net = sm.map(v=> v - 100);
  const s1 = M.fwhmSigma(x, net, 1500, clean, 0.05, null);
  near(M.fwhmSigma(x, net.map(v=> 4*v), 1500, clean.map(v=> 4*v), 0.05, null)/s1, 0.5, 1e-12, 'four times the counts');
  near(M.fwhmSigma(x, net, 1500, clean, 0.05, clean.map(()=> 2))/s1, Math.SQRT2, 1e-12, 'variance factor 2');
  const rnd = rng(5).n, ws = [];
  for (let k = 0; k < 400; k++){
    const noisy = clean.map(v=> v + Math.sqrt(v)*rnd()), s = boxSmooth(x, noisy, 0.05).map(v=> v - 100);
    ws.push(M.computeFWHM(x, s, 1500));
  }
  const mean = ws.reduce((a, v)=> a + v, 0)/ws.length, sd = Math.sqrt(ws.reduce((a, v)=> a + (v - mean)**2, 0)/(ws.length - 1));
  near(sd/s1, 1, 0.15, `the spread of 400 noisy widths (${sd}) against the propagated one (${s1})`);
  // The nearest grid point to a 2θ, by bisection: an axis running down, one with points left out.
  assert.deepEqual([M.nearestIdx(x, 14.996), M.nearestIdx(x, 15.004), M.nearestIdx(x, 5), M.nearestIdx(x, 99), M.nearestIdx([], 3)], [500, 500, 0, 3000, 0]);
  assert.deepEqual([M.nearestIdx([40, 30, 20, 10], 26), M.nearestIdx([10, 11, 15, 16], 13.2), M.nearestIdx([10, 11, 15, 16], 12.9)], [1, 2, 1]);
});

/* v568: the minimum distance on an uneven axis at its local step (2), and a minimum of 0
   honoured (29). The mean step (to v567) took 15 points of 0.01° for 0.3° where a stretch is
   left out (the mean twice that step), and 23 points of 0.1° (2.3°) where the points are
   sparser than the mean; an even axis keeps the mean step's points (its results v567's:
   21000 searches on axes made as a file's are, rounded to 4 and 6 decimals too, compared
   with v567's findPeaks, Object.is equal). A removal with a minimum of 0 took the peaks
   within 0.1° (0.3°'s tolerance) with it. */
test('the minimum distance at the local step of an uneven axis; a minimum distance of 0 (v568)', ()=>{
  const pos = pks => pks.map(pk=> +pk.pos.toFixed(2));
  // Points left out between 20° and 40°: two peaks 0.2° apart, under 0.3°: the taller alone.
  const gap = [...axis(10, 0.01, 1001), ...axis(40, 0.01, 1001)];
  const yg = gap.map(t=> gauss(t, 15, 1000, 0.05) + gauss(t, 15.2, 500, 0.05) + gauss(t, 45, 800, 0.05));
  assert.deepEqual(pos(M.findPeaks(gap, yg, 5, 3, 0.3, U)), [15, 45], 'dense beside the gap: 0.2° is under 0.3°');
  assert.deepEqual(pos(M.findPeaks(gap, yg, 5, 3, 0.1, U)), [15, 15.2, 45], 'and over 0.1°');
  // Dense to 12°, sparse after: two peaks 1° apart, over 0.3°: both.
  const two = [...axis(10, 0.001, 2001), ...axis(12.1, 0.1, 280)];
  const ys = two.map(t=> gauss(t, 30, 1000, 0.5) + gauss(t, 31, 600, 0.5));
  assert.deepEqual(pos(M.findPeaks(two, ys, 5, 3, 0.3, U)), [30, 31], 'sparse: 1° is over 0.3°');
  assert.deepEqual(pos(M.findPeaks(two, ys, 5, 3, 1.05, U)), [30], 'and under 1.05°');
  // An even axis whose positions are written to 4 decimals: a grid still, its mean step's points.
  const rounded = axis(10, 0.0131303, 3001).map(t=> +t.toFixed(4)), yr = rounded.map(t=> gauss(t, 15, 1000, 0.1) + gauss(t, 15.3, 500, 0.1));
  assert.deepEqual(pos(M.findPeaks(rounded, yr, 5, 3, 0.3, U)), [15, 15.3]);
  // A minimum distance of 0: peaks 0.05° apart both found, and a removal takes its own alone.
  const x = axis(10, 0.01, 2001), y = x.map(t=> gauss(t, 15, 1000, 0.02) + gauss(t, 15.05, 800, 0.02) + gauss(t, 25, 600, 0.02));
  const pr = { ...DEF, smoothPts: 0, blOn: false, pkDist: 0 }, f = { x, y }, sm = M.smoothingOf(x, y, pr);
  const all = M.processingOf(f, sm, pr, [], [], U).peaks;
  assert.deepEqual(pos(all), [15, 15.05, 25]);
  const one = M.processingOf(f, sm, pr, [], [all[0].detPos], U).peaks;
  assert.deepEqual(one.map(pk=> pk.removed), [true, false, false], 'the one removed alone');
  // (a minimum of 0.3°: its tolerance, 0.1°, as before; none given, 0.3°'s)
  assert.deepEqual(M.processingOf(f, sm, { ...pr, pkDist: 0.3 }, [], [all[0].detPos + 0.05], U).peaks.map(pk=> [+pk.pos.toFixed(2), pk.removed]), [[15, true], [25, false]]);
  assert.deepEqual(M.processingOf(f, sm, { ...pr, pkDist: undefined }, [], [all[0].detPos + 0.05], U).peaks.map(pk=> pk.removed), [true, true, false]);
});

test('a pattern processed as the card does: the smoothing and baseline, the peaks, those added and removed by hand', ()=>{
  const x = axis(20, 0.02, 1501), y = x.map(t=> gauss(t, 30, 800, 0.4) + gauss(t, 40, 400, 0.6) + 200 - 2*t);
  const f = { x, y };
  // (v608: the widths in points, at the pattern's mean step: 5 and 200 here, 0.1° and 2° each side)
  const pr = { ...DEF, smoothPts: 5, snipPts: 200 }, st = meanStep(x);
  const sm = M.smoothingOf(x, y, pr);
  assert.deepEqual(Object.keys(sm), ['smoothed', 'snip', 'detSub']);
  assert.deepEqual(sm.smoothed, boxSmooth(x, y, 5*st));
  assert.deepEqual(sm.snip, M.computeBaseline(x, sm.smoothed, 100*st));
  assert.deepEqual(sm.detSub, sm.smoothed.map((v, i)=> Math.max(0, v - sm.snip[i])));
  near(sm.snip[500], 200 - 2*x[500], 1, 'the baseline under the first peak: the slope');
  // (v649) Always taken off: a setting of v463–v648's box, off, changes nothing.
  assert.deepEqual(M.smoothingOf(x, y, { ...pr, blOn: false }), sm);
  // Found, and with peaks added and removed: a manual one at 35 and its position that is no
  // number skipped (to v473 an add could store one), the detected one at 40 removed (within
  // min(0.1, 0.45·pkDist) of its position), and a manual one on it stays.
  const p0 = M.processingOf(f, sm, pr, [], [], U);
  assert.deepEqual(Object.keys(p0), ['smoothed', 'baseline', 'snip', 'subtracted', 'peaks', 'lines', 'ka1', 'ka1Proc']);
  // (v649: no lines given, none known: no Kα₂ taken off)
  assert.deepEqual([p0.lines, p0.ka1, p0.ka1Proc, p0.peaks.some(pk=> 'k1' in pk)], [{ on: false, why: 'none' }, null, null, false]);
  assert.ok(p0.smoothed === sm.smoothed && p0.baseline === sm.snip && p0.snip === sm.snip && p0.subtracted === sm.detSub);
  assert.deepEqual(p0.peaks.map(pk=> [pk.pos, pk.detPos, pk.removed, !!pk.manual]), [[30, 30, false, false], [40, 40, false, false]]);
  for (const pk of p0.peaks){
    assert.equal(pk.fwhm, pk.fwhmClassic);
    assert.equal(pk.fwhmClassic, M.computeFWHM(x, sm.detSub, pk.idx));
    assert.equal(pk.fwhmSig, M.fwhmSigma(x, sm.detSub, pk.idx, y, 0.1, undefined));
  }
  const p1 = M.processingOf(f, sm, pr, [35, NaN, 'x', 40.02], [40.05], U);
  assert.deepEqual(p1.peaks.map(pk=> [pk.pos, pk.removed, !!pk.manual]), [[30, false, false], [35, false, true], [40, true, false], [40.02, false, true]]);
  const man = p1.peaks[1], gone = p1.peaks[2];
  assert.deepEqual([man.idx, man.height, man.detPos], [750, sm.detSub[750], 35]);
  assert.ok(Number.isNaN(gone.fwhm) && Number.isNaN(gone.fwhmClassic) && !('fwhmSig' in gone), 'a peak removed has no width');
  // Out of the tolerance (0.1°): kept.
  assert.equal(M.processingOf(f, sm, pr, [], [40.11], U).peaks[1].removed, false);
});

test('the Caglioti fit, the instrumental width from it or between the peaks, Scherrer\'s size', ()=>{
  const uvw = [0.012, -0.004, 0.003], th = tt => tt/2*Math.PI/180;
  const pts = [20, 30, 40, 50, 60, 70, 80].map(tt=> ({ x: tt, th: th(tt), b: Math.sqrt(M.cagAt(uvw, th(tt))), s: 0.002 }));
  const f = M.fitCaglioti(pts);
  f.uvw.forEach((v, i)=> near(v, uvw[i], 1e-9, 'uvw ' + i));
  assert.deepEqual([f.n, f.dof, f.weighted, Number.isNaN(f.s)], [7, 4, true, true]);
  near(f.r2, 1, 1e-9, 'R²'); near(f.chi2r, 0, 1e-9, 'χ²red'); near(f.rms, 0, 1e-9, 'rms');
  // Off the curve by ±σ, alternately: χ²red about the scatter, the errors scaled by it.
  const noisy = pts.map((p, i)=> ({ ...p, b: p.b + (i % 2 ? 0.002 : -0.002) })), fn = M.fitCaglioti(noisy);
  assert.ok(fn.chi2r > 0.3 && fn.chi2r < 3 && fn.se.every(v=> v > 0), JSON.stringify(fn));
  // Unweighted (no σ): its errors from the residuals; a peak with no σ is given the largest.
  const un = M.fitCaglioti(noisy.map(({ s, ...p })=> p));
  assert.deepEqual([un.weighted, Number.isNaN(un.chi2r), un.s > 0], [false, true, true]);
  const one = M.fitCaglioti(noisy.map((p, i)=> i === 3 ? { ...p, s: NaN } : p));
  assert.ok(one.weighted && one.uvw.every(Number.isFinite));
  // Too few: none at 2 peaks; exact at 3, no error.
  assert.equal(M.fitCaglioti(pts.slice(0, 2)), null);
  const three = M.fitCaglioti(pts.slice(0, 3));
  assert.deepEqual([three.dof, three.se.every(Number.isNaN), Number.isNaN(three.chi2r)], [0, true, true]);
  // The standard's model from its peaks: those kept with a width, in 2θ order.
  const peaks = [{ pos: 50, fwhm: 0.2, fwhmSig: 0.01 }, { pos: 30, fwhm: 0.1, fwhmSig: 0.02 }, { pos: 40, fwhm: NaN }, { pos: 45, fwhm: 0.3, removed: true }];
  const m2 = M.instrModelOf(peaks);
  assert.deepEqual(m2, { pts: [{ x: 30, th: th(30), b: 0.1, s: 0.02 }, { x: 50, th: th(50), b: 0.2, s: 0.01 }], fit: null });
  // Its width: from the fit; with fewer than 3 peaks, between them, held at the end ones; none.
  near(M.instrBetaOf({ pts, fit: f }, 35), Math.sqrt(M.cagAt(f.uvw, th(35))), 1e-15, 'from the fit');
  assert.deepEqual([20, 30, 40, 50, 60].map(tt=> M.instrBetaOf(m2, tt)), [0.1, 0.1, 0.15000000000000002, 0.2, 0.2]);
  assert.deepEqual([M.instrBetaOf(null, 40), M.instrBetaOf({ pts: [], fit: null }, 40)], [0, 0]);
  assert.equal(M.instrBetaOf({ pts: [{ x: 30, b: 0.1 }, { x: 30, b: 0.3 }, { x: 50, b: 0.2 }], fit: null }, 30), 0.1, 'two peaks at one angle span nothing');
  assert.deepEqual([M.stdSpanOf(m2), M.stdSpanOf(null)], [[29.9, 50.2, 30, 50], null]);
  // Scherrer: D = Kλ/(β cosθ), in nm; the instrument off in quadrature; narrower than it, flagged.
  const D = 0.9*1.540598/(0.2*Math.PI/180*Math.cos(th(30)))/10;
  assert.equal(M.scherrerD(0.2, 30, 0.9, 1.540598), D);
  assert.ok([0, -1, NaN, Infinity].every(b=> Number.isNaN(M.scherrerD(b, 30, 0.9, 1.540598))));
  assert.equal(M.sizeCorr(0.2, 30, 0.9, 1.540598, m2), M.scherrerD(Math.sqrt(0.2**2 - 0.1**2), 30, 0.9, 1.540598));
  assert.equal(M.sizeCorr(0.2, 30, 0.9, 1.540598, null), D, 'no standard: none taken off');
  assert.ok(Number.isNaN(M.sizeCorr(0.1, 30, 0.9, 1.540598, m2)), 'as narrow as the instrument: no size');
  assert.deepEqual([M.belowInstr(0.1, 30, m2), M.belowInstr(0.11, 30, m2), M.belowInstr(0.05, 30, null), M.belowInstr(NaN, 30, m2)], [true, false, false, false]);
});

test('the sizes summarised: a sample\'s, by reflection; the chart\'s series', ()=>{
  const s = M.sizeSummary([10, 12, 14, 30], 'dbl', U);
  assert.deepEqual(s, { dblN: 4, dblMean: 16.5, dblStd: U.stdArr([10, 12, 14, 30]), dblBox: U.boxStats([10, 12, 14, 30]), dblVals: [10, 12, 14, 30] });
  near(s.dblStd, Math.sqrt(((6.5**2) + (4.5**2) + (2.5**2) + (13.5**2))/3), 1e-12, 'the std over n − 1');
  assert.deepEqual(M.sizeSummary([], 'ka1', U), { ka1N: 0, ka1Mean: NaN, ka1Std: NaN, ka1Box: null, ka1Vals: [] });
  // A sample's: its kept peaks' sizes, corrected where a standard is in use and only then (v649:
  // to v648 raw and corrected side by side); those narrower than the instrument (no size), and
  // those beyond the standard's peaks by more than their width, counted.
  const m = M.instrModelOf([{ pos: 30, fwhm: 0.1, fwhmSig: 0.01 }, { pos: 50, fwhm: 0.15, fwhmSig: 0.01 }]);
  const pk = (detPos, w, o)=> ({ pos: detPos, detPos, fwhmClassic: w, ...o });
  const pr = { peaks: [pk(32, 0.3), pk(40, 0.12), pk(60, 0.4), pk(45, 0.3, { removed: true }), pk(47, NaN)] };
  const fp = { K: 0.9, lambda: 1.540598 };
  const st = M.sampleSizes(pr, fp, m, false, U);
  assert.deepEqual(st.dblVals, [32, 40, 60].map((tt, i)=> M.sizeCorr([0.3, 0.12, 0.4][i], tt, 0.9, 1.540598, m)).filter(Number.isFinite), 'the one narrower than the instrument has none');
  assert.deepEqual([st.dblBelow, st.dblOutside, st.dblSpan], [1, 1, [29.9, 50.15, 30, 50]]);
  assert.deepEqual([M.sizeOf(0.3, 32, 0.9, 1.540598, m), M.sizeOf(0.3, 32, 0.9, 1.540598, null)], [M.sizeCorr(0.3, 32, 0.9, 1.540598, m), M.scherrerD(0.3, 32, 0.9, 1.540598)]);
  const none = M.sampleSizes(pr, fp, null, false, U);
  assert.deepEqual(none.dblVals, [32, 40, 60].map((tt, i)=> M.scherrerD([0.3, 0.12, 0.4][i], tt, 0.9, 1.540598)));
  assert.deepEqual([none.dblN, none.dblBelow, none.dblOutside, none.dblSpan], [3, 0, 0, null]);
  assert.equal(M.sampleSizes(undefined, fp, null, false, U).dblN, 0, 'no processing: nothing');
  assert.deepEqual(Object.keys(M.sampleSizes(pr, fp, null, false, U, null, 'ka1')), ['ka1N', 'ka1Mean', 'ka1Std', 'ka1Box', 'ka1Vals', 'ka1Below', 'ka1Outside', 'ka1Span'], 'the Kα₁\'s under its own keys');
  // With a CIF (v575): its assigned peaks alone, the unassigned one (40°) left out.
  const asg = (sp, p, labels)=> ({ sp, rows: p.peaks.filter(q=> !q.removed).map((q, i)=> ({ pk: q, refl: labels[i] ? [{ tt: q.detPos, hkl: [1, 0, 0] }] : [], label: labels[i] || '' })) });
  const sa = M.sampleSizes(pr, fp, null, false, U, asg('X', pr, ['(100)', '', '(200)', '(111)']));
  assert.deepEqual(sa.dblVals, [none.dblVals[0], none.dblVals[2]]);
  assert.deepEqual([M.sampleSizes(pr, fp, m, false, U, asg('X', pr, ['(100)', '', '(200)', '(111)'])).dblBelow, sa.dblOutside], [0, 0], 'the one narrower than the instrument was the unassigned one');
  // By sample and by peak (v575; to v574 the samples' peaks matched by position): the samples
  // with a CIF, each its species; by peak, each species' reflections in the species' order
  // then in 2θ, over the samples that have them, a sample's two peaks there their mean.
  const procs = [{ peaks: [pk(30, 0.2), pk(40, 0.2), pk(50, 0.3)] }, { peaks: [pk(30.15, 0.2), pk(50.2, 0.3)] }, { peaks: [pk(30.05, 0.2), pk(49.9, 0.3), pk(49.95, 0.32)] }, { peaks: [pk(35, 0.3)] }];
  const A = [asg('Y', procs[0], ['(110)', '', '(200)']), null, asg('X', procs[2], ['(111)', '(220)', '(220)']), asg('Y', procs[3], ['(111)'])];
  const fs4 = ['a', 'b', 'c', 'd'].map(l=> ({ name: l + '.xrdml', label: l })), F4 = [fp, fp, fp, fp];
  assert.deepEqual(M.speciesOf(A), ['Y', 'X']);
  const bs = sizeRowsOf('sample', fs4, A, procs, F4, null);
  assert.deepEqual(bs.map(r=> [r.label, r.sp, r.species, r.dblN, 'ka1N' in r]), [['a', 0, 'Y', 2, false], ['c', 1, 'X', 3, false], ['d', 0, 'Y', 1, false]], 'b, with no CIF, left out; no Kα₁ where none is read');
  const D = (b, tt)=> M.scherrerD(b, tt, 0.9, 1.540598), bp = sizeRowsOf('peak', fs4, A, procs, F4, null);
  // (v576) Each its hkl alone under the chart, two species or one: its species its series',
  // its name the whole (to v575 "Y (110)" with two species, cut in the middle where long).
  assert.deepEqual(bp.map(r=> [r.name, r.label, r.sp, r.hkl, r.ps.map(q=> q.k), r.dblN, r.ka1N]), [['Y (110)', '(110)', 0, '(110)', [0], 1, 0], ['Y (111)', '(111)', 0, '(111)', [3], 1, 0],
    ['Y (200)', '(200)', 0, '(200)', [0], 1, 0], ['X (111)', '(111)', 1, '(111)', [2], 1, 0], ['X (220)', '(220)', 1, '(220)', [2], 1, 0]]);
  assert.deepEqual(bp[4].ps[0], { k: 2, dbl: (D(0.3, 49.9) + D(0.32, 49.95))/2, ka1: NaN }, 'two peaks of a sample on one reflection: their mean');
  assert.deepEqual(sizeRowsOf('peak', fs4, [A[0], null, null, A[3]], procs, F4, null).map(r=> r.label), ['(110)', '(111)', '(200)'], 'one species: the hkl alone, as ever');
  assert.deepEqual([sizeRowsOf('peak', fs4, [null, null, null, null], procs, F4, null), sizeRowsOf('sample', fs4, [null, null, null, null], procs, F4, null)], [[], []]);
  // (v649) The Kα₁'s beside: a sample's Kα₁ peaks (its processing's ka1Proc) at λ₁, assigned
  // apart (A1), their sizes under ka1, by sample and by peak; a reflection the Kα₁ alone names, a
  // row of its own, in 2θ order (1/d) among the doublet's.
  const k1 = { peaks: [pk(29.95, 0.15), pk(39.95, 0.15)] }, prK = { ...procs[0], lines: { on: true, l1: 1.540598, l2: 1.544426, r: 0.5 }, ka1Proc: k1 };
  const A1 = asg('Y', k1, ['(110)', '(111)']), P2 = sizeRowsOf('sample', fs4.slice(0, 1), [A[0]], [prK], [fp], null, [A1]);
  assert.deepEqual([P2[0].dblN, P2[0].ka1N, P2[0].ka1Vals], [2, 2, [D(0.15, 29.95), D(0.15, 39.95)]]);
  assert.deepEqual(sizeRowsOf('peak', fs4.slice(0, 1), [A[0]], [prK], [fp], null, [A1]).map(r=> [r.label, r.dblN, r.ka1N]), [['(110)', 1, 1], ['(111)', 0, 1], ['(200)', 1, 0]]);
  // The chart: a series a species, in its colour, and (v649) its Kα₁ sizes in a lighter one, each
  // then named without and with Rachinger (to v648 the corrected sizes, "corr."); each box's top
  // its whisker or an outlier above, of its own species' series.
  assert.equal(M.lighter('#3aa0ff'), '#93cbff');
  assert.deepEqual(M.sizeSeries([{ sp: 0, dblBox: {}, ka1Box: null }], ['X']).map(x=> [x.k, x.sp, x.name, x.color]), [['dbl', 0, 'X', '#e05f8a']]);
  const SER2 = M.sizeSeries([{ sp: 0, dblBox: {}, ka1Box: {} }, { sp: 1, dblBox: {}, ka1Box: null }, { sp: 2, dblBox: null, ka1Box: null }], ['X', 'Y', 'Z']);
  assert.deepEqual(SER2.map(x=> [x.k, x.sp, x.name, x.color]), [['dbl', 0, 'X, without Rachinger', '#e05f8a'], ['ka1', 0, 'X, with Rachinger (Kα₁)', '#eea7bf'], ['dbl', 1, 'Y', '#2bb5a8']], 'Z, with no box, none');
  // (v631: the card's colour of each species, colorOf)
  assert.deepEqual(M.sizeSeries([{ sp: 0, dblBox: {}, ka1Box: {} }, { sp: 1, dblBox: {}, ka1Box: null }], ['X', 'Y'], n => ({ X: '#111111', Y: '#222222' })[n]).map(x=> x.color), ['#111111', '#7c7c7c', '#222222']);
  assert.deepEqual(M.seriesOf(SER2, { sp: 0 }).map(x=> x.k), ['dbl', 'ka1']);
  assert.deepEqual([M.boxTop({ hi: 10, out: [] }), M.boxTop({ hi: 10, out: [2, 40] })], [10, 40]);
  const tr = [{ sp: 0, dblBox: { hi: 10, out: [] }, ka1Box: { hi: 20, out: [25] } }, { sp: 0, dblBox: null, ka1Box: { hi: 0, out: [] } }];
  assert.deepEqual(M.sizeTops(tr, M.sizeSeries(tr, ['X'])), [10, 25]);
  // The largest of the maxima (maxArr's: −∞ for a pattern with none), 1 with none above zero.
  assert.deepEqual([M.topOf([3, 7, -Infinity]), M.topOf([]), M.topOf([-2, 0])], [7, 1, 1]);
});

test('the settings: a sample\'s own, a malformed state, the state saved and read back', ()=>{
  const SH = { smoothPts: 20, snipPts: 400, pkHeight: 5, pkProm: 3, pkDist: 0.3, K: 0.9, lambda: 1.540598, win: { on: false, lo: null, hi: null } };
  const PM = { N: 'shared', blWin: 'shared', pkHeight: 'per', pkProm: 'per', pkDist: 'per', K: 'shared', lambda: 'shared', win: 'shared' };
  assert.deepEqual([M.sharedDef(false), M.modeDef(false)], [SH, PM]);
  // (the standard's: no K, no λ, v610)
  const { K: _K, lambda: _l, ...SHS } = SH, noSize = k => k !== 'K' && k !== 'lambda';
  assert.deepEqual([M.sharedDef(true), M.modeDef(true)], [{ ...SHS, smoothPts: 0 }, Object.fromEntries(Object.keys(PM).filter(noSize).map(k=> [k, 'shared']))]);
  assert.deepEqual([M.modeOf('smoothPts'), M.modeOf('snipPts'), M.modeOf('K')], ['N', 'blWin', 'K']);
  assert.deepEqual([...M.WIDTHS], ['smoothPts', 'snipPts']);
  // A file's: the shared value under all, its own (else the shared) under one; (v649) no baseline's
  // box (v463–v648), a value of it not read.
  assert.deepEqual(M.fileParams({ smoothPts: 8, pkHeight: 9, blOn: false }, PM, SH), { ...SH, pkHeight: 9 });
  assert.deepEqual(M.fileParams({ smoothPts: 8, pkHeight: 9, blOn: false }, { ...PM, N: 'per', blWin: 'per' }, SH), { ...SH, smoothPts: 8, pkHeight: 9 });
  assert.deepEqual(M.fileParams({}, { ...PM, N: 'per' }, SH), SH);
  // A sample's entry: a value below its least none (a width) or that least, one that is no number none.
  assert.deepEqual(M.entryOf({ smoothPts: 8, snipPts: 120, pkHeight: 7, K: -3, pkDist: 'a' }), { smoothPts: 8, snipPts: 120, pkHeight: 7, K: 1e-6 });
  assert.deepEqual(M.entryOf({ smoothPts: -1, snipPts: 0.5, blOn: false }), {});
  assert.deepEqual([M.objOf(null), M.objOf([1]), M.objOf(5)], [{}, {}, {}]);
  // Saved and read back.
  const c = { perParams: [{ ...SH, pkHeight: 7 }, { ...SH, snipPts: 300 }], manualPeaks: [[33.3], []], removedPeaks: [[], [40, 41]], cifs: [{ file: 'a.cif', cif: 'data_a' }, null],
    list: [{ file: 'b.cif', cif: 'data_b' }], shared: { ...SH, K: 0.95 }, paramMode: { ...PM, blWin: 'per' }, sizeBy: 'peak', norm: 'local' };
  const s = M.stateOf(c);
  assert.deepEqual(s, { perParams: c.perParams, manualPeaks: c.manualPeaks, removedPeaks: c.removedPeaks, cif: [{ file: 'a.cif', ref: 0 }, null], cifList: [{ file: 'b.cif', ref: 1 }, { file: 'a.cif', ref: 0 }],
    cifTexts: ['data_a', 'data_b'], shared: c.shared, paramMode: c.paramMode, sizeBy: 'peak', norm: 'local' });
  assert.ok(s.perParams[0] !== c.perParams[0] && s.manualPeaks[0] !== c.manualPeaks[0] && s.shared !== c.shared, 'copies');
  assert.deepEqual(['cif', 'cifList', 'cifTexts'].map(k=> k in M.stateOf({ ...c, std: true })), [false, false, false], 'the standard: no CIF');
  const back = M.readState(JSON.parse(JSON.stringify(s)), false, 2);
  assert.deepEqual(back, { shared: c.shared, paramMode: c.paramMode, perParams: c.perParams, manualPeaks: c.manualPeaks, removedPeaks: c.removedPeaks, cifs: c.cifs, list: [...c.list, c.cifs[0]], sizeBy: 'peak' });
  // A malformed state: every value of another type, the defaults; lists cut or filled to the files.
  const bad = { shared: { smoothPts: 'x', snipPts: -1, pkHeight: null, K: -3, lambda: 'Mo', blOn: 0 }, paramMode: { N: 'per', blWin: 7, pkHeight: 'shared' },
    perParams: [{ smoothPts: 3, pkDist: 'a' }, 5, null], manualPeaks: [[30, 'x', null], 'q'], removedPeaks: { a: 1 }, sizeBy: 'peak', norm: 'weird' };
  assert.deepEqual(M.readState(bad, false, 2), { shared: { ...SH, K: 1e-6 }, paramMode: { ...PM, N: 'per', pkHeight: 'shared' },
    perParams: [{ smoothPts: 3 }, {}], manualPeaks: [[30], []], removedPeaks: [[], []], cifs: [null, null], list: [], sizeBy: 'peak' });
  // (a sample it holds no entry for, a new one's: the shared values, v587)
  for (const v of [null, 5, 'x', []]) assert.deepEqual(M.readState(v, false, 1),
    { shared: SH, paramMode: PM, perParams: [SH], manualPeaks: [[]], removedPeaks: [[]], cifs: [null], list: [], sizeBy: 'sample' });
  // The standard's: its own defaults, everything shared whatever the state says; no CIF.
  const std = M.readState({ paramMode: { N: 'per', pkHeight: 'per' }, perParams: [{}, {}], cif: [{ file: 'a', cif: 'b' }], cifList: [{ file: 'a', cif: 'b' }] }, true, 2);
  assert.deepEqual([std.shared.smoothPts, Object.values(std.paramMode).every(v=> v === 'shared'), std.cifs, std.list], [0, true, [null, null], []]);
});

/* v610 (the user's request): the standard sizes nothing. standard.csv holds no size column (to
   v609 Peak_Size_nm, the Scherrer size of the standard's widths at K 0.9 and Cu Kα1 whatever its
   tube: the instrument's width read as a size), its widths' σ last; its settings no K, no λ (a
   state's of the standard, as v609 saved them, not read); the samples' as they were. */
test('the standard sizes nothing: standard.csv with no size column, its settings no K, no λ (v610)', ()=>{
  const sf = pattern(11, 's11'), pr = M.fileParams({}, M.modeDef(true), M.sharedDef(true)), proc = M.processingOf(sf, M.smoothingOf(sf.x, sf.y, pr), pr, [], [], U);
  const head = M.csvTables('', { files: [sf], procs: [proc], fps: [pr], m: null, norm: 'global', std: true }, U)[0].text.split('\n')[0].split(';');
  assert.deepEqual(head.slice(5), ['Peak_2Theta_s11', 'Peak_RelIntensity_s11', 'Peak_FWHM_deg_s11', 'Peak_FWHM_sigma_deg_s11']);
  assert.ok(!head.some(h=> /Size/.test(h)), 'no size');
  assert.ok(!('K' in pr) && !('lambda' in pr), 'its settings none');
  const st = M.readState({ shared: { K: 1.1, lambda: 0.709317, pkHeight: 4 }, perParams: [{ K: 1.2, lambda: 2.28976, pkProm: 2 }] }, true, 1);
  assert.deepEqual([st.shared, st.paramMode, st.perParams], [{ ...M.sharedDef(true), pkHeight: 4 }, M.modeDef(true), [{ pkProm: 2 }]], 'a state\'s of v609: its K and λ not read');
  // the samples': their size, their K and λ, as they were
  const s0 = pattern(0, 's00'), ps = M.fileParams({}, M.modeDef(false), M.sharedDef(false)), p0 = M.processingOf(s0, M.smoothingOf(s0.x, s0.y, ps), ps, [], [], U);
  assert.deepEqual([ps.K, ps.lambda], [0.9, 1.540598]);
  const pk = tables('', { files: [s0], procs: [p0], fps: [ps], asg: [null], m: null, norm: 'global', std: false }).find(e=> e.name === 'peaks.csv').text.split('\n')[0].split(';');
  assert.ok(pk.includes('Peak_Size_nm_s00'));
});

/* v586: an old project's Scherrer settings as this version reads them. Made here as older
   versions saved them: the widths in points (N, blWin, to v510), the note of patterns at
   different steps and the points held for the files left out (v511-v585), and no samples'
   CIFs, its peaks matched across its samples (to v574). Its old fields ignored: the default
   widths where it has no other, no note, no CIF; its other settings and its peaks by hand
   kept; the state saved holds none of them; a CIF chosen, the sample's. (v649) Its baseline's
   box unticked (v463–v648, here shared and a sample's own): not read, the baseline taken off, the
   pattern processed as a new project's. */
test('an old project: widths in points, the steps\' note, no CIFs: the default widths, no note, no CIF (v586)', ()=>{
  const SH = M.sharedDef(false), PM = M.modeDef(false);
  const old = { shared: { N: 10, blWin: 150, pkHeight: 4, pkProm: 3, pkDist: 0.3, K: 0.9, lambda: 1.540598, blOn: false }, paramMode: { ...PM, N: 'per', blWin: 'per' },
    perParams: [{ N: 4, blWin: 100, pkHeight: 7 }, { N: 10, blWin: 150 }, { N: 3 }], manualPeaks: [[30], [], [31]], removedPeaks: [[], [40], []], sizeBy: 'peak', norm: 'global',
    stepNote: ['N', 'blWin'], heldPts: { N: 9, blWin: 120, blOn: false }, oldGroups: true };
  let t;
  assert.doesNotThrow(()=>{ t = M.readState(old, false, 3); });
  assert.deepEqual(t, { shared: { ...SH, pkHeight: 4 }, paramMode: { ...PM, N: 'per', blWin: 'per' },
    perParams: [{ pkHeight: 7 }, {}, {}], manualPeaks: [[30], [], [31]], removedPeaks: [[], [40], []], cifs: [null, null, null], list: [], sizeBy: 'peak' });
  // Taken: each sample's widths the shared defaults; saved, nothing of the old fields.
  const S = { std: false, shared: {}, paramMode: {}, panel: { sel: 1, hov: 2 } };
  M.takeState(S, t, 'global');
  assert.deepEqual(M.fileParams(S.perParams[0], S.paramMode, S.shared), { ...SH, pkHeight: 7 });
  const s = M.stateOf(S);
  assert.deepEqual(Object.keys(s), ['perParams', 'manualPeaks', 'removedPeaks', 'cif', 'shared', 'paramMode', 'sizeBy', 'norm']);
  assert.deepEqual(s.cif, [null, null, null]);
  // A file left out with its entry in points, taken back in: its numbers, the widths none (the shared ones).
  const [params] = M.slotsOf(S, 'A1');
  assert.deepEqual(params.make({ N: 5, blWin: 80, pkProm: 2, blOn: false }, { x: [10, 10.02] }), { pkProm: 2 });
  // (v649) Its pattern processed with its baseline taken off, as a project of now with its settings.
  const f = pattern(0, 's00'), fpOld = M.fileParams(S.perParams[0], S.paramMode, S.shared), fpNew = { ...SH, pkHeight: 7 };
  assert.deepEqual(fpOld, fpNew);
  const sm = M.smoothingOf(f.x, f.y, fpOld);
  assert.ok(sm.snip.some(v=> v > 100) && sm.detSub.every((v, i)=> v === Math.max(0, sm.smoothed[i] - sm.snip[i])), 'the baseline taken off');
  assert.deepEqual(M.procKeys(f, fpOld, [], [], String, M.linesOf(null, 1.540598)), M.procKeys(f, fpNew, [], [], String, M.linesOf(null, 1.540598)), 'the same keys: the same processing');
  // A CIF chosen: the sample's, nothing else said.
  const q = { file: 'SrTiO3.cif', cif: 'data_x' };
  M.setCif(S, 1, { ...q, key: 'k', name: 'n', text: 't' });
  assert.deepEqual([S.cifs, Object.keys(M.stateOf(S)).includes('oldGroups')], [[null, q, null], false]);
});

/* v575: a sample's CIF read back as a file's name and text (anything else none); kept while
   its card is a Rietveld one (xrd-model.js keptState, keptSlots), files left out alike. */
/* v587: a sample's own settings as it comes into a card, made one way whatever the way in
   (newEntry): a card made or switched to with its files there (readState, of a state holding no
   entry for them) and a card there before its files (addEntry, as they are dropped) hold the
   same state, the shared values; so do the standard's file replaced and a file taken back in
   with none (a Scherrer card's settings a Rietveld card keeps: xrdmodel). To v586 the first had
   {blOn: true}, the second the shared values: the same results, another state. (v649: no box.) */
test('a sample\'s own settings as it comes into a card: the shared values, the same state whether the card was there before its files or made with them (v587)', ()=>{
  const sh = { ...M.FIELD_DEF, K: 0.95 };
  const made = M.readState({ shared: sh }, false, 2).perParams;
  const S = { std: false, shared: sh, perParams: [], manualPeaks: [], removedPeaks: [], cifs: [], panel: {} };
  M.addEntry(S); M.addEntry(S);
  assert.deepEqual([made, S.perParams], [[sh, sh], [sh, sh]], 'made with its files there, and there before them');
  assert.ok(made[0] !== made[1] && made[0] !== sh, 'each its own');
  M.freshEntries(S, [{}]);
  assert.deepEqual([S.perParams, M.slotsOf(S, 'A1')[0].make(undefined), M.newEntry(sh)], [[sh], sh, sh]);
  // (an entry the state holds read as before: its numbers; v649, its box not read)
  assert.deepEqual(M.readState({ shared: { ...sh, blOn: false }, perParams: [{ K: 1.1, blOn: false }] }, false, 2).perParams, [{ K: 1.1 }, sh]);
});

test('the CIFs read back; kept while the card is a Rietveld one', ()=>{
  const q = { file: 'SrTiO3.cif', cif: 'data_x' }, v = { perParams: [{}, {}, {}], manualPeaks: [[], [], []], removedPeaks: [[], [], []], shared: {}, paramMode: {}, sizeBy: 'peak', norm: 'global' };
  assert.deepEqual(M.readState({ cif: [q, { file: 1, cif: 'x' }, 'q', { ...q, extra: 1 }] }, false, 3).cifs, [q, null, null], 'cut to the files, a malformed one none, the rest dropped');
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  assert.deepEqual(XM.keptState({ isObj }, 'scherrer', { ...v, cif: [q, null, q] }, new Set([1])).cif, [q, q]);
  const ks = XM.keptSlots('A1', { ...v, cif: [q] });
  assert.deepEqual([ks.map(x=> x.key).pop(), ks[3].make(undefined), ks[3].out(q)], ['A1:cif', null, q], 'its text in it: held as it is');
  // (v606) Every file removed while the card is a Rietveld one: the entries gone, the card's list
  // kept with the samples' CIFs, its pool their texts alone; none, neither.
  const kc = { ...v, cif: [{ file: 'a.cif', ref: 0 }, null, { file: 'c.cif', ref: 2 }], cifList: [{ file: 'b.cif', ref: 1 }, { file: 'a.cif', ref: 0 }], cifTexts: ['data_a', 'data_b', 'data_c', 'data_x'] };
  XM.keptClear(kc);
  assert.deepEqual([kc.perParams, kc.manualPeaks, kc.cif, kc.cifList, kc.cifTexts], [[], [], [], [{ file: 'b.cif', ref: 0 }, { file: 'a.cif', ref: 1 }, { file: 'c.cif', ref: 2 }], ['data_b', 'data_a', 'data_c']]);
  const bare = { ...v, cif: [null] };
  XM.keptClear(bare);
  assert.deepEqual([bare.cif, 'cifList' in bare, 'cifTexts' in bare], [[], false, false]);
});

/* v575: a sample's CIF, read as the Rietveld card reads its phases. Its phase's reflections
   (xrd-rv-model.js phaseReflections, as the Rietveld card's ticks): a primitive cubic cell, a
   face-centred one (its file's cell finer: refined in the primitive one, named by the
   conventional indices, the absent ones out) and a tetragonal one, each at Bragg's angle; a
   peak assigned to those within 1.5 times its FWHM of its 2θ (v613; to v612 half), 0.1° at least: the nearest alone,
   several together, none (unassigned), the tolerance's ends; the pool of CIFs a selector
   offers. */
// (v603: a cell of six too, [a, b, c, α, β, γ]; [a, c] a tetragonal one)
const cifOf = (name, cell, atoms)=>{ const [a, b, c, al, be, ga] = cell.length === 2 ? [cell[0], cell[0], cell[1], 90, 90, 90] : cell;
  return `data_${name}\n_cell_length_a ${a}\n_cell_length_b ${b}\n_cell_length_c ${c}\n_cell_angle_alpha ${al}\n_cell_angle_beta ${be}\n_cell_angle_gamma ${ga}\n`
  + `_chemical_formula_sum '${atoms[0][0]}${atoms.length}'\nloop_\n_symmetry_equiv_pos_as_xyz\n'x, y, z'\nloop_\n_atom_site_label\n_atom_site_type_symbol\n_atom_site_fract_x\n_atom_site_fract_y\n_atom_site_fract_z\n`
  + atoms.map(([el, x, y, z], i)=> `${el}${i + 1} ${el} ${x} ${y} ${z}`).join('\n') + '\n'; };
test('a sample\'s CIF: read, its phase\'s reflections (cubic, face-centred, tetragonal), its peaks assigned, the pool (v575)', async ()=>{
  // Read as the Rietveld card reads its phases (xrd-rv-model.js readCifs): each its text in
  // its encoding (UTF-16 too) and its phase; one that is no CIF, its name and why.
  const rd = await readCifs([new File([STO.cif], 'SrTiO3.cif'), new File(['nothing'], 'b.cif'), new File([Buffer.from('\ufeff' + TETRA_CIF, 'utf16le')], 't.CIF')]);
  assert.deepEqual([rd.got.map(c=> [c.file, c.text === (c.file === 't.CIF' ? TETRA_CIF : STO.cif), c.prep.name]), rd.errs], [[['SrTiO3.cif', true, 'SrTiO3'], ['t.CIF', true, 'BaTiO3']], [['b.cif', 'Not a CIF: no data_ block found.']]]);
  const lam = 1.540598, bragg = d => 2*Math.asin(lam/(2*d))*180/Math.PI;
  const refl = (text, x0, x1)=> phaseReflections(prepOf(text, 'x.cif'), lam, x0, x1);
  // Simple cubic, a = 4 Å (Pm-3m from the atom): each family once, in 2θ order, d = a/√(h²+k²+l²).
  const pc = refl(cifOf('Po', [4, 4], [['Po', 0, 0, 0]]), 10, 60);
  assert.deepEqual(pc.map(r=> r.hkl.join('')), ['100', '110', '111', '200', '210', '211']);
  pc.forEach(r=> near(r.tt, bragg(4/Math.hypot(...r.hkl)), 1e-9, r.hkl.join('')));
  // Face-centred cubic (copper-like, a = 3.615 Å, 4 atoms): (111), (200), (220), (311), (222),
  // its odd-even ones absent; at 2θ 43.3°, 50.4°, 74.1°, 89.9°, 95.1°.
  const fcc = refl(cifOf('Cu', [3.615, 3.615], [['Cu', 0, 0, 0], ['Cu', 0.5, 0.5, 0], ['Cu', 0.5, 0, 0.5], ['Cu', 0, 0.5, 0.5]]), 20, 100);
  assert.deepEqual(fcc.map(r=> r.hkl.join('')), ['111', '200', '220', '311', '222']);
  fcc.forEach(r=> near(r.tt, bragg(3.615/Math.hypot(...r.hkl)), 1e-6, r.hkl.join('')));
  // Tetragonal, a = 4, c = 5 Å (P4/mmm): (001) and (100) apart, 1/d² = (h² + k²)/a² + l²/c².
  const tet = refl(cifOf('Te', [4, 5], [['Te', 0, 0, 0]]), 10, 40);
  assert.deepEqual(tet.map(r=> r.hkl.join('')), ['001', '100', '101', '110', '002', '111']);
  tet.forEach(r=> near(r.tt, bragg(1/Math.sqrt((r.hkl[0]**2 + r.hkl[1]**2)/16 + r.hkl[2]**2/25)), 1e-9, r.hkl.join('')));
  assert.deepEqual(refl(cifOf('Te', [4, 5], [['Te', 0, 0, 0]]), 20, 30).map(r=> r.hkl.join('')), ['100', '101'], 'the range, its ends');
  // The tolerance: 1.5 times the FWHM (v613; to v612 half of it), 0.1° at least; a peak with none, 0.1°.
  assert.deepEqual([M.assignTol(0.25), M.assignTol(0.5), M.assignTol(0.0625), M.assignTol(NaN), M.assignTol(0)], [0.375, 0.75, 0.1, 0.1, 0.1]);
  const R = [{ tt: 30, hkl: [1, 1, 0] }, { tt: 30.12, hkl: [1, 0, 1] }, { tt: 40, hkl: [1, 1, 1] }, { tt: 50, hkl: [2, -1, 0] }];
  const at = (pos, w)=> M.peakRefl({ detPos: pos, fwhmClassic: w }, R).map(r=> r.hkl.join(''));
  assert.deepEqual(at(29.99, 0.06), ['110'], 'the nearest within 0.1° (the floor, 1.5 × 0.06° under it), the other 0.13° off');
  assert.deepEqual(at(30.06, 0.1), ['110', '101'], 'both within 0.15°: both, in 2θ order');
  assert.deepEqual(at(35, 0.3), [], 'none: unassigned');
  assert.deepEqual([at(40.375, 0.25), at(40.3750001, 0.25), at(39.625, 0.25), at(39.6249999, 0.25), at(40.1, NaN)], [['111'], [], ['111'], [], ['111']], 'the tolerance\'s ends: within, just beyond');
  assert.deepEqual([M.reflLabel([R[0], R[1]]), M.reflLabel([R[3]]), M.reflLabel([])], ['(110)/(101)', '(2-10)', '']);
  // A sample's assignment: its phase, species and peaks; none with no CIF, one that does not
  // read as one, or no processing.
  const f = { x: [20, 40], y: [0, 0] }, pr = { peaks: [{ detPos: 22.21, fwhmClassic: 0.2 }, { detPos: 25, fwhmClassic: 0.2 }, { detPos: 31.6, fwhmClassic: 0.2, removed: true }] };
  const A = M.sampleAssign(f, pr, lam, { file: 'po.cif', cif: cifOf('Po', [4, 4], [['Po', 0, 0, 0]]) });
  assert.deepEqual([A.sp, A.refl.map(r=> r.hkl.join('')), A.rows.map(r=> [r.pk.detPos, r.label])], ['Po', ['100', '110', '111'], [[22.21, '(100)'], [25, '']]]);
  assert.deepEqual([M.sampleAssign(f, pr, lam, null), M.sampleAssign(f, pr, lam, { file: 'b.cif', cif: 'no CIF' }), M.sampleAssign(f, null, lam, STO)], [null, null, null]);
  assert.deepEqual([M.phaseOfCif(null), M.phaseOfCif({ file: 'b.cif', cif: 'data_x' }), M.phaseOfCif(STO).name], [null, null, 'SrTiO3']);
  // The pool: each CIF once (by its file's name and text), those that read, a name two share
  // with its file; a sample's own entry in it.
  const TET = { file: 'BaTiO3_tetra.cif', cif: TETRA_CIF }, STO2 = { file: 'other.cif', cif: STO.cif };
  const pool = M.cifPool([STO, TET, { ...STO }, { file: 'bad.cif', cif: 'x' }, null, 5, STO2]);
  assert.deepEqual(pool.map(p=> [p.file, p.name, p.text]), [['SrTiO3.cif', 'SrTiO3', 'SrTiO3 (SrTiO3.cif)'], ['BaTiO3_tetra.cif', 'BaTiO3', 'BaTiO3'], ['other.cif', 'SrTiO3', 'SrTiO3 (other.cif)']]);
  // (v606) The card's list: its own CIFs, then every sample's not among them, each once (by its
  // file's name and text); its rows those that read as a CIF, each by its place in it.
  assert.deepEqual(M.cifList([TET, { ...STO, extra: 1 }, null, 5], [STO2, { ...TET }, null, STO]), [TET, STO, STO2]);
  assert.deepEqual([M.sameCif(TET, { ...TET }), M.sameCif(STO, STO2), M.sameCif(null, null), M.sameCif(STO, null)], [true, false, false, false]);
  assert.deepEqual(M.cifPhases([{ file: 'bad.cif', cif: 'x' }, STO], [TET]).map(q=> [q.id, q.file, q.prep.name, q.cif === STO.cif]), [[1, 'SrTiO3.cif', 'SrTiO3', true], [2, 'BaTiO3_tetra.cif', 'BaTiO3', false]]);
});

// The fixture's patterns as xrd.js keeps them (read by xrd-instr.js; x running up already).
const pattern = (k, label)=>{ const sc = readXrdmlScanText(new Uint8Array(xrdml(k))); return { name: label + '.xrdml', label, x: sc.x, y: sc.y, ...(sc.varMul ? { varMul: sc.varMul } : {}) }; };
// The table's rows as cells, and its summary.
const cells = h => [...h.matchAll(/<tr class="([^"]*)"[^>]*>(.*?)<\/tr>/g)].map(r=> [...r[2].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(x=> x[1]));
// Markup as the page serialises it (an element closed by />, an attribute with no value).
const asPage = s => s.replace(/<line([^>]*)\/>/g, '<line$1></line>');

// crystallite_size.csv's columns of before v631, its species and its cell's shift (v633) left out;
// (v649) whether its sizes are corrected and the lines Rachinger takes off, too.
const NO_SHIFT = /^(Species|Instrument_corrected|Ka2_Rachinger|(Cell|Zero)_shift_(sd_)?(percent|deg)|Shift_(peaks|status))$/;
// A CSV's column by its head.
const colOf = (t, h)=> col(t, t.split('\n')[0].split(';').indexOf(h));
// A CSV's columns whose heads match re left out (its cells ';'-separated, none quoted here).
function dropCols(text, re){
  const rows = text.split('\n'), out = rows[0].split(';').map(h=> !re.test(h));
  return rows.map(r=> r ? r.split(';').filter((_, j)=> out[j]).join(';') : r).join('\n');
}
// v551's crystallite sizes by peak, the samples' peaks matched by position (its first column,
// their mean 2θ, the group the matching made: to v574).
const BY_PEAK_V551 = 'Reflection_2theta_deg;Crystallite_size_nm;Crystallite_size_std_nm;Crystallite_size_n;Crystallite_size_median_nm;Crystallite_size_Q1_nm;Crystallite_size_Q3_nm;Crystallite_size_nm_s00;Crystallite_size_nm_s01;Crystallite_size_nm_s02\n'
  + '22.783;29.46;0.01;3;29.47;29.46;29.47;29.45;29.47;29.47\n32.436;28.76;0.02;3;28.76;28.75;28.78;28.76;28.74;28.79\n40.004;27.97;0.03;3;27.96;27.95;27.98;27.94;27.96;28.00\n'
  + '46.528;27.20;0.05;3;27.20;27.18;27.22;27.24;27.20;27.15\n57.854;25.68;0.03;3;25.67;25.66;25.69;25.71;25.67;25.66\n67.898;24.34;0.03;3;24.34;24.33;24.35;24.31;24.36;24.34\n'
  + '77.256;23.20;0.08;3;23.20;23.16;23.24;23.20;23.27;23.12\n';
// And with the standard's correction (its digest v551's: below).
const BY_PEAK_V551_CORR = 'Reflection_2theta_deg;Crystallite_size_nm;Crystallite_size_std_nm;Crystallite_size_n;Crystallite_size_median_nm;Crystallite_size_Q1_nm;Crystallite_size_Q3_nm;Crystallite_size_corr_nm;Crystallite_size_corr_std_nm;Crystallite_size_corr_n;Crystallite_size_corr_median_nm;Crystallite_size_corr_Q1_nm;Crystallite_size_corr_Q3_nm;Crystallite_size_nm_s00;Crystallite_size_nm_s01;Crystallite_size_nm_s02\n'
  + '22.783;29.46;0.01;3;29.47;29.46;29.47;36.09;0.02;3;36.10;36.08;36.11;29.45;29.47;29.47\n32.436;28.76;0.02;3;28.76;28.75;28.78;38.68;0.06;3;38.68;38.65;38.71;28.76;28.74;28.79\n'
  + '40.004;27.97;0.03;3;27.96;27.95;27.98;40.70;0.11;3;40.67;40.63;40.74;27.94;27.96;28.00\n46.528;27.20;0.05;3;27.20;27.18;27.22;42.49;0.16;3;42.49;42.41;42.57;27.24;27.20;27.15\n'
  + '57.854;25.68;0.03;3;25.67;25.66;25.69;44.97;0.13;3;44.93;44.90;45.02;25.71;25.67;25.66\n67.898;24.34;0.03;3;24.34;24.33;24.35;46.50;0.21;3;46.53;46.40;46.61;24.31;24.36;24.34\n'
  + '77.256;23.20;0.08;3;23.20;23.16;23.24;47.44;0.66;3;47.42;47.10;47.76;23.20;23.27;23.12\n';
// The fixture's SrTiO₃ (Pm-3m, a = 3.905 Å), a sample's CIF as a state holds it.
const STO = { file: 'SrTiO3.cif', cif: fs.readFileSync(CIF, 'utf8') };
// (v649) The digests of what changed with the corrected sizes alone: peaks.csv with a standard
// (its size columns v551's corrected ones), the first sample's table with it.
const PEAKS_CORR = 'd075b13c8fc45e3ccb473ca7b8f755dbe119addd', TABLE_CORR = 'ea569201541e9d71c7115ba33a02d433474a5ac8';

/* (v649) With a standard, the corrected sizes alone, in the size columns (to v648 beside the raw
   ones, those v551's): v551's corrected numbers there; the processings made with no lines, the
   doublet's alone, as to v648 (the Kα₁'s: below). */
test('the fixture\'s samples and standard as the page analyses them: the CSVs, the tables, the Caglioti fit (HEAD v551\'s; v575 the CIFs\')', ()=>{
  const files = [0, 1, 2].map(k=> pattern(k, 's0' + k)), sf = pattern(11, 's11');
  const run = (f, std)=>{ const pr = { ...M.fileParams({}, M.modeDef(std), M.sharedDef(std)), ...degWidths(f.x, std) }; return { pr, proc: M.processingOf(f, M.smoothingOf(f.x, f.y, pr), pr, [], [], U) }; };
  const S = files.map(f=> run(f, false)), T = run(sf, true);
  const none = [null, null, null], sto = files.map((f, k)=> M.refinedAssign(f, S[k].proc, S[k].pr.lambda, STO));
  const view = (m, asg = none)=> ({ files, procs: S.map(s=> s.proc), fps: S.map(s=> s.pr), asg, m, norm: 'global', std: false });
  // No standard, no CIF: v551's columns as they were, the species and hkl empty, no sizes by peak.
  const plain = tables('Scherrer - ', view(null)), byName = Object.fromEntries(plain.map(e=> [e.name.replace('Scherrer - ', ''), e.text]));
  assert.deepEqual(Object.keys(byName), ['diffractograms.csv', 'crystallite_size.csv', 'peaks.csv']);
  // (v608: its widths in points, v551's 0.25° and 5° at the fixture's step, the header saying so;
  // every other line v551's, checked against v607's)
  assert.equal(sha(byName['diffractograms.csv']), '175d979d35278ccf51f80cc94c10434f90937ffc');
  assert.equal(byName['diffractograms.csv'].split('\n').slice(0, 2).join('\n'), '2Theta_s00;s00;Raw_s00;Smoothed_s00 (w=19.23 pts);SNIP_background_s00 (W=384.5 pts);2Theta_s01;s01;Raw_s01;Smoothed_s01 (w=19.23 pts);SNIP_background_s01 (W=384.5 pts);2Theta_s02;s02;Raw_s02;Smoothed_s02 (w=19.23 pts);SNIP_background_s02 (W=384.5 pts)\n'
    + '10.000000;0.000000;232.000000;231.975195;231.975195;10.000000;0.000000;232.000000;232.905039;232.905039;10.000000;0.000000;232.000000;233.187289;233.187289');
  assert.equal(dropCols(byName['crystallite_size.csv'], NO_SHIFT), 'Sample;Crystallite_size_nm;Crystallite_size_std_nm;Crystallite_size_n;Crystallite_size_median_nm;Crystallite_size_Q1_nm;Crystallite_size_Q3_nm\n'
    + 's00;26.66;2.33;7;27.24;25.01;28.35\ns01;26.67;2.31;7;27.20;25.02;28.35\ns02;26.65;2.36;7;27.15;25.00;28.39\n');
  assert.deepEqual(col(byName['crystallite_size.csv'], 1), ['', '', ''], 'no species');
  assert.deepEqual(byName['peaks.csv'].split('\n')[0].split(';').slice(0, 5), ['Peak_2Theta_s00', 'Peak_Species_s00', 'Peak_hkl_s00', 'Peak_hkl_2Theta_s00', 'Peak_hkl_2Theta_CIF_s00']);
  assert.deepEqual([1, 2, 3, 4, 9, 10, 11, 12].map(j=> col(byName['peaks.csv'], j).join()), [1, 2, 3, 4, 9, 10, 11, 12].map(()=> ',,,,,,'), 'no species, no hkl, no 2θ of theirs');
  assert.deepEqual(colOf(byName['crystallite_size.csv'], 'Cell_shift_percent').concat(colOf(byName['crystallite_size.csv'], 'Shift_status')), ['', '', '', '', '', ''], 'no CIF: no shift');
  assert.deepEqual([colOf(byName['crystallite_size.csv'], 'Instrument_corrected'), colOf(byName['crystallite_size.csv'], 'Ka2_Rachinger')], [['no', 'no', 'no'], [0, 1, 2].map(()=> M.LINES_WHY.none)]);
  assert.equal(dropCols(byName['peaks.csv'], /^Peak_(Species|hkl)_/), 'Peak_2Theta_s00;Peak_RelIntensity_s00;Peak_FWHM_deg_s00;Peak_Size_nm_s00;Peak_2Theta_s01;Peak_RelIntensity_s01;Peak_FWHM_deg_s01;Peak_Size_nm_s01;Peak_2Theta_s02;Peak_RelIntensity_s02;Peak_FWHM_deg_s02;Peak_Size_nm_s02\n'
    + '22.769831;0.152827;0.27517;29.450;22.782835;0.152897;0.27502;29.466;22.795839;0.152348;0.27499;29.471\n'
    + '32.431730;1.000000;0.28762;28.765;32.431730;1.000000;0.28787;28.741;32.444733;1.000000;0.28742;28.786\n'
    + '39.986996;0.306354;0.30259;27.938;40.000000;0.307750;0.30239;27.957;40.026008;0.307387;0.30194;28.001\n'
    + '46.514954;0.514870;0.31740;27.243;46.527958;0.517463;0.31793;27.199;46.540962;0.514011;0.31849;27.153\n'
    + '57.828349;0.408369;0.35300;25.710;57.854356;0.413365;0.35356;25.672;57.880364;0.409601;0.35384;25.655\n'
    + '67.867360;0.240386;0.39387;24.310;67.906372;0.242032;0.39309;24.364;67.919376;0.240981;0.39351;24.340\n'
    + '77.230169;0.137000;0.43827;23.199;77.256177;0.137553;0.43693;23.274;77.282185;0.136494;0.43997;23.118\n');
  // The local and none normalisations: the diffractograms' net column alone changes.
  const loc = tables('', { ...view(null), norm: 'local' })[0].text, raw = tables('', { ...view(null), norm: 'none' })[0].text;
  assert.equal(Math.max(...col(loc, 6).map(Number)), 1, 'local: each its own max');
  assert.deepEqual(col(raw, 1).map(Number), S[0].proc.subtracted.map(v=> +v.toFixed(6)), 'none: the counts');
  assert.deepEqual(col(loc, 2), col(byName['diffractograms.csv'], 2), 'the raw column as it was');
  // The standard: its peaks, their widths' σ, the Caglioti fit.
  const m = M.instrModelOf(T.proc.peaks);
  assert.equal(m.pts.length, 7);
  const sc = tables('Scherrer - ', { files: [sf], procs: [T.proc], fps: [T.pr], m: null, norm: 'global', std: true });
  assert.deepEqual(sc.map(e=> e.name), ['standard.csv']);
  // (v610: no size column, its other cells v609's)
  assert.equal(sha(sc[0].text), '2f588cb51a804b31b018f04dde447179f80c57c2');
  assert.equal(sc[0].text.split('\n').slice(0, 3).join('\n'), '2Theta_s11;s11;Raw_s11;Smoothed_s11 (w=0 pts);SNIP_background_s11 (W=384.5 pts);Peak_2Theta_s11;Peak_RelIntensity_s11;Peak_FWHM_deg_s11;Peak_FWHM_sigma_deg_s11\n'
    + '10.000000;0.000000;237.000000;237.000000;237.000000;22.847854;0.172065;0.15882;0.00624\n10.013004;0.000160;235.000000;235.000000;234.000000;32.535761;1.000000;0.19288;0.00246');
  const cag = H.cagliotiHtml(m, 1);
  assert.equal(cag.box, '<div class="txt-mini">Caglioti fit</div><div class="pg-stat cag-formula">FWHM² = U·tan²θ + V·tanθ + W</div>'
    + '<div class="pg-stat">U: <b>0.140 ± 0.047 °²</b></div><div class="pg-stat">V: <b>0.062 ± 0.039 °²</b></div><div class="pg-stat">W: <b>0.0070 ± 0.0075 °²</b></div>'
    + '<div class="pg-stat" title="χ² = Σ((FWHM − fit)/σ)² over 4 degrees of freedom, σ each width\'s counting uncertainty. About 1: the curve follows the peaks within their counting errors. Well above 1: it does not (Kα₂ partly resolved, asymmetry, a peak that is not the standard\'s), and U, V, W carry errors scaled by its square root.">χ²<sub>red</sub>: <b>0.032</b></div>'
    + '<div class="pg-stat" title="Weighted as the fit is (1/σ² on each width)">R²: <b>0.9997</b></div><div class="pg-stat" title="Largest residual: 0.0016°">FWHM residual (RMS): <b>0.00080°</b></div>'
    + '<div class="pg-stat">Peaks: <b>7</b>, 2θ 22.85–77.56°</div>');
  assert.equal(cag.alert, '');
  const stdTable = tableOf(T.proc.peaks.filter(pk=> !pk.removed), T.proc, { std: true, fp: T.pr });
  // (v587: each row focusable, with a menu of its ×; the table otherwise as it was; v649, the line
  // of the lines under it: none known here)
  const MENU = ' tabindex="-1" aria-haspopup="menu"';
  assert.equal(sha(asPage(noLines(stdTable).replaceAll(MENU, ''))), '06803cc4a87466b39b94102841c641d5ef99d949');
  assert.ok(stdTable.endsWith(`<p class="txt-meta xrd-lines">${U.esc(M.LINES_WHY.none)}.</p>`));
  assert.equal(stdTable.match(/<tr class="peak-row[^>]*>/g).filter(t=> t.endsWith(MENU + '>')).length, 7);
  assert.deepEqual(cells(stdTable), [['1', '22.848', '17.2%', '0.159'], ['2', '32.536', '100.0%', '0.193'], ['3', '40.130', '29.0%', '0.219'], ['4', '46.671', '47.0%', '0.245'],
    ['5', '58.036', '35.9%', '0.292'], ['6', '68.127', '21.0%', '0.336'], ['7', '77.555', '12.0%', '0.384']]);
  assert.deepEqual(stdTable.match(/title="± [^"]*"/g), ['0.0062', '0.0025', '0.0055', '0.0055', '0.0072', '0.0088', '0.018'].map(v=> `title="± ${v}° (counting statistics)"`));
  // The samples with it: the corrected sizes alone (v649; v551's "corr" numbers), said so.
  const corr = Object.fromEntries(tables('Scherrer - ', view(m)).map(e=> [e.name.replace('Scherrer - ', ''), e.text]));
  assert.equal(corr['diffractograms.csv'], byName['diffractograms.csv']);
  assert.equal(dropCols(corr['crystallite_size.csv'], NO_SHIFT), 'Sample;Crystallite_size_nm;Crystallite_size_std_nm;Crystallite_size_n;Crystallite_size_median_nm;Crystallite_size_Q1_nm;Crystallite_size_Q3_nm\n'
    + 's00;42.40;4.18;7;42.65;39.64;45.69\ns01;42.51;4.36;7;42.49;39.64;45.81\ns02;42.31;4.04;7;42.33;39.78;45.70\n');
  assert.deepEqual(colOf(corr['crystallite_size.csv'], 'Instrument_corrected'), ['yes', 'yes', 'yes']);
  assert.equal(corr['crystallite_size_by_peak.csv'], undefined, 'no CIF: none by peak');
  assert.equal(dropCols(corr['peaks.csv'], /^Peak_(Species|hkl)_/).split('\n')[0], dropCols(byName['peaks.csv'], /^Peak_(Species|hkl)_/).split('\n')[0], 'one size column a sample, as without a standard');
  assert.equal(dropCols(corr['peaks.csv'], /^Peak_(Species|hkl)_/).split('\n')[1], '22.769831;0.152827;0.27517;36.066;22.782835;0.152897;0.27502;36.100;22.795839;0.152348;0.27499;36.113');
  S.forEach((q, k)=> assert.deepEqual(colOf(corr['peaks.csv'], 'Peak_Size_nm_s0' + k), q.proc.peaks.filter(pk=> !pk.removed).map(pk=> M.sizeCorr(pk.fwhmClassic, pk.detPos, 0.9, 1.540598, m).toFixed(3)), 's0' + k + ': each peak\'s corrected size'));
  assert.equal(sha(dropCols(corr['peaks.csv'], /^Peak_(Species|hkl)_/)), PEAKS_CORR);
  // Each sample given the fixture's SrTiO₃ (v575): every peak assigned, (100) to (310); the
  // sizes by sample those of v551, of the species; by peak, by species and hkl, the numbers
  // v551's matching across samples gave (the same peaks, here), its mean 2θ dropped.
  const HKL = ['(100)', '(110)', '(111)', '(200)', '(211)', '(220)', '(310)'];
  assert.deepEqual(sto.map(a=> [a.sp, a.rows.map(r=> r.label)]), files.map(()=> ['SrTiO3', HKL]));
  const withSto = mm => Object.fromEntries(tables('', view(mm, sto)).map(e=> [e.name, e.text]));
  const C = withSto(null), CM = withSto(m);
  assert.deepEqual(Object.keys(C), ['diffractograms.csv', 'crystallite_size.csv', 'crystallite_size_by_peak.csv', 'peaks.csv']);
  assert.equal(dropCols(C['crystallite_size.csv'], NO_SHIFT), dropCols(byName['crystallite_size.csv'], NO_SHIFT));
  assert.deepEqual(col(C['crystallite_size.csv'], 1), ['SrTiO3', 'SrTiO3', 'SrTiO3']);
  assert.deepEqual(colOf(C['crystallite_size.csv'], 'Shift_status'), sto.map(a=> 'not applied: ' + M.shiftWhy(a.shift)), 'the fixture: no shift');
  assert.equal(dropCols(C['crystallite_size_by_peak.csv'], /^(Species|hkl)$/), dropCols(BY_PEAK_V551, /^Reflection_2theta_deg$/));
  assert.deepEqual([col(C['crystallite_size_by_peak.csv'], 0), col(C['crystallite_size_by_peak.csv'], 1)], [HKL.map(()=> 'SrTiO3'), HKL]);
  assert.deepEqual([col(C['peaks.csv'], 1), col(C['peaks.csv'], 2)], [HKL.map(()=> 'SrTiO3'), HKL]);
  assert.equal(dropCols(C['peaks.csv'], /^Peak_(Species|hkl)_/), dropCols(byName['peaks.csv'], /^Peak_(Species|hkl)_/));
  assert.equal(dropCols(CM['crystallite_size.csv'], NO_SHIFT), dropCols(corr['crystallite_size.csv'], NO_SHIFT));
  assert.equal(sha(dropCols(CM['peaks.csv'], /^Peak_(Species|hkl)_/)), PEAKS_CORR);
  // (v551's, the same once its first column is dropped and the two put in its place; v649, its
  // corrected summary alone, each sample's size there its corrected one)
  assert.equal(sha(BY_PEAK_V551_CORR), '0212ccb6eaea2e89d1c4e1e00b33c5a1bd1d2318');
  const v551c = dropCols(BY_PEAK_V551_CORR, /^(Reflection_2theta_deg|Crystallite_size_(nm|std_nm|n|median_nm|Q1_nm|Q3_nm|nm_s0\d))$/).replaceAll('Crystallite_size_corr_', 'Crystallite_size_');
  assert.equal(dropCols(CM['crystallite_size_by_peak.csv'], /^(Species|hkl|Crystallite_size_nm_s0\d)$/), v551c);
  assert.equal(CM['crystallite_size_by_peak.csv'].split('\n')[1].split(';').slice(0, 8).join(';'), 'SrTiO3;(100);36.09;0.02;3;36.10;36.08;36.11');
  sto.forEach((a, k)=> assert.deepEqual(colOf(CM['crystallite_size_by_peak.csv'], 'Crystallite_size_nm_s0' + k), a.rows.map(r=> M.sizeCorr(r.pk.fwhmClassic, r.pk.detPos, 0.9, 1.540598, m).toFixed(2)), 's0' + k + '\'s corrected sizes'));
  // The first sample's table, without the standard and with it.
  const pks = S[0].proc.peaks.filter(pk=> !pk.removed);
  const t0 = tableOf(pks, S[0].proc, { fp: S[0].pr }), t1 = tableOf(pks, S[0].proc, { m, fp: S[0].pr });
  // (v649: the line of the lines under them, none known here; with a standard one size column,
  // the corrected one, its head's title saying so: to v648 the raw beside it)
  assert.deepEqual([sha(asPage(noLines(t0).replaceAll(MENU, ''))), sha(asPage(noLines(t1).replaceAll(MENU, '')))], ['a7d21f4f5ca1f31ecea5c57d1e960a073789d80c', TABLE_CORR]);
  assert.deepEqual(cells(t1)[0], ['1', '22.770', '15.3%', '0.275', '36.1']);
  assert.ok(t1.includes('<th title="Corrected for the instrument: β² = β_obs² − β_instr², β_instr the standard\'s Caglioti width">Crystallite size (nm)</th>'));
  assert.ok(noLines(t0).endsWith('<div class="size-summary">Mean crystallite size: <b>26.7 ± 2.3 nm</b></div>'));
  assert.ok(noLines(t1).endsWith('<div class="size-summary">Mean crystallite size (corrected for the instrument): <b>42.4 ± 4.2 nm</b></div>'));
  // A peak picked: its row marked.
  const t2 = tableOf(pks, S[0].proc, { fp: S[0].pr, picked: pks[1].pos });
  assert.deepEqual([...t2.matchAll(/<tr class="([^"]*)"/g)].map(r=> r[1]), ['peak-row', 'peak-row selected', 'peak-row', 'peak-row', 'peak-row', 'peak-row', 'peak-row']);
  // With its CIF (v575): the hkl after the 2θ, the mean the species', the rule under it.
  const t3 = tableOf(pks, S[0].proc, { m, fp: S[0].pr, A: sto[0] });
  assert.deepEqual(cells(t3).map(r=> r[2]), HKL);
  assert.deepEqual(cells(t3)[0], ['1', '22.770', '(100)', '15.3%', '0.275', '36.1']);
  assert.ok(t3.includes('<th>2θ (°)</th><th>hkl</th><th>Relative Intensity</th>') && t3.includes('<td title="Calculated 2θ: 22.754°">(100)</td>'));
  assert.ok(noLines(t3).endsWith('<div class="size-summary">Mean crystallite size, SrTiO3 (corrected for the instrument): <b>42.4 ± 4.2 nm</b></div>'
    + '<p class="txt-meta xrd-hkl-rule">hkl: the reflections of SrTiO3 at λ 1.540598 Å within 1.5 FWHM of a peak\'s 2θ, 0.1° at least.</p>' + H.shiftHtml(sto[0].shift)));
  // (v631: the cell's shift, the fixture's cells 0.035 % smaller a sample, its Kα2 taken in at
  // Kα1: none beyond 3 sd at these widths, the CIF's cell kept)
  assert.deepEqual(sto.map(a=> a.shift), [0, 1, 2].map(()=> ({ n: 7, why: 'none' })));
  // The size chart's chips (by sample, by peak), as the page wrote them, once a sample has a
  // CIF (v575; to v574 with two samples); none charted without one.
  const rows = sizeRowsOf('sample', files, sto, S.map(s=> s.proc), S.map(s=> s.pr), m);
  assert.deepEqual(rows.map(r=> [r.label, r.species, r.dblMean]), [0, 1, 2].map(k=> ['s0' + k, 'SrTiO3', M.sampleSizes(S[k].proc, S[k].pr, m, false, U).dblMean]));
  assert.equal(H.sizeChipsHtml(rows.length, true, 'sample'), '<button type="button" class="mode-chip plot-chip is-on" data-size-by="sample" title="Crystallite size by sample">by sample</button>'
    + '<button type="button" class="mode-chip plot-chip" data-size-by="peak" title="Crystallite size by peak">by peak</button>');
  assert.equal(H.sizeNoteHtml([], U), '');
});

/* v603: no Kα2 rule (v576 to v602's, gone: the user's decision, the peaks are the user's to
   choose). Each peak of the list takes the reflections within its tolerance at λ, a resolved
   Kα2 peak as any other; a row is its peak, its reflections and their label alone. The
   fixture's perovskite from 100° to 140° (PEROV_HI, (411) among its lines), each Kα2 peak
   resolved: at Cu Kα1 the Kα1 peaks named by their reflections, the Kα2 peaks unassigned but
   (411)'s, whose FWHM is read over its Kα1 peak (the valley between them above half its
   height), so wide that its tolerance takes the line at λ: named by it and sized, as any peak
   of the list (its × takes it out). The sizes, by sample and by peak, the table, the rule in
   grey and peaks.csv with them. (v607: at λ Kα1 as v603 gave it, each peak the reflections
   within its tolerance of their 2θ at λ; at the Kα mean, below. v613: 1.5 times the FWHM,
   every Kα2 peak but (332)'s, read wide over its Kα1 peak, takes its line too; to v612 at half
   the FWHM (331)'s, (420)'s and (421)'s unassigned, 8 of 12 peaks assigned.) */
const K1 = 1.540598;
const hiPat = (o = {})=>{ const sc = readXrdmlScanText(new Uint8Array(xrdml(0, { lo: 100, hi: 140, n: 3078, refl: PEROV_HI, ...o }))); return { name: 'h.xrdml', label: 'h', x: sc.x, y: sc.y, varMul: sc.varMul }; };
const hiRun = (f, lam = K1)=>{ const fp = { ...DEF, ...degWidths(f.x), lambda: lam }, pr = M.processingOf(f, M.smoothingOf(f.x, f.y, fp), fp, [], [], U); return { fp, pr, A: M.sampleAssign(f, pr, lam, STO) }; };
test('no Kα2 rule: each peak the reflections within its tolerance at λ, a resolved Kα2 peak as any other; the sizes, the table, the rule, peaks.csv (v603)', ()=>{
  assert.deepEqual([M.kAlpha2Of, M.K2_TOL], [undefined, undefined], 'no Kα2 lines');
  const f = hiPat(), { fp, pr, A } = hiRun(f), K2 = ['(400)', '(410)/(322)', '(411)/(330)', '(411)/(330)', '(331)', '(331)', '(420)', '(420)', '(421)', '(421)', '(332)', ''];
  assert.deepEqual([Object.keys(A), A.lam1, A.rows.map(r=> r.label), A.refl.some(q=> 'tt1' in q)], [['prep', 'sp', 'lam1', 'refl', 'rows'], NaN, K2, false]);
  A.rows.forEach(r=> assert.deepEqual([Object.keys(r), r.refl, r.label], [['pk', 'refl', 'label'], A.refl.filter(q=> Math.abs(q.tt - r.pk.detPos) <= M.assignTol(r.pk.fwhmClassic) + 1e-9), M.reflLabel(r.refl)]));
  const [p1, p2] = [A.rows[2].pk, A.rows[3].pk], valley = Math.min(...pr.subtracted.slice(p1.idx, p2.idx + 1));
  assert.ok(valley > p2.height/2 && p2.fwhmClassic > 2*p1.fwhmClassic, `(411)'s Kα2 peak: the valley ${valley} over half ${p2.height}; FWHM ${p2.fwhmClassic} against ${p1.fwhmClassic}`);
  // The sizes: the assigned peaks', (411)'s Kα2 one among them; by peak, (411)/(330) their mean.
  const on = A.rows.filter(r=> r.label).map(r=> r.pk), st = M.sampleSizes(pr, fp, null, false, U, A), D = pk => M.scherrerD(pk.fwhmClassic, pk.detPos, fp.K, fp.lambda);
  assert.deepEqual([on.length, st.dblVals], [11, on.map(D)]);
  const by = sizeRowsOf('peak', [f], [A], [pr], [fp], null);
  assert.deepEqual(by.map(r=> [r.label, r.dblN]), [['(400)', 1], ['(410)/(322)', 1], ['(411)/(330)', 1], ['(331)', 1], ['(420)', 1], ['(421)', 1], ['(332)', 1]]);
  assert.equal(by[2].dblMean, U.meanArr([D(p1), D(p2)]));
  // The table: each peak's hkl, their 2θ in its title; the rule in grey; peaks.csv's hkl.
  const t = noLines(tableOf(pr.peaks.filter(pk=> !pk.removed), pr, { fp, A }));
  assert.deepEqual(cells(t).map(r=> r[2]), K2.map(h=> h || 'unassigned'));
  assert.ok(t.includes(`<td title="Calculated 2θ: ${A.rows[3].refl.map(q=> q.tt.toFixed(3)).join(', ')}°">(411)/(330)</td>`) && !/Kα2/.test(t));
  assert.equal(t.match(/<p class="txt-meta xrd-hkl-rule">(.*)<\/p>$/)[1], 'hkl: the reflections of SrTiO3 at λ 1.540598 Å within 1.5 FWHM of a peak\'s 2θ, 0.1° at least; 1 of 12 peaks unassigned, left out of its sizes.');
  const pk = tables('', { files: [f], procs: [pr], fps: [fp], asg: [A], m: null, norm: 'global', std: false }).find(e=> e.name === 'peaks.csv').text;
  assert.deepEqual(col(pk, pk.split('\n')[0].split(';').indexOf('Peak_hkl_h')), K2.map(h=> h || 'unassigned'));
});

/* v607: λ a tube's Kα mean (the λ selector's Cu Kα, the user's choice): each reflection takes a
   peak from its 2θ at that tube's Kα1 to its 2θ at λ, each end widened by the peak's
   tolerance (to v606 its 2θ at λ alone). The tube found from λ (kAlpha1Of: each anode's mean,
   the preset, the tolerance's ends; none for a Kα1, a Kα2, a value of one's own). The fixture's
   perovskite from 100° to 140° at the mean: every Kα1 peak named, (421)'s and (332)'s too,
   beyond their tolerance of their lines at λ (to v606 unassigned: 9 of 12 peaks assigned, 11
   now; the last (332)'s Kα2 peak; v613, at 1.5 times the FWHM, all 12, each Kα1 peak within
   its tolerance of its line at λ too); a reflection's Kα1 2θ its Bragg angle there; the
   table's title from Kα1's 2θ to λ's, the rule in grey saying so; a reflection whose 2θ at λ
   lies past the pattern's end and at Kα1 within it, there. */
test('λ a tube\'s Kα mean: each reflection from its 2θ at Kα1 to its 2θ at λ; the tube, the perovskite at high angle, the table and the rule (v607)', ()=>{
  const f = hiPat(), { fp, pr, A } = hiRun(f, 1.541838), at1 = phaseReflections(prepOf(STO.cif, STO.file), K1, 100, 140);
  const MEAN = ['(400)', '(410)/(322)', '(411)/(330)', '(411)/(330)', '(331)', '(331)', '(420)', '(420)', '(421)', '(421)', '(332)', '(332)'];
  assert.deepEqual(A.rows.map(r=> r.label), MEAN);
  assert.equal(A.lam1, K1);
  at1.forEach(r=> near(A.refl.find(q=> String(q.hkl) === String(r.hkl)).tt1, r.tt, 1e-9, r.hkl.join('')));
  A.rows.forEach(r=> assert.deepEqual(r.refl, A.refl.filter(q=> r.pk.detPos >= q.tt1 - M.assignTol(r.pk.fwhmClassic) - 1e-9 && r.pk.detPos <= q.tt + M.assignTol(r.pk.fwhmClassic) + 1e-9)));
  const t = noLines(tableOf(pr.peaks.filter(pk=> !pk.removed), pr, { fp, A }));
  assert.deepEqual(cells(t).map(r=> r[2]), MEAN.map(h=> h || 'unassigned'));
  const q8 = A.rows[8].refl[0];
  assert.ok(t.includes(`<td title="Calculated 2θ, Kα1 to Kα mean: ${q8.tt1.toFixed(3)}–${q8.tt.toFixed(3)}°">(421)</td>`), 'the title from Kα1\'s 2θ to λ\'s');
  assert.equal(t.match(/<p class="txt-meta xrd-hkl-rule">(.*)<\/p>$/)[1], 'hkl: the reflections of SrTiO3 between Kα1 1.540598 Å and λ 1.541838 Å (the Kα mean) within 1.5 FWHM of a peak\'s 2θ, 0.1° at least.');
  // The tube: each anode's Kα mean, the preset, the tolerance's ends; none at any other λ.
  const LINES = { '1.541874': 1.540598, '1.541838': 1.540598, '1.790260': 1.788965, '0.710730': 0.709300, '2.291002': 2.289700, '1.937355': 1.936042, '0.560871': 0.559407 };
  for (const [lam, k1] of Object.entries(LINES)) assert.equal(M.kAlpha1Of(+lam), k1, 'λ ' + lam);
  assert.deepEqual([1.540598, 0.709317, 1.789010, 2.289760, 1.544426, 1.5, NaN].map(M.kAlpha1Of), Array(7).fill(NaN), 'a Kα1, a Kα2, a λ of one\'s own: none');
  const cu = (2*1.540598 + 1.544426)/3;
  assert.deepEqual([M.MEAN_TOL, M.kAlpha1Of(cu + 0.99*M.MEAN_TOL), M.kAlpha1Of(cu - 0.99*M.MEAN_TOL), M.kAlpha1Of(cu + 1.01*M.MEAN_TOL)], [2e-4, 1.540598, 1.540598, NaN], 'the tolerance\'s ends');
  // The pattern's end between a reflection's 2θ at Kα1 and at λ: the reflection there, its peak on its Kα1 2θ named.
  const r332 = at1.find(r=> r.hkl.join('') === '332'), cut = { x: [100, r332.tt + 0.05], y: [0, 0] };
  const C = M.sampleAssign(cut, { peaks: [{ detPos: r332.tt, fwhmClassic: 0.1 }] }, 1.541838, STO);
  assert.ok(C.refl.at(-1).tt > cut.x[1], 'its 2θ at λ past the end');
  assert.deepEqual(C.rows.map(r=> r.label), ['(332)']);
});

/* v603: every peak on its line is assigned to it. Patterns made here, a line at each
   reflection's Bragg angle at Cu Kα1 (where the Rietveld card draws its ticks: tickRows) and,
   with Kα2, one half as high at Kα2's; pseudo-Voigt lines w wide,
   the heights a reflection's own, moved by up to ±move between copies (rng), a flat background,
   the whole scaled by s, counting noise (rng). */
const L2 = 1.544426, braggAt = (lam, tt)=> 2*Math.asin(lam/K1*Math.sin(tt*Math.PI/360))*180/Math.PI;
function linePat(tt, { lo, hi, w, k2 = true, s = 1, move = 0, seed = 1, step = 0.02 }){
  const r = rng(seed), mv = rng(500 + seed), lines = [];
  tt.forEach((c, i)=>{ const h = (1000 + 1000*((i*37) % 7)/6)*(1 + move*(2*mv.u() - 1)); lines.push([c, h]); if (k2) lines.push([braggAt(L2, c), h/2]); });
  const x = axis(lo, step, Math.round((hi - lo)/step) + 1), pv = (t, c, h)=>{ const dx = 2*(t - c)/w; return h*(0.5/(1 + dx*dx) + 0.5*Math.exp(-Math.LN2*dx*dx)); };
  const y = x.map(t=>{ let v = 50; for (const [c, h] of lines) if (Math.abs(t - c) < 40*w) v += pv(t, c, h); v *= s; return Math.max(0, Math.round(v + Math.sqrt(v)*r.n())); });
  return { name: 'p.xrdml', label: 'p', x: x.map(t=> +t.toFixed(6)), y };
}
// A pattern's peaks assigned at λ, Cu Kα1 by default (the card's defaults), its CIF's text q.
const assignAt = (f, q, lam = K1)=>{ const fp = { ...DEF, ...degWidths(f.x), lambda: lam }, pr = M.processingOf(f, M.smoothingOf(f.x, f.y, fp), fp, [], [], U); return M.sampleAssign(f, pr, lam, { file: 'p.cif', cif: q }); };
// Each peak within 0.05° of a tick (ticks: 2θ and hkl), its hkl that tick's or not among its own.
const onTicks = (A, ticks)=> A.rows.flatMap(r=>{ const t = ticks.find(q=> Math.abs(q.tt - r.pk.detPos) <= 0.05);
  return t ? [{ at: +r.pk.detPos.toFixed(2), hkl: t.hkl.join(' '), label: r.label, on: r.refl.some(q=> String(q.hkl) === String(t.hkl)) }] : []; });
const missed = on => on.filter(o=> !o.on).map(o=> [o.at, o.hkl, o.label]);

/* Cubic, tetragonal, hexagonal and a low-symmetry cell (its symmetry found from its atoms
   listed in P1, its reflections dense), each with and without Kα2, its lines narrow and broad,
   from 20° to 140°: each peak on a tick assigned to that tick's reflection (to v602 a peak on
   its own line among dense reflections, Kα1 alone too, named "(hkl) Kα2" after another's
   Kα2 line nearer it, and left out of the sizes). */
const PH = { cubic: cifOf('Al', [4.05, 4.05], [['Al', 0, 0, 0]]), tetragonal: cifOf('Ti', [3.99, 4.03], [['Ti', 0, 0, 0]]),
  hexagonal: cifOf('Zn', [3.25, 3.25, 5.21, 90, 90, 120], [['Zn', 1/3, 2/3, 0], ['Zn', 2/3, 1/3, 0.5]]),
  triclinic: cifOf('Zr', [5.15, 5.21, 5.31, 90, 99.2, 90], [['Zr', 0.276, 0.040, 0.208], ['Zr', 0.724, 0.960, 0.792], ['O', 0.07, 0.33, 0.34], ['O', 0.93, 0.67, 0.66], ['O', 0.45, 0.76, 0.48], ['O', 0.55, 0.24, 0.52]]) };
// Each phase's patterns (Kα1 alone and with Kα2; lines 0.06°, 0.15°, 0.4° wide; 20° to 140°)
// assigned at λ: those on a tick, and those assigned, by phase.
function onTicksAt(lam){
  const n = {}, all = {};
  for (const [name, q] of Object.entries(PH)){
    const R = phaseReflections(prepOf(q, name + '.cif'), K1, 20, 140);
    for (const k2 of [false, true]) for (const w of [0.06, 0.15, 0.4]){
      const A = assignAt(linePat(R.map(r=> r.tt), { lo: 20, hi: 140, w, k2, seed: 3 }), q, lam), on = onTicks(A, R);
      assert.deepEqual(missed(on), [], `${name}, ${k2 ? 'Kα1 and Kα2' : 'Kα1 alone'}, w ${w}, λ ${lam}: peaks on a tick not assigned to it`);
      n[name] = (n[name] || 0) + on.length;
      all[name] = (all[name] || [0, 0]).map((v, i)=> v + [A.rows.filter(r=> r.refl.length).length, A.rows.length][i]);
    }
  }
  return { n, all };
}
test('every peak on its tick assigned to its reflection: cubic, tetragonal, hexagonal, a low-symmetry cell; Kα1 alone and with Kα2; narrow and broad lines (v603)', ()=>{
  for (const [name, q] of Object.entries(PH)){
    const prep = prepOf(q, name + '.cif'), f0 = { x: [20, 140], y: [0, 0] }, tick = tickRows(f0, [{ color: '', prep }])[0].tt, R = phaseReflections(prep, K1, 20, 140);
    assert.deepEqual([R.map(r=> r.tt), prep.sg], [tick, { cubic: 'Pm-3m', tetragonal: 'P4/mmm', hexagonal: 'P6_3/mmc', triclinic: 'P-1' }[name]], name + ': the reflections at Cu Kα1 the Rietveld card\'s ticks');
  }
  assert.deepEqual(onTicksAt(K1).n, { cubic: 111, tetragonal: 183, hexagonal: 151, triclinic: 555 }, 'the peaks on a tick');
});

/* v607: the same patterns at the Kα mean (Cu Kα): every peak on its tick (Kα1's 2θ, the
   Rietveld card's) assigned to its reflection, the dense triclinic cell's too (to v606 those
   beyond about 95° lay beyond their tolerance of their 2θ at λ, unassigned); the peaks assigned
   of those found, by phase. */
test('λ the Kα mean: every peak on its tick assigned to its reflection, the four cells\' patterns (v607)', ()=>{
  const { n, all } = onTicksAt(1.541838);
  assert.deepEqual(n, { cubic: 111, tetragonal: 183, hexagonal: 151, triclinic: 555 }, 'the peaks on a tick');
  assert.deepEqual(all, { cubic: [140, 142], tetragonal: [246, 247], hexagonal: [191, 197], triclinic: [791, 791] }, 'the peaks assigned, of those found (v613; to v612 129, 232, 177, 776)');
});

/* The user's report: samples alike but for their intensities, a peak assigned in some and not
   in others. One tetragonal pattern (P4/mmm, a 3.9, c 5.495 Å; 20° to 140°, Kα1 and Kα2, lines
   0.1° wide) scaled by 1, 4, 16 and 64, each copy with its counting noise: the same peaks,
   each with the same reflections. Its heights moved too, by up to 15 % from copy to copy: the
   same peaks, each assigned in every copy or in none, every peak on a tick assigned to it (to
   v602 peaks on (106), (116), (225) and (005) named Kα2 of a lower reflection whose Kα2 line
   was nearer them, in the copies where that reflection's peak stood taller, and left out of the
   sizes there; a blend's top, moved by its lines' heights, may still take a reflection at the
   edge of its tolerance in one copy and not in another). */
test('the assignment does not depend on the intensities: a pattern scaled, its heights moved, each peak assigned alike (v603)', ()=>{
  const q = cifOf('Ti', [3.9, 5.495], [['Ti', 0, 0, 0]]), R = phaseReflections(prepOf(q, 't.cif'), K1, 20, 140), tt = R.map(r=> r.tt);
  const copies = moves => [1, 4, 16, 64].map((s, i)=> assignAt(linePat(tt, { lo: 20, hi: 140, w: 0.1, s, move: moves[i], seed: 7 + i }), q).rows);
  // The same peaks: as many, each within d of the first copy's (a blend's top moves with its lines' heights).
  const same = (rows, d)=>{
    assert.deepEqual(rows.map(rs=> rs.length), [60, 60, 60, 60]);
    rows.forEach((rs, i)=> rs.forEach((r, j)=> near(r.pk.detPos, rows[0][j].pk.detPos, d, `copy ${i}, peak ${j}`)));
  };
  const scaled = copies([0, 0, 0, 0]), labels = scaled.map(rs=> rs.map(r=> r.label));
  same(scaled, 0.05);
  labels.slice(1).forEach((l, i)=> assert.deepEqual(l, labels[0], `copy ${i + 1}'s reflections against the first's`));
  const moved = copies([0, 0.15, -0.15, 0.08]);
  same(moved, M.FIELD_DEF.pkDist);
  const flips = moved[0].flatMap((r, j)=> new Set(moved.map(rs=> rs[j].refl.length > 0)).size > 1 ? [[+r.pk.detPos.toFixed(2), moved.map(rs=> rs[j].label)]] : []);
  assert.deepEqual(flips, [], 'peaks assigned in some copies and not in others');
  moved.forEach((rows, i)=> assert.deepEqual(missed(onTicks({ rows }, R)), [], `copy ${i}: peaks on a tick not assigned to it`));
  assert.deepEqual(moved.map(rows=> [rows.filter(r=> r.refl.length).length, onTicks({ rows }, R).length]), [[53, 35], [53, 34], [53, 35], [53, 33]], 'each copy\'s peaks assigned (v613; to v612 51), and those on a tick');
});

/* v607: the user's report at the Kα mean (to v606 the reflections at λ alone): a tetragonal
   pattern (P4/mmm, a 3.99, c 4.03 Å; 90° to 140°, Kα1 and Kα2, lines 0.1° wide) scaled by
   0.5, 2, 8 and 32, each copy with its counting noise, assigned at Cu Kα: each peak found in
   every copy assigned in every copy or in none, with the same reflections, every peak on a tick
   assigned to it (to v606 the (313) peak at 113.8° and the (303) at 109.1° assigned in some
   copies and not in others, as noise moved their tops and widths about their tolerance's end).
   v613, at 1.5 times the FWHM: the peaks on a tick as ever; (332)'s resolved Kα2 peak, two
   thirds of the doublet's separation above the line at λ, 0.40° off it, lies at the end of its
   tolerance (1.5 × 0.265°): named in one copy alone, its top a step nearer there. */
test('λ the Kα mean: the assignment does not depend on the intensities, a pattern scaled (v607)', ()=>{
  const q = cifOf('Ti', [3.99, 4.03], [['Ti', 0, 0, 0]]), R = phaseReflections(prepOf(q, 't.cif'), K1, 90, 140);
  const copies = [0.5, 2, 8, 32].map((s, i)=> assignAt(linePat(R.map(r=> r.tt), { lo: 90, hi: 140, w: 0.1, s, seed: 7 + i }), q, 1.541838).rows);
  // Each peak of the first copy and the nearest of each other's, where all lie within 0.1°.
  const peers = copies[0].map(r=> copies.map(rs=> rs.reduce((b, x)=> Math.abs(x.pk.detPos - r.pk.detPos) < Math.abs(b.pk.detPos - r.pk.detPos) ? x : b))).filter(m=> m.every(x=> Math.abs(x.pk.detPos - m[0].pk.detPos) <= 0.1));
  const flips = peers.filter(m=> new Set(m.map(x=> x.label)).size > 1).map(m=> [+m[0].pk.detPos.toFixed(2), m.map(x=> x.label)]);
  assert.deepEqual(flips, [[129.96, ['', '', '(332)', '']]], 'peaks of other reflections in some copies: (332)\'s Kα2 alone');
  assert.ok(!onTicks({ rows: flips.map(([at])=> ({ pk: { detPos: at }, refl: [], label: '' })) }, R).length, 'none on a tick');
  copies.forEach((rows, i)=> assert.deepEqual(missed(onTicks({ rows }, R)), [], `copy ${i}: peaks on a tick not assigned to it`));
  assert.deepEqual([copies.map(rs=> rs.length), peers.length, peers.filter(m=> m[0].refl.length).length], [[33, 32, 33, 33], 32, 31], 'the peaks of each copy, those found in all, those assigned (v613; to v612 26)');
});

/* v613 (the user's request): a peak takes the reflections within 1.5 times its FWHM of its 2θ,
   0.1° at least (to v612 half its FWHM). A cell off its CIF's by Δa/a moves a peak by
   2·tanθ·Δa/a, which grows with the angle faster than the FWHM: 0.2 % is 0.40° at 120°. The
   fixture's perovskite with its cell 0.18 % smaller than its CIF's, from 100° to 140°, at Cu
   Kα1: every Kα1 peak named, each beyond half its FWHM of its line and within 1.5 times it (to
   v612 2 of 12 peaks assigned, 11 now, the last (332)'s Kα2); the four cells' made patterns with
   their cells 0.1 % larger than their CIFs', and with a zero 0.05° off, every peak on its line
   (where the sample's cell puts it) assigned to its reflection. */
test('1.5 times the FWHM: high-angle peaks of a cell off its CIF\'s assigned; the made patterns with a cell 0.1 % off and a zero shift (v613)', ()=>{
  const f = hiPat({ a: 3.898 }), { A } = hiRun(f), at = phaseReflections(prepOf(STO.cif, STO.file), K1*3.905/3.898, 100, 140);
  assert.deepEqual(A.rows.map(r=> r.label), ['(400)', '(410)/(322)', '(411)/(330)', '(411)/(330)', '(331)', '(331)', '(420)', '(420)', '(421)', '(421)', '(332)', '']);
  [[4, '331'], [6, '420'], [8, '421'], [10, '332']].forEach(([i, hkl])=>{
    const r = A.rows[i], q = A.refl.find(l=> l.hkl.join('') === hkl), off = Math.abs(r.pk.detPos - q.tt), w = r.pk.fwhmClassic;
    near(r.pk.detPos, at.find(l=> l.hkl.join('') === hkl).tt, 0.02, `(${hkl}) on its line where the cell puts it`);
    assert.ok(off > 0.5*w && off <= 1.5*w, `(${hkl}): ${off.toFixed(3)}° off its CIF's line, FWHM ${w.toFixed(3)}°`);
  });
  const n = {};
  for (const [tag, eps, zero] of [['cell', 0.001, 0], ['zero', 0, 0.05]]) for (const [name, q] of Object.entries(PH)){
    const L = phaseReflections(prepOf(q, name + '.cif'), K1/(1 + eps), 20, 140).map(r=> ({ ...r, tt: r.tt + zero }));
    for (const k2 of [false, true]) for (const w of [0.06, 0.15, 0.4]){
      const on = onTicks(assignAt(linePat(L.map(r=> r.tt), { lo: 20, hi: 140, w, k2, seed: 3 }), q), L);
      assert.deepEqual(missed(on), [], `${name}, ${tag}, ${k2 ? 'Kα1 and Kα2' : 'Kα1 alone'}, w ${w}: peaks on their line not assigned to it`);
      n[tag + ' ' + name] = (n[tag + ' ' + name] || 0) + on.length;
    }
  }
  assert.deepEqual(n, { 'cell cubic': 110, 'cell tetragonal': 186, 'cell hexagonal': 149, 'cell triclinic': 559, 'zero cubic': 111, 'zero tetragonal': 181, 'zero hexagonal': 153, 'zero triclinic': 557 }, 'the peaks on their line');
});

/* v613: the tolerance's floor: 0.1° where 1.5 times the FWHM is less (a FWHM under 0.0667°) or
   there is none; above it 1.5 times the FWHM (to v612 the floor held to a FWHM of 0.2°). */
test('1.5 times the FWHM, 0.1° at least: the floor and the factor, the ends (v613)', ()=>{
  assert.deepEqual([M.ASSIGN, M.assignTol(0.04), M.assignTol(0.0625), M.assignTol(0.125), M.assignTol(0.25), M.assignTol(NaN), M.assignTol(-1)], [{ frac: 1.5, floor: 0.1 }, 0.1, 0.1, 0.1875, 0.375, 0.1, 0.1]);
  const R = [{ tt: 40, hkl: [1, 1, 1] }], at = (pos, w)=> M.peakRefl({ detPos: pos, fwhmClassic: w }, R).length;
  assert.deepEqual([at(40.1, 0.04), at(40.1000001, 0.04), at(39.9, NaN), at(39.8999999, NaN)], [1, 0, 1, 0], 'the floor\'s ends');
  assert.deepEqual([at(40.1875, 0.125), at(40.1875001, 0.125), at(39.8125, 0.125), at(39.8124999, 0.125)], [1, 0, 1, 0], '1.5 times the FWHM, its ends');
});

/* v613: at a tube's Kα mean the span from a reflection's 2θ at Kα1 to its 2θ at λ (v607),
   widened at either end by 1.5 times the peak's FWHM: peaks set 1.4 and 1.6 FWHM beyond each
   end, the first named, the second not (to v612 half the FWHM: neither). */
test('the span at the Kα mean widened by 1.5 times the FWHM at either end (v613)', ()=>{
  const f = { x: [100, 140], y: [0, 0] }, w = 0.2, refl = M.sampleAssign(f, { peaks: [] }, 1.541838, STO).refl, q = refl.find(r=> r.hkl.join('') === '421');
  const pks = [q.tt1 - 1.4*w, q.tt1 - 1.6*w, q.tt + 1.4*w, q.tt + 1.6*w, (q.tt1 + q.tt)/2].map(detPos=> ({ detPos, fwhmClassic: w }));
  assert.deepEqual(M.sampleAssign(f, { peaks: pks }, 1.541838, STO).rows.map(r=> r.label), ['(421)', '', '(421)', '', '(421)']);
  assert.ok(q.tt - q.tt1 > 0.15, `the span ${q.tt1}–${q.tt}`);
});

/* v631: the sample's cell shift refined from its peaks (xrd-peaks-model.js refinedAssign). Made
   patterns, 20° to 140°, of the cubic cell (Al) and the fixture's SrTiO₃, their lines where a cell
   scaled by 1 + c and a zero z put them (or a sample displacement D, its shift D·cosθ), at the
   card's default settings: a line alone at λ 1.54 Å (no tube's: a monochromatic beam), and Kα1
   and Kα2 at Cu Kα1 and at the Kα mean (a tube's: its doublet taken in, a peak's top a quarter of
   its split above its Kα1 line). */
const KMEAN = 1.541838, MONO = 1.54;
const shiftedLines = (q, { c = 0, z = 0, D = 0 }, lam = K1)=> phaseReflections(prepOf(q, 'x.cif'), lam, 15, 145)
  .map(r=> ({ ...r, tt: M.shiftTt(r.tt, { c, z }) + D*Math.cos(r.tt*Math.PI/360) })).filter(r=> r.tt > 20 && r.tt < 140);
const refineAt = (f, q, lam)=>{ const fp = { ...DEF, lambda: lam }, pr = M.processingOf(f, M.smoothingOf(f.x, f.y, fp), fp, [], [], U), cif = { file: 'x.cif', cif: q };
  return { A: M.refinedAssign(f, pr, lam, cif), P: M.sampleAssign(f, pr, lam, cif) }; };
const SHIFTED = [[{ c: 0.005 }, 'cell +0.5 %'], [{ c: -0.005 }, 'cell −0.5 %'], [{ c: 0.015 }, 'cell +1.5 %'], [{ c: -0.015 }, 'cell −1.5 %'], [{ z: 0.08 }, 'zero +0.08°'], [{ c: 0.003, z: -0.05 }, 'cell +0.3 %, zero −0.05°']];
const BEAMS = [[false, MONO, 'a line alone'], [true, K1, 'Kα1 and Kα2 at Kα1'], [true, KMEAN, 'Kα1 and Kα2 at the Kα mean']];
/* The shift recovered: with a line alone each parameter within 3 sd of its value, the other not
   fitted (its value 0); with the doublet a cell factor alone within 3 sd and the doublet's quarter
   split (0.062 % of the cell, Cu's), a zero there, alone or beside a cell factor, partly taken
   into the cell (with the doublet's uncertainty the two are too alike at these angles). Every peak
   on its line named by its reflection, the high-angle ones too, where the CIF's own cell left some
   unassigned or named wrong. */
test('the cell shift refined from the peaks: ±0.5 %, ±1.5 %, a zero, both; recovered within its sd, every peak on its line named (v631)', ()=>{
  const r = (1.544426 - K1)/K1/4, named = {};
  for (const [name, q] of [['cubic', PH.cubic], ['SrTiO3', STO.cif]]) for (const [sh, tag] of SHIFTED) for (const [k2, lam, beam] of BEAMS){
    const L = shiftedLines(q, sh, k2 ? K1 : lam), { A, P } = refineAt(linePat(L.map(l=> l.tt), { lo: 20, hi: 140, w: 0.12, k2, seed: 3 }), q, lam), S = A.shift, what = `${name}, ${tag}, ${beam}`;
    assert.equal(S.why, undefined, what + ': taken');
    if (!k2 || !sh.z) for (const k of ['c', 'z']){
      const want = sh[k] || 0, got = S.par.includes(k) ? S[k] : 0, sd = S.par.includes(k) ? S.sd[k] : 0;
      assert.ok(Math.abs(got - want) <= 3*sd + (k2 && k === 'c' ? r : 1e-12), `${what}: ${k} ${got} ± ${sd} against ${want}`);
    }
    assert.deepEqual(missed(onTicks(A, L)), [], what + ': every peak on its line named by its reflection');
    named[what] = [onTicks(P, L).filter(o=> o.on).length, onTicks(A, L).filter(o=> o.on).length];
  }
  // (the peaks on their line named, by the CIF's cell and by the shifted one: the large shifts
  // left most unassigned)
  assert.deepEqual(named['SrTiO3, cell +1.5 %, a line alone'], [2, 20]);
  assert.deepEqual(named['cubic, cell −1.5 %, a line alone'], [3, 20]);
  assert.deepEqual(named['SrTiO3, cell −0.5 %, a line alone'], [12, 20]);
  // The ticks where the shift puts the reflections (anaTicks: A.refl's 2θ), each its CIF's beside it.
  const L = shiftedLines(STO.cif, { c: 0.005 }, MONO), f = linePat(L.map(l=> l.tt), { lo: 20, hi: 140, w: 0.12, k2: false, seed: 3 }), { A } = refineAt(f, STO.cif, MONO);
  assert.deepEqual(M.anaTicks(f, A, '').groups[0].tt, A.refl.map(q=> q.tt));
  A.refl.forEach(q=> near(q.tt, M.shiftTt(q.cif.tt, A.shift), 1e-9, 'shifted'));
  A.refl.forEach(q=> near(q.tt, L.find(l=> l.hkl.join() === q.hkl.join()).tt, 0.01, `(${q.hkl.join('')}) on its line`));
});

/* A sample displacement (its shift D·cosθ, D −0.15°) is taken as a zero and a little of the cell
   (no displacement fitted: over a lab scan the two are too alike to tell apart): the fitted lines
   within 0.02° of the true ones up to 140°, every peak named, a line alone. */
test('a sample displacement taken as a zero and a little of the cell: the lines where it puts them, every peak named (v631)', ()=>{
  for (const q of [PH.cubic, STO.cif]){
    const L = shiftedLines(q, { D: -0.15 }, MONO), { A } = refineAt(linePat(L.map(l=> l.tt), { lo: 20, hi: 140, w: 0.12, k2: false, seed: 3 }), q, MONO);
    assert.equal(A.shift.par, 'cz');
    assert.ok(A.shift.z < -0.12 && A.shift.z > -0.17 && Math.abs(A.shift.c) < 0.0005, JSON.stringify(A.shift));
    A.refl.forEach(r=> near(r.tt, L.find(l=> l.hkl.join() === r.hkl.join()).tt, 0.02, `(${r.hkl.join('')})`));
    assert.deepEqual(missed(onTicks(A, L)), []);
  }
});

/* No shift: nothing taken, the assignment the CIF's own, bit for bit (refinedAssign's but its
   shift sampleAssign's): a line alone, the doublet at Kα1 and at the Kα mean, the cubic,
   hexagonal and SrTiO₃ cells; the fixture's pattern at Kα1 (its Kα2 taken in); narrow lines whose
   tops a resolved doublet leaves at their Kα1 line, a shift found within the doublet's reach. Too
   few peaks named with confidence (two lines): none, said so. A shift beyond its bounds, within the doublet's reach (shiftOf), a peak left out
   of the fit (fitShift); the words under the table and the hkl's titles. */
test('no shift: nothing taken, the CIF\'s own assignment bit for bit; too few peaks; the bounds, the doublet\'s reach, a peak left out; the words (v631)', ()=>{
  const why = {};
  for (const [name, q] of [['cubic', PH.cubic], ['hexagonal', PH.hexagonal], ['SrTiO3', STO.cif]]) for (const [k2, lam, beam] of BEAMS){
    const { A, P } = refineAt(linePat(shiftedLines(q, {}, k2 ? K1 : lam).map(l=> l.tt), { lo: 20, hi: 140, w: 0.12, k2, seed: 3 }), q, lam), { shift, ...own } = A;
    assert.deepEqual(own, P, `${name}, ${beam}: the CIF's own`);
    why[name + ', ' + beam] = shift.why;
  }
  assert.deepEqual(Object.values(why), ['none', 'none', 'none', 'none', 'none', 'none', 'none', 'none', 'none'], JSON.stringify(why));
  const sc = readXrdmlScanText(new Uint8Array(xrdml(0))), fx = refineAt({ x: sc.x, y: sc.y }, STO.cif, K1), { shift: fs0, ...fxOwn } = fx.A;
  assert.deepEqual([fs0, fxOwn], [{ n: 7, why: 'none' }, fx.P], 'the fixture, Kα2 under its peaks, at Kα1');
  // A shift within the doublet's reach (narrow lines, their Kα1 peaks resolved at high angle).
  const nar = refineAt(linePat(shiftedLines(STO.cif, {}).map(l=> l.tt), { lo: 20, hi: 140, w: 0.06, k2: true, seed: 3, step: 0.005 }), STO.cif, K1).A.shift;
  assert.match(H.shiftHtml(nar), /^<p class="txt-meta xrd-shift">The CIF's cell kept: the shift found \(cell \+0\.0[0-6]\d % \(± 0\.0\d\d\)\) moves no peak beyond what a Kα doublet under it can\.<\/p>$/);
  // Two lines: two peaks named with confidence, three needed.
  const two = shiftedLines(STO.cif, { c: 0.01 }, MONO).filter(l=> l.tt < 36), T = refineAt(linePat(two.map(l=> l.tt), { lo: 20, hi: 40, w: 0.12, k2: false, seed: 3 }), STO.cif, MONO), { shift: tS, ...tOwn } = T.A;
  assert.deepEqual([tS, tOwn], [{ n: 2, why: 'few' }, T.P]);
  assert.equal(H.shiftHtml(tS), '<p class="txt-meta xrd-shift">The CIF\'s cell kept: 2 peaks named with confidence, 3 needed.</p>');
  // shiftOf on points made here: c 2.5 % beyond its bound; 0.05 % within the doublet's reach (r),
  // taken where there is none (r 0); none significant.
  const R0 = phaseReflections(prepOf(STO.cif, 'x.cif'), K1, 20, 140), noise = rng(9), pts = (c, z = 0)=> R0.map(q=> ({ x: M.shiftTt(q.tt, { c, z }) + 0.002*noise.n(), t: q.tt, s: 0.004 }));
  const big = M.shiftOf(pts(0.025), 0);
  assert.deepEqual([big.why, big.par, Math.abs(big.c - 0.025) < 1e-4], ['large', 'c', true]);
  assert.match(H.shiftHtml(big), /^<p class="txt-meta xrd-shift">The CIF's cell kept: the shift found \(cell \+2\.50\d % \(± 0\.00\d\)(, zero [+−]0\.00\d° \(± 0\.00\d\))?\) is beyond 2 % in the cell or 0\.5° in the zero\.<\/p>$/);
  assert.equal(M.shiftOf(pts(0, 0.6), 0).why, 'large', 'a zero beyond 0.5°');
  const small = pts(0.0005);
  assert.deepEqual([M.shiftOf(small, (KMEAN - K1)/K1).why, M.shiftOf(small, 0).why, M.shiftOf(small, 0).par], ['doublet', undefined, 'c']);
  assert.equal(M.shiftOf(pts(0), 0).why, 'none');
  assert.equal(H.shiftHtml({ n: 9, why: 'none' }), '<p class="txt-meta xrd-shift">The CIF\'s cell kept: no shift beyond 3 sd from its 9 peaks named with confidence.</p>');
  // A peak 0.3° off its line (a Kα2 peak named, its Kα1 one beyond its tolerance): left out of the fit.
  const odd = pts(0.004); odd[odd.length - 1] = { ...odd[odd.length - 1], x: odd[odd.length - 1].x + 0.3 };
  const F = M.fitShift(odd, ['c']);
  assert.deepEqual([F.n, odd.length - 1, Math.abs(F.c - 0.004) < 3*F.sd.c], [odd.length - 1, F.n, true]);
  assert.equal(M.fitShift(odd.slice(0, 2), ['c', 'z']), null, 'fewer than two points more than the parameters');
  // Taken: the words, and the hkl's titles with the CIF's 2θ.
  const L = shiftedLines(STO.cif, { c: 0.003, z: -0.05 }, MONO), { A } = refineAt(linePat(L.map(l=> l.tt), { lo: 20, hi: 140, w: 0.12, k2: false, seed: 3 }), STO.cif, MONO);
  assert.equal(H.shiftHtml(A.shift), `<p class="txt-meta xrd-shift">The cell shifted from the CIF's: cell +${(A.shift.c*100).toFixed(3)} % (± ${(A.shift.sd.c*100).toFixed(3)}), zero −${(-A.shift.z).toFixed(3)}° (± ${A.shift.sd.z.toFixed(3)}), from ${A.shift.n} peaks named with confidence.</p>`);
  const r1 = A.rows.find(r=> r.label === '(100)'), q1 = r1.refl[0];
  const t = tableOf([r1.pk], { peaks: [r1.pk], lines: M.linesOf(null, MONO) }, { fp: { K: 0.9, lambda: MONO }, A: { ...A, rows: [r1] } });
  assert.ok(t.includes(`<td title="Calculated 2θ, the cell shifted: ${q1.tt.toFixed(3)} (CIF ${q1.cif.tt.toFixed(3)})°">(100)</td>`), t);
  assert.ok(t.includes(H.shiftHtml(A.shift)), 'the shift under the rule');
});

/* v633: the cell's shift in the CSVs. crystallite_size.csv, a sample a row: the cell's Δd/d (%)
   and the zero (°) with their sds where the shift taken fitted them, the peaks named with
   confidence it rests on, "applied" or "not applied: " and why (the table's words); a sample of
   no CIF none. peaks.csv: each peak's reflections' 2θ at λ where the shifted cell puts them, and
   the CIF's (the same where none is taken; none with no CIF). crystallite_size_by_peak.csv, a
   row a reflection over every sample, each its own shift, has none of them. */
test('the cell\'s shift in the CSVs: crystallite_size.csv per sample, peaks.csv\'s 2θ of the reflections (v633)', ()=>{
  const run = L =>{ const f = linePat(L.map(l=> l.tt), { lo: 20, hi: 140, w: 0.12, k2: false, seed: 3 }), fp = { ...DEF, lambda: MONO }, pr = M.processingOf(f, M.smoothingOf(f.x, f.y, fp), fp, [], [], U);
    return { f, fp, pr, A: M.refinedAssign(f, pr, MONO, { file: 'x.cif', cif: STO.cif }) }; };
  const taken = run(shiftedLines(STO.cif, { c: 0.003, z: -0.05 }, MONO)), kept = run(shiftedLines(STO.cif, {}, MONO)), S = taken.A.shift, K = kept.A.shift;
  assert.deepEqual([S.why, S.par, K.why], [undefined, 'cz', 'none']);
  const rs = [taken, kept, kept], C = Object.fromEntries(tables('', { files: rs.map((r, k)=> ({ ...r.f, label: 's' + k })), procs: rs.map(r=> r.pr), fps: rs.map(r=> r.fp),
    asg: [taken.A, kept.A, null], m: null, norm: 'global', std: false }).map(e=> [e.name, e.text]));
  const rows = C['crystallite_size.csv'].trimEnd().split('\n').map(l=> l.split(';')), at = rows[0].indexOf('Cell_shift_percent');
  assert.deepEqual(rows[0].slice(at), ['Cell_shift_percent', 'Cell_shift_sd_percent', 'Zero_shift_deg', 'Zero_shift_sd_deg', 'Shift_peaks', 'Shift_status', 'Ka2_Rachinger']);
  assert.deepEqual(rows.slice(1).map(r=> r.slice(at, at + 6)), [
    [(S.c*100).toFixed(4), (S.sd.c*100).toFixed(4), S.z.toFixed(4), S.sd.z.toFixed(4), String(S.n), 'applied'],
    ['', '', '', '', String(K.n), `not applied: no shift beyond 3 sd from its ${K.n} peaks named with confidence`],
    ['', '', '', '', '', '']]);
  // Only the zero, or only the cell, taken: the other's cells empty; found beyond its bound: none, why said.
  assert.deepEqual(tables('', { files: [{ ...taken.f, label: 's' }], procs: [taken.pr], fps: [taken.fp], asg: [{ ...taken.A, shift: { ...S, par: 'z' } }], m: null, norm: 'global', std: false })[1].text.trimEnd().split('\n')[1].split(';').slice(at, at + 6),
    ['', '', S.z.toFixed(4), S.sd.z.toFixed(4), String(S.n), 'applied']);
  const big = { ...S, c: 0.025, why: 'large' };
  assert.equal(tables('', { files: [{ ...taken.f, label: 's' }], procs: [taken.pr], fps: [taken.fp], asg: [{ ...taken.A, shift: big }], m: null, norm: 'global', std: false })[1].text.trimEnd().split('\n')[1].split(';').slice(at, at + 6).join(';'),
    `;;;;${S.n};not applied: the shift found (cell +2.500 % (± ${(S.sd.c*100).toFixed(3)}), zero −${(-S.z).toFixed(3)}° (± ${S.sd.z.toFixed(3)})) is beyond 2 % in the cell or 0.5° in the zero`);
  // peaks.csv: the reflections' 2θ, shifted, and the CIF's.
  const pk = C['peaks.csv'], head = pk.split('\n')[0].split(';'), cells = (h, n)=> col(pk, head.indexOf(h)).slice(0, n), tt = (A, of)=> A.rows.map(r=> r.refl.map(q=> of(q).tt.toFixed(4)).join('/'));
  assert.deepEqual(head.slice(0, 5), ['Peak_2Theta_s0', 'Peak_Species_s0', 'Peak_hkl_s0', 'Peak_hkl_2Theta_s0', 'Peak_hkl_2Theta_CIF_s0']);
  const n0 = taken.A.rows.length, n1 = kept.A.rows.length;
  assert.deepEqual([cells('Peak_hkl_2Theta_s0', n0), cells('Peak_hkl_2Theta_CIF_s0', n0)], [tt(taken.A, q=> q), tt(taken.A, q=> q.cif)]);
  assert.ok(taken.A.rows.every(r=> r.refl.every(q=> q.cif && Math.abs(q.tt - q.cif.tt) > 0.01)), 'shifted');
  assert.deepEqual([cells('Peak_hkl_2Theta_s1', n1), cells('Peak_hkl_2Theta_CIF_s1', n1)], [tt(kept.A, q=> q), tt(kept.A, q=> q)]);
  assert.ok([...cells('Peak_hkl_2Theta_s2', n1), ...cells('Peak_hkl_2Theta_CIF_s2', n1)].every(v=> v === ''), 'no CIF');
  assert.ok(!/2Theta|shift/i.test(C['crystallite_size_by_peak.csv'].split('\n')[0]), 'none by peak');
});

/* v576: the samples' CIFs saved once each. A state holds each distinct text once (cifTexts) and
   each sample its file's name and its text's place there; read back whole, v575's states
   (each sample its text) too, a reference to no text none. A Rietveld card keeping the
   Scherrer state (xrd-model.js keptSlots): a file left out holds its CIF whole, one coming back
   goes into the pool (once), a pool made where there is none. */
test('the samples\' CIFs saved once each: the pool, read back, v575\'s states, a card switched to Rietveld (v576)', ()=>{
  const TET = { file: 'BaTiO3_tetra.cif', cif: TETRA_CIF }, OTHER = { file: 'other.cif', cif: STO.cif };
  const c = { perParams: [{}, {}, {}, {}, {}], manualPeaks: [[], [], [], [], []], removedPeaks: [[], [], [], [], []], cifs: [STO, TET, null, { ...STO }, OTHER], list: [],
    shared: { ...M.FIELD_DEF }, paramMode: M.modeDef(false), sizeBy: 'sample', norm: 'global' };
  const s = M.stateOf(c), json = JSON.stringify(s);
  assert.deepEqual([s.cif, s.cifTexts], [[{ file: 'SrTiO3.cif', ref: 0 }, { file: 'BaTiO3_tetra.cif', ref: 1 }, null, { file: 'SrTiO3.cif', ref: 0 }, { file: 'other.cif', ref: 0 }], [STO.cif, TETRA_CIF]]);
  assert.deepEqual(s.cifList, [{ file: 'SrTiO3.cif', ref: 0 }, { file: 'BaTiO3_tetra.cif', ref: 1 }, { file: 'other.cif', ref: 0 }], 'the list (v606): the samples\' CIFs, each once');
  assert.equal(json.split('data_SrTiO3').length - 1, 1, 'SrTiO3\'s text once, given three samples');
  const back = M.readState(JSON.parse(json), false, 5);
  assert.deepEqual(back.cifs, [STO, TET, null, STO, OTHER]);
  assert.deepEqual(Object.keys(M.stateOf({ ...c, cifs: [null, null, null, null, null] })).filter(k=> /^cif/.test(k)), ['cif'], 'no CIF, no pool');
  // v575's (each sample its text), read whole and saved pooled; a reference to no text, none.
  const v575 = { ...JSON.parse(json), cif: [STO, TET, null, STO, OTHER], cifTexts: undefined };
  assert.deepEqual(M.readState(v575, false, 5).cifs, [STO, TET, null, STO, OTHER]);
  const S = { std: false, shared: {}, paramMode: {}, panel: { sel: null, hov: null } };
  M.takeState(S, M.readState(v575, false, 5), 'global');
  const again = M.stateOf(S);
  assert.deepEqual([again.cif, again.cifList, again.cifTexts], [s.cif, s.cifList, s.cifTexts], 'saved again as this version saves it');
  assert.deepEqual(M.readState({ cif: [{ file: 'a', ref: 0 }, { file: 'b', ref: 2 }, { file: 'c', ref: '0' }, { file: 4, ref: 0 }, STO], cifTexts: ['data_a'] }, false, 5).cifs,
    [{ file: 'a', cif: 'data_a' }, null, null, null, STO], 'beyond the pool, not a place, no name: none');
  assert.deepEqual(M.readState({ cif: [{ file: 'a', ref: 0 }], cifTexts: 'data_a' }, false, 1).cifs, [null], 'a pool that is none');
  // Kept by a Rietveld card: held whole, back into the pool once; a pool made where it has none.
  const kept = JSON.parse(json), ks = XM.keptSlots('A1', kept)[3];
  assert.deepEqual([ks.out(kept.cif[1]), ks.out(null), ks.out(STO)], [TET, null, STO]);
  assert.deepEqual([ks.make(TET), ks.make({ ...STO, file: 'new.cif' }), ks.make(undefined), kept.cifTexts.length], [{ file: 'BaTiO3_tetra.cif', ref: 1 }, { file: 'new.cif', ref: 0 }, null, 2]);
  assert.deepEqual(ks.make({ file: 'q.cif', cif: 'data_q' }), { file: 'q.cif', ref: 2 });
  assert.deepEqual(kept.cifTexts, [STO.cif, TETRA_CIF, 'data_q']);
  const bare = { ...v575, cif: [null] }, kb = XM.keptSlots('A1', bare)[3];
  assert.deepEqual([kb.make(TET), bare.cifTexts], [{ file: 'BaTiO3_tetra.cif', ref: 0 }, [TETRA_CIF]]);
  assert.deepEqual(M.readState({ ...bare, cif: [kb.make(TET)] }, false, 1).cifs, [TET]);
});

/* v576: the names under the size chart by peak, the hkl alone, whole where v575's, the species
   before them, were cut in the middle ("BaTiO3 (101)/(110)" over the 80 px a name keeps). */
test('the size chart by peak: each reflection by its hkl alone, whole; its species its boxes\' colour (v576)', ()=>{
  const pk = (detPos, w)=> ({ pos: detPos, detPos, fwhmClassic: w });
  const procs = [{ peaks: [pk(32.4, 0.2), pk(46.5, 0.25)] }, { peaks: [pk(31.6, 0.2), pk(45.4, 0.25)] }];
  const lab = (p, l)=> ({ sp: p, rows: [0, 1].map(i=> ({ refl: [{ tt: 30 + 15*i, hkl: [1, 1, 0] }], label: l[i] })) });
  const A = [lab('SrTiO3', ['(110)', '(200)']), lab('BaTiO3', ['(101)/(110)', '(002)/(200)'])];
  A.forEach((a, k)=> a.rows.forEach((r, i)=> { r.pk = procs[k].peaks[i]; }));
  const fp = { K: 0.9, lambda: 1.540598 }, rows = sizeRowsOf('peak', [{ name: 'a', label: 'a' }, { name: 'b', label: 'b' }], A, procs, [fp, fp], null);
  assert.deepEqual(rows.map(r=> [r.label, r.name, r.sp]), [['(110)', 'SrTiO3 (110)', 0], ['(200)', 'SrTiO3 (200)', 0], ['(101)/(110)', 'BaTiO3 (101)/(110)', 1], ['(002)/(200)', 'BaTiO3 (002)/(200)', 1]]);
  const mctx = { measureText: t => ({ width: t.length*5.5 }) }, fit = U.barNames(mctx, rows.map(r=> r.label), 445, 55);
  assert.deepEqual(fit.labels, rows.map(r=> r.label), 'none cut');
  assert.deepEqual(M.sizeSeries(rows, M.speciesOf(A)).map(m=> [m.name, m.color]), [['SrTiO3', '#e05f8a'], ['BaTiO3', '#2bb5a8']], 'the species, a colour each, in the legend');
});

test('the words: the warnings under the table, the chips, the note under the chart, a sample\'s CIF, labels escaped', ()=>{
  assert.deepEqual([H.fmtMeanStd(12.345, 1.26, 3), H.fmtMeanStd(12.345, 1.26, 1), H.fmtMeanStd(NaN, 1, 3), H.fmtMeanStd(5, NaN, 2)], ['12.3 ± 1.3', '12.3', '—', '5.0']);
  assert.deepEqual([H.fmtPar(0.01234, 0.00056), H.fmtPar(123.4, 12), H.fmtPar(0.012345678, NaN), H.fmtPar(NaN, 1)], ['0.01234 ± 0.00056', '123 ± 12', '0.01235', '—']);
  assert.deepEqual([H.fmtCell(12.34), H.fmtCell(Infinity)], ['12.3', '—']);
  assert.equal(H.belowInstrHtml(1), '<div class="alert warn">⚠ 1 peak is narrower than the instrumental width at its angle, which is not physically possible: the standard is likely unsuitable. It is left out of the sizes.</div>');
  assert.match(H.belowInstrHtml(2), /2 peaks are narrower .* at their angles, .* They are left out/);
  assert.match(H.belowInstrHtml(2, true), /2 peaks are narrower in Kα₁ than .* They are left out of the Kα₁ sizes\.<\/div>$/);
  assert.equal(H.outsideStdHtml(1, [29, 51, 30, 50]), '<div class="alert warn">⚠ 1 peak lies beyond the standard\'s peaks (30.00–50.00°) by more than its width: there the instrumental width is extrapolated, not measured.</div>');
  assert.match(H.outsideStdHtml(3, [29, 51, 30, 50]), /3 peaks lie .* by more than their width/);
  // The table's warnings, from the sample's sizes; (v649) the line of the lines under it, before them.
  const st = { dblMean: 20, dblStd: 2, dblN: 3, dblBelow: 2, dblOutside: 1, dblSpan: [29, 51, 30, 50] }, fp0 = { K: 0.9, lambda: 1.540598 };
  const pk = { pos: 32, detPos: 32, height: 0, fwhmClassic: 0.3 }, pr0 = { peaks: [pk], lines: M.linesOf(null, NaN) }, P0 = mm => M.pipesOf(pr0, fp0, mm, null, null);
  const t = H.peakTableHtml([pk], { std: false, fp: fp0, picked: null, st, pr: pr0, P: P0(null) }, { ...U, X_SVG: n => `[x${n}]` });
  assert.equal(cells(t)[0][2], '0.0%', 'heights all 0: 0 %, as peaks.csv writes them (v568; a dash to v567)');
  assert.ok(t.endsWith(`<div class="size-summary">Mean crystallite size: <b>20.0 ± 2.0 nm</b></div><p class="txt-meta xrd-lines">${U.esc(M.LINES_WHY.none)}.</p>` + H.belowInstrHtml(2) + H.outsideStdHtml(1, st.dblSpan)));
  assert.ok(t.includes('<button class="peak-del is-danger idle-dim" data-det="32" data-manual="0" title="Remove peak">[x13]</button>'));
  // With the standard: the corrected size alone (v649: to v648 beside the raw one), ⚠ where the
  // peak is narrower than the instrument.
  const m = M.instrModelOf([{ pos: 30, fwhm: 0.35, fwhmSig: 0.01 }]);
  const tc = H.peakTableHtml([{ ...pk, height: 1, manual: true }, { pos: 50, detPos: 50, height: 2, fwhmClassic: 0.5 }], { std: false, fp: fp0, picked: null, st: { ...st, dblBelow: 0, dblOutside: 0 }, pr: pr0, P: P0(m) }, U);
  const D = (b, tt)=> H.fmtCell(M.scherrerD(b, tt, 0.9, 1.540598));
  assert.deepEqual(cells(tc), [['1', '32.000', '50.0%', '0.300', '⚠'], ['2', '50.000', '100.0%', '0.500', D(Math.sqrt(0.5**2 - 0.35**2), 50)]]);
  assert.ok(tc.includes('<td title="Narrower than the instrumental width at this angle">⚠</td>') && tc.includes('<tr class="peak-row manual-peak"'));
  // The chips (v575): none with no sample with a CIF; by peak disabled with no peak assigned.
  assert.equal(H.sizeChipsHtml(0, false, 'sample'), '');
  assert.equal(H.sizeChipsHtml(1, false, 'sample'), '<button type="button" class="mode-chip plot-chip is-on" data-size-by="sample" title="Crystallite size by sample">by sample</button>'
    + '<button type="button" class="mode-chip plot-chip" data-size-by="peak" disabled title="No peak is assigned to a reflection of its sample\'s CIF">by peak</button>');
  // The note under the chart: the samples with no CIF, not charted, the labels escaped.
  const evil = `"'><i data-x=1></i>`;
  assert.equal(H.sizeNoteHtml(['a', evil], U), `Not charted, no CIF: a, &quot;&#39;&gt;&lt;i data-x=1&gt;&lt;/i&gt;.`);
  assert.equal(H.sizeNoteHtml([], U), '', 'every sample with a CIF: none');
  // A sample's CIF in the table: each peak's hkl (several together; a negative index barred),
  // unassigned where none; the mean its species', the rule and the peaks it leaves out in grey.
  const A = { sp: evil, rows: [{ refl: [{ tt: 31.99 }, { tt: 32.04 }], label: '(110)/(101)' }, { refl: [{ tt: 50 }], label: '(1-10)' }] };
  const st0 = { ...st, dblBelow: 0, dblOutside: 0 }, fp1 = { K: 0.9, lambda: 1.5406 };
  const ta = H.peakTableHtml([pk, { ...pk, pos: 50, detPos: 50 }], { std: false, fp: fp1, picked: null, st: st0, pr: pr0, P: P0(null), A: { ...A, rows: [A.rows[0], { refl: [], label: '' }] } }, U);
  assert.deepEqual(cells(ta).map(r=> r[2]), ['(110)/(101)', 'unassigned']);
  assert.ok(ta.includes('<td title="Calculated 2θ: 31.990, 32.040°">(110)/(101)</td>') && ta.includes('<td class="xrd-unassigned">unassigned</td>'));
  assert.ok(ta.includes('Mean crystallite size, &quot;&#39;&gt;&lt;i data-x=1&gt;&lt;/i&gt;: <b>'));
  assert.ok(noLines(ta).endsWith('<p class="txt-meta xrd-hkl-rule">hkl: the reflections of &quot;&#39;&gt;&lt;i data-x=1&gt;&lt;/i&gt; at λ 1.5406 Å within 1.5 FWHM of a peak\'s 2θ, 0.1° at least; 1 of 2 peaks unassigned, left out of its sizes.</p>'));
  const tb = H.peakTableHtml([pk, { ...pk, pos: 50, detPos: 50 }], { std: false, fp: fp1, picked: null, st: st0, pr: pr0, P: P0(null), A }, U);
  assert.ok(tb.includes('<td title="Calculated 2θ: 50.000°">(1<span class="hkl-bar"><span class="hkl-sign">-</span>1</span>0)</td>'));
  assert.ok(/at least\.<\/p>$/.test(noLines(tb)), 'every peak assigned: no count');
  // The card's CIFs in its phases' list (v606; to v605 a selector's options): the sample's
  // chosen by its round button, named and titled; the ×'s title; no row selected; (v617)
  // None first, its own round button, on for a sample with no CIF, no download, no ×, none with no
  // CIF; with no sample, none to choose (each round button disabled).
  const TET = { file: 'BaTiO3_tetra.cif', cif: TETRA_CIF }, rows = M.cifPhases([STO], [{ ...TET }, null]);
  const html = phaseRowsHtml(rows, { p: 'xrdA4', ...H.cifRows({ ...TET }, 2), dlIcon: U.DL_SVG, xIcon: U.X_SVG });
  const PICK = 'The sample\'s CIF: its species, whose reflections name its peaks and by which the Results chart its sizes; None, no species';
  const radios = h => [...h.matchAll(/<input type="radio" name="xrdA4Pick" data-pick="(-?\d)"( checked)?( disabled)? title="([^"]+)" aria-label="([^"]+)">/g)].map(m=> [m[1], !!m[2], !!m[3], m[4] === PICK, m[5]]);
  assert.deepEqual(radios(html), [['-1', false, false, true, 'This sample\'s CIF: None'], ['0', false, false, true, 'This sample\'s CIF: SrTiO3'], ['1', true, false, true, 'This sample\'s CIF: BaTiO3']]);
  assert.ok(!/is-sel| disabled/.test(html) && html.includes('<button class="peak-del is-danger idle-dim rv-del" data-del="0" title="Remove the CIF: the samples that have it are left with None" aria-label="Remove SrTiO3">'));
  // (v629: each its key, its ticks' colour, by its place in the list; to v628 none)
  assert.deepEqual([...html.matchAll(/<span class="rv-key" style="background:([^"]+)"><\/span><span class="rv-cif-f">([^<]+)/g)].map(m=> [m[1], m[2]]), [['#e05f8a', 'SrTiO₃'], ['#2bb5a8', 'BaTiO₃']]);
  const noneRow = html.slice(0, html.indexOf('</div>') + 6);
  assert.ok(noneRow.startsWith('<div class="rv-cif rv-cif-none" data-sel="-1" tabindex="-1" aria-haspopup="menu" title="None: the sample has no species; its peaks are listed, not named, and the Results do not chart it">')
    && noneRow.endsWith('<span class="rv-cif-f">None</span></div>') && !/data-dl|data-del/.test(noneRow), noneRow);
  assert.deepEqual(radios(phaseRowsHtml(rows, { p: 'xrdA4', ...H.cifRows(null, 2), dlIcon: U.DL_SVG, xIcon: U.X_SVG })).map(r=> r[1]), [true, false, false], 'no CIF: None');
  assert.deepEqual(radios(phaseRowsHtml(rows, { p: 'xrdA4', ...H.cifRows(null, 0), dlIcon: U.DL_SVG, xIcon: U.X_SVG })).map(r=> r[2]), [true, true, true], 'no sample: none to choose');
  assert.equal(phaseRowsHtml([], { p: 'xrdA4', ...H.cifRows(null, 2), dlIcon: U.DL_SVG, xIcon: U.X_SVG }), '', 'no CIF in the list: no None row either');
  // The Caglioti box with no standard, no peaks, too few peaks, peaks at too few angles, an exact fit, a curve dropping to zero.
  assert.match(H.cagliotiHtml(null, 0).box, /No standard loaded: no instrumental correction/);
  assert.match(H.cagliotiHtml({ pts: [], fit: null }, 1).box, /No peaks: no instrumental correction/);
  // (not fitted: a compact warning, v571: to v570 a grey note, X15)
  assert.match(H.cagliotiHtml(M.instrModelOf([{ pos: 30, fwhm: 0.1 }]), 1).box, /<div class="alert warn compact">⚠ Not fitted: it needs 3 peaks or more\./);
  assert.match(H.cagliotiHtml(M.instrModelOf([{ pos: 30, fwhm: 0.1 }]), 1).box, /Peaks: <b>1<\/b>, 2θ 30.00°.*it needs 3 peaks or more\. The instrumental width is the peak's FWHM at every angle/);
  assert.match(H.cagliotiHtml({ pts: [{ x: 30, b: 0.1 }, { x: 30, b: 0.2 }, { x: 50, b: 0.2 }], fit: null }, 1).box, /it needs peaks at 3 angles or more, and these 3 lie at 2\. The instrumental width is interpolated between the peaks/);
  const th = tt => tt/2*Math.PI/180, exact = M.instrModelOf([30, 50, 70].map(tt=> ({ pos: tt, fwhm: 0.1 + tt/1000, fwhmSig: 0.01 })));
  assert.match(H.cagliotiHtml(exact, 1).box, /Exact through its 3 peaks: no degree of freedom left/);
  assert.ok(!/R²|χ²<sub>red/.test(H.cagliotiHtml(exact, 1).box));
  const drop = { pts: [20, 40, 60].map(tt=> ({ x: tt, th: th(tt), b: 0.1 })), fit: { uvw: [0.01, -0.01, 0.001], se: [0, 0, 0], dof: 1, weighted: false, s: 0.001, r2: 0.9, rms: 0.001, maxRes: 0.002 } };
  assert.equal(H.cagliotiHtml(drop, 1).alert, '<div class="alert warn">⚠ The fitted FWHM² drops to zero inside the standard\'s range: there the curve is not physical, and no correction is made.</div>');
  assert.match(H.cagliotiHtml(drop, 1).box, /title="Unweighted: no counting uncertainty for the widths\. Residual standard error on FWHM²: 0\.0010 °² \(1 degree of freedom\)"/);
});

/* =========================================================
   THE CARD'S WIRING, WORKED OUT (v561)
========================================================= */
const UPDATE = !!process.env.UPDATE_GOLDEN || process.env.npm_lifecycle_event === 'test:update';
const GOLDEN = new URL('./golden/peaksmodel.json', import.meta.url);
const show = v => typeof v === 'number' ? (Object.is(v, -0) ? '-0' : String(v)) : v;
export const canon = v => JSON.stringify(v, function(k, x){ const o = this[k];
  if (typeof o === 'number') return '#' + show(o);
  if (typeof o === 'function') return 'fn';
  if (ArrayBuffer.isView(o)) return Array.from(o, show);
  return x; });
// An array by a digest of its numbers, as a page of stubs records a plot's.
export const dg = a => a == null ? String(a) : sha(canon(Array.from(a))).slice(0, 16);
const normOf = v => v === 'local' || v === 'none' ? v : 'global';

test('the fields: a value typed, the store, a width\'s hint, the λ preset', ()=>{
  assert.deepEqual(Object.values(M.fieldInputs(true)), ['Smooth', 'BlWin', 'PkHeight', 'PkProm', 'PkDist']);
  assert.deepEqual(Object.keys(M.fieldInputs(false)), ['smoothPts', 'snipPts', 'pkHeight', 'pkProm', 'pkDist', 'K', 'lambda']);
  // Each field's least (its numeric field's rule, utils.js numField).
  assert.deepEqual(M.FIELD_MIN, { smoothPts: 0, snipPts: 1, pkHeight: 0, pkProm: 0, pkDist: 0, K: 1e-6, lambda: 1e-6 });
  // A value typed, at its least (the widths' points, v608: to v607 a width in °2θ kept exact as
  // its field showed it); a field emptied, or holding no number (v619: '2abc' too), the default.
  assert.deepEqual([M.fieldIn('snipPts', '6'), M.fieldIn('snipPts', '0'), M.fieldIn('snipPts', ''), M.fieldIn('smoothPts', '12,5')], [6, 1, 400, 12.5]);
  assert.deepEqual([M.fieldIn('pkHeight', '-3'), M.fieldIn('K', 'x'), M.fieldIn('pkDist', '2abc'), M.fieldIn('pkDist', '1.234,5')], [0, 0.9, 0.3, 0.3]);
  // Into the store: the shared value under all, the sample's own under one; with no file,
  // every value shared (those a file loaded takes); (v649) no box.
  const S = { paramMode: M.modeDef(false), shared: { ...M.FIELD_DEF }, perParams: [] };
  const vals = { smoothPts: 8, snipPts: 200, pkHeight: 4, pkProm: 2, pkDist: 0.2, K: 1, lambda: 1.5 };
  M.takeInputs(S, 1, vals, 2);
  assert.deepEqual([0 in S.perParams, S.perParams[1]], [false, { pkHeight: 4, pkProm: 2, pkDist: 0.2 }]);
  assert.deepEqual([S.shared.smoothPts, S.shared.snipPts, S.shared.K, 'blOn' in S.shared, S.shared.pkHeight], [8, 200, 1, false, 5]);
  S.paramMode.blWin = 'per'; M.takeInputs(S, 0, vals, 2);
  assert.deepEqual(S.perParams[0], { snipPts: 200, pkHeight: 4, pkProm: 2, pkDist: 0.2 });
  M.takeInputs(S, 0, { ...vals, pkHeight: 9 }, 0);
  assert.deepEqual([S.shared.pkHeight, S.perParams[0].pkHeight], [9, 4], 'no file: the shared values');
  // (v649) K alone changes the sizes and nothing else: λ may change the lines Rachinger takes off.
  assert.deepEqual([...M.SIZE_ONLY], ['K']);
  // The hints (v608): the °2θ a width's points span at the step on show, two digits in the
  // field and four in its title; off, none, nothing with no step.
  assert.deepEqual(M.widthHint('Smooth', '10', 0.01, 'a<b'), { t: '≈ 0.1°', tip: '0.1° across at the step of a<b, 0.01°' });
  assert.deepEqual(M.widthHint('Smooth', '0', 0.01, 'a'), { t: 'off', tip: 'No smoothing' });
  assert.deepEqual(M.widthHint('BlWin', '250', 0.0130021, 'a'), { t: '≈ 3.3°', tip: '3.251° across, 125 points on each side at the step of a, 0.013°' });
  assert.deepEqual(M.widthHint('BlWin', '1,5', 0.02, 'a'), { t: '≈ 0.03°', tip: '0.03° across, 1 point on each side at the step of a, 0.02°' });
  assert.deepEqual([M.widthHint('BlWin', '0', 0.02, 'a'), M.widthHint('Smooth', 'x', 0.02, 'a'), M.widthHint('Smooth', '1', NaN, undefined)],
    [{ t: '', tip: '' }, { t: '', tip: '' }, { t: '', tip: '' }]);
  const OPTS = ['1.540598', '1.541838', '1.544426', '0.709317', '1.789010', '2.289760', 'custom'];
  assert.deepEqual(['1.540598', '1,5406', '1.78901', '1.6', '', 'x'].map(t=> M.presetOf(t, OPTS)), ['1.540598', '1.540598', '1.789010', 'custom', 'custom', 'custom']);
  // The processing's keys: by the arrays' own numbers, the widths (v649: the SNIP's always, a box
  // of before off or not), the peak search and the peaks by hand, the lines Rachinger takes off.
  const ids = new Map(), idOf = o => o == null ? '-' : ids.get(o) || (ids.set(o, ids.size + 1), ids.size);
  const f = { x: [1, 2], y: [3, 4] }, pr = { ...DEF, blOn: false }, cu = M.linesOf(null, 1.540598), one = M.linesOf(null, 1.2);
  assert.deepEqual(M.procKeys(f, pr, [30.5], null, idOf, one), { k1: '1|2|20|400', k2: '1|2|20|400|-|5|3|0.3|30.5||one' });
  assert.equal(M.procKeys({ ...f, varMul: [1] }, DEF, [], [20, 21], idOf, cu).k2, '1|2|20|400|3|5|3|0.3||20,21|1.540598,1.544426,0.5');
});

test('the plot: its curves and marks and their colours; the Results\' stack, the size chart\'s layout', ()=>{
  const x = axis(20, 0.02, 1001), y = x.map(t=> gauss(t, 30, 800, 0.4) + gauss(t, 30.005, 1, 0.4) + gauss(t, 35, 400, 0.6) + 100);
  const f = { x, y }, pr = { ...DEF, smoothPts: 3 };
  const proc = M.processingOf(f, M.smoothingOf(x, y, pr), pr, [30, 33], [35], U);
  const D = M.anaOf(f, proc, U), mx = U.maxArr(proc.smoothed);
  assert.equal(D.mx, mx);
  assert.deepEqual([D.raw, D.smoothed], [y.map(v=> v/mx), proc.smoothed.map(v=> v/mx)]);
  assert.deepEqual([D.dense.length, D.dense[0], D.dense[D.dense.length - 1]], [10010, 20, x[1000]]);
  assert.deepEqual(D.base, U.interpLinear(x, proc.baseline, D.dense).map(v=> v/mx));
  assert.equal(D.ka1, null, 'no lines known: no Kα₁ curve');
  // (v649) Where a Kα₂ is taken off: the Kα₁ curve on the baseline, over the same max.
  const p2 = M.processingOf(f, M.smoothingOf(x, y, pr), pr, [], [], U, M.linesOf(null, 1.540598)), D2 = M.anaOf(f, p2, U);
  assert.deepEqual(D2.ka1, p2.ka1.map((v, j)=> (v + p2.baseline[j])/mx));
  // Each kept peak once (the manual one at the detected 30 drawn once), the removed one none;
  // its FWHM's marker at half its height over the baseline.
  assert.deepEqual(D.peakMarks, [{ pos: 30 }, { pos: 33 }]);
  const gm = M.fwhmGeom(x, proc.subtracted, proc.peaks[0].idx);
  assert.deepEqual(D.fwhmMarks[0], { pos: 30, x0: gm.xl, x1: gm.xr, y: (proc.baseline[gm.idx] + gm.half)/mx });
  // The colours: the peak picked white, hovered bright, the others green; their FWHM markers red alike.
  assert.deepEqual([M.nearestOf([30, 33], 30.5), M.nearestOf([30, 33], 31.6), M.nearestOf([30, 33], null), M.nearestOf([], 3), M.nearestOf([30, NaN, 30.2], 30.15)], [0, -1, -1, -1, 2]);
  assert.deepEqual(M.markStyles([30, 33, 36], [30, 36], 33.1, 36), { peaks: [[M.PEAK_BASE, 1], [M.PEAK_SEL, 1.8], [M.PEAK_HOVER, 1.8]], fwhm: [[M.FWHM_BASE, 2.2], [M.FWHM_HOVER, 4]] });
  assert.deepEqual(M.markStyles([30], [30], 30, 30), { peaks: [[M.PEAK_SEL, 1.8]], fwhm: [[M.FWHM_SEL, 4]] });
  assert.deepEqual([M.toggled(null, 30), M.toggled(30, 30), M.toggled(30, 31)], [30, null, 31]);
  // The guide of a peak being placed: from the middle, a point a key, within the plot's range.
  assert.deepEqual([M.nudge(x, 20, 40, null, 1), M.nudge(x, 20, 40, 1000, 1), M.nudge(x, 25, 30, 0, -1), M.nudge(x, 30, 25, 400, 1), M.nudge(x, 30, 25, 600, -1)], [501, 1000, 250, 401, 500]);
  // The stack: each pattern over the largest (global), its own (local), none; offset down.
  const fs = [{ x: [1, 2, 3] }, { x: [2, 3, 4, 5] }, { x: [0, 9] }], curves = [[1, 4, 2], [2, 8, 1, 0], null];
  assert.deepEqual(M.stackShown(fs, curves), [0, 1]);
  const g = M.stackOf(fs, curves, [0, 1], 'global', U);
  assert.deepEqual(g.range, [1, 5, -1.1, 1.1]);
  assert.deepEqual(g.traces.map(t=> [t.k, t.norm1, t.y]), [[0, [0.125, 0.5, 0.25], [0.125 + 0 + 0.05, 0.5 + 0.05, 0.25 + 0.05]], [1, [0.25, 1, 0.125, 0], [0.25 - 1.1 + 0.05, 1 - 1.1 + 0.05, 0.125 - 1.1 + 0.05, 0 - 1.1 + 0.05]]]);
  assert.deepEqual(M.stackOf(fs, curves, [0, 1], 'local', U).traces[0].norm1, [0.25, 1, 0.5]);
  const none = M.stackOf(fs, curves, [0, 1], 'none', U);
  assert.deepEqual([none.range, none.traces[1].y[1]], [[1, 5, -8.8, 8.8], 8 - 8.8 + 0.4]);
  assert.deepEqual(M.stackOf(fs, curves, [], 'global', U).range, [0, 1, -0, 1.1]);
  // The size chart: its labels, the room over the boxes, the pair's offsets, those under the chips.
  assert.deepEqual([M.sizeLab(12.345, 1.26), M.sizeLab(12.345, NaN)], ['12.3±1.3', '12.3']);
  const box = { q1: 10, med: 11, q3: 12, lo: 9, hi: 13, out: [20] };
  const rows = [{ label: 'a', sp: 0, dblBox: box, dblMean: 11, dblStd: 1, ka1Box: box, ka1Mean: 15, ka1Std: NaN }, { label: 'bb', sp: 0, dblBox: null }];
  const SER = M.sizeSeries(rows, ['X']), measure = t => t.length*6;
  const L = M.barLayout(rows, SER, { labels: ['a', 'bb'], sin: 0.5 }, measure, 520, 340);
  assert.deepEqual([L.n, L.bottom, L.mTop, L.gap, L.plotH, L.hw, L.offOf(0), L.offOf(1)], [2, 32, 15, 6, 293, 16, -17, 17]);
  assert.equal(L.frac, 1 - (6 + 48 + 6)/293);
  assert.deepEqual(L.under, [{ x: 1, dx: -17, top: 20, w: 48 }, { x: 1, dx: 17, top: 20, w: 24 }]);
  const one = M.barLayout(rows.slice(0, 1).map(r=> ({ ...r, ka1Box: null })), M.sizeSeries([{ sp: 0, dblBox: box }], ['X']), { labels: ['a'], sin: 0 }, measure, 120, 100);
  assert.deepEqual([one.hw, one.offOf(0), one.frac], [Math.min(16, (120 - 75)/2*0.3), 0, 0.5]);
  // Two species (v575): each row its own species' pair, at the same offsets.
  const two = [rows[0], { label: 'c', sp: 1, dblBox: box, dblMean: 12, dblStd: NaN, ka1Box: box, ka1Mean: 16, ka1Std: NaN }];
  const L2 = M.barLayout(two, M.sizeSeries(two, ['X', 'Y']), { labels: ['a', 'c'], sin: 0 }, measure, 520, 340);
  assert.deepEqual(L2.under.map(u=> [u.x, u.dx]), [[1, -17], [1, 17], [2, -17], [2, 17]]);
  assert.deepEqual([M.barYmax([20, 10], 0.8, 0), M.barYmax([20], 0.5, 0), M.barYmax([20], 0.9, 99)], [25, 40, 99]);
  assert.deepEqual(M.sizeDlNames('C - ', 'peak'), { csv: 'C - crystallite_size.csv,C - crystallite_size_by_peak.csv', svg: 'C - XRPD_crystallite_size_by_peak.svg' });
  assert.equal(M.sizeDlNames('', 'sample').svg, 'XRPD_crystallite_size.svg');
});

/* v629: the hkl ticks of a sample's CIF on its plot, as the Rietveld card draws them before a
   refinement (one code: xrd-rv-model.js tickFrame and drawTicks). The fixture's pattern, its
   peaks assigned to the SrTiO₃ CIF's reflections and then to the tetragonal one's: a tick at each
   reflection in the scan where the assignment puts it (its 2θ at λ, at Kα1 and at the Kα mean),
   each assigned peak's reflections among them; a row under the pattern (0 to 1), the plot's range
   down to its foot; in the CIF's colour, its key's in the list (by its place there), named by its
   phase; none with no CIF, the range as without ticks. Drawn on a plot by the Rietveld card's
   code, a segment a reflection from the row's foot to its top. */
test('the plot\'s hkl ticks: a sample with a CIF, at its assignment\'s reflections, in its CIF\'s colour; none with no CIF; the CIF changed, the ticks with it; drawn by the Rietveld card\'s code (v629)', ()=>{
  const sc = readXrdmlScanText(new Uint8Array(xrdml(0))), f = { x: sc.x, y: sc.y }, [lo, hi] = [sc.x[0], sc.x.at(-1)];
  const TET = { file: 'BaTiO3_tetra.cif', cif: TETRA_CIF };
  const assign = (q, lam)=>{ const fp = { ...DEF, lambda: lam }, pr = M.processingOf(f, M.smoothingOf(f.x, f.y, fp), fp, [], [], U); return M.sampleAssign(f, pr, lam, q); };
  // The card's list: SrTiO₃ first, the tetragonal one a sample's beside it; each its place's colour, its key's.
  const list = [STO], cifs = [STO, { ...TET }, null];
  assert.deepEqual(M.cifPhases(list, cifs).map(q=> [q.id, q.prep.name, q.color]), [[0, 'SrTiO3', '#e05f8a'], [1, 'BaTiO3', '#2bb5a8']]);
  assert.deepEqual([M.cifColor(list, cifs, STO), M.cifColor(list, cifs, { ...TET }), M.cifColor(list, cifs, null), M.cifColor([], [], STO)], ['#e05f8a', '#2bb5a8', '', '']);
  // (v631: the card's own palette, CIF_COLORS, by the species' place in the list; two CIFs of one
  // phase one species, one colour; the Rietveld card's own, PHASE_COLORS, apart)
  assert.deepEqual(M.cifPhases([STO, { file: 'other.cif', cif: STO.cif.replace('data_', 'data_x') }, { ...TET }], []).map(q=> q.color), ['#e05f8a', '#e05f8a', '#2bb5a8']);
  assert.deepEqual([...M.cifColors(M.cifPhases([{ ...TET }, STO], []))], [['BaTiO3', '#e05f8a'], ['SrTiO3', '#2bb5a8']]);
  assert.deepEqual(M.CIF_COLORS.filter(c=> PHASE_COLORS.includes(c)).length < M.CIF_COLORS.length, true);
  for (const lam of [K1, 1.541838]){
    const A = assign(STO, lam), T = M.anaTicks(f, A, '#e05f8a'), want = phaseReflections(prepOf(STO.cif, STO.file), lam, lo, hi).map(r=> r.tt);
    assert.equal(T.groups.length, 1, `λ ${lam}: one row`);
    assert.deepEqual(T.groups[0], { name: 'SrTiO3', color: '#e05f8a', tt: want }, `λ ${lam}: the CIF's reflections in the scan, at λ`);
    assert.deepEqual(T.groups[0].tt, A.refl.map(r=> r.tt).filter(t=> t <= hi), `λ ${lam}: where the assignment puts them`);
    const named = A.rows.filter(r=> r.refl.length);
    assert.ok(named.length >= 6 && named.every(r=> r.refl.every(q=> q.tt > hi || T.groups[0].tt.includes(q.tt))), `λ ${lam}: each named peak's reflections ticked`);
    assert.deepEqual([T.fr, T.range.map(v=> +v.toFixed(9))], [tickFrame(0, 1, 1), [lo, hi, -0.105, 1.1]], `λ ${lam}: a row under the pattern, the range down to its foot`);
  }
  // λ the Kα mean: a reflection whose Kα1 2θ the scan takes and its 2θ at λ past its end, not ticked.
  const last = phaseReflections(prepOf(STO.cif, STO.file), K1, lo, hi).at(-1), cut = { x: [lo, last.tt + 0.02], y: [0, 0] };
  const Am = M.sampleAssign(cut, { peaks: [] }, 1.541838, STO), Tm = M.anaTicks(cut, Am, '');
  assert.deepEqual([Am.refl.at(-1).hkl, Am.refl.at(-1).tt > cut.x[1], Tm.groups[0].tt.length], [last.hkl, true, Am.refl.length - 1]);
  // No CIF: no tick, the range as before.
  assert.deepEqual(M.anaTicks(f, null, ''), { groups: [], fr: tickFrame(0, 1, 0), range: [lo, hi, 0, 1.1] });
  // The CIF changed: the tetragonal one's reflections, its colour, its name.
  const At = assign({ ...TET }, K1), Tt = M.anaTicks(f, At, M.cifColor(list, cifs, { ...TET }));
  assert.deepEqual(Tt.groups, [{ name: 'BaTiO3', color: '#2bb5a8', tt: phaseReflections(prepOf(TETRA_CIF, TET.file), K1, lo, hi).map(r=> r.tt) }]);
  assert.ok(Tt.groups[0].tt.length > M.anaTicks(f, assign(STO, K1), '').groups[0].tt.length, 'more lines: the tetragonal cell splits the cubic ones');
  // Drawn as the Rietveld card draws its own: a segment a reflection, the row's foot to its top, in
  // its colour, 1.2 px, named by the phase.
  const segs = [], plot = { segments: (xs, ys, color, width, meta)=> segs.push({ xs, ys, color, width, meta }) };
  // (v631: the Scherrer card's over its peaks' lines, front)
  drawTicks(plot, [{ name: 'BaTiO3', color: '#2bb5a8', tt: [30, 40] }], Tt.fr, true);
  assert.deepEqual(segs.map(q=> ({ ...q, ys: q.ys.map(v=> +v.toFixed(9)) })), [{ xs: [30, 30, 40, 40], ys: [-0.065, -0.02, -0.065, -0.02], color: '#2bb5a8', width: 1.2, meta: { label: 'BaTiO3', key: 'ticks/BaTiO3', front: true } }]);
  segs.length = 0; drawTicks(plot, [], tickFrame(0, 1, 0));
  assert.deepEqual(segs, [], 'no row, nothing drawn');
});

test('the state changed: a chip switched, peaks removed and placed, the per-sample arrays, a state taken', ()=>{
  const Q = { file: 'a.cif', cif: 'data_a' };
  const mk = ()=> ({ std: false, paramMode: M.modeDef(false), shared: { ...M.FIELD_DEF }, perParams: [{ snipPts: 100 }, undefined, {}],
    manualPeaks: [[30], [], [40, 41]], removedPeaks: [[], [33], []], cifs: [Q, null, null], list: [], panel: { sel: 3, hov: 4 }, processed: [1] });
  // To one: every sample from the value on show; to all, theirs the one on show's (v649: the
  // baseline's width alone, its box gone).
  const S = mk(), cur = { ...DEF, snipPts: 300 };
  assert.equal(M.switchMode(S, 'blWin', cur, 3), 'per');
  assert.deepEqual(S.perParams, [{ snipPts: 300 }, { snipPts: 300 }, { snipPts: 300 }]);
  assert.equal(M.switchMode(S, 'blWin', { ...cur, snipPts: 350 }, 3), 'shared');
  assert.deepEqual([S.shared.snipPts, 'blOn' in S.shared], [350, false]);
  M.switchMode(S, 'pkHeight', { ...cur, pkHeight: 7 }, 3);
  assert.deepEqual([S.paramMode.pkHeight, S.shared.pkHeight], ['shared', 7]);
  M.switchMode(S, 'N', { ...cur, smoothPts: 30 }, 2);
  assert.deepEqual([S.perParams[0].smoothPts, S.perParams[1].smoothPts, S.perParams[2].smoothPts], [30, 30, undefined], 'one per file (n)');
  // The peak search's fields bring back the removed peaks: the sample's, or every one's under all.
  const T = mk(); M.clearRemoved(T, 'pkHeight', 1);
  assert.deepEqual(T.removedPeaks, [[], [], []]);
  const V = mk(); V.paramMode.pkProm = 'shared'; V.removedPeaks = [[1]]; V.removedPeaks[2] = [2]; M.clearRemoved(V, 'pkProm', 0);
  assert.deepEqual([V.removedPeaks.length, 1 in V.removedPeaks, V.removedPeaks[2]], [3, false, []], 'every one (a hole kept)');
  // A peak's ×: one by hand gone for good (by its 2θ, to 10⁻⁶), a detected one removed once.
  const W = mk();
  M.dropPeak(W, 2, 40.0000001, true); M.dropPeak(W, 0, 33, false); M.dropPeak(W, 1, 33.0000005, false); M.dropPeak(W, 5, 20, false); M.dropPeak(W, 6, 20, true);
  assert.deepEqual([W.manualPeaks[2], W.removedPeaks[0], W.removedPeaks[1], W.removedPeaks[5], W.manualPeaks[6]], [[41], [33], [33], [20], undefined]);
  // The per-sample arrays the file list keeps aligned: a file taken back in takes its entry
  // (its numbers), or the shared values; none for the standard.
  const X = mk(), sl = M.slotsOf(X, 'A3');
  assert.deepEqual(sl.map(q=> q.key), ['A3:params', 'A3:manual', 'A3:removed', 'A3:cif']);
  assert.ok(sl[0].arr === X.perParams && sl[1].arr === X.manualPeaks && sl[2].arr === X.removedPeaks && sl[3].arr === X.cifs);
  assert.deepEqual([sl[3].make(Q), sl[3].make(undefined), sl[3].make({ file: 'a' })], [Q, null, null], 'a CIF held (v575), a copy');
  assert.notEqual(sl[3].make(Q), Q);
  assert.deepEqual(sl[0].make(undefined), X.shared); assert.notEqual(sl[0].make(undefined), X.shared);
  assert.deepEqual(sl[0].make({ smoothPts: 30, pkHeight: 'x', blOn: false }), { smoothPts: 30 });
  assert.deepEqual([sl[1].make([3]), sl[2].make(null)], [[3], []]);
  assert.deepEqual(M.slotsOf({ ...X, std: true }, 'S'), []);
  const Y = mk(); M.addEntry(Y);
  assert.deepEqual([Y.perParams[3], Y.manualPeaks[3], Y.removedPeaks[3], Y.cifs[3]], [M.FIELD_DEF, [], [], null]);
  M.freshEntries(Y, [{}, {}]);
  assert.deepEqual([Y.perParams, Y.manualPeaks, Y.removedPeaks, Y.cifs, Y.panel], [[M.FIELD_DEF, M.FIELD_DEF], [[], []], [[], []], [null, null], { sel: null, hov: null }]);
  M.clearEntries(Y);
  assert.deepEqual([Y.processed, Y.perParams, Y.manualPeaks, Y.removedPeaks, Y.cifs, Y.panel], [[], [], [], [], [], { sel: null, hov: null }]);
  // (v606, v617) The card's list: CIFs taken in at its end, one there already not twice; into an
  // empty list the first every sample's, the others none's (v617; to v616 the first the sample
  // on show's); into a list holding some, none's; with no sample, into the list alone. One
  // removed, gone from the samples that had it (None); every file gone, the list stays, the
  // samples' CIFs in it.
  const R = { file: 'r.cif', cif: 'data_r' }, S2 = { file: 's.cif', cif: 'data_s' }, Le = { ...mk(), cifs: [null, null, null] };
  M.takeCifs(Le, [R, { ...Q }]);
  assert.deepEqual([Le.list, Le.cifs], [[R, Q], [R, R, R]]);
  M.takeCifs(Le, [S2, R]);
  assert.deepEqual([Le.list.map(q=> q.file), Le.cifs], [['r.cif', 'a.cif', 's.cif'], [R, R, R]]);
  const Ln = { ...mk(), cifs: [] };
  M.takeCifs(Ln, [R]);
  assert.deepEqual([Ln.list, Ln.cifs], [[R], []]);
  const Lc = mk();
  M.takeCifs(Lc, [R]);
  assert.deepEqual([Lc.list, Lc.cifs], [[Q, R], [Q, null, null]], 'into a list holding one (s00\'s): none\'s');
  M.listCifs(Lc, [S2, { ...R }]);
  assert.deepEqual([Lc.list.map(q=> q.file), Lc.cifs], [['a.cif', 'r.cif', 's.cif'], [Q, null, null]]);
  M.setCif(Lc, 1, R); M.dropCif(Lc, 1); M.dropCif(Lc, 7);
  assert.deepEqual([Lc.list.map(q=> q.file), Lc.cifs], [['a.cif', 's.cif'], [Q, null, null]]);
  Lc.list = []; M.clearEntries(Lc);
  assert.deepEqual([Lc.list, Lc.cifs], [[Q], []]);
  // A state read, taken: the objects of S kept (its shared and modes), the rest replaced; nothing picked.
  const Z = mk(), sh = Z.shared, t = M.readState({ shared: { pkHeight: 2 }, sizeBy: 'peak', manualPeaks: [[30.5]], cif: [Q] }, false, 1);
  M.takeState(Z, t, 'none');
  assert.ok(Z.shared === sh && Z.perParams === t.perParams && Z.manualPeaks === t.manualPeaks && Z.cifs === t.cifs);
  assert.deepEqual([Z.shared.pkHeight, Z.sizeBy, Z.norm, Z.manualPeaks, Z.cifs, Z.panel], [2, 'peak', 'none', [[30.5]], [Q], { sel: null, hov: null }]);
  assert.deepEqual(M.stateOf(Z), { perParams: [{ ...M.FIELD_DEF, pkHeight: 2 }], manualPeaks: [[30.5]], removedPeaks: [[]], cif: [{ file: 'a.cif', ref: 0 }], cifList: [{ file: 'a.cif', ref: 0 }], cifTexts: ['data_a'],
    shared: Z.shared, paramMode: M.modeDef(false), sizeBy: 'peak', norm: 'none' });
  M.setCif(Z, 0, null);
  assert.deepEqual(M.stateOf(Z).cif, [null]);
  const P = { sel: null };
  assert.equal(M.showsOf(P), null);
  M.showNext(P, { sel: 'x' }); M.showNext(P, null); assert.equal(P.sel, null);
  M.showNext(P, { sel: 32.4 }); assert.deepEqual(M.showsOf(P), { sel: 32.4 });
});

test('the card\'s markup: the samples\' and the standard\'s, the Results\' section, the legends, every name escaped', ()=>{
  const ids = h => [...h.matchAll(/ id="([^"]+)"/g)].map(m=> m[1]);
  const card = H.cardHtml('xrdA4', false, U), std = H.cardHtml('xrdStdA', true, U), res = H.resHtml('xrdA4', U);
  // Every element the wiring looks up, once each.
  // (v608: the window, K and λ with their chips in the settings window, Settings…; the
  // widths' hints in °2θ, Deg)
  const set = H.setModalHtml('xrdA4');
  for (const id of ['Svg', 'Prev', 'Next', 'CurrentLabel', 'Norm', 'Smooth', 'SmoothDeg', 'BlWin', 'BlWinDeg', 'PkHeight', 'PkProm', 'PkDist',
    'Cifs', 'PhaseList', 'CifDz', 'AddCif', 'CifInput', 'CifNote', 'AddPeak', 'Settings', 'Std', 'PeakBox', 'PkReset', 'PeakTableWrap', 'ModeN', 'ModeBl', 'ModeH', 'ModeP', 'ModeD']) assert.equal(ids(card).filter(x=> x === 'xrdA4' + id).length, 1, id);
  for (const id of ['SetTitle', 'SetWho', 'Win', 'WinLo', 'WinHi', 'K', 'LambdaSel', 'Lambda', 'ModeW', 'ModeK', 'ModeL']) assert.deepEqual([ids(set).filter(x=> x === 'xrdA4' + id).length, ids(card).includes('xrdA4' + id)], [1, false], id);
  assert.match(card, /<div class="xrd-pk-btns">\s*<button class="btn plot-action-btn xrd-pk-add" id="xrdA4AddPeak"[^>]*>\+ Add peak<\/button>\s*<button class="btn plot-action-btn" id="xrdA4Settings" aria-haspopup="dialog"[^>]*>Settings…<\/button>\s*<button class="btn plot-action-btn" id="xrdA4Std"/);
  // (v609: the standard's the card's markup, its window in its settings window too, alone)
  const stdSet = H.setModalHtml('xrdStdA', true);
  for (const id of ['Svg', 'Smooth', 'SmoothDeg', 'BlWin', 'BlWinDeg', 'PkHeight', 'PkProm', 'PkDist', 'Cag', 'CagAlert', 'AddPeak', 'Settings', 'PeakBox', 'PkReset', 'PeakTableWrap']) assert.equal(ids(std).filter(x=> x === 'xrdStdA' + id).length, 1, id);
  // (v649) No baseline's box: the SNIP's width a row as the others, its chip after it; the Kα₁
  // curve's entry in the legend, hidden until a Kα₂ is taken off (the card's and the standard's).
  assert.ok(![card, std].some(h=> /BlOn|type="checkbox"/.test(h)));
  assert.match(card, /<div class="txt-label pg-title">Baseline SNIP width \(pts\) <button type="button" class="mode-chip" id="xrdA4ModeBl"/);
  for (const h of [card, std]) assert.ok(h.includes(`<span class="lg-ka1" hidden><i class="mk-dash" style="color:${M.KA1_COLOR}"></i>Kα₁ (Rachinger)</span>`));
  assert.deepEqual(ids(stdSet), ['xrdStdASetTitle', 'xrdStdAWin', 'xrdStdAWinLo', 'xrdStdAWinHi'], 'its window alone: no chip, K, λ, no sample');
  assert.match(std, /<div class="xrd-pk-btns">\s*<button class="btn plot-action-btn xrd-pk-add" id="xrdStdAAddPeak"[^>]*>\+ Add peak<\/button>\s*<button class="btn plot-action-btn" id="xrdStdASettings" aria-haspopup="dialog"[^>]*>Settings…<\/button>\s*<\/div>/);
  // the card's frame and rows (the plot's column, the side's), the standard's Caglioti fit where the card has its CIFs
  const frame = h => [...h.matchAll(/class="(row|col mw520|plot-nav-row|plot-nav-left|plot-wrap|col mw280 xrd-side|txt-mini param-head aligned cap-title|param-grid|xrd-pk-btns)"/g)].map(m=> m[1]);
  assert.deepEqual(frame(std), frame(card));
  const rows = h => [...h.matchAll(/<div class="txt-label pg-title">([^<]*(?:<label[^>]*><input[^>]*>([^<]*)<\/label>)?)/g)].map(m=> (m[2] || m[1]).trim());
  assert.deepEqual(rows(std), rows(card), 'the same rows but the normalisation');
  assert.ok(card.includes('id="xrdA4Norm"') && !std.includes('Norm'));
  assert.match(std, /<\/div>\s*<div class="xrd-cag"><div class="pg-result" id="xrdStdACag"><\/div><\/div>\s*<div id="xrdStdACagAlert" class="cag-alert"><\/div>\s*<div class="xrd-pk-btns">/);
  assert.ok(!/Norm|Lambda|Mode|Prev|Cif/.test(ids(std).join()), 'the standard: no normalisation, no λ, no chips, no selector, no CIF');
  // The card's CIFs (v606; to v605 a row of the grid, its selector): the Rietveld card's
  // Phases box under the grid, its + CIF offering the tab's other CIFs, the note under it.
  assert.match(card, /<\/div>\s*<div class="peak-box rv-cifs" id="xrdA4Cifs">[\s\S]*a menu offers them first[\s\S]*<\/div>\s*<div id="xrdA4CifNote" class="xrd-cif-note"><\/div>/);
  assert.ok(!card.includes('<select id="xrdA4Cif"'));
  assert.deepEqual(ids(res), ['xrdA4ResSvg', 'xrdA4ResLegend', 'xrdA4SizeBarSvg', 'xrdA4SizeBy', 'xrdA4SizeBarLegend', 'xrdA4SizeByNote']);
  // The fields' values as the store's defaults write them; the chips as modeDef sets them.
  assert.match(card, /id="xrdA4Smooth" value="20"/); assert.match(std, /id="xrdStdASmooth" value="0"/);
  assert.match(card, /id="xrdA4BlWin" value="400"/); assert.match(std, /id="xrdStdABlWin" value="400"/);
  assert.deepEqual([...(card + set).matchAll(/id="xrdA4Mode(\w+)"[^>]*>(\w+)</g)].map(m=> m[1] + ':' + m[2]).sort(), Object.entries(M.TOGGLES).map(([k, m])=> k + ':' + (M.modeDef(false)[m] === 'shared' ? 'all' : 'one')).sort());
  assert.ok(card.includes('data-csv-base="peaks.csv" data-csv-names="peaks.csv"') && std.includes('data-csv-names="standard.csv" title="Download CSV"'));
  // (in the notes' grey, v571: to v570 a style of its own, X16)
  assert.equal(H.NO_PEAKS, '<p class="txt-meta xrd-no-peaks">No peaks found with current parameters.</p>');
  const evil = `"'><i data-x=1></i>`;
  assert.equal(H.stackLegendHtml([{ color: evil, label: evil }, { color: 'red', label: 'b' }], [1, 0], U),
    '<span><i style="background:red"></i>b</span><span><i style="background:&quot;&#39;&gt;&lt;i data-x=1&gt;&lt;/i&gt;"></i>&quot;&#39;&gt;&lt;i data-x=1&gt;&lt;/i&gt;</span>');
  assert.equal(H.sizeLegendHtml(M.sizeSeries([{ sp: 0, dblBox: {}, ka1Box: {} }], [evil]), U), `<span><i class="mk-box" style="background:#e05f8a"></i>${U.esc(evil)}, without Rachinger</span><span><i class="mk-box" style="background:#eea7bf"></i>${U.esc(evil)}, with Rachinger (Kα₁)</span>`);
  assert.ok(H.PEAKS_INFO.startsWith('Per-sample view.') && H.STD_INFO.startsWith('A measured standard'));
});

/* ---- Cases as v560's xrd-peaks.js gave them (v575: with the samples' CIFs) ----
   A card (a sample's, its patterns 0 to 4, with the standard's correction or none; or the
   standard's, its file or none) with a state of any version or malformed, then eight steps
   each, done as xrd-peaks.js does them (its wiring, in short, below: the fields and their
   guards, the chips, the λ preset, the selector, peaks removed, placed by the keys and
   reset, picked and hovered, the size chart's chips, a state put back, showNext), after the
   state and each step what the card shows (outputs). Their digests:
   tests/golden/peaksmodel.json. v575: the 40 cases as they were, what they show with the
   samples' CIFs (none chosen: the size chart charts none, its chips none, the CSVs' species
   and hkl columns empty, the state's CIFs and an older version's note; the rest as v574
   gave it, checked so as they were written anew), and 20 more whose steps choose a sample's
   CIF too (none, the fixture's SrTiO₃, the tetragonal one) from states that have some.
   v576 wrote 10 of the 20 anew, checked field by field against v575's: the 40 the same; of
   the 20, the state's CIFs in its pool (cif: { file, ref }, cifTexts), the same read back
   (58 states), and a peak unassigned to v575 named "(hkl) Kα2" at a reflection's Kα2 (11
   tables, their rule saying so; 18 peaks.csv, its hkl): nothing else (sizes, charts, the
   other CSVs) changed. v577 wrote 8 of the 20 anew (the peaks at Kα2: peakRow), checked field
   by field against v576's: in 22 tables and 29 peaks.csv, a Kα1 peak on a line's Kα2 with no
   partner below (a cell smaller than its CIF's, or the tetragonal CIF given a cubic pattern: at
   (110), (111), (211)) unassigned again (11 tables), and a faint peak placed by hand above
   (200), so wide that its tolerance takes (200)'s line at λ and at Kα2, named "(200) Kα2" (the
   nearer, the (200) peak below and taller) and left out of the sizes (12 steps of 4 cases:
   there the size chart and both size CSVs too), the rule's words where some are at Kα2;
   nothing else (the states, the plots, the fields, the CIFs' selector, the other CSVs)
   changed. v586: the states of an older version (the widths in points, the steps' note and
   the points held, the note of the matching across samples) read as this version reads them,
   their old fields ignored: the step note and that note gone from what the card shows (the
   step note's ×, stepX, a step of nothing, kept so that the cases' random numbers stay as
   they were); checked field by field against v584's. v603 wrote 4 of the 20 anew (no Kα2
   rule), checked field by field against v602's: in 12 steps of 4 cases, v577's faint peak
   placed by hand above (200), "(200) Kα2" (once "(002)/(200) Kα2"), named by its lines at λ and
   sized: its row in 12 tables, the rule's Kα2 clause gone there, the mean size, the size chart,
   peaks.csv's hkl, crystallite_size.csv's and crystallite_size_by_peak.csv's sizes; nothing else
   (the states, the plots, the fields, the CIFs' selector, the other rows) changed. v606 wrote
   48 of the 60 anew (the card's CIFs in the Rietveld card's phases' list), checked field by
   field against v605's over their 540 steps: the selector's options become the list's rows (432 steps: cif), the state holds
   the list (67: cifList, 18 of them keeping in cifTexts the text of a CIF the list keeps and no
   sample has now); nothing else (the tables, plots, charts, CSVs, fields) changed. A step that
   chooses a CIF takes it into the list first, as + CIF does. v610 wrote the standard's cases
   anew (its settings no K, no λ; standard.csv no size column), checked field by field against
   v609's: in those cases the state's K and λ and the CSV's digest alone changed. v608 wrote the 60 anew (the
   smoothing's and the SNIP's widths in points, 20 and 400 by default: to v607 0.25° and 5° in
   °2θ), checked field by field against v607's over their 540 steps: the fields, their hints and
   the state's widths (their keys smoothPts, snipPts) in every step, and what the processing gives
   (the plot, the table, the Caglioti box, the Results, the CSVs; a peak picked or removed by its
   place in the table, 36 and 68 steps); nothing else (the chips, the CIFs' rows, the add-peak
   mode) changed. Two states written with the new widths (in points), one with v607's (°2θ, not
   read). v617 wrote 10 of the 60 anew (the None row at the top of the CIFs' list), checked field
   by field against v616's over their 540 steps: in the 67 whose list holds a CIF, its rows, None
   first and the round buttons' and the ×'s titles' words; nothing else (the states, the tables,
   plots, charts, CSVs, fields) changed. A step that chooses a CIF has it in the list (listCifs,
   as one added to a list holding some) and chooses it by its round button, or None by its own.
   v629 wrote 10 of the 60 anew (the hkl ticks of a sample's CIF on its plot), checked field by
   field against v628's over their 540 steps: in the 52 whose sample on show has a CIF, the plot
   its ticks' range and row after what it held (anaTicks); in the 67 whose list holds a CIF, each
   row its colour key (cifPhases); nothing else (the states, the tables, charts, CSVs, fields)
   changed. v631 wrote the same 10 anew (each sample's cell shift refined from its peaks,
   refinedAssign; the card's CIFs in colours of its own, CIF_COLORS, one a species across the
   card), checked field by field against v629's over their 540 steps: in the 67 whose list holds
   a CIF, its rows' keys in the card's colours, nothing else of them; in the 58 whose size chart
   has a series, its colours alone; in the 52 whose sample on show has a CIF, the line of its cell
   under the table's rule (in 24 one peak named with confidence, 5 none: too few; 19 no shift
   beyond 3 sd; one beyond 2 % and 0.5°, not taken) and its ticks in the card's colour; in 3 of
   them (case 44, steps 6 to 8: the fixture's s5, its cell 0.175 % smaller than the CIF's) a cell
   of −0.15 % (± 0.03) taken, its hkl's titles and its ticks where it puts the reflections, every
   hkl and size as before; nothing else (the states, the names, the sizes, the CSVs, the fields,
   the plots' curves) changed. v649 wrote the 60 anew (Kα₂ taken off by Rachinger: the cases'
   patterns have no file's lines, so a sample's λ, Cu Kα1 or its Kα mean, gives its tube's, the
   standard none; the baseline's box gone, its step, blon, one of nothing, kept so that the cases'
   random numbers stay as they were; the raw and corrected sizes' pair gone), checked field by field
   against v648's over their 540 steps: in the 74 where v648's box was off (a step, or a state of
   before saying so), the baseline now taken off; in the 466 others the fields (less the box), the
   hints, the chips, the CIFs' rows, the Caglioti box, the states (less the box) the same; the plot
   the same, the Kα₁ curve after it in 338; every table's doublet cells v648's (with a standard its
   corrected size in the size column) and its mean, rule and shift the same, the Kα₁ cells after
   them in 338, the line of the lines under it in all; the stacks, the size chart's chips and
   notes the same, its doublet boxes v648's (its corrected ones with a standard) in 51 of 57 with a
   chart, the Kα₁ boxes beside them in 43, and in 6 (cases 42, 43) a reflection the Kα₁ peaks alone
   name (a tetragonal CIF on a cubic pattern) a row of its own between; the CSVs' digests (their
   Kα₁ columns and the sizes' corrected alone), the same files. */
// The patterns: the fixture's, shorter (one at another step, one labelled with markup), and a standard.
const casePat = (k, n, label, color)=>{ const sc = readXrdmlScanText(new Uint8Array(xrdml(k, { n }))); return { name: 's' + k + '.xrdml', label, color, x: sc.x, y: sc.y, ...(sc.varMul ? { varMul: sc.varMul } : {}) }; };
export const CASE_PATS = [casePat(0, 900, 's0', '#3aa0ff'), casePat(1, 900, 's1', '#ff7a59'), casePat(2, 700, 'S<2> & "b"', 'red<"'), casePat(5, 900, 's5', '#5fcf6a'), casePat(11, 900, 's11', '#d4a72c')];
export const STD_PAT = 4;
const STATES = [{}, null, 'x', [], { perParams: 5, manualPeaks: 'x', removedPeaks: [5, 'x'] }, { shared: { N: 10, blWin: 150 } }, { shared: { N: 1, blWin: 40, blOn: false } },
  { shared: { N: 7, blWin: 100 }, paramMode: { N: 'per' }, perParams: [{ N: 5, blWin: 80 }, {}] }, { manualPeaks: [[30.3, 'x', null], [46.5]], removedPeaks: [[32.4]], sizeBy: 'peak', norm: 'zz' },
  { stepNote: ['N', 'q', 'blWin'], heldPts: { N: 9, blWin: 120, blOn: false }, paramMode: { N: 'per', blWin: 'per' } },
  { shared: { smoothW: -1, snipW: 0, pkHeight: 'x', pkProm: -3, pkDist: 0, K: 0, lambda: null }, sizeBy: 'x', norm: 'local' },
  { paramMode: { N: 'per', blWin: 'x', K: 'per', lambda: 'per', pkDist: 'shared' }, perParams: [{ K: 1.1, lambda: 0.709317 }, { blOn: false, snipPts: 60 }, 7] },
  { shared: { smoothPts: 4, snipPts: 90, blOn: true, pkHeight: 2, pkProm: 1, pkDist: 0.1 }, norm: 'none', sizeBy: 'peak', paramMode: { pkHeight: 'shared' } }];
const TEXTS = ['0', '0.1', '0,2', '0.05', '1', '2.5', '5', '', 'abc', '-1', '1e-7', '0.3', '3', ' 0.5 ', '0.9', '1.1', '1.540598', '2,28976', '1.5406'];
const OPS = ['field', 'field', 'field', 'blon', 'chip', 'chip', 'norm', 'preset', 'step', 'del', 'del', 'add', 'add', 'reset', 'pick', 'hover', 'sizeBy', 'stepX', 'restore', 'showNext'];
// (v575) The CIFs a step gives the sample on show, and the states of the cases that choose
// them: some CIFs already, one malformed, one an older version's note held.
const TETRA = { file: 'BaTiO3_tetra.cif', cif: TETRA_CIF }, CASE_CIFS = [null, STO, TETRA];
const CIF_STATES = [...STATES, { cif: [STO, TETRA, null, STO] }, { cif: [TETRA, { file: 3 }], sizeBy: 'peak' }, { cif: [null, STO], oldGroups: true, norm: 'local' },
  { perParams: [{}, {}, {}], sizeBy: 'peak' }];
export function caseOf(n){
  const R = rng(5610 + n), u = R.u, pick = a => a[Math.floor(u()*a.length)], int = (a, b)=> a + Math.floor(u()*(b - a + 1));
  const cifs = n >= 40, ops = cifs ? [...OPS, 'cif', 'cif', 'cif', 'cif', 'sizeBy'] : OPS, states = cifs ? CIF_STATES : STATES;
  const std = u() < 0.2;
  const files = std ? (u() < 0.85 ? [STD_PAT] : []) : [0, 1, 2, 3].filter(()=> u() < 0.6).sort(()=> u() - 0.5);
  const ids = std ? ['Smooth', 'BlWin', 'PkHeight', 'PkProm', 'PkDist'] : ['Smooth', 'BlWin', 'PkHeight', 'PkProm', 'PkDist', 'K', 'Lambda'];
  const steps = Array.from({ length: 8 }, ()=>{
    const op = pick(ops);
    if (op === 'field') return [op, pick(ids), pick(TEXTS)];
    if (op === 'chip') return [op, pick(Object.keys(M.TOGGLES))];
    if (op === 'norm') return [op, pick(['global', 'local', 'none'])];
    if (op === 'preset') return [op, pick(['1.540598', '0.709317', 'custom', '1.789010'])];
    if (op === 'step') return [op, pick([-1, 1])];
    if (op === 'del' || op === 'pick') return [op, int(0, 9)];
    if (op === 'add') return [op, int(0, 40)];
    if (op === 'hover') return [op, int(0, 9), u() < 0.7];
    if (op === 'sizeBy') return [op, pick(['peak', 'sample'])];
    if (op === 'restore') return [op, pick(states)];
    if (op === 'showNext') return [op, pick([{ sel: 32.4 }, { sel: 'x' }, null])];
    if (op === 'cif') return [op, int(0, 2)];
    return [op];
  });
  return { std, files, instr: !std && u() < 0.5, state: pick(states), steps };
}
export const allCases = ()=> Array.from({ length: 60 }, (_, n)=> caseOf(n));

/* xrd-peaks.js's wiring of a case, in short: the instance's S, the fields' texts (T; v608: the
   widths' points, to v607 a width's °2θ as written and kept exact),
   the box, the selects, the add-peak mode, the sample on show; the standard's model. */
const LAMBDA_OPTS = ['1.540598', '1.541838', '1.544426', '0.709317', '1.789010', '2.289760', 'custom'];
let caseIds = new WeakMap(), caseN = 0;
const caseId = o => o == null ? '-' : typeof o !== 'object' && typeof o !== 'function' ? typeof o + ':' + String(o) : caseIds.get(o) || (caseIds.set(o, ++caseN), caseN);
const kept = new Map();
function stdModel(){
  const f = CASE_PATS[STD_PAT], pr = M.fileParams({}, M.modeDef(true), M.sharedDef(true));
  return M.stdModelOf(M.processingOf(f, M.smoothingOf(f.x, f.y, pr), pr, [], [], U, M.linesOf(null, NaN)));
}
export function caseEnv(c){
  const std = c.std, fs = c.files.map(i=> CASE_PATS[i]);
  const S = { std, fields: M.fieldInputs(std), processed: [], manualPeaks: [], removedPeaks: [], perParams: [], cifs: [], list: [], paramMode: { ...M.modeDef(std) }, shared: { ...M.sharedDef(std) },
    sizeBy: 'sample', norm: 'global', panel: { sel: null, hov: null } };
  const T = { Smooth: std ? '0' : '20', BlWin: '400', PkHeight: '5', PkProm: '3', PkDist: '0.3', ...(std ? {} : { K: '0.9', Lambda: '1.540598' }) };
  const E = { std, fs, S, idx: 0, T,
    norm: 'global', preset: '1.540598', ro: true, on: false, at: null, instr: c.instr ? stdModel() : null };
  if (!std) lambdaSync(E);
  return E;
}
const cur = E => E.std ? 0 : E.idx;
const fpOf = (E, i)=> M.fileParams(E.S.perParams[i] || {}, E.S.paramMode, E.S.shared);
function lambdaSync(E){ E.preset = M.presetOf(E.T.Lambda, LAMBDA_OPTS); E.ro = E.preset !== 'custom'; }
function writeStore(E){
  const pr = fpOf(E, cur(E));
  for (const key in E.S.fields) E.T[E.S.fields[key]] = numText(pr[key]);
  if (!E.std){ E.norm = E.S.norm; lambdaSync(E); }
}
function readInputs(E){
  const vals = {};
  for (const key in E.S.fields) vals[key] = M.fieldIn(key, E.T[E.S.fields[key]]);
  M.takeInputs(E.S, cur(E), vals, E.fs.length);
}
// A pattern processed (kept by its keys, as the card keeps it; v649, with the lines Rachinger takes
// off: the cases' patterns have no file's, a sample's λ's tube's, the standard's none).
const linesAt = (E, i)=> M.linesOf(null, E.std ? NaN : fpOf(E, i).lambda);
function reprocessOne(E, i){
  const f = E.fs[i], L = linesAt(E, i), { k1, k2 } = M.procKeys(f, fpOf(E, i), E.S.manualPeaks[i], E.S.removedPeaks[i], caseId, L), k = caseId(f.y) + '#' + k2;
  if (!kept.has(k)){ const pr = fpOf(E, i); kept.set(k, { ...M.processingOf(f, M.smoothingOf(f.x, f.y, pr), pr, E.S.manualPeaks[i], E.S.removedPeaks[i], U, L), k1, k2 }); }
  E.S.processed[i] = kept.get(k);
}
function reprocessAll(E){ E.S.processed = []; for (let i = 0; i < E.fs.length; i++) reprocessOne(E, i); }
function refresh(E){
  E.on = false; E.at = null;
  if (!E.fs.length){ E.S.processed = []; E.S.panel.sel = E.S.panel.hov = null; writeStore(E); return; }
  reprocessAll(E); writeStore(E);
}
function rerun(E, m){ if (E.S.paramMode[m] === 'shared') reprocessAll(E); else reprocessOne(E, cur(E)); }
function restore(E, s){
  M.takeState(E.S, M.readState(s, E.std, E.fs.length), normOf(M.objOf(s).norm));
  writeStore(E);
}
// The kept peaks of the table on show (none: no table).
function rowsOf(E){ const n = E.fs.length, i = Math.min(cur(E), n - 1), pr = E.S.processed[i]; return n && pr ? pr.peaks.filter(pk=> !pk.removed) : []; }
const GUARD = { Smooth: 0, BlWin: 1, PkHeight: 0, PkProm: 0, PkDist: 0, K: 1e-6, Lambda: 1e-6 };
// A field typed and applied (a numeric field, utils.js numField): refused (the field showing
// what it had), or stored (its text the number as the app writes it), then processed as the
// field's change does.
function typeIn(E, id, text){
  const v = fieldNum(text);
  if (v == null || v < GUARD[id]) return;
  E.T[id] = numText(v);
  const key = Object.keys(E.S.fields).find(k=> E.S.fields[k] === id);
  readInputs(E); writeStore(E);
  if (!E.fs.length || M.SIZE_ONLY.has(key)) return;
  if (M.PEAK_SEARCH.has(key)) M.clearRemoved(E.S, key, cur(E));
  rerun(E, M.modeOf(key));
}
export function step(E, [op, a, b]){
  const S = E.S, n = E.fs.length;
  const edited = i =>{ reprocessOne(E, i); };
  if (op === 'field') typeIn(E, a, b);
  else if (op === 'blon'){ /* (v649: the baseline's box gone, its step one of nothing, kept so that the cases' random numbers stay as they were) */ }
  else if (op === 'chip' && !E.std){
    const key = M.TOGGLES[a], mode = M.switchMode(S, key, fpOf(E, cur(E)), n);
    writeStore(E);
    if (n && !M.SIZE_ONLY.has(key)){ if (mode === 'shared') reprocessAll(E); else reprocessOne(E, cur(E)); }
  }
  else if (op === 'norm' && !E.std){ E.norm = a; S.norm = normOf(a); }
  else if (op === 'preset' && !E.std){
    if (a === 'custom'){ E.preset = 'custom'; E.ro = false; }
    else { E.preset = a; E.ro = true; E.T.Lambda = String(parseFloat(a)); typeIn(E, 'Lambda', E.T.Lambda); }
  }
  else if (op === 'step' && !E.std && n){ E.idx = (E.idx + a + n) % n; E.on = false; E.at = null; S.panel.sel = S.panel.hov = null; writeStore(E); }
  else if (op === 'del'){ const pks = rowsOf(E); if (pks.length){ const pk = pks[a % pks.length], i = Math.min(cur(E), n - 1); M.dropPeak(S, i, pk.detPos, !!pk.manual); edited(i); } }
  else if (op === 'add'){
    // + Add peak (armed or left), a arrows from the middle of the plot's range, Enter.
    if (n && cur(E) >= 0){ E.on = !E.on; if (!E.on) E.at = null; }
    const i = cur(E), f = E.fs[i];
    if (!E.on || !f || !S.processed.length) return;
    for (let k = 0; k < a; k++) E.at = M.nudge(f.x, U.minArr(f.x), U.maxArr(f.x), E.at, 1);
    if (E.at == null) return;
    (S.manualPeaks[i] = S.manualPeaks[i] || []).push(f.x[E.at]);
    E.on = false; E.at = null; edited(i);
  }
  // (↺ is in the table's box: the click goes on to it, and the peak picked is left)
  else if (op === 'reset'){ const i = cur(E); if (E.fs[i]){ S.manualPeaks[i] = []; S.removedPeaks[i] = []; edited(i); } S.panel.sel = null; }
  else if (op === 'pick'){ const pks = rowsOf(E); if (pks.length) S.panel.sel = M.toggled(S.panel.sel, pks[a % pks.length].pos); }
  else if (op === 'hover'){ const pks = rowsOf(E); if (pks.length){ const pos = b ? pks[a % pks.length].pos : null; if (pos !== S.panel.hov) S.panel.hov = pos; } }
  else if (op === 'sizeBy' && !E.std && n && S.processed.length){
    // (a chip there is: a sample with a CIF, by peak a peak assigned)
    const V = sizeView(E, E.instr);
    if (V.A.some(Boolean) && (a === 'sample' || V.ok) && a !== S.sizeBy) S.sizeBy = a;
  }
  // (v606: a CIF chosen in the card's list, taken into it first, as + CIF takes one; none, the
  // one chosen clicked again)
  // (v617: the CIF in the list, as one added to a list holding some, then chosen by its round
  // button; none, None's)
  else if (op === 'cif' && !E.std && n){ if (a) M.listCifs(S, [CASE_CIFS[a]]); M.setCif(S, cur(E), a ? CASE_CIFS[a] : null); }
  else if (op === 'restore'){ restore(E, a && typeof a === 'object' ? JSON.parse(JSON.stringify(a)) : a); refresh(E); }
  else if (op === 'showNext'){ M.showNext(S.panel, a); refresh(E); }
}
/* What the card shows: its fields, their hints, the chips; the plot (its range,
   curves, marks, their colours), the table, the Caglioti box (the standard's); the Results'
   stack and its legend, the size chart (its chips, note, range, boxes, labels, names,
   legend); its CSVs, state, what it shows beside it, the add-peak mode. */
const CHART = { W: 520, H: 340, measure: t => String(t).length*5.7 + (/[iIl1]/.test(t) ? 0.3 : 0) };
export function outputs(E){
  const S = E.S, fs = E.fs, n = fs.length, ci = Math.min(cur(E), n - 1), f = fs[ci], o = {};
  o.fields = [{ ...E.T }, ...(E.std ? [] : [E.norm, E.preset, E.ro])];
  o.hints = ['Smooth', 'BlWin'].map(id=> M.widthHint(id, E.T[id], f ? meanStep(f.x) : NaN, f && f.label));
  o.chips = E.std ? null : Object.values(M.TOGGLES).map(k=> S.paramMode[k] === 'shared' ? 'all' : 'one');
  const pr = n ? S.processed[ci] : null, instr = E.std ? null : E.instr, A = n ? asgOf(E, ci) : null;
  if (!E.std) o.cif = phaseRowsHtml(M.cifPhases(S.list, S.cifs), { p: 'xrdA1', ...H.cifRows(n ? S.cifs[ci] : null, n), dlIcon: U.DL_SVG, xIcon: U.X_SVG });
  if (pr){
    const D = M.anaOf(f, pr, U), pos = D.peakMarks.map(m=> m.pos);
    // (v629: a sample with a CIF, its ticks' rows and the range they take the plot down to)
    const T = M.anaTicks(f, A, M.cifColor(S.list, S.cifs, E.std ? null : S.cifs[ci]));
    o.plot = [[U.minArr(f.x), U.maxArr(f.x)], dg(f.x), dg(D.raw), dg(D.smoothed), [dg(D.dense), dg(D.base)], pos, D.fwhmMarks, M.markStyles(pos, D.fwhmMarks.map(m=> m.pos), S.panel.sel, S.panel.hov),
      ...(T.groups.length ? [T.range, T.groups] : []), ...(D.ka1 ? [dg(D.ka1)] : [])];
    const pks = pr.peaks.filter(pk=> !pk.removed);
    o.table = [(S.manualPeaks[ci] || []).length > 0 || (S.removedPeaks[ci] || []).length > 0,
      pks.length ? tableOf(pks, pr, { std: E.std, m: instr, fp: fpOf(E, ci), picked: S.panel.sel, A, A1: n ? asgOf(E, ci, true) : null }) : H.NO_PEAKS];
  } else { o.plot = null; o.table = [false, '']; }
  if (E.std){ const m = n && S.processed[0] ? M.stdModelOf(S.processed[0]) : null, c = H.stdFitsHtml(m, n); o.cag = [c.box, c.alert]; }
  else o.res = n && S.processed.length ? results(E, instr) : null;
  o.csv = M.csvTables('C - ', { files: fs, procs: S.processed, fps: fs.map((_, k)=> fpOf(E, k)), pipes: E.std ? [] : pipesOfE(E, instr), norm: S.norm, std: E.std }, U).map(e=> [e.name, sha(e.text)]);
  o.state = M.stateOf(S);
  o.shows = M.showsOf(S.panel);
  o.adding = E.on;
  return o;
}
// A sample's assignment (v575: xrd-peaks.js assignOf), and what the size chart shows (sizeView).
// (v631: its cell's shift refined, refinedAssign; v649, k1: its Kα₁ peaks', at λ₁, each a line alone)
function asgOf(E, k, k1 = false){
  const pr = E.S.processed[k], on = pr && (k1 ? pr.ka1Proc : pr);
  return E.std || !on ? null : M.refinedAssign(E.fs[k], on, k1 ? pr.lines.l1 : fpOf(E, k).lambda, E.S.cifs[k], phaseReflections, k1);
}
const pipesOfE = (E, instr)=> E.fs.map((_, k)=> M.pipesOf(E.S.processed[k], fpOf(E, k), instr, asgOf(E, k), asgOf(E, k, true)));
function sizeView(E, instr){
  const S = E.S, fs = E.fs, P = pipesOfE(E, instr), A = P.map(p=> p.dbl.A);
  const byPeak = M.sizeRows('peak', fs, P, U), ok = byPeak.length > 0, by = ok ? S.sizeBy : 'sample';
  const rows = by === 'peak' ? byPeak : M.sizeRows('sample', fs, P, U);
  // (v631: each species in its colour in the card's list)
  const col = M.cifColors(M.cifPhases(S.list, S.cifs));
  return { A, ok, by, rows, SER: M.sizeSeries(rows, M.speciesOf(A), name => col.get(name)) };
}
// A card's Results: the stack (its legend, range and traces), the size chart.
function results(E, instr){
  const S = E.S, fs = E.fs, curves = S.processed.map(pr=> pr.subtracted), shown = M.stackShown(fs, curves);
  const St = M.stackOf(fs, curves, shown, S.norm, U);
  const stack = [H.stackLegendHtml(fs, shown, U), St.range, St.traces.map(t=> [dg(fs[t.k].x), dg(t.y), fs[t.k].color, fs[t.k].label, fs[t.k].name, dg(t.norm1)])];
  const { A, ok, by, rows, SER } = sizeView(E, instr), tops = M.sizeTops(rows, SER);
  let chart = null;
  if (tops.length){
    const fit = U.barNames({ measureText: t => ({ width: CHART.measure(t) }) }, rows.map(r=> r.label), Math.max(60, CHART.W - 75), 55);
    const L = M.barLayout(rows, SER, fit, CHART.measure, CHART.W, CHART.H), ymax = M.barYmax(tops, L.frac, 0), calls = [];
    for (let k = 0; k < L.n; k++){
      const r = rows[k];
      M.seriesOf(SER, r).forEach((m, mi)=>{ const b = r[m.k + 'Box']; if (!b) return; const off = L.offOf(mi);
        calls.push(['box', k + 1, { ...b, mean: r[m.k + 'Mean'], err: r[m.k + 'Std'] }, m.color, L.hw, off, m.name], ['barLabel', k + 1, M.boxTop(b), M.sizeLab(r[m.k + 'Mean'], r[m.k + 'Std']), L.gap, off]); });
      calls.push(['tickLabel', k + 1, fit.labels[k], fit.rot, r.label, r.name]);
    }
    chart = [[0, L.n + 1, 0, ymax || 1], [L.mTop, L.bottom], calls, H.sizeLegendHtml(SER, U)];
  }
  return { stack, size: [H.sizeChipsHtml(A.filter(Boolean).length, ok, by), H.sizeNoteHtml(fs.filter((_, k)=> !A[k]).map(f=> f.label), U), chart] };
}
export function runCase(c){
  const E = caseEnv(c), out = [];
  restore(E, c.state && typeof c.state === 'object' ? JSON.parse(JSON.stringify(c.state)) : c.state);
  refresh(E);
  out.push(outputs(E));
  for (const s of c.steps){ step(E, s); out.push(outputs(E)); }
  return canon(out);
}

test('60 cases: 40 as v560\'s xrd-peaks.js gave them (v575: with the samples\' CIFs), 20 choosing CIFs (golden digests)', ()=>{
  const got = { cases: allCases().map(c=> sha(runCase(c))) };
  if (UPDATE){ fs.writeFileSync(GOLDEN, JSON.stringify(got, null, 1) + '\n'); return; }
  const want = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  const off = got.cases.map((h, i)=> h === want.cases[i] ? null : i).filter(i=> i !== null);
  assert.deepEqual(off, [], 'cases whose digest differs');
  assert.equal(got.cases.length, want.cases.length);
});

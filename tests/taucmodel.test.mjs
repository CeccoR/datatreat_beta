/* DRS's calculations (tauc-model.js) and its words and markup that need no page
   (tauc-html.js), in Node: no browser (v556). The window scan and its fit on the data
   themselves, E_g from the two Tauc fits and E_U, each error against the delta method
   taken by finite differences, the Tauc baseline's part of the subtracted slope's error
   against its derivatives taken so, the curves over the points that have a value, the
   suggestion's edge; a file read (the standard format, the Cary's %R, a header naming its
   columns, points left out, a file refused) and the reflectance from F(R); a card's
   parameters and lines (all and one, values that are no number, a file taken back in, the
   all/one toggle, the fields, the suggestion), the references, the Results' words, series
   and ranges; the cards' markup and alerts, every label escaped; v583: an old project (the
   fields of v514, the widths in eV of v515 to v519, the common lines under their old key,
   energies held, bytes as arrays, bytes gone or refused), its old fields ignored, the
   defaults in their place, its spectra read again from their bytes, a file without them said;
   v586: an Urbach sample of no lines beside common ones (the default lines), a reader that
   throws (the spectrum held, said). Then the fixtures as v555's page analysed them (its CSVs, every byte, at two
   steps of a session: two spectra and the Tauc card; four and an Urbach card read against
   it), and 36 cases (random spectra, saved states, suggestions, a reference, the CSVs) as
   v555's tauc.js gave them, run from its source on a page of stubs: their digests in
   tests/golden/taucmodel.json (npm run test:update writes them anew after a change meant
   to alter them). utils.js's and modkit.js's helpers, which need a page to load, are taken
   from their source as they stand there. v633: a file of several samples side by side (a
   sample each, its name, quantity and unit, one left out, a y before any wavelength refused;
   a record read again as its own sample, one its file holds no more said, its bytes taken
   back by its sample, its file's row in the Import Options). Under two seconds. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { rng, drsCsv, caryCsv } from './fixtures.mjs';
import { decodeText } from '../textdata.js';
import * as M from '../tauc-model.js';
import * as H from '../tauc-html.js';

const UPDATE = !!process.env.UPDATE_GOLDEN || process.env.npm_lifecycle_event === 'test:update';
const GOLDEN = new URL('./golden/taucmodel.json', import.meta.url);
const sha = s => createHash('sha256').update(s).digest('hex');

// A declaration of the page's modules as it stands there: a function to its closing brace,
// a const to the next line at the margin.
function decl(file, name){
  const src = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  let i = src.search(new RegExp(`^(export )?function ${name}\\(`, 'm'));
  if (i >= 0){
    let k = src.indexOf('{', i), d = 0;
    for (; k < src.length; k++){ if (src[k] === '{') d++; else if (src[k] === '}' && !--d) break; }
    return src.slice(i, k + 1).replace(/^export /, '');
  }
  i = src.search(new RegExp(`^(export )?const ${name} = `, 'm'));
  assert.ok(i >= 0, name + ' in ' + file);
  return src.slice(i, i + src.slice(i).search(/\n(?=\S)/)).replace(/^export /, '');
}
const UN = ['movingAverage', 'gradientArr', 'maxArr', 'minArr', 'fitLinear', 'betacf', 'logGamma', 'betainc', 'tcdf', 'tinv', 'linspace', 'fmtNum', 'csvField', 'csvJoin', 'csvLine', 'esc'];
const KN = ['isObj', 'isArr', 'num', 'ownKey', 'without', 'finitePairs', 'wideCsv'];
// (the CSVs' settings as a fresh page has them)
const PAGE = new Function('settings', UN.map(n=> decl(n === 'esc' ? 'alerts.js' : 'utils.js', n)).join('\n') + '\n' + KN.map(n=> decl('modkit.js', n)).join('\n') +
  `\nreturn { ${[...UN, ...KN].join(', ')} };`)({ decimal: '.', field: ';' });
const U = Object.fromEntries(['movingAverage', 'gradientArr', 'maxArr', 'minArr', 'fitLinear', 'tinv', 'linspace', 'fmtNum', 'csvLine', 'wideCsv', 'isObj', 'num', 'ownKey', 'without', 'finitePairs'].map(k=> [k, PAGE[k]]));
const HU = { esc: PAGE.esc, plotWrap: (id, o)=> `<div class="plot-wrap"><svg id="${id}"></svg>${o.extra || ''}</div>`, snavHtml: o=> `<span class="snav" id="${o.idx}"></span>` };
const near = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);
const axis = (a, step, n)=> Array.from({ length: n }, (_, i)=> a + i*step);
// A canonical dump: every number by its shortest round-trip string, NaN, ±∞ and −0 too.
const canon = v => JSON.stringify(v, (k, x)=> typeof x === 'number' ? (Object.is(x, -0) ? '#-0' : '#' + x) : x);

/* A card's panel as tauc.js makePanel composes the model, with no page: its state P, a
   sample's parameters and lines, its fits and what its kind makes of them (an Urbach
   card's subtracted fit off its reference `ref`, its suggestion off the reference's Tauc
   region), the suggestion, a file taken back in, the state saved and read back. */
function panel(kind, files, ref = null){
  const base = kind === 'tauc' ? M.TAUC : M.URBACH;
  const spec = kind === 'tauc' ? base : { ...base, suggest: i => M.urbachLines(U, ref ? M.taucWindow(ref.analyze(i).regs, files[i].hv) : null, files[i].hv) };
  const curve = (i, p)=>{ const f = files[i], hv = f.hv, Yraw = f.FR.map((v, k)=> spec.curve(v, hv[k], p)); return { Yraw, Ys: M.smoothY(U, Yraw, p.N) }; };
  const curves = (i, p)=>{ const c = curve(i, p); return { hv: files[i].hv, ...c, dYs: M.slopeOf(U, c.Ys, files[i].hv, p.N2) }; };
  const P = { mode: 'shared', shared: { ...spec.defaults }, sharedVlines: {}, per: [], suggested: false };
  return Object.assign(P, {
    spec,
    params: i => M.paramsOf(spec, P, i),
    vlinesFor: i => M.vlinesFor(U, spec, P, files, i),
    analyze(k){
      const p = P.params(k), vl = P.vlinesFor(k), c = curve(k, p), fits = M.fitsOf(U, spec, p, vl, c, files[k].hv);
      if (kind === 'tauc') return { ...M.taucEg(U, fits[0], fits[1], p.M, p.M2), regs: fits[0], regs2: fits[1], fits };
      let sub = null;
      if (ref && files[k]){ const r = ref.analyze(k).regs2, tp = ref.params(k); sub = M.subtracted(U, r, tp.a, tp.M2, files[k], p, vl); }
      return { ...M.urbachEu(U, fits[0], p.M), regs: fits[0], sub, fits };
    },
    autoSuggestAll: ()=> M.autoSuggestAll(U, spec, P, files, curves),
    suggestAt: i => M.suggestAt(U, spec, P, files, i, curves),
    back: v => M.copyPer(v),
    fit: ()=> M.fitPer(P, files),
    snapshot: ()=> M.panelSnapshot(P),
    restore: s => M.restorePanel(U, spec, P, s, files),
    csvs: n =>{ const fits = files.map((f, k)=> P.analyze(k)); return (kind === 'tauc' ? M.taucCsvs : M.urbachCsvs)(U, n, files, k=> P.params(k), fits); },
  });
}
// A file as the page loads it: read from its bytes, named, its energies made.
const loaded = (name, buf)=>{ const d = M.readDrs(decodeText(new Uint8Array(buf))); return M.withHv({ name, label: name.replace(/\.[^.]+$/, ''), ...d }); };

test('the window scan and its fit, E_g and E_U and their errors by the delta method, the curves over the points with a value, the edge', ()=>{
  const hv = axis(1, 0.01, 201);
  // An exact line: the fit gives it back, on M points, R² 1.
  const line = hv.map(x=> 2*x - 3), r = M.scanRegr(U, hv, line, 25, 1.5, 2.5);
  near(r.slope, 2, 1e-9, 'slope'); near(r.intercept, -3, 1e-9, 'intercept');
  near(r.R2, 1, 1e-12, 'R²');
  assert.deepEqual([r.n, r.bestIdx.length, hv[r.bestIdx[0]] >= 1.5 - 1e-12], [25, 25, true]);
  assert.equal(M.scanRegr(U, hv, line, 300, 1, 3).bestIdx.length, 0, 'fewer points than the window: none');
  // A flat stretch then a steep edge: the window on the edge (NRMSE over the window's range).
  const kink = hv.map((x, i)=> (x < 2 ? 0.01*x : 5*(x - 2) + 0.02) + (i % 2 ? 0.001 : -0.001));
  assert.ok(hv[M.scanRegr(U, hv, kink, 20, 1, 3).bestIdx[0]] >= 2, 'the steep part');
  // The window chosen on the smoothed curve, the line fitted to the data inside it; a point
  // with no value left out of both (the window reaches past it), or, strict, blocking it.
  const noisy = line.map((v, i)=> v + (i % 2 ? 0.01 : -0.01)), sm = M.smoothY(U, noisy, 3), holed = noisy.slice();
  holed[100] = NaN;
  const g = M.scanRegr(U, hv, M.smoothY(U, holed, 3), 25, 1.8, 2.2, holed);
  assert.ok(!g.bestIdx.includes(100) || g.n === 24, 'the point with no value left out');
  const s1 = M.scanRegr(U, hv, sm, 25, 1.5, 2.5, noisy);
  assert.ok(s1.n === 25 && Math.abs(s1.slope - 2) < 0.01 && s1.varM > 0);
  const st = hv.map((x, i)=> i % 10 === 5 ? NaN : x);
  assert.equal(M.scanRegr(U, hv, st, 12, 1, 3, null, true).bestIdx.length, 0, 'strict: no window of 12 without a point with no value');
  assert.equal(M.scanRegr(U, hv, st, 9, 1, 3, null, true).bestIdx.length, 9);
  // onFinite: the points with no value stay so, the others averaged with their neighbours that have one.
  assert.deepEqual(M.smoothY(U, [1, 2, NaN, 4, 5], 3).map(v=> Number.isNaN(v) ? 'x' : v), [1.5, 7/3, 'x', 11/3, 4.5]);
  assert.deepEqual(M.onFinite([1, NaN, 3], [0, 1, 2], (y, x)=> y.map((v, i)=> v + x[i])).map(v=> Number.isNaN(v) ? 'x' : v), [1, 'x', 5]);

  // E_g and its errors against the delta method (finite differences on the fits' parameters).
  const fitOn = (m, b, a, n, s)=>{ const R = rng(s), xs = axis(a, 0.01, n), ys = xs.map(x=> m*x + b + 0.05*R.n()); return { ...M.scanRegr(U, xs, ys, n, a, a + n), _x: xs }; };
  const t1 = fitOn(4, -8, 2.2, 30, 1), t2 = fitOn(0.3, 0.1, 1.2, 60, 2), eg = M.taucEg(U, t1, t2, 30, 60);
  near(eg.EgInt, (t2.intercept - t1.intercept)/(t1.slope - t2.slope), 1e-12, 'E_g on the baseline');
  near(eg.Eg, -t1.intercept/t1.slope, 1e-12, 'E_g on the x-axis');
  const T = (r, M_)=> U.tinv(M.T_Q, (r.n || M_) - 2);
  const delta = (f, ps, covs)=>{ const h = 1e-6, J = ps.map((p, i)=>{ const a = ps.slice(), b = ps.slice(); a[i] += h; b[i] -= h; return (f(a) - f(b))/(2*h); });
    return Math.sqrt(covs.reduce((t, [i, j, c])=> t + J[i]*J[j]*c, 0)); };
  const cov = (r, o, t)=> [[o, o, r.varM*t*t], [o+1, o+1, r.varB*t*t], [o, o+1, r.covMB*t*t], [o+1, o, r.covMB*t*t]];
  near(eg.EgIntErr, delta(([m1, b1, m2, b2])=> (b2 - b1)/(m1 - m2), [t1.slope, t1.intercept, t2.slope, t2.intercept], [...cov(t1, 0, T(t1, 30)), ...cov(t2, 2, T(t2, 60))]), 1e-7, 'E_g (baseline) error');
  near(eg.EgErr, delta(([m, b])=> -b/m, [t1.slope, t1.intercept], cov(t1, 0, T(t1, 30))), 1e-7, 'E_g (x-axis) error');
  const eu = M.urbachEu(U, t1, 30);
  assert.equal(eu.Eu, 1/t1.slope);
  near(eu.EuErr, Math.sqrt(t1.varM)/(t1.slope**2)*T(t1, 30), 1e-15, 'E_U\'s error');
  assert.deepEqual(M.xCross(U, { slope: 0, intercept: 1 }, 5), { x: NaN, err: NaN });
  assert.deepEqual(M.invSlope(U, { slope: NaN }, 5), { v: NaN, err: NaN });
  assert.equal(M.fmtE(3.14159, 0.0123, 'eV'), '3.142 ± 0.012 eV');
  assert.equal(M.fmtE(0.0761, NaN, 'meV', 1, 1000), '76.1 meV');
  assert.equal(M.fmtE(NaN, 1, 'eV'), '-');

  // The Tauc baseline's part of the subtracted slope's error: its derivatives exact, against
  // finite differences of the slope fitted on the same points.
  const f1 = loaded('drs1.csv', drsCsv({ Eg: 3.2 })), Fh = f1.hv, FR = f1.FR, ta = 0.5;
  const base = { slope: 0.02, intercept: 0.12, varM: 1e-6, varB: 4e-6, covMB: -1.5e-6, n: 100 };
  const sb = M.subtracted(U, base, ta, 100, f1, { N: 1, M: 25 }, { v1: 2.6, v2: 3.15 });
  assert.ok(isFinite(sb.regs.slope) && sb.EuErrBase > 0 && sb.inside > 25 && !sb.blocked);
  const idx = sb.regs.bestIdx.filter(i=> isFinite(sb.Yraw[i]));
  const slopeAt = ([m, b])=> U.fitLinear(idx.map(i=> Fh[i]), idx.map(i=>{ const y = m*Fh[i] + b; return Math.log(FR[i] - (y > 0 ? Math.pow(y, 1/ta)/Fh[i] : 0)); })).slope;
  const want = delta(slopeAt, [base.slope, base.intercept], cov(base, 0, T(base, 100)));
  near(M.subBaselineSlopeErr(U, sb.regs, sb.Yraw, base, ta, Fh, FR, 100), want, 1e-6*want, 'the baseline\'s part');
  near(sb.EuErr, Math.hypot(sb.EuErrFit, sb.EuErrBase), 1e-15, 'in quadrature');
  // A baseline above F(R) between the lines: no fit, the card told why.
  const high = M.subtracted(U, { ...base, intercept: 5 }, ta, 100, f1, { N: 1, M: 25 }, { v1: 2.6, v2: 3.15 });
  assert.ok(high.blocked && high.lost > 0 && !isFinite(high.regs.slope));
  assert.equal(M.subtracted(U, { slope: NaN, intercept: 1 }, ta, 100, f1, { N: 1, M: 25 }, { v1: 2.6, v2: 3.15 }), null);
  // The suggestion's edge (second derivative) on the fixture: inside the absorption edge.
  const p = { N: 1, N2: 20 }, Y = FR.map((v, k)=> Math.pow(v*Fh[k], 0.5)), Ys = M.smoothY(U, Y, 1);
  const e = M.curvatureEdge(U, { hv: Fh, dYs: M.slopeOf(U, Ys, Fh, 20) }, p);
  assert.ok(e.v1 > 2.6 && e.v1 < 3.2 && e.v2 > 3.2 && e.v2 < 4.6, JSON.stringify(e));
  assert.equal(M.curvatureEdge(U, { hv: [1, 2, 3], dYs: [1, 2, 3] }, p), null, 'too few points');
});

test('a file read: the standard format, the Cary\'s %R, a header naming its columns, points left out, refused; the reflectance', ()=>{
  const d = M.readDrs(drsCsv({ Eg: 3.2 }).toString('utf8'));
  assert.deepEqual([d.wl.length, d.warn, d.read, d.how, d.label, d.left], [551, false, undefined, 'its header names F(R) (“F(R)”), read as F(R) (the standard format)', undefined, undefined]);
  const c = caryCsv({ name: 'S1' }), cr = M.readDrs(c.buffer.toString('utf8'));
  assert.deepEqual([cr.label, cr.read, cr.warn, cr.wl.length], ['S1', 'R%', false, 1201]);
  cr.FR.forEach((F, i)=> near(M.reflOf(F), c.R[i], 1e-9, 'R back'));
  const ns = M.readDrs('Wavelength (nm);R (%)\n350;50\n351;105\n352;0\n353;NaN\n-5;40\n354;60\n');
  assert.deepEqual([ns.wl, ns.warn, ns.read, ns.left], [[350, 354], true, 'R%', { r: 1, zero: 1, inf: 1, wl: 1 }]);
  // (v567: how it was read, an info; the points left out, to check)
  assert.deepEqual(M.fileNotes(ns), { read: ['not a standard format: its header names the reflectance in % (“R (%)”), read as %R'], check: ['4 points left out: 1 with a wavelength not above 0, 1 with R outside 0–100 %, 1 with R = 0 %, where F(R) is infinite, 1 with a value that is no finite number'] });
  assert.deepEqual(M.readDrs('Wavelength,F(R)\n350,0.5\n351,0.6\n'), { wl: [350, 351], FR: [0.5, 0.6], warn: true, how: 'its header names F(R) (“F(R)”), read as F(R)' });
  assert.deepEqual(M.readDrs('350,0.5\n351,0.6\n'), { error: 'no header naming its columns (the wavelength, and F(R), %R, Abs or %T), and no Y Mode or YUNITS line naming its quantity: set the quantity in Import Options' });
  // (v630: another unit, converted to nm; one not read, said)
  assert.deepEqual(M.readDrs('Wavelength (eV),F(R)\n3.5,0.5\n').wl, [1239.842/3.5]);
  assert.deepEqual(M.readDrs('Wavelength (furlongs),F(R)\n3.5,0.5\n'), { error: 'its header names the x in a unit not read (Wavelength (furlongs))' });
  // (v633: F(R) and %R under one wavelength, two samples side by side; two wavelengths before one y, refused)
  assert.deepEqual(M.readDrs('Wavelength,F(R),%R\n350,0.5,40\n'), { samples: [
    { wl: [350], FR: [0.5], warn: true, how: 'its header names F(R) (“F(R)”), read as F(R); one of 2 samples side by side', k: 0 },
    { wl: [350], FR: [(1 - 0.4)**2/(2*0.4)], warn: true, how: 'its header names the reflectance in % (“%R”), read as %R; one of 2 samples side by side', read: 'R%', k: 1 }] });
  assert.deepEqual(M.readDrs('Wavelength,nm,F(R)\n350,350,0.5\n'), { error: 'which columns to read cannot be told: its header names 2 wavelength columns' });
  assert.deepEqual(M.readDrs('Wavelength,F(R)\n350,-1\n'), { error: 'no point with a physical value: 1 point left out: 1 with F(R) < 0' });
  // A file a project holds without its bytes: its points with a finite number and a wavelength
  // above 0, its notes as they were (a field of no kind left out).
  const g = M.restoredFile(U, { name: 'x', wl: [350, -1, 351, 352], FR: [0.5, 0.4, NaN, 0.6], warn: true, how: 'its header names F(R)', head: true, left: { neg: 2, zz: 3, r: 'x' } });
  assert.deepEqual(g, { name: 'x', wl: [350, 352], FR: [0.5, 0.6], warn: true, how: 'its header names F(R)', left: { neg: 2 } });
  assert.equal(M.restoredFile(U, { wl: [-1], FR: [1] }), null);
  assert.ok(Number.isNaN(M.reflOf(-0.1)));
  near(M.reflOf((1 - 0.4)**2/(2*0.4)), 40, 1e-12, 'R of F(R)');
  assert.equal(M.withHv({ wl: [1239.842] }).hv[0], 1);
});

/* v633: a file of several samples side by side (sideBySide, Custom's reader): each y column a
   sample against the wavelength before it, its quantity and its x's unit its own columns', its
   name over its pair, else DataTreat's own column's, else none; a sample with no point left out,
   said (none left: refused); a y before any wavelength, refused. A record of one read again from
   its bytes as its own sample (restoredFile, by k); one its file no longer holds, its spectrum
   kept, said; its bytes taken back by its sample (backOf); the Import Options' row of its file. */
/* v634: an absorbance and a transmittance (to v633 refused). An Abs (its header's, the Cary's
   standard export's, a Y Mode's, a JASCO's YUNITS, Log(1/R)) read as log₁₀(1/R) of a reflectance,
   F(R) of R = 10^−A, said; a transmittance (%T, T%, T (%), Transmittance with no unit by its
   values, the Cary's standard export's %T) and an Abs set to be a transmission's: their FR the
   absorbance A = −log₁₀ T, the file measured in transmission (isTrans); the points left out (an
   Abs below 0, A < 0, T outside its range or of 0); a bare "A" or "T" no quantity; what is said of
   the spectra (qName, byKind, the note's short name), the percent plot's T; the CSVs' columns,
   read back as they were; a project's record without its bytes keeping its quantity. */
test('an absorbance and a transmittance: read, the absorbance of a transmission in F(R)\'s place, its words, its CSVs (v634)', ()=>{
  const rows = [[400, 50], [500, 20], [600, 1]], body = rows.map(r=> r.join(',')).join('\n') + '\n', X = q => ({ text: null, q, x: '' });
  const km = R => (1 - R)**2/(2*R);
  // An Abs: log₁₀(1/R) of a reflectance.
  const a = M.readDrs('Wavelength (nm),Abs\n400,0.5\n500,0.1\n600,-0.01\n');
  assert.deepEqual([a.read, a.wl, a.left, a.how, M.isTrans(a), M.qShort(a)], ['A', [400, 500], { rabs: 1 }, 'its header names an absorbance (“Abs”), read as log₁₀(1/R) of a reflectance, R = 10^−A', false, 'Abs']);
  a.FR.forEach((v, i)=> near(v, km(10**-[0.5, 0.1][i]), 1e-12, 'F(R) of 10^−A'));
  near(M.reflOf(a.FR[0]), 100*10**-0.5, 1e-9, 'R back');
  for (const h of ['Absorbance (a.u.)', 'ABS.', 'Extinktion', 'OD', 'Log(1/R)', 'Assorbanza']) assert.equal(M.readDrs(`nm,${h}\n${body}`).read, 'A', h);
  for (const h of ['A', 'T', 'Abs (%)', 'Temperature', 'T (K)']) assert.ok(M.readDrs(`nm,${h}\n${body}`).error, h + ': no quantity');
  // A transmittance: its absorbance.
  const t = M.readDrs('Wavelength (nm),%T\n' + body);
  assert.deepEqual([t.read, M.isTrans(t), t.how, M.qShort(t)], ['T%', true, 'its header names the transmittance in % (“%T”), read as %T, a transmission, A = −log₁₀ T', '%T']);
  t.FR.forEach((v, i)=> near(v, -Math.log10(rows[i][1]/100), 1e-15, 'A = −log₁₀ T'));
  assert.deepEqual(M.pctOf(M.withHv(t)).map(v=> +v.toFixed(9)), rows.map(r=> r[1]), 'T back in %');
  for (const h of ['T%', 'T (%)', 'Transmittance (%)', 'Trasmittanza [%]', 'Durchlässigkeit (%)', '% T']) assert.equal(M.readDrs(`nm,${h}\n${body}`).read, 'T%', h);
  assert.deepEqual([M.readDrs('nm,Transmittance\n400,0.5\n500,0.2\n').read, M.readDrs('nm,Transmittance\n' + body).read], ['T', 'T%'], 'by its values');
  assert.deepEqual(M.readDrs('nm,%T\n400,0\n500,101\n600,50\n').left, { tzero: 1, t: 1 });
  assert.deepEqual(M.readDrs('nm,T\n400,0.5\n', X('T')).FR, [-Math.log10(0.5)]);
  // An Abs set to be a transmission's: A itself, one below 0 left out.
  const at = M.readDrs('Wavelength (nm),Abs\n400,0.5\n500,-0.01\n', X('At'));
  assert.deepEqual([at.read, at.FR, at.left, at.how, M.qShort(at)], ['At', [0.5], { aneg: 1 }, 'Import Options set its quantity, read as the absorbance of a transmission', 'Abs (T)']);
  // The Cary's standard export in %T and Abs: its name, the standard format; an Abs said.
  const cary = caryCsv({ name: 'S9' }).buffer.toString('utf8'), ct = M.readDrs(cary.replace('Wavelength (nm),%R,', 'Wavelength (nm),%T,')), ca = M.readDrs(cary.replace('Wavelength (nm),%R,', 'Wavelength (nm),Abs,'));
  assert.deepEqual([ct.label, ct.read, ct.warn, M.fileNotes(ct).read], ['S9', 'T%', false, []]);
  assert.deepEqual([ca.label, ca.read, ca.warn, M.fileNotes(ca).read], ['S9', 'A', false, ['its header names an absorbance (“Abs”), read as log₁₀(1/R) of a reflectance, R = 10^−A (the standard format)']]);
  // A Y Mode, a YUNITS: Abs, %T, Log(1/R); another, refused.
  assert.deepEqual(['Y Mode  Abs', 'Y Mode  %T', 'YUNITS,ABSORBANCE', 'Y Mode  Log(1/R)'].map(l=> M.readDrs(`${l}\n${body}`).read), ['A', 'T%', 'A', 'A']);
  assert.equal(M.readDrs('YUNITS,ABSORBANCE\n' + body).how, 'its line “YUNITS,ABSORBANCE” names an absorbance, read as log₁₀(1/R) of a reflectance, R = 10^−A');
  assert.deepEqual(M.readDrs('YUNITS,ABS*FACTOR\n' + body), { error: 'its line "YUNITS,ABS*FACTOR" names ABS*FACTOR, not a quantity read (F(R), a reflectance, an absorbance, a transmittance): set the quantity in Import Options' });
  // What the spectra are called.
  const r = { read: 'R%' }, tr = { read: 'T%' };
  assert.deepEqual([M.qName([r]), M.qName([tr, { read: 'At' }]), M.qName([r, tr]), M.byKind([r, tr], 'R', 'T'), M.qIn('F(R) or A'), M.qIn('A')], ['F(R)', 'A', 'F(R) or A', 'R or T', '(F(R) or A)', 'A']);
  assert.deepEqual([M.isTrans({}), M.isTrans({ read: 'constructor' }), M.qShort({ read: 'toString' })], [false, false, 'F(R)'], 'a quantity that is none: F(R)');
  assert.deepEqual(M.IMPORT.fields[0].choices.map(c=> c[0]), ['', 'R%', 'R', 'F', 'A', 'At', 'T%', 'T']);
  // The CSVs: a transmission's A and T, read back as they were (several samples at once).
  const s1 = M.withHv({ label: 'film', ...t }), s2 = M.withHv({ label: 'powder', ...M.readDrs('Wavelength (nm),%R\n' + body) });
  const C = Object.fromEntries(M.spectraCsvs(U, [s1, s2]).map(e=> [e.name, e.text]));
  assert.deepEqual(Object.values(C).map(c=> c.split('\n')[0]), ['wavelength_nm_film;A_transmission_film;wavelength_nm_powder;FR_powder', 'wavelength_nm_film;T_percent_film;wavelength_nm_powder;R_percent_powder', 'energy_eV_film;A_transmission_film;energy_eV_powder;FR_powder']);
  for (const [n, text] of Object.entries(C)){
    const back = M.readDrs(text.replace(/;/g, ','));
    assert.deepEqual(back.samples.map(x=> [x.label, x.read]), [['film', n === 'reflectance_R.csv' ? 'T%' : 'At'], ['powder', n === 'reflectance_R.csv' ? 'R%' : undefined]], n);
    back.samples[0].FR.forEach((v, i)=> near(v, s1.FR[i], 1e-5, n + ': A back'));
  }
  // A project's record without its bytes: its quantity kept.
  assert.equal(M.restoredFile(U, { name: 'f', wl: [400], FR: [0.3], read: 'T%', warn: true, how: 'x' }).read, 'T%');
  assert.equal(M.restoredFile(U, { name: 'f', wl: [400], FR: [0.3], read: 'constructor' }).read, undefined);
});

test('several samples side by side: a sample each, its name, its quantity, one left out; a record read again as its sample (v633)', ()=>{
  const dt = 'wavelength_nm_A,R_percent_A,energy_eV_B,FR_B,wavelength_nm_C,FR_C\n400,50,3,0.5,400,-1\n500,60,2.5,0.4,,\n';
  const r = M.readDrs(dt);
  assert.deepEqual(r.samples.map(s=> [s.k, s.label, s.read, s.wl.map(w=> +w.toFixed(3)), s.FR.map(v=> +v.toFixed(6))]),
    [[0, 'A', 'R%', [400, 500], [0.25, (0.4*0.4/1.2).toFixed(6)*1]], [1, 'B', undefined, [413.281, 495.937], [0.5, 0.4]]]);
  assert.equal(r.samples[1].how, 'its header names F(R) (“FR_B”), read as F(R); its x in eV (“energy_eV_B”), converted to nm; one of 3 samples side by side');
  assert.deepEqual(r.skipped, ['its sample 3 (C) left out: no point with a physical value: 1 point left out: 1 with F(R) < 0']);
  assert.deepEqual(M.readDrs('Wavelength,F(R),Wavelength,F(R)\n400,-1,400,-2\n'), { error: 'its sample 1 left out: no point with a physical value: 1 point left out: 1 with F(R) < 0; its sample 2 left out: no point with a physical value: 1 point left out: 1 with F(R) < 0' });
  assert.deepEqual(M.readDrs('F(R),Wavelength,F(R)\n0.5,400,0.4\n'), { error: 'which columns to read cannot be told: its header names 2 F(R) columns' });
  // The quantity set for the file: every sample's.
  assert.deepEqual(M.readDrs(dt, { text: null, q: 'F', x: '' }).samples.map(s=> s.FR[0]), [50, 0.5]);
  // A record of a sample, its bytes read again (as a project opens): its own sample.
  const bytes = new TextEncoder().encode(dt), rec = k => ({ name: 'dt.csv · ' + (k + 1), src: 'dt.csv', k, label: 'mine', rawBytes: bytes, wl: [1], FR: [1] });
  const g = M.restoredFile(U, rec(1));
  assert.deepEqual([g.wl, g.FR, g.label, g.k, g.how], [r.samples[1].wl, r.samples[1].FR, 'mine', 1, r.samples[1].how]);
  const gone = M.restoredFile(U, rec(2));
  assert.deepEqual([gone.wl, gone.FR], [[1], [1]], 'its file holds it no more: its spectrum kept');
  assert.equal(M.heldNote(rec(2)), 'its bytes no longer read: its sample 3 is not read in it: its data are those the project holds');
  assert.equal(M.heldNote(rec(1)), '');
  // Its bytes taken back: by its sample's spectrum.
  const lost = { ...rec(1), rawBytes: null, wl: r.samples[1].wl, FR: r.samples[1].FR };
  assert.equal(M.backOf({ name: 'dt.csv', data: r, bytes }, lost).rawBytes, bytes);
  assert.equal(M.backOf({ name: 'dt.csv', data: r, bytes }, { ...lost, k: 0 }), null, 'another sample\'s spectrum');
  assert.equal(M.backOf({ name: 'other.csv', data: r, bytes }, lost), null);
  // The window's row: the file, its samples' names and how they were read.
  const fs = r.samples.map(s=> ({ ...s, src: 'dt.csv', rawBytes: bytes }));
  assert.deepEqual(M.importRow('dt.csv', fs), { name: 'dt.csv', read: `A: ${r.samples[0].how}; B: ${r.samples[1].how}` });
  assert.deepEqual(M.importRow('dt.csv', fs, { text: { enc: '', sep: ';', dec: '', skip: 0 }, q: '', x: '' }).bad, true);
});

test('a card\'s parameters and lines: all and one, values that are no number, a file taken back in, the toggle, the fields, the suggestion', ()=>{
  const files = [loaded('drs1.csv', drsCsv({ Eg: 3.2 })), loaded('drs2.csv', drsCsv({ Eg: 2.9, A: 45, seed: 4 }))];
  const T = panel('tauc', files);
  T.restore({ mode: 'per', shared: { a: 2, N: 'x', M: 1 }, sharedVlines: { v1: 2, v2: 3, v3: 1.5, v4: 1.9 }, per: [{ N: 4, M2: 1e9, vlines: { v1: 2.5 } }, 'q'] });
  assert.deepEqual(T.snapshot(), { mode: 'per', shared: { a: 2, N: 1, N2: 20, M: 25, M2: 100 }, sharedVlines: { v1: 2, v2: 3, v3: 1.5, v4: 1.9 }, per: [{ N: 4, M2: 1e9, vlines: undefined }, { vlines: undefined }], suggested: true });
  assert.deepEqual([T.params(0), T.params(1)], [{ a: 2, N: 4, N2: 20, M: 25, M2: 1e9 }, { a: 2, N: 1, N2: 20, M: 25, M2: 100 }]);
  assert.deepEqual(Object.keys(T.vlinesFor(0)), ['v1', 'v2', 'v3', 'v4'], 'one mode: the sample\'s own default lines');
  // To all: the common set the sample's on show; to one: each sample from it.
  M.switchMode(U, T.spec, T, files, 0);
  assert.equal(T.mode, 'shared'); assert.equal(T.shared.N, 4); assert.equal(T.sharedVlines, T.vlinesFor(1));
  M.switchMode(U, T.spec, T, files, 1);
  assert.deepEqual([T.per[1].N, T.per[1].vlines], [4, T.sharedVlines]);
  M.storeValues(T, 1, M.fieldValues(T.spec.keys, k=> ({ a: 0.5, N: 2.6, N2: undefined, M: 1, M2: 80 })[k]));
  assert.deepEqual(T.params(1), { a: 0.5, N: 3, N2: 1, M: 2, M2: 80 });
  // A file taken back in: the entry it left with, copied.
  const left = { N: 3, vlines: { v1: 1 } }, back = T.back(left);
  assert.deepEqual(back, left);
  assert.ok(back !== left && back.vlines !== left.vlines);
  // The suggestion: one set for all (the edges' union, the baseline below the lowest), each its own in one.
  const A = panel('tauc', files);
  A.autoSuggestAll();
  const own = files.map((f, i)=> M.suggestOne(U, A.spec, A, files, i, (j, p)=>{ const c = { Yraw: f.FR.map((v, k)=> Math.pow(v*f.hv[k], p.a)) }; c.Ys = M.smoothY(U, c.Yraw, p.N); return { hv: f.hv, ...c, dYs: M.slopeOf(U, c.Ys, f.hv, p.N2) }; }));
  assert.deepEqual(A.sharedVlines, { v1: Math.min(own[0].v1, own[1].v1), v2: Math.max(own[0].v2, own[1].v2), v3: Math.min(own[0].v1, own[1].v1) - 0.85, v4: Math.min(own[0].v1, own[1].v1) - 0.1 });
  assert.equal(A.suggested, true);
  // An Urbach card's lines: from 1 eV under the middle of its reference's region to its start; none, at rest.
  const W = panel('urbach', files, A);
  W.autoSuggestAll();
  const w0 = M.taucWindow(A.analyze(0).regs, files[0].hv);
  assert.deepEqual(W.per[0].vlines, { v1: (w0[0] + w0[1])/2 - 1, v2: w0[0] });
  assert.deepEqual(M.urbachLines(U, null, [1, 2, 3]), { v1: 1.5, v2: 2.5 });
  assert.equal(M.taucWindow({ bestIdx: [] }, [1]), null);
});

test('a project from before the suggestion\'s flag: lines saved, common or a sample\'s own, count as placed (v569)', ()=>{
  const files = [loaded('drs1.csv', drsCsv({ Eg: 3.2 })), loaded('drs2.csv', drsCsv({ Eg: 2.9, A: 45, seed: 4 }))];
  // An Urbach card keeps every sample's lines its own: none common, its own placed.
  const W = panel('urbach', files);
  W.restore({ mode: 'shared', shared: {}, per: [{ vlines: { v1: 2, v2: 2.8 } }, {}] });
  assert.equal(W.suggested, true, 'an Urbach card\'s own lines');
  // A Tauc card in one mode, its lines a sample's own.
  const T = panel('tauc', files);
  T.restore({ mode: 'per', per: [{}, { vlines: { v1: 2.5, v2: 3, v3: 1.5, v4: 2 } }] });
  assert.equal(T.suggested, true, 'a Tauc card\'s own lines in one mode');
  // As before: the common lines; none at all; a line that is no number; the flag as saved.
  T.restore({ sharedVlines: { v1: 2, v2: 3, v3: 1.5, v4: 1.9 } });
  assert.equal(T.suggested, true);
  T.restore({ mode: 'per', per: [{}, {}] });
  assert.equal(T.suggested, false);
  W.restore({ per: [{ vlines: { v1: 'x', v2: 2 } }, null] });
  assert.equal(W.suggested, false);
  W.restore({ per: [{ vlines: { v1: 2, v2: 2.8 } }], suggested: false });
  assert.equal(W.suggested, false, 'a newer one\'s flag as it was saved');
  // Its lines then kept through a switch back to its kind (tauc.js switched: suggested only when not placed).
  W.restore({ per: [{ vlines: { v1: 2, v2: 2.8 } }, {}] });
  if (!W.suggested) W.autoSuggestAll();
  assert.deepEqual(W.per[0].vlines, { v1: 2, v2: 2.8 });
});

/* v583: an old project opens as this version reads it, its spectra read again from their bytes.
   Made here as older versions saved it: a file whose bytes read as another spectrum than the one
   it holds (an older reader's), its energies held too (to v517); one whose bytes are numbers (to
   v483), read as F(R) with no header (to v509); one whose bytes are gone; one whose bytes the
   reader refuses; a card's settings with the common lines under their old key, the fields by
   their ids (to v514) and the widths in eV (v515 to v519). */
test('an old project: old fields ignored, the defaults, its spectra read again from their bytes, a file without them said (v583)', ()=>{
  const b1 = new Uint8Array(drsCsv({ Eg: 3.2 })), b2 = new Uint8Array(drsCsv({ Eg: 2.9, A: 45, seed: 4 })), now = loaded('drs1.csv', b1);
  const old = [{ name: 'drs1.csv', label: 'mine', color: '#123', wl: [400, 500], FR: [1, 2], hv: [3.1, 2.48], warn: true, rawBytes: b1 },
    { name: 'drs2.csv', label: 'b', wl: [400, 500, 600], FR: [1, 2, 3], warn: true, rawBytes: [...b2] },
    { name: 'drs3.csv', label: 'c', wl: [400, 500, 600], FR: [1, 2, 3], rawBytes: null },
    { name: 'drs4.csv', label: 'd', wl: [400, 500], FR: [1, 2], rawBytes: new TextEncoder().encode('350,0.5\n351,0.6\n') }];
  let files;
  assert.doesNotThrow(()=>{ files = old.map(f=> M.withHv(M.restoredFile(U, f))); });
  // read again from its bytes: the spectrum they read as now, how; its label and colour its own; its energies made anew
  assert.deepEqual([files[0].wl, files[0].FR, files[0].warn, files[0].label, files[0].color, files[0].hv], [now.wl, now.FR, false, 'mine', '#123', now.hv]);
  assert.ok(!Object.keys(files[0]).includes('hv'), 'its energies no field of its own');
  // bytes as numbers: none; the spectrum it holds, read so by no reader of now: no word of how
  assert.deepEqual([files[1].rawBytes, files[1].wl, files[1].warn, M.fileNotes(files[1]).read], [null, [400, 500, 600], false, []]);
  assert.deepEqual(files.map(M.heldNote), ['', 'its bytes are not stored: its data are those the project holds; load it again to take its bytes back', 'its bytes are not stored: its data are those the project holds; load it again to take its bytes back',
    'its bytes no longer read: no header naming its columns (the wavelength, and F(R), %R, Abs or %T), and no Y Mode or YUNITS line naming its quantity: set the quantity in Import Options: its data are those the project holds']);
  assert.deepEqual(files[3].wl, [400, 500]);
  // a card's settings: the old fields ignored, the defaults; its lines and parameters of now kept
  const T = panel('tauc', files.slice(0, 2)), lines = { v1: 2.95, v2: 3.6, v3: 2.1, v4: 2.85 };
  T.restore({ mode: 'per', vlines: { v1: 1, v2: 2, v3: 3, v4: 4 }, params: { A: '2', N: '4' }, shared: { w: 0.03, W: 0.25, W2: 0.5 }, per: [{ W: 0.2, M2: 80, vlines: lines }, { w2: 0.1 }], suggested: true });
  assert.deepEqual([T.shared, T.sharedVlines, T.per], [M.TAUC_DEF, {}, [{ M2: 80, vlines: lines }, {}]]);
  // its fits worked out again from the spectrum read from its bytes: as a project of now's
  const F = panel('tauc', [now, files[1]]);
  F.restore({ mode: 'per', per: [{ M2: 80, vlines: lines }, {}], suggested: true });
  assert.equal(canon(T.analyze(0)), canon(F.analyze(0)));
  assert.ok(Number.isFinite(T.analyze(0).Eg));
});

/* v586: an old project as this version reads it. An Urbach card's state with common lines (an
   older version's: to v568 an Urbach card's lines were common) and a sample with none: its lines
   the default lines (to v585 the common set). */
test('an old project: an Urbach sample of no lines beside common ones, the default lines (v586)', ()=>{
  const files = [loaded('drs1.csv', drsCsv({ Eg: 3.2 })), loaded('drs2.csv', drsCsv({ Eg: 2.9, A: 45, seed: 4 }))], own = { v1: 2.9, v2: 3.1 };
  const W = panel('urbach', files);
  W.restore({ mode: 'shared', sharedVlines: { v1: 2.5, v2: 2.7 }, per: [{ vlines: own }, {}], suggested: true });
  assert.deepEqual([W.vlinesFor(0), W.vlinesFor(1)], [own, M.defaultLinesOf(U, M.URBACH, files[1])]);
});

/* v587: an Urbach card's common lines (an older version's, to v568) are no parameter any more:
   not read (the panel's common set none, the state saved holds none), not counted as lines
   placed. Its state with no flag and no lines of its samples' own is a new card's: awaiting
   says so (v589: to v588 restorePanel's return), and the page suggests its lines as for a card
   added (tauc.js setupAnalysis; drspoints): the lines of a new card. To v586 kept and counted as placed: the default lines.
   A Tauc card's common lines read as ever; a flag saved, as it says. */
test('an old project: an Urbach card\'s common lines not read, its state of no lines a new card\'s (v587)', ()=>{
  const files = [loaded('drs1.csv', drsCsv({ Eg: 3.2 })), loaded('drs2.csv', drsCsv({ Eg: 2.9, A: 45, seed: 4 }))], L = { v1: 2.5, v2: 2.7 }, T4 = { v1: 2, v2: 3, v3: 1.5, v4: 1.9 };
  const W = panel('urbach', files), T = panel('tauc', files), N = panel('urbach', files), waits = P => M.awaiting(U, P);
  W.restore({ mode: 'shared', sharedVlines: L, per: [{}, {}] });
  assert.deepEqual([waits(W), W.suggested, W.sharedVlines, W.snapshot().sharedVlines], [true, false, {}, {}]);
  W.autoSuggestAll(); N.autoSuggestAll();
  assert.deepEqual([W.snapshot(), waits(W)], [N.snapshot(), false], 'suggested: a new card\'s lines');
  W.restore({ sharedVlines: L, per: [{ vlines: { v1: 2, v2: 2.8 } }, {}] });
  assert.deepEqual([waits(W), W.suggested], [false, true], 'a sample\'s own lines: placed');
  T.restore({ sharedVlines: T4 });
  assert.deepEqual([waits(T), T.suggested, T.sharedVlines], [false, true, T4], 'a Tauc card\'s common lines');
  T.restore({});
  assert.deepEqual([waits(T), T.suggested], [true, false]);
});

/* v589: a card waiting for its lines (tauc-model.js awaiting): none placed and none suggested,
   flag or none (a card added, or a project's put back, with no file to suggest from: v587 saved
   it so, its flag false), its lines suggested by the page as soon as a file is there (tauc.js
   setupAnalysis; oldprojects). Lines placed, the flag false (a card of v587 drawn with the
   default lines and moved by hand), or the flag true with no lines: none suggested. To v588 a
   flag false said nothing of it (restorePanel's `fresh`, no flag alone, and only as the project
   opened with a file in). */
test('a card waiting for its lines: none placed, none suggested, whatever its flag (v589)', ()=>{
  const files = [loaded('drs1.csv', drsCsv({ Eg: 3.2 })), loaded('drs2.csv', drsCsv({ Eg: 2.9, A: 45, seed: 4 }))], waits = P => M.awaiting(U, P);
  const W = panel('urbach', files), T = panel('tauc', files);
  assert.equal(waits(T), true, 'a card made');
  for (const [s, w] of [[{ per: [{}, {}], suggested: false }, true], [{ per: [] }, true], [{ per: [{ vlines: { v1: 2, v2: 2.8 } }, {}], suggested: false }, false], [{ per: [{}, {}], suggested: true }, false]]){
    W.restore(s); assert.equal(waits(W), w, JSON.stringify(s));
  }
  T.restore({ sharedVlines: {}, per: [], suggested: false }); assert.equal(waits(T), true);
  T.autoSuggestAll(); assert.equal(waits(T), false, 'suggested');
  T.restore({ sharedVlines: { v1: 2, v2: 3, v3: 1.5, v4: 1.9 }, suggested: false }); assert.equal(waits(T), false, 'lines placed, its flag false');
});

/* v586: a file whose reader throws on its bytes as a project opens (made here by bytes no decoder
   takes): the spectrum the project holds, said with why, kept by its bytes (to v585 the throw
   left the file out). */
test('an old project: a reader that throws, the spectrum held, said (v586)', ()=>{
  const bytes = new Proxy(new Uint8Array(drsCsv({ Eg: 3.2 })), {});
  let f;
  assert.doesNotThrow(()=>{ f = M.restoredFile(U, { name: 'x.csv', label: 'x', wl: [400, 500], FR: [1, 2], rawBytes: bytes }); });
  assert.deepEqual([f.wl, f.FR, f.rawBytes], [[400, 500], [1, 2], bytes]);
  assert.match(M.heldNote(f), /^its bytes no longer read: could not be read: .+: its data are those the project holds$/);
  assert.equal(M.readingOf(bytes), M.readingOf(bytes), 'kept by its bytes');
});

test('the references, the Results\' words, series and ranges', ()=>{
  const recs = [{ id: 1, type: 'urbach', ref: 3, refAuto: false }, { id: 2, type: 'tauc' }, { id: 3, type: 'urbach', ref: null, refAuto: true },
    { id: 4, type: 'urbach', ref: 2, refAuto: false }, { id: 5, type: 'tauc' }, { id: 6, type: 'urbach', ref: 2, refAuto: true }];
  const by = id => recs.find(a=> a.id === id) || null;
  assert.deepEqual(M.fixRefs(recs, by).map(a=> a.id), [1, 3, 6]);
  assert.deepEqual(recs.map(a=> [a.ref, a.refAuto]), [[null, true], [undefined, undefined], [2, true], [2, false], [undefined, undefined], [5, true]]);
  assert.deepEqual(M.readAnalysis(U, { egSel: ['z'], ref: 2.5, refAuto: 0, states: { tauc: { per: [1, 2, 3] }, urbach: 5, gone: {}, constructor: {} } }, new Set([1])),
    { ref: null, refAuto: true, egSel: ['x', 'b'], states: { tauc: { per: [1, 3] } } });
  assert.equal(M.taucName([2, 2]), 'Tauc: allowed direct');
  assert.equal(M.taucName([2, 0.5]), 'Tauc');
  assert.deepEqual(M.taucLabels([2/3, 2/3]), { aLabel: '2/3', egLabel: 'Direct', title: 'Forbidden Direct Energy Band Gap' });
  assert.deepEqual(M.taucLabels([2, 0.5]), { aLabel: 'a', egLabel: '', title: 'Energy Band Gap' });
  const fits = [{ Eg: 3, EgErr: 0.1, EgInt: 3.1, EgIntErr: 0.2, Eu: 0.05, EuErr: 0.001, sub: null }, { Eg: -1, EgErr: NaN, EgInt: NaN, EgIntErr: NaN, Eu: 0.08, EuErr: 0.002, sub: { Eu: 0.07, EuErr: 0.003 } }];
  assert.deepEqual(M.egSeries(fits, ['b']).map(s=> [s.key, s.vals, s.errs]), [['b', [3.1, NaN], [0.2, NaN]]]);
  assert.deepEqual(M.euSeries(fits).map(s=> [s.key, s.vals.map(v=> +v.toFixed(9))]), [['p', [50, 80]], ['s', [NaN, 70]]]);
  assert.equal(M.noSubWhy(false, fits, 'F(R)'), 'No Tauc reference: nothing to subtract');
  assert.equal(M.noSubWhy(true, [{ sub: null }], 'F(R)'), "The Tauc reference's baseline has no fit: nothing to subtract");
  assert.equal(M.noSubWhy(true, fits, 'A'), 'No subtracted fit for any sample: the Tauc baseline lies above A in the Urbach region (the card says where)', 'v634: a transmission\'s A');
  // The plain curves ranged in full, the subtracted from their regions up, at the 5th percentile.
  const ys = [axis(0, 1, 101), null], hvs = [axis(1, 0.01, 101)];
  assert.deepEqual(M.urbachRange(ys, hvs, true, ()=> 0), [-5, 105]);
  const from = M.urbachRange(ys, hvs, false, ()=> 1.5), v = ys[0].filter((y, i)=> hvs[0][i] >= 1.5);
  near(from[0], v[Math.floor(0.05*(v.length - 1))] - 0.05*(100 - v[Math.floor(0.05*(v.length - 1))]), 1e-12, 'from the region up, its 5th percentile');
  assert.deepEqual(M.urbachRange([null], [], true, ()=> 0), [-0.05, 1.05]);
  assert.deepEqual(M.logRange([[NaN]]), [-1.04, 0.04]);
  assert.deepEqual(M.curveRange(U, M.TAUC, [0, 2, NaN]), [0, 2.1]);
  assert.deepEqual(M.curveRange(U, M.URBACH, [-1, 1]), [-1.1, 1.1]);
  assert.deepEqual(M.curveTraces(U, M.TAUC, { Yraw: [0, 1], Ys: [0, 2], dYs: [5, 7] }).map(t=> t.ys), [[0, 1], [0, 2], [0, 2]]);
  assert.equal(M.windowFit(M.TAUC.windows[0], { v1: 1, v2: 2 }, [1, 1.5, 2, 3], [0, NaN, 1, 1], { M: 2 }, 'fit'), 'fit');
  assert.equal(M.windowFit(M.TAUC.windows[0], { v1: 2, v2: 1 }, [1, 1.5, 2, 3], [0, NaN, 1, 1], { M: 3 }, 'fit'), null);
  assert.equal(M.statText({ R2: 0.98765 }, 'R2'), '0.9877'); assert.equal(M.statText(null, 'R2'), '-');
});

test('the cards\' markup and alerts, every label escaped', ()=>{
  const t = H.cardBody({ id: 4, type: 'tauc' }, HU), u = H.cardBody({ id: 5, type: 'urbach' }, HU);
  for (const id of ['an4Svg', 'an4A', 'an4N', 'an4N2', 'an4M', 'an4M2', 'an4ModeAll', 'an4Eg', 'an4EgInt', 'an4Alert', 'an4Suggest', 'an4NExp', 'an4Idx']) assert.ok(t.includes(`id="${id}"`), id);
  assert.equal((t.match(/<option /g) || []).length, 4);
  for (const id of ['an5Ref', 'an5EuS', 'an5LegSub', 'an5LegSubFit', 'an5LegBand', 'an5RMSE1s']) assert.ok(u.includes(`id="${id}"`), id);
  assert.ok(!u.includes('an5A"') && !u.includes('an5M2'));
  const rt = H.resHtml({ id: 4, type: 'tauc' }, HU), ru = H.resHtml({ id: 5, type: 'urbach' }, HU);
  assert.ok(rt.includes('id="an4EgSel"') && rt.includes('id="an4BarTitle"') && !rt.includes('an4R3'));
  assert.ok(['R1', 'R2', 'R3', 'R4', 'RS', 'RA4'].every(k=> ru.includes(`id="an5${k}"`)) && ru.includes('cap-row'));
  assert.ok(H.taucInfo('<b>x</b>').endsWith(' <b>x</b>') && H.urbachInfo('Y').includes('E<sub>U</sub> = 1 / slope'));
  // (v630: a button opening the Import Options on the file, its title how it was read)
  assert.equal(H.readNote({ name: 'a<b>.csv', read: 'R%', warn: false, how: 'its header names the reflectance in % (“%R”), read as %R (the standard format)' }, HU),
    '<button type="button" class="io-note" data-io="a&lt;b&gt;.csv" title="its header names the reflectance in % (“%R”), read as %R (the standard format). Import Options… to change it.">%R</button>');
  assert.equal(H.readNote({ name: 'x', warn: true, read: 'R' }, HU), '<button type="button" class="io-note" data-io="x" title="read as R; not a standard format. Import Options… to change it.">R</button>');
  assert.equal(H.readNote({ name: 'x', warn: true }, HU), '<button type="button" class="io-note" data-io="x" title="read as F(R); not a standard format. Import Options… to change it.">F(R)</button>');
  // (v567: an error, no result; to v566 a warning)
  assert.equal(H.negWarnHtml([{ label: '<i>a' }, { label: 'b' }], [-1, 2], 'E<sub>g</sub>', HU), '<div class="alert bad">✕ Negative E<sub>g</sub> for:<br>&lt;i&gt;a</div>');
  assert.equal(H.negWarnHtml([{ label: 'b' }], [NaN], 'x', HU), '');
  assert.match(H.blockedHtml({ lost: 3, inside: 40, neg: 1 }, 'F(R)'), /above F\(R\) at 3 of the 40 points between the lines with F\(R\) > 0, where F\(R\) − F<sub>b<\/sub> has no logarithm/);
  assert.match(H.blockedHtml({ lost: 3, inside: 40, neg: 0 }, 'A'), /above A at 3 of the 40 points between the lines, where A − A<sub>b<\/sub> has no logarithm/, 'v634: a transmission\'s A');
  for (const id of ['an4NQ', 'an5NQ']) assert.ok((id === 'an4NQ' ? t : u).includes(`id="${id}"`), id);
  assert.equal(H.TOO_SMALL, '<div class="alert warn">⚠ Interval too small: too few points for the regression.</div>');
  assert.equal(H.sup('2/3'), '<tspan baseline-shift="super" font-size="8">2/3</tspan>');
});

/* ---- The fixtures as v555's page analysed them ----
   Two spectra dropped (the Tauc card's lines suggested on both), then the Cary's %R export
   and a file of no standard format with points left out, then an Urbach card added (its
   lines suggested on the Tauc card's regions): every CSV the page wrote, as v555 wrote it
   (golden.page: their SHA-256, taken on v555's page). */
function nonStandard(){
  const d = drsCsv({ Eg: 3.0, A: 50, seed: 9 }).toString('utf8').split('\n'), rows = ['Wavelength (nm);R (%)'];
  d.slice(2).filter(Boolean).forEach((r, i)=>{
    const [w, f] = r.split(','), F = +f, R = 100/(1 + F + Math.sqrt(F*F + 2*F));
    let v = R.toFixed(6).replace('.', ',');
    if (i === 10) v = '105'; if (i === 20) v = '0'; if (i === 30) v = 'NaN';
    rows.push((i === 40 ? '-5' : w) + ';' + v);
  });
  return Buffer.from(rows.join('\n') + '\n');
}
function pageSession(){
  const files = [loaded('drs1.csv', drsCsv({ Eg: 3.2 })), loaded('drs2.csv', drsCsv({ Eg: 2.9, A: 45, seed: 4 }))];
  const T = panel('tauc', files), out = {};
  T.fit(); T.autoSuggestAll();
  const name = 'Tauc allowed indirect', all = ()=> [...M.spectraCsvs(U, files), ...T.csvs(name)];
  out.two = all();
  files.push(loaded('cary.csv', caryCsv({ name: 'Cary S1', Eg: 3.05 }).buffer), loaded('nonstd.csv', nonStandard()));
  T.fit();
  const W = panel('urbach', files, T);
  W.fit(); W.autoSuggestAll();
  out.four = [...all(), ...W.csvs('Urbach · ' + name)];
  return out;
}

/* ---- Cases as v555's tauc.js gave them ----
   Random spectra (steps of 0.5 to 2 nm, either way, a point of F(R) ≤ 0 now and then), a
   saved state (all or one, values that are no number, widths in eV; an Urbach card's common
   lines, an older version's: v586, a sample of none takes the default lines), the suggestion or a
   sample's, a reference for the Urbach card, a file taken back in: every state, fit and
   CSV, each case's digest (tests/golden/taucmodel.json). `mk(kind, files, ref)` a card's
   panel (here panel() above). */
function cases(){
  const R = rng(556), u = R.u, n = R.n, pick = a => a[Math.floor(u()*a.length)], ri = (a, b)=> a + Math.floor(u()*(b - a + 1));
  const spectrum = k =>{
    const step = pick([1, 2, 0.5, 1.5]), w0 = pick([200, 250, 300]), w1 = pick([700, 800]), Eg = 2.4 + u()*1.2, A = 20 + u()*60, Eu = 0.04 + u()*0.12;
    const base = pick([0.05, 0.002, 0.3]), noise = pick([0.0005, 0.005, 0.02]), wl = [], FR = [];
    for (let w = w0; w <= w1; w += step){ const e = 1239.842/w; let F = base + (e > Eg ? A*(e - Eg)**2/e : 0) + 0.02*Math.exp(Math.min(0, e - Eg)/Eu) + noise*n(); if (u() < 0.01) F = -0.01; wl.push(w); FR.push(F); }
    if (u() < 0.3){ wl.reverse(); FR.reverse(); }
    return { name: 's' + k + '.csv', label: 's' + k, wl, FR };
  };
  const params = keys => Object.fromEntries(keys.filter(()=> u() < 0.8).map(k=> [k, k === 'a' ? pick([0.5, 2, 2/3, 1/3, 'x']) : pick([ri(1, 9), ri(2, 60), ri(2, 150), 0, 'y', null])]));
  // (the widths in eV of v515 to v519, under their names then: an old field, ignored)
  const EV = { N: 'w', N2: 'w2', M: 'W', M2: 'W2' }, ev = keys => Object.fromEntries(keys.filter(k=> k !== 'a' && u() < 0.5).map(k=> [EV[k], pick([0, 0.03, 0.15, 0.2, 0.5, 0.1, -1])]));
  const lines = (keys, f)=>{ if (u() < 0.15) return pick([null, {}]); const lo = Math.min(...f.wl.map(x=> 1239.842/x)), hi = Math.max(...f.wl.map(x=> 1239.842/x)); return Object.fromEntries(keys.map(k=> [k, lo + u()*(hi - lo)])); };
  const state = (S, files)=> ({ mode: pick(['shared', 'per']), shared: { ...params(S.keys), ...(u() < 0.4 ? ev(S.keys) : {}) }, sharedVlines: lines(S.lineKeys, files[0]),
    per: files.map(f=> u() < 0.1 ? null : { ...params(S.keys), ...(u() < 0.3 ? ev(S.keys) : {}), vlines: lines(S.lineKeys, f) }), suggested: pick([true, false, undefined]) });
  return Array.from({ length: 36 }, (_, c)=>{
    const files = Array.from({ length: ri(1, 3) }, (_, k)=> spectrum(c*10 + k));
    return { files, tauc: state(M.TAUC, files), urbach: state(M.URBACH, files), suggest: pick(['all', 'one', 'none']), at: ri(0, files.length - 1), ref: u() < 0.75,
      // (backFile: the spectrum a file taken back in had, read till v582: drawn still, so that the
      // cases' random numbers stay as they were)
      back: { ...params(M.TAUC.keys), ...ev(M.TAUC.keys), vlines: { v1: 2.5, v2: 3, v3: 1.8, v4: 2.2 } }, backFile: spectrum(c*10 + 9) };
  });
}
function runCase(c, mk){
  const files = c.files.map(f=> M.withHv({ ...f })), out = [];
  const T = mk('tauc', files), W = mk('urbach', files, c.ref ? T : null);
  T.restore(JSON.parse(JSON.stringify(c.tauc))); W.restore(JSON.parse(JSON.stringify(c.urbach)));
  const look = ()=> out.push([T.snapshot(), W.snapshot(), files.map((f, k)=> [T.params(k), T.vlinesFor(k), T.analyze(k), W.params(k), W.vlinesFor(k), W.analyze(k)])]);
  look();
  if (c.suggest === 'all'){ T.autoSuggestAll(); W.autoSuggestAll(); }
  else if (c.suggest === 'one'){ T.suggestAt(c.at); W.suggestAt(c.at); }
  look();
  out.push(T.back(JSON.parse(JSON.stringify(c.back))), W.back(JSON.parse(JSON.stringify(c.back))));
  out.push(T.csvs('t'), W.csvs('u'));
  return canon(out);
}

test('the fixtures as v555\'s page analysed them, and 36 cases as v555\'s tauc.js gave them (golden digests)', ()=>{
  const s = pageSession(), page = {};
  for (const [k, list] of Object.entries(s)) page[k] = list.map(e=> [e.name, sha(e.text)]);
  const got = { page, cases: cases().map(c=> sha(runCase(c, (kind, files, ref)=> panel(kind, files, ref)))) };
  // (the session's first Eg.csv to the digit, as tests/drspoints.test.mjs has it from v514)
  assert.equal(s.two.find(e=> e.name.endsWith(' - Eg.csv')).text, 'Sample;Eg;Eg_err;Eg_baseline;Eg_baseline_err\ndrs1;3.158072;0.007588;3.218936;0.005341\ndrs2;2.888253;0.000516;2.946766;0.000525\n');
  if (UPDATE){ fs.writeFileSync(GOLDEN, JSON.stringify(got, null, 1) + '\n'); return; }
  const want = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  assert.deepEqual(got.page, want.page, 'the CSVs as v555\'s page wrote them');
  const off = got.cases.map((h, i)=> h === want.cases[i] ? null : i).filter(i=> i !== null);
  assert.deepEqual(off, [], 'cases whose digest differs');
  assert.equal(got.cases.length, want.cases.length);
});

/* (v649) Kα₂ taken off by Rachinger in the Scherrer card (xrd-peaks-model.js, xrd-peaks-html.js), in
   Node, on synthetic patterns made here: Cu Kα₁ + Kα₂ (R 0.5) lines of a known crystallite size,
   Gaussian, Lorentzian or pseudo-Voigt, from 20° to 120°, at steps of 0.01–0.05°, with or without
   counting noise. The lines a pattern carries (linesOf: its file's, a monochromator's Kα₁ alone,
   a text reading's own assumption not the file's, λ's tube, none) and their words; the stripping
   itself (the Kα₁-only pattern given back, a pattern running down in 2θ, δ under a step); each
   peak's Kα₁ read beside its doublet's (its 2θ and FWHM against the truth, the doublet's wider);
   the Kα₂ peaks marked, and real weak reflections left unmarked; the Kα₁ readings' hkl and cell
   shift at λ₁, a line alone (the shift recovered where the doublet's rules miss it); the standard's
   Kα₁ Caglioti, the samples' Kα₁ sizes corrected by it; the table, the CSVs and the size chart
   doubled; a text file's wavelengths assumed for want of any (lamAssumed) not the file's. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rng, CIF } from './fixtures.mjs';
import { readXrdmlInstrumentText } from '../xrd-instr.js';
import { prepOf, phaseReflections } from '../xrd-rv-model.js';
import * as M from '../xrd-peaks-model.js';
import * as H from '../xrd-peaks-html.js';

const L1 = 1.540598, L2 = 1.544426, K = 0.9, RAD = Math.PI/180;
const STO = { file: 'SrTiO3.cif', cif: fs.readFileSync(CIF, 'utf8') };
const esc = s => String(s).replace(/[&<>"']/g, c=> ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mean = a => a.reduce((s, v)=> s + v, 0)/a.length;
const U = { maxArr: a => a.reduce((m, v)=> v > m ? v : m, -Infinity), meanArr: mean, stdArr: a =>{ const m = mean(a); return Math.sqrt(a.reduce((s, v)=> s + (v - m)**2, 0)/(a.length - 1)); },
  boxStats: v => v.length ? { q1: Math.min(...v), med: v[0], q3: Math.max(...v), lo: Math.min(...v), hi: Math.max(...v), out: [] } : null,
  fmtNum: (v, d)=> Number(v).toFixed(d), csvLine: a => a.join(';') + '\n', esc, X_SVG: ()=> 'x' };
const FILE = { lam1: L1, lam2: L2, ratio: 0.5 }, LF = M.linesOf(FILE, NaN);
// The Kα₂ line of a Kα₁ line at 2θ tt; a size's FWHM (°) at 2θ tt, D nm, at λ.
const tt2 = tt => 360/Math.PI*Math.asin(L2/L1*Math.sin(tt*Math.PI/360));
const sizeW = (D, tt, lam)=> K*lam/(D*10*Math.cos(tt/2*RAD))/RAD;
// An area-normalised pseudo-Voigt (eta 0 Gaussian, 1 Lorentzian) of FWHM w at dx from its centre.
const pv = (dx, w, eta)=> eta*2/(Math.PI*w)/(1 + 4*dx*dx/(w*w)) + (1 - eta)*Math.sqrt(4*Math.LN2/Math.PI)/w*Math.exp(-4*Math.LN2*dx*dx/(w*w));
/* A pattern of lines ([{ tt (Kα₁), I (area) }]) of size D nm (each line's Kα₂ R as strong, at its own
   2θ and width), an instrumental FWHM ins(tt) added in quadrature, a flat background, the strongest
   line's top near `top` counts (scale: the sum divided by it instead, as it is), counting noise from
   seed (none: 0). */
function pattern(lines, { D, eta = 0.5, step = 0.02, lo = 20, hi = 120, R = 0.5, ins = ()=> 0, top = 20000, bg = 100, seed = 1, scale = 0 }){
  const n = Math.round((hi - lo)/step) + 1, x = Array.from({ length: n }, (_, i)=> +(lo + i*step).toFixed(6)), y = new Array(n).fill(0);
  for (const l of lines) for (const [lam, f, tt] of [[L1, 1, l.tt], [L2, R, tt2(l.tt)]]){
    if (!f) continue;
    const w = Math.hypot(sizeW(D, tt, lam), ins(tt));
    for (let i = Math.max(0, Math.floor((tt - 60*w - lo)/step)); i < n && x[i] <= tt + 60*w; i++) y[i] += l.I*f*pv(x[i] - tt, w, eta);
  }
  const r = seed ? rng(seed) : null, mx = scale || Math.max(...y)/top;
  return { name: 'syn.xrdml', label: 'syn', x, y: y.map(v=> bg + v/mx).map(v=> r ? Math.max(0, Math.round(v + Math.sqrt(v)*r.n())) : v) };
}
// The settings a card's sample takes, here the smoothing small and the SNIP wide (against the
// lines' widths: the validation's, README); processed with the lines L.
const FP = { ...M.fileParams({}, M.modeDef(false), M.sharedDef(false)), smoothPts: 3, pkHeight: 2, pkProm: 1, pkDist: 0.1 };
function run(f, L = LF, o = {}){
  const fp = { ...FP, snipPts: Math.round(10/(f.x[1] - f.x[0])), ...o };
  return { fp, pr: M.processingOf(f, M.smoothingOf(f.x, f.y, fp), fp, [], [], U, L) };
}
const STO_LINES = (c = 0)=> phaseReflections(prepOf(STO.cif, STO.file), L1, 18, 122)
  .map((r, i)=> ({ tt: M.shiftTt(r.tt, { c, z: 0 }), I: 0.4 + 0.6*((i*37) % 7)/6, hkl: r.hkl.join('') })).filter(l=> l.tt > 21 && l.tt < 119);

test('the lines a pattern carries: its file\'s, Kα₁ alone, a monochromator\'s, a text reading\'s assumption, λ\'s tube, none; their words', ()=>{
  assert.deepEqual(LF, { on: true, l1: L1, l2: L2, r: 0.5, from: 'file' });
  assert.deepEqual([M.linesOf({ lam1: L1, lam2: L1, ratio: 0 }, L1), M.linesOf({ lam1: L1, lam2: L2, ratio: 0 }, L1)], [{ on: false, why: 'alone' }, { on: false, why: 'alone' }], 'the file\'s Kα₁ alone, whatever λ says');
  assert.deepEqual(M.linesOf({ lam1: L1, lam2: L2, ratio: 0, monoSide: 'incident' }, L1), { on: false, why: 'mono' });
  // the reading's own Cu for want of any (lamAssumed): not the file's; λ's tube where λ is a Kα₁ or Kα mean
  const cu = { on: true, l1: 1.540598, l2: 1.544426, r: 0.5, from: 'tube' };
  assert.deepEqual([M.linesOf({ ...FILE, lamAssumed: true }, L1), M.linesOf(null, 1.541838), M.linesOf(null, 1.5406)], [cu, cu, cu]);
  assert.deepEqual(M.linesOf(null, 1.78901), { on: true, l1: 1.788965, l2: 1.79285, r: 0.5, from: 'tube' }, 'Co Kα1');
  assert.deepEqual([M.linesOf(null, 1.2), M.linesOf({ ...FILE, lamAssumed: true }, NaN), M.linesOf(undefined, NaN)], [{ on: false, why: 'none' }, { on: false, why: 'none' }, { on: false, why: 'none' }], 'a λ of one\'s own; the standard, no λ');
  assert.equal(M.linesText(LF), "Kα₂ taken off (Rachinger): λ₁ 1.540598 Å, λ₂ 1.544426 Å, Kα₂/Kα₁ 0.5, the file's");
  assert.equal(M.linesText(cu), "Kα₂ taken off (Rachinger): λ₁ 1.540598 Å, λ₂ 1.544426 Å, Kα₂/Kα₁ 0.5, λ's tube's, assumed");
  assert.deepEqual(['alone', 'mono', 'none'].map(w=> M.linesText({ on: false, why: w })), [M.LINES_WHY.alone, M.LINES_WHY.mono, M.LINES_WHY.none]);
  assert.equal(M.LINES_WHY.mono, 'Kα₁ alone (an incident-beam monochromator): no Kα₂ to take off');
  // An XRDML file's reading as it is (its reader the Rietveld engine's, unchanged): its lines, Cu's
  // where it names none (said under its pattern); a text file's assumed Cu is not the file's (above;
  // the text reader's flag: tests/textimport.test.mjs).
  const x = readXrdmlInstrumentText('<xrdMeasurement><scan/></xrdMeasurement>');
  assert.deepEqual([M.linesOf(x, 1.2), 'lamAssumed' in x], [{ on: true, l1: L1, l2: L2, r: 0.5, from: 'file' }, false]);
});

test('the stripping: the Kα₁-only pattern given back; a pattern running down in 2θ; δ under a step; I₁ = I before the first point', ()=>{
  near(M.splitAt(60, L2/L1), 2*(Math.asin(L2/L1*Math.sin(30*RAD)) - 30*RAD)/RAD, 1e-12, 'δ at 60°');
  // The doublets' pattern (no background, no noise) stripped: the pattern of their Kα₁ lines alone,
  // to the linear interpolation's error (under 1 % of the top at a step a fifth of the width).
  for (const eta of [0, 0.5, 1]) for (const step of [0.01, 0.05]) for (const D of [10, 60]){
    const lines = [25, 75, 118].map(tt=> ({ tt, I: 1 })), o = { D, eta, step, seed: 0, bg: 0, scale: 1 };
    const f = pattern(lines, o), one = pattern(lines, { ...o, R: 0 }), I1 = M.rachinger(f.x, f.y, LF), top = Math.max(...one.y);
    const err = Math.max(...I1.map((v, i)=> Math.abs(v - one.y[i])))/top, what = `eta ${eta}, step ${step}, D ${D}`;
    assert.ok(err < (step/sizeW(D, 25, L1) < 0.2 ? 0.01 : 0.06), `${what}: ${err}`);
  }
  // A pattern running down in 2θ: the same curve, reversed.
  const f = pattern([{ tt: 50, I: 1 }], { D: 30, step: 0.02, seed: 0, lo: 45, hi: 55 }), r = M.rachinger([...f.x].reverse(), [...f.y].reverse(), LF);
  assert.deepEqual(r.reverse(), M.rachinger(f.x, f.y, LF));
  // δ under a step (25°, a step of 0.1°: δ 0.054°): the last interval's, solved for the point itself, finite and the line back.
  const o = { D: 15, step: 0.1, seed: 0, lo: 20, hi: 30, bg: 0, scale: 1 }, c = pattern([{ tt: 25, I: 1 }], o), c1 = M.rachinger(c.x, c.y, LF), c0 = pattern([{ tt: 25, I: 1 }], { ...o, R: 0 });
  assert.ok(M.splitAt(25, L2/L1) < 0.1 && c1.every(Number.isFinite));
  near(Math.max(...c1)/Math.max(...c0.y), 1, 0.02, 'the Kα₁ line\'s top');
  // Before the first point: as it is.
  assert.equal(c1[0], c.y[0]);
});
const near = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);

test('each peak\'s Kα₁ beside its doublet\'s: its 2θ and FWHM against the truth, the doublet\'s wider; none known, none read', ()=>{
  for (const eta of [0, 0.5, 1]) for (const D of [20, 50, 150]) for (const step of [0.01, 0.02]){
    const lines = [{ tt: 32, I: 1 }, { tt: 68, I: 1 }, { tt: 104, I: 1 }], f = pattern(lines, { D, eta, step, seed: 0 }), { pr } = run(f, LF, { smoothPts: 0 });
    for (const l of lines){
      const pk = pr.peaks.find(p=> p.detPos >= l.tt - 0.05 && p.detPos <= tt2(l.tt) + 0.05 && p.ka2Of === undefined), w = sizeW(D, l.tt, L1), what = `eta ${eta}, D ${D}, step ${step}, ${l.tt}°`;
      assert.ok(pk && pk.k1, what);
      assert.ok(Math.abs(pk.k1.pos - l.tt) <= step + 1e-9, `${what}: the Kα₁ 2θ ${pk.k1.pos}`);
      near(pk.k1.fwhm/w, 1, 0.03 + 0.5*step/w, what + ': the Kα₁ FWHM');
      assert.ok(pk.fwhmClassic >= pk.k1.fwhm - 1e-9, what + ': the doublet\'s no narrower');
    }
  }
  // Noisy, smoothed over 3 points: within 8 % at 50 nm (the box widening the narrower lines a
  // little); the doublet's 15–80 % wide where it is not resolved.
  const f = pattern(STO_LINES(), { D: 50, step: 0.02, seed: 3 }), { pr } = run(f);
  const rows = STO_LINES().flatMap(l=>{ const pk = pr.peaks.find(p=> p.detPos >= l.tt - 0.05 && p.detPos <= tt2(l.tt) + 0.05 && p.ka2Of === undefined); return pk && pk.k1 ? [[pk.k1.fwhm/sizeW(50, l.tt, L1), pk.fwhmClassic/sizeW(50, l.tt, L1), l.tt]] : []; });
  assert.ok(rows.length >= 15 && rows.every(r=> Math.abs(r[0] - 1) < 0.08), JSON.stringify(rows));
  assert.ok(rows.filter(r=> r[2] > 40 && r[2] < 80).every(r=> r[1] > 1.15), 'the doublet\'s wider where unresolved');
  // The processing: the curve, the readings as peaks (each its doublet peak), the lines; none known, none.
  assert.deepEqual([pr.lines, pr.ka1.length, pr.ka1Proc.peaks.every(q=> q.src.k1 && q.detPos === q.src.k1.pos && q.fwhmClassic === q.src.k1.fwhm)], [LF, f.x.length, true]);
  const none = run(f, M.linesOf(null, NaN)).pr;
  assert.deepEqual([none.ka1, none.ka1Proc, none.peaks.some(p=> 'k1' in p || 'ka2Of' in p)], [null, null, false]);
  // The doublet's readings the same with the lines or without.
  assert.deepEqual(pr.peaks.map(p=> [p.detPos, p.fwhmClassic, p.fwhmSig]), none.peaks.map(p=> [p.detPos, p.fwhmClassic, p.fwhmSig]));
});

test('the Kα₂ peaks marked, never removed; real weak reflections left unmarked', ()=>{
  // Resolved (150 nm, Lorentzian to Gaussian): every Kα₂ peak detected marked, its Kα₁ peak's 2θ; no other.
  for (const eta of [0, 0.5, 1]) for (const step of [0.01, 0.02]){
    const lines = STO_LINES(), f = pattern(lines, { D: 150, eta, step, seed: 2 }), { pr } = run(f), kept = pr.peaks.filter(p=> !p.removed);
    const isK2 = p => lines.some(l=>{ const d = tt2(l.tt) - l.tt; return Math.abs(p.detPos - tt2(l.tt)) < 0.4*d && lines.every(o=> Math.abs(p.detPos - o.tt) > 0.6*d); });
    const marked = kept.filter(p=> p.ka2Of !== undefined), what = `eta ${eta}, step ${step}`;
    assert.ok(marked.length >= 10, what + ': ' + marked.length);
    assert.deepEqual(marked.map(isK2), marked.map(()=> true), what + ': each a Kα₂');
    assert.deepEqual(kept.filter(isK2).filter(p=> p.ka2Of === undefined), [], what + ': none missed');
    marked.forEach(p=>{ const q = kept.find(o=> o.detPos === p.ka2Of); assert.ok(q && q.k1 && Math.abs(tt2(q.k1.pos) - p.detPos) < 0.05 && p.k1 === null, what); });
    assert.equal(pr.peaks.length, kept.length + pr.peaks.filter(p=> p.removed).length, 'none removed');
  }
  // Unresolved (20 nm): none marked.
  assert.equal(run(pattern(STO_LINES(), { D: 20, step: 0.02, seed: 2 })).pr.peaks.filter(p=> p.ka2Of !== undefined).length, 0);
  // A weak reflection of its own exactly on a strong one's Kα₂: unmarked from half that Kα₂'s
  // intensity on (its own Kα₁ left on the curve less Kα₂), marked under it (the peak mostly the Kα₂).
  for (const eta of [0, 0.5, 1]) for (const tt of [40, 70, 100]){
    const at = (fr, seed)=>{ const f = pattern([{ tt, I: 1 }, { tt: tt2(tt), I: fr*0.5 }], { D: 150, eta, step: 0.01, seed, lo: tt - 8, hi: tt + 8 }), { pr } = run(f, LF, { snipPts: 1000 });
      return pr.peaks.find(p=> Math.abs(p.detPos - tt2(tt)) < 0.03); };
    for (const seed of [1, 2]){ assert.equal(at(0.5, seed).ka2Of, undefined, `eta ${eta}, ${tt}°: half the Kα₂, its own`); assert.equal(at(2, seed).ka2Of, undefined); assert.notEqual(at(0.25, seed).ka2Of, undefined, 'a quarter: marked'); }
  }
  // Weak reflections anywhere else (5–20 % of the strongest, between the lines): never marked.
  const r = rng(11), extra = Array.from({ length: 12 }, ()=> ({ tt: 25 + 90*r.u(), I: 0.05 + 0.15*r.u() }));
  const base = STO_LINES(), lines = [...base, ...extra.filter(e=> base.every(l=> Math.abs(e.tt - l.tt) > 0.6 && Math.abs(e.tt - tt2(l.tt)) > 0.6))];
  const { pr } = run(pattern(lines, { D: 150, step: 0.01, seed: 4 }));
  const wrong = pr.peaks.filter(p=> p.ka2Of !== undefined && !lines.some(l=> Math.abs(p.detPos - tt2(l.tt)) < 0.05));
  assert.deepEqual(wrong.map(p=> p.detPos), [], 'no real reflection marked (the weak ones\' own Kα₂ peaks are)');
  const weak = lines.slice(base.length).map(e=> pr.peaks.find(p=> Math.abs(p.detPos - e.tt) < 0.03)).filter(Boolean);
  assert.ok(weak.length >= 6 && weak.every(p=> p.ka2Of === undefined && p.k1), 'the weak reflections found, each its Kα₁');
});

test('the Kα₁ readings\' hkl and cell shift at λ₁, a line alone: the shift recovered; the sizes at λ₁', ()=>{
  for (const [D, eta] of [[50, 0.5], [50, 1], [100, 0]]){
    const f = pattern(STO_LINES(0.003), { D, eta, step: 0.02, seed: 5 }), { fp, pr } = run(f, LF, { smoothPts: 0 });
    const A1 = M.refinedAssign(f, pr.ka1Proc, LF.l1, STO, phaseReflections, true), S = A1.shift, what = `D ${D}, eta ${eta}`;
    assert.ok(!S.why && S.par.includes('c') && Math.abs(S.c - 0.003) < Math.max(3*S.sd.c, 1e-4), `${what}: ${JSON.stringify(S)}`);
    assert.deepEqual([A1.lam1, A1.rows.length, A1.rows.every(r=> r.label)], [NaN, pr.ka1Proc.peaks.length, true], what + ': every Kα₁ peak named, at λ₁ alone');
    // The Kα₁ sizes: K·λ₁/(β₁·cosθ₁), each the size of its line within a few %.
    const P = M.pipesOf(pr, fp, null, M.refinedAssign(f, pr, fp.lambda, STO), A1), st = M.sampleSizes(P.ka1.pr, P.ka1.fp, null, false, U, A1, 'ka1');
    assert.equal(P.ka1.fp.lambda, L1);
    assert.ok(st.ka1Vals.length >= 10 && Math.abs(mean(st.ka1Vals)/D - 1) < 0.06, `${what}: ${mean(st.ka1Vals)}`);
  }
  // A single line's rules: none of the doublet's (the quarter of the split, its reach).
  const f = pattern(STO_LINES(0.0004), { D: 150, step: 0.01, seed: 6 }), { pr } = run(f);
  const A1 = M.refinedAssign(f, pr.ka1Proc, L1, STO, phaseReflections, true);
  assert.notEqual(A1.shift.why, 'doublet', 'a small shift not refused as the doublet\'s reach');
});

test('the standard\'s Kα₁ Caglioti; the samples\' Kα₁ sizes corrected by it, the doublet\'s by the doublets\'', ()=>{
  const ins = tt =>{ const t = Math.tan(tt/2*RAD); return Math.sqrt(0.01*t*t - 0.003*t + 0.003); };
  const lab6 = phaseReflections(prepOf(`data_L\n_cell_length_a 4.1569\n_cell_length_b 4.1569\n_cell_length_c 4.1569\n_cell_angle_alpha 90\n_cell_angle_beta 90\n_cell_angle_gamma 90\n_symmetry_space_group_name_H-M 'P m -3 m'\nloop_\n_symmetry_equiv_pos_as_xyz\nx,y,z\nloop_\n_atom_site_label\n_atom_site_type_symbol\n_atom_site_fract_x\n_atom_site_fract_y\n_atom_site_fract_z\nL1 La 0 0 0\n`, 'L.cif'), L1, 21, 119).map(r=> ({ tt: r.tt, I: 1 }));
  const sf = pattern(lab6, { D: 5000, step: 0.01, seed: 7, ins, top: 50000 }), std = run(sf, LF, { smoothPts: 0 }).pr, m = M.stdModelOf(std);
  assert.ok(m.fit && m.k1 && m.k1.fit, 'both fitted');
  for (const tt of [25, 30, 45, 60, 90, 110]) near(M.instrBetaOf(m.k1, tt)/ins(tt), 1, 0.03, `the Kα₁ widths' at ${tt}°: the instrument's`);
  // (the doublets' wider where the Kα₂ is not resolved, at low angle; resolved, the Kα₁ peak's own)
  for (const tt of [25, 30]) assert.ok(M.instrBetaOf(m, tt) > 1.15*ins(tt), `the doublets' wider at ${tt}°`);
  // The samples: their Kα₁ sizes by the Kα₁ fit, their doublet sizes by the doublets'.
  const f = pattern(STO_LINES(), { D: 50, step: 0.01, seed: 8, ins }), { fp, pr } = run(f), P = M.pipesOf(pr, fp, m, null, null);
  assert.ok(P.dbl.m === m && P.ka1.m === m.k1);
  const st1 = M.sampleSizes(P.ka1.pr, P.ka1.fp, P.ka1.m, false, U, null, 'ka1');
  near(mean(st1.ka1Vals)/50, 1, 0.08, 'the Kα₁ sizes, corrected');
  // A standard with no Kα₂ known: its widths serve both.
  const m0 = M.stdModelOf(run(sf, M.linesOf(null, NaN), { smoothPts: 0 }).pr);
  assert.ok(m0.k1 === null && M.pipesOf(pr, fp, m0, null, null).ka1.m === m0);
  // Its window's fits side by side, a row each value: the doublets' and the Kα₁'s; with no Kα₂ taken
  // off, the single fit as before.
  const c = H.stdFitsHtml(m, 1), uRow = c.box.match(/<tr><td>U<\/td>(.*?)<\/tr>/)[1];
  assert.ok(c.box.startsWith('<div class="txt-mini">Caglioti fit</div><div class="pg-stat cag-formula">FWHM² = U·tan²θ + V·tanθ + W (°²)</div><table class="cag-pair"><thead><tr><th></th><th>Kα₁ + Kα₂</th><th>Kα₁ (Rachinger)</th></tr></thead><tbody><tr><td>U</td>'));
  assert.ok(!/<\/tr>,|<\/tr>[^<]/.test(c.box), 'the rows alone in the table');
  assert.equal(uRow, `<td><b>${H.fmtPar(m.fit.uvw[0], m.fit.se[0])}</b></td><td><b>${H.fmtPar(m.k1.fit.uvw[0], m.k1.fit.se[0])}</b></td>`);
  assert.deepEqual([...c.box.matchAll(/<tr><td>([^<]*(?:<sub>red<\/sub>)?)<\/td>/g)].map(x=> x[1]), ['U', 'V', 'W', 'χ²<sub>red</sub>', 'R²', 'RMS (°)', 'Peaks']);
  assert.ok(c.box.includes(`<tr><td>Peaks</td><td title="2θ ${m.pts[0].x.toFixed(2)}–${m.pts.at(-1).x.toFixed(2)}°"><b>${m.pts.length}</b></td><td title="2θ ${m.k1.pts[0].x.toFixed(2)}–${m.k1.pts.at(-1).x.toFixed(2)}°"><b>${m.k1.pts.length}</b></td></tr>`) && c.alert === '');
  assert.equal(H.stdFitsHtml(m0, 1).box, H.cagliotiHtml(m0, 1).box);
  // One of the two not fitted (two Kα₁ widths): a dash in its cells, said under it.
  const few = H.stdFitsHtml({ ...m, k1: M.instrModelOf(std.ka1Proc.peaks.slice(0, 2)) }, 1);
  assert.ok(few.box.includes(`<tr><td>U</td><td><b>${H.fmtPar(m.fit.uvw[0], m.fit.se[0])}</b></td><td>—</td></tr>`) && few.box.includes('Kα₁ widths not fitted: it needs 3 peaks or more.'));
});

test('the table, the CSVs and the size chart doubled: the Kα₁ columns, the hkl where they differ, the Kα₂ note, the lines', ()=>{
  const f = pattern(STO_LINES(), { D: 150, step: 0.01, seed: 9 }), { fp, pr } = run(f);
  const A = M.refinedAssign(f, pr, fp.lambda, STO), A1 = M.refinedAssign(f, pr.ka1Proc, L1, STO, phaseReflections, true), P = M.pipesOf(pr, fp, null, A, A1);
  const pks = pr.peaks.filter(p=> !p.removed), st = M.sampleSizes(pr, fp, null, false, U, A), st1 = M.sampleSizes(P.ka1.pr, P.ka1.fp, null, false, U, A1, 'ka1');
  const t = H.peakTableHtml(pks, { std: false, fp, picked: null, A, pr, P, st, st1 }, U);
  assert.ok(t.includes('<th class="xrd-k1" title="Read on the curve less Kα₂ (Rachinger)">Kα₁ 2θ (°)</th>') && t.includes('<th class="xrd-k1">Kα₁ FWHM (°)</th>') && t.includes('Kα₁ size (nm)</th>'));
  const k2 = pks.filter(p=> p.ka2Of !== undefined);
  assert.ok(k2.length > 5);
  const lab = p =>{ const q = pks.find(o=> o.detPos === p.ka2Of); return A1.rows.find(r=> r.pk.src === q).label; };
  for (const p of k2) assert.ok(t.includes(`class="xrd-k1 xrd-ka2" title="The Kα₂ of a peak below it: no Kα₁ of its own, and none of the Kα₁ sizes">Kα₂ of ${lab(p)}</td>`), lab(p));
  assert.ok(t.includes('<div class="size-summary">Mean crystallite size, SrTiO3:<br>without Rachinger: <b>') && t.includes('<br>with Rachinger (Kα₁): <b>'));
  assert.ok(t.includes('<p class="txt-meta xrd-hkl-rule">Kα₁ hkl: the reflections of SrTiO3 at λ₁ 1.540598 Å within 1.5 FWHM of a peak\'s Kα₁ 2θ, 0.1° at least'));
  assert.ok(t.includes(H.shiftHtml(A1.shift, true)) && H.shiftHtml(A1.shift, true).startsWith('<p class="txt-meta xrd-shift">Kα₁: the '));
  assert.ok(t.includes(`<p class="txt-meta xrd-lines">${esc(M.linesText(LF))}.</p>`));
  // The Kα₂ peaks unassigned in their own Kα₁ (none), named by the doublet's rule as before (v603).
  assert.equal(A.rows.length, pks.length);
  // The hkl column where they differ: here the doublet's rule (its top expected a quarter of the
  // split above its Kα₁ line, its cell shifted to fit it) leaves the narrow lines' resolved Kα₁ peaks
  // unassigned from 65° on, which their Kα₁ 2θ name; a row named alike, an empty cell. Every row
  // alike, no column.
  const row1 = new Map(A1.rows.map(r=> [r.pk.src, r])), diff = pks.filter((p, i)=> p.k1 && row1.get(p).label !== A.rows[i].label);
  assert.ok(diff.length >= 5 && diff.every(p=> !A.rows[pks.indexOf(p)].label && row1.get(p).label && p.detPos > 65), JSON.stringify(diff.map(p=> p.detPos)));
  assert.ok(t.includes('>Kα₁ hkl</th>') && t.includes('<td class="xrd-k1"></td>'));
  const alike = { ...A1, rows: A1.rows.map(r=> ({ ...r, label: A.rows[pks.indexOf(r.pk.src)].label, refl: A.rows[pks.indexOf(r.pk.src)].refl })) };
  assert.ok(!H.peakTableHtml(pks, { std: false, fp, picked: null, A, pr, P: { ...P, ka1: { ...P.ka1, A: alike } }, st, st1 }, U).includes('Kα₁ hkl</th>'));
  // The CSVs: peaks.csv's Kα₁ columns, crystallite_size.csv's Kα₁ sizes and shift and the lines, by peak the Kα₁'s.
  const C = Object.fromEntries(M.csvTables('', { files: [f], procs: [pr], fps: [fp], pipes: [P], norm: 'global', std: false }, U).map(e=> [e.name, e.text]));
  const head = C['peaks.csv'].split('\n')[0].split(';');
  assert.deepEqual(head.slice(head.indexOf('Peak_Ka1_2Theta_syn')), ['Peak_Ka1_2Theta_syn', 'Peak_Ka1_hkl_syn', 'Peak_Ka1_hkl_2Theta_syn', 'Peak_Ka1_hkl_2Theta_CIF_syn', 'Peak_Ka1_FWHM_deg_syn', 'Peak_Ka1_Size_nm_syn', 'Peak_Ka1_note_syn']);
  const colOf = (t, h)=> t.split('\n').slice(1, -1).map(r=> r.split(';')[t.split('\n')[0].split(';').indexOf(h)]);
  assert.deepEqual(colOf(C['peaks.csv'], 'Peak_Ka1_note_syn'), pks.map(p=> p.ka2Of !== undefined ? `Kα₂ of ${lab(p)}` : ''));
  assert.deepEqual(colOf(C['peaks.csv'], 'Peak_Ka1_2Theta_syn'), pks.map(p=> p.k1 ? p.k1.pos.toFixed(6) : ''));
  const cs = C['crystallite_size.csv'].split('\n')[0].split(';');
  assert.deepEqual([cs.slice(0, 3), cs.filter(h=> /Ka1/.test(h)).length, cs.at(-1)], [['Sample', 'Species', 'Instrument_corrected'], 12, 'Ka2_Rachinger']);
  assert.deepEqual([colOf(C['crystallite_size.csv'], 'Crystallite_size_Ka1_nm'), colOf(C['crystallite_size.csv'], 'Ka2_Rachinger')], [[st1.ka1Mean.toFixed(2)], [M.linesText(LF)]]);
  assert.ok(C['crystallite_size_by_peak.csv'].split('\n')[0].includes('Crystallite_size_Ka1_nm;') && C['crystallite_size_by_peak.csv'].split('\n')[0].endsWith('Crystallite_size_Ka1_nm_syn'));
  assert.ok(C['diffractograms.csv'].split('\n')[0].endsWith(';Ka1_Rachinger_syn'));
  // The chart: two boxes a sample, without and with Rachinger; by peak alike.
  const fs2 = [{ ...f, name: 'a', label: 'a' }, { ...f, name: 'b', label: 'b' }];
  for (const by of ['sample', 'peak']){
    const rows = M.sizeRows(by, fs2, [P, P], U), SER = M.sizeSeries(rows, M.speciesOf([A, A]));
    assert.deepEqual(SER.map(s=> s.name), ['SrTiO3, without Rachinger', 'SrTiO3, with Rachinger (Kα₁)'], by);
    assert.ok(rows.every(r=> r.dblBox || r.ka1Box) && rows.some(r=> r.dblBox && r.ka1Box), by);
  }
  // No Kα₂ known: one reading, one box a sample, no Kα₁ column.
  const one = run(f, M.linesOf(null, NaN)), A0 = M.refinedAssign(f, one.pr, fp.lambda, STO), P0 = M.pipesOf(one.pr, fp, null, A0, null);
  assert.equal(P0.ka1, null);
  assert.deepEqual(M.sizeSeries(M.sizeRows('sample', fs2, [P0, P0], U), ['SrTiO3']).map(s=> s.name), ['SrTiO3']);
  const t0 = H.peakTableHtml(one.pr.peaks.filter(p=> !p.removed), { std: false, fp, picked: null, A: A0, pr: one.pr, P: P0, st: M.sampleSizes(one.pr, fp, null, false, U, A0), st1: null }, U);
  assert.ok(!/xrd-k1|Rachinger \(Kα₁\)/.test(t0) && t0.includes(`<p class="txt-meta xrd-lines">${esc(M.LINES_WHY.none)}.</p>`));
});

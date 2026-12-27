/* =========================================================
   XRD RIETVELD WORKER
   Runs a pattern's staged refinement (xrd-rietveld.js autoRefine) off the main thread,
   streams its progress, and returns the result with what the card shows of it: the
   values a line, in standard notation (the esd in brackets in the last digits), and
   the rows of the results CSV. Or (v590, a message of type 'evaluate') a result of
   another engine computed at its saved parameters (xrd-rietveld.js resultAt), returned
   the same way.
========================================================= */
import { buildModel, autoRefine, resultAt, fitSettings, displacementMm, shapeOf, siteU, lowIndexPlanes, strainFormsAt, K_SCHERRER, OCC_MAX, KIND_GROUP, SHAPE_NAME } from './xrd-rietveld.js';
import { measureWidths, williamsonHall } from './xrd-widths.js';
import { metric, cellFrom, uEquiv, betaOf } from './xrd-cryst.js';
import { evalQuartic } from './xrd-broad.js';
import { inv3n, hklText, fmtEsd, fmtDeg, fmtOff, MSG } from './xrd-math.js';

const D2R = Math.PI/180;
// What a parameter is, for the notes on parameters at a bound or undetermined.
function friendly(model, name){
  const q = model.phases.find(p=> name.startsWith(p.pfx)), nm = q ? (q.name || 'phase ' + q.id) : 'instrument';
  const key = q ? name.slice(q.pfx.length) : name;
  const what = { scale: 'scale', Ys: 'crystallite size', Xs: 'microstrain', B: 'ΔB', PO: 'texture r', LS: 'size distribution σ', FA: 'fault probability',
    U: 'U', V: 'V', W: 'W', X: 'X', Y: 'Y', asym: 'asymmetry', axL: 'axial length', zero: 'zero', disp: 'displacement', transp: 'sin 2θ shift' }[key]
    || (/^S\d+$/.test(key) ? `anisotropic strain ${key}` : /^B_/.test(key) ? `B(${key.slice(2)})` : /^U\d\d_/.test(key) ? `${key.slice(0, 3)}(${key.slice(4)})` : /^(E[abc]|W[abcdhs]|W(cube|octa|rdod)|R\d)$/.test(key) ? `shape ${key}` : key);
  return q ? `${nm} ${what}` : what;
}

const LAT_UNIT = { a: ' Å', b: ' Å', c: ' Å', alpha: '°', beta: '°', gamma: '°' };
const LAT_LABEL = { a: 'a', b: 'b', c: 'c', alpha: 'α', beta: 'β', gamma: 'γ' };
// "held at the last result": a held parameter's group (xrd-rietveld KIND_GROUP) as named
// there, the scale, and the strain apart from the size.
const HELD_WORD = { cell: 'cell', sizestrain: 'size', shape: 'shape', faults: 'faults', adp: 'displacements', occ: 'occupancy', texture: 'texture' };

// The variance of f(p) over the refined parameters `names`, by numerical gradient and
// the refinement's covariance (free names × free names).
function propagate(res, names, f){
  const free = res.free || [], cov = res.cov;
  if (!cov) return NaN;
  const base = f(res.params), g = names.map(nm=>{
    const h = Math.max(1e-7, Math.abs(res.params[nm])*1e-6), p = { ...res.params, [nm]: res.params[nm] + h };
    return (f(p) - base)/h;
  });
  let v = 0;
  names.forEach((a, i)=> names.forEach((b, j)=>{
    const ia = free.indexOf(a), ib = free.indexOf(b);
    if (ia >= 0 && ib >= 0) v += g[i]*g[j]*cov[ia][ib];
  }));
  return Math.sqrt(Math.max(0, v));
}

/* summarise(model, res, phases, opts) → { groups, table, warnings, solids }: what the card
   shows of a result, a group of lines a phase (the instrument's for the standard), the rows
   of the results CSV, the warnings, and the solids the 3D view draws. Its stages share S, the
   summary's state: the model, the result, the card's phases and options, the values P and
   esds E, and what they build (groups, table, warnings, solids), in the order they write it. */
function summarise(model, res, phases, opts){
  const S = { model, res, phases, opts, P: res.params, E: res.esd || {}, groups: [], table: [], warnings: [...(res.warnings || [])], solids: [] };
  if (opts.standard){
    standardGroups(S);
    fitNotes(S);
    return summaryOf(S);
  }
  specimenGroup(S);
  model.phases.forEach((q, k)=> phaseGroup(S, q, k));
  fitNotes(S);
  return summaryOf(S);
}
const summaryOf = S => ({ groups: S.groups, table: S.table, warnings: S.warnings, solids: S.solids });
// A row of the results CSV.
function row(S, phase, name, value, esd){ S.table.push({ phase, name, value, esd }); }
// Refined here, or held at the last result (a start from it): a value of the result.
const inResult = (S, name) => (S.res.free || []).includes(name) || (S.res.held || []).includes(name);
// The Scherrer size (nm) of a Lorentzian width Ys (°) at the Kα1.
const scherrerNm = (S, ys) => K_SCHERRER*S.model.lines[0].lam/(ys*D2R)/10;

// The standard: the instrument's group, and the standard's displacement parameters and texture.
function standardGroups(S){
  const { model, P, E, phases } = S;
  const s = displacementMm(model, P.disp), sE = Math.abs(displacementMm(model, 1))*E.disp;
  const ax = model.axial, sol = !!ax && model.iAx != null && !model.axialOff;
  S.groups.push({ name: 'Instrument', lines: [
    { label: 'zero', value: fmtEsd(P.zero, E.zero, '°') },
    { label: 'displacement', value: fmtEsd(s, sE, ' mm'), title: `Δ2θ = −(2s/R)·cosθ, R = ${model.radius} mm: ${fmtEsd(P.disp, E.disp, '°')} at cosθ = 1` },
    ...['U', 'V', 'W'].map(k=> ({ label: k, value: fmtEsd(P[k], E[k], ' °²') })),
    ...['X', 'Y'].map(k=> ({ label: k, value: fmtEsd(P[k], E[k], '°') })),
    // Through the Sollers (the file gives both) or FCJ's (S + H)/L.
    sol ? { label: 'axial length L', value: fmtEsd(P.axL, E.axL, ' mm'), title: `Axial divergence through the Soller slits (${ax.p1} and ${ax.p2} rad, from the file), Cheary & Coelho's full axial model: the sample's and the receiver's lengths along the goniometer axis, taken equal and refined; the source's ${ax.Lx} mm (${ax.LxAssumed ? 'assumed: a long fine focus' : 'the tube’s focus'}). It gives the low-angle peaks their tail towards lower angles (the high-angle ones towards higher)` }
      : { label: 'asymmetry (S+H)/L', value: fmtEsd(P.asym, E.asym), title: 'Axial divergence, Finger–Cox–Jephcoat with sample and receiving-slit heights equal (the file gives no Soller slits on both sides): the tail of the low-angle peaks towards lower angles (of the high-angle ones towards higher)' },
    { label: 'shift ∝ sin 2θ', value: fmtEsd(P.transp, E.transp, '°'), title: `Δ2θ = T·sin 2θ, the form of a sample's transparency (T = −90/(π·μ·R)°, μ its linear absorption): refined on the standard with its zero and displacement, and passed to the samples with them. LaB₆ absorbs strongly (μ about 600–1100 cm⁻¹ as packed: T about −0.001 to −0.002°); a larger T is the instrument's own shift in that form` },
  ] });
  row(S, '', 'zero_deg', P.zero, E.zero); row(S, '', 'displacement_mm', s, sE); row(S, '', 'shift_sin2theta_deg', P.transp, E.transp);
  ['U', 'V', 'W', 'X', 'Y'].forEach(k=> row(S, '', k, P[k], E[k]));
  if (sol) row(S, '', 'axial_length_mm', P.axL, E.axL); else row(S, '', 'asymmetry_SH_L', P.asym, E.asym);
  // The standard's displacement parameters and texture (the built-in LaB6's settings,
  // xrd-rv.js: one ΔB by default): a group of their own, as a phase's. (Before v429 it had
  // no texture; with one asked for in the settings, r was refined and not shown.)
  const nm = phases[0].name || model.phases[0].name, lines = [];
  deltaB(S, model.phases[0], phases[0], nm, lines);
  textureLine(S, model.phases[0], nm, lines);
  if (lines.length) S.groups.push({ name: nm, phase: true, lines });
}
// A sample: the specimen's displacement.
function specimenGroup(S){
  const { model, P, E } = S;
  const s = displacementMm(model, P.disp), sE = Math.abs(displacementMm(model, 1))*E.disp;
  S.groups.push({ name: 'Specimen', lines: [{ label: 'displacement', value: fmtEsd(s, sE, ' mm'), title: `Δ2θ = −(2s/R)·cosθ, R = ${model.radius} mm` }] });
  row(S, '', 'displacement_mm', s, sE);
}

// A phase's group: its cell, texture, shape or size, strain, faults, displacements,
// occupancies, weight fraction, and what was held at the last result.
function phaseGroup(S, q, k){
  const { res } = S, ph = S.phases[k], lines = [], nm = ph.name || q.name;
  const md0 = (res.models || {})[q.id] || {}, wppm = md0.profile === 'wppm' || md0.profile === 'lognormal', ln = md0.profile === 'lognormal';
  const ss = (res.sizeStrain || [])[k], wf = (res.weightFractions || [])[k];
  // A phase not detected was left out of the refinement (scale 0, its cell the file's):
  // it has no cell, size, strain or fraction to report, and quoting the held values
  // would read as a result. Why it was left out is among the warnings.
  if (ss && ss.detected === false){
    lines.push({ label: 'phase', value: 'not detected', title: 'Left out of the refinement: see the note below' });
    row(S, nm, 'detected', 0, NaN);
    S.groups.push({ name: nm, phase: true, lines });
    return;
  }
  latticeLines(S, q, nm, lines);
  textureLine(S, q, nm, lines);
  const sh = ss && ss.shape ? shapeOf(S.model, S.P, k, res) : null, info = (res.shapes || {})[q.id];
  if (sh) shapeLines(S, q, nm, lines, { sh, info, ss, wppm, ln });
  else if (ss && md0.size === false){
    // Switched off: no size line, and no strain line either when that is off too.
    lines.push(offLine(S, md0));
    if (md0.strain !== 'off') strainLines(S, q, nm, lines, ss);
  } else if (ss) sizeLines(S, q, nm, lines, { ss, wppm, ln });
  faultLines(S, q, nm, lines);
  deltaB(S, q, ph, nm, lines);
  occLines(S, q, nm, lines);
  if ((res.detected || []).length > 1 && wf){ lines.push({ label: 'weight fraction', value: fmtEsd(wf.W*100, wf.esd*100, ' %'), title: 'Hill–Howard: W = S·ZMV/Σ S·ZMV, of the crystalline phases' }); row(S, nm, 'weight_fraction_pct', wf.W*100, wf.esd*100); }
  heldLine(S, q, lines);
  S.groups.push({ name: nm, phase: true, lines });
}
// The cell's refined parameters, and its volume.
function latticeLines(S, q, nm, lines){
  const { P, E, res } = S;
  q.latNames.forEach(l=>{
    const key = q.pfx + l;
    lines.push({ label: LAT_LABEL[l] || l, value: fmtEsd(P[key], E[key], LAT_UNIT[l] || '') });
    row(S, nm, l, P[key], E[key]);
  });
  // The refined a, c… of a primitive file of a centred lattice are the conventional
  // cell's (constraint.conv), so V is that cell's too: the one a, c belong to, and the
  // one tables quote.
  const C = q.constraint || {}, conv = C.conv && C.basis;
  const vol = p => metric(conv ? cellFrom({ kind: C.kind, unique: C.unique, params: C.params }, q.latNames.map(l=> p[q.pfx + l]), C.conv)
                               : cellFrom(C, q.latNames.map(l=> p[q.pfx + l]), q.cell)).V;
  const V = vol(P), VE = propagate(res, q.latNames.map(l=> q.pfx + l), vol);
  lines.push({ label: conv ? 'V (conventional cell)' : 'V', value: fmtEsd(V, VE, ' Å³') }); row(S, nm, conv ? 'V_conventional_A3' : 'V_A3', V, VE);
}
// Held at the last result (a start from it): which of the values above are that
// refinement's, shown without an esd here.
function heldLine(S, q, lines){
  const { model } = S;
  const heldHere = new Set((S.res.held || []).filter(n=> n.startsWith(q.pfx)).map(n=> {
    const i = model.index[n], p = model.par[i];
    return p.kind === 'scale' ? 'scale' : i === q.iXs || p.kind === 'strain' ? 'strain' : HELD_WORD[KIND_GROUP[p.kind]] || null;
  }).filter(Boolean));
  if (heldHere.size) lines.push({ label: 'held at the last result', value: ['scale', 'cell', 'size', 'strain', 'shape', 'faults', 'displacements', 'occupancy', 'texture'].filter(g=> heldHere.has(g)).join(' · '),
    title: 'These values are the last refinement’s, held in this one: they have no esd here (that refinement gave theirs), and what was refined here is conditional on them. A last refinement with nothing held gives values and esds free of that' });
}
// The isotropic size: Scherrer's, the sphere's (WPPM), or the log-normal distribution's.
function sizeLines(S, q, nm, lines, { ss, wppm, ln }){
  if (!wppm) lines.push(isFinite(ss.D)
    ? { label: 'crystallite size', value: fmtEsd(ss.D, ss.Desd, ' nm'), title: `D = Kλ/(Y_s·π/180), K = 0.9, λ the Kα₁: the Scherrer size of the phase's Lorentzian width H_L = Y_s/cosθ, Y_s = ${fmtEsd(ss.Ys, ss.YsEsd, '°')}${ss.instrumentSubtracted ? ' above the instrument’s' : ' (the instrument’s included)'}. An apparent size, comparable with the Analysis card's, not a diameter: the Lorentzian fitted to a crystallite's line follows its tails too, and spheres of one size read 1.0–1.7 times their diameter (more the larger they are). WPPM gives the diameter` }
    : { label: 'crystallite size', value: 'no measurable broadening' });
  else if (!ln) lines.push(isFinite(ss.D)
    ? { label: 'crystallite size (sphere)', value: fmtEsd(ss.D, ss.Desd, ' nm'), title: 'WPPM: the crystallites as spheres of one diameter, each line the Fourier transform of the sphere’s common-volume function with the instrument’s and the strain’s coefficients: the diameter itself, with no Scherrer constant' }
    : { label: 'crystallite size (sphere)', value: 'no measurable broadening' });
  if (ln) sizeDist(S, q, nm, lines, false);
  else row(S, nm, wppm ? 'sphere_diameter_nm' : 'crystallite_size_nm', ss.D, ss.Desd);
  strainLines(S, q, nm, lines, ss);
}

// ΔB, when refined (the phase's displacement option 'overall'): one shift added to every
// atom's B of the phase. A B made negative is no displacement at all: what it takes up
// is something else (absorption or roughness lowering the low angles, the background).
function deltaB(S, q, ph, nm, lines){
  const { P, E } = S, key = q.pfx + 'B';
  if (q.adp === 'site' || q.adp === 'aniso') return siteB(S, q, ph, nm, lines);
  if (!inResult(S, key)) return;
  const line = { label: 'ΔB (all atoms)', value: fmtEsd(P[key], E[key], ' Å²'), title: 'Added to every atom’s B from the CIF (0.5 Å² where the CIF gives none)' };
  lines.push(line);
  row(S, nm, 'delta_B_A2', P[key], E[key]);
  const bMin = Math.min(...(ph.atoms || []).map(a=> Number.isFinite(a.Biso) ? a.Biso : 0));
  // Only a ΔB that lowers B below 0: a negative B of the CIF's own is the phase list's
  // warning, and a positive ΔB takes up nothing of the kind.
  if (Number.isFinite(bMin) && P[key] < 0 && bMin + P[key] < 0) S.warnings.push(MSG.warn(`${ph.name || q.name}: with ΔB = ${fmtEsd(P[key], E[key], ' Å²')} some atom's B is negative (${(bMin + P[key]).toFixed(2)} Å²), which no displacement gives: it more likely takes up absorption, surface roughness, the background or a site's occupancy (Site occupancy, in the settings).`));
}
/* B per site (isotropic), or U^ij per site within its symmetry with B_eq = 8π²U_eq
   (Fischer & Tillmanns), esd by propagation. A negative B, or a U that is not
   positive definite, is no vibration: it takes up something else (absorption,
   roughness, the background, a wrong occupancy). */
function siteB(S, q, ph, nm, lines){
  const { model, P, E } = S;
  if (!q.sites || !q.sites.some(st=> (st.iB != null ? [st.iB] : st.iU).some(i=> inResult(S, model.par[i].name)))) return;
  for (const st of q.sites){
    if (st.iB == null){ siteUij(S, q, st, nm, lines); continue; }
    const k = model.par[st.iB].name;
    lines.push({ label: `B(${st.label})`, value: fmtEsd(P[k], E[k], ' Å²'), title: `The isotropic displacement parameter of site ${st.label} (${st.members.length} atom${st.members.length > 1 ? 's' : ''} of ${st.element} in the cell), B = 8π²⟨u²⟩` });
    row(S, nm, `B_A2_${st.label}`, P[k], E[k]);
    if (P[k] < 0) S.warnings.push(MSG.warn(`${nm}: B(${st.label}) = ${fmtEsd(P[k], E[k], ' Å²')} is negative, which no vibration gives: it more likely takes up absorption, surface roughness, the background or a site's occupancy (Site occupancy, in the settings).`));
  }
}
// A site's anisotropic displacements (siteB).
function siteUij(S, q, st, nm, lines){
  const { model, res, P, E } = S;
  const cellAt = p => cellFrom(q.constraint, q.latNames.map(l=> p[q.pfx + l]), q.cell);
  const names = st.iU.map(i=> model.par[i].name);
  const vAt = p => Float64Array.from(model.par, pp=> p[pp.name]);
  const Nof = cell => { const { Gs } = metric(cell); return [Math.sqrt(Gs[0]), Math.sqrt(Gs[4]), Math.sqrt(Gs[8])]; };
  const Ueq = p => { const cell = cellAt(p); return uEquiv(siteU(st, vAt(p), Nof(cell)), cell); }, Beq = p => 8*Math.PI*Math.PI*Ueq(p);
  const b = Beq(P), bE = propagate(res, names, Beq);
  const comps = names.map((k, m)=> `${st.names[m]} ${fmtEsd(P[k], E[k])}`).join(', ');
  lines.push({ label: `U(${st.label})`, value: `B_eq ${fmtEsd(b, bE, ' Å²')} · ${comps} Å²`, title: `The anisotropic displacement parameters of site ${st.label} (${st.members.length} atom${st.members.length > 1 ? 's' : ''} of ${st.element}), Uⁱʲ as in a CIF (Å², on the reciprocal axes), only those the site's symmetry leaves free (${st.names.join(', ')}; the others follow from them). B_eq = 8π²U_eq, U_eq = ⅓Σ Uⁱʲ a*ᵢ a*ⱼ (aᵢ·aⱼ)` });
  names.forEach((k, m)=> row(S, nm, `${st.names[m]}_A2_${st.label}`, P[k], E[k]));
  row(S, nm, `Beq_A2_${st.label}`, b, bE);
  const Ns = Nof(cellAt(P)), Bt = betaOf(siteU(st, vAt(P), Ns), Ns);
  const m2 = Bt[0]*Bt[4] - Bt[1]*Bt[3], det = Bt[0]*(Bt[4]*Bt[8] - Bt[5]*Bt[7]) - Bt[1]*(Bt[3]*Bt[8] - Bt[5]*Bt[6]) + Bt[2]*(Bt[3]*Bt[7] - Bt[4]*Bt[6]);
  if (!(Bt[0] > 0 && m2 > 0 && det > 0)) S.warnings.push(MSG.warn(`${nm}: the displacements of site ${st.label} are not positive definite (some direction has ⟨u²⟩ ≤ 0), which no vibration gives: they more likely take up absorption, roughness, the background or a wrong occupancy.`));
}
/* The refined site occupancies: each the share of its site the CIF's species fills, as
   the pattern reads it — scattering alike at every angle, so a site that has lost atoms
   (vacancies, a depleted surface) or holds a lighter species beside them reads under 1,
   a heavier one over 1. */
function occLines(S, q, nm, lines){
  const { model, P, E } = S;
  for (const st of q.occSites || []){
    const k = model.par[st.iOcc].name;
    if (!inResult(S, k)) continue;
    const v = P[k], e = E[k], n = st.members.length;
    lines.push({ label: `occupancy (${st.label})`, value: fmtEsd(v, e), title: `The occupancy of site ${st.label} (${n} atom${n > 1 ? 's' : ''} of ${st.element} in the cell; ${st.occ} in the CIF), refined: the share of the site its species fills, read from how strongly it scatters at every angle alike. Under 1, atoms missing (vacancies, a depleted surface) or a lighter species beside them; over 1, a heavier one. It is correlated with the scale and the displacement parameters: on data to 80° hold B or refine one ΔB beside it` });
    row(S, nm, `occupancy_${st.label}`, v, e);
    const z = Number.isFinite(e) && e > 0 ? (v - 1)/e : NaN;
    if (v >= OCC_MAX - 1e-6 || v <= 1e-6) S.warnings.push(MSG.warn(`${nm}: the occupancy of site ${st.label} is on its bound (${v <= 1e-6 ? 0 : OCC_MAX}): it takes up something the model lacks rather than a share of the site.`));
    else if (z > 3) S.warnings.push(MSG.warn(`${nm}: the occupancy of site ${st.label} is ${fmtEsd(v, e)}, ${z.toFixed(0)} esd over 1: the site scatters more than ${st.element} alone can: a heavier species on it, or the occupancy taking up something else (absorption, the background, a texture).`));
  }
}
// The preferred orientation (March–Dollase), its axis and r: a sample's phase, or the
// standard's LaB6 when its settings ask for one (v429).
function textureLine(S, q, nm, lines){
  const tx = (S.res.textures || {})[q.id];
  if (!(tx && tx.hkl)) return;
  const hkl = hklText(tx.hkl), sig = Number.isFinite(tx.esd) && tx.esd > 0 ? Math.abs(tx.r - 1)/tx.esd : NaN;
  lines.push({ label: `preferred orientation (${hkl})`, value: `r = ${fmtEsd(tx.r, tx.esd)}`, title: `March–Dollase: each reflection's members weighed by (r²·cos²α + sin²α/r)^(−3/2), α their angle to the (${hkl}) planes' normal. r under 1: more crystallites with (${hkl}) parallel to the sample's surface (plates lying flat); over 1, fewer (needles); 1, none.${Number.isFinite(sig) ? ` Here ${sig.toFixed(0)} esd from 1${sig < 2 ? ': not told from no texture' : ''}.` : ''} It changes the intensities, not the widths: an intensity misfit it does not take up, a free shape would (on a SrTiO₃ sample whose Sr site scatters 0.7 of a full one, with that occupancy held at 1 and no texture, the plates came out ⟂ ⟨310⟩ by widening the (111) and narrowing the (200); with it refined, ⟂ ⟨110⟩, as the crystals are)` });
  row(S, nm, `texture_r_${tx.hkl.join('_')}`, tx.r, tx.esd);
}
// What the numbers rest on: a refinement stopped short, parameters on a bound (read
// as limits), parameters the data do not determine — the standard's too, whose
// profile the samples take.
function fitNotes(S){
  const { res, model, warnings } = S;
  if (res.converged === false) warnings.push(MSG.warn('The last refinement stopped at its iteration limit before converging: the values may still move a little.'));
  const atB = (res.atBound || []).filter(n=> !/^bg/.test(n));
  if (atB.length) warnings.push(MSG.warn(`On a bound, so to be read as limits: ${atB.map(n=> friendly(model, n)).join(', ')}.`));
  const und = (res.undetermined || []).filter(n=> !/^bg/.test(n));
  // Those the pattern sees only in a combination (X with a phase's Xs: the profile has X + Xs).
  const ties = (res.tied || []).map(t=> t.filter(n=> !/^bg/.test(n))).filter(t=> t.length > 1);
  if (und.length) warnings.push(MSG.warn(`Not determined by the data (no esd): ${und.map(n=> friendly(model, n)).join(', ')}${ties.length ? `: the pattern sees only a combination of ${ties.map(t=> t.map(n=> friendly(model, n)).join(' and ')).join('; of ')}` : ''}.`));
}
/* A log-normal distribution of sizes (WPPM): σ of ln D, and the sphere's diameters
   read three ways — the volume-weighted mean (⟨D⁴⟩/⟨D³⟩, what the breadth measures
   and the parameter Ys reads), the median (e^{−3.5σ²} times it) and the number-
   weighted mean (e^{−3σ²}, what a TEM count gives). With a shape, σ alone (its
   dimensions are the volume-weighted mean crystallite's). */
function sizeDist(S, q, nm, lines, shaped){
  const { P, E, res } = S;
  const ys = q.pfx + 'Ys', ls = q.pfx + 'LS', sg = P[ls], sgE = E[ls];
  if (!shaped && P[ys] > 0){
    const at = f => p => scherrerNm(S, p[ys])*Math.exp(-f*p[ls]*p[ls]);
    for (const [lab, f, key, t] of [['volume-weighted mean diameter', 0, 'size_volume_mean_nm', '⟨D⁴⟩/⟨D³⟩ of the spheres: what the lines’ breadth measures (the Lorentzian model’s size reads 0.94–1.13 times it at σ 0.5–0.8, more for a narrower distribution, less for a wider one)'],
      ['median diameter', 3.5, 'size_median_nm', 'the log-normal’s median, e^{−3.5σ²} times the volume-weighted mean'], ['number-weighted mean diameter', 3, 'size_number_mean_nm', 'the mean over the crystallites counted one by one (as a TEM count gives), e^{−3σ²} times the volume-weighted mean']]){
      const v = at(f)(P), e = propagate(res, [ys, ls], at(f));
      lines.push({ label: lab, value: fmtEsd(v, e, ' nm'), title: `WPPM, spheres with a log-normal distribution of diameters: ${t}` });
      row(S, nm, key, v, e);
    }
  }
  lines.push({ label: 'σ of ln D', value: fmtEsd(sg, sgE), title: `The log-normal width of the sizes${shaped ? ' (all the solid’s dimensions scaled together)' : ''}. It shapes the profile at a given breadth: 0 is one size (the tails fall fast); at about 0.76 the tails are as heavy as the Lorentzian model’s (⟨L⟩_A/⟨L⟩_V = 0.5), the top as sharp already at 0.66 (FWHM/β = 2/π); more is sharper still at the top with longer tails. It rests on the profiles’ shape, so on how well the instrument’s is known` });
  row(S, nm, 'size_lognormal_sigma', sg, sgE);
  /* A width past the Lorentzian's by the tails: ⟨L⟩_A/⟨L⟩_V = (8/9)·e^{−σ²} for log-normal
     spheres, under the Lorentzian's 0.5 from σ = √ln(16/9) = 0.7585 (0.8 to v426, which
     let 0.76–0.8 pass unwarned): most of the volume in crystallites far smaller than the
     mean, the median below a nanometre at σ near 1. Then the far tails set σ, and a
     background, a broad second phase or strain with long tails take the same shape: an
     unmodelled amorphous hump (FWHM 12°, 40 % of the background) moved the median of
     synthetic SrTiO₃ by −3 % at σ 0.5, −8 % at 0.8 and −18 % at 1.1 (2.0, 3.1, 3.8 esd;
     d ln median/dσ = −7σ), the volume-weighted mean within 0.6 %; without it all came
     within 1.1 esd. */
  if (sg >= Math.sqrt(Math.log(16/9))){
    const med = !shaped && P[ys] > 0 ? scherrerNm(S, P[ys])*Math.exp(-3.5*sg*sg) : NaN;
    S.warnings.push(MSG.warn(`${nm}: σ of ln D = ${fmtEsd(sg, sgE)} is a distribution wider than the Lorentzian profile's (its tails heavier)${Number.isFinite(med) ? `, its median at ${med.toPrecision(2)} nm` : ''}: the profiles' far tails set it, which a background, a broad second phase or a strain with long tails can shape as well. The volume-weighted mean stands; the median and the number mean rest on that tail.`));
  }
}
/* The microstrain: isotropic, or Stephens' (anisotropic: ε² = ε₀² + 10⁻⁶ Σ S_j q_j(u),
   q_j the Laue-invariant quartic forms of the diffraction vector's direction, orthonormal
   over the directions) given as its rms over directions, ε₀ when no direction's ε² is
   held at 0; the anisotropic part's rms, √ΣS_j²; and ε along the normals of the
   low-index planes. The rms and the anisotropy do not depend on how the file sets the
   cell; the S_j (CSV) are the conventional cell's (strainFrame). */
function strainLines(S, q, nm, lines, ss){
  const md = (S.res.models || {})[q.id] || {};
  if (md.strain === 'off'){ if (md.size !== false) lines.push(offLine(S, md)); return; }
  if (!(md.strain === 'aniso' && q.iS)){
    lines.push({ label: 'microstrain', value: fmtEsd(ss.strain, ss.strainEsd), title: 'ε from the Lorentzian FWHM X_s·tanθ = 4ε·tanθ: a strain defined on the FWHM, as the sizes’ K = 0.9 is. Stokes and Wilson’s e = β/(4 tanθ), on the integral breadth, is π/2 = 1.57 times it (their apparent strain η = 4e); GSAS-II’s isotropic microstrain (in 10⁻⁶) is 4ε·10⁶' });
    row(S, nm, 'microstrain', ss.strain, ss.strainEsd);
    return;
  }
  stephensLines(S, q, nm, lines, ss);
}
// ε² of Stephens' model at the parameters p along a direction of quartic forms qv.
function stephensE2(model, q, p, qv){
  let e2 = (p[q.pfx + 'Xs']*D2R/4)**2;
  q.iS.forEach((ix, j)=> { e2 += 1e-6*p[model.par[ix].name]*qv[j]; });
  return e2;
}
// Stephens' anisotropic microstrain (strainLines): its rms over directions, ε₀, the
// anisotropy's rms, ε along the low-index planes' normals, the S_j.
function stephensLines(S, q, nm, lines, ss){
  const { model, res, P, E } = S;
  const names = [q.pfx + 'Xs', ...q.iS.map(i=> model.par[i].name)];
  const e2At = (p, qv) => stephensE2(model, q, p, qv);
  /* Over the directions (a Fibonacci sphere of 4000: the rms within 10⁻⁵ of a 400 000-
     point one's): where the S_j take ε² below 0 it is held at 0, and the mean of ε² is
     then above ε₀² — by 5.6 % in ε at X_s 0.4°, S1 = −3 on a cubic phase, a fifth of
     the directions held. (ε² = 0 everywhere, no strain at all, holds none.) */
  const NS = 4000, sph = Array.from({ length: NS }, (_, i)=> { const z = 1 - (2*i + 1)/NS, r = Math.sqrt(1 - z*z), ph = i*2.399963229728653; return q.strainForms.map(c=> evalQuartic(c, [r*Math.cos(ph), r*Math.sin(ph), z])); });
  const held = sph.filter(qv=> e2At(P, qv) < 0).length/NS;
  const rms = p => Math.sqrt(sph.reduce((s, qv)=> s + Math.max(0, e2At(p, qv)), 0)/NS);
  const e0 = ss.strain, e0E = ss.strainEsd, er = held ? rms(P) : e0, erE = held ? propagate(res, names, rms) : e0E;
  const pct = `${held < 0.01 ? (100*held).toPrecision(1) : (100*held).toFixed(0)} %`;
  const tip = 'Stephens’ anisotropic microstrain: ε² = ε₀² + 10⁻⁶ Σ S_j q_j(u), q_j the quartic forms of the diffraction vector’s direction u that the Laue group leaves unchanged, orthonormal over the directions (zero mean, unit rms), so the quartic terms average to 0 over them';
  lines.push({ label: 'microstrain, rms over directions', value: fmtEsd(er, erE), title: held ? `${tip}. Along ${pct} of the directions they take ε² below 0, where it is held at 0: the rms over directions is then above ε₀ = ${fmtEsd(e0, e0E)}` : `${tip}: the rms over directions is ε₀` });
  row(S, nm, 'microstrain', er, erE);
  if (held) lines.push({ label: 'microstrain ε₀ (isotropic part)', value: fmtEsd(e0, e0E), title: `ε₀ = X_s·(π/180)/4: what the rms over directions would be if no direction’s ε² were held at 0 (here ${pct} are)` });
  row(S, nm, 'microstrain_eps0', e0, e0E);
  // The anisotropic part's rms over directions, √ΣS_j² (the forms orthonormal): unlike
  // the S_j, the same whatever basis of forms the cell's setting gives.
  const sNames = names.slice(1), anis = p => Math.hypot(...sNames.map(k=> p[k])), an = anis(P), anE = propagate(res, sNames, anis);
  lines.push({ label: 'anisotropy, rms of ε² − ε₀² over directions', value: `${fmtEsd(an, anE)}·10⁻⁶`, title: `√Σ S_j² ·10⁻⁶, beside ε₀² = ${(1e6*e0*e0).toPrecision(3)}·10⁻⁶: how far ε² departs from its mean over the directions. It does not depend on how the cell is set. The S_j (in the CSV) are built on the conventional cell’s axes, reduced where the symmetry leaves them open (an orthorhombic cell’s in order of length, a monoclinic cell’s a–c pair, a triclinic cell’s Buerger cell); a turn of a and b that only the atoms tell apart ((b, a, −c) for 4/m and −3, (−a, −b, c) for −3 and −3m on a primitive lattice) still changes the sign of one or two` });
  row(S, nm, 'stephens_anisotropy_rms_1e-6', an, anE);
  planeStrainLines(S, q, nm, lines, names);
  q.iS.forEach((ix, j)=> row(S, nm, `stephens_S${j + 1}_1e-6`, P[model.par[ix].name], E[model.par[ix].name]));
}
// Stephens' ε along the normals of the low-index planes (stephensLines).
function planeStrainLines(S, q, nm, lines, names){
  const { model, res, P } = S, M = q.constraint && q.constraint.basis;
  const Mi = M ? inv3n(M) : null;
  for (const hc of lowIndexPlanes(q)){
    const h = Mi ? [0, 1, 2].map(j=> hc[0]*Mi[j] + hc[1]*Mi[3 + j] + hc[2]*Mi[6 + j]) : hc;
    const qv = strainFormsAt(q, h);
    const e2Of = p => stephensE2(model, q, p, qv);
    const eps = p => Math.sqrt(Math.max(0, e2Of(p)));
    // ε² below 0 along a direction (the S terms past ε₀²): the refinement's lines there
    // carry no strain, read as 0.
    const clipped = !(e2Of(P) > 0), v = eps(P), e = clipped ? NaN : propagate(res, names, eps);
    lines.push({ label: `microstrain, (${hklText(hc)})`, value: clipped ? '0 (ε² ≤ 0 here, held at 0)' : fmtEsd(v, e), title: `The strain along the normal of the (${hklText(hc)}) planes and their family, which their reflections and orders measure${clipped ? '. Here the quartic terms take ε² to 0 or below, which no strain gives: the lines along it carry none, and the S_j are pressed against that' : ''}` });
    row(S, nm, `microstrain_${hc.join('_')}`, v, e);
  }
}
// A size or a strain switched off in the settings: one line in their place.
function offLine(S, md){
  const what = [md.size === false && 'crystallite size', md.strain === 'off' && 'microstrain'].filter(Boolean).join(' and ');
  return { label: 'not refined', value: what, title: `Switched off in the settings: the ${what} ${md.size === false && md.strain === 'off' ? 'are' : 'is'} not modelled (${[md.size === false && 'Y_s', md.strain === 'off' && 'X_s'].filter(Boolean).join(', ')} held at 0)${S.res.irf ? '' : '. Without the standard’s profile the whole width is refined in the instrument’s terms anyway'}` };
}
// Planar faults: their probability per plane, and what it means in planes between faults.
function faultLines(S, q, nm, lines){
  const { P, E } = S, md = (S.res.models || {})[q.id] || {};
  if (!md.faults || !q.faultTab) return;
  const k = q.pfx + 'FA', a = P[k], e = E[k], fs = q.faultSpec, fr = fs.disp.f;
  const frac = Math.abs(fr - 1/6) < 1e-9 ? '⅙' : Math.abs(fr - 0.5) < 1e-9 ? '½' : Math.abs(fr - 1/3) < 1e-9 ? '⅓' : Math.abs(fr - 0.25) < 1e-9 ? '¼' : fr.toFixed(3);
  lines.push({ label: `planar faults {${hklText(fs.plane)}}, ${frac}⟨${hklText(fs.disp.uvw)}⟩`, value: `${fmtEsd(a, e)} per plane${a > 0 ? ` (one in ${(1/a).toPrecision(2)})` : ''}`,
    title: `Faults on the {${hklText(fs.plane)}} planes (${q.faultTab.planes} orientations, ${q.faultTab.dLayer.toFixed(3)} Å apart), each shifting the crystal beyond it by ${frac}⟨${hklText(fs.disp.uvw)}⟩ (those in the plane, ± alike): a reflection whose h·R is not an integer loses coherence across each one, a Lorentzian broadening that depends on h·R modulo 1 (for ½-type shifts the indices’ parity, for ⅓ and ⅙ the indices modulo 3), so a higher order can be sharp where the first is not. The probability is per lattice plane of the family (where the structure stacks several layers per plane, as hcp and wurtzite stack two close-packed layers per c, it is that many times a probability per layer), with faults on all ${q.faultTab.planes} orientations at once in each crystallite${q.faultTab.planes > 1 ? ` (Warren’s α, for faults on one orientation alone, gives the same mean broadening at about ${q.faultTab.planes}× this)` : ''}` });
  row(S, nm, `fault_probability_${fs.plane.join('_')}`, a, e);
}

/* ---- the free shape's lines (shapeOf's sh; info, the result's record of it) ---- */
// An axis's angle from its lattice direction, and its angular esd by profile (xrd-rietveld
// turnEsds): none beyond 60°, else as the 3D view's labels give it (xrd-math fmtDeg), and as
// they do no ± for an esd of 0, which has no cone (v569: to v568 "±0°", as the view to v567).
const offTxt = a => `${fmtOff(a.angle)}° off`;
const esdIn = a => Number.isFinite(a.esdAngle) && a.esdAngle <= 60;
export const pmTxt = a => esdIn(a) && a.esdAngle > 0 ? ` ±${fmtDeg(a.esdAngle)}°` : '';
// A held axis's turn that costs χ²_ν (none for an esd of 0).
export const turnCost = a => esdIn(a) && a.esdAngle > 0 ? `, which a turn of ±${fmtDeg(a.esdAngle)}° (1σ, every other parameter refined again) would cost χ²_ν` : '';
// A profile sees only the valley of χ² the fit ends in: 2 of 7 free fits of
// synthetic boxes ended 3–4 esd off, in another valley nearly as deep.
const SHAPE_HOW = '1σ: the turn of the solid that raises χ² by χ²_ν (the linear esds\' convention too: their covariance is scaled by χ²_ν), with every other parameter, its turns about the other axes too, refined again. It measures the valley of χ² the fit ends in, not a second orientation nearly as good, which noise can make the best';
export const angTitle = a => `the axis is ${a.angle.toFixed(1)}° from ${a.uvw}${a.label !== a.uvw ? ` (of ${a.label})` : ''}, the simplest lattice direction within 10°${esdIn(a) ? `; it is fixed${a.esdAngle > 0 ? ` to ±${fmtDeg(a.esdAngle)}°` : ''} (${SHAPE_HOW})` : '; its direction is not fixed by the data within 60°'}; the axes' directions are given in one frame`;
// The shape's lines, its solid for the 3D view, its comparison with the isotropic size (the
// keep test's: none without the search's record, a result computed again at its
// parameters), σ of a log-normal distribution, the strain.
function shapeLines(S, q, nm, lines, { sh, info, ss, wppm, ln }){
  bodyLines(S, nm, lines, { sh, info, wppm, ln });
  if (sh.others && sh.others.length) otherLines(S, nm, lines, sh, !!(info && info.held));
  S.solids.push(solidOf(q, nm, sh));
  if (info && info.keep && Number.isFinite(info.chi2)) isoCompareLine(S, nm, lines, info);
  if (ln) sizeDist(S, q, nm, lines, true);
  strainLines(S, q, nm, lines, ss);
}
const article = w => /^[aeiou]/.test(w) ? 'an' : 'a';
// How a solid's dimensions read: the solid's own by its exact line (WPPM), else as the isotropic size is.
const dimsHow = (wppm, ln) => wppm ? `Its dimensions are the solid's own (WPPM: each member of a reflection's family drawn from the solid's common-volume function along it${ln ? ', over the log-normal distribution of sizes: the dimensions of the volume-weighted mean crystallite' : ''})` : 'Its dimensions are read as the isotropic size is (Scherrer, K = 0.9: a sphere of one size reads 1.0–1.7 times its diameter), not true ones, which WPPM gives; each reflection\'s width follows the solid\'s volume-weighted column length along it';
const HELD_HOW = ' Its axes are held on their lattice directions: lower ΔBIC than with the orientation free, which the χ² allows too. The free fit is about as likely ("free": its axis\'s angle from the held one), so its difference is in the esds: the angle\'s at least that far';
// What a body's dimensions are along each role (its name: the engine's SHAPE_NAME).
const BODY_ALONG = { ellipsoid: { a: 'axis', b: 'axis', c: 'axis' }, spheroid: { axis: 'polar axis' }, cylinder: { axis: 'height' }, ellcyl: { axis: 'height', a: 'cross-section', b: 'cross-section' }, box: { a: 'edge', b: 'edge', c: 'edge' }, sqbox: { axis: 'height', a: 'side', b: 'side' } };
// A dimension with no broadening along it (its width on 0): a lower limit.
const dimTxt = a => Number.isFinite(a.D) ? fmtEsd(a.D, a.Desd, ' nm') : Number.isFinite(a.Dmin) ? `over ${a.Dmin.toFixed(0)} nm` : 'unbounded';
// An axis for its tooltip: held on its lattice direction, with what a turn would cost; else its
// angle from it.
const axisHow = (a, held) => held ? `held ${a.angle >= 0.05 ? `${a.angle.toFixed(1)}° off ` : 'on '}${a.uvw}${turnCost(a)}` : angTitle(a);
// Where an axis lies: held on the lattice (freeShape), with how far the free fit's axis was
// from it; else off its lattice direction.
function axisAt(info, held, a){
  if (!held) return `${offTxt(a)}${pmTxt(a)}`;
  const freeOff = info && info.freeOff && Number.isFinite(info.freeOff[a.axis]) ? `, free ${info.freeOff[a.axis].toFixed(1)}°` : '';
  return `held${a.angle >= 0.05 ? ' ' + offTxt(a) : ''}${pmTxt(a)}${freeOff}`;
}
// A body: its kind and axis, its dimensions, each along its lattice direction.
function bodyLines(S, nm, lines, { sh, info, wppm, ln }){
  const NAME = SHAPE_NAME[sh.type];
  // Held on the lattice (freeShape): its axes exactly on their lattice directions.
  // Held: also how far the free fit's axis was from it.
  const held = !!(info && info.held), at = a => axisAt(info, held, a);
  if (sh.extents){ regularLines(S, nm, lines, { sh, info, wppm, ln, held, at }); return; }
  const ax = sh.axes.find(a=> a.role === 'axis' && a.resolved);
  lines.push({ label: 'shape', value: `${NAME}: ${sh.kind}${ax ? `, axis ∥ ${ax.uvw} (${at(ax)})` : held ? ', held on the lattice' : ''}`,
    title: `The free shape as ${article(NAME)} ${NAME} of any proportions and orientation. ${dimsHow(wppm, ln)}, the faces ideally flat (a 2° spread of their orientation would shorten a thin solid's sizes across them by 10–30 %).${held ? HELD_HOW : ''}` });
  const shown = new Set();
  sh.axes.forEach(a=> bodyAxisLines(S, nm, lines, { sh, a, held, at, shown }));
  // A body of revolution's other dimension, with no direction of its own.
  const rest = { spheroid: ['equatorial axis', 0], cylinder: ['diameter', 0] }[sh.type];
  if (rest){ const d = sh.dims[rest[1]]; lines.push({ label: rest[0], value: dimTxt(d), title: `The ${NAME}'s ${rest[0]}: across its axis, in every direction alike` }); row(S, nm, `shape_${rest[0].replace(/ /g, '_')}_nm`, d.D, d.Desd);
    if (!Number.isFinite(d.D) && Number.isFinite(d.Dmin)) row(S, nm, `shape_${rest[0].replace(/ /g, '_')}_min_nm`, d.Dmin, NaN); }
  if (info && Number.isFinite(info.dBICheld)) row(S, nm, 'shape_held_on_lattice', held ? 1 : 0, NaN);
}
/* The other morphologies (v648; xrd-rietveld bodyOthers): the search's other minima within Δ 10,
   one line saying the data do not tell them from the solid above, with one item each under it, Δ
   and the solid: its kind and dimensions, each along its lattice direction (with its angle where
   that is 1° or more; a regular solid's edge and faces); their rows (shape_other<i>_delta, and each
   dimension along its direction) with no esd. */
const nmTxt = D => Number.isFinite(D) ? D.toPrecision(3) : '∞';
const alongTxt = a => `${a.uvw}${a.angle >= 1 ? ` ${a.angle.toFixed(0)}° off` : ''}`;
function otherLines(S, nm, lines, sh, held){
  const NAME = SHAPE_NAME[sh.type], n = sh.others.length;
  const items = sh.others.map((o, i)=>{
    const pre = `shape_other${i + 1}`;
    row(S, nm, pre + '_delta', o.delta, NaN);
    if (o.kind === 'regular'){
      row(S, nm, pre + '_edge_nm', o.edge, NaN);
      return { label: `Δ ${o.delta.toFixed(1)}`, value: `${NAME}, edge ${nmTxt(o.edge)} nm, faces ⟂ ${o.faces.label}`, title: `Another ${NAME} the data do not tell apart from the one above: its edge, and the lattice direction its faces' normal lies nearest (${o.faces.angle.toFixed(1)}° from it)` };
    }
    o.axes.forEach(a=> row(S, nm, `${pre}_${a.dir.join('_')}_nm`, a.D, NaN));
    if (o.across != null) row(S, nm, pre + '_across_nm', o.across, NaN);
    const dims = o.across != null ? `${nmTxt(o.axes[0].D)} nm ∥ ${alongTxt(o.axes[0])}, ${nmTxt(o.across)} nm across` : `${o.axes.map(a=> nmTxt(a.D)).join(' × ')} nm ∥ ${o.axes.map(alongTxt).join(', ')}`;
    return { label: `Δ ${o.delta.toFixed(1)}`, value: `${o.kind}, ${dims}`, title: `Another ${NAME} the data do not tell apart from the one above: its dimensions, the thinnest first, each along the lattice direction nearest its axis` };
  });
  lines.push({ label: 'other morphologies', value: `${n}, the data cannot tell ${n === 1 ? 'it' : 'them'} from this one`, items,
    title: `${n === 1 ? 'Another minimum' : `${n} other minima`} of χ² the search fell into, each ${article(NAME)} ${NAME} refined as far as the one above and distinct from it beyond their errors, ${n === 1 ? 'lies' : 'lie'} within Δ 10 of the lowest (Δ = (χ² − the lowest χ²)/χ²_ν): the data cannot tell ${n === 1 ? 'it' : 'them'} apart from the solid above${held ? ', held on the lattice (holding its axes on lattice directions may cost it some χ², for fewer parameters: Δ counts from the lowest free minimum)' : ', the lowest'}. Each is given by its dimensions, read as the solid's are, along their lattice directions (one frame for each)` });
}
/* A regular solid (v601): its edge, the extents beside it (an octahedron's vertex to vertex, a
   rhombic dodecahedron's long diagonal and face to face), its faces' normal, and its fourfold
   axes (a cube's face normals, an octahedron's vertices, a rhombic dodecahedron's fourfold
   vertices: one set, any of the 24 proper rotations of the solid alike), each the one the data
   fix (resolved) along its lattice direction with its angle and its angular esd; one line where
   they fix none. */
const REG_AXES = { cube: 'its edges and face normals', octahedron: 'its vertices', rhombdod: 'its vertices where four faces meet' };
function regularLines(S, nm, lines, { sh, info, wppm, ln, held, at }){
  const NAME = SHAPE_NAME[sh.type], fixed = sh.axes.filter(a=> a.resolved);
  lines.push({ label: 'shape', value: `${NAME}${fixed.length ? `, faces ⟂ ${sh.faces.label}` : ''}${held ? ', held on the lattice' : ''}`,
    title: `The free shape as ${article(NAME)} ${NAME} of any size and orientation: its edge refined, and its orientation (its three fourfold axes, along ${REG_AXES[sh.type]}). ${dimsHow(wppm, ln)}, the faces ideally flat.${fixed.length ? ` Its faces' normals lie ${sh.faces.angle.toFixed(1)}° from ${sh.faces.label}.` : ''}${held ? HELD_HOW : ''}` });
  for (const d of [sh.dims[0], ...sh.extents]){
    lines.push({ label: d.name, value: dimTxt(d), title: d === sh.dims[0] ? `The ${NAME}'s edge, refined` : `The ${NAME}'s ${d.name}, ${d.per.toFixed(4)} times its edge (its esd, the edge's so scaled)` });
    row(S, nm, `shape_${d.name.replace(/ /g, '_')}_nm`, d.D, d.Desd);
    if (!Number.isFinite(d.D) && Number.isFinite(d.Dmin)) row(S, nm, `shape_${d.name.replace(/ /g, '_')}_min_nm`, d.Dmin, NaN);
  }
  if (!fixed.length) lines.push({ label: 'fourfold axes', value: 'not determined', title: `The data do not fix the ${NAME}'s orientation within 30°` });
  for (const a of fixed){
    lines.push({ label: `fourfold axis ∥ ${a.uvw}`, value: at(a), title: `A fourfold axis of the ${NAME} (along ${REG_AXES[sh.type]}); ${axisHow(a, held)}` });
    row(S, nm, `shape_${a.role}_axis_${a.dir.join('_')}_deg_off`, a.angle, a.esdAngle);
  }
  if (info && Number.isFinite(info.dBICheld)) row(S, nm, 'shape_held_on_lattice', held ? 1 : 0, NaN);
}
// Dimensions not told apart (xrd-rietveld bodyShapeOf groups): their mean, with
// its esd, once; each member's own value has none (13 ± 107 nm for a measured
// 12.80(42)), and is shown alone only where it has a direction.
function bodyGroupLine(S, nm, lines, sh, a, lab){
  const NAME = SHAPE_NAME[sh.type];
  const g = sh.groups[a.group], who = g.axes.map(i=> sh.axes.find(b=> b.axis === i).role);
  const glab = sh.type === 'ellcyl' ? 'cross-section, round' : `${sh.type === 'box' ? 'edges' : 'axes'} ${who.join(' = ')}`;
  lines.push({ label: glab, value: fmtEsd(g.D, g.Desd, ' nm'), title: `The mean of the ${NAME}'s ${who.join(', ')} (${g.axes.map(i=> sh.axes.find(b=> b.axis === i).D.toPrecision(3)).join(', ')} nm), not told apart within 2 esd. Swapping them changes the pattern little, so each alone is not measured, but their mean is` });
  row(S, nm, `shape_${lab.replace(/[ -]/g, '_')}_${who.join('_')}_mean_nm`, g.D, g.Desd);
}
// One of a body's axes: its group's line the first time, its own line, its rows.
function bodyAxisLines(S, nm, lines, { sh, a, held, at, shown }){
  const NAME = SHAPE_NAME[sh.type];
  const lab = BODY_ALONG[sh.type][a.role], grouped = a.group >= 0;
  if (grouped && !shown.has(a.group)){ shown.add(a.group); bodyGroupLine(S, nm, lines, sh, a, lab); }
  const why = a.own ? 'The data do not fix its direction within 30°'
    : sh.type === 'ellcyl' ? 'Within 2 esd the cross-section is a circle, so the turn about the axis is free'
    : sh.type === 'ellipsoid' ? 'Within 2 esd it equals another axis, so the turn between them is free'
    : 'Within 2 esd its dimensions are equal: a sphere has no axis';
  const val = grouped ? (Number.isFinite(a.D) ? `${a.D.toPrecision(3)} nm` : dimTxt(a)) : dimTxt(a);
  if (a.resolved) lines.push({ label: `${lab} ∥ ${a.uvw}`, value: `${val} · ${at(a)}`, title: `${lab[0].toUpperCase() + lab.slice(1)} of the ${NAME}${grouped ? ' (its own value: only the mean above is measured)' : ''}; ${axisHow(a, held)}` });
  else if (!grouped) lines.push({ label: lab, value: val, title: `${lab[0].toUpperCase() + lab.slice(1)} of the ${NAME}. ${why}: no direction of its own` });
  row(S, nm, `shape_${lab.replace(/[ -]/g, '_')}_${a.role}_nm`, a.D, a.Desd);
  // An unbounded dimension's lower limit (the card's "over N nm").
  if (!Number.isFinite(a.D) && Number.isFinite(a.Dmin)) row(S, nm, `shape_${lab.replace(/[ -]/g, '_')}_${a.role}_min_nm`, a.Dmin, NaN);
  if (a.resolved) row(S, nm, `shape_${a.role}_axis_${a.dir.join('_')}_deg_off`, a.angle, a.esdAngle);
}
// For the drawing (xrd-shape3d): the solid, and the crystal's directions on it.
// Each axis's cone about the axis itself (e, on the side of its lattice direction),
// which its esd measures, its lattice direction [uvw] the arrow, off° from it; the
// directions across a body of revolution (free to turn about its axis) have none.
// Every axis with a direction of its own is drawn: one the data do not fix (over 30°
// of esd, or none: bodyShapeOf's resolved false) with no esd, which the view draws
// dashed, "not determined", with no cone. Left out (up to v430), a solid came with
// fewer arrows than axes (an elliptic cylinder held on the lattice 43° from the free
// fit's axes kept one of three), or none, with nothing on the view to say why.
function solidOf(q, nm, sh){
  const dirs = sh.axes.filter(a=> a.resolved || a.own).map(a=>{
    const s = a.e[0]*a.vec[0] + a.e[1]*a.vec[1] + a.e[2]*a.vec[2] < 0 ? -1 : 1;
    return { label: a.uvw, vec: a.vec, axis: a.e.map(t=> s*t), esd: a.resolved ? a.esdAngle : NaN, off: a.angle };
  }).concat((sh.across || []).map(a=> ({ label: a.uvw, vec: a.vec, esd: NaN, off: NaN, about: true })));
  return { id: q.id, name: nm, type: sh.type, kind: sh.kind, dims: sh.solid.dims, frame: solidFrame(sh), dirs: dirs.slice(0, 3), cell: sh.solid.cell,
    ...(sh.extents ? { edge: sh.dims[0].D, extents: sh.extents.map(e=> [e.name, e.D]) } : null) };
}
// A solid free to turn about one axis (a body of revolution, or two dimensions not
// told apart) is drawn with its body x on the first crystal direction across that
// axis, so that the view's home azimuth keeps them apart (an arbitrary x had laid
// a disc's [001] over its [110]).
function solidFrame(sh){
  let frame = sh.solid.frame;
  const acr = (sh.across || [])[0], free = sh.axes.filter(a=> a.resolved);
  if (acr && free.length === 1){
    const z = free[0].e, d = acr.vec, dz = d[0]*z[0] + d[1]*z[1] + d[2]*z[2], x0 = d.map((t, i)=> t - dz*z[i]), n = Math.hypot(...x0);
    if (n > 1e-6){
      const x = x0.map(t=> t/n), y = [z[1]*x[2] - z[2]*x[1], z[2]*x[0] - z[0]*x[2], z[0]*x[1] - z[1]*x[0]];
      // The axis is body z for a body of revolution; else keep its own index.
      const k = frame.findIndex(e=> Math.abs(e[0]*z[0] + e[1]*z[1] + e[2]*z[2]) > 0.999);
      if (k === 2) frame = [x, y, z];
      else if (k >= 0){ const F = []; F[k] = z; F[(k + 1) % 3] = x; F[(k + 2) % 3] = [z[1]*x[2] - z[2]*x[1], z[2]*x[0] - z[0]*x[2], z[0]*x[1] - z[1]*x[0]].map(t=> t); frame = F; }
    }
  }
  return frame;
}
/* The shape against the isotropic size: ΔBIC, and the keep test that kept it. The ΔBIC is
   the search's, the keep test's (info.keep.dBIC), which the title's "under −10" is about
   (v568; to v567 the fit's after the search, refined again by central differences or a
   free minimum taking the held frame's place, which could stand above −10 beside it); one
   of no ΔBIC there, its fit's. The title's χ² and
   parameters are those the ΔBIC comes from: the search's best fit's (from its ΔBIC and the
   parameters it added: v569; to v568 the fit's after the search, which do not give it), and
   the fit's after it beside them where they differ. */
export function isoCompareLine(S, nm, lines, info){
  const kp = info.keep, nu = Math.max(1, info.chi2redIso), dPfit = info.P - info.Piso;
  const search = Number.isFinite(kp.dBIC);
  const dBIC = search ? kp.dBIC : (info.chi2 - info.chi2Iso)/nu + dPfit*Math.log(info.N);
  const dP = search && Number.isFinite(kp.dP) ? kp.dP : dPfit, chi2 = search ? info.chi2Iso + (dBIC - dP*Math.log(info.N))*nu : info.chi2;
  const after = search && (chi2.toFixed(0) !== info.chi2.toFixed(0) || dP !== dPfit) ? ` (the search's best fit; refined again after it, χ² ${info.chi2.toFixed(0)} with ${dPfit})` : '';
  // (A shape is reported only when kept, by the keep test: its gain over the threshold of
  // its Laue class; one rejected is in the warnings.)
  lines.push({ label: 'vs isotropic', value: `ΔBIC ${dBIC.toFixed(0)}`,
    title: `${info.carried ? 'The last result’s search (this refinement started from it, the shape not searched again): ' : ''}Kept: it lowers χ² by ${kp.G.toFixed(1)}${kp.nu > 1 ? ' times the isotropic fit\'s χ²_ν' : ''}, over the ${kp.need.toFixed(1)} its Laue class needs to stand above noise (χ² of ${kp.k + 1} degrees of freedom at 99.9 % + 2: the deformations of a sphere the class lets the pattern see)${kp.flagged ? ', and as the fit misses some lines (the per-line check) its ΔBIC is under −10 too' : ''}. χ² ${info.chi2Iso.toFixed(0)} → ${chi2.toFixed(0)} with ${dP} more parameters${after}; BIC with χ² divided by the isotropic fit's χ²_ν (${info.chi2redIso.toFixed(2)}${info.chi2redIso < 1 ? ', taken as 1' : ''}), so that a misfit of the model is not counted as evidence.${Number.isFinite(info.dBICheld) ? ` Orientation free: ΔBIC ${info.dBICfree.toFixed(0)}; held on the lattice: ${info.dBICheld.toFixed(0)}.` : ''} Between solids of as many parameters a difference under 14 is within what noise gives (35 where the fit misses some lines: the bootstrap of the free-shape research's family comparison). The sizes depend on the solid (a spheroid's polar axis reads 4/3 as much as a disc's thickness: the column length along the axis is ¾ of the one, all of the other)` });
  row(S, nm, 'shape_dBIC', dBIC, NaN);
}

/* The widths for the card: per phase its rows (what the table shows), the WH fit and
   the order pairs, and how well each model predicts the measured widths: χ²_ν of
   (measured − model)/esd over the rows the tests use. Their rows go into the results
   CSV too. For an isotropic WPPM phase, the reading: its sizes are true diameters, the
   table's and the Williamson–Hall line's Scherrer readings (K = 0.9 on the FWHM), which
   come out lower for a sphere of one size (0.85–0.88 of it) and otherwise as σ has it;
   the line through the model's own widths, read the same way, says by how much. */
function summariseWidths(w, phases, table, model, res){
  const name = id => (phases.find(p=> p.id === id) || {}).name || '';
  return { corrected: w.corrected, phases: w.phases.map(ph=>{
    const use = ph.rows.filter(r=> !r.overlapped && !r.edge && !r.weak && !r.flat && r.Wesd > 0);
    const score = key => { const v = use.filter(r=> isFinite(r.model[key])); return v.length ? v.reduce((t, r)=> t + ((r.W - r.model[key])/r.Wesd)**2, 0)/v.length : NaN; };
    const nm = name(ph.id) || ph.name, wh = ph.wh;
    if (isFinite(wh.chi2nu)){ table.push({ phase: nm, name: 'WH_chi2nu', value: wh.chi2nu, esd: NaN }, { phase: nm, name: 'WH_size_nm', value: wh.D, esd: wh.Desd }, { phase: nm, name: 'WH_strain', value: wh.b, esd: wh.bEsd }); }
    ph.orders.forEach(o=> table.push({ phase: nm, name: `order_ratio_${o.aPlain.replace(/ /g, '')}_${o.bPlain.replace(/ /g, '')}`, value: o.R, esd: o.Resd }));
    const scores = { iso: score('iso'), shape: ph.shaped ? score('shape') : NaN };
    const k = model.phases.findIndex(q=> String(q.id) === String(ph.id)), md = (res.models || {})[ph.id] || {}, ss = (res.sizeStrain || [])[k];
    let reading = null;
    if (md.profile && md.profile !== 'lorentz' && !ph.shaped && ss && isFinite(ss.D)){
      const own = williamsonHall(ph.rows.filter(r=> isFinite(r.model.iso)).map(r=> ({ ...r, W: r.model.iso })), w.lam);
      if (isFinite(own.D)){ reading = { D: ss.D, Dmodel: own.D, lognormal: md.profile === 'lognormal' }; table.push({ phase: nm, name: 'WH_size_model_nm', value: own.D, esd: NaN }); }
    }
    return { id: ph.id, name: nm, shaped: ph.shaped, rows: ph.rows, overlapShare: ph.overlapShare, misfit: ph.misfit, wh, orders: ph.orders, scores, reading };
  }) };
}

/* What the card shows of a result (res: autoRefine's or resultAt's): its values' lines
   (summarise: its free shapes' search records with them, where searched) and, for a sample,
   the peaks' widths (xrd-widths). */
function shownOf(model, res, phases, opts, send, searched){
  const { groups, table, warnings, solids } = summarise(model, searched ? res : { ...res, shapes: {} }, phases, opts);
  let widths = null;
  if (!opts.standard){
    const onProgress = (i, n)=> send({ type: 'progress', frac: 1, stage: `peak widths, ${i} of ${n}` });
    try { widths = summariseWidths(measureWidths(model, res, { irf: res.irf || null, isoParams: res.isoParams || null, shapeIds: Object.keys(res.shapes || {}), onProgress }), phases, table, model, res); }
    catch(e){ warnings.push(MSG.warn('The peak widths could not be measured: ' + String(e && e.message || e))); }
  }
  return { warnings, phaseResults: groups, table, widths, solids };
}
/* What the card keeps: the result (res) with what it shows (shown), the run's stages,
   convergence and time (run: none for a result computed again), and whether the standard's
   profile was refused here (another λ1). */
const recordOf = (res, shown, run, irfRefused) => ({ params: res.params, esd: res.esd, stats: res.stats, ...(run ? { stages: run.stages } : {}), textures: res.textures, models: res.models,
  atBound: res.atBound, undetermined: res.undetermined, ...(run ? { converged: run.converged, ms: run.ms } : {}), ...shown,
  // what the next start from this result needs (opts.start): what was refined, and
  // held at the one before; the phases detected; the shapes kept and their isotropic fit
  free: res.free, held: res.held || [], detected: res.detected, shapes: res.shapes || {}, isoParams: res.isoParams || null,
  // the settings used, defaults filled in: the page draws the result on a model built
  // with them (its background terms), not with the settings as they are now
  fit: res.fit,
  // the standard's profile as used: none when it did not apply (another λ1)
  irf: res.irf || null, irfRefused });
/* A message: a pattern refined (autoRefine), or (type 'evaluate', v590) a result computed
   again at its parameters (at: xrd-rietveld.js resultAt's), shown with no record of its free
   shape's search (the keep test, the minima, the per-line check: its run's), which it keeps
   for a start from it. */
self.addEventListener('message', e=>{
  const { id, type, x, y, varMul, instr, phases, opts, at } = e.data || {};
  const send = m => self.postMessage({ id, ...m });
  try {
    // The fit's settings (the card's Refinement settings): the background's terms and the
    // lattice bounds are the model's, the rest autoRefine's.
    const fit = fitSettings(opts.fit);
    const model = buildModel({ x, y, varMul, instr, phases, bgDegree: fit.bgDegree, bgInv: fit.bgInv, cellRange: fit.cellRange, shapeLine: fit.shapeLine });
    if (type === 'evaluate'){
      const res = resultAt(model, at, { standard: !!opts.standard, irf: opts.irf || null, fit });
      send({ type: 'result', res: recordOf(res, shownOf(model, res, phases, opts, send, false), null, !!at.irfRefused) });
      return;
    }
    // opts.start, opts.hold: from the last result, groups held there (autoRefine).
    const res = autoRefine(model, { standard: !!opts.standard, irf: opts.irf || null, fit, start: opts.start || null, hold: opts.hold || [],
      onProgress: (frac, stage)=> send({ type: 'progress', frac, stage }) });
    // The shape's angular esds (a profile of χ², xrd-rietveld turnEsds) take seconds.
    if (Object.keys(res.shapes || {}).length) send({ type: 'progress', frac: 1, stage: 'the shape\'s angular esds' });
    send({ type: 'result', res: recordOf(res, shownOf(model, res, phases, opts, send, true), res, !!opts.irf && !res.irf) });
  } catch(err){
    send({ type: 'error', message: String((err && err.message) || err) });
  }
});

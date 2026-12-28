/* =========================================================
   XRPD — the peak analysis's words and markup that need no page (xrd-peaks.js puts them in
   the cards; tests/peaksmodel.test.mjs reads them in Node): the peak table with the
   sample's mean size and its warnings, the standard's Caglioti fit, the size chart's chips
   and the note under it, each from plain values; and (v561, to v560 in xrd-peaks.js) the
   instructions, the card's markup (the samples' and the standard's) and its section of the
   Results, the table with no peak, the legends of the Results' plots; and (v575) a sample's
   CIF: the hkl in the table and the rule they follow (v631: and its cell's shift); (v606) the card's CIFs, its phases'
   list (the Rietveld card's, xrd-rv-html.js phasesBoxHtml and phaseRowsHtml): its box under
   the parameters, its rows' options (cifRows).
   utils.js's esc, X_SVG and NORM_OPTIONS, modcharts.js's icons and snav.js's snavHtml,
   which need a page to load, are handed in (u: xrd-peaks.js U).
========================================================= */
import { sizeOf, belowInstr, cagAt, ASSIGN, shiftParts, shiftWhy, sameCif, linesText, ka2Ref, KA1_COLOR } from './xrd-peaks-model.js';
import { barIdx, phasesBoxHtml } from './xrd-rv-html.js';
import { boxHtml } from './alerts.js';
import { winHtml, WIN_COLOR } from './xrd-win.js';

// "mean ± std" (or just "mean" for n=1, "—" for none)
function fmtMeanStd(mean, std, n){
  if (!isFinite(mean)) return '—';
  if (n >= 2 && isFinite(std)) return `${mean.toFixed(1)} ± ${std.toFixed(1)}`;
  return mean.toFixed(1);
}
// A fitted value and its standard error, to the error's second significant digit
// (four significant digits when it has none).
function fmtPar(v, se){
  if (!isFinite(v)) return '—';
  if (!(isFinite(se) && se > 0)) return (+v.toPrecision(4)).toString();
  const d = Math.min(10, Math.max(0, 1 - Math.floor(Math.log10(se))));
  return `${v.toFixed(d)} ± ${se.toFixed(d)}`;
}
const fmtCell = v => isFinite(v) ? v.toFixed(1) : '—';

const outsideStdHtml = (n, span)=> `<div class="alert warn">⚠ ${n} peak${n > 1 ? 's lie' : ' lies'} beyond the standard's peaks (${span[2].toFixed(2)}–${span[3].toFixed(2)}°) by more than ${n > 1 ? 'their' : 'its'} width: there the instrumental width is extrapolated, not measured.</div>`;
// (v649: k1, a Kα₁ width against the standard's Kα₁ widths; none of them has a size, the only one there is)
const belowInstrHtml = (n, k1 = false)=> `<div class="alert warn">⚠ ${n} peak${n > 1 ? 's are' : ' is'} narrower${k1 ? ' in Kα₁' : ''} than the instrumental width at ${n > 1 ? 'their angles' : 'its angle'}, which is not physically possible: the standard is likely unsuitable. ${n > 1 ? 'They are' : 'It is'} left out of the ${k1 ? 'Kα₁ ' : ''}sizes.</div>`;

/* The peak table of a pattern's kept peaks (pks, at least one): 2θ, rel intensity, classic
   FWHM, size (v649: corrected for the instrument where a standard is in use, P.dbl.m its model,
   and only then: to v648 a second column, the corrected size beside the raw one). fp: the
   pattern's settings (K, λ); picked: the 2θ of the peak picked, or null; st: a sample's sizes
   summarised (sampleSizes), its mean and its warnings under the table. A: a sample's assignment
   (v575: sampleAssign's, its rows the peaks'; none, no CIF): each peak's hkl after its 2θ, the mean
   its species', and the rule the hkl follow under it. (v649) pr: its processing, P: its readings
   (pipesOf's); where a Kα₂ is taken off (pr.ka1Proc), each peak's Kα₁ beside its doublet's: its 2θ, its
   hkl where the Kα₁'s assignment (P.ka1.A) names it otherwise, its FWHM, its size at λ₁ (a
   sample's; st1 its Kα₁ sizes summarised); a peak that is another's Kα₂ said so in their place
   (ka2Ref), one with no Kα₁ top of its own dashes. Under it the lines taken off, or why none is
   (linesText), and the Kα₁'s mean, rule and shift beside the doublet's. A row takes the focus and
   has a menu of its × (v587, xrd-peaks.js wireRows). */
function peakTableHtml(pks, { std, fp, picked, st, A, pr, P, st1 }, { esc, X_SVG }){
  // (only peaks of height 0 left — manual ones on the baseline — each 0 %, as peaks.csv
  // writes them: v568, a dash to v567; up to v484 0/0 printed NaN%)
  const maxH = Math.max(...pks.map(pk=>pk.height)), relOf = h => maxH >= 0 ? (h/(maxH || 1)*100).toFixed(1) + '%' : '—';
  const m = std ? null : P.dbl.m, sizeCol = !std, K1 = pr.ka1Proc ? P.ka1 : null, A1 = K1 && K1.A;
  const row1 = new Map(A1 ? A1.rows.map(r=> [r.pk.src, r]) : []), r1Of = (pk, i)=> A && A1 && pk.k1 && row1.get(pk).label !== A.rows[i].label ? row1.get(pk) : null;
  const hkl1 = pks.some((pk, i)=> r1Of(pk, i)), n1 = K1 ? 2 + (hkl1 ? 1 : 0) + (sizeCol ? 1 : 0) : 0;
  const sizeTitle = m ? ` title="Corrected for the instrument: β² = β_obs² − β_instr², β_instr the standard's Caglioti width"` : '';
  // The table scrolls sideways in its own box when the screen is narrower than it;
  // the summary and warnings under it stay put.
  let html='<div class="peak-scroll"><table><thead><tr><th>#</th><th>2θ (°)</th>'+(A?'<th>hkl</th>':'')+'<th>Relative Intensity</th><th>FWHM (°)</th>'+(sizeCol?`<th${sizeTitle}>Crystallite size (nm)</th>`:'')
    +(K1 ? '<th class="xrd-k1" title="Read on the curve less Kα₂ (Rachinger)">Kα₁ 2θ (°)</th>' + (hkl1 ? `<th class="xrd-k1" title="Where the Kα₁ 2θ names the peak otherwise than its doublet's top">Kα₁ hkl</th>` : '')
      + '<th class="xrd-k1">Kα₁ FWHM (°)</th>' + (sizeCol ? `<th class="xrd-k1"${sizeTitle}>Kα₁ size (nm)</th>` : '') : '')+'<th></th></tr></thead><tbody>';
  pks.forEach((pk,i)=>{
    const fwhm = pk.fwhmClassic;
    const below = !!m && belowInstr(fwhm, pk.detPos, m);
    const sizeCell = !sizeCol ? '' : below ? `<td title="Narrower than the instrumental width at this angle">⚠</td>` : `<td>${fmtCell(sizeOf(fwhm, pk.detPos, fp.K, fp.lambda, m))}</td>`;
    const sel = picked!=null && Math.abs(pk.pos-picked)<1e-9 ? ' selected' : '';
    html+=`<tr class="peak-row${pk.manual?' manual-peak':''}${sel}" data-pos="${esc(pk.pos)}" data-det="${esc(pk.detPos)}" tabindex="-1" aria-haspopup="menu"><td>${i+1}</td><td>${pk.pos.toFixed(3)}</td>${A ? hklCell(A.rows[i], esc) : ''}<td>${relOf(pk.height)}</td><td${std && isFinite(pk.fwhmSig) ? ` title="± ${pk.fwhmSig.toPrecision(2)}° (counting statistics)"` : ''}>${isFinite(fwhm)?fwhm.toFixed(3):'—'}</td>${sizeCell}${K1 ? ka1Cells(pk, r1Of(pk, i), { hkl1, n1, std, K1, pr, A, A1 }, esc) : ''}<td style="text-align:center"><button class="peak-del is-danger idle-dim" data-det="${esc(pk.detPos)}" data-manual="${pk.manual?1:0}" title="Remove peak">${X_SVG(13)}</button></td></tr>`;
  });
  html+='</tbody></table></div>';
  if (!std){
    const sp = A ? ', ' + esc(A.sp) : '', corr = m ? ' (corrected for the instrument)' : '';
    html += K1 ? `<div class="size-summary">Mean crystallite size${sp}${corr}:<br>without Rachinger: <b>${fmtMeanStd(st.dblMean, st.dblStd, st.dblN)} nm</b><br>with Rachinger (Kα₁): <b>${fmtMeanStd(st1.ka1Mean, st1.ka1Std, st1.ka1N)} nm</b></div>`
      : `<div class="size-summary">Mean crystallite size${sp}${corr}: <b>${fmtMeanStd(st.dblMean, st.dblStd, st.dblN)} nm</b></div>`;
    if (A) html += hklRuleHtml(A, fp.lambda, esc) + (A.shift ? shiftHtml(A.shift) : '');
    if (A1) html += hklRuleHtml(A1, K1.fp.lambda, esc, true) + (A1.shift ? shiftHtml(A1.shift, true) : '');
  }
  html += `<p class="txt-meta xrd-lines">${esc(linesText(pr.lines))}.</p>`;
  if (!std){
    if (st.dblBelow) html += belowInstrHtml(st.dblBelow);
    if (K1 && st1.ka1Below) html += belowInstrHtml(st1.ka1Below, true);
    if (st.dblOutside) html += outsideStdHtml(st.dblOutside, st.dblSpan);
  }
  return html;
}
/* A peak's Kα₁ cells (v649; r1: its Kα₁ row of the assignment where it names the peak otherwise,
   hkl1 that column there; n1 the cells): its 2θ, hkl, FWHM (the standard's σ in its title), size;
   a Kα₂ peak, one cell over them saying whose; none of its own, dashes. */
function ka1Cells(pk, r1, { hkl1, n1, std, K1, pr, A, A1 }, esc){
  if (pk.ka2Of !== undefined){
    const R = ka2Ref(pk, pr, A, A1);
    return `<td colspan="${n1}" class="xrd-k1 xrd-ka2" title="The Kα₂ of a peak below it: no Kα₁ of its own, and none of the Kα₁ sizes">Kα₂ of ${R.label ? barIdx(esc(R.label)) : `the peak at ${R.at.toFixed(3)}°`}</td>`;
  }
  const k = pk.k1;
  if (!k) return '<td class="xrd-k1" title="No Kα₁ top of its own on the curve less Kα₂ (a neighbour\'s flank)">—</td>'.repeat(n1);
  const size = std ? '' : `<td class="xrd-k1">${fmtCell(sizeOf(k.fwhm, k.pos, K1.fp.K, K1.fp.lambda, K1.m))}</td>`;
  return `<td class="xrd-k1">${k.pos.toFixed(3)}</td>${hkl1 ? (r1 ? hklCell(r1, esc) : '<td class="xrd-k1"></td>') : ''}<td class="xrd-k1"${std && isFinite(k.sig) ? ` title="± ${k.sig.toPrecision(2)}° (counting statistics)"` : ''}>${isFinite(k.fwhm) ? k.fwhm.toFixed(3) : '—'}</td>${size}`;
}

// A peak's hkl (r: its row of the assignment): its reflections' indices, the bars over a
// negative one, their 2θ in its title (v607: at a tube's Kα mean, from Kα1's to λ's; v631: the
// cell's shift taken, where it puts them, the CIF's after each); none there, unassigned.
const ttText = q => (q.tt1 ? q.tt1.toFixed(3) + '–' : '') + q.tt.toFixed(3);
const hklCell = (r, esc)=> r.label ? `<td title="Calculated 2θ${r.refl[0].tt1 ? ', Kα1 to Kα mean' : ''}${r.refl[0].cif ? ', the cell shifted' : ''}: ${r.refl.map(q=> ttText(q) + (q.cif ? ` (CIF ${ttText(q.cif)})` : '')).join(', ')}°">${barIdx(esc(r.label))}</td>` : '<td class="xrd-unassigned">unassigned</td>';
/* The cell's shift, in grey under the rule (v631; S: xrd-peaks-model.js refinedAssign's shift):
   taken, its parameters with their sds and the peaks it rests on; else why the CIF's cell is kept
   (the model's words, the CSVs' too: shiftParts, shiftWhy). (v649) k1: the Kα₁'s. */
const shiftHtml = (S, k1 = false)=> `<p class="txt-meta xrd-shift">${k1 ? 'Kα₁: the' : 'The'} ${S.why ? `CIF's cell kept: ${shiftWhy(S)}.` : `cell shifted from the CIF's: ${shiftParts(S)}, from ${S.n} peaks named with confidence.`}</p>`;
/* The rule the hkl follow, in grey under the table (v607: at a tube's Kα mean, A.lam1 its Kα1,
   from Kα1's 2θ to λ's), and the peaks it leaves unassigned (to v602 also those named at a
   reflection's Kα2, xrd-peaks-model.js sampleAssign). (v649) k1: the Kα₁'s, its peaks' Kα₁ 2θ at
   λ₁, a line alone. */
function hklRuleHtml(A, lam, esc, k1 = false){
  const n = A.rows.length, un = A.rows.filter(r=> !r.label).length;
  return `<p class="txt-meta xrd-hkl-rule">${k1 ? 'Kα₁ hkl' : 'hkl'}: the reflections of ${esc(A.sp)} ${A.lam1 > 0 ? `between Kα1 ${A.lam1} Å and λ ${lam} Å (the Kα mean)` : `at ${k1 ? 'λ₁' : 'λ'} ${lam} Å`} within ${ASSIGN.frac} FWHM of a peak's ${k1 ? 'Kα₁ ' : ''}2θ, ${ASSIGN.floor}° at least${un ? `; ${un} of ${n} peaks unassigned, left out of its sizes` : ''}.</p>`;
}

/* The standard's Caglioti fit, in the right-hand column, as the Tauc cards give E_g:
   the formula, then one value a line — U, V, W with their standard errors; R² of the
   fit; the RMS of the FWHM residuals, in degrees like the widths in the table; the
   peaks it rests on and their 2θ span. The residual standard error on FWHM² and the
   largest residual are in the tooltips. A curve that drops to zero inside the
   standard's own range is flagged under the box (alert): the width it gives there is not
   physical. m: the standard's model (null: none); nFiles: its files (0: none loaded). */
function cagliotiHtml(m, nFiles){
  let html = `<div class="txt-mini">Caglioti fit</div><div class="pg-stat cag-formula">FWHM² = U·tan²θ + V·tanθ + W</div>`;
  if (!m || !m.pts.length) return { box: html + `<div class="pg-stat cag-note">${nFiles ? 'No peaks' : 'No standard loaded'}: no instrumental correction.</div>`, alert: '' };
  const n = m.pts.length;
  if (!m.fit) return { box: html + `<div class="pg-stat">Peaks: <b>${n}</b>${spanText(m)}</div>` + notFittedHtml(m), alert: '' };
  const f = m.fit;
  html += ['U', 'V', 'W'].map((k, i)=> `<div class="pg-stat">${k}: <b>${fmtPar(f.uvw[i], f.se[i])} °²</b></div>`).join('');
  if (f.dof > 0 && f.weighted) html += `<div class="pg-stat" title="${chiTitle(f)}">χ²<sub>red</sub>: <b>${f.chi2r.toPrecision(2)}</b></div>`;
  html += f.dof > 0
    ? `<div class="pg-stat" title="${r2Title(f)}">R²: <b>${f.r2.toFixed(4)}</b></div>`
    : `<div class="pg-stat cag-note">Exact through its 3 peaks: no degree of freedom left to judge the fit by.</div>`;
  // To two significant digits: a good standard's residuals are tenths of a
  // thousandth of a degree, which three decimals would show as 0.000°.
  if (f.dof > 0) html += `<div class="pg-stat" title="Largest residual: ${f.maxRes.toPrecision(2)}°">FWHM residual (RMS): <b>${f.rms.toPrecision(2)}°</b></div>`;
  html += `<div class="pg-stat">Peaks: <b>${n}</b>${spanText(m)}</div>`;
  return { box: html, alert: dropsHtml(m) };
}
// (its parts, the two fits' too: stdFitsHtml) The peaks' 2θ span; the fit's χ²'s and R²'s titles.
const spanText = m =>{ const n = m.pts.length, lo = m.pts[0].x, hi = m.pts[n-1].x; return n > 1 ? `, 2θ ${lo.toFixed(2)}–${hi.toFixed(2)}°` : `, 2θ ${lo.toFixed(2)}°`; };
const dofText = f => `${f.dof} degree${f.dof === 1 ? '' : 's'} of freedom`;
const chiTitle = f => `χ² = Σ((FWHM − fit)/σ)² over ${dofText(f)}, σ each width's counting uncertainty. About 1: the curve follows the peaks within their counting errors. Well above 1: it does not (Kα₂ partly resolved, asymmetry, a peak that is not the standard's), and U, V, W carry errors scaled by its square root.`;
const r2Title = f => f.weighted ? 'Weighted as the fit is (1/σ² on each width)' : `Unweighted: no counting uncertainty for the widths. Residual standard error on FWHM²: ${f.s.toPrecision(2)} °² (${dofText(f)})`;
/* No fit (fewer than 3 peaks): what it lacks, 3 distinct angles (3 peaks at 2, a manual peak put on a
   detected one, do not make a curve either), and the width taken instead; a warning (the width it
   gives may not be the instrument's, v571; to v570 a grey note). which (v649): the Kα₁ widths'. */
function notFittedHtml(m, which = ''){
  const n = m.pts.length, nx = new Set(m.pts.map(q=> q.x)).size;
  const lack = nx === n ? `it needs 3 peaks or more` : `it needs peaks at 3 angles or more, and these ${n} lie at ${nx}`;
  return boxHtml('warn', `${which ? which + ' n' : 'N'}ot fitted: ${lack}. The instrumental width is ${nx === 1 ? "the peak's FWHM at every angle" : 'interpolated between the peaks, and held at the end ones beyond them'}.`);
}
// A fitted curve that drops to zero inside the standard's own range, flagged (which: as above).
function dropsHtml(m, which = ''){
  const lo = m.pts[0].x, hi = m.pts[m.pts.length-1].x;
  let neg = false;
  for (let k = 0; k <= 100 && !neg; k++) neg = cagAt(m.fit.uvw, ((lo + (hi - lo)*k/100)/2)*Math.PI/180) <= 0;
  return neg ? `<div class="alert warn">⚠ The fitted FWHM²${which ? ' of the ' + which + ' widths' : ''} drops to zero inside the standard's range: there the curve is not physical, and no correction is made.</div>` : '';
}
/* (v649) The standard's fits, in the right-hand column: its doublets' widths' (the samples' doublet
   sizes are corrected by it, cagliotiHtml's alone where no Kα₂ is taken off) and its Kα₁ widths'
   (m.k1, Rachinger's: the samples' Kα₁ sizes'), side by side in one box, a row each value (the
   peaks' 2θ span in their count's title), as compact as the single fit is tall; each one not
   fitted or not physical said under it. */
function stdFitsHtml(m, nFiles){
  if (!(m && m.k1 && m.pts.length)) return cagliotiHtml(m, nFiles);
  const two = [[m, 'Kα₁ + Kα₂', 'doublets\''], [m.k1, 'Kα₁ (Rachinger)', 'Kα₁']], dof = two.some(([q])=> q.fit && q.fit.dof > 0);
  const row = (lab, g, title)=> `<tr><td>${lab}</td>${two.map(([q])=>{ const f = q.fit, v = f ? g(f) : ''; return `<td${v && title ? ` title="${title(f)}"` : ''}>${v ? `<b>${v}</b>` : '—'}</td>`; }).join('')}</tr>`;
  const rows = ['U', 'V', 'W'].map((k, i)=> row(k, f=> fmtPar(f.uvw[i], f.se[i]))).join('')
    + (dof ? row('χ²<sub>red</sub>', f=> f.dof > 0 && f.weighted ? f.chi2r.toPrecision(2) : '', chiTitle) + row('R²', f=> f.dof > 0 ? f.r2.toFixed(4) : '', r2Title)
      + row('RMS (°)', f=> f.dof > 0 ? f.rms.toPrecision(2) : '', f=> `Largest residual: ${f.maxRes.toPrecision(2)}°`) : '')
    + `<tr><td>Peaks</td>${two.map(([q])=> `<td${q.pts.length ? ` title="2θ${spanText(q).slice(4)}"` : ''}><b>${q.pts.length}</b></td>`).join('')}</tr>`;
  // (neither fitted: the single fit's words, the doublets' peaks; one: its own)
  const said = !m.fit && !m.k1.fit ? notFittedHtml(m) : two.map(([q, , w])=> !q.pts.length ? '' : !q.fit ? notFittedHtml(q, w === 'Kα₁' ? 'Kα₁ widths' : 'Doublets')
    : q.fit.dof > 0 ? '' : `<div class="pg-stat cag-note">The ${w} fit exact through its 3 peaks: no degree of freedom left to judge it by.</div>`).join('');
  return { box: `<div class="txt-mini">Caglioti fit</div><div class="pg-stat cag-formula">FWHM² = U·tan²θ + V·tanθ + W (°²)</div>`
    + `<table class="cag-pair"><thead><tr><th></th>${two.map(([, t])=> `<th>${t}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`
    + said, alert: two.map(([q, , w])=> q.fit ? dropsHtml(q, w === 'Kα₁' ? 'Kα₁' : '') : '').join('') };
}

// The size chart's two chips, one at a time (by: the one on); with no sample with a CIF (n:
// those with one, v575; to v574 fewer than two samples) none. ok: a peak is assigned.
const sizeChipsHtml = (n, ok, by)=> n < 1 ? '' : [['sample', 'by sample'], ['peak', 'by peak']].map(([k, t])=>
  `<button type="button" class="mode-chip plot-chip${by === k ? ' is-on' : ''}" data-size-by="${k}"`
  + `${k === 'peak' && !ok ? ' disabled title="No peak is assigned to a reflection of its sample\'s CIF"' : ` title="Crystallite size ${t}"`}>${t}</button>`).join('');
// What the chart leaves out: the samples with no CIF (labels: theirs; v575: to v574 the
// reflections not in every sample, by peak).
const sizeNoteHtml = (labels, { esc })=> labels.length ? `Not charted, no CIF: ${labels.map(esc).join(', ')}.` : '';
/* The card's CIFs in its phases' list (v606; to v605 a selector, none, the tab's CIFs and Add
   CIF…): one chosen for the sample on show (q: its CIF) by its round button, or None, a row of
   its own at the top (v617: to v616 the CIF chosen clicked again); with no sample (n), none to
   choose. */
const CIF_PICK = "The sample's CIF: its species, whose reflections name its peaks and by which the Results chart its sizes; None, no species";
const cifRows = (q, n)=> ({ radio: true, on: r => sameCif(r, q), label: r => `This sample's CIF: ${r.prep.name}`, off: !n,
  none: { on: !q, label: "This sample's CIF: None", title: 'None: the sample has no species; its peaks are listed, not named, and the Results do not chart it' },
  titles: { pick: CIF_PICK, del: 'Remove the CIF: the samples that have it are left with None' } });

/* ---- The instructions: over the cards (PEAKS_INFO) and in the standard's window (STD_INFO);
   xrd-peaks.js gives them to xrd.js as before ---- */
const PEAKS_INFO = `Per-sample view. Raw pattern (grey), smoothing (blue), SNIP baseline (orange), the pattern less its Kα₂ (dashed violet, where one is taken off) and detected peaks (green). The <b>smoothing</b> takes at each point the mean of the line through the points over a window w points wide centred on it, a box convolution, cut short at the ends of the pattern; 0 is none. The <b>SNIP</b> (Statistics-sensitive Non-linear Iterative Peak-clipping) baseline iteratively clips each point downward toward the average of the curve on either side at decreasing distances, from half its width W (in points) down to one point, so the peaks are cut away and the slowly varying background is left; it is always taken off. Both are numbers of points of the pattern, each taken at its own step (a pattern measured at twice the step is smoothed and clipped over twice the 2θ); each field shows beside its value the °2θ it spans at the step of the pattern on show. Peaks are searched on the smoothed pattern with the baseline taken off: a peak must reach the minimum height and stand out by the minimum prominence (both in % of the highest), and two peaks closer than the minimum distance keep the taller. The FWHM is read where the profile crosses half its height, interpolated between points; the crystallite size is Scherrer's, D = Kλ / (β·cosθ). With an instrumental standard (<b>Instrumental standard…</b>), the instrument's width at each angle is taken off in quadrature, β² = β<sub>obs</sub>² − β<sub>instr</sub>²: with a standard every size given is corrected so, without one none is (a peak narrower than the instrument has no size, said under the table). <b>Kα₂ taken off (Rachinger)</b>: where the pattern's lines are known with a Kα₂ (an XRDML file's header, a text file's or its Import Options'; else, where λ is a tube's Kα₁ or Kα mean, that tube's Kα₁ and Kα₂ at a ratio of 0.5, said), the Kα₂ is taken off the smoothed pattern less its baseline with no line shape assumed: from the low angles up, I₁(2θ) = I(2θ) − R·I₁(2θ − δ), δ = 2[arcsin((λ₂/λ₁)·sinθ) − θ] the doublet's split there, I₁ between points interpolated. The peaks are still searched on the doublet's curve, and each keeps every reading of it; beside them, its Kα₁'s: its 2θ the highest point of I₁ between its top less δ and its top (within its own stretch of the pattern), its FWHM read on I₁ as the doublet's is, its size D = Kλ₁/(β₁·cosθ₁). Its hkl and the cell's shift are worked out again on those Kα₁ 2θ, each a line alone at λ₁ (the span from Kα1 to the Kα mean, the quarter of the split and the doublet's reach are the doublet's alone), the table giving the Kα₁ hkl where they differ. A detected peak that is another's resolved Kα₂ (at the 2θ that peak's Kα₁ puts its Kα₂, with nothing of its own left on the curve less Kα₂) is marked "Kα₂ of" that peak, never removed: it has no Kα₁ values, is in the doublet's sizes as any peak, and not in the Kα₁'s. With a standard, its Kα₂ is taken off too, and the Kα₁ sizes are corrected by the Caglioti fitted to its Kα₁ widths, the doublet's by its doublets'. Where no Kα₂ is known (Kα₁ alone, a monochromator passing Kα₁ alone, no wavelengths and λ no tube's), a line under the table says why, and there is one reading, the doublet's. <b>Settings…</b>, beside <b>Instrumental standard…</b>, opens the settings used less often, each with its <b>all / one</b> as in the card (a value under one is the sample on show's, which the window names): the window, the shape factor K of the sizes and the wavelength λ. <b>Window</b>, a list: <i>Whole</i> searches the whole pattern, its two fields under the list showing the pattern's range, disabled; <i>Partial</i> only the part between two 2θ, set by dragging its two lines on the plot or typed in those fields, held within the pattern and at least 1° apart (first at 10 % and 90 % of its range; back to Whole, its ends are kept for the next Partial). The pattern is shaded outside it, where its lines are, only while it is Partial. The smoothing and the baseline are still made on the whole pattern, and each peak's width read there, so that the window's ends cut no peak short; the minimum height and prominence are in % of the highest within it. The table, the sizes, the Results and peaks.csv take the window's peaks alone. A peak is added by hand within it (outside, a click adds none); one added before, now outside, is left out while it is, and comes back as the window takes it in again. <b>+ Add peak</b> places a peak by hand on the plot; the × in a row removes one. Use the <b>all / one</b> toggles to share a value across samples or set it per sample. <b>Phases</b>, under the parameters, is the card's list of CIFs, as the Rietveld card's is, each its formula and space group: CIFs dropped anywhere on it, several at once, or selected by its drop zone while it is empty, then by <b>+ CIF</b> at its foot, which first offers in a menu the CIFs of the tab's other cards that this list has not. Into an empty list, the first CIF added (alone or the first of several) is given to every sample, the others to none; one added to a list that already holds some is given to none. Each sample has one choice, its round button the sample on show's: a CIF, its species, or <b>None</b> at the top of the list, no species (a sample with no CIF has None); a click on a row presses its round button. The download button left of a CIF's × saves it as read (in UTF-8); the × removes it, and the samples that had it are left with None. A sample's peaks are named by the reflections of its CIF's cell and symmetry at λ: those within 1.5 times a peak's FWHM of its 2θ (0.1° at least), all of them where several fall there, unassigned where none does. Where λ is a tube's Kα mean (Cu Kα), each reflection takes the peaks from its 2θ at Kα1 to its 2θ at λ, within that tolerance at either end, as a resolved Kα1 peak sits at the first and an unresolved doublet's top between the two. Every peak of the table is named so, a resolved Kα2 peak too (marked as one in the Kα₁ columns): its × takes it out of the table and the sizes. <b>The cell's shift</b>: a sample's cell may differ from its CIF's (a solid solution, strain) and its zero be off, which moves every peak, at high angle beyond its tolerance. So the card first names the peaks it can with confidence (one reflection within the tolerance and every other beyond twice it; not placed by hand, nor at the scan's ends), fits to their 2θ a cell factor Δd/d and a zero (both from 5 such peaks, the cell alone from 3, each kept only beyond 3 times its sd), and names every peak again where the shifted cell puts the reflections, until those peaks no longer change. The line under the table gives the shift taken, with its sd and the peaks it rests on, or why the CIF's cell is kept: too few such peaks, no shift beyond 3 sd, a shift no larger than a Kα doublet under the peaks could make (λ a tube's Kα1 or Kα mean), or one beyond 2 % in the cell or 0.5° in the zero. An hkl's title then gives each reflection's 2θ shifted, the CIF's beside it. The CSVs give it too: crystallite_size.csv each sample's shift with its sds, the peaks it rests on and whether it was applied (or why not), peaks.csv each peak's reflections' 2θ, shifted, and the CIF's. A sample displacement (a shift as cosθ) is read as a zero and a little of the cell. Where λ is a tube's Kα1 or Kα mean, the Kα2 under the peaks is taken in: a peak's top is expected a quarter of the doublet's split above its Kα1 line, and a shift no larger than that quarter is not taken (a monochromator's Kα1 alone reads within it); any other λ is taken as one line. Under the pattern, a sample with a CIF has a row of ticks at its reflections, where they name its peaks (their 2θ at λ, the cell's shift taken), drawn as the Rietveld card draws its phases' before a refinement, over the peaks' lines; the phase named in the legend; with None, none. Each species has one colour across the card, the card's own (not the Rietveld card's), by its place in the list: its key in the list, its ticks and its series in the size chart. The Results chart the sizes of the samples with a CIF, each species a series, by sample (its assigned peaks) or by peak (each reflection, over its samples, named by its hkl, its species by the boxes' colour); where a Kα₂ is taken off, two boxes each, without and with Rachinger (Kα₁, lighter); a box of one size is drawn as a short box at it. The CSVs give both readings: peaks.csv each peak's Kα₁ 2θ, hkl, FWHM, size and note (Kα₂ of…), crystallite_size.csv each sample's Kα₁ sizes and cell shift beside the doublet's, the lines taken off (or why none) and whether the sizes are corrected for the instrument, crystallite_size_by_peak.csv the Kα₁ sizes of each reflection, diffractograms.csv the curve less Kα₂. A sample with no CIF is listed but not charted.`;
const STD_INFO = `A measured standard (large, strain-free crystallites: LaB₆, Si…) characterises the instrumental broadening β<sub>instr</sub>(2θ). It is analysed here on its own, always normalised to its highest peak (= 1), laid out as a card is, with parameters of its own: the card's smoothing and SNIP widths (points of its pattern) and peak search, with no <b>all / one</b> (one file); under them, where a card has its CIFs, its peaks' FWHM fitted with the Caglioti function, FWHM² = U·tan²θ + V·tanθ + W, which gives the instrument's width at any angle: the samples' sizes take it off in quadrature. Where its file's lines are known with a Kα₂ (its header, or a text file's Import Options), the Kα₂ is taken off it as on a card (Rachinger: the curve less Kα₂ drawn dashed, each peak's Kα₁ 2θ and FWHM beside its own, a resolved Kα₂ peak marked), and its Kα₁ widths fitted apart, under the first fit: the samples' Kα₁ sizes are corrected by that one, their doublet sizes by the doublets'. Where none is known, its widths serve both. <b>+ Add peak</b> places a peak by hand, as on a card. <b>Settings…</b> under it opens, as a card's, its <b>Window</b>: Whole or Partial in its list, the two fields under it typed while it is Partial; Partial fits the standard's peaks within it alone, its lines dragged on the plot. No shape factor K, wavelength or CIF: it sizes nothing, its widths are the instrument's. One file at a time: a file dropped replaces the one there.`;

/* ---- The card's markup (to v560 in xrd-peaks.js), and its section of the Results ----
   utils.js's NORM_OPTIONS, modcharts.js's PLOT_DL_ICON and CSV_ICON and snav.js's snavHtml,
   which need a page to load, are handed in with the rest (u: xrd-peaks.js U). */
// (the window's lines while it is Partial, v600; v629, a sample's phase's ticks while it has a
// CIF, its entry written by xrd-peaks.js drawAnalysisInto as the Rietveld card writes its own;
// v649, the Kα₁ curve while a Kα₂ is taken off, dashed)
const LEGEND = `<div class="legend">
              <span><i style="background:#6a7585"></i>raw</span>
              <span><i style="background:#3aa0ff"></i>smoothed</span>
              <span><i style="background:#ff9933"></i>baseline</span>
              <span class="lg-ka1" hidden><i class="mk-dash" style="color:${KA1_COLOR}"></i>Kα₁ (Rachinger)</span>
              <span><i style="background:#5fcf6a"></i>peaks</span>
              <span class="lg-ticks" hidden></span>
              <span class="lg-win" hidden><i style="background:${WIN_COLOR}"></i>window</span>
            </div>`;
const CHIP_TITLE = "Switch all / one: to one, every sample starts from the common value; back to all, the common value is the shown sample's";
const chip = (p, k, mode)=> `<button type="button" class="mode-chip" id="${p}Mode${k}" title="${CHIP_TITLE}">${mode}</button>`;
/* A width's field (the smoothing's, the SNIP's): its value in points of the pattern (v608, the
   user's request: v511–v607 in °2θ) and, in the same box after it, muted, what it spans in °2θ
   of the pattern on show (syncHints). The box is a label: a click on the degrees is one in the
   field. */
const W_TITLE = { Smooth: "The smoothing box's width, in points of the pattern (0: none); beside it, the °2θ it spans at the step of the pattern on show",
  BlWin: "The SNIP baseline's width, in points of the pattern: each point is compared with the curve up to half as many points on either side; beside it, the °2θ it spans at the step of the pattern on show" };
const wField = (p, id, v)=> `<label class="pg-field wfield" title="${W_TITLE[id]}"><input type="text" inputmode="decimal" id="${p}${id}" value="${v}" autocomplete="off" aria-describedby="${p}${id}Deg"><span class="wf-pts" id="${p}${id}Deg"></span></label>`;
/* The card's markup, the samples' card's and the standard's (std) alike (v609, the user's request:
   to v608 the standard's a frame of its own, .pside, its column ending level with the plot's
   bottom, its window among its parameters): the plot under its line (the samples' selector; the
   standard's empty, its one file named in its window's head), the legend under it; beside it
   the parameters (the samples' each with its all / one chip; the standard none, one pattern),
   under them the samples' CIFs and what the last read said, or the standard's Caglioti fit and
   its alert, then the buttons; the detected peaks' box under both. What only the samples have:
   the normalisation, the chips, the CIFs, Instrumental standard…. */
function cardHtml(p, std, u){
  const { snavHtml, PLOT_DL_ICON, CSV_ICON } = u;
  const dl = std ? 'data-csv-names="standard.csv" data-dl-name="XRPD_standard.svg"'
    : 'data-csv-base="diffractograms.csv,peaks.csv" data-csv-names="diffractograms.csv,peaks.csv" data-dl-base="XRPD_sample.svg" data-dl-name="XRPD_sample.svg"';
  return `
        <div class="row" style="align-items:flex-start">
          <div class="col mw520" style="flex:2">
            <div class="plot-nav-row">
              <div class="plot-nav-left">${std ? '' : `
                ${snavHtml({ prev: p + 'Prev', idx: p + 'Idx', next: p + 'Next', name: p + 'CurrentLabel', prevCls: 'an-prev', nextCls: 'an-next' })}
              `}</div>
            </div>
            <div class="plot-wrap">
              <svg class="plot" id="${p}Svg"></svg>
              <button class="btn plot-dl-btn" data-dl-svg="${p}Svg" data-csv-mod="xrd" ${dl}>${PLOT_DL_ICON}</button>
            </div>
            ${LEGEND}
          </div>`
    + paramsHtml(p, std, u) + `
        </div>`
    + peakBoxHtml(p, std ? 'data-csv-names="standard.csv"' : 'data-csv-base="peaks.csv" data-csv-names="peaks.csv"', CSV_ICON);
}
// The parameters' column: a row each, as the card's (a title, its chip but on the standard's, its
// field); under them the CIFs (v606: to v605 a row of the grid, its selector) or the Caglioti fit;
// the buttons: + Add peak the width of the column, Settings… and Instrumental standard… under it
// side by side (v608), the standard's Settings… alone (v609).
function paramsHtml(p, std, { NORM_OPTIONS }){
  const ch = (k, mode)=> std ? '' : ' ' + chip(p, k, mode), row = (title, k, mode)=> `<div class="txt-label pg-title">${title}${ch(k, mode)}</div>`;
  return `
          <div class="col mw280 xrd-side" style="align-self:flex-start">
            <div class="txt-mini param-head aligned cap-title"><span>Parameters</span></div>
            <div class="param-grid">${std ? '' : `
              <label class="txt-label" for="${p}Norm">Normalization</label>
              <select id="${p}Norm" class="pg-field">${NORM_OPTIONS}</select>`}
              ${row('Smoothing width (pts)', 'N', 'all')}
              ${wField(p, 'Smooth', std ? 0 : 20)}
              ${row('Baseline SNIP width (pts)', 'Bl', 'all')}
              ${wField(p, 'BlWin', 400)}
              ${row('Peak min. height (%)', 'H', 'one')}
              <input type="text" inputmode="decimal" class="pg-field" id="${p}PkHeight" value="5">
              ${row('Peak min. prominence (%)', 'P', 'one')}
              <input type="text" inputmode="decimal" class="pg-field" id="${p}PkProm" value="3">
              ${row('Peak min. distance (&#176;2&#952;)', 'D', 'one')}
              <input type="text" inputmode="decimal" class="pg-field" id="${p}PkDist" value="0.3">
            </div>
            ${std ? `<div class="xrd-cag"><div class="pg-result" id="${p}Cag"></div></div>
            <div id="${p}CagAlert" class="cag-alert"></div>` : `${phasesBoxHtml(p, true)}
            <div id="${p}CifNote" class="xrd-cif-note"></div>`}
            <div class="xrd-pk-btns">
              <button class="btn plot-action-btn xrd-pk-add" id="${p}AddPeak" title="Add a peak by clicking on the plot">+ Add peak</button>
              <button class="btn plot-action-btn" id="${p}Settings" aria-haspopup="dialog" title="The settings used less often: the window the peaks are searched in${std ? '' : ', the shape factor K and the wavelength λ'}">Settings…</button>${std ? '' : `
              <button class="btn plot-action-btn" id="${p}Std" aria-haspopup="dialog" title="The instrumental standard: its file, its peaks and the Caglioti fit that corrects the sizes for the instrument's width">Instrumental standard…</button>`}
            </div>
          </div>`;
}
/* The settings window (Settings…, v608, xrd-setmodal.js, as the Rietveld card's): the settings
   used less often, each with its all / one chip as in the card (to v607 there): the window, the
   shape factor K, the wavelength λ; above them the sample a value under one is (the sample on
   show, its name and place: syncSetWho). The standard's (v609): its window alone, no chip (it
   sizes nothing: no K, no λ; one pattern). */
function setModalHtml(p, std){
  return `<div class="modal-box rvs-box xrd-set-box" role="dialog" aria-modal="true" aria-labelledby="${p}SetTitle" tabindex="-1">
      <h3 class="txt-head" id="${p}SetTitle" style="margin:0 0 4px">Settings${std ? ': instrumental standard' : ''}</h3>${std ? '' : `
      <p class="txt-meta xrd-set-who" id="${p}SetWho" style="margin:0 0 6px"></p>`}
      <div class="rvs-sec"><div class="param-grid">${winHtml(p, std ? '' : chip(p, 'W', 'all'))}${std ? '' : `
              <div class="txt-label pg-title">Shape factor K ${chip(p, 'K', 'all')}</div>
              <input type="text" inputmode="decimal" class="pg-field" id="${p}K" value="0.9">
              <div class="txt-label pg-title">Wavelength &#955; (&#8491;) ${chip(p, 'L', 'all')}</div>
              <div class="pg-field lambda-field">
                <select id="${p}LambdaSel" class="lambda-sel" title="X-ray source / wavelength">
                  <option value="1.540598">Cu Kα1</option>
                  <option value="1.541838">Cu Kα</option>
                  <option value="1.544426">Cu Kα2</option>
                  <option value="0.709317">Mo Kα1</option>
                  <option value="1.789010">Co Kα1</option>
                  <option value="2.289760">Cr Kα1</option>
                  <option value="custom">Custom</option>
                </select>
                <input type="text" inputmode="decimal" class="lambda-val" id="${p}Lambda" value="1.540598" readonly title="Wavelength (Å)">
              </div>`}
      </div></div>
      <button class="btn primary" type="button" data-done style="width:100%;margin-top:16px">Done</button>
    </div>`;
}
// The detected peaks' box under the plot: its reset, its CSV (csv: the button's names), the table.
function peakBoxHtml(p, csv, CSV_ICON){
  return `
        <div class="peak-box" id="${p}PeakBox">
          <div class="peak-box-head">
            <span class="txt-mini">Detected peaks</span>
            <button class="btn nav-arrow peak-reset-btn" id="${p}PkReset" style="display:none" title="Reset peaks">&#8634;</button>
            <button class="btn table-csv-btn" data-csv-mod="xrd" ${csv} title="Download CSV">${CSV_ICON}</button>
          </div>
          <div class="xrd-peak-wrap" id="${p}PeakTableWrap"></div>
        </div>`;
}
// A card's section of the Results: the patterns stacked, and the crystallite sizes.
function resHtml(p, { PLOT_DL_ICON }){
  return `
        <h4 class="res-an-title"></h4>
        <div class="row res-row" style="gap:16px">
          <div class="col mw320" style="flex:1">
            <p class="txt-caption">Analysis</p>
            <div class="plot-wrap">
              <svg class="plot" id="${p}ResSvg"></svg>
              <button class="btn plot-dl-btn" data-dl-svg="${p}ResSvg" data-csv-mod="xrd" data-csv-base="diffractograms.csv" data-csv-names="diffractograms.csv" data-dl-base="XRPD_results_analysis.svg" data-dl-name="XRPD_results_analysis.svg" data-dl-legend="${p}ResLegend">${PLOT_DL_ICON}</button>
            </div>
            <div id="${p}ResLegend" class="legend"></div>
          </div>
          <!-- The crystallite size beside the intensities it is read from. -->
          <div class="col mw320" style="flex:1">
            <p class="txt-caption">Crystallite size</p>
            <div class="plot-wrap">
              <svg class="plot" id="${p}SizeBarSvg"></svg>
              <span class="plot-chips" id="${p}SizeBy"></span>
              <button class="btn plot-dl-btn" data-dl-svg="${p}SizeBarSvg" data-csv-mod="xrd" data-csv-names="crystallite_size.csv,crystallite_size_by_peak.csv" data-dl-name="XRPD_crystallite_size.svg" data-dl-legend="${p}SizeBarLegend">${PLOT_DL_ICON}</button>
            </div>
            <div id="${p}SizeBarLegend" class="legend"></div>
            <div id="${p}SizeByNote" class="txt-meta"></div>
          </div>
        </div>`;
}
// The table's box with no peak to list (in the grey of the notes, v571: to v570 a style of its own).
const NO_PEAKS = '<p class="txt-meta xrd-no-peaks">No peaks found with current parameters.</p>';
// The Results' stacked patterns' legend: those drawn (shown, their indices in fs), each in its colour.
const stackLegendHtml = (fs, shown, { esc })=> shown.map(k=> `<span><i style="background:${esc(fs[k].color)}"></i>${esc(fs[k].label)}</span>`).join('');
// The size chart's legend: its series (xrd-peaks-model.js sizeSeries), each its boxes' colour,
// named after its species (v575: a CIF's name, escaped).
const sizeLegendHtml = (SER, { esc })=> SER.map(m=> `<span><i class="mk-box" style="background:${m.color}"></i>${esc(m.name)}</span>`).join('');

export { fmtMeanStd, fmtPar, fmtCell, outsideStdHtml, belowInstrHtml, peakTableHtml, shiftHtml, cagliotiHtml, stdFitsHtml, sizeChipsHtml, sizeNoteHtml,
  cifRows, PEAKS_INFO, STD_INFO, cardHtml, setModalHtml, resHtml, NO_PEAKS, stackLegendHtml, sizeLegendHtml };

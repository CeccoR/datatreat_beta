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
import { scherrerD, sizeCorr, belowInstr, cagAt, ASSIGN, SHIFT, sameCif } from './xrd-peaks-model.js';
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
const belowInstrHtml = n => `<div class="alert warn">⚠ ${n} peak${n > 1 ? 's are' : ' is'} narrower than the instrumental width at ${n > 1 ? 'their angles' : 'its angle'}, which is not physically possible: the standard is likely unsuitable. ${n > 1 ? 'They are' : 'It is'} left out of the corrected size.</div>`;

/* The peak table of a pattern's kept peaks (pks, at least one): 2θ, rel intensity, classic
   FWHM, size. With a standard in use (m, its model), the samples show the size both
   without and with the correction. fp: the pattern's settings (K, λ); picked: the 2θ of
   the peak picked, or null; st: a sample's sizes summarised (sampleSizes), its mean and
   its warnings under the table. A: a sample's assignment (v575: sampleAssign's, its rows
   the peaks'; none, no CIF): each peak's hkl after its 2θ, the mean its species', and the
   rule the hkl follow under it. A row takes the focus and has a menu of its × (v587,
   xrd-peaks.js wireRows). */
function peakTableHtml(pks, { std, m, fp, picked, st, A }, { esc, X_SVG }){
  // (only peaks of height 0 left — manual ones on the baseline — each 0 %, as peaks.csv
  // writes them: v568, a dash to v567; up to v484 0/0 printed NaN%)
  const maxH = Math.max(...pks.map(pk=>pk.height)), relOf = h => maxH >= 0 ? (h/(maxH || 1)*100).toFixed(1) + '%' : '—';
  const showCorr = !!m && !std;
  const sizeCol = !std;
  // The table scrolls sideways in its own box when the screen is narrower than it;
  // the summary and warnings under it stay put.
  let html='<div class="peak-scroll"><table><thead><tr><th>#</th><th>2θ (°)</th>'+(A?'<th>hkl</th>':'')+'<th>Relative Intensity</th><th>FWHM (°)</th>'+(sizeCol?'<th>Crystallite size (nm)</th>':'')+(showCorr?'<th>Crystallite size corr. (nm)</th>':'')+'<th></th></tr></thead><tbody>';
  pks.forEach((pk,i)=>{
    const fwhm = pk.fwhmClassic;
    const sizeRawCell = sizeCol ? `<td>${fmtCell(scherrerD(fwhm, pk.detPos, fp.K, fp.lambda))}</td>` : '';
    const below = showCorr && belowInstr(fwhm, pk.detPos, m);
    const corrCell = showCorr ? (below ? `<td title="Narrower than the instrumental width at this angle">⚠</td>` : `<td>${fmtCell(sizeCorr(fwhm, pk.detPos, fp.K, fp.lambda, m))}</td>`) : '';
    const sel = picked!=null && Math.abs(pk.pos-picked)<1e-9 ? ' selected' : '';
    html+=`<tr class="peak-row${pk.manual?' manual-peak':''}${sel}" data-pos="${esc(pk.pos)}" data-det="${esc(pk.detPos)}" tabindex="-1" aria-haspopup="menu"><td>${i+1}</td><td>${pk.pos.toFixed(3)}</td>${A ? hklCell(A.rows[i], esc) : ''}<td>${relOf(pk.height)}</td><td${std && isFinite(pk.fwhmSig) ? ` title="± ${pk.fwhmSig.toPrecision(2)}° (counting statistics)"` : ''}>${isFinite(fwhm)?fwhm.toFixed(3):'—'}</td>${sizeRawCell}${corrCell}<td style="text-align:center"><button class="peak-del is-danger idle-dim" data-det="${esc(pk.detPos)}" data-manual="${pk.manual?1:0}" title="Remove peak">${X_SVG(13)}</button></td></tr>`;
  });
  html+='</tbody></table></div>';
  if (!std){
    html += `<div class="size-summary">Mean crystallite size${A ? ', ' + esc(A.sp) : ''}: <b>${fmtMeanStd(st.rawMean, st.rawStd, st.rawN)} nm</b>`;
    if (st.showCorr) html += `<br>Instr.-corrected: <b>${fmtMeanStd(st.corrMean, st.corrStd, st.corrN)} nm</b>`;
    html += '</div>';
    if (A) html += hklRuleHtml(A, fp.lambda, esc) + (A.shift ? shiftHtml(A.shift) : '');
    if (st.below) html += belowInstrHtml(st.below);
    if (st.outside) html += outsideStdHtml(st.outside, st.span);
  }
  return html;
}

// A peak's hkl (r: its row of the assignment): its reflections' indices, the bars over a
// negative one, their 2θ in its title (v607: at a tube's Kα mean, from Kα1's to λ's; v631: the
// cell's shift taken, where it puts them, the CIF's after each); none there, unassigned.
const ttText = q => (q.tt1 ? q.tt1.toFixed(3) + '–' : '') + q.tt.toFixed(3);
const hklCell = (r, esc)=> r.label ? `<td title="Calculated 2θ${r.refl[0].tt1 ? ', Kα1 to Kα mean' : ''}${r.refl[0].cif ? ', the cell shifted' : ''}: ${r.refl.map(q=> ttText(q) + (q.cif ? ` (CIF ${ttText(q.cif)})` : '')).join(', ')}°">${barIdx(esc(r.label))}</td>` : '<td class="xrd-unassigned">unassigned</td>';
/* The cell's shift, in grey under the rule (v631; S: xrd-peaks-model.js refinedAssign's shift):
   taken, its parameters with their sds and the peaks it rests on; else why the CIF's cell is kept
   (too few peaks named with confidence, none significant, within the Kα doublet's reach, beyond
   its bound), the shift found where there is one. */
const pct = v => (v < 0 ? '−' : '+') + Math.abs(v*100).toFixed(3) + ' %', deg = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(3) + '°';
const shiftParts = S => [...(S.par.includes('c') ? [`cell ${pct(S.c)} (± ${(S.sd.c*100).toFixed(3)})`] : []), ...(S.par.includes('z') ? [`zero ${deg(S.z)} (± ${S.sd.z.toFixed(3)})`] : [])].join(', ');
const SHIFT_WHY = {
  few: S => `${S.n} peak${S.n === 1 ? '' : 's'} named with confidence, ${SHIFT.min1} needed`,
  none: S => `no shift beyond ${SHIFT.sig} sd from its ${S.n} peaks named with confidence`,
  doublet: S => `the shift found (${shiftParts(S)}) moves no peak beyond what a Kα doublet under it can`,
  large: S => `the shift found (${shiftParts(S)}) is beyond ${SHIFT.cell*100} % in the cell or ${SHIFT.zero}° in the zero`,
};
const shiftHtml = S => `<p class="txt-meta xrd-shift">${S.why ? `The CIF's cell kept: ${SHIFT_WHY[S.why](S)}.` : `The cell shifted from the CIF's: ${shiftParts(S)}, from ${S.n} peaks named with confidence.`}</p>`;
/* The rule the hkl follow, in grey under the table (v607: at a tube's Kα mean, A.lam1 its Kα1,
   from Kα1's 2θ to λ's), and the peaks it leaves unassigned (to v602 also those named at a
   reflection's Kα2, xrd-peaks-model.js sampleAssign). */
function hklRuleHtml(A, lam, esc){
  const n = A.rows.length, un = A.rows.filter(r=> !r.label).length;
  return `<p class="txt-meta xrd-hkl-rule">hkl: the reflections of ${esc(A.sp)} ${A.lam1 > 0 ? `between Kα1 ${A.lam1} Å and λ ${lam} Å (the Kα mean)` : `at λ ${lam} Å`} within ${ASSIGN.frac} FWHM of a peak's 2θ, ${ASSIGN.floor}° at least${un ? `; ${un} of ${n} peaks unassigned, left out of its sizes` : ''}.</p>`;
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
  const n = m.pts.length, lo = m.pts[0].x, hi = m.pts[n-1].x;
  const span = n > 1 ? `, 2θ ${lo.toFixed(2)}–${hi.toFixed(2)}°` : `, 2θ ${lo.toFixed(2)}°`;
  if (!m.fit){
    // What the fit lacks is 3 distinct angles: 3 peaks at 2 (a manual peak put on a
    // detected one) do not make a curve either.
    const nx = new Set(m.pts.map(q=> q.x)).size;
    const lack = nx === n ? `it needs 3 peaks or more` : `it needs peaks at 3 angles or more, and these ${n} lie at ${nx}`;
    // (a warning: the width it gives may not be the instrument's, v571; to v570 a grey note)
    return { box: html + `<div class="pg-stat">Peaks: <b>${n}</b>${span}</div>`
      + boxHtml('warn', `Not fitted: ${lack}. The instrumental width is ${nx === 1
        ? "the peak's FWHM at every angle" : 'interpolated between the peaks, and held at the end ones beyond them'}.`), alert: '' };
  }
  const f = m.fit;
  html += ['U', 'V', 'W'].map((k, i)=> `<div class="pg-stat">${k}: <b>${fmtPar(f.uvw[i], f.se[i])} °²</b></div>`).join('');
  const dofTxt = `${f.dof} degree${f.dof === 1 ? '' : 's'} of freedom`;
  if (f.dof > 0 && f.weighted) html += `<div class="pg-stat" title="χ² = Σ((FWHM − fit)/σ)² over ${dofTxt}, σ each width's counting uncertainty. About 1: the curve follows the peaks within their counting errors. Well above 1: it does not (Kα₂ partly resolved, asymmetry, a peak that is not the standard's), and U, V, W carry errors scaled by its square root.">χ²<sub>red</sub>: <b>${f.chi2r.toPrecision(2)}</b></div>`;
  html += f.dof > 0
    ? `<div class="pg-stat" title="${f.weighted ? 'Weighted as the fit is (1/σ² on each width)' : `Unweighted: no counting uncertainty for the widths. Residual standard error on FWHM²: ${f.s.toPrecision(2)} °² (${dofTxt})`}">R²: <b>${f.r2.toFixed(4)}</b></div>`
    : `<div class="pg-stat cag-note">Exact through its 3 peaks: no degree of freedom left to judge the fit by.</div>`;
  // To two significant digits: a good standard's residuals are tenths of a
  // thousandth of a degree, which three decimals would show as 0.000°.
  if (f.dof > 0) html += `<div class="pg-stat" title="Largest residual: ${f.maxRes.toPrecision(2)}°">FWHM residual (RMS): <b>${f.rms.toPrecision(2)}°</b></div>`;
  html += `<div class="pg-stat">Peaks: <b>${n}</b>${span}</div>`;
  let neg = false;
  for (let k = 0; k <= 100 && !neg; k++) neg = cagAt(f.uvw, ((lo + (hi - lo)*k/100)/2)*Math.PI/180) <= 0;
  return { box: html, alert: neg ? `<div class="alert warn">⚠ The fitted FWHM² drops to zero inside the standard's range: there the curve is not physical, and no correction is made.</div>` : '' };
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
const PEAKS_INFO = `Per-sample view. Raw pattern (grey), smoothing (blue), SNIP baseline (orange) and detected peaks (green). The <b>smoothing</b> takes at each point the mean of the line through the points over a window w points wide centred on it, a box convolution, cut short at the ends of the pattern; 0 is none. The <b>SNIP</b> (Statistics-sensitive Non-linear Iterative Peak-clipping) baseline iteratively clips each point downward toward the average of the curve on either side at decreasing distances, from half its width W (in points) down to one point, so the peaks are cut away and the slowly varying background is left; its box unticked, there is none, and the pattern is read from zero as it is. Both are numbers of points of the pattern, each taken at its own step (a pattern measured at twice the step is smoothed and clipped over twice the 2θ); each field shows beside its value the °2θ it spans at the step of the pattern on show. Peaks are searched on the smoothed pattern with the baseline taken off: a peak must reach the minimum height and stand out by the minimum prominence (both in % of the highest), and two peaks closer than the minimum distance keep the taller. The FWHM is read where the profile crosses half its height, interpolated between points; the crystallite size is Scherrer's, D = Kλ / (β·cosθ). With an instrumental standard (<b>Instrumental standard…</b>), the instrument's width at each angle is taken off in quadrature, β² = β<sub>obs</sub>² − β<sub>instr</sub>², for the corrected size. <b>Settings…</b>, beside <b>Instrumental standard…</b>, opens the settings used less often, each with its <b>all / one</b> as in the card (a value under one is the sample on show's, which the window names): the window, the shape factor K of the sizes and the wavelength λ. <b>Window</b>, a list: <i>Whole</i> searches the whole pattern, its two fields under the list showing the pattern's range, disabled; <i>Partial</i> only the part between two 2θ, set by dragging its two lines on the plot or typed in those fields, held within the pattern and at least 1° apart (first at 10 % and 90 % of its range; back to Whole, its ends are kept for the next Partial). The pattern is shaded outside it, where its lines are, only while it is Partial. The smoothing and the baseline are still made on the whole pattern, and each peak's width read there, so that the window's ends cut no peak short; the minimum height and prominence are in % of the highest within it. The table, the sizes, the Results and peaks.csv take the window's peaks alone. A peak is added by hand within it (outside, a click adds none); one added before, now outside, is left out while it is, and comes back as the window takes it in again. <b>+ Add peak</b> places a peak by hand on the plot; the × in a row removes one. Use the <b>all / one</b> toggles to share a value across samples or set it per sample. <b>Phases</b>, under the parameters, is the card's list of CIFs, as the Rietveld card's is, each its formula and space group: CIFs dropped anywhere on it, several at once, or selected by its drop zone while it is empty, then by <b>+ CIF</b> at its foot, which first offers in a menu the CIFs of the tab's other cards that this list has not. Into an empty list, the first CIF added (alone or the first of several) is given to every sample, the others to none; one added to a list that already holds some is given to none. Each sample has one choice, its round button the sample on show's: a CIF, its species, or <b>None</b> at the top of the list, no species (a sample with no CIF has None); a click on a row presses its round button. The download button left of a CIF's × saves it as read (in UTF-8); the × removes it, and the samples that had it are left with None. A sample's peaks are named by the reflections of its CIF's cell and symmetry at λ: those within 1.5 times a peak's FWHM of its 2θ (0.1° at least), all of them where several fall there, unassigned where none does. Where λ is a tube's Kα mean (Cu Kα), each reflection takes the peaks from its 2θ at Kα1 to its 2θ at λ, within that tolerance at either end, as a resolved Kα1 peak sits at the first and an unresolved doublet's top between the two. Every peak of the table is named so, a resolved Kα2 peak too: its × takes it out of the table and the sizes. <b>The cell's shift</b>: a sample's cell may differ from its CIF's (a solid solution, strain) and its zero be off, which moves every peak, at high angle beyond its tolerance. So the card first names the peaks it can with confidence (one reflection within the tolerance and every other beyond twice it; not placed by hand, nor at the scan's ends), fits to their 2θ a cell factor Δd/d and a zero (both from 5 such peaks, the cell alone from 3, each kept only beyond 3 times its sd), and names every peak again where the shifted cell puts the reflections, until those peaks no longer change. The line under the table gives the shift taken, with its sd and the peaks it rests on, or why the CIF's cell is kept: too few such peaks, no shift beyond 3 sd, a shift no larger than a Kα doublet under the peaks could make (λ a tube's Kα1 or Kα mean), or one beyond 2 % in the cell or 0.5° in the zero. An hkl's title then gives each reflection's 2θ shifted, the CIF's beside it. A sample displacement (a shift as cosθ) is read as a zero and a little of the cell. Where λ is a tube's Kα1 or Kα mean, the Kα2 under the peaks is taken in: a peak's top is expected a quarter of the doublet's split above its Kα1 line, and a shift no larger than that quarter is not taken (a monochromator's Kα1 alone reads within it); any other λ is taken as one line. Under the pattern, a sample with a CIF has a row of ticks at its reflections, where they name its peaks (their 2θ at λ, the cell's shift taken), drawn as the Rietveld card draws its phases' before a refinement, over the peaks' lines; the phase named in the legend; with None, none. Each species has one colour across the card, the card's own (not the Rietveld card's), by its place in the list: its key in the list, its ticks and its series in the size chart. The Results chart the sizes of the samples with a CIF, each species a series, by sample (its assigned peaks) or by peak (each reflection, over its samples, named by its hkl, its species by the boxes' colour); a box of one size is drawn as a short box at it. A sample with no CIF is listed but not charted.`;
const STD_INFO = `A measured standard (large, strain-free crystallites: LaB₆, Si…) characterises the instrumental broadening β<sub>instr</sub>(2θ). It is analysed here on its own, always normalised to its highest peak (= 1), laid out as a card is, with parameters of its own: the card's smoothing and SNIP widths (points of its pattern) and peak search, with no <b>all / one</b> (one file); under them, where a card has its CIFs, its peaks' FWHM fitted with the Caglioti function, FWHM² = U·tan²θ + V·tanθ + W, which gives the instrument's width at any angle: the samples' corrected sizes take it off in quadrature. <b>+ Add peak</b> places a peak by hand, as on a card. <b>Settings…</b> under it opens, as a card's, its <b>Window</b>: Whole or Partial in its list, the two fields under it typed while it is Partial; Partial fits the standard's peaks within it alone, its lines dragged on the plot. No shape factor K, wavelength or CIF: it sizes nothing, its widths are the instrument's. One file at a time: a file dropped replaces the one there.`;

/* ---- The card's markup (to v560 in xrd-peaks.js), and its section of the Results ----
   utils.js's NORM_OPTIONS, modcharts.js's PLOT_DL_ICON and CSV_ICON and snav.js's snavHtml,
   which need a page to load, are handed in with the rest (u: xrd-peaks.js U). */
// (the window's lines while it is Partial, v600; v629, a sample's phase's ticks while it has a
// CIF, its entry written by xrd-peaks.js drawAnalysisInto as the Rietveld card writes its own)
const LEGEND = `<div class="legend">
              <span><i style="background:#6a7585"></i>raw</span>
              <span><i style="background:#3aa0ff"></i>smoothed</span>
              <span class="lg-bl"><i style="background:#ff9933"></i>baseline</span>
              <span><i style="background:#5fcf6a"></i>peaks</span>
              <span class="lg-ticks" hidden></span>
              <span class="lg-win" hidden><i style="background:${WIN_COLOR}"></i>window</span>
            </div>`;
// The baseline's box, before its window's title: on (the default), the SNIP baseline.
const BL_TITLE = 'Subtract a SNIP baseline (the background) before the peak search and the FWHM; unticked, none: the pattern is taken as it is, from zero';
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
              <div class="txt-label pg-title"><label class="pg-on" title="${BL_TITLE}"><input type="checkbox" id="${p}BlOn" checked> Baseline SNIP width (pts)</label>${ch('Bl', 'all')}</div>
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

export { fmtMeanStd, fmtPar, fmtCell, outsideStdHtml, belowInstrHtml, peakTableHtml, shiftHtml, cagliotiHtml, sizeChipsHtml, sizeNoteHtml,
  cifRows, PEAKS_INFO, STD_INFO, cardHtml, setModalHtml, resHtml, NO_PEAKS, stackLegendHtml, sizeLegendHtml };

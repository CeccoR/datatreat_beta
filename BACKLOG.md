# Backlog

Things looked at and deliberately left for later. Each says what was found and what
was proposed; nothing here is in the code yet.

## DRS

- **R% or F(R) from other instruments (v630, done).** The Cary 5000's own export is read silently
  as before; any other file from the columns its header names, now in other languages
  (`Lunghezza d'onda`, `Wellenlänge`, `Longueur d'onde`, `Riflettanza (%)`, `Reflexion (%)`…) and
  other units (a wavelength in µm or Å, an energy in eV, a wavenumber in cm⁻¹, converted to nm; a
  reflectance with no unit read from 0 to 1 or in % by its values; `KM` as F(R)); where the header
  names no quantity, the Cary's `Y Mode` line or a JASCO export's `YUNITS` (and `XUNITS` / `X Mode`
  for the x) say it; DataTreat's own exports name their columns so that one of a sample loads
  back (`FR_<sample>`). The file list's per-file switch: Import Options…, every module's (the
  user's request), sets the quantity and the x axis for all files and each file's own quantity,
  opened on a file by its `%R` / `R` / `F(R)` note; a file with no header then loads, and the last
  drop's refused files are tried again. A file of several samples side by side (DataTreat's
  export of several, the Cary's of several), refused to v632, is read from v633 (the user's
  request) by Custom's reader of several series, shared (textdata.js readSeries): a sample each y
  column, a row each in the list, its file one row in Import Options (filelist-model.js
  samplesOf, sampleOf, bySource). An absorbance or a transmittance (a header's, a `Y Mode`'s or
  `YUNITS`' Abs, %T, Log(1/R)), refused to v633, is read from v634 (the user's request): an Abs as
  log₁₀(1/R) of a reflectance by default, said; a transmittance, or an Abs set in Import Options to
  be a transmission's, analysed on its absorbance A = −log₁₀ T in F(R)'s place, named so in the
  cards, the Results and the CSVs. Left: a multi-word name in another language under single
  spaces is split into words, not read; samples side by side under single spaces (their header's
  names split into words) are not read; a transmission's absorbance is taken as it is, with no
  correction for the reflection at the film's faces nor for its substrate (the clean minimum).

## XRPD

- **Text files (v635, done).** The user's request: an import of text files, above all for XRPD,
  which read only XRDML, the XRDML header's information put in the settings of what it affects.
  A pattern in a text file loads (`xrd-text.js`): its 2θ and intensities in columns under any
  header, its esd where a header names one or a `.xye` has it, several patterns side by side a
  trace each (the series reader DRS's files of several samples share, `textdata.js` readSeries); the instrument settings a
  PANalytical CSV, Bruker UXD or Rigaku RAS header writes are read. What such a file does not
  say is set in **Import Options…** (the tab's, and a file's own: the intensities' unit, the
  counting time, the anode or a Kα₁): the columns, counts or counts per second and the counting
  time, the Rietveld refinement's instrument (wavelengths and ratio, monochromator, goniometer
  radius, Soller slits); else assumed, each assumption said under the pattern on the Rietveld
  card, whose **Import Options…** button there opens the window on its file. A change clears the
  Rietveld results of the patterns whose reading it changes (undone, they come back). The Scherrer
  card's λ stays its own setting, as for an XRDML file. Done in v646 (the user's request): a UXD
  file of counts alone (no 2θ column) is read, its 2θ built from its `_START` (else `_2THETA`) and
  `_STEPSIZE`, refused only where its header lacks them, saying which; a RAS file's third column,
  its attenuator's factor, is applied (the counts × the factor, the weights so); an x in d (Å) or
  Q (Å⁻¹), named by the header or set in Import Options (*x quantity*), is made 2θ at the
  instrument's Kα₁, the points past 180° left out, said. Left: the divergence slit's kind
  (automatic) and the geometry (transmission) of a text file are not offered (a fixed slit and
  Bragg–Brentano reflection assumed, said).

- **Kα1/Kα2 separation without fitting, through the standard.** The classic FWHM is
  measured on the unresolved Kα1+Kα2 doublet, whose splitting grows with angle
  (0.06° at 25°, 0.22° at 75°). With a standard chosen, separate the two "easily"
  (no profile fit — e.g. a Rachinger-type stripping, or the doublet width the
  standard shows at each angle) so the sample's Kα1 width is what is sized. Without
  a standard nothing says how the width varies: no Caglioti can be invented, and
  nothing is done.
- **Scherrer: a sample's CIF (v575, done: the matching across samples gone).** Each sample
  takes one CIF or none and its peaks are named by its phase's reflections (within 1.5 times the
  FWHM, 0.1° at least; v613, to v612 half the FWHM); since v629 its plot has the CIF's hkl ticks
  under the pattern, drawn by the Rietveld card's code where the assignment puts the reflections;
  since v631 its cell's shift (a cell factor and a zero) is refined from the peaks it names with
  confidence before every peak is named again (no displacement term: over a lab scan it is a
  zero and a little of the cell); since v633 the CSVs give it (crystallite_size.csv a sample's
  cell and zero, their sds, its peaks and whether it was applied or why not; peaks.csv each peak's
  reflections' 2θ, shifted, and the CIF's). The reflections at Kα2 (v576–v602: a
  peak whose nearest line was a reflection's Kα2, with a taller peak below assigned to it,
  named "(hkl) Kα2" and left out of the sizes) are gone (v603, the user's decision: the peaks
  are the user's to choose, a Kα2 one too, removed by its ×): among dense reflections the rule
  took peaks on their own lines for another's Kα2, and samples alike but for their
  intensities had a peak named so in some and not in others. With λ the Kα mean (Cu Kα,
  1.541838 Å) the reflections sat at that λ, while a resolved Kα1 peak sits at Kα1's,
  0.0922·tanθ degrees below (0.11° at 100°, 0.16° at 120°, 0.25° at 140°): beyond about 95°
  to 110° a narrow peak on its Rietveld tick lay beyond its tolerance, unassigned, or not, as
  noise moved its top and width. Done in v607 (the user's choice): at a tube's Kα mean each
  reflection takes the peaks from its 2θ at Kα1 to its 2θ at λ, within the tolerance at either
  end. Left: xrd-instr.js's note on ANODE_LINES still names v576's kAlpha2Of (kAlpha1Of now
  takes it), to reword with the Rietveld engine's next id (the file is hashed beside it: a
  change there wants a new one, every saved result computed again). And the CIFs'
  texts kept once in a card's state (v576), a file left out referring to that pool too in the
  state saved (v577: to v576 its text whole, once more for each such file).
- **Free shape: a size distribution and a texture refined with the solid (round 2's open
  limits).** Round 2 (research/free-shape/round2/VALIDATION.md) leaves both as model errors
  the solid takes up: a log-normal size distribution gives every sphere carrying one a
  shape, texture almost every one (49–54 of 60), and both push the solid's family wrong
  beyond any margin; the per-line check flags about half. To try: the solid's scale as a
  log-normal with a refined σ (the line the volume-weighted mean of A(L), tabulated in σ so
  the exact line stays cheap; σ kept only when it pays, as the keep test does), and
  March–Dollase refined with the shape on a low-index axis. Measure whether shape and σ,
  shape and texture separate, on a design with these errors over-represented.
- **Free shape: starts chosen from the peak widths, and the near-equivalent minima
  (prototype, v472).** Tried outside the app, in a copy of the engine that counts the
  pattern's evaluations, on 20 cases with the box and the Sr site refined: the twelve
  samples and 8 synthetic boxes on 36D's grid and state, with Poisson noise. The boxes are
  plates ⟂[110] on the lattice, turned 20° in their plane, near-square and 8° off, a
  ribbon, a needle ∥[111], a block at random and a plate ⟂[100]. Δ below is a χ² over the
  best χ² any run found, divided by χ²_ν.
  - The best minimum is not what fails. The app's 11 starts reach it within Δ 1 on 18 of
    20 cases (36B at 1.5, 38D at 1.4), with 4195 evaluations on average; 40 starts with 6
    refined fully reach it on 20, with 11746. Refined from the true shape, the synthetic
    boxes end no lower (Δ 0–1.1 above). What the data cannot tell apart is the rest: every
    search gives the 12×10×2 nm plate as about 2 × 13–14 × 19–25, and the plate turned 20°
    in its plane fits as well on the lattice (χ² equal within 0.2).
  - Near-equivalent minima are common. For 16 cases, 290 starts each were refined briefly
    and grouped into basins, and the best 14 basins were refined fully. That gives 40
    morphologies (pairs of in-plane families) within Δ 10. Examples: on 33C ⟨111⟩/⟨211⟩
    lies at Δ 0.8 beside ⟨100⟩/⟨110⟩, on 36C three lie at 0.8–3.3, on 37B one at 2.9. The
    app's starts land in 13 of the 40, the lattice frames in 34, an orientation grid in 31
    and 30 random starts in 24.
  - The starts compared (reached = within Δ 1; evaluations are means):

    | Starts | Reached | Evaluations |
    |---|---|---|
    | the app's 11 | 18/20 | 4195 |
    | grid and frames, screened by the peak widths | 20/20 | 2890 |
    | grid and frames, screened by the pattern | 20/20 | 5649 |
    | frames alone, screened by the pattern | 20/20 | 4355 |
    | χ²'s curvature at the sphere (6 starts) | 19/20 | 3516 |
    | the same, faces sharpened 10° → 3° → 1° | 19/20 | 5205 |
    | random, stopped after 5 without a better basin | 19/20 | 3757 |

  Proposed, the widths-screened starts in place of the app's:

  1. Read the peak widths of the isotropic fit (measureWidths), keeping the rows that are
     not unread, overlapped, at an edge, weak or flat. Each row gives its members' normals
     under the Laue group.
  2. Build the candidates:
     - lattice frames: one normal per family of directions with indices up to 2 (on a
       cubic cell ⟨100⟩ ⟨110⟩ ⟨111⟩ ⟨210⟩ ⟨211⟩ ⟨221⟩), with x on each of the 6 simplest
       lattice directions across it;
     - an orientation grid: 3000 super-Fibonacci rotations, kept when 15° apart once the
       crystal's proper rotations and the body's are counted (33 for a box in m-3m).
  3. Give each candidate the template widths, × w0 along x, y, z: a plate 0.5, 0.7, 2.5; a
     needle 1.2, 1.6, 0.4; a ribbon 0.4, 1.2, 2.5, and on the frames the ribbon both ways.
     The square-base box has no ribbon. That makes 243 candidates on a cubic cell.
  4. Screen each candidate with its orientation held:
     - its three widths (log) and a strain X (start 0.05°) are fitted to the rows' widths
       by Nelder–Mead (step 0.35, at most 250 iterations), on χ² = Σ((W − p)/esd)²;
     - p is the FWHM of a sum of equal-area Lorentzians, one per member, each
       0.75|t|/L(t)/cos θ + X tan θ;
     - no pattern is evaluated.
  5. Pick the 6 best distinct candidates: one within 10° of a picked one (symmetry
     counted), with every width within a factor e^0.3, is skipped.
  6. Refine those 6 briefly, then the rest as now: early rejection, the best 3 refined
     fully, polish, exact faces, held on the lattice.
  7. Report the alternatives: final fits grouped by orientation (8°) and widths (e^0.25),
     with the distinct ones within Δ 10 shown as other morphologies with their Δ.

  Open points:
  - measureWidths runs today after autoRefine, in the worker (with isoParams). Here it
    would run before the shape. It is worth checking whether the later reading can reuse it.
  - The 6 picks land in 19 of the 40 morphologies, so step 7 wants more distinct starts
    (one per normal family, say) than the best minimum does.
  - Untested: the sphere-like start kept beside the picks; the square-base box, the
    ellipsoids and other lattices; more than one random seed.
  - The basin of a start was judged on its brief refinement.
  - The same box with its axes permuted can count twice.
- **The Ni filter's continuum (found in v430; tried in v432, not kept).** Between the Ni K
  edge (1.488 Å) and Cu Kα₁ the filter passes the tube's continuum: on LaB6_real a step
  under every line, 0.7 per Å of the line's intensity (2–3 % of its area), on its
  low-angle side. The engine draws Kα₁ and Kα₂ only. Tried as a band of wavelengths every
  0.0004 Å from the edge to Kα₁ (and to 1.60 Å), its density fixed at 0.4, 0.8 and 1.2 per
  Å: χ²_ν 4.37 → 4.17 at best (worse above), the first and last lines unchanged, and the
  2–4 % excess on the low side of the lines at 40–90° still there. Not the standard's
  misfit. Not the user's case: research, postponed. When taken up, as an option, worked
  out on synthetic patterns (a known band added) with its density refined and the band's
  shape (the tube's spectrum through the filter).
- **The standard's profile: what else was tried (v432).** The user's LaB6 fitted at χ²_ν
  4.37 (FCJ), its (100) and (110) at 185 and 114 in their windows and its last line 15 %
  short at its top. v432 took it to 2.17 with the Soller model and a sin 2θ shift
  (RIETVELD.md §3.5, §3.7.1). Tried on the way, in a copy of the engine, and not kept
  (χ²_ν of the whole LaB6, with FCJ unless said; last line's window from 24.5):
  - Kα2 with its own Lorentzian width (×1.1–1.35 of Kα1's X; the doublets fitted one by
    one above 100° want 1.09–1.18, as the lines' natural widths differ): 4.35–4.47, last
    line 23.8–22.7.
  - The whole Cu Kα spectrum (Berger's five Lorentzians, TOPAS's CuKa5, each its width):
    4.34–4.55, last line 21–22.
  - The flat sample's aberration (the fixed ½° slit; 1/√ over −α²cotθ/2): 4.86 and 5.45
    (½° and 0.7°): worse.
  - U and W free to go negative: 4.72, worse (W went negative and the Gaussian to its
    floor).
  - A Gaussian term in cot²θ (the X'Celerator's strips off the focusing circle, its 2.122°
    active length): beside the Soller model 2.23 → 2.21, the term refined to 1.1·10⁻⁵ °²
    against the geometry's 1.3·10⁻⁵; real but too small to keep.
  What is left: the (100)'s window at χ²_ν 37, the last line's top 10 % short. Next to try:
  the Ni continuum refined (above), the shape of the Cu Kα lines on top of the Soller model.
- **Rietveld against MAUD (started in v426, on hold).** How far our engine and MAUD
  recover a known truth from synthetic patterns at equal model depth, with a third,
  neutral generator (the Debye scattering equation of atomistic crystallites), to
  guide the calibrations. Done so far, outside the repository: MAUD 3.06 built from
  source and run headless; a model-by-model map with the conversions (MAUD draws a
  Lorentzian sample breadth with √π where π is due, so its Delft sizes and fault
  probabilities need a factor; its log-normal "Distributions" counts the size twice;
  its Warren faults shift no line; it has no free shape, so solids are compared by
  their column lengths along a few directions); runners for both programs, ours also
  with forward differences as MAUD's, and 32 cases; the Debye generator, its checks
  unfinished. Two engine problems it found: a fault probability carried the starting
  cell's error (α·a_start/a_true), fixed in v427 with the calibrations; autoRefine's
  anisotropic-strain stage ended in a wrong minimum on a ZnO case (D 34 nm for 50, a
  strain clipped to 0) that refine() from the same start recovers, to be checked again
  on v427's stages.

## GC

- **The previous method's results after a window changed (bug 20, v578, done: windows
  integrated on demand).** To v577 a window's edge changed was applied at once and its files
  integrated again a second later, the results of the method before shown meanwhile ("Method
  changed: …" over the chromatogram); integration.csv had no values for them and
  chromatogram.csv gave that method's model with no word of it. From v578 an edit is pending:
  the results, plots, tables, calibration and CSVs stay the windows applied ones (each CSV row
  ends with them), a grey line names them, and Integrate (under Peaks and in the Calibration
  window, one run) integrates every file and standard with the edited windows, the
  chromatogram in view first, then applies them all at once, one step (Stop keeps everything
  as it was). No "previous method" state is left. Left for later, seen while doing it: (1)
  the red rule of a window made too short and the warning of an edge in a neighbour still
  name the window by its key ("The H2O2 window…"), where Windows now says "H₂-O₂ fit"; (2) a
  Stop holds the files left of every Integration card of the tab (as to v577), not only its
  own card's; (3) the windows edited while the card has no raw chromatograms at all are
  pending as any edit, and the files loaded after them are integrated with the windows
  applied, Integrate then applying the edit. v581 (the user's decisions, done): (1) the red rule
  and the warning name the window as Windows does (H₂-O₂); (2) a Stop holds its own card's files
  alone, another card's run on; (3) on a card with no result of its windows applied, an edit is
  applied as it is (nothing to keep), the files loaded after it integrated with it. Seen then,
  done in v582: (4) two cards of the same windows, the first stopped: its files, which the
  second wants, were integrated all the same and shown on it as they came, the card stopped,
  then done; now a Stop holds the card's results as they are (gc-integ-model.js heldOf), the
  card stays stopped and applies nothing of the other's run, the card under it says so at
  once, and Integrate on it takes them (nothing fitted again); (5) the chromatogram's lines
  ("model (H2O2)", its legend in the composer) name the window as Windows does, "H₂-O₂", and
  the CSVs in ASCII, "model (H2-O2)", "H2-O2 window from (s)" (to v581 "model H2O2", "H2O2
  window from (s)"); the state's and the results' keys stay "H2O2". Seen then, done in v584:
  (6) the peaks were still the engine's "H2", "O2" in the chromatogram's legend, the composer's
  series and at their places on the plot, where Windows says H₂, O₂: now named so everywhere
  (gc-integ-model.js peakName, Windows' own), the CSVs' headers and the keys as they were; (7)
  an integration that failed stopped every card but left the Production Rate cards under them
  at "its integration is not done yet": now told at once, a compact error with the job's
  message (gc-integ.js runFailed, gc-html.js srcAlertsHtml); (8) a file a stopped card did not
  have at its Stop (taken out then, brought back by an undo or its box ticked again) showed the
  store's results, another card's run's as they came: now a Stop holds every result there is
  then (heldOf), such a file as it was then, nothing applied until Integrate. Seen then, done in
  v585: (9) a run rejected with nothing (or an error with no message) said "the integration
  failed: undefined": now "…: its workers gave no reason"; (10) where the Production Rate card's
  values come from was said in the drop zone's boxes, with a × (ALERTS-REVIEW.md R1: a card's are
  compact, with none): now compact boxes; (11) the Calibration window's levels were named "H2
  concentration of …" for screen readers: now H₂, O₂, as the window shows them; (12)
  valuesFor's `waiting`, read by none, gone.
- **Other gases from the raw chromatograms.** The Integration card fits H₂ and O₂ only (one
  window, 268–326 s, with the system peak at 310 s and the baseline step); N₂ and the
  others need windows of their own, as the Python's N₂ window (321–346 s, with the system
  peak at 340 s). With more windows, the chromatogram's initial view and its zoom reset
  (today the H₂/O₂ zone) may change.
- **Any setup, not only the user's (research done, not implemented; research/gc-general/).**
  The windows, positions and shape priors in DEFAULT_METHOD, its injection (v628), and the gas
  list (h2, o2), are the user's setup. The plan:
  - a declared setup per tab: expected peaks, each a gas or a system peak, with fit windows
    derived from them;
  - presets, the user's setup reproducing today's areas bit for bit;
  - peaks edited on the plot;
  - "Suggest from the data": peaks matched to the GC table's columns by correlating their areas;
  - dynamic gases in the later cards.

  Six phases, each releasable alone. Revised for tcd-9 and the new modals in
  research/gc-general/PLAN-v629.md (Italian; the setup per Integration card, the tables' gases in
  GC's Import Options, phase 6 absorbed, phase 5 reduced, order 1 → 2 → 3 → 5 → 4). Postponed (the
  user's decision, v629): its open questions are put to the user when the work starts.
- **H₂ and O₂ areas never negative (decided; research/gc-negpeaks/, rounds 1–5; done in
  v623: gc-tcd.js noisePlan and decideSeries, the engine's id tcd-4).**
  - **Value:** the free fit's area, as today.
  - **Detected or not:** decided against the areas the chromatogram's own noise gives under
    the same free fit.
    - Noise stretches come from the clean parts of the series' own chromatograms, found
      automatically.
    - N = min(20·n − 1, 499) noise fits for a series of n chromatograms, and the threshold is
      the k-th largest noise area, k = (N + 1)/20. This gives exactly 5 % false detections at
      any n; n = 1 is 19 fits and their largest.
    - A chromatogram whose noise level is outside 0.7–1.4 times the series' median uses its own
      19.
  - **What is reported:**
    - not detected: 0, "not detected", with its upper limit U;
    - negative beyond the noise: 0, the fit flagged as suspicious.
  - **Only the gases:** S310 and the step stay free.
  - **Cost:** a new ENGINE_ID (every GC project integrated again once), the Integration card's
    and the CSVs' words; about 1000 noise fits a file of 25 chromatograms or more (H₂ and O₂),
    about a minute a file on three workers; a file of standards 38 a standard (v624).
  - **Seen on the user's data (v623), answered (the user's decision: each standard alone; done
    in v624):** in a file of standards the pooled O₂ threshold was set by its largest O₂
    standards (T 186 and 343 area against 12–18 in the runs), so the small O₂ in two or three H₂
    standards a file (54–204 area) went undetected. From v624 each standard of the Calibration
    window is judged by its own 19 noise fits (R1, T their largest), never pooled; the runs keep
    their file's series.
  - **A gas not detected drawn as reported (the user's choice, done in v624):** its window fitted
    again with its peak held at 0 (both, where both are not detected); that refit gives the other
    gas's area, the baseline, the step, S310, the model, the residuals and χ²ᵣ. The decision stays
    the free fit's. Every window is refitted so, as it is integrated, for each set of its gases
    that could be found not detected (an area under 10 times its noise areas' RMS), so that the
    decision can change without fitting again; the engine's id tcd-5.
- **GC integration faster, the same results to the bit (research/gc-speed/; done in v625, the
  engine's id tcd-6).**
  - **Done:** the Jacobian takes the EMG terms the residuals were just worked out with at its
    point and works out again only those each finite difference moves; an EMG's constants once
    a term, its points where exp underflows to 0 without the calls; Cody's erfc and erfcx in
    their branches; the SVD in place, past the augmented block's zero rows, its dot products
    eight columns a pass. 1.6 times faster; on the user's 11 files all 476 results and every
    decision the same to the bit. Every project is integrated again once as it opens.
  - **Closed (the user's decision, v628):** the speed was taken as far as research/gc-fast went
    (tcd-8); a 4th worker, finer jobs and identical chromatograms integrated once are not pursued.
- **GC fit's shape derivatives analytic (research/gc-analytic/; done in v626, the engine's id
  tcd-7).**
  - **Done:** the peak shape's 7 columns of the fit's Jacobian in closed form, from the EMG terms
    the residuals were just worked out with (exact to 4e-11 of their scale; the forward
    differences were off by up to 1e-3 in μ's): 1.36 times faster than v625 on the runs, 1.31 on
    the standards (1.39 on the user's files with three workers). Statistically the same results,
    not to the bit: on the user's 420 run chromatograms the areas move by 0.0017 sd at the 99th
    percentile (3 reach another minimum 1.1–1.3 sd away), with the same decisions, thresholds,
    k, lines and convergence. Every project is integrated again once as it opens.
  - **Left for later:** the standards' fragile fits, which no Jacobian fixes: their large O₂
    fits and their own thresholds (the largest of 19 noise areas) move far under the smallest
    change (CALS_filtrato: 4 of 21 O₂ areas by 1.5–17 sd, thresholds by up to 7 sd, as a change of
    rounding alone moves them). Worth a study: more noise fits a standard, a robust threshold, or
    the standards' fixed shape (round 4, parked below).
- **GC fit tcd-8: the pulse, its start, τ1's prior from the GC method, S310's rebound, the
  normal equations' solver (research/gc-final, gc-p2d-speed, gc-starts, gc-fast; done in v627,
  the engine's id tcd-8).**
  - **Done:** every peak the injection's pulse (a jump and two slopes down to 0, ⊗ Gaussian ⊗ two
    tails); the analytic start for peaks ≥ 20 × the noise; ln τ1 ~ N(ln(V/F), 0.1) for each gas
    from the GC method's injection (loop volume, column flow, split ratio, purge: a row under the
    windows in Windows; empty by default in v627, from v628 the user's standard GC method's, TCD
    Solo NoMet split: 0.25 mL, 14 mL/min, split 1:1, purge 0, V/F 0.536 s, in a new card and in a
    project that saved none, the engine's id tcd-9); S310 refitted ≥ 0 where it comes out
    negative; the solver's step from the equilibrated normal equations (the SVD's above a condition
    estimate of 1e12), the noise fits' robust pass at ftol 1e−4, the refits warm-started. On the
    user's 442 chromatograms every result and decision the same to the bit as research/gc-fast's
    harness (C1); 0.32 of its reference R's time, 0.47 of v626's. Every project is integrated again
    once as it opens.
  - **Left for later:** RB's worst stress windows (FINAL.md §5: a rebound with R's robust pass
    where the least-squares pass ends with S310 at its bound). (The injection's numbers per file,
    left here at v627, done in v631: the card's Options window, below.)
- **GC Integration: the Options window, injection methods per file, the declared and real gas
  (the user's request; done in v631, the engine unchanged, its id tcd-9).**
  - **Done:** the card's settings not dragged on its plot in a window from Options… beside
    Calibration… (modal.js, Import Options' window made generic); Standard (today's method, N₂
    declared, argon real) and the user's own methods (+ Method, named by the user, renamed,
    deleted: their files back on Standard; no name read from the files), each its loop, column,
    split, purge, declared gas (N₂, He, H₂, Ar/CH₄) and real gas (N₂, He, H₂, Ar, Ar/CH₄), its V/F
    and τ₁'s centre; the files and standards put on methods (ticked, several at once); each file
    integrated with its method's injection, a change integrating its files alone; standards
    counting for their own method's files, a method with none taking its tables' k (said),
    chips per method over the Calibration window's lines; the CSVs' rows with their method. The
    gas correction, outside the engine: τ₁'s centre 1.40 × V/F_real = V/F as shown × 1.40 ×
    K_declared / K_real (MKS's thermal factors, argon 1.40), handed as an effective injection
    whose flows are scaled; for N₂ with argon the engine's method v630's to the byte, nothing
    integrated again.
  - **Left for later:** the anchored model is an inference, checked only for N₂ declared with
    argon real: on another gas or instrument, H₂'s free τ₁ on its first runs should be compared
    with the centre (a restrictor-set inlet would make argon's factor 0.79, not 1.40). The
    research plan's phase 7 reading a method's name from the files' `Reprocessing method` column
    is dropped (the user's decision); its other phases (research/gc-general/PLAN-v629.md) stay
    to do.
- **Parked, to be tested again (the user's decision).**
  1. **The Calibration standards' fixed shape** (round 4: a switch in the Calibration window,
     "use the fixed shapes from these standards", with a drift check δ falling back to the free
     fit above 1 %).
     - It is 13× faster and exactly reproducible, with the same replicate CVs.
     - On the user's November runs, H₂ carries a shoulder (26 % of its area) that the
       standards lack, so it reads −6.4 %. The likely cause is the matrix: the standards are in
       CO₂, the runs in Ar.
     - To test again once the standard cylinder is diluted with Ar, on the current engine:
       round4.md's script (`research/gc-negpeaks/scripts/r4-run.mjs`, "Re-running on a new
       calibration") reads fits in the old 8-slot peak shape, so it is ported to the engine of
       the day first (research/GC-ARCHIVE.md). Look at the November H₂ row of r4-drift.md: δ
       under 1 % and an area error under about 1 % mean the switch can be used.
- **A sample with no m or A (v581; the user's decision, done in v585).** v581 took an empty m or
  A as none, the rates then not normalised (µmol h⁻¹, µmol), with an info under the parameters
  naming the samples. The user: an included sample always has its value; an empty field, 0, a
  value below 0.001 or no number is refused (the field shaken, *A number, at least 0.001.* in
  red under it, the value before kept, no step of the history), a sample with none takes the
  default, 15 mg (the masses' to v580) and 1 cm² (the areas' since v540), a project's value
  none or missing too. The not-normalised path, its info and the empty value's handling
  (utils.js guardNumericInput's `blank`) are gone. v589 (the user's decision, done): **None** in
  the m column's header, the card's choice beside m and A: no normalisation, the plots and the
  bars in µmol h⁻¹ and µmol, the column's cells — and taking nothing (disabled, nothing wired,
  nothing refused: v585's required value applies with m or A alone), its all/one pill not
  pressed (disabled, showing m's mode: confirmed by the user as it is, v592); the masses and
  the areas kept, with their all/one, given back as m or A is chosen again; one step, saved, a
  project of none m. And the rates as measured always in the CSVs:
  `gc_raw.csv` and `gc_results.csv` each gas's `Production Rate (umol h^-1)` and `Production
  (umol)` (gc_raw.csv's flow column, `H2 (umol h^-1)` to v588, renamed so), `mean_rates.csv` each
  mean as measured (and its SD with replicates), the normalised columns beside them with m or A;
  `gc_info.csv` with no m or A column with None. The Production Rate card has no table of results
  on the page (its Results are plots and the bar chart): its results' tables are those CSVs.
- **The parameter table's least width (v581, done in v582).** m's header a select of m or A
  (v581) took the table from 1000 px to 1060, the parameters scrolling sideways below it. From
  v582 its select is in a compact type (11 px) and the columns are shared again (m 132 px, the
  others in proportion, Light-on's date field and every pill whole at 1000 px): 1000 px again.
  Left: every column is at its least at 1000 px; a header in another language or a wider
  select of another system (its arrow) would want more. Done in v584 for the selects: m's m/A
  and p's unit never wider than the room their cell leaves them beside the pill (style.css: the
  label's min-width 0, the select's max-width, cut with "…"), checked with a 20 px type; a
  header's name in another language would still want more.
- **Tables alone have no grip (v574, done in v581).** To v580, while no raw chromatograms and no
  pair were in the list, its files had no grip of their own (as v544 made it, its test "tables
  alone: no grip"), so two tables paired by their names and unpaired by hand could not be paired
  again by hand. The user decided: the grips always, a list of tables alone too (and EPR's, made
  as GC's in v581). Done.

## EPR

- **Text files (v636, done).** The user's request: an import of text files for EPR, which read
  Bruker's `.DTA`/`.DSC` pairs alone. Any other file is a spectrum in a text file
  (`epr-model.js` readText), a row of its own that pairs with none: its field and intensity in
  columns under any header (an index column skipped; several intensity columns several spectra,
  a row each, by the series reader the modules share), the field's unit from its column's header
  or an `XUNI` line, the frequency from `MWFQ` or a `Frequency` line, its title from `TITL` or
  `Title`. What its header does not say, **Import Options…** sets, for all and a file's own: the
  field's unit (never guessed: a file of none is refused, said, and tried again as it is set) and
  the frequency (v630's, where a `.DSC` has none); its columns, and the text format, for all. To
  v635 any file but a `.DTA` or `.DSC` was refused. Left: a second channel (an imaginary part) is
  a spectrum of its own, not the first's quadrature; the Bruker Xepr/WinEPR ASCII exports were
  written from their usual layout (an index, a field with its unit, the intensity), not checked
  against real files from the instrument.

What the module does not do yet, found in the review of v471 (until v628 in EPR-TODO.md). Each says
what happens now and what is proposed. What they name is in `epr-model.js` from v563: the reading
(`parseDsc`, `buildBAxis`, `dscError`; `dtaValues` and `spectrumOf`, which `processPair` in `epr.js`
hands a pair's bytes), the smoothed columns (`smoothedOut`), the plot's stacking (`stackOf`, where
`gmax` is) and the CSV's columns (`csvCols`).

- **Baseline.** A straight line through the first and last raw points only (`processPair`), so a
  noisy end tilts it. To be redone by us later (the user's decision, v628); left as it is meanwhile.
- **2D data.** A `.DSC` with `YPTS` > 1 (a series of spectra: power, temperature or angle steps) is
  read for its first `XPTS` values only (`processPair`); the other slices are dropped without a
  word. Proposed: say so when the file loads, and later offer which slice to show, or each slice as
  a sample of its own.
- **A field axis that is not linear.** `XTYP IGD` (the field of each point listed in a `.XGF` file
  beside the pair) is taken as linear from `XMIN` and `XWID` (`buildBAxis`). Proposed: read the
  `.XGF` when it is there; without it, refuse the file or warn.
- **Spectra with and without `MWFQ` on one axis (v630: the frequency typed, done).** A spectrum whose
  `.DSC` has no frequency is drawn on the field it was measured at, the others on their field
  rescaled to 9.5 GHz; with one of each the axis is titled "Magnetic Field (mT)", the g axis goes,
  and the two kinds do not line up by g. From v630 Import Options… takes the missing frequency, for
  all such spectra and each one's own: rescaled by it, as the others, and said under the drop
  zone. Left: where none is typed, the legend does not say which spectra are not rescaled (the
  note under the drop zone does).
- **Normalisation by the acquisition (needed later).** Today the spectra are compared as they come
  (none) or each divided by a peak-to-peak (global or local). Intensities from two acquisitions are
  comparable only once the acquisition's own factors are divided out, and the `.DSC` carries them:

  | Factor | `.DSC` key | How the signal grows with it |
  |---|---|---|
  | Receiver gain | `RCAG` (in dB on Xenon: × 10^(RCAG/20)) | linearly |
  | Number of scans | `AVGS` | linearly, if the spectrum is summed (not if averaged) |
  | Microwave power | `MWPW` (W) | as √P, while the line is not saturated |
  | Modulation amplitude | `B0MA` (T) | linearly, while it is well under the line width |
  | Conversion time | `SPTP` (s) | linearly, unless the acquisition already normalised it |

  Proposed: a "normalise by the acquisition" option, before the stacking normalisation, that
  divides each spectrum by gain × scans × √power × modulation amplitude (× conversion time where
  needed), shows each factor used, and leaves a missing one at 1 with a note. Then, for spin
  counting, the double integral of each spectrum relative to a reference sample measured the same
  way. A spectrum in a text file (v636) has none of these unless its header writes them: its own
  fields in Import Options, as its frequency's, would give them. To check against real `.DSC` files from the instrument before it is written (which keys it
  writes, in which units, and which normalisations the acquisition software has already applied).
- **The CSV's columns.** Its "Raw_" column is the intensity after the baseline, not the file's raw
  values; its "Smoothed_" column takes the first point as the background (`smoothedOut`).
  Proposed: name the columns for what they hold, and give the file's raw intensities as well.
- **Edge cases.** Global normalisation of spectra that are all flat divides by zero (the plot's
  `gmax`); an `XPTS` of 1 gives a field axis of NaN (`buildBAxis` divides by `npts − 1`).
- **A pair named after an object's own property is lost (found in v563, bug 23, done in v581).**
  A drop's files were grouped by stem in a plain object (`epr-model.js` `groupsOf`): a pair
  whose stem is a name every object has (`constructor`, `toString`, `valueOf`, …) found that
  property there, and was neither loaded nor said; one whose stem is `__proto__` wrote its
  files onto every object's prototype. From v581 the files pair as GC's do
  (`filelist-model.js` `autoPair`, a `Map`), and such a pair loads as any other. The same
  pattern elsewhere, keyed by file names, fixed with it: XRPD's Rietveld results and the
  patterns a phase leaves out (`xrd-rv*.js`, `xrd-model.js`: read and written as own keys,
  `db.js` `own`, `setOwn`; a pattern named `constructor` left every phase out, a result under
  `__proto__` was lost), and `db.js`'s copies of a state (`encode`, `decode`, `park`, a project
  file's: a key `__proto__` set the copy's prototype).
- **The EPR list as GC's (v581, done).** A row a `.DTA` and its `.DSC`, both under File, each
  with its grip: a half waits in the list (to v580 refused), paired later by its name or by a
  grip whatever the names, swapped, unpaired; the row's menu's download a pair's two files (a
  zip, as GC's pair rows). Left then, done in v582: a label typed on the second file of a pair
  was lost when it was unpaired, its row labelled anew by its `.DSC`'s title. Labels are kept a
  file, as GC keeps them: a row's label its first file's, a second's kept on its entry in the
  row's files (`{ name, bytes, label }`, saved with the project), given back as the pair is
  split (epr-model.js labelIn).

## General

- **Backward compatibility under the rule (CLAUDE.md, v583, v586 to v590: the four stages done).**
  An old project is opened by redoing the calculations with the current engine, from the
  parameters that still exist and the original data; no code is kept for old formats. An
  inventory of the code for old projects, made on v576 (outside the repository), staged it in
  four. Done in v583 (stage 1, the modules with no saved results): DRS, EPR and GC's tables read
  again from their files' bytes as a project opens (a file of none, or one the reader refuses,
  keeps the data the project holds, said under the drop zone: ALERTS-REVIEW.md U8), as XRPD's;
  bytes written as numbers (records to v470, `.json` exports v473–v483) no file's bytes; the
  decoded text of older sessions none either; IndexedDB's `drafts` store (before the tabs) no
  longer carried over; XRPD's entries held under v477's key not read; EPR's smoothing in points
  (to v510) and its settings before the cards; GC's one interval, paired modes, single gas
  selector and 0 °C of a project with no T (25 °C, the default); DRS's widths in eV
  (v515–v519), its fields by their ids (to v514), its lines under their older key and its
  settings before the cards; SEM's crops of pixels made square since (to v487: the default
  crop), its one figure for every group (to v439) and its figure's positions of v439–v449;
  Custom's series normalised each (v527–v528) and its files left out whole (to v531); the
  composer's division names of before v328 (presets and the per-plot memory too). Done in v586
  (stage 2, XRPD's files and Scherrer): a project from before the cards (to v459) opens with a
  new project's cards, its settings of then ignored, the standard it named among its samples a
  sample (xrd-model.js migrate and the version switch gone; the state no longer writes `v`); a
  pattern's arrays read again from its bytes, nothing kept of how they changed (the notes of
  points of no number kept to v484 and of a minimum subtracted to v262 gone, with the hint of a
  lowest point 0 in a project of no bytes); the instrument read from the bytes every time, kept
  by them (an instrument the project holds used only for a file whose bytes are not there); a
  Scherrer card's widths in points (to v510), the note of patterns at different steps and the
  points held for files left out ignored (the default widths); the note of the peaks matched
  across samples (to v574) gone (the chart's "Not charted, no CIF" says why); a Scherrer card's
  settings always with their samples' CIFs' slot. And stage 1's leftovers: an Urbach sample of
  no lines of its own takes the default lines (tauc-model.js vlinesFor: no longer the common set
  an older project kept); the card made for a project that has none a new card in every module
  (DRS: its lines suggested, E<sub>g</sub> worked out); SEM's Default boxes missing from a state
  ticked, as new ones are, their values the defaults (no longer deduced from the values);
  keepSpectrum (DRS, EPR) gone, the readings kept by the bytes sharing the arrays; a DRS or GC
  reader that throws on a project's bytes keeps the data the project holds, said with why (to
  v585 the file was left out). Done in v587, what v586 left: an Urbach card's common lines (to
  v568) are no parameter any more, not read (tauc-model.js restorePanel; to v586 kept and counted
  as lines placed), so a card saved with them and none of its samples' own is a new card's state
  and its lines are suggested as it opens, as a card added's (tauc.js restoreState, `fresh`; to
  v586 the default lines); a Scherrer card's sample of no settings of its own gets the shared
  values whatever the way in (xrd-peaks-model.js `newEntry`: a card made with its files there had
  `{blOn: true}`, one there before them the shared values, the same results); an XRPD file is read
  again from its bytes whatever its name (xrd-model.js readAgain and keptScans: the reader takes
  an XRDML measurement by what it holds, so a file dropped as `.txt` or with no extension loads;
  to v586 one not named `.xrdml` or `.xml` kept the arrays the project held), bytes that do not
  read keeping them, said as for any file. Done in v588 (stage 3, GC Integration and Calibration):
  every result is kept under the engine's id (gc-tcd.js ENGINE_ID, in its key beside the file's
  bytes and the method; a test holds the engine's files' hash beside it, so that the engine cannot
  change under the same id): a project's results of another engine, or of none (saved to v587,
  v544's keys among them), are not taken, and its files are integrated again as it opens, with the
  windows its results came from (windows edited stay pending); a project of this engine fits
  nothing, nor do an undo, a redo or a tab woken. A calibration of v544–v548 (raw chromatograms
  with no table) is none, its levels with it: the window shows its drop zone alone (its box "saved
  by an older version without its GC table", the standards named by column and a table naming them
  gone: normKey, noTrap, inCal, calNotes). With no standards the window keeps nothing of those
  removed, hidden or not (v585 left their rows under the drop zone). Kept as the current format:
  the overview's gas saved as a list of one (every version from v544 writes it). Done in v589,
  what v587 left: a DRS card waiting for its lines (none placed, none suggested: one added, or a
  project's opened, with every file left out; v587 saved such a card with its flag false) has them
  suggested as soon as a file is in, as a card added with files (tauc-model.js `awaiting`, tauc.js
  setupAnalysis, the Tauc cards first; to v588 the default lines once a file was taken back in,
  restoreState suggesting only as the project opened); an XRPD pattern whose bytes no longer read
  as its scan says so as every module does (`{file}: its bytes no longer read: {why}: its data are
  those the project holds.`, in the box *Opened, to check*; why a reader's that throws through
  alerts.js `thrownWhy`; to v588 "scan 1 not read: …" as of a scan a drop left out, its data
  unsaid, and a pattern whose scan the bytes do not hold, a hand-edited one's, unsaid);
  xrd-model.js `scanOf`, a pattern's scan of a file not read at all its file's why (to v588 "no
  such scan" but for the first). Done in v590 (stage 4, Rietveld): every result the card keeps is
  stamped with the engine's id (xrd-rietveld.js ENGINE_ID, `engine` in the result; a test holds the
  engine's files' hash beside it). A project's result of another engine, or of none (saved to
  v589), is computed again as the project opens, at its saved parameters, no refinement
  (xrd-rietveld.js resultAt: the model built as the run's was and set up as autoRefine sets it up,
  then at the values the curve, R and χ², the esds from one Jacobian, the sizes, strains, weight
  fractions and the result's own warnings; the worker's message `evaluate` adds the values' lines,
  the peak widths and the solids), in the pool's workers, each written into the card and into
  every state of the history that holds it (xrd-model.js resultPatch, UndoStack.patch: no step) and
  drawn as it comes, with a grey line saying so; the run's stages, its own messages, convergence,
  the free shape's keep test, ΔBIC and intervals are gone (the solid and its search's record kept,
  as parameters: a refinement from it does not search the solid again). One that cannot be computed
  again (its phases or cells changed, a parameter refined there that this engine's model has not,
  v420's ellipsoid among them) goes, its pattern not refined. Gone with it: the messages saved as
  words alone (msgOf's branch, INSTR_INFO, instrNoteKind, the results' NEED_IRF matching), v420's
  ellipsoid (engine and worker), the v428 settings read (migrateSettings) and written beside the
  flags (stateOf), a result's role guessed from its phases (roleOf), a last result without `free`,
  `detected`, `irf`, a texture's `spec` or a standard's sin 2θ shift (fromLast), the engine's options
  under their names before `fit` and the card-wide ΔB (refineB), the combining overline in a
  label, the widths' 5 % overlap rule of v427–v428, a result's line inferred from its models where
  its settings had no shapeLine, the curves of a result of no phases named or no cells. Fixed beside
  it: a pattern whose file gives its Sollers refined with a standard of FCJ's was drawn with the
  Soller model (curvesFrom; the run used FCJ's). Done in v591, what v588 and v590 left: a saved
  project's CSVs taken from the Projects list wait for its Rietveld results to be computed again
  and its GC chromatograms integrated again (utils.js withState's `settled`, each instance's
  `settled`: to v590 read out at once, without them), the row's button a spinner meanwhile; a
  calibration a project holds of no data (v544–v548's, no table; bytes not stored), still left
  out, is said as the project opens (Opened, to check, U8: to v590 nothing); a worker that fails
  as a result is computed again (its own failure, not the engine's refusal) is tried once more,
  then said on its pattern, the result kept for the next opening (to v590 said to be being
  recomputed till then). Done in v592: those CSVs hold GC's chromatogram on show too
  (chromatogram.csv, the first file's first, as the project opened shows it: gc-integ-model.js
  `shownChrom`; to v591 left out, the card of no tab never drawn). Left: computed again, R and
  χ² come within 10⁻⁵ and the esds within 1 % of the run's where the axial divergence is drawn
  (FCJ's or the Sollers: the run holds the quadrature's node counts of its last refinement's
  start, the computation counts them at the values, as the curve drawn always has), exact
  where it is not.
  Kept by decision: a DRS card's lines saved without the `suggested` flag are the user's, not
  suggested again.

- **Warnings and errors, reviewed by kind.** The map of every message the app shows was
  made again from the code at v565 (331 entries) and the rules agreed (R1–R4: a kind for
  what happened to the data, a place, a duration, the words). `ALERTS-REVIEW.md` (in
  Italian) keeps the rules, the decisions and the changes, each with its state. Done in
  v567: a file that cannot be read refused with why in every module, the rest of the drop
  loaded; the alerts under every drop zone and the banners in the same words. Done in
  v571: the cards and the status lines (XRPD's instrument line and its assumptions, a CIF
  not added and a run failed, no instrumental profile said once, the CIFs' warnings by
  kind; GC's Integration card; a value refused said in red under its field, never a banner).
  Done in v572 (phase 4, the last): what the reading of the files said worked out from the
  files in the list in every module, a box's × marking its files through undo and redo and
  in the project saved; the Rietveld engine's, the CIF reader's and the instrument reader's
  messages each of its kind, kept so in the results, a result saved before read as warnings;
  the results' amber lines in compact boxes. Done in v573, the leftovers: GC's Calibration
  window's box of a calibration of v544–v548 marks its file seen by its × (kept through undo
  and redo, the window opened again and the project reopened; to v572 it held while the
  window was open); XRPD's standard window says what the reading of the standard's file said,
  worked out from the file there is, × per file (to v572 what its last drop found, until the
  next undo or restore); four of the engine's messages without "—" (a phase alone showing n %
  of its intensity, a phase not detected, the parameters not determined, and an occupancy
  over 1, found then), the golden outputs changed in those words alone; the marks read from
  a project kept only where they are marks; a mark tied to the issue its note names where
  that can change while the file stays (GC's pair: paired wrongly again with another file,
  said again). Done in v574, what v573 left: in GC a box's × marks its file in the states that
  hold it as a pair's second too (gc-model.js inRows; to v573 only where it headed a row, so
  that, undone to such a state and unpaired, the file was said again); XRPD's standard window
  has the drop's line (`{n} files dropped: …`) first in its box again, before the file's notes
  (v573 put it after them); the tooltips and instructions say ":" or "," for "—" (the
  Rietveld engine's result lines, GC's T and p and its instructions, the Rietveld card's, its
  settings' and its standard's, the Scherrer standard's, SEM's thumbnails, the plots' chips, the
  figure composer's), the golden outputs changed in those words alone (gcmodel, integmodel,
  rvmodel, stages). Nothing of the review is left.

- **The composer's ticks and the settings by hand (v580, done; plot.js's log axis, v592, done).**
  v566 drew the automatic ticks where a step by hand did not fit; from v580 an edit that would
  leave a setting by hand out of the ticks is refused, the field back to what it was, a preset
  applied but for such settings, and one the data alone stop fitting kept, with a note under
  the Ticks (figure-layout.js `tickFaults`). Left to v591: plot.js's own log axis (`yTicksIn`,
  DRS's log plot) counted its decades as v579's composer did: a range 2^52 decades out, which no
  data can give, never ended there. From v592 it is bounded as the composer is (plot.js
  `byDecades`: 1000 decades at most and none 2^52 out), its ticks then the nice values of the
  exponent, and so are the exported plot's minor ticks (`cleanCopy`, which counted the decades
  the same way); tested with a range 2^52 and 2^53 decades out, drawn and exported against a
  clock (tests/plots.test.mjs). Nothing is left.

- **Long functions (done in v513–v564).** A handful of functions run to hundreds of lines: `createRietveld`
  (xrd-rv.js, ~1300), `createPeakAnalysis` (xrd-peaks.js, ~1100), `autoRefine`
  (xrd-rietveld.js, ~800), `shapeView` (xrd-shape3d.js, ~750), `drawFigure` (figure.js,
  ~560), and the modules that were one closure each (tauc.js to v555, gc.js to v556,
  sem.js to v557). Not a bug:
  in them a change acts far from where it is made, the parts cannot be tested one by
  one, and a closure holds on to whatever it once referenced (up to v473 a closed
  Scherrer card stayed in memory through its keyboard listener). Proposed: no rewrite;
  split a function when work takes us into it, its calculations moved out into
  functions the tests can call. Done for `createRietveld` in v513: its calculations in
  `xrd-rv-model.js` and its markup in `xrd-rv-html.js`, both tested in Node, the card's
  wiring left in `xrd-rv.js` (2221 lines to 1412), behaviour byte for byte the same. Done
  for `createPeakAnalysis` in v552, the same way: its calculations (the peak search, the
  widths and their uncertainty, the Caglioti fit, the sizes, the settings and the saved
  state read back, the CSVs) in `xrd-peaks-model.js` and its words and markup that need no
  page (the peak table, the Caglioti box, the notes) in `xrd-peaks-html.js`, both tested in
  Node (tests/peaksmodel.test.mjs, against what v551's page wrote), the card's wiring and its
  own markup left in `xrd-peaks.js` (1740 lines to 1120, the function 1368 to 908),
  behaviour byte for byte the same. Done for `autoRefine` in v553, in xrd-rietveld.js itself
  (its stages need some forty of the engine's own functions, and the worker loads the one
  module as before): the function, 796 lines of closures, is now 19 lines of stages, each a
  function of the run's state and of what the stages before it gave (`autoSetup`,
  `startingProfile`, `placePeaks` with `cellStage` and `zeroStage`, `stagePass` with
  `optionalStages`, the detection's `putBackWeak`, `putBackOwn` and `leaveOutNext`,
  `fromLast` with `lastChanges`, `lastValues`, `lastFreeList`, `lastRefine` and
  `lastReport`, and `autoFinish` with `shapeStage` and `autoResult`), the longest 64 lines;
  the file 5258 lines to 5463, the comments on each stage's inputs and outputs. The same
  operations in the same order: on 49 synthetic cases through its branches the result, the
  model after it, the progress, the clock's readings and Math.random's calls are v552's bit
  for bit, 26 of them kept in tests/autorefine.test.mjs (golden digests) beside tests of the
  stages alone. Done for `shapeView` in v554, as for the cards: what it draws, and where, in
  `xrd-shape3d-model.js` (the solid's model and mesh, the ray test, the home view, the
  projection, the shading, the fade mask, the lines and cones cut where the solid hides
  them, the edges, the labels' words and places, the scale bar, the colours and the theme,
  a turn by drag or key, the camera saved and read back, the canvas's size, the words for a
  screen reader), plain functions tested in Node; the canvases and events left in
  `xrd-shape3d.js`, its paint in named stages (`paintSolid`, `paintCones`, `paintEdges`,
  `paintLines`, `paintMarks`) outside the closure, the layers an object of their own: the file
  1385 lines to 622, the function 754 to 262, paint 442 to 23. The same operations in the
  same order: in the browser, 15 solids (plates, needles, sheets, rods, blocks, every
  direction's case) set, dragged, turned by keys, reset, put back, exported, in both themes,
  resized, each again at four other sizes and colours, and two unit cells (whose view shares
  the theme and the triad), 918 steps at each of the pixel ratios 1, 2 and 3, gave v553's
  canvas calls (11.5 million, every number by its shortest round-trip string), pixels, PNGs
  and state; 13 cases kept in tests/shape3d.test.mjs (golden digests of the view's calls on
  a recording page) beside tests of the calculations. Done for `drawFigure` in v555, the same
  way: what the plots' figure draws, and where, in `figure-layout.js` (the ranges and their
  sharing groups, the ticks, linear and log, their minors and words, the sides with room
  beyond them, the margins and the plot area, the tilt of the X names, each panel's frame and
  scales, the grid, the bars, boxes and error bars, a curve's path and symbols, the value
  labels and their ink, the tick marks, the numbers that give way to a neighbour's, the
  category names, the axis titles, the legends, the shared titles, the texture tiles, the
  colours), plain functions tested in Node, handed the model and what they cannot load there
  (the text measured in the figure's font, plot.js's ticks and numbers, utils.js's tilt
  test); the svg left in `figure.js`, painted in named stages (`startFigure`, `paintPanel`,
  `paintSeries`, `paintBars`, `paintBox`, `paintCurve`, `paintAxes`, `paintLegend`): the file
  3797 lines to 3089, the function 558 to 13, the longest stage 42; the model 984. The same
  operations in the same order: in the browser, 162 figures (102 made up: lines, scatters,
  bars, boxes, categories in runs, logs, grids with spans, gaps and sharing groups, every
  legend's place, data labels, textures and divisions, plot areas set by hand; and the plots
  of four modules, from their toolbars and under three sets of settings) at the pixel ratios
  1, 2 and 3 in both themes gave v554's preview, SVG, PNG, footer, controls and kept state to
  the byte; in Node, v554's figure.js against this one on 1500 random figures, 3.7 million
  elements, none different. 24 figures kept in tests/figlayout.test.mjs (golden digests of
  `drawFigure`'s markup on a recording page, figure.js run from its source) beside tests of
  the calculations.
  Done for tauc.js in v556, the first of the modules that were one closure: what DRS works
  out in `tauc-model.js` (the energies, a file read and its points and notes, the
  reflectance, the curves over the points with a value, the window scan and its fit, E_g,
  E_U and the Tauc baseline's part of the subtracted one's error, the suggestion's edge, a
  card's parameters and lines in all and one mode, a project's to v514 and v515 to v519's
  widths in eV, a file taken back in, the panel's state saved and read back, the
  references, the cards of a project from before them, the Results' words, series and
  ranges, the CSVs) and its markup in `tauc-html.js` (the instructions, the cards' bodies,
  a card's section of the Results, the file list's note, the alerts), plain functions tested
  in Node, handed utils.js's and modkit.js's helpers; the page left in `tauc.js`, no longer
  one closure: the instance is a state object (S) the functions at module level take, each
  card's panel a small object over the model with its plot's state (V), its redraw in named
  stages (`drawPanel`: `drawCurve`, `drawFits`, `drawLines`), the Results' and the
  references' functions each of S. The file 2027 lines to 995 (createTauc 1388 to 33,
  makePanel 384 to 36, the longest function 47); the model 1104, the markup 178. Two
  closures that held what was dead let go: a line's drag handlers held the redraw that
  made them (that sample's curves and fits) until the next, and the list of Urbach cards
  a change of the cards had moved stayed after it (closed cards' records with it). The same
  operations in the same order: in the browser, a session of 100 steps (four spectra, the
  Cary's %R export and a file of no standard format among them; every analysis card, its
  exponent, windows, lines dragged, Suggest, all and one, the sample stepped and picked,
  the reference chosen, none and moved to another card, a card moved, switched, folded,
  closed, a label, a file left out and removed, seven undos and four redos, the tab hidden
  and shown, the window resized, saved, reloaded, exported and imported; projects of v514
  in all and one mode, from before the cards, of v515 to v519 in eV, malformed in 270 ways,
  with points of F(R) ≤ 0) gave v555's DOM, field values, state, saved state, history,
  results made and CSVs at every step, and its plots' image exports at eight; in Node, v555's tauc.js run from
  its source against the model on random spectra, states, lines and files, 13213
  comparisons, none different. tests/taucmodel.test.mjs keeps the calculations' tests, the
  fixtures' CSVs as v555's page wrote them and 36 cases as v555's tauc.js gave them (golden
  digests). Done for gc.js in v557, the same way: what a Production Rate card works out in
  `gc-model.js` (the gases, the molar volume and the pressure's units; a file read, its
  injection dates in every form both exports write, day/month found and the dates that do
  not exist left out, the default layout and the alternative .txt export, raw chromatograms
  told by what they hold; a file as a project holds it, a table, raw chromatograms or a
  pair; the replicates' links and samples, the pairs' rows regrouped; a card's parameters
  in all and one mode and the toggle's refusal, its tables, the mean rates over the interval
  and by sample, the Results' series cut to the interval, the plots' ranges, interval lines
  and bars, the CSVs, the state saved and read back from every version) and its markup in
  `gc-html.js` (the instructions with their worked example, a card's body and its section
  of the Results, the parameter table, the legends, the Sample column, the alerts under the
  drop zone and at a card's top), plain functions tested in Node, handed utils.js's and
  modkit.js's helpers; the page left in `gc.js`, no longer one closure: the instance a state
  object (S), each Production Rate card a state object (C) over its parameters (P), its
  table's fields wired by named functions (`wireDelay`, `wireUnit`, `wireNorm`, `wireNums`,
  `wireBounds`, `wireDates`, `wireRows`), its redraw in stages (`compute`: `computeTables`,
  `renderGasSel`, `renderPlots`, `updateRegression` with `drawData`, `drawIntervals`,
  `drawResultPlots`, `drawBarChart`); the Integration cards (gc-integ.js) as they were. The
  file 1780 lines to 786 (createGc 1312 to 41, gcCard 860 to makeCard's 41, its parameter
  table 179 to 15 and its wiring, the longest function 41); the model 927, the markup 326. A
  walk through a Sample select (setSample) no longer keeps the files it named, a file removed
  too, until the next choice: it is let go as the list is drawn anew by any other change.
  The same operations in the same order: in the browser, a session of 389 steps (the
  fixtures, a UTF-16 table with blank and n.a. cells and an Analysis column, the alternative
  export, a day/month file, dates that do not exist, month names, a file refused and one
  dropped twice; the alerts dismissed; m, A, Q, T and p shared and per sample, the units,
  mass and area, a value refused, the delay, light-on moved; the intervals per sample, a
  bound refused and an all/one chip refused, rows and lines hovered and picked; the gas
  chips; replicates chosen, walked and regrouped, a head left out and removed, a label;
  undo and redo; a second card folded through a file left out, a label and a resize, closed
  and brought back, moved; raw chromatograms paired with their tables through an
  Integration card, a count that differs and too few injections, calibrated by standards,
  the cards moved, a pair undone and two tables paired; image, table and plot exports,
  saved, reloaded, a second GC tab, a saved project's CSVs; 20 old projects and 220 states
  malformed) gave v556's DOM, field values, state, history, results made, banners, focus,
  downloads and CSVs at every step; in Node, v556's gc.js and this one, each run from its
  source on a page of stubs, through 3000 random sessions (files of every form, pairs,
  states old and malformed, files removed, left out, moved, regrouped and relabelled, Sample
  walks, cards added, folded, closed and moved, results coming in, the tab hidden): 2.2
  million entries each, none different. tests/gcmodel.test.mjs keeps the calculations'
  tests, the fixtures' CSVs as v556's page wrote them and 60 cases as v556's gc.js gave them
  (golden digests). Done for sem.js in v558, the last of the three, the same way: what SEM
  works out in `sem-model.js` (the crop's rules: fitted to an image, resized by a handle,
  typed, re-ratioed, reset, dragged, its handles and what a press takes; the editor's view
  fitted, zoomed and kept; the levels, each normalisation, an image's curve and its key; the
  settings' scope; the linked crop; the alerts' lines; a file read as the list holds it; the
  groups placed, named, kept in step, moved and reset; what the figure takes of an image,
  and its images for the composer; the state saved and read back from every version; what
  the tab shows beside it; the CSV) and its markup in `sem-html.js` (the alerts, the Image
  box, the groups' boxes, the scope's and the reference's options, the chain on a
  thumbnail), plain functions tested in Node, handed utils.js's and modkit.js's helpers and
  sem.js's own keeping of the files (an image's header, its crop's statistics, the one
  RawRef of its bytes); the page left in `sem.js`, no longer one closure: what the files are
  made into and the reading worker as they were, the instance a state object (S) the
  functions at module level take, its wiring in named functions (`wireLoading`,
  `wireThumbs`, `wireEditor`, `wireCrop`, `wireGroups`, `wireGroupDrag`, `wireIntensity`,
  `wireIntChoices`), the editor drawn in two (`drawEditor`, `drawCrop`). The file 1765 lines
  to 1226 (createSem 1323 to 40, the longest function now; the next 24); the model 719, the
  markup 92. The same operations in the same order: in the browser, a session of 257 steps
  (the three fixtures and ten images more: 8 and 16 bits, pixels made square in both, a
  warning, an image under 64 px, one with no magnification, a big-endian file, one at the
  top levels, names with markup; files refused, skipped and dropped twice, the alerts
  dismissed, undone and redone; the image chosen by the arrows, the keys, a thumbnail and
  the list; the crop typed (a comma, letters, past the edges, under 64 px), every ratio,
  dragged by every handle free and locked, moved out of the image, a click's jitter, hovered
  by a mouse and a finger; Zoom area, the wheel, Pan, Fit and a double click, the zoom kept
  through a resize; links, Link all and Unlink all with an image smaller than the crop;
  every normalisation, the reference, values refused, the image's own correction, the
  Default boxes, a group's scope and back; files left out (the reference among them),
  relabelled, moved, downloaded and removed; groups renamed, emptied, scaled, added, removed
  and reset, images dragged into an empty group, into a new one, onto their own and nowhere,
  by a finger held and one that scrolled; the figure composer opened, edited, exported as
  SVG and PNG, undone while open, its group reset away; the CSVs, saved, exported, reloaded
  with a zoom kept, a second SEM tab reading while hidden; 45 old and malformed states) gave
  v557's DOM, field values and fields flashed invalid, every canvas's pixels, state,
  history, results made (utils.js kept), banners, focus, layers, the composer, downloads and
  CSVs at every step, 5397 fields, none different (v557 against itself, none either); in
  Node, v557's sem.js and this one, each run from its source on a page of stubs recording
  every markup, value, style, class, attribute and canvas call, through 1200 random sessions
  of 80 steps (images of every kind dropped, refused and twice, one at the top levels in 300
  of them; states as saved, old and malformed; the crop typed, re-ratioed, reset and dragged
  by every handle; the view zoomed and panned; links, the settings and their scope; the
  groups edited and images dragged between them; the list's files removed, moved, left out
  and relabelled; the alerts dismissed; undo and redo; the tab hidden, shown and resized;
  time passing; the CSV, what it shows): 37 million entries each, none different. Eight
  mutations of the new code (a crop rule, the histogram's normalisation at the top levels,
  the outline's order, a note of the Image box, a key of a state read back, the groups'
  order, the zoom kept, the alerts' order) were each caught: seven by the browser session,
  six by the Node sessions, six by the new tests (the normalisation's by the tests alone: a
  65535th of the grey, which the 8-bit image does not show). tests/semmodel.test.mjs keeps
  the calculations' tests, the fixtures' CSV as v557's page wrote it and 60 cases as v557's
  sem.js gave them (golden digests). Of the three modules named above none is one closure
  now. Done for `createRietveld`'s wiring in v559, the same way (its calculations and markup
  had gone in v513): what the card's state does in `xrd-rv-model.js` (a phase added and
  removed, the results of files no longer loaded dropped, a group held, a Refinement entry
  taken or refused, what a run takes as it starts and its words, the keys its views are
  kept under, the pattern's frame and rows of ticks, the stacked plot, the size chart's note
  and points, a peak picked and those marked, Williamson–Hall's points and range, the state
  saved and put back, what it shows beside it) and its markup in `xrd-rv-html.js` (the
  instructions, the card's frame and its section of the Results, the settings window, the
  legends, the chips, the solids' boxes, the results' box), plain functions tested in Node,
  utils.js's helpers handed in; the page left in `xrd-rv.js`, no longer one closure: the
  card a state object (S) the functions at module level take, its run in named functions
  (`refine`, `laneHooks`, `written`, `progressed`, `press`, `stdFirst`, `cancel`), its views
  (`draw`, `drawPlot`, `drawPattern`, `drawStacked`, `drawSizes`, `sizePlot`,
  `renderSolids`, `renderWidths`, `drawWH`, `renderResults`, `renderPhases`, `renderCell`)
  and its wiring (`makeSettings`, `wireSettings`, `wireCifs`, `wirePhaseList`,
  `wireButtons`), the listeners in their order. The file 1465 lines to 1235 (createRietveld
  1204 to 12, the longest function now `cardState`'s 51, its state's fields with their
  notes, the next 28); the model 705 lines to 1012, the markup 249 to 450. The same
  operations in the same order: in the browser, a session of 168 steps (four patterns, one
  plate-like; CIFs dropped and picked, refused, UTF-16, a name with markup, downloaded,
  ticked off, removed and undone; Refine and Refine all asking about the standard, every
  answer; the standard loaded, its CIF and the built-in LaB6 chosen, its settings, refined;
  every sample refined, the widths' rows hovered and picked, the size chart by peak and by
  sample, every download; the settings: every mode and depth, the start and its groups,
  every Refinement field (refused, with a comma, at its default), automatic, the size line,
  the normalisation, Defaults, Escape, the backdrop, undo and redo inside; from the last
  result; a free cylinder kept, its PNG, the solid and the cell turned; Cancel, a double
  click, undo during a run, the standard cleared, refined first and cancelled while waited
  for; Clear, Clear all; files relabelled, left out, stepped through the list, removed; the
  card folded, switched to Scherrer and back, a second card added, refined, closed and
  undone, renamed; the CSVs, saved, exported, reloaded, a second XRPD tab refined; 23 old
  and malformed states) gave v558's DOM, field values, canvases' pixels, state, history,
  kept results, banners, the question's window, focus, downloads and CSVs at every step:
  45025 fields, none different (v558 against itself, none either; each result's time and
  duration masked); in Node, v558's xrd-rv.js and this one, each run from its source on a
  page of stubs recording every markup, text, value, property, style, class, attribute,
  dataset write, listener, Plot call (its numbers to the last bit), 3D view's call and
  download, the workers' answers the real engine's (cached by payload), through 1000 random
  sessions of 100 steps (a standard's card and one or two samples'; patterns added, removed,
  left out, relabelled, moved, stepped; CIFs of every kind; the settings in every field;
  runs started, answered, cancelled, double-clicked, let through a few messages at a time,
  undone; Clear; the views clicked; states malformed; the tab hidden and resized; the CSVs,
  shows): 9.4 million entries, none different. Eight mutations of the new code (the
  stacked plot's offset, the gap between the rows of ticks, the order of the groups held,
  χ²'s decimals, the order the listeners are added in, the standard's progress rounded
  down, the order of what the card shows, the results of a file removed kept) were each
  caught by the Node sessions, six by the new tests (not the listeners' order nor that of
  what it shows) and four of the five run in the browser session (the file it removes had
  no result left); the other three act only on what that session does not record.
  tests/rvmodel.test.mjs keeps the state's and markup's tests and 60 cases as v558's
  xrd-rv.js gave them (golden digests). Done for the Integration cards' `createInteg`
  (gc-integ.js) in v560, the same way: what the cards work out in `gc-integ-model.js` (the
  method as a project holds it and its key, v544's results' keys read as v545's, a result as
  the store keeps it; the calibration read back; the raw chromatograms and the calibration's
  tables read once per file; the results taken in, saved and written into the states that
  hold their file; what the job integrates; the entries a card shows and their results under
  the method or the one before it; the standards' names, rows and lines; a gas's
  concentration by the standards' line or the GC software's scale, what Analysis takes of a
  sample; the suspicious rule; the chromatogram over its residuals, the run overview and the
  point nearest the pointer; the status line and the alerts' facts; the CSVs; the
  calibration window's files told by what they hold and paired, a level as typed, a gas's
  line and its levels; the card's state saved and put back) and its markup in
  `gc-integ-html.js` (the instructions, the card's and the calibration window's bodies,
  Windows, Peaks, the status, the alerts, the notices, the legends, the chips, the window's
  files, warning, rows, fit and lines), plain functions tested in Node, utils.js's,
  modkit.js's and plot.js's helpers handed in; the page left in `gc-integ.js`, no longer one
  closure: the instance a state object (S), each card one (C) and its calibration window one
  (W), which the functions at module level take: the job (`ensure`, `later`, `run`, `ran`,
  `runFailed`, `stop`, `paint`), the card's wiring (`makeCard`, `wireNav`, `wireCard`,
  `cardApi`) and drawing (`draw`, `drawPair` with `drawChromPanel` and `drawResidPanel`,
  `overlayOn`, `drawOverview`, `paintHl`, `paintMethod`, `paintValues`, `paintStatus`,
  `paintAlerts`), the window's (`calWindow`, `onCalDrop`, `wireCalEdits`, `onLevel`,
  `wireCalNav`, `selPaint`, `drawStd`, `paintWindow`, `paintFits`, `drawCalGas`), the
  listeners in their order. The file 1346 lines to 715 (createInteg 1189 to 14, its card
  1026 to makeCard's 15, the calibration window 277 to 16, the longest function now 26); the
  model 777 lines, the markup 270. The same operations in the same order: in the browser, a
  session of 136 steps (a table alone, then paired with its raw chromatograms; pairs whose
  counts differ, an injection out of proportion at the rule's edge, a spike, a glitch zone, a
  column ending early, the .txt export in ppm; raw chromatograms alone and two of them paired
  by their grips, a broken file refused; the selectors' arrows, keys and lists; the overview
  hovered and clicked, its gas and y; a window's edge refused, too short, stopped before its
  run and integrated again, reaching a neighbour, dragged, undone and redone, Default; the
  card folded; every download; the calibration window: a lone file waiting, its partner, a
  count that differs, files that are neither, already loaded, levels typed with a comma and
  refused, a row unticked and picked, ← →, its list, ppm, both intercepts, its downloads and
  CSV, Escape, undo and redo, a file removed; a second Integration card, moved and closed; a
  file left out and relabelled; a resize; saved, exported, reloaded with nothing fitted again,
  a second GC tab; an old calibration with no table named by its table after one whose count
  differs; 12 old and malformed states) gave v559's DOM, layer, selectors' lists, field
  values, state, history, kept counts, banners, focus, downloads (SVG, PNG, zip, project) and
  CSVs at every step: 2312 fields, none different (v559 against itself, none either; gc.js's
  tables made or taken from its keeper by the garbage collector's timing, their sum
  compared); in Node, v559's gc-integ.js and this one, each run from its source on a page of
  stubs recording every markup, text, value, property, style, class, attribute, dataset
  write, focus, listener, timer, frame, Plot call (its numbers to the last bit), svgEl,
  selector update, guard and flash, the history patched, the workers' answers the real
  engine's through the real pool (cached by chromatogram and method), through 1000 random
  sessions of 80 steps (rows of every kind added, removed, left out, relabelled and
  unpaired; cards added, folded, moved and closed; the tab hidden; the selectors, the
  overview and its chips; edges typed and dragged, Default; Re-integrate and Stop; results
  coming in one or a few at a time, failing, timers and frames run; the calibration window's
  drops, levels, rows, unit, intercepts, files removed, keys, closed; states and results put
  back, v544's and malformed; what gc.js asks): 2.1 million entries each, none different.
  Eight mutations of the new code (the rule's 10 % made 11 %, the panels' edge, the words of
  a Stop, the hovered point's shade, a level below zero taken, the standard shown after a
  drop, the history's step before the draw, the order the listeners are added in) were each
  caught by the Node sessions, five by the new tests (not the last three, the wiring's), five
  of the six run in the browser session (not the standard after a drop: its drop is made with
  none loaded) and the standard after a drop by the golden cases run through that
  gc-integ.js. tests/integmodel.test.mjs keeps the calculations' and markup's tests and 60 cases and three
  scenes as v559's gc-integ.js gave them (golden digests). Done for `createPeakAnalysis`'s
  wiring (xrd-peaks.js) in v561, which v552 had left one closure of 908 lines: what the card
  works out goes to `xrd-peaks-model.js` with its calculations (the fields: a value typed, a
  width as written kept exact, the store, a width's hint in points, the λ preset; the
  processing's keys; what the plot draws, its curves, the peaks' marks and their colours,
  the guide moved by a key; the Results' stack and the size chart's layout; a chip switched,
  the removed peaks brought back, a peak's ×, the per-sample arrays the file list keeps
  aligned, a state taken, what the card shows beside it), its markup to `xrd-peaks-html.js`
  (the instructions, the card's and the standard's, the Results' section, the table with no
  peak, the legends); the page left in `xrd-peaks.js`, no longer one closure: the instance a
  state object (S), its add-peak mode one (S.A), which the functions at module level take
  (`makeState`, `apiOf`, the fields' `guardFields`, `wireNotes`, `wireModes`, `wireFields`,
  `wireNav` with their handlers, `readInputsToStore`, `writeStoreToInputs`, `syncHints`; the
  processing; the plot's `drawAnalysisInto`, `highlightPanel`, `buildInteractiveMarks`; the
  table's `renderTable`, `paintTable`, `wireRows`; the Results' `drawStackedResults`,
  `renderSizeChart`, `drawSizeBarChart`, `drawBoxes`; the add-peak mode's `wireAdd`,
  `drawGuide`, `setAddMode`, `confirmAdd`, `onAddKey`), the listeners in their order. The
  file 1120 lines to 882 (createPeakAnalysis 908 to 10, the longest function now 33, apiOf);
  the model 645 lines to 919, the markup 118 to 290. The same operations in the same order:
  in the browser, a session of 184 steps (fields set with no file; four patterns, one at
  another step; every field typed, with a comma, refused, emptied, below its least; the
  baseline's box, every chip both ways, the normalisations, the λ presets and a custom λ;
  the selector's arrows, keys and list; rows hovered and picked, the marks hovered and
  clicked, a peak removed, placed by the pointer and by the keys, Escape, a key in a field
  and on a button, ↺, undo; zoomed; every download; by peak and by sample; the standard
  loaded, edited, its peaks removed down to two, one placed, closed while armed, two files
  dropped; a second card armed while the first is folded, named, switched to Rietveld and back, closed,
  undone; a file left out, removed, added; a resize; saved, exported, reloaded, a second
  tab; 15 old and malformed states) gave v560's DOM, every plot's range, entries and marks,
  field values (with each field's exact width and guard), state, history, kept counts,
  banners, focus, downloads and CSVs at every step: 39133 fields, none different (v560
  against itself, none either); in Node, v560's xrd-peaks.js and this one, each run from its
  source on a page of stubs recording every markup, text, value, property, style, class,
  attribute, dataset write, focus, listener, frame, Plot call (its numbers to the last bit),
  svgEl, selector update and guard, through 1000 random sessions of 80 steps: 4.0 million
  entries each, none different. Ten mutations of the new code (a hint's rounding, the
  stack's offset, the hover's reach, the size label's spacing, a peak removed twice, the
  words with no peak, the listeners' order, a chip's text after the fields, ↺ clearing the
  hover, the guide's readout offset) were each caught: nine by the Node sessions (not the
  peak removed twice: no removed peak has a × to click), six by the new tests, five by the
  golden cases run through each tree's xrd-peaks.js, four by the browser session (the
  others act on what it does not reach or record). tests/peaksmodel.test.mjs keeps the
  calculations' tests, the wiring's and the markup's, and 40 cases as v560's xrd-peaks.js
  gave them (golden digests). Done for `createFig` (fig.js) and `createDeck` (cards.js) in
  v562, one closure of 552 lines and one of 515. What the Custom module works out goes to
  `fig-model.js` (a file's table read and kept by its bytes, the roles and the series they
  make, the titles, what a series plots and its keeper, an axis's title, a file and a card as
  a project holds them, the state saved, the series named and coloured, the trace list's
  order, rows and steps, the plots' series that still are, the file on show and the files
  with fewer columns, a plot's series plotted, an operation typed, Add series' files and
  what Done gives, an XY plot's range and error bars, the bars, the boxes and their layout,
  a plot's CSV), its markup to `fig-html.js` (a card's instructions and body, its series'
  rows, the legends, the Data card's head, table and warning, the Add series window); what
  the deck works out to `cards-model.js` (the kinds offered, a record made, a kind and an id
  a state may hold, a record read and saved, the names settled and a name typed, the name
  field's width, the menu's place, the scroll that brings a card back into view, a move's
  places and order, the fold's timing and the box a card grows from), its markup to
  `cards-html.js` (a card, the menu's kinds, the fold button's words). The page left in
  `fig.js` and `cards.js`, no longer one closure: the Custom instance a state object (S),
  the deck one (D), and the kinds' menu one (K), which the functions at module level take
  (fig.js: `makeState`, `kitHooks`, `deckHooks`, `apiOf`, `wireDrop`, `wireData` with
  `onRole`, `onNameIn`, `onNameKey`, `traceList` and `traceCb`, `removeTrace`, `rename`,
  `renderData`, `paintTable`, `rolesChanged`, `paintPanel`, `buildCard`, `onNorm`, `onDel`,
  `onOp`, `wirePick`, `openPick`, `closePick`, `drawCard`, `drawXY`, `drawBars`, `drawBoxes`;
  cards.js: `makeDeck`, `apiOf`, `buildCard`, `mount`, `unmount`, `placeCards`, `wireCard`,
  `leave`, `unghost`, `later`, `stepEnd`, `revealNow`, `quiet`, `setFold`, `startMove`,
  `followMove`, `endMove`, `refreshNames`, `add`, `remove`, `onAdd`, `switchKind`, `load`,
  `loadOne`; the menu's `openMenu`, `closeMenu`, `placeMenu`, `wireMenu`), the listeners in
  their order, the deck's exports (`createDeck`, `cardInfo`, `fileSafe`, `nameDownloads`) as
  they were. fig.js 776 lines to 493 (createFig 552 to 12, the longest function now 24,
  traceCb), its model 400 and markup 100; cards.js 692 to 691 (createDeck 515 to 5, the
  longest now 26, leave), its model 97 and markup 39. The same operations in the same
  order: in the browser, the Custom module end to end (121 steps: six CSVs, one refused and
  one twice, the Data card's arrows and list, roles of every kind, the roles alike, names
  typed, Escape, Tab, emptied; the trace list left out, coloured, a palette, relabelled,
  moved, a trace removed and undone; XY, bar and box cards, Add series' Done, Cancel,
  Escape, a click outside, a file's box; normalisations, operations typed with a comma,
  refused, the same value, an exponent; zoomed; a series taken out; renamed, switched,
  folded, moved, closed, undone and redone; the composer's figure saved and undone; every
  download; saved, exported, reloaded, a second tab; 14 old and malformed states) gave
  v561's DOM, every plot's range and entries, field values, state, history, kept counts,
  banners, focus, menus, downloads and CSV export at every step: 2541 fields, none
  different (v561 against itself, none either); and the cards in DRS, XRPD, GC, EPR and
  Custom (215 steps each run, the motion not reduced and reduced: "+" and its menu, a kind
  switched, renamed, folded, moved and pressed by the grip, closed, undone and redone, cards
  brought back below the window, steps taken while another's animations are held, saved,
  reloaded, tabs switched, a second tab, 24 old and malformed states) gave v561's DOM, the
  animations made (their keyframes and timing), state, history, focus and scroll at every
  step: 4515 fields each, none different reduced; not reduced, two scrolls after a card
  moved by its grip, 2 px apart, as v561 itself gives either from one run to the next
  (v561 against itself, none different either way otherwise). In
  Node, v561's fig.js and cards.js and these, each run from its source on a page of stubs
  recording every markup, text, value, property, style, class, attribute, dataset write,
  focus, listener (the document's and the window's too, with their signals), element made,
  moved and cloned, animation made, cancelled and finished, microtask, frame and scroll, Plot
  call: through 1000 random sessions of 80 steps each (1.6 and 1.5 million entries), none
  different. Fourteen mutations of the new code were each caught by the Node sessions, eight
  by the new tests, three by the golden cases run through each tree's page, six by the
  browser sessions (a repeated name's suffix, the menu's gap, the reveal's margin, an XY
  plot's padding, the words for series left out, a name typed in place drawing the head
  anew; the others act on what they do not reach or record).
  tests/figmodel.test.mjs and tests/cardsmodel.test.mjs keep the calculations' and markup's
  tests and 40 cases each as v561 gave them (golden digests). Done for `createXrd` (xrd.js),
  `createIodo` (iodo.js) and `createEpr` (epr.js) in v563, closures of 488, 407 and 245
  lines. What the XRPD host works out goes to `xrd-model.js` (a file's scans made patterns,
  their arrays made once, a file of a project read again from its bytes and the note when its
  data moved, a file and a project as a restore takes them, a project from before the cards
  migrated, a kind's settings, the files read and lost, the sample on show, the cards'
  records, the per-sample slots, a run's results and instruments patched into the history,
  the cards' states, what the tab shows), its markup to `xrd-html.js` (the standard's
  windows and file, the alerts of a drop there, on the samples' zone and of a restore);
  Iodometry's to `iodo-model.js` (a kinetics file read in four steps and kept by its bytes,
  the injection, the alignment and the reading, the calibration and its window's draft, a
  trace's results and read-outs, the state, the plots' ranges, the readings' layout, the
  CSVs) and `iodo-html.js` (the calibration's summary and window, its rows and fit, the
  legend); EPR's to `epr-model.js` (a pair read: the .DSC, the axis, the .DTA's values, the
  spectrum, why not; a drop's files by stem; a spectrum kept; a file and a card as a project
  holds them; the width typed and its points; the stacking, the plot's options, the CSV's
  columns) and `epr-html.js` (a card's instructions and body). The page left in each, no
  longer one closure: the instance a state object (S) the functions at module level take
  (xrd.js: `makeState`, `apiOf`, `destroy`, `shows`, `onDismiss`, `slots`, `fileCallbacks`,
  `removeAll`, `onDrop`, `addPattern`, `afterFilesChange`, `step`, `makeStd`,
  `stdPeaksHost`, `stdRvHost`, `stdModal`, `onStdDrop`, `setStd`, `openStd`, `closeStd`,
  `syncRv`, `busyOf`, `holder`, `deckHooks`, `buildCard`, `cardHost`, `dropCard`,
  `syncResults`, `named`, `snapshot`, `restore`, `restoreStd`, `redrawTab`, `exportXrdZip`;
  iodo.js: `makeState`, `kitHooks`, `apiOf`, `restore`, `onDrop`, `wireNav`, `wireParams`,
  `takeField`, `paintAnalysis`, `drawAnalysis`, `drawMarks`, `wirePlot`, `pointAt`,
  `onGuide`, `onPlotClick`, `drawResults`, `drawReadings`, `drawAll`, `makeCal`, `openCal`,
  `readDraft`, `sync`, `closeCal`, `onCalClick`; epr.js: `makeState`, `kitHooks`,
  `deckHooks`, `apiOf`, `restore`, `redrawTab`, `onDrop`, `buildCard`, `onNorm`,
  `onSmooth`, `showW`, `syncPts`, `updateEpr`, `drawCard`, `cardCsv`), the listeners in
  their order, the sub-tools (xrd-peaks.js, xrd-rv.js) and the kit and deck given the same
  hooks. xrd.js 700 lines to 550 (createXrd 488 to 18, the longest function now 24, onDrop),
  its model 253 and markup 60; iodo.js 626 to 435 (createIodo 407 to 12, the longest 17),
  its model 351 and markup 54; epr.js 398 to 257 (createEpr 245 to 10, the longest 22,
  drawCard), its model 235 and markup 33. The same operations in the same order: in the
  browser, each module end to end (XRPD 82 steps: patterns, a file of three scans (one not
  of 2θ, one running down, the sample's name), refused files, one twice, a scan removed and
  its file dropped again, the alerts dismissed; the cards' arrows and keys, a kind switched
  and back, a card added, renamed, folded, moved, closed, undone and redone; the standard's
  two windows: opened from each kind of card, instructions, a file dropped, two, one of
  several scans, one refused, removed and undone, closed by ×, Escape and a click beside,
  refined; a CIF, the samples refined, undone and redone; the file list's every step;
  resized; the CSV export; saved, exported, reloaded, a second tab; 11 old and malformed
  states. Iodometry 104 steps: three kinetics files (a ';' one with decimal commas and
  minutes, one tab-separated with no names), two refused, one twice; the selector's arrows,
  keys and list; the reading time and the prominence typed (a comma, refused, emptied, the
  same), Suggest; the plot hovered, left and clicked; the calibration's window in each mode,
  its fields refused and typed, standards added and removed, Enter, Apply, Cancel, ×, a click
  beside, Escape; the file list; every download; saved, reloaded, a second tab; 11 old and
  malformed states. EPR 80 steps: pairs of doubles, floats and shorts, both byte orders,
  complex data, no frequency, refused ones, a lone half, a stem twice; the normalisations, the width typed (a comma, refused, emptied, an
  exponent, Escape); a second card, renamed, folded, moved, closed, undone; the file list;
  every download; saved, reloaded, a second tab; 11 old and malformed states) gave v562's
  DOM, every plot's range and entries, canvases, field values, state, history, kept counts,
  banners, focus, menus, downloads and CSV export at every step: 1722, 2184 and 1680 fields
  (17590, 11421 and 7500 items), none different (v562 against itself, none either). In
  Node, v562's modules and these, each run from its source on a page of stubs recording
  every markup, text, value, property, style, class, attribute, listener, focus, element
  made, Plot call (its arrays by digest), keeper's counts and the history's commits (the
  XRPD host's panels recording stubs: every ask of their host and what it answered),
  through 1000 random sessions of 80 steps each: 3.40, 2.02 and 1.69 million entries, none
  different. Nineteen mutations of the new code were each caught by the Node sessions,
  twelve by the new tests, ten by the golden cases run through each tree's page, twelve by
  the browser sessions (the others act on what they do not reach or record: the order of
  listeners or of writes within a step, a file whose stem is loaded, an instrument of
  another file's bytes). tests/xrdmodel.test.mjs, tests/iodomodel.test.mjs and
  tests/eprmodel.test.mjs keep the calculations' and markup's tests and 40 cases each as
  v562 gave them (golden digests). Done for the last of the long UI functions in v564:
  `wireControls` (figure.js, 372 lines, its click handler alone 192), `renderUnifiedFileList`
  (utils.js, 229, the trace list every module shows), `shapeView` (xrd-shape3d.js, 262) and
  `cellView` (xrd-cell3d.js, 191). What the composer's sidebar does to a figure goes to
  `figure-model.js` (the keys that are numbers and those that reshape the sidebar, a panel
  placed, added in the first free cell and removed, a range carried across a log switch,
  handed over as the automatic one goes off, a group's switch and its range by hand, the
  axes' settings, a setting for every series, a division's name, colour and fill, the
  colours a pick reaches and a palette keeps, a fill as its picker shows it and takes it
  back, text put into a rich title); figure.js keeps the reading and the redraws, the
  controls routed by their data attribute (`applyControl` over `applyK`, `applyKSelect`,
  `beforeK`, `numberK`, `applyRauto`, `applyAk`, `applyMan`, `applyAll`, `applyGrid`,
  `applyDataLabels`, `applyFont`, `applyPanel`, `applyCatName`, `applyDivName`,
  `applyShare`, `applySeries`; `runControl`) and the buttons by the kind clicked
  (`onControlsClick` over `onRichButton`, `insertRich`, `onRestoreNames`, `onAlignButton`,
  `onInkSwatch`, `onFillButton`, `onSeriesPalette`, `onSeriesTexPalette`, `onDivSwatch`,
  `onSeriesSwatch`, `onPaletteButton`, `onTexPaletteButton`, `onDivButton`, `addPanel`,
  `delPanel`), the listeners in their order. The trace list's calculations go to
  `filelist-model.js` (a trace's files and its download, the list's zip, where a row dragged
  lands, a point on a row and on one of its two files, a press that moved) and its markup to
  `filelist-html.js` (the head, a row, a pair's files, the list), utils.js's helpers handed
  in; utils.js keeps the wiring over a state object (`wireListIncl`, `wireListRemoveAll`,
  `wireListColors`, `wireListLabels`, `wireListRemove`, `wireListDownloads`,
  `wireListDrag` with `dropRow`, `wirePartDrag` with `partAt`, `markPart`, `dropPart`), its
  exports as they were. The 3D views: `shapeView` no longer one closure, its view a state
  object (`makeElements`, `paint`, `measure`, `draw`, `request`, `rotate`, `reset`,
  `wireCanvas`, `pointerDown`, `pointerMove`, `pointerUp`, `keyDown`, `keyUp`,
  `followPage`, `watchDpr`, `apiOf`, `setSolid`, `clearSolid`, `putView`, `destroyView`,
  `viewPng`); `cellView` the same, what it draws going to `xrd-cell3d-model.js` (the cell's
  model, a frame's projection, the edges behind and in front, the spheres back to front and
  their shading, the triad's corner, the side, the words, the view kept and put back; the
  turns, keys and double taps the shape's own, xrd-shape3d-model.js), `elementColor` still
  exported by xrd-cell3d.js. figure.js 3089 lines to 3029 (wireControls 372 to 12, the click
  handler 192 to 7, the longest new function 23), utils.js 2770 to 2748
  (renderUnifiedFileList 229 to 15, the longest of its parts 22), xrd-shape3d.js 622 to 640
  (shapeView 262 to 10, the longest new 27), xrd-cell3d.js 266 to 225 (cellView 191 to 10,
  the longest 19); figure-model.js 181, filelist-model.js 57, filelist-html.js 71,
  xrd-cell3d-model.js 125. The same operations in the same order: in the browser, v563 and
  this tree, the composer end to end on GC's mean-rate bars and its rates (600 steps: every
  field of the sidebar in turn, valid, refused, with a comma, every button and its popup:
  colours, palettes and texture palettes by scope and by division, fills, the alignment, the
  character map; divisions and panels added and removed, undo and redo, presets, Reset, the
  preview zoomed and panned, resized, SVG and PNG exports, closed and opened again from its
  memory), the trace lists of six modules (199 steps: DRS, XRPD, GC with replicates and pairs
  dragged by their grips, EPR's pairs, SEM with no colours, Custom's traces of one file: left
  out, all and none, names typed, Escape, Tab, rows dragged, colours, palettes, downloads,
  removals confirmed and not, undo and redo), the two 3D views on a page of their own at the
  pixel ratios 1 and 2 (142 steps: dragged, hovered, keys held, Home, double clicks, taps and
  pens, a touch cancelled, the right button, views put back, PNGs, both themes, resized, the
  next solid and phase, none, destroyed) and the Rietveld card's unit cell in the app (12):
  13200, 4378 and 1116 fields (263435, 31688 and 3656 items), none different (v563 against
  itself, none either; the composer's memory keyed by the tab's id, random, masked; the
  shape's labels placed from where they sat in the frame before, so a frame drawn after each
  input). In Node, v563's and this tree's figure.js, utils.js's list and the two views, each
  run from its source on a page of stubs recording every markup, value, property, style,
  class, attribute, listener, focus, canvas call (every number by its shortest round-trip
  string) and frame: 400 composer sessions of 40 steps (11.5 million entries), 2000 lists of
  80 (2.36 million), 800 shape views of 60 (29.9 million) and 1500 cell views of 80 (3.57
  million), none different. Thirteen mutations of the new code (the list: a download's
  title, the gaps beside a dragged row, the name field's listeners' order, the zip's files
  told apart by name alone; the composer: a span cut a row past the grid, the buttons' order
  (a division's swatch taken as a series'), 'solid' kept as a dash, the data labels' switch
  rebuilding nothing; the shape: no full frame after a drag, the fonts' listener kept after
  destroy; the cell: a sphere's opacity, a double tap not forgotten, an edge at the centre's
  depth put behind it) were each caught: eleven by the Node sessions, ten by the new tests,
  eleven by the golden cases run through each tree's page, five by the browser sessions (the
  others act on what they do not reach or record). Two are all but equivalent in the app:
  the span, which the redraw after every edit clamps back into the grid (the tests alone
  catch it), and the order of a field's listeners for events of different types (the Node
  sessions alone). tests/figuremodel.test.mjs,
  tests/filelistmodel.test.mjs and tests/cell3d.test.mjs keep the calculations' and markup's
  tests and 40 cases each (the views' six) as v563 gave them, shape3d.test.mjs six cases of
  the shape's events (golden digests). Done for the long numeric and parsing routines in
  v565, each in its own file as before, its stages named and its state passed to them as one
  object: the worker's `summarise` (395 lines, its loop over the phases alone 180) to 12, over
  `standardGroups` or `specimenGroup`, `phaseGroup` (`latticeLines`, `textureLine`,
  `shapeLines` with `ellipsoidLines`, `bodyLines`, `bodyAxisLines`, `solidOf` and
  `isoCompareLine`, `sizeLines`, `strainLines` with `stephensLines` and `planeStrainLines`,
  `faultLines`, `deltaB` with `siteB` and `siteUij`, `occLines`, `heldLine`) and `fitNotes`;
  xrd-cryst.js's `findSymmetry` (306) to 11, over the atoms' state (`symAtoms`, `symGrids`), the
  matching on it (`symFind`, `symMaps`, `symHolds`, `symTryT`, `symSnapFit` …) and each try
  at a tolerance (`symAttempt`: `symTranslations`, `symLattice`, `symReps`, `symClose`,
  `symOps`, `symmetrized`), and `parseCif` (231) to 22 (`cifBlockOf`, `cifCell`,
  `cifSymmetry`, `cellRoundingOf`, `missingAngles`, `closedCell`, `checkOps`, `anisoBOf`,
  `cifSites`, `symbolOnlyCheck` …); xrd-rietveld.js's `bodyShapeOf` (297) to 11 (`bodySetup`,
  `bodyTurns`, `bodyDims`, `bodyPair` with `bodyPairProfile`, `bodyGroups`, `bodyAxes`,
  `bodyKind`, `bodyAcross`, `bodyMisfit`, `bodySets`, `bodyMinima`, `bodyIntervals`),
  `freeShapeRun` (261) to 24 (`shapeRunSetup`, `shapeSpecs`, `shapeBriefs`, `shapeKeepStart`,
  `shapeFull`, `shapeExactAndHeld`, `shapeKeepTest`, `shapeMinimaStage`, `shapeResult` …),
  `buildModel` (209) to 34 (`patternPoints`, `instrumentOf`, `bgBasis`, `globalParams`,
  `modelPhases`, `modelPhase`, `phaseCoreParams`, `phaseOptions`) and `refineHeld` (177) to
  19 (`lmSetup`, `lmIterations`, `lmSystem`, `lmTries`, `lmStepAt`, `lmTrial`, `lmAccept`,
  `lmLinSolve`, `lmCovariance`, `lmTied`, `lmResult`); xrd-widths.js's `measureWidths` (254)
  to 10 (`widthsSetup`, `peakGroups`, `readPhase`, `readPeak`, `fitWindows`, `notThisPeak`,
  `othersShare`, `peakRow`, `judgeModels`, `settleRows`, `rowBias`). The longest stage 49
  lines (`patternPoints`, half of it the weights' comment), the others 34 or fewer; every
  export as it was. The same operations in the same order, the floating-point sums and
  products as written, the progress posted in its order: v564's code and this, side by side
  in Node on the same inputs, every number compared by Object.is (the results, the models
  after, the worker's every message, the clock's readings and Math.random's calls), and a
  session in Chromium with the app's own worker, none different; tests/stages.test.mjs keeps
  83 of the cases as v564 gave them (golden digests). Still long (v565): figure.js's
  `controlsHtml` (128), `buildModel` (97), `seriesFromPlot` (87); utils.js's colour picker
  `_build` (117); xrd-cryst.js's `checkComposition` (120); xrd-widths.js's `fitPeak` (109);
  xrd-rietveld.js's `wppmLineOf` (90), `shapeOf` (85), `phasePattern` (80), `solveLinear`
  (77). The others when work takes us into them.
- **A trace's menu on its row (25, v579, done).** A right-click anywhere on a row of a module's
  trace list, the ContextMenu key or Shift+F10 with the focus in it, or a finger held on it
  half a second opens a menu of what the row's include box and buttons at the right do
  (*Include in the analysis*, ticked while the trace is in; *Download its file*; after a line,
  *Remove* in red), made from the one list the controls are made from (filelist-model.js
  `ROW_ACTS`), each item pressing its control: the same handler, the same step of the history.
  In every module on the shared list (DRS, XRPD, GC, EPR, SEM, Custom, Iodometry); the list has
  no selection of several rows, so an item acts on its row. Not in it: a row's colour and name
  (changed in place) and GC's Sample. Lists of files that are not the trace list have no menu:
  XRPD's standard window (its one file), the Rietveld card's phases (its CIFs), GC's
  Calibration window's standards, and, files of no module, the Projects list. Seen then, done
  in v582: (1) the kinds' menu (cards.js) placed against the window's innerWidth, under its
  scrollbar, and with Escape alone of the keys: now inside the page as the row menu
  (cards-model.js menuAt, the page's clientWidth) and with the row menu's keys (utils.js
  menuKeys: the arrows, Home, End, Enter, Space, Escape and Tab, the focus back on its anchor);
  (2) on macOS a Ctrl+click on a grip (a row's, a file's) came as the primary button's press
  and dragged, the menu then refused mid-drag: now it opens the menu and drags nothing (the
  platform as the browser names it, navigator.userAgentData, else navigator.platform). Left:
  the sample selector's list (snav.js `place`) is still placed against innerWidth and
  innerHeight. Done in v584, and every other place that did so: the selector's list by
  cards-model.js menuAt, the composer's pickers (the colour, the palettes', the special
  characters', the alignment's, the fill's) and a card brought into view (cards.js revealBy)
  against the page's clientWidth and clientHeight (utils.js viewport). Left as they are, being no
  placing: the move's scroll at the window's edge (cards.js), SEM's pane at 70 % of the window's
  height, the narrow layout's widths (as the media queries take them). Seen then, done in v585:
  with a window open over the page (its overflow hidden, its scrollbar's room kept,
  scrollbar-gutter) Chromium gives clientWidth as innerWidth, the gutter in it, so a picker of
  the composer at the page's right edge lay over the gutter: viewport takes the page's own box
  (documentElement's getBoundingClientRect), the room left. Done in v585 too (the user's
  decision): the same menu on the other lists whose rows have actions, made generic (utils.js
  `wireRowMenu`: a list's box, its rows' selector and where their items come from; `ctlMenu`:
  the items read off the row's own controls, their names, ticks and disabled states, the red
  last; the trace list's still from `ROW_ACTS`): the Rietveld card's phases (the tick, or the
  standard's choice, the download, the ×, disabled for LaB₆ and during a run), the standard's
  file in XRPD's standard's windows (its ×), GC's Calibration window (a standard's Use, a file's
  ×) and the Projects list (Export .csv, Export .datatreat, Delete, now marked `is-danger` as it
  deletes). It closes as its row leaves the page (a MutationObserver while it is open; the trace
  list's renderer closed it to v584), and a scroll closes it only where it moves its row: a
  scroll event comes a frame after its scroll, so a row scrolled into view by the press closed
  the menu as it opened. Each of the four lists asked for has actions on its rows, so each has
  the menu. Done in v587, the lists left with a × on their rows (the same `wireRowMenu` and
  `ctlMenu`, the × red, `is-danger`, where it was not): XRPD's peaks table (*Remove peak*, a
  sample's card and the standard's window), Iodometry's calibration standards (*Remove standard
  n*), a Custom card's series (*Take {series} out of the plot*), the composer's panels (*Remove
  panel*) and divisions (*Remove this division*, a series of more than one). With them the
  floating rule of a value refused (utils.js flashFieldInvalid) goes on a scroll only where it
  moves its field, as the menu does (`movedSince`, shared: the offsets of the page and of the
  boxes the row or field is in, not its box, which a refused field's shake moves); to v586 the
  scroll that brought the field into view, its event a frame late, took it away at once
  (gcnorm's refusals took their fields into view first; composer.test.mjs's own workaround,
  `inView`, gone in v589: its tests pass without it, test 9 failing without it on v586). Seen
  then, done in v589: a manual peak's row stayed grey with its menu open, its tint's rule more
  specific than the menu's (`tr.peak-row.menu-on`): the peaks' rows' menu rule now in the peak
  table's rules, as specific as the tint and its hover and after them (the row↔peak link, after
  it, still wins, as on any row). Left, with actions of their rows but
  no ×: the composer's series rows (draw, legend, colour, fill: settings, as the trace list's
  colour and name, which its menu leaves out), SEM's groups (the scale, Figure composer, an
  empty one's Remove) and the pickers' own palettes (a × each, in a popup that a press outside
  closes).
- **A helper copied (v582's review, done in v584).** iodo-model.js had its own `width` (a line's
  fields up to its last not empty), textdata.js's to the character: it imports that one.
- **A last cell empty read as a column missing (Custom; GC's alternative export; v582, done).**
  textdata.js readColumns took a file's width as the most common among its lines up to their
  last cell not empty: `x,a,b` over `1,5,7`, `2,5,` and `3,5,` read two columns, its first two
  lines then taken for lines over the data (the header and the first row lost). GC's
  alternative export set its header against its data's width the same way, so an Amount column
  left empty (not n.a.) in most rows set every column a cell off and the file was refused. A
  line whose last cells are empty is now a line of the wider widths its fields reach too
  (textdata.js commonWidth), a separator ending every line still adding no column. DRS's and
  GC's own readers (readTable, readXY) take their columns from the header: not affected.
- **Presets named after an object's own property (v582, done).** The composer's presets
  (figure.js, localStorage) were a plain object keyed by the names typed: one named `__proto__`
  set the list's prototype and was lost on saving, one named `constructor` read the
  prototype's where none was saved (a plot left on it, the preset deleted since, opened with
  Save and Delete on). Read and written as own keys (db.js own, setOwn), as bug 23's maps. No
  other object of the app is keyed by a name typed (the per-plot memory's keys hold a tab's id
  and a `/`).
- **Number arrays as typed arrays.** The patterns, spectra and curves are plain arrays of
  numbers. Chromium stores a frozen one at 16 bytes an element against 8 (measured for
  v518 in Chromium 141: 400 arrays of 5000 doubles, the heap after a GC; the prototype's
  notes, proto/live-tabs-b2/NOTES-drs.md, are in commit fabb05b), which is why v518
  shares them through a registry instead of freezing them. `Float64Array` would hold them
  at 8 bytes, contiguous, and hand them to the workers without conversion. Against: map,
  filter and slice return typed arrays, JSON writes them as objects, so the code that
  builds them and every saved format would change. To take only if memory comes to need
  it. The user decided (v598) to leave it for now.

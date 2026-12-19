# GC fit: the injection pulse from physics — what each element of the chain does, and what the data confirm

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 14b6124, checked out apart.

Research, not part of the app: no app file is changed. The engine is `gc-tcd.js` at v626 (`tcd-7`) with
gc-fragile's harness and gc-starts' analytic start ([../gc-final/README.md](../gc-final/README.md) §8); the
physical shapes are spliced into it by this folder's `scripts/engine.mjs`. The data are the user's 9 run files
(420 chromatograms) and `CALS_filtrato` (21 standards); only aggregates, counts and file names are quoted. The
two instruments as in gc-final: **A** (March, split 2:1, F = 42 mL/min, V/F = 0.357 s) and **B** (November and
the standards, split 1:1, F = 28 mL/min, V/F = 0.536 s), V the 0.25 mL loop, F the flow through the inlet. **The
TCD's makeup was 5 mL/min in A and 0 in B** (the user's, after this study's first version took the downstream side
as the same in both): the cell's flow F_cell is the column's 14 mL/min + 5 in A, + 0 in B. This version tests what
that changes (§2.4–2.5) and revises the conclusions for it; 95 % intervals are a two-stage bootstrap (the files, then
the chromatograms in each). **The method's valve table** (its events, the user's) is taken in by §6: when valve 3
isolates the molsieve and when it puts it back, what the data show at each event, what the stop and the reconnection do.
**The method's parameters** (the user's screenshots of every tab: the inlet, the column, the oven, the detector, the
valves) are taken in by §8, with the carrier argon and the software's gas type nitrogen (a fixed setting): the flows
the EPC shows are nitrogen's, and wherever the physics depends on a flow this version uses argon's real one.

**In short:**
- **The method's parameters, read (§8).** The cylinder is argon and the software is set to nitrogen (it has no pure
  argon: a fixed setting); the head pressure 11.6 psi gauge in constant flow (1.79 atm), the loops at 100 °C, the
  septum purge 0, the gas saver from 2 min, the oven at 40 °C until 300 s, then 10 °C/min. The EPC computes the
  column's flow from its own model of a 45 m × 0.53 mm nitrogen column (that model's head pressure, 11.63 psi, is the
  method's 11.60): through the real PLOT-Q and molsieve, argon takes **about 5.4 mL/min, 0.38 of the 14 shown** (open
  tubes; 7.2 with a 25 µm sieve layer, 11.7 at most at the bare 0.53 mm), and every other stream differs from what is
  shown by its controller's factor: the inlet's total ×1.40 if a thermal sensor meters it, the reference and the
  makeup ×0.79 through restrictors (§8.3; the kinds assumed, a flowmeter checks them). The real column flow explains
  what the shown one could not (inference): §6.2's PLOT-Q clock (k_Q 0.33, not 1.43), the sieve's selectivity (k N₂/O₂
  1.94), S310's width (Golay 0.33 s, fitted 0.22–0.32) and H₂ wider than O₂ (longitudinal diffusion at a low flow). One
  misfit is left: the air peaks' dilution (0.74–0.76) needs 1.3–2.6 mL/min of makeup beside 5.4, not 3.9. A flowmeter
  at the split vent and at the detector's exit measures every real flow (§7, R1).
- **The step at ≈ 305 s is the oven's ramp** (§8.2, measured; the cause inferred): it starts 3.4–3.6 s after the
  program does (300 s) and falls in about 3 s, in every file, with every sample. The detector reads more flow through
  the cell as negative (the sealed molsieve's outflow at each reconnection: −0.8 to −1.1 units per %), so the step is
  +8 to +16 % of the flow, what the ramp's start makes in constant flow (the path's gas expanding out, +3 %; argon off
  the sieve's layer; the pressure ahead of a lagging column). The climb after it (0.22–0.24 units/s in all ten files,
  A/B 0.94) falls to 0.16–0.32 of itself when valve 3 isolates the molsieve at 480 s: what the warming sieve releases,
  not the flow. The gas saver leaves nothing at 120 s (≤ 0.3–0.6 units). Inside the fit's window the ramp moves S310 by
  ≤ 0.07 s and compresses O₂'s rear by ≤ 1 %: nothing for the slow tails or the overload reading (§8.6).
- **τ1 is the fully stirred loop, if the inlet meters argon thermally** (§8.4, inference). At 1.79 atm and 100 °C a
  stirred loop washes out in 1.43 V/F_real, which is 1.02 V/F as shown with argon's ×1.40: H₂'s τ1 (0.94–1.08) is it,
  O₂'s 0.70–0.96 of it. A plug (0.57 V/F wide, variance 0.03 (V/F)²) cannot make an exponential of variance (V/F)². The
  prior ln τ1 ~ N(ln V/F, 0.1), F as the method shows it, stays as an empirical prior; tcd-8 needs the loop's volume
  and the inlet's flow as shown, no loop temperature or inlet pressure.
- **The unswept septum region acts as a diffusive pocket** (§8.5). It takes H₂ 4.1 times more than O₂ and gives O₂
  back 4.1 times slower: H₂'s 3.0–3.3 s tail in B predicts an O₂ tail of 12–14 s and 2.2 %, and the O₂ standards show
  one, 13 s and 1.0–1.5 %, proportional to the load (measured; the pocket inferred). Its weight follows 1/F (×1.5 from
  A to B, H₂'s ×1.39–1.55), its time does not (H₂'s τ2 ×1.27–1.47): part of H₂'s slow tail, not all of its change.
- **Valve 3 stops the molsieve from 126 to 216 s, with the permanent gases in it** (§6). The time axis is the run's:
  valve 3's switches show at 0, 48, 126, 216, 480 and 1170 s in all 439 chromatograms (March, November, the standards
  alike), within one sample of the table; "off" is the molsieve in line. The sample's O₂ and N₂ had crossed valve 3
  only ≈ 8 s before 126 s (H₂ 8–22 s at the real flow), so the bands sit in the molsieve's first 5–25 % during the 90 s
  stop; nothing is cut at 126 s beyond ≈ 0.1–0.2 % of H₂'s area, and valve 2 (60.6 s, 72 s) leaves no trace at the
  detector. At the real flow the stop adds a Gaussian by diffusion, H₂ 0.066–0.078 s², O₂ 0.019 s² (0.025–0.036 and
  0.007 at 14 mL/min), the same in A and B; the pressure evens out in 10 s and the reconnection moves every band
  2.2–2.4 s earlier as a whole (≤ 0.003 s across a band). So the stop explains 36–49 % of H₂'s excess σ² over O₂'s,
  nothing of the growth from A to B, and not the 1–2 s core.
- **S310 is air gathered at valve 3 while the molsieve is isolated: its O₂** (§6.1, inference the data support from four
  sides). Every reconnection releases a pair: S310 and a peak at 340 s (S340) after 216 s, 7.7–8.4 s behind the
  sample's O₂ and N₂ (the same lag for both: a release at the molsieve's inlet), N₂/O₂ in area 3.2–3.3 (air 3.73 by
  moles), both diluted by the makeup (A/B 0.75, 0.77), not the sample's; the 0–48 s isolation's pair at 233 and 265 s,
  0.45–0.61 of it (48/90 = 0.53), and the 480–1170 s isolation's at 1243–1245 s, 3–6 times it (7.7 in proportion).
  About 2.5 nL of O₂ per 90 s (8 nL/min of air), 1.5 ppm when the column flows at its real 5.4 mL/min.
- **From A to B two flows change, not one** (§1, §2.4). The inlet's, 42 → 28 mL/min as shown, stretches the loop's and
  the VI's times ×1.5, whatever argon's factor; the cell's stretches the cell's, the makeup tee's and any volume it
  sweeps ×1.32–1.35 by S310's dilution (19/14 = 1.36 as shown); and the TCD, a concentration detector, gives A 0.74–0.76
  of B's area for the same moles. The two stretches differ by 10 %: one A → B comparison tells them apart only for an
  element measured to a few per cent, or with a control that passes one side alone.
- **S310 is that control: a species that passes the cell and not the injector** (§2.5). Its area A/B is 0.74–0.76
  [0.67, 0.81], the cell's dilution (undiluted, 1, is out); it does not follow the sample (ρ with O₂'s area −0.18 to
  0.13; its τ1 does not stretch, ×0.94–1.08); the baseline step at 305 s, the oven's flow rise, goes 0.70 [0.60, 0.95]
  without the fits' prior (0.84–0.91 with it). So the downstream side is not the same in A and B, and S310's invariance
  never showed that it was: what S310 shows is that the cell's flow changes nothing visible there but the areas. In its
  core, no exponential stretched (any stirred volume at the cell ≤ 20–41 µL; the gases' washout put there costs 440
  noise units) and no Gaussian added beyond 0.019 s². It controls what lies between valve 3 and the cell, the
  molsieve's moving part included (S310 is O₂ released at the molsieve's inlet at 216 s, §6.1), not anything upstream
  of valve 3, nor the stop.
- **The injection's exponential washout stays the loop's: τ1 ≈ V/F, the inlet's flow** (§2.4, §3.2, §8.4). H₂'s τ1 is
  V/F in both series (0.98–1.04 V/F in A, 1.01–1.08 in B, fits without a prior: a 0.24–0.27 mL loop; at the cell it
  would be 0.11–0.13 mL, 30–40 times the cell and 3–6 times S310's bound) and stretches ×1.46–1.66 (95 % lower bounds
  1.34–1.50). O₂'s change alone cannot tell the inlet from the cell (its stretch r = 1.35–1.41 [1.19, 2.54], ×19/14
  and ×1.5 within 3 noise units); placed at the inlet by S310, its stretched part is 0.60–0.61 V/F [0.55, 0.87]: O₂'s
  washout is shorter than H₂'s, as a partly stirred loop gives (§3.2). The first version read O₂'s change as
  exactly V/F's exponential from its moments alone; with a Gaussian allowed to change too, that reading does not
  hold (§2.3–2.4).
- **σ grows from A to B, and not from the makeup** (§2.4–2.5). O₂'s peak gains a Gaussian of 0.045–0.060 s² [0.039,
  0.069] (O₂'s standards against B's runs, the same hardware: 0.000–0.002), S310's 0.005–0.008 [−0.008, 0.019]: the
  cell's side, which S310 shares, adds at most 0.02 s². One Δσ² for every peak is out (in v626's fits O₂ 0.058
  [0.046, 0.068] s², S310 0.017 [0.008, 0.025]); one factor for every σ (×1.10–1.14 in v626's fits) fits, the pulse
  shapes' fits do not say. The makeup's swept volumes add ≤ 0.004 s² (the cell 0.011 → 0.015 s, a stirred 20 µL
  0.063 → 0.086 s); the data system's filter is the same (σ_h 0.19–0.20 s, the noise's high frequencies unchanged).
  At least half of O₂'s broadening sits upstream of where S310 joins, the molsieve's inlet: in the PLOT-Q, the VI or
  the injection (S310 crosses the moving molsieve as the sample's O₂ does; the stop is the same in A and B, §6.3); the
  hardware's log since March has to say which (§7: R5, E9).
- **H₂'s slow tail cannot be placed between the two flows** (§3.2). Its weight ×1.39–1.55 [1.09, 1.84] and its time
  ×1.27–1.47 [1.19, 1.70] from A to B hold ×1.36 and ×1.5 alike. Not a gas-blind volume at the cell (S310's slow
  fraction is lighter in B, ×0.84–0.90 [0.75, 1.00]); an F-scaled slow volume upstream, or a pocket at the column's
  end that the makeup swept in A and that empties by diffusion in B (H₂ diffuses 4.1 times faster than O₂), remain;
  the unswept septum region is the first of the upstream kind (§8.5). The H₂ standards (B, no makeup) carry B's tail.
- **The concentration response follows the makeup, as far as March's calibration says** (§2.5). A's H₂ area per %mol
  is 0.455 [0.42, 0.46] of B's, against 0.50 for the split (2/3, whatever argon's factor) and S310's dilution (0.491
  with the dilution as shown) and 0.667 for the split alone; O₂ has %mol in B only. A calibration holds for the makeup
  it was made with (§5).
- **The loop's own hydrodynamics predict a plug, not that exponential** (§1). At these flows the loop is deep in
  the Taylor–Aris regime (radial diffusion 6–880 times faster than the flush, Pe 80–17 000): it would deliver a
  rectangle of width V/F with edges of 0.005–0.23 s, whose variance (≤ 0.024 s²) the data cannot see beside the
  column's σ² ≈ 0.2–0.4 s². Laminar segregated flow (flat, then τ²/4t²) is excluded for the same reason, and the
  0.19 min connection leaves nothing behind. **Something stirs the loop's content as it leaves**: the only
  element of the chain that can is the switch itself (re-pressurising the loop from about 1 atm to the inlet's
  1.79 atm takes 0.16 mL of carrier in a surge, 0.45 V/F as shown; the detector sees no trace of it, §6.1); the VI's
  35 µL (0.05–0.18 s) is too small. With the method's numbers the stirred loop's own τ is what H₂'s τ1 is (§8.4).
- **Physics alone does not make the peak** (§3.3). The shape the known hardware predicts, the washout ⊗ the
  Gaussian ⊗ a slow fraction, fits B at χ²ᵣ 5.6 (23 parameters a window); with the washout cut where it ends
  (26) at 3.97 and the large O₂ standards at 61–92 (v626 2.57 and 3.5–4.5, `p2d` 2.22); two stirred volumes in
  series fit no better (3.85; 142–151). The data need a non-Gaussian core of 1–2 s that no element of the known
  chain explains (its width does not follow F, gc-final §3.1), valve 3's stop and reconnection included (§6.3).
- **O₂'s short τ1 and its rear growing with load are the column's, not the injection's** (§3.2): in the O₂
  standards the slow fraction w grows with the area (ρ 0.84–0.88) while τ1 shortens (ρ −0.79 to −0.89), with the
  front sharpening and the rear lengthening model-free (gc-fragile load.md §1.3): a convex isotherm on the column
  (overload), which a fixed shape splits into a shorter τ1 and a heavier slow fraction. In the runs O₂'s τ1 does not
  follow the area (d ln τ1/d ln A ≤ 0.18).
- **The recommended shape does not change** (§3.4): `p2d`'s structure read physically, an empirical core pulse (not
  the injection's) ⊗ the Gaussian σ ⊗ the injection's washout Exp(τ1) with its soft prior ln τ1 ~ N(ln V/F, 0.1) for
  every peak with a gas ⊗ the slow fraction; one shape for every peak, no coupling between peaks. The washout it ties
  to V/F is the inlet's, so the makeup enters no prior; the σ broadening and H₂'s slow tail give no rule from either
  flow; the prior is empirical in the flows the method shows (§8.4). With gc-p2d-speed's exact speed-ups it costs ×1.40 of v626's time (the run files ×1.62), within the user's ×2
  ([../gc-p2d-speed/README.md](../gc-p2d-speed/README.md)).

## 1. The chain, element by element (`scripts/chain.mjs`)

The plumbing (the user's): Ar EPC → valve 2 (10-port, two 0.25 mL loops) → Back Volatiles Interface (split, no
liner) → HP-PLOT-Q 15 m × 0.53 mm → valve 3 (molsieve 5A 30 m × 0.53 mm in line, or a restrictor) → TCD. The
unknowns are taken over ranges: the loop's tubing (ID 0.51–2.16 mm), its temperature (25–150 °C), the oven
(35–100 °C), the VI (100–250 °C), the inlet pressure (1.63–1.82 atm with PLOT-Q alone, 2.57–2.98 atm with the
molsieve in line, from compressible Poiseuille flow of 14 mL/min of Ar), the detector's (150–250 °C). The TCD's
makeup is known: 5 mL/min in A, 0 in B. **The method's parameters (§8) have since made these ranges values**: the loop
at 100 °C, the oven at 40 °C until 300 s, the VI and the detector at 250 °C, the head pressure 1.79 atm in constant
flow; and they show the column's real flow to be about 5.4 mL/min of argon, not 14 (§8.3). The table is kept as first
computed; its rows on the loop, the switch and the columns are read again by §8.4 and §6.3.
Diffusion coefficients by Fuller, Ensley and Giddings: H₂–Ar 0.823, O₂–Ar 0.200 cm²/s at 25 °C and 1 atm (Marrero
and Mason's recommended values 0.83 and 0.20).

| element | functional form | time scale, A / B | scales with | what the data say |
|---|---|---:|---|---|
| loop, Taylor–Aris (D·t/r² = 6–880 ≫ 1, Pe 80–17 000) | a plug of the sample's moles: rectangle of width V/F·(p_fill/1 atm)(298 K/T_loop), erf edges σ_t | width 0.25–0.36 / 0.38–0.54 s; edges 0.005–0.13 / 0.007–0.23 s | F (inlet) | invisible: its variance ≤ 0.024 s² beside σ² 0.2–0.4 s²; O₂'s A→B change leaves ≤ 0.01–0.03 s² for it |
| loop, laminar without diffusion | flat to τ/2, then τ²/(4t²) (a t⁻² tail) | τ 0.41–1.07 / 0.61–1.60 s; 0.9–3.5 % left at 11.4 s | F | excluded: radial diffusion is 6–880 times faster than the flush |
| loop, stirred | e^(−t/τ), τ = V/F·(p_loop/1 atm)(298 K/T_loop) | 0.41–1.07 / 0.61–1.60 s (1.15–3.0 V/F) | F | **an exponential washout of τ ≈ V/F is what the data show** (§2.3); with the method's 1.79 atm and 100 °C, 1.43 V/F_real: 1.02 V/F as shown with argon's thermal-sensor factor, H₂'s τ1 (§8.4) |
| Dean flow in a coil (radius 1 cm) | secondary vortices: less Taylor dispersion | De 5–20 | — | does not turn the plug into a washout |
| valve 2's rotor | a ramp in time | ~0.05–0.2 s (assumed, typical pneumatic rotor) | — | invisible (variance ≤ 0.003 s²) |
| valve 2: re-pressurising the loop | a surge of 0.16–0.50 mL (std) into a loop at ≈ 1 atm | 0.22–0.71 / 0.34–1.06 s at F; 0.34–1.06 / 0.67–2.12 s at F − F_col | F | the only element able to stir the loop's content; with the method's numbers 0.16 mL, 0.45 V/F as shown (§8.4) |
| VI's volume (35 µL) | e^(−t/τ_VI) | 0.05–0.12 / 0.07–0.18 s (0.13–0.33 V/F) | F | small; O₂'s skewness 1.7–1.8 (< 2) leaves room for it |
| the split | the column takes F_col/F of what passes | 1/3 / 1/2 | areas | — |
| column (PLOT-Q, molsieve) | Gaussian (Golay), adsorption tails | Golay's gas phase with the timetable (injection at 60.6 s, the molsieve stopped 126–216 s, §6.3): σ H₂ 0.45–0.50, O₂ 0.70–0.74, S310 0.56–0.59 s with the filter (continuous elution over 287 and 302 s: 0.86, 1.56 s) | gas, not F | fitted σ H₂ 0.44–0.63 s, O₂ 0.32–0.51 s, S310 0.22–0.32 s: O₂ narrower than H₂, and S310 (O₂ through the molsieve alone) narrower than Golay by ≥ 3× in σ²: the open tube's gas-phase term does not describe this molsieve (§6.3); a non-Gaussian core, downstream; the large O₂ standards' load-dependent rear |
| valve 3: the molsieve stopped, 126–216 s (§6) | longitudinal diffusion, σ² = 2·D₁·p̄·t·(1 + k)/u₀²; the pressure evens out (sealed), then the surge at the reconnection | at 40 °C, 14 / 5.4 mL/min (§6.3): H₂ 0.025–0.036 / 0.066–0.078, O₂ 0.007 / 0.019 s²; even within 1 % in 8.7 / 10 s; every band 1.6–1.9 / 2.2–2.4 s earlier, ≤ 0.004 s across a band | gas (∝ D), not F | the same in A and B: 36–49 % of H₂'s excess over O₂ in σ² at the real flow, none of the growth A → B, no core |
| TCD cell (3.5 µL), swept by the column's 14 mL/min + the makeup (5 in A, 0 in B) | e^(−t/τ_cell); a concentration detector: the area ∝ moles/F_cell | 0.011 / 0.015 s | the cell's flow (×19/14) | invisible in time (Δvar 10⁻⁴ s²); in the areas S310's A/B 0.74–0.76, the dilution 14/19 (§2.5) |
| the column's end and the makeup's tee | a stirred volume (V/F_cell); with no makeup, an unswept pocket emptying by diffusion | a stirred 20 µL: 0.063 / 0.086 s (Δvar 0.003 s²) | the cell's flow; diffusion in B | a stirred one ≤ 20–41 µL (S310, §2.4); a pocket, D-weighted, is a candidate for H₂'s slow tail (§3.2) |
| data system's filter (5 Hz) | symmetric FIR: lag correlations 0.80, 0.40, 0.08 (the user's clean stretches) | σ_h 0.19 (a [1, 2, 2, 1] filter) – 0.21 s (Gaussian) | — | part of σ; a single-pole filter (ρ 0.64, 0.51 at lags 2, 3) is rejected; the same in A, B and the standards (σ_h 0.19–0.20 s, §2.5) |
| the 0.19 min connection (valve 2 on at 60.6 s, off at 72 s) | a cut at 11.4 s | plug: nothing left; stirred: 10⁻¹³ / 10⁻⁹ | — | none; neither switch shows at the detector (≤ 0.6–0.7 units in the median chromatograms, §6.1) |
| S310 (O₂ of air gathered at valve 3 while the molsieve is isolated, released into it at 216 s: §6.1) | the moving molsieve (94 s), valve 3 → TCD | σ 0.22–0.32 s, τ1 0.14–0.20 s | not F; its area the cell's flow | bounds the molsieve's moving part and the detector: σ ≤ 0.32, τ ≤ 0.2 s; from A to B, in its core, no exponential stretched and a Gaussian ≤ 0.019 s² (§2.4) |

## 2. The pulse recovered from the data (`scripts/lib.mjs`, `recover.mjs`, `transfer.mjs`, `kernel.mjs`, `scaling.mjs`, `synth.mjs`)

**The tool.** Each peak isolated from a free fit's own model (the window less its baseline, its step and the other
peaks; `p2c`'s fits, gc-final's best known minimum in 384 of 441 windows; v626's for the check), normalised by its fitted
area, and the chromatograms of a stack fitted together as a **free non-negative histogram** (bins of 0.1 s over
−4 … +13 s for H₂, −4 … +11 s for O₂, −2 … +4 s for S310) ⊗ a kernel, by non-negative least squares (Lawson and
Hanson) with a light penalty on second differences (the largest that costs ≤ 11 × χ²ᵣ in χ², four in the units of
the detector's correlated noise); each chromatogram's shift, scale and offset refitted (alignment to a fraction of
a sample). The stacks: A's and B's runs (B's H₂ below 3 000 in area, to keep the stacks at comparable S/N; B's
large H₂ apart), the H₂ standards, the O₂ standards (small: 1 400–4 600; large: 96 500), S310 in A and B.

**The pulse–σ degeneracy**, handled three ways instead of fixing σ:
- **σ_max**: the widest Gaussian kernel a free histogram still fits (how much of the peak may be Gaussian);
- **τ_max**: the longest exponential a free histogram still takes as a factor (kernel G 0.2 s ⊗ Exp(τ)): the
  slowest exponential decay the peak contains — convolution commutes, so wherever it sits in the chain;
- **the transfer kernel**: one stack as the other's recovered pulse ⊗ a free non-negative kernel, whose
  cumulants are what the change adds (a Gaussian adds only variance; an element of time scale ∝ 1/F adds 1.25
  times its variance and 2.375 times its third cumulant from A to B). The third and higher cumulants are σ-free;
- **the parametric transfer** (§2.4): the same with a kernel of the elements under test (an exponential stretched
  by r, a Gaussian, a slow fraction), whose r says which flow the element follows (×1.5 the inlet's, ×19/14 the
  cell's).

**Synthetic check** (`synth.mjs`: stacks of 80 peaks at the runs' areas and noise, correlated as the detector's):
σ_max returns the true σ (0.45, 0.50, 0.60); τ_max the true τ1 to the grid's 0.05 s when the second tail is light
(w2 ≤ 0.06), and τ1 + 0.05–0.10 s with a tail as heavy as H₂'s (w2 0.11, τ2 3.2 s); the transfer kernel reads an
exponential stretched 0.357 → 0.536 s as 0.157 s², 0.212 s³ (predicted 0.160, 0.217) and a Gaussian change of
+0.100 s² as 0.100 s², 0.000 s³. The parametric transfer (stacks of 120) reads an exponential stretched ×1.5 from
0.357 s as r 1.49, τA 0.369 s, and ×19/14 from 0.400 s as r 1.36, τA 0.390 s, the wrong flow's model worse by 590
and 1 056 noise units; a Gaussian of +0.03 s² beside the stretch as 0.030 s²; no change as r 1.00.

### 2.1–2.2 Each stack (`recover.mjs`)

Each stack's first row: the histogram with the kernel the Gaussian 0.2 s (the detector's own filter); its second
row: with the washout Exp(V/F) taken out too (Exp(τ_max) where τ_max is shorter). The profiles are the recovered
histograms, smoothed by the penalty, every 0.2 s from −2 s of the stack's alignment, in % of their top.

| stack | n | χ²ᵣ | V/F (s) | σ_max (s) | τ_max (s; V/F) | kernel | var (s²) | κ₃ (s³) | 10 % → apex (s) | apex → 50 / 10 / 5 % (s) | 10 %: behind / in front | profile every 0.2 s from −2 s (% of the top) |
|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---:|---:|---|
| H2 A | 108 | 2.91 | 0.357 | 0.50 | 0.50; 1.40 | G 0.2 | 1.097 | 3.976 | 1.25 | 0.85 / 1.65 / 2.05 | 1.32 | 0 1 3 7 16 29 48 68 87 98 99 92 77 61 44 31 20 13 9 6 4 3 2 2 2 2 1 1 1 1 1 1 1 1 0 0 1 1 0 0 0 0 0 0 0 0 |
|  |  |  |  |  |  | G 0.2 ⊗ Exp 0.357 | 0.974 | 3.973 | 1.15 | 0.75 / 1.35 / 1.55 | 1.17 | 0 2 7 16 31 51 73 91 100 96 81 62 43 26 15 8 5 3 2 2 2 1 1 1 2 1 1 1 1 0 1 1 0 0 0 0 1 1 0 0 0 0 0 1 0 0 |
| H2 B | 80 | 3.30 | 0.536 | 0.65 | 0.75; 1.40 | G 0.2 | 1.936 | 7.105 | 1.55 | 1.05 / 2.35 / 2.95 | 1.52 | 2 5 10 19 31 46 63 79 92 99 99 94 86 74 62 50 39 31 23 18 13 10 8 6 5 4 4 3 3 2 2 2 2 2 2 2 2 1 1 1 1 1 1 1 1 1 |
|  |  |  |  |  |  | G 0.2 ⊗ Exp 0.536 | 1.876 | 9.278 | 1.35 | 0.85 / 1.75 / 2.15 | 1.30 | 6 13 24 39 57 75 90 99 99 90 77 62 48 35 24 16 11 8 5 4 3 3 2 2 3 2 1 1 2 2 2 2 1 1 1 1 1 1 1 1 1 1 1 1 0 0 |
| H2 B large | 131 | 9.52 | 0.536 | 0.55 | 0.70; 1.31 | G 0.2 | 2.059 | 8.782 | 1.45 | 1.05 / 2.35 / 2.95 | 1.62 | 2 5 10 18 30 46 63 79 91 99 100 95 86 75 62 50 39 30 23 18 13 10 8 6 5 4 4 3 3 3 2 2 2 2 2 1 1 1 1 1 1 1 1 1 1 1 |
|  |  |  |  |  |  | G 0.2 ⊗ Exp 0.536 | 1.867 | 9.540 | 1.35 | 0.85 / 1.75 / 2.15 | 1.30 | 6 13 23 38 56 75 90 99 99 92 79 64 48 35 24 16 11 7 5 4 3 3 2 2 2 2 2 2 2 2 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 |
| H2 std | 3 | 6.69 | 0.536 | 0.60 | 0.65; 1.21 | G 0.2 | 1.902 | 8.830 | 1.35 | 0.95 / 2.05 / 2.65 | 1.52 | 1 2 6 12 22 36 54 72 88 98 100 93 82 67 53 41 31 23 17 12 9 7 6 5 4 3 3 2 2 2 2 2 2 1 1 1 1 1 1 1 1 1 1 1 1 1 |
|  |  |  |  |  |  | G 0.2 ⊗ Exp 0.536 | 1.712 | 9.619 | 1.15 | 0.75 / 1.45 / 1.75 | 1.26 | 3 7 14 26 43 64 83 97 100 92 75 55 37 23 14 8 5 3 3 2 2 2 2 2 2 1 1 1 1 1 1 1 1 1 1 1 1 1 1 0 1 1 1 0 0 0 |
| O2 A | 119 | 2.68 | 0.357 | 0.45 | 0.40; 1.12 | G 0.2 | 0.738 | 2.688 | 0.95 | 0.65 / 1.35 / 1.65 | 1.42 | 0 0 0 1 4 12 27 51 78 96 99 86 65 43 27 17 10 7 5 3 2 2 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 |
|  |  |  |  |  |  | G 0.2 ⊗ Exp 0.357 | 0.933 | 5.804 | 0.95 | 0.45 / 0.85 / 0.95 | 0.89 | 0 0 1 3 10 26 51 81 99 95 72 43 20 7 3 2 2 2 1 1 1 1 1 1 1 1 0 0 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 |
| O2 B | 300 | 2.35 | 0.536 | 0.50 | 0.50; 0.93 | G 0.2 | 0.858 | 2.592 | 1.05 | 0.75 / 1.65 / 2.05 | 1.57 | 0 1 1 4 10 22 40 62 84 97 100 90 74 56 40 27 19 13 9 6 4 3 3 2 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 |
|  |  |  |  |  |  | G 0.2 ⊗ Exp 0.500 | 0.867 | 5.198 | 1.05 | 0.55 / 0.95 / 1.15 | 0.90 | 1 1 4 11 24 45 70 92 100 91 69 43 22 9 3 1 1 1 1 1 1 1 1 0 0 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 |
| O2 std small | 6 | 3.24 | 0.536 | 0.50 | 0.50; 0.93 | G 0.2 | 0.750 | 1.730 | 1.05 | 0.75 / 1.65 / 2.15 | 1.57 | 0 0 1 4 10 21 39 62 83 97 100 91 74 56 40 27 19 13 9 7 5 4 3 2 2 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 |
|  |  |  |  |  |  | G 0.2 ⊗ Exp 0.500 | 0.523 | 1.751 | 1.05 | 0.55 / 0.95 / 1.15 | 0.90 | 0 1 4 10 23 45 71 92 100 91 69 44 22 9 3 1 1 1 1 1 1 1 1 1 1 1 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 |
| O2 std large | 3 | 35.38 | 0.536 | 0.45 | 0.50; 0.93 | G 0.2 | 0.637 | 0.858 | 1.05 | 0.75 / 1.65 / 2.15 | 1.57 | 0 0 1 3 8 20 38 61 83 98 99 91 75 57 41 29 20 14 10 7 5 4 3 2 2 2 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 |
|  |  |  |  |  |  | G 0.2 ⊗ Exp 0.500 | 0.393 | 0.670 | 0.95 | 0.55 / 1.05 / 1.15 | 1.11 | 0 1 3 9 22 43 70 92 100 90 68 44 24 11 4 2 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 |
| S310 A | 104 | 3.04 | 0.357 | 0.35 | 0.40; 1.12 | G 0.2 | 1.630 | 3.695 | 0.45 | 0.45 / 0.75 / 0.95 | 1.67 | 0 0 0 0 0 0 0 6 65 96 100 79 41 15 5 3 0 0 0 0 0 5 4 4 6 4 |
| S310 B | 291 | 2.36 | 0.536 | 0.35 | 0.25; 0.47 | G 0.2 | 0.749 | 2.164 | 0.65 | 0.35 / 0.75 / 0.85 | 1.15 | 0 0 0 0 0 0 0 24 63 93 100 78 44 22 6 0 0 0 0 0 0 0 0 0 0 0 |

- **How much is Gaussian:** σ_max 0.45–0.50 s for O₂, 0.50–0.65 s for H₂, 0.35 s for S310. A free histogram ⊗ a
  wider Gaussian no longer fits: the rest is the pulse (the washout, the core, the tails), whatever σ the fits
  choose inside that bound (the fits' σ–pulse trade, gc-fragile).
- **The slowest exponential scales with F.** H₂: 0.50 s in A, 0.75 s in B, **1.40 V/F in both**; O₂: 0.40 and
  0.50 s (1.12 and 0.93 V/F); S310 does not scale (0.40 s in A, 0.25 s in B). With H₂'s heavy tail τ_max reads
  0.05–0.10 s above the true washout (`synth.mjs`): H₂'s washout is then 1.2–1.3 V/F, O₂'s 0.9–1.1.
- **What is left after the washout:** O₂'s core is symmetric (its 10 % points 0.89–0.90 behind against in front,
  1.11 in the large standards) and Gaussian to about ±1 % in σ² over ±1.2 s, with a shelf of 1–2 % of its top out
  to 3–4 s (the slow fraction); H₂'s keeps a rear skew in every stack (1.17–1.30, the standards 1.26) and a heavier
  shelf. The runs' H₂ core is wider than the standards' (§2.3).

### 2.3 What changes from A to B (`transfer.mjs`)

| from → to | kernel χ²ᵣ | var (s²) | κ₃ (s³) | kernel every 0.1 s (% of its top) | if one element stretched ×1.5: var, κ₃ in A; τ from each; skewness |
|---|---:|---:|---:|---|---:|
| H2 A → H2 B | 3.40 | 0.451 | 0.645 | 0 0 0 0 0 0 0 17 50 79 96 100 99 98 100 100 95 84 66 47 31 21 19 22 27 30 28 21 12 4 0 0 0 0 0 2 7 9 6 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 10 | 0.361, 0.271; 0.601, 0.514; 1.25 |
| O2 A → O2 B | 2.37 | 0.170 | 0.198 | 1 0 0 0 0 0 0 0 2 13 33 57 80 95 100 94 80 62 43 26 15 8 6 6 6 6 4 2 1 0 0 0 0 1 2 2 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 | 0.136, 0.083; 0.368, 0.347; 1.67 |
| S310 A → S310 B | 2.51 | 0.030 | 0.002 | 0 0 0 0 0 0 0 0 0 0 0 12 46 81 100 95 71 39 13 1 0 1 2 0 0 0 0 0 0 0 0 0 0 0 0 | 0.024, 0.001; 0.156, 0.081; 0.28 |
| H2 std → H2 B | 3.32 | 0.176 | 0.175 | 0 0 0 0 0 0 0 0 0 9 37 70 94 100 88 65 40 21 12 12 17 23 24 19 11 4 0 0 0 0 0 0 0 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 | — |
| H2 std → H2 B large | 10.62 | 0.169 | 0.167 | 0 0 0 0 0 0 0 0 0 0 0 0 100 4 0 0 0 0 22 36 0 0 0 0 0 0 0 2 2 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 | — |
| H2 B → H2 B large | 72.65 | 0.008 | 0.020 | 0 0 0 0 0 0 0 0 0 0 0 0 0 0 70 100 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 | — |
| O2 std small → O2 B | 2.40 | 0.028 | 0.089 | 0 0 0 0 0 0 0 0 0 0 0 0 0 0 100 85 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 | — |
| O2 std small → O2 std large | 6883.36 | 0.017 | 0.027 | 0 0 0 0 0 0 0 0 0 0 0 0 0 0 70 100 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 | — |

(Isolated from v626's fits instead of `p2c`'s: H₂ A → B 0.452 s², 0.647 s³; O₂ A → B 0.191, 0.259; S310 0.027, 0.001;
the standards and loads within 0.005 s² and 0.01 s³ of these.)

- **O₂: the moments of an exponential of τ = V/F stretched ×1.5, but not only those.** The kernel's variance and
  third cumulant are that stretch's within 6–19 % and −9 to +19 % (synthetic check: 2 %), and either one alone puts
  a single stretched element at τ = 0.35–0.39 s in A, V/F = 0.357 s. That reading took the change as one element; with
  the makeup a Gaussian may change as well, and two moments cannot split the two: the parametric kernel (§2.4) finds a
  shorter stretched exponential (0.60–0.61 V/F) beside a Gaussian of 0.05 s². A rectangle of width V/F would add
  0.013 s² and no third cumulant.
- **S310: a narrow symmetric kernel over its whole window** (0.03 s², 0.00 s³), which the first version read as an
  identical downstream side. It is not one: S310's area carries the makeup's dilution (§2.5), and in its core S310 widens by a
  Gaussian of 0.005–0.008 s², at most 0.019 (§2.4); the 0.03 s² here also holds the tails, A's S310 carrying a shelf
  of 4–6 % of its top 2.2–3 s after its apex that B's lacks.
- **H₂ changes by more**: 0.45 s² and 0.65 s³, 2.8–3.0 times the exponential's. Part of it is H₂'s slow tail,
  which also grows ×1.4–1.5 (§3.2); part is H₂-specific and not about F at all: **the H₂ standards differ
  from B's runs at the same F** by 0.17–0.18 s² and 0.17–0.18 s³ (O₂'s small standards against B's runs:
  0.03 s², a spike; B's small against B's large H₂ runs: 0.006–0.008 s², no load effect): the runs' H₂ is
  broader than the standards', its core and its shelf (§2.2).
- The large stacks fit their kernels at χ²ᵣ 10–73 and the large O₂ standards against the small ones at 6 900:
  at 10⁴ times the noise a kernel cannot draw what changes there (O₂'s front sharpens with the load, and a
  convolution can only widen); their moments are still the change's size.

### 2.4 Which flow each element follows (`kernel.mjs`, `scaling.mjs`)

With the makeup, A → B is two stretches: ×1.5 for what the inlet's flow sweeps, ×19/14 for what the cell's sweeps.
An exponential element stretched by r is, as a transfer kernel, **(1/r)·δ + (1 − 1/r)·Exp(τB)** (the partial fractions
of Exp(τB)/Exp(τA), τB = r·τA): its weight says r and its length τB, so a kernel can say which flow an element follows
where two moments cannot. `kernel.mjs` fits B's stack as A's recovered pulse ⊗ δ(t − μ) ⊗ G(Δσ²) ⊗ that bracket ⊗ a
slow fraction added, (1 − w)δ + w·Exp(c) with c ≥ 1.5 s, under five models: **inlet** (r 1.5, τA = V/F), **inlet,
τA free**, **cell** (r 19/14, τA free: a stirred volume of τA × 19 mL/min at the cell), **free** (r and τA), **none**
(r = 1). S310 is read in its core (≤ 1.8 s after its apex, no slow fraction), A's shelf at 2.2–3 s being absent from
B's; there, also the gases' washout as a stirred volume at the cell (**cell, τA = V/F**), which S310 would then carry
too.
Δχ² against the free model (S310: against none) in the units of the detector's correlated noise (÷ 2.75); 95 %
intervals from 60 two-stage bootstrap draws (A's pulse and B's equations redone, the alignment kept). Isolated from
`p2c`'s fits; v626's in the text.

| pair | model | Δχ² (noise units) | r | τA (s) | τA / V/F | Δσ² (s²) |
|---|---|---:|---:|---:|---:|---:|
| O₂ A → B | inlet | 1151 [287, 1774] | 1.5 | 0.357 | 1 | 0.046 [0.039, 0.049] |
|  | inlet, τA free | 1.2 [−0.9, 365] | 1.5 | 0.218 [0.197, 0.312] | 0.61 | 0.055 [0.041, 0.061] |
|  | cell | 0.8 [−0.0, 164] | 19/14 | 0.274 [0.240, 0.540] | 0.77 | 0.059 [0.048, 0.065] |
|  | free | 0 | 1.41 [1.23, 2.54] | 0.247 [0.100, 0.664] | 0.69 | 0.057 [0.045, 0.064] |
|  | none | 1065 [430, 4753] | 1 | — | — | 0.083 [0.076, 0.088] |
| S310 A → B, core | none | 0 | 1 | — | — | 0.008 [−0.008, 0.019] |
|  | free | 0.0 [−0.0, 0.0] | 1.00 [1.00, 1.04] | — | — | 0.008 [−0.008, 0.019] |
|  | cell | 0.0 [−0.7, 0.1] | 19/14 | 0.015 [0.015, 0.063] | — | 0.007 [−0.008, 0.018] |
|  | cell, τA = V/F | 443 [245, 646] | 19/14 | 0.357 | — | −0.013 [−0.027, −0.003] |
| H₂ A → B | inlet | 553 [63, 1605] | 1.5 | 0.357 | 1 | 0.145 [0.134, 0.159] |
|  | inlet, τA free | 423 [53, 1347] | 1.5 | 0.459 [0.351, 0.476] | 1.28 | 0.147 [0.136, 0.152] |
|  | cell | 692 [83, 1913] | 19/14 | 0.474 [0.407, 0.572] | 1.33 | 0.156 [0.145, 0.168] |
|  | free | 0 | 3.00 (its bound) | 0.183 [0.158, 0.198] | 0.51 | 0.093 [0.077, 0.102] |
| H₂ std → H₂ B (the same hardware) | free; none | 0; 678 [195, 1246] | 3.00 (its bound) | 0.128 [0.117, 0.139] | — | 0.040 [0.025, 0.052] |
| O₂ std small → O₂ B (the same hardware) | free; none | 0; 0.5 [−0.3, 31] | 1.03 [1.00, 1.17] | — | — | 0.000 [−0.007, 0.006] |

O₂'s fit with r held (Δχ² against the free model, noise units; `p2c`'s isolation / v626's):

| r | 1 | 1.1 | 1.2 | 1.3 | 19/14 | 1.4 | 1.5 | 1.6 | 1.8 | 2 | 2.4 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| O₂ A → B | 1064 / 952 | 271 / 231 | 39 / 29 | 4.3 / 1.3 | 0.8 / 0.0 | 0.0 / 0.6 | 1.2 / 3.1 | 4.0 / 5.6 | 10 / 11 | 15 / 15 | 22 / 21 |

- **O₂ alone cannot tell the inlet from the cell.** Its stretch is r = 1.41 [1.23, 2.54] (v626's isolation: 1.35 [1.19,
  2.21]); held at 19/14 or at 1.5 the fit is within 0.8–3.1 noise units of the best, and the cell's model beats the
  inlet's (τA free) in 35 and 47 of the 60 draws. What O₂ does say: an exponential is stretched (r = 1 costs about
  1 000), it is shorter than V/F (0.21–0.27 s in A; τA = V/F itself costs 1 151, v626 1 273 [412, 1961], once the
  Gaussian and the slow fraction may change) and a Gaussian of 0.045–0.060 s² [0.039, 0.069] (v626 0.045–0.060)
  changes beside it.
- **S310 puts it at the inlet.** S310 passes the cell (§2.5) and in its core stretches no exponential (r 1.00 [1.00,
  1.04]): a stirred volume at the cell is ≤ 0.063 s at 19 mL/min (v626: ≤ 0.129 s), ≤ 20–41 µL, where O₂'s cell model
  needs 0.27 s (87 µL) and the gases' washout V/F (113 µL) costs S310 443 [245, 646] noise units (v626: 439 [138,
  656]). So O₂'s stretched exponential is the inlet's: 0.21–0.22 s in A, 0.60–0.61 V/F [0.55, 0.87].
- **H₂'s kernel is H₂'s own.** Every physical model misfits it by 400–1 800 noise units, and the free one runs to r's
  bound: the H₂ standards against B's runs, the same hardware, need the same (678 [195, 1246] over no change). The
  runs' H₂ differs from the standards' (§2.3), and that dominates H₂'s A → B kernel. Of the two flows the inlet's fits
  better in all 60 draws (by 269 [29, 566], v626 251 [97, 485] noise units), but H₂'s case rests on its fitted τ1
  (§3.2).
- **The Gaussian is real, and not the cell's.** O₂'s small standards against B's runs (the same hardware) change by
  nothing (Δσ² 0.000 [−0.007, 0.006], r 1.03); O₂ A → B by 0.045–0.060 s² in every model with a stretch; S310's
  core by 0.005–0.008 [−0.008, 0.019] (v626 0.005 [−0.008, 0.017]). One Δσ² for both is out; the cell's side, which
  S310 shares, carries at most 0.02 s² of O₂'s.

### 2.5 The makeup's other marks: the areas and the noise (`areas.mjs`, `noise.mjs`)

The areas (medians; A / B with its 95 % interval, v626's fits; `p2c`'s after the semicolon):

| quantity | A | B | standards | A / B | predicted A / B |
|---|---:|---:|---:|---:|---|
| S310's area (≥ 10 sd) | 13.9 | 18.5 | 26.0 | 0.755 [0.686, 0.814]; 0.740 [0.670, 0.796] | 14/19 = 0.737 (a species in the cell); 1 (undiluted) |
| the baseline step's height at ≈ 305 s | −11.2 | −12.4 | −10.9 | 0.909 [0.818, 1.013]; 0.841 [0.790, 0.895] | — |
| H₂'s area per %mol (≥ 20 sd; the GC tables) | 30 730 | 67 580 | 67 600 | 0.455 [0.421, 0.464]; 0.452 [0.417, 0.464] | 2/3 × 14/19 = 0.491 (split and makeup); 2/3 (split alone) |
| O₂'s area per %mol | — | 9 008 | 9 652 | — | — |

The noise in the quiet stretch 520–1140 s (medians; 95 % intervals for the series):

| series or files | ρ(1) | ρ(2) | ρ(3) | σ_h from ρ(1) (s) | noise sd | first differences' sd |
|---|---:|---:|---:|---:|---:|---:|
| A | 0.759 [0.754, 0.769] | 0.296 [0.276, 0.335] | −0.047 [−0.078, 0.003] | 0.190 [0.188, 0.195] | 2.46 | 1.72 |
| B | 0.791 [0.781, 0.834] | 0.388 [0.353, 0.510] | 0.052 [0.009, 0.242] | 0.207 [0.201, 0.234] | 2.79 | 1.74 |
| standards | 0.772 [0.765, 0.777] | 0.330 [0.309, 0.336] | −0.036 [−0.043, −0.019] | 0.196 [0.193, 0.199] | 2.73 | 1.87 |
| B: 11.04, 11.10, 11.12 | 0.833–0.847 | 0.513–0.551 | 0.236–0.298 | 0.234–0.246 | 2.98–3.16 | 1.62–1.72 |
| B: 11.16, 11.17, 11.19 | 0.774–0.786 | 0.336–0.364 | −0.027 to 0.014 | 0.198–0.204 | 2.58–2.74 | 1.70–1.81 |

- **S310 is a species, diluted at the cell.** Its moles depend neither on the split (it does not pass the injector:
  its τ1 does not stretch, ×0.94–1.08, §3.2) nor on the sample (Spearman ρ with O₂'s area 0.13 in A, −0.18 in B; O₂
  comes with the sample's air), so its A/B is the cell's response alone: 0.74–0.76, the dilution 14/19 = 0.737, and 1
  is out; every A file (13.0–14.5) lies below every B file (17.3–19.8). Which species: the O₂ of air that valve 3
  gathers while the molsieve is isolated (§6.1). The step at 305 s, the cell's flow rising as the oven's ramp starts
  (§8.2), scales 0.84–0.91 in the fits (their prior on the step pulls both series to −13) and 0.70 [0.60, 0.95]
  without them; no valve switches then (§6.1). In the standards S310 is larger
  (26–27) and wider (σ 0.36–0.44 s): another gas joins it there, and the standards are left out of S310's tests.
- **The concentration response.** B's runs and the standards agree (67 580 and 67 600 a %mol of H₂; O₂ 9 008 and
  9 652), as one calibration on B's hardware gives. A's H₂ per %mol is 0.455 [0.42, 0.46] of B's, where the split
  with the makeup predicts 0.491 and the split alone 0.667: the makeup's dilution is there, 7 % short, if March's
  calibration was made on March's hardware; how it was made decides how much this says. O₂ has %mol in B only: A's
  O₂ cannot be checked.
- **The filter is the same.** σ_h 0.188–0.204 s in A, the standards and B's last three files. B's first three read
  higher correlations (ρ(3) 0.24–0.30 where a 4-tap filter gives 0.1) but the same high-frequency noise (their first
  differences' sd 1.62–1.72, A's 1.65–1.75), where a filter widened to their σ_h of 0.23–0.25 s would lower it by a
  third: noise added at low frequencies (their sd 2.98–3.16 against 2.4–2.7), not another filter. The filter is not
  why σ grows.

## 3. The match

### 3.1 The elements the data confirm

| element | predicted | confirmed by |
|---|---|---|
| an exponential washout ∝ 1/F (the inlet's flow) | e^(−t/τ), τ = V/F … 3 V/F (stirred); with the method's numbers 1.43 V/F_real, 1.02 V/F as shown (argon, a thermal sensor: §8.4) | **yes**: H₂'s τ1 0.94–1.08 V/F in every series, the fully stirred loop if the inlet meters argon thermally; ×1.46–1.66 A → B (95 % lower bounds 1.34–1.50); the slowest exponential in each gas peak ∝ 1/F (H₂ 0.50 → 0.75 s, both 1.40 V/F); not at the cell, where S310 allows ≤ 20–41 µL (§2.4); O₂'s stretched part 0.60–0.61 V/F, its stretch alone not resolving ×1.5 from ×19/14 |
| the loop's plug (Taylor–Aris) | a rectangle of ≤ V/F | **not resolvable**: stretched ×1.5 a rectangle of V/F adds 0.013 s², symmetric, which O₂'s Gaussian change of 0.05 s² (§2.4) would hold unseen |
| laminar segregated washout | flat, then t⁻² | **excluded** by the diffusion numbers; nothing in the data needs it |
| the VI's volume | e^(−t/τ_VI), 0.13–0.33 V/F | **compatible, not resolved**: inside O₂'s stretched exponential (0.60–0.61 V/F, §2.4) or beside it |
| the switch: rotor, re-pressurisation | a ramp ≤ 0.2 s; a surge of 0.16 mL (1 → 1.79 atm at 100 °C) | the rotor invisible; the surge is the only candidate for the stirring (E6 tests it, §7) |
| the 0.19 min connection | a cut at 11.4 s | **none** needed (nothing left in the loop by then); valve 2's switches leave no trace (§6.1) |
| the column's Gaussian | σ, gas-specific, not ∝ 1/F; Golay's gas phase with the timetable at the real 5.4 mL/min: H₂ 0.49–0.51, O₂ 0.42–0.43, S310 0.33–0.34 s (§6.3, §8.3) | **yes**: σ_max 0.45–0.50 s (O₂), 0.50–0.65 s (H₂); after removing Exp(V/F) O₂'s core is Gaussian to ±1 % in σ² over ±1.2 s; the fitted σ (H₂ 0.44–0.63, O₂ 0.32–0.51, S310 0.22–0.32 s) in Golay's order and size at the real flow: H₂ wider through longitudinal diffusion (at the 14 shown, O₂ 0.73 and S310 0.58 s) |
| the molsieve's 90 s stop (valve 3, §6) | a Gaussian ∝ D: H₂ 0.066–0.078, O₂ 0.019 s² at the real flow; a common shift of 2.2–2.4 s | **compatible**: 36–49 % of H₂'s excess over O₂ in σ²; the same in A and B |
| the column's slow fraction | (1 − w)δ + w·Exp(c) | **yes** (today's second tail, read physically; O₂'s grows with the load) |
| an H₂-weighted slow element | a poorly swept volume upstream (∝ 1/F): the septum region with no purge, a diffusive pocket (weight ∝ D/F, time ∝ 1/D); or an unswept pocket at the column's end with no makeup (B) | **suggested** by H₂'s slow fraction ×1.39–1.55 [1.09, 1.84], τ2 ×1.27–1.47 [1.19, 1.70] A → B: ×1.5 and ×19/14 alike; not gas-blind at the cell (S310's ×0.84–0.90); a pocket's O₂ tail, 13 s and 1.0–1.5 % ∝ the load, in the O₂ standards (§8.5); the pocket's time does not grow with 1/F as τ2 does |
| the detector | cell τ 0.011 / 0.015 s; symmetric FIR σ_h 0.19–0.21 s; area ∝ moles/F_cell | **yes**: the noise's correlation (a single pole rejected), the same filter in A and B; S310 (σ ≤ 0.32 s, τ1 ≤ 0.20 s) bounds it; S310's area A/B 0.74–0.76, the makeup's dilution 14/19 (§2.5) |
| a Gaussian broadening from A to B | (none from the makeup: ≤ 0.004 s² for swept volumes ≤ 20 µL; none from the stop, the same in A and B) | **found, not the makeup's**: O₂ +0.045–0.060 s², S310's core ≤ 0.019 s² (§2.4); S310 crosses the moving molsieve, so upstream of valve 3 (the PLOT-Q, the VI, the injection), cause unknown (§7) |
| the oven's ramp from 300 s (constant flow) | the cell's flow rising: the path's gas expanding out (+3 %), argon off the sieve, the pressure ahead of a lagging column; S310 ≤ 0.07 s earlier, O₂'s rear ≤ 1 % shorter | **yes**: the step at 303.4–306.8 s, +8 to +16 % of the flow by the reconnections' outflow (§8.2); the climb to 480 s is the sieve's release, not the flow; nothing in the window's shapes (§8.6) |
| the gas saver at 120 s | a transient of the inlet's pressure | **none**: ≤ 0.3–0.6 units (§8.2) |
| a non-Gaussian core of 1–2 s | (nothing in the known chain; not valve 3's stop or reconnection, which move a band as a whole, §6.3) | **found, unexplained**: the physics-only shapes misfit B's H₂ (local χ²ᵣ 7.2–8.5 against 2.1) and the large standards (§3.3); H₂'s core stays rear-skewed after the washout (its 10 % point 1.17–1.30 times farther behind than in front), O₂'s does not (0.89–1.11) |

### 3.2 The tails read physically, and O₂'s τ1 (`scripts/params.mjs`)

Every shape here draws its tails as a mixture, (1 − w2)·Exp(τ1) + w2·Exp(τ2). That is the same family as
the chain's Exp(τ1) ⊗ ((1 − w)δ + w·Exp(c)) — the injection's washout for every molecule, then a fraction w
held once more for an exponential time c on the column — with c = τ2 and **w = w2·(1 − τ1/τ2)**: a
reparametrisation, not a new fit (the partial fractions of Exp(τ1) ⊗ Exp(c)). So today's tails already have the
physical structure, read so:

| run | peak | series | n | σ (s) | τ1 (s) | τ1 / V/F | τ2 (s) | w2 | w = w2(1 − τ1/τ2) |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| v626 | H₂ | A | 109 | 0.564 | 0.349 | 0.98 | 2.566 | 0.074 | 0.064 |
| v626 | H₂ | B | 278 | 0.626 | 0.578 | 1.08 | 3.257 | 0.108 | 0.089 |
| v626 | H₂ | standards | 3 | 0.610 | 0.517 | 0.97 | 3.169 | 0.104 | 0.087 |
| v626 | H₂ | B over A | | ×1.11 [1.08, 1.16] | ×1.66 [1.50, 1.88] | | ×1.27 [1.19, 1.58] | ×1.46 [1.18, 1.64] | ×1.39 [1.09, 1.55] |
| v626 | H₂ | B − A: Δσ² (s²); τ1's slope with the area, A / B | | 0.074 [0.059, 0.103] | 0.00 / 0.01 | | | | |
| v626 | O₂ | A | 119 | 0.448 | 0.308 | 0.86 | 1.705 | 0.053 | 0.041 |
| v626 | O₂ | B | 300 | 0.508 | 0.430 | 0.80 | 2.026 | 0.065 | 0.050 |
| v626 | O₂ | standards | 18 | 0.476 | 0.384 | 0.72 | 1.103 | 0.190 | 0.126 |
| v626 | O₂ | B over A | | ×1.14 [1.10, 1.16] | ×1.40 [1.28, 1.56] | | ×1.19 [1.07, 1.28] | ×1.22 [1.03, 1.46] | ×1.21 [1.00, 1.48] |
| v626 | O₂ | B − A: Δσ² (s²); τ1's slope with the area, A / B | | 0.058 [0.046, 0.068] | 0.09 / 0.09 | | | | |
| v626 | O₂ standards: ρ with the area | | 18 | -0.18 | -0.89 | | -0.70 | 0.87 | 0.88 |
| v626 | S310 | A | 104 | 0.289 | 0.202 | 0.57 | 1.623 | 0.067 | 0.055 |
| v626 | S310 | B | 287 | 0.318 | 0.190 | 0.36 | 1.535 | 0.055 | 0.046 |
| v626 | S310 | standards | 20 | 0.442 | 0.167 | 0.31 | 2.910 | 0.107 | 0.097 |
| v626 | S310 | B over A | | ×1.10 [1.04, 1.14] | ×0.94 [0.80, 1.08] | | ×0.95 [0.85, 1.09] | ×0.82 [0.72, 0.97] | ×0.84 [0.75, 0.99] |
| v626 | S310 | B − A: Δσ² (s²); τ1's slope with the area, A / B | | 0.017 [0.008, 0.025] | 1.22 / 1.02 | | | | |
| p2d + τ1 prior | H₂ | A | 111 | 0.437 | 0.353 | 0.99 | 2.075 | 0.076 | 0.063 |
| p2d + τ1 prior | H₂ | B | 279 | 0.586 | 0.539 | 1.01 | 3.008 | 0.113 | 0.094 |
| p2d + τ1 prior | H₂ | standards | 3 | 0.601 | 0.504 | 0.94 | 3.103 | 0.106 | 0.089 |
| p2d + τ1 prior | H₂ | B over A | | ×1.34 [1.21, 1.56] | ×1.53 [1.48, 1.56] | | ×1.45 [1.31, 1.63] | ×1.49 [1.21, 1.76] | ×1.49 [1.16, 1.84] |
| p2d + τ1 prior | H₂ | B − A: Δσ² (s²); τ1's slope with the area, A / B | | 0.152 [0.100, 0.203] | 0.01 / 0.00 | | | | |
| p2d + τ1 prior | O₂ | A | 119 | 0.322 | 0.349 | 0.98 | 1.416 | 0.058 | 0.040 |
| p2d + τ1 prior | O₂ | B | 300 | 0.378 | 0.484 | 0.90 | 1.849 | 0.055 | 0.038 |
| p2d + τ1 prior | O₂ | standards | 18 | 0.442 | 0.399 | 0.74 | 1.173 | 0.174 | 0.116 |
| p2d + τ1 prior | O₂ | B over A | | ×1.17 [1.07, 1.26] | ×1.39 [1.33, 1.45] | | ×1.31 [1.19, 1.41] | ×0.94 [0.78, 1.20] | ×0.96 [0.77, 1.19] |
| p2d + τ1 prior | O₂ | B − A: Δσ² (s²); τ1's slope with the area, A / B | | 0.039 [0.019, 0.055] | 0.03 / -0.01 | | | | |
| p2d + τ1 prior | O₂ standards: ρ with the area | | 18 | 0.76 | -0.79 | | -0.50 | 0.84 | 0.84 |
| p2d + τ1 prior | S310 | A | 105 | 0.225 | 0.155 | 0.43 | 1.209 | 0.064 | 0.053 |
| p2d + τ1 prior | S310 | B | 292 | 0.249 | 0.160 | 0.30 | 1.104 | 0.057 | 0.047 |
| p2d + τ1 prior | S310 | standards | 21 | 0.358 | 0.147 | 0.27 | 2.706 | 0.104 | 0.094 |
| p2d + τ1 prior | S310 | B over A | | ×1.10 [0.98, 1.20] | ×1.03 [0.82, 1.19] | | ×0.91 [0.74, 1.08] | ×0.89 [0.81, 1.02] | ×0.90 [0.83, 1.00] |
| p2d + τ1 prior | S310 | B − A: Δσ² (s²); τ1's slope with the area, A / B | | 0.011 [-0.002, 0.020] | 1.34 / 1.05 | | | | |

(`p2c`'s fits, without a prior: H₂ τ1 1.04 V/F in A, 1.01 in B, ×1.46 [1.34, 1.63]; O₂ τ1 ×1.31 [1.19, 1.46], σ ×1.24
[1.09, 1.33]; H₂ w ×1.55 [1.16, 1.74], τ2 ×1.47 [1.31, 1.70]; S310 σ ×1.08 [0.95, 1.17], Δσ² 0.008 [−0.005, 0.016] s².)

- **H₂'s τ1 is V/F, the inlet's** (0.94–1.08 of it, both fits, every series: a volume of 0.24–0.27 mL at F, the
  loop; at F_cell it would be 0.11–0.13 mL, 30–40 times the cell, and S310 allows ≤ 20–41 µL there, §2.4). It
  stretches ×1.46–1.66 from A to B, the cell's 1.36 below every 95 % interval but `p2c`'s (1.34). **O₂'s is
  0.72–0.98 V/F**, stretching ×1.31–1.40 [1.19, 1.56], which holds 19/14 and, in v626's fits, 1.5; S310's 0.27–0.57
  (it does not pass the injector: its τ1, 0.14–0.20 s, does not stretch, ×0.94–1.08 [0.80, 1.21]). In the runs τ1
  does not follow the area (d ln τ1/d ln A ≤ 0.18; S310's ≈ 1 is its low S/N): the ratios are not loads'.
- **σ grows ×1.10–1.14 for every peak in v626's fits**, Δσ² H₂ 0.074, O₂ 0.058, S310 0.017 s² (disjoint intervals
  for O₂ and S310: one Δσ² for all is out, one factor for all fits); the pulse shapes' fits give σ more of H₂'s and
  O₂'s change (×1.17–1.41) and S310 ×1.08–1.10 [0.95, 1.20]. The kernels say the same without a shape (§2.4): O₂
  +0.045–0.060 s², S310's core ≤ 0.019 s². Not the makeup's (§2.4–2.5).
- **H₂'s slow fraction grows ×1.39–1.55 in weight and ×1.27–1.47 in time** (95 % intervals 1.09–1.84 and
  1.19–1.70; τ2 ≈ 6 V/F), O₂'s less (w ×0.96–1.21, τ2 ×1.19–1.31), S310's not (w ×0.84–0.90 [0.75, 1.00]): an
  H₂-weighted slow element, which the data cannot place between the inlet's flow (×1.5) and the cell's (×19/14).
  Two candidates: a poorly swept volume upstream that the sample enters by diffusion and that empties at a
  fraction of F; or a pocket at the column's end (the makeup's own channel, closed in B) that the makeup swept in A
  and that exchanges by diffusion in B (a dead leg of 1–4 cm holds H₂ for L²/2D = 0.2–5 s at 150–250 °C, B's
  τ2 ≈ 3 s at about 3 cm; O₂ four times longer, and less of it). Either way H₂ diffuses 4.1 times faster than O₂
  and fills it more; S310 rules out only a gas-blind volume at the cell. The H₂ standards (B) carry B's tail. The
  unswept septum region (the purge at 0) is a pocket of the first kind; the O₂ standards carry its O₂ tail, and its
  time does not grow with 1/F as H₂'s τ2 does (§8.5). Where it is, E7 and E8 say (§7). Valve 3 cuts at most ≈ 0.2 % of H₂ from it: H₂ crossed valve 3 8–42 s before
  the isolation, and what B's H₂-rich files show after the 126 s switch does not follow H₂ (§6.2).
- **O₂'s short τ1 and its rear growing with the load are the column's.** In the O₂ standards w grows with the
  area (ρ 0.84–0.88, to w ≈ 0.12 against the runs' 0.04–0.05), τ2 shortens (ρ −0.50 to −0.70) and τ1 shortens
  (ρ −0.79 to −0.89, to 0.72–0.74 V/F); model-free, the front at 5 % shortens by 3 % and the rear at 5 % lengthens
  by 5 % over 1 400–96 500 with the apex fixed (gc-fragile load.md §1.3). That is the first sign of a convex
  isotherm on the column (overload sharpens the front and stretches the rear), a load effect downstream; a fixed
  shape splits it into a shorter τ1 (which also rounds the front) and a heavier slow fraction. The injection's
  washout cannot depend on the load: it is a flow time.
- **In the runs O₂'s washout reads short of V/F** (0.80–0.90 V/F fitted; the slowest exponential its peak can
  contain 0.93 V/F in B and 1.12 in A, §2.2; the part that stretches from A to B 0.60–0.61 V/F, §2.4), H₂'s a little long (1.31–1.40 V/F, or 1.2–1.3 once the heavier
  tail's share is taken off, `synth.mjs`). A stirred volume is gas-blind; a partly stirred one is not: H₂
  (D 0.82 cm²/s) comes closer to the stirred limit than O₂ (0.20 cm²/s), whose washout is then a little narrower.
  The soft prior (sd 0.1 in the log) leaves both where their data put them (gc-final §3.3).

### 3.3 Physics alone: the shapes the known chain predicts (`phys.part.js`)

Three shapes built from the chain alone, each one shape for every peak (S310 included), no coupling, in closed form
with analytic derivatives (`check.mjs`: within 10⁻⁷ of central differences, each column against its own scale, and
2.5·10⁻⁵ where two decays meet; area 1; the EMG limit to 2·10⁻¹⁶):
- **`chainE`, the washout ⊗ the Gaussian ⊗ the slow fraction**: G(σ) ⊗ Exp(τ) ⊗ ((1 − w)δ + w·Exp(c)), 6 parameters
  a peak (23 a window): the EMG chain the hardware predicts;
- **`chain`**: the same with the washout cut at W (a stirred loop interrupted: the pulse ends), 7 a peak (26 a
  window, its unused slot held);
- **`chain2`, two stirred volumes in series**: G ⊗ Exp(a) ⊗ Exp(b) ⊗ the slow fraction (the loop and a second
  volume: the VI, or the second loop if it is in the path), 7 a peak.

Priors: σ, τ (as today's τ1/σ) and w today's; W/σ ln 4 ± 1, c/σ ln 5 ± 0.5, b/σ ln 1 ± 0.7; with `vfT1`, τ's soft prior
at V/F (sd 0.1, every gas). The free fits (window χ²ᵣ, median by series; the six largest standards):

| shape | A | B | standards | H₂ standards | O₂ standards 96 500 |
|---|---:|---:|---:|---:|---:|
| v626 | 2.924 | 2.574 | 2.747 | 2.17–2.76 | 3.48–4.53 |
| `p2d` + τ1 prior (analytic start) | 2.889 | 2.225 | 2.784 | 2.58–2.97 | 4.41–19.6 |
| `p2c` (generic start) | 2.848 | 2.194 | 2.734 | 2.56–2.94 | 3.07–3.33 |
| `chainE` | 2.930 | 5.615 | 6.926 | 6.60–7.59 | 518–558 |
| `chain` | 2.896 | 3.922 | 6.903 | 6.90–9.50 | 60–590 |
| `chain` + τ prior | 2.929 | 3.970 | 6.916 | 6.92–10.2 | 61–92 |
| `chain` + τ prior + analytic start | 2.929 | 5.586 | 6.917 | 6.76–7.65 | 503–542 |
| `chain2` | 2.942 | 3.851 | 4.483 | 4.09–4.55 | 143–149 |
| `chain2` + τ prior | 2.953 | 3.847 | 4.557 | 4.09–4.56 | 142–151 |

- **Physics alone fits the small peaks and nothing else.** In A, whose peaks are small, the chain fits as v626
  (2.90–2.93), and the chain family is the best known minimum in 56 windows where the signal is small (22 of A's
  120, 31 of B's 300, 3 standards), but in B and in the standards it
  misfits by 50–150 % in χ²ᵣ, and the large O₂ standards by one or two orders of magnitude. By peak (§4): B's
  H₂ at a local χ²ᵣ of 8.5 (two volumes: 7.2) against `p2d`'s 2.1, B's O₂ at 1.53 (1.73) against 1.35.
- **The cut helps** (`chain` against `chainE`: B 3.9 against 5.6), **a second stirred volume helps the standards**
  (4.5 against 6.9), and neither reaches the shapes with an empirical core pulse. The analytic start, calibrated
  where the cut leaves room (W/σ 8, `family.mjs`), sends `chain` to the uncut end (B 5.6): it is not used for it.
- What is missing is a core of 1–2 s that is neither Gaussian nor exponential: front-heavy in H₂ (a jump and a decay, the
  standards too), near-Gaussian with shoulders in O₂, visible only where the signal is large. Its width does not
  scale with F (gc-final §3.1) and it is not the injection's.

### 3.4 The physically grounded shape

What physics fixes, and what it leaves to the data:

**F(t) = A · [P_core ⊗ G(σ) ⊗ Exp(τ1) ⊗ ((1 − w)δ + w·Exp(c))](t − μ)**

| factor | physical element | parameters (each peak its own) | prior |
|---|---|---|---|
| Exp(τ1) | the injection's washout (the loop's content leaving as from a stirred volume; the inlet's flow, not the cell's: §2.4) | τ1 | **soft prior ln τ1 ~ N(ln(V/F), 0.1)** for every peak with a gas (V the loop's volume, F = column × (1 + split) + purge, the method's inputs); a peak that does not pass the injector (S310) none; beside today's ln(τ1/σ) ~ N(0, 0.7) |
| G(σ) | the column's band broadening, the molsieve's 90 s stop (∝ D, §6.3) and the detector's FIR filter, with what widened every gas peak from March to November upstream of valve 3 (§2.4) | σ | ln σ ~ N(ln 0.5, 0.5), 0.05–1.2 s (today's) |
| P_core | the core of 1–2 s (not the injection's, nor valve 3's stop or reconnection: not identified, §6.3) | `p2d`'s pulse: W, u, q₀ (a jump to q₀·h, a line to h at uW, a line to 0 at W) | W/σ ln 3 ± 1, u 0.5 ± 0.3, q₀ 0.5 ± 5 (gc-fragile load.md §5.1) |
| (1 − w)δ + w·Exp(c) | the slow fraction (the column's adsorption tail; for H₂ also a slow volume upstream or a pocket at the column's end, §3.2) | w, c (as w2 = w·c/(c − τ1), τ2 = c) | today's w2 0.07 ± 0.03, (τ2 − τ1)/σ ln 4 ± 0.5 |

That is **gc-final's `p2d` with τ1's soft prior at V/F** (`p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1`, 9 parameters
a peak, 32 a window), now with each factor's physical identity:
- τ1 is the one time scale the hardware sets: a method input, V/F, ties it on any instrument (the prior gives way
  where the data hold τ1: O₂'s standards keep 0.74 V/F);
- the pulse is not the injection: it should not be given a prior from V/F, the loop's or the inlet's (its width
  does not scale with F: gc-final §3.1);
- the slow fraction's weight w = w2(1 − τ1/τ2) is the physically meaningful number (the fraction held on the column,
  or in a slow volume), not w2;
- one shape for every peak, no coupling between peaks; S310 (air's O₂ released by valve 3, §6.1) the same shape
  without the V/F prior.

**The makeup changes nothing in it.** τ1's prior is on V/F with F the inlet's flow, the flow H₂'s τ1 and S310's bound
tie the washout to (§2.4, §3.2); the cell's flow sets no time the data can see (the cell 0.011–0.015 s, a stirred
volume ≤ 20–41 µL), so it gives no prior; the broadening from March to November follows neither flow; and H₂'s slow
tail is not placed between them. The makeup belongs to the calibration, not to the shape (§5).

The physics adds no cheaper option: the pulse cannot be dropped (§3.3), and a prior from the method on τ2 (H₂'s
slow fraction ≈ 6 V/F) would hold for H₂ only (O₂'s and S310's do not scale), so it is not one rule for every peak;
with the makeup it is not even sure to follow F. Its cost, with gc-p2d-speed's exact speed-ups: ×1.40 of v626 (the
run files ×1.62). If the budget is the sawtooth's (×1), the sawtooth core with the same τ1 prior is gc-final's
verdict, the same physics with a cruder core (the H₂ standards +0.12 to +0.24 %).

## 4. The comparison (`scripts/table.mjs`, `bench.mjs`)

gc-final §7's tooling and rules (`table.mjs`, its code with this study's engine): every configuration's free fits
on the user's data and its seven twins; the areas against v626's free fit; for the runs a local χ²ᵣ over μ ± 3 FWHM
of each fitted peak (peaks ≥ 10 sd in v626's fit); fragile: a twin moving that peak's area by > 0.1 of its sd or
its sd by > 0.1 of itself (≥ 1 sd in brackets). The time from `bench.mjs` (20 chromatograms, their noise fits capped
at 4 a gas, interleaved on one thread, 3 rounds, under `nice`); the best known minimum over every free-fit run made
here. v626, the sawtooth and `p2d` reproduce gc-final §7's rows to the digit (its time: ×0.99 and ×2.22–2.32).

| configuration | parameters a window | time: all, run files | H₂ standards: χ²ᵣ median, max | H₂ standards: ΔA % median [range] | O₂ standards: χ²ᵣ median, max | O₂ standards: ΔA % | H₂ runs, A / B: local χ²ᵣ; ΔA % | O₂ runs, A / B: local χ²ᵣ; ΔA % | S310, runs / standards: local χ²ᵣ; ΔA % median [range]; negative before the rebound | fragile: H₂ standards / O₂ standards / run H₂ / run O₂ / S310 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| v626 | 29 | ×1.000, ×1.000 | 2.51, 2.76 | 0 [0, 0] | 2.75, 5.73 | 0 [0, 0] | 2.02; 0 / 3.20; 0 | 1.79; 0 / 1.38; 0 | 2.08; 0 [0, 0]; 4 / 2.48; 0 [0, 0]; 1 | 0 (0) / 8 (6) / 15 (4) / 15 (8) / 19 (6) |
| sawtooth + τ1 prior | 29 | ×0.936, ×1.126 | 5.91, 6.12 | 0.165 [0.120, 0.236] | 3.08, 20.79 | -0.006 [-1.792, 0.120] | 2.03; -0.339 / 3.36; -0.020 | 1.69; -0.167 / 1.45; -0.470 | 2.05; -0.269 [-7.022, 11.494]; 1 / 3.25; -1.571 [-42.492, 22.453]; 2 | 0 (0) / 6 (5) / 1 (1) / 2 (0) / 9 (5) |
| p2d + τ1 prior (the physical reading) | 32 | ×2.222, ×2.535 | 2.87, 2.97 | -0.041 [-0.058, -0.040] | 2.78, 19.58 | -0.025 [-1.789, 0.144] | 2.01; -0.462 / 2.06; -0.144 | 1.68; -0.281 / 1.35; -0.375 | 1.94; 0.275 [-9.625, 45.405]; 1 / 2.85; -0.250 [-43.318, 22.483]; 3 | 0 (0) / 9 (8) / 3 (0) / 2 (1) / 10 (9) |
| physics only (the washout, cut, ⊗ Gaussian ⊗ slow fraction) + τ prior | 26 | ×1.460, ×1.187 | 8.93, 10.17 | -0.267 [-0.299, 0.358] | 5.88, 92.47 | -0.143 [-2.317, 0.100] | 2.09; 0.206 / 8.46; -0.810 | 1.84; 0.001 / 1.53; -0.673 | 1.91; 1.733 [-17.308, 453.913]; 0 / 5.53; 0.558 [-86.067, 98.744]; 0 | 0 (0) / 5 (3) / 3 (1) / 7 (3) / 9 (4) |
| two stirred volumes + τ prior | 26 | ×1.469, ×1.709 | 4.48, 4.56 | 0.072 [0.051, 0.110] | 5.16, 151.22 | 0.072 [-1.594, 0.330] | 2.15; 0.344 / 7.22; 0.441 | 1.88; 0.015 / 1.73; 1.974 | 2.35; -1.215 [-25.759, 124.800]; 6 / 3.28; -5.548 [-68.116, 28.739]; 0 | — |
| best known minimum | — | — | 2.51, 2.76 | 2.6e-6 [1.8e-7, 1.1e-5] | 2.65, 5.73 | -0.031 [-2.317, 0.030] | 1.91; -0.276 / 2.01; -0.145 | 1.54; -0.180 / 1.27; -0.327 | 1.90; 0.413 [-9.797, 595.831]; 2 / 2.36; -0.001 [-13.884, 96.641]; 4 | — |

- **The physically structured shape is `p2d` + τ1's prior** (row 3): the fewest fragile run peaks after the
  sawtooth (3 (0) H₂, 2 (1) O₂), the H₂ standards at −0.04 to −0.06 % of v626 with χ²ᵣ 2.9–3.0 (the sawtooth
  +0.12 to +0.24 %, 5.9–6.1), B's H₂ at a local χ²ᵣ of 2.06 (v626 3.20, the sawtooth 3.36), its areas within 0.19 %
  (A's H₂), 0.10 % (A's O₂) and ≤ 0.05 % elsewhere of the best known minimum; ×2.22 of v626's time (the run files ×2.54).
- **Physics alone** (row 4: 26 parameters a window, ×1.46): B's H₂ at 8.46, the H₂ standards at χ²ᵣ 8.9 (median; max 10.2)
  and −0.27 %, the large O₂ standards up to 92, B's O₂ −0.67 % against v626 (`p2d` −0.38 %); its fragility in the
  runs 3 (1) / 7 (3) against `p2d`'s 3 (0) / 2 (1): fewer parameters buy it nothing. **Two stirred
  volumes** (row 5) fit the H₂ standards better (4.5) but B's runs no better (H₂ 7.2, O₂ 1.73 and +1.97 %); its
  twins were not run (a rejected shape).
- So the chain's known elements cannot replace the empirical core, and the core's form decides the large peaks:
  `p2d`'s (32 parameters) or the sawtooth's (29, ×0.94, the H₂ standards +0.17 %). The physics fixes the rest of
  the shape the same way for both; `p2d`'s ×2.22 here is the harness's, and gc-p2d-speed brings it to ×1.40
  (run files ×1.62) with the same results to the bit, so the budget no longer decides against it.

## 5. The method inputs

The same four as gc-final §6, each through the app's one shared numeric helper; nothing new is needed:

| input | unit | role |
|---|---|---|
| sample loop volume V | mL | the washout's τ1 prior: ln(V/F), sd 0.1 |
| column flow | mL/min | F = column × (1 + split) + purge |
| split ratio | x:1 | 0 for splitless |
| inlet purge (septum or other flow through the inlet) | mL/min | default 0 (here 0 ± 2 from H₂'s τ1) |

Empty: no prior, the same shape with its generic or analytic start. The flows are the method's as it shows them
(nitrogen's, on this instrument, for argon: §8.3): the prior is empirical in them, and with the method's numbers the
physics agrees for H₂ (the stirred loop at 1.79 atm and 100 °C, 1.43 V/F_real, is 1.02 V/F as shown with argon's
thermal-sensor factor 1.40, §8.4). The column flow, split ratio and purge can be one number, the inlet's flow at the
injection as the method shows it (here the total flow, 28 or 42 mL/min, the gas saver starting after the injection).
The inlet pressure and the loop's temperature are not inputs: they would move the prior's centre by 1.43 here, which
the data reject unless argon's factor goes in too (§8.4).

The TCD's makeup is not an input of the shape either: it moves no time the fit can see (§2.4). It is one of the
calibration's: an area is the moles over the cell's flow (the column's + the makeup), so a response factor holds for
the makeup and the split it was measured with. The standards (makeup 0, split 1:1) calibrate B's runs; March's runs
(makeup 5, split 2:1) take ×2/3 × 14/19 = 0.491 of that response, by the physics (0.455 [0.42, 0.46] by March's own
tables, §2.5), or a calibration of their own.

## 6. Valve 3's timetable (`scripts/events.mjs`, `scripts/valve3.mjs`)

The method's event table (its "NoMetanatore" method, as the user's screenshot of 2025-05-07 shows it; "on" a set point
checked), in minutes from the run's start:

| min | s | event | the path |
|---:|---:|---|---|
| 0 | 0 | valve 3 on | PLOT-Q → restrictor → TCD; the molsieve isolated |
| 0.01, 0.8 | 0.6, 48 | valve 1 on, off | — (open for good since before March, the user's: no effect) |
| 0.8 | 48 | valve 3 off | PLOT-Q → molsieve → TCD |
| 1.01 | 60.6 | valve 2 on | the loop's content into the Volatiles Interface: the injection |
| 1.2 | 72 | valve 2 off | the loops back (the "0.19 min connection") |
| 2.1 | 126 | valve 3 on | the molsieve isolated, the PLOT-Q through the restrictor |
| 3.6 | 216 | valve 3 off | the molsieve in line again: H₂, O₂, N₂ elute from it |
| 8 | 480 | valve 3 on | the molsieve isolated to the run's end |
| 19.5 | 1170 | valve 3 off | the molsieve in line |

### 6.1 What the data show at each event (`events.mjs`)

Every chromatogram as read (A 119, B 300, the standards 20, whole to 1 378 s; the files hold 0–1 380 s, so every
event is inside them, and the fit's window, 268–326 s, holds none). The events' times against each chromatogram's
first jump (8 times its quiet stretch's step-to-step sd), and what follows each reconnection of the molsieve:

| what | A | B | standards |
|---|---:|---:|---:|
| valve 3 at 0, 48, 126, 216, 480, 1170 s: the first jump's time less the event's (s); chromatograms | 0.0, −0.2 × 5; 119/119 | 0.0, −0.2 × 5; 300/300 | 0.0, −0.2 × 5; 20/20 |
| valve 2 at 60.6 s and 72 s: jumps; the median chromatogram's largest residual within ± 1.5 s (its sd) | none; 0.63, 0.64 (0.33) | 3 spikes at 72 s; 0.74, 0.45 (0.20) | 1 spike; 1.27, 2.07 (0.73) |
| apex (s): the sample's O₂; S310 | 301.74; 310.11 | 302.26; 309.99 | 302.21; 310.04 |
| apex (s): the sample's N₂; S340 | 332.18; 340.41 | 332.64; 340.37 | 331.27; 339.12 |
| S310 − O₂; S340 − N₂ (s) | 8.36; 8.23 | 7.73; 7.73 | 7.83; 7.85 |
| apex (s): P232; P265 | 233.44; 265.69 | 232.63; 264.89 | 232.68; 263.76 |
| S310 − P232; S340 − P265 (s) | 76.7; 74.7 | 77.4; 75.5 | 77.4; 75.4 |
| area (medians): P232, P265, S310, S340 | 7.7, 24.8, 13.9, 45.9 | 11.2, 35.2, 18.5, 59.6 | 11.7, 34.3, 25.7, 68.7 |
| P232 / S310; P265 / S340 (the isolations: 48/90 = 0.53) | 0.56; 0.54 | 0.61; 0.59 | 0.45; 0.50 |
| N₂ / O₂: S340 / S310; P265 / P232 | 3.31; 3.21 | 3.23; 3.15 | 2.67; 2.93 |
| after 1170 s (the 690 s isolation): two peaks, area at apex | 74 at 1243.0, 286 at 1244.7 | 61 at 1243.1, 330 at 1244.7 | 93 at 1243.1, 393 at 1244.7 |
| the level (median chromatogram): 240–282 s, 312–328 s, 345–352 s, 470–478 s | 8.8, −0.2, 10.6, 38.6 | 5.4, −7.9, 2.4, 31.8 | 10.5, 0.6, 8.5, 39.3 |

| area, A / B [95 %]; Spearman ρ with the sample's O₂ area, A / B | P232 | P265 | S310 | S340 | the step at ≈ 305 s |
|---|---:|---:|---:|---:|---:|
| A / B | 0.69 [0.54, 0.86] | 0.70 [0.66, 0.78] | 0.75 [0.69, 0.81] | 0.77 [0.73, 0.82] | 0.91 [0.82, 1.02] |
| ρ with O₂ | −0.07 / −0.01 | 0.05 / 0.04 | 0.13 / −0.18 | −0.12 / −0.22 | −0.09 / −0.02 |

- **The time axis is the run's, and the table holds for March, November and the standards.** Valve 3's six switches
  show in every chromatogram, the first jump at or one sample before the event (the data system's symmetric filter
  leads a step by about its half-width): t = 0 is the run's start, not the injection (60.6 s). Nothing in the data
  says the timetable differed between the series (the screenshot is of 2025-05-07; the files' own dates are later).
- **"Off" is the molsieve in line.** H₂, O₂ and N₂ elute separated in the off window 216–480 s (the PLOT-Q alone does
  not part O₂ from N₂ near ambient); the H₂ standards (H₂ in CO₂) give their CO₂ and two peaks at ≈ 168 and 196 s
  (the tables' C₂H₄ and C₂H₆) only in the on window 126–216 s, through the restrictor: CO₂ would never leave a 5A sieve
  near ambient. That is the standard column-isolation scheme: the permanent gases parked in the sieve while CO₂ and
  the heavier pass (§6.4).
- **Valve 2 leaves no trace.** Neither the injection (60.6 s) nor the loops' return (72 s) moves a chromatogram, and
  the median chromatograms less a smooth curve hold ≤ 0.6–0.7 units there in A and B (2–4 residual sd, the residuals
  correlated), where valve 3's switches move the baseline by tens to hundreds and the step at 305 s by 10–12. The
  return injects nothing into this channel either (no second H₂ 11.4 s after the first).
- **Each reconnection releases air.** After 216 s, S310 and S340 trail the sample's O₂ and N₂ by the same 7.7–8.4 s:
  what a release at the molsieve's inlet at 216 s gives, if the sample's O₂ and N₂ had crossed valve 3 ≈ 8 s before
  126 s (their lag is then their time in the molsieve before the stop; a release partway along it would trail N₂ by
  less than O₂). Both are diluted by the makeup (A/B 0.75, 0.77 against 14/19 = 0.737) and do not follow the sample
  (ρ −0.22 to 0.13); N₂/O₂ in area is 3.2–3.3 (air: 3.73 by moles, the TCD's response to the two in Ar close). The
  0–48 s isolation releases the same pair at 48 s: it moves 78 s in the molsieve, stops with it from 126 to 216 s,
  and elutes at 233 and 265 s (P232, P265), 74.7–77.4 s before S310 and S340 (the moles' frame gives 78 + 1.6–1.8 s
  at 14 mL/min, 78 + 2.2–2.3 s at the real 5.4, `valve3.mjs`: the flow between 48 and 126 s a few per cent slower, or
  a slower release, would take the 2–5 s), with
  0.45–0.61 of their areas against the isolations' 48/90 = 0.53. The 480–1170 s isolation (690 s) gives a pair 73.0
  and 74.7 s after 1170 s, 3–6 times the 90 s one (7.7 in proportion; its N₂/O₂ 3.8–5.4), nearly unresolved: the
  molsieve is hotter by then (185 °C, §8.1; the baseline climbs by ≈ 300 units after 1170 s). Inference, from these four sides: **S310 and S340 are the O₂ and N₂ of air that enters valve 3's molsieve
  side while the molsieve is isolated** and collects there in proportion to the time, ≈ 2.5 nL of O₂ in 90 s (by B's
  O₂ calibration; air ≈ 8 nL/min, 1.4·10⁻⁷ mbar·L/s), 1.5 ppm at the column's real 5.4 mL/min (0.6 at 14) and
  invisible once the column flows.
- **The step at ≈ 305 s is no valve's: it is the oven's** (§8.2). No event falls near it (the last is at 216 s). In the median chromatograms
  the level falls by 9–13 units between 240–282 s and 312–328 s, the fall at 304.8 (A) – 305.6 s (B, standards) by the
  fit, and climbs back steadily from ≈ 330 s (+30–40 units by 470–478 s, ≈ 0.25 a second). It is the same with every
  sample (−10 to −12; ρ with O₂ ≈ 0), and not a concentration (A/B 0.91 [0.82, 1.02], `p2c`'s 0.84 [0.79, 0.90], the
  dilution's 0.737 outside): a flow or pressure change at the detector. It is the oven's: its ramp starts at 300 s
  (§8.2).

### 6.2 Where the bands are at 126 and 216 s (`valve3.mjs`)

The flow model (argon through both columns as open tubes, the oven at the method's 40 °C), at the 14 mL/min the method
shows and at the 5.4 mL/min its head pressure really pushes (§8.3), "14 / 5.4" below: inlet 2.60 / 1.79 atm, valve 3
(the molsieve's inlet) 2.25 / 1.60 atm, the isolated molsieve even at 1.71 / 1.32 atm; hold-ups t_Q 23.7 / 43.1 s
(PLOT-Q) and t0 30.3 / 61.3 s (molsieve). Each band's time moving in the molsieve, T, is the data's: after 216 s to its
apex, plus what it had before 126 s (the 8 s of §6.1 for O₂ and N₂; for H₂, which leaves the PLOT-Q first, between
8 s and the PLOT-Q's hold-up after the injection, the PLOT-Q not retaining it); k = T/t0 − 1:

| band | T (s) | k, 14 / 5.4 | the PLOT-Q stage, from the injection (s); k_Q, 14 / 5.4 | at 126 s: the molsieve's moles passed | its length passed, flowing → sealed, 14 / 5.4 |
|---|---:|---:|---:|---:|---:|
| H₂, leaving the PLOT-Q with O₂ | 79 | 1.61 / 0.29 | 57; 1.43 / 0.33 | 0.10 | 0.08 / 0.085 → 0.10 |
| H₂, not retained by the PLOT-Q | 113 / 94 | 2.73 / 0.53 | 24 / 43; 0 | 0.37 / 0.24 | 0.30 → 0.37 / 0.20 → 0.24 |
| O₂ | 94 | 2.10 / 0.53 | 57; 1.43 / 0.33 | 0.085 | 0.066 / 0.071 → 0.085 |
| N₂ | 124 | 3.10 / 1.03 | 57; 1.43 / 0.33 | 0.064 | 0.049 / 0.054 → 0.064 |
| S310, S340 (air of the isolation) | 94, 124 | as O₂, N₂ | — | do not exist yet | at valve 3 at 216 s |

- **At 126 s every permanent gas is in the molsieve, near its inlet**: O₂ and N₂ 1.5–2.1 m in (5–7 % of 30 m), H₂
  2.3–9 m at 14 mL/min, 2.6–6.1 m at 5.4; at 216 s the same places in moles (stopped); while sealed the pressure evens
  out and moves them downstream (0.45–2.1 m at 14, 0.32–1.05 m at 5.4), and the reconnection moves them back. S310 and
  S340 are born at valve 3 during the stop and enter the molsieve at 216 s.
- **The clock agrees with the real flow, not the shown one.** O₂ and N₂ crossed valve 3 57 s after the injection, 2.4
  times the PLOT-Q's hold-up at 14 mL/min (k_Q 1.43, more than a porous polymer gives the permanent gases near
  ambient); at the real flow the hold-up is 43 s and k_Q 0.33, and the sieve's k N₂/O₂ is 1.94 (1.48 at 14), the 5A's
  usual 2–3: the factor 2.4 was the flow the EPC shows (§8.3; inference, the bores the layers' nominal ones). H₂ not
  retained by the PLOT-Q would have O₂'s k on the sieve at 5.4 mL/min (0.53), which a 5A does not give: H₂ crosses
  valve 3 nearer O₂'s time than the hold-up's, 8–22 s before 126 s. The oven's temperature is the method's 40 °C until
  300 s, and the molsieve has barely warmed by 336 s (§8.6).
- **Can a band be cut at 126 s?** O₂ and N₂ cross valve 3 only ≈ 8 s before it: their Gaussian part and washout are
  in, and of the slow fraction (w 0.04–0.05, τ2 1.7–2.0 s) about e^(−8/1.85) stays behind, ≈ 0.06 % of the area,
  sent through the restrictor at 126 s; of H₂ (w 0.06–0.09, τ2 2.6–3.3 s) up to 0.3–0.5 % if it crossed with O₂,
  ≈ 0.01 % if 22 s before. In B's H₂-rich files (H₂ 4 400–19 000) the feature after the 126 s switch moves with H₂'s
  area by +0.06 ± 0.03, +0.14 ± 0.03, −0.74 ± 0.38, −0.76 ± 0.24 % of it: mixed in sign, no cut above ≈ 0.2 %. A
  cut would end a tail ≈ 8 s after its apex; it cannot shape the 1–2 s around it. The margin is thin for anything
  the PLOT-Q retains more than O₂ and N₂ (CH₄, CO): E5 measures it.

### 6.3 The stop and the reconnection, quantitatively (`valve3.mjs`)

At the method's 40 °C, "14 / 5.4" the flow shown and the real one (§8.3):

| what | H₂ | O₂ | N₂ | S310 (O₂, never stopped) |
|---|---:|---:|---:|---:|
| the stop's diffusion, σ² = 2·D₁·p̄·t·(1 + k)/u₀² (s²), 14 / 5.4 | 0.025–0.036 / 0.066–0.078 | 0.007 / 0.019 | 0.010 / 0.025 | 0 |
| Golay's gas phase with the timetable, σ with the filter (s), 14 / 5.4 | 0.45–0.50 / 0.49–0.51 | 0.73 / 0.42–0.43 | 0.92 / 0.53–0.54 | 0.58–0.59 / 0.33–0.34 |
| continuous elution over 287 and 302 s (§1's first estimate), σ (s) | 0.86 | 1.56 | — | — |
| fitted σ (s; v626, `p2d`; with the filter) | 0.44–0.63 | 0.32–0.51 | — | 0.22–0.32 |
| the stop and the reconnection: shift of the exit (s), 14 / 5.4; its change across ± 0.005 of the column's moles (s) | −1.93 / −2.34 to −2.36; ≤ 0.003 | −1.93 / −2.35; ≤ 0.002 | −1.94 / −2.38; ≤ 0.001 | — |

- **Diffusion during the stop is H₂-weighted, and larger at the real flow.** At the isolated column's even pressure p̄
  for 90 s, with the k of §6.2: at 5.4 mL/min H₂ 0.066–0.078 s², O₂ 0.019 s² (D: ×4.1 for H₂), 2.6 times the nominal
  flow's (a slower sieve at a lower pressure, its smaller k aside). Against the fitted σ² (H₂ 0.32–0.39, O₂ 0.20–0.26
  s², v626) it is 17–24 % of H₂'s and 7–10 % of O₂'s; of H₂'s excess over O₂ (0.12–0.13 s²) it gives 36–49 % (14–24 %
  at 14). It is the same in A and B (the same 90 s, column flow and pressures; the apexes of A and B agree within
  0.5 s), so it gives nothing of O₂'s +0.045–0.060 s² from A to B; S310, which crosses the moving molsieve and is never
  stopped, changes by ≤ 0.019 s², so that growth sits upstream of valve 3 (the PLOT-Q, the VI, the injection).
- **Golay at the real flow fits.** At the 14 mL/min shown, the gas-phase term (Golay's open tube, as §1) made O₂
  broader than H₂ (0.73 against 0.45–0.50 s) and S310 — O₂ through the molsieve alone — 0.58–0.59 s, where the fits
  give 0.22–0.32 s (σ_max 0.35 s): the first version read that as a molsieve broadening ≥ 3 times less than the open
  tube. At the real 5.4 mL/min the same term gives S310 0.33–0.34, O₂ 0.42–0.43 and H₂ 0.49–0.51 s: the fitted order
  and, within their ranges' top, their sizes. The low flow makes longitudinal diffusion (2D/u) H₂'s main term and
  lowers the transfer term (∝ u, and the smaller k): "O₂ narrower than H₂" needs nothing H₂-specific in the column. What
  stays H₂'s own is the runs' broadening over the H₂ standards (§2.3, 0.17 s² at the same F).
- **The pressure: sealed, then the reconnection.** Sealed, the isolated molsieve's pressure evens out within 1 % in
  8.7 s at 14 mL/min, 10.0 s at 5.4 (open tube, the carrier not adsorbed; argon on the 5A layer slows it by 1 + k_Ar,
  still ≪ 90 s), moving the bands downstream at constant moles. At 216 s the outlet lets out 1.77 / 2.26 s of steady
  flow in a surge (the detector's undershoot to ≈ 226 s: it calibrates the detector's response to the flow, §8.2);
  every band leaves 1.6–1.9 / 2.2–2.4 s earlier than the moles' frame says, the same within 0.3 s for bands from 6 % to
  83 % of the column, and within ≤ 0.004 s across ± 0.005 of the column's moles (a band is 0.002–0.006 wide): the stop
  and the reconnection move a band as a whole. They make no jump, no two slopes, no width: **not the 1–2 s core.** The
  column's flow is the same in both series, which agrees with the core not following F, but the core is not theirs.
- **Valve 3's two paths at one pressure.** In constant flow the EPC holds its model's pressure whichever way valve 3
  sends the PLOT-Q's flow, so the real flow changes with valve 3's state: with the PLOT-Q alone (the restrictor's own
  resistance left out) argon would flow 18 mL/min, 3.4 times the molsieve path's. The level falls by 25 units when the
  restrictor takes over (126 s) and by 23–42 units at 480 s, which the reconnections' calibration (§8.2) reads as
  +23–31 % and +21–48 % more flow through the restrictor (inference): the bypass restrictor is not matched to the
  molsieve. It does not touch §6's timeline or the stop: the permanent gases are in the sealed molsieve from 126 to
  216 s, its even pressure set by its in-line profile before 126 s; only what the PLOT-Q still holds (CO₂, C₂) moves
  faster then, and at the reconnection the molsieve's inlet goes from the restrictor path's pressure to its own in a
  few seconds, changing the shift by tenths of a second at most.
- **S310 with events from 216 s.** Of the three candidates, (a) a slug gathered at valve 3 during the isolation fits
  every fact: its lag equal to S340's (one release at the molsieve's inlet), N₂/O₂ ≈ air's, areas ∝ the isolation's
  length (48 s: 0.45–0.61 of 90 s; 690 s: 3–6 times), and §2.5's facts — A/B 0.74–0.76 (a species: O₂, diluted at the
  cell), not the split's (it never passes the injector), τ1 not stretched (no loop), narrower than the sample's O₂ (no
  PLOT-Q, no stop, no injection). (b) The front of the fresh carrier that enters at 216 s would arrive one hold-up
  later (≈ 247 s at 14 mL/min, ≈ 277 s at 5.4), as a step, not a peak: nothing is there. (c) A system peak of the pressure jump at the
  reconnection would not grow with the isolation's length (the column is even after 9 s, so the jump is the same after
  48, 90 or 690 s): out.
- **The step: the oven's ramp** (§8.2). Of the readings the first version kept open — (i) a front the reconnection
  starts through the molsieve, (ii) the fresh carrier's front one hold-up after 216 s, (iii) a clock outside the event
  table — the method's parameters settle (iii): the oven's ramp starts at 300 s, the fall 3.4–3.6 s later, in every
  chromatogram. (i) and (ii) go: a front of the same carrier carries nothing, and the sieve's hold-up at the real flow,
  61 s, is not 89 s.
- **Valve 2's return at 72 s** (the 10-port's second loop): nothing at the detector (§6.1), as §1 found for the 0.19 min
  connection.

### 6.4 The literature (searched only: abstracts and snippets, full texts blocked by the session's network)

- **Stop-flow GC×GC** (J. Harynuk, T. Górecki, J. Sep. Sci. 27 (2004) 431; J. Chromatogr. A 1105 (2006) 159;
  M. Oldridge, O. Panić, T. Górecki, J. Sep. Sci. 31 (2008), pneumatic stop-flow): the primary column stopped for each
  secondary run; the abstracts report better secondary separations; what they say on the primary bands' broadening
  during the stops is in the full texts, not read here.
- **Interrupted flow in one column** (J. Chromatogr. Sci., 1978, "Gas chromatography column performance under
  interrupted flow conditions"; authors not checked): 1/N grows linearly with the interruption's length — the
  diffusion during a stop adding to σ² in proportion to its time, as §6.3 uses. Unverified beyond the snippet.
- **Stop-flow in series-coupled columns** (the Sacks group, Anal. Chem. 2001, a ballast chamber at the columns' junction
  at the inlet's pressure; authorship unverified): a thesis snippet says the pressure change lasts a few seconds and
  does not affect the peak pattern or the resolution of the rest — a shift without distortion, as §6.3 computes.
- **Stopped-flow and reversed-flow GC** (N. A. Katsanos et al., Chromatographia 14 (1981) 695; N. A. Katsanos, Pure
  Appl. Chem. 65 (1993) 2245): stopping the flow makes narrow extra peaks where a gas meets the carrier at a junction
  and diffuses into it, their areas set by the stops' timing: the closest analogue found to a species gathered at a
  junction during a stop (made on purpose there, from a leak here).
- **Column isolation in permanent-gas analysers** (Agilent application notes): a 6-port valve with an adjustable
  restrictor switches a 5A column in and out; air, CO and CH₄ enter the sieve, which is isolated while CO₂ and the
  heavier pass the PLOT column, then put back to elute them: this method's scheme. Practitioners' advice (a forum, an
  ABB analyser manual): match the bypass restrictor to the sieve's flow, or each switch upsets a TCD's baseline. Air
  diffuses in through leaky fittings, diaphragms and seals (LCGC, "extreme leaks"); a forum reports O₂ and N₂ peaks
  after a valve's return or a gas-saver change (anecdotal). No source found that measures air gathered in an isolated
  column against the isolation's length.

### 6.5 Experiments that tell the candidates apart

- **E1, the isolation's length.** Two blank runs (no sample) with valve 3's 3.6 min "off" at 3.3 and at 4.0 min (72
  and 114 s of isolation): S310 and S340 should keep 94 and 124 s after the reconnection and scale with the isolation
  (0.8 and 1.27 times). (The step at 305 s, which this was also to place, is the oven's: §8.2.)
- **E2, the leak.** Ar (or He) blown over valve 3's body during the isolation: S310 and S340 shrink if air comes in
  there; He shows as a positive peak one molsieve hold-up after 216 s, which also measures t0. A new rotor seal or
  tightened fittings at valve 3 should remove S310 and S340.
- **E3, the flow model.** Answered in part by the method (§8.3): the head pressure is 1.79 atm in constant flow, and
  through the open tubes argon flows 5.4 mL/min, which gives §6.2's factor 2.4. To measure it: the flowmeter readings
  of §7 (R1), or t0 from E2's He (or neon, or an unretained marker): 104 s to the detector at 5.4 mL/min, 54 s at 14.
- **E4, the clocks.** Read (§8.1): the gas saver acts at 120 s and leaves nothing (§8.2); the oven's ramp from 300 s
  makes the step. To confirm: the ramp started at 6 min moves the step to ≈ 365 s; an isothermal run through 480 s
  has neither the step nor the climb.
- **E5, the margin at 126 s.** Valve 3's 2.1 min "on" at 2.0 min: if O₂ and N₂ cross valve 3 ≈ 8 s before 126 s, part
  of them goes through the restrictor (a peak right after the switch, smaller O₂ and N₂ areas); a CH₄ or CO standard
  shows whether they are cut at 126 s already.

## 7. What would settle the rest: readings, and experiments

The method's screenshots answer most of the first version's questions to the user; what is left is a few readings
off the instrument and a few runs.

| first version's question | answered by |
|---|---|
| 1. the loop: a coil or a block; the second loop in the path | the second loop is not in this channel's path (§6.1); the loop's geometry no longer decides τ1, a stirred volume at the inlet's pressure (§8.4) |
| 2. the valve box's temperature; the loop's filling pressure | 100 °C (§8.1); the filling pressure the barometric one (assumed: R3) |
| 3. the inlet: the head pressure, a septum purge, a gas saver | 11.6 psi gauge in constant flow, 1.79 atm; septum purge 0; gas saver 25 mL/min from 2.0 min (§8.1); the step at 305 s is the oven's, not the gas saver's (§8.2) |
| 4. valve 3; the oven's program | the event table (§6); 40 °C to 300 s, then 10 °C/min (§8.1) |
| 5. the detector: makeup, reference, temperature, filter | makeup 5 / 0, reference 15 mL/min (nitrogen's: argon's by §8.3), 250 °C; the filter the same in A and B (§2.5) |

**Readings** (no runs):
- **R1, the real flows.** A volumetric flowmeter at the split vent, and at the TCD's exit with the reference and the
  makeup off, valve 3 off then on (the column through the molsieve, then through the restrictor), then the makeup and
  the reference on in turn (§8.3): the column's flow (5.4 mL/min by open tubes), the restrictor's, the makeup's (the
  dilution wants 1.3–2.6), the inlet's real total.
- **R2, each stream's controller.** The manual's kind for the inlet's total flow and the detector's reference and
  makeup, a thermal mass-flow sensor or a pressure across a restrictor: it fixes argon's factor (1.40 or 0.79) and
  §8.4's reading of τ1 (the fully stirred loop if the inlet's is thermal).
- **R3, the barometric pressure** on the series' dates: the loop's moles follow it (the calibration's transfer, §5).
- **R4, the hardware.** The molsieve's layer (25 or 50 µm: its part number) and whether the makeup's channel stays
  joined to the column's end when the makeup is 0 (a dead leg: E8).
- **R5, since March.** Whether the runs' gas reaches the loop as the standards' does (the same line, flow and
  pressure; the reactor's water), and the log (the PLOT-Q replaced, cut or conditioned, the sieve regenerated): the
  runs' H₂ is broader than the standards' by 0.17 s² at the same F, and every gas peak widened from A to B upstream of
  valve 3 (§2.3–2.4); A's S310 carries a shelf 2.2–3 s after it that B's lacks.

**Experiments** (runs; E1–E5 as §6.5):
- **E6, the stirring.** Valve 2's return at 0.01–0.05 min instead of 0.19 (a stirred loop delivers 1 − e^(−t/τ) of
  its area by then, a plug all of it after its width), or the head pressure scanned at the same flow (a stirred τ1
  follows p, §8.4).
- **E7, the septum pocket.** The septum purge at 3 mL/min, the column's and the total flow unchanged: a septum pocket
  loses its tails (H₂'s w falls by up to half; the O₂ standards' 13 s tail goes, §8.5).
- **E8, the column's end.** The makeup at 5 against 0 at the same split: H₂'s tail with the makeup's channel swept or
  not, and the cell's dilution measured again (0.74 by S310).
- **E9, March replicated.** Split 2:1 with the makeup at 5, today: what of σ's growth from A to B is the configuration
  and what is time (§2.4).
- **E10, the ramp's lag.** The ramp started at 6 min, or the oven's actual temperature logged at 1 Hz from 300 s: the
  step and the S340 − N₂ lag place the column's warming (§8.6).

## 8. The method's parameters (`scripts/method.mjs`, `ramp.mjs`, `pocket.mjs`)

The GC method "TCD Solo NoMet split", as the user's screenshots of every tab show it. This channel is the back one,
the back inlet into the back TCD (the front channel, helium through a PLOT-Q into an FID, is another). **The carrier is
argon** (the user's; the data agree: N₂ elutes at 332 s, O₂ is large, H₂, O₂ and N₂ are all positive with the signal
inverted), **and the software is set to nitrogen**, for the inlet and for the detector's reference and makeup. It
offers no pure-argon gas type, so the setting is fixed, and the user chose the flow values with argon in mind. The
EPC computes and meters every flow as nitrogen's, so **the flows it shows are not argon's** (§8.3). What is read here,
what is measured and what is inferred: the parameters are read (the screenshots); the step's, the climb's and the far
tail's numbers are measured on the data (aggregates, `ramp.mjs`, `pocket.mjs`); the real flows are derived, each
controller's kind assumed (`method.mjs`), and every conclusion drawn from them is marked as an inference.

**The series (an assumption).** The screenshots show split 1:1 with the makeup at 5 mL/min, which is neither series.
A (March) is taken as split 2:1 with the makeup at 5, B (November) and the standards as split 1:1 with the makeup at
0 (the user says it is 0 today), everything else as shown.

### 8.1 What each parameter changes

| parameter | value | what it changes here |
|---|---|---|
| carrier; the software's gas type | argon; nitrogen (inlet, reference, makeup) | every flow the EPC shows is nitrogen's: argon's by each controller's factor (§8.3) |
| back inlet | 250 °C; split; septum purge 0 | D at 250 °C and the head pressure (H₂–Ar 1.23, O₂–Ar 0.30 cm²/s); no purge: the septum region is unswept, a diffusive pocket (§8.5); F = column × (1 + split), no purge term |
| head pressure | 11.599 psi gauge at the start, constant flow | 1.79 atm absolute at 40 °C (barometric 1 atm assumed), 1.90 at 480 s, 2.29 at 1170 s; what the loop re-pressurises to at the injection (§8.4) |
| total flow; split | 28 mL/min, 1:1 (B, standards); 42, 2:1 (A, assumed) | the flow through the loop: V/F 0.536 s (B), 0.357 s (A) as shown; their ratio, ×1.5, whatever the gas factor |
| gas saver | 25 mL/min from 2.0 min | after the injection (1.01 min) and its washout: the inlet's flow falls at 120 s (B 28 → 25, A 42 → 25 as shown); nothing at the detector (§8.2) |
| column in the EPC | "45 m × 530 µm × 4 µm", constant flow 14 mL/min | the head pressure is that model's for nitrogen (11.63 psi computed at 25 °C, 1 atm; 11.48 at 20 °C, 10.86 at 0 °C): the real path (PLOT-Q 15 m, then the molsieve or the restrictor) and argon take what it pushes: 5.4 mL/min through the molsieve (§8.3); the restrictor's flow (valve 3 on) unknown |
| valve box | 100 °C | the loops at 373 K: their moles 0.80 of 25 °C's (§8.4) |
| valves | 1 always on; 2 on at 1.01, off at 1.2 min; 3 as §6; a GSV entry (slot 10) the event table does not use | §6's table holds |
| oven | 40 °C for 5 min, 10 °C/min to 220 °C, run 23 min, post-run 50 °C | §6's timeline and the peaks' elution all at 40 °C; the ramp from 300 s: the step at 305 s and the climb (§8.2); 70 °C at 480 s, 185 °C at 1170 s |
| TCD | 250 °C; reference 15; makeup 5 (A), 0 (B); constant makeup; signal inverted | argon's reference and makeup by the module's factor (§8.3); the gases read positive, more flow through the cell negative (§8.2) |
| data rate | 5 Hz | the filter of §2.5 |

### 8.2 The oven's ramp: the step at 305 s and the climb (`ramp.mjs`)

Measured (medians by series; the step from the trace with none of the sample: each time's level regressed on the
sample's O₂ and H₂ areas over a series' chromatograms, the intercept; the standards' peaks, up to 10⁵ and 3·10⁴, leave
no such trace near their apexes):

| what | A | B | standards |
|---|---:|---:|---:|
| the gas saver at 120 s: the median chromatogram less a line, largest residual within ± 1.5 s (its sd elsewhere) | 0.64 (0.26) | 0.29 (0.20) | 1.65 (0.74) |
| the reconnections: the sealed molsieve's outflow as read, after 48 s; 216 s (units·s, 2–12 s after) | −154; −188 | −169; −229 | −161; −229 |
| the same per % of the flow (valve3.mjs: 2.26 s of steady flow at 5.4 mL/min; 1.77 s at 14) | −0.76; −0.97 | −0.88; −1.13 | −0.86; −1.10 |
| the step: its fall, 293–298 → 312–326 s (units) | −9.2 | −13.1 | −14.2 |
| 10 / 50 / 90 % of the fall at (s) | 303.4 / 304.4 / 306.2 | 303.6 / 305.0 / 306.8 | — |
| the climb, the molsieve in line, 350–470 s (units/s) | 0.218 | 0.231 | 0.237 |
| the climb, the molsieve isolated, 700–1160 s (units/s) | 0.069 | 0.036 | 0.048 |
| at 480 s (valve 3 on), less 470–478 s: the top within 486–520 s; the level over 650–700 s | 33; −23 | 92; −31 | −5; −42 |

A / B: the fall 0.70 [0.60, 0.95] (the fits' 0.84–0.91 are held near −13 by their prior on the step); the climb in line
0.944 [0.914, 0.978], isolated 1.93 [1.77, 2.20]. By file: the fall −9.8 to −16.5, the climb 0.216–0.238 in all ten
files (isolated 0.030–0.070).

- **The clock is the oven's ramp** (inference, strongly supported). No valve switches near 305 s; the program starts
  heating at 300.0 s; the fall begins 3.4–3.6 s later and takes about 3 s (10–90 %), as a column's thermal and
  pneumatic response would, where valve 3's switches take one sample; it is the same in every file, series and sample.
  §6.3's other candidates go: the front the reconnection would send through the molsieve has nothing to carry (the
  same carrier) and would be a band's width, not 3 s; the gas saver acts at 120 s and leaves ≤ 0.3–0.6 units there,
  A's vent changing 5.7 times more than B's (0.64 against its sd 0.26). §6.3 saw A's step 0.8 s before B's (the fits'
  t0); without the prior it is 0.2–0.6 s, and both inlets run 25 mL/min from 120 s, so the inlet's flow is not why.
- **The step is a rise in the cell's flow.** Put back in line, the sealed molsieve lets out the gas it gathered at its
  even pressure: 2.26 s of steady flow over about 10 s at the real flow (valve3.mjs). The detector reads it as an
  undershoot that recovers in 8–10 s, after 48 s and 216 s alike: −0.8 to −1.1 units per % of the flow, more flow
  reading negative (valve 3's other switch, at 126 s, which lets nothing out, shows no such undershoot). So the step, −9 to
  −13 units, is +8 to +16 % of the flow (the calibration good to a factor of about 1.5). In constant flow the ramp's
  start makes a rise of that size (`method.mjs`; inference): the program raises the head pressure by 5.8·10⁻⁴ atm/s,
  the path's gas expands out of it as it warms (+3.0 % at the outlet while the ramp runs), a column behind the
  program runs ahead of it in pressure (+0.5 % at 5 s behind, +2.4 % at 25 s), and the argon adsorbed on the sieve's
  layer comes off (about +7 % for k_Ar ≈ 0.5 and 13 kJ/mol, neither measured). These would last as long as the ramp;
  the level is back by 345 s, so how the rise ends (an oven that catches up with its program after a slow start
  would end it; §8.6 points that way) is not settled.
- **The climb is not the flow.** Read as one it would be −30 % in 150 s, at constant flow. It falls to 0.16–0.32 of
  itself once valve 3 isolates the molsieve at 480 s, and its A / B, 0.94, is neither the makeup's dilution nor the
  flow's: the warming sieve releasing what it holds (water or CO₂ from the samples' gas: inference). With the sieve
  isolated the PLOT-Q's path climbs 0.03–0.07 units/s, A's twice B's.
- **What it changes.** The step in the window's model is the oven's, at the same place in every chromatogram
  (303.4–306.8 s): its prior (t0 305.6 ± 0.6 s, h −13 ± 3) is right and needs no valve or inlet behind it. E1 and E4
  no longer have to decide it (§6.5).

### 8.3 The flows: argon under nitrogen's settings (`method.mjs`)

The EPC's own model reproduces the method's head pressure: nitrogen through 45 m × 0.522 mm at 40 °C, 14 mL/min at
25 °C and 1 atm, needs 11.63 psi gauge (the method's 11.599; at 20 °C 11.48, at 0 °C 10.86): **the EPC refers its
flows to 25 °C and 1 atm, and computes them with nitrogen's viscosity and that model's bore** (inference, within the
0.1 psi the viscosity's 1 % gives). Its pressure is measured, so it is right whatever the gas; every flow it derives
from it, or meters, is nitrogen's:

| stream | how it is set | argon's real flow over the flow shown | shown, A / B (mL/min) | real, A / B (mL/min) | how sure |
|---|---|---:|---:|---:|---|
| column | the head pressure from the EPC's model | 0.38 = 0.787 (viscosity) × 0.49 (bores) | 14 / 14 | 5.4 / 5.4 | the viscosity part sure (η_Ar/η_N₂ 1.27); the bores' part from the layers' nominal thickness: 0.51 with a 25 µm sieve layer (7.2 mL/min), 0.84 at the bare 0.53 mm (11.7) at most |
| inlet total (through the loop) | metered: a thermal mass-flow sensor (assumed) | 1.40 (the molar heat capacities' ratio) | 42 / 28 | 58.8 / 39.2 | the sensor's kind assumed; ×0.79 if a restrictor sets it |
| split vent | the total less the column (no septum purge) | — | 28 / 14 | 53.5 / 33.8 | follows the two above: a split of 10:1 (A) and 6.3:1 (B) |
| reference | the detector's module: a pressure across a fixed restrictor (assumed) | 0.79 (the viscosities) | 15 / 15 | 11.8 / 11.8 | the kind assumed; ×1.40 if a thermal sensor |
| makeup | the same | 0.79 | 5 / 0 | 3.9 / 0 | as the reference; the dilution rules out the thermal sensor (below) |

What each kind of controller predicts where the data can check it:

| inlet; detector | real split, A / B | the column's share, A / B (A/B) | cell flow, A / B (mL/min) | dilution A / B | reference / cell, A / B |
|---|---:|---:|---:|---:|---:|
| as shown | 2.0 / 1.0 | 0.333 / 0.500 (0.667) | 19.0 / 14.0 | 0.737 | 0.79 / 1.07 |
| thermal; restrictor | 10.0 / 6.3 | 0.091 / 0.137 (0.667) | 9.3 / 5.4 | 0.577 | 1.27 / 2.20 |
| thermal; thermal | 10.0 / 6.3 | 0.091 / 0.137 (0.667) | 12.4 / 5.4 | 0.434 | 1.70 / 3.91 |
| restrictor; restrictor | 5.2 / 3.1 | 0.162 / 0.243 (0.667) | 9.3 / 5.4 | 0.577 | 1.27 / 2.20 |

- **The column flows about 5.4 mL/min of argon, not 14** (inference: open tubes inside the nominal layers, no other
  resistance). Four things the nominal flow left unexplained now agree with it: (a) the PLOT-Q's hold-up is 43 s, so
  §6.2's 57 s stage for O₂ and N₂ is k_Q 0.33, what a porous polymer gives the permanent gases near ambient (1.43 at
  14); (b) the molsieve's 61 s gives k O₂ 0.53, N₂ 1.03, their ratio 1.94, the 5A's usual 2–3 (1.48 at 14); (c)
  Golay's gas-phase term with the timetable (§6.3) gives S310 0.33–0.34 s against the fitted 0.22–0.32 (0.58–0.59 at
  14), O₂ 0.42–0.43 against 0.32–0.51 (0.73) and H₂ 0.49–0.51 against 0.44–0.63: H₂ wider than O₂, through the term
  of longitudinal diffusion (2D/u, large at a low flow).
 
- **The dilution does not fit these flows with the makeup as set.** The air peaks' A / B (S310 0.74–0.76, 95 %
  0.67–0.81) pins the column over the makeup at 2.85–3.17 (2.0–4.3): beside 5.4 mL/min the makeup's real flow is
  1.7–1.9 mL/min (1.3–2.6), where a restrictor gives 3.9 (a dilution of 0.58) and a thermal sensor 7.0 (0.43, out).
  Either the column passes more than the open tubes say, or the makeup less than set; a flowmeter settles which. §2's
  conclusions rest only on what the data pin, the cell's stretch ×1.32–1.35 (S310) and the inlet's ×1.5 (any gas
  factor), so they stand.
- **The split's real ratio** is 6.3:1 (B) and 10:1 (A) with a thermal inlet sensor; the column's share A / B is 0.667
  whatever the factor, so §5's transfer of the calibration (×2/3 for the split) stands.
- **The reference's ratio** to the cell's flow changes ×1.7 from A to B (1.27 and 2.20, restrictors). A sensitivity
  that followed it would scale S310 and H₂ alike; they differ (S310 0.74–0.76; H₂'s area per %mol over the split's
  2/3, 0.68 [0.63, 0.70]), so it is not what makes March's H₂ 9 % short: that is H₂'s or March's calibration's.
- **How to check the real flows** (readings, minutes each): a flowmeter (volumetric, read as it is) at the split vent
  (the inlet's real total less the column), and at the TCD's exit with the reference and the makeup off, valve 3 off
  then on (the column through the molsieve, then through the restrictor), then with the makeup and the reference on in
  turn; or the hold-up of an unretained marker (He or Ne through the loop): 104 s to the detector at 5.4 mL/min, 54 s
  at 14. The manual says which kind of sensor each stream has, and so its factor.
- **Which flows this study uses where.** The physics (the hold-ups and k, Golay, the stop, the loop's τ, the pocket,
  the ramp) uses the real flows; the τ1 prior and the method's inputs (§5, §8.4) use the flows as shown, being
  empirical. Valve 3's stop and timeline at the real flow are in §6.2–6.3.

### 8.4 The loop at 100 °C and the inlet at 1.79 atm: τ1 again (`method.mjs`)

The loop is filled at the barometric pressure p_fill and joined at the injection to the inlet at its head pressure p.
A plug carries the sample's moles out in (p_fill/1 atm)(T₀/T_loop)·V/F; a stirred loop at p washes out with
τ = (p/1 atm)(T₀/T_loop)·V/F; refilling it from p_fill to p takes ((p − p_fill)/1 atm)(T₀/T_loop)·V of carrier: T₀ the
flows' reference (25 °C, §8.3), p's absolute, F the real flow. With T_loop 373 K, p 1.79 atm and p_fill 1 atm, in V/F as
shown:

| the inlet's real flow over the flow shown | plug: width (mean; variance, (V/F)²) | stirred loop τ | refilling (the surge) | H₂'s τ1 (0.94–1.08) over the stirred τ | O₂'s (0.72–0.98) over it |
|---|---:|---:|---:|---:|---:|
| 1.40 (argon, a thermal sensor) | 0.57 (0.29; 0.027) | 1.02 | 0.45 | 0.92–1.06 | 0.70–0.96 |
| 1.00 (as shown) | 0.80 (0.40; 0.053) | 1.43 | 0.63 | 0.66–0.75 | 0.50–0.68 |
| 0.79 (argon, a restrictor) | 1.01 (0.51; 0.086) | 1.81 | 0.80 | 0.52–0.60 | 0.40–0.54 |

(Flows referred to 0 °C would scale every time by 0.92.)

- **Not a plug.** A plug of any of these widths has a variance of 0.03–0.09 (V/F)² and no third cumulant; τ1 ≈ V/F is
  an exponential, its variance (V/F)² and its third cumulant 2τ³ (§2.3–2.4). A plug's width can equal V/F as a number,
  but its mean is half of it and its variance a twelfth.
- **With argon metered by a thermal sensor, H₂'s τ1 is the fully stirred loop** (0.92–1.06 of its τ, which is 1.02 V/F
  as shown), and O₂'s 0.70–0.96 of it: a partly stirred loop in which H₂, diffusing 4.1 times faster, comes closer to
  the stirred limit (§3.2's reading). With the flows as shown H₂ would sit at 0.66–0.75 of the stirred loop. Inference,
  resting on the inlet's sensor kind.
- **From A to B** every reading stretches ×1.5 (the head pressure and the loop's temperature are the same in A and B at
  60.6 s; the gas saver comes later): the ×1.46–1.66 places τ1 at the inlet's flow, as before, and cannot tell how
  stirred.
- **What τ1 can tell now:** that the loop washes out as a stirred volume at the inlet's pressure, and, once the inlet's
  sensor kind is read, how far H₂ and O₂ are stirred. What it cannot: what stirs it. The refilling surge (0.16 mL of
  carrier, 0.45 V/F as shown) is still the only candidate in the chain; a scan of the head pressure at the same flow
  (a stirred τ follows p) or of valve 2's return time (an area against the time the loop stays in line) would test it.
- **The prior and the method's inputs (a recommendation).** Keep ln τ1 ~ N(ln(V/F), 0.1) with F as the method shows
  it: it is an empirical prior (H₂ 0.94–1.08 of it, O₂ 0.72–0.98), and on this instrument, whose nitrogen setting is
  fixed, the physics agrees for H₂ (1.43/1.40 = 1.02). For tcd-8: the loop's volume and the inlet's flow at the
  injection as the method shows it (column × (1 + split) + septum purge, which is the total flow on the inlet's page as
  long as the gas saver starts after the injection; here 28 or 42 mL/min). No loop temperature and no inlet pressure:
  they would multiply the prior's centre by 1.43 here, which the data reject unless the gas factor (1/1.40) goes in
  too, three numbers to learn one constant the data already give. On another instrument, or another gas setting, H₂'s
  free τ1 on its first runs says whether V/F still holds.

### 8.5 The septum region with no purge (`method.mjs`, `pocket.mjs`)

With the septum purge at 0 the inlet's septum region is unswept: a dead end joined to the flow, which takes in what
passes by diffusion and gives it back slowly. It takes the fraction w = G/F_v (G = D·A/ℓ its conductance, F_v the
inlet's volumetric flow) and returns it with τ = 4ℓ²/(π²D) (its slowest mode), D at the inlet's 250 °C and 1.79 atm
(H₂–Ar 1.23, O₂–Ar 0.30 cm²/s, ×4.11). Taken as all of H₂'s slow tail in B (τ2 3.0–3.3 s, w 0.089–0.094), it is
3.0–3.2 cm deep, 0.04–0.06 mL/s of conductance and 0.12–0.20 mL: a septum head's size.

| prediction | a diffusive pocket | with a boundary layer at its mouth (G ∝ D^(2/3)F^(1/3)) | the data |
|---|---:|---:|---|
| H₂, A → B: w | ×1.50 | ×1.31 | ×1.39–1.55 [1.09, 1.84] |
| H₂, A → B: τ | ×1.00 | ×1.14 | ×1.27–1.47 [1.19, 1.70] |
| O₂ beside H₂ (B): w; τ | 0.022–0.023; 12.3–13.6 s | 0.035; 8 s | the runs' slow tail 0.038–0.050 at 1.8–2.0 s (another element, §3.2); a tail of 1.0–1.5 % at ≈ 13 s in the O₂ standards (below) |

The O₂ standards less the small ones (O₂ 1 000–5 000: the same step, S310 and baseline), by load (`pocket.mjs`):

| O₂'s area | excess at 312 / 316 / 320 / 324 s (units) | the exponential from O₂'s apex that fits it: τ (s); w |
|---:|---:|---:|
| 9 367 | 5.3 / 4.2 / 0.4 / 0.7 | 6.0; 0.014 |
| 19 060 | 9.9 / 6.8 / 7.8 / 1.3 | 17.5; 0.015 |
| 48 238 | 18.4 / 14.5 / 9.6 / 4.8 | 13.0; 0.010 |
| 96 490 | 36.0 / 25.8 / 17.0 / 12.6 | 13.0; 0.010 |

- **The weight's growth from A to B fits a pocket** (w ∝ D/F: ×1.5 for H₂, ×1.39–1.55 observed); **its time's does
  not** (the pocket's ×1.00–1.14 against τ2's 95 % lower bound 1.19): it is not all of H₂'s change from A to B.
- **One pocket for both gases' fitted slow tails is out** (a pocket makes O₂'s 4.1 times longer than H₂'s; the fits'
  O₂ τ2 is 0.6 of H₂'s). **But the pocket's own O₂ tail is there**: in the O₂ standards (B: no makeup, purge 0) a
  tail of ≈ 13 s (6–17.5 by load) and 1.0–1.5 % of O₂'s area, proportional to the load from 9 400 to 96 500, at 4.1
  times H₂'s 3.0–3.3 s and with half to two-thirds of the weight a pocket holding all of H₂'s slow fraction would give
  it (0.022). The excess is measured; that it is a D-weighted pocket shared with H₂ is inference (a slow site on the
  column would saturate rather than grow with the load, and the overload's rear lies within 2–3 s of the apex). In the
  runs (O₂ 100–1 300) it is below the noise, and the window, ending 24 s after O₂'s apex, lends its part to the
  baseline and the step.
- **Where:** the septum region (purge 0 in A and B: its weight ∝ 1/F, as H₂'s), or the column end's makeup channel
  (closed in B only). The septum purge at 3 mL/min with the column's and the total flow unchanged empties a septum
  pocket's tails (H₂'s w falls, O₂'s 13 s tail goes: E7); the makeup at 5 against 0 tests the column's end (E8, §7).

### 8.6 The ramp inside the fit window (`method.mjs`)

H₂ (287 s) and O₂ (302 s) elute at 40 °C; O₂'s rear, S310 (310 s) and S340 (340 s) as the oven starts. A band in the
warming molsieve moves faster by d ln(t0(1 + k))/dT, the sieve's hold-up shortening at constant flow (−2.0·10⁻³ /K)
and k falling with the isosteric heat (assumed H₂ 8, O₂ 15, N₂ 19 kJ/mol): H₂ −4.2, O₂ −8.4, N₂ −13.8·10⁻³ /K.

| the column's lag behind the program (s) | ΔT at 305 / 310 / 320 / 336 s (K) | O₂'s apex earlier by (s) | S310 earlier by (s); compressed by | S340 − N₂ shorter than S310 − O₂ by (s) |
|---:|---:|---:|---:|---:|
| 0 | 0.83 / 1.67 / 3.33 / 6.00 | 0.003 | 0.070; 1.4 % | 0.60 |
| 5 | 0 / 0.83 / 2.50 / 5.17 | 0.000 | 0.017; 0.7 % | 0.56 |
| 25 | 0 / 0 / 0 / 1.83 | 0 | 0; 0 | 0.20 |

- **Nothing for the slow tails or the overload reading.** At most S310 moves 0.07 s and O₂'s rear (304–310 s) is
  compressed by ≤ 1 %, below the slow-tail parameters' intervals (§3.2); the overload reading rests on a rear that
  grows with the load, and the ramp is the same at every load and compresses the rear rather than stretching it.
- **The sieve warms late.** S340 − N₂ equals S310 − O₂ within 0.13 s (§6.1), where a column 0–5 s behind the program
  would shorten it by 0.56–0.60 s: the molsieve has warmed by ≲ 1–2 K at 336 s, a lag of ≈ 25 s or more at the ramp's
  start (inference; the heats assumed).
- **What the ramp puts into the window is the step** (§8.2): a fall of about 3 s at 303.4–306.8 s, under O₂'s rear and
  before S310. The fits' logistic takes 2.0–3.1 s for it (median widths 0.45–0.70 s) with its prior; where they differ
  it trades with O₂'s slow tail and S310's area only in small peaks (O₂ 100–1 300 in the runs against a step of
  9–13 units), a bias the same at every load, not the overload's signature.

### 8.7 What the parameters change elsewhere in this study

- §6.2–6.3 are redone at the method's 40 °C, with the nominal 14 mL/min and the real 5.4 side by side.
- §1's ranges (the loop's temperature, the oven, the inlet's pressure, the VI's temperature, the detector's) are now
  values: 100 °C, 40 °C until 300 s, 1.79 atm, 250 °C, 250 °C. Its rows on the loop are read again by §8.4.
- §3.1's map, §5's inputs and §7's questions follow §8.2–8.5.

## 9. Scripts

Every script that reads the user's data takes its folder as an argument, writes outside the repository (OUT) and
prints only aggregates, counts and file names. The fixtures of `synth.mjs`, `check.mjs` and `family.mjs` are synthetic.

| script | what it does |
|---|---|
| `scripts/gas.mjs` | the carrier and the columns, shared by `chain.mjs`, `valve3.mjs` and `method.mjs`: argon's and nitrogen's viscosities, the gases' diffusion coefficients in argon, the bores, the compressible Poiseuille flow both ways (the head pressure for a flow, the flow for a head pressure), the mean pressure and a segment's hold-up (no data) |
| `scripts/chain.mjs` | §1: each element's time scale from the hardware's numbers and their ranges, the detector with the makeup (no data) |
| `scripts/lib.mjs` | the free-form recovery: each peak isolated by a free fit's model, the stacks, the bins' responses (Gaussian, ⊗ exponential, ⊗ rectangle) in closed form, non-negative least squares (Lawson–Hanson), the alignment, the stacks' equations in q (a histogram ⊗ a kernel) and the transfer kernel, a parametric kernel's bins, the two-stage bootstrap draw |
| `scripts/recover.mjs` | §2.1–2.2: σ_max, τ_max and the recovered pulse of each stack |
| `scripts/transfer.mjs` | §2.3: the kernel between two stacks and its cumulants |
| `scripts/kernel.mjs` | §2.4: the parametric transfer kernel (an exponential stretched by r, a Gaussian, a slow fraction), its χ², the simplex fit |
| `scripts/scaling.mjs` | §2.4: which flow each element follows: the models by pair, their bootstrap intervals, O₂'s profile in r |
| `scripts/areas.mjs` | §2.5: S310's area, the baseline step, the gases' area per %mol (the GC tables, the app's reader) by series, A / B with its interval |
| `scripts/noise.mjs` | §2.5: the noise's correlation by lag, σ_h and the first differences, by series and file |
| `scripts/synth.mjs` | §2: the tools on synthetic stacks of known shape |
| `scripts/params.mjs` | §3.2: the fitted tails read physically, by series and gas, B over A with its interval, Δσ², τ1's slope with the area; the O₂ standards against the load |
| `scripts/phys.part.js` | §3.3: the physical shapes (`chain`, `chainE`, `chain2`) with analytic derivatives, their priors, limits and analytic-start classes |
| `scripts/engine.mjs` | gc-starts' engine with `phys.part.js` spliced in (no option of this study: gc-starts' own, the app's doubles) |
| `scripts/check.mjs` | the shapes' derivatives against central differences, their areas, the EMG limit |
| `scripts/family.mjs` | the analytic start's classes for these shapes (gc-starts' rule) |
| `scripts/run.mjs`, `bench.mjs` | gc-starts' run and bench with this study's engine |
| `scripts/table.mjs` | §4: gc-final's comparison table with this study's engine and the parameters a window |
| `scripts/events.mjs` | §6.1: valve 3's and valve 2's switches against the timetable, what follows each reconnection (apexes, areas, A / B, ρ with O₂), the level around the step, the feature after 126 s against H₂ |
| `scripts/valve3.mjs` | §6.2–6.3: the flow model with the molsieve in line at the method's 40 °C and a column flow (`--flow`, the 14 shown by default; `method.mjs` gives the real one), each band's place at 126 and 216 s, the sealed column's pressure and the reconnection (a pressure field and the bands riding it), the stop's diffusion and Golay with the timetable, the air of one isolation (no data; the medians it uses quoted) |
| `scripts/method.mjs` | §8: the EPC's model against the method's head pressure, the column's real flow through the bores, each stream's factor for argon under nitrogen's setting and what each kind of controller predicts at the cell and the split, the loop at 100 °C and 1.79 atm (plug, stirred, refilling), the oven's ramp (the outflow, a lagging column, the bands in the warming sieve), the septum pocket (no data; the fitted numbers it compares with quoted) |
| `scripts/ramp.mjs` | §8.2: the gas saver at 120 s, the reconnections' outflow as the detector reads it, the step without the sample (its fall, its times, A / B, by file), the climb with the molsieve in line and isolated (by series and file, A / B), the level at 480 s |
| `scripts/pocket.mjs` | §8.5: the O₂ standards less the small ones by load, the far tail's exponential from O₂'s apex, beside a shared pocket's prediction from H₂'s tail in B |

To reproduce, from `scripts/` (DATA the user's folder, OUT a scratch folder; `A2="^(2026\.03|HG)"`; TW the seven
twins `recip scale nudge nudgeM nudge7 nudge7M nudge5`; P=`tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1`):

```sh
node chain.mjs; node valve3.mjs; node valve3.mjs --flow=5.37; node method.mjs; node check.mjs OUT; node family.mjs OUT --check; node synth.mjs
r(){ node run.mjs DATA OUT --free --spec=$1 --save=$2 --workers=1 --split2="$A2"; }
r "" f0; for t in $TW; do r $t f0-$t; done
r p2c,tolF6,rebound f-p2c+tolF6+rebound
for m in psaw p2d; do r $m,$P f-$m+${P//,/+}; for t in $TW; do r $m,$P,$t f-$m+${P//,/+}+$t; done; done
for s in chainE,tolF6,rebound chain,tolF6,rebound chain,$P chain2,tolF6,rebound chain2,tolF6,rebound,vfT1,vfsd0.1; do r $s f-${s//,/+}; done
C=chain,tolF6,rebound,vfT1,vfsd0.1; r $C f-${C//,/+}; for t in $TW; do r $C,$t f-${C//,/+}+$t; done
node recover.mjs OUT; node transfer.mjs OUT; node transfer.mjs OUT --run=f0
node scaling.mjs OUT --boot=60; node scaling.mjs OUT --run=f0 --boot=60
node areas.mjs DATA OUT; node areas.mjs DATA OUT --run=f-p2c+tolF6+rebound; node noise.mjs OUT; node events.mjs OUT
node ramp.mjs OUT; node pocket.mjs OUT; node pocket.mjs OUT --run=f-p2d+${P//,/+}
node params.mjs OUT --runs=f0,f-p2d+${P//,/+}; node params.mjs OUT --runs=f-p2c+tolF6+rebound
node bench.mjs DATA OUT --specs=";psaw,$P;p2d,$P;$C;chain2,tolF6,rebound,vfT1,vfsd0.1" --rounds=3 --split2="$A2" > bench.md
node table.mjs OUT --rows="v626:f0,sawtooth:f-psaw+${P//,/+},p2d:f-p2d+${P//,/+},physics only:f-${C//,/+},two stirred volumes:f-chain2+tolF6+rebound+vfT1+vfsd0.1" --bench=bench.md
```

## References

- G. I. Taylor, Dispersion of soluble matter in solvent flowing slowly through a tube, Proc. R. Soc. A 219 (1953) 186;
  R. Aris, On the dispersion of a solute in a fluid flowing through a tube, Proc. R. Soc. A 235 (1956) 67.
- V. Ananthakrishnan, W. N. Gill, A. J. Barduhn, Laminar dispersion in capillaries, AIChE J. 11 (1965) 1063 (the
  regimes: convection alone, the transition, Taylor–Aris; D·t/r² ≳ 0.8 for the last).
- W. R. Dean, Note on the motion of fluid in a curved pipe, Phil. Mag. 4 (1927) 208.
- O. Levenspiel, Chemical Reaction Engineering, 3rd ed., Wiley 1999, ch. 11–15 (residence times: the laminar
  tube's E = τ²/2t³ past τ/2, the stirred tank, the dispersion model).
- E. N. Fuller, P. D. Schettler, J. C. Giddings, Ind. Eng. Chem. 58 (1966) 18; E. N. Fuller, K. Ensley, J. C.
  Giddings, J. Phys. Chem. 73 (1969) 3679 (binary diffusion coefficients, the diffusion volumes used here).
- T. R. Marrero, E. A. Mason, Gaseous diffusion coefficients, J. Phys. Chem. Ref. Data 1 (1972) 3 (H₂–Ar, O₂–Ar).
- M. J. E. Golay, in Gas Chromatography 1958, Butterworths 1958, p. 36 (the open tube's plate height).
- J. Harynuk, T. Górecki, Comprehensive two-dimensional gas chromatography in stop-flow mode, J. Sep. Sci. 27 (2004)
  431; Comparison of comprehensive two-dimensional gas chromatography in conventional and stop-flow modes, J.
  Chromatogr. A 1105 (2006) 159; M. Oldridge, O. Panić, T. Górecki, stop-flow GC×GC with pneumatic switching, J. Sep.
  Sci. 31 (2008) (abstracts only; the volume's pages not checked).
- Gas chromatography column performance under interrupted flow conditions, J. Chromatogr. Sci. (1978) (a snippet:
  1/N linear in the interruption's length; authors and pages not checked).
- Stop-flow operation of a series-coupled column ensemble with a ballast chamber, Anal. Chem. (2001), the Sacks group
  (a snippet of a related thesis; not checked).
- N. A. Katsanos, G. Karaiskakis, D. Vattis et al., Diffusion coefficients from stopped-flow gas chromatography,
  Chromatographia 14 (1981) 695; N. A. Katsanos, Pure Appl. Chem. 65 (1993) 2245 (flow perturbation: stop peaks
  at a junction; abstracts only).
- Agilent, [Analysis of permanent gases](https://www.agilent.com/cs/library/slidepresentation/public/analysis-of-permanent-gases-may172023.pdf)
  (column isolation: a 6-port valve with an adjustable restrictor switching a 5A column); LCGC,
  [Extreme leaks](https://www.chromatographyonline.com/view/extreme-leaks-0) (air diffusing in at fittings and seals);
  [chromforum](https://www.chromforum.org/viewtopic.php?p=84669) (matching the bypass restrictor; practitioners').
- J. C. Giddings, H. Eyring, A molecular dynamic theory of chromatography, J. Phys. Chem. 59 (1955) 416 (the
  adsorption–desorption tail: a fraction held for exponential times).
- G. Guiochon, A. Felinger, D. G. Shirazi, A. M. Katti, Fundamentals of Preparative and Nonlinear Chromatography,
  2nd ed., Academic Press 2006 (overload with a convex isotherm: a sharp front, a stretched rear).
- C. L. Lawson, R. J. Hanson, Solving Least Squares Problems, Prentice-Hall 1974, ch. 23 (NNLS).
- Agilent, [Understanding the inlets: how to choose the right one](https://www.agilent.com/cs/library/eseminars/Public/Understanding%20the%20Inlets%20How%20to%20Choose%20the%20Right%20One.pdf)
  (the Volatiles Interface's internal volume, about 35 µL: a seminar's slide, not confirmed in a manual);
  [the single-filament TCD's 3.5 µL cell](https://www.agilent.com/cs/library/applications/5988-9260en.pdf);
  [TCD troubleshooting](https://www.agilent.com/library/support/documents/a16093.pdf) (the two streams switched
  over the filament about five times a second).

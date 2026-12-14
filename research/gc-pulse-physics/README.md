# GC fit: the injection pulse from physics — what each element of the chain does, and what the data confirm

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

**In short:**
- **Valve 3 stops the molsieve from 126 to 216 s, with the permanent gases in it** (§6). The time axis is the run's:
  valve 3's switches show at 0, 48, 126, 216, 480 and 1170 s in all 439 chromatograms (March, November, the standards
  alike), within one sample of the table; "off" is the molsieve in line. The sample's O₂ and N₂ had crossed valve 3
  only ≈ 8 s before 126 s (H₂ 8–42 s), so the bands sit in the molsieve's first 5–30 % during the 90 s stop; nothing
  is cut at 126 s beyond ≈ 0.1–0.2 % of H₂'s area, and valve 2 (60.6 s, 72 s) leaves no trace at the detector. The
  stop adds a Gaussian by diffusion, H₂ 0.025–0.041 s², O₂ 0.007–0.008 s² (H₂-weighted, ×4.1), the same in A and B;
  the pressure evens out in ≤ 9 s and the reconnection moves every band 1.6–1.9 s earlier as a whole (≤ 0.004 s
  across a band). So the stop explains 13–28 % of H₂'s excess σ² over O₂'s, nothing of the growth from A to B, and
  not the 1–2 s core.
- **S310 is air gathered at valve 3 while the molsieve is isolated: its O₂** (§6.1, inference the data support from four
  sides). Every reconnection releases a pair: S310 and a peak at 340 s (S340) after 216 s, 7.7–8.4 s behind the
  sample's O₂ and N₂ (the same lag for both: a release at the molsieve's inlet), N₂/O₂ in area 3.2–3.3 (air 3.73 by
  moles), both diluted by the makeup (A/B 0.75, 0.77), not the sample's; the 0–48 s isolation's pair at 233 and 265 s,
  0.45–0.61 of it (48/90 = 0.53), and the 480–1170 s isolation's at 1243–1245 s, 3–6 times it (7.7 in proportion).
  About 2.5 nL of O₂ per 90 s (8 nL/min of air), 0.6 ppm when the column flows. **The step at ≈ 305 s is no valve's**:
  no event then; it is the front of a fall of 9–13 units that lasts to ≈ 330 s, then a steady climb (+30–40 by 480 s),
  the same with every sample, a flow or pressure change (A/B 0.84–0.91), started 89 s after the reconnection or by a
  clock outside the valve table (the oven's or the inlet's program); E1 and E4 (§6.5) tell which.
- **From A to B two flows change, not one** (§1, §2.4). The inlet's, 42 → 28 mL/min, stretches the loop's and the
  VI's times ×1.5; the cell's, 19 → 14 mL/min, stretches the cell's, the makeup tee's and any volume it sweeps
  ×19/14 = 1.36; and the TCD, a concentration detector, gives A ×14/19 = 0.737 of B's area for the same moles. The
  two stretches differ by 10 %: one A → B comparison tells them apart only for an element measured to a few per
  cent, or with a control that passes one side alone.
- **S310 is that control: a species that passes the cell and not the injector** (§2.5). Its area A/B is 0.74–0.76
  [0.67, 0.81], the cell's dilution (undiluted, 1, is out); it does not follow the sample (ρ with O₂'s area −0.18 to
  0.13; its τ1 does not stretch, ×0.94–1.08); the baseline step at 305 s, a flow or pressure change, goes 0.84–0.91.
  So the downstream side is not the same in A and B, and S310's invariance never showed that it was: what S310 shows
  is that the cell's flow changes nothing visible there but the areas. In its core, no exponential stretched (any
  stirred volume at the cell ≤ 20–41 µL; the gases' washout put there costs 440 noise units) and no Gaussian added
  beyond 0.019 s². It controls what lies between valve 3 and the cell, the molsieve's moving part included (S310 is O₂
  released at the molsieve's inlet at 216 s, §6.1), not anything upstream of valve 3, nor the stop.
- **The injection's exponential washout stays the loop's: τ1 ≈ V/F, the inlet's flow** (§2.4, §3.2). H₂'s τ1 is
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
  hardware's log since March has to say which (§7).
- **H₂'s slow tail cannot be placed between the two flows** (§3.2). Its weight ×1.39–1.55 [1.09, 1.84] and its time
  ×1.27–1.47 [1.19, 1.70] from A to B hold ×1.36 and ×1.5 alike. Not a gas-blind volume at the cell (S310's slow
  fraction is lighter in B, ×0.84–0.90 [0.75, 1.00]); an F-scaled slow volume upstream, or a pocket at the column's
  end that the makeup swept in A and that empties by diffusion in B (H₂ diffuses 4.1 times faster than O₂), remain.
  The H₂ standards (B, no makeup) carry B's tail.
- **The concentration response follows the makeup, as far as March's calibration says** (§2.5). A's H₂ area per %mol
  is 0.455 [0.42, 0.46] of B's, against 0.491 for the split and the makeup and 0.667 for the split alone; O₂ has %mol
  in B only. A calibration holds for the makeup it was made with (§5).
- **The loop's own hydrodynamics predict a plug, not that exponential** (§1). At these flows the loop is deep in
  the Taylor–Aris regime (radial diffusion 6–880 times faster than the flush, Pe 80–17 000): it would deliver a
  rectangle of width V/F with edges of 0.005–0.23 s, whose variance (≤ 0.024 s²) the data cannot see beside the
  column's σ² ≈ 0.2–0.4 s². Laminar segregated flow (flat, then τ²/4t²) is excluded for the same reason, and the
  0.19 min connection leaves nothing behind. **Something stirs the loop's content as it leaves**: the only
  element of the chain that can is the switch itself (re-pressurising the loop from about 1 atm to the inlet's
  1.6–3.0 atm takes 0.16–0.50 mL of carrier in a surge; the detector sees no trace of it, §6.1); the VI's 35 µL
  (0.05–0.18 s) is too small. Hardware questions in §7.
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
  flow. With gc-p2d-speed's exact speed-ups it costs ×1.40 of v626's time (the run files ×1.62), within the user's ×2
  ([../gc-p2d-speed/README.md](../gc-p2d-speed/README.md)).

## 1. The chain, element by element (`scripts/chain.mjs`)

The plumbing (the user's): Ar EPC → valve 2 (10-port, two 0.25 mL loops) → Back Volatiles Interface (split, no
liner) → HP-PLOT-Q 15 m × 0.53 mm → valve 3 (molsieve 5A 30 m × 0.53 mm in line, or a restrictor) → TCD. The
unknowns are taken over ranges: the loop's tubing (ID 0.51–2.16 mm), its temperature (25–150 °C), the oven
(35–100 °C), the VI (100–250 °C), the inlet pressure (1.63–1.82 atm with PLOT-Q alone, 2.57–2.98 atm with the
molsieve in line, from compressible Poiseuille flow of 14 mL/min of Ar), the detector's (150–250 °C). The TCD's
makeup is known: 5 mL/min in A, 0 in B.
Diffusion coefficients by Fuller, Ensley and Giddings: H₂–Ar 0.823, O₂–Ar 0.200 cm²/s at 25 °C and 1 atm (Marrero
and Mason's recommended values 0.83 and 0.20).

| element | functional form | time scale, A / B | scales with | what the data say |
|---|---|---:|---|---|
| loop, Taylor–Aris (D·t/r² = 6–880 ≫ 1, Pe 80–17 000) | a plug of the sample's moles: rectangle of width V/F·(p_fill/1 atm)(298 K/T_loop), erf edges σ_t | width 0.25–0.36 / 0.38–0.54 s; edges 0.005–0.13 / 0.007–0.23 s | F (inlet) | invisible: its variance ≤ 0.024 s² beside σ² 0.2–0.4 s²; O₂'s A→B change leaves ≤ 0.01–0.03 s² for it |
| loop, laminar without diffusion | flat to τ/2, then τ²/(4t²) (a t⁻² tail) | τ 0.41–1.07 / 0.61–1.60 s; 0.9–3.5 % left at 11.4 s | F | excluded: radial diffusion is 6–880 times faster than the flush |
| loop, stirred | e^(−t/τ), τ = V/F·(p_loop/1 atm)(298 K/T_loop) | 0.41–1.07 / 0.61–1.60 s (1.15–3.0 V/F) | F | **an exponential washout of τ ≈ V/F is what the data show** (§2.3); its magnitude needs the low end of this range (a hot loop, PLOT-Q alone) or a stirred volume holding the loop's gas at 1 atm, 25 °C |
| Dean flow in a coil (radius 1 cm) | secondary vortices: less Taylor dispersion | De 5–20 | — | does not turn the plug into a washout |
| valve 2's rotor | a ramp in time | ~0.05–0.2 s (assumed, typical pneumatic rotor) | — | invisible (variance ≤ 0.003 s²) |
| valve 2: re-pressurising the loop | a surge of 0.16–0.50 mL (std) into a loop at ≈ 1 atm | 0.22–0.71 / 0.34–1.06 s at F; 0.34–1.06 / 0.67–2.12 s at F − F_col | F | the only element able to stir the loop's content |
| VI's volume (35 µL) | e^(−t/τ_VI) | 0.05–0.12 / 0.07–0.18 s (0.13–0.33 V/F) | F | small; O₂'s skewness 1.7–1.8 (< 2) leaves room for it |
| the split | the column takes F_col/F of what passes | 1/3 / 1/2 | areas | — |
| column (PLOT-Q, molsieve) | Gaussian (Golay), adsorption tails | Golay's gas phase with the timetable (injection at 60.6 s, the molsieve stopped 126–216 s, §6.3): σ H₂ 0.45–0.50, O₂ 0.70–0.74, S310 0.56–0.59 s with the filter (continuous elution over 287 and 302 s: 0.86, 1.56 s) | gas, not F | fitted σ H₂ 0.44–0.63 s, O₂ 0.32–0.51 s, S310 0.22–0.32 s: O₂ narrower than H₂, and S310 (O₂ through the molsieve alone) narrower than Golay by ≥ 3× in σ²: the open tube's gas-phase term does not describe this molsieve (§6.3); a non-Gaussian core, downstream; the large O₂ standards' load-dependent rear |
| valve 3: the molsieve stopped, 126–216 s (§6) | longitudinal diffusion, σ² = 2·D₁·p̄·t·(1 + k)/u₀²; the pressure evens out (sealed), then the surge at the reconnection | H₂ 0.025–0.041, O₂ 0.007–0.008 s²; even within 1 % in 9 s; every band 1.6–1.9 s earlier, ≤ 0.004 s across a band | gas (∝ D), not F | the same in A and B: 13–28 % of H₂'s excess over O₂ in σ², none of the growth A → B, no core |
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
  gathers while the molsieve is isolated (§6.1). The step at 305 s, which a flow or pressure change at the detector
  gives, scales 0.84–0.91, not as a concentration; no valve switches then (§6.1). In the standards S310 is larger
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
| an exponential washout ∝ 1/F (the inlet's flow) | e^(−t/τ), τ = V/F … 3 V/F (stirred) | **yes**: H₂'s τ1 0.94–1.08 V/F in every series, ×1.46–1.66 A → B (95 % lower bounds 1.34–1.50); the slowest exponential in each gas peak ∝ 1/F (H₂ 0.50 → 0.75 s, both 1.40 V/F); not at the cell, where S310 allows ≤ 20–41 µL (§2.4); O₂'s stretched part 0.60–0.61 V/F, its stretch alone not resolving ×1.5 from ×19/14 |
| the loop's plug (Taylor–Aris) | a rectangle of ≤ V/F | **not resolvable**: stretched ×1.5 a rectangle of V/F adds 0.013 s², symmetric, which O₂'s Gaussian change of 0.05 s² (§2.4) would hold unseen |
| laminar segregated washout | flat, then t⁻² | **excluded** by the diffusion numbers; nothing in the data needs it |
| the VI's volume | e^(−t/τ_VI), 0.13–0.33 V/F | **compatible, not resolved**: inside O₂'s stretched exponential (0.60–0.61 V/F, §2.4) or beside it |
| the switch: rotor, re-pressurisation | a ramp ≤ 0.2 s; a surge of 0.16–0.50 mL | the rotor invisible; the surge is the only candidate for the stirring (not testable from the data alone) |
| the 0.19 min connection | a cut at 11.4 s | **none** needed (nothing left in the loop by then); valve 2's switches leave no trace (§6.1) |
| the column's Gaussian | σ, gas-specific, not ∝ 1/F | **yes**: σ_max 0.45–0.50 s (O₂), 0.50–0.65 s (H₂); after removing Exp(V/F) O₂'s core is Gaussian to ±1 % in σ² over ±1.2 s; O₂ narrower than H₂, against Golay's gas-phase term even with the timetable; S310 shows that term overestimates this molsieve (§6.3) |
| the molsieve's 90 s stop (valve 3, §6) | a Gaussian ∝ D: H₂ 0.025–0.041, O₂ 0.007–0.008 s²; a common shift of 1.6–1.9 s | **compatible, small**: 13–28 % of H₂'s excess over O₂ in σ²; the same in A and B |
| the column's slow fraction | (1 − w)δ + w·Exp(c) | **yes** (today's second tail, read physically; O₂'s grows with the load) |
| an H₂-weighted slow element | a poorly swept volume upstream (∝ 1/F), or an unswept pocket at the column's end with no makeup (B) | **suggested** by H₂'s slow fraction ×1.39–1.55 [1.09, 1.84], τ2 ×1.27–1.47 [1.19, 1.70] A → B: ×1.5 and ×19/14 alike; not gas-blind at the cell (S310's ×0.84–0.90) |
| the detector | cell τ 0.011 / 0.015 s; symmetric FIR σ_h 0.19–0.21 s; area ∝ moles/F_cell | **yes**: the noise's correlation (a single pole rejected), the same filter in A and B; S310 (σ ≤ 0.32 s, τ1 ≤ 0.20 s) bounds it; S310's area A/B 0.74–0.76, the makeup's dilution 14/19 (§2.5) |
| a Gaussian broadening from A to B | (none from the makeup: ≤ 0.004 s² for swept volumes ≤ 20 µL; none from the stop, the same in A and B) | **found, not the makeup's**: O₂ +0.045–0.060 s², S310's core ≤ 0.019 s² (§2.4); S310 crosses the moving molsieve, so upstream of valve 3 (the PLOT-Q, the VI, the injection), cause unknown (§7) |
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
  and fills it more; S310 rules out only a gas-blind volume at the cell. The H₂ standards (B) carry B's tail. Where
  it is, the hardware has to say (§7). Valve 3 cuts at most ≈ 0.2 % of H₂ from it: H₂ crossed valve 3 8–42 s before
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

Empty: no prior, the same shape with its generic or analytic start. The inlet pressure and the loop's temperature
would turn V/F into the stirred loop's own time (V·p/(F·1 atm)·298 K/T) if the hardware confirms that reading
(§7); they are not inputs of the shape, and the soft prior does not need them.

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
  and elutes at 233 and 265 s (P232, P265), 74.7–77.4 s before S310 and S340 (the moles' frame gives 78 + 1.6–1.8 s,
  `valve3.mjs`: the flow between 48 and 126 s a few per cent slower, or a slower release, would take the 2–5 s), with
  0.45–0.61 of their areas against the isolations' 48/90 = 0.53. The 480–1170 s isolation (690 s) gives a pair 73.0
  and 74.7 s after 1170 s, 3–6 times the 90 s one (7.7 in proportion; its N₂/O₂ 3.8–5.4), nearly unresolved: the
  molsieve is hotter by then (the baseline climbs by ≈ 300 units after 1170 s; the oven's program is not in the event
  table). Inference, from these four sides: **S310 and S340 are the O₂ and N₂ of air that enters valve 3's molsieve
  side while the molsieve is isolated** and collects there in proportion to the time, ≈ 2.5 nL of O₂ in 90 s (by B's
  O₂ calibration; air ≈ 8 nL/min, 1.4·10⁻⁷ mbar·L/s), 0.6 ppm and invisible once the column flows.
- **The step at ≈ 305 s is no valve's.** No event falls near it (the last is at 216 s). In the median chromatograms
  the level falls by 9–13 units between 240–282 s and 312–328 s, the fall at 304.8 (A) – 305.6 s (B, standards) by the
  fit, and climbs back steadily from ≈ 330 s (+30–40 units by 470–478 s, ≈ 0.25 a second). It is the same with every
  sample (−10 to −12; ρ with O₂ ≈ 0), and not a concentration (A/B 0.91 [0.82, 1.02], `p2c`'s 0.84 [0.79, 0.90], the
  dilution's 0.737 outside): a flow or pressure change at the detector.

### 6.2 Where the bands are at 126 and 216 s (`valve3.mjs`)

The flow model (14 mL/min of Ar through both columns as open tubes, the oven 35–100 °C): inlet 2.57–2.98 atm, valve 3
(the molsieve's inlet) 2.22–2.56 atm, the isolated molsieve even at 1.69–1.90 atm; hold-ups t_Q 22.7–23.7 s (PLOT-Q)
and t0 28.3–30.5 s (molsieve). Each band's time moving in the molsieve, T, is the data's: after 216 s to its apex,
plus what it had before 126 s (the 8 s of §6.1 for O₂ and N₂; for H₂, which leaves the PLOT-Q first, between 8 s and
42 s, the PLOT-Q not retaining it); k = T/t0 − 1:

| band | T (s) | k, 35 / 100 °C | the PLOT-Q stage, from the injection (s) | at 126 s: the molsieve's moles passed | its length passed, flowing → sealed |
|---|---:|---:|---:|---:|---:|
| H₂, leaving the PLOT-Q with O₂ | 79 | 1.60 / 1.80 | 57 | 0.10 | 0.08 → 0.10 |
| H₂, not retained by the PLOT-Q | 113 | 2.70 / 3.03 | 24 | 0.37 | 0.30 → 0.37 |
| O₂ | 94 | 2.08 / 2.32 | 57 | 0.085 | 0.066 → 0.085 |
| N₂ | 124 | 3.08 / 3.40 | 57 | 0.064 | 0.049 → 0.064 |
| S310, S340 (air of the isolation) | 94, 124 | as O₂, N₂ | — | do not exist yet | at valve 3 at 216 s |

- **At 126 s every permanent gas is in the molsieve, near its inlet**: O₂ and N₂ 1.5–2 m in (5–7 % of 30 m), H₂ 2.3–9 m;
  at 216 s the same places in moles (stopped); while sealed the pressure evens out and moves them 0.45–2.1 m
  downstream, and the reconnection moves them back. S310 and S340 are born at valve 3 during the stop and enter the
  molsieve at 216 s.
- **How uncertain.** The oven's temperature moves t_Q and t0 by < 10 %; the flow is held at 10–21 mL/min by the
  makeup's dilution (§2.5). The data's own clock disagrees with the model: O₂ and N₂ crossed valve 3 57 s after the
  injection, 2.4 times the model's PLOT-Q hold-up, so either the PLOT-Q retains them (k_Q ≈ 1.4 at 35 °C, more than
  a porous polymer near ambient usually does) or the hold-ups are about twice the open-tube model's (higher pressures
  at the same flow: a narrower bore than the layers' nominal, or a restriction after the molsieve). §6.3 points the
  same way. The head pressure the method shows, with the molsieve in line and in bypass, settles it (E3).
- **Can a band be cut at 126 s?** O₂ and N₂ cross valve 3 only ≈ 8 s before it: their Gaussian part and washout are
  in, and of the slow fraction (w 0.04–0.05, τ2 1.7–2.0 s) about e^(−8/1.85) stays behind, ≈ 0.06 % of the area,
  sent through the restrictor at 126 s; of H₂ (w 0.06–0.09, τ2 2.6–3.3 s) up to 0.3–0.5 % if it crossed with O₂,
  nothing if 42 s before. In B's H₂-rich files (H₂ 4 400–19 000) the feature after the 126 s switch moves with H₂'s
  area by +0.06 ± 0.03, +0.14 ± 0.03, −0.74 ± 0.38, −0.76 ± 0.24 % of it: mixed in sign, no cut above ≈ 0.2 %. A
  cut would end a tail ≈ 8 s after its apex; it cannot shape the 1–2 s around it. The margin is thin for anything
  the PLOT-Q retains more than O₂ and N₂ (CH₄, CO): E5 measures it.

### 6.3 The stop and the reconnection, quantitatively (`valve3.mjs`)

| what | H₂ | O₂ | N₂ | S310 (O₂, never stopped) |
|---|---:|---:|---:|---:|
| the stop's diffusion, σ² = 2·D₁·p̄·t·(1 + k)/u₀² (s²), 35–100 °C | 0.025–0.041 | 0.007–0.008 | 0.009–0.011 | 0 |
| Golay's gas phase with the timetable, σ with the filter (s) | 0.45–0.50 | 0.70–0.74 | 0.88–0.93 | 0.56–0.59 |
| continuous elution over 287 and 302 s (§1's first estimate), σ (s) | 0.86 | 1.56 | — | — |
| fitted σ (s; v626, `p2d`; with the filter) | 0.44–0.63 | 0.32–0.51 | — | 0.22–0.32 |
| the stop and the reconnection: shift of the exit (s); its change across ± 0.005 of the column's moles (s) | −1.92; ≤ 0.002 | −1.92; 0.001 | −1.93; 0.000 | — |

- **Diffusion during the stop is small and H₂-weighted.** At the isolated column's even pressure p̄ for 90 s, with the
  k of §6.2: H₂ 0.025–0.041 s², O₂ 0.007–0.008 s² (D: ×4.1 for H₂). Against the fitted σ² (H₂ 0.32–0.39, O₂ 0.20–0.26
  s², v626) it is 6–13 % of H₂'s and 3–4 % of O₂'s; of H₂'s excess over O₂ (0.12–0.13 s²) it gives 13–28 %. It is the
  same in A and B (the same 90 s, column flow and pressures; the apexes of A and B agree within 0.5 s), so it gives
  nothing of O₂'s +0.045–0.060 s² from A to B; S310, which crosses the moving molsieve and is never stopped, changes by
  ≤ 0.019 s², so that growth sits upstream of valve 3 (the PLOT-Q, the VI, the injection).
- **Golay redone.** §1's continuous elution took 287 and 302 s of moving at k 4.1–4.4. With the injection at 60.6 s,
  the stop and the k the data give, the gas-phase term (Golay's open tube, as §1) still makes O₂ broader than H₂ (0.70–
  0.74 against 0.45–0.50 s), and S310 — O₂ through the molsieve alone — 0.56–0.59 s where the fits give 0.22–0.32 s
  (σ_max 0.35 s, ≤ 0.29 s without the filter): this molsieve broadens O₂ ≥ 3 times less in σ² than the open tube's
  gas-phase term at the model's k. That term, C(k)·F/(πD₁), does not depend on the bore: at the same flow only a
  smaller k lowers it, which for S310's width takes a hold-up of ≈ 80 s or more (k_O ≤ 0.2; 2.6 times the model, the
  way §6.2's clock points), and even then it broadens O₂ more than H₂ (at 75 s: 0.11 against 0.06 s², the stop's
  included). So "O₂ narrower than H₂" is no evidence of a stop and no contradiction of the molsieve: what widens H₂
  is H₂'s own — the stop (up to a quarter), the B term, and the H₂-specific broadening of the runs (§2.3, 0.17 s² over
  the H₂ standards at the same F).
- **The pressure: sealed, then the reconnection.** Sealed, the isolated molsieve's pressure evens out within 1 % in
  8.7 s (open tube, the carrier not adsorbed; Ar on the 5A layer slows it by 1 + k_Ar, still ≪ 90 s), moving the bands
  downstream by 0.45–2.1 m at constant moles. At 216 s the outlet lets out 1.76 s of steady flow in a surge (the
  detector's spike and its transient to ≈ 225 s); every band leaves 1.6–1.9 s earlier than the moles' frame says, the
  same within 0.3 s for bands from 6 % to 83 % of the column, and within ≤ 0.004 s across ± 0.005 of the column's
  moles (a band is 0.002–0.006 wide): the stop and the reconnection move a band as a whole. They make no jump, no two
  slopes, no width: **not the 1–2 s core.** The column's flow is 14 mL/min in both series, which agrees with the core
  not following F, but the core is not theirs.
- **S310 with events from 216 s.** Of the three candidates, (a) a slug gathered at valve 3 during the isolation fits
  every fact: its lag equal to S340's (one release at the molsieve's inlet), N₂/O₂ ≈ air's, areas ∝ the isolation's
  length (48 s: 0.45–0.61 of 90 s; 690 s: 3–6 times), and §2.5's facts — A/B 0.74–0.76 (a species: O₂, diluted at the
  cell), not the split's (it never passes the injector), τ1 not stretched (no loop), narrower than the sample's O₂ (no
  PLOT-Q, no stop, no injection). (b) The front of the fresh carrier that enters at 216 s would arrive one hold-up
  later (≈ 247 s by the model), as a step, not a peak: nothing is there. (c) A system peak of the pressure jump at the
  reconnection would not grow with the isolation's length (the column is even after 9 s, so the jump is the same after
  48, 90 or 690 s): out.
- **The step with events from 216 s.** 89 s after the reconnection, 5 s before S310: (i) a front the reconnection starts
  through the molsieve would need k ≈ 1.9 and a self-sharpening isotherm, and it carries −10 units for ≥ 25 s, 15
  times S310's area: not the nL of air; (ii) the front of the fresh carrier (and of what the PLOT-Q still elutes) comes
  one molsieve hold-up after 216 s: 89 s would take a hold-up three times the model's, and O₂ and N₂ would then differ
  7-fold in k (0.06, 0.40) where 5A sieves give about 2–3 (not checked here): unlikely, not excluded (E3 measures
  the hold-up); (iii) a clock outside the event table: the inlet's gas saver or the oven's or the pressure's program
  (the molsieve is hotter by 1170 s; the steady climb from ≈ 330 s is what a ramp gives a TCD's baseline); its A/B,
  0.84–0.91, is a flow or pressure change's. A's step comes 0.8 s before B's, where the inlet's flow is 42 mL/min
  against 28 (an inlet event reaching the column sooner would do that: inference). The data do not choose; E1 and E4
  do.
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
  (0.8 and 1.27 times); the step moves with the reconnection if the molsieve starts it, stays at ≈ 305 s if a clock
  does.
- **E2, the leak.** Ar (or He) blown over valve 3's body during the isolation: S310 and S340 shrink if air comes in
  there; He shows as a positive peak one molsieve hold-up after 216 s, which also measures t0. A new rotor seal or
  tightened fittings at valve 3 should remove S310 and S340.
- **E3, the flow model.** The head pressure the method shows with the molsieve in line and in bypass, and t0 from E2's
  He (or a neon or an unretained marker): §6.2's factor 2.4 and §6.3's hold-up.
- **E4, the clocks.** The method's oven, pressure and inlet (gas saver) tables over 0–480 s; a run with the gas saver
  off: the step goes if it is the gas saver's.
- **E5, the margin at 126 s.** Valve 3's 2.1 min "on" at 2.0 min: if O₂ and N₂ cross valve 3 ≈ 8 s before 126 s, part
  of them goes through the restrictor (a peak right after the switch, smaller O₂ and N₂ areas); a CH₄ or CO standard
  shows whether they are cut at 126 s already.

## 7. What would settle the rest: questions for the user, and the experiments of §6.5

1. **The loop.** Is the 0.25 mL loop a coil of tubing (its OD and ID, its length) or a bored block? Answered by the
   data: the second 0.25 mL loop is not in this channel's path (one washout of τ ≈ V/F, and the loops' return at 72 s
   injects nothing here, §6.1).
2. **The valve box.** Its temperature (the loop's), and the loop's pressure when it is filled: does the reactor's
   1 sccm vent to the atmosphere straight after the loop, or through a restriction or a bubbler?
3. **The inlet.** The head pressure the method shows during the injection, with the molsieve in line and in bypass
   (E3), and whether the VI has a septum purge or another flow (and its value) and a gas saver, and when it starts
   (E4: a candidate for the step at ≈ 305 s). With the pressure and the loop temperature, V·p/(F·1 atm)·298 K/T says
   whether the stirred loop's own time is the 1.0–1.4 V/F the peaks show.
4. **Valve 3.** Answered by the method's event table (§6): the molsieve in line at 48–126 s and 216–480 s, isolated
   at 126–216 s, with H₂, O₂ and N₂ in it. Still open: what valve 3 does to the molsieve's ends in bypass (sealed, as
   §6.3 takes it, or open on one side), and the oven's program over the run (the release after 1170 s says the
   molsieve is hotter by then; E4). The air it lets in while the molsieve is isolated: E2.
5. **The detector.** Answered: the makeup was 5 mL/min in A and 0 in B (§2.4–2.5). Still open: the reference flow
   and the detector's temperature in March and in November; how the column's end sits in the detector (its position
   in the makeup's adapter), and whether the makeup's channel stays joined to the column's end, closed, when the
   makeup is 0: a dead leg that empties by diffusion, a candidate for H₂'s heavier slow tail in B (§3.2). The data
   rate and filter need no check: the noise says the same filter in A and B (§2.5). Was March's calibration (the
   tables' %mol) made with the makeup at 5 mL/min?
6. **The runs' gas against the standards'.** Do both reach the loop the same way (the same line, flow and
   pressure)? Is the runs' gas wet (the reactor's water and TEOA)? The runs' H₂ is broader than the H₂ standards' by
   0.17 s² at the same F; O₂'s runs and standards are the same shape.
7. **What else changed between March and November.** Every gas peak widens from A to B (O₂ by a Gaussian of
   0.05 s², σ ×1.10–1.14) while S310, which crosses the moving molsieve and the path from valve 3 to the cell, does
   not (≤ 0.019 s²), the retention times are the same and the timetable too (§6.1): the PLOT-Q replaced, cut or
   conditioned, the loop or the VI? A's S310 carries a shelf 2.2–3 s after it that B's lacks; valve 3 switched 94 s
   before, so it is no transient of the switch.

## 8. Scripts

Every script that reads the user's data takes its folder as an argument, writes outside the repository (OUT) and
prints only aggregates, counts and file names. The fixtures of `synth.mjs`, `check.mjs` and `family.mjs` are synthetic.

| script | what it does |
|---|---|
| `scripts/gas.mjs` | the carrier and the columns, shared by `chain.mjs` and `valve3.mjs`: argon's viscosity, the gases' diffusion coefficients in argon, the bores, the compressible Poiseuille flow (no data) |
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
| `scripts/valve3.mjs` | §6.2–6.3: the flow model with the molsieve in line, each band's place at 126 and 216 s, the sealed column's pressure and the reconnection (a pressure field and the bands riding it), the stop's diffusion and Golay with the timetable, the air of one isolation (no data; the medians it uses quoted) |

To reproduce, from `scripts/` (DATA the user's folder, OUT a scratch folder; `A2="^(2026\.03|HG)"`; TW the seven
twins `recip scale nudge nudgeM nudge7 nudge7M nudge5`; P=`tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1`):

```sh
node chain.mjs; node valve3.mjs; node check.mjs OUT; node family.mjs OUT --check; node synth.mjs
r(){ node run.mjs DATA OUT --free --spec=$1 --save=$2 --workers=1 --split2="$A2"; }
r "" f0; for t in $TW; do r $t f0-$t; done
r p2c,tolF6,rebound f-p2c+tolF6+rebound
for m in psaw p2d; do r $m,$P f-$m+${P//,/+}; for t in $TW; do r $m,$P,$t f-$m+${P//,/+}+$t; done; done
for s in chainE,tolF6,rebound chain,tolF6,rebound chain,$P chain2,tolF6,rebound chain2,tolF6,rebound,vfT1,vfsd0.1; do r $s f-${s//,/+}; done
C=chain,tolF6,rebound,vfT1,vfsd0.1; r $C f-${C//,/+}; for t in $TW; do r $C,$t f-${C//,/+}+$t; done
node recover.mjs OUT; node transfer.mjs OUT; node transfer.mjs OUT --run=f0
node scaling.mjs OUT --boot=60; node scaling.mjs OUT --run=f0 --boot=60
node areas.mjs DATA OUT; node areas.mjs DATA OUT --run=f-p2c+tolF6+rebound; node noise.mjs OUT; node events.mjs OUT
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

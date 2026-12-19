# GC for any chromatogram: a declared setup instead of a built-in one

**Archive (research closed, v627):** see [../GC-ARCHIVE.md](../GC-ARCHIVE.md); the scripts run only on revision 830a223, checked out apart.

Research, not part of the app: no app file is changed. The code studied is v622.

## The question

The user, condensed:

> "Find a way to adapt the code to any chromatogram. Today the code knows where the gases'
> peaks and the system peaks are expected, but that holds only for my setup. The user should be
> able to say where they expect a peak and assign it. This could also talk to the gases analysed
> in the later cards: the user says there are 5 peaks, 2 of them system peaks (not gases) and
> 3 gases (typically H₂, O₂, N₂), and those gases are then carried on as results."

**In short:**
- **The engine is already almost general.** It fits any list of windows, each with any peaks
  and steps, and returns an area for every peak that names a gas.
- **What is tied to the user's setup sits in three places:**
  - the default method's numbers (where the peaks are, the step, the system peaks drawn
    beside the window);
  - the peak shape's priors and limits, which are in seconds and suit peaks about 0.5 s wide;
  - the gas list `GASES` (H₂ and O₂ only, with the table's column patterns).
- **A declared setup replaces all three.** It is a list of expected peaks, each a gas or a
  system peak, with its retention, tolerance and width. The fit windows are grouped from it,
  and the module's gas list comes from its gases.
- **The user's setup, declared, gives today's areas to the bit** (453/453 chromatograms). An
  auto-suggestion from the data finds H₂, O₂, N₂ and the system peaks on their runs.

## 1. What is tied to one setup today

| where | what | tied to the setup? |
|---|---|---|
| `gc-tcd.js` `DEFAULT_METHOD.windows` | one window 268–326 s; H₂ 287.3 s, O₂ 302.3 s, S310 310.2 s (system); a step 303–309 s, prior h −13 ± 3, t0 305.6 ± 0.6 s | **yes**: positions, the step and its prior |
| `DEFAULT_METHOD.transfer` | k from the table over values ≥ 0.02 %mol (H₂), 0.012 (O₂), at least 10 injections | **yes**: per gas, by its key |
| `DEFAULT_METHOD.fit` | μ ± 1.5 s (shiftAllowance), apex search ± 1.5 s, glitch widths 1.4 s / 1 s / 0.6 s, the step's width 0.8 s (0.15–3), apex grid 0.02 s | **partly**: seconds that suit peaks about 0.5 s wide |
| `gc-tcd.js` `SHAPE` | width prior σ 0.5 s (× e^±0.5), limits σ 0.15–1.2 s; tails relative to σ | **yes, in effect**: a column with σ 3 s peaks could not be fitted |
| `gc-tcd.js` the peak model, solver, spikes, the two passes, the restart rule (χ²ᵣ > 4) | general | no |
| `gc-integ-model.js` `NEIGHBOURS` | S264 262–267.5 s and N₂ 330.5–337.6 s, drawn beside the window and warned of when a window reaches them | **yes**: they are undeclared peaks |
| `gc-integ-model.js` `blankLevel`, `calIn`; `gc-integ-html.js` `levelRowsHtml` | a standard's levels are `{ h2, o2 }`; the Calibration window's level columns are H₂ and O₂ by name | **yes**: two gases hard-wired |
| `gc-integ.js` / `gc-integ-model.js` `ovGas` | the overview opens on `'h2'` | yes, mildly |
| `gc-integ-model.js` `PROP_TOL` 10 %, `PROP_FLOOR` 0.0015 %mol / 15 ppm, `CHI2_HIGH` 4, `MARGIN` 4 s, `SNAP` 0.2 s | the suspicious rule and the plot | the snap to 0.2 s is the data's step; the rest is general |
| `gc-model.js` `GASES` | `h2`, `o2`: label, CSV name, colour, dash, the table column pattern (`h2` / `o2` as a word, in a `%mol` column) | **yes**: the module's whole gas list |
| `gc-model.js` `ALT_GAS` | the .txt export's Amount columns: hydrogen, oxygen | **yes** |
| `gc-model.js` `INJ_DELAY_AUTO` | 60.6 s from the table's time to the injection | yes (editable already) |
| `gc-tcd-read.js` | Soprane's `_TCD.csv` | the instrument's export, general enough |
| Production Rate (`gc-model.js`, `gc.js`), alerts, CSVs | every loop runs over `GASES` / `S.GAS` | no: a longer gas list flows through |

The engine's own areas are keyed by the gas a peak names (`integrateChromatogram` → `gases`),
for any number of windows. So adding N₂ is a matter of declaring it, not of code in the engine.

## 2. A declared setup

### The data model
The setup lives in the project, one per GC tab (see §3):

```js
{
  name: 'TCD B, molecular sieve',
  peaks: [                       // in any order; each a gas or a system peak
    { label: 'S264', kind: 'system', t: 264.7, tol: 1.5, width: 0.5, tail: 2, shape: 'free' },
    { label: 'H2', kind: 'gas', gas: 'h2', t: 287.3, tol: 1.5, width: 0.5, tail: 3.3, shape: 'free',
      transfer: { minValue: 0.02, minCount: 10 }, detect: 'R4b' },
    // …
  ],
  steps: [{ from: 303, to: 309, prior: { h: -13, hSd: 3, t0: 305.6, t0Sd: 0.6 } }],
  windows: [{ key: 'H2O2', from: 268, to: 326 }],   // optional: edges kept by hand
  gases: { n2: { label: 'N₂', column: 'N2 (B)' } }    // a gas not in the registry, or a column chosen by hand
}
```

| field | meaning |
|---|---|
| `t`, `tol` | The expected retention and how far the peak may move. `tol` becomes the engine's μ range (today's 1.5 s) and its apex search. |
| `width`, `tail` | The expected σ and long tail (s). `width` becomes the shape prior's centre (today 0.5 s for every peak) and scales its limits (today 0.15–1.2 s, i.e. 0.3–2.4 × width), the glitch widths and the step's width. |
| `shape` | `'free'` (today's 6 parameters), or `'held from <peak>'` for a peak whose shape is known to follow another's. |
| `kind: 'system'` | Fitted because the fit needs it; its area is never a result, it is never forced ≥ 0, and it gets no detection rule. |
| `detect` | The gases' rule from round 3 (`research/gc-negpeaks/round3.md`): `'R4b'` (default), `'R1'`, or `'none'` (today's free fit). |
| `transfer` | k from the GC table, per gas (today in `DEFAULT_METHOD.transfer`). |

### Windows, grouped automatically
Each peak reaches from `t − tol − 4·width` to `t + tol + 4·width + 2·tail`; a step reaches over
its range. Peaks and steps whose reaches overlap (or come within 2 s) share a window. A window
spans its reaches plus 2 s each side. Edges kept by hand (`windows`) win: such a window takes the
peaks inside it, and the rest are grouped (`scripts/method.mjs` `deriveMethod`).

For the user's setup the grouping gives three windows: S264 259–274 s, H₂-O₂-S310 with the step
281–318 s, N₂-S340 327–350 s. With today's edges kept: S264, H2O2 268–326 s, N₂-S340.

### Calibration per gas
- **Standards:** a level per declared gas. The Calibration window shows one level column per
  gas, not H₂ and O₂ by name.
- **k from the table:** per gas, from the column mapped to it, with its own minValue and
  minCount. The suspicious rule (proportion with the table) works per gas, unchanged.

### Saved in the project; editing re-integrates
The engine's method is derived from the setup, so its JSON is part of each result's key
(`gc-integ-model.js` `methodKey`) as today. Changing a peak, a gas or an edge re-integrates
exactly as moving a window's edge does now.

## 3. The user's side

### Per tab, not per card
The setup says what the chromatograms hold, and the whole module depends on it:
- the gas list is needed when a table is read (which columns are gases), before any card
  exists;
- the Production Rate cards, their chips and CSV columns need one gas list;
- two Integration cards with different gas lists would leave the module without one.

So the setup belongs to the GC tab (saved in the project). What is a choice of method stays per
Integration card, as today: a window's edges, the detection rule's margin. A card's edges
override the derived ones.

### Editing on a reference chromatogram
- **The Setup panel** sits at the top of the GC tab, collapsed to one line ("Setup: TCD B,
  molecular sieve · H₂, O₂, N₂ · 3 system peaks · Edit"). Opened, it shows:
  - a reference chromatogram, any loaded one, chosen with the usual sample selector;
  - beside it the table of declared peaks: label, kind, gas, t, tol, width.
- **On the plot:**
  - a click adds a peak at the click's local maximum;
  - its marker drags (t);
  - its band's edges drag (tol);
  - right-click or the row's menu removes it.
- **Gas or system.** Each peak's kind is a select: System, or a gas from the registry (H₂,
  O₂, N₂, CO, CO₂, CH₄, Ar, He…), or "Other…" typed (a label and a column).
- **Steps** are added the same way, as a vertical band.
- **The derived windows** are drawn as today's edges and can be fixed by hand.
- **The suggestion's layer:** a "Suggest from data" button (§4) fills the table with proposals,
  each with its evidence ("tracks O₂ (B) ρ 0.78; could be N₂ (B) 0.68"). Nothing is applied
  until the user accepts each row, or all.
- **Presets:**
  - "the user's setup" (today's; old projects open with it);
  - "empty";
  - presets saved by the user, exported and imported as a small JSON.

### The gases downstream
- **`GASES` becomes the setup's gas list.** It is built from a registry of known gases
  (formula, label with subscripts, CSV name, a fixed colour each: H₂ blue, O₂ orange as today;
  N₂, CO, CO₂, CH₄… their own) plus typed ones (colours from the palette, in order).
- **The table's columns** are found per gas by its formula as a word, as `h2` / `o2` are now,
  or as mapped by hand. A gas with no column still has its areas and its standards.
- **Production Rate:**
  - the gas chips, plots, bars and CSV columns follow the list;
  - a card's choice becomes "hidden gases" rather than "shown gases", so a gas added later
    appears by default; today a new key would stay hidden.
- **A gas removed** leaves every card's tables, plots and CSVs, with an undo step as any edit;
  its standards' levels stay in the project, unused, and come back if it does.
- **A gas added** is integrated (re-integration, as for an edge) and appears in every card.

## 4. Auto-suggestion (`scripts/suggest.mjs`)

**The steps:**
1. **Detect peaks** in each chromatogram. The baseline is round 3's clean stretches joined by
   straight lines. On the signal less baseline, smoothed over 1 s, every extremum higher and
   more prominent than 6 × the smoothed noise of the clean stretches counts, positive or
   negative (TCD peaks of some gases are negative). Each peak's area is integrated down to 1
   noise or to the valley.
2. **Align** across the injections of a file: single linkage within 1 s, one peak per
   chromatogram per cluster, kept where present in ≥ 20 % of injections.
3. **Correlate** each peak's area series (integrated over its usual extent in every injection,
   also where it was not detected) with each numeric column of the GC table (Spearman's ρ).
4. **Pool across files** by retention (within 2 s): ρ by Fisher's z, weighted by n − 3.
5. **Assign** each column to one peak at most: the Hungarian algorithm over the pairs with
   ρ ≥ 0.5 maximises the total. An optional hint favours assignments whose order follows the
   columns' order within one channel, since the GC software lists a channel's gases as they
   elute.
6. **Peaks that track no column** are proposed as system peaks.

### On the user's runs (9 run files, 421 injections; aggregates)

| retention | present | proposed | evidence |
|---:|---:|---|---|
| 265.1 s | 96 % | system | best ρ 0.17 |
| 287.3 s | 88 % | **H₂ (B)** | ρ 0.95, runner-up 0.03 |
| 302.0 s | 99 % | **O₂ (B)** | ρ 0.78, runner-up 0.68 (N₂) |
| 310.0 s | 11 % (3 files) | system | best ρ 0.24 |
| 332.3 s | 99 % | **N₂ (B)** | ρ 0.86, runner-up 0.86 (O₂): flagged "could be O₂" |
| 340.2 s | 100 % | system | best ρ 0.14 |

- **All right once the files are pooled.** About 25 other features (valve switches near 50,
  125, 216, 480, 1170 s; late peaks at 655 and 1245 s) also come out as system.
- **The hard case is air.** O₂ and N₂ come from the same leak, so both peaks track both
  columns. Pooling plus the best overall assignment separates them; one file alone does not
  always. The column-order hint gives the same answer here.
- **Each file alone:**

  | peak | right | wrong | no such column | not found |
  |---|---:|---:|---:|---:|
  | H₂ | 7 | 2 (two runs of very little H₂) | — | — |
  | O₂ | 5 | 1 | 3 | — |
  | N₂ | 5 | 1 | 3 | — |
  | S264, S340 | 9 | — | — | — |
  | S310 (10–20 area) | 3 | — | — | 6 |

### On synthetic setups (`scripts/suggest-synth.mjs`, no user data)

**The setups:** 30 per scenario. Each has 5 peaks (2 system, 3 gases) at random places and
widths; a drifting baseline, coloured noise and valve switches; two files of 40 injections. The
table holds the 3 gas columns (2 % error, 0 below the software's threshold) and 3 decoys (zeros,
noise, a slow drift).

| scenario | peaks found (of 5) | gases right (of 3) | system right (of 2) | all 5 right | a wrong column assigned |
|---|---:|---:|---:|---:|---:|
| basic | 5.00 | 3.00 | 2.00 | 100 % | 0 % |
| two gases moving together (air) | 5.00 | 3.00 | 2.00 | 100 % | 0 % |
| a gas 1.5 σ from a system peak | 4.87 | 3.00 | 1.03 | 3 % | 10 % |
| the product absent from 40 % of injections | 5.00 | 3.00 | 2.00 | 100 % | 0 % |
| wide peaks (σ 2–6 s) | 4.40 | 2.40 | 2.00 | 47 % | 0 % |
| one file only | 4.97 | 2.97 | 2.00 | 97 % | 0 % |

**The limits:**
- **Two peaks 1.5 σ apart** look like one to a detector: the gas is found, its system
  neighbour is not. The fix is a second pass. Once the user declares what was found, the
  method's own fit separates overlapping peaks, and the correlation is redone on the fitted
  areas. The user adds a peak where the residual shows one is missing.
- **Wide peaks** need the detection at several smoothing scales (1, 3, 9 s); today's single
  1 s scale misses some.

## 5. Equivalence (`scripts/equiv.mjs`, the user's 453 chromatograms)

**The user's preset with only H₂, O₂, S310 and the step** derives a method whose whole JSON
equals today's `DEFAULT_METHOD`. Result keys are unchanged: projects keep their results, with no
re-integration at all.

**The user's preset with today's edges kept** (S264, N₂ and S340 declared as well):
- The derived H2O2 window is today's to the byte (JSON identical, the fit settings too).
- H₂ and O₂ are identical to the bit on 453/453 chromatograms.
- The extra windows fit cleanly:
  - S264: χ²ᵣ median 2.63, all converged;
  - N₂-S340: χ²ᵣ median 1.35, all converged.
- N₂ becomes a result: median area 496, with 6 negative (the non-negativity rule covers it).

**With every window grouped automatically:** the H₂-O₂ window becomes 281–318 s instead of
268–326 s.

| | median | q95 | largest |
|---|---:|---:|---:|
| H₂, strong (> 300 area) | 0.07 % | 0.87 % | 2.4 % |
| O₂, strong | 0.5 % | 2.2 % | 4.5 % |
| H₂, weak (≤ 300 area) | 2.0 area | 11.9 area | 82 area |
| O₂, weak | 2.0 area | 10.7 area | 26 area |

- The shorter window fits more closely (χ²ᵣ 1.70 against 2.73), but with less baseline on
  the left.
- The automatic edges are therefore a proposal for a new setup. A preset carries its edges,
  and the user's preset keeps today's.

The engine's priors scaled by a declared width (§2) are bit-identical for the user when the
preset declares `width: 0.5` for every peak (today's prior). The fitted widths (0.32–0.63 s)
would move the priors, and with them the results, slightly. So the preset declares 0.5 until
the user chooses otherwise.

## 6. Round 3's rule in a general setup

- **R1 is general as it is.** It is the free fit, with 19 noise windows from the
  chromatogram's own clean stretches put under the window and fitted again; the threshold is
  their largest. It needs nothing beyond the chromatogram and applies to every gas peak of any
  window. It is the fallback everywhere.
- **R4b generalises** as "decide a weak gas peak with the shape of the nearest strong peak in
  the same chromatogram, keep the free fit's area".
  - **Strong** means detected far above its own threshold, e.g. 20 ×.
  - **Which peak, when several are strong:**
    1. one in the same window, gas or system;
    2. else the nearest in retention;
    3. among equals, the one highest above its threshold.
  - **Its width** is scaled by the retention ratio (t_weak / t_strong: in an isothermal run a
    peak's width grows with its retention).
  - **Why a borrowed shape is enough to decide:** in round 3 O₂'s shape, which lacks H₂'s
    shoulder, gave 61 % detection at 1.5 ppm against 66 % with H₂'s true shape.
  - **Why it is not enough to measure:** it would read 25 % low, hence the free fit's area.
- **R5b** (the gas's own standards' shape) is preferred when the setup's calibration holds
  recent standards of that gas.
- **No strong peak** (a run of weak peaks only): R1.
- **System peaks** get no rule: they are free, never zeroed, never results.

## 7. Implementation plan

Each phase can be released alone.

| phase | what | cost | ENGINE_ID | what the user sees |
|---|---|---|---|---|
| 1. Dynamic gas list | `GASES` from a registry plus the gases found in the tables (any formula column in %mol or ppm, `ALT_GAS` likewise); Production Rate, alerts, CSVs and the Calibration window's level columns over that list; chips as "hidden gases"; `ovGas` the first gas | medium (gc-model.js, gc.js, gc-html.js, gc-integ-html.js levels; their tests) | no: the engine is untouched | N₂, CO… from the GC table appear in Production Rate (table values) beside H₂ and O₂ |
| 2. Declared setup, form | the setup's data model in the project (per tab), presets ("the user's setup", empty, the user's own), a table to edit peaks and gases, the engine's method derived (today's edges kept); `NEIGHBOURS` replaced by the declared peaks outside every window | medium | no for the preset (bit-identical); a setup changed re-integrates through `methodKey` | a Setup panel; declaring N₂ integrates it as a gas with its own window |
| 3. Editing on the plot | markers, tolerance bands, steps and windows dragged on a reference chromatogram; grouping drawn live | medium (plot interaction as the Integration card's edges) | no | add, move or remove an expected peak with the mouse |
| 4. Auto-suggestion | detection, alignment, correlation and assignment as a "Suggest from data" button, each proposal with its evidence and accepted per row; a second pass on fitted areas | medium (`suggest.mjs` is most of it) | no | a proposed setup in one click on a new instrument |
| 5. Engine priors from the setup | the width prior, its limits, the glitch and step widths scaled by each peak's width; `tol` as μ range; per-peak shape freedom (`free` or held from a peak) | small in code, careful in tests | **yes** (`tcd-4`): every project re-integrated once | wide or narrow peaks of other columns fitted; the user's results identical with `width: 0.5` |
| 6. The gases' detection rule | round 3's R4b with R1 as fallback per gas peak (§6): clean stretches, scans, noise fits, "not detected · < U", "suspicious" | medium–large (engine, results, UI) | **yes** | no negative gas area; weak peaks shown "not detected · < U ppm" |

### Backward compatibility (CLAUDE.md's rule)
- **An old project opens with the user's preset** as its setup, and its windows' edges as the
  hand-kept edges. Everything is recomputed with the current engine.
- **New fields take their defaults:**
  - the preset holds only H₂ and O₂ as gases, S310 and the step, as today;
  - N₂, S264 and S340 are declared only when the user opts in.
- No code is kept for old formats: a project's missing setup is simply the default one.

### Risks
- **Bigger downstream from more gases.** Every gas added widens Production Rate, its CSVs and
  the alerts. The registry's colours must stay distinct and fixed per gas.
- **The table's columns are not always trustworthy.** The user's N₂ column holds 60–2000
  "%mol". Correlation still finds the peak, but k from such a column is meaningless, so a gas
  needs a per-gas "use the table's values" switch.
- **The suggestion's ambiguity** for gases that move together (air) needs the user's
  confirmation: the evidence is shown, never applied silently.
- **Scaling the priors** (phase 5) changes results for any other width. It must be
  bit-identical at the user's 0.5 s, and covered by synthetic tests of narrow and wide peaks.
- **Overlapping windows** (S264 259–274 against H2O2 268–326) are harmless to the engine (each
  window fitted alone) but confusing on the plot. Draw them in their own colours.

### Tests
- **Phase 1:**
  - the table reader on synthetic tables with N₂/CO/CO₂ columns, %mol and ppm, and the .txt
    export's Amount columns;
  - Production Rate with 3 and 4 gases;
  - golden plots with a third gas;
  - a gas added or removed, with undo;
  - old projects open with H₂ and O₂ as before.
- **Phase 2:**
  - `deriveMethod` (grouping, edges kept, the preset's JSON equal to `DEFAULT_METHOD`);
  - a project round-trip of the setup;
  - re-integration when a peak moves;
  - the Calibration window's columns per gas.
- **Phase 3:** browser tests of adding, dragging and removing markers (as the edges' tests).
- **Phase 4:** `suggest.mjs` on synthetic setups (the six scenarios above as fixtures), the
  Hungarian assignment, the evidence text.
- **Phase 5:**
  - the engine with `width: 0.5` against the tcd-3 goldens (bit-identical);
  - synthetic peaks of σ 0.2–5 s fitted with the width declared;
  - the new `ENGINE_ID` hash.
- **Phase 6:** round 3's tests (false detections 5 %, power, no negative) as engine tests on
  synthetic chromatograms.

## Files

- `scripts/method.mjs`: the user's preset and `deriveMethod`.
- `scripts/equiv.mjs`: the equivalence run (§5).
- `scripts/suggest.mjs`: detection, alignment, correlation, assignment.
- `scripts/suggest-real.mjs`: the suggestion on the user's runs, aggregates only (§4).
- `scripts/suggest-synth.mjs`: the synthetic setups (§4).

Each prints its report; §4 and §5 quote them. The printed reports themselves are in git history
(`results/` at revision 14b6124).

They reuse round 3's clean-stretch detector, `research/gc-negpeaks/scripts/r3-clean.mjs`.

```sh
node equiv.mjs DATA 4           # about 75 s on 4 cores
node suggest-real.mjs DATA      # a few seconds
node suggest-synth.mjs 30       # about 1 min
```

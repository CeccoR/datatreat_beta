/* The GC method's parameters (README §8): what the settings of "TCD Solo NoMet split" (the user's screenshots)
   make of the flows, the loop, the oven's ramp and the inlet, the carrier argon and the software set to nitrogen
   (it offers no pure argon: a fixed setting). No data are read; the fitted numbers it compares with are README
   §2–§3's, quoted.
     node method.mjs
   Assumptions, each printed where it enters: the barometric pressure 1 atm; the EPC's flows referred to 25 °C and
   1 atm (its head pressure checks it); open tubes inside the porous layers (gas.mjs); each controller's gas factor
   by its kind. Prints markdown tables. */
import { ATM, TSTD, FCOL, fuller, etaAr, etaN2, PLOTQ, MS5A, headPressure, flowAt, meanP, holdUp } from './gas.mjs';

const PSI = ATM/14.6959, HEAD_PSIG = 11.599, T40 = 313.15, RAMP = 10/60;        // the method's head pressure; 40 °C; K/s
const EPC = [[45, (530e-6 - 2*4e-6)/2]];                                         // the column the EPC computes with
const T_LOOP = 373.15, T_INLET = 523.15, REF = 15, PATH = [PLOTQ, MS5A];
const SERIES = [['A', 42, 5], ['B', 28, 0]];                                     // the inlet's total flow, the makeup (mL/min, as shown)
// the gas factors, argon's real flow over the flow shown for nitrogen: a thermal mass-flow sensor (the molar heat
// capacities, 29.12 and 20.79 J/(mol·K)); a restrictor at a set pressure (viscous flow: the viscosities at 25 °C)
const THERMAL = 29.12/20.79, VISCOUS = etaN2(TSTD)/etaAr(TSTD);
const fmt = (v, d = 2)=> Number.isFinite(v) ? v.toFixed(d) : '—';
const span = (a, b, d = 2)=> `${fmt(Math.min(a, b), d)}–${fmt(Math.max(a, b), d)}`;
const epcHead = (T, F = FCOL)=> headPressure(EPC, T, F, etaN2);

console.log('## The EPC\'s own model: 45 m × 530 µm × 4 µm, nitrogen, 14 mL/min constant flow\n');
console.log(`| flows referred to | head pressure at 40 °C (psi gauge) | the method's ${HEAD_PSIG} |\n|---|---:|---:|`);
for (const [label, Tref] of [['25 °C, 1 atm', 298.15], ['20 °C, 1 atm', 293.15], ['0 °C, 1 atm', 273.15]]){
  const p = epcHead(T40, FCOL*Tref/TSTD);
  console.log(`| ${label} | ${fmt((p - 1)*ATM/PSI, 3)} | ${fmt((p - 1)*ATM/PSI - HEAD_PSIG, 3)} |`);
}
console.log('\nThe head pressure the program sets as the oven heats (constant flow, 25 °C):\n');
console.log('| run time (s) | oven (°C) | head (atm, absolute) |\n|---:|---:|---:|');
for (const t of [0, 300, 480, 700, 1170, 1380]){ const T = T40 + Math.max(0, t - 300)*RAMP; console.log(`| ${t} | ${fmt(T - 273.15, 1)} | ${fmt(epcHead(T), 3)} |`); }

const head = epcHead(T40), Freal = flowAt(PATH, T40, head);
console.log(`\n## The column's real flow at that head pressure (${fmt(head, 3)} atm absolute, 40 °C): open tubes\n`);
console.log('| path | argon (mL/min) | its ratio to 14 | nitrogen, for comparison | argon at 70 °C over 40 °C, constant flow |\n|---|---:|---:|---:|---:|');
const PATHS = [['PLOT-Q (40 µm layer) + molsieve (50 µm)', PATH], ['PLOT-Q + molsieve with a 25 µm layer', [PLOTQ, [30, 0.24e-3]]],
  ['both at the tubing\'s 0.53 mm (no layer): an upper bound', [[15, 0.265e-3], [30, 0.265e-3]]], ['PLOT-Q alone (valve 3 on, the restrictor\'s resistance left out)', [PLOTQ]]];
for (const [label, seg] of PATHS){
  const a = flowAt(seg, T40, head), T70 = T40 + 30;
  console.log(`| ${label} | ${fmt(a)} | ${fmt(a/FCOL)} | ${fmt(flowAt(seg, T40, head, etaN2))} | ${fmt(flowAt(seg, T70, epcHead(T70))/a, 4)} |`);
}
const pm = headPressure([MS5A], T40, Freal), tQ = holdUp(PLOTQ, head, pm, T40, Freal), t0 = holdUp(MS5A, pm, 1, T40, Freal);
console.log(`\nAt ${fmt(Freal)} mL/min: valve 3 at ${fmt(pm, 3)} atm, hold-ups t_Q ${fmt(tQ, 1)} s (PLOT-Q), t0 ${fmt(t0, 1)} s (molsieve); valve3.mjs --flow=${fmt(Freal)} redoes §6's timeline at this flow.`);

/* Each stream as the software shows it and as argon really flows: the column's flow is computed from the head
   pressure (a pressure sensor, gas-blind) through the EPC's model; the inlet's total flow is metered; the split
   vent's is their difference; the detector's reference and makeup by its module. */
console.log('\n## Each stream: shown (nitrogen) and real (argon)\n');
console.log('| stream | how it is set | factor, argon over shown | shown, A / B (mL/min) | real, A / B (mL/min) | how sure |\n|---|---|---:|---:|---:|---|');
const fCol = Freal/FCOL;
console.log(`| column | the head pressure from the EPC's model (nitrogen's viscosity, 45 m × 0.522 mm) | ${fmt(fCol)} (viscosity ${fmt(etaN2(T40)/etaAr(T40), 3)} × bores ${fmt(fCol*etaAr(T40)/etaN2(T40))}) | 14 / 14 | ${fmt(Freal)} / ${fmt(Freal)} | the viscosity part sure; the bores' part the layers' nominal thickness (0.51 with 25 µm in the molsieve, 0.84 at the bare 0.53 mm) |`);
console.log(`| inlet total (through the loop) | metered by a thermal mass-flow sensor (assumed) | ${fmt(THERMAL)} | 42 / 28 | ${fmt(42*THERMAL, 1)} / ${fmt(28*THERMAL, 1)} | the kind of sensor assumed; ×${fmt(VISCOUS)} if a restrictor |`);
console.log(`| split vent | total less column (no septum purge) | — | 28 / 14 | ${fmt(42*THERMAL - Freal, 1)} / ${fmt(28*THERMAL - Freal, 1)} | follows the two above |`);
console.log(`| reference | the detector module: a pressure across a fixed restrictor (assumed) | ${fmt(VISCOUS)} | 15 / 15 | ${fmt(REF*VISCOUS, 1)} / ${fmt(REF*VISCOUS, 1)} | the kind assumed; ×${fmt(THERMAL)} if a thermal sensor |`);
console.log(`| makeup | the same | ${fmt(VISCOUS)} | 5 / 0 | ${fmt(5*VISCOUS, 1)} / 0 | the same; the dilution prefers a restrictor (below) |`);

console.log('\n## What each kind of controller predicts at the detector and the split\n');
console.log('| inlet; detector | real split ratio, A / B | the column\'s share, A / B | cell flow, A / B (mL/min) | dilution A / B = column / cell | reference / cell, A / B |\n|---|---:|---:|---:|---:|---:|');
for (const [name, fi, fd] of [['as shown (no correction)', 1, 1], ['thermal; restrictor', THERMAL, VISCOUS], ['thermal; thermal', THERMAL, THERMAL], ['restrictor; restrictor', VISCOUS, VISCOUS]]){
  const Fc = name.startsWith('as') ? FCOL : Freal, r = SERIES.map(([, tot, mk])=> ({ tot: tot*fi, cell: Fc + mk*fd }));
  console.log(`| ${name} | ${r.map(x=> fmt(x.tot/Fc - 1, 1)).join(' / ')} | ${r.map(x=> fmt(Fc/x.tot, 3)).join(' / ')} (A/B ${fmt(r[1].tot/r[0].tot, 3)}) | ${r.map(x=> fmt(x.cell, 1)).join(' / ')} | ${fmt(r[1].cell/r[0].cell, 3)} | ${r.map(x=> fmt(REF*fd/x.cell)).join(' / ')} |`);
}
console.log(`\nThe air peaks' dilution (S310 0.74–0.76, 95 % 0.67–0.81) pins column / makeup at ${span(0.74/0.26, 0.76/0.24)} (2.0–4.3): with the column at ${fmt(Freal)} mL/min the makeup's real flow is ${span(Freal*0.24/0.76, Freal*0.26/0.74)} mL/min (95 %: ${span(Freal*0.19/0.81, Freal*0.33/0.67)}), against ${fmt(5*VISCOUS, 1)} through a restrictor and ${fmt(5*THERMAL, 1)} through a thermal sensor.`);

/* The loop at the valve box's 100 °C, filled at the barometric pressure, joined at injection to the inlet at the
   head pressure: a plug carries its moles out in (p_fill/1 atm)(298 K/T_loop)·V/F; a stirred loop at the inlet's
   pressure washes out with τ = (p/1 atm)(298 K/T_loop)·V/F; refilling it from p_fill to p takes the carrier of
   ((p − p_fill)/1 atm)(298 K/T_loop)·V. F the real flow, in units of V/F as shown. */
console.log(`\n## The loop (0.25 mL at ${T_LOOP - 273.15} °C, filled at 1 atm), the inlet at ${fmt(head, 3)} atm: times in V/F as shown\n`);
console.log('| inlet flow, real over shown | flows referred to | plug: width (mean, variance in (V/F)²) | stirred loop τ | refilling (surge) | H₂ τ1 (0.94–1.08) over the stirred τ | O₂ τ1 (0.72–0.98) over it |\n|---|---|---:|---:|---:|---:|---:|');
for (const [fr, label] of [[THERMAL, 'argon, thermal sensor'], [1, 'as shown'], [VISCOUS, 'argon, restrictor']]) for (const Tref of [298.15, 273.15]){
  const c = (Tref/T_LOOP)/fr, W = c, tau = head*c, surge = (head - 1)*c;
  console.log(`| ${fmt(fr)} (${label}) | ${fmt(Tref - 273.15, 0)} °C | ${fmt(W)} (${fmt(W/2)}, ${fmt(W*W/12, 3)}) | ${fmt(tau)} | ${fmt(surge)} | ${span(0.94/tau, 1.08/tau)} | ${span(0.72/tau, 0.98/tau)} |`);
}
console.log('\nAn exponential of τ has its mean at τ and the variance τ²: a plug of the same mean has a third of its width\'s variance in τ² units (W²/12 against τ² with W = 2τ: 1/3), and no third cumulant.');

/* The ramp from 300 s: the program raises the head pressure (constant flow); the real path's gas inventory
   n ∝ Σ r²·L·meanP/T then changes, and the outlet carries the difference: ΔF/F = −(t_Q + t0)·d ln n/dT·dT/dt.
   A column lagging the program by ΔT sees the head pressure of the program's temperature: its flow is the real
   path's at its own temperature under that pressure. */
const inventory = T =>{ const p = epcHead(T), F = flowAt(PATH, T, p), q = headPressure([MS5A], T, F); return (PLOTQ[1]**2*PLOTQ[0]*meanP(p, q) + MS5A[1]**2*MS5A[0]*meanP(q, 1))/T; };
const dlnn = Math.log(inventory(T40 + 1)/inventory(T40));
console.log('\n## The oven\'s ramp from 300 s (constant flow)\n');
console.log(`- head pressure rising ${fmt((epcHead(T40 + 1) - head)*RAMP*1e4, 2)}·10⁻⁴ atm/s; the path's gas inventory d ln n/dT = ${fmt(dlnn*1e3, 2)}·10⁻³ /K: the outlet carries ΔF/F = ${fmt(-(tQ + t0)*dlnn*RAMP*100, 1)} % more than the inlet while the ramp runs (the carrier adsorbed on the sieve's layer, unknown here, adds to it);`);
for (const lag of [5, 25]){ const dT = lag*RAMP; console.log(`- a column ${lag} s (${fmt(dT, 2)} K) behind the program: its flow ×${fmt(flowAt(PATH, T40, epcHead(T40 + dT))/Freal, 4)} while it lags;`); }
/* A band in the molsieve when it warms: it moves in moles at 1/(t0(1 + k)), t0 ∝ the sieve's inventory, k ∝ e^(ΔH/RT);
   d ln(t0(1 + k))/dT = d ln t0/dT − (k/(1 + k))·ΔH/(RT²). Its exit comes earlier by that rate × ∫ΔT dt, and two bands
   δ apart leave δ·(1 − rate × ΔT at their exit) apart. The isosteric heats on 5A assumed: H₂ 8, O₂ 15, N₂ 19 kJ/mol. */
const msInv = T =>{ const p = epcHead(T), q = headPressure([MS5A], T, flowAt(PATH, T, p)); return meanP(q, 1)/T; };
const dlnt0 = Math.log(msInv(T40 + 1)/msInv(T40));
const BAND = { H2: [0.29, 8e3], O2: [0.53, 15e3], N2: [1.03, 19e3] }, rate = g =>{ const [k, dH] = BAND[g]; return dlnt0 - k/(1 + k)*dH/(8.314*T40*T40); };
console.log(`\nThe bands in the warming molsieve (k at ${fmt(Freal)} mL/min; d ln t0/dT ${fmt(dlnt0*1e3, 2)}·10⁻³ /K): d ln(t0(1 + k))/dT H₂ ${fmt(rate('H2')*1e3, 1)}, O₂ ${fmt(rate('O2')*1e3, 1)}, N₂ ${fmt(rate('N2')*1e3, 1)}·10⁻³ /K\n`);
console.log('| column\'s lag (s) | ΔT at 305 / 310 / 320 / 336 s (K) | O₂\'s apex (302 s) earlier by (s) | S310 (310 s) earlier by (s); compressed by | S340 − N₂ shorter than S310 − O₂ by (s) |\n|---:|---:|---:|---:|---:|');
for (const lag of [0, 5, 25, 30]){
  const dT = t => Math.max(0, t - 300 - lag)*RAMP, integ = t => Math.max(0, t - 300 - lag)**2*RAMP/2;
  const lagDiff = 8*(-rate('N2')*dT(336) + rate('O2')*dT(306));
  console.log(`| ${lag} | ${[305, 310, 320, 336].map(t=> fmt(dT(t))).join(' / ')} | ${fmt(-rate('O2')*integ(302), 3)} | ${fmt(-rate('O2')*integ(310), 3)}; ${fmt(-rate('O2')*dT(310)*100, 1)} % | ${fmt(lagDiff)} |`);
}

/* The inlet's septum region, unswept with the purge at 0: a dead end of depth ℓ joined to the flow, filled and emptied by
   diffusion. It takes the fraction w = G/F_v of what passes (G = D·A/ℓ its conductance, F_v the inlet's volumetric
   flow) and gives it back with τ = 4ℓ²/(π²D) (the slowest mode); with a boundary layer at its mouth (convection),
   G ∝ D^(2/3)·F^(1/3). H₂'s slow tail in B (v626 and p2d: τ2 3.0–3.3 s, w 0.089–0.094) taken as the pocket's. */
const pIn = head, Dh = fuller('H2', 'Ar', T_INLET, pIn), Do = fuller('O2', 'Ar', T_INLET, pIn), ratio = Dh/Do;
console.log(`\n## The septum region with no purge: a diffusive pocket at the inlet (${T_INLET - 273.15} °C, ${fmt(head, 2)} atm)\n`);
console.log(`D in argon there: H₂ ${fmt(Dh)}, O₂ ${fmt(Do)} cm²/s (×${fmt(ratio)}).\n`);
console.log('| inlet flow, real over shown | B\'s volumetric flow at the inlet (mL/s) | depth ℓ for τ 3.0–3.3 s (cm) | conductance G (mL/s) | volume G·τ (mL) | its O₂ tail: w; τ (s) |\n|---|---:|---:|---:|---:|---:|');
for (const fr of [THERMAL, 1]){
  const Fv = 28*fr/60*(T_INLET/TSTD)/pIn, G = [0.089, 0.094].map(w=> w*Fv);
  console.log(`| ${fmt(fr)} | ${fmt(Fv, 3)} | ${span(Math.PI*Math.sqrt(Dh*3.0/4), Math.PI*Math.sqrt(Dh*3.3/4))} | ${span(G[0], G[1], 3)} | ${span(G[0]*3.0, G[1]*3.3)} | ${span(0.089/ratio, 0.094/ratio, 3)}; ${span(3.0*ratio, 3.3*ratio, 1)} |`);
}
console.log(`\nFrom A to B (the inlet's flow ×1.5): diffusive, w ×1.50 and τ ×1.00; with a boundary layer, w ×${fmt(1.5**(2/3))} and τ ×${fmt(1.5**(1/3))}. H₂'s fitted: w ×1.39–1.55 [1.09, 1.84], τ2 ×1.27–1.47 [1.19, 1.70].`);

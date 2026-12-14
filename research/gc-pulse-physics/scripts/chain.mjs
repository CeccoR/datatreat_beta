/* The injection chain element by element, from the hardware's numbers alone (README §1): each
   element's functional form and time constant, with the ranges the unknowns allow. No data are read.
     node chain.mjs
   The unknowns and the ranges taken: the loop's tubing (ID 0.51–2.16 mm), its temperature (25–150 °C),
   the oven's (35–100 °C), the VI's (100–250 °C), whether the molsieve is in line (the inlet pressure),
   the detector's (150–250 °C). Known: the TCD's makeup, 5 mL/min in A and 0 in B (the user's). Prints markdown
   tables. */
const ATM = 101325, TSTD = 298.15, V = 0.25, FCOL = 14, SERIES = [['A', 42, 5], ['B', 28, 0]];
const fmt = (v, d = 3)=> !Number.isFinite(v) ? '—' : Math.abs(v) >= 1e4 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(1) : v.toFixed(d);
const span = (a, b, d = 3)=> `${fmt(Math.min(a, b), d)}–${fmt(Math.max(a, b), d)}`;

/* Binary diffusion coefficients (cm²/s) by Fuller, Ensley and Giddings (1969): the diffusion volumes
   H₂ 6.12, O₂ 16.3, Ar 16.2; T in K, p in atm */
const DV = { H2: [2.016, 6.12], O2: [31.999, 16.3], Ar: [39.948, 16.2] };
const fuller = (a, b, T, p)=> 1.013e-3*T**1.75*Math.sqrt(1/DV[a][0] + 1/DV[b][0])/(p*(DV[a][1]**(1/3) + DV[b][1]**(1/3))**2);
// argon's viscosity (Pa·s), Sutherland's law from 2.27e-5 at 300 K, C = 144 K
const etaAr = T => 2.27e-5*(T/300)**1.5*(300 + 144)/(T + 144);
// the inlet pressure (atm, absolute) for the column flow at the outlet through open tubes in series (compressible Poiseuille: p² falls by 16ηL·p_o·F_o/(πr⁴) along each)
function headPressure(segments, Tov){
  const pF = ATM*(FCOL*1e-6/60)*(Tov/TSTD);   // p·F (Pa·m³/s), the same along the column
  return Math.sqrt(ATM**2 + segments.reduce((s, [L, r])=> s + 16*etaAr(Tov)*L*pF/(Math.PI*r**4), 0))/ATM;
}
const PLOTQ = [15, 0.225e-3], MS5A = [30, 0.215e-3];   // length (m), radius inside the porous layer (m): 0.53 mm ID less 40 and 50 µm
const heads = [[PLOTQ], [PLOTQ, MS5A]].flatMap(seg=> [308, 373].map(T=> headPressure(seg, T)));
const pLo = Math.min(...heads), pHi = Math.max(...heads);

console.log('## The inlet pressure and the gases\' diffusion\n');
console.log(`Head pressure for ${FCOL} mL/min of Ar (oven 35–100 °C): PLOT-Q alone ${span(headPressure([PLOTQ], 308), headPressure([PLOTQ], 373), 2)} atm, PLOT-Q + molsieve ${span(headPressure([PLOTQ, MS5A], 308), headPressure([PLOTQ, MS5A], 373), 2)} atm (absolute).\n`);
console.log('| pair | D at 25 °C, 1 atm (cm²/s) | at 25 °C, inlet pressure | at 150 °C, inlet pressure |\n|---|---:|---:|---:|');
for (const g of ['H2', 'O2']) console.log(`| ${g}–Ar | ${fmt(fuller(g, 'Ar', TSTD, 1))} | ${span(fuller(g, 'Ar', TSTD, pLo), fuller(g, 'Ar', TSTD, pHi))} | ${span(fuller(g, 'Ar', 423, pLo), fuller(g, 'Ar', 423, pHi))} |`);

/* The loop: a tube of volume V, ID d, swept at F (std) at pressure p and temperature T. Its regimes: the
   residence time t = V/F_v (F_v the volumetric flow there), the radial diffusion time r²/D, Taylor–Aris
   dispersion D_eff = D + u²r²/(48D) where Dt/r² ≳ 0.8 (Ananthakrishnan, Gill and Barduhn 1965), the outlet's
   edge then an erf of σ_t = √(2·D_eff·L/u³); Dean's number Re·√(r/R) for a coil of radius R = 1 cm. */
console.log('\n## The loop (V 0.25 mL), by tubing ID: the extremes of the inlet pressure and the loop temperature\n');
console.log('| series, ID (mm) | length (cm) | u (cm/s) | Re | Dean (coil 1 cm) | residence V/F_v (s) | D·t/r²: H₂, O₂ | Taylor edge σ_t (s): H₂, O₂ | Pe = uL/D_eff: H₂, O₂ | laminar without diffusion: left at 11.4 s |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const [s, F] of SERIES) for (const d of [0.51, 0.76, 1.0, 1.75, 2.16]){
  const r = 0.05*d, A = Math.PI*r*r, L = V/A, cases = [[pLo, 423], [pHi, TSTD]].map(([p, T])=>{
    const Fv = F/60*(1/p)*(T/TSTD), u = Fv/A, t = V/Fv, rho = p*ATM*39.948e-3/(8.314*T), Re = rho*(u/100)*(d/1000)/etaAr(T);
    const g = gas =>{ const D = fuller(gas, 'Ar', T, p), De = D + u*u*r*r/(48*D); return { reg: D*t/(r*r), sig: Math.sqrt(2*De*L/u**3), Pe: u*L/De }; };
    return { u, t, Re, H: g('H2'), O: g('O2') };
  });
  const [a, b] = cases, sp = (f, dd)=> span(f(a), f(b), dd);
  console.log(`| ${s}, ${d} | ${fmt(L, 1)} | ${sp(c=> c.u, 0)} | ${sp(c=> c.Re, 0)} | ${sp(c=> c.Re*Math.sqrt(r/1), 0)} | ${sp(c=> c.t)} | ${sp(c=> c.H.reg, 0)}; ${sp(c=> c.O.reg, 0)} | ${sp(c=> c.H.sig)}; ${sp(c=> c.O.sig)} | ${sp(c=> c.H.Pe, 0)}; ${sp(c=> c.O.Pe, 0)} | ${sp(c=> c.t/(4*11.4), 4)} |`);
}
// the time scales in moles: the sample's moles over the carrier's molar flow (a plug), the loop's moles over it (a stirred loop)
console.log('\nIn moles (the loop filled at 1 atm; F at 25 °C, 1 atm):\n');
console.log('| series | V/F (s) | plug width = V/F·(p_fill/1 atm)·(298 K/T_loop) (s) | stirred loop τ = V/F·(p_loop/1 atm)·(298 K/T_loop) (s) | stirred loop: left at 11.4 s |\n|---|---:|---:|---:|---:|');
for (const [s, F] of SERIES){ const vf = 60*V/F, tm = [pLo*TSTD/423, pHi]; console.log(`| ${s} | ${fmt(vf)} | ${span(vf*TSTD/423, vf)} | ${span(vf*tm[0], vf*tm[1])} | ${fmt(Math.exp(-11.4/(vf*tm[0])), 1)} |`); }

/* The valve's switch: the loop, at the fill pressure (≈ 1 atm), joins the inlet at p: it takes V·(p − 1)/1 atm of
   carrier (std) to equalise; supplied by the inlet's flow less the column's (the split vent's back-pressure
   regulator shut while the pressure is low), it takes that over (F − F_col). */
console.log('\n## The valve\'s switch: re-pressurising the loop\n');
console.log('| series | carrier to equalise (mL, std) | time at F − F_col (s) | time at F (s) |\n|---|---:|---:|---:|');
for (const [s, F] of SERIES){ const dv = [pLo - 1, pHi - 1].map(x=> V*x); console.log(`| ${s} | ${span(dv[0], dv[1])} | ${span(60*dv[0]/(F - FCOL), 60*dv[1]/(F - FCOL))} | ${span(60*dv[0]/F, 60*dv[1]/F)} |`); }

// the Volatiles Interface as a stirred volume: 35 µL (Agilent's inlet seminar), at the inlet pressure and 100–250 °C
console.log('\n## The VI\'s volume (35 µL) as a stirred volume, and the split\n');
console.log('| series | τ_VI = V_VI·(p/1 atm)·(298 K/T_VI)/F (s) | its share of V/F | to the column |\n|---|---:|---:|---:|');
for (const [s, F] of SERIES){ const t = [pLo*TSTD/523, pHi*TSTD/373].map(x=> 60*0.035*x/F); console.log(`| ${s} | ${span(t[0], t[1])} | ${span(t[0]/(60*V/F), t[1]/(60*V/F), 2)} | ${fmt(FCOL/F, 3)} |`); }

/* The columns, by Golay's equation for an open tube (porous layer's own mass transfer left out): H =
   2D/ū + (1 + 6k + 11k²)/(1 + k)²·r²ū/(24D); the band's σ_t = t_R·√(H/L) for a continuous elution at the
   peaks' retention (287 s for H₂, 302 s for O₂), the oven at 35 °C, D at the column's mean pressure. */
console.log('\n## The column (Golay, continuous flow), if the peaks spent their whole retention moving\n');
console.log('| path | t_M (s) | gas | k from t_R | H (mm) | σ_t (s) |\n|---|---:|---|---:|---:|---:|');
for (const [name, seg] of [['PLOT-Q alone', [PLOTQ]], ['PLOT-Q + molsieve', [PLOTQ, MS5A]]]){
  const T = 308, P = headPressure(seg, T), L = seg.reduce((q, x)=> q + x[0], 0), r = seg[0][1];
  const j = 1.5*(P*P - 1)/(P**3 - 1), uo = (FCOL/60*1e-6*(T/TSTD))/(Math.PI*r*r), ub = j*uo, tM = L/ub, pm = (1 + P)/2;
  for (const [g, tR] of [['H₂', 287], ['O₂', 302]]){
    const k = tR/tM - 1, D = fuller(g === 'H₂' ? 'H2' : 'O2', 'Ar', T, pm)*1e-4, H = 2*D/ub + (1 + 6*k + 11*k*k)/(1 + k)**2*r*r*ub/(24*D);
    console.log(`| ${name} | ${fmt(tM, 0)} | ${g} | ${fmt(k, 1)} | ${fmt(1000*H, 2)} | ${fmt(tR*Math.sqrt(H/L), 2)} |`);
  }
}

/* The detector: the column's flow joined by the makeup (A 5 mL/min, B 0) sweeps the cell's 3.5 µL. A concentration
   detector: an area is the moles over the cell's flow. Elements tied to that flow stretch ×19/14 from A to B: the cell,
   a stirred volume at the column's end (V/F_cell: its variance τ², third cumulant 2τ³), Taylor–Aris dispersion in the
   bore between the column's end and the cell (σ² = L·r²/(24·D·u), u ∝ F_cell: ×19/14 in σ², gas-specific); with no
   makeup, a dead leg off the column's end (the makeup's channel) empties by diffusion, in L²/2D. */
console.log('\n## The detector and the makeup\n');
const cell = SERIES.map(([, , mk])=> FCOL + mk), tauV = (vul, Fc)=> 60*vul*1e-3/Fc;
console.log(`| element | A (makeup 5 mL/min) | B (makeup 0) | B − A or B / A |\n|---|---:|---:|---:|`);
console.log(`| the cell's flow (mL/min) | ${cell[0]} | ${cell[1]} | ×${fmt(cell[1]/cell[0], 3)}: the same moles give B ×${fmt(cell[0]/cell[1], 3)} the area |`);
for (const vul of [3.5, 20]){
  const t = cell.map(Fc=> tauV(vul, Fc));
  console.log(`| ${vul === 3.5 ? 'the cell (3.5 µL)' : `a stirred ${vul} µL at the column's end`}: τ (s) | ${fmt(t[0])} | ${fmt(t[1])} | Δvar ${fmt(t[1]**2 - t[0]**2, 4)} s², Δκ₃ ${fmt(2*(t[1]**3 - t[0]**3), 4)} s³ |`);
}
for (const Td of [423, 523]) for (const g of ['H2', 'O2']){
  const r = 0.05, L = 5, sg = cell.map(Fc=>{ const u = Fc/60*(Td/TSTD)/(Math.PI*r*r); return L*r*r/(24*fuller(g, 'Ar', Td, 1)*u); });
  console.log(`| Taylor–Aris, 5 cm of 1 mm bore at ${Td - 273} °C, ${g}: σ² (s²) | ${fmt(sg[0], 6)} | ${fmt(sg[1], 6)} | Δσ² ${fmt(sg[1] - sg[0], 6)} |`);
}
for (const L of [1, 4]) console.log(`| a dead leg of ${L} cm emptying by diffusion (no makeup), L²/2D at 150–250 °C (s): H₂, O₂ | — | ${['H2', 'O2'].map(g=> span(L*L/(2*fuller(g, 'Ar', 523, 1)), L*L/(2*fuller(g, 'Ar', 423, 1)), 2)).join(', ')} | — |`);
console.log(`| a stirred volume at the column's end with the gases' washout (τ = V/F = ${fmt(60*V/42)} s in A) | ${fmt(60*V/42*cell[0]/60*1000, 0)} µL | — | — |`);
const need = 0.03, tA = Math.sqrt(need/((cell[0]/cell[1])**2 - 1));
console.log(`| a stirred volume adding Δvar ${need} s² from A to B | τ ${fmt(tA)} s, ${fmt(tA*cell[0]/60*1000, 0)} µL | τ ${fmt(tA*cell[0]/cell[1])} s | Δκ₃ ${fmt(2*tA**3*((cell[0]/cell[1])**3 - 1), 4)} s³ |`);

/* The data system's filter, from the noise's correlation by lag in the user's clean stretches (0.80, 0.40, 0.08;
   gc-fragile's inflation.mjs; by series: noise.mjs): a Gaussian impulse response of σ_h gives
   ρ(k) = exp(−k²Δ²/4σ_h²), a 4-tap [1, 2, 2, 1] gives 0.80, 0.40, 0.10. */
const RHO = [0.80, 0.40, 0.08], DT = 0.2, sh = Math.sqrt(-DT*DT/(4*Math.log(RHO[0])));
const fir = [1, 2, 2, 1], fs = fir.reduce((q, v)=> q + v, 0), fm = fir.reduce((q, v, i)=> q + i*v, 0)/fs, fv = fir.reduce((q, v, i)=> q + v*(i - fm)**2, 0)/fs;
const acf = k => fir.slice(k).reduce((q, v, i)=> q + v*fir[i], 0)/fir.reduce((q, v)=> q + v*v, 0);
console.log('\n## The data system\'s filter\n');
console.log(`- a Gaussian of σ_h ${fmt(sh)} s gives ρ(1, 2, 3) = ${[1, 2, 3].map(k=> fmt(Math.exp(-k*k*DT*DT/(4*sh*sh)), 2)).join(', ')} (measured ${RHO.join(', ')}); the 4-tap [1, 2, 2, 1] at 0.2 s gives ${[1, 2, 3].map(k=> fmt(acf(k), 2)).join(', ')} and σ_h ${fmt(DT*Math.sqrt(fv))} s;`);
console.log(`- an exponential (single-pole) filter would give ρ(2) = ρ(1)² = ${fmt(RHO[0]**2, 2)}, ρ(3) = ${fmt(RHO[0]**3, 2)}: rejected by the measured ${RHO[1]}, ${RHO[2]}.`);

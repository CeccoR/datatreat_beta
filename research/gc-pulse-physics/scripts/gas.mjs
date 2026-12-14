/* The carrier and the columns, shared by chain.mjs (README §1) and valve3.mjs (README §8): argon's viscosity,
   the gases' binary diffusion coefficients in argon, the two columns' bores and the compressible Poiseuille flow
   that gives the pressures along them. No data. */
export const ATM = 101325, TSTD = 298.15, FCOL = 14;   // Pa; K; the column's flow, mL/min of Ar at 25 °C, 1 atm

/* Binary diffusion coefficients (cm²/s) by Fuller, Ensley and Giddings (1969): the diffusion volumes
   H₂ 6.12, O₂ 16.3, N₂ 18.5, Ar 16.2; T in K, p in atm */
const DV = { H2: [2.016, 6.12], O2: [31.999, 16.3], N2: [28.014, 18.5], Ar: [39.948, 16.2] };
export const fuller = (a, b, T, p)=> 1.013e-3*T**1.75*Math.sqrt(1/DV[a][0] + 1/DV[b][0])/(p*(DV[a][1]**(1/3) + DV[b][1]**(1/3))**2);
// argon's viscosity (Pa·s), Sutherland's law from 2.27e-5 at 300 K, C = 144 K
export const etaAr = T => 2.27e-5*(T/300)**1.5*(300 + 144)/(T + 144);

// length (m), radius inside the porous layer (m): 0.53 mm ID less 40 and 50 µm
export const PLOTQ = [15, 0.225e-3], MS5A = [30, 0.215e-3];
// p·F (Pa·m³/s) of the column's flow at the oven's temperature: the same along the columns
export const pFlow = Tov => ATM*(FCOL*1e-6/60)*(Tov/TSTD);
// Δ(p²) (Pa²) along one open tube [L, r] for that flow: 16ηL·p·F/(πr⁴)
export const dp2 = ([L, r], Tov)=> 16*etaAr(Tov)*L*pFlow(Tov)/(Math.PI*r**4);
// the inlet pressure (atm, absolute) for the column flow at the outlet through open tubes in series
export const headPressure = (segments, Tov)=> Math.sqrt(ATM**2 + segments.reduce((s, seg)=> s + dp2(seg, Tov), 0))/ATM;

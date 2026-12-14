/* Valve 3's timetable (README §8): where the bands are at each switch, what the molsieve's 90 s stop and its
   reconnection do to them, and what the air that enters valve 3 while the molsieve is isolated weighs. From the
   method's events, the hardware's numbers (gas.mjs) and, as quoted constants, the medians events.mjs measures on
   the user's data (README §8.1). No data are read.
     node valve3.mjs
   The flow model is chain.mjs's: 14 mL/min of Ar through the PLOT-Q and the molsieve in series, open tubes
   (compressible Poiseuille), the oven at 35 or 100 °C. Prints markdown tables. */
import { ATM, FCOL, fuller, etaAr, PLOTQ, MS5A, pFlow, dp2 } from './gas.mjs';

const INJ = 60.6, ISO = 126, REC = 216, STOP = REC - ISO;          // valve 2 on; valve 3 on (molsieve isolated), off (in line)
// medians over A and B (README §8.1): the apexes after the reconnection, the sample's and the air's (S310, S340)
const APEX = { H2: 287.2, O2: 302.0, N2: 332.4, S310: 310.05, S340: 340.4 };
const DELTA = ((APEX.S310 - APEX.O2) + (APEX.S340 - APEX.N2))/2;   // the molsieve time the sample's O₂ and N₂ had at 126 s
const fmt = (v, d = 2)=> !Number.isFinite(v) ? '—' : Math.abs(v) < 1e-9 ? (0).toFixed(d) : Math.abs(v) < 1e-3 ? v.toExponential(1) : v.toFixed(d);

// the pressures (atm) and hold-up times (s) of the PLOT-Q and the molsieve in series at the oven's T (K)
function columns(T){
  const pm = Math.sqrt(ATM**2 + dp2(MS5A, T))/ATM, pi = Math.sqrt((pm*ATM)**2 + dp2(PLOTQ, T))/ATM;
  // a segment's hold-up: its gas's moles over the molar flow, π r²·∫p dz/(p·F), ∫p dz = L·(2/3)(pa³ − pb³)/(pa² − pb²)
  const hold = ([L, r], pa, pb)=> Math.PI*r*r*L*(2/3)*(pa**3 - pb**3)/(pa**2 - pb**2)*ATM/pFlow(T);
  const pbar = (2/3)*(pm**3 - 1)/(pm**2 - 1);                         // the molsieve's mean pressure: what it holds, sealed
  const uo = ([, r])=> 100*pFlow(T)/ATM/(Math.PI*r*r);                // cm/s at 1 atm
  return { T, pi, pm, pbar, tQ: hold(PLOTQ, pi, pm), t0: hold(MS5A, pm, 1), uQ: uo(PLOTQ), uM: uo(MS5A) };
}
const C35 = columns(308.15), C100 = columns(373.15);

console.log('## The flow model with the molsieve in line\n');
console.log('| oven | inlet (atm) | valve 3, the molsieve\'s inlet (atm) | the molsieve isolated: its mean pressure (atm) | PLOT-Q hold-up t_Q (s) | molsieve hold-up t0 (s) |\n|---|---:|---:|---:|---:|---:|');
for (const c of [C35, C100]) console.log(`| ${fmt(c.T - 273.15, 0)} °C | ${fmt(c.pi)} | ${fmt(c.pm)} | ${fmt(c.pbar)} | ${fmt(c.tQ, 1)} | ${fmt(c.t0, 1)} |`);

/* Each band's time in the molsieve, moving: the sample's gases had d there at 126 s and the rest after 216 s; the
   air of the isolation (S310, S340) enters it at 216 s. O₂'s and N₂'s d is DELTA; H₂'s is DELTA if it left the
   PLOT-Q with them, 126 − 60.6 − t_Q if the PLOT-Q does not retain it (it leaves first: between the two). Its
   retention factor there, k = T/t0 − 1; the PLOT-Q stage took 126 − d − 60.6 s, t_Q(1 + k_Q). Where a band is at
   126 s: the fraction f = d/T of the molsieve's carrier moles it has passed (its speed in moles is constant in
   steady flow); in length z/L from ∫p dz with p² linear in z; sealed, the pressure evens out at p̄ and the band
   sits at z/L = f (its moles downstream kept). */
const zOf = (f, pm)=>{ const p = Math.cbrt(pm**3 - f*(pm**3 - 1)); return (pm**2 - p*p)/(pm**2 - 1); };
const sample = ()=> DELTA, fresh = ()=> 0, unretained = c => ISO - INJ - c.tQ;
const BANDS = [['H₂ (sample), leaving the PLOT-Q with O₂', 'H2', APEX.H2 - REC, sample], ['H₂ (sample), not retained by the PLOT-Q', 'H2', APEX.H2 - REC, unretained],
  ['O₂ (sample)', 'O2', APEX.O2 - REC, sample], ['N₂ (sample)', 'N2', APEX.N2 - REC, sample],
  ['S310 (O₂ of the isolation)', 'O2', APEX.S310 - REC, fresh], ['S340 (N₂ of the isolation)', 'N2', APEX.S340 - REC, fresh]];
console.log(`\n## The timeline: each band in the molsieve (DELTA = ${fmt(DELTA, 1)} s from the air's pairs)\n`);
console.log(`| band | time moving in the molsieve T (s), 35 °C | k, t0 at 35 °C / 100 °C | PLOT-Q stage (s); k_Q, 35 °C | at 126 s: moles passed f | z/L in flow → sealed | moved while sealed (m) |\n|---|---:|---:|---:|---:|---:|---:|`);
for (const [label, , after, dOf] of BANDS){
  const d = dOf(C35), T = after + d, f = d/T, z = zOf(f, C35.pm), stage = ISO - d - INJ;
  console.log(`| ${label} | ${fmt(T, 1)} | ${fmt(T/C35.t0 - 1)} / ${fmt((after + dOf(C100))/C100.t0 - 1)} | ${d > 0 ? `${fmt(stage, 1)}; ${fmt(stage/C35.tQ - 1)}` : 'enters at 216 s'} | ${fmt(f, 3)} | ${d > 0 ? `${fmt(z, 3)} → ${fmt(f, 3)}` : 'at valve 3'} | ${d > 0 ? fmt((f - z)*MS5A[0], 2) : '—'} |`);
}

/* The pressure in the isolated molsieve and at its reconnection: ∂p/∂t = (r²/16η)·∂²(p²)/∂z² (an open tube, the
   carrier not adsorbed), explicit in p on 200 nodes; sealed, no flow at either end; reconnected, p(0) = p_m and
   p(L) = 1 atm; the field is stepped until it is even (sealed) or steady again (in line) to 1e-7. Each band rides
   the gas at u/(1 + k), u = −(r²/8η)∂p/∂z, sealed too. A band's shift is its exit time after 216 s less its exit
   time from the same place at 126 s in steady flow; the same at f ± 0.005 (a band's width in f is 0.002–0.006)
   says how much the stop could distort it. The outlet's flow over its steady value gives the surge the detector
   sees, and the extra moles it lets out in seconds of steady flow. */
function stopAndRestart(c, k, f){
  const [L, r] = MS5A, N = 200, dz = L/N, eta = etaAr(c.T), Dk = r*r/(16*eta), pm = c.pm*ATM, po = ATM, nss = (pm*pm - po*po)/L;
  const H = 2e-3, sub = Math.ceil(H/(0.2*dz*dz/(2*pm*Dk))), hs = H/sub;    // the band's step; the field's substeps
  const steady = Float64Array.from({ length: N + 1 }, (_, i)=> Math.sqrt(pm*pm - (pm*pm - po*po)*i/N));
  const vel = (p, x)=>{ const i = Math.min(N - 1, Math.floor(x/dz)); return -(r*r/(8*eta))*(p[i + 1] - p[i])/dz; };
  const step = (p, sealed)=>{
    const q = new Float64Array(N + 1);
    for (let i = 1; i < N; i++) q[i] = p[i] + hs*Dk*(p[i + 1]**2 - 2*p[i]**2 + p[i - 1]**2)/(dz*dz);
    if (sealed){ q[0] = p[0] + hs*Dk*2*(p[1]**2 - p[0]**2)/(dz*dz); q[N] = p[N] + hs*Dk*2*(p[N - 1]**2 - p[N]**2)/(dz*dz); }
    else { q[0] = pm; q[N] = po; }
    return q;
  };
  const spread = p =>{ let lo = Infinity, hi = -Infinity; for (const v of p){ lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo; };
  const off = p =>{ let m = 0; for (let i = 0; i <= N; i++) m = Math.max(m, Math.abs(p[i] - steady[i])); return m; };
  // from 126 s at x0: sealed for that long, then in line until the band leaves
  function exitTime(x0, sealedFor){
    let p = steady, x = x0, t = 0, extra = 0, tEven = NaN, pEnd = null, moving = sealedFor > 0;
    while (x < L){
      const sealed = t < sealedFor;
      if (!sealed && !pEnd && sealedFor > 0){ pEnd = [Math.min(...p)/ATM, Math.max(...p)/ATM]; moving = true; }
      if (moving){
        for (let s = 0; s < sub; s++){ p = step(p, sealed); if (!sealed) extra += hs*((p[N - 1]**2 - p[N]**2)/dz/nss - 1); }
        if (sealed && !(tEven >= 0) && spread(p) < 0.01*c.pbar*ATM) tEven = t;
        if (sealed ? spread(p) < 1e-7*pm : off(p) < 1e-7*pm){ moving = false; if (!sealed) p = steady; }
      }
      x += H*vel(p, x)/(1 + k); t += H;
    }
    return { t: t - sealedFor, extra, tEven, pEnd };
  }
  const run = df =>{ const x = zOf(f + df, c.pm)*L; return exitTime(x, STOP).t - exitTime(x, 0).t; };
  const full = exitTime(zOf(f, c.pm)*L, STOP);
  return { shift: full.t - exitTime(zOf(f, c.pm)*L, 0).t, spread: (run(0.005) - run(-0.005))/2, ...full };
}
console.log('\n## The stop and the reconnection (oven 35 °C, the carrier not adsorbed)\n');
console.log('| band | k | f at 126 s | sealed: even within 1 % after (s); pressure at 216 s (atm) | shift of its exit by the stop and the reconnection (s) | its change across ± 0.005 in f (s) | the reconnection\'s extra outflow (s of steady flow) |\n|---|---:|---:|---:|---:|---:|---:|');
const STOPPED = [...BANDS.filter(b=> b[3] !== fresh).map(([label, , after, dOf])=> ({ label, d: dOf(C35), T: after + dOf(C35) })),
  { label: 'O₂ of the 0–48 s isolation', d: ISO - 48, T: APEX.S310 - REC }, { label: 'N₂ of the 0–48 s isolation', d: ISO - 48, T: APEX.S340 - REC }];
for (const { label, d, T } of STOPPED){
  const k = T/C35.t0 - 1, s = stopAndRestart(C35, k, d/T);
  console.log(`| ${label} | ${fmt(k)} | ${fmt(d/T, 3)} | ${fmt(s.tEven, 1)}; ${fmt(s.pEnd[0], 3)}–${fmt(s.pEnd[1], 3)} | ${fmt(s.shift)} | ${fmt(s.spread, 4)} | ${fmt(s.extra)} |`);
}

/* The bands' Gaussian width in the columns (Golay's open tube, the gas phase alone, as README §1), now with the time
   each band really moves and its own k, and the stop's diffusion. With D ∝ 1/p and u ∝ 1/p the plate height is the
   same all along a column, H = 2D₁/u₀ + (1 + 6k + 11k²)/(24(1 + k)²)·r²u₀/D₁ (D₁, u₀ at 1 atm), and the time variance
   (1 + k)²·H·L·⟨p²⟩/u₀², ⟨p²⟩ = (p_a² + p_b²)/2. Stopped for t at p̄ the band spreads by 2D₁t/(p̄(1 + k)) in length
   there, that is 2·D₁·p̄·t·(1 + k)/u₀² in time at the exit. */
function golay(c, g, kQ, kM, stopped){
  const D1 = fuller(g, 'Ar', c.T, 1), seg = ([L, r], k, uo, p2)=>{ const H = 2*D1/uo + (1 + 6*k + 11*k*k)/(24*(1 + k)**2)*(100*r)**2*uo/D1; return (1 + k)**2*H*100*L*p2/uo**2; };
  const q = Number.isFinite(kQ) ? seg(PLOTQ, kQ, c.uQ, (c.pi**2 + c.pm**2)/2) : 0, m = seg(MS5A, kM, c.uM, (c.pm**2 + 1)/2);
  return { q, m, stop: stopped ? 2*D1*c.pbar*STOP*(1 + kM)/c.uM**2 : 0 };
}
console.log('\n## The Gaussian width: the columns (Golay, gas phase) and the stop, with the timetable\n');
console.log('| band | oven | k_Q; k | PLOT-Q σ² | molsieve σ² (moving) | the stop\'s σ² | σ with the filter\'s 0.036–0.044 s² (s) |\n|---|---|---:|---:|---:|---:|---:|');
for (const c of [C35, C100]) for (const [label, g, after, dOf] of BANDS.filter(b=> b[0] !== 'S340 (N₂ of the isolation)')){
  const d = dOf(c), T = after + d, kQ = d > 0 ? (ISO - d - INJ)/c.tQ - 1 : NaN, kM = T/c.t0 - 1, w = golay(c, g, kQ, kM, d > 0), v = w.q + w.m + w.stop;
  console.log(`| ${label} | ${fmt(c.T - 273.15, 0)} °C | ${Number.isFinite(kQ) ? fmt(kQ) : '—'}; ${fmt(kM)} | ${fmt(w.q, 3)} | ${fmt(w.m, 3)} | ${fmt(w.stop, 3)} | ${fmt(Math.sqrt(v + 0.036))}–${fmt(Math.sqrt(v + 0.044))} |`);
}
/* What the molsieve's hold-up would have to be. Its gas-phase term H_C = C(k)·F/(πD₁) does not depend on the bore:
   at the same flow only a smaller k lowers it, that is a longer hold-up t0 for the same T (a higher pressure, the
   bore kept: p̄ = t0·u₀/L). The molsieve's own σ² (moving) T²·(H/L)·⟨p²⟩/p̄² (the model's ratio) and the stop's
   2·D₁·t·(1 + k)·t0²/(p̄L²), against S310's fitted σ 0.22–0.32 s with the filter (≤ 0.25 s without it). */
console.log('\n## The molsieve alone (35 °C, 14 mL/min) against its hold-up t0: σ² moving + stopped (s²)\n');
const ratio = ((C35.pm**2 + 1)/2)/C35.pbar**2, T35 = { H2: APEX.H2 - REC + DELTA, O2: APEX.O2 - REC + DELTA, S310: APEX.S310 - REC };
console.log(`| t0 (s) | p̄ (atm) | H₂ (T ${fmt(T35.H2, 0)} s): k; σ² | O₂ (T ${fmt(T35.O2, 0)} s): k; σ² | S310 (never stopped): σ (s) |\n|---:|---:|---:|---:|---:|`);
for (const t0 of [C35.t0, 45, 60, 75]){
  const pbar = t0*C35.uM/(100*MS5A[0]), one = (g, T, stopped)=>{
    const k = T/t0 - 1, D1 = fuller(g, 'Ar', C35.T, 1), H = 2*D1/C35.uM + (1 + 6*k + 11*k*k)/(24*(1 + k)**2)*(pFlow(C35.T)/ATM*1e6)/(Math.PI*D1);
    return { k, v: T*T*H/(100*MS5A[0])*ratio + (stopped ? 2*D1/pbar*STOP*(1 + k)*(t0/(100*MS5A[0]))**2 : 0) };
  };
  const h = one('H2', T35.H2, true), o = one('O2', T35.O2, true), s3 = one('O2', T35.S310, false);
  console.log(`| ${fmt(t0, 1)} | ${fmt(pbar)} | ${fmt(h.k)}; ${fmt(h.v, 3)} | ${fmt(o.k)}; ${fmt(o.v, 3)} | ${fmt(Math.sqrt(s3.v))} |`);
}
console.log(`\nThe stop's σ², 2·D₁·t·(1 + k)·t0²/(p̄L²), is ∝ D₁: H₂'s is ${fmt(fuller('H2', 'Ar', C35.T, 1)/fuller('O2', 'Ar', C35.T, 1))} times O₂'s at the same k.`);

/* The air that enters valve 3's isolated side: S310's O₂ by the O₂ calibration of B (9 008 area units a %mol, the
   0.25 mL loop split 1:1), over the 90 s it gathered; air at 20.95 % O₂, 78.08 % N₂; diluted in the column's flow
   once the molsieve is in line. */
const O2nl = 18.3/9008*0.01*0.25/2*1e6, airRate = O2nl/0.2095/(STOP/60);
console.log(`\nThe air of one isolation (B's S310, 18.3): ${fmt(O2nl, 1)} nL of O₂ in ${STOP} s, air ${fmt(airRate, 1)} nL/min (${(airRate*1e-9*1013.25/60).toExponential(1)} mbar·L/s); in the flowing column ${fmt(airRate/FCOL, 2)} ppm. N₂/O₂ in air ${fmt(78.08/20.95)} by moles.`);

/* A declared method: the peaks the user expects (label, kind gas or system, the gas, retention
   and its tolerance, an expected width and tail), the baseline's steps, and optionally the fit
   windows' edges; and the engine's method derived from it (windows grouped automatically). */
import { DEFAULT_METHOD } from '../../../gc-tcd.js';

/* The user's setup as a declared method. `windows` keeps today's H2-O2 edges, so that the
   engine's method for that window is today's to the bit; S264, N2 and S340 (seen by the
   auto-suggestion in every run file) get windows of their own. */
export const USER_PRESET = {
  name: 'TCD B, molecular sieve (the user\'s setup)',
  peaks: [
    { label: 'S264', kind: 'system', t: 264.7, tol: 1.5, width: 0.5, tail: 2 },
    { label: 'H2', kind: 'gas', gas: 'h2', t: 287.3, tol: 1.5, width: 0.63, tail: 3.3, transfer: { minValue: 0.02, minCount: 10 } },
    { label: 'O2', kind: 'gas', gas: 'o2', t: 302.3, tol: 1.5, width: 0.51, tail: 2.0, transfer: { minValue: 0.012, minCount: 10 } },
    { label: 'S310', kind: 'system', t: 310.2, tol: 1.5, width: 0.32, tail: 1.6 },
    { label: 'N2', kind: 'gas', gas: 'n2', t: 333.0, tol: 1.5, width: 0.6, tail: 2.5, transfer: { minValue: 0.5, minCount: 10 } },
    { label: 'S340', kind: 'system', t: 340.2, tol: 1.5, width: 0.6, tail: 2 },
  ],
  steps: [{ from: 303, to: 309, prior: { h: -13, hSd: 3, t0: 305.6, t0Sd: 0.6 } }],
  windows: [{ key: 'H2O2', from: 268, to: 326 }],
};

/* A peak's reach: its retention ± tolerance, 4 widths each side and 2 tails after. Peaks and
   steps whose reaches overlap, or come within `gap` s, share a window; a window spans its
   reaches and `pad` s more. An explicit window (decl.windows, by its edges) takes the peaks and
   steps whose retention falls inside it, as today's does; the others are grouped. */
export function reach(p){ return [p.t - p.tol - 4*p.width, p.t + p.tol + 4*p.width + 2*p.tail]; }
export function deriveMethod(decl, { gap = 2, pad = 2 } = {}){
  const fixed = (decl.windows || []).map(w=> ({ ...w, peaks: [], steps: [] }));
  const free = [];
  decl.peaks.forEach(p=>{ const w = fixed.find(x=> p.t >= x.from && p.t <= x.to); if (w) w.peaks.push(p); else free.push({ kind: 'peak', p, r: reach(p) }); });
  (decl.steps || []).forEach(s=>{ const w = fixed.find(x=> s.from >= x.from && s.to <= x.to); if (w) w.steps.push(s); else free.push({ kind: 'step', s, r: [s.from, s.to] }); });
  free.sort((a, b)=> a.r[0] - b.r[0]);
  const groups = [];
  for (const x of free){
    const g = groups[groups.length - 1];
    if (g && x.r[0] <= g.to + gap) { g.items.push(x); g.to = Math.max(g.to, x.r[1]); } else groups.push({ from: x.r[0], to: x.r[1], items: [x] });
  }
  const auto = groups.map(g=> ({ key: g.items.filter(x=> x.kind === 'peak').map(x=> x.p.label).join('-') || 'step', from: +(g.from - pad).toFixed(1), to: +(g.to + pad).toFixed(1),
    peaks: g.items.filter(x=> x.kind === 'peak').map(x=> x.p), steps: g.items.filter(x=> x.kind === 'step').map(x=> x.s) }));
  const m = structuredClone(DEFAULT_METHOD);
  m.windows = [...fixed, ...auto].filter(w=> w.peaks.length).sort((a, b)=> a.from - b.from).map(w=> ({ key: w.key, from: w.from, to: w.to, baseDegree: 1,
    peaks: w.peaks.map(p=> ({ name: p.label, t: p.t, gas: p.kind === 'gas' ? p.gas : null })), steps: w.steps.map(s=> ({ from: s.from, to: s.to, prior: s.prior })) }));
  m.transfer = Object.fromEntries(decl.peaks.filter(p=> p.kind === 'gas').map(p=> [p.gas, p.transfer || { minValue: 0.02, minCount: 10 }]));
  return m;
}

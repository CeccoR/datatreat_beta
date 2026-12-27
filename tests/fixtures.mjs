/* The test files, made by code: the same bytes on every run (a seeded generator for the
   noise), written to a temporary directory by writeFixtures. Each maker also gives a Buffer
   for Playwright's setInputFiles({ name, mimeType, buffer }), where a test wants a name of
   its own. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const CIF = path.join(HERE, 'fixtures', 'SrTiO3.cif');
/* A tetragonal perovskite, made up (BaTiO₃-like, its atoms in P1: P4/mmm found from them,
   a = 3.905, c = 3.93 Å): a Scherrer sample's CIF (v575) beside the fixture's SrTiO₃. The
   fixture's patterns (cubic, a = 3.905 Å) read with it have peaks where one reflection falls
   within half a FWHM, (100), (111), (200), and one where two do, (110)/(101). */
export const TETRA_CIF = `data_tetra
_cell_length_a 3.905
_cell_length_b 3.905
_cell_length_c 3.93
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
_chemical_formula_sum 'Ba1 Ti1 O3'
_cell_formula_units_Z 1
loop_
_symmetry_equiv_pos_as_xyz
'x, y, z'
loop_
_atom_site_label
_atom_site_type_symbol
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
_atom_site_B_iso_or_equiv
Ba1 Ba 0 0 0 0.5
Ti1 Ti 0.5 0.5 0.5 0.5
O1 O 0.5 0.5 0 0.6
O2 O 0.5 0 0.5 0.6
O3 O 0 0.5 0.5 0.6
`;

// A seeded uniform generator (an LCG), and a normal one from it (Box–Muller).
export function rng(seed){
  let s = (seed >>> 0) || 1;
  const u = ()=> (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
  const n = ()=>{ const a = Math.max(u(), 1e-12), b = u(); return Math.sqrt(-2*Math.log(a)) * Math.cos(2*Math.PI*b); };
  return { u, n };
}

/* XRPD: a PANalytical XRDML scan, 5384 points over 10–80° 2θ, of a cubic perovskite
   (SrTiO3-like, Pm-3m) with Kα1 and Kα2, a pseudo-Voigt profile, a sloping background and
   counting noise. Sample k has its cell 0.035 % smaller per step, so its peaks move a
   little to higher angle. (v576) Another range and other reflections may be asked for
   (lo, hi, refl: [h, k, l, height]): PEROV_HI, the same perovskite's from 100° to 140°, where
   each Kα2 peak is resolved from its Kα1 one. */
const L1 = 1.540598, L2 = 1.544426;
const PEROV = [[1,0,0,800],[1,1,0,5000],[1,1,1,1500],[2,0,0,2500],[2,1,0,60],[2,1,1,2000],[2,2,0,1200],[3,0,0,40],[3,1,0,700],[3,1,1,250]];
export const PEROV_HI = [[4,0,0,1500],[4,1,0,800],[4,1,1,1200],[3,3,1,600],[4,2,0,1000],[4,2,1,700],[3,3,2,500]];
export function xrdml(k = 0, o = {}){
  const { lo, hi, y } = perovskite(k, o);
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<xrdMeasurements xmlns="http://www.xrdml.com/XRDMeasurement/1.5" status="Completed">
 <xrdMeasurement measurementType="Scan" status="Completed">
  <usedWavelength intended="K-Alpha 1"><kAlpha1 unit="Angstrom">1.5405980</kAlpha1><kAlpha2 unit="Angstrom">1.5444260</kAlpha2><kBeta unit="Angstrom">1.3922500</kBeta><ratioKAlpha2KAlpha1>0.5000</ratioKAlpha2KAlpha1></usedWavelength>
  <scan appendNumber="0" mode="Continuous" scanAxis="Gonio" status="Completed">
   <dataPoints>
    <positions axis="2Theta" unit="deg"><startPosition>${lo}</startPosition><endPosition>${hi}</endPosition></positions>
    <commonCountingTime unit="seconds">50.0</commonCountingTime>
    <intensities unit="counts">${y.join(' ')}</intensities>
   </dataPoints>
  </scan>
 </xrdMeasurement>
</xrdMeasurements>`, 'utf8');
}
/* The same pattern in a text file (v635, xrd-text.js), 2θ to 4 decimals: 'xy', two columns under no
   header; 'xye', a third, √counts; 'csv', as PANalytical's HighScore writes it (its measurement's
   conditions, the anode, Kα₁, Kα₂, their ratio and the goniometer's radius among them, then the
   scan's points under Angle,Intensity); 'cps', the intensities per second over a header naming
   them, a decimal comma and ';' (each point counted `t` s); v646, the forms of FORMS (`lam` the
   wavelength a d or Q file's header writes). */
export function xyText(k = 0, { form = 'xy', t = 2, lam = 0, ...o } = {}){
  const p = perovskite(k, o), { lo, hi, n, y } = p, tt = i => lo + (hi - lo)*i/(n - 1), x = i => tt(i).toFixed(4);
  if (FORMS[form]) return crlf(FORMS[form]({ k, ...p, tt, x, lam }));
  const rows = form === 'cps' ? y.map((v, i)=> `${x(i).replace('.', ',')};${String(+(v/t).toFixed(3)).replace('.', ',')}`)
    : y.map((v, i)=> [x(i), v, ...(form === 'xye' ? [Math.sqrt(Math.max(v, 1)).toFixed(3)] : [])].join(form === 'csv' ? ',' : ' '));
  const head = form === 'csv' ? ['[Measurement conditions:]', 'File name,C:\\XRD\\s.xrdml', 'Sample identification,perovskite ' + k, 'Anode material,Cu',
    'K-Alpha1 wavelength,1.540598', 'K-Alpha2 wavelength,1.544426', 'Ratio K-Alpha2/K-Alpha1,0.5', 'K-Beta wavelength,1.39225', 'Goniometer radius,240.00', '[Scan points]', 'Angle,Intensity']
    : form === 'cps' ? ['2Theta;Intensity (cps)'] : [];
  return crlf([...head, ...rows]);
}
const crlf = lines => Buffer.from(lines.join('\r\n') + '\r\n', 'utf8');
/* xyText's forms of v646 (xrd-text.js), the lines of each from the perovskite's pattern (k, lo,
   hi, n, y), its 2θ tt(i) (x(i) as written) and a wavelength lam: 'uxd', a Bruker UXD file of counts alone, its scan in its header
   (_START, _2THETA, _STEPSIZE, _STEPCOUNT) over its _COUNTS, eight to a line; 'ras', a Rigaku RAS
   file through its automatic attenuator, the factor in its third column ATT where the counts pass
   2000 (the counts written cut by it, rounded, as measured), 1 elsewhere; 'd' and 'q', the x in d
   (Å, by rising d: 2θ falling, an esd column beside, √counts) or Q (Å⁻¹) under a header naming
   it, made at the wavelength lam written in the header, else (none written) at Cu Kα₁. */
export const ATT = 10.05;
const FORMS = {
  uxd: ({ k, lo, hi, n, y })=> ['; (c) Bruker AXS, made up', `_SAMPLE='perovskite ${k}'`, `_WL1=${L1}`, `_WL2=${L2}`, '_WLRATIO=0.500000', '; (Data for Range number 1)', "_DRIVE='COUPLED'",
    '_STEPTIME=1.000000', `_STEPSIZE=${+((hi - lo)/(n - 1)).toFixed(6)}`, `_START=${lo}`, `_2THETA=${lo}`, `_THETA=${lo/2}`, `_STEPCOUNT=${n}`, '_COUNTS',
    ...Array.from({ length: Math.ceil(n/8) }, (_, j)=> y.slice(8*j, 8*j + 8).map(v=> String(v).padStart(8)).join(''))],
  ras: ({ k, y, x })=> ['*RAS_DATA_START', '*RAS_HEADER_START', `*FILE_SAMPLE "perovskite ${k}"`, '*HW_XG_TARGET_NAME "Cu"', `*HW_XG_WAVE_LENGTH_ALPHA1 "${L1}"`, `*HW_XG_WAVE_LENGTH_ALPHA2 "${L2}"`,
    '*HW_XG_WAVE_LENGTH_BETA "1.392250"', '*HW_ATTENUATOR_AUTOMODE "1"', '*RAS_HEADER_END', '*RAS_INT_START',
    ...y.map((v, i)=> v > 2000 ? `${x(i)} ${Math.round(v/ATT)} ${ATT.toFixed(4)}` : `${x(i)} ${v} 1.0000`), '*RAS_INT_END', '*RAS_DATA_END'],
  d: ({ y, tt, lam })=> [...(lam ? [`# Wavelength: ${lam}`] : []), 'd (Å)\tIntensity\tesd',
    ...y.map((v, i)=> `${((lam || L1)/(2*Math.sin(tt(i)*Math.PI/360))).toFixed(6)}\t${v}\t${Math.sqrt(Math.max(v, 1)).toFixed(3)}`).reverse()],
  q: ({ y, tt, lam })=> [...(lam ? [`Wavelength,${lam}`] : []), 'Q (1/Å),Intensity',
    ...y.map((v, i)=> `${(4*Math.PI*Math.sin(tt(i)*Math.PI/360)/(lam || L1)).toFixed(6)},${v}`)],
};
// The perovskite's pattern (xrdml's, xyText's): its range, points and counts.
function perovskite(k, { n = 5384, a = 3.905*(1 - 0.00035*k), seed = 101 + k, lo = 10, hi = 80, refl = PEROV } = {}){
  const r = rng(seed), y = new Array(n);
  const pk = [];
  for (const [h, kk, l, I] of refl){
    const d = a/Math.hypot(h, kk, l);
    for (const [lam, f] of [[L1, 1], [L2, 0.5]]){ const s = lam/(2*d); if (s < 1) pk.push([2*Math.asin(s)*180/Math.PI, I*f]); }
  }
  for (let i = 0; i < n; i++){
    const t = lo + (hi - lo)*i/(n - 1);
    let v = 232 - 0.65*(t - lo);
    for (const [c, I] of pk){
      const w = 0.10 + 0.0016*c, dx = (t - c)/(w/2);
      if (Math.abs(dx) < 60) v += I*(0.5/(1 + dx*dx) + 0.5*Math.exp(-Math.LN2*dx*dx));
    }
    y[i] = Math.max(0, Math.round(v + Math.sqrt(v)*r.n()*0.3));
  }
  return { lo, hi, n, y };
}

/* GC: the instrument's export, an injection every 15 min, H2 (and O2) in %mol rising as
   the light-on hours go by. */
export function gcCsv({ start = 9, n = 24, h2 = [0.05, 0.12], o2 = null, seed = 7 } = {}){
  const r = rng(seed);
  const head = ['Injection date', 'H2 (B) [%Mol]'].concat(o2 ? ['O2 (A) [%Mol]'] : []);
  const rows = [head.join(',')];
  for (let i = 0; i < n; i++){
    const min = start*60 + 15*i, hh = Math.floor(min/60), mm = min % 60, h12 = ((hh + 11) % 12) + 1;
    const when = `10/20/2026 ${h12}:${String(mm).padStart(2, '0')}:00 ${hh < 12 ? 'AM' : 'PM'}`;
    const t = i/4, row = [when, (h2[0] + h2[1]*t + 0.004*r.n()).toFixed(4)];
    if (o2) row.push((o2[0] + o2[1]*t + 0.003*r.n()).toFixed(4));
    rows.push(row.join(','));
  }
  return Buffer.from(rows.join('\n') + '\n', 'utf8');
}

/* UV-Vis DRS: Kubelka–Munk F(R) from 250 to 800 nm, its first line the sample's name
   (`name`; none by default, so that the trace is named after its file), an indirect gap at Eg (the Tauc
   (F·hν)^½ straight above it), an Urbach tail under it and a flat baseline. */
export function drsCsv({ Eg = 3.2, A = 60, seed = 3, name = '' } = {}){
  const r = rng(seed), rows = [name + ',', 'Wavelength (nm),F(R)'];
  for (let w = 250; w <= 800; w++){
    const e = 1239.842/w;
    const F = 0.05 + (e > Eg ? A*(e - Eg)*(e - Eg)/e : 0) + 0.02*Math.exp(Math.min(0, e - Eg)/0.08) + 0.0005*r.n();
    rows.push(w + ',' + F.toFixed(5));
  }
  return Buffer.from(rows.join('\n') + '\n', 'utf8');
}

/* UV-Vis DRS as the Cary 5000 exports it, reflectance in percent: the sample's name on the
   first line ('S1,,'), the columns' header 'Wavelength (nm),%R,', then rows of the
   wavelength from 800 down to 200 nm by 0.5 nm (1201) and R to 10 significant digits, each
   with a trailing comma, CRLF line ends; after a blank line the instrument's footer: the
   name twice, the collection time, the parameter list (columns aligned with spaces, 'Y Mode
   %R' among them), the method's log (lines holding commas), the '<…> , number' lines, two
   blank lines at the end. R (= 1/(1 + F + √(F² + 2F))) from an F(R) of drsCsv's form (the
   indirect gap and the Urbach tail), on a lower baseline (a white powder, R near 98 %) with
   a smaller tail and noise. → { buffer, wl[], R[] } (R as written). */
export function caryCsv({ name = 'S1', Eg = 3.2, A = 60, seed = 21 } = {}){
  const r = rng(seed), wl = [], R = [];
  for (let k = 0; k <= 1200; k++){
    const w = 800 - k/2, e = 1239.842/w;
    const F = Math.max(1e-6, 0.0002 + (e > Eg ? A*(e - Eg)*(e - Eg)/e : 0) + 0.002*Math.exp(Math.min(0, e - Eg)/0.08) + 0.00002*r.n());
    wl.push(w); R.push(+(100/(1 + F + Math.sqrt(F*F + 2*F))).toPrecision(10));
  }
  const pad = (k, v)=> k.padEnd(34) + v;
  const lines = [name + ',,', 'Wavelength (nm),%R,', ...wl.map((w, i)=> w + ',' + R[i] + ','), '',
    name + ',', name, 'Collection Time: 10/20/2026 1:04:06 PM', 'Operator Name  :', 'Scan Software Version: 3.00(182)', 'Parameter List :',
    ...[['Instrument', 'Cary 5000'], ['Instrument Version', '1.12'], ['Start (nm)', '800.00'], ['Stop (nm)', '200.00'], ['X Mode', 'Nanometers'],
      ['Y Mode', '%R'], ['UV-Vis Scan Rate (nm/min)', '75.000'], ['UV-Vis Data Interval (nm)', '0.500'], ['UV-Vis Ave. Time (sec)', '0.400'],
      ['UV-Vis SBW (nm)', '1.000'], ['Slit Height', 'Full'], ['Beam Mode', 'Double'], ['Signal-to-noise Mode', 'Off'], ['UV Source', 'On'],
      ['Vis Source', 'On'], ['Third Source', 'Off'], ['Source Changeover (nm)', '350.00'], ['Detector Changeover (nm)', '800.00'],
      ['Grating Changeover (nm)', '800.00'], ['Baseline Correction', 'On'], ['Baseline Type', 'Baseline correction'],
      ['Baseline File Name', 'C:\\Data\\baseline.CSW']].map(([k, v])=> pad(k, v)),
    'Baseline Std Ref File Name', pad('Cycle Mode', 'Off'), 'Comments', 'Method Log     :', 'Method Name    : C:\\Data\\uvvis.MSW',
    'Date/Time stamp: 10/20/2026 12:20:30 PM', 'Method Modifications:', 'Current Data Changed: 10/20/2026 12:01:37 PM, Old:, New:C:\\Data\\blank.DSW',
    `Current Data Changed: 10/20/2026 12:04:29 PM, Old:C:\\Data\\blank.DSW, New:C:\\Data\\${name}.DSW`, 'Baseline Correction Changed: 10/20/2026 12:19:16 PM, Old:2, New:1', 'Saved as C:\\Data\\uvvis.MSW', 'End Method Modifications',
    '<SBW (nm)> , 1.00', '<Energy> , 2754.23', '<Slit height> , Full', '<Current Wavelength> , 200.00', '', ''];
  return { buffer: Buffer.from(lines.join('\r\n'), 'utf8'), wl, R };
}

/* EPR: a Bruker BES3T pair, the .DSC descriptor and the .DTA data (1024 big-endian
   doubles): the first derivative of a Lorentzian line at the field B0, with noise. */
export function eprPair({ title = 'sample one', B0 = 3400, w = 4, amp = 650, seed = 11 } = {}){
  const N = 1024, xmin = 3300, xwid = 200, r = rng(seed), dta = Buffer.alloc(N*8);
  for (let i = 0; i < N; i++){
    const b = xmin + xwid*i/(N - 1), u = (b - B0)/w;
    dta.writeDoubleBE(-amp*2.6*u/((1 + u*u)*(1 + u*u)) + r.n(), i*8);
  }
  const dsc = `#DESC 1.2 * DESCRIPTOR INFORMATION ***********************
DSRC EXP
BSEQ BIG
IKKF REAL
XTYP IDX
IRFMT D
XPTS ${N}
XMIN ${xmin.toFixed(1)}
XWID ${xwid.toFixed(1)}
XUNI G
MWFQ 9.5e9
TITL '${title}'
`;
  return { dsc: Buffer.from(dsc, 'latin1'), dta };
}

/* EPR: the same line (eprPair's) in a text file (v636, epr-model.js readText), 512 points over
   3300–3500 G, written in `unit` (G, mT or T): 'bare', two columns and no header; 'named', under
   'Field [unit]<tab>Intensity'; 'xepr', as an ASCII export with its header lines (its title, the
   frequency in GHz) and an index column, under 'Index<tab>BField [unit]<tab>Intensity []'. */
export function eprText({ form = 'named', unit = 'G', ghz = 9.5, title = 'text one', B0 = 3400, w = 4, amp = 650, seed = 13 } = {}){
  const N = 512, r = rng(seed), k = { G: 1, mT: 0.1, T: 1e-4 }[unit], rows = [];
  for (let i = 0; i < N; i++){
    const b = 3300 + 200*i/(N - 1), u = (b - B0)/w, v = -amp*2.6*u/((1 + u*u)*(1 + u*u)) + r.n();
    rows.push([...(form === 'xepr' ? [i + 1] : []), +(b*k).toPrecision(8), v.toFixed(4)].join('\t'));
  }
  const head = form === 'xepr' ? [`# Title: ${title}`, `# Frequency: ${ghz} GHz`, `Index\tBField [${unit}]\tIntensity []`] : form === 'named' ? [`Field [${unit}]\tIntensity`] : [];
  return Buffer.from([...head, ...rows].join('\n') + '\n', 'utf8');
}

/* SEM: a Tescan-like TIFF (little endian, one IFD, strips, the Tescan metadata in tag
   50431), a gradient with noise and the instrument's data bar at the foot. */
export function makeTiff({ W = 256, H = 266, bits = 8, strip = 10, sign = 'SampleA', pixelNm = 25, mag = 5000,
  seed = 1, extraMain = '', declaredW, declaredH, oddCount = false, noPixels = false, detector = 'SE' } = {}){
  const bpp = bits/8;
  const imgBytes = noPixels ? 0 : W*H*bpp;
  const main = `[MAIN]\r\nDate=2024-01-01\r\nTime=10:00:00\r\nDevice=MIRA\r\nMagnification=${mag}\r\nPixelSizeX=${pixelNm}e-09\r\nPixelSizeY=${pixelNm}e-09\r\nImageStripSize=${strip}\r\nSign=${sign}\r\n${extraMain}`;
  const sem = `[SEM]\r\nHV=15000\r\nWD=0.01\r\nDetector=${detector}\r\n`;
  const enc = s => Buffer.from(s, 'latin1');
  const blk = (kind, payload)=>{ const b = Buffer.alloc(6 + payload.length); b.writeUInt32LE(2 + payload.length, 0); b.writeUInt16LE(kind, 4); payload.copy(b, 6); return b; };
  const tes = Buffer.concat([blk(2, enc(main)), blk(3, enc(sem))]);
  const dw = declaredW ?? W, dh = declaredH ?? H;
  // layout: header(8) | pixels | tescan | ifd
  const pixOff = 8, tesOff = pixOff + imgBytes, ifdOff = tesOff + tes.length + (tesOff + tes.length) % 2;
  const entries = [[256, 4, 1, dw], [257, 4, 1, dh], [258, 3, 1, bits], [259, 3, 1, 1], [262, 3, 1, 1], [273, 4, 1, pixOff],
    [277, 3, 1, 1], [278, 4, 1, dh], [279, 4, 1, oddCount ? imgBytes - 1 : imgBytes], [50431, 7, tes.length, tesOff]];
  const ifd = Buffer.alloc(2 + 12*entries.length + 4);
  ifd.writeUInt16LE(entries.length, 0);
  entries.forEach(([tag, type, count, val], k)=>{
    const e = 2 + 12*k;
    ifd.writeUInt16LE(tag, e); ifd.writeUInt16LE(type, e + 2); ifd.writeUInt32LE(count, e + 4);
    if (type === 3 && count === 1) ifd.writeUInt16LE(val, e + 8); else ifd.writeUInt32LE(val, e + 8);
  });
  const hdr = Buffer.alloc(8); hdr.write('II', 0, 'latin1'); hdr.writeUInt16LE(42, 2); hdr.writeUInt32LE(ifdOff, 4);
  const px = Buffer.alloc(imgBytes);
  let s = seed;
  const rnd = ()=> (s = (s*1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  if (!noPixels) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    const v = y >= H - strip ? (y === H - strip ? 0 : 200) : Math.floor(40 + 150*(x/W) + 30*rnd());
    const i = (y*W + x)*bpp;
    if (bits === 8) px[i] = v; else px.writeUInt16LE(v*257, i);
  }
  const pad = Buffer.alloc((tesOff + tes.length) % 2);
  return Buffer.concat([hdr, px, tes, pad, ifd]);
}
// A TIFF as setInputFiles takes it, with a name of its own.
export const tif = (name, o)=> ({ name, mimeType: 'image/tiff', buffer: makeTiff(o) });

/* Every module's set, written to a fresh temporary directory: { dir, files: { mod: [paths] },
   std, cif, tetra, remove() }. The XRPD set has 3 patterns (s00–s02) and a standard-like 4th
   (s11); its CIFs the fixture's SrTiO₃ (cif) and the tetragonal one above (tetra). */
export function writeFixtures(){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'datatreat-fx-'));
  const put = (name, buf)=>{ const p = path.join(dir, name); fs.writeFileSync(p, buf); return p; };
  const e1 = eprPair({ title: 'sample one' }), e2 = eprPair({ title: 'sample two', B0: 3392, w: 5, amp: 420, seed: 12 });
  const files = {
    tauc: [put('drs1.csv', drsCsv({ Eg: 3.2 })), put('drs2.csv', drsCsv({ Eg: 2.9, A: 45, seed: 4 }))],
    xrd: [0, 1, 2].map(k=> put(`s0${k}.xrdml`, xrdml(k))),
    gc: [put('alpha.csv', gcCsv({ h2: [0.05, 0.12], o2: [0.02, 0.05], seed: 7 })), put('beta.csv', gcCsv({ h2: [0.08, 0.07], seed: 8 }))],
    epr: [put('e1.DSC', e1.dsc), put('e1.DTA', e1.dta), put('e2.DSC', e2.dsc), put('e2.DTA', e2.dta)],
    sem: [put('img1.tif', makeTiff({ sign: 'S1', pixelNm: 25, mag: 5000, seed: 1 })), put('img2.tif', makeTiff({ sign: 'S2', pixelNm: 25, mag: 5000, seed: 2 })),
      put('img3.tif', makeTiff({ sign: 'S3', pixelNm: 50, mag: 2500, seed: 3, extraMain: 'Note=<i data-x=1>meta\r\n' }))],
  };
  const std = put('s11.xrdml', xrdml(11));
  return { dir, files, std, cif: CIF, tetra: put('BaTiO3_tetra.cif', TETRA_CIF), put, remove(){ fs.rmSync(dir, { recursive: true, force: true }); } };
}
// How many rows each module's file list shows for its set (an EPR pair is one file).
export const ROWS = { tauc: 2, xrd: 3, gc: 2, epr: 2, sem: 3 };

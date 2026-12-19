/* elements.js – gegevens van de 118 elementen voor het interactieve periodiek systeem.
   Per element: symbool, Nederlandse naam, (standaard) atoommassa, elektronegativiteit (Pauling, null = onbekend/niet zinvol).
   Massa tussen [ ] = massagetal van de stabielste bekende isotoop (geen stabiele isotopen).
   Groep, periode, categorie en elektronenconfiguratie worden berekend. */
(function (G) {
'use strict';
const RAW = 'H waterstof 1.008 2.20|He helium 4.003 -|Li lithium 6.94 0.98|Be beryllium 9.012 1.57|B boor 10.81 2.04|C koolstof 12.011 2.55|N stikstof 14.007 3.04|O zuurstof 15.999 3.44|F fluor 18.998 3.98|Ne neon 20.180 -|' +
 'Na natrium 22.990 0.93|Mg magnesium 24.305 1.31|Al aluminium 26.982 1.61|Si silicium 28.085 1.90|P fosfor 30.974 2.19|S zwavel 32.06 2.58|Cl chloor 35.45 3.16|Ar argon 39.95 -|' +
 'K kalium 39.098 0.82|Ca calcium 40.078 1.00|Sc scandium 44.956 1.36|Ti titaan 47.867 1.54|V vanadium 50.942 1.63|Cr chroom 51.996 1.66|Mn mangaan 54.938 1.55|Fe ijzer 55.845 1.83|Co kobalt 58.933 1.88|Ni nikkel 58.693 1.91|Cu koper 63.546 1.90|Zn zink 65.38 1.65|Ga gallium 69.723 1.81|Ge germanium 72.630 2.01|As arseen 74.922 2.18|Se seleen 78.971 2.55|Br broom 79.904 2.96|Kr krypton 83.798 3.00|' +
 'Rb rubidium 85.468 0.82|Sr strontium 87.62 0.95|Y yttrium 88.906 1.22|Zr zirkonium 91.224 1.33|Nb niobium 92.906 1.6|Mo molybdeen 95.95 2.16|Tc technetium [98] 1.9|Ru ruthenium 101.07 2.2|Rh rodium 102.906 2.28|Pd palladium 106.42 2.20|Ag zilver 107.868 1.93|Cd cadmium 112.414 1.69|In indium 114.818 1.78|Sn tin 118.710 1.96|Sb antimoon 121.760 2.05|Te telluur 127.60 2.1|I jood 126.904 2.66|Xe xenon 131.293 2.6|' +
 'Cs cesium 132.905 0.79|Ba barium 137.327 0.89|La lanthaan 138.905 1.10|Ce cerium 140.116 1.12|Pr praseodymium 140.908 1.13|Nd neodymium 144.242 1.14|Pm promethium [145] -|Sm samarium 150.36 1.17|Eu europium 151.964 1.2|Gd gadolinium 157.25 1.2|Tb terbium 158.925 -|Dy dysprosium 162.500 1.22|Ho holmium 164.930 1.23|Er erbium 167.259 1.24|Tm thulium 168.934 1.25|Yb ytterbium 173.045 -|Lu lutetium 174.967 1.27|' +
 'Hf hafnium 178.49 1.3|Ta tantaal 180.948 1.5|W wolfraam 183.84 2.36|Re renium 186.207 1.9|Os osmium 190.23 2.2|Ir iridium 192.217 2.20|Pt platina 195.084 2.28|Au goud 196.967 2.54|Hg kwik 200.592 2.00|Tl thallium 204.38 1.62|Pb lood 207.2 2.33|Bi bismut 208.980 2.02|Po polonium [209] 2.0|At astaat [210] 2.2|Rn radon [222] -|' +
 'Fr francium [223] 0.7|Ra radium [226] 0.9|Ac actinium [227] 1.1|Th thorium 232.038 1.3|Pa protactinium 231.036 1.5|U uraan 238.029 1.38|Np neptunium [237] 1.36|Pu plutonium [244] 1.28|Am americium [243] 1.3|Cm curium [247] 1.3|Bk berkelium [247] 1.3|Cf californium [251] 1.3|Es einsteinium [252] 1.3|Fm fermium [257] 1.3|Md mendelevium [258] 1.3|No nobelium [259] 1.3|Lr lawrencium [266] -|' +
 'Rf rutherfordium [267] -|Db dubnium [268] -|Sg seaborgium [269] -|Bh bohrium [270] -|Hs hassium [269] -|Mt meitnerium [278] -|Ds darmstadtium [281] -|Rg roentgenium [282] -|Cn copernicium [285] -|Nh nihonium [286] -|Fl flerovium [289] -|Mc moscovium [290] -|Lv livermorium [293] -|Ts tenness [294] -|Og oganesson [294] -';

const CAT = { alkali: ['Alkalimetalen', '#f97316'], aard: ['Aardalkalimetalen', '#eab308'], overg: ['Overgangsmetalen', '#ef4444'], lant: ['Lanthaniden', '#ec4899'], act: ['Actiniden', '#d946ef'], hoofd: ['Hoofdgroepmetalen', '#14b8a6'], half: ['Halfmetalen', '#22c55e'], niet: ['Niet-metalen', '#3b82f6'], hal: ['Halogenen', '#06b6d4'], edel: ['Edelgassen', '#8b5cf6'] };
const S = new Set;
function cat(z) {
  if ([3, 11, 19, 37, 55, 87].includes(z)) return 'alkali';
  if ([4, 12, 20, 38, 56, 88].includes(z)) return 'aard';
  if (z >= 57 && z <= 71) return 'lant';
  if (z >= 89 && z <= 103) return 'act';
  if ((z >= 21 && z <= 30) || (z >= 39 && z <= 48) || (z >= 72 && z <= 80) || (z >= 104 && z <= 112)) return 'overg';
  if ([2, 10, 18, 36, 54, 86, 118].includes(z)) return 'edel';
  if ([9, 17, 35, 53, 85, 117].includes(z)) return 'hal';
  if ([5, 14, 32, 33, 51, 52].includes(z)) return 'half';
  if ([1, 6, 7, 8, 15, 16, 34].includes(z)) return 'niet';
  return 'hoofd';
}
function pos(z) { // [periode, groep] (groep 0 = lanthaniden/actiniden-rij)
  const P = [[1, 2], [3, 10], [11, 18], [19, 36], [37, 54], [55, 86], [87, 118]];
  const p = P.findIndex(([a, b]) => z >= a && z <= b) + 1, start = P[p - 1][0], i = z - start;
  if (p === 1) return [1, z === 1 ? 1 : 18];
  if (p <= 3) return [p, i < 2 ? i + 1 : i + 10];
  if (p <= 5) return [p, i + 1];
  // periode 6 en 7: na groep 2 komen 15 f-elementen (La–Lu, Ac–Lr), die in groep 3 tellen
  if (i < 2) return [p, i + 1];
  if (i < 17) return [p, 3, true];
  return [p, i - 14 + 1];
}
/* elektronenconfiguratie volgens de Madelungregel, met de bekende uitzonderingen */
const ORDER = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '4d', '5p', '6s', '4f', '5d', '6p', '7s', '5f', '6d', '7p'];
const CAP = { s: 2, p: 6, d: 10, f: 14 };
const EXC = { 24: { '3d': 5, '4s': 1 }, 29: { '3d': 10, '4s': 1 }, 41: { '4d': 4, '5s': 1 }, 42: { '4d': 5, '5s': 1 }, 44: { '4d': 7, '5s': 1 }, 45: { '4d': 8, '5s': 1 }, 46: { '4d': 10, '5s': 0 }, 47: { '4d': 10, '5s': 1 }, 57: { '4f': 0, '5d': 1 }, 58: { '4f': 1, '5d': 1 }, 64: { '4f': 7, '5d': 1 }, 78: { '5d': 9, '6s': 1 }, 79: { '5d': 10, '6s': 1 }, 89: { '5f': 0, '6d': 1 }, 90: { '5f': 0, '6d': 2 }, 91: { '5f': 2, '6d': 1 }, 92: { '5f': 3, '6d': 1 }, 93: { '5f': 4, '6d': 1 }, 96: { '5f': 7, '6d': 1 }, 103: { '6d': 0, '7p': 1 } };
function config(z) {
  const c = {}; let left = z;
  for (const o of ORDER) { if (!left) break; const k = Math.min(CAP[o[1]], left); c[o] = k; left -= k; }
  const ex = EXC[z];
  if (ex) {
    let diff = 0; for (const o in ex) { diff += (c[o] || 0) - ex[o]; c[o] = ex[o]; }
    // het verschil compenseren in de laatste gevulde s/f-schil (Madelung-volgorde)
    if (diff) { for (let k = ORDER.length - 1; k >= 0 && diff; k--) { const o = ORDER[k]; if (ex[o] !== undefined || !(o in c)) continue; const n = Math.max(0, Math.min(CAP[o[1]], c[o] + diff)); diff -= n - c[o]; c[o] = n; } }
  }
  return c;
}
const NOBLE = [[2, 'He'], [10, 'Ne'], [18, 'Ar'], [36, 'Kr'], [54, 'Xe'], [86, 'Rn']];
function configStr(z) {
  const c = config(z);
  let core = null; for (const [n, s] of NOBLE) if (n < z) core = [n, s];
  const cc = core ? config(core[0]) : {};
  const sup = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  const parts = ORDER.filter(o => c[o] && c[o] !== (cc[o] || 0)).map(o => o + sup(c[o]));
  return (core ? '[' + core[1] + '] ' : '') + parts.join(' ');
}
function shells(z) { const c = config(z), out = []; for (const o in c) { const n = +o[0]; out[n - 1] = (out[n - 1] || 0) + c[o]; } const r = out.map(x => x || 0); while (r.length && !r[r.length - 1]) r.pop(); return r; }

const E = RAW.split('|').map((r, i) => {
  const [sym, naam, m, en] = r.split(' ');
  const z = i + 1, [periode, groep, f] = pos(z);
  return { z, sym, naam, massa: m, en: en === '-' ? null : +en, periode, groep, f: !!f, cat: cat(z) };
});
E.forEach(e => { e.cfg = configStr(e.z); e.schillen = shells(e.z); if (e.z >= 104) e.voorspeld = true; });
const ORG = new Set(['H', 'C', 'N', 'O', 'F', 'P', 'S', 'Cl', 'Br', 'I']);
G.ELEMENTS = { list: E, CAT, ORG, config, configStr, shells };
if (typeof module !== 'undefined') module.exports = G.ELEMENTS;
})(typeof window !== 'undefined' ? window : globalThis);

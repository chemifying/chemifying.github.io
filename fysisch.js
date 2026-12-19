/* Tabblad Fysische eigenschappen: leren (overzicht uit de cursus) + oefenen.
   Bron: "Organische chemie op 1 blad" deel E en de slides L1–L9 (kennisbank). Alle kookpunten zijn cursusdata.
   Namen komen uit dezelfde naamgevingsmotor als de rest van de site (Chem.nameDrawing), zodat niets elkaar tegenspreekt. */
(function (G) {
'use strict';
const A = G.App, Chem = G.Chem, $ = A.$, $$ = A.$$, esc = A.esc;
const V = A.views = A.views || {};

/* ---------- cursusdata ---------- */
const KR = {
  L: 'alleen London-krachten (apolair)',
  E: 'London + zwakke dipool (C–O–C), geen H-brug onderling',
  S: 'London + zwakke dipool; S–H geeft nauwelijks H-bruggen (S: EN 2,6)',
  D: 'London + dipool-dipool (polaire C=O)',
  N: 'London + sterke dipool (C≡N)',
  HN: 'H-bruggen via N–H (zwakker dan O–H)',
  H: 'H-bruggen via O–H',
  HH: 'dubbele H-brug: carbonzuren vormen dimeren'
};
// s = SMILES, kp in °C (cursus), cursus = schrijfwijze in de cursus als die afwijkt, bron
const STOF = {
  butaan: { s: 'CCCC', kp: -1, kr: 'L', bron: 'L5' },
  pentaan: { s: 'CCCCC', kp: 36, kr: 'L', bron: 'L5' },
  methoxyethaan: { s: 'COCC', kp: 7.4, kr: 'E', bron: 'L5' },
  propanal: { s: 'CCC=O', kp: 49, kr: 'D', bron: 'L5' },
  butanal: { s: 'CCCC=O', kp: 75, kr: 'D', bron: 'L5' },
  propanon: { s: 'CC(C)=O', kp: 56, kr: 'D', triv: 'aceton', bron: 'L5' },
  butanon: { s: 'CCC(C)=O', kp: 80, kr: 'D', bron: 'L5' },
  propanol1: { s: 'CCCO', kp: 97, kr: 'H', bron: 'L5', noot: 'L3 geeft 98 °C' },
  propanol2: { s: 'CC(C)O', kp: 82, kr: 'H', bron: 'L3' },
  butanol1: { s: 'CCCCO', kp: 118, kr: 'H', bron: 'L3, L5', noot: 'L6 geeft 117 °C' },
  isobutanol: { s: 'CC(C)CO', kp: 108, kr: 'H', cursus: 'isobutanol', bron: 'L3' },
  butanol2: { s: 'CCC(C)O', kp: 100, kr: 'H', bron: 'L3' },
  tertbutanol: { s: 'CC(C)(C)O', kp: 83, kr: 'H', cursus: 'tert-butanol', bron: 'L3' },
  ethanol: { s: 'CCO', kp: 78, kr: 'H', bron: 'L4, L6' },
  methaanzuur: { s: 'OC=O', kp: 101, kr: 'HH', triv: 'mierenzuur', bron: 'L6' },
  ethaanzuur: { s: 'CC(=O)O', kp: 118, kr: 'HH', triv: 'azijnzuur', bron: 'L5, L6' },
  propaanzuur: { s: 'CCC(=O)O', kp: 141, kr: 'HH', triv: 'propionzuur', bron: 'L6' },
  methaanthiol: { s: 'CS', kp: 6, kr: 'S', bron: 'L4' },
  ethaannitril: { s: 'CC#N', kp: 82, kr: 'N', triv: 'acetonitril', bron: 'L8' },
  methylamine: { s: 'CN', kp: -7, kr: 'HN', bron: 'L8' },
  ethylamine: { s: 'CCN', kp: 17, kr: 'HN', bron: 'L8' }
};
// vergelijkingsgroepen: alleen stoffen die de cursus zelf met elkaar vergelijkt
const GROEP = [
  { l: ['butaan', 'methoxyethaan', 'propanal', 'propanon', 'propanol1', 'ethaanzuur'], uitleg: 'Deze stoffen hebben bijna dezelfde molaire massa (58–60 g/mol), dus alleen de krachten maken het verschil: London < dipool < H-brug < dubbele H-brug (dimeer).' },
  { l: ['pentaan', 'butanal', 'butanon', 'butanol1', 'propaanzuur'], uitleg: 'Bijna dezelfde molaire massa (72–74 g/mol): alkaan (London) < aldehyde/keton (dipool) < alcohol (H-brug) < carbonzuur (dimeer, 2 H-bruggen).' },
  { l: ['butanol1', 'isobutanol', 'butanol2', 'tertbutanol'], uitleg: 'Zelfde formule C₄H₁₀O. Vertakt → kleiner contactoppervlak → lager kookpunt. Primair > secundair > tertiair alcohol (sterische hinder rond de OH).' },
  { l: ['propanol1', 'propanol2'], uitleg: 'Primair alcohol kookt hoger dan secundair: de OH zit vrijer en het molecule is minder vertakt.' },
  { l: ['methaanzuur', 'ethanol'], uitleg: 'Zuur > alcohol bij (bijna) dezelfde massa: carbonzuren vormen dimeren met 2 H-bruggen.' },
  { l: ['ethaanzuur', 'propanol1'], uitleg: 'Zuur > alcohol bij (bijna) dezelfde massa: carbonzuren vormen dimeren met 2 H-bruggen.' },
  { l: ['propaanzuur', 'butanol1'], uitleg: 'Zuur > alcohol bij (bijna) dezelfde massa: carbonzuren vormen dimeren met 2 H-bruggen.' },
  { l: ['methaanthiol', 'ethanol'], uitleg: 'Thiolen koken veel lager dan alcoholen: S–H vormt nauwelijks H-bruggen.' },
  { l: ['ethylamine', 'ethanol'], uitleg: 'Aminen koken hoger dan alkanen maar lager dan alcoholen: de H-brug via N–H is zwakker dan via O–H.' },
  { l: ['methylamine', 'ethylamine'], uitleg: 'Langere keten → groter molecule → meer London-krachten → hoger kookpunt.' },
  { l: ['butaan', 'pentaan'], uitleg: 'Langere keten → groter molecule → meer London-krachten → hoger kookpunt.' },
  { l: ['propanal', 'butanal'], uitleg: 'Langere keten → groter molecule → meer London-krachten → hoger kookpunt.' }
];
const ZUUR = [
  { n: 'methaanzuur', s: 'OC=O', triv: 'mierenzuur', k: 1.7e-4, t: '1,7·10⁻⁴' },
  { n: 'ethaanzuur', s: 'CC(=O)O', triv: 'azijnzuur', k: 1.7e-5, t: '1,7·10⁻⁵' },
  { n: 'propaanzuur', s: 'CCC(=O)O', triv: 'propionzuur', k: 1.3e-5, t: '1,3·10⁻⁵' },
  { n: 'fenol', s: 'OC1=CC=CC=C1', k: 3.2e-10, t: '3,2·10⁻¹⁰' },
  { n: 'water', k: 1e-14, t: '1·10⁻¹⁴' },
  { n: 'ethanol', s: 'CCO', k: 3.2e-16, t: '3,2·10⁻¹⁶' }
];
const BASE = [
  { n: 'ammoniak', k: 1.8e-5, t: '1,8·10⁻⁵' },
  { n: 'methylamine', s: 'CN', k: 3.7e-4, t: '3,7·10⁻⁴' },
  { n: 'dimethylamine', s: 'CNC', k: 5.4e-4, t: '5,4·10⁻⁴' }
];
// juist/fout-stellingen, allemaal uit de cursus
const STEL = [
  [0, 'Vertakte alkanen koken hoger dan onvertakte alkanen met hetzelfde aantal C-atomen.', 'Vertakt → kleiner contactoppervlak → minder London-krachten → lager kookpunt.'],
  [1, 'Alkanen hebben een dichtheid kleiner dan 1 kg/dm³ en drijven op water.', 'Alkanen zijn kleurloos, apolair en lichter dan water.'],
  [0, 'Alkanen lossen goed op in water.', 'Alkanen zijn apolair: ze lossen niet op in water, wel in apolaire solventen ("gelijk lost gelijk op").'],
  [1, 'Een carbonzuur kookt hoger dan een alcohol met (bijna) dezelfde molaire massa.', 'Carbonzuren vormen dimeren met 2 H-bruggen. Bv. ethaanzuur 118 °C vs 1-propanol 97 °C.'],
  [0, 'Ethers kunnen onderling H-bruggen vormen.', 'Een ether heeft geen H op O: hij is enkel H-brug-acceptor (bv. met water), geen donor.'],
  [1, 'Ethers koken ongeveer even hoog als alkanen met dezelfde molaire massa.', 'Ethers hebben enkel London + een zwakke dipool. Methoxyethaan 7,4 °C vs butaan −1 °C.'],
  [0, 'Aldehyden en ketonen koken hoger dan alcoholen met dezelfde molaire massa.', 'Aldehyden en ketonen hebben geen H-brug onderling: hoger dan alkaan en ether, maar lager dan alcohol (propanon 56 °C vs 1-propanol 97 °C).'],
  [1, 'Een primair alcohol kookt hoger dan een tertiair alcohol met dezelfde formule.', '1-butanol 118 °C > 2-methyl-1-propanol 108 °C > 2-butanol 100 °C > 2-methyl-2-propanol 83 °C.'],
  [0, 'Methaanthiol kookt hoger dan ethanol.', 'Methaanthiol kookt bij 6 °C, ethanol bij 78 °C: S–H vormt nauwelijks H-bruggen.'],
  [1, '(Z)-2-buteen heeft een hoger kookpunt dan (E)-2-buteen.', 'Cursusdata (L2): Z kookt bij 3,7 °C, E bij 0,9 °C.'],
  [0, '(Z)-2-buteen heeft een hoger smeltpunt dan (E)-2-buteen.', 'Omgekeerd: E smelt bij −105,5 °C en Z bij −138,9 °C. De E-vorm stapelt beter in een kristal.'],
  [0, 'Esters vormen onderling H-bruggen.', 'Esters hebben geen H op O: enkel London + dipool, en ze zijn enkel H-brug-acceptor.'],
  [1, 'Veel esters hebben een fruitige geur.', 'Bv. methylbutanoaat (appel), propylethanoaat (peer), octylethanoaat (perzik).'],
  [1, 'Amiden zijn vast bij kamertemperatuur, behalve methaanamide.', 'Amiden vormen sterke H-bruggen en hebben hoge kook- en smeltpunten.'],
  [0, 'Aminen koken hoger dan alcoholen met dezelfde molaire massa.', 'De H-brug via N–H is zwakker dan via O–H: ethylamine 17 °C vs ethanol 78 °C.'],
  [0, 'Tertiaire aminen vormen onderling H-bruggen.', 'Een tertiair amine heeft geen H op N: het is enkel H-brug-acceptor.'],
  [1, 'Eén OH-groep houdt ongeveer 4 C-atomen in oplossing in water.', 'Vuistregel uit L3. Bij een langere keten gaat de apolaire staart domineren.'],
  [1, 'Methanol, ethanol en 1-propanol zijn volledig mengbaar met water.', 'C1–C3-alcoholen zijn mengbaar met water dankzij H-bruggen.'],
  [1, 'Vanaf ongeveer 8 C-atomen lossen aldehyden en ketonen niet meer op in water.', 'De C=O kan H-bruggen aannemen van water, maar een lange apolaire keten wint.'],
  [0, 'Benzeen lost goed op in water.', 'Aromaten zijn apolair: ze lossen niet op in water, maar zijn zelf goede solventen.'],
  [1, 'Hoe meer OH-groepen, hoe hoger het kookpunt en hoe stroperiger de stof.', 'Daarom is glycerol (3 OH-groepen) stroperig.'],
  [1, 'London-krachten worden sterker naarmate het molecule groter is.', 'Groter molecule en groter contactoppervlak → sterkere London-krachten → hoger kookpunt.'],
  [1, 'Fenol is een sterker zuur dan ethanol.', 'Kz fenol 3,2·10⁻¹⁰ tegenover ethanol 3,2·10⁻¹⁶: bij fenol wordt de negatieve lading verdeeld over de ring (+M).'],
  [0, 'Ethanol is een sterker zuur dan water.', 'Omgekeerd: alcoholen zijn zwakkere zuren dan water (Kz 3,2·10⁻¹⁶ vs 1·10⁻¹⁴) door het +I-effect van de alkylgroep.'],
  [1, 'Methaanzuur (mierenzuur) is een sterker zuur dan ethaanzuur (azijnzuur).', 'Kz 1,7·10⁻⁴ vs 1,7·10⁻⁵. De methylgroep duwt elektronen (+I) en maakt het zuur zwakker.'],
  [1, 'Secundaire aminen zijn sterkere basen dan primaire aminen.', 'Volgens de cursus: secundair > primair > tertiair > NH₃ (dimethylamine Kb 5,4·10⁻⁴, methylamine 3,7·10⁻⁴).'],
  [0, 'Ethaannitril kookt lager dan ethanol.', 'C≡N is een sterke dipool: ethaannitril kookt bij 82 °C, ethanol bij 78 °C.'],
  [1, 'Onvertakte alkanen met 5 tot 17 C-atomen zijn vloeibaar bij kamertemperatuur.', 'C1–C4 gas, C5–C17 vloeibaar, vanaf C18 vast.'],
  [1, 'Methanal (formaldehyde) is een gas bij kamertemperatuur.', 'Het kookpunt is −21 °C. Formol is een oplossing van ±40 % methanal in water.'],
  [1, 'Onverzadigde vetzuren zoals oliezuur zijn vloeibaar bij kamertemperatuur.', 'De knik door de C=C maakt dat de ketens minder goed stapelen.'],
  [1, 'Zuurhalogeniden "roken" aan de lucht.', 'Ze reageren met de waterdamp in de lucht (en vormen HCl).'],
  [1, 'Diëthylether wordt veel gebruikt als oplosmiddel voor extracties.', 'Ethers zijn weinig reactief. Let op: peroxiden van ethers zijn explosief.']
].map(r => ({ juist: !!r[0], t: r[1], u: r[2] }));

/* ---------- hulpfuncties ---------- */
const nameCache = {};
function graphOf(smi) {
  const g = Chem.smilesGraph(smi);
  const c = Chem.layout(g.atoms, g.bonds);
  g.atoms.forEach((a, i) => { a.x = c[i].x; a.y = c[i].y; });
  return g;
}
function naam(smi) {
  if (!(smi in nameCache)) { let n = null; try { const r = Chem.nameDrawing(graphOf(smi), {}); if (r.ok) n = r.voorkeur; } catch (e) {} nameCache[smi] = n; }
  return nameCache[smi];
}
function stofNaam(id) { const d = STOF[id]; return naam(d.s) || id; }
function stofLabel(id) {
  const d = STOF[id], n = stofNaam(id);
  const extra = [d.triv, d.cursus ? 'in de cursus: ' + d.cursus : ''].filter(Boolean);
  return esc(n) + (extra.length ? ' <span class="mute" style="font-size:max(13px,.85em)">(' + esc(extra.join('; ')) + ')</span>' : '');
}
function draw(smi, label, scale) { return A.molSvg({ g: graphOf(smi) }, { aria: 'Structuur van ' + label, scale: scale || 34 }); }
const kpT = v => String(v).replace('.', ',').replace('-', '−') + ' °C';
const shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const pick = l => l[Math.floor(Math.random() * l.length)];
// kies k stoffen uit een groep met kookpunten die minstens 3 °C verschillen
function kies(l, k) {
  for (let t = 0; t < 40; t++) {
    const s = shuffle(l).slice(0, k);
    const kp = s.map(i => STOF[i].kp).sort((a, b) => a - b);
    if (kp.every((v, i) => !i || v - kp[i - 1] >= 3)) return s;
  }
  return null;
}

/* ---------- krachten uit de structuur (voor databankmoleculen) ---------- */
const HAL = { F: 1, Cl: 1, Br: 1, I: 1 };
function krachten(g) {
  const n = g.atoms.length, sum = new Array(n).fill(0);
  g.bonds.forEach(b => { sum[b.a] += b.o; sum[b.b] += b.o; });
  let donor = null, polair = null;
  g.atoms.forEach((a, i) => {
    const val = a.el === 'O' ? 2 : a.el === 'N' ? 3 : 0;
    if (val && !a.charge && sum[i] < val) donor = donor || (a.el === 'O' ? 'O–H' : 'N–H');
  });
  g.bonds.forEach(b => {
    const x = g.atoms[b.a].el, y = g.atoms[b.b].el;
    const pr = [x, y].sort().join('');
    if ((x === 'C' || y === 'C') && (x !== y)) {
      const o = x === 'C' ? y : x;
      if (o === 'O') polair = polair || (b.o === 2 ? 'C=O' : 'C–O');
      else if (o === 'N') polair = polair || (b.o === 3 ? 'C≡N' : 'C–N');
      else if (HAL[o]) polair = polair || ('C–' + o);
    } else if (pr === 'NO') polair = polair || 'N–O (nitro)';
  });
  return { L: true, D: !!polair, H: !!donor, polair, donor };
}
function krachtKandidaten() {
  if (A._fysK) return A._fysK;
  const uit = { thiol: 1, sulfide: 1, zout: 1, heteroarom: 1 };
  A._fysK = A.M.filter(m => {
    if (uit[m.hoofdgroep]) return false;
    const g = m.g || Chem.fromRecord(m);
    if (g.atoms.some(a => a.el === 'S' || a.el === 'Na' || a.el === 'K')) return false;
    const het = g.atoms.filter(a => a.el !== 'C' && a.el !== 'H');
    if (het.length >= 2 && het.every(a => HAL[a.el])) return false; // symmetrische dipolen kunnen elkaar opheffen
    return g.atoms.length <= 14;
  });
  return A._fysK;
}

/* ---------- vragen ---------- */
const TYPES = [
  ['kp', 'Hoogste of laagste kookpunt'],
  ['rang', 'Rangschikken op kookpunt'],
  ['krachten', 'Welke krachten?'],
  ['toestand', 'Gas, vloeistof of vast?'],
  ['zuur', 'Zuur- en basesterkte'],
  ['stelling', 'Juist of fout']
];
const MAKE = {
  kp() {
    const g = pick(GROEP); const s = kies(g.l, Math.min(g.l.length, 2 + Math.floor(Math.random() * 3))); if (!s) return null;
    const hoog = Math.random() < 0.65;
    const best = s.slice().sort((a, b) => hoog ? STOF[b].kp - STOF[a].kp : STOF[a].kp - STOF[b].kp)[0];
    return { type: 'kp', vraag: 'Welke stof heeft het ' + (hoog ? 'hoogste' : 'laagste') + ' kookpunt?', opties: s.map(id => ({ id, html: stofLabel(id), smi: STOF[id].s, label: stofNaam(id) })), juist: s.indexOf(best), uitleg: g.uitleg, stoffen: s };
  },
  rang() {
    const g = pick(GROEP.filter(x => x.l.length >= 3)); const s = kies(g.l, Math.min(g.l.length, 3 + Math.floor(Math.random() * 2))); if (!s) return null;
    return { type: 'rang', vraag: 'Rangschik van laagste naar hoogste kookpunt. Klik de stoffen aan in die volgorde.', stoffen: s, orde: s.slice().sort((a, b) => STOF[a].kp - STOF[b].kp), uitleg: g.uitleg };
  },
  krachten() {
    const l = krachtKandidaten(); if (!l.length) return null;
    const m = pick(l); const g = m.g || Chem.fromRecord(m);
    return { type: 'krachten', vraag: 'Welke krachten werken er tussen de moleculen van deze stof onderling? Duid alles aan wat klopt.', m, k: krachten(g) };
  },
  toestand() {
    const alc = Math.random() < 0.4;
    const ns = alc ? [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 18] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16, 18];
    const n = pick(ns), smi = 'C'.repeat(n) + (alc ? 'O' : '');
    const ant = alc ? (n <= 11 ? 1 : 2) : (n <= 4 ? 0 : n <= 17 ? 1 : 2);
    const regel = alc ? 'Alcoholen (onvertakt, 1 OH): C1–C11 vloeibaar, vanaf C12 vast. Zelfs methanol is al vloeibaar dankzij de H-bruggen.' : 'Onvertakte alkanen: C1–C4 gas, C5–C17 vloeibaar, vanaf C18 vast.';
    return { type: 'toestand', vraag: 'In welke toestand is deze stof bij kamertemperatuur?', smi, label: naam(smi) || smi, opties: ['gas', 'vloeistof', 'vast'], juist: ant, uitleg: regel };
  },
  zuur() {
    const base = Math.random() < 0.3;
    const l = base ? BASE : ZUUR;
    const s = shuffle(l).slice(0, base ? 3 : 3 + Math.floor(Math.random() * 2));
    const sterk = Math.random() < 0.6;
    const best = s.slice().sort((a, b) => sterk ? b.k - a.k : a.k - b.k)[0];
    const wat = base ? 'base' : 'zuur';
    const uitleg = base ? 'Volgens de cursus (L8): secundair > primair > tertiair amine > NH₃. Alkylgroepen duwen elektronen (+I) naar N.' : 'Volgorde uit de cursus: carbonzuur > fenol > water > alcohol. Bij carbonzuren maakt een langere alkylgroep (+I) het zuur zwakker.';
    return { type: 'zuur', vraag: 'Welke stof is de ' + (sterk ? 'sterkste' : 'zwakste') + ' ' + wat + '?', opties: s.map(x => ({ html: esc(x.n) + (x.triv ? ' <span class="mute" style="font-size:max(13px,.85em)">(' + esc(x.triv) + ')</span>' : ''), smi: x.s, label: x.n, info: (base ? 'Kb ' : 'Kz ') + x.t })), juist: s.indexOf(best), uitleg };
  },
  stelling() { const s = pick(STEL); return { type: 'stelling', vraag: s.t, juist: s.juist ? 0 : 1, opties: ['Juist', 'Fout'], uitleg: s.u }; }
};

function stat() { A.S.fys = A.S.fys || { n: 0, ok: 0, types: {} }; return A.S.fys; }
function score(ok) { const s = stat(); s.n++; if (ok) s.ok++; A.save(); if (A.onAnswer) A.onAnswer({ ok }); const e = $('#fysScore'); if (e) e.textContent = s.ok + ' / ' + s.n + ' juist'; }

/* ---------- scherm ---------- */
const TABS = [['leren', 'Leren'], ['oefenen', 'Oefenen']];
V.eigenschappen = function (main, arg) {
  const tab = arg === 'oefenen' ? 'oefenen' : 'leren';
  main.innerHTML = '<h1>Fysische eigenschappen</h1><p>Kookpunten, intermoleculaire krachten, oplosbaarheid en zuursterkte, zoals in de cursus (Organische chemie op 1 blad, deel E, en de slides L1–L9). Alle getallen komen uit de cursus.</p>' +
    '<div class="tabs" role="tablist">' + TABS.map(([k, l]) => '<button role="tab" aria-selected="' + (k === tab) + '" data-t="' + k + '">' + l + '</button>').join('') + '</div><div id="fysBody"></div>';
  $$('[role=tab]', main).forEach(b => { b.onclick = () => { location.hash = '#eigenschappen/' + b.dataset.t; }; });
  if (tab === 'leren') leren($('#fysBody')); else oefenen($('#fysBody'));
};

function leren(root) {
  const E1 = [
    ['London (dispersie, Van der Waals)', 'alle moleculen, ook apolaire (alkanen, aromaten)', 'zwak; groter bij grotere M en groter contactoppervlak', 'langere keten → hoger kookpunt; vertakt → lager kookpunt'],
    ['Keesom (dipool-dipool)', 'polaire bindingen: C=O, C–X, C≡N, C–O–C', 'middel', 'aldehyden, ketonen, nitrillen koken hoger dan alkanen'],
    ['H-brug', 'H op O, N of F (donor) + vrij elektronenpaar op O of N (acceptor)', 'sterkst', 'alcoholen, zuren, amiden, aminen: hoog kookpunt en oplosbaar in water']
  ];
  const E2 = [
    ['Alkanen', 'London', 'nee', 'laagst; ↑ met keten; vertakt ↓', 'nee (wel in apolaire solventen)', 'C1–C4 g · C5–C17 l · ≥C18 s; ρ < 1 kg/dm³'],
    ['Alkenen / alkynen', 'London', 'nee', '≈ alkanen', 'nauwelijks', '(Z)-2-buteen kp 3,7 °C > (E) 0,9 °C'],
    ['Aromaten', 'London', 'nee', '≈ alkaan met zelfde M; benzeen 80 °C', 'nee; goede solventen', 'zoete geur; benzeen kankerverwekkend'],
    ['Ethers', 'London + zwakke dipool', 'enkel acceptor', '≈ alkaan met zelfde M', 'slecht; cyclische beter', 'oplosmiddel (diëthylether, THF); peroxiden explosief'],
    ['Thiolen', 'London + zwakke dipool', 'zwak', 'veel lager dan alcohol (methaanthiol 6 °C vs ethanol 78 °C)', 'minder dan alcohol', 'vluchtig, stinken; zuurder dan alcoholen'],
    ['Aldehyden / ketonen', 'London + Keesom (C=O)', 'acceptor', '> alkaan en ether, < alcohol', 'ja via O; niet meer vanaf ±C8', 'methanal gas (−21 °C); aceton = oplosmiddel'],
    ['Alcoholen', 'London + Keesom + H-brug', 'donor + acceptor', '≫ alkaan; prim > sec > tert', 'C1–C3 mengbaar; 1 OH houdt ±4 C in oplossing', 'C1–C11 l · ≥C12 s; polyolen stroperig'],
    ['Carbonzuren', '2 H-bruggen → dimeren', 'donor + acceptor', '> alcohol met zelfde M', 'C1–C3 mengbaar', 'onverzadigde vetzuren vloeibaar (oliezuur)'],
    ['Zuurhalogeniden', 'Keesom', 'geen donor', '< zuur', 'reageren met water', 'roken aan de lucht'],
    ['Esters', 'London + Keesom', 'enkel acceptor', '< zuur (geen H-brug onderling)', 'niet mengbaar', 'neutraal, fruitgeur'],
    ['Amiden', 'sterke H-bruggen', 'donor + acceptor', 'zeer hoog (hoge smp)', 'laagste termen ja', 'alle vast behalve methaanamide'],
    ['Nitrillen', 'sterke dipool (C≡N)', 'acceptor', '≈ of > alcohol (ethaannitril 82 °C vs ethanol 78 °C)', 'kleine goed', ''],
    ['Aminen', 'H-brug (zwakker dan O–H)', 'prim/sec: donor + acceptor; tert: acceptor', '> alkaan, < alcohol (ethylamine 17 °C vs ethanol 78 °C)', '< C6 goed', 'vis- of ammoniakgeur; basisch']
  ];
  const E3 = ['butaan', 'methoxyethaan', 'propanal', 'propanon', 'propanol1', 'ethaanzuur'];
  const mx = 150, mn = -10;
  const bars = E3.map(id => { const d = STOF[id], w = Math.round((d.kp - mn) / (mx - mn) * 100); return '<tr><td>' + stofLabel(id) + '</td><td class="mute" style="font-size:14px">' + esc(KR[d.kr]) + '</td><td style="width:40%"><div class="bar" role="img" aria-label="' + kpT(d.kp) + '"><i style="width:' + w + '%"></i></div></td><td style="white-space:nowrap;font-weight:700">' + kpT(d.kp) + '</td></tr>'; }).join('');
  const E4 = [
    ['Langere keten → hoger kookpunt', 'alkanen: gas → vloeistof → vast bij C5 en C18'],
    ['Vertakt → lager kookpunt', '1-butanol 118 °C > 2-methyl-1-propanol (isobutanol) 108 °C > 2-butanol 100 °C > 2-methyl-2-propanol (tert-butanol) 83 °C'],
    ['Primair > secundair > tertiair alcohol', '1-propanol 97 °C, 2-propanol 82 °C'],
    ['Zuur > alcohol bij zelfde M', 'methaanzuur 101 vs ethanol 78 · ethaanzuur 118 vs 1-propanol 97 · propaanzuur 141 vs 1-butanol 118 °C'],
    ['Verschil alcohol/alkaan krimpt bij langere keten', 'de apolaire staart gaat domineren'],
    ['"Gelijk lost gelijk op"', 'polair ↔ water; apolair ↔ hexaan, ether'],
    ['Meer OH-groepen → hoger kookpunt, stroperiger', 'glycerol']
  ];
  const tbl = (kop, rijen) => '<div class="scroll" tabindex="0" role="region" aria-label="Tabel: ' + kop.join(', ') + '"><table><thead><tr>' + kop.map(k => '<th scope="col">' + k + '</th>').join('') + '</tr></thead><tbody>' + rijen.map(r => '<tr>' + r.map((c, i) => i ? '<td>' + esc(c) + '</td>' : '<th scope="row" style="color:inherit">' + esc(c) + '</th>').join('') + '</tr>').join('') + '</tbody></table></div>';
  root.innerHTML =
    '<section class="card" style="margin-bottom:16px"><h2 style="margin-top:0">1. De drie intermoleculaire krachten</h2><p>Hier draait alles om. Hoe sterker de krachten tussen de moleculen, hoe meer energie nodig is om ze uit elkaar te halen, en hoe hoger het kookpunt. Sterkte: <b>London &lt; dipool-dipool &lt; H-brug &lt; dubbele H-brug (dimeer)</b>.</p>' + tbl(['Kracht', 'Bij wie?', 'Sterkte', 'Gevolg'], E1) + '</section>' +
    '<section class="card" style="margin-bottom:16px"><h2 style="margin-top:0">2. Kookpunt bij bijna gelijke massa (58–60 g/mol)</h2><p>Zelfde massa, dus alleen de krachten maken het verschil. Data uit L5 en L6.</p><div class="scroll" tabindex="0" role="region" aria-label="Kookpunten bij gelijke massa"><table><tbody>' + bars + '</tbody></table></div></section>' +
    '<section class="card" style="margin-bottom:16px"><h2 style="margin-top:0">3. Vergelijking per stofklasse</h2>' + tbl(['Klasse', 'Krachten', 'H-brug', 'Kookpunt', 'Oplosbaar in water', 'Extra'], E2) + '</section>' +
    '<section class="card" style="margin-bottom:16px"><h2 style="margin-top:0">4. Trends om te onthouden</h2>' + tbl(['Regel', 'Voorbeeld uit de cursus'], E4) + '</section>' +
    '<section class="card" style="margin-bottom:16px"><h2 style="margin-top:0">5. Zuur- en basesterkte</h2>' + tbl(['Stof', 'Kz of Kb'], ZUUR.map(z => [z.n + (z.triv ? ' (' + z.triv + ')' : ''), 'Kz ' + z.t + (z.n === 'methaanzuur' ? ' (pKz 3,70)' : '')]).concat(BASE.map(b => [b.n, 'Kb ' + b.t]))) +
    '<p><b>Zuur:</b> carbonzuur > fenol > water > alcohol; thiol > alcohol. <b>Base:</b> secundair > primair > tertiair amine > NH₃.</p></section>' +
    '<div class="fb half"><div class="t"><span aria-hidden="true">⚠</span> Let op: de cursus geeft soms twee waarden</div><ul><li>1-propanol: 97 °C (L5) en 98 °C (L3). Op deze site staat 97 °C.</li><li>1-butanol: 118 °C (L3, L5) en 117 °C (L6). Op deze site staat 118 °C.</li><li>Isobutanol en tert-butanol zijn de namen uit de slides. De systematische namen zijn 2-methyl-1-propanol en 2-methyl-2-propanol (zie het spiekbriefje).</li></ul></div>' +
    '<p style="margin-top:16px"><button type="button" class="p" id="fysGo">Oefenen op fysische eigenschappen →</button></p>';
  $('#fysGo', root).onclick = () => { location.hash = '#eigenschappen/oefenen'; };
}

function oefenen(root) {
  const s = stat();
  const aan = A.S.fysTypes || TYPES.map(t => t[0]);
  root.innerHTML = '<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="pill" id="fysScore">' + s.ok + ' / ' + s.n + ' juist</span>' +
    '<details><summary>Soorten vragen</summary><div class="row" style="margin-top:6px">' + TYPES.map(([k, l]) => '<label><input type="checkbox" data-ty="' + k + '"' + (aan.includes(k) ? ' checked' : '') + '> ' + l + '</label>').join('') + '</div></details></div><div id="fysQ"></div>';
  $$('input[data-ty]', root).forEach(c => { c.onchange = () => { const l = $$('input[data-ty]', root).filter(x => x.checked).map(x => x.dataset.ty); if (!l.length) { c.checked = true; A.toast('Minstens één soort vraag moet aan staan.'); return; } A.S.fysTypes = l; A.save(); volgende(); }; });
  volgende();
}
function volgende() {
  const box = $('#fysQ'); if (!box) return;
  const aan = A.S.fysTypes || TYPES.map(t => t[0]);
  let q = null;
  for (let t = 0; t < 20 && !q; t++) { try { q = MAKE[pick(aan)](); } catch (e) { console.error(e); q = null; } }
  if (!q) { box.innerHTML = '<p>Er kon geen vraag gemaakt worden.</p>'; return; }
  toon(box, q);
}
function knopMol(o, i) {
  return '<button type="button" data-c="' + i + '"><span class="k">' + (i + 1) + '</span>' + (o.smi ? '<span class="mb">' + draw(o.smi, o.label, 26) + '</span>' : '') + '<span style="flex:1.2">' + o.html + (o.info ? '<br><span class="mute info" style="font-size:14px" hidden>' + esc(o.info) + '</span>' : '') + '</span></button>';
}
function fb(ok, titel, body) {
  return '<div class="fb ' + (ok ? 'ok' : 'bad') + '" role="status"><div class="t"><span aria-hidden="true">' + (ok ? '✓' : '✗') + '</span> ' + titel + '</div>' + body + '<p style="margin-bottom:0"><button type="button" class="p" id="fysNx">Volgende vraag</button></p></div>';
}
function naFb(box) { const b = $('#fysNx', box); if (b) { b.onclick = volgende; b.focus(); } }

function toon(box, q) {
  const kop = '<h2 style="font-size:20px">' + esc(q.vraag) + '</h2>';
  if (q.type === 'kp' || q.type === 'zuur') {
    box.innerHTML = kop + '<div class="choice">' + q.opties.map(knopMol).join('') + '</div><div id="fysFb"></div>';
    $$('.choice button', box).forEach(b => { b.onclick = () => {
      const c = +b.dataset.c, ok = c === q.juist;
      $$('.choice button', box).forEach(x => { x.disabled = true; const i = +x.dataset.c; if (i === q.juist) x.classList.add('right'); else if (i === c) x.classList.add('wrong'); });
      $$('.info', box).forEach(x => { x.hidden = false; });
      let body = '';
      if (q.type === 'kp') body = '<ul>' + q.stoffen.slice().sort((a, b) => STOF[b].kp - STOF[a].kp).map(id => '<li><b>' + esc(stofNaam(id)) + '</b>: ' + kpT(STOF[id].kp) + ' (' + esc(KR[STOF[id].kr]) + ')</li>').join('') + '</ul>';
      body += '<p>' + esc(q.uitleg) + '</p>';
      $('#fysFb', box).innerHTML = fb(ok, ok ? 'Juist!' : 'Niet juist. Het juiste antwoord is ' + esc(q.opties[q.juist].label) + '.', body);
      score(ok); naFb(box);
    }; });
    return;
  }
  if (q.type === 'rang') {
    const gekozen = [];
    const opties = shuffle(q.stoffen);
    box.innerHTML = kop + '<div class="choice">' + opties.map((id, i) => knopMol({ html: stofLabel(id), smi: STOF[id].s, label: stofNaam(id) }, i).replace('<span class="k">' + (i + 1) + '</span>', '<span class="k" data-nr>·</span>')).join('') + '</div>' +
      '<p class="row" style="margin-top:10px"><button type="button" id="fysWis">Opnieuw kiezen</button><button type="button" class="p" id="fysChk" disabled>Controleer</button></p><div id="fysFb"></div>';
    const knoppen = $$('.choice button', box);
    const teken = () => { knoppen.forEach(b => { const id = opties[+b.dataset.c], p = gekozen.indexOf(id); $('[data-nr]', b).textContent = p >= 0 ? (p + 1) + '.' : '·'; b.setAttribute('aria-pressed', String(p >= 0)); }); $('#fysChk', box).disabled = gekozen.length !== opties.length; };
    knoppen.forEach(b => { b.onclick = () => { const id = opties[+b.dataset.c]; if (!gekozen.includes(id)) gekozen.push(id); teken(); if (gekozen.length === opties.length) $('#fysChk', box).focus(); }; });
    $('#fysWis', box).onclick = () => { gekozen.length = 0; teken(); };
    teken();
    $('#fysChk', box).onclick = () => {
      const ok = gekozen.every((id, i) => id === q.orde[i]);
      knoppen.forEach(b => { b.disabled = true; const id = opties[+b.dataset.c]; b.classList.add(gekozen.indexOf(id) === q.orde.indexOf(id) ? 'right' : 'wrong'); });
      $('#fysWis', box).disabled = true; $('#fysChk', box).disabled = true;
      const body = '<p>Juiste volgorde (laag → hoog):</p><ol>' + q.orde.map(id => '<li><b>' + esc(stofNaam(id)) + '</b>: ' + kpT(STOF[id].kp) + ' (' + esc(KR[STOF[id].kr]) + ')</li>').join('') + '</ol><p>' + esc(q.uitleg) + '</p>';
      $('#fysFb', box).innerHTML = fb(ok, ok ? 'Juist!' : 'Niet helemaal juist.', body);
      score(ok); naFb(box);
    };
    return;
  }
  if (q.type === 'krachten') {
    const m = q.m, nm = A.prefName(m);
    box.innerHTML = kop + '<div class="q"><div class="molbox" style="min-height:180px">' + A.molSvg(m, { aria: 'Structuur van ' + nm }) + '</div><div><p class="big" style="font-size:24px">' + esc(nm) + '</p>' +
      [['L', 'London-krachten'], ['D', 'dipool-dipool (Keesom)'], ['H', 'H-bruggen tussen de moleculen onderling']].map(([k, l]) => '<p style="margin:6px 0"><label style="font-size:18px"><input type="checkbox" data-k="' + k + '" style="width:20px;height:20px"> ' + l + '</label></p>').join('') +
      '<p><button type="button" class="p" id="fysChk">Controleer</button></p></div></div><div id="fysFb"></div>';
    $('#fysChk', box).onclick = () => {
      const k = q.k; let ok = true;
      $$('input[data-k]', box).forEach(c => { c.disabled = true; if (c.checked !== k[c.dataset.k]) ok = false; c.parentNode.style.color = k[c.dataset.k] ? 'var(--ok)' : 'var(--mute)'; c.parentNode.style.fontWeight = k[c.dataset.k] ? '700' : '400'; });
      $('#fysChk', box).disabled = true;
      const li = ['<li><b>London</b>: altijd, bij elk molecule.</li>',
        k.D ? '<li><b>Dipool-dipool</b>: ja, door de polaire ' + esc(k.polair) + '-binding.</li>' : '<li><b>Dipool-dipool</b>: nee, er is geen polaire binding (enkel C en H).</li>',
        k.H ? '<li><b>H-brug</b>: ja, er is een H op ' + (k.donor === 'O–H' ? 'O' : 'N') + ' (' + esc(k.donor) + '), dus de moleculen vormen onderling H-bruggen.</li>' : '<li><b>H-brug</b>: nee, er is geen H op O of N. ' + (k.D && /O|N/.test(k.polair) ? 'Het molecule kan wel een H-brug <i>aannemen</i> van water (acceptor), maar niet onderling.' : '') + '</li>'];
      $('#fysFb', box).innerHTML = fb(ok, ok ? 'Juist!' : 'Niet juist.', '<ul>' + li.join('') + '</ul>');
      score(ok); naFb(box);
    };
    return;
  }
  if (q.type === 'toestand' || q.type === 'stelling') {
    const mol = q.type === 'toestand' ? '<div class="molbox" style="min-height:120px;margin-bottom:10px">' + draw(q.smi, q.label, 30) + '</div><p class="big" style="font-size:24px">' + esc(q.label) + '</p>' : '';
    box.innerHTML = (q.type === 'stelling' ? '<p class="mute" style="margin-bottom:4px">Juist of fout?</p>' : '') + kop + mol + '<div class="choice">' + q.opties.map((o, i) => '<button type="button" data-c="' + i + '"><span class="k">' + (i + 1) + '</span>' + esc(o) + '</button>').join('') + '</div><div id="fysFb"></div>';
    $$('.choice button', box).forEach(b => { b.onclick = () => {
      const c = +b.dataset.c, ok = c === q.juist;
      $$('.choice button', box).forEach(x => { x.disabled = true; const i = +x.dataset.c; if (i === q.juist) x.classList.add('right'); else if (i === c) x.classList.add('wrong'); });
      $('#fysFb', box).innerHTML = fb(ok, ok ? 'Juist!' : 'Niet juist. Het antwoord is: ' + esc(q.opties[q.juist].toLowerCase()) + '.', '<p>' + esc(q.uitleg) + '</p>');
      score(ok); naFb(box);
    }; });
  }
}
A.fys = { STOF, GROEP, STEL, ZUUR, BASE, krachten, MAKE, naam };
})(window);

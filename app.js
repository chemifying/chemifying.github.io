/* app.js – kern van de oefenwebsite: opslag, mix, vraagkeuze, score, hulpfuncties.
   De schermen staan in views.js. Alles blijft in deze browser (localStorage). */
(function (G) {
'use strict';
const Chem = G.Chem, RULES = G.RULES;
const A = G.App = {};
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = Chem.esc;
A.$ = $; A.$$ = $$; A.esc = esc;

/* ---------------- stofklassen (rijen van de mix-tabel, §5.1) ---------------- */
// [id, naam, les, familie, formule, voorbeeld uit de cursus, standaard aan?, rol mogelijk?]
const ROWS = [
  ['alkaan', 'Alkanen (onvertakt)', 'L1', 'kw', 'CₙH₂ₙ₊₂', 'hexaan', 1, 0],
  ['vertakt', 'Vertakte alkanen / alkylgroepen als zijketen', 'L1', 'kw', 'iso-, sec-, tert-, neo-', '2,2,4-trimethylpentaan', 1, 0],
  ['cyclo', 'Cycloalkanen', 'L1', 'kw', 'ring CₙH₂ₙ', 'methylcyclohexaan', 1, 1],
  ['alkeen', 'Alkenen (één C=C)', 'L2', 'kw', 'C=C', '2-buteen', 1, 1],
  ['dieen', 'Alkadiënen / meerdere C=C', 'L2', 'kw', 'C=C–C=C', '1,3-butadieen', 1, 1],
  ['alkyn', 'Alkynen', 'L2', 'kw', 'C≡C', 'propyn', 1, 1],
  ['eenyn', 'Alkenen + alkynen samen', 'L2', 'kw', 'C=C en C≡C', '1-penteen-4-yn', 1, 1],
  ['halogeen', 'Halogeenalkanen (F, Cl, Br, I)', 'L1', 'hal', '–X', '2-broombutaan', 1, 1],
  ['alcohol', 'Alcoholen (één OH)', 'L3', 'o', '–OH', '2-butanol', 1, 1],
  ['polyol', 'Polyolen (meerdere OH)', 'L3', 'o', '2× –OH', 'ethaan-1,2-diol', 1, 1],
  ['fenol', 'Fenolen (OH op een benzeenring)', 'L3, L9', 'o', 'Ar–OH', '4-chloorfenol', 1, 1],
  ['ether', 'Ethers', 'L4', 'o', 'C–O–C', 'methoxyethaan', 1, 1],
  ['aldehyde', 'Aldehyden', 'L5', 'o', '–CHO', 'butanal', 1, 1],
  ['keton', 'Ketonen', 'L5', 'o', 'C–CO–C', 'propanon', 1, 1],
  ['carbonzuur', 'Carbonzuren', 'L6', 'o', '–COOH', 'propaanzuur', 1, 1],
  ['dicarbonzuur', 'Dicarbonzuren / -carbonzuur (ring, 3+)', 'L6', 'o', '2× –COOH', 'hexaandizuur', 1, 1],
  ['ester', 'Esters', 'L7', 'o', '–COO–C', 'methylethanoaat', 1, 0],
  ['zuurhalogenide', 'Zuurhalogeniden', 'L7', 'o', '–COCl / –COBr', 'ethanoylchloride', 1, 0],
  ['anhydride', 'Zuuranhydriden', 'L7', 'o', '–CO–O–CO–', 'ethaanzuuranhydride', 1, 0],
  ['zout', 'Zouten (alcoholaten, carboxylaten, thiolaten)', 'L3, L6', 'o', '–O⁻ Na⁺', 'natriumethanoaat', 0, 0],
  ['thiol', 'Thiolen', 'L4', 's', '–SH', 'ethaanthiol', 1, 1],
  ['sulfide', 'Sulfiden (thioethers)', 'L4', 's', 'C–S–C', 'dimethylsulfide', 1, 0],
  ['amine1', 'Aminen (primair)', 'L8', 'n', '–NH₂', 'propylamine', 1, 1],
  ['amine23', 'Aminen (secundair/tertiair, met N-)', 'L8', 'n', '–NH– / N<', 'N-methylethylamine', 1, 0],
  ['amide', 'Amiden (ook N-gesubstitueerd)', 'L7', 'n', '–CONH₂', 'propaanamide', 1, 1],
  ['nitril', 'Nitrillen', 'L8', 'n', '–C≡N', 'butaannitril', 1, 1],
  ['nitro', 'Nitroverbindingen', 'L8', 'n', '–NO₂', '2-nitropropaan', 1, 0],
  ['quat', 'Quaternaire ammoniumzouten', 'L8', 'n', 'N⁺R₄', '', 0, 0],
  ['benzeen1', 'Benzeen met één substituent', 'L9', 'ar', 'C₆H₅–R', 'ethylbenzeen', 1, 0],
  ['benzeen2', 'Benzeen met twee substituenten (o/m/p)', 'L9', 'ar', 'C₆H₄R₂', '1,3-dichloorbenzeen', 1, 0],
  ['benzeen3', 'Benzeen met drie of meer substituenten', 'L9', 'ar', 'C₆H₃R₃', '2,4,6-trinitrotolueen', 1, 0],
  ['triv_arom', 'Triviale aromaatnamen als stam', 'L9', 'ar', 'tolueen, fenol, aniline…', '4-methylaniline', 1, 0],
  ['fenyl', 'Fenyl- en benzylgroep als substituent', 'L9', 'ar', 'C₆H₅– / C₆H₅CH₂–', 'fenylmethanol', 1, 0],
  ['heteroarom', 'Meerkernige aromaten en heterocyclische ringen', 'L9', 'ar', 'naftaleen, pyridine…', 'naftaleen', 0, 0],
  ['stereo', 'Z/E- en cis/trans-isomerie in de vraag', 'L2', 'x', 'Z / E', '(E)-2-buteen', 1, 0],
  ['triviaal', 'Triviale namen vragen (aceton, azijnzuur…)', 'OC1B C', 'x', 'aceton', 'propanon = aceton', 1, 0],
  ['radico', 'Radicofunctionele namen (…ylether, …ylketon)', 'L4–L8', 'x', 'R–O–R′ ether', 'diethylether', 1, 0],
  ['polyfunctioneel', 'Polyfunctionele moleculen (andere groepen als voorvoegsel)', 'L5–L7', 'x', 'hydroxy-, oxo-, amino-…', '3-oxobutanal', 1, 0],
  ['nietkennen', 'Onderdelen die de cursus als "niet kennen" aanduidt', '–', 'x', '', '', 0, 0]
];
const FAMS = { kw: 'Koolwaterstoffen', hal: 'Halogeenverbindingen', o: 'Zuurstofverbindingen', s: 'Zwavelverbindingen', n: 'Stikstofverbindingen', ar: 'Aromaten', x: 'Extra opties' };
A.ROWS = ROWS.map(r => ({ id: r[0], naam: r[1], les: r[2], fam: r[3], formule: r[4], vb: r[5], def: !!r[6], rol: !!r[7] }));
A.ROW = {}; A.ROWS.forEach(r => { A.ROW[r.id] = r; });
A.FAMS = FAMS;
const AROM_ROWS = ['benzeen1', 'benzeen2', 'benzeen3'];
A.DEPS = {
  fenol: { need: AROM_ROWS, msg: 'Zet eerst een aromatenrij aan (benzeen met 1, 2 of 3 substituenten).' },
  triv_arom: { need: AROM_ROWS, msg: 'Zet eerst een aromatenrij aan (benzeen met 1, 2 of 3 substituenten).' },
  fenyl: { need: AROM_ROWS, msg: 'Zet eerst een aromatenrij aan (benzeen met 1, 2 of 3 substituenten).' },
  stereo: { need: ['alkeen', 'dieen', 'eenyn'], msg: 'Z/E heeft enkel zin als alkenen (of een andere klasse met C=C) aan staan.' },
  radico: { need: ['ether', 'keton', 'amine1', 'amine23', 'nitril', 'thiol', 'sulfide'], msg: 'Radicofunctionele namen bestaan enkel voor ethers, ketonen, aminen, nitrillen en thiolen.' }
};
A.SUGGEST = { polyol: 'alcohol', dicarbonzuur: 'carbonzuur', dieen: 'alkeen', amine23: 'amine1', eenyn: 'alkyn' };
A.EMPTYROW = {
  quat: 'De cursus geeft geen namen voor quaternaire ammoniumzouten: er zitten er geen in de databank.',
  nietkennen: 'Wat de cursus als "niet kennen" aanduidt (bv. radicofunctionele namen van alcoholen zoals ethylalcohol) zit bewust niet in de databank.'
};
A.PRESETS = [
  ['Les 1–2 (koolwaterstoffen)', ['alkaan', 'vertakt', 'cyclo', 'alkeen', 'dieen', 'alkyn', 'eenyn', 'halogeen', 'stereo', 'triviaal']],
  ['Les 3–4 (alcoholen, thiolen, ethers)', ['alkaan', 'vertakt', 'cyclo', 'alkeen', 'halogeen', 'alcohol', 'polyol', 'ether', 'thiol', 'sulfide', 'triviaal', 'radico', 'polyfunctioneel']],
  ['Les 5–7 (carbonylverbindingen en derivaten)', ['alkaan', 'vertakt', 'cyclo', 'alkeen', 'halogeen', 'alcohol', 'aldehyde', 'keton', 'carbonzuur', 'dicarbonzuur', 'ester', 'zuurhalogenide', 'anhydride', 'amide', 'triviaal', 'radico', 'polyfunctioneel']],
  ['Les 8–9 (stikstof en aromaten)', ['alkaan', 'vertakt', 'cyclo', 'halogeen', 'amine1', 'amine23', 'nitril', 'nitro', 'amide', 'benzeen1', 'benzeen2', 'benzeen3', 'triv_arom', 'fenyl', 'fenol', 'triviaal', 'radico', 'polyfunctioneel']],
  ['Alles voor het examen', A.ROWS.filter(r => !['quat', 'heteroarom', 'nietkennen'].includes(r.id)).map(r => r.id)]
];
// klassen die als hoofdgroep een eigen naamdeel hebben (voor de labels)
A.KLASLABEL = {};
A.ROWS.forEach(r => { A.KLASLABEL[r.id] = r.naam.replace(/ \(.*$/, ''); });
Object.assign(A.KLASLABEL, { alkaan: 'Alkanen', halogeen: 'Halogeenalkanen', amine1: 'Aminen (primair)', amine23: 'Aminen (sec./tert.)', benzeen1: 'Benzeen (1 groep)', benzeen2: 'Benzeen (2 groepen)', benzeen3: 'Benzeen (3+ groepen)', dicarbonzuur: 'Dicarbonzuren', heteroarom: 'Meerkernig en heterocyclisch', vertakt: 'Vertakte alkanen' });
// welk deel van het spiekbriefje hoort bij een hoofdgroep
A.KLAS2RULE = { alkaan: 'alkaan', vertakt: 'alkaan', cyclo: 'cyclo', alkeen: 'alkeen', dieen: 'alkeen', alkyn: 'alkyn', eenyn: 'alkyn', halogeen: 'halogeen', alcohol: 'alcohol', polyol: 'alcohol', fenol: 'fenol', ether: 'ether', sulfide: 'ether', aldehyde: 'aldehyde', keton: 'keton', carbonzuur: 'carbonzuur', dicarbonzuur: 'carbonzuur', zout: 'carbonzuur', ester: 'ester', zuurhalogenide: 'zuurhalogenide', anhydride: 'anhydride', thiol: 'thiol', amine1: 'amine', amine23: 'amine', amide: 'amide', nitril: 'nitril', nitro: 'nitro', benzeen1: 'aromaat', benzeen2: 'aromaat', benzeen3: 'aromaat', triv_arom: 'aromaat', heteroarom: 'aromaat' };
A.HGLABEL = {
  alkaan: 'alkaan (geen functionele groep) → uitgang -aan', cyclo: 'cycloalkaan → cyclo…aan', alkeen: 'alkeen (C=C) → uitgang -een', dieen: 'meerdere C=C → -dieen', alkyn: 'alkyn (C≡C) → uitgang -yn', eenyn: 'C=C en C≡C → -een-yn',
  halogeen: 'halogeen → enkel voorvoegsel (fluor-, chloor-, broom-, jood-)', alcohol: 'alcohol (–OH) → achtervoegsel -ol', polyol: 'meerdere –OH → -diol / -triol', fenol: 'fenol (–OH op de ring) → stam fenol',
  ether: 'ether (C–O–C) → alkoxy-…aan of …ylether', sulfide: 'sulfide (C–S–C) → …ylsulfide', aldehyde: 'aldehyde (–CHO) → achtervoegsel -al', keton: 'keton (C=O in de keten) → achtervoegsel -on',
  carbonzuur: 'carbonzuur (–COOH) → …zuur', dicarbonzuur: 'twee –COOH (of op een ring) → -dizuur / -carbonzuur', ester: 'ester (–COO–C) → alkyl…oaat', zuurhalogenide: 'zuurhalogenide (–COX) → …oylchloride / -bromide',
  anhydride: 'zuuranhydride (–CO–O–CO–) → …zuuranhydride', zout: 'zout → natrium/kalium…oaat / -olaat / -thiolaat', thiol: 'thiol (–SH) → achtervoegsel -thiol', amine1: 'amine (–NH₂) → …ylamine / -amine',
  amine23: 'secundair/tertiair amine → N-alkyl…ylamine', amide: 'amide (–CONH₂) → achtervoegsel -amide', nitril: 'nitril (–C≡N) → achtervoegsel -nitril', nitro: 'nitro → enkel voorvoegsel nitro-',
  benzeen1: 'benzeenring → …benzeen (of triviale stam)', heteroarom: 'aromatische ring met een eigen (triviale) naam'
};

/* ---------------- opslag ---------------- */
const KEY = 'nomenclatuur.v1';
A.memOnly = false;
function defaults() {
  const on = {}; A.ROWS.forEach(r => { on[r.id] = r.def; });
  const rol = {}; A.ROWS.forEach(r => { rol[r.id] = 'beide'; });
  return {
    v: 1,
    settings: { strengheid: 'normaal', notatie: 'cursus', label: true, weergave: 'skelet', hintKost: true, geluid: false, thema: 'systeem', groot: false, leitner: true, spiekHint: true, adaptief: false, gemengd: [45, 40, 15], foutType: false, zonderStructuur: false, raster: true, rechttrekken: true, mcVariant: 'beide' },
    mix: { on, rol, niveau: 2, mengen: true, combi: 'toegelaten', aantal: 20 },
    presets: [], history: [], leitner: {}, adapt: {}, totals: { langste: 0, tijd: 0 }, gemeld: [], verzameling: [], toets: null, toetsen: [], game: null
  };
}
A.defaults = defaults;
function merge(base, x) {
  if (!x || typeof x !== 'object') return base;
  for (const k in base) {
    if (!(k in x)) continue;
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && x[k] && typeof x[k] === 'object' && !Array.isArray(x[k])) base[k] = Object.keys(base[k]).length ? merge(base[k], x[k]) : x[k];
    else if (Array.isArray(base[k]) === Array.isArray(x[k]) || base[k] === null) base[k] = x[k];
  }
  return base;
}
A.load = function () {
  let st = defaults();
  try {
    const raw = G.localStorage.getItem(KEY);
    if (raw) st = merge(st, JSON.parse(raw));
    G.localStorage.setItem(KEY + '.test', '1'); G.localStorage.removeItem(KEY + '.test');
  } catch (e) { A.memOnly = true; }
  // nieuwe rijen die nog niet bestonden in een oude opslag
  A.ROWS.forEach(r => { if (!(r.id in st.mix.on)) st.mix.on[r.id] = r.def; if (!(r.id in st.mix.rol)) st.mix.rol[r.id] = 'beide'; });
  A.S = st;
  return st;
};
/* andere opslag overnemen (bv. uit een account) */
A.adopt = function (x) {
  const st = merge(defaults(), x || {});
  A.ROWS.forEach(r => { if (!(r.id in st.mix.on)) st.mix.on[r.id] = r.def; if (!(r.id in st.mix.rol)) st.mix.rol[r.id] = 'beide'; });
  A.S = st; A.sess = null; A.save(true);
  return st;
};
let saveTimer = null;
A.save = function (now) {
  if (A.memOnly) return;
  const go = () => {
    try { G.localStorage.setItem(KEY, JSON.stringify(A.S)); }
    catch (e) { A.memOnly = true; A.banner('Je voortgang kan niet bewaard worden (de opslag van je browser is vol of uitgeschakeld). De app werkt verder, maar vergeet alles als je de pagina sluit.'); }
  };
  clearTimeout(saveTimer);
  if (now) go(); else saveTimer = setTimeout(go, 150);
};

/* ---------------- kleine UI-hulpjes ---------------- */
A.banner = function (txt) { const b = $('#banner'); b.innerHTML = txt ? '<div class="banner" role="status">' + esc(txt) + '</div>' : ''; };
let toastTimer = null;
A.toast = function (txt, action, ms) {
  const t = $('#toast');
  clearTimeout(toastTimer);
  t.innerHTML = '<div class="toast" role="status"><span>' + esc(txt) + '</span>' + (action ? '<button type="button">' + esc(action.label) + '</button>' : '') + '</div>';
  if (action) $('button', t).onclick = () => { t.innerHTML = ''; action.fn(); };
  toastTimer = setTimeout(() => { t.innerHTML = ''; }, ms || 3000);
};
/* in-pagina dialoog (alert/confirm/prompt zijn niet beschikbaar) */
A.dialog = function (o) {
  const m = $('#modal');
  const prev = document.activeElement;
  m.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-label="' + esc(o.titel || 'Melding') + '"><div>' +
    (o.titel ? '<h2 style="margin-top:0">' + esc(o.titel) + '</h2>' : '') + '<div class="dlgbody">' + (o.html || '<p>' + esc(o.tekst || '') + '</p>') + '</div>' +
    (o.input !== undefined ? '<p><input type="text" class="dlgin" style="width:100%" aria-label="' + esc(o.inputLabel || 'Invoer') + '" value="' + esc(o.input) + '"></p>' : '') +
    '<div class="row" style="justify-content:flex-end;margin-top:14px">' + (o.knoppen || [{ label: 'Sluiten', p: true }]).map((k, i) => '<button type="button" data-i="' + i + '"' + (k.p ? ' class="p"' : '') + (k.danger ? ' style="border-color:var(--bad);color:var(--bad)"' : '') + '>' + esc(k.label) + '</button>').join('') + '</div></div></div>';
  const close = () => { m.innerHTML = ''; if (prev && prev.focus) try { prev.focus(); } catch (e) {} };
  A.closeModal = close;
  const ks = o.knoppen || [{ label: 'Sluiten', p: true }];
  $$('button[data-i]', m).forEach(b => { b.onclick = () => { const k = ks[+b.dataset.i]; const inp = $('.dlgin', m); const r = k.fn ? k.fn(inp ? inp.value : undefined) : undefined; if (r !== false) close(); }; });
  $('.modal', m).addEventListener('click', e => { if (e.target.classList.contains('modal')) close(); });
  if (o.onOpen) o.onOpen($('.dlgbody', m));
  const f = $('.dlgin', m) || $('button.p', m) || $('button', m); if (f) f.focus();
};
A.confirm = function (tekst, fn, label) { A.dialog({ titel: 'Ben je zeker?', tekst, knoppen: [{ label: 'Annuleren' }, { label: label || 'Ja', p: true, danger: true, fn }] }); };

/* geluid (kort piepje) */
let actx = null;
A.beep = function (ok) {
  if (!A.S.settings.geluid) return;
  try {
    actx = actx || new (G.AudioContext || G.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.connect(g); g.connect(actx.destination);
    o.frequency.value = ok === 'juist' ? 880 : ok === 'half' ? 600 : 220;
    g.gain.setValueAtTime(0.08, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.25);
    o.start(); o.stop(actx.currentTime + 0.26);
  } catch (e) {}
};

/* ---------------- moleculen ---------------- */
A.M = []; A.byId = {}; A.bad = []; A.index = {};
A.initMolecules = function (list) {
  const seen = {};
  list.forEach(m => {
    const prob = A.checkRecord(m);
    if (prob.length) { A.bad.push({ id: m.id, naam: m.namen && m.namen.voorkeur, prob }); return; }
    if (seen[m.smiles]) { A.bad.push({ id: m.id, naam: m.namen.voorkeur, prob: ['dubbel met ' + seen[m.smiles]] }); return; }
    seen[m.smiles] = m.id;
    m.g = Chem.fromRecord(m);
    m.namen.aanvaard = m.namen.aanvaard || []; m.namen.triviaal = m.namen.triviaal || []; m.namen.radicofunctioneel = m.namen.radicofunctioneel || [];
    m.fouteNamen = m.fouteNamen || [];
    A.M.push(m); A.byId[m.id] = m;
  });
  A.index = Chem.buildIndex(A.M);
  // foute namen die toevallig de naam van een andere molecule zijn: niet gebruiken als "foute naam"-vraag
  A.M.forEach(m => { m.fouteNamen = m.fouteNamen.filter(f => { const h = A.index[Chem.deacc(Chem.basicNorm(f.naam))]; return !h || h === m.id ? true : (f.andere = h, true); }); });
  if (A.bad.length && G.console) console.warn('Zelftest: ' + A.bad.length + ' moleculen overgeslagen', A.bad);
};
A.checkRecord = function (m) {
  const p = [];
  try {
    if (!m.id || !m.namen || !m.namen.voorkeur) p.push('naam of id ontbreekt');
    if (!m.atomen || !m.atomen.length) p.push('geen atomen');
    if (!m.niveau) p.push('geen niveau'); if (!m.bron) p.push('geen bron');
    if (!m.tags || !m.tags.length) p.push('geen tags');
    const n = (m.atomen || []).length;
    (m.bindingen || []).forEach(b => { if (b[0] >= n || b[1] >= n) p.push('binding naar onbestaand atoom'); });
    const num = m.nummering || {};
    (num.keten || []).forEach(i => { if (i >= n) p.push('nummering wijst naar onbestaand atoom'); });
    if (n && !p.length) {
      const g = Chem.fromRecord(m);
      if (Chem.valenceProblems(g).length) p.push('onmogelijke valentie');
      if (m.formule) {
        const f = Chem.formula(g).replace(/[₀-₉]/g, d => '0123456789'['₀₁₂₃₄₅₆₇₈₉'.indexOf(d)]);
        if (f.replace(/[+-]/g, '') !== m.formule.replace(/[+-]/g, '') && !/Na|K/.test(m.formule)) p.push('brutoformule klopt niet (' + f + ' ≠ ' + m.formule + ')');
      }
    }
    if (m.hoofdgroep && m.tags && !m.tags.includes(m.hoofdgroep) && m.hoofdgroep !== 'alkaan') p.push('hoofdgroep ' + m.hoofdgroep + ' staat niet in de tags');
  } catch (e) { p.push('fout bij controle: ' + e.message); }
  return p;
};

/* namen volgens de notatie-instelling */
A.isNewStyle = n => /[a-z]-\d+(,\d+)*-[a-zë]/.test(n.replace(/^\(?[EZ]\)?-|^(cis|trans)-/, ''));
A.prefName = function (m) {
  const N = m.namen;
  if (A.S.settings.notatie === 'nieuw') { const nw = N.aanvaard.find(A.isNewStyle); if (nw) return nw; }
  return N.voorkeur;
};
A.allNames = m => [m.namen.voorkeur].concat(m.namen.aanvaard, m.namen.triviaal, m.namen.radicofunctioneel);

/* ---------------- de mix (§5.3) ---------------- */
A.depOk = function (id, on) {
  on = on || A.S.mix.on;
  const d = A.DEPS[id]; if (!d) return true;
  return d.need.some(x => on[x]);
};
A.allowed = function (m, mix, opts) {
  mix = mix || A.S.mix; opts = opts || {};
  const on = mix.on;
  for (const t of m.tags) {
    if (opts.forceTag === t) continue;
    if (!on[t]) return false;
    if (!A.depOk(t, on) && !(opts.forceTag && A.DEPS[t] && A.DEPS[t].need.includes(opts.forceTag))) return false;
  }
  if (!opts.ignoreRol) {
    for (const t of m.tags) {
      const r = mix.rol[t];
      if (r === 'hoofd' && m.hoofdgroep !== t) return false;
      if (r === 'sub' && m.hoofdgroep === t) return false;
    }
  }
  if (!opts.ignoreCombi) {
    if (mix.combi === 'een' && m.fg > 1) return false;
    if (mix.combi === 'alleen' && m.fg < 2) return false;
  }
  if (!opts.ignoreNiveau && A.levelOffset(m, mix) > (mix.mengen ? 1 : 0)) return false;
  return true;
};
A.effLevel = function (m, mix) {
  mix = mix || A.S.mix;
  let n = mix.niveau;
  if (A.S.settings.adaptief) n += (A.S.adapt[m.hoofdgroep] || 0);
  return Math.max(1, Math.min(5, n));
};
A.levelOffset = (m, mix) => m.niveau - A.effLevel(m, mix);
A.pool = function (mix, opts) { return A.M.filter(m => A.allowed(m, mix, opts)); };
/* waarom levert de mix niets (of weinig) op? (§11) */
A.diagnoseMix = function (mix) {
  mix = mix || A.S.mix;
  const onIds = A.ROWS.filter(r => mix.on[r.id]).map(r => r.id);
  const clsOn = onIds.filter(id => A.ROW[id].fam !== 'x');
  if (!clsOn.length) return 'Je hebt geen enkele stofklasse aangevinkt. Kies er minstens één in Mijn mix, of kies een voorinstelling.';
  const n = (o) => A.pool(mix, o).length;
  if (mix.combi === 'alleen' && n({ ignoreCombi: true }) > 0) {
    const fgCls = clsOn.filter(id => !['alkaan', 'vertakt', 'cyclo'].includes(id));
    return 'Geen enkele molecule past: je hebt "Alleen combinaties" gekozen' + (fgCls.length < 2 ? ' maar slechts één klasse met een functionele groep aangevinkt' : '') + '. Zet een tweede klasse aan of kies "Combinaties toegelaten".';
  }
  if (mix.combi === 'een' && n({ ignoreCombi: true }) > 0) return 'Geen enkele molecule past met "Eén functionele groep per molecule". Kies "Combinaties toegelaten".';
  if (n({ ignoreNiveau: true }) > 0) {
    const lv = A.pool(mix, { ignoreNiveau: true }).map(m => m.niveau);
    return 'Op niveau ' + mix.niveau + ' is er geen molecule met deze klassen (de eenvoudigste is niveau ' + Math.min.apply(null, lv) + '). Zet de moeilijkheid hoger of vink "niveaus mengen" aan.';
  }
  if (n({ ignoreRol: true }) > 0) return 'De rol-keuze sluit alles uit: een klasse die je "alleen als substituent" gebruikt, heeft een andere klasse nodig als hoofdgroep. Zet een tweede klasse aan of kies "als hoofdgroep én als substituent".';
  const lacking = clsOn.filter(id => !A.depOk(id, mix.on));
  if (lacking.length) return A.ROW[lacking[0]].naam + ' heeft een aromatenrij nodig. ' + A.DEPS[lacking[0]].msg;
  // welke ene extra klasse zou helpen?
  let best = null, bn = 0;
  A.ROWS.forEach(r => { if (mix.on[r.id] || A.EMPTYROW[r.id]) return; const on = Object.assign({}, mix.on, { [r.id]: true }); const k = A.pool(Object.assign({}, mix, { on })).length; if (k > bn) { bn = k; best = r; } });
  if (clsOn.length && clsOn.every(id => A.EMPTYROW[id])) return 'Voor deze klasse(n) staan geen moleculen in de databank. ' + A.EMPTYROW[clsOn[0]];
  return 'Geen enkele molecule past: elke molecule met deze klassen bevat ook een groep die uit staat.' + (best ? ' Zet bv. "' + best.naam + '" aan (dan zijn er ' + bn + ' moleculen).' : '');
};
A.mixSummary = function () {
  const mix = A.S.mix;
  const on = A.ROWS.filter(r => r.fam !== 'x' && mix.on[r.id] && !A.EMPTYROW[r.id]);
  const off = A.ROWS.filter(r => r.fam !== 'x' && !mix.on[r.id] && !A.EMPTYROW[r.id] && r.id !== 'quat');
  let s;
  if (on.length <= 7) s = on.map(r => A.KLASLABEL[r.id].toLowerCase()).join(', ');
  else s = 'alle klassen' + (off.length ? ' behalve ' + off.map(r => A.KLASLABEL[r.id].toLowerCase()).join(', ') : '');
  return s;
};

/* ---------------- vraagkeuze (§10) ---------------- */
function rnd(n) { return Math.floor(Math.random() * n); }
A.rnd = rnd;
A.shuffle = function (a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function pickWeighted(items, w) {
  let tot = 0; const ws = items.map(x => { const v = Math.max(0, w(x)); tot += v; return v; });
  if (!tot) return items[rnd(items.length)];
  let r = Math.random() * tot;
  for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
A.pickWeighted = pickWeighted;
A.classPct = function () {
  const out = {};
  A.S.history.slice(-400).forEach(h => { const k = h.hg; if (!k) return; out[k] = out[k] || { n: 0, ok: 0 }; out[k].n++; out[k].ok += h.status === 'juist' ? 1 : h.status === 'half' ? 0.5 : 0; });
  return out;
};
/* kies een molecule uit de pool, rekening houdend met niveau (60/25/15), Leitner, zwakke klassen, laatste 5 en de vorige hoofdgroep */
A.pickMolecule = function (pool, sess, filter) {
  let cand = filter ? pool.filter(filter) : pool.slice();
  if (!cand.length) return null;
  const recent = sess ? sess.recent.slice(-5) : [];
  if (cand.length > 5) { const c2 = cand.filter(m => !recent.includes(m.id)); if (c2.length) cand = c2; }
  if (sess && sess.lastHg) { const hgs = new Set(cand.map(m => m.hoofdgroep)); if (hgs.size > 1) cand = cand.filter(m => m.hoofdgroep !== sess.lastHg); }
  const mix = A.S.mix;
  // niveau-emmers
  const P = mix.mengen ? { 0: 60, '-1': 25, 1: 15, low: 8 } : { 0: 80, '-1': 12, low: 8 };
  const bucket = m => { const o = sess && sess.ignoreNiveau ? 0 : A.levelOffset(m, mix); return o <= -2 ? 'low' : String(o); };
  const groups = {};
  cand.forEach(m => { const b = bucket(m); (groups[b] = groups[b] || []).push(m); });
  const keys = Object.keys(groups).filter(k => P[k]);
  const key = keys.length ? pickWeighted(keys, k => P[k]) : Object.keys(groups)[0];
  const inB = groups[key];
  const pct = A.classPct();
  const L = A.S.leitner;
  return pickWeighted(inB, m => {
    let w = 1;
    if (A.S.settings.leitner) { const b = L[m.id]; w *= b === undefined ? 2.5 : [0, 5, 3, 2, 1.3, 1][b] || 1; }
    const c = pct[m.hoofdgroep]; if (c && c.n >= 3) w *= 1 + (1 - c.ok / c.n);
    return w;
  });
};

/* ---------------- score (§10.1) ---------------- */
A.points = function (status, hints, streak) {
  let p = 0;
  if (status === 'juist') p = A.S.settings.hintKost ? Math.max(2, 10 - 2 * hints) : 10;
  else if (status === 'half') p = 5;
  if (status === 'juist' && streak >= 5) p += 2;
  return p;
};
A.sess = null;    // lopende oefensessie
A.updateHeader = function () {
  $('#sScore').textContent = A.sess ? A.sess.score : (A.lastScore || 0);
  $('#sStreak').textContent = A.sess ? A.sess.streak : 0;
  const sc = $('.score'); if (sc) sc.setAttribute('aria-label', 'Score ' + $('#sScore').textContent + ', reeks ' + $('#sStreak').textContent + ' juist na elkaar');
};
A.record = function (q, res) {
  const S = A.S, m = q.mol;
  const h = { t: Date.now(), id: m.id, mode: q.mode, status: res.status, pts: res.pts || 0, ft: res.fouttype || null, ans: res.ans || '', hints: q.hints || 0, hg: m.hoofdgroep, toets: !!q.toets, dur: q.t0 ? Date.now() - q.t0 : 0 };
  if (q.wrongName) h.fout = q.wrongName;
  S.history.push(h);
  if (S.history.length > 6000) S.history.splice(0, S.history.length - 6000);
  // Leitner
  const b = S.leitner[m.id] || 1;
  S.leitner[m.id] = res.status === 'juist' ? Math.min(5, b + 1) : res.status === 'half' ? b : 1;
  // adaptief niveau per klasse
  if (S.settings.adaptief && !q.toets) {
    const last = S.history.filter(x => x.hg === m.hoofdgroep && !x.toets).slice(-5);
    if (last.length === 5 && last.every(x => x.status === 'juist')) { S.adapt[m.hoofdgroep] = Math.min(2, (S.adapt[m.hoofdgroep] || 0) + 1); h.adapt = '+1'; }
    const l2 = last.slice(-2);
    if (l2.length === 2 && l2.every(x => x.status === 'fout')) { S.adapt[m.hoofdgroep] = Math.max(-2, (S.adapt[m.hoofdgroep] || 0) - 1); h.adapt = '-1'; }
  }
  if (q.t0) S.totals.tijd += Math.min(10 * 60 * 1000, Date.now() - q.t0);
  A.save();
  return h;
};

/* ---------------- tekeningen ---------------- */
A.molSvg = function (m, opts) {
  opts = opts || {};
  return Chem.svg(m.g || Chem.fromRecord(m), Object.assign({ scale: 42 }, opts)).replace('<svg', '<svg class="mol" role="img" aria-label="' + esc(opts.aria || 'Structuurformule') + '"');
};
A.molView = function (m, opts) {
  opts = opts || {};
  let w = A.S.settings.weergave;
  if (w === 'random') w = (m._w = m._w || (Math.random() < 0.5 ? 'skelet' : 'half'));
  if (w === 'half' && !opts.numbering) {
    try { const c = Chem.condensed(m.g, m.nummering); if (c) return '<div class="cond" role="img" aria-label="Halfstructuurformule">' + c + '</div>'; } catch (e) {}
  }
  return A.molSvg(m, opts);
};
A.mini = function (m) { return '<span class="mini">' + Chem.svg(m.g, { scale: 18, stroke: 1.6 }) + '</span>'; };

/* ---------------- naam met gaten (hint 4) ---------------- */
A.gapName = function (name) {
  const roots = ['dodec', 'hexadec', 'octadec', 'meth', 'eth', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec'];
  // stam: laatste stam die gevolgd wordt door aan/an/een/en/yn/a- (hoofdketen)
  let best = -1, len = 0;
  for (const r of roots) {
    const re = new RegExp(r + '(?=a?an|aan|e+n|yn|a-|anoaat|anoyl|anamide|aannitril|aanzuur|anal|anol|anon)', 'g');
    let mm; while ((mm = re.exec(name))) { if (mm.index > best || (mm.index === best && r.length > len)) { best = mm.index; len = r.length; } }
  }
  let s = name.split('');
  if (best >= 0) for (let i = best; i < best + len; i++) s[i] = '_';
  // plaatsnummers van de voorvoegsels (vóór de stam) verbergen
  const stop = best >= 0 ? best : name.length;
  for (let i = 0; i < stop; i++) if (/\d/.test(s[i])) s[i] = '_';
  return s.join('');
};

/* ---------------- eenvoudige SMILES (niet canoniek) ---------------- */
A.smiles = function (g0) {
  const g = Chem.prepare(g0), adj = Chem.adjacency(g), n = g.atoms.length;
  const seen = new Array(n).fill(false), out = [];
  const ringOpen = {}; let ringNo = 1;
  const bsym = o => o === 2 ? '=' : o === 3 ? '#' : '';
  const atomSym = i => {
    const a = g.atoms[i];
    const arom = adj[i].some(e => e.o === 1.5);
    const org = ['C', 'N', 'O', 'S', 'F', 'Cl', 'Br', 'I'].includes(a.el);
    if (a.charge || !org) return '[' + a.el + (a.charge ? (a.charge > 0 ? '+' : '-') + (Math.abs(a.charge) > 1 ? Math.abs(a.charge) : '') : '') + ']';
    return arom ? a.el.toLowerCase() : a.el;
  };
  // ringsluitingen zoeken met DFS
  const closures = {};
  const vis = new Array(n).fill(0), par = new Array(n).fill(-1);
  function dfs1(i) { vis[i] = 1; for (const e of adj[i]) { if (e.n === par[i]) continue; if (vis[e.n] === 1) { const k = ringNo++; (closures[e.n] = closures[e.n] || []).push({ k, o: e.o, other: i }); (closures[i] = closures[i] || []).push({ k, o: e.o, other: e.n, close: true }); } else if (!vis[e.n]) { par[e.n] = i; dfs1(e.n); } } vis[i] = 2; }
  function write(i) {
    seen[i] = true;
    let s = atomSym(i);
    (closures[i] || []).forEach(c => { s += (c.o === 2 ? '=' : c.o === 3 ? '#' : '') + (c.k > 9 ? '%' + c.k : c.k); });
    const kids = adj[i].filter(e => par[e.n] === i && !seen[e.n]);
    kids.forEach((e, j) => { const sub = bsym(e.o) + write(e.n); s += j < kids.length - 1 ? '(' + sub + ')' : sub; });
    return s;
  }
  const parts = [];
  for (let i = 0; i < n; i++) if (!vis[i]) { dfs1(i); parts.push(write(i)); }
  return parts.join('.');
};

/* ---------------- molecule zoeken op tekening ---------------- */
A.findDrawn = function (g) {
  const p = Chem.prepare(g);
  if (!p.atoms.length) return null;
  const f = Chem.formula(p);
  const hits = A.M.filter(m => { m._f = m._f || Chem.formula(Chem.prepare(m.g)); return m._f === f; });
  let loose = null;
  for (const m of hits) {
    const r = Chem.compareDrawing(g, m, !!m.stereo);
    if (r.ok) return { mol: m, exact: true };
    if (!loose && r.reden === 'stereo') loose = m;
  }
  return loose ? { mol: loose, exact: false } : null;
};

/* ---------------- hoofdgroep volgens prioriteit uit herkende groepen ---------------- */
A.PRIO = [['–COOH (carbonzuur)', 'carbonzuur'], ['–CO–O–CO– (anhydride, per C=O)', 'zuuranhydride'], ['–COO– (ester)', 'ester'], ['–COX (zuurhalogenide)', 'zuurhalogenide'], ['–CONH– (amide)', 'amide'], ['–C≡N (nitril)', 'nitril'], ['–CHO (aldehyde)', 'aldehyde'], ['C=O (keton)', 'keton'], ['–OH (alcohol)', 'alcohol'], ['–OH (fenol)', 'fenol'], ['–SH (thiol)', 'thiol'], ['–NH₂ (amine)', 'amine'], ['–NH– (amine)', 'amine'], ['N< (amine)', 'amine'], ['C=C', 'alkeen'], ['C≡C', 'alkyn'], ['–O– (ether)', 'ether (altijd voorvoegsel alkoxy-)'], ['–S– (sulfide)', 'sulfide']];
A.mainGroup = function (groups) { for (const [k, n] of A.PRIO) if (groups[k]) return n; return groups.halogeen || groups['–NO₂ (nitro)'] ? 'geen achtervoegsel: halogeen en nitro zijn altijd voorvoegsel' : 'alkaan (geen functionele groep)'; };

A.fmtTime = ms => { const m = Math.round(ms / 60000); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' u ' + (m % 60) + ' min'; };
A.pct = (a, b) => b ? Math.round(100 * a / b) : 0;
/*KOFFIE*/
/* koffieknop: voorlopig enkel een grappige boodschap, nog geen betaling */
A.koffie = function () {
  const grappen = {
    1: ['Eén euro!', 'Daarmee koop je net geen koffie, maar wel een gevoel van verbondenheid. Net als een σ-binding: klein, maar ze houdt alles bij elkaar.'],
    3: ['Drie euro!', 'Een echte koffie. Zwart en sterk, zoals een tertiair carbokation: stabiel dankzij alles wat errond hangt.'],
    5: ['Vijf euro!', 'Koffie mét koek. Dat is geen donatie meer, dat is een additiereactie: twee dingen die samen beter zijn.'],
    10: ['Tien euro!', 'Een volledige ronde voor de hele labobank. Jij bent officieel een katalysator: je versnelt alles en je raakt zelf niet op.']
  };
  const kies = n => {
    const g = grappen[n];
    A.dialog({ titel: '☕ ' + g[0], html:
      '<p>' + esc(g[1]) + '</p>' +
      '<p style="font-size:1.15em;font-weight:700;margin:14px 0">Vergeet nooit wie je lessen gaf toen je zelf nog geen samenvatting had. 😉</p>' +
      '<p style="color:var(--mute)">Betalen kan nog niet: de koffieautomaat staat nog in de steigers. Je goede bedoeling is genoteerd, en die smaakt ook. Blijf gewoon oefenen, dat is de beste fooi.</p>',
      knoppen: [{ label: 'Haha, terug naar oefenen', p: true }] });
  };
  A.dialog({ titel: '☕ Trakteer op een koffie', html:
    '<p>Deze site is gratis. Wil je de maker bedanken met een koffie?</p>' +
    '<div class="row" style="gap:10px;flex-wrap:wrap;margin-top:10px">' +
    [1, 3, 5, 10].map(n => '<button type="button" class="p" data-eur="' + n + '" style="min-width:72px">€' + n + '</button>').join('') + '</div>',
    knoppen: [{ label: 'Misschien later' }],
    onOpen: body => $$('button[data-eur]', body).forEach(b => { b.onclick = () => kies(+b.dataset.eur); }) });
};
A.initKoffie = function () {
  if (document.getElementById('koffie')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'koffie'; b.innerHTML = '<span aria-hidden="true">☕</span> Trakteer op een koffie';
  b.onclick = A.koffie; document.body.appendChild(b);
  const zicht = () => { b.hidden = /^#(vraag|tekenblad|toets|eigenschappen\/oefenen|reacties\/(tekenen|meerkeuze|rekenen))/.test(location.hash); }; zicht(); window.addEventListener('hashchange', zicht);
  const f = document.querySelector('footer .wrap');
  if (f) { const l = document.createElement('button'); l.type = 'button'; l.className = 'koffie-link'; l.textContent = '☕ Trakteer de maker op een koffie'; l.onclick = A.koffie; f.appendChild(document.createTextNode(' ')); f.appendChild(l); }
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', A.initKoffie); else A.initKoffie();
/*/KOFFIE*/
})(window);

/* ---------------- lexicon voor het Tekenblad (veel meer moleculen, enkel naam) ---------------- */
(function (G) {
const A = G.App, Chem = G.Chem;
let lexP = null;
const strip = el => el.replace(/[+-]$/, '');
const CODE = { C: ['C', 0], O: ['O', 0], N: ['N', 0], S: ['S', 0], F: ['F', 0], L: ['Cl', 0], B: ['Br', 0], I: ['I', 0], P: ['N', 1], M: ['O', -1], Q: ['S', -1], A: ['Na', 1], K: ['K', 1] };
A.lexGraph = r => {
  if (r._g) return r._g;
  const b = r.b, bonds = [];
  for (let i = 0; i < b.length; i += 3) bonds.push({ a: b.charCodeAt(i) - 48, b: b.charCodeAt(i + 1) - 48, o: +b[i + 2] });
  r._g = { atoms: r.e.split('').map(c => ({ el: CODE[c][0], charge: CODE[c][1], x: 0, y: 0 })), bonds };
  return r._g;
};
const keyOf = atoms => atoms.map(a => a.el).sort().join(',');
A.loadLexicon = function () {
  if (lexP) return lexP;
  lexP = fetch('lexicon.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(list => {
    A.LEX = list; A.LEXB = {}; A.LEXI = {};
    list.forEach(r => {
      const k = r.e.split('').map(c => CODE[c][0]).sort().join(',');
      (A.LEXB[k] = A.LEXB[k] || []).push(r);
      r.n.concat(r.t || [], r.r || []).forEach(n => { const x = Chem.deacc(Chem.basicNorm(n)); if (!(x in A.LEXI)) A.LEXI[x] = r; const l = Chem.loose(Chem.basicNorm(n)); if (!(l in A.LEXI)) A.LEXI[l] = r; });
    });
    return list;
  }).catch(e => { lexP = null; throw e; });
  return lexP;
};
A.findLex = function (g) {
  if (!A.LEXB) return null;
  const p = Chem.prepare(g);
  if (!p.atoms.length) return null;
  const cands = A.LEXB[keyOf(p.atoms)] || [];
  for (const r of cands) {
    r._p = r._p || Chem.prepare(A.lexGraph(r));
    if (r._p.bonds.length === p.bonds.length && Chem.isomorphism(r._p, p)) return r;
  }
  return null;
};
A.lexRecord = r => { const g = A.lexGraph(r); return { atomen: g.atoms.map(a => [a.el, 0, 0, a.charge]), bindingen: g.bonds.map(b => [b.a, b.b, b.o]) }; };
A.lexByName = function (v) { if (!A.LEXI) return null; return A.LEXI[Chem.deacc(Chem.basicNorm(v))] || A.LEXI[Chem.loose(Chem.basicNorm(v))] || null; };
/*TYPEN*/
/* gsm: tijdens het typen blijft de structuur zichtbaar boven het toetsenbord */
(function () {
  const coarse = () => !!(G.matchMedia && G.matchMedia('(pointer:coarse)').matches);
  document.addEventListener('focusin', e => {
    const t = e.target;
    if (!coarse() || !t || !t.matches || !t.matches('main input[type=text], main input:not([type])')) return;
    document.body.classList.add('typing');
    const scope = t.closest('.q') || t.closest('#rxQ') || t.closest('#fysQ');
    const mb = scope && scope.querySelector('.molbox');
    setTimeout(() => {
      if (mb) { const top = mb.getBoundingClientRect().top + G.scrollY - 8; G.scrollTo({ top, behavior: 'smooth' }); }
      else t.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 350);
  });
  document.addEventListener('focusout', e => { if (e.target && e.target.matches && e.target.matches('input')) setTimeout(() => { if (!document.activeElement || !document.activeElement.matches('main input')) document.body.classList.remove('typing'); }, 100); });
})();
/*/TYPEN*/
})(window);

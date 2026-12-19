/* Tabblad Reacties: organische reacties (L1–L9) en Chemisch rekenen.
   Organisch: data uit reacties.json (build/reacties.py, producten benoemd met dezelfde motor als de rest van de site).
   Rekenen: opgaven worden hier gegenereerd met de waarden en formules uit de syllabus Chemisch rekenen. */
(function (G) {
'use strict';
const A = G.App, Chem = G.Chem, $ = A.$, $$ = A.$$, esc = A.esc;
const V = A.views = A.views || {};
let DATA = null, loading = null;
const LES = { L1: 'L1 alkanen', L2: 'L2 alkenen en alkynen', L3: 'L3 alcoholen', L4: 'L4 thiolen en ethers', L5: 'L5 aldehyden en ketonen', L6: 'L6 carbonzuren', L7: 'L7 carbonzuurderivaten', L8: 'L8 stikstofverbindingen', L9: 'L9 aromaten' };
const CAT = { additie: 'additie', eliminatie: 'eliminatie', substitutie: 'substitutie', oxidatie: 'oxidatie', reductie: 'reductie', condensatie: 'condensatie (water wordt afgesplitst)', hydrolyse: 'hydrolyse', 'zuur-base': 'zuur-basereactie' };

function load() {
  if (DATA) return Promise.resolve(DATA);
  if (!loading) loading = fetch('reacties.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(d => (DATA = d));
  return loading;
}
const shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const pick = l => l[Math.floor(Math.random() * l.length)];
const gcache = {};
function graphOf(smi) {
  if (gcache[smi]) return gcache[smi];
  const g = Chem.smilesGraph(smi);
  const c = Chem.layout(g.atoms, g.bonds);
  g.atoms.forEach((a, i) => { a.x = c[i].x; a.y = c[i].y; });
  return (gcache[smi] = g);
}
function mol(smi, label, scale) {
  if (smi === 'geen') return '<span class="big" style="font-size:20px">geen reactie</span>';
  const g = graphOf(smi), n = g.atoms.length;
  const sc = (scale || 30) * (n <= 2 ? 1.7 : n <= 4 ? 1.35 : 1);
  const svg = A.molSvg({ g }, { aria: 'Structuur van ' + label, scale: sc });
  const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);
  return vb ? svg.replace('<svg ', '<svg width="' + vb[1] + '" height="' + vb[2] + '" ') : svg;
}
function rec(smi) { const g = graphOf(smi); return { atomen: g.atoms.map(a => [a.el, a.x, a.y, a.charge || 0]), bindingen: g.bonds.map(b => [b.a, b.b, b.o]) }; }
function schemaBegin(it) { // beginstof gevraagd, reagens en product getoond
  return schema(it, true).replace(/^<div class="rx">[\s\S]*?(?=<div class="rx-arrow">)/, '<div class="rx"><figure class="rx-mol"><div class="molbox rx-box rx-q" aria-label="gevraagde beginstof">?</div><figcaption>&nbsp;</figcaption></figure>');
}
function schema(it, toonProduct) {
  const rs = it.r.map(r => '<figure class="rx-mol"><div class="molbox rx-box">' + mol(r.s, r.n, 28) + '</div><figcaption>' + esc(r.n) + '</figcaption></figure>').join('<span class="rx-plus" aria-hidden="true">+</span>');
  const pijl = '<div class="rx-arrow"><span class="rx-reag">' + esc(it.reag) + '</span><span aria-hidden="true" class="rx-line">⟶</span><span class="sr">geeft</span></div>';
  const p = toonProduct ? '<figure class="rx-mol"><div class="molbox rx-box">' + (it.p.s === 'geen' ? '<span class="big" style="font-size:20px">geen reactie</span>' : mol(it.p.s, it.p.n, 28)) + '</div><figcaption><b>' + esc(it.p.n) + '</b></figcaption></figure>'
    : '<figure class="rx-mol"><div class="molbox rx-box rx-q" aria-label="gevraagd product">?</div><figcaption>&nbsp;</figcaption></figure>';
  return '<div class="rx">' + rs + pijl + p + '</div>';
}
function stat() { A.S.reac = A.S.reac || { n: 0, ok: 0 }; return A.S.reac; }
function score(ok) { const s = stat(); s.n++; if (ok) s.ok++; A.save(); if (A.onAnswer) A.onAnswer({ ok }); const e = $('#rxScore'); if (e) e.textContent = s.ok + ' / ' + s.n + ' juist'; }
function lessen() { return A.S.reacLes || Object.keys(LES); }
function pool(f) { const l = lessen(); return DATA.filter(it => l.includes(it.les) && (!f || f(it))); }

/* ---------- scherm ---------- */
const TABS = [['overzicht', 'Overzicht'], ['tekenen', 'Product tekenen'], ['meerkeuze', 'Meerkeuze'], ['synthese', 'Synthese en polymeren'], ['rekenen', 'Chemisch rekenen']];
V.reacties = function (main, arg) {
  const tab = TABS.some(t => t[0] === arg) ? arg : 'overzicht';
  main.innerHTML = '<h1>Reacties</h1><p>De reacties uit Organische chemie (L1–L9), syntheseroutes in twee stappen (L11), polymeren (L10) en rekenoefeningen uit Chemisch rekenen. Leerstof die volgens de slides niet gekend moet zijn, zit er niet in.</p>' +
    '<div class="tabs" role="tablist">' + TABS.map(([k, l]) => '<button role="tab" aria-selected="' + (k === tab) + '" data-t="' + k + '">' + l + '</button>').join('') + '</div><div id="rxBody"><p>Laden…</p></div>';
  $$('[role=tab]', main).forEach(b => { b.onclick = () => { location.hash = '#reacties/' + b.dataset.t; }; });
  const body = $('#rxBody');
  if (tab === 'rekenen') return rekenen(body);
  load().then(() => { if (!document.body.contains(body)) return; ({ overzicht, tekenen, meerkeuze, synthese })[tab](body); })
    .catch(e => { body.innerHTML = '<div class="fb bad"><div class="t">De reacties konden niet geladen worden</div><p>' + esc(e.message) + '. Herlaad de pagina.</p></div>'; });
};
function lesFilter(root, redo) {
  const l = lessen();
  const d = document.createElement('details');
  d.innerHTML = '<summary>Lessen (' + l.length + ' van 9)</summary><div class="row" style="margin-top:6px">' + Object.entries(LES).map(([k, v]) => '<label><input type="checkbox" data-les="' + k + '"' + (l.includes(k) ? ' checked' : '') + '> ' + esc(v) + '</label>').join('') + '</div>';
  root.appendChild(d);
  $$('input[data-les]', d).forEach(c => { c.onchange = () => { const n = $$('input[data-les]', d).filter(x => x.checked).map(x => x.dataset.les); if (!n.length) { c.checked = true; A.toast('Minstens één les moet aan staan.'); return; } A.S.reacLes = n; A.save(); redo(); }; });
}
function kopRij(root, redo) {
  const s = stat();
  root.innerHTML = '<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="pill" id="rxScore">' + s.ok + ' / ' + s.n + ' juist</span><span id="rxF"></span></div><div id="rxQ"></div>';
  lesFilter($('#rxF', root), redo);
}

/* ---------- overzicht ---------- */
function overzicht(root) {
  const per = {};
  pool().forEach(it => { const k = it.les; per[k] = per[k] || {}; if (!per[k][it.titel]) per[k][it.titel] = it; });
  const open = !(window.matchMedia && matchMedia('(max-width:820px)').matches) ? ' open' : '';
  root.innerHTML = '<div id="rxF"></div><div class="row" style="margin-top:10px"><label for="rxZoek"><b>Zoek een stof of reactie</b></label><input type="search" id="rxZoek" placeholder="bv. ethanol, Grignard, NaBH₄" autocomplete="off" style="flex:1 1 220px;min-width:0;max-width:420px"></div><div id="rxRes" aria-live="polite"></div><div id="rxAll">' + syntheseschema(pool()) + (open ? '' : '<p class="mute" style="margin:10px 0 0">Tik op een les om de reacties te openen.</p>') + Object.keys(LES).filter(k => per[k]).map(k => '<details class="rxles" style="margin-top:12px"' + open + '><summary><h2 style="display:inline;margin:0">' + esc(LES[k]) + '</h2> <span class="mute">(' + Object.keys(per[k]).length + ')</span></summary><div style="margin-top:10px">' +
    Object.values(per[k]).map(it => '<div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 6px;font-size:18px">' + esc(it.titel) + ' <span class="pill">' + esc(CAT[it.cat] || it.cat) + '</span></h3>' + schema(it, true) + '<p style="margin:8px 0 0">' + esc(it.uitleg) + '</p></div>').join('') + '</div></details>').join('') + '</div>';
  lesFilter($('#rxF', root), () => overzicht(root));
  const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[₀-₉]/g, c => '0123456789'['₀₁₂₃₄₅₆₇₈₉'.indexOf(c)]).replace(/[⁺⁻]/g, '');
  const kaart = it => '<div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 6px;font-size:18px">' + esc(it.titel) + ' <span class="pill">' + esc(it.les) + ' · ' + esc(CAT[it.cat] || it.cat) + '</span></h3>' + schema(it, true) + '<p style="margin:8px 0 0">' + esc(it.uitleg) + '</p></div>';
  const zoek = $('#rxZoek', root);
  zoek.oninput = () => {
    const q = norm(zoek.value.trim()), res = $('#rxRes', root), all = $('#rxAll', root);
    if (q.length < 2) { res.innerHTML = ''; all.hidden = false; return; }
    const delen = q.split(/\s+/);
    const hits = pool().filter(it => { const t = norm([it.titel, it.reag, it.p.n, ...it.r.map(r => r.n), it.uitleg].join(' ')); return delen.every(d => t.includes(d)); });
    all.hidden = true;
    res.innerHTML = '<h2 style="font-size:17px;margin:12px 0 8px">' + (hits.length ? hits.length + ' reactie' + (hits.length > 1 ? 's' : '') + ' gevonden' + (hits.length > 40 ? ' (de eerste 40 staan hieronder)' : '') + '.' : 'Geen reacties gevonden. Probeer een andere naam of een reagens.') + '</h2>' + hits.slice(0, 40).map(kaart).join('');
  };
}


/* ---------- syntheseschema (L11): van stofklasse naar stofklasse ---------- */
const KL_NAAM = { zuur: 'carbonzuur', zuurhalogenide: 'zuurchloride', ester: 'ester', amide: 'amide', nitril: 'nitril', aldehyde: 'aldehyde', keton: 'keton', alcohol: 'alcohol', thiol: 'thiol', amine: 'amine' };
const KL_ORDE = ['alkaan', 'cycloalkaan', 'alkylbenzeen', 'alkeen', 'alkyn', 'aromaat', 'halogeenalkaan', 'halogeenbenzeen', 'halfacetaal', 'acetaal', 'alcohol', 'alkanolaat / zout', 'ether', 'thiol', 'sulfide', 'disulfide', 'sulfonzuur', 'aldehyde', 'keton', 'carbonzuur', 'zuurchloride', 'ester', 'amide', 'nitril', 'amine', 'nitroverbinding'];
const klc = {};
const PRI = ['zuurchloride', 'ester', 'amide', 'carbonzuur', 'nitril', 'aldehyde', 'keton', 'acetaal', 'halfacetaal', 'alcohol', 'thiol', 'amine'];
function klasse1(f) {
  const g0 = graphOf(f), g = Chem.prepare ? Chem.prepare(g0) : g0;
  let r = null; try { r = Chem.nameDrawing(g0); } catch (e) { r = null; }
  const els = g.atoms.map(a => a.el), nO = i => g.bonds.filter(b => (b.a === i && els[b.b] === 'O' && b.o === 1) || (b.b === i && els[b.a] === 'O' && b.o === 1)).length;
  const aro = g.bonds.some(b => b.o === 1.5);
  const gemO = els.some((e, i) => e === 'C' && nO(i) >= 2);
  if (r && r.hoofdgroep && KL_NAAM[r.hoofdgroep]) { const k = KL_NAAM[r.hoofdgroep]; return k === 'alcohol' && gemO ? 'halfacetaal' : k; }
  if (els.includes('N') && g.atoms.some(a => a.el === 'N' && a.charge === 1)) return 'nitroverbinding';
  if (els.includes('S')) return els.includes('O') ? 'sulfonzuur' : g.bonds.some(b => els[b.a] === 'S' && els[b.b] === 'S') ? 'disulfide' : 'sulfide';
  if (els.includes('O')) return gemO ? 'acetaal' : 'ether';
  if (els.some(e => ['F', 'Cl', 'Br', 'I'].includes(e))) return aro ? 'halogeenbenzeen' : 'halogeenalkaan';
  if (aro) return 'aromaat';
  if (g.bonds.some(b => b.o === 3)) return 'alkyn';
  if (g.bonds.some(b => b.o === 2)) return 'alkeen';
  return 'alkaan';
}
function klasse(smi) {
  if (!smi || smi === 'geen') return null;
  if (klc[smi]) return klc[smi];
  let k;
  if (/Na\+|K\+/.test(smi)) k = 'alkanolaat / zout';
  else { const ks = smi.split('.').map(klasse1); k = ks.slice().sort((a, b) => (PRI.indexOf(a) + 1 || 99) - (PRI.indexOf(b) + 1 || 99))[0]; }
  return (klc[smi] = k);
}
function syntheseschema(l) {
  const map = {};
  l.forEach(it => {
    if (it.p.s === 'geen' || it.regel === 'richting') return;
    const v = klasse(it.r[0].s); let n = klasse(it.p.s); if (!v || !n) return;
    if (v === 'aromaat' && n === 'aromaat') n = 'alkylbenzeen'; if (v === 'aromaat' && n === 'alkaan') n = 'cycloalkaan';
    const key = v + '→' + n; map[v] = map[v] || {}; map[v][n] = map[v][n] || new Map();
    if (!map[v][n].has(it.titel)) map[v][n].set(it.titel, it);
  });
  const vans = Object.keys(map).sort((a, b) => KL_ORDE.indexOf(a) - KL_ORDE.indexOf(b));
  return '<details class="card rxschema" style="margin-top:12px"><summary><h2 style="display:inline;margin:0;font-size:20px">Syntheseschema: van stofklasse naar stofklasse</h2></summary>' +
    '<p class="mute" style="margin:8px 0">Overzicht van de synthesereacties (zoals in L11): per beginstof zie je naar welke stofklasse je kunt gaan en met welk reagens.</p>' +
    vans.map(v => '<h3 style="margin:14px 0 4px;font-size:17px">' + esc(v) + '</h3><ul style="margin:0;padding-left:20px">' +
      Object.keys(map[v]).sort((a, b) => KL_ORDE.indexOf(a) - KL_ORDE.indexOf(b)).map(n => '<li style="margin:4px 0">→ <b>' + esc(n) + '</b>: ' +
        [...map[v][n].values()].map(it => esc(it.titel) + ' <span class="mute">(' + esc(it.reag) + '; ' + esc(it.les) + ')</span>').join('; ') + '</li>').join('') + '</ul>').join('') + '</details>';
}

/* ---------- product tekenen ---------- */
function tekenen(root) { kopRij(root, () => tekenen(root)); nieuweTeken(); }
function nieuweTeken() {
  const box = $('#rxQ'); if (!box) return;
  const l = pool(it => it.draw);
  if (!l.length) { box.innerHTML = '<p>Geen reacties om te tekenen in de gekozen lessen.</p>'; return; }
  const it = pick(l);
  const twee = it.p.s.includes('.');
  box.innerHTML = '<h2 style="font-size:20px">' + esc(it.vraag || (twee ? 'Teken beide producten.' : 'Teken het (hoofd)product.')) + '</h2>' + schema(it, false) +
    '<p class="mute" style="margin:4px 0 10px">' + esc(it.titel.replace(/\s*\(.*\)$/, '').replace(/→.*$/, '')) + ' · ' + esc(LES[it.les]) + '</p><div id="ed"></div>' +
    '<p class="row" style="margin-top:10px"><button type="button" class="p" id="rxChk">Controleer</button><button type="button" id="rxHint">Tip</button><button type="button" id="rxWeet">Ik weet het niet</button></p><div id="rxTip" aria-live="polite"></div><div id="rxFb"></div>';
  const ed = Editor.create($('#ed'), { grid: A.S.settings.raster, autoTidy: () => A.S.settings.rechttrekken !== false, confirm: (t, fn) => A.confirm(t, fn, 'Wissen') });
  A.reac.ed = ed; A.reac.it = it;
  const klaar = (ok, g, extra) => {
    $('#rxChk').disabled = true; $('#rxWeet').disabled = true;
    $('#rxFb').innerHTML = '<div class="fb ' + (ok ? 'ok' : 'bad') + '" role="status"><div class="t"><span aria-hidden="true">' + (ok ? '✓' : '✗') + '</span> ' + (ok ? 'Juist!' : 'Niet juist.') + '</div>' + (extra || '') +
      '<p>Het product is <b>' + esc(it.p.n) + '</b>.</p>' + schema(it, true) + '<p>' + esc(it.uitleg) + '</p><p style="margin-bottom:0"><button type="button" class="p" id="rxNx">Volgende reactie</button></p></div>';
    $('#rxNx').onclick = nieuweTeken; $('#rxNx').focus();
    score(ok);
  };
  $('#rxWeet').onclick = () => klaar(false, null);
  const TIP = { markovnikov: 'Regel van Markovnikov: de H gaat naar het C van de dubbele binding dat al de meeste H heeft.', antimarkovnikov: 'Hydroboratie is anti-Markovnikov: de OH komt op het C met de meeste H.', zaitsev: 'Regel van Zaitsev: de C=C komt waar het meest gesubstitueerde alkeen ontstaat.', richting: 'Kijk welke groep al op de ring staat: o/p-richter (OH, NH₂, alkyl, halogeen) of m-richter (NO₂, CHO, COOH, CN)?' };
  $('#rxHint').onclick = () => { $('#rxHint').disabled = true; $('#rxTip').innerHTML = '<p class="mute" style="margin:6px 0">Tip: dit is een <b>' + esc(CAT[it.cat] || it.cat) + '</b>. ' + esc(TIP[it.regel] || '') + '</p>'; };
  $('#rxChk').onclick = () => {
    const g = ed.getGraph();
    const r = Chem.compareDrawing(g, rec(it.p.s), false);
    if (r.reden === 'leeg') { A.toast('Teken eerst een structuur.'); return; }
    if (r.reden === 'valentie') { A.toast('Je tekening bevat een onmogelijk atoom (rood met !). Verbeter het eerst: dit kost geen punten.', null, 4500); return; }
    if (r.ok) return klaar(true, g);
    let extra = '';
    try { const n = Chem.nameDrawing(g, {}); if (n && n.ok) extra = '<p>Jij tekende: ' + esc(n.voorkeur) + '.</p>'; } catch (e) {}
    if (!extra && r.details && r.details.length) extra = '<ul>' + r.details.map(d => '<li>' + esc(d) + '</li>').join('') + '</ul>';
    const gelijk = smi => { try { return Chem.compareDrawing(g, rec(smi), false).ok; } catch (e) { return false; } };
    const fout = (it.alt || []).find(a => a.s !== 'geen' && !a.s.includes('.') && gelijk(a.s));
    if (fout) {
      const anders = DATA.find(x => x !== it && x.r.map(y => y.s).join() === it.r.map(y => y.s).join() && x.p.s === fout.s);
      extra = '<p>Je tekende <b>' + esc(fout.n) + '</b>. ' + (anders ? 'Dat krijg je met een ander reagens: ' + esc(anders.reag) + ' (' + esc(anders.titel) + ').' : (it.regel === 'markovnikov' ? 'Dat is het anti-Markovnikov-product.' : it.regel === 'antimarkovnikov' ? 'Dat is het Markovnikov-product; hydroboratie geeft net het andere.' : it.regel === 'zaitsev' ? 'Dat is niet het meest gesubstitueerde alkeen (Zaitsev).' : 'Dat is een veelgemaakte fout: kijk nog eens goed wat dit reagens doet.')) + '</p>';
    }
    const reac = it.r.some(x => gelijk(x.s));
    if (reac) extra += '<p>Dat is de uitgangsstof: er moet wel iets veranderen.</p>';
    klaar(false, g, extra);
  };
  setTimeout(() => ed.focus && ed.focus(), 0);
}

/* ---------- meerkeuze ---------- */
function meerkeuze(root) { kopRij(root, () => meerkeuze(root)); nieuweMc(); }
/* foute antwoorden aanvullen met producten van ándere reacties op dezelfde uitgangsstof
   (zelfde stof, ander reagens): zo heeft elke vraag liefst 4 keuzes */
function altPlus(it) {
  const uit = new Set(it.r.map(r => r.s)), seen = new Set([it.p.s]), out = [];
  const add = o => { if (!o || !o.s || seen.has(o.s) || uit.has(o.s)) return; seen.add(o.s); out.push(o); };
  it.alt.forEach(add);
  if (out.length < 3) shuffle(DATA.filter(x => x !== it && x.reag !== it.reag && x.p.s !== 'geen' && x.r.some(r => uit.has(r.s)))).forEach(x => { if (out.length < 3) add(x.p); });
  return out;
}
function nieuweMc() {
  const box = $('#rxQ'); if (!box) return;
  const l = pool(); if (!l.length) { box.innerHTML = '<p>Geen reacties in de gekozen lessen.</p>'; return; }
  let q = null;
  for (let t = 0; t < 30 && !q; t++) {
    const it = pick(l), soort = Math.random();
    const alts = altPlus(it);
    if (soort >= 0.62 && soort < 0.82 && it.p.s !== 'geen' && it.r.length === 1 && !it.r[0].s.includes('.')) { // omgekeerd: welke beginstof?
      const same = DATA.filter(x => x.reag === it.reag && x.r.length === 1 && !x.r[0].s.includes('.'));
      const geeftDoel = new Set(same.filter(x => x.p.s === it.p.s).map(x => x.r[0].s));
      const seen = new Set([it.r[0].s]), cand = [];
      shuffle(same).forEach(x => { const r = x.r[0]; if (!seen.has(r.s) && !geeftDoel.has(r.s)) { seen.add(r.s); cand.push(r); } });
      if (cand.length < 2) continue;
      const opt = shuffle([it.r[0]].concat(cand.slice(0, 3)));
      q = { it, vraag: 'Welke beginstof heb je nodig?', opt: opt.map(o => ({ html: '<span class="mb">' + mol(o.s, o.n, 22) + '</span><span style="flex:1.2">' + esc(o.n) + '</span>', label: o.n })), juist: opt.indexOf(it.r[0]), toon: 'begin' };
    } else if (soort < 0.45 && alts.length >= 2) {
      const opt = shuffle([it.p].concat(alts.slice(0, 3)));
      q = { it, vraag: 'Wat is het hoofdproduct?', opt: opt.map(o => ({ html: (o.s === 'geen' ? '' : '<span class="mb">' + mol(o.s, o.n, 22) + '</span>') + '<span style="flex:1.2">' + esc(o.n) + '</span>', label: o.n })), juist: opt.indexOf(it.p), toon: false };
    } else if (soort < 0.62 && it.p.s !== 'geen') {
      const fam = r => (/LiAlH|NaBH|H₂[ ,]|H₂$|Rh|Raney/.test(r) ? 'red' : /Cr₂O|KMnO|HNO₃ \(|oxid/.test(r) ? 'ox' : r);
      const zelfde = DATA.filter(x => x.r.map(y => y.s).join() === it.r.map(y => y.s).join() && x.p.s === it.p.s).map(x => x.reag);
      // een afleider mag niet stiekem ook juist zijn: andere hoofdstof (HBr ≠ HCl), of een reactie in de data met dezelfde beginstof die met dat reagens iets anders geeft
      const kern = r => (r.replace(/^1\)\s*/, '').split(/[,(]| in | \+ /)[0] || '').trim();
      const rs0 = it.r.map(y => y.s).join();
      const anders = new Set(DATA.filter(x => x.r.map(y => y.s).join() === rs0 && x.p.s !== it.p.s).map(x => x.reag));
      const andere = shuffle([...new Set(DATA.filter(x => x.reag !== it.reag && x.titel !== it.titel && fam(x.reag) !== fam(it.reag) && !zelfde.includes(x.reag) && (anders.has(x.reag) || kern(x.reag) !== kern(it.reag))).map(x => x.reag))]).filter((r, i, l) => l.findIndex(y => kern(y) === kern(r)) === i).slice(0, 3);
      if (andere.length < 3) continue;
      const opt = shuffle([it.reag].concat(andere));
      q = { it, vraag: 'Welk reagens (en welke omstandigheden) heb je nodig?', opt: opt.map(o => ({ html: esc(o), label: o })), juist: opt.indexOf(it.reag), toon: 'reag' };
    } else if (it.p.s !== 'geen') {
      const c = [it.cat].concat(shuffle(Object.keys(CAT).filter(k => k !== it.cat)).slice(0, 3));
      const opt = shuffle(c);
      q = { it, vraag: 'Welk type reactie is dit?', opt: opt.map(o => ({ html: esc(CAT[o]), label: CAT[o] })), juist: opt.indexOf(it.cat), toon: 'type' };
    }
  }
  if (!q) { box.innerHTML = '<p>Er kon geen vraag gemaakt worden.</p>'; return; }
  const it = q.it;
  const sch = q.toon === 'reag' ? schema(Object.assign({}, it, { reag: '?' }), true) : q.toon === 'begin' ? schemaBegin(it) : schema(it, q.toon === 'type');
  box.innerHTML = '<h2 style="font-size:20px">' + esc(q.vraag) + '</h2>' + sch + '<div class="choice" style="margin-top:12px">' + q.opt.map((o, i) => '<button type="button" data-c="' + i + '"><span class="k">' + (i + 1) + '</span>' + o.html + '</button>').join('') + '</div><div id="rxFb"></div>';
  $$('.choice button', box).forEach(b => { b.onclick = () => {
    const c = +b.dataset.c, ok = c === q.juist;
    $$('.choice button', box).forEach(x => { x.disabled = true; const i = +x.dataset.c; if (i === q.juist) x.classList.add('right'); else if (i === c) x.classList.add('wrong'); });
    $('#rxFb').innerHTML = '<div class="fb ' + (ok ? 'ok' : 'bad') + '" role="status"><div class="t"><span aria-hidden="true">' + (ok ? '✓' : '✗') + '</span> ' + (ok ? 'Juist!' : 'Niet juist. Het antwoord is: ' + esc(q.opt[q.juist].label) + '.') + '</div>' +
      '<p><b>' + esc(it.titel) + '</b> (' + esc(CAT[it.cat]) + ')</p>' + schema(it, true) + '<p>' + esc(it.uitleg) + '</p><p style="margin-bottom:0"><button type="button" class="p" id="rxNx">Volgende vraag</button></p></div>';
    $('#rxNx').onclick = nieuweMc; $('#rxNx').focus();
    score(ok);
  }; });
}


/* ================= Synthese in twee stappen (L11) en polymeren (L10) ================= */
let ROUTES = null;
function routes() {
  if (ROUTES) return ROUTES;
  const enkel = it => it.p.s !== 'geen' && !it.p.s.includes('.') && !it.p.s.includes('+') && it.r.length === 1 && !it.r[0].s.includes('.');
  const ok = DATA.filter(enkel), byStart = {};
  ok.forEach(it => { (byStart[it.r[0].s] = byStart[it.r[0].s] || []).push(it); });
  const out = [];
  for (const a of ok) for (const b of (byStart[a.p.s] || [])) {
    if (b.p.s === a.r[0].s || b.p.s === a.p.s) continue;
    out.push({ a, b, start: a.r[0], doel: b.p, key: a.reag + ' ‖ ' + b.reag });
  }
  ROUTES = out; return out;
}
const POLY = [
  { v: 'Hoe ontstaat polyetheen (PE) uit etheen?', o: ['Polyadditie: de C=C gaat open, niets wordt afgesplitst', 'Polycondensatie: er wordt water afgesplitst', 'Verestering met een dizuur'], u: 'PE en PS ontstaan door polyadditie (initiatie, propagatie, terminatie): de dubbele binding gaat open en er wordt niets afgesplitst.' },
  { v: 'Uit welke monomeren maak je PET?', o: ['Tereftaalzuur (benzeen-1,4-dicarbonzuur) + glycol (ethaandiol)', 'Hexaandiamine + adipinezuur', 'Etheen + styreen'], u: 'PET is een polyester: polycondensatie van tereftaalzuur en glycol, met afsplitsing van water (of methanol).' },
  { v: 'Uit welke monomeren maak je nylon?', o: ['Hexaandiamine + adipinezuur (of adipinezuurchloride)', 'Tereftaalzuur + glycol', 'Vinylchloride'], u: 'Nylon is een polyamide: polycondensatie van een diamine en een dizuur (of dizuurchloride), met afsplitsing van H₂O (of HCl).' },
  { v: 'Wat kenmerkt een polycondensatie?', o: ['Bij elke binding wordt een klein molecule afgesplitst (bv. H₂O, CH₃OH)', 'De monomeren hebben altijd een C=C', 'Er ontstaat geen nieuwe binding'], u: 'Polycondensatie: twee functionele groepen reageren en splitsen een klein molecule af (PET, nylon). Polyadditie: niets wordt afgesplitst (PE, PS).' },
  { v: 'Polyurethaan (PU) ontstaat via…', o: ['additie, zonder afsplitsing', 'condensatie met afsplitsing van water', 'radicaalsubstitutie'], u: 'PU ontstaat via een additiereactie waarbij niets wordt afgesplitst (cursus L10).' },
  { v: 'Welk polymeer is een thermoharder?', o: ['Bakeliet', 'PE', 'PET'], u: 'Thermoharders (bakeliet, PU) worden bij verwarmen niet meer zacht. Thermoplasten (PE, PP, PET, PVC) wel. Elastomeren: rubber, siliconen.' },
  { v: 'Welk polymeer is een thermoplast?', o: ['PVC', 'Bakeliet', 'Gevulkaniseerd rubber'], u: 'Thermoplasten (PE, PP, PET, PVC) worden zacht bij verwarmen en kun je opnieuw vormen.' },
  { v: 'Wat gebeurt er bij vulkanisatie van rubber?', o: ['Zwavelbruggen verbinden de ketens', 'De ketens worden korter gemaakt', 'Er wordt chloor ingebouwd'], u: 'Bij vulkanisatie maakt zwavel (S) bruggen tussen de rubberketens: het rubber wordt sterker en elastischer.' },
  { v: 'Welke recyclagecode hoort bij PET?', o: ['1', '2', '5'], u: 'Recyclagecodes: 1 PET, 2 HDPE, 3 PVC, 5 PP, 6 PS, 7 PLA (en andere).' },
  { v: 'Welke recyclagecode hoort bij PP?', o: ['5', '3', '6'], u: 'Recyclagecodes: 1 PET, 2 HDPE, 3 PVC, 5 PP, 6 PS, 7 PLA.' },
  { v: 'Wat betekent isotactisch?', o: ['Alle zijgroepen staan aan dezelfde kant van de keten', 'De zijgroepen wisselen regelmatig af', 'De zijgroepen staan willekeurig'], u: 'Isotactisch: alle zijgroepen aan één kant. Syndiotactisch: regelmatig afwisselend. Atactisch: willekeurig.' },
  { v: 'Welk polymeer is halfsynthetisch?', o: ['Celluloseacetaat', 'Cellulose', 'PE'], u: 'Natuurlijk: cellulose, rubber. Halfsynthetisch: chemisch aangepast natuurlijk polymeer (celluloseacetaat, viscose). Volledig synthetisch: bakeliet, PE, …' },
  { v: 'Wie maakte in 1909 bakeliet, het eerste volledig synthetische polymeer?', o: ['Baekeland', 'Hückel', 'Markovnikov'], u: 'Leo Baekeland maakte bakeliet in 1909.' },
  { v: 'Welk monomeer gebruik je voor polystyreen (PS)?', o: ['Styreen (vinylbenzeen)', 'Etheen', 'Vinylchloride'], u: 'PS ontstaat door polyadditie van styreen (vinylbenzeen).' },
  { v: 'In welke grootteorde ligt de molaire massa van een polymeer volgens de cursus?', o: ['50 000 – 500 000 u', '500 – 5 000 u', '5 – 50 u'], u: 'Polymeren hebben een molaire massa van ongeveer 50 000 tot 500 000 u.' }
];
function synthese(root) { kopRij(root, () => synthese(root)); nieuweSyn(); }
function nieuweSyn() {
  const box = $('#rxQ'); if (!box) return;
  const l = lessen(), R = routes().filter(x => l.includes(x.a.les) && l.includes(x.b.les));
  if (Math.random() < 0.25 || !R.length) {
    const q = pick(POLY), opt = shuffle(q.o.map((t, i) => ({ t, i })));
    box.innerHTML = '<p class="mute" style="margin-bottom:4px">L10 polymeren</p><h2 style="font-size:20px">' + esc(q.v) + '</h2><div class="choice">' + opt.map((o, i) => '<button type="button" data-c="' + o.i + '"><span class="k">' + (i + 1) + '</span><span>' + esc(o.t) + '</span></button>').join('') + '</div><div id="rxFb"></div>';
    $$('.choice button', box).forEach(b => { b.onclick = () => {
      const ok = +b.dataset.c === 0;
      $$('.choice button', box).forEach(x => { x.disabled = true; if (+x.dataset.c === 0) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
      synFb(ok, ok ? 'Juist!' : 'Niet juist. Het antwoord is: ' + q.o[0] + '.', '<p>' + esc(q.u) + '</p>');
    }; });
    return;
  }
  let q = null;
  for (let t = 0; t < 40 && !q; t++) {
    const r = pick(R);
    const geldig = new Set(R.filter(x => x.start.s === r.start.s && x.doel.s === r.doel.s).map(x => x.key));
    const fout = [];
    const add = (k1, k2) => { const k = k1 + ' ‖ ' + k2; if (!geldig.has(k) && !fout.some(f => f.key === k) && k1 !== k2) fout.push({ key: k, s1: k1, s2: k2 }); };
    add(r.b.reag, r.a.reag); // omgekeerde volgorde
    shuffle(R.filter(x => x.start.s === r.start.s && x.doel.s !== r.doel.s)).forEach(x => add(x.a.reag, x.b.reag));
    shuffle(R.filter(x => x.a.reag === r.a.reag && x.b.reag !== r.b.reag)).forEach(x => add(r.a.reag, x.b.reag));
    shuffle(R.filter(x => x.b.reag === r.b.reag && x.a.reag !== r.a.reag)).forEach(x => add(x.a.reag, r.b.reag));
    if (fout.length < 3) continue;
    const opt = shuffle([{ key: r.key, s1: r.a.reag, s2: r.b.reag, ok: true }].concat(shuffle(fout).slice(0, 3)));
    q = { r, opt };
  }
  if (!q) { box.innerHTML = '<p>Er kon geen syntheseroute gemaakt worden met de gekozen lessen.</p>'; return; }
  const r = q.r;
  const kop = '<div class="rx"><figure class="rx-mol"><div class="molbox rx-box">' + mol(r.start.s, r.start.n, 28) + '</div><figcaption>' + esc(r.start.n) + '</figcaption></figure>' +
    '<div class="rx-arrow"><span class="rx-reag">2 stappen</span><span aria-hidden="true" class="rx-line">⟶</span><span class="sr">wordt</span></div>' +
    '<figure class="rx-mol"><div class="molbox rx-box">' + mol(r.doel.s, r.doel.n, 28) + '</div><figcaption><b>' + esc(r.doel.n) + '</b></figcaption></figure></div>';
  box.innerHTML = '<p class="mute" style="margin-bottom:4px">L11 syntheseroute</p><h2 style="font-size:20px">Hoe maak je ' + esc(r.doel.n) + ' uit ' + esc(r.start.n) + ' in twee stappen?</h2>' + kop +
    '<div class="choice" style="margin-top:12px">' + q.opt.map((o, i) => '<button type="button" data-c="' + i + '"><span class="k">' + (i + 1) + '</span><span>Stap 1: ' + esc(o.s1) + '<br>Stap 2: ' + esc(o.s2) + '</span></button>').join('') + '</div><div id="rxFb"></div>';
  $$('.choice button', box).forEach(b => { b.onclick = () => {
    const c = +b.dataset.c, ok = !!q.opt[c].ok, j = q.opt.findIndex(o => o.ok);
    $$('.choice button', box).forEach(x => { x.disabled = true; const i = +x.dataset.c; if (i === j) x.classList.add('right'); else if (i === c) x.classList.add('wrong'); });
    synFb(ok, ok ? 'Juist!' : 'Niet juist. De juiste route staat hieronder.',
      '<p><b>Stap 1: ' + esc(r.a.titel) + '</b></p>' + schema(r.a, true) + '<p>' + esc(r.a.uitleg) + '</p><p><b>Stap 2: ' + esc(r.b.titel) + '</b></p>' + schema(r.b, true) + '<p>' + esc(r.b.uitleg) + '</p>');
  }; });
}
function synFb(ok, titel, body) {
  $('#rxFb').innerHTML = '<div class="fb ' + (ok ? 'ok' : 'bad') + '" role="status"><div class="t"><span aria-hidden="true">' + (ok ? '✓' : '✗') + '</span> ' + esc(titel) + '</div>' + body + '<p style="margin-bottom:0"><button type="button" class="p" id="rxNx">Volgende vraag</button></p></div>';
  $('#rxNx').onclick = nieuweSyn; $('#rxNx').focus();
  $('#rxFb').scrollIntoView && $('#rxFb').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  score(ok);
}

/* ================= Chemisch rekenen ================= */
const fmt = (x, d) => fmt0(x, d).replace(/^-/, '−').replace(/\(-/g, '(−');
const fmt0 = (x, d) => { if (!isFinite(x)) return String(x); const a = Math.abs(x); let s; if (a !== 0 && (a < 1e-3 || a >= 1e6)) { const e = Math.floor(Math.log10(a)); s = (x / Math.pow(10, e)).toFixed(d == null ? 2 : d).replace('.', ',') + '·10^' + e; return s.replace(/\^(-?\d+)/, (m, p) => sup(p)); } s = (+x.toFixed(d == null ? 3 : d)).toString().replace('.', ','); return s; };
const sup = p => String(p).split('').map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c)] || (c === '-' ? '⁻' : c)).join('');
const rnd = (a, b, step) => { const n = Math.round((b - a) / step); return +(a + step * Math.floor(Math.random() * (n + 1))).toFixed(6); };
const C_SPEC = [['water', 4.186], ['aluminium', 0.900], ['koper', 0.385], ['ijzer', 0.444], ['goud', 0.129]];
const HF = { 'CH₄': -74.81, 'C₂H₆': -84.68, 'C₃H₈': -103.85, 'CO₂': -393.51, 'H₂O(l)': -285.83, 'H₂O(g)': -241.82 };
const REK = {
  warmte() {
    const [st, c] = pick(C_SPEC), m = rnd(20, 500, 10), dT = rnd(5, 60, 1);
    if (Math.random() < 0.6) {
      const q = c * m * dT;
      return { onderwerp: 'Thermodynamica', vraag: 'Hoeveel warmte (in J) is nodig om ' + m + ' g ' + st + ' ' + dT + ' K op te warmen? (c = ' + fmt(c) + ' J/(g·K))', ant: q, eenheid: 'J', stappen: ['q = c · m · ΔT', 'q = ' + fmt(c) + ' · ' + m + ' · ' + dT + ' = ' + fmt(q, 0) + ' J'] };
    }
    const q = Math.round(c * m * dT);
    return { onderwerp: 'Thermodynamica', vraag: 'Je geeft ' + q + ' J warmte aan ' + m + ' g ' + st + ' (c = ' + fmt(c) + ' J/(g·K)). Met hoeveel K stijgt de temperatuur?', ant: q / (c * m), eenheid: 'K', stappen: ['ΔT = q / (c · m)', 'ΔT = ' + q + ' / (' + fmt(c) + ' · ' + m + ') = ' + fmt(q / (c * m), 1) + ' K'] };
  },
  vorming() {
    const r = pick([
      { f: 'CH₄', vgl: 'CH₄ + 2 O₂ → CO₂ + 2 H₂O', c: 1, h: 2, o: 2 },
      { f: 'C₂H₆', vgl: 'C₂H₆ + 7/2 O₂ → 2 CO₂ + 3 H₂O', c: 2, h: 3, o: 3.5 },
      { f: 'C₃H₈', vgl: 'C₃H₈ + 5 O₂ → 3 CO₂ + 4 H₂O', c: 3, h: 4, o: 5 }]);
    const w = Math.random() < 0.6 ? 'H₂O(l)' : 'H₂O(g)';
    const dh = r.c * HF['CO₂'] + r.h * HF[w] - HF[r.f];
    return { onderwerp: 'Thermodynamica', vraag: 'Bereken ΔH° (kJ per mol ' + r.f + ') voor de verbranding ' + r.vgl.replace('H₂O', w) + '. ΔHf° (kJ/mol): ' + r.f + ' ' + fmt(HF[r.f], 2) + '; CO₂ ' + fmt(HF['CO₂'], 2) + '; ' + w + ' ' + fmt(HF[w], 2) + '; O₂ 0.', ant: dh, eenheid: 'kJ', tol: 0.005,
      stappen: ['ΔH° = Σ n·ΔHf°(producten) − Σ n·ΔHf°(reagentia)', 'ΔH° = ' + r.c + '·(' + fmt(HF['CO₂'], 2) + ') + ' + r.h + '·(' + fmt(HF[w], 2) + ') − (' + fmt(HF[r.f], 2) + ') − 0 = ' + fmt(dh, 1) + ' kJ', 'Negatief: de verbranding is exotherm.'] };
  },
  hess() {
    if (Math.random() < 0.5) {
      const f = pick([2, 3, 0.5]), dh = 25.9;
      const vgl = f === 2 ? 'H₂ + I₂ → 2 HI' : f === 3 ? '3/2 H₂ + 3/2 I₂ → 3 HI' : '¼ H₂ + ¼ I₂ → ½ HI';
      const om = Math.random() < 0.5;
      const ans = (om ? -1 : 1) * f * dh;
      return { onderwerp: 'Thermodynamica', vraag: 'Gegeven: ½ H₂ + ½ I₂ → HI, ΔH = +25,9 kJ. Wat is ΔH voor ' + (om ? vgl.split(' → ').reverse().join(' → ') : vgl) + '?', ant: ans, eenheid: 'kJ',
        stappen: ['Vermenigvuldig je de vergelijking met ' + fmt(f) + ', dan vermenigvuldig je ook ΔH: ' + fmt(f) + ' · 25,9 = ' + fmt(f * dh, 2) + ' kJ.', om ? 'Draai je de reactie om, dan verandert het teken: ' + fmt(ans, 2) + ' kJ.' : 'Het teken blijft: ' + fmt(ans, 2) + ' kJ.'] };
    }
    return { onderwerp: 'Thermodynamica', vraag: 'Gegeven: C + ½ O₂ → CO, ΔH = −110,5 kJ en CO + ½ O₂ → CO₂, ΔH = −283,0 kJ. Bereken met de wet van Hess ΔH voor C + O₂ → CO₂.', ant: -393.5, eenheid: 'kJ',
      stappen: ['Tel de twee vergelijkingen op: CO valt weg.', 'ΔH = −110,5 + (−283,0) = −393,5 kJ'] };
  },
  evenwicht() {
    const t = pick(['HI', 'NO2', 'NH3']);
    if (t === 'HI') {
      const h = rnd(0.01, 0.1, 0.01), i = rnd(0.01, 0.1, 0.01), hi = rnd(0.05, 0.5, 0.01), K = hi * hi / (h * i);
      return { onderwerp: 'Evenwichten', vraag: 'H₂ + I₂ ⇌ 2 HI. In evenwicht: [H₂] = ' + fmt(h) + ' mol/l, [I₂] = ' + fmt(i) + ' mol/l en [HI] = ' + fmt(hi) + ' mol/l. Bereken Kc.', ant: K, eenheid: '',
        stappen: ['Kc = [HI]² / ([H₂]·[I₂])', 'Kc = ' + fmt(hi) + '² / (' + fmt(h) + ' · ' + fmt(i) + ') = ' + fmt(K, 1)] };
    }
    if (t === 'NO2') {
      const a = rnd(0.01, 0.2, 0.01), b = rnd(0.01, 0.2, 0.01), K = b * b / a;
      return { onderwerp: 'Evenwichten', vraag: 'N₂O₄ ⇌ 2 NO₂. In evenwicht: [N₂O₄] = ' + fmt(a) + ' mol/l en [NO₂] = ' + fmt(b) + ' mol/l. Bereken Kc.', ant: K, eenheid: '',
        stappen: ['Kc = [NO₂]² / [N₂O₄]', 'Kc = ' + fmt(b) + '² / ' + fmt(a) + ' = ' + fmt(K, 4)] };
    }
    const n = rnd(0.1, 1, 0.1), h = rnd(0.1, 1, 0.1), nh = rnd(0.05, 0.5, 0.05), K = nh * nh / (n * h * h * h);
    return { onderwerp: 'Evenwichten', vraag: 'N₂ + 3 H₂ ⇌ 2 NH₃. In evenwicht: [N₂] = ' + fmt(n) + ', [H₂] = ' + fmt(h) + ' en [NH₃] = ' + fmt(nh) + ' mol/l. Bereken Kc.', ant: K, eenheid: '',
      stappen: ['Kc = [NH₃]² / ([N₂]·[H₂]³)', 'Kc = ' + fmt(nh) + '² / (' + fmt(n) + ' · ' + fmt(h) + '³) = ' + fmt(K, 4)] };
  },
  deltan() {
    const r = pick([['N₂O₄(g) ⇌ 2 NO₂(g)', 1], ['N₂(g) + 3 H₂(g) ⇌ 2 NH₃(g)', -2], ['H₂(g) + I₂(g) ⇌ 2 HI(g)', 0], ['CaCO₃(s) ⇌ CaO(s) + CO₂(g)', 1], ['2 SO₂(g) + O₂(g) ⇌ 2 SO₃(g)', -1], ['PCl₅(g) ⇌ PCl₃(g) + Cl₂(g)', 1]]);
    return { onderwerp: 'Evenwichten', vraag: 'Geef Δn voor Kp = Kc·(RT)^Δn bij ' + r[0] + '.', ant: r[1], eenheid: '', exact: true,
      stappen: ['Δn = (mol gas producten) − (mol gas reagentia); vaste stoffen tellen niet mee.', 'Δn = ' + fmt(r[1])] };
  },
  kinetiek() {
    const s = pick(['thalf', 'eerste', 'nulde', 'orde']);
    if (s === 'thalf') {
      const k = rnd(0.01, 0.5, 0.01);
      return { onderwerp: 'Kinetiek', vraag: 'Een eerste-ordereactie heeft k = ' + fmt(k) + ' s⁻¹. Bereken de halveringstijd (in s).', ant: 0.693 / k, eenheid: 's', stappen: ['Eerste orde: t½ = 0,693 / k', 't½ = 0,693 / ' + fmt(k) + ' = ' + fmt(0.693 / k, 2) + ' s', 'Bij eerste orde hangt t½ niet af van [A]₀.'] };
    }
    if (s === 'eerste') {
      const a0 = rnd(0.1, 2, 0.1), k = rnd(0.01, 0.2, 0.01), t = rnd(5, 60, 5), a = a0 * Math.exp(-k * t);
      return { onderwerp: 'Kinetiek', vraag: 'Eerste orde: [A]₀ = ' + fmt(a0) + ' mol/l, k = ' + fmt(k) + ' s⁻¹. Bereken [A] na ' + t + ' s (in mol/l).', ant: a, eenheid: 'mol/l', stappen: ['ln[A] = ln[A]₀ − k·t, dus [A] = [A]₀ · e^(−k·t)', '[A] = ' + fmt(a0) + ' · e^(−' + fmt(k) + '·' + t + ') = ' + fmt(a, 4) + ' mol/l'] };
    }
    if (s === 'nulde') {
      const a0 = rnd(0.5, 2, 0.1), k = rnd(0.001, 0.01, 0.001), t = rnd(10, 100, 10);
      const a = a0 - k * t;
      if (a <= 0) return null;
      return { onderwerp: 'Kinetiek', vraag: 'Nulde orde: [A]₀ = ' + fmt(a0) + ' mol/l, k = ' + fmt(k) + ' mol/(l·s). Bereken [A] na ' + t + ' s (in mol/l).', ant: a, eenheid: 'mol/l', stappen: ['Nulde orde: [A] = [A]₀ − k·t', '[A] = ' + fmt(a0) + ' − ' + fmt(k) + '·' + t + ' = ' + fmt(a, 3) + ' mol/l'] };
    }
    const o = pick([0, 1, 2]), f = pick([2, 3]);
    return { onderwerp: 'Kinetiek', vraag: 'Methode van de beginsnelheden: als je [A] ' + (f === 2 ? 'verdubbelt' : 'verdrievoudigt') + ' (de rest blijft gelijk), ' + (o === 0 ? 'blijft de beginsnelheid gelijk' : 'wordt de beginsnelheid ' + Math.pow(f, o) + ' keer zo groot') + '. Wat is de orde ten opzichte van A?', ant: o, eenheid: '', exact: true,
      stappen: [f + '^x = ' + Math.pow(f, o) + ', dus x = ' + o + '.', 'De orde volgt uit het experiment, niet uit het voorgetal in de reactievergelijking.'] };
  },
  sigma() {
    const l = [['methaan', 'C'], ['ethaan', 'CC'], ['etheen', 'C=C'], ['ethyn', 'C#C'], ['propeen', 'CC=C'], ['propyn', 'CC#C'], ['1,3-butadieen', 'C=CC=C'], ['methanal', 'C=O'], ['ethanal', 'CC=O'], ['ethaannitril', 'CC#N'], ['koolstofdioxide', 'O=C=O'], ['ethaanzuur', 'CC(=O)O'], ['propanon', 'CC(C)=O']];
    const [n, s] = pick(l), g = Chem.smilesGraph(s);
    const val = { C: 4, O: 2, N: 3 }, sum = g.atoms.map(() => 0);
    g.bonds.forEach(b => { sum[b.a] += b.o; sum[b.b] += b.o; });
    const H = g.atoms.reduce((t, a, i) => t + Math.max(0, (val[a.el] || 0) - sum[i]), 0);
    const pi = g.bonds.reduce((t, b) => t + (b.o - 1), 0), sig = g.bonds.length + H;
    const vraagPi = Math.random() < 0.4;
    return { onderwerp: 'Hybridisatie', vraag: 'Hoeveel ' + (vraagPi ? 'π' : 'σ') + '-bindingen heeft ' + n + '?', ant: vraagPi ? pi : sig, eenheid: '', exact: true, smi: s, label: n,
      stappen: ['Elke binding bevat één σ-binding; een dubbele binding heeft daarnaast 1 π, een drievoudige 2 π. Vergeet de C–H-bindingen niet (' + H + ' H-atomen).', n + ': ' + sig + ' σ en ' + pi + ' π.'] };
  }
};
const MCREK = [
  { onderwerp: 'Evenwichten', v: 'N₂O₄(g) ⇌ 2 NO₂(g). Je verhoogt de druk. Wat gebeurt er?', o: ['Het evenwicht verschuift naar links', 'Het evenwicht verschuift naar rechts', 'Er verandert niets'], j: 0, u: 'Hogere druk → naar de kant met het minst aantal gasdeeltjes: links (1 mol gas tegenover 2).' },
  { onderwerp: 'Evenwichten', v: 'N₂ + 3 H₂ ⇌ 2 NH₃ is exotherm. Je verhoogt de temperatuur. Wat gebeurt er?', o: ['Het evenwicht verschuift naar links', 'Het evenwicht verschuift naar rechts', 'Er verandert niets'], j: 0, u: 'Hogere T → naar de endotherme kant. Hier is dat de terugreactie: naar links.' },
  { onderwerp: 'Evenwichten', v: 'Je voegt een katalysator toe aan een evenwichtsmengsel. Wat gebeurt er met de ligging van het evenwicht?', o: ['Er verandert niets aan de ligging', 'Het evenwicht verschuift naar rechts', 'Het evenwicht verschuift naar links'], j: 0, u: 'Een katalysator versnelt heen- en terugreactie evenveel: het evenwicht stelt sneller in, maar de ligging verandert niet.' },
  { onderwerp: 'Evenwichten', v: 'Je voegt een inert gas toe (bij constant volume). Wat gebeurt er?', o: ['Er verandert niets', 'Naar de kant met minst gasdeeltjes', 'Naar de kant met meeste gasdeeltjes'], j: 0, u: 'Een inert gas heeft geen effect op de ligging van het evenwicht.' },
  { onderwerp: 'Evenwichten', v: 'Q is kleiner dan K. In welke richting verloopt de reactie?', o: ['Naar rechts (meer product)', 'Naar links (meer reagens)', 'Ze is in evenwicht'], j: 0, u: 'Q < K: er is te weinig product, de reactie loopt naar rechts tot Q = K.' },
  { onderwerp: 'Evenwichten', v: 'Q is groter dan K. In welke richting verloopt de reactie?', o: ['Naar links (meer reagens)', 'Naar rechts (meer product)', 'Ze is in evenwicht'], j: 0, u: 'Q > K: er is te veel product, de reactie loopt naar links tot Q = K.' },
  { onderwerp: 'Evenwichten', v: 'CaCO₃(s) ⇌ CaO(s) + CO₂(g). Wat is de uitdrukking voor Kc?', o: ['Kc = [CO₂]', 'Kc = [CaO]·[CO₂] / [CaCO₃]', 'Kc = [CaCO₃] / [CO₂]'], j: 0, u: 'Vaste stoffen en zuivere vloeistoffen tellen als 1 en staan niet in de uitdrukking.' },
  { onderwerp: 'Thermodynamica', v: 'ΔH < 0 en ΔS > 0. Is de reactie spontaan?', o: ['Altijd spontaan', 'Nooit spontaan', 'Hangt af van de temperatuur'], j: 0, u: 'ΔG = ΔH − TΔS is dan altijd negatief: altijd spontaan (aflopend).' },
  { onderwerp: 'Thermodynamica', v: 'ΔH > 0 en ΔS < 0. Is de reactie spontaan?', o: ['Nooit spontaan', 'Altijd spontaan', 'Hangt af van de temperatuur'], j: 0, u: 'ΔG = ΔH − TΔS is dan altijd positief: nooit spontaan.' },
  { onderwerp: 'Thermodynamica', v: 'ΔH < 0 en ΔS < 0. Is de reactie spontaan?', o: ['Hangt af van de temperatuur', 'Altijd spontaan', 'Nooit spontaan'], j: 0, u: 'Gemengde tekens: ΔG hangt af van T (omkeerbare reactie). Hier spontaan bij lage T.' },
  { onderwerp: 'Thermodynamica', v: 'Welk systeem wisselt wél warmte en arbeid uit, maar geen massa?', o: ['Gesloten systeem', 'Open systeem', 'Geïsoleerd systeem'], j: 0, u: 'Open: massa + warmte + arbeid. Gesloten: warmte + arbeid. Geïsoleerd: niets.' },
  { onderwerp: 'Thermodynamica', v: 'Wat is de vormingsenthalpie van O₂(g)?', o: ['0 kJ/mol', '−393,5 kJ/mol', 'Hangt af van de reactie'], j: 0, u: 'ΔHf° van een element in zijn stabielste vorm is 0 (O₂, grafiet, H₂…). O₃ is níet 0.' },
  { onderwerp: 'Kinetiek', v: 'Welke grafiek is een rechte bij een eerste-ordereactie?', o: ['ln[A] tegen t', '[A] tegen t', '1/[A] tegen t'], j: 0, u: '0e orde: [A] tegen t. 1e orde: ln[A] tegen t (helling −k). 2e orde: 1/[A] tegen t (helling +k).' },
  { onderwerp: 'Kinetiek', v: 'Wat is de eenheid van k bij een tweede-ordereactie?', o: ['l/(mol·s)', 's⁻¹', 'mol/(l·s)'], j: 0, u: 'Eenheid k = (l/mol)^(orde−1)/s. Orde 2: l/(mol·s).' },
  { onderwerp: 'Kinetiek', v: 'Welke stap bepaalt de snelheid van een reactie met meerdere stappen?', o: ['De traagste stap', 'De snelste stap', 'De eerste stap'], j: 0, u: 'De traagste stap is snelheidsbepalend.' },
  { onderwerp: 'Hybridisatie', v: 'Welke hybridisatie heeft C in ethyn (HC≡CH)?', o: ['sp', 'sp²', 'sp³'], j: 0, u: 'Drievoudige binding: sp, 180°, lineair (3σ + 2π in het molecule).' },
  { onderwerp: 'Hybridisatie', v: 'Welke hybridisatie heeft N in NH₃?', o: ['sp³', 'sp²', 'sp'], j: 0, u: 'Vuistregel: 3 gebonden atomen + 1 vrij doublet = 4 → sp³.' },
  { onderwerp: 'Hybridisatie', v: 'Welke hybridisatie heeft B in BF₃?', o: ['sp²', 'sp³', 'sp'], j: 0, u: '3 gebonden atomen + 0 vrije doubletten = 3 → sp² (vlak, 120°).' },
  { onderwerp: 'Hybridisatie', v: 'Welke hybridisatie heeft Be in BeCl₂?', o: ['sp', 'sp²', 'sp³'], j: 0, u: '2 gebonden atomen + 0 vrije doubletten = 2 → sp (lineair).' },
  { onderwerp: 'Hybridisatie', v: 'Wat is de elektronenconfiguratie van zuurstof (Z = 8)?', o: ['1s² 2s² 2p⁴', '1s² 2s² 2p⁶', '1s² 2s⁴ 2p²'], j: 0, u: 'Volg de diagonaalregel: 1s, 2s, 2p. 8 elektronen: 1s² 2s² 2p⁴.' },
  { onderwerp: 'Hybridisatie', v: 'Wat is de elektronenconfiguratie van natrium (Z = 11)?', o: ['1s² 2s² 2p⁶ 3s¹', '1s² 2s² 2p⁷', '1s² 2s² 2p⁶ 3p¹'], j: 0, u: '1s² 2s² 2p⁶ 3s¹: het 11e elektron gaat naar 3s.' },
  { onderwerp: 'Hybridisatie', v: 'Een π-binding is…', o: ['zijdelingse overlap boven en onder de as, niet draaibaar', 'frontale overlap op de as, vrij draaibaar', 'altijd sterker dan een σ-binding'], j: 0, u: 'π: parallelle overlap, zwakker dan σ, geen vrije draaibaarheid; ontstaat pas na een σ-binding.' }
];
function rekenen(root) {
  const s = stat();
  root.innerHTML = '<div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="pill" id="rxScore">' + s.ok + ' / ' + s.n + ' juist</span><span class="mute" style="font-size:14px">Getallen en formules uit de syllabus Chemisch rekenen. Typ een komma of een punt, allebei goed.</span></div><div id="rxQ"></div>';
  nieuweRek();
}
function nieuweRek() {
  const box = $('#rxQ'); if (!box) return;
  if (Math.random() < 0.35) {
    const q = pick(MCREK), opt = shuffle(q.o.map((t, i) => ({ t, i })));
    box.innerHTML = '<p class="mute" style="margin-bottom:4px">' + esc(q.onderwerp) + '</p><h2 style="font-size:20px">' + esc(q.v) + '</h2><div class="choice">' + opt.map((o, i) => '<button type="button" data-c="' + o.i + '"><span class="k">' + (i + 1) + '</span>' + esc(o.t) + '</button>').join('') + '</div><div id="rxFb"></div>';
    $$('.choice button', box).forEach(b => { b.onclick = () => {
      const ok = +b.dataset.c === q.j;
      $$('.choice button', box).forEach(x => { x.disabled = true; if (+x.dataset.c === q.j) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
      rekFb(ok, ok ? 'Juist!' : 'Niet juist. Het antwoord is: ' + q.o[q.j] + '.', '<p>' + esc(q.u) + '</p>');
    }; });
    return;
  }
  let q = null; for (let t = 0; t < 10 && !q; t++) q = REK[pick(Object.keys(REK))]();
  box.innerHTML = '<p class="mute" style="margin-bottom:4px">' + esc(q.onderwerp) + '</p><h2 style="font-size:20px">' + esc(q.vraag) + '</h2>' + (q.smi ? '<div class="molbox" style="min-height:110px;max-width:360px">' + mol(q.smi, q.label, 32) + '</div>' : '') +
    '<form id="rxF2" class="row" style="margin-top:10px"><label for="rxIn">Antwoord' + (q.eenheid ? ' (' + esc(q.eenheid) + ')' : '') + ':</label><input type="text" id="rxIn" inputmode="decimal" autocomplete="off" style="width:180px"><button class="p" id="rxGo">Controleer</button><button type="button" id="rxWeet">Toon de oplossing</button></form><div id="rxFb"></div>';
  const done = (ok, gegeven) => {
    $('#rxIn').disabled = true; $('#rxGo').disabled = true; $('#rxWeet').disabled = true;
    rekFb(ok, ok ? 'Juist!' : (gegeven == null ? 'Oplossing' : 'Niet juist.') + ' Het antwoord is ' + fmt(q.ant, q.exact ? 0 : 3) + (q.eenheid ? ' ' + q.eenheid : '') + '.', '<ol>' + q.stappen.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>');
  };
  $('#rxF2').onsubmit = e => {
    e.preventDefault();
    const raw = $('#rxIn').value.trim().replace(/\s/g, '').replace('−', '-').replace(',', '.').replace(/·10\^?/, 'e').replace(/[x×]10\^?/, 'e');
    if (!raw) { A.toast('Typ eerst een getal.'); return; }
    const v = parseFloat(raw);
    if (!isFinite(v)) { A.toast('Dat is geen getal. Gebruik bv. 12,5 of 1,2e-3.'); return; }
    const tol = q.exact ? 1e-9 : Math.max(Math.abs(q.ant) * (q.tol || 0.02), 1e-12);
    done(Math.abs(v - q.ant) <= tol, v);
  };
  $('#rxWeet').onclick = () => done(false, null);
  setTimeout(() => $('#rxIn').focus(), 0);
}
function rekFb(ok, titel, body) {
  $('#rxFb').innerHTML = '<div class="fb ' + (ok ? 'ok' : 'bad') + '" role="status"><div class="t"><span aria-hidden="true">' + (ok ? '✓' : '✗') + '</span> ' + esc(titel) + '</div>' + body + '<p style="margin-bottom:0"><button type="button" class="p" id="rxNx">Volgende opgave</button></p></div>';
  $('#rxNx').onclick = nieuweRek; $('#rxNx').focus();
  score(ok);
}
A.reac = { load, REK, MCREK, POLY, routes, graphOf, get DATA() { return DATA; } };
})(window);

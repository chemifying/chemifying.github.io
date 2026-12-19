/* ontdek.js – Ontdekken: chemische encyclopedie (#encyclopedie), 3D-viewer (#3d) en interactief periodiek systeem (#periodiek). */
(function (G) {
'use strict';
const A = G.App, Chem = G.Chem, Lab = G.Lab, M3 = G.Mol3D, EL = G.ELEMENTS;
const V = A.views, $ = A.$, $$ = A.$$, esc = A.esc;

/* ---------- extra bekende stoffen die niet in de oefendatabank zitten (namen via de naamgevingsmotor) ---------- */
const EXTRA = ['C1CCCCC1', 'C=CC', 'C1=CC=CC=C1', 'ClCCl', 'ClC(Cl)Cl', 'ClC(Cl)(Cl)Cl', 'CO', 'CCC(C)=O', 'CC(=O)OCCC(C)C', 'CCC#N'];
let extras = null;
A.extraMols = function () {
  if (extras) return extras;
  extras = [];
  EXTRA.forEach((s, i) => {
    try {
      const g = Chem.smilesGraph(s); const p = Chem.layout(g.atoms, g.bonds); g.atoms.forEach((a, k) => { a.x = p[k].x; a.y = p[k].y; });
      const nm = Chem.nameDrawing(g); if (!nm.ok) return;
      if (A.M.some(m => m.namen.voorkeur === nm.voorkeur)) return;
      const pr = Chem.prepare(g);
      extras.push({ id: 'x' + i, extra: true, smiles: s, g, namen: { voorkeur: nm.voorkeur, aanvaard: nm.aanvaard || [], triviaal: nm.triviaal || [], radicofunctioneel: nm.radicofunctioneel || [] }, hoofdgroep: Lab.mainGroupId(g), formule: Chem.formula(pr), massa: Chem.mass(pr), uitleg: nm.uitleg || [], tags: [] });
    } catch (e) { console.warn(e); }
  });
  return extras;
};
A.allMols = () => A.M.concat(A.extraMols());
A.molById = id => A.byId[id] || A.extraMols().find(m => m.id === id);
const nameOf = m => m.extra ? m.namen.voorkeur : A.prefName(m);
const fmtF = f => String(f).replace(/(\d+)/g, '<sub>$1</sub>');
const prettyF = m => { try { return Chem.formula(Chem.prepare(m.g)); } catch (e) { return m.formule; } };
const num = x => String(x).replace('.', ',');

/* ================= encyclopedie ================= */
const FAMS = [['', 'Alles'], ['kw', 'Koolwaterstoffen'], ['hal', 'Halogeen'], ['o', 'Zuurstof'], ['n', 'Stikstof'], ['s', 'Zwavel'], ['ar', 'Aromaten'], ['bekend', '★ Bekende stoffen']];
const FAMOF = hg => { const r = A.ROW[hg]; return r ? r.fam : (hg === 'benzeen1' ? 'ar' : ''); };
let encState = { q: '', fam: '', n: 48 };
V.encyclopedie = function (main, arg) {
  if (arg) return encDetail(main, arg);
  main.innerHTML = `<div class="sect-h" style="margin-top:6px"><div><span class="eyebrow">Ontdekken</span><h1 style="margin:.3em 0 .1em">Chemische encyclopedie</h1><p class="mute" style="margin:0">${A.allMols().length} verbindingen met naam, formule, structuur, functionele groepen, eigenschappen en toepassingen.</p></div></div>
  <div class="panel" style="display:flex;flex-direction:column;gap:10px;margin:14px 0">
   <label for="encQ" class="sr">Zoek een verbinding</label>
   <input type="search" id="encQ" placeholder="Zoek op naam of formule, bv. ethanol, azijnzuur of C3H6O" value="${esc(encState.q)}" autocomplete="off" spellcheck="false" style="width:100%">
   <div class="row" role="group" aria-label="Filter op stofklasse">${FAMS.map(([k, l]) => `<button type="button" class="seg1" data-fam="${k}" aria-pressed="${encState.fam === k}">${l}</button>`).join('')}</div>
  </div>
  <p class="mute" id="encN" role="status" style="margin:6px 0"></p>
  <div class="enc-grid" id="encG"></div>
  <div class="row" style="justify-content:center;margin-top:16px"><button type="button" id="encMore" hidden>Meer tonen</button></div>`;
  const list = () => {
    const q = Chem.deacc(encState.q.trim().toLowerCase()).replace(/\s+/g, '');
    return A.allMols().filter(m => {
      if (encState.fam === 'bekend') { if (!Lab.feit(m)) return false; }
      else if (encState.fam && FAMOF(m.hoofdgroep) !== encState.fam) return false;
      if (!q) return true;
      const names = [m.namen.voorkeur].concat(m.namen.aanvaard, m.namen.triviaal, m.namen.radicofunctioneel).map(n => Chem.deacc(n.toLowerCase()).replace(/\s+/g, ''));
      return names.some(n => n.includes(q)) || String(m.formule).toLowerCase() === q.toLowerCase();
    }).sort((a, b) => (Lab.feit(b) ? 1 : 0) - (Lab.feit(a) ? 1 : 0) || a.atomen?.length - b.atomen?.length || 0);
  };
  function render() {
    const L = list();
    $('#encN').textContent = L.length ? L.length + ' verbinding' + (L.length === 1 ? '' : 'en') + (encState.q ? ' gevonden' : '') : 'Geen verbinding gevonden. Probeer een andere schrijfwijze (bv. zonder plaatsnummers).';
    $('#encG').innerHTML = L.slice(0, encState.n).map(m => `<a class="card enc-card" href="#encyclopedie/${m.id}"><span class="mb" aria-hidden="true">${Chem.svg(m.g, { scale: 22, stroke: 1.8 })}</span><b>${esc(nameOf(m))}</b><small>${fmtF(m.formule)} · ${esc((Lab.KLAS[m.hoofdgroep] || [A.KLASLABEL[m.hoofdgroep] || m.hoofdgroep])[0])}${Lab.feit(m) ? ' · ★' : ''}</small></a>`).join('');
    $('#encMore').hidden = L.length <= encState.n;
  }
  render();
  let tm = 0;
  $('#encQ').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { encState.q = e.target.value; encState.n = 48; render(); }, 120); };
  $$('[data-fam]', main).forEach(b => b.onclick = () => { encState.fam = b.dataset.fam; encState.n = 48; $$('[data-fam]', main).forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); });
  $('#encMore').onclick = () => { encState.n += 48; render(); };
};
function encDetail(main, id) {
  const m = A.molById(id);
  if (!m) { main.innerHTML = '<p>Deze verbinding bestaat niet (meer). <a href="#encyclopedie">Terug naar de encyclopedie</a></p>'; return; }
  const klas = Lab.KLAS[m.hoofdgroep] || [A.KLASLABEL[m.hoofdgroep] || m.hoofdgroep, '', ''];
  const f = Lab.feit(m), d = Lab.derived(m.g), gr = Lab.groupsOf(m.g);
  const ook = [].concat(m.namen.aanvaard, m.namen.triviaal, m.namen.radicofunctioneel).filter(x => x !== nameOf(m));
  const t = v => v === null || v === undefined ? '–' : num(v) + ' °C';
  main.innerHTML = `<p style="margin:0 0 6px"><a href="#encyclopedie">← Encyclopedie</a></p>
  <span class="eyebrow" style="background:color-mix(in srgb,${Lab.colorOf(m.hoofdgroep)} 16%,transparent);color:${Lab.colorOf(m.hoofdgroep)}">${esc(klas[0])}</span>
  <h1 style="margin:.35em 0 .15em;overflow-wrap:anywhere">${esc(nameOf(m))}</h1>
  ${ook.length ? '<p class="mute" style="margin:0 0 10px">Ook: ' + ook.map(esc).join(' · ') + '</p>' : ''}
  <div class="enc-detail">
   <div style="display:grid;gap:12px">
    <div class="molbox" style="min-height:220px">${A.molSvg(m, { aria: 'Structuurformule van ' + nameOf(m), color: false })}</div>
    <div id="encV" aria-label="3D-model"></div>
   </div>
   <div style="display:grid;gap:12px;align-content:start">
    <div class="card"><dl class="dl">
     <dt>Molecuulformule</dt><dd style="font-size:20px">${esc(prettyF(m))}</dd>
     <dt>Molaire massa</dt><dd>${num(m.massa)} g/mol</dd>
     <dt>Functionele groep(en)</dt><dd>${Lab.chips(gr)}</dd>
     <dt>Waterstofbruggen</dt><dd>${d.hbruggen ? 'ja, kan H-bruggen vormen (' + d.hbd + ' H op O/N)' : d.hba ? 'geen onderling, wel met water (O/N als acceptor)' : 'nee'}</dd>
     ${f ? `<dt>Smeltpunt</dt><dd>${t(f[0])}</dd><dt>Kookpunt</dt><dd>${t(f[1])}</dd><dt>Bij 25 °C</dt><dd>${esc(f[2])}</dd><dt>Oplosbaar in water</dt><dd>${esc(f[3])}</dd>` : ''}
    </dl></div>
    ${f ? '<div class="card"><b>Toepassing en weetje</b><p style="margin:.4em 0 0">' + esc(f[4]) + '</p></div>' : ''}
    <div class="card"><b>Eigenschappen van ${esc(klas[0].toLowerCase())}</b><p style="margin:.4em 0">${esc(klas[1] || '')}</p>${klas[2] ? '<p style="margin:0" class="mute"><b>Toepassingen:</b> ' + esc(klas[2]) + '</p>' : ''}</div>
    ${m.uitleg && m.uitleg.length ? '<details class="card"><summary><b>Hoe kom je aan deze naam?</b></summary><ol style="margin:.5em 0 0">' + m.uitleg.map(u => '<li>' + esc(u.replace(/^Stap \d+: /, '')) + '</li>').join('') + '</ol></details>' : ''}
    <div class="row">${m.extra ? '' : '<button type="button" class="p" id="encPr">Oefen ' + esc(klas[0].toLowerCase()) + '</button>'}<button type="button" id="encPg">Open in de playground</button><a class="cta2" style="padding:9px 14px;font-size:15px" href="#3d/${m.id}">Grote 3D-weergave</a></div>
   </div>
  </div>
  <p class="mute" style="font-size:13px;margin-top:14px">Smelt- en kookpunten bij 1 atm, afgerond. Het 3D-model is berekend met een eenvoudig krachtveld (bindingslengtes en VSEPR-hoeken) en is een benadering.</p>`;
  const v = M3.viewer($('#encV')); v.setGraph(m.g, nameOf(m));
  A.onGame && A.onGame({ kind: 'view3d', id: m.id });
  const pr = $('#encPr'); if (pr) pr.onclick = () => { const pool = A.M.filter(x => x.hoofdgroep === m.hoofdgroep); A.startSession('klasse', { pool, ignoreNiveau: true, titel: 'Oefen: ' + klas[0] }); };
  $('#encPg').onclick = () => { A.tekenGraph = { atoms: m.g.atoms.map(a => ({ el: a.el, x: a.x, y: a.y, charge: a.charge || 0 })), bonds: m.g.bonds.map(b => ({ a: b.a, b: b.b, o: b.o })) }; location.hash = '#playground'; };
}

/* ================= 3D-viewer ================= */
const POP = ['methaan', 'ethanol', 'benzeen', 'cyclohexaan', 'propanon', 'ethaanzuur', 'ethylethanoaat', '2-methylpropaan', 'aniline', '1,3-butadieen', 'naftaleen', 'ethyn'];
V['3d'] = function (main, arg) {
  const all = A.allMols();
  const byName = n => all.find(m => m.namen.voorkeur === n || m.namen.triviaal.includes(n) || m.namen.aanvaard.includes(n));
  let m = (arg && A.molById(arg)) || byName('ethanol') || all[0];
  main.innerHTML = `<span class="eyebrow">Ontdekken</span><h1 style="margin:.3em 0 .2em">3D-moleculeviewer</h1><p class="mute" style="margin:0 0 14px">Draai, zoom en klik op atomen en bindingen. Werkt met de muis, met je vingers en met het toetsenbord (pijltjes, + en −, N).</p>
  <div class="big2">
   <div id="v3" style="min-height:360px"></div>
   <div style="display:grid;gap:12px;align-content:start">
    <div class="card"><label for="v3q"><b>Kies een molecule</b></label><div class="row" style="margin-top:6px"><input type="search" id="v3q" list="v3l" placeholder="bv. propanon" style="flex:1" autocomplete="off"><button type="button" id="v3go" class="p">Toon</button></div>
     <datalist id="v3l">${all.slice(0, 1400).map(x => '<option value="' + esc(nameOf(x)) + '">').join('')}</datalist>
     <div class="chips" style="margin-top:10px">${POP.map(byName).filter(Boolean).map(x => `<button type="button" class="pill" data-v3="${x.id}" style="min-height:34px;padding:2px 12px">${esc(nameOf(x))}</button>`).join('')}</div>
     <p class="err" id="v3e" role="alert" style="margin:.5em 0 0"></p></div>
    <div class="card" id="v3i" aria-live="polite"></div>
    <div class="card"><b>Legende</b><div class="chips" style="margin-top:6px">${['C', 'H', 'O', 'N', 'S', 'F', 'Cl', 'Br', 'I'].map(e => `<span><span aria-hidden="true" style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${M3.CPK[e]};border:1px solid rgba(0,0,0,.2);vertical-align:-1px;margin-right:5px"></span>${e} ${M3.NAAM[e]}</span>`).join('')}</div></div>
   </div>
  </div>`;
  const v = M3.viewer($('#v3'));
  const show = x => {
    m = x; v.setGraph(m.g, nameOf(m));
    const mol = v.mol;
    $('#v3i').innerHTML = `<div class="mute" style="font-size:13px">Getoond</div><div class="pg-name" style="font-size:24px">${esc(nameOf(m))}</div><dl class="dl" style="margin-top:8px"><dt>Formule</dt><dd>${esc(M3.formula(mol))}</dd><dt>Molaire massa</dt><dd>${num(m.massa)} g/mol</dd><dt>Atomen</dt><dd>${mol.atoms.length} (waarvan ${mol.atoms.filter(a => a.el === 'H').length} H)</dd><dt>Groepen</dt><dd>${Lab.chips(Lab.groupsOf(m.g))}</dd></dl><p style="margin:.6em 0 0"><a href="#encyclopedie/${m.id}">Meer in de encyclopedie →</a></p>`;
    if (location.hash !== '#3d/' + m.id) history.replaceState(null, '', '#3d/' + m.id);
    A.onGame && A.onGame({ kind: 'view3d', id: m.id });
  };
  show(m);
  const go = () => {
    const q = Chem.deacc(Chem.basicNorm($('#v3q').value)); if (!q) return;
    const hit = all.find(x => [x.namen.voorkeur].concat(x.namen.aanvaard, x.namen.triviaal).some(n => Chem.deacc(Chem.basicNorm(n)) === q)) || all.find(x => Chem.deacc(Chem.basicNorm(x.namen.voorkeur)).includes(q));
    $('#v3e').textContent = hit ? '' : 'Die naam vond ik niet. Kies een naam uit de lijst of teken je molecule in de playground.';
    if (hit) show(hit);
  };
  $('#v3go').onclick = go; $('#v3q').onkeydown = e => { if (e.key === 'Enter') go(); };
  $$('[data-v3]', main).forEach(b => b.onclick = () => show(A.molById(b.dataset.v3)));
};

/* ================= periodiek systeem ================= */
let ptSel = 6, ptCat = '';
V.periodiek = function (main) {
  const L = EL.list;
  const cell = e => `<button type="button" class="el${ptCat && e.cat !== ptCat ? ' dim' : ''}${EL.ORG.has(e.sym) ? ' org' : ''}" data-z="${e.z}" style="--c:${EL.CAT[e.cat][1]};grid-column:${e.f ? (e.z >= 89 ? e.z - 89 + 3 : e.z - 57 + 3) : e.groep};grid-row:${e.f ? (e.z >= 89 ? 10 : 9) : e.periode}" aria-pressed="${e.z === ptSel}" aria-label="${e.z} ${e.naam} (${e.sym})"><span>${e.z}</span><b>${e.sym}</b><span class="nm">${e.naam.length > 9 ? e.naam.slice(0, 8) + '.' : e.naam}</span></button>`;
  main.innerHTML = `<span class="eyebrow">Ontdekken</span><h1 style="margin:.3em 0 .2em">Periodiek systeem</h1><p class="mute" style="margin:0 0 8px">Klik op een element voor zijn gegevens en elektronenschillen. Elementen met een kader komen veel voor in de organische chemie.</p>
  <div class="pt-legend" role="group" aria-label="Filter op soort element"><button type="button" data-cat="" aria-pressed="${!ptCat}" style="--c:var(--mute)">Alle</button>${Object.entries(EL.CAT).map(([k, [n, c]]) => `<button type="button" data-cat="${k}" aria-pressed="${ptCat === k}" style="--c:${c}">${n}</button>`).join('')}</div>
  <div class="card" id="ptInfo" aria-live="polite" style="margin-bottom:12px"></div>
  <div class="pt-wrap"><div class="pt" style="grid-template-rows:repeat(7,auto) 14px auto auto">${L.map(cell).join('')}
   <div style="grid-column:3;grid-row:6;display:grid;place-items:center;font-size:11px;color:var(--mute)" aria-hidden="true">57–71</div><div style="grid-column:3;grid-row:7;display:grid;place-items:center;font-size:11px;color:var(--mute)" aria-hidden="true">89–103</div></div></div>`;
  const info = () => {
    const e = L[ptSel - 1], sh = e.schillen;
    const R = [26, 40, 54, 68, 80, 90, 98].slice(0, sh.length);
    const sc = sh.length > 5 ? 0.92 : 1;
    const svg = `<svg class="bohr" viewBox="0 0 190 190" role="img" aria-label="Bohrmodel van ${e.naam}: ${sh.join(', ')} elektronen per schil"><circle cx="95" cy="95" r="13" fill="${EL.CAT[e.cat][1]}"/><text x="95" y="99" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">${e.sym}</text>${sh.map((n, k) => { const r = R[k] * sc; let dots = ''; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; dots += `<circle class="e" cx="${(95 + r * Math.cos(a)).toFixed(1)}" cy="${(95 + r * Math.sin(a)).toFixed(1)}" r="${n > 18 ? 2.2 : 3}"/>`; } return `<circle class="sh" cx="95" cy="95" r="${r}"/><g class="spin" style="--d:${6 + k * 3}s;${k % 2 ? 'animation-direction:reverse' : ''}">${dots}</g>`; }).join('')}</svg>`;
    $('#ptInfo').innerHTML = `<div class="el-info">${svg}<div><div class="row" style="gap:12px;align-items:baseline"><span style="font-family:var(--font-h);font-size:46px;font-weight:700;line-height:1;color:${EL.CAT[e.cat][1]}">${e.sym}</span><span><b style="font-size:22px">${esc(e.naam)}</b><br><span class="mute">${EL.CAT[e.cat][0]}</span></span></div>
     <dl class="dl" style="margin-top:10px"><dt>Atoomnummer</dt><dd>${e.z} (${e.z} protonen${e.z ? ', ' + e.z + ' elektronen' : ''})</dd><dt>Atoommassa</dt><dd>${num(e.massa)}${/\[/.test(e.massa) ? ' (massagetal stabielste isotoop)' : ' u'}</dd><dt>Plaats</dt><dd>periode ${e.periode}${e.f ? ', ' + (e.z >= 89 ? 'actiniden' : 'lanthaniden') : ', groep ' + e.groep}</dd><dt>Elektronenconfiguratie</dt><dd>${e.cfg}${e.voorspeld ? ' (voorspeld)' : ''}</dd><dt>Elektronen per schil</dt><dd>${sh.join(' – ')}</dd><dt>Elektronegativiteit</dt><dd>${e.en === null ? '–' : num(e.en) + ' (Pauling)'}</dd></dl>
     ${EL.ORG.has(e.sym) ? '<p class="mute" style="margin:.5em 0 0">Komt voor in organische verbindingen' + ({ C: ': 4 bindingen (vierwaardig).', H: ': 1 binding.', O: ': 2 bindingen (alcohol, ether, carbonyl …).', N: ': 3 bindingen (amine, amide, nitril).', S: ': 2 bindingen (thiol, sulfide).', F: ': 1 binding (halogeen).', Cl: ': 1 binding (halogeen).', Br: ': 1 binding (halogeen).', I: ': 1 binding (halogeen).', P: ' (bv. in DNA en ATP).' }[e.sym] || '.') + '</p>' : ''}</div></div>`;
  };
  info();
  $$('.el', main).forEach(b => b.onclick = () => { ptSel = +b.dataset.z; $$('.el', main).forEach(x => x.setAttribute('aria-pressed', String(x === b))); info(); if (G.matchMedia('(max-width:820px)').matches) $('#ptInfo').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $$('[data-cat]', main).forEach(b => b.onclick = () => { ptCat = b.dataset.cat; V.periodiek(main); });
};
})(window);

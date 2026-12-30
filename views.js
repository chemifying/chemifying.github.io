/* views.js – Mijn mix, Tekenblad, Spiekbriefje, Resultaten, Instellingen, ontwikkelaarsscherm, router en opstart. */
(function (G) {
'use strict';
const A = G.App, Chem = G.Chem, Editor = G.Editor, R = G.RULES;
const { $, $$, esc } = A;
const V = A.views = A.views || {};

/* ================= Mijn mix ================= */
let undoMix = null;
V.mix = function (main) {
  const S = A.S, mix = S.mix;
  const pool = A.pool();
  const pct = A.classPct();
  const tagPct = {};
  S.history.slice(-1000).forEach(h => { const m = A.byId[h.id]; if (!m) return; m.tags.forEach(t => { tagPct[t] = tagPct[t] || { n: 0, ok: 0 }; tagPct[t].n++; tagPct[t].ok += h.status === 'juist' ? 1 : h.status === 'half' ? .5 : 0; }); });
  const strip = n => n.replace(/^\(?[EZ]\)?-|^(cis|trans)-/, '');
  const exampleMol = r => A.M.find(m => A.allNames(m).some(n => n === r.vb || strip(n) === r.vb)) || A.M.filter(m => m.hoofdgroep === r.id || (m.tags.length === 1 && m.tags[0] === r.id)).sort((a, b) => (a.atomen.length < 4) - (b.atomen.length < 4) || a.atomen.length - b.atomen.length)[0];
  const countIf = r => { if (mix.on[r.id]) return pool.filter(m => m.tags.includes(r.id)).length; const on = Object.assign({}, mix.on, { [r.id]: true }); return A.pool(Object.assign({}, mix, { on })).filter(m => m.tags.includes(r.id)).length; };
  const dm = pool.length ? null : A.diagnoseMix();
  let rows = '';
  Object.entries(A.FAMS).forEach(([fk, fn]) => {
    const rs = A.ROWS.filter(r => r.fam === fk);
    const allOn = rs.every(r => mix.on[r.id] || A.EMPTYROW[r.id] || !A.depOk(r.id));
    rows += `<tr class="fam"><td><input type="checkbox" data-fam="${fk}" ${allOn ? 'checked' : ''} aria-label="Alles in ${esc(fn)} aan of uit"></td><td colspan="8">${esc(fn)}</td></tr>`;
    rs.forEach(r => {
      const dep = !A.depOk(r.id);
      const empty = A.EMPTYROW[r.id];
      const ex = r.fam !== 'x' ? exampleMol(r) : null;
      const cnt = countIf(r);
      const p = tagPct[r.id];
      const tip = dep ? A.DEPS[r.id].msg : empty || '';
      const sug = A.SUGGEST[r.id] && mix.on[r.id] && !mix.on[A.SUGGEST[r.id]] ? '<div class="mute" style="font-size:13px">Tip: zet ook "' + esc(A.ROW[A.SUGGEST[r.id]].naam.replace(/ \(.*$/, '')) + '" aan.</div>' : '';
      rows += `<tr class="${dep || empty ? 'grey' : ''}" title="${esc(tip)}">
        <td><input type="checkbox" data-row="${r.id}" ${mix.on[r.id] && !dep ? 'checked' : ''} ${dep || empty ? 'disabled' : ''} aria-label="${esc(r.naam)}"></td>
        <td>${dep ? '🔒 ' : ''}<b style="font-weight:600">${esc(r.naam)}</b>${dep ? '<div class="mute" style="font-size:13px">' + esc(A.DEPS[r.id].msg) + '</div>' : ''}${empty ? '<div class="mute" style="font-size:13px">' + esc(empty) + '</div>' : ''}${sug}</td>
        <td>${esc(r.les)}</td><td>${esc(r.formule)}</td><td>${ex ? A.mini(ex) : ''}</td><td>${esc(r.vb)}</td>
        <td style="font-variant-numeric:tabular-nums">${mix.on[r.id] ? cnt : '<span class="mute" title="zoveel moleculen komen erbij als je deze klasse aanzet">(' + cnt + ')</span>'}</td>
        <td>${p && p.n ? A.pct(p.ok, p.n) + ' %' : '<span class="mute">–</span>'}</td>
        <td>${r.rol ? `<select data-rol="${r.id}" aria-label="Rol van ${esc(r.naam)}" ${dep || empty ? 'disabled' : ''}><option value="beide"${mix.rol[r.id] === 'beide' ? ' selected' : ''}>hoofdgroep én substituent</option><option value="hoofd"${mix.rol[r.id] === 'hoofd' ? ' selected' : ''}>alleen hoofdgroep</option><option value="sub"${mix.rol[r.id] === 'sub' ? ' selected' : ''}>alleen substituent</option></select>` : ''}</td></tr>`;
    });
  });
  const lvInfo = [['1', '1–5 C, 0–1 vertakking, 1 groep op een evidente plaats, geen stereo, hoogstens 1 eenvoudige ring'], ['2', '3–7 C, 1–2 vertakkingen, 1 groep; cycloalkaan of benzeen met 1 groep'], ['3', '4–8 C, 2–3 substituenten (ook di-, tri-), 1–2 groepen, Z/E bij eenvoudige alkenen, o/m/p'], ['4', '5–10 C, 3+ substituenten, iso/sec/tert, 2–3 groepen (polyfunctioneel), stereo, benzeen met 3 groepen'], ['5', 'alles uit de cursus: 3+ groepen en valkuilen (langste keten ≠ hoofdketen, alfabet beslist)']];
  main.innerHTML = `<h1>Mijn mix</h1><p>Kies welke stofklassen je wil oefenen. Een molecule wordt alleen gevraagd als <b>al</b> haar groepen aangevinkt zijn. Wijzigingen worden meteen bewaard.</p>
  <div class="panel" style="display:flex;flex-direction:column;gap:12px;margin-bottom:14px">
   <div class="row"><button data-a="all">Alles aan</button><button data-a="none">Alles uit</button><button data-a="inv">Omkeren</button>
    <label>Voorinstelling: <select id="preset"><option value="">— kies —</option>${A.PRESETS.map((p, i) => `<option value="p${i}">${esc(p[0])}</option>`).join('')}${S.presets.length ? '<optgroup label="Mijn presets">' + S.presets.map((p, i) => `<option value="u${i}">${esc(p.naam)}</option>`).join('') + '</optgroup>' : ''}</select></label>
    <button id="savePreset">Bewaar als preset</button>${S.presets.length ? '<button id="managePresets">Mijn presets beheren</button>' : ''}</div>
   <div class="row"><label for="lvl"><b>Moeilijkheid:</b> niveau <span id="lvlv">${mix.niveau}</span></label><input type="range" id="lvl" min="1" max="5" step="1" value="${mix.niveau}" style="width:200px" aria-describedby="lvlInfo">
    <button id="lvlI" aria-label="Uitleg niveaus" title="Wat betekenen de niveaus?">ⓘ</button>
    <label class="row" style="gap:6px"><input type="checkbox" id="mengen" ${mix.mengen ? 'checked' : ''}> niveaus mengen (60 % dit niveau, 25 % één lager, 15 % één hoger)</label></div>
   <div id="lvlInfo" class="mute" style="font-size:14px">Niveau ${mix.niveau}: ${esc(lvInfo[mix.niveau - 1][1])}. Lagere niveaus komen ook af en toe voor.</div>
   <div class="row"><b>Combinaties:</b><span class="seg" role="group" aria-label="Combinaties">${[['een', 'Eén functionele groep per molecule'], ['toegelaten', 'Combinaties toegelaten'], ['alleen', 'Alleen combinaties (minstens 2 groepen)']].map(([k, l]) => `<button data-combi="${k}" aria-pressed="${mix.combi === k}">${l}</button>`).join('')}</span></div>
   <div><b>${pool.length}</b> moleculen passen in deze mix.${dm ? ' <span class="err">' + esc(dm) + '</span>' : pool.length < 10 ? ' <span style="color:var(--half)">Je mix bevat maar ' + pool.length + ' moleculen, vragen zullen snel herhalen.</span>' : ''}</div>
  </div>
  <div class="scroll"><table class="stack" id="mixT"><thead><tr><th><span class="sr">Aan</span></th><th>Stofklasse</th><th>Les</th><th>Groep</th><th>Tekening</th><th>Voorbeeld</th><th>Moleculen</th><th>Mijn score</th><th>Rol</th></tr></thead><tbody>${rows}</tbody></table></div>
  <h2>Voorbeelden uit deze mix</h2><div class="tiles" id="vb" style="grid-template-columns:repeat(3,minmax(0,1fr))"></div><button id="newVb">Nieuwe voorbeelden</button>`;
  // ---- voorbeelden ----
  function examples() {
    const ex = A.shuffle(pool).slice(0, 3);
    $('#vb').innerHTML = ex.length ? ex.map(m => `<div class="tile" style="min-height:0"><div class="molbox" style="min-height:120px">${A.molSvg(m)}</div><b style="font-size:16px">${esc(A.prefName(m))}</b><span class="mute" style="font-size:13px">${esc(A.KLASLABEL[m.hoofdgroep] || m.hoofdgroep)} · niveau ${m.niveau}</span></div>`).join('') : '<p class="mute">Geen voorbeelden: de mix is leeg.</p>';
  }
  examples();
  $('#newVb').onclick = examples;
  const redraw = () => { const y = G.scrollY; V.mix(main); G.scrollTo(0, y); };
  const commit = (fn, toastMsg) => {
    const before = JSON.stringify(mix);
    fn();
    // afhankelijkheden: wat niet meer kan, gaat mee uit
    const off = [];
    Object.keys(A.DEPS).forEach(id => { if (mix.on[id] && !A.depOk(id)) { mix.on[id] = false; off.push(A.ROW[id].naam.replace(/ \(.*$/, '').replace(/^Z\/E.*/, 'Z/E-isomerie')); } });
    A.save();
    if (off.length) { undoMix = before; A.toast(off.join(' en ') + (off.length > 1 ? ' zijn' : ' is') + ' ook uitgezet omdat ' + (toastMsg || 'de klasse waar ze van afhangen') + ' uit staat.', { label: 'Ongedaan maken', fn: () => { A.S.mix = JSON.parse(undoMix); A.save(); redraw(); } }, 3000); }
    redraw();
  };
  $$('[data-row]', main).forEach(cb => cb.onchange = () => {
    const id = cb.dataset.row;
    commit(() => { mix.on[id] = cb.checked; }, A.ROWS.find(r => r.id === id).fam === 'ar' ? 'aromaten' : A.ROW[id].naam.replace(/ \(.*$/, '').toLowerCase());
  });
  $$('[data-fam]', main).forEach(cb => cb.onchange = () => {
    const fk = cb.dataset.fam;
    commit(() => { A.ROWS.filter(r => r.fam === fk && !A.EMPTYROW[r.id]).forEach(r => { mix.on[r.id] = cb.checked; }); if (cb.checked) A.ROWS.filter(r => r.fam === fk && !A.depOk(r.id)).forEach(r => { mix.on[r.id] = false; }); }, fk === 'ar' ? 'aromaten' : A.FAMS[fk].toLowerCase());
  });
  $$('[data-rol]', main).forEach(s => s.onchange = () => { mix.rol[s.dataset.rol] = s.value; A.save(); redraw(); });
  $$('[data-a]', main).forEach(b => b.onclick = () => {
    const a = b.dataset.a;
    commit(() => A.ROWS.forEach(r => { if (A.EMPTYROW[r.id]) return; mix.on[r.id] = a === 'all' ? true : a === 'none' ? false : !mix.on[r.id]; }), 'aromaten');
  });
  $$('[data-combi]', main).forEach(b => b.onclick = () => { mix.combi = b.dataset.combi; A.save(); redraw(); });
  const lvl = $('#lvl');
  lvl.oninput = () => { $('#lvlv').textContent = lvl.value; $('#lvlInfo').textContent = 'Niveau ' + lvl.value + ': ' + lvInfo[lvl.value - 1][1] + '.'; };
  lvl.onchange = () => { mix.niveau = +lvl.value; A.save(); redraw(); };
  $('#lvlI').onclick = () => A.dialog({ titel: 'Moeilijkheidsniveaus', html: '<table><thead><tr><th>Niveau</th><th>Inhoud</th></tr></thead><tbody>' + lvInfo.map(([n, t]) => '<tr><td>' + n + '</td><td>' + esc(t) + '</td></tr>').join('') + '</tbody></table><p>Moleculen uit de typische fouten van de cursus zijn minstens niveau 3. Zonder "niveaus mengen" krijg je vooral het gekozen niveau en soms een lager. Met "niveaus mengen": 60 % dit niveau, 25 % één lager, 15 % één hoger. Met <i>Adaptief</i> (Instellingen) gaat het niveau per klasse +1 na 5 juist op rij en −1 na 2 fout op rij.</p>' });
  $('#mengen').onchange = e => { mix.mengen = e.target.checked; A.save(); redraw(); };
  $('#preset').onchange = e => {
    const v = e.target.value; if (!v) return;
    if (v[0] === 'p') { const ids = A.PRESETS[+v.slice(1)][1]; commit(() => A.ROWS.forEach(r => { mix.on[r.id] = ids.includes(r.id); })); A.toast('Voorinstelling "' + A.PRESETS[+v.slice(1)][0] + '" gekozen.'); }
    else { const p = S.presets[+v.slice(1)]; commit(() => { Object.assign(mix.on, p.mix.on); Object.assign(mix.rol, p.mix.rol || {}); ['niveau', 'mengen', 'combi'].forEach(k => { if (p.mix[k] !== undefined) mix[k] = p.mix[k]; }); }); A.toast('Preset "' + p.naam + '" gekozen.'); }
  };
  $('#savePreset').onclick = () => A.dialog({ titel: 'Bewaar als preset', tekst: 'Geef je preset een naam.', input: '', inputLabel: 'Naam van de preset', knoppen: [{ label: 'Annuleren' }, { label: 'Bewaren', p: true, fn: v => { v = (v || '').trim(); if (!v) { A.toast('Geef eerst een naam.'); return false; } S.presets.push({ naam: v, mix: JSON.parse(JSON.stringify({ on: mix.on, rol: mix.rol, niveau: mix.niveau, mengen: mix.mengen, combi: mix.combi })) }); A.save(); redraw(); A.toast('Preset bewaard.'); } }] });
  const mp = $('#managePresets');
  if (mp) mp.onclick = () => {
    const html = () => '<table><tbody>' + S.presets.map((p, i) => `<tr><td>${esc(p.naam)}</td><td><button data-ren="${i}">Hernoemen</button> <button data-del="${i}">Verwijderen</button></td></tr>`).join('') + '</tbody></table>';
    A.dialog({ titel: 'Mijn presets', html: html(), onOpen: body => {
      const bind = () => {
        $$('[data-del]', body).forEach(b => b.onclick = () => { S.presets.splice(+b.dataset.del, 1); A.save(); body.innerHTML = html() || ''; bind(); });
        $$('[data-ren]', body).forEach(b => b.onclick = () => { const i = +b.dataset.ren; const td = b.closest('tr').firstElementChild; td.innerHTML = '<input type="text" value="' + esc(S.presets[i].naam) + '" aria-label="Nieuwe naam"> <button>OK</button>'; const inp = $('input', td); inp.focus(); $('button', td).onclick = () => { if (inp.value.trim()) { S.presets[i].naam = inp.value.trim(); A.save(); } body.innerHTML = html(); bind(); }; });
      };
      bind();
    }, knoppen: [{ label: 'Klaar', p: true, fn: () => redraw() }] });
  };
};

/* ================= Tekenblad ================= */
V.tekenblad = function (main) {
  const S = A.S;
  main.innerHTML = `<h1>Tekenblad</h1><p>Teken vrij een molecule. Alle tekenknoppen zijn hier beschikbaar, los van je mix.</p>
  <div id="ed"></div>
  <div class="grid2" style="margin-top:14px">
   <div class="panel" id="live" aria-live="polite"></div>
   <div class="panel"><div class="row"><button class="p" id="naam">Geef de naam</button><button id="cmp">Typ een naam en vergelijk</button></div>
    <div id="cmpBox" hidden style="margin-top:10px"><label for="cmpIn">Naam:</label><div class="row"><input type="text" id="cmpIn" style="flex:1" autocomplete="off" spellcheck="false"><button id="cmpGo">Vergelijk</button></div></div>
    <div id="out" style="margin-top:10px" aria-live="polite"></div>
    <div class="row" style="margin-top:10px"><button id="svgB">Opslaan als SVG</button><button id="pngB">Opslaan als PNG</button><button id="colB">Opslaan in mijn verzameling</button></div></div>
  </div>
  <h2>Mijn verzameling</h2><div id="col"></div>`;
  const ed = Editor.create($('#ed'), { onChange: live, grid: S.settings.raster, autoTidy: () => A.S.settings.rechttrekken !== false, confirm: (t, fn) => A.confirm(t, fn, 'Wissen') });
  A.tekenEd = ed;
  if (A.tekenGraph) ed.setGraph(A.tekenGraph);
  function live() {
    const g = ed.getGraph(); A.tekenGraph = g;
    if (A.onTeken) { try { A.onTeken(g); } catch (e) { console.error(e); } }
    const box = $('#live');
    if (!g.atoms.length) { box.innerHTML = '<p class="mute" style="margin:0">' + (matchMedia('(pointer:coarse)').matches ? 'Begin te tekenen: tik in het vlak voor een C-atoom, sleep vanaf een atoom voor een binding. Kies bovenaan eerst de soort (Atomen, Bindingen, Ringen, Groepen) en dan het gereedschap.' : 'Begin te tekenen: klik in het vlak voor een C-atoom, sleep vanaf een atoom voor een binding. Sneltoetsen: C, O, N, S, 1/2/3 (bindingen), R (ring), B (benzeen), Delete.') + '</p>'; return; }
    const vp = Chem.valenceProblems(g);
    const p = Chem.prepare(g);
    const gr = Chem.groups(p);
    const frag = Chem.fragments(p);
    box.innerHTML = `<div><b>Brutoformule:</b> <span style="font-size:20px">${esc(Chem.formula(p))}</span></div><div><b>Molaire massa:</b> ${String(Chem.mass(p)).replace('.', ',')} g/mol</div>
     ${vp.length ? '<p class="err">Je tekening bevat een onmogelijk atoom (rood met !).</p>' : ''}${frag.count > 1 ? '<p class="mute">De tekening bestaat uit ' + frag.count + ' losse stukken.</p>' : ''}
     <div style="margin-top:6px"><b>Herkende groepen:</b></div><div class="chips">${Object.keys(gr).length ? Object.entries(gr).map(([k, v]) => '<span>' + esc(k) + (v > 1 ? ' ×' + v : '') + '</span>').join('') : '<span>geen (alkaan)</span>'}</div>
     <div style="margin-top:6px"><b>Hoofdgroep volgens de prioriteit:</b> ${esc(A.mainGroup(gr))}</div>
     <details style="margin-top:6px"><summary>SMILES (voor de nieuwsgierigen)</summary><code style="overflow-wrap:anywhere">${esc(A.smiles(g))}</code><p class="mute" style="font-size:13px">Een eenvoudige SMILES-schrijfwijze van je tekening (niet canoniek).</p></details>`;
  }
  live();
  const lexReady = () => A.loadLexicon().catch(() => null);
  const ezNote = '<p class="mute" style="font-size:14px;margin:.3em 0">Deze C=C kan als Z/E-isomeer (cis/trans) voorkomen: zet (Z)- of (E)- vóór de naam, volgens hoe je de groepen tekent.</p>';
  $('#naam').onclick = async () => {
    const g = ed.getGraph(); const out = $('#out');
    if (!g.atoms.length) { out.innerHTML = '<p>Teken eerst een structuur.</p>'; return; }
    if (Chem.valenceProblems(g).length) { out.innerHTML = '<p class="err">Je tekening bevat een onmogelijk atoom (rood met !). Verbeter dat eerst.</p>'; return; }
    const hit = A.findDrawn(g);
    if (hit && hit.exact) {
      const m = hit.mol;
      out.innerHTML = '<div class="fb ok"><div class="t">' + esc(A.prefName(m)) + '</div>' + (A.allNames(m).length > 1 ? '<p class="mute" style="margin:.2em 0">Ook juist: ' + A.allNames(m).filter(x => x !== A.prefName(m)).map(esc).join(' · ') + '</p>' : '') + '<ol>' + m.uitleg.map(u => '<li>' + esc(u.replace(/^Stap \d+: /, '')) + '</li>').join('') + '</ol><button id="why2">Toon met nummering</button></div>';
      $('#why2').onclick = () => A.showWhy(m.id);
      return;
    }
    // eigen naamgevingsmotor: benoemt elke tekening met het stappenplan van de cursus
    const nm = Chem.nameDrawing ? Chem.nameDrawing(g) : { ok: false, reden: '' };
    if (nm.ok) {
      const ook = nm.aanvaard.concat(nm.triviaal || [], nm.radicofunctioneel || []);
      out.innerHTML = '<div class="fb ok"><div class="t">' + esc(nm.voorkeur) + '</div>' + (ook.length ? '<p class="mute" style="margin:.2em 0">Ook juist: ' + ook.map(esc).join(' · ') + '</p>' : '') +
        '<ol>' + nm.uitleg.map(u => '<li>' + esc(u.replace(/^Stap \d+: /, '')) + '</li>').join('') + '</ol>' +
        (nm.noot ? '<p class="mute" style="font-size:14px;margin:.3em 0">' + esc(nm.noot) + '</p>' : '') +
        (nm.nummering ? '<button id="numMine">Toon de nummering op mijn tekening</button>' : '') +
        '<p class="mute" style="font-size:13px;margin:.5em 0 0">' + (nm.buitenCursus ? 'Benoemd door de naamgevingsmotor van de app volgens de IUPAC-regels. Deze structuur valt (deels) buiten de cursus: zoiets krijg je op het examen normaal niet.' : 'Benoemd door de naamgevingsmotor van de app, met de regels van de cursus. Deze molecule zit niet in de oefenvragen.') + '</p></div>';
      const nb = $('#numMine'); if (nb) nb.onclick = () => { ed.showNumbers && ed.showNumbers(nm.nummering); };
      return;
    }
    if (hit) {
      const nm2 = A.prefName(hit.mol).replace(/^\(?[EZ]\)?-|^(cis|trans)-/, '');
      out.innerHTML = '<div class="fb ok"><div class="t">' + esc(nm2) + '</div>' + ezNote + '</div>';
      return;
    }
    out.innerHTML = '<p class="mute">Even zoeken…</p>';
    await lexReady();
    const r = A.findLex(g);
    if (r) {
      const ook = r.n.slice(1).concat(r.t || [], r.r || []);
      out.innerHTML = '<div class="fb ok"><div class="t">' + esc(r.n[0]) + '</div>' + (ook.length ? '<p class="mute" style="margin:.2em 0">Ook juist: ' + ook.map(esc).join(' · ') + '</p>' : '') + (r.ez ? ezNote : '') + '</div>';
      return;
    }
    const gr = Chem.groups(Chem.prepare(g));
    out.innerHTML = '<div class="fb half"><div class="t">Geen naam volgens de cursus</div><p>' + esc(nm.reden || 'Deze structuur valt buiten het stappenplan van de cursus.') + '</p><p><b>Herkende groepen:</b> ' + (Object.keys(gr).map(esc).join(', ') || 'geen') + '<br><b>Hoofdgroep volgens de prioriteit:</b> ' + esc(A.mainGroup(gr)) + '</p><p class="mute" style="font-size:14px">Tip: volg het stappenplan in het spiekbriefje.</p></div>';
  };
  $('#cmp').onclick = () => { const b = $('#cmpBox'); b.hidden = !b.hidden; if (!b.hidden) $('#cmpIn').focus(); };
  const doCmp = async () => {
    const out = $('#out'); const v = $('#cmpIn').value;
    if (!v.trim()) { out.innerHTML = '<p>Typ eerst een naam.</p>'; return; }
    const g = ed.getGraph();
    if (!g.atoms.length) { out.innerHTML = '<p>Teken eerst een structuur.</p>'; return; }
    const k = Chem.deacc(Chem.basicNorm(v));
    const id = A.index[k] || A.index[Chem.loose(Chem.basicNorm(v))];
    let rec = id ? A.byId[id] : null, label = rec ? A.prefName(rec) : '';
    if (!rec) { await lexReady(); const r = A.lexByName(v); if (r) { rec = A.lexRecord(r); label = r.n[0]; } }
    if (!rec) {
      // de app benoemt je tekening zelf en vergelijkt met wat je typte
      const nm = Chem.nameDrawing ? Chem.nameDrawing(g) : { ok: false };
      if (nm.ok) {
        const pseudo = { namen: { voorkeur: nm.voorkeur, aanvaard: nm.aanvaard, triviaal: nm.triviaal || [], radicofunctioneel: nm.radicofunctioneel || [] }, fouteNamen: [], stereo: nm.stereo ? { ez: nm.stereo } : null };
        const c = Chem.checkName(v, pseudo, { strengheid: A.S.settings.strengheid });
        if (c.status === 'juist') { out.innerHTML = '<div class="fb ok"><div class="t">✓ Je tekening komt overeen met ' + esc(v.trim()) + '</div><p class="mute" style="margin:.2em 0">Volgens de naamgevingsmotor van de app (regels van de cursus).</p></div>'; return; }
        if (c.status === 'half') { out.innerHTML = '<div class="fb half"><div class="t">Bijna</div><p>' + esc(c.msg || '') + '</p></div>'; return; }
        out.innerHTML = '<div class="fb half"><div class="t">Je tekening heet volgens de cursusregels: ' + esc(nm.voorkeur) + '</div><p>Wat je typte (' + esc(v.trim()) + ') is niet de naam van je tekening.</p></div>';
        return;
      }
    }
    if (!rec) { out.innerHTML = '<div class="fb half"><div class="t">Naam niet gevonden</div><p>Die naam ken ik niet (of hij is anders gespeld). Ik kan dus niet zeggen of je tekening klopt. Kijk ook naar de plaatsnummers en de schrijfwijze.</p></div>'; return; }
    const needSt = /^\(?[EZ]\)?-|^(cis|trans)-/.test(Chem.basicNorm(v));
    const r = Chem.compareDrawing(g, rec, needSt && !!rec.stereo);
    out.innerHTML = r.ok ? '<div class="fb ok"><div class="t">✓ Je tekening komt overeen met ' + esc(label) + '</div></div>' :
      '<div class="fb bad"><div class="t">✗ Je tekening is niet ' + esc(label) + '</div><ul>' + r.details.map(d => '<li>' + esc(d) + '</li>').join('') + '</ul>' + (rec.id ? '<div class="molbox" style="min-height:140px">' + A.molSvg(rec) + '</div>' : '') + '</div>';
  };
  $('#cmpGo').onclick = doCmp; $('#cmpIn').onkeydown = e => { if (e.key === 'Enter') doCmp(); };
  const svgOf = () => { const g = ed.getGraph(); return g.atoms.length ? Chem.svg(g, { scale: 50 }).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" style="background:#fff;color:#111"') : null; };
  $('#svgB').onclick = () => { const s = svgOf(); if (!s) { A.toast('Teken eerst een structuur.'); return; } offerFile('tekening.svg', 'image/svg+xml', s); };
  $('#pngB').onclick = () => {
    const s = svgOf(); if (!s) { A.toast('Teken eerst een structuur.'); return; }
    const img = new Image();
    const s2 = s.replace(/var\(--[a-z]+,(#[0-9a-f]+)\)/gi, '$1').replace(/var\(--molink\)/g, '#111').replace(/currentColor/g, '#111');
    img.onload = () => { const c = document.createElement('canvas'); const w = img.width || 600, h = img.height || 400; c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); try { offerFile('tekening.png', 'image/png', null, c.toDataURL('image/png')); } catch (e) { A.toast('PNG maken lukte niet in deze browser; gebruik SVG.'); } };
    img.onerror = () => A.toast('PNG maken lukte niet in deze browser; gebruik SVG.');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s2);
  };
  $('#colB').onclick = () => {
    const g = ed.getGraph(); if (!g.atoms.length) { A.toast('Teken eerst een structuur.'); return; }
    const hit = A.findDrawn(g);
    S.verzameling.push({ t: Date.now(), naam: hit && hit.exact ? A.prefName(hit.mol) : '', g: { atoms: g.atoms.map(a => [a.el, +a.x.toFixed(2), +a.y.toFixed(2), a.charge || 0]), bonds: g.bonds.map(b => [b.a, b.b, b.o]) } });
    A.save(); collection(); A.toast('Opgeslagen in je verzameling.');
  };
  function collection() {
    const c = $('#col');
    if (!S.verzameling.length) { c.innerHTML = '<p class="mute">Nog leeg. Teken iets en kies "Opslaan in mijn verzameling".</p>'; return; }
    c.innerHTML = '<div class="tiles">' + S.verzameling.map((v, i) => { const g = { atoms: v.g.atoms.map(a => ({ el: a[0], x: a[1], y: a[2], charge: a[3] })), bonds: v.g.bonds.map(b => ({ a: b[0], b: b[1], o: b[2] })) }; return `<div class="tile" style="min-height:0"><div class="molbox" style="min-height:100px">${Chem.svg(g, { scale: 24 })}</div><span>${esc(v.naam || 'zonder naam')}</span><span class="mute" style="font-size:13px">${new Date(v.t).toLocaleDateString('nl-BE')}</span><div class="row"><button data-open="${i}">Openen</button><button data-del="${i}" aria-label="Verwijderen">🗑</button></div></div>`; }).join('') + '</div>';
    $$('[data-open]', c).forEach(b => b.onclick = () => { const v = S.verzameling[+b.dataset.open]; ed.setGraph({ atoms: v.g.atoms.map(a => ({ el: a[0], x: a[1], y: a[2], charge: a[3] })), bonds: v.g.bonds.map(b => ({ a: b[0], b: b[1], o: b[2] })) }); G.scrollTo(0, 0); });
    $$('[data-del]', c).forEach(b => b.onclick = () => A.confirm('Deze tekening uit je verzameling verwijderen?', () => { S.verzameling.splice(+b.dataset.del, 1); A.save(); collection(); }, 'Verwijderen'));
  }
  collection();
};
/* bestand aanbieden: downloadlink + kopiëren (downloads kunnen geblokkeerd zijn) */
function offerFile(name, type, text, dataUrl) {
  let url = dataUrl;
  if (!url) { try { url = URL.createObjectURL(new Blob([text], { type })); } catch (e) { url = 'data:' + type + ';charset=utf-8,' + encodeURIComponent(text); } }
  const isImg = /^image/.test(type);
  A.dialog({ titel: 'Opslaan: ' + name, html: (isImg ? '<div class="molbox"><img src="' + esc(url) + '" alt="Je tekening" style="max-width:100%"></div><p class="mute" style="font-size:14px">Lukt de knop niet? Klik met de rechtermuisknop op de afbeelding (of druk er lang op) en kies "Afbeelding opslaan".</p>' : '') +
    (text ? '<textarea readonly style="width:100%;height:140px;font-family:ui-monospace,monospace;font-size:12px" aria-label="Inhoud van het bestand">' + esc(text) + '</textarea>' : '') +
    '<p><a class="dl" href="' + esc(url) + '" download="' + esc(name) + '">Download ' + esc(name) + '</a></p>',
    knoppen: [text ? { label: 'Kopieer', fn: () => { copyText(text); return false; } } : null, { label: 'Sluiten', p: true }].filter(Boolean) });
}
A.offerFile = offerFile;
function copyText(t) {
  const done = () => A.toast('Gekopieerd naar het klembord.');
  try { navigator.clipboard.writeText(t).then(done, fallback); } catch (e) { fallback(); }
  function fallback() { const ta = $('.modal textarea'); if (ta) { ta.select(); try { document.execCommand('copy'); done(); } catch (e) { A.toast('Kopiëren lukte niet: selecteer de tekst en kopieer met Ctrl+C.'); } } }
}

/* ================= Spiekbriefje ================= */
const TABS = [['stappenplan', 'Stappenplan'], ['prioriteit', 'Prioriteit'], ['stammen', 'Stammen & alkylgroepen'], ['klassen', 'Per stofklasse'], ['triviaal', 'Triviale namen'], ['fouten', 'Typische fouten']];
const RULE2TAB = { stappenplan: 'stappenplan', hoofdketen: 'stappenplan', nummering: 'stappenplan', schrijfwijze: 'stappenplan', alfabet: 'stappenplan', stereo: 'stappenplan', prioriteit: 'prioriteit', aromaten: 'klassen', stammen: 'stammen', triviaal: 'triviaal', fouten: 'fouten' };
function regelBlok(o, id) { return '<section id="r-' + id + '"><h3>' + esc(o.titel) + '</h3><ul>' + o.regels.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul><p class="mute" style="font-size:13px">Bron: ' + esc(o.bron) + '</p></section>'; }
function tabHtml(tab) {
  if (tab === 'stappenplan') return '<section id="r-stappenplan"><h3>' + esc(R.stappenplan.titel) + '</h3><ol>' + R.stappenplan.stappen.map(s => '<li><b>' + esc(s[0]) + '</b> ' + esc(s[1]) + '</li>').join('') + '</ol><p class="mute" style="font-size:13px">Bron: ' + esc(R.stappenplan.bron) + '</p></section>' + regelBlok(R.hoofdketen, 'hoofdketen') + regelBlok(R.nummering, 'nummering') + regelBlok(R.alfabet, 'alfabet') + regelBlok(R.schrijfwijze, 'schrijfwijze') + regelBlok(R.stereo, 'stereo');
  if (tab === 'prioriteit') return '<section id="r-prioriteit"><h3>' + esc(R.prioriteit.titel) + '</h3><div class="scroll"><table class="stack"><thead><tr>' + R.prioriteit.kop.map(k => '<th>' + esc(k) + '</th>').join('') + '</tr></thead><tbody>' + R.prioriteit.rijen.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div><p>' + esc(R.prioriteit.noot) + '</p><p class="mute" style="font-size:13px">Bron: ' + esc(R.prioriteit.bron) + '</p></section>';
  if (tab === 'stammen') return '<section id="r-stammen"><h3>' + esc(R.stammen.titel) + '</h3><div class="scroll"><table><thead><tr>' + R.stammen.kop.map(k => '<th>' + esc(k) + '</th>').join('') + '</tr></thead><tbody>' + R.stammen.rijen.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div><h3>Alkylgroepen</h3><table><tbody>' + R.stammen.alkyl.map(r => '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table><p>' + esc(R.stammen.noot) + '</p><p class="mute" style="font-size:13px">Bron: ' + esc(R.stammen.bron) + '</p></section>';
  if (tab === 'klassen') return R.klassen.map(k => '<section id="r-' + k.id + '"><h3>' + esc(k.naam) + ' <span class="pill">' + esc(k.les) + '</span></h3><p><b>Herkennen:</b> ' + esc(k.herkennen) + '</p><ul>' + k.regels.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul>' + (k.vb.length ? '<p><b>Voorbeelden:</b> ' + k.vb.map(esc).join(' · ') + '</p>' : '') + (k.fout.length ? '<p><b>Typische fouten:</b> ' + k.fout.map(esc).join(' · ') + '</p>' : '') + '</section>').join('') + regelBlok(R.aromaten, 'aromaten');
  if (tab === 'triviaal') return '<section id="r-triviaal"><h3>' + esc(R.triviaal.titel) + '</h3><table class="stack"><thead><tr><th>Triviale naam</th><th>Systematisch</th></tr></thead><tbody>' + R.triviaal.rijen.map(r => '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table><p class="mute" style="font-size:13px">Bron: ' + esc(R.triviaal.bron) + '</p></section>';
  if (tab === 'fouten') return '<section id="r-fouten"><h3>' + esc(R.fouten.titel) + '</h3><table class="stack"><thead><tr><th>Fout</th><th>Juist</th><th>Waarom</th></tr></thead><tbody>' + R.fouten.rijen.map(r => '<tr><td><s>' + esc(r[0]) + '</s></td><td><b>' + esc(r[1]) + '</b></td><td>' + esc(r[2]) + '</td></tr>').join('') + '</tbody></table><p class="mute" style="font-size:13px">Bron: ' + esc(R.fouten.bron) + '</p></section>';
  return '';
}
function highlight(root, q) {
  if (!q) return 0;
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  let n = 0;
  const walk = node => {
    if (node.nodeType === 3) {
      const t = node.nodeValue; if (!re.test(t)) return; re.lastIndex = 0;
      const span = document.createElement('span'); span.innerHTML = esc(t).replace(new RegExp(esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => { n++; return '<mark>' + m + '</mark>'; });
      node.parentNode.replaceChild(span, node);
    } else if (node.nodeType === 1 && !/^(SCRIPT|STYLE|MARK)$/.test(node.tagName)) Array.from(node.childNodes).forEach(walk);
  };
  walk(root);
  return n;
}
function spiek(root, tab, q, inSide) {
  tab = tab || 'stappenplan';
  root.innerHTML = `<div class="row" style="margin-bottom:8px"><input type="search" id="sq" placeholder="Zoek in het spiekbriefje (bv. nitril, alfabet, cis)…" aria-label="Zoek in het spiekbriefje" style="flex:1;min-height:44px;border:1px solid var(--line);border-radius:10px;padding:8px 12px" value="${esc(q || '')}"></div>
  <div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" aria-selected="${!q && tab === k}" data-tab="${k}">${l}</button>`).join('')}</div><div id="tabBody"></div>`;
  const body = $('#tabBody', root);
  const show = (t, qq) => {
    if (qq && qq.trim().length >= 2) {
      const tmp = document.createElement('div');
      tmp.innerHTML = TABS.map(([k, l]) => '<div data-t="' + k + '"><h2 style="font-size:20px">' + l + '</h2>' + tabHtml(k) + '</div>').join('');
      // houd enkel secties / rijen met treffers
      $$('section', tmp).forEach(s => { if (!s.textContent.toLowerCase().includes(qq.toLowerCase())) s.remove(); else { $$('li, tr', s).forEach(r => { if (r.closest('thead')) return; if (!r.textContent.toLowerCase().includes(qq.toLowerCase()) && !(r.parentNode.tagName === 'OL')) r.remove(); }); } });
      $$('[data-t]', tmp).forEach(d => { if (!$('section', d)) d.remove(); });
      const n = highlight(tmp, qq.trim());
      body.innerHTML = '<p class="mute">' + (n ? n + ' treffer' + (n > 1 ? 's' : '') + ' voor "' + esc(qq) + '"' : 'Niets gevonden voor "' + esc(qq) + '".') + '</p>' + tmp.innerHTML;
      $$('[role=tab]', root).forEach(b => b.setAttribute('aria-selected', 'false'));
    } else {
      body.innerHTML = '<h2 class="sr">' + esc((TABS.find(x => x[0] === t) || [, t])[1]) + '</h2>' + tabHtml(t);
      $$('[role=tab]', root).forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    }
  };
  show(tab, q);
  $$('[role=tab]', root).forEach(b => b.onclick = () => { $('#sq', root).value = ''; show(b.dataset.tab); if (!inSide) history.replaceState(null, '', '#spiekbriefje/' + b.dataset.tab); });
  $('#sq', root).oninput = e => show(tab, e.target.value);
  return { show };
}
V.spiekbriefje = function (main, arg) {
  main.innerHTML = '<h1>Spiekbriefje</h1><p>Het regelboek uit de cursus (Organische chemie op 1 blad, de slides L1–L10, de oefeningen L8–L9 en de toets L5).</p><div id="sp"></div>';
  const rule = arg && !RULE2TAB[arg] && R.klassen.some(k => k.id === arg) ? arg : null;
  spiek($('#sp'), rule ? 'klassen' : RULE2TAB[arg] || arg || 'stappenplan');
  const target = arg && document.getElementById('r-' + arg); if (target) target.scrollIntoView();
};
A.openSide = function (rule) {
  const side = $('#side');
  const sess = A.sess;
  if (sess && sess.q && !sess.q.checked && !sess.toets && A.S.settings.spiekHint && !sess.q.spiekUsed) { sess.q.spiekUsed = true; sess.q.hints++; const hc = $('#hc'); if (hc) hc.textContent = '(' + sess.q.hints + ')'; A.toast('Het spiekbriefje telt als 1 hint voor deze vraag.'); }
  side.innerHTML = '<aside class="side" role="dialog" aria-label="Spiekbriefje"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Spiekbriefje</h2><button id="closeSide" aria-label="Sluit het spiekbriefje (Esc)">✕ Sluiten</button></div><div id="sideBody"></div></aside>';
  const klas = rule && R.klassen.some(k => k.id === rule);
  spiek($('#sideBody'), klas ? 'klassen' : RULE2TAB[rule] || 'stappenplan', '', true);
  const t = rule && document.getElementById('r-' + rule); if (t) setTimeout(() => t.scrollIntoView(), 0);
  $('#closeSide').onclick = A.closeSide; $('#closeSide').focus();
};
A.closeSide = function () { $('#side').innerHTML = ''; const i = $('#ans'); if (i) i.focus(); };

/* ================= Resultaten ================= */
V.resultaten = function (main) {
  const S = A.S, H = S.history.filter(h => A.byId[h.id]);
  const ok = H.filter(h => h.status === 'juist').length, half = H.filter(h => h.status === 'half').length;
  const cls = {};
  H.forEach(h => { const k = h.hg; cls[k] = cls[k] || []; cls[k].push(h); });
  const sc = l => l.reduce((s, h) => s + (h.status === 'juist' ? 1 : h.status === 'half' ? .5 : 0), 0);
  const ft = {};
  H.forEach(h => { if (h.status !== 'juist' && h.ft && h.ft !== 'weetniet') ft[h.ft] = (ft[h.ft] || 0) + 1; });
  const days = {};
  H.forEach(h => { const d = new Date(h.t); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); days[k] = days[k] || []; days[k].push(h); });
  const dayKeys = Object.keys(days).sort().slice(-14);
  const fouten = H.filter(h => h.status !== 'juist').slice().reverse();
  main.innerHTML = `<h1>Resultaten</h1>
  ${H.length ? '' : '<p class="panel">Nog geen resultaten. Begin te oefenen via <a href="#oefenen">Oefenen</a>.</p>'}
  <div class="tiles"><div class="tile" style="min-height:0"><span class="mute">Vragen</span><b style="font-size:30px">${H.length}</b></div><div class="tile" style="min-height:0"><span class="mute">Juist</span><b style="font-size:30px">${A.pct(ok + half / 2, H.length)} %</b><span class="mute">${ok} juist · ${half} half</span></div><div class="tile" style="min-height:0"><span class="mute">Langste reeks</span><b style="font-size:30px">🔥 ${S.totals.langste || 0}</b></div><div class="tile" style="min-height:0"><span class="mute">Tijd geoefend</span><b style="font-size:30px">${A.fmtTime(S.totals.tijd || 0)}</b></div></div>
  ${S.toetsen.length ? '<h2>Toetsen</h2><div class="scroll"><table class="stack"><thead><tr><th>Datum</th><th>Score</th><th>Juist</th><th>Tijd</th></tr></thead><tbody>' + S.toetsen.slice().reverse().map(t => '<tr><td>' + new Date(t.t).toLocaleString('nl-BE') + '</td><td><b>' + String(t.score).replace('.', ',') + ' / 20</b></td><td>' + t.juist + '/' + t.n + '</td><td>' + A.fmtTime(t.dur) + '</td></tr>').join('') + '</tbody></table></div>' : ''}
  ${dayKeys.length ? '<h2>% juist per dag</h2><div role="img" aria-label="Staafdiagram: percentage juist per dag">' + dayKeys.map(k => { const l = days[k]; const p = A.pct(sc(l), l.length); return '<div class="day"><span>' + k.slice(8) + '/' + k.slice(5, 7) + '</span><div class="bar" title="' + p + ' % van ' + l.length + ' vragen"><i style="width:' + p + '%"></i></div><span>' + p + ' %</span></div>'; }).join('') + '</div>' : ''}
  ${H.length ? `<h2>Per stofklasse</h2><div class="scroll"><table class="stack"><thead><tr><th>Klasse</th><th>Vragen</th><th>Juist</th><th>Trend (laatste 20)</th><th></th></tr></thead><tbody>${Object.entries(cls).sort((a, b) => sc(a[1]) / a[1].length - sc(b[1]) / b[1].length).map(([k, l]) => { const p = A.pct(sc(l), l.length); const l20 = l.slice(-20); const p20 = A.pct(sc(l20), l20.length); const tr = l.length < 6 ? '–' : p20 > p + 3 ? '▲ ' + p20 + ' %' : p20 < p - 3 ? '▼ ' + p20 + ' %' : '= ' + p20 + ' %'; return `<tr><td>${esc(A.KLASLABEL[k] || k)}</td><td>${l.length}</td><td><div class="row" style="gap:6px;flex-wrap:nowrap"><div class="bar" style="width:80px"><i style="width:${p}%"></i></div>${p} %</div></td><td>${tr}</td><td><button data-cls="${k}">Oefen deze klasse</button></td></tr>`; }).join('')}</tbody></table></div>` : ''}
  ${Object.keys(ft).length ? `<h2>Per fouttype</h2><div class="scroll"><table class="stack"><thead><tr><th>Fouttype</th><th>Hoe vaak</th><th></th><th></th></tr></thead><tbody>${Object.entries(ft).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<tr><td>${esc(Chem.FOUTTYPES[k] || k)}</td><td>${n}×</td><td>${A.M.some(m => m.fouteNamen.some(f => f.fouttype === k && !f.andere)) ? '<button data-ft="' + k + '">Oefen dit</button>' : ''}</td><td><a href="#spiekbriefje/${Chem.FOUTREGEL[k] || 'stappenplan'}">Lees de regel</a></td></tr>`).join('')}</tbody></table></div>` : ''}
  ${fouten.length ? `<h2>Mijn fouten</h2><div class="row" style="margin-bottom:8px"><label>Klasse <select id="fK"><option value="">alle</option>${[...new Set(fouten.map(h => h.hg))].map(k => '<option value="' + k + '">' + esc(A.KLASLABEL[k] || k) + '</option>').join('')}</select></label><label>Modus <select id="fM"><option value="">alle</option>${['sn', 'ns', 'fv', 'mc'].map(k => '<option value="' + k + '">' + A.MODENAAM[k] + '</option>').join('')}</select></label><label>Fouttype <select id="fT"><option value="">alle</option>${Object.keys(ft).map(k => '<option value="' + k + '">' + esc(Chem.FOUTTYPES[k] || k) + '</option>').join('')}</select></label></div><div id="fList"></div>` : ''}
  <h2>Gemelde vragen</h2>${S.gemeld.length ? '<div class="scroll"><table class="stack"><thead><tr><th>Datum</th><th>Vraag</th><th>Jouw antwoord</th><th>Volgens de app juist</th><th></th></tr></thead><tbody>' + S.gemeld.map((g, i) => '<tr><td>' + new Date(g.t).toLocaleDateString('nl-BE') + '</td><td>' + esc(g.vraag) + '</td><td>' + esc(g.antwoord) + '</td><td>' + esc((g.juist || []).join(' · ')) + '</td><td><button data-unmeld="' + i + '" aria-label="Melding verwijderen">🗑</button></td></tr>').join('') + '</tbody></table></div><button id="expMeld">Exporteer gemelde vragen</button>' : '<p class="mute">Geen. Vind je dat de app je ten onrechte fout rekende? Klik dan na het nakijken op "Toch juist? Meld het".</p>'}
  <h2>Gegevens</h2><div class="row"><button id="exp">Exporteer (JSON)</button><button id="imp">Importeer</button><button id="wipe" style="border-color:var(--bad);color:var(--bad)">Alles wissen</button></div>`;
  function renderF() {
    const k = $('#fK').value, mo = $('#fM').value, t = $('#fT').value;
    const l = fouten.filter(h => (!k || h.hg === k) && (!mo || h.mode === mo) && (!t || h.ft === t)).slice(0, 200);
    $('#fList').innerHTML = l.length ? '<div class="scroll"><table class="stack"><thead><tr><th>Datum</th><th>Molecule</th><th>Modus</th><th>Jouw antwoord</th><th>Juist</th><th>Fouttype</th><th></th></tr></thead><tbody>' + l.map(h => { const m = A.byId[h.id]; return `<tr><td>${new Date(h.t).toLocaleDateString('nl-BE')}</td><td>${A.mini(m)}</td><td>${A.MODENAAM[h.mode] || h.mode}</td><td>${esc(h.ans || '')}</td><td>${esc(A.prefName(m))}</td><td>${esc(Chem.FOUTTYPES[h.ft] || (h.ft === 'weetniet' ? 'Ik weet het niet' : h.status === 'half' ? 'half juist' : ''))}</td><td><button data-why="${m.id}">Waarom?</button></td></tr>`; }).join('') + '</tbody></table></div>' : '<p class="mute">Geen fouten met deze filter.</p>';
    A.bindWhy($('#fList'));
  }
  if (fouten.length) { renderF(); ['#fK', '#fM', '#fT'].forEach(s => $(s).onchange = renderF); }
  $$('[data-cls]', main).forEach(b => b.onclick = () => {
    const k = b.dataset.cls;
    let pool = A.pool(null, { ignoreNiveau: false }).filter(m => m.hoofdgroep === k);
    if (!pool.length) pool = A.pool(null, { ignoreNiveau: true }).filter(m => m.hoofdgroep === k);
    if (!pool.length) pool = A.M.filter(m => m.hoofdgroep === k && m.fg <= 1);
    if (!pool.length) pool = A.M.filter(m => m.hoofdgroep === k);
    A.startSession('klasse', { pool, ignoreNiveau: true, titel: 'Oefen: ' + (A.KLASLABEL[k] || k) });
  });
  $$('[data-ft]', main).forEach(b => b.onclick = () => {
    const k = b.dataset.ft;
    let pool = A.pool(null, { ignoreNiveau: true }).filter(m => m.fouteNamen.some(f => f.fouttype === k && !f.andere));
    if (!pool.length) pool = A.M.filter(m => m.fouteNamen.some(f => f.fouttype === k && !f.andere));
    A.startSession('fouttype', { pool, ft: k, ignoreNiveau: true, titel: 'Oefen: ' + Chem.FOUTTYPES[k] });
  });
  $$('[data-unmeld]', main).forEach(b => b.onclick = () => { S.gemeld.splice(+b.dataset.unmeld, 1); A.save(); V.resultaten(main); });
  const em = $('#expMeld'); if (em) em.onclick = () => offerFile('gemelde-vragen.json', 'application/json', JSON.stringify(S.gemeld, null, 1));
  $('#exp').onclick = () => offerFile('nomenclatuur-voortgang.json', 'application/json', JSON.stringify(Object.assign({ app: 'nomenclatuur-oefenen', export: new Date().toISOString() }, S)));
  $('#imp').onclick = () => A.dialog({
    titel: 'Importeer voortgang', html: '<p>Kies een JSON-bestand dat je eerder exporteerde, of plak de inhoud hieronder. Je huidige gegevens worden pas vervangen als het bestand geldig is.</p><p><input type="file" id="impF" accept=".json,application/json" aria-label="Kies een JSON-bestand"></p><textarea id="impT" style="width:100%;height:120px" aria-label="Plak hier de JSON"></textarea><p class="err" id="impE" role="alert"></p>',
    knoppen: [{ label: 'Annuleren' }, { label: 'Importeren', p: true, fn: () => { const t = $('#impT').value.trim(); if (!t) { $('#impE').textContent = 'Kies een bestand of plak de inhoud.'; return false; } return doImport(t); } }],
    onOpen: body => { $('#impF', body).onchange = e => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { $('#impT').value = rd.result; }; rd.readAsText(f); }; }
  });
  function doImport(t) {
    let d;
    try { d = JSON.parse(t); } catch (e) { $('#impE').textContent = 'Dit is geen geldig JSON-bestand. Er werd niets overschreven.'; return false; }
    if (!d || typeof d !== 'object' || !Array.isArray(d.history) || !d.mix || !d.settings) { $('#impE').textContent = 'Dit bestand komt niet van deze app (history, mix of settings ontbreekt). Er werd niets overschreven.'; return false; }
    const st = A.defaults();
    const merged = JSON.parse(JSON.stringify(st));
    for (const k in st) if (k in d) merged[k] = d[k];
    merged.mix = Object.assign(st.mix, d.mix); merged.mix.on = Object.assign(st.mix.on, d.mix.on || {}); merged.mix.rol = Object.assign(st.mix.rol, d.mix.rol || {});
    merged.settings = Object.assign(st.settings, d.settings);
    merged.history = d.history.filter(h => h && h.id && h.status);
    A.S = merged; A.save(true); A.applyTheme(); A.toast('Geïmporteerd: ' + merged.history.length + ' antwoorden.');
    setTimeout(() => V.resultaten(main), 0);
    return true;
  }
  $('#wipe').onclick = () => A.dialog({ titel: 'Alles wissen?', html: '<p>Al je resultaten, je herhaalbakjes, je presets, je verzameling en je instellingen worden gewist. Dit kan niet ongedaan gemaakt worden. Exporteer eerst als je een kopie wil houden.</p>', knoppen: [{ label: 'Annuleren', p: true }, { label: 'Ja, alles wissen', danger: true, fn: () => { A.S = A.defaults(); A.sess = null; A.save(true); A.applyTheme(); A.updateHeader(); A.toast('Alles is gewist.'); V.resultaten(main); } }] });
};

/* ================= Instellingen ================= */
V.instellingen = function (main) {
  const s = A.S.settings;
  const seg = (key, opts, label) => '<div class="card"><b>' + label + '</b><div class="seg" role="group" aria-label="' + esc(label) + '" style="margin-top:8px;flex-wrap:wrap">' + opts.map(([v, l]) => `<button data-set="${key}" data-v="${v}" aria-pressed="${String(s[key]) === String(v)}">${l}</button>`).join('') + '</div></div>';
  const chk = (key, label, help) => `<label class="card" style="display:flex;gap:12px;align-items:flex-start"><input type="checkbox" data-chk="${key}" ${s[key] ? 'checked' : ''} style="width:22px;height:22px;margin-top:3px"><span><b>${label}</b>${help ? '<br><span class="mute" style="font-size:14px">' + help + '</span>' : ''}</span></label>`;
  main.innerHTML = `<h1>Instellingen</h1><div class="grid2">
   ${seg('strengheid', [['streng', 'Streng'], ['normaal', 'Normaal'], ['mild', 'Mild']], 'Strengheid van het nakijken')}
   ${seg('notatie', [['cursus', 'Zoals de cursus (2‑butanol)'], ['nieuw', 'Nieuwe IUPAC (butaan‑2‑ol)']], 'Voorkeursnaam die getoond wordt')}
   ${seg('weergave', [['skelet', 'Skelet'], ['half', 'Halfstructuur'], ['random', 'Willekeurig']], 'Weergave van de structuur')}
   ${seg('thema', [['licht', 'Licht'], ['donker', 'Donker'], ['systeem', 'Systeem']], 'Donkere modus')}
   ${seg('groot', [['false', 'Normaal'], ['true', 'Groot']], 'Lettergrootte')}
   ${seg('competitie', [['true', 'Doe mee'], ['false', 'Niet meedoen']], 'Weekcompetitie (rangen)')}
   <div class="card"><b>Gemengd: verhouding</b><div class="row" style="margin-top:8px">${['Structuur → naam', 'Naam → structuur', 'Fout verbeteren'].map((l, i) => `<label>${l} <input type="number" min="0" max="100" data-gm="${i}" value="${s.gemengd[i]}" style="width:80px"> %</label>`).join('')}</div></div>
   ${chk('label', 'Stofklasse-label tonen tijdens de vraag', 'Uitzetten als het label het antwoord verklapt.')}
   ${chk('hintKost', 'Een hint kost punten', 'Per hint −2 punten (minimum 2 voor een juist antwoord).')}
   ${chk('spiekHint', 'Spiekbriefje openen telt als 1 hint', '')}
   ${chk('leitner', 'Herhaalsysteem (Leitner, 5 bakjes)', 'Wat je fout had, komt vaker terug.')}
   ${chk('adaptief', 'Adaptief niveau per stofklasse', '+1 na 5 juist op rij, −1 na 2 fout op rij (binnen 1–5).')}
   ${chk('raster', 'Rasterpunten in de tekenmodule', '')}
   ${chk('rechttrekken', 'Tekening automatisch rechttrekken', 'Na elke nieuwe binding of ring zet de tekenmodule je skelet netjes: zigzag met hoeken van 120°, regelmatige ringen, cis/trans blijft behouden.')}
   ${chk('geluid', 'Geluid bij juist/fout', '')}
  </div>
  <div class="panel" style="margin-top:16px"><b>Wat betekent de strengheid?</b><ul style="margin:.4em 0"><li><b>Streng</b> (zoals op het examen): alleen exact de schrijfwijzen van de cursus; trema, komma's en streepjes moeten kloppen.</li><li><b>Normaal</b>: hoofdletters en spaties maken niet uit, trema mag weg; komma i.p.v. streepje is half juist.</li><li><b>Mild</b>: zoals Normaal, en één tikfout in een woord van minstens 5 letters is half juist.</li></ul></div>`;
  $$('[data-set]', main).forEach(b => b.onclick = () => { let v = b.dataset.v; if (v === 'true' || v === 'false') v = v === 'true'; s[b.dataset.set] = v; A.save(); A.applyTheme(); V.instellingen(main); const nb = $(`[data-set="${b.dataset.set}"][data-v="${b.dataset.v}"]`); if (nb) nb.focus(); });
  $$('[data-chk]', main).forEach(c => c.onchange = () => { s[c.dataset.chk] = c.checked; A.save(); });
  $$('[data-gm]', main).forEach(i => i.onchange = () => { s.gemengd[+i.dataset.gm] = Math.max(0, Math.min(100, +i.value || 0)); if (!s.gemengd.some(x => x > 0)) s.gemengd = [45, 40, 15]; A.save(); });
};
A.applyTheme = function () {
  const s = A.S.settings, r = document.documentElement;
  if (s.thema === 'systeem') r.removeAttribute('data-mode'); else r.setAttribute('data-mode', s.thema);
  if (s.groot) r.setAttribute('data-groot', ''); else r.removeAttribute('data-groot');
};

/* ================= ontwikkelaarsscherm (Ctrl+Shift+D) ================= */
V.dev = function (main) {
  main.innerHTML = '<h1>Ontwikkelaarsscherm</h1><p>Zelftest van de databank bij het opstarten: ' + A.M.length + ' moleculen geladen, ' + A.bad.length + ' overgeslagen.</p>' + (A.bad.length ? '<table><tbody>' + A.bad.map(b => '<tr><td>' + esc(b.id) + '</td><td>' + esc(b.naam || '') + '</td><td>' + esc(b.prob.join('; ')) + '</td></tr>').join('') + '</tbody></table>' : '') + '<button class="p" id="full">Volledige zelftest uitvoeren</button><pre id="log" style="white-space:pre-wrap;font-size:13px"></pre>';
  $('#full').onclick = () => {
    const log = $('#log'); const out = []; const t0 = performance.now();
    let selfOk = 0, nameOk = 0, nameN = 0, wrongOk = 0, wrongN = 0, dup = 0;
    const byF = {};
    A.M.forEach(m => {
      const g2 = { atoms: m.g.atoms.map(a => ({ el: a.el, x: -a.y, y: a.x, charge: a.charge })), bonds: m.g.bonds.slice().reverse() };
      if (Chem.compareDrawing(g2, m, !!m.stereo).ok) selfOk++; else out.push('Zelfvergelijking faalt: ' + m.id + ' ' + m.namen.voorkeur);
      A.allNames(m).forEach(n => { nameN++; const r = Chem.checkName(n, m, { strengheid: 'streng', triviaal: true, radico: true, index: A.index }); if (r.status === 'juist') nameOk++; else out.push('Naam niet aanvaard: ' + m.id + ' "' + n + '"'); });
      m.fouteNamen.forEach(f => { wrongN++; const r = Chem.checkName(f.naam, m, { strengheid: 'normaal', index: A.index }); if (r.status === 'fout') wrongOk++; else out.push('Foute naam aanvaard: ' + m.id + ' "' + f.naam + '"'); });
      const f = Chem.formula(Chem.prepare(m.g)); (byF[f] = byF[f] || []).push(m);
    });
    Object.values(byF).forEach(l => { for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { if (Chem.isomorphism(Chem.prepare(l[i].g), Chem.prepare(l[j].g)) && !(l[i].stereo && l[j].stereo)) { dup++; out.push('Mogelijk dubbel: ' + l[i].id + ' / ' + l[j].id); } } });
    log.textContent = 'Zelfvergelijking (gedraaide tekening): ' + selfOk + '/' + A.M.length + '\nAanvaarde namen juist (streng): ' + nameOk + '/' + nameN + '\nFoute namen herkend als fout: ' + wrongOk + '/' + wrongN + '\nDubbele moleculen (zonder stereo): ' + dup + '\nDuur: ' + Math.round(performance.now() - t0) + ' ms\n\n' + out.slice(0, 200).join('\n');
  };
};

/* ================= router en opstart ================= */
const SCREENS = ['start', 'oefenen', 'mix', 'playground', 'tekenblad', 'uitdaging', 'encyclopedie', '3d', 'periodiek', 'dashboard', 'games', 'duel', 'spiekbriefje', 'eigenschappen', 'reacties', 'resultaten', 'instellingen', 'app', 'vraag', 'dev', 'toetsklaar', 'klaar'];
const ALIAS = { tekenblad: 'playground', resultaten: 'dashboard' };
const TITELS = { start: 'Chemifying – organische chemie leren en oefenen', vraag: 'Vraag', eigenschappen: 'Fysische eigenschappen', '3d': '3D-viewer', periodiek: 'Periodiek systeem', uitdaging: 'Dagelijkse uitdaging', mix: 'Mijn mix', oefenen: 'Oefenen', playground: 'Chemistry Playground', encyclopedie: 'Encyclopedie', dashboard: 'Dashboard', games: 'Games', duel: 'Molecuulduel', spiekbriefje: 'Spiekbriefje', reacties: 'Reacties', instellingen: 'Instellingen', app: 'App op je telefoon', dev: 'Controle' };
A.route = function () {
  const h = (location.hash || '#start').slice(1).split('/');
  let scr = SCREENS.includes(h[0]) ? h[0] : 'start';
  if (ALIAS[scr] && V[ALIAS[scr]]) scr = ALIAS[scr];
  if (!V[scr]) scr = V.start ? 'start' : 'oefenen';
  if (scr === 'vraag' && !(A.sess && A.sess.q)) scr = 'oefenen';
  if (scr === 'toetsklaar' || scr === 'klaar') return;
  const main = $('#main');
  const here = '#' + (scr === 'vraag' ? 'oefenen' : scr) + (h[1] && scr === 'oefenen' ? '/' + h[1] : '');
  $$('nav a').forEach(a => { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#nav').classList.remove('open'); $('#hamb').setAttribute('aria-expanded', 'false');
  A.closeSide();
  if (A.beforeRoute) A.beforeRoute(scr);
  try { V[scr](main, h[1]); }
  catch (e) { console.error(e); main.innerHTML = '<div class="fb bad"><div class="t">Er ging iets mis op dit scherm</div><p>' + esc(e.message) + '</p><p><a href="#start">Terug naar het startscherm</a></p></div>'; }
  if (scr !== 'vraag') G.scrollTo(0, 0);
  document.title = scr === 'start' ? TITELS.start : (TITELS[scr] || scr) + ' – Chemifying';
  if (A.afterRoute) A.afterRoute(scr);
};

function keys(e) {
  const t = e.target;
  const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  const inCanvas = t && t.closest && t.closest('.canvas');
  if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) { e.preventDefault(); location.hash = '#dev'; return; }
  if (e.key === 'Escape') { if ($('#modal').innerHTML) { A.closeModal && A.closeModal(); return; } if ($('#side').innerHTML) { A.closeSide(); return; } }
  const onQ = location.hash === '#vraag' && A.sess && A.sess.q;
  if (!onQ || $('#modal').innerHTML) return;
  const q = A.sess.q;
  if (e.key === 'Enter' && !typing && !(t && t.tagName === 'BUTTON')) { e.preventDefault(); if (q.checked) A.nextQuestion(); else { const c = $('#chk'); if (c) c.click(); } return; }
  if (typing || inCanvas || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === 'h' || e.key === 'H') && q.giveHint) { e.preventDefault(); q.giveHint(); return; }
  if (q.mode === 'mc' && !q.checked && /^[1-4]$/.test(e.key)) { const b = $('.choice button[data-c="' + (+e.key - 1) + '"]'); if (b) { e.preventDefault(); b.click(); } }
}

A.boot = function () {
  A.load();
  A.applyTheme();
  if (A.memOnly) A.banner('Je voortgang kan niet bewaard worden (de opslag van je browser is uitgeschakeld). De app werkt verder, maar vergeet alles als je de pagina sluit.');
  $('#hamb').onclick = () => { const n = $('#nav'); n.classList.toggle('open'); const o = n.classList.contains('open'); $('#hamb').setAttribute('aria-expanded', String(o)); $('#hamb').setAttribute('aria-label', o ? 'Menu sluiten' : 'Menu openen'); };
  document.addEventListener('keydown', keys);
  G.addEventListener('hashchange', A.route);
  G.addEventListener('error', e => { try { A.toast('Er ging iets mis: ' + (e.message || 'onbekende fout') + '. Je kan gewoon verder.', null, 4000); } catch (x) {} });
  G.addEventListener('unhandledrejection', e => { try { A.toast('Er ging iets mis. Je kan gewoon verder.', null, 4000); } catch (x) {} });
  const go = list => { A.initMolecules(list); A.updateHeader(); A.route(); if (A.S.toets && !A.S.toets.done) A.toast('Je hebt nog een toets lopen. Ga verder via het startscherm.', null, 5000); };
  if (G.MOLECULES) return go(G.MOLECULES);
  fetch('molecules.json').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(go).catch(err => {
    $('#main').innerHTML = '<div class="fb bad"><div class="t">De moleculendatabank kon niet geladen worden</div><p>' + esc(err.message) + '. Herlaad de pagina.</p></div>';
  });
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', A.boot); else A.boot();
})(window);

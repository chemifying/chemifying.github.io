/* oefen.js – startscherm, oefensessies, vraagschermen (Structuur→naam, Naam→structuur, Fout verbeteren, Meerkeuze), toetsmodus. */
(function (G) {
'use strict';
const A = G.App, Chem = G.Chem, Editor = G.Editor;
const { $, $$, esc } = A;
const V = A.views = A.views || {};
const ROOTS = { 1: 'meth', 2: 'eth', 3: 'prop', 4: 'but', 5: 'pent', 6: 'hex', 7: 'hept', 8: 'oct', 9: 'non', 10: 'dec' };
const MODENAAM = { sn: 'Structuur → naam', ns: 'Naam → structuur', fv: 'Fout verbeteren', mc: 'Meerkeuze', gemengd: 'Gemengd', toets: 'Toetsmodus', herhaal: 'Herhaal mijn fouten', klasse: 'Oefen deze klasse', fouttype: 'Oefen dit fouttype', slim: 'Slimme oefenmodus', tijdrit: 'Tijdrit', onderwerp: 'Oefen dit onderwerp' };
A.MODENAAM = MODENAAM;

/* ---------- kleine tekeningen voor de tegels ---------- */
function tilePic(kind) {
  const s = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const zig = '<path d="M8 44 L24 34 L40 44 L56 34" ' + s + '/>';
  if (kind === 'sn') return '<svg viewBox="0 0 160 64" aria-hidden="true">' + zig + '<path d="M56 34 L56 16" ' + s + '/><text x="70" y="47" font-size="22" fill="currentColor">→ Aa</text></svg>';
  if (kind === 'ns') return '<svg viewBox="0 0 160 64" aria-hidden="true"><text x="4" y="45" font-size="22" fill="currentColor">Aa →</text><g transform="translate(64,0)">' + zig + '</g></svg>';
  if (kind === 'gemengd') return '<svg viewBox="0 0 160 64" aria-hidden="true"><path d="M10 20 C60 20 80 44 140 44 M10 44 C60 44 80 20 140 20" ' + s + '/><path d="M130 12 L142 20 L130 28 M130 36 L142 44 L130 52" ' + s + '/></svg>';
  return '<svg viewBox="0 0 160 64" aria-hidden="true"><text x="4" y="42" font-size="22" fill="currentColor" text-decoration="line-through">2-etyl</text><path d="M96 34 L110 46 L132 18" ' + s + ' stroke="var(--ok)"/></svg>';
}

/* ================= startscherm ================= */
V.oefenen = function (main) {
  const S = A.S, mix = S.mix;
  const pool = A.pool();
  const dm = pool.length ? null : A.diagnoseMix();
  const sel = A.startMode || 'sn';
  const hero = A.M.find(m => m.namen.voorkeur === '4-methyl-2-pentanol') || A.M.find(m => m.namen.voorkeur === '2-butanol') || A.M[0];
  const resume = A.sess && !A.sess.done ? '<div class="card" style="margin:12px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span>Je hebt een sessie bezig: <b>' + esc(MODENAAM[A.sess.mode]) + '</b>, vraag ' + (A.sess.i + 1) + (A.sess.n ? '/' + A.sess.n : '') + '.</span><button class="p" id="resume">Ga verder</button><button id="stopSess">Stoppen</button></div>' : '';
  const toetsResume = S.toets && !S.toets.done && !(A.sess && A.sess.mode === 'toets') ? '<div class="card" style="margin:12px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span>Er loopt nog een <b>toets</b> (vraag ' + (S.toets.i + 1) + '/' + S.toets.items.length + ').</span><button class="p" id="resumeToets">Toets verdergaan</button><button id="dropToets">Toets stopzetten</button></div>' : '';
  const errs = S.history.filter(h => h.status !== 'juist');
  const tiles = [['sn', 'Structuur → naam', 'Je ziet een structuur en typt de naam'], ['ns', 'Naam → structuur', 'Je krijgt een naam en tekent de structuur'], ['gemengd', 'Gemengd', 'Wisselt af tussen structuur → naam, naam → structuur en fout verbeteren'], ['fv', 'Fout verbeteren', 'Je krijgt een foute naam en typt de juiste naam']];
  const small = [['mc', 'Meerkeuze', 'Kies de juiste naam of structuur uit vier antwoorden: ideaal om mee te beginnen'], ['toets', 'Toetsmodus', '20 vragen, geen hints, optionele timer, score op 20'], ['herhaal', 'Herhaal mijn fouten', 'Alleen moleculen die je eerder fout had']];
  const n = mix.aantal;
  main.innerHTML = `
  <div class="hero"><div><h1>Nomenclatuur oefenen</h1><p style="font-size:18px">Oefen de naamgeving (nomenclatuur) van organische verbindingen zoals in de cursus: van structuur naar naam, van naam naar structuur, en foute namen verbeteren.</p></div>
  <div class="art molbox" aria-hidden="true">${hero ? A.molSvg(hero, { numbering: hero.nummering, color: true }) : ''}</div></div>
  ${resume}${toetsResume}
  <h2 class="sr">Kies een modus</h2>
  <div class="tiles" role="radiogroup" aria-label="Oefenmodus">${tiles.map(t => `<button class="tile${sel === t[0] ? ' sel' : ''}" role="radio" aria-checked="${sel === t[0]}" data-m="${t[0]}"><span class="pic">${tilePic(t[0])}</span><b>${t[1]}${sel === t[0] ? ' <span class="chk">✓ gekozen</span>' : ''}</b><span class="mute">${t[2]}</span></button>`).join('')}</div>
  <div class="tiles small" role="radiogroup" aria-label="Andere modi">${small.map(t => `<button class="tile${sel === t[0] ? ' sel' : ''}" role="radio" aria-checked="${sel === t[0]}" data-m="${t[0]}"><b>${t[1]}${sel === t[0] ? ' <span class="chk">✓ gekozen</span>' : ''}</b><span class="mute">${t[2]}${t[0] === 'herhaal' ? ' (' + new Set(errs.map(h => h.id)).size + ' moleculen)' : ''}</span></button>`).join('')}</div>
  <div class="panel" style="display:flex;flex-direction:column;gap:12px">
    <div><b>Je oefent:</b> ${esc(A.mixSummary())} · niveau ${mix.niveau}${mix.mengen ? ' (gemengd)' : ''} · ${pool.length} moleculen beschikbaar <a href="#mix" class="linkbtn" style="margin-left:8px">Mix aanpassen</a></div>
    <div class="row" id="optsRow"></div>
    ${dm ? '<p class="err" role="alert" style="margin:0">' + esc(dm) + '</p>' : pool.length < 10 ? '<p style="margin:0;color:var(--half)" role="status">Je mix bevat maar ' + pool.length + ' moleculen, vragen zullen snel herhalen. Zet een extra klasse aan of vink "niveaus mengen" aan.</p>' : ''}
    <div class="row"><button class="p" id="start" ${pool.length ? '' : 'disabled aria-disabled="true"'} style="min-width:160px;font-size:18px">Start oefening</button><span class="mute" id="startWhy"></span></div>
  </div>
  <h2 style="margin-top:24px">Meer oefenen</h2>
  <div class="grid2">
    <a class="card" href="#eigenschappen" style="text-decoration:none;color:inherit;display:block"><b style="font-size:18px">🌡️ Fysische eigenschappen</b><br><span class="mute">Kookpunten, intermoleculaire krachten, oplosbaarheid en zuursterkte: leren en oefenen.</span></a>
    <a class="card" href="#reacties" style="text-decoration:none;color:inherit;display:block"><b style="font-size:18px">⚗️ Reacties</b><br><span class="mute">Organische reacties uit L1–L9 (product tekenen, meerkeuze) en Chemisch rekenen.</span></a>
  </div>`;
  function opts() {
    const m = A.startMode || 'sn';
    let h = '';
    if (m === 'toets') {
      const t = A.toetsTimer || 0;
      h = '<span>Timer:</span><span class="seg" role="group" aria-label="Timer">' + [0, 15, 30, 45].map(x => `<button data-tm="${x}" aria-pressed="${t === x}">${x ? x + ' min' : 'uit'}</button>`).join('') + '</span><span class="mute">20 vragen, gemengde modi, geen hints en geen feedback tijdens de toets.</span>';
    } else {
      h = '<span>Aantal vragen:</span><span class="seg" role="group" aria-label="Aantal vragen">' + [10, 20, 50, 0].map(x => `<button data-n="${x}" aria-pressed="${n === x}"${x ? '' : ' aria-label="onbeperkt" title="onbeperkt"'}>${x || '∞'}</button>`).join('') + '</span>';
      if (m === 'fv') h += `<label class="row" style="gap:6px"><input type="checkbox" id="ftK" ${A.S.settings.foutType ? 'checked' : ''}> ook het type fout kiezen</label><label class="row" style="gap:6px"><input type="checkbox" id="zS" ${A.S.settings.zonderStructuur ? 'checked' : ''}> zonder structuur (eerst zelf bedenken)</label>`;
      if (m === 'mc') h += '<span>Variant:</span><span class="seg" role="group" aria-label="Variant meerkeuze">' + [['beide', 'afwisselend'], ['naam', 'kies de naam'], ['structuur', 'kies de structuur']].map(([k, l]) => `<button data-mv="${k}" aria-pressed="${A.S.settings.mcVariant === k}">${l}</button>`).join('') + '</span>';
      if (m === 'gemengd') { const g = A.S.settings.gemengd; h += '<span class="mute">Verhouding structuur→naam / naam→structuur / fout verbeteren: ' + g.join(' / ') + ' (aan te passen in Instellingen)</span>'; }
    }
    $('#optsRow').innerHTML = h;
    $$('#optsRow [data-n]').forEach(b => b.onclick = () => { A.S.mix.aantal = +b.dataset.n; A.save(); V.oefenen(main); });
    $$('#optsRow [data-tm]').forEach(b => b.onclick = () => { A.toetsTimer = +b.dataset.tm; opts(); });
    $$('#optsRow [data-mv]').forEach(b => b.onclick = () => { A.S.settings.mcVariant = b.dataset.mv; A.save(); opts(); });
    const f = $('#ftK'); if (f) f.onchange = () => { A.S.settings.foutType = f.checked; A.save(); };
    const z = $('#zS'); if (z) z.onchange = () => { A.S.settings.zonderStructuur = z.checked; A.save(); };
  }
  opts();
  $$('.tile', main).forEach(b => b.onclick = () => { A.startMode = b.dataset.m; V.oefenen(main); const t = $('.tile[data-m="' + b.dataset.m + '"]'); if (t) t.focus(); });
  $('#start').onclick = () => A.startSession(A.startMode || 'sn');
  const r = $('#resume'); if (r) r.onclick = () => { location.hash = '#vraag'; };
  const st = $('#stopSess'); if (st) st.onclick = () => { A.endSession(); };
  const rt = $('#resumeToets'); if (rt) rt.onclick = () => A.resumeToets();
  const dt = $('#dropToets'); if (dt) dt.onclick = () => A.confirm('De lopende toets stopzetten? De vragen die je al beantwoordde, worden niet bewaard.', () => { A.S.toets = null; A.save(true); V.oefenen(main); }, 'Stopzetten');
};

/* ================= sessies ================= */
A.startSession = function (mode, extra) {
  extra = extra || {};
  const S = A.S;
  let pool = extra.pool || A.pool();
  if (mode === 'herhaal') {
    const last = {};
    S.history.forEach(h => { last[h.id] = h.status; });
    const ids = Object.keys(last).filter(id => last[id] !== 'juist' && A.byId[id]);
    const inMix = ids.map(id => A.byId[id]).filter(m => A.allowed(m, null, { ignoreNiveau: true }));
    if (!ids.length) { A.dialog({ titel: 'Geen fouten om te herhalen', tekst: 'Je hebt nog geen vragen fout (of je hebt ze intussen allemaal juist). Oefen eerst wat in een andere modus.' }); return; }
    if (!inMix.length && !extra.force) {
      A.dialog({ titel: 'Je fouten vallen buiten je mix', tekst: 'Je hebt ' + ids.length + ' moleculen fout, maar geen enkele past in je huidige mix. Wil je ze toch oefenen (je mix wordt dan genegeerd)?', knoppen: [{ label: 'Annuleren' }, { label: 'Toch oefenen', p: true, fn: () => A.startSession('herhaal', { force: true }) }] });
      return;
    }
    pool = inMix.length ? inMix : ids.map(id => A.byId[id]);
    extra.ignoreNiveau = true;
  }
  if (!pool.length) { A.toast(A.diagnoseMix(), null, 6000); return; }
  if (mode === 'toets') return A.startToets(pool);
  A.sess = { mode, n: extra.n !== undefined ? extra.n : S.mix.aantal, i: 0, score: 0, streak: 0, recent: [], lastHg: null, results: [], pool, deferred: [], ignoreNiveau: !!extra.ignoreNiveau, ft: extra.ft || null, titel: extra.titel || MODENAAM[mode], t0: Date.now() };
  if (pool.length < 6) A.toast('Je mix bevat maar ' + pool.length + ' moleculen: dezelfde vraag kan snel terugkomen.', null, 4000);
  A.nextQuestion();
};
A.endSession = function () { if (A.sess) { A.lastScore = A.sess.score; A.sess.done = true; } A.sess = null; A.updateHeader(); if (location.hash !== '#oefenen') location.hash = '#oefenen'; else A.route(); };

function chooseMode(sess) {
  const m = sess.mode;
  if (['sn', 'ns', 'fv', 'mc'].includes(m)) return m;
  if ((m === 'slim' || m === 'tijdrit') && A.modeFor) return A.modeFor(sess);
  if (m === 'fouttype') return 'fv';
  if (m === 'gemengd') { const g = A.S.settings.gemengd; return A.pickWeighted(['sn', 'ns', 'fv'], x => g[['sn', 'ns', 'fv'].indexOf(x)]); }
  if (m === 'toets') return A.pickWeighted(['sn', 'ns', 'fv', 'mc'], x => ({ sn: 35, ns: 30, fv: 15, mc: 20 })[x]);
  return Math.random() < 0.55 ? 'sn' : 'ns';
}
const usableWrong = (m, ft) => m.fouteNamen.filter(f => !f.andere && (!ft || f.fouttype === ft));

/* bouw een vraag (serialiseerbaar, zodat een toets kan hervat worden) */
A.makeQuestion = function (sess) {
  let mode = chooseMode(sess);
  let mol = null;
  if (mode === 'fv') { mol = A.pickMolecule(sess.pool, sess, m => usableWrong(m, sess.ft).length > 0); if (!mol) mode = 'sn'; }
  if (mode === 'mc' && sess.pool.length < 4) { const m2 = A.pickMolecule(sess.pool, sess, m => usableWrong(m).length >= 3); if (m2) mol = m2; else mode = 'sn'; }
  if (!mol) mol = A.pickMolecule(sess.pool, sess);
  if (!mol) return null;
  const q = { id: mol.id, mode };
  const on = A.S.mix.on;
  if (mode === 'ns') {
    let name = A.prefName(mol), kind = 'sys';
    if (on.triviaal && mol.namen.triviaal.length && Math.random() < 0.3) { name = mol.namen.triviaal[A.rnd(mol.namen.triviaal.length)]; kind = 'triv'; }
    else if (on.radico && A.depOk('radico') && mol.namen.radicofunctioneel.length && Math.random() < 0.3) { name = mol.namen.radicofunctioneel[0]; kind = 'radico'; }
    q.shown = name; q.kind = kind;
  }
  if (mode === 'fv') {
    const w = usableWrong(mol, sess.ft); const f = w[A.rnd(w.length)];
    q.wrongName = f.naam; q.wrongFt = f.fouttype; q.wrongUitleg = f.uitleg || '';
    q.noStruct = !!A.S.settings.zonderStructuur && !sess.toets;
  }
  if (mode === 'mc') {
    let v = A.S.settings.mcVariant; if (v === 'beide' || sess.mode !== 'mc') v = Math.random() < 0.6 ? 'naam' : 'structuur';
    if (v === 'structuur' && sess.pool.length < 4) v = 'naam';
    q.sub = v;
    if (v === 'naam') {
      const correct = A.prefName(mol);
      const opts = [];
      const add = n => { if (!n || opts.length >= 3) return; const k = Chem.deacc(Chem.basicNorm(n)); if (k === Chem.deacc(Chem.basicNorm(correct)) || opts.some(o => Chem.deacc(Chem.basicNorm(o)) === k) || A.allNames(mol).some(x => Chem.deacc(Chem.basicNorm(x)) === k)) return; opts.push(n); };
      A.shuffle(usableWrong(mol)).forEach(f => add(f.naam));
      // plaatsisomeren (zelfde brutoformule) uit de mix
      if (opts.length < 3) A.shuffle(sess.pool.filter(m => m.id !== mol.id && m.formule === mol.formule)).forEach(m => add(A.prefName(m)));
      if (opts.length < 3) A.shuffle(sess.pool.filter(m => m.id !== mol.id && m.hoofdgroep === mol.hoofdgroep)).forEach(m => add(A.prefName(m)));
      if (opts.length < 3) A.shuffle(sess.pool.filter(m => m.id !== mol.id)).forEach(m => add(A.prefName(m)));
      const all = A.shuffle(opts.concat([correct]));
      q.opts = all; q.answer = all.indexOf(correct);
    } else {
      const others = [];
      const addM = m => { if (others.length < 3 && m.id !== mol.id && !others.includes(m.id)) others.push(m.id); };
      A.shuffle(sess.pool.filter(m => m.formule === mol.formule)).forEach(addM);
      A.shuffle(sess.pool.filter(m => m.hoofdgroep === mol.hoofdgroep && Math.abs(m.atomen.length - mol.atomen.length) <= 2)).forEach(addM);
      A.shuffle(sess.pool).forEach(addM);
      const all = A.shuffle(others.concat([mol.id]));
      q.opts = all; q.answer = all.indexOf(mol.id);
      q.shown = A.prefName(mol);
    }
  }
  return q;
};

A.nextQuestion = function () {
  const sess = A.sess; if (!sess) return;
  if (sess.n && sess.i >= sess.n && !sess.deferred.length) return A.finishSession();
  let q = null;
  // overgeslagen vragen komen na 3 andere vragen terug
  if (sess.deferred.length && (sess.deferred[0].due <= sess.i || (sess.n && sess.i >= sess.n))) q = sess.deferred.shift().q;
  try { if (!q) q = A.makeQuestion(sess); } catch (e) { console.error(e); }
  if (!q) { A.toast('Er ging iets mis bij het kiezen van een vraag.'); return A.finishSession(); }
  q.hints = 0; q.t0 = Date.now(); q.checked = false;
  q.mol = A.byId[q.id];
  sess.q = q;
  sess.recent.push(q.id); if (sess.recent.length > 10) sess.recent.shift();
  sess.lastHg = q.mol.hoofdgroep;
  if (location.hash !== '#vraag') location.hash = '#vraag'; else A.route();
};

/* ================= vraagscherm ================= */
V.vraag = function (main) {
  const sess = A.sess;
  if (!sess || !sess.q) { location.hash = '#oefenen'; return; }
  const q = sess.q;
  try { renderQuestion(main, sess, q); }
  catch (e) {
    console.error(e);
    main.innerHTML = '<div class="fb bad"><div class="t">Er ging iets mis met deze vraag</div><p>We gaan door naar de volgende.</p><button class="p" id="nx">Volgende</button></div>';
    $('#nx').onclick = () => A.nextQuestion();
  }
};

function head(sess, q) {
  const m = q.mol;
  const nr = (sess.i + 1) + (sess.n ? '/' + sess.n : '');
  const lab = A.S.settings.label && !sess.toets ? '<span class="pill">' + esc(A.KLASLABEL[m.hoofdgroep] || m.hoofdgroep) + '</span>' : '';
  const timer = sess.toets && sess.timerEnd ? '<span class="pill" id="timer" aria-live="off"></span>' : '';
  const prog = sess.n ? '<div class="qprog" role="progressbar" aria-label="Voortgang van de sessie" aria-valuemin="0" aria-valuemax="' + sess.n + '" aria-valuenow="' + sess.i + '"><i style="width:' + Math.round(100 * sess.i / sess.n) + '%"></i></div>' : '';
  return prog + `<div class="row" style="justify-content:space-between"><div class="meta" style="margin:0"><span><b>${esc(sess.titel)}</b></span><span>Vraag ${nr}</span>${lab}<span class="pill">niveau ${m.niveau}</span>${sess.deadline ? '<span class="pill" id="rit" aria-live="off">⏱</span>' : ''}${m.cursus ? '<span class="pill" title="' + esc(m.bron || '') + '">uit de cursus</span>' : ''}${timer}</div>
  <div class="row">${sess.toets ? '' : '<button id="spiekBtn" title="Open het spiekbriefje (telt als 1 hint)">📖 Spiekbriefje</button>'}<button id="stopBtn" title="Stoppen en naar het overzicht">Stoppen</button></div></div>`;
}
const KEYS = ['-', ',', '(', ')', 'ë', 'ï', 'Z', 'E', 'cis-', 'trans-', 'o-', 'm-', 'p-', 'N-', 'α', 'β'];
function keyRow() { return '<div class="keys" aria-label="Hulptoetsen">' + KEYS.map(k => `<button type="button" data-k="${esc(k)}" title="Voeg ${esc(k)} in" aria-label="Voeg ${esc(k)} in">${esc(k)}</button>`).join('') + '</div>'; }
function bindKeys(root, input) {
  $$('.keys button', root).forEach(b => b.onclick = () => {
    const k = b.dataset.k; const s = input.selectionStart ?? input.value.length, e = input.selectionEnd ?? input.value.length;
    const ins = k === 'Z' || k === 'E' ? '(' + k + ')-' : k;
    input.value = input.value.slice(0, s) + ins + input.value.slice(e);
    input.focus(); input.setSelectionRange(s + ins.length, s + ins.length);
  });
}

function renderQuestion(main, sess, q) {
  const m = q.mol;
  let body = '';
  const prompt = { sn: 'Geef de naam van deze molecule.', fv: 'Deze naam is fout. Typ de juiste naam.', ns: 'Teken de structuur van:', mc: q.sub === 'naam' ? 'Welke naam is juist voor deze structuur?' : 'Welke structuur hoort bij deze naam?' }[q.mode];
  if (q.mode === 'sn' || q.mode === 'fv') {
    const showStruct = !(q.mode === 'fv' && q.noStruct);
    body = `<div class="q"><div>${showStruct ? '<div class="molbox" id="mb">' + A.molView(m) + '</div>' : '<div class="panel"><p>Zonder structuur: bedenk eerst welke molecule bedoeld is (teken ze eventueel op papier of in het <a href="#tekenblad" target="_self">Tekenblad</a>), en geef dan de juiste naam.</p></div>'}
      ${showStruct && !sess.toets ? '<div class="row" style="margin-top:8px"><button id="numBtn" ' + (q.checked ? '' : 'hidden') + '>Nummering tonen</button><span class="mute" id="legend"></span></div>' : ''}</div>
      <div><p style="margin-top:0">${prompt}</p>
      ${q.mode === 'fv' ? '<p class="big" style="text-decoration:line-through;text-decoration-color:var(--bad);text-decoration-thickness:2px">' + esc(q.wrongName) + '</p>' : ''}
      <form id="f" autocomplete="off"><label for="ans"><b>Naam:</b></label>
      <input type="text" id="ans" style="width:100%;font-size:20px;margin-top:4px" autocapitalize="off" autocorrect="off" spellcheck="false" aria-describedby="fbArea">
      ${keyRow()}
      ${q.mode === 'fv' && A.S.settings.foutType && !sess.toets ? '<label>Type fout: <select id="ftSel"><option value="">— kies —</option>' + Object.entries(Chem.FOUTTYPES).filter(([k]) => !['andere', 'onbekend', 'vorm'].includes(k)).map(([k, v]) => '<option value="' + k + '">' + esc(v) + '</option>').join('') + '</select></label>' : ''}
      <div class="row" style="margin-top:10px" id="btns"></div></form>
      <div id="hintArea"></div><div id="fbArea" aria-live="polite"></div></div></div>`;
  } else if (q.mode === 'ns') {
    const lbl = q.kind === 'triv' ? 'triviale naam' : q.kind === 'radico' ? 'radicofunctionele naam' : '';
    body = `<p style="margin:0">${prompt}</p><p class="big" style="margin:.2em 0">${esc(q.shown)}${lbl ? ' <span class="pill" style="font-size:14px;vertical-align:middle">' + lbl + '</span>' : ''}</p>
      <div id="ed"></div><div class="row" style="margin-top:10px" id="btns"></div><div id="hintArea"></div><div id="fbArea" aria-live="polite"></div>`;
  } else if (q.mode === 'mc') {
    if (q.sub === 'naam') body = `<div class="q"><div><div class="molbox">${A.molView(m)}</div></div><div><p style="margin-top:0">${prompt}</p><div class="choice" style="grid-template-columns:1fr" role="group" aria-label="Keuzes">${q.opts.map((o, i) => `<button type="button" data-c="${i}"><span class="k">${i + 1}</span><span>${esc(o)}</span></button>`).join('')}</div><div class="row" style="margin-top:10px" id="btns"></div><div id="hintArea"></div><div id="fbArea" aria-live="polite"></div></div></div>`;
    else body = `<p style="margin:0">${prompt}</p><p class="big">${esc(q.shown)}</p><div class="choice" role="group" aria-label="Keuzes">${q.opts.map((id, i) => `<button type="button" data-c="${i}" aria-label="Structuur ${i + 1}"><span class="k">${i + 1}</span><span class="mb">${A.molSvg(A.byId[id], { aria: 'Structuur ' + (i + 1) })}</span></button>`).join('')}</div><div class="row" style="margin-top:10px" id="btns"></div><div id="hintArea"></div><div id="fbArea" aria-live="polite"></div>`;
  }
  main.innerHTML = '<h1 class="sr">' + (sess.toets ? 'Toets' : 'Oefenen') + ': ' + esc(A.MODENAAM[q.mode] || '') + '</h1>' + head(sess, q) + body;
  $('#stopBtn').onclick = () => {
    if (sess.toets) A.confirm('De toets stoppen? Je kan later verdergaan vanaf het startscherm.', () => { A.sess = null; A.updateHeader(); location.hash = '#oefenen'; }, 'Stoppen');
    else if (sess.i > 0) A.finishSession(); else A.endSession();
  };
  const sb = $('#spiekBtn'); if (sb) sb.onclick = () => A.openSide();
  if (sess.toets) A.tickTimer();

  // ---- knoppen ----
  const btns = $('#btns');
  const maxH = sess.toets ? 0 : q.mode === 'ns' ? 3 : q.mode === 'mc' ? 2 : 4;
  btns.innerHTML = (q.mode !== 'mc' ? '<button type="submit" class="p" id="chk" title="Controleer (Enter)">Controleer</button>' : '') +
    (maxH ? '<button type="button" id="hintBtn" title="Hint (H)">Hint <span class="mute" id="hc"></span></button>' : '') +
    (sess.toets ? '' : '<button type="button" id="idk" title="Toont de oplossing, telt als fout">Ik weet het niet</button>') +
    (q.mode === 'ns' ? '<button type="button" id="clr">Wis tekening</button>' : '') +
    (sess.toets ? '' : '<button type="button" id="skip" title="Telt niet mee, komt later terug">Vraag overslaan</button>') +
    '<button type="button" class="p" id="next" hidden title="Volgende (Enter)">Volgende →</button>';
  const hc = $('#hc'); if (hc) hc.textContent = '(' + q.hints + '/' + maxH + ')';

  // ---- invoer ----
  let input = $('#ans'), ed = null;
  if (input) { bindKeys(main, input); setTimeout(() => input.focus(), 0); }
  if (q.mode === 'ns') {
    const dis = {};
    if (!sess.toets || true) {
      const on = A.S.mix.on;
      const atomTools = ['C', 'O', 'N', 'S', 'H', 'F', 'Cl', 'Br', 'I', 'b3'];
      Object.entries(Editor.TOOLCLASS).forEach(([t, cls]) => {
        if (atomTools.includes(t)) return;
        if (['r5', 'r6'].includes(t) && on.heteroarom) return;
        if (!cls.some(c => on[c] && A.depOk(c))) dis[t] = (['benz', 'Ph'].includes(t) ? 'Aromaten staan' : (A.ROW[cls[0]] ? A.ROW[cls[0]].naam.replace(/ \(.*$/, '') + ' staan' : 'Deze klasse staat')) + ' uit in je mix';
      });
    }
    ed = Editor.create($('#ed'), { disabled: dis, grid: A.S.settings.raster, autoTidy: () => A.S.settings.rechttrekken !== false, confirm: (t, fn) => A.confirm(t, fn, 'Wissen') });
    q.ed = ed;
    if (q.graph) ed.setGraph(q.graph);
    $('#clr').onclick = () => { if (!ed.isEmpty()) A.confirm('De hele tekening wissen?', () => ed.clear(), 'Wissen'); };
    setTimeout(() => ed.focus(), 0);
  }
  if (q.mode === 'mc') $$('.choice button', main).forEach(b => b.onclick = () => { if (!q.checked) checkMc(+b.dataset.c); });

  const f = $('#f'); if (f) f.onsubmit = e => { e.preventDefault(); if (q.checked) A.nextQuestion(); else check(); };
  const chk = $('#chk'); if (chk && q.mode === 'ns') chk.onclick = () => { if (q.checked) A.nextQuestion(); else check(); };
  $('#next').onclick = () => A.nextQuestion();
  const idk = $('#idk'); if (idk) idk.onclick = () => finish({ status: 'fout', idk: true, msg: 'Geen probleem: bekijk de oplossing en de uitleg hieronder.' }, '');
  const sk = $('#skip'); if (sk) sk.onclick = () => { sess.deferred.push({ q: { id: q.id, mode: q.mode, sub: q.sub, opts: q.opts, answer: q.answer, shown: q.shown, kind: q.kind, wrongName: q.wrongName, wrongFt: q.wrongFt, wrongUitleg: q.wrongUitleg, noStruct: q.noStruct }, due: sess.i + 3 }); sess.recent.pop(); A.toast('Vraag overgeslagen: ze komt later terug.'); A.nextQuestion(); };
  const hb = $('#hintBtn'); if (hb) hb.onclick = () => giveHint();
  // eerder gegeven hints opnieuw tonen (na terugkeren naar dit scherm)
  for (let k = 1; k <= q.hints; k++) showHint(k, true);
  if (q.checked && q.res) showFeedback(q.res, true);

  function giveHint() {
    if (q.checked || q.hints >= maxH) return;
    q.hints++; showHint(q.hints);
    if (hc) hc.textContent = '(' + q.hints + '/' + maxH + ')';
    if (q.hints >= maxH) hb.disabled = true;
  }
  q.giveHint = giveHint;
  function showHint(k, silent) {
    const ha = $('#hintArea'); const num = m.nummering || {};
    const nC = (num.keten || []).length;
    let h = '';
    const noChain = 'Hier is geen gewone hoofdketen om te tellen: de naam is opgebouwd uit een ring, een eigen stamnaam of twee groepen rond een functionele groep (bv. N, O of –CO–O–CO–).';
    if (!nC && k >= 2 && k <= 3) h = noChain;
    else if (q.mode === 'ns') {
      if (k === 1) h = 'Hoofdketen: ' + (nC ? nC + ' C' + (ROOTS[nC] ? ' (stam "' + ROOTS[nC] + '")' : '') : 'zie de naam') + '. Hoofdgroep: ' + (A.HGLABEL[m.hoofdgroep] || m.hoofdgroep) + '.';
      if (k === 2) { h = 'De hoofdketen staat als stippellijn voorgetekend (' + nC + ' C).'; if (ed && nC) ed.setGuide(nC); }
      if (k === 3) h = 'Groepen en plaatsnummers: ' + groupList(m) + '.';
    } else {
      if (k === 1) h = 'Zoek eerst de groep met de hoogste prioriteit. Hier: ' + (A.HGLABEL[m.hoofdgroep] || m.hoofdgroep) + '.';
      if (k === 2) { h = 'De hoofdketen heeft ' + nC + ' C' + (ROOTS[nC] ? ' → stam "' + ROOTS[nC] + '"' : '') + ' (blauw gekleurd).'; const mb = $('#mb'); if (mb && nC) mb.innerHTML = A.molSvg(m, { numbering: { keten: num.keten }, color: true, numbers: false }); }
      if (k === 3) { h = 'De nummering staat nu in de tekening (blauw = hoofdketen, rood = hoofdgroep, groen = substituenten).'; const mb = $('#mb'); if (mb) mb.innerHTML = A.molSvg(m, { numbering: num, color: true }); }
      if (k === 4) h = 'De naam met gaten: <b style="font-family:ui-monospace,monospace;letter-spacing:1px">' + esc(A.gapName(A.prefName(m))) + '</b>';
      if (q.mode === 'mc' && k === 2) h = 'Hoofdketen: ' + nC + ' C' + (ROOTS[nC] ? ' (stam "' + ROOTS[nC] + '")' : '') + '.';
    }
    ha.insertAdjacentHTML('beforeend', '<div class="hint"><b>Hint ' + k + ':</b> ' + (k === 4 ? h : esc(h).replace(/&lt;b.*$/, '')) + '</div>');
  }

  function check() {
    if (q.mode === 'ns') {
      const g = ed.getGraph();
      const needStereo = /^\(?[EZ]\)?-|^(cis|trans)-|\((Z|E)\)|^(Z|E)-/.test(q.shown) || /maleïne|fumaar|crotonzuur/.test(q.shown);
      const r = Chem.compareDrawing(g, m, needStereo && !!m.stereo);
      if (r.reden === 'leeg') { A.toast('Teken eerst een structuur.'); return; }
      if (r.reden === 'valentie') { A.toast('Je tekening bevat een onmogelijk atoom (rood met !). Verbeter het eerst: dit kost geen punten.', null, 4500); return; }
      if (r.reden === 'losse' && !sess.toets) { A.toast('Er staan losse stukken in je tekening. Verbind ze of wis ze: dit kost geen punten.', null, 4500); return; }
      q.graph = g;
      if (r.ok) return finish({ status: 'juist' }, Chem.svg(g, { scale: 30 }));
      const res = { status: 'fout', details: r.details, reden: r.reden, drawn: g, fouttype: r.reden === 'stereo' ? 'stereo' : r.reden === 'plaats' ? 'nummering' : 'substituent' };
      try { const hit = A.findDrawn(g); if (hit) { res.other = hit.mol.id; res.fouttype = r.reden === 'stereo' ? 'stereo' : 'andere'; } } catch (e) {}
      return finish(res, Chem.svg(g, { scale: 30 }));
    }
    const ans = input.value;
    if (!ans.trim()) { A.toast('Typ eerst een naam.'); input.focus(); return; }
    const ctx = { strengheid: A.S.settings.strengheid, triviaal: !!A.S.mix.on.triviaal, radico: !!A.S.mix.on.radico && A.depOk('radico'), systematisch: false, index: A.index };
    let r;
    if (q.mode === 'fv' && Chem.deacc(Chem.basicNorm(ans)) === Chem.deacc(Chem.basicNorm(q.wrongName))) r = { status: 'fout', fouttype: q.wrongFt, msg: 'Dat is nog altijd de foute naam.' };
    else r = Chem.checkName(ans, m, ctx);
    if (q.mode === 'fv' && $('#ftSel')) { const v = $('#ftSel').value; r.ftKeuze = v; r.ftJuist = v === q.wrongFt; }
    finish(r, ans);
  }
  function checkMc(i) {
    const ok = i === q.answer;
    const r = { status: ok ? 'juist' : 'fout', keuze: i };
    if (!ok) { if (q.sub === 'naam') { const mine = q.opts[i]; const f = m.fouteNamen.find(x => x.naam === mine); r.fouttype = f ? f.fouttype : 'andere'; if (!f) { const h = A.index[Chem.deacc(Chem.basicNorm(mine))]; if (h) r.other = h; } else r.msg = f.uitleg; } else { r.fouttype = 'andere'; r.other = q.opts[i]; } }
    finish(r, q.sub === 'naam' ? q.opts[i] : A.prefName(A.byId[q.opts[i]]));
  }
  function finish(r, ansText) {
    q.checked = true;
    const status = r.status;
    if (status === 'juist') sess.streak++; else if (status === 'fout') sess.streak = 0;
    const hintsUsed = q.hints;
    r.pts = sess.toets ? 0 : r.idk ? 0 : A.points(status, hintsUsed, sess.streak);
    if (!sess.toets) sess.score += r.pts;
    A.S.totals.langste = Math.max(A.S.totals.langste || 0, sess.streak);
    r.ans = ansText; q.res = r;
    const h = A.record(q, Object.assign({}, r, { ans: typeof ansText === 'string' && ansText.startsWith('<svg') ? '(tekening)' : ansText, fouttype: status === 'juist' ? null : (r.fouttype || (r.idk ? 'weetniet' : 'onbekend')) }));
    if (q.mode === 'ns' && q.graph) h.graph = { atoms: q.graph.atoms.map(a => [a.el, +a.x.toFixed(2), +a.y.toFixed(2), a.charge || 0]), bonds: q.graph.bonds.map(b => [b.a, b.b, b.o]) };
    sess.results.push({ id: m.id, mode: q.mode, status, ans: ansText, pts: r.pts, shown: q.shown, wrongName: q.wrongName, ft: h.ft });
    sess.i++;
    A.updateHeader(); A.beep(status);
    if (sess.toets) { A.toetsAnswered(); return; }
    showFeedback(r);
  }

  function showFeedback(r, again) {
    const fa = $('#fbArea');
    const st = r.status;
    const cls = st === 'juist' ? 'ok' : st === 'half' ? 'half' : 'bad';
    const icon = st === 'juist' ? '✓' : st === 'half' ? '½' : '✗';
    const titel = st === 'juist' ? 'Juist!' : st === 'half' ? 'Half juist' : r.idk ? 'Oplossing' : 'Fout';
    const pref = A.prefName(m);
    let h = '<div class="fb ' + cls + '" role="status"><div class="t"><span aria-hidden="true">' + icon + '</span> ' + titel + (r.pts ? ' <span style="font-weight:400;font-size:15px">+' + r.pts + ' punten' + (st === 'juist' && sess.streak >= 5 ? ' (reeksbonus 🔥' + sess.streak + ')' : '') + '</span>' : '') + '</div>';
    if (r.msg) h += '<p style="margin:.3em 0">' + esc(r.msg) + '</p>';
    if (st !== 'juist' && r.fouttype && Chem.FOUTTYPES[r.fouttype] && !r.idk) h += '<p style="margin:.3em 0"><b>Type fout:</b> ' + esc(Chem.FOUTTYPES[r.fouttype]) + '. ' + esc(FTEXPL[r.fouttype] || '') + ' <a href="#" data-rule="' + (Chem.FOUTREGEL[r.fouttype] || 'stappenplan') + '">Lees de regel</a></p>';
    if (r.ftKeuze !== undefined && r.ftKeuze !== '') h += '<p style="margin:.3em 0">' + (r.ftJuist ? '✓ Je koos het juiste type fout.' : '✗ Het type fout was: <b>' + esc(Chem.FOUTTYPES[q.wrongFt] || q.wrongFt) + '</b>' + (q.wrongUitleg ? ' – ' + esc(q.wrongUitleg) : '')) + '</p>';
    else if (q.mode === 'fv' && st === 'juist' && q.wrongUitleg) h += '<p style="margin:.3em 0">Wat was er fout aan "' + esc(q.wrongName) + '"? ' + esc(q.wrongUitleg) + '</p>';
    if (st !== 'juist' || q.mode === 'ns' || q.mode === 'mc') h += '<p style="margin:.3em 0"><b>Juiste naam:</b> <span style="font-size:20px">' + esc(pref) + '</span></p>';
    const ook = A.allNames(m).filter(x => x !== pref && (!r.naam || x !== r.naam));
    if (ook.length) h += '<p style="margin:.3em 0" class="mute">Ook juist: ' + ook.map(esc).join(' · ') + '</p>';
    if (q.mode === 'ns' && st !== 'juist' && r.drawn) {
      h += '<div class="grid2" style="margin-top:10px"><div><b>Jouw tekening</b><div class="molbox" style="min-height:160px">' + Chem.svg(r.drawn, { scale: 32 }) + '</div></div><div><b>Juiste structuur</b><div class="molbox" style="min-height:160px">' + A.molSvg(m, { numbering: m.nummering, color: true }) + '</div></div></div>';
      if (r.details && r.details.length) h += '<ul>' + r.details.map(d => '<li>' + esc(d) + '</li>').join('') + '</ul>';
      if (r.other && A.byId[r.other]) h += '<p><b>Jij tekende:</b> ' + esc(A.prefName(A.byId[r.other])) + '</p>';
    }
    if (q.mode === 'ns' && st === 'juist') h += '<div class="molbox" style="min-height:140px;margin-top:8px">' + A.molSvg(m, { numbering: m.nummering, color: true }) + '</div>';
    if (r.other && A.byId[r.other] && q.mode !== 'ns') {
      const o = A.byId[r.other];
      h += '<p style="margin:.5em 0 .2em"><b>' + (q.mode === 'mc' && q.sub === 'structuur' ? 'Jij koos deze structuur' : 'Jouw naam hoort bij een andere molecule') + ':</b> ' + esc(A.prefName(o)) + '</p><div class="grid2"><div class="molbox" style="min-height:140px" aria-label="Jouw molecule">' + A.molSvg(o) + '</div><div class="molbox" style="min-height:140px" aria-label="Gevraagde molecule">' + A.molSvg(m, { numbering: m.nummering, color: true }) + '</div></div><p class="mute" style="font-size:14px">Links: de molecule bij jouw antwoord. Rechts: de gevraagde molecule.</p>';
    }
    h += '<details' + (st === 'juist' ? '' : ' open') + '><summary><b>Stapsgewijze uitleg</b></summary><ol>' + (m.uitleg || []).map(u => '<li>' + esc(u.replace(/^Stap \d+: /, '')) + '</li>').join('') + '</ol>' + numLegend(m) + '</details>';
    h += '<div class="row" style="margin-top:8px"><button type="button" id="meld" title="Bewaar deze vraag in de lijst Gemelde vragen">Toch juist? Meld het</button></div></div>';
    fa.innerHTML = h;
    $$('[data-rule]', fa).forEach(a => a.onclick = e => { e.preventDefault(); A.openSide(a.dataset.rule); });
    $('#meld').onclick = () => {
      A.S.gemeld.push({ t: Date.now(), id: m.id, mode: q.mode, vraag: q.shown || q.wrongName || A.prefName(m), antwoord: typeof r.ans === 'string' && !r.ans.startsWith('<svg') ? r.ans : '(tekening)', juist: A.allNames(m) });
      A.save(); A.toast('Gemeld. Je vindt de lijst bij Resultaten → Gemelde vragen.'); $('#meld').disabled = true;
    };
    // knoppen bijwerken
    ['chk', 'hintBtn', 'idk', 'skip', 'clr'].forEach(id => { const b = $('#' + id); if (b) b.hidden = true; });
    const nx = $('#next'); nx.hidden = false;
    if (sess.n && sess.i >= sess.n && !sess.deferred.length) nx.textContent = 'Naar het overzicht →';
    if (!again) setTimeout(() => { nx.focus({ preventScroll: true }); if (G.matchMedia && G.matchMedia('(max-width:820px)').matches) { nx.scrollIntoView({ block: 'start', behavior: 'smooth' }); } else nx.focus(); }, 0);
    if (input) input.readOnly = true;
    const keys = $('.keys', main); if (keys) keys.style.display = 'none';
    $$('.choice button', main).forEach((b, i) => { b.disabled = true; if (i === q.answer) b.classList.add('right'); if (r.keuze === i && i !== q.answer) b.classList.add('wrong'); });
    const nb = $('#numBtn');
    if (nb) {
      nb.hidden = false;
      nb.onclick = () => { q.showNum = !q.showNum; $('#mb').innerHTML = q.showNum ? A.molSvg(m, { numbering: m.nummering, color: true }) : A.molView(m); nb.textContent = q.showNum ? 'Nummering verbergen' : 'Nummering tonen'; $('#legend').textContent = q.showNum ? 'blauw = hoofdketen, rood = hoofdgroep, groen = substituenten' : ''; };
      if (st !== 'juist' && !q.showNum) nb.click();
    }
    if (ed) ed.setDisabled(Object.fromEntries(Editor.TOOLGROUPS.flatMap(g => g[1]).map(t => [t[0], 'De vraag is nagekeken'])));
  }
}
const FTEXPL = {
  hoofdketen: 'Kies de keten met de hoofdgroep en de meeste C=C/C≡C, dan de langste.',
  nummering: 'Nummer zo dat de hoofdgroep, dan de meervoudige bindingen, dan de substituenten de laagste nummers krijgen.',
  vergeten: 'Hier is een plaatsnummer nodig.',
  overbodig: 'Dit plaatsnummer laat de cursus weg (het kan maar op één plaats).',
  volgorde: 'Voorvoegsels staan alfabetisch (di-, tri-, sec-, tert- tellen niet mee).',
  telwoord: 'Gelijke groepen krijgen di-, tri-, tetra-.',
  uitgang: 'De uitgang hoort bij de groep met de hoogste prioriteit.',
  hoofdgroep: 'Een lagere groep werd als achtervoegsel genomen.',
  substituent: 'Er ontbreekt een groep of er staat een groep te veel in de naam.',
  stereo: 'Kijk of de zwaarste groepen aan dezelfde kant (Z/cis) of tegenover elkaar (E/trans) staan.',
  omp: 'o = 1,2 · m = 1,3 · p = 1,4.',
  ring: 'Nummer de kortste weg rond de ring.',
  vorm: 'Cijfers onderling een komma, cijfer en letter een streepje.',
  andere: '',
  onbekend: 'Vergelijk je naam stap voor stap met de uitleg.'
};
A.FTEXPL = FTEXPL;
function groupList(m) {
  const num = m.nummering || {}; const parts = [];
  const pl = num.plaats || {};
  if (num.hoofd && num.hoofd.length) { const loc = pl[num.hoofd[0]]; parts.push((A.HGLABEL[m.hoofdgroep] || m.hoofdgroep).split(' → ')[0] + (loc ? ' op C' + loc : '')); }
  (num.subs || []).forEach(s => parts.push(s.naam + (s.loc && s.loc !== 'N' ? ' op C' + s.loc : s.loc === 'N' ? ' op N' : '')));
  return parts.length ? parts.join(', ') : 'geen substituenten';
}
A.groupList = groupList;
function numLegend(m) {
  const num = m.nummering || {};
  if (!num.keten || !num.keten.length) return '';
  return '<p class="mute" style="font-size:14px">Hoofdketen: ' + num.keten.length + ' C. Groepen: ' + esc(groupList(m)) + '.</p>';
}

/* ================= einde van een sessie ================= */
A.finishSession = function () {
  const sess = A.sess; if (!sess) return;
  sess.done = true;
  const R = sess.results;
  const ok = R.filter(r => r.status === 'juist').length, half = R.filter(r => r.status === 'half').length;
  A.lastScore = sess.score;
  const main = $('#main');
  const byCls = {};
  R.forEach(r => { const k = A.byId[r.id].hoofdgroep; byCls[k] = byCls[k] || { n: 0, ok: 0 }; byCls[k].n++; byCls[k].ok += r.status === 'juist' ? 1 : r.status === 'half' ? .5 : 0; });
  main.innerHTML = `<h1>Klaar!</h1><p style="font-size:20px">${ok} juist, ${half} half juist, ${R.length - ok - half} fout · <b>${sess.score} punten</b> · langste reeks ${A.S.totals.langste}</p>
  <div class="row"><button class="p" id="again">Nog eens</button>${R.some(r => r.status !== 'juist') ? '<button id="redoErr">Herhaal de fouten van deze sessie</button>' : ''}<a href="#dashboard" style="align-self:center">Naar je dashboard</a></div>
  <h2>Per stofklasse</h2><div class="scroll"><table class="stack"><thead><tr><th>Klasse</th><th>Vragen</th><th>Juist</th></tr></thead><tbody>${Object.entries(byCls).map(([k, v]) => `<tr><td>${esc(A.KLASLABEL[k] || k)}</td><td>${v.n}</td><td>${A.pct(v.ok, v.n)} %</td></tr>`).join('')}</tbody></table></div>
  <h2>Alle vragen</h2>${resultList(R)}`;
  bindWhy(main);
  if (location.hash !== '#klaar') location.hash = '#klaar';
  $('#again').onclick = () => A.startSession(sess.mode, { pool: sess.pool, ft: sess.ft, titel: sess.titel, ignoreNiveau: sess.ignoreNiveau });
  const re = $('#redoErr'); if (re) re.onclick = () => { const ids = [...new Set(R.filter(r => r.status !== 'juist').map(r => r.id))]; A.startSession('herhaal', { pool: ids.map(id => A.byId[id]), n: ids.length, titel: 'Fouten van deze sessie' }); };
  A.sess = null; A.updateHeader();
};
function resultList(R) {
  return '<div class="scroll"><table class="stack"><thead><tr><th>#</th><th>Vraag</th><th>Jouw antwoord</th><th>Juist antwoord</th><th>Resultaat</th><th></th></tr></thead><tbody>' + R.map((r, i) => {
    const m = A.byId[r.id];
    const vraag = r.mode === 'ns' ? 'Teken: ' + esc(r.shown) : r.mode === 'fv' ? 'Verbeter: <s>' + esc(r.wrongName || '') + '</s>' : r.mode === 'mc' ? 'Meerkeuze' : 'Geef de naam';
    const ans = typeof r.ans === 'string' && r.ans.startsWith('<svg') ? '<span class="mini">' + r.ans + '</span>' : esc(r.ans || '—');
    const st = r.status === 'juist' ? '<span style="color:var(--ok)">✓ juist</span>' : r.status === 'half' ? '<span style="color:var(--half)">½ half</span>' : '<span style="color:var(--bad)">✗ fout</span>';
    return `<tr><td>${i + 1}</td><td><span class="mini">${Chem.svg(m.g, { scale: 16, stroke: 1.5 })}</span> ${vraag}</td><td>${ans}</td><td>${esc(A.prefName(m))}</td><td>${st}</td><td><button data-why="${m.id}">Waarom?</button></td></tr>`;
  }).join('') + '</tbody></table></div>';
}
function bindWhy(root) { $$('[data-why]', root).forEach(b => b.onclick = () => A.showWhy(b.dataset.why)); }
A.resultList = resultList; A.bindWhy = bindWhy;
A.showWhy = function (id) {
  const m = A.byId[id]; if (!m) return;
  A.dialog({ titel: A.prefName(m), html: '<div class="molbox">' + A.molSvg(m, { numbering: m.nummering, color: true }) + '</div><p class="mute" style="font-size:14px">blauw = hoofdketen, rood = hoofdgroep, groen = substituenten, grijs = plaatsnummers</p><ol>' + (m.uitleg || []).map(u => '<li>' + esc(u.replace(/^Stap \d+: /, '')) + '</li>').join('') + '</ol>' + (A.allNames(m).length > 1 ? '<p class="mute">Ook juist: ' + A.allNames(m).filter(x => x !== A.prefName(m)).map(esc).join(' · ') + '</p>' : '') + '<p class="mute" style="font-size:13px">Bron: ' + esc(m.bron || '') + '</p>' });
};

/* ================= toetsmodus ================= */
A.startToets = function (pool) {
  const sess = { mode: 'toets', toets: true, n: 20, i: 0, score: 0, streak: 0, recent: [], lastHg: null, results: [], pool, deferred: [], titel: 'Toets' };
  const items = [];
  for (let k = 0; k < 20; k++) { const q = A.makeQuestion(sess); if (!q) break; items.push(q); sess.recent.push(q.id); sess.lastHg = A.byId[q.id].hoofdgroep; }
  A.S.toets = { items, i: 0, results: [], timerEnd: A.toetsTimer ? Date.now() + A.toetsTimer * 60000 : 0, t0: Date.now(), done: false };
  A.save(true);
  A.resumeToets();
};
A.resumeToets = function () {
  const T = A.S.toets; if (!T) return;
  A.sess = { mode: 'toets', toets: true, n: T.items.length, i: T.i, score: 0, streak: 0, recent: [], results: T.results, pool: [], deferred: [], titel: 'Toets', timerEnd: T.timerEnd };
  A.toetsShow();
};
A.toetsShow = function () {
  const T = A.S.toets, sess = A.sess;
  if (T.i >= T.items.length || (T.timerEnd && Date.now() > T.timerEnd)) return A.toetsEnd();
  const q = Object.assign({}, T.items[T.i]); q.mol = A.byId[q.id]; q.hints = 0; q.t0 = Date.now(); q.toets = true;
  sess.q = q; sess.i = T.i;
  if (location.hash !== '#vraag') location.hash = '#vraag'; else A.route();
};
A.toetsAnswered = function () {
  const T = A.S.toets, sess = A.sess;
  const r = sess.results[sess.results.length - 1];
  T.results = sess.results; T.i++;
  if (typeof r.ans === 'string' && r.ans.length > 4000) r.ans = '(tekening)';
  A.save(true);
  A.toetsShow();
};
let timerInt = null;
A.tickTimer = function () {
  clearInterval(timerInt);
  const sess = A.sess; if (!sess || !sess.timerEnd) return;
  const upd = () => {
    const el = $('#timer'); const left = sess.timerEnd - Date.now();
    if (left <= 0) { clearInterval(timerInt); A.toast('De tijd is om.'); A.toetsEnd(); return; }
    if (el) { const s = Math.ceil(left / 1000); el.textContent = '⏱ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); el.style.color = left < 60000 ? 'var(--bad)' : ''; }
  };
  upd(); timerInt = setInterval(upd, 1000);
};
A.toetsEnd = function () {
  clearInterval(timerInt);
  const T = A.S.toets; if (!T) return;
  const R = T.results.slice();
  // niet beantwoorde vragen tellen als fout
  for (let k = R.length; k < T.items.length; k++) R.push({ id: T.items[k].id, mode: T.items[k].mode, status: 'fout', ans: '(niet beantwoord)', shown: T.items[k].shown, wrongName: T.items[k].wrongName });
  const score = R.reduce((s, r) => s + (r.status === 'juist' ? 1 : r.status === 'half' ? 0.5 : 0), 0);
  const sc20 = Math.round(score / R.length * 20 * 2) / 2;
  A.S.toetsen.push({ t: Date.now(), score: sc20, n: R.length, juist: R.filter(r => r.status === 'juist').length, dur: Date.now() - T.t0 });
  A.S.toets = null; A.save(true);
  A.sess = null; A.updateHeader();
  const main = $('#main');
  location.hash = '#toetsklaar';
  setTimeout(() => {
    main.innerHTML = `<h1>Toets klaar</h1><p class="big">${String(sc20).replace('.', ',')} / 20</p><p>${R.filter(r => r.status === 'juist').length} juist, ${R.filter(r => r.status === 'half').length} half juist, ${R.filter(r => r.status === 'fout').length} fout · tijd ${A.fmtTime(Date.now() - T.t0)}</p>
    <div class="row"><button class="p" id="again">Nieuwe toets</button><a href="#resultaten" style="align-self:center">Naar resultaten</a></div><h2>Overzicht</h2>${resultList(R)}`;
    bindWhy(main);
    $('#again').onclick = () => { A.startMode = 'toets'; location.hash = '#oefenen'; };
  }, 0);
};
V.toetsklaar = function () {};
})(window);

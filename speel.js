/* speel.js – startpagina (#start), dagelijkse uitdaging (#uitdaging), dashboard (#dashboard),
   Chemistry Playground (#playground), slimme oefenmodus en tijdrit. */
(function (G) {
'use strict';
const A = G.App, Chem = G.Chem, Lab = G.Lab, M3 = G.Mol3D, Game = G.Game;
const V = A.views, $ = A.$, $$ = A.$$, esc = A.esc;
const num = x => String(x).replace('.', ',');
const nameOf = m => m.extra ? m.namen.voorkeur : A.prefName(m);

/* ================= startpagina ================= */
const HERO = ['ethanol', 'benzeen', 'ethaanzuur', 'propanon', 'cyclohexaan', '2-methylpropaan', 'ethylethanoaat'];
V.start = function (main) {
  const st = A.game(), L = Game.levelOf(st.xp);
  const today = Game.dayKey(Date.now()), doneToday = st.daily.hist[today] !== undefined;
  const dStreak = Game.dayStreak(st.days, Date.now());
  const byLes = lesMastery(st);
  const popular = [['sn', '✍️', 'Structuur → naam', 'Je ziet een molecule en typt de IUPAC-naam.', '#6366f1'], ['ns', '✏️', 'Naam → structuur', 'Je krijgt een naam en tekent de structuur.', '#06b6d4'], ['mc', '🔘', 'Meerkeuze', 'Kies uit vier: ideaal om te starten.', '#22c55e'], ['slim', '🧠', 'Slimme oefenmodus', 'Past zich aan: herhaalt fouten, verhoogt de moeilijkheid.', '#8b5cf6'], ['tijdrit', '⏱️', 'Tijdrit', 'Zoveel mogelijk juist in 3 minuten.', '#f59e0b'], ['toets', '🎓', 'Examenmodus', '20 vragen, score op 20, zonder hints.', '#ec4899']];
  const all = A.allMols ? A.allMols() : A.M;
  const feat = ['ethanol', 'propanon', 'ethaanzuur', 'benzeen', 'fenol', 'ethylethanoaat'].map(n => all.find(m => m.namen.voorkeur === n || m.namen.triviaal.includes(n))).filter(Boolean);
  main.innerHTML = `
  <section class="hero2">
   <div>
    <span class="eyebrow">⚗️ Gratis · Nederlandstalig · zonder account</span>
    <h1>Ontdek de wereld van <span class="grad">chemie.</span></h1>
    <p class="lead">Leer, oefen en bouw zelf moleculen. Van eenvoudige koolstofketens tot complexe organische verbindingen.</p>
    <div class="row" style="gap:12px"><a class="cta" href="#oefenen">Begin met oefenen <span aria-hidden="true">→</span></a><a class="cta2" href="#playground">Open de playground</a></div>
    <div class="stats-strip"><span><b>${A.M.length.toLocaleString('nl-BE')}</b>oefenmoleculen</span><span><b>367</b>reacties</span><span><b>118</b>elementen</span><span><b>${st.xp.toLocaleString('nl-BE')}</b>jouw XP</span></div>
   </div>
   <div class="stage" id="heroStage"><div class="cap"><span><span class="mute" style="font-size:12px">Draai mij</span><b id="heroName"></b></span><span id="heroF"></span></div></div>
  </section>

  <div class="sect-h"><h2>Populaire oefeningen</h2><a href="#oefenen">Alle oefenvormen →</a></div>
  <div class="fgrid">${popular.map(([k, ic, t, d, c]) => `<a class="card fcard" href="#oefenen" data-start="${k}" style="--c:${c}"><span class="ic" aria-hidden="true">${ic}</span><b>${t}</b><span class="mute">${d}</span><span class="go">Start <span aria-hidden="true">→</span></span></a>`).join('')}</div>

  <div class="big2" style="margin-top:34px">
   <a class="card fcard" href="#playground" style="--c:#06b6d4;min-height:220px"><span class="ic" aria-hidden="true">🧪</span><b>Chemistry Playground</b><span class="mute">Bouw zelf moleculen: koolstofatomen en bindingen tekenen, functionele groepen toevoegen. Waterstof vult zichzelf aan, de app controleert je molecule, geeft de naam en toont ze in 3D.</span><span class="go">Begin te bouwen <span aria-hidden="true">→</span></span></a>
   <div class="daily">
    <div class="row" style="justify-content:space-between"><b style="font-family:var(--font-h);font-size:20px">📅 Dagelijkse uitdaging</b><span class="pill">${dag()}</span></div>
    <p style="margin:.5em 0">${doneToday ? (st.daily.hist[today] ? '✓ Vandaag al juist beantwoord. Morgen staat er een nieuwe vraag klaar.' : 'Vandaag beantwoord. Morgen krijg je een nieuwe kans.') : 'Elke dag één nieuwe vraag. Hou je reeks vast en verdien extra XP.'}</p>
    <div class="row" style="justify-content:space-between;margin-top:10px"><span><span class="flame" aria-hidden="true">🔥</span> <b>${st.daily.streak}</b> ${st.daily.streak === 1 ? 'dag' : 'dagen'} reeks</span><a class="${doneToday ? 'cta2' : 'cta'}" style="padding:10px 18px;font-size:16px" href="#uitdaging">${doneToday ? 'Bekijk' : 'Doe de uitdaging'}</a></div>
   </div>
  </div>

  <div class="sect-h"><h2>Je persoonlijke voortgang</h2><a href="#dashboard">Naar je dashboard →</a></div>
  <div class="card" style="padding:20px">
   <div class="row" style="gap:20px;align-items:center">
    <div class="ring" style="--p:${Math.round(L.frac * 100)};--s:96px" role="img" aria-label="Level ${L.level}, ${Math.round(L.frac * 100)} procent naar het volgende level"><span>${L.level}</span></div>
    <div style="flex:1;min-width:220px"><b style="font-family:var(--font-h);font-size:20px">Level ${L.level} · ${esc(L.titel)}</b><div class="mute" style="font-size:14px;margin:2px 0 8px">${st.xp.toLocaleString('nl-BE')} XP · nog ${L.nodig} XP tot level ${L.level + 1}</div><div class="pbar"><i style="width:${Math.round(L.frac * 100)}%"></i></div></div>
    <div class="row" style="gap:18px"><span><b style="font-size:22px;font-family:var(--font-h)">${dStreak}</b><br><span class="mute" style="font-size:13px">dagen op rij</span></span><span><b style="font-size:22px;font-family:var(--font-h)">${st.rec.reeks}</b><br><span class="mute" style="font-size:13px">beste reeks</span></span><span><b style="font-size:22px;font-family:var(--font-h)">${Object.keys(st.medals).length}/${Game.MEDALS.length}</b><br><span class="mute" style="font-size:13px">medailles</span></span></div>
   </div>
   <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px 18px;margin-top:18px">${Object.entries(Game.LESSEN).map(([k, n]) => { const p = byLes[k]; return `<div><div class="row" style="justify-content:space-between;font-size:13.5px"><span><b>${k}</b> ${esc(n)}</span><span class="mute">${p ? p.pct + '%' : '–'}</span></div><div class="pbar" style="height:7px;margin-top:4px"><i style="width:${p ? p.pct : 0}%"></i></div></div>`; }).join('')}</div>
  </div>

  <div class="sect-h"><h2>Ontdek chemische verbindingen</h2><a href="#encyclopedie">Naar de encyclopedie →</a></div>
  <div class="enc-grid">${feat.map(m => { const f = Lab.feit(m); return `<a class="card enc-card" href="#encyclopedie/${m.id}"><span class="mb" aria-hidden="true">${Chem.svg(m.g, { scale: 22, stroke: 1.8 })}</span><b>${esc(nameOf(m))}</b><small>${f ? esc(f[4].split('.')[0]) + '.' : ''}</small></a>`; }).join('')}</div>
  <div class="fgrid" style="margin-top:16px">
   <a class="card fcard" href="#3d" style="--c:#8b5cf6;min-height:0"><span class="ic" aria-hidden="true">🧊</span><b>3D-viewer</b><span class="mute">Draai en zoom moleculen, klik op atomen en bindingen.</span></a>
   <a class="card fcard" href="#periodiek" style="--c:#ef4444;min-height:0"><span class="ic" aria-hidden="true">🔬</span><b>Periodiek systeem</b><span class="mute">Alle 118 elementen met elektronenschillen.</span></a>
   <a class="card fcard" href="#spiekbriefje" style="--c:#22c55e;min-height:0"><span class="ic" aria-hidden="true">📝</span><b>Spiekbriefje</b><span class="mute">Alle naamgevingsregels van de cursus.</span></a>
  </div>`;
  $$('[data-start]', main).forEach(a => a.onclick = e => { e.preventDefault(); startMode(a.dataset.start); });
  // draaiende molecule in de hero
  const stage = $('#heroStage');
  if (M3 && stage) {
    const host = document.createElement('div'); host.style.cssText = 'position:absolute;inset:0;border:0;background:none;aspect-ratio:auto;min-height:0;border-radius:0'; stage.prepend(host);
    const v = M3.viewer(host, { mode: 'bal' }); host.querySelector('.ctl').hidden = true; host.querySelector('.help').hidden = true;
    const list = HERO.map(n => all.find(m => m.namen.voorkeur === n)).filter(Boolean);
    let k = 0;
    const show = () => { const m = list[k % list.length]; if (!m || !host.isConnected) return; v.setGraph(m.g, nameOf(m)); $('#heroName').textContent = nameOf(m); $('#heroF').innerHTML = Chem.formula(Chem.prepare(m.g)); k++; };
    show();
    const iv = setInterval(() => { if (!host.isConnected) { clearInterval(iv); v.stop(); return; } if (!document.hidden && !host.matches(':hover')) show(); }, 9000);
  }
};
function dag() { return new Date().toLocaleDateString('nl-BE', { weekday: 'long', day: 'numeric', month: 'long' }); }
function lesMastery(st) {
  const by = {}; Object.entries(st.cls).forEach(([hg, l]) => { const k = Game.HG2LES[hg]; if (k) (by[k] = by[k] || []).push(...l); });
  const out = {}; Object.entries(by).forEach(([k, l]) => { out[k] = Game.mastery(l); });
  return out;
}
function startMode(k) {
  if (k === 'slim') return A.startSlim();
  if (k === 'tijdrit') return A.startTijdrit(3);
  if (k === 'toets') { A.startMode = 'toets'; location.hash = '#oefenen'; return; }
  A.startMode = k; A.startSession(k);
}
A.startFrom = startMode;

/* ================= slimme oefenmodus ================= */
A.startSlim = function () {
  let pool = A.pool(null, { ignoreNiveau: true });
  if (pool.length < 15) pool = A.M.filter(m => !['heteroarom', 'anhydride', 'zout'].includes(m.hoofdgroep));
  const st = A.game();
  A.startSession('slim', { pool, ignoreNiveau: true, titel: 'Slimme oefenmodus', n: A.S.mix.aantal || 20 });
  if (A.sess) { A.sess.lvl = st.slimLvl || 2; A.sess.retry = []; A.sess.run = 0; A.sess.fails = 0; }
};
A.modeFor = function (sess) {
  if (sess.mode === 'tijdrit') return Math.random() < 0.5 ? 'mc' : 'sn';
  const lv = sess.lvl || 2;
  const w = lv <= 1 ? { mc: 45, sn: 40, ns: 15, fv: 0 } : lv === 2 ? { mc: 25, sn: 45, ns: 20, fv: 10 } : { mc: 10, sn: 45, ns: 30, fv: 15 };
  return A.pickWeighted(Object.keys(w), k => w[k]);
};
const pick0 = A.pickMolecule;
A.pickMolecule = function (pool, sess, filter) {
  if (!sess || sess.mode !== 'slim') return pick0.call(A, pool, sess, filter);
  // 1. een fout beantwoorde vraag komt na 3 andere vragen terug
  const due = (sess.retry || []).findIndex(r => r.due <= sess.i);
  if (due >= 0) { const r = sess.retry.splice(due, 1)[0]; const m = A.byId[r.id]; if (m && (!filter || filter(m))) return m; }
  let cand = filter ? pool.filter(filter) : pool.slice();
  if (!cand.length) return null;
  const recent = sess.recent.slice(-6); if (cand.length > 8) { const c2 = cand.filter(m => !recent.includes(m.id)); if (c2.length) cand = c2; }
  const st = A.game(), lv = sess.lvl || 2;
  const last = {}; A.S.history.forEach(h => { last[h.id] = h.status; });
  return A.pickWeighted(cand, m => {
    const dl = Math.abs(m.niveau - lv);
    let w = dl === 0 ? 6 : dl === 1 ? 2 : 0.25;                        // 2. moeilijkheid volgt het niveau van de leerling
    const ms = Game.mastery(st.cls[m.hoofdgroep] || []);
    w *= ms.n < 3 ? 1.6 : 1 + 2.2 * (1 - ms.pct / 100);                // 3. zwakke onderwerpen vaker
    if (last[m.id] && last[m.id] !== 'juist') w *= 3;                    // 4. eerder fout → vaker
    const b = A.S.leitner[m.id]; if (b) w *= [0, 2, 1.5, 1, 0.7, 0.5][b] || 1;
    return w;
  });
};
/* na elke vraag: niveau aanpassen en fouten opnieuw inplannen */
const rec1 = A.record;
A.record = function (q, res) {
  const h = rec1.call(A, q, res);
  const s = A.sess;
  if (s && s.mode === 'slim' && !q.toets) {
    if (res.status === 'juist') { s.run++; s.fails = 0; if (s.run >= 3 && s.lvl < 5) { s.lvl++; s.run = 0; A.toast('Goed bezig! De vragen worden iets moeilijker (niveau ' + s.lvl + ').', null, 2600); } }
    else if (res.status === 'fout') { s.run = 0; s.fails++; s.retry.push({ id: q.id, due: s.i + 4 }); if (s.fails >= 2 && s.lvl > 1) { s.lvl--; s.fails = 0; A.toast('We oefenen even op niveau ' + s.lvl + '. Deze vraag komt straks terug.', null, 2800); } }
    A.game().slimLvl = s.lvl; A.save();
  }
  return h;
};

/* ================= tijdrit ================= */
let ritTimer = 0;
A.startTijdrit = function (min) {
  const pool = A.pool(null, { ignoreNiveau: false });
  const p = pool.length >= 8 ? pool : A.pool(null, { ignoreNiveau: true }).length >= 8 ? A.pool(null, { ignoreNiveau: true }) : A.M.filter(m => m.niveau <= 2);
  A.startSession('tijdrit', { pool: p, n: 0, titel: 'Tijdrit (' + min + ' min)' });
  if (!A.sess) return;
  A.sess.deadline = Date.now() + min * 60000;
  clearInterval(ritTimer);
  const tick = () => {
    const s = A.sess; if (!s || s.mode !== 'tijdrit') { clearInterval(ritTimer); return; }
    const left = Math.max(0, s.deadline - Date.now()), el = $('#rit');
    if (el) el.textContent = '⏱ ' + Math.floor(left / 60000) + ':' + String(Math.floor(left / 1000) % 60).padStart(2, '0');
    if (!left) { clearInterval(ritTimer); A.toast('De tijd is om!', null, 2500); A.finishSession(); }
  };
  ritTimer = setInterval(tick, 250); A.route(); tick();
};

/* ================= oefenpagina: extra keuzes ================= */
const oef0 = V.oefenen;
V.oefenen = function (main, arg) {
  if (arg === 'slim') { A.startMode = 'slim'; history.replaceState(null, '', '#oefenen'); }
  oef0(main, arg);
  // slimme modus en tijdrit als extra tegels; start-knop volgt de keuze
  const small = $('.tiles.small', main);
  if (small) {
    const extra = [['slim', 'Slimme oefenmodus', 'Herhaalt je fouten, oefent je zwakke onderwerpen en verhoogt de moeilijkheid als het goed gaat'], ['tijdrit', 'Tijdrit', 'Zoveel mogelijk juist in 3 of 5 minuten (meerkeuze en naam geven)']];
    const sel = A.startMode;
    small.insertAdjacentHTML('afterbegin', extra.map(t => `<button class="tile${sel === t[0] ? ' sel' : ''}" role="radio" aria-checked="${sel === t[0]}" data-m2="${t[0]}"><b>${t[1]}${sel === t[0] ? ' <span class="chk">✓ gekozen</span>' : ''}</b><span class="mute">${t[2]}</span></button>`).join(''));
    small.style.gridTemplateColumns = 'repeat(auto-fit,minmax(220px,1fr))';
    $$('[data-m2]', small).forEach(b => b.onclick = () => { A.startMode = b.dataset.m2; V.oefenen(main); const t = $('[data-m2="' + b.dataset.m2 + '"]'); if (t) t.focus(); });
    $$('.tile[data-m]', main).forEach(b => { if (sel === 'slim' || sel === 'tijdrit') { b.classList.remove('sel'); b.setAttribute('aria-checked', 'false'); const c = b.querySelector('.chk'); if (c) c.remove(); } });
  }
  const optsRow = $('#optsRow');
  if (optsRow && (A.startMode === 'slim' || A.startMode === 'tijdrit')) {
    if (A.startMode === 'tijdrit') { const t = A.ritMin || 3; optsRow.innerHTML = '<span>Tijd:</span><span class="seg" role="group" aria-label="Tijd">' + [3, 5].map(x => `<button data-rm="${x}" aria-pressed="${t === x}">${x} min</button>`).join('') + '</span><span class="mute">Geen hints, snel antwoorden: elke juiste vraag telt.</span>'; $$('[data-rm]', optsRow).forEach(b => b.onclick = () => { A.ritMin = +b.dataset.rm; V.oefenen(main); }); }
    else { const st = A.game(), weak = Object.entries(st.cls).map(([k, l]) => [k, Game.mastery(l)]).filter(([, x]) => x.n >= 3).sort((a, b) => a[1].pct - b[1].pct).slice(0, 3); optsRow.innerHTML = '<span class="mute">Start op niveau ' + (st.slimLvl || 2) + '. ' + (weak.length ? 'Extra aandacht voor: ' + weak.map(([k]) => esc(A.KLASLABEL[k] || k)).join(', ') + '.' : 'Oefen wat, dan leert de modus je zwakke punten kennen.') + '</span>'; }
  }
  // onderwerp en moeilijkheid snel kiezen
  const panel = $('.panel', main);
  if (panel && !['toets', 'slim', 'tijdrit', 'herhaal'].includes(A.startMode || 'sn')) {
    panel.insertAdjacentHTML('beforeend', `<div class="row" style="gap:6px"><span>Snel per onderwerp:</span>${Object.entries(Game.LESSEN).map(([k, n]) => `<button type="button" class="pill" data-les="${k}" title="${esc(n)}" style="min-height:36px;padding:2px 12px">${k}</button>`).join('')}</div>
     <div class="row" style="gap:6px"><span>Moeilijkheid:</span><span class="seg" role="group" aria-label="Moeilijkheidsgraad">${[1, 2, 3, 4, 5].map(x => `<button type="button" data-niv="${x}" aria-pressed="${A.S.mix.niveau === x}">${['', 'heel makkelijk', 'makkelijk', 'gemiddeld', 'moeilijk', 'expert'][x]}</button>`).join('')}</span></div>`);
    $$('[data-les]', panel).forEach(b => b.onclick = () => { const k = b.dataset.les; const pool = A.M.filter(m => Game.HG2LES[m.hoofdgroep] === k && m.fg <= 2); A.startSession(['sn', 'ns', 'fv', 'mc', 'gemengd'].includes(A.startMode) ? A.startMode : 'sn', { pool, ignoreNiveau: true, titel: k + ': ' + Game.LESSEN[k] }); });
    $$('[data-niv]', panel).forEach(b => b.onclick = () => { A.S.mix.niveau = +b.dataset.niv; A.save(); V.oefenen(main); });
  }
  const start = $('#start');
  if (start && (A.startMode === 'slim' || A.startMode === 'tijdrit')) { start.disabled = false; start.removeAttribute('aria-disabled'); start.onclick = () => A.startMode === 'slim' ? A.startSlim() : A.startTijdrit(A.ritMin || 3); }
};

/* ================= dagelijkse uitdaging ================= */
function rng(seed) { let s = seed || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const acyclic = m => m.bindingen.length === m.atomen.length - 1;
A.dailyQuestion = function (t) {
  const R = rng(Game.dailySeed(t));
  const types = ['naam', 'groep', 'structuur', 'keten'];
  const type = types[Math.floor(R() * types.length)];
  let pool = A.M.filter(m => m.niveau <= 3 && m.fg <= 2 && !['zout', 'anhydride', 'heteroarom'].includes(m.hoofdgroep));
  if (type === 'keten') pool = pool.filter(m => acyclic(m) && m.nummering && m.nummering.keten && m.nummering.keten.length >= 3 && m.atomen.length - m.nummering.keten.length >= 1 && !['ester', 'ether', 'sulfide', 'amine23'].includes(m.hoofdgroep));
  if (type === 'groep') pool = pool.filter(m => !['eenyn', 'dieen', 'vertakt', 'benzeen2', 'benzeen3', 'polyol', 'dicarbonzuur'].includes(m.hoofdgroep));
  const m = pool[Math.floor(R() * pool.length)];
  const q = { type, id: m.id };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  if (type === 'groep') {
    const lab = k => (Lab.KLAS[k] || [A.KLASLABEL[k] || k])[0];
    const right = lab(m.hoofdgroep);
    const others = shuffle(Object.keys(Lab.KLAS).filter(k => lab(k) !== right && !['zout', 'heteroarom', 'vertakt', 'benzeen2', 'benzeen3', 'eenyn', 'dieen', 'polyol', 'dicarbonzuur'].includes(k)).map(lab).filter((x, i, a) => a.indexOf(x) === i)).slice(0, 3);
    q.opts = shuffle(others.concat([right])); q.answer = q.opts.indexOf(right);
  } else if (type === 'structuur') {
    const same = shuffle(A.M.filter(x => x.id !== m.id && (x.formule === m.formule || (x.hoofdgroep === m.hoofdgroep && Math.abs(x.atomen.length - m.atomen.length) <= 1)))).slice(0, 3);
    const fill = shuffle(A.M.filter(x => x.id !== m.id && !same.includes(x) && x.niveau <= 3)).slice(0, 3 - same.length);
    q.opts = shuffle(same.concat(fill).map(x => x.id).concat([m.id])); q.answer = q.opts.indexOf(m.id);
  } else if (type === 'keten') {
    const n = m.nummering.keten.length;
    const set = new Set([n]); [n - 1, n + 1, n - 2, n + 2, n + 3].forEach(x => { if (x >= 1 && set.size < 4) set.add(x); });
    q.opts = [...set].sort((a, b) => a - b).map(String); q.answer = q.opts.indexOf(String(n));
  }
  return q;
};
const TITEL = { naam: 'Benoem dit molecuul', groep: 'Welke stofklasse (functionele groep met de hoogste prioriteit) zie je?', structuur: 'Welke structuur hoort bij deze naam?', keten: 'Hoeveel koolstofatomen telt de hoofdketen?' };
V.uitdaging = function (main) {
  const now = Date.now(), k = Game.dayKey(now), st = A.game();
  const q = A.dailyQuestion(now), m = A.byId[q.id];
  const prev = st.dailyAns && st.dailyAns.k === k ? st.dailyAns : null;
  const week = []; for (let i = 6; i >= 0; i--) { const d = new Date(now - i * 864e5); const dk = Game.dayKey(d.getTime()); week.push(`<span class="${st.daily.hist[dk] !== undefined ? 'on' : ''}${i === 0 ? ' today' : ''}" title="${d.toLocaleDateString('nl-BE')}${st.daily.hist[dk] === true ? ': juist' : st.daily.hist[dk] === false ? ': gedaan' : ''}">${d.toLocaleDateString('nl-BE', { weekday: 'narrow' }).toUpperCase()}</span>`); }
  main.innerHTML = `<span class="eyebrow">📅 ${dag()}</span><h1 style="margin:.3em 0 .2em">Dagelijkse uitdaging</h1>
  <div class="row" style="justify-content:space-between;margin-bottom:14px"><p class="mute" style="margin:0">Elke dag één nieuwe vraag, voor iedereen dezelfde. Juist = 25 XP + reeksbonus.</p><div class="row"><span><span class="flame" aria-hidden="true">🔥</span> <b>${st.daily.streak}</b> dagen · record ${st.daily.best}</span><div class="week" aria-label="Uitdagingen van de laatste 7 dagen">${week.join('')}</div></div></div>
  <div class="q"><div><div class="daily"><b style="font-size:20px;font-family:var(--font-h)">${TITEL[q.type]}</b>
   ${q.type === 'structuur' ? '<p class="big" style="margin:.4em 0">' + esc(A.prefName(m)) + '</p>' : '<div class="molbox" style="margin-top:12px">' + A.molView(m) + '</div>'}
   <div id="dq" style="margin-top:12px"></div></div></div>
   <div id="dfb"></div></div>`;
  const box = $('#dq');
  if (q.type === 'naam') {
    box.innerHTML = '<label for="dIn" class="sr">Naam</label><div class="row"><input type="text" id="dIn" autocomplete="off" spellcheck="false" autocapitalize="off" placeholder="Typ de naam" style="flex:1"><button class="p" id="dGo">Controleer</button></div>';
    $('#dGo').onclick = () => { const v = $('#dIn').value; if (!v.trim()) { $('#dIn').focus(); return; } const r = Chem.checkName(v, m, { strengheid: A.S.settings.strengheid, index: A.index }); answer(r.status === 'juist', v, r); };
    $('#dIn').onkeydown = e => { if (e.key === 'Enter') $('#dGo').click(); };
  } else {
    box.innerHTML = '<div class="choice">' + q.opts.map((o, i) => `<button type="button" data-c="${i}"><span class="k">${i + 1}</span>${q.type === 'structuur' ? '<span class="mb">' + A.molSvg(A.byId[o], { aria: 'Structuur ' + (i + 1) }) + '</span>' : '<span>' + esc(o) + '</span>'}</button>`).join('') + '</div>';
    $$('[data-c]', box).forEach(b => b.onclick = () => answer(+b.dataset.c === q.answer, +b.dataset.c));
  }
  function answer(ok, ans, r) {
    const res = A.onGame({ kind: 'dag', ok, t: Date.now() }, box);
    if (!res.dubbel) { st.dailyAns = { k, ok, ans }; A.save(); }
    show(st.dailyAns || { ok, ans }, r);
    if (ok) A.burst($('#dfb'), 36);
  }
  function show(a, r) {
    $$('[data-c]', box).forEach(b => { b.disabled = true; const i = +b.dataset.c; if (i === q.answer) b.classList.add('right'); else if (i === a.ans) b.classList.add('wrong'); });
    const inp = $('#dIn'); if (inp) { inp.value = typeof a.ans === 'string' ? a.ans : ''; inp.readOnly = true; $('#dGo').disabled = true; }
    const expl = q.type === 'keten' ? 'De hoofdketen (blauw) telt ' + m.nummering.keten.length + ' C-atomen. Ze bevat de hoofdgroep en is zo lang mogelijk.' : q.type === 'groep' ? (Lab.KLAS[m.hoofdgroep] || [''])[0] + ': ' + ((A.HGLABEL && A.HGLABEL[m.hoofdgroep]) || '') : '';
    $('#dfb').innerHTML = `<div class="fb ${a.ok ? 'ok' : 'bad'}" role="status"><div class="t">${a.ok ? '✓ Juist!' : '✗ Niet juist'}</div>
     ${r && r.msg ? '<p style="margin:.3em 0">' + esc(r.msg) + '</p>' : ''}
     <p style="margin:.3em 0"><b>Naam:</b> <span style="font-size:19px">${esc(A.prefName(m))}</span></p>${expl ? '<p style="margin:.3em 0">' + esc(expl) + '</p>' : ''}
     <div class="molbox" style="min-height:150px;margin:8px 0">${A.molSvg(m, { numbering: m.nummering, color: true })}</div>
     <details${a.ok ? '' : ' open'}><summary><b>Stapsgewijze uitleg</b></summary><ol>${(m.uitleg || []).map(u => '<li>' + esc(u.replace(/^Stap \d+: /, '')) + '</li>').join('')}</ol></details>
     <p class="mute" style="margin:.6em 0 0">Nieuwe uitdaging over <b id="cd"></b>. Intussen verder oefenen? <a href="#oefenen/slim">Slimme oefenmodus</a></p></div>`;
    const cd = () => { const t = new Date(); const e = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1); const s = Math.max(0, e - t); const el = $('#cd'); if (!el) return clearInterval(iv); el.textContent = Math.floor(s / 3600e3) + ' u ' + Math.floor(s / 60000) % 60 + ' min'; };
    const iv = setInterval(cd, 30000); cd();
  }
  if (prev) show(prev);
};


/* ================= weekcompetitie ================= */
A.leagueCard = function (compact) {
  if (!A.leagueOn()) return compact ? '' : `<div class="card league-off row" style="justify-content:space-between;padding:14px 18px"><span class="mute">De weekcompetitie staat uit. Je XP, levels en medailles tellen gewoon door.</span><button type="button" data-lg="on">Toch meedoen</button></div>`;
  const I = A.leagueInfo(), lg = I.lg, LG = Game.LEAGUES;
  const goal = I.top ? Math.max(I.behoud * 2, I.xp) : I.promo;
  const pc = Math.min(100, Math.round(I.xp / goal * 100)), hold = I.behoud ? Math.min(100, Math.round(I.behoud / goal * 100)) : 0;
  const status = I.top ? (I.xp >= I.behoud ? 'Je houdt je plek in de hoogste rang.' : `Nog ${I.behoud - I.xp} XP om in ${I.naam} te blijven.`)
    : I.xp >= I.promo ? `Promotie verzekerd! Maandag stijg je naar ${LG[lg.tier + 1][0]}.`
    : I.xp < I.behoud ? `Nog ${I.behoud - I.xp} XP om niet te zakken, ${I.promo - I.xp} XP voor promotie.`
    : `Veilig! Nog ${I.promo - I.xp} XP voor promotie naar ${LG[lg.tier + 1][0]}.`;
  const ladder = LG.map((L, i) => `<li class="${i === lg.tier ? 'cur' : ''}${i > Math.max(lg.best, lg.tier) ? ' lock' : ''}" title="${L[0]}${isFinite(L[3]) ? ': promotie bij ' + L[3] + ' week-XP' : ': de top'}">${A.leagueBadge(i, compact ? 26 : 34)}<span>${L[0]}</span></li>`).join('');
  const hist = (lg.hist || []).slice(-6).reverse().map(h => `<li><span class="mute">week van ${new Date(h.w).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })}</span> ${LG[h.tier][0]} · ${h.xp} XP · <b class="${h.r}">${h.r === 'stijgt' ? '▲ promotie' : h.r === 'zakt' ? '▼ gezakt' : '● behouden'}</b></li>`).join('');
  return `<div class="card league${compact ? ' compact' : ''}">
   <div class="lg-top">${A.leagueBadge(lg.tier, compact ? 64 : 92, 'big')}
    <div style="flex:1;min-width:200px"><span class="eyebrow" style="margin:0">Weekcompetitie · reset over ${I.resttekst}</span>
     <b class="lg-name" style="--c1:${I.L[1]};--c2:${I.L[2]}">${I.naam}</b>
     <div class="lg-bar" role="progressbar" aria-label="Week-XP" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${I.xp}"><i style="width:${pc}%"></i>${hold ? `<span class="hold" style="left:${hold}%" title="Behoudgrens: ${I.behoud} XP"></span>` : ''}</div>
     <div class="row" style="justify-content:space-between;font-size:13.5px;margin-top:4px"><span><b>${I.xp}</b> week-XP</span><span class="mute">${I.top ? 'hoogste rang' : 'promotie bij ' + I.promo}</span></div>
     <p style="margin:.4em 0 0;font-size:14.5px">${status}</p></div></div>
   ${compact ? '' : `<ol class="lg-ladder" aria-label="Alle rangen">${ladder}</ol>`}
   ${compact ? '' : `<details style="margin-top:10px"><summary><b>Hoe werkt het?</b></summary><p style="margin:.4em 0">De competitie is een extraatje: doe je niet mee, dan tellen je XP, levels en medailles gewoon door. <button type="button" data-lg="off" style="min-height:34px;padding:4px 12px;margin-left:4px">Niet meedoen</button></p><p style="margin:.4em 0">Elke maandag om middernacht start een nieuwe week met 0 week-XP. Je verdient XP met oefenen, toetsen, reacties, de dagelijkse uitdaging en de playground. Haal je de promotiegrens, dan stijg je één rang. Blijf je onder de behoudgrens (het streepje op de balk), dan zak je één rang. Oefen je een hele week niet, dan zak je ook. Hoe hoger de rang, hoe meer XP je nodig hebt.</p><p class="mute" style="margin:.2em 0">Rangen: ${LG.map(L => L[0] + (isFinite(L[3]) ? ' (promotie ' + L[3] + ', behoud ' + L[4] + ')' : ' (behoud ' + L[4] + ')')).join(' · ')}.</p></details>${hist ? `<div style="margin-top:8px"><b>Vorige weken</b><ul class="lg-hist">${hist}</ul></div>` : ''}`}
  </div>`;
};


/* ================= Games ================= */
V.games = function (main) {
  const on = A.leagueOn();
  main.innerHTML = `<span class="eyebrow">🎮 Extra</span><h1 style="margin:.3em 0 .2em">Games</h1>
  <p class="mute" style="margin:0 0 16px;max-width:70ch">Extraatjes om het oefenen leuker te maken. Alles is vrijblijvend: je XP, levels en medailles tellen ook gewoon door als je hier niet meedoet.</p>
  <div class="sect-h" style="margin-top:0"><h2>Weekcompetitie</h2></div>
  ${A.leagueCard(false)}
  ${on && A.klassementHtml ? '<div id="klassement" style="margin-top:14px"></div>' : ''}
  <div class="sect-h"><h2>Meer spelletjes</h2></div>
  <div class="fgrid">
   ${A.duelCard ? A.duelCard() : ''}
   <a class="card fcard" href="#uitdaging" style="--c:#f59e0b"><span class="ic" aria-hidden="true">📅</span><b>Dagelijkse uitdaging</b><span class="mute">Elke dag één nieuwe vraag. Hou je reeks vol!</span><span class="go">Spelen <span aria-hidden="true">→</span></span></a>
   <a class="card fcard" href="#oefenen" data-game="tijdrit" style="--c:#ef4444"><span class="ic" aria-hidden="true">⏱️</span><b>Tijdrit</b><span class="mute">Zoveel mogelijk juist in 3 minuten.</span><span class="go">Spelen <span aria-hidden="true">→</span></span></a>
   <a class="card fcard" href="#playground" style="--c:#22c55e"><span class="ic" aria-hidden="true">🎯</span><b>Bouwopdrachten</b><span class="mute">Bouw de gevraagde molecule in de playground.</span><span class="go">Spelen <span aria-hidden="true">→</span></span></a>
  </div>
  <p class="mute" style="font-size:14px;margin-top:14px">Er komen later nog meer games bij.</p>`;
  $$('[data-lg]', main).forEach(b => b.onclick = () => { A.S.settings.competitie = b.dataset.lg === 'on'; A.game(); A.save(); V.games(main); A.toast(b.dataset.lg === 'on' ? 'Je doet weer mee aan de weekcompetitie.' : 'Je doet niet meer mee aan de weekcompetitie. Je rang blijft bewaard.'); });
  const tr = $('[data-game="tijdrit"]', main); if (tr) tr.onclick = e => { e.preventDefault(); A.startTijdrit(3); };
  if (on && A.klassementHtml) A.klassementHtml($('#klassement'));
};

/* ================= dashboard ================= */
V.dashboard = function (main) {
  const st = A.game(), L = Game.levelOf(st.xp), S = A.S;
  const H = S.history.filter(h => !h.toets);
  const ok = H.filter(h => h.status === 'juist').length;
  const dStreak = Game.dayStreak(st.days, Date.now());
  // XP per dag, laatste 14 dagen
  const days = []; for (let i = 13; i >= 0; i--) { const t = Date.now() - i * 864e5; days.push([Game.dayKey(t), new Date(t)]); }
  const xpd = days.map(([k]) => st.xpDay[k] || 0), max = Math.max(20, ...xpd);
  const W = 640, Hh = 190, pad = 28, bw = (W - pad - 10) / days.length;
  const bars = days.map(([k, d], i) => { const v = xpd[i], h = Math.round((Hh - 40) * v / max), x = pad + i * bw + 3, y = Hh - 22 - h; return `<g><title>${d.toLocaleDateString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short' })}: ${v} XP</title><rect x="${x}" y="${Hh - 22 - (Hh - 40)}" width="${bw - 6}" height="${Hh - 40}" fill="transparent"/>${v ? `<path d="M${x} ${Hh - 22}V${y + 4}q0-4 4-4h${bw - 14}q4 0 4 4V${Hh - 22}Z" fill="var(--acc)"/>` : ''}<text x="${x + (bw - 6) / 2}" y="${Hh - 6}" text-anchor="middle">${d.getDate()}</text>${v && (v === Math.max(...xpd) || i === days.length - 1) ? `<text x="${x + (bw - 6) / 2}" y="${y - 5}" text-anchor="middle" style="fill:var(--ink);font-weight:600">${v}</text>` : ''}</g>`; }).join('');
  const chart = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Staafdiagram: XP per dag, laatste 14 dagen. ${xpd.reduce((a, b) => a + b, 0)} XP in totaal."><line class="ax" x1="${pad}" x2="${W - 8}" y1="${Hh - 22}" y2="${Hh - 22}"/><text x="${pad - 6}" y="${Hh - 22 - (Hh - 40)}" text-anchor="end">${max}</text><text x="${pad - 6}" y="${Hh - 22}" text-anchor="end">0</text>${bars}</svg>`;
  const byLes = lesMastery(st);
  const cls = Object.entries(st.cls).map(([k, l]) => [k, Game.mastery(l)]).sort((a, b) => b[1].pct - a[1].pct);
  const groups = { beheerst: cls.filter(c => c[1].label === 'beheerst'), bijna: cls.filter(c => c[1].label === 'bijna'), oefenen: cls.filter(c => c[1].label === 'oefenen' || c[1].label === 'bezig') };
  main.innerHTML = `<span class="eyebrow">Jouw voortgang</span><h1 style="margin:.3em 0 .4em">Dashboard</h1>
  <div class="card" style="padding:20px;margin-bottom:14px"><div class="row" style="gap:20px">
   <div class="ring" style="--p:${Math.round(L.frac * 100)};--s:104px" role="img" aria-label="Level ${L.level}"><span>${L.level}</span></div>
   <div style="flex:1;min-width:220px"><b style="font-family:var(--font-h);font-size:22px">Level ${L.level} · ${esc(L.titel)}</b><div class="mute" style="font-size:14px;margin:2px 0 8px">${st.xp.toLocaleString('nl-BE')} XP · nog ${L.nodig} XP tot level ${L.level + 1}</div><div class="pbar"><i style="width:${Math.round(L.frac * 100)}%"></i></div></div></div></div>
  <div class="kpis">
   <div class="kpi"><small>Vragen beantwoord</small><b>${H.length}</b><i>${A.pct(ok, H.length)}% juist</i></div>
   <div class="kpi"><small>Dagen op rij</small><b>🔥 ${dStreak}</b><i>${st.days.length} dagen geoefend</i></div>
   <div class="kpi"><small>Beste reeks juist</small><b>${st.rec.reeks}</b><i>record</i></div>
   <div class="kpi"><small>Beste toets</small><b>${st.rec.toets ? num(st.rec.toets) + '/20' : '–'}</b><i>${S.toetsen.length} toets(en)</i></div>
   <div class="kpi"><small>Meeste XP op één dag</small><b>${st.rec.dagXp}</b><i>persoonlijk record</i></div>
   <div class="kpi"><small>Dagelijkse uitdagingen</small><b>${st.daily.ok}/${st.daily.n}</b><i>reeks ${st.daily.streak}, record ${st.daily.best}</i></div>
   <div class="kpi"><small>Reactievragen juist</small><b>${st.rx}</b><i>reacties en eigenschappen</i></div>
   <div class="kpi"><small>Moleculen gebouwd</small><b>${st.mol}</b><i>in de playground</i></div>
  </div>
  <div class="big2" style="margin-top:16px">
   <div class="card chart"><b>XP per dag</b><span class="mute" style="font-size:13px"> · laatste 14 dagen</span>${chart}</div>
   <div class="card"><b>Voortgang per hoofdstuk</b><div style="display:grid;gap:10px;margin-top:10px">${Object.entries(Game.LESSEN).map(([k, n]) => { const p = byLes[k], c = st.chap[k]; return `<div><div class="row" style="justify-content:space-between;font-size:14px"><span><b>${k}</b> ${esc(n)}</span><span class="mute">${p ? p.pct + '% · ' + c.n + ' vr.' : 'nog niet'}</span></div><div class="pbar" style="height:8px;margin-top:4px"><i style="width:${p ? p.pct : 0}%"></i></div></div>`; }).join('')}</div></div>
  </div>
  <h2>Wat beheers je?</h2>
  <p class="mute" style="margin-top:-6px">Gebaseerd op je laatste 20 antwoorden per stofklasse; recente antwoorden tellen zwaarder.</p>
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">${[['beheerst', '✅ Beheerst', 'var(--ok)'], ['bijna', '🟡 Bijna', 'var(--half)'], ['oefenen', '🎯 Nog oefenen', 'var(--bad)']].map(([k, t, c]) => `<div class="card"><b style="color:${c}">${t}</b><div style="display:grid;gap:6px;margin-top:8px">${groups[k].length ? groups[k].map(([hg, ms]) => `<div class="row" style="justify-content:space-between;gap:6px"><span class="fgc" style="--c:${Lab.colorOf(hg)}">${esc(A.KLASLABEL[hg] || hg)}</span><span class="mute" style="font-size:13px">${ms.pct}%</span>${k !== 'beheerst' ? `<button type="button" data-oef="${hg}" style="min-height:32px;padding:2px 10px;font-size:13px">Oefen</button>` : ''}</div>`).join('') : '<span class="mute" style="font-size:14px">nog niets</span>'}</div></div>`).join('')}</div>
  <h2>Medailles <span class="mute" style="font-size:16px">${Object.keys(st.medals).length}/${Game.MEDALS.length}</span></h2>
  <div class="medals">${Game.MEDALS.map(([id, ic, t, d]) => `<div class="medal${st.medals[id] ? '' : ' locked'}"><span class="m" aria-hidden="true">${ic}</span><b>${esc(t)}</b><small>${esc(d)}</small><small>${st.medals[id] ? '✓ ' + new Date(st.medals[id]).toLocaleDateString('nl-BE') : 'nog te verdienen'}</small></div>`).join('')}</div>
  <p class="mute" style="font-size:13.5px;margin-top:14px">Een klassement is er bewust niet: Chemifying werkt zonder accounts, je voortgang blijft in deze browser. Wil je je voortgang meenemen naar een ander toestel? Gebruik Exporteer en Importeer onderaan.</p>
  <h2 style="margin-top:30px">Details</h2><div id="dashRes"></div>`;
  $$('[data-oef]', main).forEach(b => b.onclick = () => { const k = b.dataset.oef; A.startSession('klasse', { pool: A.M.filter(m => m.hoofdgroep === k), ignoreNiveau: true, titel: 'Oefen: ' + (A.KLASLABEL[k] || k) }); });
  const sub = $('#dashRes'); V.resultaten(sub);
  const h1 = sub.querySelector('h1'); if (h1) h1.remove();
  sub.querySelectorAll('h2').forEach(h => { const h3 = document.createElement('h3'); h3.innerHTML = h.innerHTML; h3.style.fontSize = '20px'; h.replaceWith(h3); });
};

/* ================= Chemistry Playground ================= */
const CHALL = [
  ['Bouw een alcohol met 3 koolstofatomen.', g => Lab.mainGroupId(g) === 'alcohol' && count(g, 'C') === 3],
  ['Bouw een molecule met de formule C₄H₈O.', g => formula(g) === 'C4H8O'],
  ['Bouw een ester.', g => !!Lab.groupsOf(g)['–COO– (ester)']],
  ['Bouw een alkeen met 5 koolstofatomen.', g => Lab.mainGroupId(g) === 'alkeen' && count(g, 'C') === 5],
  ['Bouw een carbonzuur met een benzeenring.', g => Lab.mainGroupId(g) === 'carbonzuur' && !!Lab.groupsOf(g).benzeenring],
  ['Bouw een keton met 4 koolstofatomen.', g => Lab.mainGroupId(g) === 'keton' && count(g, 'C') === 4],
  ['Bouw een vertakt alkaan met 6 koolstofatomen.', g => Lab.mainGroupId(g) === 'alkaan' && count(g, 'C') === 6 && Chem.prepare(g).bonds.length === 5 && Chem.adjacency(Chem.prepare(g)).some(n => n.length >= 3)],
  ['Bouw een molecule met een C≡C en een –OH.', g => { const x = Lab.groupsOf(g); return !!x['C≡C'] && !!x['–OH (alcohol)']; }],
  ['Bouw een amide.', g => Lab.mainGroupId(g) === 'amide'],
  ['Bouw een molecule met formule C₂H₄O₂ (twee mogelijkheden!).', g => formula(g) === 'C2H4O2']
];
const count = (g, el) => Chem.prepare(g).atoms.filter(a => a.el === el).length;
const formula = g => Chem.formula(Chem.prepare(g)).replace(/[₀-₉]/g, d => '0123456789'['₀₁₂₃₄₅₆₇₈₉'.indexOf(d)]);
let chIdx = 0, v3dPg = null;
V.playground = function (main) {
  V.tekenblad(main);
  const h = main.querySelector('h1'); if (h) h.outerHTML = '<span class="eyebrow">🧪 Speel en bouw</span><h1 style="margin:.3em 0 .15em">Chemistry Playground</h1>';
  const p = main.querySelector('h1 + p'); if (p) p.innerHTML = 'Bouw je eigen molecule: zet koolstofatomen, trek bindingen (sleep van een atoom weg), maak er dubbele of drievoudige bindingen van en voeg functionele groepen toe. Waterstofatomen vult de app vanzelf aan. Daarna controleert de app je molecule, geeft ze de naam en kan je ze in 3D bekijken.';
  const ed = $('#ed');
  ed.insertAdjacentHTML('beforebegin', `<div class="card" id="pgCh" style="margin:10px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span style="font-size:22px" aria-hidden="true">🎯</span><span style="flex:1;min-width:200px"><b>Bouwopdracht:</b> <span id="pgChT"></span></span><button type="button" id="pgChK" class="p">Controleer opdracht</button><button type="button" id="pgChN">Andere opdracht</button><span id="pgChR" role="status" style="width:100%"></span></div>`);
  const grid = main.querySelector('.grid2');
  grid.insertAdjacentHTML('afterend', `<div class="big2" style="margin-top:14px"><div><h2 style="margin:.4em 0">Jouw molecule in 3D</h2><div id="pg3d"></div><p class="mute" id="pg3dE" style="font-size:13.5px"></p></div><div><h2 style="margin:.4em 0">Controle</h2><div class="card" id="pgChk" aria-live="polite"></div></div></div>`);
  if (v3dPg) v3dPg.stop();
  v3dPg = M3.viewer($('#pg3d'), { still: true });
  const setCh = () => { $('#pgChT').textContent = CHALL[chIdx % CHALL.length][0]; $('#pgChR').textContent = ''; };
  setCh();
  $('#pgChN').onclick = () => { chIdx++; setCh(); };
  $('#pgChK').onclick = () => {
    const g = A.tekenEd.getGraph(), r = $('#pgChR');
    if (!g.atoms.length) { r.textContent = 'Teken eerst een molecule.'; return; }
    if (Chem.valenceProblems(g).length) { r.innerHTML = '<span class="err">Je molecule bevat een atoom met te veel bindingen. Verbeter dat eerst.</span>'; return; }
    const ok = CHALL[chIdx % CHALL.length][1](g);
    r.innerHTML = ok ? '<b style="color:var(--ok)">✓ Opdracht geslaagd!</b> Probeer de volgende.' : '<span style="color:var(--bad)">✗ Nog niet: kijk naar de formule en de groepen hieronder.</span>';
    if (ok) {
      const st = A.game(); st.pgDone = st.pgDone || [];
      if (st.pgDone.includes(chIdx % CHALL.length)) { r.innerHTML += ' <span class="mute">(Deze opdracht had je al eerder gehaald: geen extra XP.)</span>'; return; }
      st.pgDone.push(chIdx % CHALL.length); A.onGame({ kind: 'molecuul', t: Date.now() }, $('#pgChK')); A.burst($('#pgChK'));
    }
  };
  // naam gelukt → medaille Eerste Molecuul
  const out = $('#out');
  const named = A.pgNamed || (A.pgNamed = new Set());
  new MutationObserver(() => { if (out.querySelector('.fb.ok') && !out.dataset.done) { out.dataset.done = '1'; const key = A.smiles(A.tekenEd.getGraph()); if (named.has(key)) return; named.add(key); A.onGame({ kind: 'molecuul', t: Date.now() }, $('#naam')); } }).observe(out, { childList: true, subtree: true });
  $('#naam').addEventListener('click', () => { delete out.dataset.done; }, true);
  A.onTeken = upd; upd(A.tekenEd.getGraph());
};
let updT = 0;
function upd(g) {
  const box = $('#pgChk'); if (!box) return;
  clearTimeout(updT);
  updT = setTimeout(() => {
    if (!g.atoms.length) { box.innerHTML = '<p class="mute" style="margin:0">Teken iets: de controle verschijnt hier meteen.</p>'; $('#pg3dE').textContent = 'Je 3D-model verschijnt zodra je tekent.'; return; }
    const vp = Chem.valenceProblems(g), p = Chem.prepare(g), frag = Chem.fragments(p).count, gr = Lab.groupsOf(g);
    const adj = Chem.adjacency(p); let hAdd = 0; p.atoms.forEach((a, i) => { hAdd += Chem.implicitH(a.el, a.charge || 0, adj[i].reduce((s, e) => s + e.o, 0)); });
    box.innerHTML = `<ul class="check-list">
      <li class="${vp.length ? 'x' : ''}">${vp.length ? 'Valentie: ' + vp.length + ' atoom/atomen met te veel bindingen (koolstof heeft er 4, zuurstof 2, stikstof 3).' : 'Valentie klopt: elk atoom heeft het juiste aantal bindingen.'}</li>
      <li>${hAdd} waterstofatomen automatisch aangevuld → <b>${esc(Chem.formula(p))}</b> (${num(Chem.mass(p))} g/mol)</li>
      <li class="${frag > 1 ? 'x' : ''}">${frag > 1 ? 'Je tekening bestaat uit ' + frag + ' losse stukken.' : 'Eén samenhangende molecule.'}</li>
     </ul><div style="margin-top:10px"><b>Functionele groepen:</b><div class="row" style="gap:6px;margin-top:4px">${Lab.chips(gr)}</div></div>`;
    if (!vp.length && frag === 1 && p.atoms.length <= 60) { try { v3dPg.setGraph(g, 'jouw molecule'); $('#pg3dE').textContent = 'Sleep om te draaien, tik op een atoom of binding voor uitleg.'; } catch (e) { $('#pg3dE').textContent = ''; } }
    else $('#pg3dE').textContent = vp.length ? 'Verbeter eerst de valentie, dan verschijnt het 3D-model.' : frag > 1 ? 'Het 3D-model toont één samenhangende molecule.' : '';
  }, 200);
}
})(window);

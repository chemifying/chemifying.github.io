/* Chemifying – Molecuulduel: 2 spelers met een account.
   Speler 1 maakt een duel (code), speler 2 vult de code in. Om beurten tekent de ene een molecule
   (de app controleert of ze geldig is en een naam heeft) en geeft de andere de naam.
   De server (supabase/setup.sql, chem_duel_*) bewaakt de beurten en de punten. */
(function (G) {
'use strict';
const A = G.App, V = A.views, Chem = G.Chem;
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = A.esc;
const on = () => A.cloud && A.cloud.on;

/* ---------- naam van een tekening (dezelfde bronnen als het tekenblad) ---------- */
async function resolve(g) {
  if (!g || !g.atoms || !g.atoms.length) return { ok: false, reden: 'Teken eerst een molecule.' };
  if (!g.atoms.some(a => a.el === 'C')) return { ok: false, reden: 'Teken een organische molecule (met minstens één C-atoom).' };
  if (Chem.valenceProblems(g).length) return { ok: false, reden: 'Je tekening bevat een onmogelijk atoom (te veel bindingen). Verbeter dat eerst.' };
  const p = Chem.prepare(g);
  if (Chem.fragments(p).count > 1) return { ok: false, reden: 'Je tekening bestaat uit losse stukken. Teken één molecule.' };
  if (p.atoms.filter(a => a.el !== 'H').length > 30) return { ok: false, reden: 'Hou het bij maximaal 30 atomen (zonder H).' };
  const hit = A.findDrawn(g);
  if (hit && hit.exact) return { ok: true, rec: hit.mol, naam: A.prefName(hit.mol), opts: { index: A.index } };
  const nm = Chem.nameDrawing ? Chem.nameDrawing(g) : { ok: false };
  if (nm.ok) return { ok: true, rec: { namen: { voorkeur: nm.voorkeur, aanvaard: nm.aanvaard, triviaal: nm.triviaal || [], radicofunctioneel: nm.radicofunctioneel || [] }, fouteNamen: [], stereo: nm.stereo ? { ez: nm.stereo } : null }, naam: nm.voorkeur, opts: {}, uitleg: nm.uitleg };
  try { await A.loadLexicon(); } catch (e) {}
  const r = A.findLex && A.findLex(g);
  if (r) return { ok: true, rec: { namen: { voorkeur: r.n[0], aanvaard: r.n.slice(1), triviaal: r.t || [], radicofunctioneel: r.r || [] }, fouteNamen: [], stereo: null }, naam: r.n[0], opts: {} };
  return { ok: false, reden: (nm && nm.reden ? nm.reden + ' ' : '') + 'Deze structuur kan de app niet zeker benoemen. Teken een andere (bv. binnen de cursus).' };
}
A.duelResolve = resolve;
const allNames = rec => [rec.namen.voorkeur].concat(rec.namen.aanvaard || [], rec.namen.triviaal || [], rec.namen.radicofunctioneel || []).filter((x, i, a) => x && a.indexOf(x) === i);

/* ---------- scherm ---------- */
let poll = null, cur = null, ed = null, busy = false;
const stop = () => { clearInterval(poll); poll = null; };
const prevBefore = A.beforeRoute;
A.beforeRoute = function (scr) { if (scr !== 'duel') stop(); if (prevBefore) prevBefore.apply(this, arguments); };

function rpc(fn, extra) { return A.cloud.rpc(fn, Object.assign({ p_token: A.cloud.token() }, extra || {})); }

V.duel = function (main, code) {
  stop(); cur = null; ed = null;
  if (!on()) { main.innerHTML = '<h1>Molecuulduel</h1><p>Het duel werkt met accounts, en die staan op deze site nog niet aan.</p><p><a href="#games">Terug naar Games</a></p>'; return; }
  if (!A.cloud.user()) {
    main.innerHTML = `<span class="eyebrow">⚔️ Games</span><h1 style="margin:.3em 0 .2em">Molecuulduel</h1><p class="mute">Speel met twee: de ene tekent een molecule, de andere geeft de naam. Daarna wissel je om.</p><div class="card" style="padding:18px"><p style="margin-top:0">Om te duelleren heb je een account nodig, zodat je tegenstander jouw tekening kan zien.</p><button type="button" class="p" id="dLogin">Inloggen of account maken</button></div>`;
    $('#dLogin').onclick = () => A.cloud.login();
    return;
  }
  if (!code) return lobby(main);
  main.innerHTML = '<span class="eyebrow">⚔️ Molecuulduel</span><h1 style="margin:.3em 0 .2em">Duel ' + esc(code.toUpperCase()) + '</h1><div id="duel"><p class="mute">Laden…</p></div>';
  const tick = () => rpc('chem_duel_get', { p_code: code }).then(d => {
    if (!$('#duel')) return stop();
    if (!d || !d.ok) { stop(); $('#duel').innerHTML = '<div class="fb bad"><div class="t">' + esc((d && d.tekst) || 'Dit duel bestaat niet (meer).') + '</div><p><a href="#duel">Nieuw duel</a></p></div>'; return; }
    if (!cur || d.updated !== cur.updated) { const first = !cur; cur = d; render(first); }
  }).catch(() => { const s = $('#dSync'); if (s) s.textContent = 'Geen verbinding… ik probeer het opnieuw.'; });
  tick(); poll = setInterval(() => { if (document.visibilityState === 'visible' && !busy) tick(); }, 2000);
};

function lobby(main) {
  main.innerHTML = `<span class="eyebrow">⚔️ Games</span><h1 style="margin:.3em 0 .2em">Molecuulduel</h1>
  <p class="mute" style="max-width:70ch">Speel met twee, elk op je eigen toestel. Om beurten tekent de ene een molecule en geeft de andere de naam. Juiste naam: <b>+10</b> voor wie benoemt en <b>+3</b> voor wie tekende. Foute naam: <b>+5</b> voor wie tekende. Zes rondes.</p>
  <div class="big2" style="margin-top:12px">
   <div class="card" style="padding:18px"><b style="font-size:18px">Nieuw duel</b><p class="mute" style="margin:.3em 0 12px">Je krijgt een code om aan je tegenstander te geven.</p><button type="button" class="p" id="dNew">Maak een duel</button><div id="dNewMsg" role="status" style="margin-top:8px"></div></div>
   <div class="card" style="padding:18px"><b style="font-size:18px">Meedoen</b><p class="mute" style="margin:.3em 0 12px">Vul de code in die je kreeg.</p><form id="dJoin" class="row" novalidate><label for="dCode" class="sr">Code</label><input id="dCode" type="text" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="bv. K7P2Q" style="flex:1;min-width:120px;text-transform:uppercase;letter-spacing:.2em;font-size:20px"><button type="submit" class="p">Doe mee</button></form><div id="dJoinMsg" role="alert" style="margin-top:8px"></div></div>
  </div>`;
  $('#dNew').onclick = () => {
    $('#dNew').disabled = true;
    rpc('chem_duel_new').then(d => { if (d && d.ok) location.hash = '#duel/' + d.code; else { $('#dNewMsg').textContent = 'Dat lukte niet. Probeer opnieuw.'; $('#dNew').disabled = false; } })
      .catch(() => { $('#dNewMsg').textContent = 'Geen verbinding met de server.'; $('#dNew').disabled = false; });
  };
  $('#dJoin').addEventListener('submit', e => {
    e.preventDefault();
    const c = $('#dCode').value.trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(c)) { $('#dJoinMsg').innerHTML = '<span class="err">Een code heeft 5 tekens.</span>'; return; }
    rpc('chem_duel_join', { p_code: c }).then(d => { if (d && d.ok) location.hash = '#duel/' + d.code; else $('#dJoinMsg').innerHTML = '<span class="err">' + esc((d && d.tekst) || 'Dat lukte niet.') + '</span>'; })
      .catch(() => { $('#dJoinMsg').innerHTML = '<span class="err">Geen verbinding met de server.</span>'; });
  });
}

function scoreboard(d) {
  const n1 = d.naam1 || 'Speler 1', n2 = d.naam2 || '…';
  const me = d.ik;
  return `<div class="duel-sb" role="status" aria-label="Stand: ${esc(n1)} ${d.score1}, ${esc(n2)} ${d.score2}">
   <span class="${me === 1 ? 'me' : ''}"><b>${esc(n1)}</b>${me === 1 ? ' (jij)' : ''}<i>${d.score1}</i></span>
   <span class="mid">Ronde ${Math.min(d.ronde, d.rondes)}/${d.rondes}</span>
   <span class="${me === 2 ? 'me' : ''}"><i>${d.score2}</i><b>${esc(n2)}</b>${me === 2 ? ' (jij)' : ''}</span></div>`;
}

function render(first) {
  const d = cur, box = $('#duel'); if (!box) return;
  const ikTeken = d.tekenaar === d.ik, other = d.ik === 1 ? (d.naam2 || 'je tegenstander') : d.naam1;
  let h = scoreboard(d) + '<p class="mute" id="dSync" style="font-size:13px;margin:.4em 0 10px"></p>';
  if (d.fase === 'wachten') {
    h += `<div class="card" style="padding:22px;text-align:center"><p style="margin:0">Geef deze code aan je tegenstander:</p><div class="duel-code" aria-label="Code ${esc(d.code.split('').join(' '))}">${esc(d.code)}</div><button type="button" id="dCopy">Kopieer de code</button><p class="mute" style="margin:.8em 0 0">Wachten tot je tegenstander meedoet…</p></div>`;
    box.innerHTML = h;
    $('#dCopy').onclick = () => { try { navigator.clipboard.writeText(d.code).then(() => A.toast('Code gekopieerd.'), () => A.toast('Kopiëren lukte niet. Lees de code voor.')); } catch (e) { A.toast('Kopiëren lukte niet. Lees de code voor.'); } };
    return;
  }
  if (d.fase === 'tekenen' && ikTeken) {
    h += `<div class="card" style="padding:14px 18px;margin-bottom:10px"><b>Jij tekent.</b> Teken een molecule die ${esc(other)} moet benoemen. Kies iets dat past bij wat jullie leren, bijvoorbeeld een alkaan met een chlooratoom.</div><div id="dEd"></div><div class="row" style="margin-top:10px"><button type="button" class="p" id="dSend">Controleer en stuur</button><span id="dMsg" role="alert"></span></div>`;
    box.innerHTML = h;
    ed = G.Editor.create($('#dEd'), { grid: A.S.settings.raster, autoTidy: () => A.S.settings.rechttrekken !== false, confirm: (t, fn) => A.confirm(t, fn, 'Wissen') });
    A.duelEd = ed;
    $('#dSend').onclick = async () => {
      const g = ed.getGraph(), msg = $('#dMsg');
      msg.textContent = 'Controleren…';
      const r = await resolve(g);
      if (!r.ok) { msg.innerHTML = '<span class="err">' + esc(r.reden) + '</span>'; return; }
      busy = true; $('#dSend').disabled = true;
      rpc('chem_duel_draw', { p_code: d.code, p_graph: g }).then(x => { busy = false; if (x && x.ok) { cur = x; render(); } else { msg.innerHTML = '<span class="err">' + esc((x && x.tekst) || 'Versturen lukte niet.') + '</span>'; $('#dSend').disabled = false; } })
        .catch(() => { busy = false; msg.innerHTML = '<span class="err">Geen verbinding. Probeer opnieuw.</span>'; $('#dSend').disabled = false; });
    };
    return;
  }
  if (d.fase === 'tekenen') {
    box.innerHTML = h + `<div class="card duel-wait"><span class="spin" aria-hidden="true">✏️</span><p><b>${esc(other)}</b> tekent een molecule voor jou…</p></div>`;
    return;
  }
  const mol = d.graph ? A.molSvg({ g: d.graph }, { aria: 'Getekende molecule' }) : '';
  if (d.fase === 'benoemen' && !ikTeken) {
    h += `<div class="q"><div><div class="molbox">${mol}</div></div><div><p style="margin-top:0"><b>${esc(other)}</b> tekende deze molecule. Hoe heet ze?</p><form id="dAns" novalidate><label for="dName" class="sr">Naam</label><input id="dName" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" style="width:100%;font-size:20px" placeholder="Typ de naam"><div class="row" style="margin-top:10px"><button type="submit" class="p" id="dGo">Controleer</button></div></form><div id="dMsg" role="alert"></div><p class="mute" style="font-size:13.5px">Je hebt één poging.</p></div></div>`;
    box.innerHTML = h;
    $('#dName').focus();
    $('#dAns').addEventListener('submit', async e => {
      e.preventDefault();
      const v = $('#dName').value; if (!v.trim()) return $('#dName').focus();
      $('#dGo').disabled = true; busy = true;
      const r = await resolve(d.graph);
      const c = r.ok ? Chem.checkName(v, r.rec, Object.assign({ strengheid: A.S.settings.strengheid }, r.opts)) : { status: 'fout' };
      const ok = c.status === 'juist';
      rpc('chem_duel_answer', { p_code: d.code, p_antwoord: v.trim(), p_juist: ok }).then(x => { busy = false; if (x && x.ok) { cur = x; cur._msg = c.msg; render(); if (ok) A.burst($('#duel'), 30); } else { $('#dMsg').innerHTML = '<span class="err">' + esc((x && x.tekst) || 'Versturen lukte niet.') + '</span>'; $('#dGo').disabled = false; } })
        .catch(() => { busy = false; $('#dMsg').innerHTML = '<span class="err">Geen verbinding. Probeer opnieuw.</span>'; $('#dGo').disabled = false; });
    });
    return;
  }
  if (d.fase === 'benoemen') {
    box.innerHTML = h + `<div class="q"><div><div class="molbox">${mol}</div></div><div class="card duel-wait"><span class="spin" aria-hidden="true">🤔</span><p><b>${esc(other)}</b> zoekt de naam van jouw molecule…</p></div></div>`;
    return;
  }
  if (d.fase === 'uitslag' || d.fase === 'klaar') {
    const benoemer = d.tekenaar === 1 ? d.naam2 : d.naam1;
    box.innerHTML = h + `<div class="q"><div><div class="molbox">${mol}</div></div><div id="dRes"><p class="mute">Even kijken…</p></div></div>`;
    resolve(d.graph).then(r => {
      const el = $('#dRes'); if (!el) return;
      const names = r.ok ? allNames(r.rec) : [];
      el.innerHTML = `<div class="fb ${d.juist ? 'ok' : 'bad'}"><div class="t">${d.juist ? '✓ Juist!' : '✗ Niet juist'}</div>
       <p style="margin:.3em 0"><b>${esc(benoemer)}</b> antwoordde: <i>${esc(d.antwoord || '')}</i></p>
       ${cur && cur._msg && !d.juist ? '<p style="margin:.3em 0">' + esc(cur._msg) + '</p>' : ''}
       ${names.length ? '<p style="margin:.3em 0"><b>Juiste naam:</b> <span style="font-size:19px">' + esc(names[0]) + '</span>' + (names.length > 1 ? '<br><span class="mute">Ook juist: ' + names.slice(1).map(esc).join(' · ') + '</span>' : '') + '</p>' : ''}
       ${r.uitleg ? '<details><summary><b>Stapsgewijze uitleg</b></summary><ol>' + r.uitleg.map(u => '<li>' + esc(u.replace(/^Stap \d+: /, '')) + '</li>').join('') + '</ol></details>' : ''}</div>
       ${d.fase === 'klaar' ? finish(d) : `<button type="button" class="p" id="dNext" style="margin-top:12px">${d.ronde >= d.rondes ? 'Bekijk de uitslag' : 'Volgende ronde'}</button>`}`;
      const nb = $('#dNext');
      if (nb) nb.onclick = () => { nb.disabled = true; busy = true; rpc('chem_duel_next', { p_code: d.code }).then(x => { busy = false; if (x && x.ok) { cur = x; render(); } else nb.disabled = false; }).catch(() => { busy = false; nb.disabled = false; }); };
      if (d.fase === 'klaar') award(d);
    });
  }
}

function finish(d) {
  const mine = d.ik === 1 ? d.score1 : d.score2, theirs = d.ik === 1 ? d.score2 : d.score1;
  const t = mine > theirs ? '🏆 Jij wint!' : mine < theirs ? 'Je tegenstander wint. Volgende keer beter!' : 'Gelijkspel!';
  return `<div class="card" style="padding:18px;margin-top:12px;text-align:center"><b style="font-size:24px;font-family:var(--font-h)">${t}</b><p style="margin:.3em 0">${mine} – ${theirs}</p><a class="btn-p" href="#duel" style="display:inline-block;margin-top:6px;padding:10px 18px;border-radius:12px;text-decoration:none">Nieuw duel</a></div>`;
}
function award(d) {
  const st = A.game(); st.duels = st.duels || [];
  if (st.duels.includes(d.code)) return;
  st.duels.push(d.code); if (st.duels.length > 50) st.duels.shift();
  const mine = d.ik === 1 ? d.score1 : d.score2, theirs = d.ik === 1 ? d.score2 : d.score1;
  A.onGame({ kind: 'duel', won: mine > theirs, t: Date.now() }, $('#duel'));
  if (mine > theirs) A.burst(null, 40);
}

/* ---------- kaart op de Games-pagina ---------- */
A.duelCard = function () {
  if (!on()) return '';
  return `<a class="card fcard" href="#duel" style="--c:#8b5cf6"><span class="ic" aria-hidden="true">⚔️</span><b>Molecuulduel</b><span class="mute">Met twee: de ene tekent, de andere benoemt. Deel een code en speel.</span><span class="go">Spelen <span aria-hidden="true">→</span></span></a>`;
};
})(window);

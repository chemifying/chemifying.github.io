/* Chemifying – accounts (gebruikersnaam + pincode van 6 cijfers) en klassement.
   Werkt alleen als config.js een Supabase-adres en publieke sleutel bevat; anders verschijnt er niets
   (geen nepknoppen) en speel je zoals altijd met voortgang op dit toestel.
   De server (supabase/setup.sql) controleert pincodes en dwingt de wachttijd na 3 foute pogingen af. */
(function (G) {
'use strict';
const A = G.App;
const cfg = G.CHEM_CLOUD || {};
const ON = !!(cfg.url && cfg.key);
A.cloud = { on: ON };
if (!ON) return;
document.documentElement.classList.add('cloud');

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = A.esc;
const ACC = 'chemifying.account';
let acc = null;
try { acc = JSON.parse(G.localStorage.getItem(ACC) || 'null'); } catch (e) { acc = null; }
const storeAcc = () => { try { if (acc) G.localStorage.setItem(ACC, JSON.stringify(acc)); else G.localStorage.removeItem(ACC); } catch (e) {} };

function rpc(fn, body, keepalive) {
  return fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
    method: 'POST', keepalive: !!keepalive,
    headers: Object.assign({ 'Content-Type': 'application/json', apikey: cfg.key }, /^eyJ/.test(cfg.key) ? { Authorization: 'Bearer ' + cfg.key } : {}), // nieuwe sb_publishable_-sleutels alleen in apikey
    body: JSON.stringify(body || {})
  }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
}
A.cloud.rpc = rpc;
A.cloud.user = () => acc && acc.naam;
A.cloud.token = () => acc && acc.token;
A.cloud.login = () => openDialog();

/* ---------- synchroniseren ---------- */
function payload() {
  const st = A.game(), lg = G.Game.league(st, Date.now()), on = A.leagueOn();
  const data = JSON.parse(JSON.stringify(A.S)); delete data.toets; // een lopende toets blijft lokaal
  return { p_token: acc.token, p_data: data, p_xp: st.xp, p_week: lg.week, p_week_xp: on ? lg.xp : 0, p_tier: lg.tier };
}
let pushTimer = null, pushing = false, dirty = false;
function push(now, keepalive) {
  if (!acc) return;
  clearTimeout(pushTimer);
  const go = () => {
    if (pushing) { dirty = true; return; }
    pushing = true; dirty = false; setSync('bezig');
    rpc('chem_save', payload(), keepalive).then(r => {
      pushing = false;
      if (r && r.ok) { acc.synced = Date.now(); storeAcc(); setSync('ok'); if (dirty) push(); }
      else if (r && r.fout === 'sessie') expired();
      else setSync('fout');
    }).catch(() => { pushing = false; setSync('fout'); });
  };
  if (now) go(); else pushTimer = setTimeout(go, 4000);
}
const origSave = A.save;
A.save = function () { origSave.apply(this, arguments); if (acc) push(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && acc && pushTimer) push(true, true); });

let syncState = '';
function setSync(s) { syncState = s; const el = $('#accSync'); if (el) el.textContent = syncText(); }
const syncText = () => syncState === 'bezig' ? 'Bezig met bewaren…' : syncState === 'fout' ? 'Niet bewaard (geen verbinding?). Ik probeer het opnieuw bij je volgende antwoord.' : acc && acc.synced ? 'Alles bewaard in je account.' : '';

function expired() {
  acc = null; storeAcc(); updateBtn(); guestNotice(true);
  A.toast('Je sessie is verlopen. Log opnieuw in om je voortgang in je account te bewaren.', null, 5000);
}

/* ---------- kopbalk ---------- */
function updateBtn() {
  let b = $('#accBtn');
  if (!b) {
    const hr = $('.hdr-r'); if (!hr) return;
    hr.insertAdjacentHTML('afterbegin', '<button type="button" class="accbtn" id="accBtn"></button>');
    b = $('#accBtn'); b.addEventListener('click', openDialog);
  }
  if (acc) { b.innerHTML = '<span class="av" aria-hidden="true">' + esc(acc.naam[0].toUpperCase()) + '</span><span class="nm">' + esc(acc.naam) + '</span>'; b.setAttribute('aria-label', 'Ingelogd als ' + acc.naam + '. Account openen'); b.title = 'Ingelogd als ' + acc.naam; b.classList.add('in'); }
  else { b.innerHTML = '<span class="av" aria-hidden="true">👤</span><span class="nm">Inloggen</span>'; b.setAttribute('aria-label', 'Inloggen of account maken'); b.title = 'Inloggen of account maken'; b.classList.remove('in'); }
}

/* ---------- melding voor gasten ---------- */
function guestNotice(force) {
  const box = $('#banner'); if (!box) return;
  const old = $('#guestNote'); if (old) old.remove();
  if (acc) return;
  let hidden = false; try { hidden = G.sessionStorage.getItem('chemifying.gastmelding') === 'weg'; } catch (e) {}
  if (hidden && !force) return;
  box.insertAdjacentHTML('beforeend', '<div class="banner guest" id="guestNote" role="status"><span>👤 Je speelt als <b>gast</b>: je voortgang blijft alleen op dit toestel en telt niet mee in het klassement.</span><span class="row" style="gap:6px"><button type="button" class="p" id="guestLogin">Inloggen of account maken</button><button type="button" id="guestX" aria-label="Melding sluiten">✕</button></span></div>');
  $('#guestLogin').onclick = openDialog;
  $('#guestX').onclick = () => { try { G.sessionStorage.setItem('chemifying.gastmelding', 'weg'); } catch (e) {} $('#guestNote').remove(); };
}

/* ---------- inlog-/accountvenster ---------- */
let lockTimer = null;
function openDialog() {
  if (acc) return accountDialog();
  let tab = 'in';
  A.dialog({
    titel: 'Account', knoppen: [{ label: 'Sluiten' }],
    html: '<div class="seg acc-tabs" role="tablist" aria-label="Inloggen of account maken"><button type="button" role="tab" data-t="in" aria-selected="true">Inloggen</button><button type="button" role="tab" data-t="nieuw" aria-selected="false">Account maken</button></div><form id="accForm" novalidate style="margin-top:12px"></form><p class="mute" style="font-size:13.5px;margin:.8em 0 0">Geen e-mail nodig. Kies een bijnaam (geen echte naam) en een pincode van 6 cijfers. Pincode vergeten? Vraag het aan de beheerder van Chemifying.</p>',
    onOpen: body => {
      const form = $('#accForm', body);
      const draw = () => {
        form.innerHTML = `<label for="accUser"><b>Gebruikersnaam</b></label><input id="accUser" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="20" style="width:100%;margin:4px 0 10px" placeholder="bv. benzeenbaas_7">
         <label for="accPin"><b>Pincode</b> <span class="mute">(6 cijfers)</span></label><input id="accPin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="${tab === 'in' ? 'current-password' : 'new-password'}" style="width:100%;margin:4px 0 10px;letter-spacing:.4em;font-size:20px">
         ${tab === 'nieuw' ? '<label for="accPin2"><b>Pincode herhalen</b></label><input id="accPin2" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="new-password" style="width:100%;margin:4px 0 10px;letter-spacing:.4em;font-size:20px">' : ''}
         <div id="accMsg" role="alert" aria-live="assertive" style="min-height:1.4em;margin:2px 0 8px"></div>
         <button type="submit" class="p" id="accGo" style="width:100%">${tab === 'in' ? 'Inloggen' : 'Account maken'}</button>`;
        $$('#accPin, #accPin2', form).forEach(i => i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, '').slice(0, 6); }));
        $('#accUser', form).focus();
      };
      $$('[data-t]', body).forEach(b => b.onclick = () => { tab = b.dataset.t; $$('[data-t]', body).forEach(x => x.setAttribute('aria-selected', String(x === b))); clearInterval(lockTimer); draw(); });
      draw();
      form.addEventListener('submit', e => {
        e.preventDefault();
        const u = $('#accUser', form).value.trim(), p = $('#accPin', form).value, msg = $('#accMsg', form), go = $('#accGo', form);
        const bad = t => { msg.innerHTML = '<span class="err">' + esc(t) + '</span>'; };
        if (!/^[A-Za-z0-9_-]{3,20}$/.test(u)) return bad('Kies een gebruikersnaam van 3 tot 20 tekens: letters, cijfers, - of _.');
        if (!/^\d{6}$/.test(p)) return bad('De pincode moet uit precies 6 cijfers bestaan.');
        if (tab === 'nieuw' && $('#accPin2', form).value !== p) return bad('De twee pincodes zijn niet gelijk.');
        go.disabled = true; msg.textContent = 'Even geduld…';
        rpc(tab === 'in' ? 'chem_login' : 'chem_register', { p_user: u, p_pin: p }).then(r => {
          if (r && r.ok) { A.closeModal(); loggedIn(r, tab === 'nieuw'); return; }
          bad((r && r.tekst) || 'Dat lukte niet.');
          if (r && r.fout === 'wacht') {
            let s = r.wacht || 60; clearInterval(lockTimer);
            const tick = () => { if (!go.isConnected) return clearInterval(lockTimer); if (s <= 0) { clearInterval(lockTimer); go.disabled = false; go.textContent = 'Inloggen'; msg.innerHTML = '<span class="mute">Je mag opnieuw proberen.</span>'; return; } go.textContent = 'Wacht nog ' + s + ' s'; s--; };
            tick(); lockTimer = setInterval(tick, 1000);
          } else go.disabled = false;
        }).catch(() => { bad('Geen verbinding met de server. Probeer het straks opnieuw. Je kan intussen gewoon verder als gast.'); go.disabled = false; });
      });
    }
  });
}

function hasProgress(x) { return x && ((x.history && x.history.length) || (x.game && x.game.xp)); }
function loggedIn(r, nieuw) {
  acc = { token: r.token, naam: r.naam, synced: 0 }; storeAcc();
  if (hasProgress(r.data)) A.adopt(r.data); // voortgang uit het account
  else push(true);                          // nieuw/lege account: gastvoortgang meenemen
  acc.synced = Date.now(); storeAcc();
  updateBtn(); guestNotice();
  if (A.updateHeader) A.updateHeader();
  A.applyTheme();
  A.route();
  A.toast(nieuw ? 'Welkom, ' + r.naam + '! Je account is klaar en je voortgang wordt nu bewaard.' : 'Welkom terug, ' + r.naam + '!', null, 3500);
}

function accountDialog() {
  A.dialog({
    titel: 'Je account',
    html: `<p style="margin-top:0">Ingelogd als <b>${esc(acc.naam)}</b>.</p><p class="mute" id="accSync">${esc(syncText())}</p><p class="mute" style="font-size:14px">Je voortgang, rang en medailles worden in je account bewaard, zodat je op elk toestel verder kan.</p>`,
    knoppen: [{ label: 'Uitloggen', fn: () => { logout(); } }, { label: 'Sluiten', p: true }]
  });
}
function logout() {
  const tok = acc && acc.token;
  push(true);
  setTimeout(() => {
    if (tok) rpc('chem_logout', { p_token: tok }).catch(() => {});
    acc = null; storeAcc();
    A.adopt(null); // dit toestel start weer leeg (handig op een gedeelde computer)
    updateBtn(); guestNotice(true);
    if (A.updateHeader) A.updateHeader();
    A.applyTheme(); A.route();
    A.toast('Je bent uitgelogd. Je voortgang staat veilig in je account.', null, 3500);
  }, 600);
}

/* ---------- klassement (op de Games-pagina) ---------- */
A.klassementHtml = function (el) {
  if (!el) return;
  const wk = G.Game.weekKey(Date.now());
  el.innerHTML = '<div class="card" style="padding:18px"><b>Klassement deze week</b><p class="mute" style="margin:.4em 0 0">Laden…</p></div>';
  rpc('chem_klassement', { p_week: wk }).then(rows => {
    if (!el.isConnected) return;
    const me = acc && acc.naam.toLowerCase();
    const list = (rows || []).map((r, i) => `<li class="${me && String(r.naam).toLowerCase() === me ? 'me' : ''}"><span class="pos">${i + 1}</span>${A.leagueBadge(Math.max(0, Math.min(6, r.tier | 0)), 24)}<span class="nm">${esc(String(r.naam))}</span><b>${r.week_xp | 0} XP</b></li>`).join('');
    el.innerHTML = `<div class="card" style="padding:18px"><b>Klassement deze week</b>
     ${list ? '<ol class="klas">' + list + '</ol>' : '<p class="mute" style="margin:.4em 0 0">Nog niemand heeft deze week XP verdiend. Wees de eerste!</p>'}
     ${acc ? '' : '<p style="margin:.6em 0 0"><button type="button" class="p" id="klasLogin">Log in om mee te doen in het klassement</button></p>'}</div>`;
    const b = $('#klasLogin', el); if (b) b.onclick = openDialog;
  }).catch(() => { if (el.isConnected) el.innerHTML = '<div class="card" style="padding:18px"><b>Klassement deze week</b><p class="mute" style="margin:.4em 0 0">Het klassement kon niet geladen worden (geen verbinding).</p></div>'; });
};

/* ---------- opstart ---------- */
function init() {
  updateBtn();
  guestNotice();
  if (acc) {
    // nieuwere voortgang van een ander toestel ophalen
    rpc('chem_load', { p_token: acc.token }).then(r => {
      if (!r || !r.ok) { if (r && r.fout === 'sessie') expired(); return; }
      const srv = Date.parse(r.updated || 0) || 0;
      if (hasProgress(r.data) && srv > (acc.synced || 0) + 2000) { A.adopt(r.data); acc.synced = srv; storeAcc(); if (A.updateHeader) A.updateHeader(); A.applyTheme(); A.route(); }
    }).catch(() => {});
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0)); else setTimeout(init, 0);
})(window);

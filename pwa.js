/* Chemifying – installeerbare app: service worker, installatiescherm (#app) en hint op de startpagina. */
(function (G) {
'use strict';
const A = G.App, V = A.views, $ = A.$;
const mq = q => !!(G.matchMedia && G.matchMedia(q).matches);
const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const asApp = () => mq('(display-mode: standalone)') || navigator.standalone === true;
const HINT = 'chemifying.apphint';
let prompt = null, installed = false;

/* ---------- offline werking ---------- */
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  const reg = () => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { if (asApp()) alles(); }).catch(e => console.warn('Offline werking niet beschikbaar:', e.message));
  if (document.readyState === 'complete') reg(); else G.addEventListener('load', reg);
}
/* de grote namenlijst (5 MB) enkel vooraf ophalen in de geïnstalleerde app, niet bij elk websitebezoek */
function alles() {
  if (!G.caches) return;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  const go = () => caches.match(new URL('lexicon.json', location.href.split('#')[0]).href).then(r => { if (!r) return fetch('lexicon.json').then(x => x.arrayBuffer()); }).catch(() => {});
  if (navigator.serviceWorker.controller) go(); else navigator.serviceWorker.addEventListener('controllerchange', go, { once: true });
}

/* ---------- installeren ---------- */
const refresh = () => { document.documentElement.toggleAttribute('data-app', asApp()); if (location.hash === '#app') A.route(); };
G.addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; refresh(); });
G.addEventListener('appinstalled', () => { prompt = null; installed = true; hide(); if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(alles); refresh(); if (A.toast) A.toast('📱 Chemifying staat nu als app op je toestel.', null, 4000); });
async function install() {
  if (!prompt) { location.hash = '#app'; return; }
  const p = prompt; prompt = null;
  p.prompt();
  try { await p.userChoice; } catch (e) {}
  refresh();
}
const hide = () => { try { localStorage.setItem(HINT, '1'); } catch (e) {} const h = $('#appHint'); if (h) h.remove(); };
const hidden = () => { try { return !!localStorage.getItem(HINT); } catch (e) { return true; } };

const IOS = `<ol class="steps">
  <li>Open <b>chemifying.github.io</b> in <b>Safari</b>.</li>
  <li>Tik op de deelknop <span class="key"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg> Deel</span>. Zie je die niet, tik dan eerst op <span class="key">•••</span>.</li>
  <li>Scrol omlaag en kies <b>Zet op beginscherm</b>.</li>
  <li>Laat <b>Open als webapp</b> aan staan als je dat ziet, en tik op <b>Voeg toe</b>.</li></ol>
  <p class="mute">Op iPhone en iPad begint de app met een lege voortgang. Heb je al geoefend in Safari? Log in met een account, of neem je voortgang mee via Dashboard: exporteren in Safari en importeren in de app.</p>`;
const ANDROID = `<ol class="steps">
  <li>Open <b>chemifying.github.io</b> in <b>Chrome</b>.</li>
  <li>Tik rechtsboven op het menu <span class="key">⋮</span>.</li>
  <li>Kies <b>Toevoegen aan startscherm</b> of <b>App installeren</b>.</li>
  <li>Bevestig met <b>Installeren</b>.</li></ol>
  <p class="mute">Je voortgang uit Chrome staat meteen ook in de app.</p>`;

V.app = function (main) {
  const inApp = asApp(), blok = (t, h, open) => `<details class="card appd"${open ? ' open' : ''}><summary><b>${t}</b></summary>${h}</details>`;
  main.innerHTML = `
  <h1>Chemifying als app</h1>
  <p class="lead">Zet Chemifying op je beginscherm. De app opent op volledig scherm, werkt ook zonder internet en krijgt vanzelf de nieuwste versie.</p>
  ${inApp ? '<div class="hint">✓ Je gebruikt Chemifying nu als app.</div>'
    : installed ? '<div class="hint">✓ De app is geïnstalleerd. Je vindt ze bij je andere apps.</div>'
    : prompt ? '<p><button type="button" class="cta" id="appInst">📲 Installeer de app</button></p>' : ''}
  ${inApp ? '' : `<div class="appgrid"><div>${blok('iPhone en iPad', IOS, !isAndroid)}${blok('Android', ANDROID, !isIOS)}</div>
   ${isIOS || isAndroid ? '' : '<div class="card appqr"><img src="icons/qr.svg" width="200" height="200" alt="QR-code naar de installatiepagina van Chemifying"><p>Scan met de camera van je telefoon om deze pagina daar te openen.</p></div>'}</div>`}
  <h2>Wat werkt zonder internet?</h2>
  <p>Oefenen, playground, 3D-viewer, encyclopedie, periodiek systeem, reacties en spiekbriefje werken offline, zodra je de app één keer met internet hebt geopend. Voor je account, het klassement en Molecuulduel heb je wel internet nodig.</p>`;
  const b = $('#appInst'); if (b) b.addEventListener('click', install);
};

/* ---------- hint op de startpagina (alleen op telefoon of tablet, weg te klikken) ---------- */
const start = V.start;
V.start = function (main) {
  const r = start.apply(this, arguments);
  if (!asApp() && !hidden() && (isIOS || isAndroid)) {
    const h = $('.hero2', main);
    if (h) {
      h.insertAdjacentHTML('afterend', `<div class="card apphint" id="appHint"><img src="icons/icon-192.png" width="52" height="52" alt=""><div><b>Zet Chemifying op je telefoon</b><span class="mute">Gratis app, werkt ook zonder internet.</span></div><button type="button" class="p" id="hintGo">Installeren</button><button type="button" id="hintX" aria-label="Melding sluiten">✕</button></div>`);
      $('#hintGo').addEventListener('click', install);
      $('#hintX').addEventListener('click', hide);
    }
  }
  return r;
};
document.documentElement.toggleAttribute('data-app', asApp());
})(window);

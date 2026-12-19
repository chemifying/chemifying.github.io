/* Chemifying – schil: uitklapmenu's, licht/donker-knop, overgangen tussen schermen.
   Wordt als laatste geladen; gebruikt A (app.js) en de router uit views.js. */
(function (G) {
'use strict';
const A = G.App;
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

/* ---------- uitklapmenu's ---------- */
function closeAll(except) {
  $$('.dd').forEach(dd => {
    if (dd === except) return;
    const b = $('.ddb', dd), m = $('.ddm', dd);
    if (m) m.classList.remove('open');
    if (b) b.setAttribute('aria-expanded', 'false');
  });
}
function setupMenus() {
  $$('.dd').forEach(dd => {
    const b = $('.ddb', dd), m = $('.ddm', dd);
    if (!b || !m) return;
    b.addEventListener('click', e => {
      e.stopPropagation();
      const open = !m.classList.contains('open');
      closeAll(dd);
      m.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
      if (open && e.detail === 0) { const f = $('a', m); if (f) f.focus(); }
    });
    m.addEventListener('keydown', e => {
      const links = $$('a', m), i = links.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); links[(i + 1) % links.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); links[(i - 1 + links.length) % links.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeAll(); b.focus(); }
    });
    m.addEventListener('click', e => { if (e.target.closest('a')) closeAll(); });
  });
  document.addEventListener('click', e => { if (!e.target.closest('.dd')) closeAll(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.ddm.open')) closeAll(); }, true);
  $$('.dd').forEach(dd => dd.addEventListener('focusout', e => { if (!dd.contains(e.relatedTarget) && e.relatedTarget) closeAll(); }));
}
function markCurrent() {
  $$('.dd').forEach(dd => {
    const cur = !!$('a[aria-current="page"]', dd);
    const b = $('.ddb', dd);
    if (b) b.classList.toggle('cur', cur);
  });
}

/* ---------- licht / donker ---------- */
const prefersDark = () => !!(G.matchMedia && G.matchMedia('(prefers-color-scheme: dark)').matches);
function effectiveDark() {
  const t = A.S && A.S.settings && A.S.settings.thema;
  return t === 'donker' || (t !== 'licht' && prefersDark());
}
function updateThemeBtn() {
  const b = $('#themeBtn');
  if (!b) return;
  const dark = effectiveDark();
  b.textContent = dark ? '☀️' : '🌙';
  b.setAttribute('aria-label', dark ? 'Lichte modus aanzetten' : 'Donkere modus aanzetten');
  b.title = dark ? 'Lichte modus' : 'Donkere modus';
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0f1220' : '#4f46e5');
}
function setupTheme() {
  const orig = A.applyTheme;
  A.applyTheme = function () { orig.apply(this, arguments); updateThemeBtn(); };
  const b = $('#themeBtn');
  if (b) b.addEventListener('click', () => {
    A.S.settings.thema = effectiveDark() ? 'licht' : 'donker';
    A.save();
    A.applyTheme();
    if (location.hash.startsWith('#instellingen')) A.route();
  });
  if (G.matchMedia) {
    const mq = G.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', updateThemeBtn);
  }
  updateThemeBtn();
}

/* ---------- overgangen ---------- */
const reduced = () => !!(G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches);
let last = null;
A.afterRoute = function (scr) {
  closeAll();
  markCurrent();
  if (A.leagueCheck) try { A.leagueCheck(); } catch (e) { console.error(e); }
  if (A.updateLevel) A.updateLevel();
  const main = $('#main');
  if (scr !== last && scr !== 'vraag' && !reduced() && main) {
    main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter');
  }
  last = scr;
};
/* ---------- dagdoel-kolf: vult zich met de XP van vandaag ---------- */
const DAGDOEL = 50;
A.DAGDOEL = DAGDOEL;
function updateGoal() {
  const el = $('#goal'), liq = $('#goalLiq');
  if (!el || !liq || !A.S || !G.Game) return;
  const st = A.game ? A.game() : null; if (!st) return;
  const k = G.Game.dayKey(Date.now()), xp = (st.xpDay && st.xpDay[k]) || 0;
  const f = Math.min(1, xp / DAGDOEL);
  liq.setAttribute('y', String(41 - f * 37));
  el.classList.toggle('on', xp > 0);
  el.classList.toggle('full', f >= 1);
  const t = f >= 1 ? `Dagdoel gehaald: ${xp} XP vandaag` : `Dagdoel: ${xp} / ${DAGDOEL} XP vandaag`;
  el.title = t; el.setAttribute('aria-label', t + '. Naar je dashboard');
  if (f >= 1 && st.goalDay !== k) {
    st.goalDay = k; A.save();
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    if (A.toast) A.toast('🧪 Dagdoel gehaald: ' + DAGDOEL + ' XP vandaag. Je kolf is vol!', null, 3500);
    if (A.burst) A.burst(el, 20);
  }
}
const origLevel = A.updateLevel;
if (origLevel) A.updateLevel = function () { origLevel.apply(this, arguments); try { updateGoal(); } catch (e) {} };

const origHeader = A.updateHeader;
if (origHeader) A.updateHeader = function () {
  origHeader.apply(this, arguments);
  if (A.updateLevel) try { A.updateLevel(); } catch (e) {}
  const sc = $('.score'), n = +(($('#sStreak') || {}).textContent || 0);
  if (sc) sc.classList.toggle('hot', n >= 5);
};

function init() {
  setupMenus();
  setupTheme();
  const main = $('#main');
  if (main) main.addEventListener('animationend', e => { if (e.target === main) main.classList.remove('enter'); });
  try { if (A.updateLevel) A.updateLevel(); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);

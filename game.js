/* game.js – leren als spel: XP, levels, medailles, reeksen (juist na elkaar en dagen na elkaar),
   persoonlijke records, voortgang per hoofdstuk, dagelijkse uitdaging en beheersing per onderwerp.
   Het rekenwerk (Game.*) is zuiver en werkt ook in Node (tests/run.js). De koppeling met de
   pagina (XP-animatie, medaillemelding, kopbalk) staat onderaan en draait enkel in de browser. */
(function (G) {
'use strict';
const Game = {};

/* ---------- punten (zelfde regels als de oefensessie) ---------- */
Game.points = function (status, hints, streak, hintKost) {
  let p = 0;
  if (status === 'juist') p = hintKost ? Math.max(2, 10 - 2 * hints) : 10;
  else if (status === 'half') p = 5;
  if (status === 'juist' && streak >= 5) p += 2;
  return p;
};

/* ---------- levels ---------- */
// totale XP nodig om level L te bereiken: 60·(L−1)^1.5  (L2 = 60, L5 = 480, L10 = 1620, L20 = 4970)
const need = L => Math.round(60 * Math.pow(L - 1, 1.5));
const TITELS = [[1, 'Atoom'], [3, 'Molecuul'], [5, 'Labostagiair'], [8, 'Laborant'], [12, 'Analist'], [16, 'Synthesechemicus'], [20, 'Chemie Master'], [30, 'Nobelprijswaardig']];
Game.levelOf = function (xp) {
  xp = Math.max(0, xp || 0);
  let L = 1; while (need(L + 1) <= xp) L++;
  const cur = need(L), next = need(L + 1);
  let titel = TITELS[0][1]; for (const [l, t] of TITELS) if (L >= l) titel = t;
  return { level: L, xp, cur, next, frac: (xp - cur) / (next - cur), titel, nodig: next - xp };
};

/* ---------- dagen ---------- */
Game.dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dayNum = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
/* aantal dagen na elkaar met activiteit, tot vandaag (of tot gisteren als je vandaag nog niets deed) */
Game.dayStreak = function (times, now) {
  const set = new Set(times.map(t => dayNum(typeof t === 'string' ? t : Game.dayKey(t))));
  let d = dayNum(Game.dayKey(now));
  if (!set.has(d)) d--;
  let n = 0; while (set.has(d)) { n++; d--; }
  return n;
};
Game.dailySeed = function (t) { const k = Game.dayKey(t); let h = 2166136261; for (const c of k) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

/* ---------- hoofdstukken ---------- */
Game.HG2LES = { alkaan: 'L1', vertakt: 'L1', cyclo: 'L1', halogeen: 'L1', alkeen: 'L2', dieen: 'L2', alkyn: 'L2', eenyn: 'L2', alcohol: 'L3', polyol: 'L3', fenol: 'L3', zout: 'L3', ether: 'L4', thiol: 'L4', sulfide: 'L4', aldehyde: 'L5', keton: 'L5', carbonzuur: 'L6', dicarbonzuur: 'L6', ester: 'L7', zuurhalogenide: 'L7', anhydride: 'L7', amide: 'L7', amine1: 'L8', amine23: 'L8', nitril: 'L8', nitro: 'L8', benzeen1: 'L9', benzeen2: 'L9', benzeen3: 'L9', heteroarom: 'L9' };
Game.LESSEN = { L1: 'Alkanen en halogeenalkanen', L2: 'Alkenen en alkynen', L3: 'Alcoholen en fenolen', L4: 'Ethers en zwavelverbindingen', L5: 'Aldehyden en ketonen', L6: 'Carbonzuren', L7: 'Zuurderivaten', L8: 'Stikstofverbindingen', L9: 'Aromaten' };

/* ---------- beheersing: recente antwoorden wegen zwaarder ---------- */
Game.mastery = function (statuses) {
  const l = statuses.slice(-20);
  if (!l.length) return { pct: 0, n: 0, label: 'nieuw' };
  let w = 0, s = 0;
  l.forEach((st, i) => { const wt = Math.pow(1.18, i); w += wt; s += wt * (st === 'juist' ? 1 : st === 'half' ? 0.5 : 0); });
  const pct = Math.round(100 * s / w);
  const label = l.length < 5 ? 'bezig' : pct >= 85 ? 'beheerst' : pct >= 60 ? 'bijna' : 'oefenen';
  return { pct, n: l.length, label };
};

/* ---------- medailles ---------- */
Game.MEDALS = [
  ['eerste', '🎯', 'Eerste stap', 'Je eerste juiste antwoord'],
  ['molecuul', '⚛️', 'Eerste Molecuul', 'Bouw een molecule in de playground en laat ze benoemen'],
  ['tien', '🔟', '10 keer correct', '10 juiste antwoorden'],
  ['honderd', '💯', '100 keer correct', '100 juiste antwoorden'],
  ['reeks10', '🔥', 'Op dreef', '10 juist na elkaar'],
  ['reeks25', '☄️', 'Onstuitbaar', '25 juist na elkaar'],
  ['kampioen', '🏆', 'Naamgevingskampioen', '50 keer juist bij structuur → naam'],
  ['tekenaar', '✏️', 'Structuurtekenaar', '25 keer juist bij naam → structuur'],
  ['perfect', '🥇', 'Perfecte Toets', '20/20 op een toets'],
  ['dag3', '📆', 'Drie op een rij', '3 dagen na elkaar geoefend'],
  ['dag7', '🗓️', 'Weekritme', '7 dagen na elkaar geoefend'],
  ['uitdaging7', '🌟', 'Uitdagingsjager', '7 dagelijkse uitdagingen juist'],
  ['reactor', '⚗️', 'Reactor', '25 reactievragen juist'],
  ['ontdekker', '🧊', 'Ontdekker', '10 moleculen bekeken in 3D'],
  ['allround', '🧭', 'Allrounder', 'In elk hoofdstuk (L1–L9) minstens 5 juist'],
  ['master', '🧪', 'Chemie Master', 'Alle hoofdstukken L1–L9 beheerst (≥ 85 %)']
];

Game.fresh = function () {
  return { v: 1, xp: 0, streak: 0, juist: 0, days: [], xpDay: {}, rec: { reeks: 0, dagXp: 0, toets: 0 }, chap: {}, cls: {}, modes: {}, medals: {}, daily: { last: null, streak: 0, best: 0, n: 0, ok: 0, hist: {} }, mol: 0, rx: 0, v3d: [] };
};

function addXp(st, xp, t) {
  if (!xp) return;
  st.xp += xp;
  const k = Game.dayKey(t);
  st.xpDay[k] = (st.xpDay[k] || 0) + xp;
  st.rec.dagXp = Math.max(st.rec.dagXp, st.xpDay[k]);
  const keys = Object.keys(st.xpDay); if (keys.length > 120) keys.sort().slice(0, keys.length - 120).forEach(x => delete st.xpDay[x]);
}
function markDay(st, t) { const k = Game.dayKey(t); if (!st.days.includes(k)) { st.days.push(k); if (st.days.length > 400) st.days.shift(); } }
function give(st, id, out, t) { if (!st.medals[id]) { st.medals[id] = t || Date.now(); out.push(id); } }

/* verwerk één gebeurtenis; geeft {xp, medals:[ids], levelUp} terug */
Game.award = function (st, ev) {
  const t = ev.t || Date.now();
  const before = Game.levelOf(st.xp).level;
  const out = []; let xp = 0;
  if (ev.kind === 'vraag') {
    markDay(st, t);
    xp = ev.pts || 0;
    const les = ev.les || Game.HG2LES[ev.hg];
    if (ev.status === 'juist') { st.streak++; st.juist++; } else if (ev.status === 'fout') st.streak = 0;
    st.rec.reeks = Math.max(st.rec.reeks, st.streak);
    if (les) { const c = st.chap[les] = st.chap[les] || { n: 0, ok: 0 }; c.n++; if (ev.status === 'juist') c.ok++; }
    if (ev.hg) { const l = st.cls[ev.hg] = st.cls[ev.hg] || []; l.push(ev.status); if (l.length > 20) l.shift(); }
    if (ev.mode) { const m = st.modes[ev.mode] = st.modes[ev.mode] || { n: 0, ok: 0 }; m.n++; if (ev.status === 'juist') m.ok++; }
    if (st.juist >= 1) give(st, 'eerste', out, t);
    if (st.juist >= 10) give(st, 'tien', out, t);
    if (st.juist >= 100) give(st, 'honderd', out, t);
    if (st.streak >= 10) give(st, 'reeks10', out, t);
    if (st.streak >= 25) give(st, 'reeks25', out, t);
    if ((st.modes.sn || {}).ok >= 50) give(st, 'kampioen', out, t);
    if ((st.modes.ns || {}).ok >= 25) give(st, 'tekenaar', out, t);
    const L = Object.keys(Game.LESSEN);
    if (L.every(k => st.chap[k] && st.chap[k].ok >= 5)) give(st, 'allround', out, t);
    const byLes = {}; Object.entries(st.cls).forEach(([hg, l]) => { const k = Game.HG2LES[hg]; if (k) (byLes[k] = byLes[k] || []).push(...l); });
    if (L.every(k => byLes[k] && byLes[k].length >= 8 && Game.mastery(byLes[k]).pct >= 85)) give(st, 'master', out, t);
  } else if (ev.kind === 'toets') {
    markDay(st, t);
    st.rec.toets = Math.max(st.rec.toets, ev.score);
    xp = Math.round(ev.score * 3);
    if (ev.score >= 20) give(st, 'perfect', out, t);
  } else if (ev.kind === 'dag') {
    const k = Game.dayKey(t);
    if (st.daily.hist[k] !== undefined) return { xp: 0, medals: [], levelUp: false, dubbel: true };
    markDay(st, t);
    st.daily.hist[k] = !!ev.ok; st.daily.n++;
    const prev = st.daily.last; st.daily.last = k;
    const keep = prev && dayNum(k) - dayNum(prev) === 1;
    st.daily.streak = keep ? st.daily.streak + 1 : 1;
    st.daily.best = Math.max(st.daily.best, st.daily.streak);
    if (ev.ok) st.daily.ok++;
    xp = (ev.ok ? 25 : 5) + Math.min(25, 5 * (st.daily.streak - 1));
    if (st.daily.ok >= 7) give(st, 'uitdaging7', out, t);
  } else if (ev.kind === 'molecuul') {
    st.mol++; xp = st.mol <= 20 ? 5 : 1;
    give(st, 'molecuul', out, t);
  } else if (ev.kind === 'reactie') {
    markDay(st, t);
    if (ev.ok) { st.rx++; xp = 8; } else xp = 1;
    if (st.rx >= 25) give(st, 'reactor', out, t);
  } else if (ev.kind === 'view3d') {
    if (ev.id && st.v3d.length < 300 && !st.v3d.includes(ev.id)) { st.v3d.push(ev.id); xp = 2; }
    if (st.v3d.length >= 10) give(st, 'ontdekker', out, t);
  }
  addXp(st, xp, t);
  const streakDays = Game.dayStreak(st.days, t);
  if (streakDays >= 3) give(st, 'dag3', out, t);
  if (streakDays >= 7) give(st, 'dag7', out, t);
  return { xp, medals: out, levelUp: Game.levelOf(st.xp).level > before };
};

/* bestaande geschiedenis (van vóór de gamification) eenmalig omzetten, zonder meldingen */
Game.replay = function (history, toetsen) {
  const st = Game.fresh();
  (history || []).forEach(h => { if (!h.toets) Game.award(st, { kind: 'vraag', status: h.status, pts: h.pts || 0, hg: h.hg, mode: h.mode, t: h.t }); else Game.award(st, { kind: 'vraag', status: h.status, pts: 0, hg: h.hg, mode: h.mode, t: h.t }); });
  (toetsen || []).forEach(x => Game.award(st, { kind: 'toets', score: x.score, t: x.t }));
  st.streak = 0;
  return st;
};

G.Game = Game;
if (typeof module !== 'undefined') module.exports = Game;
if (typeof document === 'undefined' || !G.App) return;

/* ================= koppeling met de pagina ================= */
const A = G.App, $ = A.$;
A.game = function () {
  if (!A.S.game || A.S.game.v !== 1) { A.S.game = Game.replay(A.S.history, A.S.toetsen); A.save(); }
  return A.S.game;
};
const reduced = () => G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;

A.updateLevel = function () {
  const st = A.game(), L = Game.levelOf(st.xp);
  const n = $('#lvN'), x = $('#lvXp'), b = $('#lvBar'), c = $('#lvlChip');
  if (!n) return;
  n.textContent = L.level; x.textContent = st.xp.toLocaleString('nl-BE') + ' XP'; b.style.width = Math.round(L.frac * 100) + '%';
  c.setAttribute('aria-label', 'Level ' + L.level + ' (' + L.titel + '), ' + st.xp + ' XP, nog ' + L.nodig + ' XP tot level ' + (L.level + 1) + '. Naar je dashboard');
  c.title = L.titel + ' · nog ' + L.nodig + ' XP tot level ' + (L.level + 1);
};

/* kleine feestanimatie op een plaats (standaard: midden van het scherm) */
A.burst = function (el, n) {
  if (reduced()) return;
  const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  const box = document.createElement('div'); box.className = 'burst'; box.setAttribute('aria-hidden', 'true');
  const cols = ['#6366f1', '#8b5cf6', '#06b6d4', '#22c55e', '#f59e0b', '#ec4899'];
  for (let i = 0; i < (n || 22); i++) {
    const s = document.createElement('i'); const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 110;
    s.style.left = (r.left + r.width * (0.2 + Math.random() * 0.6)) + 'px'; s.style.top = (r.top + Math.min(r.height, 40) / 2) + 'px';
    s.style.background = cols[i % cols.length]; s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d - 30 + 'px');
    s.style.animationDelay = Math.random() * 80 + 'ms'; box.appendChild(s);
  }
  document.body.appendChild(box); setTimeout(() => box.remove(), 1100);
};
function floatXp(xp, el) {
  if (!xp || reduced()) return;
  const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 3 };
  const f = document.createElement('div'); f.className = 'xpfloat'; f.setAttribute('aria-hidden', 'true'); f.textContent = '+' + xp + ' XP';
  f.style.left = Math.max(10, Math.min(innerWidth - 120, r.left + 10)) + 'px'; f.style.top = Math.max(70, r.top - 10) + 'px';
  document.body.appendChild(f); setTimeout(() => f.remove(), 1200);
}
let medalQ = [], medalBusy = false;
function showMedal(html) {
  medalQ.push(html); if (medalBusy) return;
  const next = () => {
    const h = medalQ.shift(); if (!h) { medalBusy = false; return; }
    medalBusy = true;
    const d = document.createElement('div'); d.className = 'medal-toast'; d.setAttribute('role', 'status'); d.innerHTML = h;
    document.body.appendChild(d); setTimeout(() => { d.remove(); next(); }, 3200);
  };
  next();
}
A.medalInfo = id => Game.MEDALS.find(m => m[0] === id);
/* centrale ingang: elke module meldt hier een gebeurtenis */
A.onGame = function (ev, anchor) {
  const st = A.game();
  const r = Game.award(st, ev);
  A.save();
  if (r.xp) floatXp(r.xp, anchor);
  r.medals.forEach(id => { const m = A.medalInfo(id); if (m) showMedal('<span class="m" aria-hidden="true">' + m[1] + '</span><span><b>Medaille: ' + A.esc(m[2]) + '</b><br><span class="mute">' + A.esc(m[3]) + '</span></span>'); });
  if (r.levelUp) { const L = Game.levelOf(st.xp); showMedal('<span class="m" aria-hidden="true">⬆️</span><span><b>Level ' + L.level + '!</b><br><span class="mute">Je bent nu ' + A.esc(L.titel) + '.</span></span>'); A.burst(null, 34); }
  A.updateLevel();
  return r;
};

/* oefensessie: elke beantwoorde vraag */
const rec0 = A.record;
A.record = function (q, res) {
  const h = rec0.call(A, q, res);
  try {
    if (!q.toets) {
      A.onGame({ kind: 'vraag', status: res.status, pts: res.pts || 0, hg: q.mol.hoofdgroep, mode: q.mode, t: h.t }, document.querySelector('#chk') || document.querySelector('.choice'));
      if (res.status === 'juist') setTimeout(() => A.burst(document.querySelector('#fbArea .fb')), 30);
    } else Game.award(A.game(), { kind: 'vraag', status: res.status, pts: 0, hg: q.mol.hoofdgroep, mode: q.mode, t: h.t });
  } catch (e) { console.error(e); }
  return h;
};
/* toets klaar */
const te0 = A.toetsEnd;
if (te0) A.toetsEnd = function () { const n = A.S.toetsen.length; te0.apply(A, arguments); const t = A.S.toetsen[n]; if (t) { A.onGame({ kind: 'toets', score: t.score, t: t.t }); if (t.score >= 16) setTimeout(() => A.burst(null, 40), 300); } };
/* reacties en eigenschappen */
A.onAnswer = function (o) { A.onGame({ kind: 'reactie', ok: !!o.ok }, document.querySelector('.choice') || document.querySelector('#rxQ')); if (o.ok) A.burst(document.querySelector('#rxFb .fb, #fysFb .fb')); };
})(typeof window !== 'undefined' ? window : globalThis);

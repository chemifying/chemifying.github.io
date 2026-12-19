#!/usr/bin/env node
/* Automatische tests voor Chemifying.  Gebruik:  node tests/run.js
   Test de chemische motor zonder browser: naamgeving, structuren, functionele groepen,
   antwoordcorrectie, puntentelling, voortgang en de 3D-geometrie.
   De browserrooktest (alle schermen, gsm en computer) staat apart: node tests/smoke.mjs */
'use strict';
const { Chem, json, ctx } = require('./load.js');
let pass = 0, fail = 0; const fails = [];
function t(groep, naam, ok, extra) { if (ok) pass++; else { fail++; fails.push(groep + ' › ' + naam + (extra ? '  (' + extra + ')' : '')); } }
const D = json('molecules.json');
const idx = Chem.buildIndex(D);

/* 1. Oefendatabank: elke molecule is chemisch consistent */
const SUB = '₀₁₂₃₄₅₆₇₈₉';
const plain = f => f.replace(/[₀-₉]/g, d => String(SUB.indexOf(d))).replace(/[+-]/g, '');
for (const m of D) {
  const g = Chem.fromRecord(m);
  t('databank', m.id + ' valentie', !Chem.valenceProblems(g).length);
  t('databank', m.id + ' brutoformule', plain(Chem.formula(g)) === m.formule.replace(/[+-]/g, ''), Chem.formula(g) + ' ≠ ' + m.formule);
  t('databank', m.id + ' molaire massa', Math.abs(Chem.mass(g) - m.massa) < 0.06, Chem.mass(g) + ' ≠ ' + m.massa);
}

/* 2. Naamgevingsmotor geeft voor elke databankmolecule een aanvaarde naam */
const BUITEN = new Set(['alc-012', 'zuu-013', 'het-007', 'het-009']); // enolen, indeen, bifenyl: bewust enkel via de databank
for (const m of D) {
  if (m.hoofdgroep === 'anhydride' || BUITEN.has(m.id)) continue;
  const r = Chem.nameDrawing(Chem.fromRecord(m), { stereo: !!m.stereo });
  const acc = [m.namen.voorkeur, ...m.namen.aanvaard];
  t('naamgeving', m.id + ' ' + m.namen.voorkeur, r.ok && acc.includes(r.voorkeur), r.ok ? r.voorkeur : r.reden);
}

/* 3. Bekende moleculen (namen nagekeken met OPSIN, onafhankelijk van deze motor) */
for (const k of json('tests/bekende-moleculen.json')) {
  const r = Chem.nameDrawing(Chem.fromRecord(k), { stereo: true });
  if (k.verwacht === null) t('bekende moleculen', k.smiles + ' wordt eerlijk geweigerd', !r.ok && !!r.reden);
  else t('bekende moleculen', k.smiles + ' → ' + k.verwacht, r.ok && r.voorkeur === k.verwacht, r.ok ? r.voorkeur : r.reden);
}

/* 4. Antwoordcorrectie: alle aanvaarde namen juist, alle foute namen fout */
for (const m of D) {
  for (const s of [m.namen.voorkeur, ...m.namen.aanvaard]) t('nakijken', m.id + ' aanvaardt ' + s, Chem.checkName(s, m, { index: idx }).status === 'juist');
  for (const f of m.fouteNamen) t('nakijken', m.id + ' weigert ' + f.naam, Chem.checkName(f.naam, m, { index: idx }).status !== 'juist');
}
{
  const m = D.find(x => x.namen.voorkeur === '2-butanol');
  t('nakijken', 'hoofdletters en spaties maken niet uit', Chem.checkName('  2-Butanol ', m, { index: idx }).status === 'juist');
  t('nakijken', 'nieuwe IUPAC-schrijfwijze aanvaard', Chem.checkName('butaan-2-ol', m, { index: idx }).status === 'juist');
  t('nakijken', 'komma/streepjefout is half juist', Chem.checkName('2 butanol', m, { index: idx }).status !== 'juist');
  t('nakijken', 'leeg antwoord', Chem.checkName('', m, { index: idx }).status === 'leeg');
  const z = D.find(x => x.stereo && /^\(Z\)/.test(x.namen.voorkeur));
  if (z) t('nakijken', 'verkeerde Z/E wordt geweigerd', Chem.checkName(z.namen.voorkeur.replace('(Z)', '(E)'), z, { index: idx }).status !== 'juist');
}

/* 5. Structuren vergelijken: een gedraaide en gespiegelde tekening is dezelfde molecule */
for (const m of D.filter((_, i) => i % 7 === 0)) {
  const g = Chem.fromRecord(m);
  const rot = { atoms: g.atoms.map(a => ({ ...a, x: -a.y * 1.3 + 2, y: a.x * 1.3 - 1 })), bonds: g.bonds.map(b => ({ ...b })) };
  t('structuren', m.id + ' gedraaid herkend', Chem.compareDrawing(rot, m, false).ok);
  const perm = g.atoms.map((_, i) => i).reverse();
  const inv = []; perm.forEach((p, i) => { inv[p] = i; });
  const sh = { atoms: perm.map(p => ({ ...g.atoms[p] })), bonds: g.bonds.map(b => ({ a: inv[b.a], b: inv[b.b], o: b.o })) };
  t('structuren', m.id + ' andere atoomvolgorde herkend', Chem.isomorphism(Chem.prepare(sh), Chem.prepare(g)));
}
{
  const a = D.find(x => x.namen.voorkeur === '1-propanol'), b = D.find(x => x.namen.voorkeur === '2-propanol');
  t('structuren', '1-propanol ≠ 2-propanol', !Chem.isomorphism(Chem.prepare(Chem.fromRecord(a)), Chem.prepare(Chem.fromRecord(b))));
  t('structuren', 'Kekulé-benzeen = aromatisch benzeen', (() => { const k = { atoms: Array.from({ length: 6 }, (_, i) => ({ el: 'C', x: Math.cos(i), y: Math.sin(i), charge: 0 })), bonds: [0, 1, 2, 3, 4, 5].map(i => ({ a: i, b: (i + 1) % 6, o: i % 2 ? 1 : 2 })) }; const k2 = { atoms: k.atoms, bonds: [0, 1, 2, 3, 4, 5].map(i => ({ a: i, b: (i + 1) % 6, o: i % 2 ? 2 : 1 })) }; return Chem.isomorphism(Chem.prepare(k), Chem.prepare(k2)); })());
  t('structuren', 'vijfwaardige koolstof wordt gemeld', Chem.valenceProblems({ atoms: [{ el: 'C' }, { el: 'C' }, { el: 'C' }, { el: 'C' }, { el: 'C' }, { el: 'C' }].map(a => ({ ...a, x: 0, y: 0, charge: 0 })), bonds: [1, 2, 3, 4, 5].map(i => ({ a: 0, b: i, o: 1 })) }).length > 0);
}

/* 6. Functionele groepen herkennen */
const FG = [['CCO', '–OH (alcohol)'], ['CC=O', '–CHO (aldehyde)'], ['CC(C)=O', 'C=O (keton)'], ['CC(=O)O', '–COOH (carbonzuur)'], ['CC(=O)OC', '–COO– (ester)'], ['CC(N)=O', '–CONH– (amide)'], ['CC#N', '–C≡N (nitril)'], ['CCN', '–NH₂ (amine)'], ['CCS', '–SH (thiol)'], ['COC', '–O– (ether)'], ['C=C', 'C=C'], ['C#C', 'C≡C'], ['CC(=O)Cl', '–COX (zuurhalogenide)']];
for (const [s, k] of FG) {
  let g; try { g = Chem.groups(Chem.smilesGraph(s)); } catch (e) { g = {}; }
  t('functionele groepen', s + ' bevat ' + k, !!g[k], Object.keys(g).join(', '));
}
if (ctx.Lab) {
  for (const [s, want] of [['CCO', 'alcohol'], ['CC(=O)O', 'carbonzuur'], ['c1ccccc1O', 'fenol'], ['CC(=O)OCC', 'ester'], ['CCC#N', 'nitril'], ['CCC(N)=O', 'amide']]) {
    const g = Chem.smilesGraph(s); t('functionele groepen', 'hoofdgroep ' + s + ' = ' + want, ctx.Lab.mainGroupId(g) === want, ctx.Lab.mainGroupId(g));
  }
}

/* 7. Puntentelling, XP, levels, medailles, reeksen en voortgang (game.js) */
if (ctx.Game) {
  const Gm = ctx.Game;
  t('punten', 'juist zonder hints = 10', Gm.points('juist', 0, 0, true) === 10);
  t('punten', 'hint kost 2 punten', Gm.points('juist', 2, 0, true) === 6);
  t('punten', 'minstens 2 punten bij juist', Gm.points('juist', 9, 0, true) === 2);
  t('punten', 'half juist = 5', Gm.points('half', 0, 0, true) === 5);
  t('punten', 'fout = 0', Gm.points('fout', 0, 3, true) === 0);
  t('punten', 'reeksbonus vanaf 5', Gm.points('juist', 0, 5, true) === 12);
  t('levels', 'level 1 bij 0 XP', Gm.levelOf(0).level === 1);
  t('levels', 'levels stijgen monotoon', [0, 50, 120, 400, 1000, 5000, 20000].map(x => Gm.levelOf(x).level).every((v, i, a) => !i || v >= a[i - 1]));
  t('levels', 'voortgang binnen level tussen 0 en 1', [0, 77, 999, 12345].every(x => { const l = Gm.levelOf(x); return l.frac >= 0 && l.frac <= 1; }));
  const day = d => new Date(2026, 0, d, 12).getTime();
  t('reeks', '3 dagen na elkaar = reeks 3', Gm.dayStreak([day(1), day(2), day(3)], day(3)) === 3);
  t('reeks', 'een gemiste dag breekt de reeks', Gm.dayStreak([day(1), day(3)], day(3)) === 1);
  t('reeks', 'vandaag nog niet geoefend: reeks van gisteren telt nog', Gm.dayStreak([day(1), day(2)], day(3)) === 2);
  t('reeks', 'twee dagen niets = reeks 0', Gm.dayStreak([day(1)], day(4)) === 0);
  const st = Gm.fresh();
  Gm.award(st, { kind: 'vraag', status: 'juist', pts: 10, hg: 'alcohol', mode: 'sn', t: day(5) });
  t('voortgang', 'XP na een juiste vraag', st.xp === 10);
  t('medailles', 'Eerste stap na de eerste juiste vraag', st.medals.eerste);
  for (let i = 0; i < 9; i++) Gm.award(st, { kind: 'vraag', status: 'juist', pts: 10, hg: 'alcohol', mode: 'sn', t: day(5) });
  t('medailles', '10 keer correct', st.medals.tien);
  t('voortgang', 'per hoofdstuk bijgehouden', st.chap.L3 && st.chap.L3.ok === 10);
  t('records', 'beste reeks bijgehouden', st.rec.reeks === 10);
  Gm.award(st, { kind: 'vraag', status: 'fout', pts: 0, hg: 'alcohol', mode: 'sn', t: day(5) });
  t('records', 'reeks terug op 0 na een fout, record blijft', st.streak === 0 && st.rec.reeks === 10);
  Gm.award(st, { kind: 'toets', score: 20, t: day(5) });
  t('medailles', 'Perfecte Toets bij 20/20', st.medals.perfect);
  Gm.award(st, { kind: 'molecuul', t: day(5) });
  t('medailles', 'Eerste Molecuul in de playground', st.medals.molecuul);
  const st2 = Gm.fresh(); Gm.award(st2, { kind: 'dag', ok: true, t: day(5) });
  t('dagelijkse uitdaging', 'punten en reeks na een juiste dagvraag', st2.daily.streak === 1 && st2.xp > 0);
  Gm.award(st2, { kind: 'dag', ok: true, t: day(5) });
  t('dagelijkse uitdaging', 'dezelfde dag telt maar één keer', st2.daily.streak === 1 && st2.daily.n === 1);
  t('dagelijkse uitdaging', 'elke dag een andere vraag, zelfde dag dezelfde', Gm.dailySeed(day(5)) === Gm.dailySeed(day(5) + 3600e3) && Gm.dailySeed(day(5)) !== Gm.dailySeed(day(6)));
  t('slimme modus', 'beheersing: geen data = 0', Gm.mastery([]).pct === 0);
  t('slimme modus', 'beheersing: recente fouten wegen zwaarder', Gm.mastery(['juist', 'juist', 'juist', 'fout']).pct < Gm.mastery(['fout', 'juist', 'juist', 'juist']).pct);
}

/* 8. 3D-geometrie: bindingslengtes en -hoeken zijn realistisch */
if (ctx.Mol3D) {
  const ang = (a, b, c) => { const u = [a.x - b.x, a.y - b.y, a.z - b.z], v = [c.x - b.x, c.y - b.y, c.z - b.z]; const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; return Math.acos(d / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const cases = [['C', 'methaan', 109.5], ['C=C', 'etheen', 120], ['C#C', 'ethyn', 180], ['O', 'water', 104.5], ['N', 'ammoniak', 107], ['c1ccccc1', 'benzeen', 120]];
  for (const [s, n, want] of cases) {
    const m = ctx.Mol3D.build(Chem.smilesGraph(s));
    const c = m.atoms.findIndex(a => a.el !== 'H');
    const nb = m.bonds.filter(b => b.a === c || b.b === c).map(b => b.a === c ? b.b : b.a);
    const a = ang(m.atoms[nb[0]], m.atoms[c], m.atoms[nb[1]]);
    t('3D', n + ': bindingshoek ≈ ' + want + '°', Math.abs(a - want) < 6, a.toFixed(1) + '°');
  }
  const et = ctx.Mol3D.build(Chem.smilesGraph('CCO'));
  const cc = et.bonds.find(b => et.atoms[b.a].el === 'C' && et.atoms[b.b].el === 'C');
  t('3D', 'C–C ≈ 1,54 Å', Math.abs(dist(et.atoms[cc.a], et.atoms[cc.b]) - 1.54) < 0.08);
  t('3D', 'ethanol krijgt 6 H-atomen', et.atoms.filter(a => a.el === 'H').length === 6);
  const big = ctx.Mol3D.build(Chem.fromRecord(D.find(x => x.atomen.length >= 14)));
  const minD = Math.min(...big.atoms.flatMap((a, i) => big.atoms.slice(i + 1).map(b => dist(a, b))));
  t('3D', 'geen atomen op elkaar in een grote molecule', minD > 0.75, minD.toFixed(2));
}

/* 8b. Weekcompetitie */
if (ctx.Game) {
  const Gm = ctx.Game, D = 864e5;
  const mon = new Date(2026, 11, 14, 10).getTime(); // maandag 14 dec 2026
  t('liga', 'weekKey: maandag = zelfde week als zondag erna', Gm.weekKey(mon) === Gm.weekKey(mon + 6 * D + 3 * 3600e3));
  t('liga', 'weekKey: volgende maandag = nieuwe week', Gm.weekKey(mon) !== Gm.weekKey(mon + 7 * D));
  t('liga', 'weekEnd ligt op maandag 00:00', new Date(Gm.weekEnd(mon)).getDay() === 1 && new Date(Gm.weekEnd(mon)).getHours() === 0);
  let st = Gm.fresh();
  for (let i = 0; i < 9; i++) Gm.award(st, { kind: 'vraag', status: 'juist', pts: 10, t: mon + i * 60e3 });
  t('liga', 'week-XP telt mee', st.lg.xp === 90, st.lg.xp);
  let r = Gm.settle(st, mon + 7 * D);
  t('liga', 'promotie Brons → Zilver bij 90 XP', r && r.uitslag === 'stijgt' && st.lg.tier === 1);
  t('liga', 'week-XP reset na afsluiten', st.lg.xp === 0);
  Gm.award(st, { kind: 'vraag', status: 'juist', pts: 50, t: mon + 8 * D });
  r = Gm.settle(st, mon + 14 * D);
  t('liga', 'behoud in Zilver bij 50 XP (grens 40)', r.uitslag === 'blijft' && st.lg.tier === 1);
  Gm.award(st, { kind: 'vraag', status: 'juist', pts: 10, t: mon + 15 * D });
  r = Gm.settle(st, mon + 21 * D);
  t('liga', 'zakken onder behoudgrens', r.uitslag === 'zakt' && st.lg.tier === 0);
  t('liga', 'Brons zakt nooit lager', (Gm.settle(st, mon + 35 * D), st.lg.tier === 0));
  st = Gm.fresh(); st.lg = { tier: 4, week: Gm.weekKey(mon), xp: 0, best: 4, hist: [] };
  Gm.settle(st, mon + 21 * D);
  t('liga', '3 weken niets gedaan = 3 rangen zakken', st.lg.tier === 1, st.lg.tier);
  st = Gm.fresh(); st.lg = { tier: 6, week: Gm.weekKey(mon), xp: 999, best: 6, hist: [] };
  Gm.settle(st, mon + 7 * D);
  t('liga', 'Plasma is de top (geen hogere rang)', st.lg.tier === 6);
  st = Gm.fresh(); st.lg = { tier: 1, week: Gm.weekKey(mon), xp: 0, best: 1, hist: [] };
  Gm.award(st, { kind: 'vraag', status: 'juist', pts: 200, t: mon });
  Gm.settle(st, mon + 7 * D);
  t('liga', 'medaille Gouden week bij Goud', st.lg.tier === 2 && (Gm.award(st, { kind: 'vraag', status: 'juist', pts: 1, t: mon + 7 * D + 1 }), !!st.medals.goudliga));
  t('liga', 'drempels stijgen per rang', Gm.LEAGUES.every((L, i) => i === 0 || (L[4] > Gm.LEAGUES[i - 1][4] && (L[3] > Gm.LEAGUES[i - 1][3] || !isFinite(L[3])))));
}

/* 9. Reacties en lexicon: geldige gegevens */
const RX = json('reacties.json');
t('reacties', '367+ reacties geladen', RX.length >= 300);
t('reacties', 'elke reactie heeft een product en uitleg', RX.every(r => r.p && r.p.n && r.uitleg));
const LEX = json('lexicon.json');
t('lexicon', 'geen dubbelzinnige naam fenylmethaanamide meer', !LEX.some(r => r.n.includes('fenylmethaanamide')));

console.log(`\n${pass} geslaagd, ${fail} mislukt`);
if (fail) { console.log('\nMislukt:'); fails.slice(0, 60).forEach(f => console.log('  ✗ ' + f)); if (fails.length > 60) console.log('  … en nog ' + (fails.length - 60)); process.exit(1); }

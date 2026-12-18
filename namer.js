/* namer.js – naamgevingsmotor in de browser (zelfde regels als build/namer.py, cursus OC HOGENT).
   Chem.nameDrawing(graaf, {stereo:true}) → {ok:true, voorkeur, aanvaard[], triviaal[], radicofunctioneel[], uitleg[], hoofdgroep, nummering}
                                            of {ok:false, reden}
   graaf = {atoms:[{el,x,y,charge}], bonds:[{a,b,o}]} zoals de tekenmodule hem geeft. Geen externe bibliotheken. */
(function (G) {
'use strict';
const C = G.Chem || (G.Chem = {});

const ROOT = { 1: 'meth', 2: 'eth', 3: 'prop', 4: 'but', 5: 'pent', 6: 'hex', 7: 'hept', 8: 'oct', 9: 'non', 10: 'dec', 11: 'undec', 12: 'dodec', 13: 'tridec', 14: 'tetradec', 15: 'pentadec', 16: 'hexadec', 17: 'heptadec', 18: 'octadec', 19: 'nonadec', 20: 'icos', 21: 'henicos', 22: 'docos', 23: 'tricos', 24: 'tetracos', 25: 'pentacos', 26: 'hexacos', 27: 'heptacos', 28: 'octacos', 29: 'nonacos', 30: 'triacont' };
const MULT = { 1: '', 2: 'di', 3: 'tri', 4: 'tetra', 5: 'penta', 6: 'hexa', 7: 'hepta', 8: 'octa', 9: 'nona', 10: 'deca' };
const PRIO = ['zuur', 'anhydride', 'ester', 'zuurhalogenide', 'amide', 'nitril', 'aldehyde', 'keton', 'alcohol', 'thiol', 'amine'];
class Fail extends Error { }
let NOTES = new Set();
const fail = m => { throw new Fail(m); };
const mult = n => { if (!(n in MULT)) fail('telwoord'); return MULT[n]; };
const ZNUM = { H: 1, C: 6, N: 7, O: 8, F: 9, Na: 11, S: 16, Cl: 17, K: 19, Br: 35, I: 53, '*': 0 };
const VAL = { C: 4, N: 3, O: 2, S: 2, F: 1, Cl: 1, Br: 1, I: 1, Na: 0, K: 0, H: 1, '*': 1 };

/* ---------- molecule ---------- */
function mkMol(atoms, bonds, orig) {
  const n = atoms.length;
  const m = { n, el: atoms.map(a => a.el), chg: atoms.map(a => a.charge || 0), xy: atoms.map(a => ({ x: a.x, y: a.y })), bonds: bonds.map(b => ({ a: b.a, b: b.b, o: b.o })), orig: orig || atoms.map((_, i) => i) };
  m.adj = Array.from({ length: n }, () => []);
  m.bmap = new Map();
  m.bonds.forEach(b => { m.adj[b.a].push(b.b); m.adj[b.b].push(b.a); m.bmap.set(key(b.a, b.b), b.o); });
  m.arom = m.el.map((_, i) => m.adj[i].some(j => m.bmap.get(key(i, j)) === 1.5));
  m.H = m.el.map((e, i) => {
    let v = VAL[e]; if (v === undefined) return 0;
    const q = m.chg[i];
    if (e === 'N' && q === 1) v = 4; else if ((e === 'O' || e === 'S') && q === -1) v = 1; else if (e === 'O' && q === 1) v = 3; else if (e === 'Na' || e === 'K') v = 0;
    let s = 0; m.adj[i].forEach(j => { s += m.bmap.get(key(i, j)); });
    return Math.max(0, v - Math.round(s));
  });
  const R = ringsOf(m); m.rings = R; m.ringAtom = new Set(); m.ringBond = new Set();
  R.forEach(r => r.forEach((a, k) => { m.ringAtom.add(a); m.ringBond.add(key(a, r[(k + 1) % r.length])); }));
  return m;
}
const key = (a, b) => a < b ? a + '-' + b : b + '-' + a;
const bo = (m, a, b) => m.bmap.get(key(a, b)) || 0;
function ringsOf(m) {
  const n = m.n, seen = new Set(), out = [];
  for (let a = 0; a < n; a++) for (const b of m.adj[a]) {
    if (b < a) continue;
    const prev = new Array(n).fill(-1); prev[b] = b; const q = [b]; let found = false;
    while (q.length && !found) { const u = q.shift(); for (const v of m.adj[u]) { if ((u === b && v === a) || prev[v] !== -1) continue; prev[v] = u; if (v === a) { found = true; break; } q.push(v); } }
    if (!found) continue;
    const cyc = []; let u = a; while (u !== b) { cyc.push(u); u = prev[u]; } cyc.push(b);
    const k = cyc.slice().sort((x, y) => x - y).join(',');
    if (!seen.has(k)) { seen.add(k); out.push(cyc); }
  }
  // SSSR-grootte: m - n + c
  let comps = 0; const vis = new Array(n).fill(false);
  for (let i = 0; i < n; i++) if (!vis[i]) { comps++; const st = [i]; while (st.length) { const u = st.pop(); if (vis[u]) continue; vis[u] = true; m.adj[u].forEach(v => st.push(v)); } }
  const nr = m.bonds.length - n + comps;
  out.sort((x, y) => x.length - y.length);
  return out.slice(0, Math.max(0, nr));
}
/* aromatische heteroringen herkennen in een Kekulé-tekening (pyridine, pyrrool, furaan, imidazool, ...): bindingen → 1,5 */
function heteroAromatize(m) {
  let changed = false;
  for (const r of m.rings) {
    const n = r.length; if (n !== 5 && n !== 6) continue;
    if (r.every(a => m.el[a] === 'C') || r.some(a => !['C', 'N', 'O', 'S'].includes(m.el[a]) || m.chg[a])) continue;
    const ob = r.map((a, k) => bo(m, a, r[(k + 1) % n]));
    if (ob.some(o => o !== 1 && o !== 2)) continue;
    if (r.some(a => m.adj[a].some(j => !r.includes(j) && bo(m, a, j) !== 1))) continue; // geen exocyclische dubbele binding
    const inDb = r.map((a, k) => ob[k] === 2 || ob[(k - 1 + n) % n] === 2);
    const dbl = ob.filter(o => o === 2).length;
    let ok = false;
    if (n === 6) ok = dbl === 3 && r.every(a => m.el[a] === 'C' || m.el[a] === 'N');
    else if (dbl === 2) { const k = inDb.indexOf(false), X = r[k]; ok = inDb.filter(x => !x).length === 1 && (m.el[X] === 'O' || m.el[X] === 'S' || (m.el[X] === 'N' && (m.adj[X].length === 3 || m.H[X] > 0))) && r.every((a, i) => i === k || m.el[a] === 'C' || m.el[a] === 'N'); }
    if (!ok) continue;
    r.forEach((a, k) => { const b = r[(k + 1) % n]; m.bmap.set(key(a, b), 1.5); const bd = m.bonds.find(q => key(q.a, q.b) === key(a, b)); if (bd) bd.o = 1.5; });
    changed = true;
  }
  if (changed) m.arom = m.el.map((_, i) => m.adj[i].some(j => m.bmap.get(key(i, j)) === 1.5));
}
function dblO(m, i) { for (const j of m.adj[i]) if (m.el[j] === 'O' && bo(m, i, j) === 2) return j; return null; }

/* ---------- mini-SMILES (enkel voor de sjablonen hieronder en voor tests) ---------- */
function smiles(s) {
  const atoms = [], bonds = []; let prev = -1, order = 1; const stack = [], ringo = {};
  let i = 0;
  const addAtom = (el, ch, ar) => { atoms.push({ el, charge: ch || 0, ar: !!ar }); const k = atoms.length - 1; if (prev >= 0) bonds.push({ a: prev, b: k, o: (order === 1 && ar && atoms[prev].ar) ? 1.5 : order }); prev = k; order = 1; };
  while (i < s.length) {
    const c = s[i];
    if (c === '.') { prev = -1; i++; continue; }
    if (c === '(') { stack.push(prev); i++; continue; }
    if (c === ')') { prev = stack.pop(); i++; continue; }
    if (c === '=') { order = 2; i++; continue; }
    if (c === '#') { order = 3; i++; continue; }
    if (c === '-') { order = 1; i++; continue; }
    if (/\d/.test(c)) { if (ringo[c] !== undefined) { const o = ringo[c]; const ar = atoms[o.a].ar && atoms[prev].ar && order === 1; bonds.push({ a: o.a, b: prev, o: ar ? 1.5 : (o.o !== 1 ? o.o : order) }); delete ringo[c]; } else ringo[c] = { a: prev, o: order }; order = 1; i++; continue; }
    if (c === '[') { const j = s.indexOf(']', i); const t = s.slice(i + 1, j); const mm = /^([A-Z][a-z]?|[cnos])(H\d?)?([+-])?$/.exec(t); const ar = /^[a-z]/.test(mm[1]); addAtom(ar ? mm[1].toUpperCase() : mm[1], mm[3] === '+' ? 1 : mm[3] === '-' ? -1 : 0, ar); i = j + 1; continue; }
    if (c === '*') { addAtom('*'); i++; continue; }
    const two = s.slice(i, i + 2);
    if (two === 'Cl' || two === 'Br') { addAtom(two); i += 2; continue; }
    if (/[CNOSFI]/.test(c)) { addAtom(c); i++; continue; }
    if (/[cnos]/.test(c)) { addAtom(c.toUpperCase(), 0, true); i++; continue; }
    throw new Error('smiles ' + s);
  }
  return { atoms: atoms.map(a => ({ el: a.el, charge: a.charge, x: 0, y: 0 })), bonds };
}
C.smilesGraph = smiles;

/* ---------- sjablonen voor zijketens (zoals SUBST_SMILES) ---------- */
const SUBST = [['*C', 'methyl'], ['*CC', 'ethyl'], ['*CCC', 'propyl'], ['*C(C)C', 'isopropyl'], ['*CCCC', 'butyl'], ['*CC(C)C', 'isobutyl'],
  ['*C(C)CC', 'sec-butyl'], ['*C(C)(C)C', 'tert-butyl'], ['*Cc1ccccc1', 'benzyl'], ['*CCCCCCCC', 'octyl'], ['*CCCCCC', 'hexyl'], ['*C=C', 'vinyl'], ['*c1ccccc1', 'fenyl'], ['*CCCCC', 'pentyl'],
  ['*C1CCCCC1', 'cyclohexyl'], ['*C1CCCC1', 'cyclopentyl'], ['*C1CC1', 'cyclopropyl'],
  ['*F', 'fluor'], ['*Cl', 'chloor'], ['*Br', 'broom'], ['*I', 'jood'], ['*O', 'hydroxy'], ['*N', 'amino'], ['*[N+](=O)[O-]', 'nitro'],
  ['*S', 'mercapto'], ['*OC', 'methoxy'], ['*OCC', 'ethoxy'], ['*OCCC', 'propoxy'], ['*OC(C)C', 'isopropoxy'], ['*OCCCC', 'butoxy'], ['*C#N', 'cyano'], ['*Oc1ccccc1', 'fenoxy'],
  ['*C(=O)O', 'carboxy'], ['*C=O', 'formyl'], ['*C(=O)N', 'carbamoyl'], ['*C(=O)C', 'acetyl'], ['*C(=O)OC', '(methoxycarbonyl)'], ['*C(=O)OCC', '(ethoxycarbonyl)'], ['*C(=O)Cl', '(chloorcarbonyl)'], ['*OC(=O)C', 'acetoxy']];
const BASES = [['*C(=O)O', 'benzoëzuur', ['benzeencarbonzuur'], 'zuur'], ['*C(N)=O', 'benzamide', ['benzeencarbonamide'], 'amide'], ['*C#N', 'benzonitril', ['benzeencarbonitril'], 'nitril'], ['*C=O', 'benzaldehyde', [], 'aldehyde'],
  ['*O', 'fenol', ['hydroxybenzeen', 'benzenol'], 'alcohol'], ['*N', 'aniline', ['aminobenzeen'], 'amine'], ['*C', 'tolueen', ['methylbenzeen'], null], ['*S(=O)(=O)O', 'benzeensulfonzuur', [], null]];
let TPL = null;
function templates() {
  if (TPL) return TPL;
  const mk = s => { const g = smiles(s); const d = g.atoms.findIndex(a => a.el === '*'); const root = g.bonds.find(b => b.a === d || b.b === d); const r = root.a === d ? root.b : root.a;
    // zonder dummy, maar met een vaste H-correctie: de dummy telt als binding
    const keep = g.atoms.map((_, i) => i !== d), map = []; let k = 0; g.atoms.forEach((a, i) => { map[i] = keep[i] ? k++ : -1; });
    const atoms = g.atoms.filter((_, i) => keep[i]), bonds = g.bonds.filter(b => keep[b.a] && keep[b.b]).map(b => ({ a: map[b.a], b: map[b.b], o: b.o }));
    const m = mkMol(atoms, bonds); m.H[map[r]] = Math.max(0, m.H[map[r]] - 1);
    return { m, root: map[r] }; };
  TPL = { subst: SUBST.map(([s, n]) => Object.assign(mk(s), { name: n })), bases: BASES.map(([s, t, sy, c], i) => Object.assign(mk(s), { idx: i, triv: t, sys: sy, cls: c })) };
  return TPL;
}
/* gewortelde isomorfie: fragment (atoms, attach) in molecule m ↔ sjabloon */
function fragMatches(m, atoms, attach, t) {
  const A = [...atoms]; if (A.length !== t.m.n) return false;
  const inF = new Set(A);
  const nbF = i => m.adj[i].filter(j => inF.has(j));
  const same = (i, k) => m.el[i] === t.m.el[k] && m.chg[i] === t.m.chg[k] && m.arom[i] === t.m.arom[k] && nbF(i).length === t.m.adj[k].length;
  const map = new Map(), used = new Set();
  const order = []; { const seen = new Set([attach]), q = [attach]; while (q.length) { const u = q.shift(); order.push(u); nbF(u).forEach(v => { if (!seen.has(v)) { seen.add(v); q.push(v); } }); } }
  function go(k) {
    if (k === order.length) return true;
    const i = order[k];
    const cands = k === 0 ? [t.root] : t.m.el.map((_, x) => x);
    for (const x of cands) {
      if (used.has(x) || !same(i, x)) continue;
      let ok = true;
      for (const j of nbF(i)) if (map.has(j)) { const y = map.get(j); if (bo(m, i, j) !== bo(t.m, x, y)) { ok = false; break; } }
      if (!ok) continue;
      map.set(i, x); used.add(x);
      if (go(k + 1)) return true;
      map.delete(i); used.delete(x);
    }
    return false;
  }
  return go(0);
}
function substName(m, atoms, attach, depth) { for (const t of templates().subst) if (fragMatches(m, atoms, attach, t)) return t.name; return complexSubst(m, atoms, attach, (depth || 0) + 1); }
/* Samengestelde zijgroep zonder vaste naam: zelf benoemen volgens het IUPAC-stappenplan voor substituenten.
   Koolstof 1 = het atoom dat aan de hoofdketen hangt; langste keten vanaf daar; zijgroepen op die keten
   krijgen zelf (recursief) een naam; geheel tussen haakjes, bv. (2-chloorethyl), (1,1-dimethylpropyl). */
const KMULT = { 2: 'bis', 3: 'tris', 4: 'tetrakis', 5: 'pentakis', 6: 'hexakis' };
const unwrap = s => '([{'.includes(s[0]) && ')]}'.includes(s[s.length - 1]) ? s.slice(1, -1) : s;
const wrap = s => { const t = s.replace(/(bicyclo|spiro)\[[\d.]+\]/g, ''); return t.includes('[') ? '{' + s + '}' : t.includes('(') ? '[' + s + ']' : '(' + s + ')'; };
const wrapIf = s => /[\d,]/.test(s) || /[()]/.test(s) || / /.test(s) ? '(' + unwrap(s) + ')' : s;
function oxyName(r) { // alkyl → alkoxy
  const u = unwrap(r);
  const short = { methyl: 'methoxy', ethyl: 'ethoxy', propyl: 'propoxy', butyl: 'butoxy', isopropyl: 'isopropoxy', isobutyl: 'isobutoxy', 'sec-butyl': 'sec-butoxy', 'tert-butyl': 'tert-butoxy', fenyl: 'fenoxy' };
  if (short[u]) return short[u];
  if (/(meth|eth|prop|but)yl$/.test(u) && !/cyclo[a-z]*yl$/.test(u) && !/[)\]}]yl$/.test(u)) return wrap(u.replace(/yl$/, 'oxy')); // 2-chloorethoxy, 3-methylbutoxy
  return /[\d(\[{]/.test(u) ? wrap(wrap(u) + 'oxy') : wrap(u + 'oxy');
}
function complexSubst(m, atoms, attach, depth) {
  if (depth > 6) return null;
  NOTES.add('buiten');
  const inF = new Set(atoms), el = m.el[attach];
  const nbs = i => m.adj[i].filter(j => inF.has(j));
  const sub = (start, from) => { const blocked = new Set([from]); const a = branchAtoms2(m, start, blocked, inF); return [a, substName(m, a, start, depth)]; };
  { const sysA = ringSystems(m).find(x => x.atoms.has(attach) && x.rings.length > 1);
    if (sysA) return polySubst(m, sysA, attach, inF, depth); }
  const ringA = m.rings.find(r => r.includes(attach) && r.every(i => inF.has(i)));
  if (ringA && ringA.some(i => m.el[i] !== 'C')) return hetSubst(m, ringA, attach, new Set([...inF].filter(i => !ringA.includes(i))));
  if (ringA && el !== 'C') return null;
  if (el === 'O' || el === 'S') {
    const o = nbs(attach); if (o.length !== 1 || m.el[o[0]] !== 'C' || bo(m, attach, o[0]) !== 1) return null;
    const [, r] = sub(o[0], attach); if (!r) return null;
    return el === 'O' ? oxyName(r) : /[\d(\[{]/.test(unwrap(r)) ? wrap(wrap(unwrap(r)) + 'thio') : wrap(unwrap(r) + 'thio');
  }
  if (el === 'N' && !m.chg[attach]) {
    const o = nbs(attach); if (o.some(j => m.el[j] !== 'C' || bo(m, attach, j) !== 1)) return null;
    const rs = o.map(j => sub(j, attach)[1]); if (rs.some(r => !r)) return null;
    if (!rs.length) return 'amino';
    rs.sort((x, y) => cmpStr(alphaKey(x), alphaKey(y)));
    const body = rs.length === 2 && rs[0] === rs[1] ? ('([{'.includes(rs[0][0]) ? 'bis' + rs[0] : 'di' + rs[0]) : rs.join('');
    return wrap(body + 'amino');
  }
  if (el !== 'C') return null;
  // ring als zijgroep: (x-methylcyclohexyl), (4-chloorfenyl)
  const ring = m.rings.find(r => r.includes(attach) && r.every(i => inF.has(i)));
  if (ring) {
    if (ring.some(i => m.el[i] !== 'C')) return hetSubst(m, ring, attach, new Set([...inF].filter(i => !ring.includes(i))));
    const rset = new Set(ring), arom = ring.every(i => m.arom[i]);
    if (m.rings.some(r => r !== ring && r.some(i => inF.has(i) && rset.has(i)))) return null;
    const subs = [];
    for (const x of ring) for (const j of m.adj[x]) { if (!inF.has(j) || rset.has(j)) continue; if (bo(m, x, j) !== 1) { if (m.el[j] === 'O' && bo(m, x, j) === 2 && !arom) { subs.push([x, 'oxo']); continue; } return null; } const a = branchAtoms2(m, j, rset, inF); const nm = substName(m, a, j, depth); if (!nm) return null; subs.push([x, nm]); }
    const n = ring.length, s0 = ring.indexOf(attach);
    let best = null;
    for (const d of [1, -1]) { const ord = Array.from({ length: n }, (_, k) => ring[((s0 + d * k) % n + n) % n]); const locs = subs.map(([x, nm]) => [ord.indexOf(x) + 1, nm]);
      const en = [], yn = [];
      if (!arom) for (let k = 0; k < n; k++) { const b = bo(m, ord[k], ord[(k + 1) % n]); const l = k + 1 < n ? k + 1 : 1; if (b === 2) en.push(l); else if (b === 3) yn.push(l); else if (b !== 1) return null; }
      const un = numSort(en.concat(yn));
      const key = numSort(locs.map(l => l[0])); const alpha = locs.slice().sort((p, q) => cmpStr(alphaKey(p[1]), alphaKey(q[1]))).map(l => l[0]);
      const c = !best ? -1 : lower(un, best.un) || lower(key, best.key) || lower(alpha, best.alpha);
      if (c < 0) best = { key, alpha, locs, en: numSort(en), yn: numSort(yn), un }; }
    let stem;
    if (arom) stem = n === 6 ? 'fenyl' : null;
    else if (ROOT[n]) {
      const part = (ls, w) => ls.length ? ls.join(',') + '-' + (ls.length > 1 ? mult(ls.length) : '') + w : '';
      const en = part(best.en, 'en'), yn = part(best.yn, 'yn');
      if (!en && !yn) stem = 'cyclo' + ROOT[n] + 'yl';
      else { const u = en && yn ? en + '-' + yn : en || yn; stem = u.replace(/^([\d,]+)-(.*)$/, '$1-cyclo' + ROOT[n] + (best.en.length > 1 || best.yn.length > 1 ? 'a' : '') + '$2') + 'yl'; }
    } else stem = null;
    if (!stem) return null;
    if (!subs.length && !/\d/.test(stem)) return stem;
    return wrap(subs.length ? attachPrefix(joinPrefixes(best.locs), stem) : stem);
  }
  // open keten: langste keten van C-atomen vanaf attach (geen ring, geen C met =O + heteroatoom, geen nitril-C)
  const chainOK = i => m.el[i] === 'C' && !m.ringAtom.has(i) && inF.has(i) && !(dblO(m, i) !== null && m.adj[i].some(j => j !== dblO(m, i) && m.el[j] !== 'C')) && !m.adj[i].some(j => m.el[j] === 'N' && bo(m, i, j) === 3);
  if (!chainOK(attach)) return null;
  let paths = [];
  (function dfs(path) { const u = path[path.length - 1]; let ext = false; for (const v of m.adj[u]) { if (!chainOK(v) || path.includes(v)) continue; ext = true; dfs(path.concat(v)); } if (!ext) paths.push(path); })([attach]);
  if (paths.length > 400) paths = paths.slice(0, 400);
  const evalPath = path => {
    const ps = new Set(path), prefs = [], enes = [], ynes = [];
    for (let k = 0; k < path.length; k++) {
      const x = path[k];
      if (k + 1 < path.length) { const b = bo(m, x, path[k + 1]); if (b === 2) enes.push(k + 1); else if (b === 3) ynes.push(k + 1); }
      for (const j of m.adj[x]) {
        if (!inF.has(j) || ps.has(j)) continue;
        const b = bo(m, x, j);
        if (b === 2 && m.el[j] === 'O') { prefs.push([k + 1, 'oxo']); continue; }
        if (b === 2 && m.el[j] === 'C' && m.adj[j].length === 1) { prefs.push([k + 1, 'methylideen']); continue; }
        if (b !== 1) return null;
        const a = branchAtoms2(m, j, new Set([x]), inF); const nm = substName(m, a, j, depth); if (!nm) return null; prefs.push([k + 1, nm]);
      }
    }
    return { path, prefs, enes, ynes };
  };
  let best = null;
  for (const p of paths) {
    const e = evalPath(p); if (!e) continue;
    const cmp = !best ? -1 : (p.length !== best.path.length ? best.path.length - p.length
      : (e.enes.length + e.ynes.length) !== (best.enes.length + best.ynes.length) ? (best.enes.length + best.ynes.length) - (e.enes.length + e.ynes.length)
      : e.prefs.length !== best.prefs.length ? best.prefs.length - e.prefs.length
      : lower(e.enes.concat(e.ynes), best.enes.concat(best.ynes)) || lower(e.prefs.map(q => q[0]), best.prefs.map(q => q[0])));
    if (cmp < 0) best = e;
  }
  if (!best) return null;
  const nC = best.path.length; if (!ROOT[nC]) return null;
  let unsat = '';
  if (best.enes.length || best.ynes.length) {
    const en = best.enes.length ? numSort(best.enes).join(',') + '-' + (best.enes.length > 1 ? 'a' + mult(best.enes.length) : '') + 'en' : '';
    const yn = best.ynes.length ? numSort(best.ynes).join(',') + '-' + (best.ynes.length > 1 ? 'a' + mult(best.ynes.length) : '') + 'yn' : '';
    unsat = en && yn ? en + '-' + yn : en || yn;
  }
  if (nC <= 2) unsat = unsat.replace(/^[\d,]+-/, '');
  let core;
  if (!unsat) core = ROOT[nC] + 'yl';
  else if (!/^\d/.test(unsat)) core = ROOT[nC] + unsat + 'yl';
  else { const parts = unsat.split('-'); // "2-en" → "2-propenyl" (cursusschrijfwijze: plaatsnummer vooraan)
    core = unsat.replace(/^([\d,]+)-(.*)$/, '$1-' + ROOT[nC] + '$2') + 'yl'; }
  const pre = nC === 1 ? joinPrefixes(best.prefs.map(([l, n]) => [null, n])) : joinPrefixes(best.prefs);
  const name = pre ? attachPrefix(pre, core) : core;
  if (!/[\d,()]/.test(name) && !pre) return name;
  return wrap(name);
}
function attachPrefix(prefix, rest) { if (/\d/.test(rest[0])) return prefix + '-' + rest; return prefix + rest; }
function branchAtoms2(m, start, blocked, inF) {
  const seen = new Set([start]), st = [start];
  while (st.length) { const x = st.pop(); for (const j of m.adj[x]) { if (blocked.has(j) || seen.has(j) || (inF && !inF.has(j))) continue; seen.add(j); st.push(j); } }
  return seen;
}
function baseOf(m, atoms, attach) { for (const t of templates().bases) if (fragMatches(m, atoms, attach, t)) return t; return null; }

/* ---------- groepen ---------- */
const HAL = new Set(['F', 'Cl', 'Br', 'I']);
function classify(m) {
  const units = [];
  for (let i = 0; i < m.n; i++) {
    if (m.el[i] !== 'C' || m.arom[i]) continue;
    const o2 = dblO(m, i);
    if (o2 !== null) {
      const others = m.adj[i].filter(j => j !== o2), hets = others.filter(j => m.el[j] !== 'C');
      if (hets.length === 1 && m.rings.some(r => r.includes(i) && r.includes(hets[0]))) { units.push({ cls: 'keton', c: i, atoms: [o2], lacton: true }); continue; }
      if (hets.length === 0) units.push({ cls: m.H[i] >= 1 ? 'aldehyde' : 'keton', c: i, atoms: [o2] });
      else if (hets.length === 1) {
        const h = hets[0], s = m.el[h];
        if (s === 'O') {
          if (m.chg[h] === -1) units.push({ cls: 'carboxylaat', c: i, atoms: [o2, h] });
          else if (m.H[h] === 1) units.push({ cls: 'zuur', c: i, atoms: [o2, h] });
          else {
            const other = m.adj[h].filter(j => j !== i)[0]; if (other === undefined) fail('O');
            if (dblO(m, other) !== null && m.el[other] === 'C') units.push({ cls: 'anhydride', c: i, atoms: [o2, h] });
            else units.push({ cls: 'ester', c: i, atoms: [o2, h], oalk: other });
          }
        } else if (s === 'N') units.push({ cls: 'amide', c: i, atoms: [o2, h] });
        else if (HAL.has(s)) units.push({ cls: 'zuurhalogenide', c: i, atoms: [o2, h], hal: s });
        else fail('onbekende C=O groep');
      } else fail('te veel heteroatomen op C=O');
      continue;
    }
    for (const j of m.adj[i]) if (m.el[j] === 'N' && bo(m, i, j) === 3) units.push({ cls: 'nitril', c: i, atoms: [j] });
  }
  for (let i = 0; i < m.n; i++) {
    const s = m.el[i], nb = m.adj[i];
    if (s !== 'C' && m.ringAtom.has(i)) continue; // heteroatoom in een ring = deel van de heteroring, geen functionele groep
    if (s === 'O' && !m.arom[i]) {
      const cs = nb.filter(j => m.el[j] === 'C');
      if (cs.length === 1 && nb.length === 1 && bo(m, i, nb[0]) === 1) {
        const c = cs[0];
        if (dblO(m, c) === null) units.push({ cls: m.chg[i] === -1 ? 'alcoholaat' : m.arom[c] ? 'fenol' : 'alcohol', c, atoms: [i] });
      } else if (cs.length === 2 && cs.every(c => dblO(m, c) === null)) units.push({ cls: 'ether', c: null, atoms: [i], cs });
    }
    if (s === 'S') {
      const cs = nb.filter(j => m.el[j] === 'C');
      if (nb.length === 1 && cs.length === 1) units.push({ cls: m.chg[i] === -1 ? 'thiolaat' : 'thiol', c: cs[0], atoms: [i] });
      else if (cs.length === 2) units.push({ cls: 'sulfide', c: null, atoms: [i], cs });
      else if (nb.length === 4 && cs.length === 1 && m.arom[cs[0]] && nb.filter(j => m.el[j] === 'O').length === 3) { /* sulfonzuur op benzeen: stam benzeensulfonzuur (nameBenzene) */ }
      else if (nb.length === 4 && cs.length === 1 && nb.filter(j => m.el[j] === 'O').length === 3) units.push({ cls: 'sulfonzuur', c: cs[0], atoms: [i, ...nb.filter(j => m.el[j] === 'O')] });
      else if (nb.length === 2 && cs.length === 1 && nb.some(j => m.el[j] === 'S')) { // disulfide R–S–S–R'
        const j = nb.find(x => m.el[x] === 'S'), cj = m.adj[j].filter(x => m.el[x] === 'C');
        if (m.adj[j].length !== 2 || cj.length !== 1 || bo(m, i, j) !== 1) fail('S');
        if (i < j) units.push({ cls: 'disulfide', c: null, atoms: [i, j], cs: [cs[0], cj[0]] });
      }
      else fail('S');
    }
    if (s === 'N') {
      const os = nb.filter(j => m.el[j] === 'O');
      if (os.length === 2) { const c = nb.find(j => m.el[j] === 'C'); if (c === undefined) fail('nitro'); units.push({ cls: 'nitro', c, atoms: [i, ...os] }); continue; }
      if (nb.some(j => bo(m, i, j) === 3)) continue;
      const cs = nb.filter(j => m.el[j] === 'C');
      if (cs.some(c => dblO(m, c) !== null)) continue;
      if (m.chg[i] !== 0) { units.push({ cls: 'quat', c: null, atoms: [i], cs }); continue; }
      if (cs.length === 1) units.push({ cls: 'amine', c: cs[0], atoms: [i], ncs: cs });
      else units.push({ cls: 'amine2', c: null, atoms: [i], ncs: cs });
    }
    if (HAL.has(s)) { const c = nb[0]; if (c === undefined) fail('halogeen'); if (dblO(m, c) === null) units.push({ cls: 'halogeen', c, atoms: [i], hal: s }); }
  }
  return units;
}

function branchAtoms(m, start, blocked) {
  const seen = new Set([start]), st = [start];
  while (st.length) { const x = st.pop(); for (const j of m.adj[x]) { if (blocked.has(j) || seen.has(j)) continue; seen.add(j); st.push(j); } }
  return seen;
}
function nameBranch(m, attach, chainAtom, blocked) {
  const atoms = branchAtoms(m, attach, blocked);
  const b = bo(m, attach, chainAtom);
  if (b === 2 && m.el[attach] === 'O' && atoms.size === 1) return ['oxo', atoms];
  if (b !== 1) fail('meervoudige binding naar zijketen');
  const n = substName(m, atoms, attach);
  if (n === null) fail('onbekende zijketen');
  return [n, atoms];
}
const alphaKey = name => name.replace(/sec-/g, '').replace(/tert-/g, '').replace(/N-/g, '').replace(/^[(\[{]/, '').replace(/^[\d,]+-/, '').replace(/[()\[\]{}]/g, '');
const numSort = a => a.slice().sort((x, y) => x - y);
function lower(a, b) { a = numSort(a); b = numSort(b); for (let i = 0; i < Math.min(a.length, b.length); i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; }
function sumcmp(a, b) { const sa = a.reduce((s, x) => s + x, 0), sb = b.reduce((s, x) => s + x, 0); return sa < sb ? -1 : sa > sb ? 1 : 0; }
const VOWELS = 'aeiouy';
const cmpStr = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function joinPrefixes(prefs) {
  const groups = new Map();
  prefs.forEach(([loc, nm]) => { if (!groups.has(nm)) groups.set(nm, []); groups.get(nm).push(loc); });
  const items = [...groups.entries()].sort((x, y) => cmpStr(alphaKey(x[0]), alphaKey(y[0])));
  const parts = [];
  for (const [nm, locs] of items) {
    const mm = locs.length > 1 ? ('([{'.includes(nm[0]) ? (KMULT[locs.length] || fail('telwoord')) : mult(locs.length)) : '';
    if (locs.some(l => l === null)) parts.push(mm + nm);
    else {
      const types = new Set(locs.map(l => typeof l));
      const sorted = types.size > 1 ? locs.filter(l => typeof l !== 'number').sort().concat(numSort(locs.filter(l => typeof l === 'number'))) : types.has('number') ? numSort(locs) : locs.slice().sort();
      parts.push(sorted.join(',') + '-' + mm + nm);
    }
  }
  let out = '';
  for (const p of parts) { if ((out && /\d/.test(p[0])) || (out && p[0] === 'N' && (p[1] === ',' || p[1] === '-'))) out += '-' + p; else out += p; }
  return out;
}
function attach(prefix, rest) { if (!prefix) return rest; if (/\d/.test(rest[0]) || rest[0] === '(') return prefix + '-' + rest; return prefix + rest; }
function elide(base, suffix) {
  if (suffix && VOWELS.includes(suffix[0])) { if (base.endsWith('aan')) return base.slice(0, -3) + 'an' + suffix; if (base.endsWith('een')) return base.slice(0, -3) + 'en' + suffix; }
  return base + suffix;
}
const SUFFIX = { zuur: 'zuur', aldehyde: 'al', keton: 'on', alcohol: 'ol', thiol: 'thiol', amine: 'amine', nitril: 'nitril', amide: 'amide', ester: 'oaat', zuurhalogenide: 'oyl', carboxylaat: 'oaat', alcoholaat: 'olaat', thiolaat: 'thiolaat' };
const RINGSUFFIX = { zuur: 'carbonzuur', nitril: 'carbonitril', amide: 'carbonamide', aldehyde: 'carbaldehyde', ester: 'carboxylaat', carboxylaat: 'carboxylaat', zuurhalogenide: 'carbonyl' };
const TERMINAL = new Set(['zuur', 'aldehyde', 'nitril', 'amide', 'ester', 'zuurhalogenide', 'carboxylaat']);

function buildNames(stemN, ring, enes, ynes, suf, suflocs, prefs, showSufLoc, showUnsatLoc) {
  if (!(stemN in ROOT)) fail('stam');
  const root = (ring ? 'cyclo' : '') + ROOT[stemN];
  const ne = enes.length, ny = ynes.length;
  const pre = joinPrefixes(prefs);
  let sfx = '';
  if (suf) { const k = suflocs && suflocs.length ? suflocs.length : 1; sfx = (k > 1 ? mult(k) : '') + suf; }
  const L = a => a.join(',');
  let nw;
  if (ne === 0 && ny === 0) {
    const hc = root + 'aan';
    nw = suf && showSufLoc ? hc + '-' + L(suflocs) + '-' + sfx : (suf ? elide(hc, sfx) : hc);
  } else {
    let parts = root; const a = (ne > 1 || ny > 1) ? 'a' : '';
    if (ne) parts += a + (showUnsatLoc ? '-' + L(enes) + '-' : '') + (ne > 1 ? mult(ne) : '') + 'een';
    if (ny) { if (ne) parts += (showUnsatLoc ? '-' + L(ynes) + '-' : '') + (ny > 1 ? mult(ny) : '') + 'yn'; else parts += a + (showUnsatLoc ? '-' + L(ynes) + '-' : '') + (ny > 1 ? mult(ny) : '') + 'yn'; }
    nw = suf && showSufLoc ? parts + '-' + L(suflocs) + '-' + sfx : (suf ? elide(parts, sfx) : parts);
  }
  nw = attach(pre, nw);
  let old;
  if (ne === 0 && ny === 0) {
    const body = suf ? elide(root + 'aan', sfx) : root + 'aan';
    old = suf && showSufLoc ? L(suflocs) + '-' + body : body;
  } else {
    let body = root, unsat = [];
    if (ne) { body += (ne > 1 ? 'a' + mult(ne) : '') + 'een'; unsat = unsat.concat(enes); }
    if (ny) { if (ne) body += '-' + L(ynes) + '-' + (ny > 1 ? mult(ny) : '') + 'yn'; else { body += (ny > 1 ? 'a' + mult(ny) : '') + 'yn'; unsat = unsat.concat(ynes); } }
    if (ne && ny) unsat = enes;
    const lead = showUnsatLoc ? L(unsat) + '-' : '';
    old = suf && showSufLoc ? lead + body + '-' + L(suflocs) + '-' + sfx : lead + (suf ? elide(body, sfx) : body);
  }
  old = attach(pre, old);
  return [nw, old];
}

const PRIO_MAP = { zuur: 'zuur', carboxylaat: 'zuur', anhydride: 'anhydride', ester: 'ester', zuurhalogenide: 'zuurhalogenide', amide: 'amide', nitril: 'nitril', aldehyde: 'aldehyde', keton: 'keton', alcohol: 'alcohol', fenol: 'alcohol', alcoholaat: 'alcohol', thiol: 'thiol', thiolaat: 'thiol', amine: 'amine', amine2: 'amine' };
function principalOf(units) { let best = null; for (const u of units) { const p = PRIO_MAP[u.cls]; if (!p) continue; if (best === null || PRIO.indexOf(p) < PRIO.indexOf(best)) best = p; } return best; }
function treePath(adj, u, v) {
  const prev = new Map([[u, null]]); const q = [u];
  while (q.length) { const x = q.shift(); if (x === v) break; for (const y of adj.get(x)) if (!prev.has(y)) { prev.set(y, x); q.push(y); } }
  if (!prev.has(v)) return null;
  const p = [v]; while (prev.get(p[p.length - 1]) !== null) p.push(prev.get(p[p.length - 1]));
  return p.reverse();
}

/* ---------- CIP-prioriteit en E/Z uit de tekening ---------- */
function cipTree(m, x, parent, depth) {
  // knoop: {z, kids}; meervoudige bindingen geven duplicaten; H's tellen mee (z=1)
  const node = { z: ZNUM[m.el[x]] || 0, kids: [] };
  if (depth > 7) return node;
  for (const j of m.adj[x]) {
    if (j === parent) continue;
    node.kids.push(cipTree(m, j, x, depth + 1));
    const o = bo(m, x, j);
    for (let k = 1; k < Math.round(o); k++) node.kids.push({ z: ZNUM[m.el[j]] || 0, kids: [] });
  }
  if (parent !== null) { const o = bo(m, x, parent); for (let k = 1; k < Math.round(o); k++) node.kids.push({ z: ZNUM[m.el[parent]] || 0, kids: [] }); }
  for (let k = 0; k < m.H[x]; k++) node.kids.push({ z: 1, kids: [] });
  return node;
}
function cipCmp(a, b) {
  // hiërarchisch: per sfeer de verzamelingen vergelijken
  let fa = [a], fb = [b];
  if (a.z !== b.z) return a.z > b.z ? 1 : -1;
  for (let lvl = 0; lvl < 8; lvl++) {
    const sortK = f => f.map(n => n.kids.slice().sort((p, q) => q.z - p.z || cipCmpShallow(q, p)));
    const ka = sortK(fa), kb = sortK(fb);
    for (let i = 0; i < Math.max(ka.length, kb.length); i++) {
      const x = ka[i] || [], y = kb[i] || [];
      for (let k = 0; k < Math.max(x.length, y.length); k++) { const zx = x[k] ? x[k].z : 0, zy = y[k] ? y[k].z : 0; if (zx !== zy) return zx > zy ? 1 : -1; }
    }
    fa = [].concat(...ka); fb = [].concat(...kb);
    if (!fa.length && !fb.length) return 0;
  }
  return 0;
}
function cipCmpShallow(a, b) { const x = a.kids.map(k => k.z).sort((p, q) => q - p), y = b.kids.map(k => k.z).sort((p, q) => q - p); for (let i = 0; i < Math.max(x.length, y.length); i++) { const p = x[i] || 0, q = y[i] || 0; if (p !== q) return p > q ? 1 : -1; } return 0; }
function bondStereo(m, a, b) {
  if (!m.useStereo) return null;
  if (bo(m, a, b) !== 2 || m.ringBond.has(key(a, b))) return null;
  const top = (x, y) => {
    const subs = m.adj[x].filter(j => j !== y);
    if (!subs.length) return null;
    if (subs.length === 1) { if (m.H[x] === 0) return null; return subs[0]; }
    if (subs.length > 2) return null;
    const t = subs.map(j => cipTree(m, j, x, 0)); const c = cipCmp(t[0], t[1]);
    if (c === 0) return null;
    return c > 0 ? subs[0] : subs[1];
  };
  // dubbele binding met =O, drievoudige ... : geen stereo
  if (m.adj[a].some(j => j !== b && bo(m, a, j) >= 2) || m.adj[b].some(j => j !== a && bo(m, b, j) >= 2)) return null;
  if (m.H[a] >= 2 || m.H[b] >= 2) return null;
  const ta = top(a, b), tb = top(b, a);
  if (ta === null || tb === null) return null;
  const P = m.xy;
  if (!P[a] || !isFinite(P[a].x)) return null;
  const side = s => (P[b].x - P[a].x) * (P[s].y - P[a].y) - (P[b].y - P[a].y) * (P[s].x - P[a].x);
  const s1 = side(ta), s2 = side(tb);
  const L = Math.hypot(P[b].x - P[a].x, P[b].y - P[a].y) || 1;
  if (Math.abs(s1) / L < 0.05 || Math.abs(s2) / L < 0.05) { m.stereoUnclear = true; return null; }
  return s1 * s2 > 0 ? 'Z' : 'E';
}
const simpleCisTrans = (m, a, b) => m.H[a] === 1 && m.H[b] === 1;

/* keten als stam; liggen de hoofdgroepen verspreid over keten en ring zodat geen enkele keten ze allemaal bevat, dan wordt de ring de stam (IUPAC: ring gaat voor bij gelijk aantal) */
function chainOr(m, units, principal, ringFn) {
  try { const r = nameChainCore(m, units, principal); r.kind = 'keten'; return r; }
  catch (e) { if (!(e instanceof Fail) || !/niet alle hoofdgroepen in één keten/.test(e.message)) throw e; return ringFn(); }
}
/* ---------- keten ---------- */
function nameChainCore(m, units, principal, partial) {
  const pu = principal ? units.filter(u => PRIO_MAP[u.cls] === principal) : [];
  if (principal === 'amine' && pu.some(u => u.cls === 'amine2')) fail('sec amine in kern');
  const nitrileC = new Set(units.filter(u => u.cls === 'nitril').map(u => u.c));
  const allowed = new Set();
  for (let i = 0; i < m.n; i++) if (m.el[i] === 'C' && !m.ringAtom.has(i)) { if (nitrileC.has(i) && principal !== 'nitril') continue; allowed.add(i); }
  if (pu.length && pu.every(u => !allowed.has(u.c))) fail('hoofdgroep niet op open keten');
  for (let k = pu.length - 1; k >= 0; k--) if (!allowed.has(pu[k].c)) pu.splice(k, 1); // hoofdgroep op een ring: wordt voorvoegsel in de ringnaam (bv. 4-hydroxycyclohexyl)
  const adj = new Map(); allowed.forEach(i => adj.set(i, m.adj[i].filter(j => allowed.has(j))));
  const pcSet = pu.map(u => u.c);
  const phets = new Set(); pu.forEach(u => u.atoms.forEach(a => phets.add(a)));
  const cands = []; const al = [...allowed].sort((x, y) => x - y);
  for (let i = 0; i < al.length; i++) for (let k = i; k < al.length; k++) {
    const p = treePath(adj, al[i], al[k]); if (!p) continue;
    const pc = pcSet.filter(c => p.includes(c)).length;
    let mb = 0; for (let t = 0; t + 1 < p.length; t++) { const b = bo(m, p[t], p[t + 1]); if (b === 2 || b === 3) mb++; }
    const ps = new Set(p); let nb = 0; p.forEach(x => m.adj[x].forEach(j => { if (!ps.has(j) && !phets.has(j)) nb++; }));
    cands.push([[pc, mb, p.length, nb], p]);
  }
  if (!cands.length) fail('geen keten');
  const tcmp = (a, b) => { for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
  const best = cands.reduce((b, c) => tcmp(c[0], b) > 0 ? c[0] : b, cands[0][0]);
  if (best[0] !== pcSet.length && (!partial || !best[0])) fail('niet alle hoofdgroepen in één keten');
  const split = best[0] !== pcSet.length; if (split) NOTES.add('buiten'); // de hoofdgroepen buiten de hoofdketen worden voorvoegsel (carboxy-, hydroxy-, ...)
  const tops = cands.filter(c => tcmp(c[0], best) === 0).map(c => c[1]);
  const uniq = []; const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
  for (const p of tops) if (!uniq.some(q => same(q, p) || same(q, p.slice().reverse()))) uniq.push(p);
  const results = uniq.map(p => { if (!split) return numberAndName(m, units, principal, pu, p, false); const puP = pu.filter(u => p.includes(u.c)); return numberAndName(m, units.filter(u => PRIO_MAP[u.cls] !== principal || puP.includes(u)), principal, puP, p, false); });
  results.forEach(r => { r.names = render(m, r); });
  const names = new Set(results.map(r => r.names[0]));
  if (names.size > 1) {
    /* IUPAC-volgende regels: laagste plaatsnummers voor alle voorvoegsels, dan laagste nummer voor het
       voorvoegsel dat alfabetisch eerst komt, dan alfabetisch */
    const locsOf = r => (r.prefs || []).map(q => r.loc.get(q[0])).filter(x => typeof x === 'number');
    const alphaLocs = r => (r.prefs || []).slice().sort((x, y) => cmpStr(alphaKey(x[1]), alphaKey(y[1]))).map(q => r.loc.get(q[0])).filter(x => typeof x === 'number');
    results.sort((x, y) => lower(locsOf(x), locsOf(y)) || (() => { const a = alphaLocs(x), b = alphaLocs(y); for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; })() || cmpStr(x.names[0], y.names[0]));
    results[0].gelijkeKetens = true;
  }
  const r = results[0]; r.kandidaten = cands; r.criteria = best;
  return r;
}
function collectPrefixes(m, units, principal, pu, path, ring, extraBlock) {
  const ps = new Set(path), phets = new Set(); pu.forEach(u => u.atoms.forEach(a => phets.add(a)));
  const ex = new Set(extraBlock || []);
  const blocked = new Set([...ps, ...ex]);
  const prefs = [];
  for (const x of path) for (const j of m.adj[x]) {
    if (ps.has(j) || phets.has(j) || ex.has(j)) continue;
    const [nm, atoms] = nameBranch(m, j, x, blocked);
    prefs.push([x, nm, atoms]);
  }
  return prefs;
}
function numberAndName(m, units, principal, pu, path, ring, ringAttached) {
  const n = path.length;
  const prefs = collectPrefixes(m, units, principal, pu, path, ring, ringAttached);
  let orders = [];
  if (ring) { for (let s = 0; s < n; s++) for (const d of [1, -1]) orders.push(Array.from({ length: n }, (_, k) => path[(((s + d * k) % n) + n) % n])); }
  else orders = n > 1 ? [path, path.slice().reverse()] : [path];
  const raMap = new Map();
  if (ring && ringAttached) for (const u of pu) for (const j of m.adj[u.c]) if (path.includes(j)) raMap.set(u.c, j);
  const feats = order => {
    const loc = new Map(order.map((a, k) => [a, k + 1]));
    const pl = numSort(ring && ringAttached ? pu.map(u => loc.get(raMap.get(u.c))) : pu.map(u => loc.get(u.c)));
    const enes = [], ynes = [];
    const pairs = []; for (let t = 0; t + 1 < order.length; t++) pairs.push([order[t], order[t + 1]]);
    if (ring) pairs.push([order[order.length - 1], order[0]]);
    for (const [x, y] of pairs) {
      const b = bo(m, x, y), lx = loc.get(x), ly = loc.get(y);
      const l = Math.abs(lx - ly) === 1 ? Math.min(lx, ly) : Math.max(lx, ly);
      if (b === 2) enes.push(l); else if (b === 3) ynes.push(l);
    }
    return { loc, pl, enes: numSort(enes), ynes: numSort(ynes), pre: prefs.map(([x, nm]) => [loc.get(x), nm]) };
  };
  const F = orders.map(feats);
  const alphaLocs = pre => pre.slice().sort((p, q) => cmpStr(alphaKey(p[1]), alphaKey(q[1])) || p[0] - q[0]).map(p => p[0]);
  const cmp = (i, j) => {
    const a = F[i], b = F[j];
    let c = lower(a.pl, b.pl); if (c) return [c, 'hoofdgroep'];
    c = lower(a.enes.concat(a.ynes), b.enes.concat(b.ynes)); if (c) return [c, 'meervoudige binding'];
    c = lower(a.enes, b.enes); if (c) return [c, 'C=C voor C≡C'];
    const la = a.pre.map(p => p[0]), lb = b.pre.map(p => p[0]);
    const s = sumcmp(la, lb), f = lower(la, lb);
    if (s !== f) { if (strictFP) return [f, 'eerste verschilpunt']; mismatch = true; }
    if (s) return [s, 'kleinste som van de plaatsnummers'];
    const aa = alphaLocs(a.pre), bb = alphaLocs(b.pre);
    for (let k = 0; k < Math.min(aa.length, bb.length); k++) { if (aa[k] < bb[k]) return [-1, 'alfabet']; if (aa[k] > bb[k]) return [1, 'alfabet']; }
    return [0, null];
  };
  let best = 0, mismatch = false, strictFP = false;
  for (let i = 1; i < F.length; i++) if (cmp(i, best)[0] < 0) best = i;
  const reasons = new Set();
  for (let i = 0; i < F.length; i++) { if (i === best) continue; const [, why] = cmp(best, i); if (why) reasons.add(why); }
  if (mismatch) { strictFP = true; for (let i = 0; i < F.length; i++) if (i !== best && cmp(i, best)[0] < 0) { best = i; NOTES.add('somFP'); } for (let i = 0; i < F.length; i++) if (i !== best && cmp(i, best)[0] < 0) best = i; }
  const f = F[best];
  return { order: orders[best], loc: f.loc, pl: f.pl, enes: f.enes, ynes: f.ynes, pre: f.pre, prefs, ring, n, reasons: [...reasons].sort(), principal, pu, ring_attached: !!ringAttached };
}
function stereoInfo(m, r) {
  const out = [];
  for (let t = 0; t + 1 < r.order.length; t++) {
    const x = r.order[t], y = r.order[t + 1];
    if (bo(m, x, y) === 2) { const s = bondStereo(m, x, y); if (s) out.push([Math.min(r.loc.get(x), r.loc.get(y)), s, simpleCisTrans(m, x, y), x, y]); }
  }
  return out;
}
const uniqList = a => [...new Set(a)];
function render(m, r) {
  const n = r.n, ring = r.ring, principal = r.principal;
  const { pl, enes, ynes, pre } = r;
  let suf = null;
  if (principal) suf = ring && r.ring_attached ? RINGSUFFIX[principal] : SUFFIX[principal];
  const total = pre.length + pl.length + enes.length + ynes.length;
  const terminal = TERMINAL.has(principal) && !ring;
  let hideSufOpt = false, showSuf;
  if (!principal) showSuf = false;
  else if (terminal) showSuf = false;
  else if (ring) showSuf = pl.length > 1;
  else if (n <= 2 && pl.length === 1) showSuf = false;
  else if (principal === 'keton' && pl.length === 1 && !enes.length && !ynes.length && (n === 3 || (n === 4 && !pre.length))) { showSuf = false; hideSufOpt = true; }
  else showSuf = true;
  const nu = enes.length + ynes.length;
  let showUnsat;
  if (nu === 0) showUnsat = false;
  else if (n === 2 && !ring) showUnsat = false;
  else if (!ring && n === 3 && !principal && !pre.length && enes.length === 2 && enes[0] === 1 && enes[1] === 2) showUnsat = false;
  else if (!ring && n === 3 && nu === 1 && (!principal || terminal)) showUnsat = false;
  else if (ring && nu === 1 && !principal) showUnsat = false;
  else showUnsat = true;
  let hidePre = false, hidePreOpt = false;
  if (n === 1 && !ring) hidePre = true;
  else if (!ring && n === 2 && pre.length === 1 && total === 1) hidePre = true;
  else if (!ring && n === 2 && pre.length === 1 && terminal && total === 2) { hidePre = true; hidePreOpt = true; }
  else if (ring && !principal && pre.length === 1 && nu === 0) hidePre = true;
  const prefs = pre.map(([l, nm]) => [hidePre ? null : l, nm]);
  const mk = (ss, su, pp) => buildNames(n, ring, enes, ynes, suf, pl, pp, ss, su);
  const [nw, old] = mk(showSuf, showUnsat, prefs);
  let extra = [];
  if (hideSufOpt) { const [a, b] = mk(true, showUnsat, prefs); extra.push(b, a); }
  if (hidePreOpt) { const [a, b] = mk(showSuf, showUnsat, pre.map(([l, nm]) => [l, nm])); extra.push(b, a); }
  const st = stereoInfo(m, r);
  if (st.length > 1) { m.multiStereo = true; }
  let outPref = old, acc = [];
  if (st.length === 1) {
    const [, ez, simple] = st[0];
    const base = [old, nw].concat(extra);
    outPref = '(' + ez + ')-' + old;
    for (const b of base) { acc.push('(' + ez + ')-' + b, ez + '-' + b); if (simple) acc.push((ez === 'E' ? 'trans-' : 'cis-') + b); }
  } else acc = [old, nw].concat(extra);
  acc = uniqList(acc).filter(a => a !== outPref);
  const more = [];
  for (const a of [outPref].concat(acc)) if (/anamine|anamide|enamine|enamide/.test(a)) more.push(a.replace(/anamine/g, 'aanamine').replace(/anamide/g, 'aanamide').replace(/enamine/g, 'eenamine').replace(/enamide/g, 'eenamide'));
  if (more.length) { const allv = [outPref].concat(acc); const o2 = more[0]; acc = uniqList(allv.concat(more)).filter(a => a !== o2); outPref = o2; }
  return [outPref, acc, st.length === 1 ? st : []];
}

/* ---------- ringen ---------- */
function nameRing(m, units, principal, ring, demote) {
  const rs = new Set(ring); const pu = []; const attached = new Set(); let attachedMode = false;
  if (principal) for (const u of units) {
    if (PRIO_MAP[u.cls] !== principal) continue;
    if (rs.has(u.c) && ['alcohol', 'keton', 'thiol', 'amine'].includes(principal)) pu.push(u);
    else if (principal in RINGSUFFIX && m.adj[u.c].some(j => rs.has(j))) { pu.push(u); attachedMode = true; attached.add(u.c); u.atoms.forEach(a => attached.add(a)); }
    else if (!demote && !m.ringAtom.has(u.c) && !m.rings.some(r2 => r2 !== ring && m.adj[u.c].some(j => r2.includes(j)))) fail('hoofdgroep niet op ring');
  }
  if (principal && !pu.length) fail('hoofdgroep niet op ring');
  const r = numberAndName(m, units.filter(u => PRIO_MAP[u.cls] !== principal || pu.includes(u)), principal, pu, ring, true, attachedMode ? attached : null);
  if (attachedMode) r.ring_attached = true;
  r.names = render(m, r);
  return r;
}
/* twee of meer gelijke hoofdgroepen op benzeen: benzeen-1,4-diol, benzeen-1,3-dicarbonzuur (IUPAC; buiten de cursus) */
function nameBenzeneMulti(m, ring, principal) {
  NOTES.add('buiten');
  const units = classify(m);
  const r = nameRing(m, units, principal, ring);
  const fix = x => typeof x === 'string' ? x.replace(/cyclohexa(a|)n/g, 'benzeen').replace(/benzeen(?=[aeiou])/g, 'benzeen') : Array.isArray(x) ? x.map(fix) : x;
  r.names = fix(r.names); r.benzene = true;
  return r;
}
function nameBenzene(m, ring) {
  const rs = new Set(ring); const subs = [];
  for (const x of ring) for (const j of m.adj[x]) { if (rs.has(j)) continue; const atoms = branchAtoms(m, j, rs); subs.push([x, j, atoms]); }
  const based = subs.map(([x, j, atoms]) => { const b = baseOf(m, atoms, j); return b ? [b.idx, x, b, atoms] : null; }).filter(Boolean);
  let base = null;
  based.forEach(b => { if (b[2].triv === 'benzeensulfonzuur') b[0] = -1; }); // sulfonzuur heeft voorrang als stam
  if (based.length) { const top = Math.min(...based.map(b => b[0])); const tops = based.filter(b => b[0] === top); if (tops.length > 1) { if (tops[0][2].cls) return nameBenzeneMulti(m, ring, tops[0][2].cls); base = null; } else base = tops[0]; }
  const prefs = [];
  for (const [x, j, atoms] of subs) {
    if (base && x === base[1]) continue;
    const b = baseOf(m, atoms, j);
    if (b && b.idx < 4) NOTES.add('buiten'); // COOH/CONH2/CN/CHO als voorvoegsel (carboxy, carbamoyl, cyano, formyl): buiten de cursus
    if (bo(m, x, j) !== 1) fail('meervoudige binding naar zijketen');
    const nm = substName(m, atoms, j);
    if (nm === null) fail('onbekende groep op benzeen');
    if (nm === 'fenyl') fail('bifenyl');
    prefs.push([x, nm, atoms]);
  }
  if (base && base[0] === 6 && prefs.some(p => p[1] === 'methyl')) fail('xyleen niet in cursus');
  const n = 6; let orders = [];
  const rot = (s, d) => Array.from({ length: n }, (_, k) => ring[(((s + d * k) % n) + n) % n]);
  if (base) { const s = ring.indexOf(base[1]); orders = [rot(s, 1), rot(s, -1)]; }
  else for (let s = 0; s < n; s++) for (const d of [1, -1]) orders.push(rot(s, d));
  const F = orders.map(o => { const loc = new Map(o.map((a, i) => [a, i + 1])); return { loc, pre: prefs.map(([x, nm]) => [loc.get(x), nm]) }; });
  const alphaLocs = pre => pre.slice().sort((p, q) => cmpStr(alphaKey(p[1]), alphaKey(q[1])) || p[0] - q[0]).map(p => p[0]);
  const cmp = (i, j) => {
    const la = F[i].pre.map(p => p[0]), lb = F[j].pre.map(p => p[0]);
    const s = sumcmp(la, lb), f = lower(la, lb);
    if (s !== f) { if (strictFP) return [f, 'eerste verschilpunt']; mismatch = true; }
    if (s) return [s, 'kleinste som van de plaatsnummers'];
    const aa = alphaLocs(F[i].pre), bb = alphaLocs(F[j].pre);
    for (let k = 0; k < Math.min(aa.length, bb.length); k++) { if (aa[k] < bb[k]) return [-1, 'alfabet']; if (aa[k] > bb[k]) return [1, 'alfabet']; }
    return [0, null];
  };
  let best = 0, mismatch = false, strictFP = false; for (let i = 1; i < F.length; i++) if (cmp(i, best)[0] < 0) best = i;
  const reasons = new Set(); for (let i = 0; i < F.length; i++) { if (i === best) continue; const [, w] = cmp(best, i); if (w) reasons.add(w); }
  if (mismatch) { strictFP = true; for (let i = 0; i < F.length; i++) if (i !== best && cmp(i, best)[0] < 0) { best = i; NOTES.add('somFP'); } for (let i = 0; i < F.length; i++) if (i !== best && cmp(i, best)[0] < 0) best = i; }
  const { loc, pre } = F[best];
  const bstem = base ? base[2].triv : 'benzeen', bsys = base ? base[2].sys : [];
  const mkname = (pre_, stem, hide) => attach(joinPrefixes(pre_.map(([l, nm]) => [hide ? null : l, nm])), stem);
  const total = pre.length + (base ? 1 : 0);
  let names;
  if (!pre.length) names = [bstem].concat(bsys);
  else names = [mkname(pre, bstem, !base && pre.length === 1)];
  let omp = null;
  if (total === 2) {
    const l = base ? pre[0][0] : numSort(pre.map(p => p[0]))[1];
    omp = { 2: 'o', 3: 'm', 4: 'p' }[l] || null;
    if (omp) names.push(base ? omp + '-' + pre[0][1] + bstem : omp + '-' + joinPrefixes(pre.map(([, nm]) => [null, nm])) + 'benzeen');
  }
  const r = { order: orders[best], loc, pl: base ? [1] : [], enes: [], ynes: [], pre, prefs, ring: true, n: 6, reasons: [...reasons].sort(), principal: base ? base[2].cls : null, pu: [], benzene: true,
    base: base ? bstem : null, base_atoms: base ? new Set(base[3]) : new Set(), omp };
  // IUPAC-vorm met -thiol: SH krijgt nummer 1 (naast de cursusvorm met mercapto-)
  const ms = prefs.filter(p => p[1] === 'mercapto');
  if (!base && ms.length) {
    if (ms.length === pre.length) {
      if (ms.length === 1) names.push('benzeenthiol');
      else { const ls = numSort(pre.map(p => p[0])).join(','); names.push('benzeen-' + ls + '-dithiol', ls + '-benzeendithiol'); }
    } else if (ms.length === 1) {
      const pm = ms[0][0], others = prefs.filter(p => p[1] !== 'mercapto');
      const idx = a => ring.indexOf(a);
      let bestL = null;
      for (const d of [1, -1]) {
        const loc = others.map(([x, nm]) => [((((idx(x) - idx(pm)) * d) % 6) + 6) % 6 + 1, nm]);
        const k = [numSort(loc.map(l => l[0])), loc.slice().sort((p, q) => cmpStr(alphaKey(p[1]), alphaKey(q[1])) || p[0] - q[0]).map(l => l[0])];
        const better = !bestL || lower(k[0], bestL.k[0]) < 0 || (lower(k[0], bestL.k[0]) === 0 && lower(k[1], bestL.k[1]) < 0 && k[1].join() !== bestL.k[1].join() && k[1][0] < bestL.k[1][0]);
        if (better) bestL = { k, loc };
      }
      names.push(attach(joinPrefixes(bestL.loc), 'benzeenthiol'));
    }
  }
  r.names = [names[0], names.slice(1), []];
  return r;
}

/* ---------- graafbewerkingen ---------- */
function subMol(m, removeSet, edit) {
  const keep = []; const map = new Array(m.n).fill(-1);
  for (let i = 0; i < m.n; i++) if (!removeSet.has(i)) { map[i] = keep.length; keep.push(i); }
  const atoms = keep.map(i => ({ el: m.el[i], charge: m.chg[i], x: m.xy[i].x, y: m.xy[i].y }));
  const bonds = m.bonds.filter(b => map[b.a] >= 0 && map[b.b] >= 0).map(b => ({ a: map[b.a], b: map[b.b], o: b.o }));
  if (edit) edit(atoms, map);
  const s = mkMol(atoms, bonds, keep.map(i => m.orig[i]));
  s.useStereo = m.useStereo;
  return { m: s, map };
}
const RADICO_OK = new Set(['methyl', 'ethyl', 'propyl', 'isopropyl', 'butyl', 'isobutyl', 'sec-butyl', 'tert-butyl', 'fenyl', 'benzyl', 'vinyl', 'pentyl', 'hexyl', 'octyl', 'cyclohexyl']);
function sideName(m, at, blocked) { const atoms = branchAtoms(m, at, blocked); return [substName(m, atoms, at), atoms]; }
function acidTo(list, kind, hal) {
  const out = [];
  for (const nm of list) {
    if (nm.includes('dizuur') || nm.includes('tricarbonzuur')) fail('dizuur-derivaat');
    let rep;
    if (kind === 'ester' || kind === 'zout') rep = [['aanzuur', 'anoaat'], ['eenzuur', 'enoaat'], ['ynzuur', 'ynoaat'], ['carbonzuur', 'carboxylaat'], ['benzoëzuur', 'benzoaat'], ['azijnzuur', 'acetaat']];
    else { const h = { Cl: 'chloride', Br: 'bromide', F: 'fluoride', I: 'jodide' }[hal]; rep = [['aanzuur', 'anoyl' + h], ['eenzuur', 'enoyl' + h], ['ynzuur', 'ynoyl' + h], ['carbonzuur', 'carbonyl' + h], ['benzoëzuur', 'benzoyl' + h], ['azijnzuur', 'acetyl' + h], ['boterzuur', 'butyryl' + h]]; }
    for (const [a, b] of rep) if (nm.endsWith(a)) { out.push(nm.slice(0, -a.length) + b); break; }
  }
  return out;
}
function radico(sides, word) { if (sides[0] === sides[1]) return 'di' + sides[0] + word; const s = sides.slice().sort((x, y) => cmpStr(alphaKey(x), alphaKey(y))); return s[0] + s[1] + word; }
function fragments(m) { const comp = new Array(m.n).fill(-1), out = []; for (let i = 0; i < m.n; i++) if (comp[i] < 0) { const c = []; const st = [i]; while (st.length) { const u = st.pop(); if (comp[u] >= 0) continue; comp[u] = out.length; c.push(u); m.adj[u].forEach(v => st.push(v)); } out.push(c); } return out; }

function nameMolecule(m) {
  const frags = fragments(m);
  if (frags.length === 2) return nameSalt(m, frags);
  if (frags.length > 2) fail('meer dan 2 fragmenten');
  let units = classify(m);
  /* lacton/lactam: C=O naast het heteroatoom in de ring → IUPAC benoemt dat als heteroring-on (oxolan-2-on, pyrrolidin-2-on) */
  units = units.map(u => (u.cls === 'ester' || u.cls === 'amide' || u.cls === 'anhydride') && m.ringAtom.has(u.c) && u.atoms[1] !== undefined && m.rings.some(r => r.includes(u.c) && r.includes(u.atoms[1])) ? { cls: 'keton', c: u.c, atoms: [u.atoms[0]], lacton: true } : u);
  units = units.map(u => u.cls === 'amide' && u.atoms.some(a => m.ringAtom.has(a) && m.el[a] !== 'C') ? { cls: 'keton', c: u.c, atoms: [u.atoms[0]] } : u);
  if (units.some(u => u.atoms.some(a => m.ringAtom.has(a) && m.el[a] !== 'C'))) fail('lacton');
  if (units.some(u => u.cls === 'sulfonzuur')) { // alkaansulfonzuur: noem het thiol en vervang -thiol door -sulfonzuur (ethaansulfonzuur)
    if (units.length !== 1) fail('sulfonzuur met andere groepen');
    const u = units[0], { m: th } = subMol(m, new Set(u.atoms.slice(1)));
    const rt = nameMolecule(th);
    if (rt.hoofdgroep !== 'thiol') fail('sulfonzuur met andere groepen');
    const conv = n => n.endsWith('thiol') ? n.replace(/thiol$/, 'sulfonzuur') : null;
    const ns = uniqList([rt.voorkeur].concat(rt.aanvaard).map(conv).filter(Boolean));
    if (!ns.length) fail('sulfonzuur met andere groepen');
    return Object.assign({}, rt, { voorkeur: ns[0], aanvaard: ns.slice(1), triviaal: [], radicofunctioneel: [], hoofdgroep: null, units, kind: 'sulfonzuur' });
  }
  const cls = units.map(u => u.cls);
  if (['quat', 'anhydride', 'carboxylaat', 'alcoholaat', 'thiolaat'].some(c => cls.includes(c))) fail('handmatig');
  if (units.some(u => u.cls === 'zuur') && units.some(u => u.cls === 'ester')) { units = units.filter(u => u.cls !== 'ester'); NOTES.add('buiten'); } // zuur gaat voor: de ester wordt voorvoegsel (acetoxy-, methoxycarbonyl-)
  const est = units.filter(u => u.cls === 'ester');
  if (est.length) {
    if (est.length > 1) { // diësters: dimethylbutaandioaat, ethylmethylpropaandioaat
      const alks = [], all = new Set();
      for (const e of est) { const O = e.atoms[1]; const at = branchAtoms(m, e.oalk, new Set([O])); const [a] = sideName(m, e.oalk, new Set([O])); if (a === null || !RADICO_OK.has(a)) fail('meer esters'); alks.push(a); at.forEach(x => all.add(x)); }
      const { m: acid } = subMol(m, all);
      const ra = nameMolecule(acid);
      if (ra.stereo || ra.hoofdgroep !== 'zuur') fail('meer esters');
      const k = est.length, sufx = [['dizuur', 'dioaat'], ['tricarbonzuur', 'tricarboxylaat'], ['dicarbonzuur', 'dicarboxylaat']];
      const conv = n => { if (n.includes('carbonzuur')) { const t = n.replace(/(di|tri)carbonzuur$/, (x, d) => d + 'carboxylaat'); return t !== n ? t : null; } return k === 2 && n.endsWith('dizuur') ? n.replace(/dizuur$/, 'dioaat') : null; };
      const parts = uniqList([ra.voorkeur].concat(ra.aanvaard).map(conv).filter(Boolean));
      if (!parts.length) fail('meer esters');
      const same = alks.every(a => a === alks[0]);
      const alk = same ? mult(k) + alks[0] : alks.slice().sort((x, y) => cmpStr(alphaKey(x), alphaKey(y))).join('');
      const alkSp = same ? alk : alks.slice().sort((x, y) => cmpStr(alphaKey(x), alphaKey(y))).join(' ');
      const names = uniqList(parts.map(p => alk + (/\d/.test(p[0]) ? '-' : '') + p).concat(parts.map(p => alk + ' ' + p), parts.map(p => alkSp + ' ' + p)));
      NOTES.add('buiten');
      return Object.assign({}, ra, { voorkeur: names[0], aanvaard: names.slice(1), triviaal: [], hoofdgroep: 'ester', radicofunctioneel: [], esteralkyl: alk, kind: 'ester' });
    }
    const u = est[0], O = u.atoms[1];
    const alkAtoms = branchAtoms(m, u.oalk, new Set([O]));
    const [alk] = sideName(m, u.oalk, new Set([O]));
    if (alk === null) fail('onbekende alkylgroep ester');
    const { m: acid } = subMol(m, alkAtoms);
    const ra = nameMolecule(acid);
    if (ra.stereo) fail('stereo-ester');
    if (ra.hoofdgroep !== 'zuur') fail('ester met hogere groep');
    const parts = acidTo([ra.voorkeur].concat(ra.aanvaard, ra.triviaal || []), 'ester');
    if (!parts.length) fail('estervorm');
    let names = parts.map(p => alk + (/\d/.test(p[0]) ? '-' : '') + p).concat(parts.map(p => alk + ' ' + p));
    names = uniqList(names);
    const triv = names.filter(x => x.includes('acetaat')), sys = names.filter(x => !x.includes('acetaat'));
    return Object.assign({}, ra, { voorkeur: sys[0], aanvaard: sys.slice(1), triviaal: triv, hoofdgroep: 'ester', radicofunctioneel: [], esteralkyl: alk, esteralk_atoms: [...alkAtoms].map(i => m.orig[i]), kind: 'ester' });
  }
  const zh = units.filter(u => u.cls === 'zuurhalogenide');
  if (zh.length) {
    if (zh.length > 1) fail('meer zuurhalogeniden');
    const u = zh[0];
    const { m: acid } = subMol(m, new Set(), (atoms, map) => { atoms[map[u.atoms[1]]].el = 'O'; atoms[map[u.atoms[1]]].charge = 0; });
    const ra = nameMolecule(acid);
    if (ra.hoofdgroep !== 'zuur' || ra.stereo) fail('zuurhalogenide complex');
    const parts = uniqList(acidTo([ra.voorkeur].concat(ra.aanvaard, ra.triviaal || []), 'halogenide', u.hal));
    const triv = parts.filter(p => p.includes('acetyl') || p.includes('butyryl')), sys = parts.filter(p => !triv.includes(p));
    if (ra.voorkeur === 'ethaanzuur') { const h = { Cl: 'chloride', Br: 'bromide', F: 'fluoride', I: 'jodide' }[u.hal]; if (h) triv.push('azijnzuur' + h); }
    if (!sys.length) fail('zuurhalogenide');
    return Object.assign({}, ra, { voorkeur: sys[0], aanvaard: sys.slice(1), triviaal: triv, hoofdgroep: 'zuurhalogenide', radicofunctioneel: [], kind: 'zuurhalogenide', hal_atom: m.orig[u.atoms[1]] });
  }
  const am = units.filter(u => u.cls === 'amide');
  if (am.length) {
    if (am.length > 1) fail('meer amiden');
    const u = am[0], N = u.atoms[1];
    const nsubs = m.adj[N].filter(j => j !== u.c);
    if (nsubs.length) {
      const pre = []; const rem = new Set();
      for (const c of nsubs) { let [nm, atoms] = sideName(m, c, new Set([N])); if (nm === null) fail('N-groep amide'); if (!RADICO_OK.has(nm) && !'([{'.includes(nm[0]) && /[\d,-]/.test(nm)) nm = wrap(nm); pre.push(nm); atoms.forEach(a => rem.add(a)); }
      const { m: m2 } = subMol(m, rem);
      const ra = nameMolecule(m2);
      const groups = new Map(); pre.forEach(p => groups.set(p, (groups.get(p) || 0) + 1));
      const items = [...groups.entries()].sort((x, y) => cmpStr(alphaKey(x[0]), alphaKey(y[0])));
      const npre = items.map(([nm, c]) => Array(c).fill('N').join(',') + '-' + (c > 1 ? ('([{'.includes(nm[0]) ? KMULT[c] : mult(c)) : '') + nm).join('-');
      let names;
      if (ra.prefixen && ra.prefixen.length) { // N- en gewone voorvoegsels samen alfabetisch: N,3-dimethylbutaanamide, 2-chloor-N-methylpropaanamide
        const rp = ra.r && ra.r.pre; if (!rp || !rp.length) fail('N-amide met voorvoegsels in acyldeel');
        const ps = joinPrefixes(rp), allp = joinPrefixes(rp.concat(...pre.map(nm => [['N', nm]])));
        names = [ra.voorkeur].concat(ra.aanvaard).filter(b => b.startsWith(ps)).map(b => attach(allp, b.slice(ps.length).replace(/^-/, '')));
        if (!names.length) fail('N-amide met voorvoegsels in acyldeel');
      } else names = [ra.voorkeur].concat(ra.aanvaard).map(b => npre + b);
      return Object.assign({}, ra, { voorkeur: names[0], aanvaard: names.slice(1), triviaal: [], radicofunctioneel: [], hoofdgroep: 'amide', namide: true, n_atoms: [...rem].map(i => m.orig[i]), kind: 'amide' });
    }
  }
  if (cls.length === 1 && cls[0] === 'sulfide') {
    const u = units[0], S = u.atoms[0];
    const sides = u.cs.map(c => sideName(m, c, new Set([S]))[0]);
    if (!sides.every(x => RADICO_OK.has(x))) fail('sulfide');
    return { voorkeur: radico(sides, 'sulfide'), aanvaard: [], triviaal: [], radicofunctioneel: [], hoofdgroep: null, stereo: null, r: null, units, prefixen: [], kind: 'sulfide' };
  }
  if (cls.includes('sulfide')) fail('sulfide met andere groepen');
  if (cls.length === 1 && cls[0] === 'disulfide') { // dimethyldisulfide, ethylmethyldisulfide (oxidatie van thiolen met I2)
    const u = units[0], blk = new Set(u.atoms);
    const sides = u.cs.map(c => sideName(m, c, blk)[0]);
    if (!sides.every(x => RADICO_OK.has(x))) fail('disulfide');
    return { voorkeur: radico(sides, 'disulfide'), aanvaard: [], triviaal: [], radicofunctioneel: [], hoofdgroep: null, stereo: null, r: null, units, prefixen: [], kind: 'disulfide' };
  }
  if (cls.includes('disulfide')) fail('disulfide met andere groepen');
  let am2 = units.filter(u => u.cls === 'amine2');
  /* een hogere hoofdgroep (bv. -OH, C=O) → het (sec./tert.) amine wordt voorvoegsel: (methylamino)-, (dimethylamino)- */
  if (am2.length && units.some(u => PRIO_MAP[u.cls] && u.cls !== 'amine' && u.cls !== 'amine2')) {
    units = units.filter(u => u.cls !== 'amine2'); am2 = [];
  }
  if (am2.length) return nameSecAmine(m, units, am2);
  const principal = principalOf(units);
  const isBenz = r => r.length === 6 && r.every(i => m.arom[i] && m.el[i] === 'C');
  const benz = m.rings.filter(isBenz);
  const cyc = m.rings.filter(r => !r.every(i => m.arom[i]));
  let forcedR = null;
  { // ringsystemen met meer dan één ring (gefuseerd, overbrugd, spiro): eigen naamgeving
    const sys = ringSystems(m);
    const poly = sys.filter(x => x.rings.length > 1);
    if (poly.length) {
      if (poly.length > 1) fail('meerdere gefuseerde ringsystemen');
      const P = poly[0];
      let onP = false, onElse = false;
      if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal) {
        if (u.c !== null && (P.atoms.has(u.c) || (principal in RINGSUFFIX && m.adj[u.c].some(j => P.atoms.has(j))))) onP = true; else onElse = true;
      }
      if (!onElse) return namePoly(m, units, principal, P);
      // hoofdgroep elders: het ringsysteem wordt een voorvoegsel (zie complexSubst / polySubst)
      const u0 = units.find(u => PRIO_MAP[u.cls] === principal && !(u.c !== null && (P.atoms.has(u.c) || (principal in RINGSUFFIX && m.adj[u.c].some(j => P.atoms.has(j))))));
      const R = m.rings.find(x => !x.some(a => P.atoms.has(a)) && (x.includes(u0.c) || (principal in RINGSUFFIX && m.adj[u0.c].some(j => x.includes(j)))));
      if (!R) { forcedR = nameChainCore(m, units, principal); forcedR.kind = 'keten'; }
      else if (R.some(i => m.el[i] !== 'C')) return nameHetero(m, units, principal, R);
      else if (R.length === 6 && R.every(i => m.arom[i])) { forcedR = nameBenzene(m, R); forcedR.kind = 'benzeen'; }
      else { forcedR = nameRing(m, units, principal, R); forcedR.kind = 'ring'; }
    }
  }
  const hetR = m.rings.filter(r => r.some(i => m.el[i] !== 'C'));
  if (hetR.length && !forcedR) {
    const cnt = new Map(); m.rings.forEach(rg => rg.forEach(a => cnt.set(a, (cnt.get(a) || 0) + 1)));
    if ([...cnt.values()].some(v => v > 1)) fail('gefuseerde ringen');
    units = units.map(u => u.cls === 'amide' && u.atoms.some(a => m.ringAtom.has(a) && m.el[a] !== 'C') ? { cls: 'keton', c: u.c, atoms: [u.atoms[0]] } : u);
  if (units.some(u => u.atoms.some(a => m.ringAtom.has(a) && m.el[a] !== 'C'))) fail('lacton');
    // stam: ring/keten met de hoofdgroep; zonder hoofdgroep (of hoofdgroep op de heteroring) is de heteroring de stam (IUPAC: heteroring > carbocyclus > keten)
    let host = null, onChain = false;
    if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal) {
      let rg = u.c !== null ? m.rings.find(x => x.includes(u.c)) : null;
      if (!rg && u.c !== null && (principal in RINGSUFFIX)) rg = m.rings.find(x => m.adj[u.c].some(j => x.includes(j)));
      if (!rg) { onChain = true; continue; }
      if (host && host !== rg) fail('hoofdgroepen op verschillende ringen');
      host = rg;
    }
    if (onChain && host) host = null; // hoofdgroep ook op de keten: keten is de stam, de ring-groep wordt voorvoegsel (zoals bij één ring)
    if (!onChain && !host) host = hetR.slice().sort((x, y) => hetRank(m, x) - hetRank(m, y))[0];
    if (host && hetR.includes(host)) return nameHetero(m, units, principal, host);
    // anders: carbocyclus of keten is de stam en de heteroring wordt een voorvoegsel; ga verder met de gewone weg
  }
  const cyc2 = cyc.filter(r => !hetR.includes(r));
  cyc.length = 0; cyc2.forEach(r => cyc.push(r));
  if (!forcedR && m.rings.length > benz.length + cyc.length + hetR.length) fail('ring');
  let r = forcedR;
  if (r) { /* al benoemd: ringsysteem is voorvoegsel */ }
  else if (benz.length + cyc.length > 1) {
    /* meerdere losse (niet-gefuseerde) ringen: de ring of keten met de hoofdgroep is de stam, de andere ringen worden voorvoegsels (fenyl-, cyclohexyl-, …) */
    const cnt = new Map(); m.rings.forEach(rg => rg.forEach(a => cnt.set(a, (cnt.get(a) || 0) + 1)));
    if ([...cnt.values()].some(v => v > 1)) fail('gefuseerde ringen');
    const all = benz.concat(cyc);
    let host = null, onChain = false; const hostCnt = new Map();
    if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal) {
      let rg = u.c !== null ? all.find(x => x.includes(u.c)) : null;
      if (!rg && u.c !== null && (principal in RINGSUFFIX || ['zuur', 'amide', 'nitril', 'aldehyde'].includes(principal))) rg = all.find(x => m.adj[u.c].some(j => x.includes(j)));
      if (!rg) { onChain = true; continue; }
      hostCnt.set(rg, (hostCnt.get(rg) || 0) + 1);
    }
    // ring met de meeste hoofdgroepen is de stam; bij gelijkheid benzeen, dan de grootste ring (IUPAC)
    if (hostCnt.size) host = [...hostCnt.entries()].sort((a, b) => b[1] - a[1] || (benz.includes(b[0]) ? 1 : 0) - (benz.includes(a[0]) ? 1 : 0) || b[0].length - a[0].length)[0][0];
    if (onChain && host) host = null; // hoofdgroep ook op de keten: keten is de stam, de ring-groep wordt voorvoegsel (zoals bij één ring)
    if (onChain) r = chainOr(m, units, principal, () => { const h0 = [...hostCnt.keys()][0] || benz[0] || cyc[0]; return benz.includes(h0) ? Object.assign(nameBenzene(m, h0), { kind: 'benzeen' }) : Object.assign(nameRing(m, units, principal, h0, true), { kind: 'ring' }); });
    else {
      if (!host) host = benz.length ? benz[0] : cyc.slice().sort((x, y) => y.length - x.length)[0];
      if (benz.includes(host)) { r = nameBenzene(m, host); r.kind = 'benzeen'; } else { r = nameRing(m, units, principal, host); r.kind = 'ring'; }
    }
  } else if (benz.length) {
    const ring = benz[0], rs = new Set(ring); let onChain = false;
    if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal && u.c !== null && !rs.has(u.c)) {
      if (['zuur', 'amide', 'nitril', 'aldehyde'].includes(principal) && m.adj[u.c].some(j => rs.has(j))) continue;
      onChain = true;
    }
    if (onChain) r = chainOr(m, units, principal, () => Object.assign(nameBenzene(m, ring), { kind: 'benzeen' })); else { r = nameBenzene(m, ring); r.kind = 'benzeen'; }
  } else if (cyc.length) {
    const ring = cyc[0], rs = new Set(ring); let onChain = false;
    if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal) {
      if (rs.has(u.c)) continue;
      if (principal in RINGSUFFIX && m.adj[u.c].some(j => rs.has(j))) continue;
      onChain = true;
    }
    if (onChain) r = chainOr(m, units, principal, () => Object.assign(nameRing(m, units, principal, ring, true), { kind: 'ring' })); else { r = nameRing(m, units, principal, ring); r.kind = 'ring'; }
  } else { r = nameChainCore(m, units, principal, true); r.kind = 'keten'; }
  const [pref, acc, st] = r.names;
  const res = { voorkeur: pref, aanvaard: acc.slice(), triviaal: [], radicofunctioneel: [], hoofdgroep: principal, stereo: st.length ? st : null, r, units, prefixen: r.pre.map(p => p[1]), kind: r.kind, mol: m };
  if (principal === 'amine' && r.kind === 'keten' && r.pl.length === 1 && !r.enes.length && !r.ynes.length) {
    const root = ROOT[r.n];
    if (r.pl[0] === 1) {
      const HETP = new Set(['fluor', 'chloor', 'broom', 'jood', 'hydroxy', 'mercapto', 'nitro', 'cyano', 'methoxy', 'ethoxy', 'oxo']);
      const hideL = r.n === 1 || (r.n === 2 && r.pre.every(([l, nm]) => l === 2 && HETP.has(nm)));
      const pre = joinPrefixes(r.pre.map(([l, nm]) => [hideL ? null : l, nm]));
      const alk = attach(pre, root + 'ylamine');
      res.aanvaard = [res.voorkeur].concat(res.aanvaard); res.voorkeur = alk;
      if (r.n >= 3 && !r.pre.length) res.aanvaard.push('1-' + root + 'ylamine');
    } else if (r.pl[0] === 2 && !r.pre.length) {
      res.aanvaard.push('2-' + root + 'ylamine');
      if (r.n === 3) res.aanvaard.push('isopropylamine');
      if (r.n === 4) res.aanvaard.push('sec-butylamine');
    }
  }
  if (principal === 'amine' && r.kind === 'keten' && r.pl.length === 1 && r.pl[0] !== 1) {
    const nf = res.aanvaard.filter(a => /aan-\d/.test(a));
    if (nf.length) { res.aanvaard.splice(res.aanvaard.indexOf(nf[0]), 1); res.aanvaard.unshift(res.voorkeur); res.voorkeur = nf[0]; }
  }
  if (principal === 'amine' && r.kind === 'keten' && r.pl.length > 1) {
    const nf = res.aanvaard.filter(a => /aan-\d/.test(a));
    if (nf.length) { res.aanvaard.splice(res.aanvaard.indexOf(nf[0]), 1); res.aanvaard.push(res.voorkeur); res.voorkeur = nf[0]; }
  }
  addRadico(m, units, principal, res);
  return res;
}
function addRadico(m, units, principal, res) {
  const cls = units.map(u => u.cls);
  if (principal === 'keton' && cls.filter(c => c === 'keton').length === 1 && cls.length === 1) {
    const u = units.find(x => x.cls === 'keton'), c = u.c; const sides = [];
    for (const j of m.adj[c]) { if (u.atoms.includes(j)) continue; sides.push(sideName(m, j, new Set([c]))[0]); }
    if (sides.length === 2 && sides.every(s => RADICO_OK.has(s)) && !m.adj[c].some(j => m.ringBond.has(key(c, j)))) res.radicofunctioneel = [radico(sides, 'keton')];
  }
  if (principal === null && cls.length === 1 && cls[0] === 'ether') {
    const u = units[0], O = u.atoms[0]; const sides = u.cs.map(c => sideName(m, c, new Set([O]))[0]);
    if (sides.every(s => RADICO_OK.has(s))) res.radicofunctioneel = [radico(sides, 'ether')];
  }
  if (principal === 'thiol' && cls.length === 1 && cls[0] === 'thiol') {
    const u = units[0], S = u.atoms[0]; const [nm] = sideName(m, u.c, new Set([S]));
    if (RADICO_OK.has(nm)) { const rf = [nm + 'mercaptaan']; if (['propyl', 'butyl', 'pentyl', 'hexyl'].includes(nm)) rf.push('1-' + nm + 'mercaptaan'); if (nm === 'isopropyl') rf.push('2-propylmercaptaan'); if (nm === 'sec-butyl') rf.push('2-butylmercaptaan'); res.radicofunctioneel = rf; }
  }
  if (principal === 'nitril' && cls.length === 1 && cls[0] === 'nitril') {
    const u = units[0]; const cs = m.adj[u.c].filter(j => m.el[j] === 'C');
    if (cs.length === 1) { const [nm] = sideName(m, cs[0], new Set([u.c])); if (RADICO_OK.has(nm)) res.radicofunctioneel = [nm + 'cyanide']; }
  }
}
/* meerdere N, waarvan minstens één met extra koolstofgroepen: de kleine groepen op N worden N-voorvoegsels
   (N1-methyl…), de rest is een gewoon (di)amine: bv. N1-methyl-1,2-ethaandiamine */
function nameMultiAmine(m, units, am2) {
  NOTES.add('buiten');
  if (units.some(u => !['amine', 'amine2', 'halogeen', 'ether', 'nitro'].includes(u.cls))) fail('sec amine met andere groepen');
  const allN = new Set(units.filter(u => u.cls === 'amine' || u.cls === 'amine2').map(u => u.atoms[0]));
  const rem = new Set(), pre = [];
  for (const u of am2) {
    const N = u.atoms[0];
    const sides = u.ncs.map(c => { const atoms = branchAtoms(m, c, new Set([N])); return { c, atoms, nC: [...atoms].filter(a => m.el[a] === 'C').length, hasN: [...atoms].some(a => allN.has(a)) }; });
    const withN = sides.filter(x => x.hasN);
    if (withN.length > 1) fail('N in de keten');
    const keep = withN[0] || sides.slice().sort((a, b) => b.nC - a.nC)[0];
    for (const sd of sides) { if (sd === keep) continue; const [nm] = sideName(m, sd.c, new Set([N])); if (!nm) fail('N-groep'); sd.atoms.forEach(a => rem.add(a)); pre.push({ N, keepC: keep.c, nm }); }
  }
  const { m: m2, map } = subMol(m, rem);
  const rp = nameMolecule(m2);
  if (rp.hoofdgroep !== 'amine') fail('meerdere N');
  const mm = rp.mol || m2, r = rp.r;
  const locOf = c => { if (!r || !r.loc) return null; const i2 = map[c]; const k = mm === m2 ? i2 : (mm.orig || []).indexOf(m2.orig[i2]); return r.loc.get(k); };
  const multiN = allN.size > 1;
  let ls = pre.map(p => multiN ? locOf(p.keepC) : null);
  // symmetrische diamine-keten (bv. 1,2-ethaandiamine): kies de richting die de N-voorvoegsels de laagste nummers geeft
  if (multiN && r && r.n && !(r.pre || []).length && !(r.enes || []).length && !(r.ynes || []).length && ls.every(l => typeof l === 'number')) {
    const pl = numSort(r.pl || []), rev = numSort((r.pl || []).map(l => r.n + 1 - l));
    if (pl.length && pl.join() === rev.join()) { const alt = ls.map(l => r.n + 1 - l); if (lower(alt, ls) < 0) ls = alt; }
  }
  const items = pre.map((p, k) => ['N' + (ls[k] ? ls[k] : ''), p.nm]);
  const byName = new Map(); items.forEach(([l, nm]) => { if (!byName.has(nm)) byName.set(nm, []); byName.get(nm).push(l); });
  const npre = [...byName.entries()].sort((x, y) => cmpStr(alphaKey(x[0]), alphaKey(y[0]))).map(([nm, ls]) => ls.sort().join(',') + '-' + (ls.length > 1 ? (nm[0] === '(' ? KMULT[ls.length] : mult(ls.length)) : '') + nm).join('-');
  const glue = a => npre + (/\d/.test(a[0]) ? '-' : '') + a;
  const names = uniqList([rp.voorkeur].concat(rp.aanvaard).map(glue));
  return Object.assign({}, rp, { voorkeur: names[0], aanvaard: names.slice(1), triviaal: [], radicofunctioneel: [], hoofdgroep: 'amine', stereo: null, kind: 'amine2' });
}
/* ---------- heteroringen (één heteroatoom): Hantzsch-Widman en behouden namen ---------- */
const HETNAME = {
  // [element, grootte, aromatisch] → stamnaam
  'O3s': 'oxiraan', 'O4s': 'oxetaan', 'O5s': 'oxolaan', 'O6s': 'oxaan', 'O7s': 'oxepaan', 'O8s': 'oxocaan',
  'S3s': 'thiiraan', 'S4s': 'thietaan', 'S5s': 'thiolaan', 'S6s': 'thiaan', 'S7s': 'thiepaan', 'S8s': 'thiocaan',
  'N3s': 'aziridine', 'N4s': 'azetidine', 'N5s': 'pyrrolidine', 'N6s': 'piperidine', 'N7s': 'azepaan', 'N8s': 'azocaan',
  'O5a': 'furaan', 'S5a': 'thiofeen', 'N5a': '1H-pyrrool', 'N6a': 'pyridine'
};
const HETTRIV = { oxolaan: 'tetrahydrofuraan (THF)', oxaan: 'tetrahydropyraan', oxiraan: 'ethyleenoxide (epoxide)', '1H-pyrrool': 'pyrrool', '1H-imidazool': 'imidazool', '1H-pyrazool': 'pyrazool', '1,3-oxazool': 'oxazool', '1,2-oxazool': 'isoxazool', '1,3-thiazool': 'thiazool', '1,2-thiazool': 'isothiazool', '1,4-dioxaan': 'dioxaan' };
function hetRank(m, r) { const h = r.filter(i => m.el[i] !== 'C').map(i => m.el[i]); return (h.includes('N') ? 0 : h.includes('O') ? 1 : 2) * 100 - r.length; }
function hetKind(m, ring) {
  const het = ring.filter(i => m.el[i] !== 'C');
  if (het.length === 2) return het2Kind(m, ring, het);
  if (het.length !== 1) fail('meerdere heteroatomen in ring');
  const n = ring.length, X = het[0], el = m.el[X];
  if (m.chg[X] || ((el === 'O' || el === 'S') && m.adj[X].length !== 2) || (el === 'N' && m.adj[X].some(j => !ring.includes(j) && bo(m, X, j) !== 1))) fail('heteroatoom met te veel bindingen');
  const ringBonds = ring.map((a, k) => bo(m, a, ring[(k + 1) % n]));
  const dbl = ringBonds.filter(b => b === 2).length, aro = ringBonds.filter(b => b === 1.5).length;
  let typ = null;
  if (!dbl && !aro && ringBonds.every(b => b === 1)) typ = 's';
  else if ((n === 5 && (dbl === 2 || aro >= 4)) || (n === 6 && el === 'N' && (dbl === 3 || aro === 6))) typ = 'a';
  if (typ === 'a' && el === 'N' && n === 5 && dbl === 2 && m.adj[X].some(j => ring.includes(j) && bo(m, X, j) === 2)) fail('heteroring buiten de lijst');
  if (!typ && !aro && HYDROPARENT[el + n]) { // gedeeltelijk onverzadigd: hydro-voorvoegsels op de volledig onverzadigde stam
    if (ring.some(a => m.adj[a].some(j => !ring.includes(j) && bo(m, a, j) === 2))) fail('gedeeltelijk onverzadigde heteroring met dubbel gebonden groep');
    return { X, el, n, name: HYDROPARENT[el + n], arom: false, partial: true, orders: hetOrders(ring, X) };
  }
  const name = typ && HETNAME[el + n + typ];
  if (!name) fail(typ ? 'heteroring buiten de lijst' : 'gedeeltelijk onverzadigde heteroring');
  return { X, el, n, name, arom: typ === 'a', orders: hetOrders(ring, X) };
}
/* ringen met twee heteroatomen: vaste (behouden of Hantzsch-Widman) namen met vaste nummering */
const HET2 = [
  // [naam, ringgrootte, aromatisch, {positie: element}, NH op positie 1 nodig]
  ['1,3-dioxolaan', 5, 0, { 1: 'O', 3: 'O' }], ['1,3-dioxaan', 6, 0, { 1: 'O', 3: 'O' }], ['1,4-dioxaan', 6, 0, { 1: 'O', 4: 'O' }],
  ['1,3-dithiolaan', 5, 0, { 1: 'S', 3: 'S' }], ['1,3-dithiaan', 6, 0, { 1: 'S', 3: 'S' }], ['1,4-dithiaan', 6, 0, { 1: 'S', 4: 'S' }],
  ['1,3-oxathiolaan', 5, 0, { 1: 'O', 3: 'S' }], ['1,4-oxathiaan', 6, 0, { 1: 'O', 4: 'S' }],
  ['imidazolidine', 5, 0, { 1: 'N', 3: 'N' }], ['piperazine', 6, 0, { 1: 'N', 4: 'N' }], ['hexahydropyrimidine', 6, 0, { 1: 'N', 3: 'N' }],
  ['1,3-oxazolidine', 5, 0, { 1: 'O', 3: 'N' }], ['1,3-oxazinaan', 6, 0, { 1: 'O', 3: 'N' }], ['morfoline', 6, 0, { 1: 'O', 4: 'N' }],
  ['1,3-thiazolidine', 5, 0, { 1: 'S', 3: 'N' }], ['thiomorfoline', 6, 0, { 1: 'S', 4: 'N' }],
  ['1H-imidazool', 5, 1, { 1: 'N', 3: 'N' }, 1], ['1H-pyrazool', 5, 1, { 1: 'N', 2: 'N' }, 1],
  ['1,3-oxazool', 5, 1, { 1: 'O', 3: 'N' }], ['1,2-oxazool', 5, 1, { 1: 'O', 2: 'N' }],
  ['1,3-thiazool', 5, 1, { 1: 'S', 3: 'N' }], ['1,2-thiazool', 5, 1, { 1: 'S', 2: 'N' }],
  ['pyrimidine', 6, 1, { 1: 'N', 3: 'N' }], ['pyrazine', 6, 1, { 1: 'N', 4: 'N' }], ['pyridazine', 6, 1, { 1: 'N', 2: 'N' }]
];
function het2Kind(m, ring, het) {
  const n = ring.length;
  for (const X of het) if (m.chg[X] || ((m.el[X] === 'O' || m.el[X] === 'S') && m.adj[X].length !== 2)) fail('heteroatoom met te veel bindingen');
  const ringBonds = ring.map((a, k) => bo(m, a, ring[(k + 1) % n]));
  const sat = ringBonds.every(b => b === 1), arom = ringBonds.every(b => b === 1.5);
  if (!sat && !arom) fail('gedeeltelijk onverzadigde ring met twee heteroatomen');
  const pyrroleN = i => m.el[i] === 'N' && (m.adj[i].length === 3 || m.H[i] > 0);
  for (const [name, size, ar, pat, nh] of HET2) {
    if (size !== n || !!ar !== arom) continue;
    const orders = [];
    for (const s0 of ring) for (const o of hetOrders(ring, s0)) {
      if (!o.every((a, k) => m.el[a] === (pat[k + 1] || 'C'))) continue;
      if (nh && !pyrroleN(o[0])) continue;
      orders.push(o);
    }
    if (orders.length) return { X: orders[0][0], el: m.el[orders[0][0]], els: het.map(i => m.el[i]).sort(), n, name, arom, orders, two: true };
  }
  fail('heteroring buiten de lijst');
}
/* volledig onverzadigde stam (mancude) voor hydro-namen: 2,3-dihydrofuraan, 3,4-dihydro-2H-pyraan, 1,2,3,6-tetrahydropyridine */
const HYDROPARENT = { O5: 'furaan', S5: 'thiofeen', N5: 'pyrrool', O6: 'pyraan', S6: 'thiopyraan', N6: 'pyridine', O7: 'oxepine', S7: 'thiepine', N7: 'azepine' };
const HYDROMULT = { 2: 'di', 4: 'tetra', 6: 'hexa' };
/* alle schrijfwijzen voor één nummering o (o[0] = heteroatoom): aangeduide waterstof h + hydro-plaatsen */
function hydroOpts(m, hk, o) {
  if (!hk.partial) return [{ h: null, hy: [], ih: '' }];
  const n = o.length, D = new Set();
  for (let k = 0; k < n; k++) if (bo(m, o[k], o[(k + 1) % n]) === 2) D.add(k);
  const noDb = hk.el !== 'N' ? 1 : 0; // O en S hebben nooit een dubbele binding in de ring
  const avail = n - noDb, needH = avail % 2 === 1;
  const res = [];
  for (const h of needH ? o.map((_, k) => k).filter(k => k >= noDb) : [null]) {
    const ex = new Set(); if (noDb) ex.add(0); if (h !== null) ex.add(h);
    // perfecte koppelingen langs de ring op de overige posities
    const M = [];
    (function go(used, edges) {
      const k = [...Array(n).keys()].find(i => !ex.has(i) && !used.has(i));
      if (k === undefined) { M.push(edges.slice()); return; }
      for (const j of [(k + 1) % n, (k - 1 + n) % n]) if (!ex.has(j) && !used.has(j)) { const e = (j === (k + 1) % n) ? k : j; used.add(k); used.add(j); edges.push(e); go(used, edges); edges.pop(); used.delete(k); used.delete(j); }
    })(new Set(), []);
    if (!M.length) continue; // met deze aangeduide waterstof bestaat geen volledig onverzadigde stam
    const inD = new Set(); D.forEach(e => { inD.add(e); inD.add((e + 1) % n); });
    if (h !== null && inD.has(h)) continue;
    const hy = []; for (let k = 0; k < n; k++) if (!ex.has(k) && !inD.has(k)) hy.push(k + 1);
    res.push({ h: h === null ? null : h + 1, hy, ih: h === null ? '' : (h + 1) + 'H-' });
  }
  const seen = new Set(); return res.filter(r => { const k = r.h + '|' + r.hy; if (seen.has(k)) return false; seen.add(k); return true; });
}
function hydroCas(pre, hx) { // 2,3-dihydro-5-methylfuraan: 'hydro' telt alfabetisch als h
  const parts = [[hx.hy.join(','), HYDROMULT[hx.hy.length] + 'hydro', 'hydro']];
  const byName = new Map(); pre.forEach(([l, nm]) => { if (!byName.has(nm)) byName.set(nm, []); byName.get(nm).push(l); });
  for (const [nm, ls] of byName) parts.push([numSort(ls).join(','), (ls.length > 1 ? (nm[0] === '(' || nm[0] === '[' ? KMULT[ls.length] : mult(ls.length)) : '') + nm, alphaKey(nm)]);
  parts.sort((a, b) => cmpStr(a[2], b[2]));
  return parts.map(p => p[0] + '-' + p[1]).join('-');
}
const hydroWord = r => r.hy.length ? r.hy.join(',') + '-' + (HYDROMULT[r.hy.length] || fail('heteroring buiten de lijst')) + 'hydro' + (r.ih ? '-' : '') : '';
function hetBase(name) { // stam voor een achtervoegsel of -yl: oxolaan → oxolan, pyridine → pyridin, thiofeen → thiofen, 1H-pyrrool → pyrrol
  return name.replace(/^1H-/, '').replace(/aan$/, 'an').replace(/een$/, 'en').replace(/ool$/, 'ol').replace(/ine$/, 'in');
}
function hetOrders(ring, X) { const n = ring.length, s0 = ring.indexOf(X); return [1, -1].map(d => Array.from({ length: n }, (_, k) => ring[((s0 + d * k) % n + n) % n])); }
/* heteroring als zijgroep: (oxolan-2-yl), (pyridin-3-yl) */
function hetSubst(m, ring, attach, inF) {
  NOTES.add('buiten');
  const hk = hetKind(m, ring); // gooit een duidelijke reden als de heteroring niet benoemd kan worden
  const rs = new Set(ring), subs = [];
  for (const x of ring) for (const j of m.adj[x]) {
    if (rs.has(j) || !inF.has(j)) continue;
    if (bo(m, x, j) === 2 && m.el[j] === 'O' && !hk.arom) { subs.push([x, 'oxo']); continue; }
    if (bo(m, x, j) !== 1) return null;
    const a = branchAtoms2(m, j, rs, inF); const nm = substName(m, a, j, 1); if (!nm) return null; subs.push([x, nm]);
  }
  const F = []; hk.orders.forEach(o => hydroOpts(m, hk, o).forEach(hx => F.push({ hx, l: o.indexOf(attach) + 1, locs: subs.map(([x, nm]) => [o.indexOf(x) + 1, nm]) })));
  if (!F.length) fail('heteroring buiten de lijst');
  F.sort((a, b) => (a.hx.h || 0) - (b.hx.h || 0) || a.l - b.l || lower(a.hx.hy, b.hx.hy) || lower(a.locs.map(q => q[0]), b.locs.map(q => q[0])));
  const f = F[0];
  const core = hk.partial ? hydroWord(f.hx) + f.hx.ih + hetBase(hk.name) : hetBase(hk.name);
  const jp = subs.length ? joinPrefixes(f.locs) : '';
  return wrap((jp ? jp + (/^\d/.test(core) ? '-' : '') : '') + core + '-' + f.l + '-yl');
}
function nameHetero(m, units, principal, ring) {
  NOTES.add('buiten');
  const hk = hetKind(m, ring), rs = new Set(ring);
  const pu = [], attached = new Set();
  if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal) {
    if (rs.has(u.c) && ['alcohol', 'keton', 'thiol', 'amine'].includes(principal)) pu.push({ u, at: u.c, mode: 'in' });
    else if (principal in RINGSUFFIX && m.adj[u.c].some(j => rs.has(j))) { pu.push({ u, at: m.adj[u.c].find(j => rs.has(j)), mode: 'op' }); attached.add(u.c); u.atoms.forEach(a => attached.add(a)); }
    else fail('hoofdgroep niet op ring');
  }
  if (principal === 'keton' && hk.arom) fail('keton op aromatische ring');
  const puAtoms = new Set(); pu.forEach(p => p.u.atoms.forEach(a => puAtoms.add(a)));
  // voorvoegsels: alles wat aan de ring hangt behalve de hoofdgroep(en)
  const prefs = [];
  for (const x of ring) for (const j of m.adj[x]) {
    if (rs.has(j) || puAtoms.has(j) || attached.has(j)) continue;
    const [nm, atoms] = nameBranch(m, j, x, rs);
    prefs.push([x, nm, atoms]);
  }
  const F = []; hk.orders.forEach(o => { const loc = new Map(o.map((a, i) => [a, i + 1])); hydroOpts(m, hk, o).forEach(hx => F.push({ hx, order: o, loc, pl: numSort(pu.map(p => loc.get(p.at))), pre: prefs.map(([x, nm]) => [loc.get(x), nm]) })); });
  if (!F.length) fail('heteroring buiten de lijst');
  const alphaL = f => f.pre.slice().sort((p, q) => cmpStr(alphaKey(p[1]), alphaKey(q[1])) || p[0] - q[0]).map(p => p[0]);
  F.sort((a, b) => (a.hx.h || 0) - (b.hx.h || 0) || lower(a.pl, b.pl) || lower(a.hx.hy, b.hx.hy) || lower(a.pre.map(p => p[0]), b.pre.map(p => p[0])) || lower(alphaL(a), alphaL(b)));
  const f = F[0];
  let parent = hk.partial ? f.hx.ih + hk.name : hk.name;
  const pre = joinPrefixes(f.pre);
  let suf = '';
  if (pu.length) {
    const word = pu[0].mode === 'op' ? RINGSUFFIX[principal] : SUFFIX[principal];
    const mm = pu.length > 1 ? mult(pu.length) : '';
    const sufw = mm ? 'a' === mm.slice(-1) && /^[aeiou]/.test(word) ? mm + word : mm + word : word;
    const ihp = (parent.match(/^\d+H-/) || [''])[0];
    const base = /^[aeiouy]/.test(sufw) ? hetBase(parent.slice(ihp.length)) : parent.slice(ihp.length);
    parent = ihp + base;
    suf = '-' + f.pl.join(',') + '-' + sufw;
  }
  const hw = hk.partial ? hydroWord(f.hx) : '';
  if (hw) parent = hw + parent;
  let voorkeur = (pre ? attach(pre, parent) : parent) + suf;
  if (pre && /^\d/.test(parent)) voorkeur = pre + '-' + parent + suf; // 1-methyl-1H-pyrrool, 5-methyl-2,3-dihydrofuraan
  const aanv = [];
  if (hw && pre) { // CAS-schrijfwijze: hydro alfabetisch tussen de voorvoegsels
    const cas = hydroCas(f.pre, f.hx), rest = parent.slice(hw.length);
    aanv.push((/^\d/.test(rest) ? cas + '-' + rest : cas + rest) + suf);
  }
  if (HETTRIV[hk.name]) { const tv = HETTRIV[hk.name].replace(/ \(.*\)$/, '');
    if (!pu.length && !pre) aanv.push(tv);
    else if (!hk.partial) { const v = voorkeur.includes(hk.name) ? voorkeur.replace(hk.name, tv) : voorkeur.replace(hetBase(hk.name), hetBase(tv)); if (v !== voorkeur) aanv.push(v.replace(/-(?=[a-z])/g, (x, i) => /\d$/.test(v.slice(0, i)) ? x : '')); } }
  const r = { order: f.order, loc: f.loc, pl: f.pl, enes: [], ynes: [], pre: f.pre, prefs, ring: true, n: ring.length, het: hk, reasons: [], principal, pu: pu.map(p => p.u) };
  return { voorkeur, aanvaard: aanv, triviaal: [], radicofunctioneel: [], hoofdgroep: principal, stereo: null, r, units, prefixen: f.pre.map(p => p[1]), kind: 'heteroring', mol: m };
}
/* ---------- ringsystemen: naftaleen/antraceen/fenantreen (vaste nummering), bicyclo[x.y.z] en spiro[x.y] ---------- */
function ringSystems(m) {
  const out = [];
  for (const r of m.rings) {
    const hit = out.filter(x => r.some(a => x.atoms.has(a)));
    const nw = { rings: [r], atoms: new Set(r) };
    hit.forEach(x => { x.rings.forEach(q => nw.rings.push(q)); x.atoms.forEach(a => nw.atoms.add(a)); out.splice(out.indexOf(x), 1); });
    out.push(nw);
  }
  return out;
}
const FUSED = {
  naftaleen: { lab: ['1', '2', '3', '4', '4a', '5', '6', '7', '8', '8a'], b: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0], [4, 9]], triv: { alcohol: 'naftol', amine: 'naftylamine', zuur: 'naftoëzuur' }, yl: 'naftyl' },
  antraceen: { lab: ['1', '2', '3', '4', '4a', '10', '10a', '5', '6', '7', '8', '8a', '9', '9a'], b: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 13], [13, 0], [4, 5], [5, 6], [6, 11], [11, 12], [12, 13], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11]], triv: {}, yl: 'antryl' },
  fenantreen: { lab: ['1', '2', '3', '4', '4a', '4b', '5', '6', '7', '8', '8a', '9', '10', '10a'], b: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 13], [13, 0], [4, 5], [5, 10], [10, 11], [11, 12], [12, 13], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10]], triv: {}, yl: 'fenantryl' }
};
const labNum = l => parseFloat(l) + (/[a-z]$/.test(l) ? 0.5 : 0) + (/b$/.test(l) ? 0.1 : 0);
function fusedMaps(m, P, tpl) {
  const A = [...P.atoms]; if (A.length !== tpl.lab.length) return [];
  const tadj = tpl.lab.map(() => []); tpl.b.forEach(([x, y]) => { tadj[x].push(y); tadj[y].push(x); });
  const inP = i => P.atoms.has(i); const madj = i => m.adj[i].filter(inP);
  if (tpl.b.length !== P.rings.reduce((s, r) => s, 0) && false) return [];
  const res = []; const map = new Array(tpl.lab.length).fill(-1), used = new Set();
  (function go(k) {
    if (k === tpl.lab.length) { res.push(map.slice()); return; }
    for (const a of A) {
      if (used.has(a) || madj(a).length !== tadj[k].length) continue;
      if (tadj[k].some(t => t < k && !m.adj[a].includes(map[t]))) continue;
      map[k] = a; used.add(a); go(k + 1); used.delete(a); map[k] = -1;
    }
  })(0);
  return res;
}
function polyNumberings(m, P) {
  const A = [...P.atoms];
  if (A.some(i => m.el[i] !== 'C')) fail('heteroatoom in gefuseerde ring');
  const inP = i => P.atoms.has(i);
  const conj = A.every(i => m.adj[i].some(j => inP(j) && (bo(m, i, j) === 2 || bo(m, i, j) === 1.5)));
  if (conj) {
    for (const [name, tpl] of Object.entries(FUSED)) { const maps = fusedMaps(m, P, tpl); if (maps.length) return { kind: 'fused', name, tpl, nums: maps.map(mp => ({ order: mp, lab: tpl.lab })) }; }
    fail('gefuseerd aromatisch systeem buiten de lijst');
  }
  if (A.some(i => m.adj[i].some(j => inP(j) && bo(m, i, j) === 1.5))) fail('gedeeltelijk aromatisch ringsysteem');
  if (P.rings.length !== 2) fail('meer dan twee ringen in één ringsysteem');
  const [r1, r2] = P.rings, shared = r1.filter(a => r2.includes(a));
  const nums = [];
  if (shared.length === 1) { // spiro
    const sp = shared[0];
    const sm = r1.length <= r2.length ? r1 : r2, lg = sm === r1 ? r2 : r1;
    const walk = (ring, start, d) => { const n = ring.length, s0 = ring.indexOf(start); return Array.from({ length: n - 1 }, (_, k) => ring[((s0 + d * (k + 1)) % n + n) % n]); };
    const smalls = r1.length === r2.length ? [r1, r2] : [sm];
    for (const S of smalls) { const L = S === r1 ? r2 : r1; for (const d1 of [1, -1]) for (const d2 of [1, -1]) { const order = walk(S, sp, d1).concat([sp], walk(L, sp, d2)); nums.push({ order, lab: order.map((_, k) => String(k + 1)) }); } }
    return { kind: 'spiro', x: sm.length - 1, y: lg.length - 1, nums };
  }
  // bicyclo: twee bruggenhoofden, drie bruggen
  const deg = a => m.adj[a].filter(inP).length;
  const bh = A.filter(a => deg(a) === 3);
  if (bh.length !== 2) fail('ringsysteem te complex');
  const [h1, h2] = bh;
  const bridges = [];
  for (const s of m.adj[h1].filter(inP)) { if (s === h2) { bridges.push([]); continue; } const path = [s]; let prev = h1, cur = s; while (cur !== h2) { const nx = m.adj[cur].filter(inP).find(j => j !== prev); prev = cur; cur = nx; if (cur !== h2) path.push(cur); if (path.length > 60) fail('ringsysteem te complex'); } bridges.push(path); }
  if (bridges.length !== 3) fail('ringsysteem te complex');
  const sizes = bridges.map(b => b.length).sort((a, b) => b - a);
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].filter(p => p.every((bi, k) => bridges[bi].length === sizes[k]));
  for (const [main, start] of [[h1, h2], [h2, h1]]) for (const p of perms) {
    const fromMain = b => (b.length && m.adj[main].includes(b[0])) ? b.slice() : b.slice().reverse();
    const B0 = fromMain(bridges[p[0]]), B1 = fromMain(bridges[p[1]]).reverse(), B2 = fromMain(bridges[p[2]]);
    const order = [main].concat(B0, [start], B1, B2);
    nums.push({ order, lab: order.map((_, k) => String(k + 1)) });
  }
  return { kind: 'bicyclo', sizes, nums };
}
/* ringsysteem als zijgroep: (naftalen-2-yl), (bicyclo[2.2.1]heptan-2-yl) */
function polySubst(m, P, at0, inF, depth) {
  const info = polyNumberings(m, P);
  const subs = [];
  for (const x of P.atoms) for (const j of m.adj[x]) {
    if (P.atoms.has(j) || !inF.has(j)) continue;
    if (bo(m, x, j) !== 1) { if (m.el[j] === 'O' && bo(m, x, j) === 2 && info.kind !== 'fused') { subs.push([x, 'oxo']); continue; } return null; }
    const a = branchAtoms2(m, j, P.atoms, inF); const nm = substName(m, a, j, depth); if (!nm) return null; subs.push([x, nm]);
  }
  const F = info.nums.map(nu => { const pos = new Map(nu.order.map((a, k) => [a, k])); const L = a => labNum(nu.lab[pos.get(a)]);
    const en = [], yn = []; if (info.kind !== 'fused') for (let k = 0; k < nu.order.length; k++) for (let q = k + 1; q < nu.order.length; q++) { const b = bo(m, nu.order[k], nu.order[q]); if (b === 2 || b === 3) (b === 2 ? en : yn).push(k + 1); }
    return { nu, pos, at: L(at0), atl: nu.lab[pos.get(at0)], un: numSort(en.concat(yn)), en: numSort(en), yn: numSort(yn), pre: subs.map(([x, nm]) => [nu.lab[pos.get(x)], nm, L(x)]) }; });
  F.sort((a, b) => a.at - b.at || lower(a.un, b.un) || lower(a.pre.map(p => p[2]), b.pre.map(p => p[2])));
  const f = F[0], n = P.atoms.size;
  let base;
  if (info.kind === 'fused') base = info.name.replace(/een$/, 'en');
  else {
    const head = info.kind === 'spiro' ? 'spiro[' + info.x + '.' + info.y + ']' : 'bicyclo[' + info.sizes.join('.') + ']';
    if (!ROOT[n]) return null;
    if (!f.un.length) base = head + ROOT[n] + 'an';
    else { const part = (ls, w) => ls.length ? ls.join(',') + '-' + (ls.length > 1 ? mult(ls.length) : '') + w : ''; const a = (f.en.length > 1 || f.yn.length > 1) ? 'a' : ''; const en = part(f.en, 'en'), yn = part(f.yn, 'yn'); base = head + ROOT[n] + a + '-' + (en && yn ? en + '-' + yn : en || yn); }
  }
  const pre = subs.length ? joinPrefixes(f.pre.map(p => [/^\d+$/.test(p[0]) ? +p[0] : p[0], p[1]])) : '';
  return wrap(attach(pre, base) + '-' + f.atl + '-yl');
}
function namePoly(m, units, principal, P) {
  NOTES.add('buiten');
  const info = polyNumberings(m, P);
  const inP = i => P.atoms.has(i);
  const pu = [], attached = new Set();
  if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal) {
    if (inP(u.c) && ['alcohol', 'keton', 'thiol', 'amine'].includes(principal)) pu.push({ u, at: u.c, mode: 'in' });
    else if (principal in RINGSUFFIX && m.adj[u.c].some(inP)) { pu.push({ u, at: m.adj[u.c].find(inP), mode: 'op' }); attached.add(u.c); u.atoms.forEach(a => attached.add(a)); }
    else fail('hoofdgroep niet op ring');
  }
  if (principal === 'keton' && info.kind === 'fused') fail('keton op aromatische ring');
  const puAtoms = new Set(); pu.forEach(p => p.u.atoms.forEach(a => puAtoms.add(a)));
  const prefs = [];
  for (const x of P.atoms) for (const j of m.adj[x]) {
    if (inP(j) || puAtoms.has(j) || attached.has(j)) continue;
    const [nm, atoms] = nameBranch(m, j, x, P.atoms);
    prefs.push([x, nm, atoms]);
  }
  const ev = nu => {
    const pos = new Map(nu.order.map((a, k) => [a, k])), L = a => labNum(nu.lab[pos.get(a)]);
    const en = [], yn = [];
    if (info.kind !== 'fused') for (let k = 0; k < nu.order.length; k++) for (let q = k + 1; q < nu.order.length; q++) { const b = bo(m, nu.order[k], nu.order[q]); if (b === 2 || b === 3) (b === 2 ? en : yn).push(k + 1); }
    return { nu, pos, pl: numSort(pu.map(p => L(p.at))), un: numSort(en.concat(yn)), en: numSort(en), yn: numSort(yn), pre: prefs.map(([x, nm]) => [nu.lab[pos.get(x)], nm, L(x)]) };
  };
  const alphaL = f => f.pre.slice().sort((p, q) => cmpStr(alphaKey(p[1]), alphaKey(q[1])) || p[2] - q[2]).map(p => p[2]);
  const F = info.nums.map(ev).sort((a, b) => lower(a.pl, b.pl) || lower(a.un, b.un) || lower(a.en, b.en) || lower(a.pre.map(p => p[2]), b.pre.map(p => p[2])) || lower(alphaL(a), alphaL(b)));
  const f = F[0];
  const n = P.atoms.size;
  let parent, base;
  if (info.kind === 'fused') { parent = info.name; base = info.name.replace(/een$/, 'en'); }
  else {
    const head = info.kind === 'spiro' ? 'spiro[' + info.x + '.' + info.y + ']' : 'bicyclo[' + info.sizes.join('.') + ']';
    if (!ROOT[n]) fail('stam');
    if (!f.un.length) { parent = head + ROOT[n] + 'aan'; base = head + ROOT[n] + 'an'; }
    else {
      const part = (ls, w) => ls.length ? ls.join(',') + '-' + (ls.length > 1 ? mult(ls.length) : '') + w : '';
      const a = (f.en.length > 1 || f.yn.length > 1) ? 'a' : '';
      const en = part(f.en, 'een'), yn = part(f.yn, 'yn');
      parent = head + ROOT[n] + a + '-' + (en && yn ? en.replace(/een$/, 'en') + '-' + yn : en || yn);
      base = parent.replace(/een$/, 'en');
    }
  }
  const pre = joinPrefixes(f.pre.map(p => [/^\d+$/.test(p[0]) ? +p[0] : p[0], p[1]]));
  let name;
  if (pu.length) {
    const word = pu[0].mode === 'op' ? RINGSUFFIX[principal] : SUFFIX[principal];
    const mm = pu.length > 1 ? mult(pu.length) : '';
    const sufw = mm + word;
    const stem = /^[aeiouy]/.test(sufw) ? base : parent;
    const locs = pu.map(p => f.nu.lab[f.pos.get(p.at)]).sort((a, b) => labNum(a) - labNum(b));
    name = attach(pre, stem) + '-' + locs.join(',') + '-' + sufw;
  } else name = attach(pre, parent);
  const aanv = [];
  if (info.kind === 'fused' && pu.length === 1 && !prefs.length && FUSED[info.name].triv[principal] && pu[0].mode === (principal === 'zuur' ? 'op' : 'in')) aanv.push(f.nu.lab[f.pos.get(pu[0].at)] + '-' + FUSED[info.name].triv[principal]);
  if (info.kind === 'bicyclo' && !pu.length && !prefs.length && !f.un.length && info.sizes.join() === '4,4,0') aanv.push('decahydronaftaleen');
  const r = { order: f.nu.order, loc: new Map(f.nu.order.map((a, k) => [a, /^\d+$/.test(f.nu.lab[k]) ? +f.nu.lab[k] : f.nu.lab[k]])), pl: f.pl, enes: f.en, ynes: f.yn, pre: f.pre.map(p => [p[2], p[1]]), prefs, ring: true, n, poly: info, reasons: [], principal, pu: pu.map(p => p.u) };
  return { voorkeur: name, aanvaard: aanv, triviaal: [], radicofunctioneel: [], hoofdgroep: principal, stereo: null, r, units, prefixen: f.pre.map(p => p[1]), kind: 'polycyclus', mol: m };
}
function nameSecAmine(m, units, am2) {
  if (am2.length > 1 || units.filter(u => u.cls === 'amine' || u.cls === 'amine2').length > 1) return nameMultiAmine(m, units, am2);
  if (units.some(u => PRIO_MAP[u.cls] && u.cls !== 'amine2')) fail('sec amine met andere hoofdgroep');
  if (units.some(u => u.cls !== 'amine2' && u.cls !== 'halogeen' && u.cls !== 'ether' && u.cls !== 'nitro')) fail('sec amine met andere groepen');
  const u = am2[0], N = u.atoms[0];
  const groups = u.ncs.map(c => { const atoms = branchAtoms(m, c, new Set([N])); const [nm] = sideName(m, c, new Set([N])); return [[...atoms].filter(a => m.el[a] === 'C').length, nm, c, atoms]; });
  if (groups.length < 2) fail('N');
  const keys = groups.map(g => g[1]);
  if (keys.every(k => k === keys[0]) && RADICO_OK.has(keys[0])) {
    const name = { 2: 'di', 3: 'tri' }[keys.length] + keys[0] + 'amine';
    return { voorkeur: name, aanvaard: [], triviaal: [], radicofunctioneel: [], hoofdgroep: 'amine', stereo: null, r: null, units, prefixen: [], kind: 'amine2' };
  }
  groups.sort((a, b) => b[0] - a[0]);
  /* stam = langste groep; bij gelijke lengte: de keuze die het amine het laagste plaatsnummer geeft
     (IUPAC: propylamine boven 2-propanamine), daarna alfabetisch */
  const tied = groups.filter(g => g[0] === groups[0][0]);
  let best = null;
  for (const stam of tied) {
    const others = groups.filter(g => g !== stam);
    if (others.some(g => !g[1])) continue;
    const rem = new Set(); others.forEach(g => g[3].forEach(a => rem.add(a)));
    const { m: m2 } = subMol(m, rem);
    let rp; try { rp = nameMolecule(m2); } catch (e) { if (e instanceof Fail && tied.length > 1) continue; throw e; }
    const cnt = new Map(); others.forEach(g => cnt.set(g[1], (cnt.get(g[1]) || 0) + 1));
    const items = [...cnt.entries()].sort((x, y) => cmpStr(alphaKey(x[0]), alphaKey(y[0])));
    const npre = items.map(([nm, c]) => Array(c).fill('N').join(',') + '-' + (c > 1 ? (nm[0] === '(' ? KMULT[c] : mult(c)) : '') + nm).join('-');
    const glue = a => npre + (/\d/.test(a[0]) ? '-' : '') + a;
    let names = [glue(rp.voorkeur)];
    const terminal = rp.voorkeur.endsWith('ylamine');
    if (terminal) {
      const stamPre = rp.r.pre.map(([l, nm]) => [l, nm]);
      if (stamPre.length) { const allp = stamPre.concat(...items.map(([nm, c]) => Array(c).fill(['N', nm]))); names.push(attach(joinPrefixes(allp), ROOT[rp.r.n] + 'ylamine')); }
      for (const a of rp.aanvaard) if (a.endsWith('amine') && !a.endsWith('ylamine') && !a.includes('1-amine') && !/^\d/.test(a)) names.push(npre + a);
      if (!stamPre.length) { names.push(npre + ROOT[rp.r.n] + 'aanamine'); names.push(npre + ROOT[rp.r.n] + 'anamine'); }
    } else for (const a of rp.aanvaard) if (/\d/.test(a)) names.push(glue(a));
    names = uniqList(names);
    const score = [terminal ? 0 : 1, names[0]];
    if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && score[1] < best.score[1])) best = { score, names, rp, others };
  }
  if (!best) fail('N-groep');
  const { names, rp, others } = best;
  return Object.assign({}, rp, { voorkeur: names[0], aanvaard: names.slice(1), triviaal: [], radicofunctioneel: [], hoofdgroep: 'amine', stereo: null, kind: 'amine2', amine_N: m.orig[N], n_groups: others.map(g => [...g[3]].map(i => m.orig[i])) });
}
const METAL = { Na: 'natrium', K: 'kalium' };
function nameSalt(m, frags) {
  const cat = frags.filter(f => f.length === 1 && METAL[m.el[f[0]]]);
  const org = frags.filter(f => !cat.includes(f));
  if (cat.length !== 1 || org.length !== 1) fail('zout');
  const metal = METAL[m.el[cat[0][0]]];
  const neg = org[0].filter(i => m.chg[i] === -1);
  if (neg.length !== 1) fail('lading');
  const sym = m.el[neg[0]];
  const { m: m2 } = subMol(m, new Set(cat[0]), (atoms, map) => { atoms[map[neg[0]]].charge = 0; });
  const rn = nameMolecule(m2);
  let names = [], triv = [], kind;
  if (rn.hoofdgroep === 'zuur') { for (const p of acidTo([rn.voorkeur].concat(rn.aanvaard, rn.triviaal || []), 'zout')) (p.includes('acetaat') ? triv : names).push(metal + p); kind = 'carboxylaat'; }
  else if (rn.hoofdgroep === 'alcohol' && sym === 'O') {
    if (rn.r.benzene) fail('fenolaat');
    if (rn.prefixen.length || rn.r.enes.length || rn.r.ynes.length || (!(rn.r.pl.length === 1 && rn.r.pl[0] === 1) && rn.r.n > 2)) fail('complex alcoholaat');
    names = [metal + rn.voorkeur + 'aat']; const alk = { 1: 'meth', 2: 'eth', 3: 'prop', 4: 'but' }[rn.r.n]; if (alk) triv = [metal + alk + 'oxide']; kind = 'alcoholaat';
  } else if (rn.hoofdgroep === 'thiol') { if (rn.prefixen.length) fail('complex thiolaat'); names = [metal + rn.voorkeur + 'aat'].concat(rn.aanvaard.map(x => metal + x + 'aat')); names.sort((a, b) => (/^[a-z]+\d/.test(a) ? 1 : 0) - (/^[a-z]+\d/.test(b) ? 1 : 0)); kind = 'thiolaat'; }
  else fail('zout soort');
  if (!names.length) fail('zout');
  return Object.assign({}, rn, { voorkeur: names[0], aanvaard: names.slice(1), triviaal: triv, radicofunctioneel: [], zout: kind, kind: 'zout' });
}
function fixPropanon(names) {
  const v = names[0];
  if (/[a-z)](propanon|butanon)$/.test(v) && !/cyclo(propanon|butanon)$/.test(v)) {
    const withloc = names.slice(1).filter(a => /-\d-(propanon|butanon)$/.test(a));
    if (withloc.length) {
      const amb = /(^|[-,])1(,\d)*-(\w*-)?(\w*)(fenyl|benzyl|cyclo\w*yl|vinyl)/.test(v);
      const rest = names.slice(1).filter(a => a !== withloc[0]);
      return [withloc[0]].concat(amb ? [] : [v], rest);
    }
  }
  return names;
}

/* ---------- chemische controle: groepen die niet in de cursus zitten ---------- */
function oddGroups(m) {
  const out = [];
  const el = i => m.el[i];
  m.bonds.forEach(b => {
    const [x, y] = [b.a, b.b], A = el(x), B = el(y), o = b.o;
    const pair = (p, q) => (A === p && B === q) || (A === q && B === p);
    if (o === 2 && pair('C', 'N')) out.push('een C=N-binding (imine)');
    if (o === 2 && pair('C', 'S')) out.push('een C=S-binding');
    if (o === 1.5) return; // binding in een aromatische heteroring (pyrazool, isoxazool, ...)
    const sulfon = i => el(i) === 'S' && m.adj[i].filter(j => el(j) === 'O').length === 3 && m.adj[i].filter(j => el(j) === 'O' && bo(m, i, j) === 2).length === 2 && m.adj[i].length === 4 && m.adj[i].some(j => el(j) === 'C');
    if ((pair('O', 'S')) && (sulfon(x) || sulfon(y))) return; // sulfonzuur op benzeen (L9)
    if (pair('S', 'S') && [x, y].every(i => m.adj[i].length === 2 && m.adj[i].some(j => el(j) === 'C')) && o === 1) return; // disulfide (L7)
    if (pair('N', 'N')) out.push('een N–N-binding');
    if (pair('O', 'O')) out.push('een O–O-binding (peroxide)');
    if (pair('N', 'O') && !(m.chg[x] === 1 || m.chg[y] === 1)) out.push('een N–O-binding');
    if ((pair('S', 'S') || pair('O', 'S') || pair('N', 'S')) ) out.push('een binding tussen twee heteroatomen');
    if (HAL.has(A) && el(y) !== 'C' || HAL.has(B) && el(x) !== 'C') out.push('een halogeen op een heteroatoom');
    if (o === 3 && (A !== 'C' && A !== 'N' || B !== 'C' && B !== 'N')) out.push('een ongewone drievoudige binding');
  });
  for (let i = 0; i < m.n; i++) {
    if (el(i) !== 'C') continue;
    const dbs = m.adj[i].filter(j => bo(m, i, j) === 2);
    if (dbs.length >= 2 && dbs.some(j => el(j) !== 'C')) out.push('twee dubbele bindingen op hetzelfde C (cumuleen met heteroatoom)');
    // enol: OH/NH2/SH op een C=C
    const arring = m.rings.some(r => r.includes(i) && r.every(a => m.adj[a].some(j => m.ringAtom.has(j) && (bo(m, a, j) === 2 || bo(m, a, j) === 1.5))));
    if (!arring && dbs.some(j => el(j) === 'C') && m.adj[i].some(j => bo(m, i, j) === 1 && ['O', 'N', 'S'].includes(el(j)) && m.H[j] > 0 && !(el(j) === 'N' && m.chg[j]))) out.push('een OH-, NH₂- of SH-groep op een C=C (enol: niet stabiel)');
    // twee OH op hetzelfde C
    if (m.adj[i].filter(j => el(j) === 'O' && m.H[j] === 1 && bo(m, i, j) === 1).length >= 2) out.push('twee OH-groepen op hetzelfde C (niet stabiel)');
  }
  return uniqList(out);
}

/* ---------- uitleg (stappenplan, zoals meta.py) ---------- */
const KLASSE_NAAM = { zuur: 'carbonzuur', ester: 'ester', zuurhalogenide: 'zuurhalogenide', amide: 'amide', nitril: 'nitril', aldehyde: 'aldehyde', keton: 'keton', alcohol: 'alcohol', thiol: 'thiol', amine: 'amine', anhydride: 'zuuranhydride' };
const GROEP = { zuur: '–COOH', ester: '–COO–R', zuurhalogenide: '–COX', amide: '–CONH₂', nitril: '–C≡N', aldehyde: '–CHO', keton: 'C=O in de keten', alcohol: '–OH', thiol: '–SH', amine: '–NH₂' };
const DEMOTED = new Set(['hydroxy', 'oxo', 'amino', 'mercapto', 'cyano']);
function uitleg(res) {
  const r = res.r || {}, kind = res.kind, st = [], h = res.hoofdgroep, prefs = res.prefixen || [];
  const tags = new Set((res.units || []).map(u => u.cls));
  const dem = uniqList(prefs).filter(p => DEMOTED.has(p));
  if (kind === 'zout') return ['Stap 1: Het is een zout: metaalion + organisch anion.', 'Stap 2: Benoem eerst de neutrale stof (zuur, alcohol of thiol) en vervang de uitgang: -zuur → -oaat, -ol → -olaat (of alkoxide), -thiol → -thiolaat.', 'Stap 3: Zet de naam van het metaal ervoor, in één woord.', 'Naam: ' + res.voorkeur + '.'];
  if (kind === 'polycyclus') { const P = r.poly; const st3 = [];
    if (P.kind === 'fused') st3.push('Stap 1: Gefuseerde aromatische ringen: de stam is ' + P.name + ' (behouden naam). De nummering ligt vast (1, 2, 3, 4, 4a, …); kies de ligging die de laagste nummers geeft.');
    else if (P.kind === 'spiro') st3.push('Stap 1: Twee ringen delen één C-atoom (spiroverbinding): spiro[' + P.x + '.' + P.y + '] = aantal C in elke ring buiten het spiro-atoom, kleinste eerst; stam naar het totaal aantal C.', 'Stap 2: Nummer in de kleinste ring, beginnend naast het spiro-atoom, dan het spiro-atoom, dan de grote ring.');
    else st3.push('Stap 1: Twee ringen delen twee of meer C-atomen (bicyclisch): bicyclo[' + P.sizes.join('.') + '] = aantal C in elke brug tussen de twee bruggenhoofden, grootste eerst; stam naar het totaal aantal C.', 'Stap 2: Nummer vanaf een bruggenhoofd langs de grootste brug, dan de middelste brug terug, dan de kleinste brug.');
    if (h) st3.push('De hoofdgroep (' + (KLASSE_NAAM[h] || h) + ') krijgt het laagst mogelijke nummer en wordt achtervoegsel.'); if (prefs.length) st3.push('Voorvoegsels alfabetisch met hun plaatsnummer.');
    st3.push('Let op: dit valt buiten het stappenplan van de cursus; dit is de IUPAC-naam.'); st3.push('Naam: ' + res.voorkeur + '.'); return st3; }
  if (kind === 'heteroring' && r.het.two) { const hk = r.het; const st2 = ['Stap 1: De ring bevat twee heteroatomen (' + hk.els.join(' en ') + '): de stamnaam is ' + hk.name + (hk.arom ? ' (aromatische ring)' : ' (verzadigde ring)') + '. Zo\'n ring heeft een vaste naam en een vaste nummering.', 'Stap 2: Het heteroatoom met de hoogste voorrang (O > S > N) krijgt nummer 1' + (/^1H-/.test(hk.name) ? ' (bij ' + hk.name + ' is dat de N met de H of de zijgroep)' : '') + '; de heteroatomen krijgen samen de laagste nummers. Kies daarna de richting die de hoofdgroep en dan de voorvoegsels de laagste nummers geeft.']; if (h) st2.push('Stap 3: De hoofdgroep (' + (KLASSE_NAAM[h] || h) + ') wordt achtervoegsel.'); if (prefs.length) st2.push('Stap ' + (h ? 4 : 3) + ': Voorvoegsels alfabetisch met hun plaatsnummer.'); return st2.concat(['Let op: heteroringen zitten niet in het stappenplan van de cursus; dit is de IUPAC-naam.', 'Naam: ' + res.voorkeur + '.']); }
  if (kind === 'heteroring') { const hk = r.het; const st2 = ['Stap 1: De ring bevat een ' + ({ O: 'O', S: 'S', N: 'N' }[hk.el]) + '-atoom: een heteroring. De stamnaam is ' + hk.name + (hk.partial ? ' (de volledig onverzadigde ring; de verzadigde plaatsen krijg je met hydro-voorvoegsels zoals 2,3-dihydro' + (hk.n % 2 === 0 && hk.el !== 'N' || hk.el === 'N' && hk.n % 2 ? ', en de "aangeduide waterstof" zoals 2H- of 1H- zegt welk C- of N-atoom geen dubbele binding heeft' : '') + ')' : hk.arom ? ' (aromatische ring met een behouden naam)' : ' (Hantzsch-Widman: ' + ({ O: 'oxa', S: 'thia', N: 'aza' }[hk.el]) + ' + ringgrootte ' + hk.n + ')') + '.', (hk.partial ? 'Stap 2: Nummer vanaf het heteroatoom (= 1). Laagste nummers eerst voor de aangeduide waterstof (2H-, 1H-), dan voor de hoofdgroep, dan voor de hydro-plaatsen en pas daarna voor de voorvoegsels. De hydro-voorvoegsels (bv. 2,3-dihydro) komen vlak vóór de stamnaam en tellen niet mee in de alfabetische volgorde.' : 'Stap 2: Nummer vanaf het heteroatoom (= 1), in de richting die de hoofdgroep en daarna de voorvoegsels de laagste nummers geeft.')];
    if (h) st2.push('Stap 3: De hoofdgroep (' + (KLASSE_NAAM[h] || h) + ') wordt achtervoegsel.'); if (prefs.length) st2.push('Stap ' + (h ? 4 : 3) + ': Voorvoegsels alfabetisch met hun plaatsnummer.');
    st2.push('Let op: heteroringen zitten niet in het stappenplan van de cursus; dit is de IUPAC-naam.'); st2.push('Naam: ' + res.voorkeur + '.'); return st2; }
  if (kind === 'disulfide') return ['Stap 1: Twee S-atomen aan elkaar, met aan elke kant een koolstofgroep: disulfide (ontstaat bij milde oxidatie van een thiol, bv. met I₂).', 'Stap 2: Noem de twee alkylgroepen alfabetisch (gelijke groepen: di-) en zet "disulfide" erachter, in één woord.', 'Naam: ' + res.voorkeur + '.'];
  if (kind === 'sulfonzuur') return ['Stap 1: Een –SO₃H-groep op een koolstofketen: sulfonzuur (ontstaat bij sterke oxidatie van een thiol, bv. met HNO₃).', 'Stap 2: Benoem de stof alsof er –SH stond (het thiol) en vervang "thiol" door "sulfonzuur".', 'Naam: ' + res.voorkeur + '.'];
  if (kind === 'sulfide') return ['Stap 1: Een S tussen twee koolstofgroepen: sulfide.', 'Stap 2: Noem de twee alkylgroepen alfabetisch (gelijke groepen: di-) en zet "sulfide" erachter, in één woord.', 'Naam: ' + res.voorkeur + '.'];
  if (kind === 'amine2' && !res.r) return ['Stap 1: N met drie (of twee) gelijke alkylgroepen.', 'Stap 2: Gelijke groepen: di- of tri- + alkyl + amine.', 'Naam: ' + res.voorkeur + '.'];
  if (h) {
    let s = 'Stap 1: De groep met de hoogste prioriteit is ' + (KLASSE_NAAM[h] || h) + ' (' + (GROEP[h] || '') + ')';
    if (kind === 'ester') s += ': naam = alkylgroep op de O + zuurnaam met -oaat';
    else if (kind === 'zuurhalogenide') s += ': naam = zuurnaam met -oyl + halogenide';
    else if (r.benzene && r.base) s += ' → triviale stamnaam ' + r.base;
    else if (r.ring_attached) s += ' op een ring → -' + (RINGSUFFIX[h] || '') + ' (het C van de groep telt niet mee)';
    else s += ' → achtervoegsel -' + (SUFFIX[h] || '');
    s += '.';
    if (dem.length) s += ' Lagere groepen worden voorvoegsel: ' + dem.map(d => d + '-').join(', ') + '.';
    st.push(s);
  } else if (r.benzene) st.push('Stap 1: Geen groep met een achtervoegsel; de benzeenring is de stam' + (r.base ? ' (triviale naam ' + r.base + ')' : ' (benzeen)') + '.');
  else {
    let what = 'koolwaterstof';
    if (tags.has('halogeen')) what = 'halogeenverbinding (halogeen is altijd voorvoegsel)';
    if (tags.has('ether')) what = 'ether (substitutief: alkoxy-alkaan, de langste rest is de stam)';
    if (tags.has('nitro')) what = 'nitroverbinding (nitro- is altijd voorvoegsel)';
    let end = '-aan';
    if (r.enes && r.enes.length && r.ynes && r.ynes.length) end = '-een-yn';
    else if (r.enes && r.enes.length) end = r.enes.length === 1 ? '-een' : r.enes.length === 2 ? '-dieen' : '-trieen';
    else if (r.ynes && r.ynes.length) end = '-yn';
    st.push('Stap 1: Geen groep met een achtervoegsel: ' + what + ' → uitgang ' + end + '.');
  }
  if (r.benzene) st.push('Stap 2: Een benzeenring is nooit deel van een keten: de ring is de stam.');
  else if (r.ring) st.push('Stap 2: De stam is een ring van ' + r.n + ' C → cyclo' + ROOT[r.n] + '-.');
  else if (res.r) {
    const crit = h ? ['bevat de hoofdgroep'] : [];
    if ((r.enes && r.enes.length) || (r.ynes && r.ynes.length)) crit.push('bevat zo veel mogelijk C=C/C≡C');
    crit.push('is de langste');
    const cr = r.criteria;
    if (cr && (r.kandidaten || []).some(c => c[0][0] === cr[0] && c[0][1] === cr[1] && c[0][2] === cr[2] && c[0][3] < cr[3])) crit.push('heeft bij gelijke lengte de meeste vertakkingen');
    st.push('Stap 2: Hoofdketen: ' + r.n + ' C → stam "' + ROOT[r.n] + '". Deze keten ' + crit.join(', ') + '.');
  }
  if (res.r) {
    let rs = r.reasons || [];
    if (r.benzene && r.base) rs = ['de groep van de stamnaam krijgt nummer 1'].concat(rs);
    else if (TERMINAL.has(h) && !r.ring) rs = ['het C van de hoofdgroep is altijd C1'].concat(rs.filter(x => x !== 'hoofdgroep'));
    const txt = { hoofdgroep: 'laagste nummer voor de hoofdgroep', 'meervoudige binding': 'laagste nummers voor de meervoudige bindingen', 'C=C voor C≡C': 'bij gelijkheid krijgt C=C het laagste nummer', 'kleinste som van de plaatsnummers': 'kleinste som van de plaatsnummers van de voorvoegsels', alfabet: 'nog gelijk: het eerste voorvoegsel in het alfabet krijgt het laagste nummer' };
    let rs2 = rs.map(x => txt[x] || x); if (!rs2.length) rs2 = ['beide richtingen geven dezelfde nummers (symmetrisch)'];
    st.push('Stap 3: Nummering: ' + uniqList(rs2).join('; ') + '.');
    if (prefs.length) {
      const u = uniqList(prefs).sort((a, b) => cmpStr(alphaKey(a), alphaKey(b)));
      let s = 'Stap 4: Voorvoegsels alfabetisch: ' + u.join(', ');
      if (prefs.some(p => prefs.filter(q => q === p).length > 1)) s += ' (di-, tri-, … tellen niet mee voor het alfabet)';
      st.push(s + '.');
    }
  }
  if (res.stereo) { const [loc, ez, simple] = res.stereo[0]; st.push('Stereo: rond de C=C op C' + loc + ' liggen de zwaarste groepen ' + (ez === 'Z' ? 'aan dezelfde kant → Z' : 'aan weerszijden → E') + (simple ? ' (= ' + (ez === 'Z' ? 'cis' : 'trans') + ')' : '') + '.'); }
  if (kind === 'ester') st.push('Ester: de alkylgroep op de O (' + res.esteralkyl + ') komt vooraan, het zuurdeel krijgt -oaat; in één woord.');
  if (kind === 'amine2') st.push('Amine: de langste alkylgroep is de stam (…ylamine); de andere groepen op N krijgen N-.');
  if (res.namide) st.push('Amide: groepen op het N-atoom krijgen het plaatsnummer N-.');
  st.push('Naam: ' + res.voorkeur + '.');
  return st;
}

const REDEN = {
  'te veel heteroatomen op C=O': 'Op dit C=O-koolstofatoom zitten twee heteroatomen (O, N of S), zoals in ureum, een carbamaat (urethaan) of een carbonaat. Dat zijn koolzuurderivaten: die hebben een eigen naamgeving die buiten de cursus valt, en de app benoemt ze niet.',
  'dizuur-derivaat': 'Dit is een ester, zout of amide van een zuur met twee of meer COOH-groepen (bv. een diester). Die namen (bv. dimethylbutaandioaat) vallen buiten de cursus en de app benoemt ze niet.',
  'heteroatoom met te veel bindingen': 'Het O- of S-atoom in de ring heeft nog een extra binding. Een neutraal O of S heeft maar twee bindingen; zo’n structuur bestaat niet als gewone stof.',
  'lacton': 'Er zit een C=O naast het heteroatoom in de ring (lacton, lactam of cyclisch anhydride). Die ringen hebben eigen namen buiten de cursus; de app geeft hier geen naam.',
  'meerdere heteroatomen in ring': 'De ring bevat drie of meer heteroatomen (bv. triazool, 1,3,5-triazine). Zulke ringen vallen ver buiten de cursus; de app benoemt ringen met één of twee heteroatomen.',
  'gedeeltelijk onverzadigde ring met twee heteroatomen': 'De ring met twee heteroatomen is gedeeltelijk onverzadigd (bv. 4,5-dihydro-1,3-oxazool). Die hydro-namen vallen ver buiten de cursus; de app benoemt zulke ringen enkel volledig verzadigd (bv. morfoline) of aromatisch (bv. pyrimidine).',
  'gedeeltelijk onverzadigde heteroring': 'Deze kleine heteroring (3, 4 of 8 atomen) is gedeeltelijk onverzadigd. Zo\'n ring is zeer gespannen en de naam (bv. 2H-azirine, 2H-oxeet) vraagt regels die ver buiten de cursus liggen; de app benoemt hydro-heteroringen enkel bij 5, 6 en 7 atomen (bv. 2,3-dihydrofuraan, 3,4-dihydro-2H-pyraan).',
  'gedeeltelijk onverzadigde heteroring met dubbel gebonden groep': 'De gedeeltelijk onverzadigde heteroring draagt een dubbel gebonden groep (bv. C=O). Daarvoor heb je \'toegevoegde waterstof\' nodig, zoals in furan-2(5H)-on. Die regel valt ver buiten de cursus, dus de app geeft hier geen naam.',
  'heteroring buiten de lijst': 'Deze heteroring heeft geen gangbare naam die de app kent (te groot of ongewoon aromatisch).',
  'heterocyclus': 'De ring bevat een ander atoom dan C (heterocyclus). Die heb je in de cursus enkel met triviale namen gezien (furaan, pyridine, …).',
  'meerdere ringen': 'Er staan meerdere ringen in de molecule. Dat zit niet in het stappenplan van de cursus (enkel naftaleen, antraceen, … met triviale naam).',
  'heteroatoom in gefuseerde ring': 'Het ringsysteem met gedeelde atomen bevat een O, N of S (bv. indool, chinoline). Die fusienamen vallen buiten wat de app kan benoemen.',
  'gefuseerd aromatisch systeem buiten de lijst': 'Dit aromatische ringsysteem is geen naftaleen, antraceen of fenantreen; andere fusienamen kent de app niet.',
  'gedeeltelijk aromatisch ringsysteem': 'Een deel van het ringsysteem is aromatisch en een deel niet (bv. tetraline). Die namen (met hydro-voorvoegsels) vallen buiten wat de app kan benoemen.',
  'meer dan twee ringen in één ringsysteem': 'Het ringsysteem heeft meer dan twee ringen (tricyclisch of meer, bv. adamantaan). Die namen vallen buiten wat de app kan benoemen.',
  'ringsysteem te complex': 'Dit ringsysteem is te complex om automatisch te benoemen.',
  'meerdere gefuseerde ringsystemen': 'Er zitten meerdere ringsystemen met gedeelde atomen in de molecule; dat kan de app niet benoemen.',
  'gefuseerde ringen': 'Twee ringen delen hier atomen (gefuseerde of overbrugde ringen, zoals naftaleen of decaline). Die namen volgen aparte IUPAC-regels (von Baeyer, fusienamen) die buiten de cursus vallen; de app geeft enkel de triviale namen uit de cursus.',
  'hoofdgroepen op verschillende ringen': 'De hoofdgroepen zitten op verschillende ringen. Daarvoor heb je ringverzamelingsnamen nodig (bv. 1,1′-bi(cyclohexyl)), die buiten de cursus vallen.',
  'hoofdgroepen op ring en keten': 'De hoofdgroepen zitten zowel op een ring als op een keten. IUPAC lost dat op met conjunctieve namen, die buiten de cursus vallen.',
  'som en eerste verschilpunt geven andere nummering': 'Bij deze molecule geven de cursusregel (kleinste som) en de IUPAC-regel (eerste verschilpunt) een andere nummering. Daarom geeft de app hier bewust geen naam.',
  'som vs eerste verschilpunt (ring)': 'Bij deze molecule geven de cursusregel (kleinste som) en de IUPAC-regel (eerste verschilpunt) een andere nummering. Daarom geeft de app hier bewust geen naam.',
  'gelijkwaardige ketens geven andere naam': 'Er zijn twee even goede hoofdketens die een andere naam geven; het stappenplan van de cursus beslist hier niet.',
  'niet alle hoofdgroepen in één keten': 'De hoofdgroepen liggen niet in één keten. Zo’n molecule zit niet in de cursus.',
  'hoofdgroep niet op open keten': 'De hoofdgroep zit niet op een open keten die de cursus kan benoemen.',
  'twee gelijke basisgroepen op benzeen': 'Er staan twee gelijke groepen met een triviale stamnaam op de benzeenring (bv. twee OH): niet in de cursus.',
  'xyleen niet in cursus': 'Dimethylbenzeen (xyleen) zit niet in de cursus.',
  'bifenyl': 'Twee benzeenringen aan elkaar (bifenyl) zit niet in de cursus.',
  'CHO/CN/COOH als voorvoegsel niet in cursus': 'Op de benzeenring staan twee groepen die elk een stamnaam geven (bv. –COOH en –CHO): niet in de cursus.',
  'onbekende zijketen': 'Een zijgroep kan de app niet benoemen (bv. een zijgroep met een gefuseerde ring of een ongewone binding).',
  'onbekende groep op benzeen': 'Een groep op de benzeenring kan de app niet benoemen (bv. een groep met een gefuseerde ring of een ongewone binding).',
  'handmatig': 'Deze stofklasse (anhydride, ion of quaternair ammonium) benoemt de app enkel als ze in de oefendatabank zit.',
  'meer dan 2 fragmenten': 'Je tekening bestaat uit meer dan twee losse stukken.',
  'twee even lange groepen op N': 'Op het N-atoom staan twee even lange koolstofgroepen. Het stappenplan van de cursus zegt dan niet welke groep de stam is.',
  'meerdere N': 'Er zitten meerdere N-atomen (amines) in de molecule op een manier die de app niet kan benoemen.',
  'N in de keten': 'Een N-atoom zit midden in de koolstofketen tussen twee andere aminegroepen (polyamine). Zo’n structuur benoem je met vervangingsnamen (aza-namen), die buiten de cursus vallen; de app geeft hier geen naam.',
  'stam': 'De hoofdketen is langer dan 30 C: zo lange ketens benoemt de app niet.',
  'meervoudige binding naar zijketen': 'Er hangt een zijketen met een dubbele binding aan de hoofdketen (bv. =CH₂): dat zit niet in de cursus.'
};
C.nameDrawing = function (g, opts) {
  opts = opts || {};
  const p = C.prepare ? C.prepare(g) : g;
  if (!p.atoms.length) return { ok: false, reden: 'Teken eerst een structuur.' };
  if (C.valenceProblems && C.valenceProblems(p).length) return { ok: false, reden: 'Een atoom heeft te veel bindingen.' };
  const m = mkMol(p.atoms, p.bonds);
  heteroAromatize(m);
  m.useStereo = opts.stereo !== false;
  const odd = oddGroups(m);
  if (odd.length && !opts.noChemCheck) {
    const unstable = odd.filter(o => /niet stabiel/.test(o)), other = odd.filter(o => !/niet stabiel/.test(o));
    const reden = unstable.length && !other.length
      ? 'Je tekening bevat ' + unstable.join(', ') + '. Zo’n stof herschikt zich meteen tot een andere stof (bv. een enol wordt een aldehyde of keton), dus het is geen stof die je kunt benoemen. Teken de stabiele vorm.'
      : 'Je tekening bevat ' + odd.join(', ') + '. Zulke stoffen bestaan wel, maar hun naamgeving (imines, hydrazines, peroxiden, …) valt buiten de cursus en buiten wat de app kan benoemen.';
    return { ok: false, reden, code: unstable.length && !other.length ? 'onstabiel' : 'groep buiten de app' };
  }
  let res; NOTES = new Set();
  try { res = nameMolecule(m); }
  catch (e) {
    if (!(e instanceof Fail)) return { ok: false, reden: 'Deze structuur kan de app niet benoemen.', fout: String(e && e.message) };
    const k = Object.keys(REDEN).find(x => e.message === x) || Object.keys(REDEN).find(x => e.message.startsWith(x + ' ') || e.message.startsWith(x + '('));
    return { ok: false, reden: k ? REDEN[k] : 'Deze structuur valt buiten het stappenplan van de cursus (' + e.message + ').', code: e.message };
  }
  let names = uniqList([res.voorkeur].concat(res.aanvaard.filter(a => a !== res.voorkeur)));
  names = fixPropanon(names);
  const out = { ok: true, voorkeur: names[0], aanvaard: names.slice(1), triviaal: res.triviaal || [], radicofunctioneel: res.radicofunctioneel || [], hoofdgroep: res.hoofdgroep, kind: res.kind, stereo: res.stereo ? res.stereo[0][1] : null };
  res.voorkeur = names[0];
  out.uitleg = uitleg(res);
  out.buitenCursus = NOTES.has('buiten') || NOTES.has('somFP') || !!res.gelijkeKetens || /(tridec|tetradec|pentadec|heptadec|nonadec|icos|triacont|docos|tricos)/.test(names[0]);
  if (NOTES.has('somFP')) out.noot = 'Hier geven de cursusregel (kleinste som van de plaatsnummers) en de IUPAC-regel (eerste verschilpunt: vergelijk de nummers één voor één en kies de reeks met het eerste kleinere nummer) een andere nummering. De app volgt de IUPAC-regel. Zo’n molecule komt in de cursusoefeningen niet voor.';
  if (res.gelijkeKetens) out.noot = (out.noot ? out.noot + ' ' : '') + 'Er waren twee even goede hoofdketens; de app koos volgens IUPAC de keten met de laagste plaatsnummers voor de voorvoegsels.';
  if (m.multiStereo) out.noot = 'Er zijn meerdere C=C met E/Z-isomerie: de cursus geeft daar geen regel voor, dus de naam staat zonder E/Z.';
  if (m.stereoUnclear) out.noot = 'Eén C=C is recht getekend: teken de groepen schuin (zigzag) om te zien of het E of Z is. De naam staat zonder E/Z.';
  // nummering voor de tekening (indices van de voorbereide graaf)
  const r = res.r;
  if (r && r.order && r.loc && res.mol === undefined || (r && r.order)) {
    const mm = res.mol || m;
    const plaats = {}; r.loc.forEach((v, k) => { plaats[mm.orig[k]] = v; });
    out.nummering = { keten: r.order.map(i => mm.orig[i]), plaats, subs: (r.prefs || []).map(([x, nm, atoms]) => ({ naam: nm, loc: r.loc.get(x), atomen: [...atoms].map(i => mm.orig[i]) })) };
  }
  return out;
};
C._namer = { smiles, mkMol, nameMolecule, Fail };
})(typeof window !== 'undefined' ? window : globalThis);

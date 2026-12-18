/* namer.js – naamgevingsmotor in de browser (zelfde regels als build/namer.py, cursus OC HOGENT).
   Chem.nameDrawing(graaf, {stereo:true}) → {ok:true, voorkeur, aanvaard[], triviaal[], radicofunctioneel[], uitleg[], hoofdgroep, nummering}
                                            of {ok:false, reden}
   graaf = {atoms:[{el,x,y,charge}], bonds:[{a,b,o}]} zoals de tekenmodule hem geeft. Geen externe bibliotheken. */
(function (G) {
'use strict';
const C = G.Chem || (G.Chem = {});

const ROOT = { 1: 'meth', 2: 'eth', 3: 'prop', 4: 'but', 5: 'pent', 6: 'hex', 7: 'hept', 8: 'oct', 9: 'non', 10: 'dec', 11: 'undec', 12: 'dodec', 16: 'hexadec', 18: 'octadec' };
const MULT = { 1: '', 2: 'di', 3: 'tri', 4: 'tetra', 5: 'penta', 6: 'hexa' };
const PRIO = ['zuur', 'anhydride', 'ester', 'zuurhalogenide', 'amide', 'nitril', 'aldehyde', 'keton', 'alcohol', 'thiol', 'amine'];
class Fail extends Error { }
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
  ['*S', 'mercapto'], ['*OC', 'methoxy'], ['*OCC', 'ethoxy'], ['*OCCC', 'propoxy'], ['*OC(C)C', 'isopropoxy'], ['*OCCCC', 'butoxy'], ['*C#N', 'cyano'], ['*Oc1ccccc1', 'fenoxy']];
const BASES = [['*C(=O)O', 'benzoëzuur', ['benzeencarbonzuur'], 'zuur'], ['*C#N', 'benzonitril', ['benzeencarbonitril'], 'nitril'], ['*C=O', 'benzaldehyde', [], 'aldehyde'],
  ['*O', 'fenol', ['hydroxybenzeen', 'benzenol'], 'alcohol'], ['*N', 'aniline', ['aminobenzeen'], 'amine'], ['*C', 'tolueen', ['methylbenzeen'], null]];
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
function substName(m, atoms, attach) { for (const t of templates().subst) if (fragMatches(m, atoms, attach, t)) return t.name; return null; }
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
      else fail('S');
    }
    if (s === 'N') {
      if (m.arom[i]) fail('aromatische N');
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
const alphaKey = name => name.replace(/sec-/g, '').replace(/tert-/g, '').replace(/N-/g, '');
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
    const mm = locs.length > 1 ? mult(locs.length) : '';
    if (locs.some(l => l === null)) parts.push(mm + nm);
    else {
      const types = new Set(locs.map(l => typeof l)); if (types.size > 1) fail('locant');
      const sorted = types.has('number') ? numSort(locs) : locs.slice().sort();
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

/* ---------- keten ---------- */
function nameChainCore(m, units, principal) {
  const pu = principal ? units.filter(u => PRIO_MAP[u.cls] === principal) : [];
  if (principal === 'amine' && pu.some(u => u.cls === 'amine2')) fail('sec amine in kern');
  const nitrileC = new Set(units.filter(u => u.cls === 'nitril').map(u => u.c));
  const allowed = new Set();
  for (let i = 0; i < m.n; i++) if (m.el[i] === 'C' && !m.ringAtom.has(i)) { if (nitrileC.has(i) && principal !== 'nitril') continue; allowed.add(i); }
  for (const u of pu) if (!allowed.has(u.c)) fail('hoofdgroep niet op open keten');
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
  if (best[0] !== pcSet.length) fail('niet alle hoofdgroepen in één keten');
  const tops = cands.filter(c => tcmp(c[0], best) === 0).map(c => c[1]);
  const uniq = []; const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
  for (const p of tops) if (!uniq.some(q => same(q, p) || same(q, p.slice().reverse()))) uniq.push(p);
  const results = uniq.map(p => numberAndName(m, units, principal, pu, p, false));
  results.forEach(r => { r.names = render(m, r); });
  const names = new Set(results.map(r => r.names[0]));
  if (names.size > 1) fail('gelijkwaardige ketens geven andere naam');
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
  if (mismatch) { strictFP = true; for (let i = 0; i < F.length; i++) if (i !== best && cmp(i, best)[0] < 0) fail('som en eerste verschilpunt geven andere nummering'); }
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
function nameRing(m, units, principal, ring) {
  const rs = new Set(ring); const pu = []; const attached = new Set(); let attachedMode = false;
  if (principal) for (const u of units) {
    if (PRIO_MAP[u.cls] !== principal) continue;
    if (rs.has(u.c) && ['alcohol', 'keton', 'thiol', 'amine'].includes(principal)) pu.push(u);
    else if (principal in RINGSUFFIX && m.adj[u.c].some(j => rs.has(j))) { pu.push(u); attachedMode = true; attached.add(u.c); u.atoms.forEach(a => attached.add(a)); }
    else fail('hoofdgroep niet op ring');
  }
  const r = numberAndName(m, units, principal, pu, ring, true, attachedMode ? attached : null);
  if (attachedMode) r.ring_attached = true;
  r.names = render(m, r);
  return r;
}
function nameBenzene(m, ring) {
  const rs = new Set(ring); const subs = [];
  for (const x of ring) for (const j of m.adj[x]) { if (rs.has(j)) continue; const atoms = branchAtoms(m, j, rs); subs.push([x, j, atoms]); }
  const based = subs.map(([x, j, atoms]) => { const b = baseOf(m, atoms, j); return b ? [b.idx, x, b, atoms] : null; }).filter(Boolean);
  let base = null;
  if (based.length) { const top = Math.min(...based.map(b => b[0])); const tops = based.filter(b => b[0] === top); if (tops.length > 1) fail('twee gelijke basisgroepen op benzeen'); base = tops[0]; }
  const prefs = [];
  for (const [x, j, atoms] of subs) {
    if (base && x === base[1]) continue;
    const b = baseOf(m, atoms, j);
    if (b && b.idx < 3) fail('CHO/CN/COOH als voorvoegsel niet in cursus');
    if (bo(m, x, j) !== 1) fail('meervoudige binding naar zijketen');
    const nm = substName(m, atoms, j);
    if (nm === null) fail('onbekende groep op benzeen');
    if (nm === 'fenyl') fail('bifenyl');
    prefs.push([x, nm, atoms]);
  }
  if (base && base[0] === 5 && prefs.some(p => p[1] === 'methyl')) fail('xyleen niet in cursus');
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
  if (mismatch) { strictFP = true; for (let i = 0; i < F.length; i++) if (i !== best && cmp(i, best)[0] < 0) fail('som vs eerste verschilpunt (ring)'); }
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
  const units = classify(m);
  const cls = units.map(u => u.cls);
  if (['quat', 'anhydride', 'carboxylaat', 'alcoholaat', 'thiolaat'].some(c => cls.includes(c))) fail('handmatig');
  const est = units.filter(u => u.cls === 'ester');
  if (est.length) {
    if (est.length > 1) fail('meer esters');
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
    if (ra.voorkeur === 'ethaanzuur') { const h = { Cl: 'chloride', Br: 'bromide' }[u.hal]; if (!h) fail('zuurhalogenide'); triv.push('azijnzuur' + h); }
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
      for (const c of nsubs) { const [nm, atoms] = sideName(m, c, new Set([N])); if (nm === null || !RADICO_OK.has(nm)) fail('N-groep amide'); pre.push(nm); atoms.forEach(a => rem.add(a)); }
      const { m: m2 } = subMol(m, rem);
      const ra = nameMolecule(m2);
      if (ra.prefixen && ra.prefixen.length) fail('N-amide met voorvoegsels in acyldeel');
      const groups = new Map(); pre.forEach(p => groups.set(p, (groups.get(p) || 0) + 1));
      const items = [...groups.entries()].sort((x, y) => cmpStr(alphaKey(x[0]), alphaKey(y[0])));
      const npre = items.map(([nm, c]) => Array(c).fill('N').join(',') + '-' + (c > 1 ? mult(c) : '') + nm).join('-');
      const names = [ra.voorkeur].concat(ra.aanvaard).map(b => npre + b);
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
  const am2 = units.filter(u => u.cls === 'amine2');
  if (am2.length) return nameSecAmine(m, units, am2);
  const principal = principalOf(units);
  const isBenz = r => r.length === 6 && r.every(i => m.arom[i] && m.el[i] === 'C');
  const benz = m.rings.filter(isBenz);
  const cyc = m.rings.filter(r => !r.every(i => m.arom[i]));
  if (m.rings.some(r => r.some(i => m.el[i] !== 'C'))) fail('heterocyclus');
  if (benz.length + cyc.length > 1) fail('meerdere ringen');
  if (m.rings.length > benz.length + cyc.length) fail('ring');
  let r;
  if (benz.length) {
    const ring = benz[0], rs = new Set(ring); let onChain = false;
    if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal && u.c !== null && !rs.has(u.c)) {
      if (['zuur', 'nitril', 'aldehyde'].includes(principal) && m.adj[u.c].some(j => rs.has(j))) continue;
      onChain = true;
    }
    if (onChain) { r = nameChainCore(m, units, principal); r.kind = 'keten'; } else { r = nameBenzene(m, ring); r.kind = 'benzeen'; }
  } else if (cyc.length) {
    const ring = cyc[0], rs = new Set(ring); let onChain = false;
    if (principal) for (const u of units) if (PRIO_MAP[u.cls] === principal) {
      if (rs.has(u.c)) continue;
      if (principal in RINGSUFFIX && m.adj[u.c].some(j => rs.has(j))) continue;
      onChain = true;
    }
    if (onChain) { r = nameChainCore(m, units, principal); r.kind = 'keten'; } else { r = nameRing(m, units, principal, ring); r.kind = 'ring'; }
  } else { r = nameChainCore(m, units, principal); r.kind = 'keten'; }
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
function nameSecAmine(m, units, am2) {
  if (am2.length > 1 || units.filter(u => u.cls === 'amine' || u.cls === 'amine2').length > 1) fail('meerdere N');
  if (units.some(u => PRIO_MAP[u.cls] && u.cls !== 'amine2')) fail('sec amine met andere hoofdgroep');
  if (units.some(u => u.cls !== 'amine2')) fail('sec amine met andere groepen');
  const u = am2[0], N = u.atoms[0];
  const groups = u.ncs.map(c => { const atoms = branchAtoms(m, c, new Set([N])); const [nm] = sideName(m, c, new Set([N])); return [[...atoms].filter(a => m.el[a] === 'C').length, nm, c, atoms]; });
  if (groups.length < 2) fail('N');
  const keys = groups.map(g => g[1]);
  if (keys.every(k => k === keys[0]) && RADICO_OK.has(keys[0])) {
    const name = { 2: 'di', 3: 'tri' }[keys.length] + keys[0] + 'amine';
    return { voorkeur: name, aanvaard: [], triviaal: [], radicofunctioneel: [], hoofdgroep: 'amine', stereo: null, r: null, units, prefixen: [], kind: 'amine2' };
  }
  groups.sort((a, b) => b[0] - a[0]);
  if (groups.length > 1 && groups[0][0] === groups[1][0]) fail('twee even lange groepen op N');
  const stam = groups[0];
  for (const g of groups.slice(1)) if (!RADICO_OK.has(g[1])) fail('N-groep');
  const rem = new Set(); groups.slice(1).forEach(g => g[3].forEach(a => rem.add(a)));
  const { m: m2 } = subMol(m, rem);
  const rp = nameMolecule(m2);
  if (!rp.voorkeur.endsWith('ylamine')) fail('stam niet als alkylamine');
  const cnt = new Map(); groups.slice(1).forEach(g => cnt.set(g[1], (cnt.get(g[1]) || 0) + 1));
  const items = [...cnt.entries()].sort((x, y) => cmpStr(alphaKey(x[0]), alphaKey(y[0])));
  const npre = items.map(([nm, c]) => Array(c).fill('N').join(',') + '-' + (c > 1 ? mult(c) : '') + nm).join('-');
  let names = [npre + (/\d/.test(rp.voorkeur[0]) ? '-' : '') + rp.voorkeur];
  const stamPre = rp.r.pre.map(([l, nm]) => [l, nm]);
  if (stamPre.length) { const allp = stamPre.concat(...items.map(([nm, c]) => Array(c).fill(['N', nm]))); names.push(attach(joinPrefixes(allp), ROOT[rp.r.n] + 'ylamine')); }
  for (const a of rp.aanvaard) if (a.endsWith('amine') && !a.endsWith('ylamine') && !a.includes('1-amine') && !/^\d/.test(a)) names.push(npre + a);
  if (!stamPre.length) { names.push(npre + ROOT[rp.r.n] + 'aanamine'); names.push(npre + ROOT[rp.r.n] + 'anamine'); }
  names = uniqList(names);
  return Object.assign({}, rp, { voorkeur: names[0], aanvaard: names.slice(1), triviaal: [], radicofunctioneel: [], hoofdgroep: 'amine', stereo: null, kind: 'amine2', amine_N: m.orig[N], n_groups: groups.slice(1).map(g => [...g[3]].map(i => m.orig[i])) });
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
    if (dbs.length >= 2) out.push('twee dubbele bindingen op hetzelfde C (cumuleen)');
    // enol: OH/NH2/SH op een C=C
    if (dbs.some(j => el(j) === 'C') && m.adj[i].some(j => bo(m, i, j) === 1 && ['O', 'N', 'S'].includes(el(j)) && m.H[j] > 0 && !(el(j) === 'N' && m.chg[j]))) out.push('een OH-, NH₂- of SH-groep op een C=C (enol: niet stabiel)');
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
  'heterocyclus': 'De ring bevat een ander atoom dan C (heterocyclus). Die heb je in de cursus enkel met triviale namen gezien (furaan, pyridine, …).',
  'meerdere ringen': 'Er staan meerdere ringen in de molecule. Dat zit niet in het stappenplan van de cursus (enkel naftaleen, antraceen, … met triviale naam).',
  'som en eerste verschilpunt geven andere nummering': 'Bij deze molecule geven de cursusregel (kleinste som) en de IUPAC-regel (eerste verschilpunt) een andere nummering. Daarom geeft de app hier bewust geen naam.',
  'som vs eerste verschilpunt (ring)': 'Bij deze molecule geven de cursusregel (kleinste som) en de IUPAC-regel (eerste verschilpunt) een andere nummering. Daarom geeft de app hier bewust geen naam.',
  'gelijkwaardige ketens geven andere naam': 'Er zijn twee even goede hoofdketens die een andere naam geven; het stappenplan van de cursus beslist hier niet.',
  'niet alle hoofdgroepen in één keten': 'De hoofdgroepen liggen niet in één keten. Zo’n molecule zit niet in de cursus.',
  'hoofdgroep niet op open keten': 'De hoofdgroep zit niet op een open keten die de cursus kan benoemen.',
  'twee gelijke basisgroepen op benzeen': 'Er staan twee gelijke groepen met een triviale stamnaam op de benzeenring (bv. twee OH): niet in de cursus.',
  'xyleen niet in cursus': 'Dimethylbenzeen (xyleen) zit niet in de cursus.',
  'bifenyl': 'Twee benzeenringen aan elkaar (bifenyl) zit niet in de cursus.',
  'CHO/CN/COOH als voorvoegsel niet in cursus': 'Op de benzeenring staan twee groepen die elk een stamnaam geven (bv. –COOH en –CHO): niet in de cursus.',
  'onbekende zijketen': 'Een zijketen heeft geen naam uit de cursus (de cursus kent methyl … octyl, isopropyl, isobutyl, sec- en tert-butyl, vinyl, fenyl, benzyl, cyclohexyl, alkoxy-, halogenen, …).',
  'onbekende groep op benzeen': 'Een groep op de benzeenring heeft geen naam uit de cursus.',
  'handmatig': 'Deze stofklasse (anhydride, ion of quaternair ammonium) benoemt de app enkel als ze in de oefendatabank zit.',
  'meer dan 2 fragmenten': 'Je tekening bestaat uit meer dan twee losse stukken.',
  'twee even lange groepen op N': 'Op het N-atoom staan twee even lange koolstofgroepen. Het stappenplan van de cursus zegt dan niet welke groep de stam is.',
  'meerdere N': 'Er zitten meerdere N-atomen (amines) in de molecule op een manier die niet in de cursus zit.',
  'stam': 'De hoofdketen is langer dan 12 C: die stamnamen kent de cursus niet.',
  'meervoudige binding naar zijketen': 'Er hangt een zijketen met een dubbele binding aan de hoofdketen (bv. =CH₂): dat zit niet in de cursus.'
};
C.nameDrawing = function (g, opts) {
  opts = opts || {};
  const p = C.prepare ? C.prepare(g) : g;
  if (!p.atoms.length) return { ok: false, reden: 'Teken eerst een structuur.' };
  if (C.valenceProblems && C.valenceProblems(p).length) return { ok: false, reden: 'Een atoom heeft te veel bindingen.' };
  const m = mkMol(p.atoms, p.bonds);
  m.useStereo = opts.stereo !== false;
  const odd = oddGroups(m);
  if (odd.length && !opts.noChemCheck) return { ok: false, reden: 'Je tekening bevat ' + odd.join(', ') + '. Zo’n groep zit niet in de cursus, dus de app geeft hier geen naam.' };
  let res;
  try { res = nameMolecule(m); }
  catch (e) {
    if (!(e instanceof Fail)) return { ok: false, reden: 'Deze structuur kan de app niet benoemen.', fout: String(e && e.message) };
    const k = Object.keys(REDEN).find(x => e.message === x || e.message.startsWith(x));
    return { ok: false, reden: k ? REDEN[k] : 'Deze structuur valt buiten het stappenplan van de cursus (' + e.message + ').', code: e.message };
  }
  let names = uniqList([res.voorkeur].concat(res.aanvaard.filter(a => a !== res.voorkeur)));
  names = fixPropanon(names);
  const out = { ok: true, voorkeur: names[0], aanvaard: names.slice(1), triviaal: res.triviaal || [], radicofunctioneel: res.radicofunctioneel || [], hoofdgroep: res.hoofdgroep, kind: res.kind, stereo: res.stereo ? res.stereo[0][1] : null };
  res.voorkeur = names[0];
  out.uitleg = uitleg(res);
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

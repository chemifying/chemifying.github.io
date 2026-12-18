/* chem.js – moleculegraaf, tekenen (SVG), vergelijken van structuren en nakijken van namen.
   Geen externe bibliotheken nodig. Werkt ook in Node (voor de tests). */
(function (G) {
'use strict';
const C = {};

/* ---------------- elementen ---------------- */
const VAL = { C: 4, N: 3, O: 2, S: 2, F: 1, Cl: 1, Br: 1, I: 1, H: 1, Na: 0, K: 0 };
const MASS = { C: 12.011, H: 1.008, N: 14.007, O: 15.999, S: 32.06, F: 18.998, Cl: 35.45, Br: 79.904, I: 126.904, Na: 22.99, K: 39.098 };
C.VAL = VAL;

function implicitH(el, charge, bondSum) {
  let v = VAL[el];
  if (v === undefined) return 0;
  if (el === 'N' && charge === 1) v = 4;
  else if ((el === 'O' || el === 'S') && charge === -1) v = 1;
  else if (el === 'O' && charge === 1) v = 3;
  else if (el === 'C' && charge !== 0) v = 3;
  else if (el === 'Na' || el === 'K') return 0;
  return Math.max(0, v - bondSum);
}
C.implicitH = implicitH;

/* graaf: {atoms:[{el,x,y,charge}], bonds:[{a,b,o}]} */
C.fromRecord = function (rec) {
  return {
    atoms: rec.atomen.map(a => ({ el: a[0], x: a[1], y: a[2], charge: a[3] || 0 })),
    bonds: rec.bindingen.map(b => ({ a: b[0], b: b[1], o: b[2] }))
  };
};

function adjacency(g) {
  const adj = g.atoms.map(() => []);
  g.bonds.forEach((b, i) => { adj[b.a].push({ n: b.b, o: b.o, i }); adj[b.b].push({ n: b.a, o: b.o, i }); });
  return adj;
}
C.adjacency = adjacency;

function bondSums(g) {
  const s = g.atoms.map(() => 0);
  g.bonds.forEach(b => { s[b.a] += b.o; s[b.b] += b.o; });
  return s;
}

/* overtollige valentie → lijst van atoomindices met te veel bindingen */
C.valenceProblems = function (g) {
  const s = bondSums(g), out = [];
  g.atoms.forEach((a, i) => {
    let v = VAL[a.el];
    if (v === undefined) return;
    if (a.el === 'N' && a.charge === 1) v = 4;
    if ((a.el === 'O' || a.el === 'S') && a.charge === -1) v = 1;
    if (a.el === 'O' && a.charge === 1) v = 3;
    if ((a.el === 'Na' || a.el === 'K')) v = 1;
    if (a.el === 'S') v = 6;
    if (s[i] > v) out.push({ i, n: s[i], max: v });
  });
  return out;
};

/* Normaliseer een getekende graaf: expliciete H weg, Na–O binding als ionen, nitro als N+(=O)O-. */
C.normalize = function (g0) {
  const g = { atoms: g0.atoms.map(a => Object.assign({}, a)), bonds: g0.bonds.map(b => Object.assign({}, b)) };
  // ionische binding metaal – O/S → losse ionen
  g.bonds = g.bonds.filter(b => {
    const A = g.atoms[b.a], B = g.atoms[b.b];
    const m = (A.el === 'Na' || A.el === 'K') ? [A, B] : (B.el === 'Na' || B.el === 'K') ? [B, A] : null;
    if (m && b.o === 1) { m[0].charge = 1; m[1].charge = -1; return false; }
    return true;
  });
  // nitro getekend met 5-waardig N (N(=O)=O) → N+(=O)O-
  const adj = adjacency(g);
  g.atoms.forEach((a, i) => {
    if (a.el !== 'N' || a.charge) return;
    const os = adj[i].filter(e => g.atoms[e.n].el === 'O' && e.o === 2);
    if (os.length === 2) { a.charge = 1; g.bonds[os[1].i].o = 1; g.atoms[os[1].n].charge = -1; }
  });
  // expliciete H-atomen verwijderen
  const keep = g.atoms.map((a, i) => a.el !== 'H' || adj[i].length === 0);
  const map = []; let k = 0;
  g.atoms.forEach((a, i) => { map[i] = keep[i] ? k++ : -1; });
  return {
    atoms: g.atoms.filter((a, i) => keep[i]),
    bonds: g.bonds.filter(b => keep[b.a] && keep[b.b]).map(b => ({ a: map[b.a], b: map[b.b], o: b.o }))
  };
};

/* benzeenringen (6 C, afwisselend enkel/dubbel) → bindingsorde 1.5 */
function sixRings(g, adj) {
  const rings = [], seen = new Set();
  const n = g.atoms.length;
  for (let s = 0; s < n; s++) {
    const path = [s];
    (function dfs(u) {
      if (path.length === 6) {
        if (adj[u].some(e => e.n === s)) {
          const key = path.slice().sort((x, y) => x - y).join(',');
          if (!seen.has(key)) { seen.add(key); rings.push(path.slice()); }
        }
        return;
      }
      for (const e of adj[u]) {
        if (e.n > s && !path.includes(e.n)) { path.push(e.n); dfs(e.n); path.pop(); }
      }
    })(s);
  }
  return rings;
}
C.aromatize = function (g) {
  const adj = adjacency(g);
  const order = g.bonds.map(b => b.o);
  for (const r of sixRings(g, adj)) {
    if (!r.every(i => g.atoms[i].el === 'C')) continue;
    const bs = [];
    for (let k = 0; k < 6; k++) {
      const a = r[k], b = r[(k + 1) % 6];
      const e = adj[a].find(x => x.n === b);
      bs.push(e.i);
    }
    const os = bs.map(i => order[i]);
    const alt = (os.every((o, k) => o === (k % 2 ? 1 : 2)) || os.every((o, k) => o === (k % 2 ? 2 : 1)) || os.every(o => o === 1.5));
    if (alt) bs.forEach(i => { order[i] = 1.5; });
  }
  return { atoms: g.atoms, bonds: g.bonds.map((b, i) => ({ a: b.a, b: b.b, o: order[i] })) };
};

C.fragments = function (g) {
  const adj = adjacency(g), comp = g.atoms.map(() => -1);
  let c = 0;
  g.atoms.forEach((a, i) => {
    if (comp[i] >= 0) return;
    const st = [i]; comp[i] = c;
    while (st.length) { const u = st.pop(); adj[u].forEach(e => { if (comp[e.n] < 0) { comp[e.n] = c; st.push(e.n); } }); }
    c++;
  });
  return { count: c, comp };
};

/* brutoformule en molaire massa */
C.composition = function (g) {
  const s = bondSums(g), cnt = {};
  let charge = 0;
  g.atoms.forEach((a, i) => {
    cnt[a.el] = (cnt[a.el] || 0) + 1;
    const h = implicitH(a.el, a.charge, s[i]);
    if (h) cnt.H = (cnt.H || 0) + h;
    charge += a.charge || 0;
  });
  return cnt;
};
C.formula = function (g) {
  const cnt = C.composition(g);
  const keys = Object.keys(cnt).sort((a, b) => (a === 'C' ? -2 : a === 'H' ? -1 : 0) - (b === 'C' ? -2 : b === 'H' ? -1 : 0) || a.localeCompare(b));
  const sub = n => String(n).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
  return keys.map(k => k + (cnt[k] > 1 ? sub(cnt[k]) : '')).join('');
};
C.mass = function (g) {
  const cnt = C.composition(g);
  let m = 0; for (const k in cnt) m += (MASS[k] || 0) * cnt[k];
  return Math.round(m * 100) / 100;
};

/* ---------------- isomorfisme ---------------- */
function invariants(g) {
  const adj = adjacency(g), s = bondSums(g);
  let lab = g.atoms.map((a, i) => a.el + (a.charge || 0) + ':' + adj[i].length + ':' + implicitH(a.el, a.charge, Math.round(s[i])) + ':' + adj[i].map(e => e.o).sort().join(''));
  for (let it = 0; it < 4; it++) {
    lab = lab.map((l, i) => l + '|' + adj[i].map(e => e.o + lab[e.n]).sort().join(','));
    // compacteer
    const dict = {}; let k = 0;
    lab.slice().sort().forEach(x => { if (!(x in dict)) dict[x] = 'a' + (k++); });
    lab = lab.map(x => dict[x]);
  }
  return { lab, adj };
}
/* geeft een afbeelding (index in g1 → index in g2) of null */
C.isomorphism = function (g1, g2) {
  if (g1.atoms.length !== g2.atoms.length || g1.bonds.length !== g2.bonds.length) return null;
  const A = invariants(g1), B = invariants(g2);
  // invarianten moeten als multiset gelijk zijn (op basis van element-signatuur)
  const sig = (g, inv) => { const s = bondSums(g); return g.atoms.map((a, i) => a.el + (a.charge || 0) + ':' + inv.adj[i].length + ':' + implicitH(a.el, a.charge, Math.round(s[i]))); };
  const s1 = sig(g1, A), s2 = sig(g2, B);
  if (s1.slice().sort().join() !== s2.slice().sort().join()) return null;
  // herbereken gezamenlijke labels
  function refine(g, inv, base) {
    let lab = base.slice();
    for (let it = 0; it < 5; it++) lab = lab.map((l, i) => l + '|' + inv.adj[i].map(e => e.o + '-' + lab[e.n]).sort().join(','));
    return lab;
  }
  const L1 = refine(g1, A, s1), L2 = refine(g2, B, s2);
  if (L1.slice().sort().join('#') !== L2.slice().sort().join('#')) return null;
  const n = g1.atoms.length, map = new Array(n).fill(-1), used = new Array(n).fill(false);
  const order = [...Array(n).keys()].sort((x, y) => {
    const cx = L1.filter(l => l === L1[x]).length, cy = L1.filter(l => l === L1[y]).length;
    return cx - cy;
  });
  // BFS-volgorde voor betere snoei
  const ord = [], inO = new Array(n).fill(false);
  for (const s of order) {
    if (inO[s]) continue;
    const q = [s]; inO[s] = true;
    while (q.length) { const u = q.shift(); ord.push(u); A.adj[u].forEach(e => { if (!inO[e.n]) { inO[e.n] = true; q.push(e.n); } }); }
  }
  let steps = 0;
  function ok(u, v) {
    if (L1[u] !== L2[v]) return false;
    for (const e of A.adj[u]) {
      const m = map[e.n];
      if (m >= 0) {
        const f = B.adj[v].find(x => x.n === m);
        if (!f || f.o !== e.o) return false;
      }
    }
    return true;
  }
  function bt(k) {
    if (++steps > 200000) return false;
    if (k === n) return true;
    const u = ord[k];
    for (let v = 0; v < n; v++) {
      if (used[v] || !ok(u, v)) continue;
      map[u] = v; used[v] = true;
      if (bt(k + 1)) return true;
      map[u] = -1; used[v] = false;
    }
    return false;
  }
  return bt(0) ? map : null;
};

/* canonieke vorm voor snelle vergelijking: genormaliseerd + aromatisch */
C.prepare = function (g) { return C.aromatize(C.normalize(g)); };

/* cis/trans van een binding in een getekende graaf: zelfde kant? */
function side(g, p, q, s) {
  const A = g.atoms[p], B = g.atoms[q], S = g.atoms[s];
  return (B.x - A.x) * (S.y - A.y) - (B.y - A.y) * (S.x - A.x);
}
C.stereoRelation = function (g, a, b, ra, rb) {
  const s1 = side(g, a, b, ra), s2 = side(g, a, b, rb);
  if (Math.abs(s1) < 1e-6 || Math.abs(s2) < 1e-6) return null;
  return s1 * s2 > 0 ? 'cis' : 'trans';
};

/* vergelijk een getekende graaf met een databankmolecule.
   geeft {ok, reden, details[]} */
C.compareDrawing = function (drawn, rec, needStereo) {
  const d = C.prepare(drawn), t = C.prepare(C.fromRecord(rec));
  const res = { ok: false, details: [] };
  if (!d.atoms.length) { res.reden = 'leeg'; return res; }
  const vp = C.valenceProblems(d);
  if (vp.length) { res.reden = 'valentie'; res.atoom = vp[0]; return res; }
  const fd = C.fragments(d), ft = C.fragments(t);
  const map = C.isomorphism(t, d);
  if (map) {
    if (needStereo && rec.stereo && rec.stereo.ref) {
      const [a, b, ra, rb, rel] = rec.stereo.ref;
      const mine = C.stereoRelation(d, map[a], map[b], map[ra], map[rb]);
      if (mine && mine !== rel) { res.reden = 'stereo'; res.details.push('Je tekende het ' + (rec.stereo.ez === 'E' ? 'Z' : 'E') + '-isomeer; gevraagd was ' + rec.stereo.ez + '.'); return res; }
      if (!mine) { res.reden = 'stereo'; res.details.push('De C=C staat niet duidelijk getekend: teken de groepen schuin (zigzag) zodat je ziet of ze aan dezelfde kant staan.'); return res; }
    }
    res.ok = true; res.map = map; return res;
  }
  if (fd.count > ft.count) {
    res.reden = 'losse'; res.details.push('Er staan losse stukken in je tekening.');
  }
  // verschil in samenstelling
  const cd = C.composition(d), ct = C.composition(t);
  const els = new Set([...Object.keys(cd), ...Object.keys(ct)]);
  const nm = { C: 'C', H: 'H', O: 'O', N: 'N', S: 'S', Cl: 'Cl', Br: 'Br', I: 'I', F: 'F', Na: 'Na', K: 'K' };
  els.forEach(e => {
    const x = (cd[e] || 0) - (ct[e] || 0);
    if (x > 0) res.details.push('Je hebt ' + x + ' ' + (nm[e] || e) + ' te veel.');
    if (x < 0) res.details.push('Je hebt ' + (-x) + ' ' + (nm[e] || e) + ' te weinig.');
  });
  const gd = C.groups(d), gt = C.groups(t);
  for (const k of new Set([...Object.keys(gd), ...Object.keys(gt)])) {
    const x = (gd[k] || 0) - (gt[k] || 0);
    if (x < 0) res.details.push(k + ' ontbreekt' + (x < -1 ? ' (' + (-x) + '×)' : '') + '.');
    if (x > 0) res.details.push(k + ' is te veel' + (x > 1 ? ' (' + x + '×)' : '') + '.');
  }
  if (!res.details.length || res.details.every(s => /losse/.test(s))) {
    res.details.push('Zelfde atomen en groepen, maar ze staan op een andere plaats (vergelijk de plaatsnummers of de lengte van de hoofdketen).');
    res.reden = res.reden || 'plaats';
  }
  res.reden = res.reden || 'anders';
  return res;
};

/* eenvoudige herkenning van functionele groepen in een graaf (voor feedback en tekenblad) */
C.groups = function (g) {
  const adj = adjacency(g), s = bondSums(g), out = {};
  const add = k => { out[k] = (out[k] || 0) + 1; };
  const at = i => g.atoms[i];
  const H = i => implicitH(at(i).el, at(i).charge, Math.round(s[i]));
  g.atoms.forEach((a, i) => {
    if (a.el === 'C') {
      const dO = adj[i].filter(e => at(e.n).el === 'O' && e.o === 2);
      const sO = adj[i].filter(e => at(e.n).el === 'O' && e.o === 1);
      const sN = adj[i].filter(e => at(e.n).el === 'N' && e.o === 1 && !at(e.n).charge);
      const X = adj[i].filter(e => ['Cl', 'Br', 'F', 'I'].includes(at(e.n).el));
      const tN = adj[i].filter(e => at(e.n).el === 'N' && e.o === 3);
      if (tN.length) add('–C≡N (nitril)');
      if (dO.length) {
        if (sO.length) {
          const o = sO[0].n;
          if (at(o).charge === -1) add('–COO⁻ (carboxylaat)');
          else if (H(o) === 1) add('–COOH (carbonzuur)');
          else {
            const other = adj[o].find(e => e.n !== i);
            if (other && adj[other.n].some(e => at(e.n).el === 'O' && e.o === 2)) add('–CO–O–CO– (anhydride, per C=O)');
            else add('–COO– (ester)');
          }
        } else if (sN.length) add('–CONH– (amide)');
        else if (X.length) add('–COX (zuurhalogenide)');
        else {
          const cs = adj[i].filter(e => at(e.n).el === 'C').length;
          if (cs <= 1 && H(i) >= 1) add('–CHO (aldehyde)'); else add('C=O (keton)');
        }
      } else {
        X.forEach(() => add('halogeen'));
      }
    }
    if (a.el === 'O' && !a.charge) {
      const cs = adj[i].filter(e => at(e.n).el === 'C');
      if (cs.length === 1 && H(i) === 1 && !adj[cs[0].n].some(e => at(e.n).el === 'O' && e.o === 2)) {
        const c = cs[0].n;
        const arom = adj[c].some(e => e.o === 1.5);
        add(arom ? '–OH (fenol)' : '–OH (alcohol)');
      }
      if (cs.length === 2 && cs.every(e => !adj[e.n].some(x => at(x.n).el === 'O' && x.o === 2))) add('–O– (ether)');
    }
    if (a.el === 'S') {
      const cs = adj[i].filter(e => at(e.n).el === 'C');
      if (cs.length === 1) add('–SH (thiol)');
      if (cs.length === 2) add('–S– (sulfide)');
    }
    if (a.el === 'N') {
      const os = adj[i].filter(e => at(e.n).el === 'O');
      if (os.length === 2) { add('–NO₂ (nitro)'); return; }
      if (adj[i].some(e => e.o === 3)) return;
      const cs = adj[i].filter(e => at(e.n).el === 'C');
      if (cs.some(e => adj[e.n].some(x => at(x.n).el === 'O' && x.o === 2))) return;
      if (cs.length === 1) add('–NH₂ (amine)'); else if (cs.length === 2) add('–NH– (amine)'); else if (cs.length === 3) add('N< (amine)');
    }
  });
  const rings = sixRings(g, adj).filter(r => r.every(i => at(i).el === 'C'));
  // aromatische zesring: alle bindingen 1.5, of (gefuseerd, bv. naftaleen) elk atoom heeft een dubbele/aromatische binding in de ring
  const inR = (r, x, y) => r.includes(x) && r.includes(y);
  const benz = rings.filter(r => r.every(i => adj[i].some(e => r.includes(e.n) && (e.o === 1.5 || e.o === 2))) && r.some(i => adj[i].some(e => r.includes(e.n) && e.o === 1.5)));
  const aromBond = b => benz.some(r => inR(r, b.a, b.b)) || benz.some(r => r.includes(b.a)) && benz.some(r => r.includes(b.b)) && rings.some(r => inR(r, b.a, b.b) && r.every(i => adj[i].some(e => r.includes(e.n) && (e.o === 1.5 || e.o === 2))));
  const fusedAr = rings.filter(r => !benz.includes(r) && r.every(i => adj[i].some(e => r.includes(e.n) && (e.o === 1.5 || e.o === 2))) && r.some(i => benz.some(q => q.includes(i))));
  g.bonds.forEach(b => {
    if (at(b.a).el === 'C' && at(b.b).el === 'C') {
      if (b.o === 2 && !benz.concat(fusedAr).some(r => inR(r, b.a, b.b))) add('C=C');
      if (b.o === 3) add('C≡C');
    }
  });
  if (benz.length + fusedAr.length) out['benzeenring'] = benz.length + fusedAr.length;
  return out;
};

/* ---------------- SVG-tekening ---------------- */
const SUBS = s => String(s).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
C.esc = esc;

function labelFor(g, i, adj, sums) {
  const a = g.atoms[i];
  const h = implicitH(a.el, a.charge, sums[i]);
  if (a.el === 'C' && adj[i].length > 0 && !a.charge && !a.label) return null;
  let main = a.el;
  if (a.el === 'C' && adj[i].length === 0) main = 'C';
  const ch = a.charge === 1 ? '⁺' : a.charge === -1 ? '⁻' : '';
  // H links of rechts?
  let left = false;
  if (adj[i].length) {
    const mx = adj[i].reduce((s, e) => s + (g.atoms[e.n].x - a.x), 0);
    left = mx > 0.1;
  }
  const htxt = h ? 'H' + (h > 1 ? SUBS(h) : '') : '';
  return { main, htxt, ch, left };
}

/* opts: {size, numbering:{keten,plaats,hoofd,subs}, color:true, highlightChain:true, guide, pad, scale} */
C.svg = function (g, opts) {
  opts = opts || {};
  const n = g.atoms.length;
  if (!n) return '<svg viewBox="0 0 10 10"></svg>';
  const adj = adjacency(g), sums = bondSums(g);
  const S = opts.scale || 40;
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  g.atoms.forEach(a => { minx = Math.min(minx, a.x); miny = Math.min(miny, a.y); maxx = Math.max(maxx, a.x); maxy = Math.max(maxy, a.y); });
  const pad = opts.pad || 0.9;
  const X = x => (x - minx + pad) * S, Y = y => (y - miny + pad) * S;
  const W = (maxx - minx + 2 * pad) * S, H = (maxy - miny + 2 * pad) * S;
  const num = opts.numbering;
  const colorOf = {};
  const bondColor = {};
  if (num && opts.color) {
    const ket = new Set(num.keten || []);
    (num.subs || []).forEach(s => s.atomen.forEach(i => { colorOf[i] = 'var(--sub,#1b8a3a)'; }));
    (num.hoofd || []).forEach(i => { colorOf[i] = 'var(--hoofd,#c62828)'; });
    g.bonds.forEach((b, k) => {
      if (ket.has(b.a) && ket.has(b.b)) bondColor[k] = 'var(--keten,#1565c0)';
      else if (colorOf[b.a] && colorOf[b.b] && colorOf[b.a] === colorOf[b.b]) bondColor[k] = colorOf[b.a];
      else if ((num.hoofd || []).includes(b.a) && (num.hoofd || []).includes(b.b)) bondColor[k] = 'var(--hoofd,#c62828)';
    });
    // binding tussen keten en hoofdgroep-heteroatoom
    g.bonds.forEach((b, k) => {
      if (bondColor[k]) return;
      const hs = num.hoofd || [];
      if ((hs.includes(b.a) && ket.has(b.b)) || (hs.includes(b.b) && ket.has(b.a))) bondColor[k] = 'var(--hoofd,#c62828)';
      const sa = (num.subs || []).find(s => s.atomen.includes(b.a) || s.atomen.includes(b.b));
      if (!bondColor[k] && sa && (ket.has(b.a) || ket.has(b.b))) bondColor[k] = 'var(--sub,#1b8a3a)';
    });
  }
  const labels = g.atoms.map((a, i) => labelFor(g, i, adj, sums));
  const out = [];
  const sw = opts.stroke || 2;
  const ink = 'var(--molink,#111)';
  // ringcentra voor dubbele bindingen
  const rings = sixOrSmallRings(g, adj);
  function shorten(i, px, py, len) {
    if (!labels[i]) return [px, py];
    return [px, py];
  }
  g.bonds.forEach((b, k) => {
    const A = g.atoms[b.a], B = g.atoms[b.b];
    let x1 = X(A.x), y1 = Y(A.y), x2 = X(B.x), y2 = Y(B.y);
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    const ux = dx / L, uy = dy / L;
    const cut = 0.32 * S;
    if (labels[b.a]) { x1 += ux * cut; y1 += uy * cut; }
    if (labels[b.b]) { x2 -= ux * cut; y2 -= uy * cut; }
    const col = bondColor[k] || ink;
    const w = bondColor[k] ? sw + 1.2 : sw;
    const line = (a1, b1, a2, b2, extra) => out.push(`<line x1="${a1.toFixed(1)}" y1="${b1.toFixed(1)}" x2="${a2.toFixed(1)}" y2="${b2.toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"${extra || ''}/>`);
    const nx = -uy, ny = ux, off = 0.16 * S;
    if (b.o === 1 || b.o === 1.5 && false) line(x1, y1, x2, y2);
    else if (b.o === 2 || b.o === 1.5) {
      // binnenkant bepalen
      let sideSign = 0;
      const ring = rings.find(r => r.includes(b.a) && r.includes(b.b));
      if (ring) {
        const cx = ring.reduce((s, i) => s + X(g.atoms[i].x), 0) / ring.length, cy = ring.reduce((s, i) => s + Y(g.atoms[i].y), 0) / ring.length;
        sideSign = ((cx - x1) * nx + (cy - y1) * ny) > 0 ? 1 : -1;
      } else {
        const others = adj[b.a].filter(e => e.n !== b.b).concat(adj[b.b].filter(e => e.n !== b.a));
        if (others.length && !(labels[b.a] && adj[b.a].length === 1) && !(labels[b.b] && adj[b.b].length === 1)) {
          let sm = 0; others.forEach(e => { const O = g.atoms[e.n]; sm += (X(O.x) - x1) * nx + (Y(O.y) - y1) * ny; });
          sideSign = sm >= 0 ? 1 : -1;
        }
      }
      if (b.o === 1.5) { line(x1, y1, x2, y2); }
      if (sideSign === 0) {
        line(x1 + nx * off / 2, y1 + ny * off / 2, x2 + nx * off / 2, y2 + ny * off / 2);
        line(x1 - nx * off / 2, y1 - ny * off / 2, x2 - nx * off / 2, y2 - ny * off / 2);
      } else {
        if (b.o === 2) line(x1, y1, x2, y2);
        const sh = 0.14 * L;
        const a1 = x1 + ux * (labels[b.a] ? 0 : sh) + nx * off * sideSign, b1 = y1 + uy * (labels[b.a] ? 0 : sh) + ny * off * sideSign;
        const a2 = x2 - ux * (labels[b.b] ? 0 : sh) + nx * off * sideSign, b2 = y2 - uy * (labels[b.b] ? 0 : sh) + ny * off * sideSign;
        line(a1, b1, a2, b2, b.o === 1.5 ? ' stroke-dasharray="4 3"' : '');
      }
    } else if (b.o === 3) {
      line(x1, y1, x2, y2);
      line(x1 + nx * off, y1 + ny * off, x2 + nx * off, y2 + ny * off);
      line(x1 - nx * off, y1 - ny * off, x2 - nx * off, y2 - ny * off);
    }
  });
  const fs = Math.round(S * 0.5);
  labels.forEach((l, i) => {
    if (!l) return;
    const a = g.atoms[i];
    const x = X(a.x), y = Y(a.y);
    const col = colorOf[i] || ink;
    const bad = opts.bad && opts.bad.includes(i);
    let txt;
    const main = `<tspan>${esc(l.main)}</tspan>`;
    const h = l.htxt ? `<tspan>${esc(l.htxt)}</tspan>` : '';
    const ch = l.ch ? `<tspan dy="-${fs * 0.35}" font-size="${fs * 0.75}">${l.ch}</tspan>` : '';
    txt = l.left ? h + main + ch : main + h + ch;
    const anchor = l.htxt ? (l.left ? 'end' : 'start') : 'middle';
    const dxm = l.htxt ? (l.left ? fs * 0.38 : -fs * 0.38) : 0;
    out.push(`<text x="${(x + dxm).toFixed(1)}" y="${(y + fs * 0.36).toFixed(1)}" font-size="${fs}" text-anchor="${anchor}" fill="${bad ? '#d32f2f' : col}" font-family="Inter, Arial, sans-serif" font-weight="${bad ? 700 : 500}">${txt}</text>`);
  });
  if (opts.bad) opts.bad.forEach(i => {
    const a = g.atoms[i];
    out.push(`<circle cx="${X(a.x)}" cy="${Y(a.y)}" r="${S * 0.38}" fill="none" stroke="#d32f2f" stroke-width="2"/><text x="${X(a.x) + S * 0.35}" y="${Y(a.y) - S * 0.3}" font-size="${fs}" fill="#d32f2f" font-weight="700">!</text>`);
  });
  if (num && opts.numbers !== false && num.plaats) {
    Object.entries(num.plaats).forEach(([i, l]) => {
      i = +i; const a = g.atoms[i]; if (!a) return;
      // zet het nummer in de grootste open ruimte tussen de bindingen
      const angs = adj[i].map(e => Math.atan2(g.atoms[e.n].y - a.y, g.atoms[e.n].x - a.x));
      let vx = 0, vy = -1, L = 1, best = -1;
      for (let k = 0; k < 24; k++) {
        const t = -Math.PI / 2 + k * Math.PI / 12;
        let dmin = Math.PI;
        angs.forEach(b => { let d = Math.abs(t - b) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; dmin = Math.min(dmin, d); });
        const sc = dmin - (k % 6 ? 0.02 : 0);
        if (sc > best + 1e-6) { best = sc; vx = Math.cos(t); vy = Math.sin(t); }
      }
      const off = labels[i] ? 0.72 : 0.5;
      const px = X(a.x) + vx / L * S * off, py = Y(a.y) + vy / L * S * off;
      out.push(`<text x="${px.toFixed(1)}" y="${(py + fs * 0.3).toFixed(1)}" font-size="${Math.round(fs * 0.72)}" text-anchor="middle" fill="var(--nummer,#666)" font-family="Inter, Arial, sans-serif" font-weight="700">${l}</text>`);
    });
  }
  const w = opts.width ? ` width="${opts.width}"` : '';
  return `<svg class="mol" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}"${w} role="img" aria-label="${esc(opts.label || 'structuurformule')}">${out.join('')}</svg>`;
};
function sixOrSmallRings(g, adj) {
  // kleine ringen (3–8) voor de positie van dubbele bindingen
  const rings = [], seen = new Set(), n = g.atoms.length;
  for (let s = 0; s < n; s++) {
    const path = [s];
    (function dfs(u) {
      if (path.length > 8) return;
      for (const e of adj[u]) {
        if (e.n === s && path.length >= 3) {
          const key = path.slice().sort((x, y) => x - y).join(',');
          if (!seen.has(key)) { seen.add(key); rings.push(path.slice()); }
        } else if (e.n > s && !path.includes(e.n)) { path.push(e.n); dfs(e.n); path.pop(); }
      }
    })(s);
  }
  return rings.filter(r => r.length <= 8);
}

/* halfstructuurformule (enkel voor moleculen met een open keten) */
C.condensed = function (g, num) {
  if (!num || !num.keten || num.keten.length < 1) return null;
  const adj = adjacency(g), sums = bondSums(g);
  const ket = num.keten;
  const ketSet = new Set(ket);
  const rings = sixOrSmallRings(g, adj);
  if (rings.some(r => r.some(i => ketSet.has(i)))) return null;
  function atomTxt(i, from) {
    const a = g.atoms[i];
    const h = implicitH(a.el, a.charge, sums[i]);
    return a.el + (h ? 'H' + (h > 1 ? SUBS(h) : '') : '') + (a.charge === 1 ? '⁺' : a.charge === -1 ? '⁻' : '');
  }
  function sub(i, from) {
    // tekst voor een zijtak die begint bij i
    const kids = adj[i].filter(e => e.n !== from);
    if (rings.some(r => r.includes(i))) return 'C₆H₅';
    let t = atomTxt(i);
    const bo = adj[i].find(e => e.n === from);
    kids.forEach(e => {
      const k = sub(e.n, i);
      if (e.o === 2 && g.atoms[e.n].el === 'O' && adj[e.n].length === 1) t += '(=O)';
      else if (e.o === 3 && g.atoms[e.n].el === 'N') t += '≡N';
      else if (adj[e.n].length === 1) t += (e.o === 2 ? '=' : '') + k;
      else t += '(' + (e.o === 2 ? '=' : '') + k + ')';
    });
    return t;
  }
  let s = '';
  ket.forEach((i, k) => {
    let t = atomTxt(i);
    adj[i].forEach(e => {
      if (ketSet.has(e.n)) return;
      const a = g.atoms[e.n];
      if (e.o === 2 && a.el === 'O' && adj[e.n].length === 1) { t += (k === 0 || k === ket.length - 1) && false ? '' : ''; t = t.replace(/^(C)(H?.?)$/, '$1$2'); t += '=O'; return; }
      if (e.o === 3 && a.el === 'N') { t += '≡N'; return; }
      t += '(' + (e.o === 2 ? '=' : '') + sub(e.n, i) + ')';
    });
    if (k > 0) {
      const e = adj[ket[k - 1]].find(x => x.n === i);
      s += e.o === 2 ? '=' : e.o === 3 ? '≡' : '–';
    }
    s += t;
  });
  s = s.replace(/\(=O\)$/, '');
  // eindstandige groepen leesbaar maken
  s = s.replace(/C=O\(OH\)/g, 'COOH').replace(/CH=O(?=$|–)/g, 'CHO').replace(/^O=CH–/, 'OHC–');
  s = s.replace(/C=O\(O⁻\)/g, 'COO⁻');
  return s;
};

/* ---------------- namen nakijken ---------------- */
const DEACC = s => s.replace(/[ëè]/g, 'e').replace(/[ïì]/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u');
C.deacc = DEACC;
C.basicNorm = function (s) {
  return String(s || '').toLowerCase()
    .replace(/[\u2010\u2011\u2012\u2013\u2014\u2212\u2015]/g, '-')
    .replace(/[，‚]/g, ',').replace(/[’‘`´]/g, "'").replace(/[“”„]/g, '"')
    .replace(/\s+/g, ' ').trim()
    .replace(/\s*-\s*/g, '-').replace(/\s*,\s*/g, ',').replace(/\(\s*/g, '(').replace(/\s*\)/g, ')');
};
const loose = s => DEACC(s).replace(/[\s,\-()]/g, '');
const nospace = s => s.replace(/\s/g, '');
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  const d = [];
  for (let i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
C.lev = lev;

C.FOUTTYPES = {
  hoofdketen: 'Verkeerde stam of hoofdketen',
  nummering: 'Verkeerde nummering',
  vergeten: 'Plaatsnummer vergeten',
  overbodig: 'Overbodig plaatsnummer',
  volgorde: 'Voorvoegsels niet alfabetisch',
  telwoord: 'Telwoord vergeten of fout',
  uitgang: 'Verkeerde uitgang',
  hoofdgroep: 'Verkeerde hoofdgroep',
  substituent: 'Substituent vergeten of te veel',
  stereo: 'Z/E of cis/trans fout of vergeten',
  omp: 'o/m/p fout',
  ring: 'Nummering rond de ring niet de kortste weg',
  vorm: 'Schrijfwijze (komma, streepje, aan elkaar)',
  andere: 'Naam van een andere molecule',
  onbekend: 'Niet automatisch te bepalen'
};
C.FOUTREGEL = { hoofdketen: 'hoofdketen', nummering: 'nummering', vergeten: 'schrijfwijze', overbodig: 'schrijfwijze', volgorde: 'alfabet', telwoord: 'alfabet',
  uitgang: 'prioriteit', hoofdgroep: 'prioriteit', substituent: 'stappenplan', stereo: 'stereo', omp: 'aromaten', ring: 'aromaten', vorm: 'schrijfwijze', andere: 'stappenplan', onbekend: 'stappenplan' };

const STEREO_RE = /^(\((e|z)\)-|(e|z)-|cis-|trans-)/;
const MULTS = /(di|tri|tetra|penta)(?=[a-z])/g;
const ROOTS = ['meth', 'eth', 'prop', 'but', 'pent', 'hex', 'hept', 'oct', 'non', 'dec'];
const ENDINGS = ['carbonzuur', 'dizuur', 'zuur', 'carbonitril', 'dinitril', 'nitril', 'carbonamide', 'amide', 'diamine', 'amine', 'oylchloride', 'oylbromide', 'oaat', 'dithiol', 'thiol', 'triol', 'diol', 'ol', 'dial', 'al', 'dion', 'on', 'ether', 'keton', 'sulfide', 'mercaptaan', 'cyanide', 'anhydride', 'aan', 'een', 'yn', 'benzeen', 'fenol', 'tolueen', 'aniline'];
function ending(s) { const L = loose(s); for (const e of ENDINGS) if (L.endsWith(e)) return e; return ''; }
function letters(s) { return loose(s).replace(/\d/g, '').replace(STEREO_RE, ''); }
function digits(s) { return (s.match(/\d+/g) || []).join(','); }

/* diagnose van een foute naam t.o.v. de juiste namen van mol */
C.diagnose = function (ans, mol, index) {
  const a = C.basicNorm(ans);
  const A = DEACC(a);
  // naam van een andere molecule?
  if (index) {
    const hit = index[A] || index[loose(a)];
    if (hit && hit !== mol.id) return { type: 'andere', other: hit };
  }
  for (const f of mol.fouteNamen || []) {
    if (DEACC(C.basicNorm(f.naam)) === A) return { type: f.fouttype, uitleg: f.uitleg };
  }
  const cands = [mol.namen.voorkeur].concat(mol.namen.aanvaard || []).map(x => C.basicNorm(x));
  // kies de best passende juiste naam (meeste gemeenschappelijke letters)
  let best = cands[0], bd = 1e9;
  cands.forEach(c => { const d = Math.abs(letters(c).length - letters(a).length) + (digits(c) === digits(a) ? 0 : 1) + (ending(c) === ending(a) ? 0 : 3); if (d < bd) { bd = d; best = c; } });
  const c = best;
  const sa = (a.match(STEREO_RE) || [''])[0], sc = (c.match(STEREO_RE) || [''])[0];
  if (a.replace(STEREO_RE, '') === c.replace(STEREO_RE, '') && sa !== sc) return { type: 'stereo' };
  if (/^[omp]-/.test(a) && cands.some(x => /^[omp]-/.test(x) && x.slice(1) === a.slice(1))) return { type: 'omp' };
  const la = letters(a), lc = letters(c);
  if (la === lc) {
    const da = digits(a.replace(STEREO_RE, '')).split(',').filter(Boolean), dc = digits(c.replace(STEREO_RE, '')).split(',').filter(Boolean);
    if (da.length < dc.length) return { type: 'vergeten' };
    if (da.length > dc.length) return { type: 'overbodig' };
    if (/benzeen|fenol|tolueen|aniline|zuur|aldehyde|nitril/.test(lc) && mol.tags.some(t => t.startsWith('benzeen'))) return { type: 'ring' };
    return { type: 'nummering' };
  }
  if (la.split('').sort().join('') === lc.split('').sort().join('')) return { type: 'volgorde' };
  if (la.replace(MULTS, '') === lc.replace(MULTS, '')) return { type: 'telwoord' };
  const ea = ending(a), ec = ending(c);
  if (ea && ec && ea !== ec) {
    const hg = { zuur: 1, dizuur: 1, carbonzuur: 1, oaat: 1, oylchloride: 1, oylbromide: 1, amide: 1, nitril: 1, al: 1, on: 1, ol: 1, thiol: 1, amine: 1 };
    if (hg[ea] && hg[ec] && la.replace(ea, '') !== lc.replace(ec, '')) return { type: 'hoofdgroep' };
    return { type: 'uitgang' };
  }
  // stam (aantal C)
  const root = s => { const L = letters(s).replace(new RegExp(ending(s) + '$'), ''); for (const r of ROOTS.slice().reverse()) { if (L.endsWith(r) || L.endsWith(r + 'a') || L.endsWith(r + 'aan') || L.endsWith(r + 'an') || L.endsWith(r + 'een') || L.endsWith(r + 'en') || L.endsWith(r + 'yn')) return r; } return ''; };
  const ra = root(a), rc = root(c);
  if (ra && rc && ra !== rc) return { type: 'hoofdketen' };
  if (lc.includes(la) || la.includes(lc)) return { type: 'substituent' };
  return { type: 'onbekend' };
};

/* nakijken van een getypte naam.
   ctx: {strengheid:'streng'|'normaal'|'mild', triviaal:bool, radico:bool, systematisch:bool, index} */
C.checkName = function (ans, mol, ctx) {
  ctx = ctx || {};
  const mode = ctx.strengheid || 'normaal';
  const raw = C.basicNorm(ans);
  if (!raw) return { status: 'leeg' };
  const N = mol.namen;
  const sys = [N.voorkeur].concat(N.aanvaard || []);
  const triv = N.triviaal || [], rad = N.radicofunctioneel || [];
  const eq = (x, y) => mode === 'streng' ? C.basicNorm(x) === y : DEACC(C.basicNorm(x)) === DEACC(y);
  const all = sys.concat(triv).concat(rad);
  const ook = n => all.filter(x => C.basicNorm(x) !== C.basicNorm(n));
  for (const s of sys) if (eq(s, raw)) return { status: 'juist', naam: s, ook: ook(s) };
  for (const s of triv) if (eq(s, raw)) {
    if (ctx.triviaal && !ctx.systematisch) return { status: 'juist', naam: s, ook: ook(s), msg: 'Juist (triviale naam).' };
    if (mode === 'streng') return { status: 'fout', fouttype: 'hoofdgroep', msg: 'Dat is de triviale naam. Gevraagd was de systematische naam: ' + N.voorkeur + '.' };
    return { status: 'half', naam: s, msg: 'Dat is de triviale naam. Gevraagd was de systematische naam: ' + N.voorkeur + '.' };
  }
  for (const s of rad) if (eq(s, raw)) {
    if (ctx.radico && !ctx.systematisch) return { status: 'juist', naam: s, ook: ook(s), msg: 'Juist (radicofunctionele naam).' };
    if (mode === 'streng') return { status: 'fout', fouttype: 'uitgang', msg: 'Dat is de radicofunctionele naam. Gevraagd was de substitutieve naam: ' + N.voorkeur + '.' };
    return { status: 'half', naam: s, msg: 'Dat is de radicofunctionele naam. Gevraagd was de substitutieve naam: ' + N.voorkeur + '.' };
  }
  // trema in strenge modus
  if (mode === 'streng') {
    for (const s of all) if (DEACC(C.basicNorm(s)) === DEACC(raw)) return { status: 'fout', fouttype: 'vorm', msg: 'Let op de trema: de cursus schrijft ' + s + '.' };
  }
  // spaties in een naam die de cursus in één woord schrijft
  if (mode !== 'streng') {
    for (const s of sys) if (nospace(DEACC(C.basicNorm(s))) === nospace(DEACC(raw)) && /\s/.test(raw)) return { status: 'juist', naam: s, ook: ook(s), msg: 'Juist, maar de cursus schrijft dit in één woord: ' + s + '.' };
  }
  // vormfout (komma/streepje/haakjes)
  for (const s of sys.concat(ctx.triviaal ? triv : []).concat(ctx.radico ? rad : [])) {
    if (loose(s) === loose(raw)) {
      if (mode === 'streng') return { status: 'fout', fouttype: 'vorm', msg: 'Inhoudelijk juist, maar de schrijfwijze klopt niet. Correct: ' + s + ' (cijfers onderling met een komma, cijfer en letter met een streepje).' };
      return { status: 'half', naam: s, fouttype: 'vorm', msg: 'Bijna: let op de schrijfwijze. Correct: ' + s + ' (cijfers onderling met een komma, cijfer en letter met een streepje).' };
    }
  }
  if (mode === 'mild') {
    for (const s of sys) {
      const x = DEACC(C.basicNorm(s)), y = DEACC(raw);
      if (x.length >= 5 && lev(x, y) === 1 && digits(x) === digits(y)) return { status: 'half', naam: s, msg: 'Bijna juist, let op de spelling: ' + s + '.' };
    }
  }
  const d = C.diagnose(raw, mol, ctx.index);
  return { status: 'fout', fouttype: d.type, other: d.other, msg: d.uitleg };
};

/* naamindex voor "naam van een andere molecule" */
C.buildIndex = function (mols) {
  const idx = {};
  mols.forEach(m => {
    const N = m.namen;
    [N.voorkeur].concat(N.aanvaard || [], N.triviaal || [], N.radicofunctioneel || []).forEach(n => {
      const k = DEACC(C.basicNorm(n));
      if (!(k in idx)) idx[k] = m.id;
      const l = loose(n);
      if (!(l in idx)) idx[l] = m.id;
    });
  });
  return idx;
};
C.loose = loose;

G.Chem = C;
if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);

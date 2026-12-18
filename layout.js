/* layout.js – zet een moleculegraaf netjes in 2D, zoals een skeletformule in een handboek:
   bindingslengte 1, zigzagketens met hoeken van 120°, regelmatige ringen, rechte lijn bij drievoudige
   bindingen en cumulenen, takken weg van elkaar. Geen externe bibliotheken.
   Chem.layout(atoms, bonds) → [{x, y}] (zelfde volgorde als atoms).
   Chem.tidy(atoms, bonds, oud) → idem, maar gedraaid/gespiegeld (in stappen van 30°) zodat het zo
   dicht mogelijk bij de oude tekening ligt: de tekening "springt" dan niet. */
(function (G) {
'use strict';
const C = G.Chem || (G.Chem = {});
const TAU = Math.PI * 2, D30 = Math.PI / 6;

function graph(n, bonds) {
  const adj = Array.from({ length: n }, () => []);
  bonds.forEach(b => { if (b.a === b.b) return; adj[b.a].push({ j: b.b, o: b.o || 1 }); adj[b.b].push({ j: b.a, o: b.o || 1 }); });
  return adj;
}

/* kleinste ringen: per binding de kortste kring die erdoor loopt (genoeg voor kleine moleculen) */
function rings(n, adj) {
  const seen = new Set(), out = [];
  for (let a = 0; a < n; a++) for (const { j: b } of adj[a]) {
    if (b < a) continue;
    // BFS van b naar a zonder de binding a–b
    const prev = new Array(n).fill(-1); prev[b] = b; const q = [b]; let found = false;
    while (q.length && !found) {
      const u = q.shift();
      for (const { j: v } of adj[u]) {
        if ((u === b && v === a) || prev[v] !== -1) continue;
        prev[v] = u; if (v === a) { found = true; break; } q.push(v);
      }
    }
    if (!found) continue;
    const cyc = []; let u = a; while (u !== b) { cyc.push(u); u = prev[u]; } cyc.push(b);
    if (cyc.length > 12) continue;
    const key = cyc.slice().sort((x, y) => x - y).join(',');
    if (!seen.has(key)) { seen.add(key); out.push(cyc); }
  }
  // grote kringen die volledig uit kleinere bestaan (bv. rand van naftaleen) weglaten
  out.sort((x, y) => x.length - y.length);
  const keep = [];
  for (const r of out) {
    const es = new Set(); for (let i = 0; i < r.length; i++) es.add(ek(r[i], r[(i + 1) % r.length]));
    const covered = [...es].every(e => keep.some(k => k.es.has(e)));
    if (!covered || keep.length === 0) keep.push({ r, es });
  }
  return keep.map(k => k.r);
}
const ek = (a, b) => a < b ? a + '-' + b : b + '-' + a;

const rot = (p, c, ang) => { const s = Math.sin(ang), co = Math.cos(ang), dx = p.x - c.x, dy = p.y - c.y; return { x: c.x + dx * co - dy * s, y: c.y + dx * s + dy * co }; };

/* één ringsysteem in lokale coördinaten */
function layoutRingSystem(rs, pos) {
  const placed = new Set();
  const order = rs.slice().sort((a, b) => b.length - a.length);
  const first = order.shift();
  const n = first.length, R = 1 / (2 * Math.sin(Math.PI / n));
  first.forEach((at, i) => { const t = -Math.PI / 2 + i * TAU / n; pos[at] = { x: R * Math.cos(t), y: R * Math.sin(t) }; placed.add(at); });
  let guard = 0;
  while (order.length && guard++ < 50) {
    let idx = order.findIndex(r => r.filter(a => placed.has(a)).length >= 2);
    if (idx < 0) idx = order.findIndex(r => r.some(a => placed.has(a)));
    if (idx < 0) break;
    const r = order.splice(idx, 1)[0], m = r.length, Rm = 1 / (2 * Math.sin(Math.PI / m));
    // zoek twee opeenvolgende geplaatste atomen in de ring (gedeelde binding)
    let k = -1;
    for (let i = 0; i < m; i++) if (placed.has(r[i]) && placed.has(r[(i + 1) % m])) { k = i; break; }
    const cen0 = centroid([...placed].map(a => pos[a]));
    if (k >= 0) {
      const A = pos[r[k]], B = pos[r[(k + 1) % m]];
      const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
      let nx = -(B.y - A.y), ny = B.x - A.x; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
      if ((mid.x - cen0.x) * nx + (mid.y - cen0.y) * ny < 0) { nx = -nx; ny = -ny; }
      const ap = Rm * Math.cos(Math.PI / m);
      const c = { x: mid.x + nx * ap, y: mid.y + ny * ap };
      // loop de ring rond vanaf B weg van A
      const a0 = Math.atan2(B.y - c.y, B.x - c.x), aA = Math.atan2(A.y - c.y, A.x - c.x);
      let dir = ((a0 - aA + TAU * 2) % TAU) < Math.PI ? 1 : -1;
      for (let s = 2; s < m; s++) {
        const at = r[(k + s) % m]; if (placed.has(at)) continue;
        const t = a0 + dir * (s - 1) * TAU / m;
        pos[at] = { x: c.x + Rm * Math.cos(t), y: c.y + Rm * Math.sin(t) }; placed.add(at);
      }
    } else {
      // spiro: één gedeeld atoom
      const s = r.findIndex(a => placed.has(a)), P = pos[r[s]];
      let dx = P.x - cen0.x, dy = P.y - cen0.y; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      const c = { x: P.x + dx * Rm, y: P.y + dy * Rm }, a0 = Math.atan2(P.y - c.y, P.x - c.x);
      for (let i = 1; i < m; i++) { const at = r[(s + i) % m]; if (placed.has(at)) continue; const t = a0 + i * TAU / m; pos[at] = { x: c.x + Rm * Math.cos(t), y: c.y + Rm * Math.sin(t) }; placed.add(at); }
    }
  }
  return placed;
}
function centroid(ps) { const c = { x: 0, y: 0 }; ps.forEach(p => { c.x += p.x; c.y += p.y; }); c.x /= ps.length || 1; c.y /= ps.length || 1; return c; }
const ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const norm = a => { a %= TAU; return a < 0 ? a + TAU : a; };

function layoutComponent(comp, adj, atoms) {
  const pos = {};
  const inC = new Set(comp);
  const sub = comp.length;
  // ringen en ringsystemen
  const rs = rings(atoms.length, adj).filter(r => inC.has(r[0]));
  const ringOf = {}; rs.forEach((r, i) => r.forEach(a => (ringOf[a] = ringOf[a] || []).push(i)));
  const sysId = {}; let nsys = 0; const systems = [];
  rs.forEach((r, i) => {
    const ids = new Set(r.map(a => sysId[a]).filter(x => x !== undefined));
    let id;
    if (ids.size === 0) { id = nsys++; systems[id] = []; }
    else { id = Math.min(...ids); ids.forEach(o => { if (o !== id) { systems[o].forEach(rr => { systems[id].push(rr); rr.forEach(a => (sysId[a] = id)); }); systems[o] = []; } }); }
    systems[id].push(r); r.forEach(a => (sysId[a] = id));
  });
  const ringAtom = a => sysId[a] !== undefined;
  const linear = a => adj[a].some(e => e.o === 3) || adj[a].filter(e => e.o === 2).length >= 2;
  // grootte van de deelboom achter een binding (voor de volgorde van takken)
  const weight = (from, to) => { const seen = new Set([from]), st = [to]; let n = 0; while (st.length) { const u = st.pop(); if (seen.has(u)) continue; seen.add(u); n++; adj[u].forEach(e => { if (!seen.has(e.j)) st.push(e.j); }); } return n; };
  const placed = new Set();
  const turn = {};
  const free = (p, skip) => { let m = 9; placed.forEach(a => { if (a === skip) return; const q = pos[a]; m = Math.min(m, Math.hypot(q.x - p.x, q.y - p.y)); }); return m; };
  function placeSystem(id, anchorAtom, parent) {
    const loc = {};
    layoutRingSystem(systems[id], loc);
    const ids = Object.keys(loc).map(Number);
    if (anchorAtom === undefined) { ids.forEach(a => { pos[a] = loc[a]; placed.add(a); }); return ids; }
    // buitenwaartse richting bij het aanhechtingsatoom
    const nb = adj[anchorAtom].filter(e => loc[e.j]).map(e => loc[e.j]);
    const A = loc[anchorAtom], c = centroid(nb.length ? nb : [centroid(ids.map(a => loc[a]))]);
    const out = Math.atan2(A.y - c.y, A.x - c.x);
    const want = ang(pos[anchorAtom], pos[parent]); // richting naar de ouder moet "naar buiten" wijzen
    const d = want - out, P = pos[anchorAtom];
    ids.forEach(a => { if (a === anchorAtom) return; const q = rot(loc[a], A, d); pos[a] = { x: q.x - A.x + P.x, y: q.y - A.y + P.y }; placed.add(a); });
    placed.add(anchorAtom);
    return ids;
  }
  // startpunt: grootste ringsysteem, anders een uiteinde van de langste keten
  let start, queue = [];
  const bigSys = systems.map((s, i) => [s.reduce((n, r) => n + r.length, 0), i]).filter(x => x[0]).sort((a, b) => b[0] - a[0])[0];
  // langste keten buiten de ringen (dubbele sweep in het bos van niet-ringatomen)
  const acyc = comp.filter(a => !ringAtom(a));
  const farA = s => { const d = { [s]: 0 }, q = [s]; let last = s; while (q.length) { const u = q.shift(); last = u; adj[u].forEach(e => { if (d[e.j] === undefined && inC.has(e.j) && !ringAtom(e.j)) { d[e.j] = d[u] + 1; q.push(e.j); } }); } return [last, d[last]]; };
  let chainStart = null, chainLen = 0;
  const done0 = new Set();
  acyc.forEach(a => { if (done0.has(a)) return; const [e1] = farA(a); const [e2, L] = farA(e1); if (L + 1 > chainLen) { chainLen = L + 1; chainStart = e2; } done0.add(a); });
  if (bigSys && !(chainLen >= 4 && adj[chainStart].filter(e => !ringAtom(e.j)).length <= 1)) {
    queue = placeSystem(bigSys[1]);
  } else {
    const far = s => { const d = { [s]: 0 }, q = [s]; let last = s; while (q.length) { const u = q.shift(); last = u; adj[u].forEach(e => { if (d[e.j] === undefined && inC.has(e.j)) { d[e.j] = d[u] + 1; q.push(e.j); } }); } return last; };
    start = bigSys ? chainStart : far(far(comp[0]));
    pos[start] = { x: 0, y: 0 }; placed.add(start); turn[start] = 1; queue = [start];
    // de eerste binding wijst naar rechtsboven (zigzag start)
    const nb = adj[start].filter(e => !placed.has(e.j)).sort((x, y) => (ringAtom(x.j) ? 1 : 0) - (ringAtom(y.j) ? 1 : 0));
    if (nb.length) { const j = nb[0].j; pos[j] = linear(start) || linear(j) ? { x: 1, y: 0 } : { x: Math.cos(-D30), y: Math.sin(-D30) }; placed.add(j); turn[j] = -1; if (ringAtom(j)) placeSystem(sysId[j], j, start).forEach(x => queue.push(x)); else queue.push(j); }
  }
  let guard = 0;
  while (queue.length && guard++ < 5000) {
    const u = queue.shift();
    const todo = adj[u].filter(e => !placed.has(e.j));
    if (!todo.length) continue;
    const P = pos[u];
    const done = adj[u].filter(e => placed.has(e.j)).map(e => ang(P, pos[e.j]));
    let dirs = [];
    if (ringAtom(u)) {
      // exocyclisch: buitenwaartse bissectrice (bij twee groepen ±30°)
      const ringNb = adj[u].filter(e => sysId[e.j] === sysId[u] && placed.has(e.j)).map(e => pos[e.j]);
      const c = centroid(ringNb.length ? ringNb : [P]);
      const out = Math.atan2(P.y - c.y, P.x - c.x);
      dirs = todo.length === 1 ? [out] : todo.length === 2 ? [out - D30, out + D30] : todo.map((_, i) => out + (i - (todo.length - 1) / 2) * D30 * 2);
    } else if (done.length === 1) {
      const back = done[0];
      if (linear(u) && todo.length === 1) dirs = [back + Math.PI];
      else if (todo.length === 1) {
        const t = turn[u] || 1; // zigzag: afwisselend links/rechts
        const opts = [back + Math.PI - t * Math.PI / 3, back + Math.PI + t * Math.PI / 3];
        const score = a => free({ x: P.x + Math.cos(a), y: P.y + Math.sin(a) }, u);
        dirs = [score(opts[0]) >= 0.85 || score(opts[0]) >= score(opts[1]) ? opts[0] : opts[1]];
      } else if (todo.length === 2) dirs = [back + 2 * Math.PI / 3, back - 2 * Math.PI / 3];
      else dirs = [back + Math.PI / 2, back + Math.PI, back - Math.PI / 2].slice(0, todo.length);
      if (todo.length === 2) {
        // de zwaarste tak zet de zigzag verder
        const t = turn[u] || 1, main = back + Math.PI - t * Math.PI / 3;
        const w = todo.map(e => weight(u, e.j));
        const d0 = Math.abs(norm(dirs[0] - main + Math.PI) - Math.PI) < Math.abs(norm(dirs[1] - main + Math.PI) - Math.PI) ? 0 : 1;
        if (w[1] > w[0]) { if (d0 === 0) dirs.reverse(); } else if (d0 === 1) dirs.reverse();
      }
    } else {
      // meerdere geplaatste buren: grootste vrije hoek verdelen
      const a = (done.length ? done : [0]).map(norm).sort((x, y) => x - y);
      let best = 0, bi = 0; for (let i = 0; i < a.length; i++) { const g = norm((a[(i + 1) % a.length] - a[i]) || TAU); if (g > best) { best = g; bi = i; } }
      dirs = todo.map((_, i) => a[bi] + best * (i + 1) / (todo.length + 1));
    }
    // zwaarste tak eerst behandelen, takken met ringen bovenaan
    todo.forEach((e, i) => {
      const a = dirs[i] !== undefined ? dirs[i] : dirs[0] + i;
      const q = { x: P.x + Math.cos(a), y: P.y + Math.sin(a) };
      pos[e.j] = q; placed.add(e.j);
      const back = ang(q, P);
      // draairichting: zelfde kant als de ouder → volgende keer omdraaien
      const cross = Math.sin(a - (done[0] !== undefined ? done[0] + Math.PI : a));
      turn[e.j] = cross > 1e-9 ? 1 : cross < -1e-9 ? -1 : -(turn[u] || 1);
      if (ringAtom(e.j) && sysId[e.j] !== sysId[u]) { placeSystem(sysId[e.j], e.j, u).forEach(x => queue.push(x)); }
      else queue.push(e.j);
      void back;
    });
  }
  comp.forEach(a => { if (!pos[a]) pos[a] = { x: 0, y: 0 }; });
  fixOverlaps(comp, adj, pos, sysId);
  return pos;
}

/* overlappende atomen: spiegel kleine takken rond hun binding tot het beter is */
function fixOverlaps(comp, adj, pos, sysId) {
  const pen = () => { let s = 0; for (let i = 0; i < comp.length; i++) for (let k = i + 1; k < comp.length; k++) { const a = pos[comp[i]], b = pos[comp[k]]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < 0.9) s += (0.9 - d) * 10; } return s; };
  let cur = pen(); if (cur < 1e-6) return;
  const side = (from, to) => { const seen = new Set([from]), st = [to], out = []; while (st.length) { const u = st.pop(); if (seen.has(u)) continue; seen.add(u); out.push(u); adj[u].forEach(e => { if (!seen.has(e.j)) st.push(e.j); }); } return out; };
  for (let round = 0; round < 4 && cur > 1e-6; round++) {
    for (const a of comp) for (const { j: b } of adj[a]) {
      if (sysId[a] !== undefined && sysId[a] === sysId[b]) continue;
      const s = side(a, b); if (s.includes(a) || s.length > comp.length / 2 + 1) continue;
      const A = pos[a], B = pos[b];
      const save = s.map(x => pos[x]);
      // spiegelen rond de as a–b
      const dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy || 1;
      s.forEach(x => { const p = pos[x], t = ((p.x - A.x) * dx + (p.y - A.y) * dy) / L2, fx = A.x + t * dx, fy = A.y + t * dy; pos[x] = { x: 2 * fx - p.x, y: 2 * fy - p.y }; });
      let np = pen();
      if (np < cur - 1e-6) { cur = np; continue; }
      s.forEach((x, i) => (pos[x] = save[i]));
      // of draaien rond a in stappen van 30°
      for (const d of [D30, -D30, 2 * D30, -2 * D30]) {
        s.forEach(x => (pos[x] = rot(pos[x], A, d)));
        np = pen(); if (np < cur - 1e-6) { cur = np; break; }
        s.forEach((x, i) => (pos[x] = save[i]));
      }
    }
  }
}

C.layout = function (atoms, bonds) {
  const n = atoms.length; if (!n) return [];
  const adj = graph(n, bonds);
  // componenten
  const comp = new Array(n).fill(-1), comps = [];
  for (let i = 0; i < n; i++) if (comp[i] < 0) { const c = []; const st = [i]; while (st.length) { const u = st.pop(); if (comp[u] >= 0) continue; comp[u] = comps.length; c.push(u); adj[u].forEach(e => st.push(e.j)); } comps.push(c); }
  comps.sort((a, b) => b.length - a.length);
  const out = new Array(n);
  let x0 = 0;
  comps.forEach(c => {
    const pos = c.length === 1 ? { [c[0]]: { x: 0, y: 0 } } : layoutComponent(c, adj, atoms);
    // horizontaal leggen: langste richting zo vlak mogelijk (in stappen van 30°)
    let best = null;
    for (let k = 0; k < 3; k++) {
      const a = k * 2 * D30; let x1 = 1e9, x2 = -1e9, y1 = 1e9, y2 = -1e9;
      c.forEach(i => { const p = rot(pos[i], { x: 0, y: 0 }, a); x1 = Math.min(x1, p.x); x2 = Math.max(x2, p.x); y1 = Math.min(y1, p.y); y2 = Math.max(y2, p.y); });
      const sc = (y2 - y1) - (x2 - x1) * 0.999 + k * 1e-6;
      if (!best || sc < best.sc) best = { sc, a };
    }
    let x1 = 1e9, x2 = -1e9, ym = 0;
    c.forEach(i => { const p = rot(pos[i], { x: 0, y: 0 }, best.a); pos[i] = p; x1 = Math.min(x1, p.x); x2 = Math.max(x2, p.x); ym += p.y; });
    ym /= c.length;
    c.forEach(i => { out[i] = { x: pos[i].x - x1 + x0, y: pos[i].y - ym }; });
    x0 += (x2 - x1) + 1.8;
  });
  return out;
};

/* zelfde als layout, maar zo gedraaid/gespiegeld dat ze het best op de oude tekening past */
C.tidy = function (atoms, bonds, old) {
  const nw = C.layout(atoms, bonds); if (!nw.length) return nw;
  const n = atoms.length, adj = graph(n, bonds), comp = new Array(n).fill(-1);
  let nc = 0;
  for (let i = 0; i < n; i++) { if (comp[i] >= 0) continue; const stk = [i]; comp[i] = nc; while (stk.length) { const u = stk.pop(); adj[u].forEach(e => { if (comp[e.j] < 0) { comp[e.j] = nc; stk.push(e.j); } }); } nc++; }
  const res = nw.map(p => ({ x: p.x, y: p.y }));
  let any = false;
  /* elk los stuk apart draaien/spiegelen naar de plek waar het getekend werd */
  for (let c = 0; c < nc; c++) {
    const mem = nw.map((_, i) => i).filter(i => comp[i] === c);
    const idx = mem.filter(i => old && old[i] && isFinite(old[i].x));
    if (!idx.length) continue;
    any = true;
    const co = centroid(idx.map(i => old[i])), cn = centroid(idx.map(i => nw[i]));
    let best = null;
    for (const mir of [1, -1]) for (let k = 0; k < 6; k++) {
      const a = k * 2 * D30, s = Math.sin(a), cs = Math.cos(a);
      let err = 0;
      idx.forEach(i => { const x = (nw[i].x - cn.x) * mir, y = nw[i].y - cn.y; const X = x * cs - y * s + co.x, Y = x * s + y * cs + co.y; err += (X - old[i].x) ** 2 + (Y - old[i].y) ** 2; });
      if (!best || err < best.err - 1e-9) best = { err, mir, s, c: cs };
      if (idx.length < 2) break;
    }
    mem.forEach(i => { const p = nw[i], x = (p.x - cn.x) * best.mir, y = p.y - cn.y; res[i] = { x: x * best.c - y * best.s + co.x, y: x * best.s + y * best.c + co.y }; });
  }
  if (!any) return nw;
  keepStereo(atoms, bonds, old, res);
  return res;
};
/* cis/trans van de oude tekening behouden: zo nodig één kant van de dubbele binding spiegelen */
function keepStereo(atoms, bonds, old, P) {
  const adj = graph(atoms.length, bonds);
  const side = (A, B, X) => Math.sign((B.x - A.x) * (X.y - A.y) - (B.y - A.y) * (X.x - A.x));
  const reach = (from, to) => { const seen = new Set([from]), st = [to], out = []; while (st.length) { const u = st.pop(); if (seen.has(u)) continue; seen.add(u); out.push(u); adj[u].forEach(e => { if (!seen.has(e.j)) st.push(e.j); }); } return out; };
  bonds.forEach(bd => {
    if ((bd.o || 1) !== 2) return;
    const a = bd.a, b = bd.b;
    if (!old[a] || !old[b]) return;
    const xa = adj[a].find(e => e.j !== b && old[e.j]), xb = adj[b].find(e => e.j !== a && old[e.j]);
    if (!xa || !xb) return;
    const part = reach(a, b); if (part.includes(a)) return; // ring: niet aanraken
    const so = side(old[a], old[b], old[xa.j]) * side(old[a], old[b], old[xb.j]);
    const sn = side(P[a], P[b], P[xa.j]) * side(P[a], P[b], P[xb.j]);
    if (!so || !sn || so === sn) return;
    const A = P[a], B = P[b], dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy || 1;
    part.forEach(x => { if (x === b) return; const p = P[x], t = ((p.x - A.x) * dx + (p.y - A.y) * dy) / L2, fx = A.x + t * dx, fy = A.y + t * dy; P[x] = { x: 2 * fx - p.x, y: 2 * fy - p.y }; });
  });
}
C.keepStereo = keepStereo;
})(typeof window !== 'undefined' ? window : globalThis);

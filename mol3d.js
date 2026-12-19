/* mol3d.js – 3D-moleculen zonder externe bibliotheek.
   Mol3D.build(graaf)  → {atoms:[{el,x,y,z,h,hyb,heavy}], bonds:[{a,b,o}]}: vult H-atomen aan en zoekt een
                          realistische 3D-vorm (bindingslengtes, VSEPR-hoeken, vlakke sp2-centra, cis/trans uit de tekening).
   Mol3D.viewer(el, opts) → interactieve weergave op een <canvas>: draaien (slepen/pijltjes), zoomen (wiel/knijpen/+/−),
                          atomen en bindingen selecteren (klik/tik), weergave bal-en-stok / stokjes / ruimtevullend. */
(function (G) {
'use strict';
const Chem = G.Chem;
const M3 = {};

/* ---------- gegevens ---------- */
const COV = { H: 0.31, C: 0.76, N: 0.71, O: 0.66, F: 0.57, S: 1.05, Cl: 1.02, Br: 1.20, I: 1.39, Na: 1.66, K: 2.03, P: 1.07 };
const VDW = { H: 1.10, C: 1.70, N: 1.55, O: 1.52, F: 1.47, S: 1.80, Cl: 1.75, Br: 1.85, I: 1.98, Na: 2.27, K: 2.75, P: 1.80 };
const CPK = { H: '#f4f6fa', C: '#4a5160', N: '#3b6cf6', O: '#ef3d3d', F: '#5bd66b', Cl: '#2fbf4a', Br: '#a0402a', I: '#7b3fa8', S: '#f2c230', Na: '#9b6ff0', K: '#8a4fe0', P: '#f08a24' };
const NAAM = { H: 'waterstof', C: 'koolstof', N: 'stikstof', O: 'zuurstof', F: 'fluor', Cl: 'chloor', Br: 'broom', I: 'jood', S: 'zwavel', Na: 'natrium', K: 'kalium', P: 'fosfor' };
M3.CPK = CPK; M3.NAAM = NAAM;
const BL = { 'C-C': [1.54, 1.34, 1.20, 1.40], 'C-N': [1.47, 1.28, 1.16, 1.34], 'C-O': [1.43, 1.23, 1.13, 1.36], 'C-S': [1.82, 1.60, 1.55, 1.71], 'N-O': [1.40, 1.21, 1.06, 1.24], 'N-N': [1.45, 1.25, 1.10, 1.35], 'O-O': [1.48, 1.21, 1.21, 1.21], 'S-S': [2.05, 1.89, 1.89, 1.89], 'S-O': [1.57, 1.45, 1.45, 1.45] };
function bondLen(e1, e2, o) {
  if (e1 === 'H' || e2 === 'H') { const x = e1 === 'H' ? e2 : e1; return { C: 1.09, N: 1.01, O: 0.96, S: 1.34, H: 0.74 }[x] || COV[x] + 0.31; }
  const k = [e1, e2].sort().join('-'), t = BL[k];
  const idx = o === 1.5 ? 3 : Math.max(0, Math.min(2, (o || 1) - 1));
  if (t) return t[idx];
  return (COV[e1] || 0.8) + (COV[e2] || 0.8) - (o === 2 ? 0.2 : o === 3 ? 0.34 : o === 1.5 ? 0.1 : 0);
}

/* ---------- opbouw ---------- */
M3.build = function (g0, opts) {
  opts = opts || {};
  const g = Chem.normalize(g0);
  const n0 = g.atoms.length;
  const atoms = g.atoms.map(a => ({ el: a.el, charge: a.charge || 0, x: a.x, y: a.y, heavy: true }));
  const bonds = g.bonds.map(b => ({ a: b.a, b: b.b, o: b.o }));
  const nb = Array.from({ length: n0 }, () => []);
  bonds.forEach((b, i) => { nb[b.a].push({ j: b.b, o: b.o, i }); nb[b.b].push({ j: b.a, o: b.o, i }); });
  // H-atomen aanvullen (aromatische bindingen tellen als 1,5)
  atoms.forEach((a, i) => { const sum = nb[i].reduce((s, e) => s + e.o, 0); a.h = Chem.implicitH(a.el, a.charge, Math.round(sum)); if (g0.atoms[i] && g0.atoms[i].hcount !== undefined) a.h = g0.atoms[i].hcount; });
  // 2D-startposities
  let pos2 = null;
  if (atoms.some(a => typeof a.x !== 'number' || isNaN(a.x)) || atoms.every(a => !a.x && !a.y)) {
    try { pos2 = Chem.layout(atoms.map(a => ({ el: a.el })), bonds.map(b => ({ a: b.a, b: b.b, o: b.o === 1.5 ? 1 : b.o }))); } catch (e) { pos2 = null; }
  } else pos2 = atoms.map(a => ({ x: a.x, y: a.y }));
  if (!pos2) pos2 = atoms.map((a, i) => ({ x: Math.cos(i) * i * 0.6, y: Math.sin(i) * i * 0.6 }));
  // schaal zodat een binding ±1,5 Å is
  let sc = 1;
  if (bonds.length) { const L = bonds.map(b => Math.hypot(pos2[b.a].x - pos2[b.b].x, pos2[b.a].y - pos2[b.b].y)).filter(x => x > 1e-6); if (L.length) sc = 1.45 / (L.reduce((s, x) => s + x, 0) / L.length); }
  let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  atoms.forEach((a, i) => { a.x = pos2[i].x * sc; a.y = -pos2[i].y * sc; a.z = rand() * 0.4; });
  // hybridisatie
  atoms.forEach((a, i) => {
    const o = nb[i].map(e => e.o);
    const tri = o.filter(x => x === 3).length, dbl = o.filter(x => x === 2).length, ar = o.filter(x => x === 1.5).length;
    const deg = nb[i].length + a.h;
    a.hyb = (tri || dbl >= 2) ? 'sp' : (dbl || ar) ? 'sp2' : 'sp3';
    // N/O naast een C=O of aromaat met vrij elektronenpaar: blijft hier sp3 (eenvoudig model), behalve amide-N
    if (a.el === 'N' && a.hyb === 'sp3' && nb[i].some(e => atoms[e.j].el === 'C' && nb[e.j].some(f => f.o === 2 && atoms[f.j].el === 'O'))) a.hyb = 'sp2';
    if (a.el === 'N' && a.charge === 1 && nb[i].some(e => atoms[e.j].el === 'O')) a.hyb = 'sp2';
    a.deg = deg;
  });
  // H-atomen toevoegen, weg van de buren
  for (let i = 0; i < n0; i++) {
    const a = atoms[i];
    for (let k = 0; k < a.h; k++) {
      let vx = 0, vy = 0;
      nb[i].forEach(e => { vx += a.x - atoms[e.j].x; vy += a.y - atoms[e.j].y; });
      const ang = Math.atan2(vy, vx) + (k - (a.h - 1) / 2) * 1.6 + (nb[i].length ? 0 : k * 2);
      const j = atoms.length;
      atoms.push({ el: 'H', charge: 0, x: a.x + Math.cos(ang) * 1.05, y: a.y + Math.sin(ang) * 1.05, z: (k % 2 ? 0.7 : -0.7) * (a.h > 1 ? 1 : 0) + rand() * 0.2, heavy: false, h: 0, hyb: 's', deg: 1 });
      bonds.push({ a: i, b: j, o: 1 }); nb.push([{ j: i, o: 1, i: bonds.length - 1 }]); nb[i].push({ j, o: 1, i: bonds.length - 1 });
    }
  }
  const N = atoms.length;
  // doelafstanden: 1-2 (binding), 1-3 (hoek), 1-4 over een dubbele binding (cis/trans)
  const pairs = [];
  const bl = bonds.map(b => bondLen(atoms[b.a].el, atoms[b.b].el, b.o));
  bonds.forEach((b, i) => pairs.push([b.a, b.b, bl[i], 1.0]));
  const L = (i, j) => { const e = nb[i].find(x => x.j === j); return e ? bl[e.i] : 1.5; };
  const angleOf = (j) => {
    const a = atoms[j], d = nb[j].length;
    if (a.hyb === 'sp') return 180;
    if (a.hyb === 'sp2') return 120;
    if (a.el === 'O' && d === 2) return 104.5;
    if (a.el === 'S' && d === 2) return 99;
    if (a.el === 'N' && d === 3 && !a.charge) return 107;
    return 109.47;
  };
  const isRing = new Set();
  // ringen: kleine ringen (3–5) krijgen hun echte hoeken via de ringvorm, niet via VSEPR
  const ringOf = smallRings(N, nb);
  ringOf.forEach(r => r.forEach(x => isRing.add(x)));
  for (let j = 0; j < N; j++) {
    const ns = nb[j];
    for (let p = 0; p < ns.length; p++) for (let q = p + 1; q < ns.length; q++) {
      const i = ns[p].j, k = ns[q].j;
      let th = angleOf(j);
      const r = ringOf.find(R => R.includes(i) && R.includes(j) && R.includes(k) && R.length <= 5);
      if (r) th = r.length === 3 ? 60 : r.length === 4 ? 90 : (atoms[j].hyb === 'sp2' ? 108 : 105);
      const a = L(i, j), c = L(j, k), t = th * Math.PI / 180;
      pairs.push([i, k, Math.sqrt(a * a + c * c - 2 * a * c * Math.cos(t)), 0.6]);
    }
  }
  // cis/trans over C=C (en C=N) behouden zoals getekend
  bonds.forEach(b => {
    if (b.o !== 2) return;
    const j = b.a, k = b.b;
    nb[j].forEach(e1 => { if (e1.j === k) return; nb[k].forEach(e2 => {
      if (e2.j === j) return;
      const i = e1.j, l = e2.j;
      const side = (p) => (atoms[k].x - atoms[j].x) * (atoms[p].y - atoms[j].y) - (atoms[k].y - atoms[j].y) * (atoms[p].x - atoms[j].x);
      const cis = Math.sign(side(i)) === Math.sign(side(l));
      const dij = L(i, j), djk = L(j, k), dkl = L(k, l), t = Math.PI / 3;
      const P = [-dij * Math.cos(t), dij * Math.sin(t)], Q = [djk + dkl * Math.cos(t), (cis ? 1 : -1) * dkl * Math.sin(t)];
      pairs.push([i, l, Math.hypot(P[0] - Q[0], P[1] - Q[1]), 0.5]);
    }); });
  });
  // vlakke sp2-centra: de 3 buren en het centrum in één vlak (vierde afstand via de hoeken volstaat meestal)
  const sp2 = []; for (let j = 0; j < N; j++) if (atoms[j].hyb === 'sp2' && nb[j].length === 3) sp2.push(j);
  const sp = []; for (let j = 0; j < N; j++) if (atoms[j].hyb === 'sp' && nb[j].length === 2) sp.push(j);
  // buren-van-buren-sets voor afstoting
  const near = Array.from({ length: N }, () => new Set());
  for (let i = 0; i < N; i++) { near[i].add(i); nb[i].forEach(e => { near[i].add(e.j); nb[e.j].forEach(f => near[i].add(f.j)); }); }
  // ontspannen (eenvoudig krachtveld, gradiëntafdaling)
  const X = new Float64Array(N * 3); atoms.forEach((a, i) => { X[i * 3] = a.x; X[i * 3 + 1] = a.y; X[i * 3 + 2] = a.z; });
  const F = new Float64Array(N * 3);
  const iters = opts.iters || (N > 60 ? 500 : 900);
  for (let it = 0; it < iters; it++) {
    F.fill(0);
    const step = it < iters * 0.6 ? 0.12 : 0.05;
    for (const [i, j, d0, k] of pairs) {
      const dx = X[j * 3] - X[i * 3], dy = X[j * 3 + 1] - X[i * 3 + 1], dz = X[j * 3 + 2] - X[i * 3 + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = k * (d - d0) / d;
      F[i * 3] += f * dx; F[i * 3 + 1] += f * dy; F[i * 3 + 2] += f * dz;
      F[j * 3] -= f * dx; F[j * 3 + 1] -= f * dy; F[j * 3 + 2] -= f * dz;
    }
    // afstoting tussen atomen die niet dicht verbonden zijn
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      if (near[i].has(j)) continue;
      const hi = atoms[i].el === 'H', hj = atoms[j].el === 'H';
      const r0 = hi && hj ? 2.1 : hi || hj ? 2.55 : 3.1;
      const dx = X[j * 3] - X[i * 3], dy = X[j * 3 + 1] - X[i * 3 + 1], dz = X[j * 3 + 2] - X[i * 3 + 2];
      const d2 = dx * dx + dy * dy + dz * dz; if (d2 > r0 * r0) continue;
      const d = Math.sqrt(d2) || 1e-3, f = -0.25 * (r0 - d) / d;
      F[i * 3] += f * dx; F[i * 3 + 1] += f * dy; F[i * 3 + 2] += f * dz;
      F[j * 3] -= f * dx; F[j * 3 + 1] -= f * dy; F[j * 3 + 2] -= f * dz;
    }
    // vlakheid van sp2: duw het centrum naar het vlak van zijn buren en de buren naar elkaar toe
    for (const j of sp2) {
      const [p, q, r] = nb[j].map(e => e.j);
      const ux = X[q * 3] - X[p * 3], uy = X[q * 3 + 1] - X[p * 3 + 1], uz = X[q * 3 + 2] - X[p * 3 + 2];
      const vx = X[r * 3] - X[p * 3], vy = X[r * 3 + 1] - X[p * 3 + 1], vz = X[r * 3 + 2] - X[p * 3 + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const h = (X[j * 3] - X[p * 3]) * nx + (X[j * 3 + 1] - X[p * 3 + 1]) * ny + (X[j * 3 + 2] - X[p * 3 + 2]) * nz;
      const f = 0.5 * h;
      F[j * 3] -= f * nx; F[j * 3 + 1] -= f * ny; F[j * 3 + 2] -= f * nz;
      for (const s of [p, q, r]) { F[s * 3] += f / 3 * nx; F[s * 3 + 1] += f / 3 * ny; F[s * 3 + 2] += f / 3 * nz; }
    }
    // sp: de twee buren en het centrum op één rechte lijn
    for (const j of sp) {
      const [p, q] = nb[j].map(e => e.j), a = L(p, j), c = L(j, q), f = a / (a + c);
      for (let d = 0; d < 3; d++) { const tgt = X[p * 3 + d] + (X[q * 3 + d] - X[p * 3 + d]) * f, df = 0.6 * (tgt - X[j * 3 + d]); F[j * 3 + d] += df; F[p * 3 + d] -= df / 2; F[q * 3 + d] -= df / 2; }
    }
    let maxF = 0;
    for (let i = 0; i < N * 3; i++) { let f = F[i]; if (f > 0.5) f = 0.5; else if (f < -0.5) f = -0.5; X[i] += step * f; maxF = Math.max(maxF, Math.abs(F[i])); }
    if (it > 200 && maxF < 1e-4) break;
  }
  // centreren
  let cx = 0, cy = 0, cz = 0; for (let i = 0; i < N; i++) { cx += X[i * 3]; cy += X[i * 3 + 1]; cz += X[i * 3 + 2]; }
  cx /= N || 1; cy /= N || 1; cz /= N || 1;
  atoms.forEach((a, i) => { a.x = X[i * 3] - cx; a.y = X[i * 3 + 1] - cy; a.z = X[i * 3 + 2] - cz; a.n = nb[i].length; });
  return { atoms, bonds };
};
function smallRings(N, nb) {
  const out = [], seen = new Set();
  for (let a = 0; a < N; a++) for (const { j: b } of nb[a]) {
    if (b < a) continue;
    const prev = new Array(N).fill(-1); prev[b] = b; const q = [b]; let found = false;
    while (q.length && !found) { const u = q.shift(); for (const { j: v } of nb[u]) { if ((u === b && v === a) || prev[v] !== -1) continue; prev[v] = u; if (v === a) { found = true; break; } q.push(v); } }
    if (!found) continue;
    const cyc = []; let u = a; while (u !== b) { cyc.push(u); u = prev[u]; } cyc.push(b);
    if (cyc.length > 8) continue;
    const key = cyc.slice().sort((x, y) => x - y).join(','); if (!seen.has(key)) { seen.add(key); out.push(cyc); }
  }
  return out;
}
M3.formula = function (m) { const c = {}; m.atoms.forEach(a => { c[a.el] = (c[a.el] || 0) + 1; }); const order = ['C', 'H'].filter(e => c[e]).concat(Object.keys(c).filter(e => e !== 'C' && e !== 'H').sort()); return order.map(e => e + (c[e] > 1 ? String(c[e]).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]) : '')).join(''); };

G.Mol3D = M3;
if (typeof module !== 'undefined') module.exports = M3;
if (typeof document === 'undefined') return;

/* ================= weergave ================= */
const BTYPE = { 1: 'enkelvoudige binding', 2: 'dubbele binding', 3: 'drievoudige binding', 1.5: 'aromatische binding' };
M3.viewer = function (host, opts) {
  opts = opts || {};
  host.classList.add('v3d');
  host.innerHTML = '<canvas role="img" tabindex="0"></canvas><div class="help" aria-hidden="true">Sleep om te draaien · scroll of knijp om te zoomen · tik op een atoom</div><div class="ctl"></div><div class="sel" aria-live="polite"></div>';
  const cv = host.querySelector('canvas'), ctx = cv.getContext('2d'), ctl = host.querySelector('.ctl'), selEl = host.querySelector('.sel');
  let mol = null, R = [1, 0, 0, 0, 1, 0, 0, 0, 1], zoom = 1, mode = opts.mode || 'bal', showH = true, sel = null, auto = !opts.still, raf = 0, lastT = 0, proj = [];
  const reduced = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches; if (reduced) auto = false;
  ctl.innerHTML = '<button type="button" data-m="bal" aria-pressed="true" title="Bal en stok">Bal-stok</button><button type="button" data-m="stok" aria-pressed="false" title="Alleen stokjes">Stokjes</button><button type="button" data-m="vol" aria-pressed="false" title="Ruimtevullend model">Ruimtevullend</button><button type="button" data-h aria-pressed="true" title="Waterstofatomen tonen">H</button><button type="button" data-z="1" aria-label="Inzoomen">+</button><button type="button" data-z="-1" aria-label="Uitzoomen">−</button><button type="button" data-r aria-label="Beginstand">⟲</button>';
  const setMode = m => { mode = m; ctl.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === m))); draw(); };
  ctl.querySelectorAll('[data-m]').forEach(b => b.onclick = () => setMode(b.dataset.m));
  ctl.querySelector('[data-h]').onclick = e => { showH = !showH; e.currentTarget.setAttribute('aria-pressed', String(showH)); if (sel && sel.t === 'a' && mol.atoms[sel.i].el === 'H') sel = null; info(); draw(); };
  ctl.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { zoom = Math.max(0.4, Math.min(4, zoom * (b.dataset.z === '1' ? 1.2 : 1 / 1.2))); draw(); });
  ctl.querySelector('[data-r]').onclick = () => { R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; rot(0.35, -0.5); zoom = 1; sel = null; info(); draw(); };
  function mul(A, B) { const C = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return C; }
  function rot(ax, ay) { // ax rond x-as, ay rond y-as (schermassen)
    const cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
    R = mul([1, 0, 0, 0, cx, -sx, 0, sx, cx], mul([cy, 0, sy, 0, 1, 0, -sy, 0, cy], R));
  }
  rot(0.35, -0.5);
  function size() { const r = host.getBoundingClientRect(), d = Math.min(2, G.devicePixelRatio || 1); cv.width = Math.max(10, r.width * d); cv.height = Math.max(10, r.height * d); ctx.setTransform(d, 0, 0, d, 0, 0); draw(); }
  const ro = G.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(host);
  function radius() { let m = 1; mol.atoms.forEach(a => { m = Math.max(m, Math.hypot(a.x, a.y, a.z) + 1.2); }); return m; }
  const dark = () => { const v = getComputedStyle(document.documentElement).colorScheme; return document.documentElement.dataset.mode === 'donker' || (document.documentElement.dataset.mode !== 'licht' && G.matchMedia && G.matchMedia('(prefers-color-scheme: dark)').matches); };
  function shade(hex, f) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; } return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')'; }
  function draw() {
    if (!mol) return;
    const W = cv.width / (Math.min(2, G.devicePixelRatio || 1)), H = cv.height / (Math.min(2, G.devicePixelRatio || 1));
    ctx.clearRect(0, 0, W, H);
    const s = Math.min(W, H) / (2 * radius()) * zoom * 0.92, cam = radius() * 3.2;
    proj = mol.atoms.map(a => {
      const x = R[0] * a.x + R[1] * a.y + R[2] * a.z, y = R[3] * a.x + R[4] * a.y + R[5] * a.z, z = R[6] * a.x + R[7] * a.y + R[8] * a.z;
      const p = cam / (cam - z);
      return { x: W / 2 + x * s * p, y: H / 2 - y * s * p, z, p, s: s * p };
    });
    const vis = i => showH || mol.atoms[i].el !== 'H';
    const rad = i => { const e = mol.atoms[i].el; return mode === 'vol' ? (VDW[e] || 1.6) : mode === 'stok' ? 0.16 : (e === 'H' ? 0.26 : 0.36 + (COV[e] || 0.7) * 0.18); };
    const items = [];
    mol.atoms.forEach((a, i) => { if (vis(i)) items.push({ z: proj[i].z, t: 'a', i }); });
    if (mode !== 'vol') mol.bonds.forEach((b, i) => { if (vis(b.a) && vis(b.b)) items.push({ z: (proj[b.a].z + proj[b.b].z) / 2 - 0.01, t: 'b', i }); });
    items.sort((p, q) => p.z - q.z);
    const dk = dark();
    for (const it of items) {
      if (it.t === 'b') {
        const b = mol.bonds[it.i], P = proj[b.a], Q = proj[b.b];
        const dx = Q.x - P.x, dy = Q.y - P.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        const k = b.o === 3 ? 3 : b.o === 2 || b.o === 1.5 ? 2 : 1;
        const w = (mode === 'stok' ? 0.16 : 0.12) * (P.s + Q.s) / 2 / (k > 1 ? 1.5 : 1);
        const gap = w * 1.25;
        for (let m = 0; m < k; m++) {
          const off = (m - (k - 1) / 2) * gap * 1.4;
          const x1 = P.x + nx * off, y1 = P.y + ny * off, x2 = Q.x + nx * off, y2 = Q.y + ny * off;
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.5, w);
          if (b.o === 1.5 && m === 1) ctx.setLineDash([w * 0.9, w * 0.9]); else ctx.setLineDash([]);
          ctx.strokeStyle = shade(CPK[mol.atoms[b.a].el] || '#999', mode === 'stok' ? 0 : -0.05); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(mx, my); ctx.stroke();
          ctx.strokeStyle = shade(CPK[mol.atoms[b.b].el] || '#999', mode === 'stok' ? 0 : -0.05); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(x2, y2); ctx.stroke();
        }
        ctx.setLineDash([]);
        if (sel && sel.t === 'b' && sel.i === it.i) { ctx.strokeStyle = 'rgba(99,102,241,.55)'; ctx.lineWidth = w + 10; ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); }
      } else {
        const a = mol.atoms[it.i], P = proj[it.i], r = rad(it.i) * P.s, col = CPK[a.el] || '#999';
        if (mode === 'stok' && a.el === 'C' && !(sel && sel.t === 'a' && sel.i === it.i)) continue;
        const gr = ctx.createRadialGradient(P.x - r * 0.35, P.y - r * 0.4, r * 0.1, P.x, P.y, r);
        gr.addColorStop(0, shade(col, 0.55)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, -0.45));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(2, r), 0, Math.PI * 2); ctx.fill();
        if (a.el === 'H' || a.el === 'C') { ctx.strokeStyle = dk ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)'; ctx.lineWidth = 1; ctx.stroke(); }
        if (mode !== 'vol' && a.el !== 'C' && a.el !== 'H' && r > 9) { ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.font = '600 ' + Math.round(Math.min(16, r * 0.9)) + 'px Inter,system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(a.el, P.x, P.y + 0.5); }
        if (sel && sel.t === 'a' && sel.i === it.i) { ctx.strokeStyle = '#6366f1'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(6, r) + 5, 0, Math.PI * 2); ctx.stroke(); }
      }
    }
  }
  function loop(t) {
    raf = 0;
    if (!auto || !mol || !host.isConnected) return;
    const dt = lastT ? Math.min(50, t - lastT) : 16; lastT = t;
    rot(0, dt * 0.00045); draw(); raf = requestAnimationFrame(loop);
  }
  const startAuto = () => { if (auto && !raf) { lastT = 0; raf = requestAnimationFrame(loop); } };
  function info() {
    if (!sel || !mol) { selEl.textContent = ''; return; }
    if (sel.t === 'a') {
      const a = mol.atoms[sel.i];
      const buren = mol.bonds.filter(b => b.a === sel.i || b.b === sel.i).map(b => mol.atoms[b.a === sel.i ? b.b : b.a].el);
      const cnt = {}; buren.forEach(e => { cnt[e] = (cnt[e] || 0) + 1; });
      selEl.innerHTML = '<b>' + a.el + '</b> · ' + (NAAM[a.el] || a.el) + (a.charge ? ' (lading ' + (a.charge > 0 ? '+' : '−') + ')' : '') + (a.el !== 'H' ? ' · ' + a.hyb + '-gehybridiseerd' : '') + '<br><span class="mute">gebonden aan ' + Object.entries(cnt).map(([e, n]) => n + '× ' + e).join(', ') + '</span>';
    } else {
      const b = mol.bonds[sel.i], A1 = mol.atoms[b.a], B1 = mol.atoms[b.b];
      const d = Math.hypot(A1.x - B1.x, A1.y - B1.y, A1.z - B1.z);
      selEl.innerHTML = '<b>' + A1.el + (b.o === 2 ? '=' : b.o === 3 ? '≡' : b.o === 1.5 ? '⋯' : '–') + B1.el + '</b> · ' + BTYPE[b.o] + '<br><span class="mute">lengte ≈ ' + d.toFixed(2).replace('.', ',') + ' Å' + (b.o === 2 ? ' · σ + π' : b.o === 3 ? ' · σ + 2π' : b.o === 1 ? ' · σ, vrij draaibaar' : '') + '</span>';
    }
  }
  function pick(x, y) {
    let best = null, bd = 1e9;
    proj.forEach((P, i) => { if (!showH && mol.atoms[i].el === 'H') return; const d = Math.hypot(P.x - x, P.y - y) - P.s * (mode === 'vol' ? 1 : 0.4); if (d < bd && d < 14) { bd = d; best = { t: 'a', i, z: P.z }; } });
    if (!best && mode !== 'vol') mol.bonds.forEach((b, i) => {
      if (!showH && (mol.atoms[b.a].el === 'H' || mol.atoms[b.b].el === 'H')) return;
      const P = proj[b.a], Q = proj[b.b], dx = Q.x - P.x, dy = Q.y - P.y, L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - P.x) * dx + (y - P.y) * dy) / L2)), d = Math.hypot(P.x + t * dx - x, P.y + t * dy - y);
      if (d < 9 && d < bd) { bd = d; best = { t: 'b', i }; }
    });
    return best;
  }
  // aanwijzer: slepen = draaien, 2 vingers = zoomen, tikken = selecteren
  const pts = new Map(); let moved = 0, pinch0 = 0, zoom0 = 1;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; auto = false; if (pts.size === 2) { const [p, q] = [...pts.values()]; pinch0 = Math.hypot(p.x - q.x, p.y - q.y); zoom0 = zoom; } });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) zoom = Math.max(0.4, Math.min(4, zoom0 * d / pinch0)); moved += 10; draw(); return; }
    moved += Math.abs(dx) + Math.abs(dy); rot(dy * 0.01, dx * 0.01); draw();
  });
  const up = e => {
    const p = pts.get(e.pointerId); pts.delete(e.pointerId);
    if (p && moved < 6 && pts.size === 0) { const r = cv.getBoundingClientRect(); sel = pick(e.clientX - r.left, e.clientY - r.top); info(); draw(); if (opts.onSelect) opts.onSelect(sel); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => pts.delete(e.pointerId));
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.4, Math.min(4, zoom * Math.exp(-e.deltaY * 0.0015))); auto = false; draw(); }, { passive: false });
  cv.addEventListener('keydown', e => {
    const k = e.key; let h = true;
    if (k === 'ArrowLeft') rot(0, -0.15); else if (k === 'ArrowRight') rot(0, 0.15); else if (k === 'ArrowUp') rot(-0.15, 0); else if (k === 'ArrowDown') rot(0.15, 0);
    else if (k === '+' || k === '=') zoom = Math.min(4, zoom * 1.15); else if (k === '-') zoom = Math.max(0.4, zoom / 1.15);
    else if (k === 'Tab' || k === 'Escape') h = false;
    else if (k === 'n' || k === 'N') { // volgend atoom selecteren met het toetsenbord
      const list = mol.atoms.map((a, i) => i).filter(i => showH || mol.atoms[i].el !== 'H'); const cur = sel && sel.t === 'a' ? list.indexOf(sel.i) : -1; sel = { t: 'a', i: list[(cur + 1) % list.length] }; info();
    } else h = false;
    if (h) { e.preventDefault(); auto = false; draw(); }
  });
  const api = {
    set(m3, label) {
      mol = m3; sel = null; info(); zoom = 1;
      cv.setAttribute('aria-label', '3D-model' + (label ? ' van ' + label : '') + ', ' + M3.formula(m3) + '. Pijltjestoetsen draaien, plus en min zoomen, N selecteert het volgende atoom.');
      size(); startAuto();
    },
    setGraph(g, label) { api.set(M3.build(g), label); },
    stop() { auto = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (ro) ro.disconnect(); },
    get mol() { return mol; }
  };
  return api;
};
})(typeof window !== 'undefined' ? window : globalThis);

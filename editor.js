/* editor.js – eigen tekenmodule (SVG) voor skeletformules.
   Editor.create(element, {onChange, disabled: {toolId: reden}}) */
(function (G) {
'use strict';
const SQ3 = Math.sqrt(3) / 2;
const HAL = ['F', 'Cl', 'Br', 'I'];

/* groep-sjablonen: atomen in een lokaal assenstelsel (aanhechting in de oorsprong, richting +x) */
const T = (atoms, bonds) => ({ atoms, bonds });
const TEMPLATES = {
  OH: T([['O', 1, 0]], [[-1, 0, 1]]),
  ether: T([['O', 1, 0], ['C', 1.5, SQ3]], [[-1, 0, 1], [0, 1, 1]]),
  oxo: T([['O', 1, 0]], [[-1, 0, 2]]),
  CHO: T([['C', 1, 0], ['O', 1.5, SQ3]], [[-1, 0, 1], [0, 1, 2]]),
  CO: T([['C', 1, 0], ['O', 1.5, -SQ3], ['C', 2, 0]], [[-1, 0, 1], [0, 1, 2], [0, 2, 1]]),
  COOH: T([['C', 1, 0], ['O', 1.5, -SQ3], ['O', 2, 0]], [[-1, 0, 1], [0, 1, 2], [0, 2, 1]]),
  ester: T([['C', 1, 0], ['O', 1.5, -SQ3], ['O', 2, 0], ['C', 3, 0]], [[-1, 0, 1], [0, 1, 2], [0, 2, 1], [2, 3, 1]]),
  COCl: T([['C', 1, 0], ['O', 1.5, -SQ3], ['Cl', 2, 0]], [[-1, 0, 1], [0, 1, 2], [0, 2, 1]]),
  COBr: T([['C', 1, 0], ['O', 1.5, -SQ3], ['Br', 2, 0]], [[-1, 0, 1], [0, 1, 2], [0, 2, 1]]),
  anh: T([['C', 1, 0], ['O', 1.5, -SQ3], ['O', 2, 0], ['C', 3, 0], ['O', 3.5, -SQ3], ['C', 4, 0]], [[-1, 0, 1], [0, 1, 2], [0, 2, 1], [2, 3, 1], [3, 4, 2], [3, 5, 1]]),
  CONH2: T([['C', 1, 0], ['O', 1.5, -SQ3], ['N', 2, 0]], [[-1, 0, 1], [0, 1, 2], [0, 2, 1]]),
  NH2: T([['N', 1, 0]], [[-1, 0, 1]]),
  NH: T([['N', 1, 0], ['C', 1.5, SQ3]], [[-1, 0, 1], [0, 1, 1]]),
  N3: T([['N', 1, 0], ['C', 1.5, SQ3], ['C', 1.5, -SQ3]], [[-1, 0, 1], [0, 1, 1], [0, 2, 1]]),
  CN: T([['C', 1, 0], ['N', 2, 0]], [[-1, 0, 1], [0, 1, 3]]),
  NO2: T([['N', 1, 0, 1], ['O', 1.5, -SQ3], ['O', 1.5, SQ3, -1]], [[-1, 0, 1], [0, 1, 2], [0, 2, 1]]),
  SH: T([['S', 1, 0]], [[-1, 0, 1]]),
  S: T([['S', 1, 0], ['C', 1.5, SQ3]], [[-1, 0, 1], [0, 1, 1]]),
  Ph: T(ringAtoms(6, 1, true), ringBonds(6, true))
};
function ringAtoms(n, startX, attached) {
  // regelmatige veelhoek met hoekpunt 0 op (startX,0), centrum verder op +x
  const R = 0.5 / Math.sin(Math.PI / n);
  const cx = startX + R;
  const out = [];
  for (let k = 0; k < n; k++) {
    const ang = Math.PI + 2 * Math.PI * k / n;
    out.push(['C', cx + R * Math.cos(ang), R * Math.sin(ang)]);
  }
  return out;
}
function ringBonds(n, arom, attached) {
  const b = [[-1, 0, 1]];
  for (let k = 0; k < n; k++) b.push([k, (k + 1) % n, arom ? (k % 2 ? 1 : 2) : 1]);
  return b;
}

/* gereedschapgroepen: [id, label, tooltip, sneltoets] */
const TOOLGROUPS = [
  ['Bewerken', [['select', '⬚', 'Selecteren en verplaatsen (Esc)'], ['erase', '⌫', 'Gum: atoom of binding wissen (Delete)'], ['number', '#', 'Eigen plaatsnummers zetten (telt niet mee)']]],
  ['Atomen', [['C', 'C', 'Koolstof (C)'], ['O', 'O', 'Zuurstof (O)'], ['N', 'N', 'Stikstof (N)'], ['S', 'S', 'Zwavel (S)'], ['H', 'H', 'Waterstof (H)'], ['F', 'F', 'Fluor'], ['Cl', 'Cl', 'Chloor'], ['Br', 'Br', 'Broom'], ['I', 'I', 'Jood']]],
  ['Bindingen', [['b1', '—', 'Enkele binding (1)'], ['b2', '═', 'Dubbele binding (2); klik op een binding om te wisselen'], ['b3', '≡', 'Drievoudige binding (3)'], ['chain', '⌇', 'Keten: sleep, het aantal C verschijnt']]],
  ['Ringen', [['r3', '△', 'Cyclopropaan'], ['r4', '□', 'Cyclobutaan'], ['r5', '⬠', 'Cyclopentaan'], ['r6', '⬡', 'Cyclohexaan (R)'], ['benz', '⌬', 'Benzeen (B)']]],
  ['Groepen', [['OH', '–OH', 'Alcohol –OH'], ['ether', '–O–', 'Ether –O–CH₃'], ['oxo', '=O', 'Carbonyl =O'], ['CHO', '–CHO', 'Aldehyde'], ['CO', '–CO–', 'Keton'], ['COOH', '–COOH', 'Carbonzuur'], ['ester', '–COO–', 'Ester'],
    ['COCl', '–COCl', 'Zuurchloride'], ['COBr', '–COBr', 'Zuurbromide'], ['anh', '–CO–O–CO–', 'Zuuranhydride'], ['CONH2', '–CONH₂', 'Amide'], ['NH2', '–NH₂', 'Amine (primair)'], ['NH', '–NH–', 'Amine (secundair)'],
    ['N3', '–N<', 'Amine (tertiair)'], ['CN', '–C≡N', 'Nitril'], ['NO2', '–NO₂', 'Nitro'], ['SH', '–SH', 'Thiol'], ['S', '–S–', 'Sulfide'], ['Ph', 'Ph', 'Fenylgroep']]],
  ['Lading', [['plus', '+', 'Positieve lading'], ['minus', '−', 'Negatieve lading'], ['Na', 'Na⁺', 'Natriumion'], ['K', 'K⁺', 'Kaliumion']]]
];

const TOUCH = () => !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
function create(root, opts) {
  opts = opts || {};
  let st = { atoms: [], bonds: [] }; // atoms: {el,x,y,charge,num}
  let undo = [], redo = [];
  let tool = 'chain';
  let view = { s: 46, ox: 40, oy: 40 };
  let sel = new Set();
  let drag = null, hover = null, spaceDown = false;
  let disabled = opts.disabled || {};
  let guide = null;
  let showGrid = opts.grid !== false;
  let nextNum = 1;

  root.innerHTML = `<div class="ed"><div class="tools" role="toolbar" aria-label="Tekengereedschap"></div>
   <div><div class="canvas" tabindex="0" aria-label="Tekenvlak. Klik of sleep om te tekenen."><svg></svg><div class="zoom"><button type="button" data-z="in" aria-label="Inzoomen" title="Inzoomen">+</button><button type="button" data-z="out" aria-label="Uitzoomen" title="Uitzoomen">−</button><button type="button" data-z="fit" aria-label="Passend maken" title="Passend maken">⤢</button></div><div class="info"></div></div>
   <div class="edbar"><button type="button" data-a="undo" title="Ongedaan maken (Ctrl+Z)">↶ Ongedaan</button><button type="button" data-a="redo" title="Opnieuw (Ctrl+Y)">↷ Opnieuw</button><button type="button" data-a="clean" title="Tekening netjes rechttrekken: zigzag, 120°, regelmatige ringen">Rechttrekken</button><button type="button" data-a="grid" title="Rasterpunten aan/uit">Raster</button><button type="button" data-a="clear" title="Alles wissen">Alles wissen</button></div></div></div>`;
  const toolsEl = root.querySelector('.tools');
  const canvas = root.querySelector('.canvas');
  const svg = canvas.querySelector('svg');
  const info = canvas.querySelector('.info');

  let cat = null; // gekozen categorie op een smal scherm
  function renderTools() {
    const curCat = cat || (TOOLGROUPS.find(([g, list]) => list.some(t => t[0] === tool)) || TOOLGROUPS[1])[0];
    toolsEl.innerHTML = `<div class="tcat" role="group" aria-label="Soort gereedschap">${TOOLGROUPS.map(([g]) => `<button type="button" data-cat="${g}" aria-pressed="${g === curCat}">${g}</button>`).join('')}</div>` +
      TOOLGROUPS.map(([g, list]) => `<div class="tg${g === curCat ? '' : ' off'}"><span class="lbl">${g}</span>${list.map(([id, l, tip]) => {
      const dis = disabled[id];
      return `<button type="button" data-t="${id}" aria-pressed="${tool === id}" title="${Chem.esc(dis ? dis : tip)}" aria-label="${Chem.esc(/[A-Za-z]/.test(l) && !new RegExp('(^|[^A-Za-z])' + l.replace(/[^A-Za-z]/g, '') + '([^a-z]|$)').test(tip) ? l + ': ' + tip : tip)}"${dis ? ' disabled' : ''}>${l}</button>`;
    }).join('')}</div>`).join('');
  }
  toolsEl.addEventListener('click', e => {
    const c = e.target.closest('button[data-cat]');
    if (c) { cat = c.dataset.cat; renderTools(); const f = toolsEl.querySelector('.tg:not(.off) button:not([disabled])'); if (f && f.offsetParent) f.focus(); return; }
    const b = e.target.closest('button[data-t]'); if (!b || b.disabled) return; setTool(b.dataset.t);
  });
  function setTool(t) { if (disabled[t]) return; tool = t; renderTools(); draw(); }

  /* ---------- toestand ---------- */
  const snap = () => JSON.stringify(st);
  const topo = g => g.atoms.length + '|' + g.atoms.map(a => a.el + (a.charge || '')).join(',') + '|' + g.bonds.map(b => (b.a < b.b ? b.a + '-' + b.b : b.b + '-' + b.a) + ':' + b.o).sort().join(',');
  function commit(prev, noTidy) {
    undo.push(prev); if (undo.length > 200) undo.shift(); redo = [];
    // automatisch rechttrekken als de structuur (niet enkel de positie) veranderde
    if (!noTidy && opts.autoTidy && opts.autoTidy() && st.bonds.length && typeof Chem.tidy === 'function') {
      let old = null; try { old = JSON.parse(prev); } catch (e) { }
      if (!old || topo(old) !== topo(st)) { tidyNow(); }
    }
    changed();
  }
  function tidyNow() {
    try {
      const P = Chem.tidy(st.atoms, st.bonds, st.atoms.map(a => ({ x: a.x, y: a.y })));
      if (P.length === st.atoms.length && P.every(p => isFinite(p.x) && isFinite(p.y))) P.forEach((p, i) => { st.atoms[i].x = p.x; st.atoms[i].y = p.y; });
    } catch (e) { /* liever een scheve tekening dan een fout */ }
  }
  function changed() { draw(); opts.onChange && opts.onChange(); }
  function doUndo() { if (!undo.length) return; redo.push(snap()); st = JSON.parse(undo.pop()); sel.clear(); changed(); }
  function doRedo() { if (!redo.length) return; undo.push(snap()); st = JSON.parse(redo.pop()); sel.clear(); changed(); }

  function addAtom(el, x, y, charge) { st.atoms.push({ el, x, y, charge: charge || 0 }); return st.atoms.length - 1; }
  function bondBetween(a, b) { return st.bonds.findIndex(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); }
  function addBond(a, b, o) { if (a === b) return; const k = bondBetween(a, b); if (k >= 0) { st.bonds[k].o = o; return; } st.bonds.push({ a, b, o }); }
  function nbrs(i) { return st.bonds.filter(b => b.a === i || b.b === i).map(b => b.a === i ? b.b : b.a); }
  function delAtoms(set) {
    const keep = st.atoms.map((a, i) => !set.has(i));
    const map = []; let k = 0; st.atoms.forEach((a, i) => { map[i] = keep[i] ? k++ : -1; });
    st.bonds = st.bonds.filter(b => keep[b.a] && keep[b.b]).map(b => ({ a: map[b.a], b: map[b.b], o: b.o }));
    st.atoms = st.atoms.filter((a, i) => keep[i]);
  }
  function delBond(k) {
    const b = st.bonds[k]; st.bonds.splice(k, 1);
    const lone = new Set([b.a, b.b].filter(i => st.atoms[i].el === 'C' && nbrs(i).length === 0));
    if (lone.size) delAtoms(lone);
  }

  /* ---------- geometrie ---------- */
  const toW = (px, py) => ({ x: (px - view.ox) / view.s, y: (py - view.oy) / view.s });
  const toP = (x, y) => ({ x: x * view.s + view.ox, y: y * view.s + view.oy });
  function evPos(e) { const r = svg.getBoundingClientRect(); return { px: e.clientX - r.left, py: e.clientY - r.top }; }
  function hitAtom(w, r) { let best = -1, bd = (r || (TOUCH() ? Math.min(0.45, Math.max(0.32, 22 / view.s)) : 0.32)); st.atoms.forEach((a, i) => { const d = Math.hypot(a.x - w.x, a.y - w.y); if (d < bd) { bd = d; best = i; } }); return best; }
  function hitBond(w) {
    let best = -1, bd = TOUCH() ? Math.min(0.3, Math.max(0.2, 14 / view.s)) : 0.2;
    st.bonds.forEach((b, k) => {
      const A = st.atoms[b.a], B = st.atoms[b.b];
      const vx = B.x - A.x, vy = B.y - A.y, L2 = vx * vx + vy * vy || 1;
      let t = ((w.x - A.x) * vx + (w.y - A.y) * vy) / L2; if (t < 0.15 || t > 0.85) return;
      const d = Math.hypot(A.x + t * vx - w.x, A.y + t * vy - w.y);
      if (d < bd) { bd = d; best = k; }
    });
    return best;
  }
  /* beste richting voor een nieuwe binding vanaf atoom i (zigzag) */
  function freeDir(i) {
    const a = st.atoms[i], nb = nbrs(i);
    if (!nb.length) return -Math.PI / 6;
    const angs = nb.map(j => Math.atan2(st.atoms[j].y - a.y, st.atoms[j].x - a.x));
    if (nb.length === 1) {
      const j = nb[0];
      const base = angs[0];
      const c1 = base + 2 * Math.PI / 3, c2 = base - 2 * Math.PI / 3;
      // zigzag: kies de kant tegenover de vorige knik
      const nn = nbrs(j).filter(k => k !== i);
      if (nn.length) {
        const p = st.atoms[nn[0]], q = st.atoms[j];
        const side = (q.x - p.x) * (a.y - p.y) - (q.y - p.y) * (a.x - p.x);
        const t1 = { x: a.x + Math.cos(c1), y: a.y + Math.sin(c1) };
        const s1 = (a.x - q.x) * (t1.y - q.y) - (a.y - q.y) * (t1.x - q.x);
        return (side > 0) === (s1 > 0) ? c2 : c1;
      }
      return Math.abs(Math.sin(c1 + Math.PI / 6)) < Math.abs(Math.sin(c2 + Math.PI / 6)) ? c1 : c2;
    }
    // grootste opening
    const s = angs.slice().sort((x, y) => x - y);
    let best = 0, gap = -1;
    for (let k = 0; k < s.length; k++) {
      const a1 = s[k], a2 = k + 1 < s.length ? s[k + 1] : s[0] + 2 * Math.PI;
      if (a2 - a1 > gap) { gap = a2 - a1; best = a1 + gap / 2; }
    }
    return best;
  }
  function snapAngle(ang, free) { if (free) return ang; const st_ = Math.PI / 6; return Math.round(ang / st_) * st_; }

  function placeTemplate(name, at) {
    const t = TEMPLATES[name];
    let ox, oy, dir, attach = at;
    if (at < 0) return;
    const A = st.atoms[at];
    ox = A.x; oy = A.y; dir = freeDir(at);
    // spiegel voor zigzag
    const nb = nbrs(at);
    let flip = 1;
    if (nb.length === 1) {
      const P = st.atoms[nb[0]];
      const cross = Math.cos(dir) * (P.y - A.y) - Math.sin(dir) * (P.x - A.x);
      flip = cross > 0 ? 1 : -1;
    }
    const c = Math.cos(dir), s = Math.sin(dir);
    const idx = t.atoms.map(([el, x, y, ch]) => {
      const yy = y * flip;
      const j = hitAtom({ x: ox + x * c - yy * s, y: oy + x * s + yy * c }, 0.2);
      if (j >= 0 && j !== at) return j;
      return addAtom(el, ox + x * c - yy * s, oy + x * s + yy * c, ch || 0);
    });
    t.bonds.forEach(([p, q, o]) => addBond(p < 0 ? attach : idx[p], q < 0 ? attach : idx[q], o));
  }
  function placeRing(n, arom, w, atAtom, onBond) {
    const R = 0.5 / Math.sin(Math.PI / n);
    if (onBond >= 0) {
      const b = st.bonds[onBond], A = st.atoms[b.a], B = st.atoms[b.b];
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      let nx = -(B.y - A.y), ny = B.x - A.x; const L = Math.hypot(nx, ny); nx /= L; ny /= L;
      // kant zonder andere atomen
      let sc = 0; st.atoms.forEach((p, i) => { if (i !== b.a && i !== b.b) sc += (p.x - mx) * nx + (p.y - my) * ny; });
      if (sc > 0) { nx = -nx; ny = -ny; }
      const ap = R * Math.cos(Math.PI / n);
      const cx = mx + nx * ap, cy = my + ny * ap;
      const a0 = Math.atan2(A.y - cy, A.x - cx), a1 = Math.atan2(B.y - cy, B.x - cx);
      let dirn = ((a1 - a0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI > 0 ? 1 : -1;
      const ids = [b.a, b.b];
      for (let k = 2; k < n; k++) { const ang = a0 + dirn * 2 * Math.PI * k / n; ids.push(addAtom('C', cx + R * Math.cos(ang), cy + R * Math.sin(ang))); }
      for (let k = 1; k < n; k++) { const p = ids[k], q = ids[(k + 1) % n]; addBond(p, q, arom && k % 2 === 1 ? 2 : 1); }
      if (arom) { const bb = bondBetween(b.a, b.b); if (st.bonds[bb].o === 1 && n === 6) { /* hou afwisseling */ } }
      return;
    }
    let cx, cy, first = -1, ang0;
    if (atAtom >= 0) {
      const A = st.atoms[atAtom];
      if (nbrs(atAtom).length === 0) {
        cx = A.x + R; cy = A.y; first = atAtom; ang0 = Math.PI;
      } else {
        const d = freeDir(atAtom);
        // ring als substituent: nieuwe binding + ring
        const bx = A.x + Math.cos(d), by = A.y + Math.sin(d);
        const j = addAtom('C', bx, by); addBond(atAtom, j, 1);
        cx = bx + R * Math.cos(d); cy = by + R * Math.sin(d); first = j; ang0 = d + Math.PI;
      }
    } else { cx = w.x; cy = w.y; ang0 = -Math.PI / 2 + (n % 2 ? 0 : Math.PI / n); }
    const ids = [];
    for (let k = 0; k < n; k++) {
      const ang = ang0 + 2 * Math.PI * k / n;
      if (k === 0 && first >= 0) { ids.push(first); continue; }
      ids.push(addAtom('C', cx + R * Math.cos(ang), cy + R * Math.sin(ang)));
    }
    for (let k = 0; k < n; k++) addBond(ids[k], ids[(k + 1) % n], arom && k % 2 === 0 ? 2 : 1);
  }

  /* ---------- muis / aanraking ---------- */
  const pointers = new Map();
  let pinch = null;
  svg.addEventListener('pointerdown', e => {
    svg.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, evPos(e));
    if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      pinch = { d: Math.hypot(p1.px - p2.px, p1.py - p2.py), cx: (p1.px + p2.px) / 2, cy: (p1.py + p2.py) / 2, s: view.s, ox: view.ox, oy: view.oy };
      if (drag && drag.prev) { st = JSON.parse(drag.prev); }
      drag = null; draw(); return;
    }
    canvas.focus({ preventScroll: true });
    const p = evPos(e), w = toW(p.px, p.py);
    if (e.button === 1 || spaceDown) { drag = { kind: 'pan', p0: p, ox: view.ox, oy: view.oy }; return; }
    const ai = hitAtom(w), bi = ai < 0 ? hitBond(w) : -1;
    drag = { p0: p, w0: w, ai, bi, moved: false, prev: snap(), shift: e.shiftKey };
    if (tool === 'select') {
      if (ai >= 0) { if (!sel.has(ai)) { sel = new Set([ai]); } drag.kind = 'move'; drag.orig = [...sel].map(i => [i, st.atoms[i].x, st.atoms[i].y]); }
      else { drag.kind = 'rect'; sel.clear(); }
    }
    draw();
  });
  svg.addEventListener('pointermove', e => {
    const p = evPos(e);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
    if (pinch && pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      const d = Math.hypot(p1.px - p2.px, p1.py - p2.py), cx = (p1.px + p2.px) / 2, cy = (p1.py + p2.py) / 2;
      const ns = Math.max(14, Math.min(140, pinch.s * d / pinch.d));
      const wx = (pinch.cx - pinch.ox) / pinch.s, wy = (pinch.cy - pinch.oy) / pinch.s;
      view.s = ns; view.ox = cx - wx * ns; view.oy = cy - wy * ns; draw(); return;
    }
    const w = toW(p.px, p.py);
    if (!drag) { const h = hitAtom(w); const hb = h < 0 ? hitBond(w) : -1; const nh = h >= 0 ? 'a' + h : hb >= 0 ? 'b' + hb : null; if (nh !== hover) { hover = nh; draw(); } return; }
    if (Math.hypot(p.px - drag.p0.px, p.py - drag.p0.py) > 6) drag.moved = true;
    if (!drag.moved) return;
    if (drag.kind === 'pan') { view.ox = drag.ox + p.px - drag.p0.px; view.oy = drag.oy + p.py - drag.p0.py; draw(); return; }
    if (drag.kind === 'move') { const dx = w.x - drag.w0.x, dy = w.y - drag.w0.y; drag.orig.forEach(([i, x, y]) => { st.atoms[i].x = x + dx; st.atoms[i].y = y + dy; }); draw(); return; }
    if (drag.kind === 'rect') { drag.w1 = w; draw(); return; }
    drag.w1 = w; drag.free = e.shiftKey;
    preview();
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pinch) { if (pointers.size < 2) pinch = null; return; }
    if (!drag) return;
    const d = drag; drag = null;
    const p = evPos(e), w = toW(p.px, p.py);
    if (d.kind === 'pan') { draw(); return; }
    if (d.kind === 'move') { if (d.moved) commit(d.prev); draw(); return; }
    if (d.kind === 'rect') {
      if (d.w1) { const x1 = Math.min(d.w0.x, d.w1.x), x2 = Math.max(d.w0.x, d.w1.x), y1 = Math.min(d.w0.y, d.w1.y), y2 = Math.max(d.w0.y, d.w1.y); sel = new Set(); st.atoms.forEach((a, i) => { if (a.x >= x1 && a.x <= x2 && a.y >= y1 && a.y <= y2) sel.add(i); }); }
      draw(); return;
    }
    st = JSON.parse(d.prev);
    action(d, w);
  }
  svg.addEventListener('pointerup', endPointer);
  svg.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); pinch = null; if (drag && drag.prev) st = JSON.parse(drag.prev); drag = null; draw(); });
  svg.addEventListener('pointerleave', () => { if (!drag && hover) { hover = null; draw(); } });
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    const p = evPos(e), f = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    zoomAt(p.px, p.py, f);
  }, { passive: false });
  function zoomAt(px, py, f) { const ns = Math.max(14, Math.min(140, view.s * f)); const wx = (px - view.ox) / view.s, wy = (py - view.oy) / view.s; view.s = ns; view.ox = px - wx * ns; view.oy = py - wy * ns; draw(); }

  function chainPoints(start, w1, free) {
    const dx = w1.x - start.x, dy = w1.y - start.y, L = Math.hypot(dx, dy);
    const ang = snapAngle(Math.atan2(dy, dx), free);
    const step = SQ3; const n = Math.max(1, Math.round(L / step));
    const pts = [];
    const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
    for (let k = 1; k <= n; k++) { const off = (k % 2 ? 0.5 : 0) * 1; pts.push({ x: start.x + ux * step * k + nx * off * (k % 2 ? 1 : 0) * 1, y: start.y + uy * step * k + ny * off }); }
    return pts.map((p, k) => ({ x: p.x, y: (k % 2 === 0) ? p.y : p.y })), pts;
  }
  function preview() {
    // tijdelijke tekening op basis van drag
    const d = drag;
    st = JSON.parse(d.prev);
    action(d, d.w1, true);
    draw();
  }
  /* voer het gereedschap uit; temp = voorbeeld tijdens slepen */
  function action(d, w, temp) {
    const isAtomTool = ['C', 'O', 'N', 'S', 'H', ...HAL].includes(tool);
    const bondOrder = tool === 'b1' ? 1 : tool === 'b2' ? 2 : tool === 'b3' ? 3 : 0;
    let label = '';
    if (tool === 'erase') {
      if (temp) return;
      if (d.ai >= 0) delAtoms(new Set([d.ai])); else if (d.bi >= 0) delBond(d.bi); else return;
      return commit(d.prev);
    }
    if (tool === 'number') {
      if (temp || d.ai < 0) return;
      const a = st.atoms[d.ai];
      if (a.num) { delete a.num; } else { const used = st.atoms.map(x => x.num || 0); let n = 1; while (used.includes(n)) n++; a.num = n; }
      return commit(d.prev);
    }
    if (tool === 'plus' || tool === 'minus') {
      if (temp || d.ai < 0) return;
      const a = st.atoms[d.ai], v = tool === 'plus' ? 1 : -1;
      a.charge = a.charge === v ? 0 : v; return commit(d.prev);
    }
    if (tool === 'Na' || tool === 'K') {
      if (temp) return;
      if (d.ai >= 0) { st.atoms[d.ai].el = tool; st.atoms[d.ai].charge = 1; }
      else addAtom(tool, d.w0.x, d.w0.y, 1);
      return commit(d.prev);
    }
    if (/^r[3-6]$|^benz$/.test(tool)) {
      if (temp) return;
      const n = tool === 'benz' ? 6 : +tool[1];
      placeRing(n, tool === 'benz', d.w0, d.ai, d.ai < 0 ? d.bi : -1);
      return commit(d.prev);
    }
    if (TEMPLATES[tool]) {
      if (temp) return;
      let at = d.ai;
      if (at < 0) { at = addAtom('C', d.w0.x, d.w0.y); }
      placeTemplate(tool, at);
      return commit(d.prev);
    }
    if (tool === 'chain' || (d.moved && (isAtomTool || bondOrder))) {
      // slepen: keten of één binding
      let start = d.ai;
      const sx = start >= 0 ? st.atoms[start].x : d.w0.x, sy = start >= 0 ? st.atoms[start].y : d.w0.y;
      if (!d.moved) {
        if (tool === 'chain') {
          // klik met kettinggereedschap: één C bijzetten
          if (start < 0) { addAtom('C', sx, sy); return commit(d.prev); }
          const dir = freeDir(start), j = hitAtom({ x: sx + Math.cos(dir), y: sy + Math.sin(dir) }, 0.25);
          if (j >= 0) addBond(start, j, 1); else { const n = addAtom('C', sx + Math.cos(dir), sy + Math.sin(dir)); addBond(start, n, 1); }
          return commit(d.prev);
        }
      }
      if (start < 0) start = addAtom(isAtomTool ? tool : 'C', sx, sy);
      const dx = w.x - sx, dy = w.y - sy, L = Math.hypot(dx, dy);
      if (tool === 'chain') {
        const ang = snapAngle(Math.atan2(dy, dx), d.free);
        const nC = Math.max(1, Math.round(L / SQ3));
        // zigzag rond de lijn
        let prev = start;
        // kant van de eerste knik: tegenover bestaande buur
        let sideSign = 1;
        const nb = nbrs(start).filter(k => k !== start);
        if (nb.length) { const P = st.atoms[nb[0]]; const cr = Math.cos(ang) * (P.y - sy) - Math.sin(ang) * (P.x - sx); sideSign = cr > 0 ? -1 : 1; }
        const ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
        for (let k = 1; k <= nC; k++) {
          const off = (k % 2 === 1 ? 0.5 : 0) * sideSign;
          const px = sx + ux * SQ3 * k + nx * off, py = sy + uy * SQ3 * k + ny * off;
          const hit = !temp && k === nC ? hitAtom({ x: px, y: py }, 0.3) : -1;
          const j = hit >= 0 ? hit : addAtom('C', px, py);
          addBond(prev, j, 1); prev = j;
        }
        label = (nC + (d.ai >= 0 ? 0 : 1)) + ' C';
        info.textContent = label;
        if (!temp) { info.textContent = ''; commit(d.prev); }
        return;
      }
      // één binding naar het eindpunt (gesnapt op lengte 1)
      const ang = snapAngle(Math.atan2(dy, dx), d.free);
      let ex = sx + Math.cos(ang), ey = sy + Math.sin(ang);
      let j = hitAtom(w, 0.35);
      if (j === start) j = -1;
      if (j < 0) j = addAtom(isAtomTool && false ? tool : 'C', ex, ey);
      addBond(start, j, bondOrder || 1);
      if (!temp) commit(d.prev);
      return;
    }
    if (temp) return;
    // klik zonder slepen
    if (isAtomTool) {
      if (d.ai >= 0) { const a = st.atoms[d.ai]; if (a.el === tool) { const dir = freeDir(d.ai); const n = addAtom('C', a.x + Math.cos(dir), a.y + Math.sin(dir)); addBond(d.ai, n, 1); } else { a.el = tool; a.charge = 0; } }
      else if (d.bi < 0) addAtom(tool, d.w0.x, d.w0.y);
      else return;
      return commit(d.prev);
    }
    if (bondOrder) {
      if (d.bi >= 0) { const b = st.bonds[d.bi]; b.o = b.o !== bondOrder ? bondOrder : (b.o % 3) + 1; }
      else if (d.ai >= 0) { const a = st.atoms[d.ai], dir = freeDir(d.ai); const n = addAtom('C', a.x + Math.cos(dir), a.y + Math.sin(dir)); addBond(d.ai, n, bondOrder); }
      else { const a = addAtom('C', d.w0.x - SQ3 / 2, d.w0.y + 0.25), b = addAtom('C', d.w0.x + SQ3 / 2, d.w0.y - 0.25); addBond(a, b, bondOrder); }
      return commit(d.prev);
    }
  }

  /* ---------- toetsenbord ---------- */
  canvas.addEventListener('keydown', e => {
    if (e.key === ' ') { spaceDown = true; e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const map = { c: 'C', o: 'O', n: 'N', s: 'S', h: 'H', '1': 'b1', '2': 'b2', '3': 'b3', r: 'r6', b: 'benz', Escape: 'select' };
    if (k === 'Delete' || k === 'Backspace') {
      e.preventDefault();
      const prev = snap();
      if (sel.size) { delAtoms(sel); sel.clear(); commit(prev); }
      else if (hover && hover[0] === 'a') { delAtoms(new Set([+hover.slice(1)])); hover = null; commit(prev); }
      else if (hover && hover[0] === 'b') { delBond(+hover.slice(1)); hover = null; commit(prev); }
      return;
    }
    const t = map[k] || map[k.toLowerCase()];
    if (t && !disabled[t]) { e.preventDefault(); e.stopPropagation(); setTool(t); }
  });
  canvas.addEventListener('keyup', e => { if (e.key === ' ') spaceDown = false; });

  root.querySelector('.zoom').addEventListener('click', e => {
    const z = e.target.closest('button'); if (!z) return;
    const r = svg.getBoundingClientRect();
    if (z.dataset.z === 'in') zoomAt(r.width / 2, r.height / 2, 1.25);
    if (z.dataset.z === 'out') zoomAt(r.width / 2, r.height / 2, 0.8);
    if (z.dataset.z === 'fit') fit();
  });
  root.querySelector('.edbar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'undo') doUndo();
    if (a === 'redo') doRedo();
    if (a === 'grid') { showGrid = !showGrid; draw(); }
    if (a === 'clean') { const prev = snap(); if (typeof Chem.tidy === 'function') tidyNow(); else clean(); commit(prev, true); fit(); }
    if (a === 'clear') {
      if (st.atoms.length > 3 && opts.confirm) { opts.confirm('Alles wissen?', () => { const prev = snap(); st = { atoms: [], bonds: [] }; commit(prev); }); }
      else { const prev = snap(); st = { atoms: [], bonds: [] }; commit(prev); }
    }
  });

  function fit() {
    const r = svg.getBoundingClientRect();
    if (!st.atoms.length) { view = { s: 46, ox: r.width / 2, oy: r.height / 2 }; draw(); return; }
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    st.atoms.forEach(a => { x1 = Math.min(x1, a.x); y1 = Math.min(y1, a.y); x2 = Math.max(x2, a.x); y2 = Math.max(y2, a.y); });
    const s = Math.max(16, Math.min(60, Math.min((r.width - 80) / Math.max(1, x2 - x1), (r.height - 80) / Math.max(1, y2 - y1))));
    view.s = s; view.ox = r.width / 2 - (x1 + x2) / 2 * s; view.oy = r.height / 2 - (y1 + y2) / 2 * s; draw();
  }
  /* eenvoudige herschikking: veren voor bindingen, afstoting tussen atomen */
  function clean() {
    const n = st.atoms.length; if (!n) return;
    const adj = st.atoms.map(() => new Set());
    st.bonds.forEach(b => { adj[b.a].add(b.b); adj[b.b].add(b.a); });
    for (let it = 0; it < 400; it++) {
      const f = st.atoms.map(() => ({ x: 0, y: 0 }));
      st.bonds.forEach(b => {
        const A = st.atoms[b.a], B = st.atoms[b.b];
        const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 0.01, k = (L - 1) * 0.3;
        f[b.a].x += dx / L * k; f[b.a].y += dy / L * k; f[b.b].x -= dx / L * k; f[b.b].y -= dy / L * k;
      });
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        if (adj[i].has(j)) continue;
        const A = st.atoms[i], B = st.atoms[j];
        const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 0.01;
        const target = [...adj[i]].some(k => adj[j].has(k)) ? SQ3 * 2 : 1.6;
        if (L < target) { const k = (target - L) * 0.15; f[i].x -= dx / L * k; f[i].y -= dy / L * k; f[j].x += dx / L * k; f[j].y += dy / L * k; }
      }
      st.atoms.forEach((a, i) => { a.x += f[i].x; a.y += f[i].y; });
    }
  }

  /* ---------- tekenen ---------- */
  function draw() {
    const r = svg.getBoundingClientRect();
    const W = r.width || 600, H = r.height || 380;
    const out = [];
    if (showGrid) {
      const g = view.s; const x0 = ((view.ox % g) + g) % g, y0 = ((view.oy % g) + g) % g;
      out.push(`<defs><pattern id="gp${uid}" x="${x0}" y="${y0}" width="${g}" height="${g}" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#c9ced8"/></pattern></defs><rect width="100%" height="100%" fill="url(#gp${uid})"/>`);
    }
    if (guide) {
      const pts = guide.map(p => toP(p.x, p.y));
      out.push(`<polyline points="${pts.map(p => p.x + ',' + p.y).join(' ')}" fill="none" stroke="#1565c0" stroke-width="3" stroke-dasharray="6 6" opacity=".6"/>`);
    }
    const sums = st.atoms.map(() => 0); st.bonds.forEach(b => { sums[b.a] += b.o; sums[b.b] += b.o; });
    const bad = new Set(Chem.valenceProblems({ atoms: st.atoms, bonds: st.bonds }).map(p => p.i));
    const deg = st.atoms.map(() => 0); st.bonds.forEach(b => { deg[b.a]++; deg[b.b]++; });
    const showLabel = i => { const a = st.atoms[i]; return a.el !== 'C' || deg[i] === 0 || a.charge || bad.has(i); };
    const S = view.s;
    st.bonds.forEach((b, k) => {
      const A = toP(st.atoms[b.a].x, st.atoms[b.a].y), B = toP(st.atoms[b.b].x, st.atoms[b.b].y);
      let x1 = A.x, y1 = A.y, x2 = B.x, y2 = B.y;
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
      const cut = S * 0.3;
      if (showLabel(b.a)) { x1 += ux * cut; y1 += uy * cut; }
      if (showLabel(b.b)) { x2 -= ux * cut; y2 -= uy * cut; }
      const hl = hover === 'b' + k;
      const col = hl ? '#2f3cbe' : '#111';
      const ln = (a, bb, c, dd) => out.push(`<line x1="${a}" y1="${bb}" x2="${c}" y2="${dd}" stroke="${col}" stroke-width="${hl ? 3.5 : 2.2}" stroke-linecap="round"/>`);
      const off = S * 0.13;
      if (b.o === 1) ln(x1, y1, x2, y2);
      else if (b.o === 2) { ln(x1 + nx * off / 2, y1 + ny * off / 2, x2 + nx * off / 2, y2 + ny * off / 2); ln(x1 - nx * off / 2, y1 - ny * off / 2, x2 - nx * off / 2, y2 - ny * off / 2); }
      else { ln(x1, y1, x2, y2); ln(x1 + nx * off, y1 + ny * off, x2 + nx * off, y2 + ny * off); ln(x1 - nx * off, y1 - ny * off, x2 - nx * off, y2 - ny * off); }
    });
    const fs = Math.round(S * 0.48);
    st.atoms.forEach((a, i) => {
      const p = toP(a.x, a.y);
      const hl = hover === 'a' + i || sel.has(i);
      if (hl) out.push(`<circle cx="${p.x}" cy="${p.y}" r="${S * 0.3}" fill="${sel.has(i) ? '#c9d0ff' : '#e5e8ff'}"/>`);
      if (showLabel(i)) {
        const h = Chem.implicitH(a.el, a.charge, sums[i]);
        let txt = a.el;
        const left = st.bonds.some(b => (b.a === i && st.atoms[b.b].x > a.x + 0.1) || (b.b === i && st.atoms[b.a].x > a.x + 0.1));
        const ht = h && a.el !== 'C' ? 'H' + (h > 1 ? '₂₃₄'[h - 2] || h : '') : (a.el === 'C' && deg[i] === 0 ? 'H₄'.slice(0, 2) : '');
        const ch = a.charge === 1 ? '⁺' : a.charge === -1 ? '⁻' : '';
        txt = left && ht ? ht + a.el + ch : a.el + ht + ch;
        out.push(`<rect x="${p.x - fs * 0.45}" y="${p.y - fs * 0.6}" width="${fs * 0.9}" height="${fs * 1.2}" fill="#fff" opacity="0"/>`);
        out.push(`<text x="${p.x}" y="${p.y + fs * 0.36}" text-anchor="${ht ? (left ? 'end' : 'start') : 'middle'}" dx="${ht ? (left ? fs * 0.4 : -fs * 0.4) : 0}" font-size="${fs}" font-family="Inter, Arial, sans-serif" fill="${bad.has(i) ? '#d32f2f' : '#111'}" font-weight="${bad.has(i) ? 700 : 500}">${Chem.esc(txt)}</text>`);
      }
      if (bad.has(i)) {
        out.push(`<g><title>${Chem.esc(a.el)} heeft hier ${sums[i]} bindingen</title><circle cx="${p.x}" cy="${p.y}" r="${S * 0.36}" fill="none" stroke="#d32f2f" stroke-width="2"/><text x="${p.x + S * 0.34}" y="${p.y - S * 0.28}" font-size="${fs}" fill="#d32f2f" font-weight="800">!</text></g>`);
      }
      if (a.num) out.push(`<text x="${p.x + S * 0.28}" y="${p.y - S * 0.32}" font-size="${Math.round(fs * 0.7)}" fill="#7a4a00" font-weight="700">${a.num}</text>`);
    });
    if (drag && drag.kind === 'rect' && drag.w1) {
      const a = toP(drag.w0.x, drag.w0.y), b = toP(drag.w1.x, drag.w1.y);
      out.push(`<rect x="${Math.min(a.x, b.x)}" y="${Math.min(a.y, b.y)}" width="${Math.abs(a.x - b.x)}" height="${Math.abs(a.y - b.y)}" fill="#2f3cbe22" stroke="#2f3cbe" stroke-dasharray="4 3"/>`);
    }
    svg.innerHTML = out.join('');
    if (!(drag && tool === 'chain')) {
      const vp = bad.size ? [...bad].map(i => st.atoms[i].el + ' heeft hier ' + sums[i] + ' bindingen').join(' · ') : '';
      info.textContent = vp || (st.atoms.length ? '' : (TOUCH() ? 'Tik of sleep met je vinger om te tekenen. Sleep met de keten voor een zigzag. Zoomen doe je met + en −.' : 'Klik of sleep om te tekenen. Sleep met de keten om een zigzag te tekenen.'));
      info.style.color = vp ? '#d32f2f' : '#555';
    }
  }
  const uid = Math.random().toString(36).slice(2, 7);
  const ro = new ResizeObserver(() => draw());
  ro.observe(canvas);
  renderTools();
  setTimeout(() => { const r = svg.getBoundingClientRect(); view.ox = r.width / 2 - 2 * view.s; view.oy = r.height / 2; draw(); }, 0);

  return {
    getGraph() { return { atoms: st.atoms.map(a => ({ el: a.el, x: a.x, y: a.y, charge: a.charge || 0 })), bonds: st.bonds.map(b => ({ a: b.a, b: b.b, o: b.o })) }; },
    setGraph(g) { const prev = snap(); st = { atoms: g.atoms.map(a => ({ el: a.el, x: a.x, y: a.y, charge: a.charge || 0 })), bonds: g.bonds.map(b => ({ a: b.a, b: b.b, o: b.o })) }; commit(prev); fit(); },
    clear() { undo = []; redo = []; st = { atoms: [], bonds: [] }; sel.clear(); guide = null; fit(); },
    isEmpty() { return st.atoms.length === 0; },
    setDisabled(d) { disabled = d || {}; if (disabled[tool]) tool = 'chain'; renderTools(); },
    setGuide(n) {
      if (!n) { guide = null; draw(); return; }
      // stippellijn: zigzag van n C rond het midden
      const r = svg.getBoundingClientRect();
      const c = toW(r.width / 2, r.height / 2);
      guide = []; for (let k = 0; k < n; k++) guide.push({ x: c.x + (k - (n - 1) / 2) * SQ3, y: c.y + (k % 2 ? -0.25 : 0.25) });
      draw();
    },
    undo: doUndo, redo: doRedo, fit, setTool,
    svgString() { return svg.outerHTML; },
    showNumbers(num) {
      if (!num || !num.plaats) return;
      const prev = snap();
      const deg = st.atoms.map(() => 0); st.bonds.forEach(b => { deg[b.a]++; deg[b.b]++; });
      const kept = st.atoms.map((a, i) => i).filter(i => st.atoms[i].el !== 'H' || deg[i] === 0);
      st.atoms.forEach(a => { delete a.num; });
      Object.entries(num.plaats).forEach(([k, v]) => { const i = kept[+k]; if (i !== undefined) st.atoms[i].num = v; });
      commit(prev, true);
    },
    screenPos(i) { const a = st.atoms[i]; if (!a) return null; const p = toP(a.x, a.y), r = svg.getBoundingClientRect(); return { x: r.left + p.x, y: r.top + p.y }; },
    focus() { canvas.focus({ preventScroll: true }); },
    history() { return { undo: undo.length, redo: redo.length }; }
  };
}

/* welke tool hoort bij welke stofklasse (voor het palet dat de mix volgt) */
const TOOLCLASS = {
  benz: ['benzeen1', 'benzeen2', 'benzeen3'], Ph: ['fenyl'], OH: ['alcohol', 'polyol', 'fenol'], ether: ['ether'], oxo: ['keton', 'aldehyde', 'carbonzuur', 'ester', 'amide', 'zuurhalogenide', 'anhydride'],
  CHO: ['aldehyde'], CO: ['keton'], COOH: ['carbonzuur', 'dicarbonzuur'], ester: ['ester'], COCl: ['zuurhalogenide'], COBr: ['zuurhalogenide'], anh: ['anhydride'],
  CONH2: ['amide'], NH2: ['amine1'], NH: ['amine23'], N3: ['amine23'], CN: ['nitril'], NO2: ['nitro'], SH: ['thiol'], S: ['sulfide'],
  F: ['halogeen'], Cl: ['halogeen', 'zuurhalogenide'], Br: ['halogeen', 'zuurhalogenide'], I: ['halogeen'], r3: ['cyclo'], r4: ['cyclo'], r5: ['cyclo'], r6: ['cyclo'],
  b3: ['alkyn', 'eenyn', 'nitril'], plus: ['zout', 'nitro', 'quat'], minus: ['zout', 'nitro'], Na: ['zout'], K: ['zout']
};

G.Editor = { create, TOOLCLASS, TOOLGROUPS };
})(window);

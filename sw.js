/* Chemifying – service worker: laat de app ook zonder internet werken.
   Hoeft bij een nieuwe versie NIET aangepast te worden: de bestandenlijst komt uit index.html zelf.
   - pagina en .json: eerst het netwerk (dus altijd de nieuwste versie), anders de bewaarde kopie
   - bestanden met ?v=…: bewaarde kopie, want een nieuwe versie krijgt een nieuw nummer */
'use strict';
const CACHE = 'chemifying-v1';
const EXTRA = ['fonts/inter.woff2', 'fonts/space-grotesk.woff2', 'molecules.json', 'reacties.json', 'icons/icon-192.png'];
const url = p => new URL(p, self.registration.scope).href;
const HOME = () => url('./');

/* alle eigen bestanden waar index.html naar verwijst */
function assets(html) {
  const out = new Set(), re = /<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    if (/^data:/.test(m[1]) || /rel="canonical"/.test(m[0])) continue;
    const u = url(m[1]);
    if (u.startsWith(self.registration.scope) && u !== HOME()) out.add(u);
  }
  return [...out];
}
async function get(u) {
  const r = await fetch(u, { cache: 'no-cache' });
  if (!r.ok) throw new Error(u + ' ' + r.status);
  return r;
}
/* eerst alle onderdelen, pas daarna de pagina: zo is de bewaarde versie altijd volledig */
async function store(res) {
  const html = await res.clone().text(), c = await caches.open(CACHE);
  const list = assets(html);
  if (!list.length) return;
  await Promise.all(list.concat(EXTRA.map(url)).map(async u => { if (!(await c.match(u))) await c.put(u, await get(u)); }));
  await c.put(HOME(), res);
  const keep = new Set(list);
  for (const k of await c.keys()) if (new URL(k.url).searchParams.has('v') && !keep.has(k.url)) await c.delete(k);
}
self.addEventListener('install', e => e.waitUntil(get(HOME()).then(store).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('chemifying-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const slow = ms => new Promise((_, no) => setTimeout(() => no(new Error('traag')), ms));
async function netFirst(e, key, save) {
  const c = await caches.open(CACHE), old = await c.match(key);
  const net = fetch(e.request.url, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); return { r, done: save(c, copy) }; }
    return { r, done: null };
  });
  e.waitUntil(net.then(x => x.done).catch(() => {}));
  if (!old) return (await net).r;
  try { const { r } = await Promise.race([net, slow(4000)]); return r.ok ? r : old; }
  catch (err) { return old; }
}
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return; // accounts en duel gaan rechtstreeks
  const path = u.href.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (q.mode === 'navigate') {
    if (path === '' || path === 'index.html') e.respondWith(netFirst(e, HOME(), (c, r) => store(r)));
    return;
  }
  if (path.endsWith('.json')) { e.respondWith(netFirst(e, url(path), (c, r) => c.put(url(path), r))); return; }
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(q.url);
    if (hit) return hit;
    const r = await fetch(q);
    if (r.ok && u.searchParams.has('v')) e.waitUntil(c.put(q.url, r.clone()));
    return r;
  }));
});

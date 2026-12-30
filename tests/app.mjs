// Test van de installeerbare app: manifest, service worker, offline werking, update en breedte op telefoon.
// Gebruik: node tests/app.mjs   (SHOTS=map voor schermafbeeldingen)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg' };
// elke telefoon krijgt een eigen server, zodat ze tegelijk getest kunnen worden
async function server() {
const st = { versie: null, down: false };
const srv = http.createServer((q, r) => {
  if (st.down) return q.socket.destroy();
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(f);
  if (p === '/config.js') b = 'window.CHEM_CLOUD = { url: "", key: "" };';
  if (st.versie && p === '/index.html') b = String(b).replace(/\?v=\w+/g, '?v=' + st.versie).replace('<title>', '<title data-nieuw>');
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b);
});
await new Promise(ok => srv.listen(0, ok));
return Object.assign(st, { srv, base: 'http://localhost:' + srv.address().port + '/' });
}
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('MISLUKT: ' + m); } };
const shots = process.env.SHOTS; if (shots) fs.mkdirSync(shots, { recursive: true });
const SCR = 'start,oefenen,oefenen/slim,mix,playground,uitdaging,encyclopedie,encyclopedie/alc-001,3d,periodiek,dashboard,games,duel,spiekbriefje,eigenschappen,reacties,instellingen,app'.split(',');
const UA = { android: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1' };
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

// manifest: alle afbeeldingen bestaan
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json')));
for (const i of [...man.icons, ...man.screenshots]) ok(fs.existsSync(ROOT + i.src), 'manifest: ' + i.src + ' ontbreekt');

await Promise.all([['android', 390], ['iphone', 320], ['iphone', 390]].map(async ([naam, w]) => {
  const st = await server(), base = st.base;
  const ctx = await b.newContext({ viewport: { width: w, height: 780 }, isMobile: true, hasTouch: true, userAgent: UA[naam], deviceScaleFactor: 2 });
  const page = await ctx.newPage(), L = `[${naam} ${w}] `;
  page.on('pageerror', e => { fail++; console.log(L + 'pageerror: ' + e.message); });
  await page.goto(base); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(600);
  ok(await page.evaluate(() => !!navigator.serviceWorker.controller), L + 'service worker actief');
  ok(await page.$('#appHint'), L + 'hint op startpagina');
  const scan = async tag => { for (const s of SCR) {
    await page.evaluate(h => { location.hash = h; }, '#' + s); await page.waitForTimeout(450);
    const r = await page.evaluate(W => ({ over: Math.max(document.documentElement.scrollWidth, innerWidth) - W, err: /mis op dit scherm|kon niet geladen/i.test(document.querySelector('#main').textContent), len: document.querySelector('#main').textContent.length,
      wie: [...document.querySelectorAll('#main *')].filter(e => e.getBoundingClientRect().right > W + 1).slice(0, 3).map(e => e.tagName + '.' + (e.getAttribute('class') || e.id)) }), w);
    ok(!r.err && r.len > 40, `${L}${tag} ${s}: scherm werkt niet`);
    ok(r.over <= 0, `${L}${tag} ${s}: ${r.over}px te breed ${r.wie}`);
    if (shots) await page.screenshot({ path: `${shots}/${naam}${w}-${s.replace('/', '_')}.png` });
  } };
  await scan('online');
  // offline (server valt weg)
  await page.evaluate(() => fetch('lexicon.json').then(r => r.arrayBuffer())); await page.waitForTimeout(500);
  st.down = true;
  await page.goto(base + '#start'); await page.reload(); await page.waitForTimeout(800);
  ok(await page.$('.hero2'), L + 'offline: startpagina laadt');
  ok(await page.evaluate(() => document.fonts.check('16px Inter')), L + 'offline: lettertype');
  ok(await page.evaluate(() => App.loadLexicon().then(() => true, () => false)), L + 'offline: namenlijst');
  if (w === 390 && naam === 'android') await scan('offline');
  // nieuwe versie online: meteen zichtbaar, en daarna ook offline volledig
  st.down = false; st.versie = 'nieuw1'; await page.goto(base + '#start'); await page.reload(); await page.waitForTimeout(1500);
  ok(await page.$('title[data-nieuw]'), L + 'update: nieuwe versie meteen zichtbaar');
  const keys = await page.evaluate(async () => (await (await caches.open('chemifying-v1')).keys()).map(k => k.url));
  ok(keys.some(k => k.endsWith('app.js?v=nieuw1')) && !keys.some(k => /\?v=(?!nieuw1)/.test(k)), L + 'update: oude bestanden opgeruimd');
  st.down = true; await page.reload(); await page.waitForTimeout(800);
  ok(await page.$('title[data-nieuw]') && await page.$('.hero2'), L + 'update: nieuwe versie werkt offline');
  await ctx.close(); st.srv.close();
}));
// installeerbaarheid volgens Chrome zelf
{
  const { base } = await server();
  const page = await (await b.newContext()).newPage(); await page.goto(base); await page.evaluate(() => navigator.serviceWorker.ready);
  const cdp = await page.context().newCDPSession(page);
  const e = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter(x => x.errorId !== 'in-incognito');
  ok(!e.length, 'installeerbaar volgens Chrome: ' + JSON.stringify(e));
  const m = await cdp.send('Page.getAppManifest'); ok(!m.errors.length, 'manifestfouten: ' + JSON.stringify(m.errors));
}
await b.close();
console.log(`${pass} geslaagd, ${fail} mislukt`); process.exit(fail ? 1 : 0);

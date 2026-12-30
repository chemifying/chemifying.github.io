// Rooktest in een echte browser: elk scherm openen (computer + gsm), consolefouten verzamelen.
// Gebruik: node tests/smoke.mjs [poort]   (start zelf een statische server)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, ok)); const base = 'http://localhost:' + srv.address().port + '/';
const SCREENS = (process.env.SCREENS || 'start,oefenen,oefenen/slim,mix,playground,uitdaging,encyclopedie,encyclopedie/alc-001,3d,periodiek,dashboard,spiekbriefje,eigenschappen,reacties,instellingen,app').split(',');
const shots = process.env.SHOTS; if (shots) fs.mkdirSync(shots, { recursive: true });
const browser = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let errors = 0;
for (const [label, vp] of [['computer', { width: 1366, height: 900 }], ['gsm', { width: 375, height: 740, isMobile: true, hasTouch: true }]]) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, colorScheme: process.env.DARK ? 'dark' : 'light' });
  // zonder online accounts testen (de echte server is in de testomgeving niet bereikbaar)
  await ctx.route('**/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CHEM_CLOUD = { url: "", key: "" };' }));
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') { errors++; console.log(`[${label}] console.error: ${m.text()}`); } });
  page.on('pageerror', e => { errors++; console.log(`[${label}] pageerror: ${e.message}`); });
  await page.goto(base); await page.waitForTimeout(800);
  for (const s of SCREENS) {
    await page.evaluate(h => { location.hash = h; }, '#' + s); await page.waitForTimeout(500);
    const bad = await page.evaluate(() => { const m = document.querySelector('#main'); const ov = document.documentElement.scrollWidth > innerWidth + 2; return { err: !!m.querySelector('.fb.bad .t') && /mis op dit scherm/.test(m.textContent), ov }; });
    if (bad.err) { errors++; console.log(`[${label}] scherm ${s}: foutmelding op het scherm`); }
    if (bad.ov) { errors++; console.log(`[${label}] scherm ${s}: horizontaal scrollen (breder dan het scherm)`); }
    if (shots) await page.screenshot({ path: `${shots}/${label}-${s.replace(/\//g, "_")}.png`, fullPage: false });
  }
  await ctx.close();
}
await browser.close(); srv.close();
console.log(errors ? `${errors} probleem/problemen` : 'Rooktest geslaagd: geen consolefouten, geen kapotte schermen.');
process.exit(errors ? 1 : 0);

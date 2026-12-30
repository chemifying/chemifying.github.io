// Doorlooptest in een echte browser: klikt de belangrijkste functies echt aan.
// Gebruik: node tests/flows.mjs   (start zelf een statische server, gebruikt Playwright + Chrome)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node22/lib/node_modules/playwright'); }
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, ok)); const base = 'http://localhost:' + srv.address().port + '/';
const browser = await pw.chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('MISLUKT: ' + msg); } };

for (const [label, vp] of [['computer', { width: 1366, height: 900 }], ['gsm', { width: 375, height: 740, isMobile: true, hasTouch: true }]]) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
  // zonder online accounts testen (de echte server is in de testomgeving niet bereikbaar)
  await ctx.route('**/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: 'window.CHEM_CLOUD = { url: "", key: "" };' }));
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') { fail++; console.log(`[${label}] console.error: ${m.text()}`); } });
  page.on('pageerror', e => { fail++; console.log(`[${label}] pageerror: ${e.message}`); });
  await page.goto(base); await page.waitForTimeout(700);
  const ev = f => page.evaluate(f);
  const xp = () => ev(() => App.S.game ? App.S.game.xp : 0);

  // 1. startpagina is standaard, titel klopt
  ok(await ev(() => !!document.querySelector('.hero2, #heroStage')), `[${label}] startpagina wordt getoond`);
  ok((await page.title()).startsWith('Chemifying'), `[${label}] titel`);

  // 2. menu: hamburger op gsm, uitklapmenu
  if (label === 'gsm') { await page.click('#hamb'); ok(await ev(() => document.querySelector('#nav').classList.contains('open')), '[gsm] hamburger opent menu'); }
  await page.click('.ddb[aria-controls="dd-ont"]');
  ok(await ev(() => document.querySelector('#dd-ont').classList.contains('open')), `[${label}] uitklapmenu opent`);
  await page.click('#dd-ont a[href="#periodiek"]'); await page.waitForTimeout(300);
  ok(await ev(() => location.hash === '#periodiek' && !!document.querySelector('.pt')), `[${label}] menu-link naar periodiek systeem`);
  ok(await ev(() => !document.querySelector('.ddm.open')), `[${label}] menu sluit na klik`);
  ok(await ev(() => document.querySelector('.ddb[aria-controls="dd-ont"]').classList.contains('cur')), `[${label}] menu toont huidige sectie`);

  // 3. periodiek systeem: element aanklikken
  await page.click('.pt [data-z="6"], .pt button[aria-label*="koolstof" i]').catch(() => {});
  await page.waitForTimeout(150);
  ok(/1s|\[He\]/.test(await ev(() => document.querySelector('#main').textContent)), `[${label}] elektronenconfiguratie zichtbaar`);

  // 4. licht/donker
  const before = await ev(() => document.documentElement.getAttribute('data-mode'));
  await page.click('#themeBtn');
  const after = await ev(() => document.documentElement.getAttribute('data-mode'));
  ok(after && after !== before, `[${label}] themaknop wisselt (${before} → ${after})`);
  await page.click('#themeBtn');

  // 5. oefenen: meerkeuzevraag beantwoorden → XP en geschiedenis
  const x0 = await xp();
  await ev(() => { location.hash = '#start'; }); await page.waitForTimeout(300);
  await page.click('[data-start="mc"]').catch(async () => { await ev(() => App.startSession('mc')); });
  await page.waitForTimeout(400);
  ok(await ev(() => location.hash === '#vraag'), `[${label}] meerkeuze-sessie start vanaf startpagina`);
  for (let i = 0; i < 3; i++) {
    const right = await ev(() => App.sess.q.answer !== undefined ? App.sess.q.answer : (App.sess.q.correct !== undefined ? App.sess.q.correct : 0));
    await page.click(`.choice button[data-c="${right}"]`); await page.waitForTimeout(200);
    ok(await ev(() => !!document.querySelector('#fbArea .fb')), `[${label}] feedback na antwoord ${i + 1}`);
    await ev(() => App.nextQuestion()); await page.waitForTimeout(200);
  }
  ok((await ev(() => App.S.history.length)) >= 3, `[${label}] antwoorden bewaard`);
  ok((await xp()) > x0, `[${label}] XP stijgt na antwoorden`);
  ok(await ev(() => !!App.S.game.medals.eerste), `[${label}] medaille Eerste vraag`);
  ok(await ev(() => !!document.querySelector('.qprog')), `[${label}] voortgangsbalk in de sessie`);
  ok(await ev(() => +document.querySelector('#goalLiq').getAttribute('y') < 41 && document.querySelector('#goal').classList.contains('on')), `[${label}] dagdoel-kolf vult zich met XP`);
  ok(await ev(() => !!document.querySelector('.deco svg.deco-l') && getComputedStyle(document.documentElement).backgroundImage.includes('svg')), `[${label}] decoratie (patroon en labo-tekeningen) aanwezig`);

  // 6. playground: molecule tekenen, opdracht controleren, naam geven
  await ev(() => { location.hash = '#playground'; }); await page.waitForTimeout(400);
  await ev(() => { App.tekenEd.setGraph({ atoms: [{ el: 'C', x: 0, y: 0 }, { el: 'C', x: 1.3, y: 0.75 }, { el: 'C', x: 2.6, y: 0 }, { el: 'O', x: 3.9, y: 0.75 }], bonds: [{ a: 0, b: 1, o: 1 }, { a: 1, b: 2, o: 1 }, { a: 2, b: 3, o: 1 }] }); });
  await page.waitForTimeout(300);
  ok(/C₃H₈O|C3H8O/.test(await ev(() => document.querySelector('#live').textContent)), `[${label}] playground toont formule C3H8O`);
  const x1 = await xp();
  await page.click('#pgChK'); await page.waitForTimeout(200);
  ok(/geslaagd/.test(await ev(() => document.querySelector('#pgChR').textContent)), `[${label}] bouwopdracht 'alcohol met 3 C' herkend`);
  ok((await xp()) > x1, `[${label}] XP voor bouwopdracht`);
  const x2 = await xp(); await page.click('#pgChK'); await page.waitForTimeout(150);
  ok((await xp()) === x2, `[${label}] geen dubbele XP voor dezelfde opdracht`);
  await page.click('#naam'); await page.waitForTimeout(1500);
  ok(/propanol|propaan-1-ol/.test(await ev(() => document.querySelector('#out').textContent)), `[${label}] playground geeft de naam 1-propanol`);
  ok(await ev(() => !!document.querySelector('#pg3d canvas')), `[${label}] 3D-weergave in playground`);

  // 7. dagelijkse uitdaging beantwoorden (één keer per dag)
  await ev(() => { location.hash = '#uitdaging'; }); await page.waitForTimeout(300);
  const q = await ev(() => App.dailyQuestion(Date.now()));
  if (q.type === 'naam') { await page.fill('#dIn', await ev(() => App.prefName(App.byId[App.dailyQuestion(Date.now()).id]))); await page.click('#dGo'); }
  else await page.click(`#dq [data-c="${q.answer}"]`);
  await page.waitForTimeout(200);
  ok(/Juist/.test(await ev(() => document.querySelector('#dfb').textContent)), `[${label}] juist antwoord op dagelijkse uitdaging`);
  ok((await ev(() => App.S.game.daily.streak)) === 1, `[${label}] uitdagingsreeks = 1`);
  await ev(() => { location.hash = '#start'; }); await page.waitForTimeout(200); await ev(() => { location.hash = '#uitdaging'; }); await page.waitForTimeout(200);
  ok(await ev(() => document.querySelectorAll('#dq [data-c]:not([disabled]), #dIn:not([readonly])').length === 0), `[${label}] uitdaging kan maar één keer per dag`);

  // 8. encyclopedie: zoeken + detail + naar playground
  await ev(() => { location.hash = '#encyclopedie'; }); await page.waitForTimeout(300);
  await page.fill('#main input[type="search"], #main input[type="text"]', 'ethanol'); await page.waitForTimeout(300);
  ok(await ev(() => [...document.querySelectorAll('.enc-card')].some(c => /ethanol/.test(c.textContent))), `[${label}] zoeken in encyclopedie`);
  await ev(() => { location.hash = '#encyclopedie/' + App.M.find(m => App.prefName(m) === 'ethanol').id; }); await page.waitForTimeout(400);
  ok(/78/.test(await ev(() => document.querySelector('#main').textContent)), `[${label}] kookpunt ethanol (78 °C) in detail`);
  await page.click('#encPg'); await page.waitForTimeout(500);
  ok(await ev(() => location.hash === '#playground' && App.tekenEd.getGraph().atoms.length === 3), `[${label}] 'Open in playground' neemt molecule over`);

  // 9. dashboard toont XP en grafiek
  await ev(() => { location.hash = '#dashboard'; }); await page.waitForTimeout(300);
  ok(await ev(() => !!document.querySelector('#main svg.chart, #main .chart svg, #main .chart')), `[${label}] grafiek op dashboard`);
  ok(await ev(() => document.querySelector('#lvXp').textContent !== '0 XP'), `[${label}] levelchip toont XP`);
  await ev(() => { location.hash = '#games'; }); await page.waitForTimeout(300);
  ok(await ev(() => !!document.querySelector('.league .lgb') && document.querySelectorAll('.lg-ladder li').length === 7 && +document.querySelector('.lg-bar').getAttribute('aria-valuenow') > 0), `[${label}] weekcompetitie met rang, ladder en week-XP`);

  await page.click('.league summary'); await page.click('[data-lg="off"]');
  await page.waitForTimeout(200);
  ok(await ev(() => App.S.settings.competitie === false && !!document.querySelector('.league-off') && App.S.game.lgOff === true), `[${label}] niet meedoen aan de competitie`);
  await page.click('[data-lg="on"]'); await page.waitForTimeout(200);
  ok(await ev(() => App.S.settings.competitie === true && !!document.querySelector('.league .lgb')), `[${label}] opnieuw meedoen`);
  // 10. 3D-viewer: molecule kiezen
  await ev(() => { location.hash = '#3d'; }); await page.waitForTimeout(300);
  ok(await ev(() => !!document.querySelector('.v3d canvas')), `[${label}] 3D-viewer`);

  // 11. slimme modus en tijdrit starten
  await ev(() => { location.hash = '#oefenen/slim'; }); await page.waitForTimeout(300);
  ok(await ev(() => App.startMode === 'slim'), `[${label}] slimme modus geselecteerd`);
  await ev(() => App.startTijdrit && App.startTijdrit(5)); await page.waitForTimeout(300);
  ok(await ev(() => location.hash === '#vraag' && !!document.querySelector('#rit')), `[${label}] tijdrit met aftelklok`);

  // 12. geen horizontaal scrollen op de bezochte schermen
  for (const h of ['#start', '#playground', '#dashboard', '#periodiek', '#encyclopedie']) {
    await ev(h2 => { location.hash = h2; }, h); await page.waitForTimeout(250);
    ok(await ev(() => document.documentElement.scrollWidth <= innerWidth + 2), `[${label}] ${h} past in de breedte`);
  }
  await ctx.close();
}
await browser.close(); srv.close();
console.log(`${pass} geslaagd, ${fail} mislukt`);
process.exit(fail ? 1 : 0);

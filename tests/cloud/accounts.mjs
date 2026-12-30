import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const pw = require('/opt/node22/lib/node_modules/playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
const ROOT=new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const T={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.woff2':'font/woff2'};
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, ok)); const base='http://localhost:'+srv.address().port+'/';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let pass=0, fail=0; const ok=(c,m)=>{ if(c)pass++; else {fail++;console.log('MISLUKT: '+m);} };
const user = 'test_' + Date.now().toString(36).slice(-6);
for (const vp of [{ width: 1366, height: 900 }, { width: 375, height: 740, isMobile: true, hasTouch: true }]) {
const ctx = await b.newContext({ serviceWorkers: 'block', viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
await ctx.route('**/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: "window.CHEM_CLOUD={url:'http://localhost:54321',key:'test'};" }));
const page = await ctx.newPage();
page.on('pageerror', e => { fail++; console.log('pageerror', e.message); });
page.on('console', m => { if (m.type()==='error' && !/400|Failed to load/.test(m.text())) { fail++; console.log('console', m.text()); } });
const ev = f => page.evaluate(f);
await page.goto(base); await page.waitForTimeout(800);
const L = vp.isMobile ? '[gsm]' : '[pc]';
ok(await ev(() => !!document.querySelector('#guestNote')), L+' gastmelding zichtbaar');
ok(await ev(() => !!document.querySelector('#accBtn')), L+' inlogknop zichtbaar');
// gast beantwoordt een vraag
await ev(() => App.startSession('mc')); await page.waitForTimeout(300);
await page.click(`.choice button[data-c="${await ev(() => App.sess.q.answer)}"]`); await page.waitForTimeout(200);
const guestXp = await ev(() => App.S.game.xp);
// account maken
await page.click('#accBtn'); await page.click('[data-t="nieuw"]');
const u = vp.isMobile ? user + 'm' : user;
await page.fill('#accUser', u); await page.fill('#accPin', '24680'); await page.fill('#accPin2', '24680'); await page.click('#accGo');
ok(/6 cijfers/.test(await ev(() => document.querySelector('#accMsg').textContent)), L+' korte pincode geweigerd');
await page.fill('#accPin', '246801'); await page.fill('#accPin2', '246800'); await page.click('#accGo');
ok(/niet gelijk/.test(await ev(() => document.querySelector('#accMsg').textContent)), L+' verschillende pincodes geweigerd');
await page.fill('#accPin2', '246801'); await page.click('#accGo'); await page.waitForTimeout(800);
ok(await ev(() => App.cloud.user()) === u, L+' ingelogd na registratie');
ok(await ev(() => !document.querySelector('#guestNote')), L+' gastmelding weg na inloggen');
ok((await ev(() => App.S.game.xp)) === guestXp, L+' gastvoortgang meegenomen naar nieuw account');
// meer XP en bewaren
await ev(() => App.startSession('mc')); await page.waitForTimeout(300);
for (let i=0;i<2;i++){ await page.click(`.choice button[data-c="${await ev(() => App.sess.q.answer)}"]`); await page.waitForTimeout(150); await ev(() => App.nextQuestion()); await page.waitForTimeout(150); }
await page.waitForTimeout(4800);
const xp2 = await ev(() => App.S.game.xp);
// klassement
await ev(() => { location.hash = '#games'; }); await page.waitForTimeout(800);
ok(await ev(() => [...document.querySelectorAll('.klas li.me')].length === 1), L+' eigen naam in klassement');
// uitloggen
await page.click('#accBtn'); await page.click('.modal button[data-i="0"]'); await page.waitForTimeout(1500);
ok(await ev(() => !App.cloud.user() && App.S.history.length === 0), L+' uitgelogd en toestel leeg');
ok(await ev(() => !!document.querySelector('#guestNote')), L+' gastmelding terug');
await page.click('#accBtn'); await page.fill('#accUser', u.toUpperCase()); await page.fill('#accPin', '246801'); await page.click('#accGo'); await page.waitForTimeout(1200);
ok(await ev(() => App.cloud.user() && App.S.history.length >= 3 && App.S.game.xp > 0), L+' opnieuw inloggen haalt voortgang terug (ook met hoofdletters)');
await page.click('#accBtn'); await page.click('.modal button[data-i="0"]'); await page.waitForTimeout(1500);
// foute pincode 3x → wachten
await page.click('#accBtn');
await page.fill('#accUser', u);
for (let i=0;i<3;i++){ await page.fill('#accPin', '111111'); await page.click('#accGo'); await page.waitForTimeout(500); }
const msg = await ev(() => document.querySelector('#accMsg').textContent);
ok(/wacht 1 minuut/i.test(msg), L+' na 3 foute pogingen: wachtmelding ('+msg+')');
ok(await ev(() => document.querySelector('#accGo').disabled && /Wacht nog \d+ s/.test(document.querySelector('#accGo').textContent)), L+' knop toont aftelling');
// juiste pincode tijdens blokkering wordt geweigerd (server)
const r = await page.evaluate(u2 => App.cloud.rpc('chem_login', { p_user: u2, p_pin: '246801' }), u);
ok(r.fout === 'wacht', L+' ook juiste pincode geweigerd tijdens wachttijd (server)');
await ctx.close();
}
await b.close(); srv.close();
console.log(pass+' geslaagd, '+fail+' mislukt');

import { createRequire } from 'module'; const require = createRequire(import.meta.url);
const pw = require('/opt/node22/lib/node_modules/playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
const ROOT=new URL('../..', import.meta.url).pathname.replace(/\/$/, '');const T={'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.woff2':'font/woff2'};
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'}); fs.createReadStream(f).pipe(r); });
await new Promise(ok => srv.listen(0, ok)); const base='http://localhost:'+srv.address().port+'/';
const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let pass=0, fail=0; const ok=(c,m)=>{ if(c)pass++; else {fail++;console.log('MISLUKT: '+m);} };
const mk = async (vp) => { const ctx = await b.newContext({ serviceWorkers: 'block', viewport: vp, isMobile: vp.width < 500, hasTouch: vp.width < 500 }); await ctx.route('**/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: "window.CHEM_CLOUD={url:'http://localhost:54321',key:'test'};" })); const p = await ctx.newPage(); p.on('pageerror', e => { fail++; console.log('pageerror', e.message); }); p.on('console', m => { if (m.type()==='error') { fail++; console.log('console', m.text()); } }); await p.goto(base); await p.waitForTimeout(700); return p; };
const reg = async (p, u) => { await p.evaluate(async u => { const r = await App.cloud.rpc('chem_register', { p_user: u, p_pin: '135790' }); localStorage.setItem('chemifying.account', JSON.stringify({ token: r.token, naam: r.naam, synced: Date.now() })); }, u); await p.reload(); await p.waitForTimeout(700); };
const id = Date.now().toString(36).slice(-5);
const A1 = await mk({ width: 1366, height: 900 }), B1 = await mk({ width: 375, height: 740 });
await reg(A1, 'anna_' + id); await reg(B1, 'bram_' + id);
await A1.evaluate(() => { location.hash = '#games'; }); await A1.waitForTimeout(300);
ok(await A1.evaluate(() => !!document.querySelector('a[href="#duel"]')), 'duelkaart in Games');
await A1.click('a[href="#duel"]'); await A1.waitForTimeout(300);
await A1.click('#dNew'); await A1.waitForTimeout(800);
const code = await A1.evaluate(() => document.querySelector('.duel-code').textContent);
ok(/^[A-Z0-9]{5}$/.test(code), 'code getoond: ' + code);
await B1.evaluate(() => { location.hash = '#duel'; }); await B1.waitForTimeout(300);
await B1.fill('#dCode', 'ZZZZZ'); await B1.click('#dJoin button'); await B1.waitForTimeout(400);
ok(/bestaat niet/.test(await B1.evaluate(() => document.querySelector('#dJoinMsg').textContent)), 'foute code geweigerd');
await B1.fill('#dCode', code.toLowerCase()); await B1.click('#dJoin button'); await B1.waitForTimeout(1000);
ok(await B1.evaluate(() => /tekent een molecule/.test(document.querySelector('#duel').textContent)), 'speler 2 wacht op tekening');
await A1.waitForTimeout(2500);
ok(await A1.evaluate(() => !!document.querySelector('#dEd')), 'speler 1 krijgt tekenblad');
const C = (x,y,el='C') => ({ el, x, y, charge: 0 });
// eerst iets ongeldigs: 2 losse stukken
await A1.evaluate(g => App.duelEd.setGraph(g), { atoms: [C(0,0), C(1.3,0.75), C(5,0)], bonds: [{ a: 0, b: 1, o: 1 }] });
await A1.click('#dSend'); await A1.waitForTimeout(500);
ok(/losse stukken/.test(await A1.evaluate(() => document.querySelector('#dMsg').textContent)), 'losse stukken geweigerd');
// 1-chloorpropaan
await A1.evaluate(g => App.duelEd.setGraph(g), { atoms: [C(0,0), C(1.3,0.75), C(2.6,0), C(3.9,0.75,'Cl')], bonds: [{ a: 0, b: 1, o: 1 }, { a: 1, b: 2, o: 1 }, { a: 2, b: 3, o: 1 }] });
await A1.click('#dSend'); await A1.waitForTimeout(1000);
ok(/zoekt de naam/.test(await A1.evaluate(() => document.querySelector('#duel').textContent)), 'speler 1 wacht op naam');
await B1.waitForTimeout(2500);
ok(await B1.evaluate(() => !!document.querySelector('#dName') && !!document.querySelector('#duel svg')), 'speler 2 ziet tekening en naamveld');
await B1.fill('#dName', '1-chloorpropaan'); await B1.click('#dGo'); await B1.waitForTimeout(1200);
ok(/Juist/.test(await B1.evaluate(() => document.querySelector('#dRes').textContent)), 'juiste naam aanvaard');
let st = await B1.evaluate(() => [document.querySelectorAll('.duel-sb i')[0].textContent, document.querySelectorAll('.duel-sb i')[1].textContent].join('-'));
ok(st === '3-10', 'score na ronde 1 = 3-10 (' + st + ')');
await A1.waitForTimeout(2500);
ok(/Juist/.test(await A1.evaluate(() => (document.querySelector('#dRes')||{}).textContent || '')), 'speler 1 ziet uitslag');
await A1.click('#dNext'); await A1.waitForTimeout(800);
await B1.waitForTimeout(2500);
ok(await B1.evaluate(() => !!document.querySelector('#dEd')), 'ronde 2: speler 2 tekent');
// speler 2 tekent butaan-2-ol, speler 1 antwoordt fout
await B1.evaluate(g => App.duelEd.setGraph(g), { atoms: [C(0,0), C(1.3,0.75), C(2.6,0), C(3.9,0.75), C(1.3,2.25,'O')], bonds: [{ a: 0, b: 1, o: 1 }, { a: 1, b: 2, o: 1 }, { a: 2, b: 3, o: 1 }, { a: 1, b: 4, o: 1 }] });
await B1.click('#dSend'); await B1.waitForTimeout(1000);
await A1.waitForTimeout(2500);
await A1.fill('#dName', 'butanol'); await A1.click('#dGo'); await A1.waitForTimeout(1200);
const resA = await A1.evaluate(() => document.querySelector('#dRes').textContent);
ok(/Niet juist/.test(resA) && /2-butanol|butaan-2-ol/.test(resA), 'fout antwoord + juiste naam getoond');
st = await A1.evaluate(() => [document.querySelectorAll('.duel-sb i')[0].textContent, document.querySelectorAll('.duel-sb i')[1].textContent].join('-'));
ok(st === '3-15', 'score na ronde 2 = 3-15 (' + st + ')');
// rest via server tot klaar
const tokA = await A1.evaluate(() => App.cloud.token()), tokB = await B1.evaluate(() => App.cloud.token());
for (let r = 3; r <= 6; r++) {
  const drawer = r % 2 ? A1 : B1, namer = r % 2 ? B1 : A1;
  await A1.evaluate(c => App.cloud.rpc('chem_duel_next', { p_token: App.cloud.token(), p_code: c }), code);
  await drawer.evaluate(c => App.cloud.rpc('chem_duel_draw', { p_token: App.cloud.token(), p_code: c, p_graph: { atoms: [{ el: 'C', x: 0, y: 0, charge: 0 }, { el: 'C', x: 1.3, y: .75, charge: 0 }], bonds: [{ a: 0, b: 1, o: 1 }] } }), code);
  await namer.evaluate(c => App.cloud.rpc('chem_duel_answer', { p_token: App.cloud.token(), p_code: c, p_antwoord: 'ethaan', p_juist: true }), code);
}
const fin = await A1.evaluate(c => App.cloud.rpc('chem_duel_next', { p_token: App.cloud.token(), p_code: c }), code);
ok(fin.fase === 'klaar', 'duel klaar na 6 rondes');
// onbevoegde acties
const bad = await A1.evaluate(c => App.cloud.rpc('chem_duel_draw', { p_token: App.cloud.token(), p_code: c, p_graph: {} }), code);
ok(bad.fout === 'beurt', 'tekenen buiten de beurt geweigerd');
await A1.waitForTimeout(2600); await B1.waitForTimeout(500);
ok(/wint|Gelijkspel/.test(await A1.evaluate(() => document.querySelector('#duel').textContent)), 'eindstand getoond');
ok(await A1.evaluate(() => (App.S.game.duels || []).length === 1), 'XP voor duel één keer toegekend');
const C3 = await mk({ width: 1366, height: 900 }); await reg(C3, 'cleo_' + id);
const third = await C3.evaluate(c => App.cloud.rpc('chem_duel_join', { p_token: App.cloud.token(), p_code: c }), code);
ok(third.fout === 'vol', 'derde speler kan niet meedoen');
await b.close(); srv.close();
console.log(pass+' geslaagd, '+fail+' mislukt');

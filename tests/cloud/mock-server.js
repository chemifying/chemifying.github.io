// Nabootsing van Supabase PostgREST /rest/v1/rpc/<fn> op een lokale Postgres (rol anon)
const http = require('http'), { Pool } = require('/tmp/mock/node_modules/pg');
const pool = new Pool({ host: '/tmp/pg', port: 5499, user: 'postgres', database: 'postgres' });
const ARGS = { chem_register: ['p_user', 'p_pin'], chem_login: ['p_user', 'p_pin'], chem_load: ['p_token'], chem_save: ['p_token', 'p_data', 'p_xp', 'p_week', 'p_week_xp', 'p_tier'], chem_logout: ['p_token'], chem_klassement: ['p_week'], chem_duel_new: ['p_token'], chem_duel_join: ['p_token','p_code'], chem_duel_get: ['p_token','p_code'], chem_duel_draw: ['p_token','p_code','p_graph'], chem_duel_answer: ['p_token','p_code','p_antwoord','p_juist'], chem_duel_next: ['p_token','p_code'] };
http.createServer((q, r) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json' };
  if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
  const m = q.url.match(/\/rest\/v1\/rpc\/(\w+)/); if (!m || !ARGS[m[1]]) { r.writeHead(404, cors); return r.end('{}'); }
  let b = ''; q.on('data', d => b += d); q.on('end', async () => {
    const body = JSON.parse(b || '{}'), fn = m[1], names = ARGS[fn];
    const vals = names.map(n => (n === 'p_data' || n === 'p_graph') ? JSON.stringify(body[n]) : body[n]);
    const c = await pool.connect();
    try {
      await c.query('set role anon');
      const sql = fn === 'chem_klassement' ? `select * from ${fn}($1)` : `select ${fn}(${names.map((n, i) => n + ' => $' + (i + 1)).join(',')}) as x`;
      const res = await c.query(sql, vals);
      r.writeHead(200, cors); r.end(JSON.stringify(fn === 'chem_klassement' ? res.rows : res.rows[0].x));
    } catch (e) { r.writeHead(400, cors); r.end(JSON.stringify({ message: e.message })); }
    finally { await c.query('reset role'); c.release(); }
  });
}).listen(54321, () => console.log('mock op 54321'));

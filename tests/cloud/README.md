# Tests voor accounts en duel

Deze tests draaien tegen een lokale Postgres met `supabase/setup.sql` en een kleine nabootsing van de Supabase-RPC (`mock-server.js`, luistert op poort 54321).

1. Start Postgres (16) en voer `supabase/setup.sql` uit (maak eerst de rollen `anon` en `authenticated`).
2. `npm i pg` en pas in `mock-server.js` het pad naar `pg` en de Postgres-socket aan.
3. `node tests/cloud/mock-server.js &`
4. `node tests/cloud/accounts.mjs` en `node tests/cloud/duel.mjs`

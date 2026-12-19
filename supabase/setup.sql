-- Chemifying – accounts met gebruikersnaam + pincode (6 cijfers), zonder e-mail.
-- Eenmalig uitvoeren in Supabase: SQL Editor → New query → plak alles → Run.
-- Veilig om opnieuw uit te voeren (alles is "create or replace" / "if not exists").
--
-- Ontwerp:
--  * De tabellen zijn niet rechtstreeks leesbaar of schrijfbaar van buitenaf (RLS aan, geen policies).
--  * De website praat alleen via de functies hieronder (RPC). Die controleren alles op de server.
--  * Pincodes worden gehasht met bcrypt (pgcrypto), nooit leesbaar bewaard.
--  * Na 3 foute pincodes: nog maar 1 poging per minuut (afgedwongen op de server).
--  * Er worden geen e-mailadressen, echte namen of IP-adressen bewaard.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.chem_accounts (
  id          uuid primary key default extensions.gen_random_uuid(),
  username    text not null,
  naam        text not null,                 -- zoals de leerling hem typte (hoofdletters)
  pin_hash    text not null,
  fails       int  not null default 0,
  locked_until timestamptz,
  data        jsonb not null default '{}'::jsonb,
  xp          int  not null default 0,
  week        text,
  week_xp     int  not null default 0,
  tier        int  not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint chem_username_ok check (username ~ '^[a-z0-9_-]{3,20}$')
);
create unique index if not exists chem_accounts_username on public.chem_accounts (username);
create index if not exists chem_accounts_week on public.chem_accounts (week, week_xp desc);

create table if not exists public.chem_sessions (
  token      uuid primary key default extensions.gen_random_uuid(),
  account    uuid not null references public.chem_accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);

alter table public.chem_accounts enable row level security;
alter table public.chem_sessions enable row level security;
revoke all on public.chem_accounts from anon, authenticated;
revoke all on public.chem_sessions from anon, authenticated;

-- hulpfunctie: geldige sessie → account-id (sessies verlopen na 180 dagen zonder gebruik)
create or replace function public.chem_session(p_token uuid) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare a uuid;
begin
  update chem_sessions set last_seen = now()
   where token = p_token and last_seen > now() - interval '180 days'
   returning account into a;
  return a;
end $$;
revoke all on function public.chem_session(uuid) from public, anon, authenticated;

create or replace function public.chem_register(p_user text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare u text := lower(trim(p_user)); a chem_accounts; t uuid;
begin
  if u !~ '^[a-z0-9_-]{3,20}$' then
    return json_build_object('ok', false, 'fout', 'naam', 'tekst', 'Kies een gebruikersnaam van 3 tot 20 tekens: letters, cijfers, - of _.');
  end if;
  if p_pin !~ '^[0-9]{6}$' then
    return json_build_object('ok', false, 'fout', 'pin', 'tekst', 'De pincode moet uit precies 6 cijfers bestaan.');
  end if;
  if exists (select 1 from chem_accounts where username = u) then
    return json_build_object('ok', false, 'fout', 'bestaat', 'tekst', 'Deze gebruikersnaam is al in gebruik. Kies een andere.');
  end if;
  insert into chem_accounts (username, naam, pin_hash)
    values (u, trim(p_user), crypt(p_pin, gen_salt('bf', 8)))
    returning * into a;
  insert into chem_sessions (account) values (a.id) returning token into t;
  return json_build_object('ok', true, 'token', t, 'naam', a.naam, 'data', a.data);
exception when unique_violation then
  return json_build_object('ok', false, 'fout', 'bestaat', 'tekst', 'Deze gebruikersnaam is al in gebruik. Kies een andere.');
end $$;

create or replace function public.chem_login(p_user text, p_pin text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a chem_accounts; t uuid; wacht int;
begin
  select * into a from chem_accounts where username = lower(trim(p_user)) for update;
  if not found then
    return json_build_object('ok', false, 'fout', 'onbekend', 'tekst', 'Deze gebruikersnaam bestaat niet.');
  end if;
  if a.locked_until is not null and a.locked_until > now() then
    wacht := ceil(extract(epoch from (a.locked_until - now())))::int;
    return json_build_object('ok', false, 'fout', 'wacht', 'wacht', wacht,
      'tekst', 'Te veel foute pogingen. Probeer opnieuw over ' || wacht || ' seconden.');
  end if;
  if a.pin_hash <> crypt(coalesce(p_pin, ''), a.pin_hash) then
    update chem_accounts set fails = fails + 1,
      locked_until = case when fails + 1 >= 3 then now() + interval '1 minute' else null end
      where id = a.id;
    if a.fails + 1 >= 3 then
      return json_build_object('ok', false, 'fout', 'wacht', 'wacht', 60,
        'tekst', 'Foute pincode. Je hebt 3 keer of meer fout geprobeerd: wacht 1 minuut voor je volgende poging.');
    end if;
    return json_build_object('ok', false, 'fout', 'pin', 'over', 3 - (a.fails + 1),
      'tekst', 'Foute pincode. Nog ' || (3 - (a.fails + 1)) || ' poging(en) voor je 1 minuut moet wachten.');
  end if;
  update chem_accounts set fails = 0, locked_until = null where id = a.id;
  delete from chem_sessions where account = a.id and last_seen < now() - interval '180 days';
  insert into chem_sessions (account) values (a.id) returning token into t;
  return json_build_object('ok', true, 'token', t, 'naam', a.naam, 'data', a.data);
end $$;

create or replace function public.chem_load(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid := chem_session(p_token); a chem_accounts;
begin
  if v_id is null then return json_build_object('ok', false, 'fout', 'sessie'); end if;
  select * into a from chem_accounts where chem_accounts.id = v_id;
  return json_build_object('ok', true, 'naam', a.naam, 'data', a.data, 'updated', a.updated_at);
end $$;

create or replace function public.chem_save(p_token uuid, p_data jsonb, p_xp int, p_week text, p_week_xp int, p_tier int) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid := chem_session(p_token);
begin
  if v_id is null then return json_build_object('ok', false, 'fout', 'sessie'); end if;
  if pg_column_size(p_data) > 600000 then return json_build_object('ok', false, 'fout', 'groot'); end if;
  if p_week !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return json_build_object('ok', false, 'fout', 'week'); end if;
  update chem_accounts set data = p_data,
    xp = greatest(0, least(p_xp, 10000000)),
    week = p_week,
    week_xp = greatest(0, least(p_week_xp, 20000)),
    tier = greatest(0, least(p_tier, 6)),
    updated_at = now()
   where chem_accounts.id = v_id;
  return json_build_object('ok', true);
end $$;

create or replace function public.chem_logout(p_token uuid) returns json
language sql security definer set search_path = public, extensions as $$
  delete from chem_sessions where token = p_token;
  select json_build_object('ok', true);
$$;

-- klassement van één week (enkel gebruikersnaam, rang en week-XP; niets anders)
create or replace function public.chem_klassement(p_week text) returns table (naam text, week_xp int, tier int)
language sql security definer set search_path = public, extensions as $$
  select naam, week_xp, tier from chem_accounts
   where week = p_week and week_xp > 0
   order by week_xp desc, updated_at asc
   limit 50;
$$;

grant execute on function public.chem_register(text, text) to anon, authenticated;
grant execute on function public.chem_login(text, text) to anon, authenticated;
grant execute on function public.chem_load(uuid) to anon, authenticated;
grant execute on function public.chem_save(uuid, jsonb, int, text, int, int) to anon, authenticated;
grant execute on function public.chem_logout(uuid) to anon, authenticated;
grant execute on function public.chem_klassement(text) to anon, authenticated;

-- =====================================================================
-- Molecuulduel: 2 spelers, speler 1 maakt een code, speler 2 vult die in.
-- Om beurten tekent de ene een molecule en benoemt de andere ze.
-- =====================================================================
create table if not exists public.chem_duels (
  code       text primary key,
  host       uuid not null references public.chem_accounts(id) on delete cascade,
  guest      uuid references public.chem_accounts(id) on delete cascade,
  host_naam  text not null,
  guest_naam text,
  ronde      int not null default 1,
  rondes     int not null default 6,
  tekenaar   int not null default 1,          -- 1 = host, 2 = gast
  fase       text not null default 'wachten', -- wachten, tekenen, benoemen, uitslag, klaar
  graph      jsonb,
  antwoord   text,
  juist      boolean,
  score1     int not null default 0,
  score2     int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.chem_duels enable row level security;
revoke all on public.chem_duels from anon, authenticated;

create or replace function public.chem_duel_view(d chem_duels, me uuid) returns json
language sql stable set search_path = public as $$
  select json_build_object('ok', true, 'code', d.code, 'ik', case when me = d.host then 1 else 2 end,
    'naam1', d.host_naam, 'naam2', d.guest_naam, 'ronde', d.ronde, 'rondes', d.rondes, 'tekenaar', d.tekenaar,
    'fase', d.fase, 'graph', d.graph, 'antwoord', d.antwoord, 'juist', d.juist, 'score1', d.score1, 'score2', d.score2,
    'updated', d.updated_at);
$$;
revoke all on function public.chem_duel_view(chem_duels, uuid) from public, anon, authenticated;

create or replace function public.chem_duel_new(p_token uuid) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := chem_session(p_token); c text; d chem_duels; n text; i int;
begin
  if me is null then return json_build_object('ok', false, 'fout', 'sessie'); end if;
  delete from chem_duels where updated_at < now() - interval '1 day';
  select naam into n from chem_accounts where id = me;
  loop
    c := '';
    for i in 1..5 loop c := c || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from chem_duels where code = c);
  end loop;
  insert into chem_duels (code, host, host_naam) values (c, me, n) returning * into d;
  return chem_duel_view(d, me);
end $$;

create or replace function public.chem_duel_join(p_token uuid, p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := chem_session(p_token); d chem_duels; n text;
begin
  if me is null then return json_build_object('ok', false, 'fout', 'sessie'); end if;
  select * into d from chem_duels where code = upper(trim(p_code)) for update;
  if not found then return json_build_object('ok', false, 'fout', 'code', 'tekst', 'Deze code bestaat niet (meer). Kijk ze nog eens na.'); end if;
  if d.host = me or d.guest = me then return chem_duel_view(d, me); end if;
  if d.guest is not null then return json_build_object('ok', false, 'fout', 'vol', 'tekst', 'In dit duel spelen al twee spelers.'); end if;
  select naam into n from chem_accounts where id = me;
  update chem_duels set guest = me, guest_naam = n, fase = 'tekenen', updated_at = now() where code = d.code returning * into d;
  return chem_duel_view(d, me);
end $$;

create or replace function public.chem_duel_get(p_token uuid, p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := chem_session(p_token); d chem_duels;
begin
  if me is null then return json_build_object('ok', false, 'fout', 'sessie'); end if;
  select * into d from chem_duels where code = upper(trim(p_code));
  if not found or (d.host <> me and d.guest is distinct from me) then return json_build_object('ok', false, 'fout', 'code', 'tekst', 'Dit duel bestaat niet (meer).'); end if;
  return chem_duel_view(d, me);
end $$;

create or replace function public.chem_duel_draw(p_token uuid, p_code text, p_graph jsonb) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := chem_session(p_token); d chem_duels; ik int;
begin
  if me is null then return json_build_object('ok', false, 'fout', 'sessie'); end if;
  if pg_column_size(p_graph) > 20000 then return json_build_object('ok', false, 'fout', 'groot', 'tekst', 'Deze tekening is te groot.'); end if;
  select * into d from chem_duels where code = upper(trim(p_code)) for update;
  if not found then return json_build_object('ok', false, 'fout', 'code'); end if;
  ik := case when me = d.host then 1 when me = d.guest then 2 else 0 end;
  if ik = 0 or d.fase <> 'tekenen' or d.tekenaar <> ik then return json_build_object('ok', false, 'fout', 'beurt', 'tekst', 'Het is nu niet jouw beurt om te tekenen.'); end if;
  update chem_duels set graph = p_graph, antwoord = null, juist = null, fase = 'benoemen', updated_at = now() where code = d.code returning * into d;
  return chem_duel_view(d, me);
end $$;

create or replace function public.chem_duel_answer(p_token uuid, p_code text, p_antwoord text, p_juist boolean) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := chem_session(p_token); d chem_duels; ik int;
begin
  if me is null then return json_build_object('ok', false, 'fout', 'sessie'); end if;
  select * into d from chem_duels where code = upper(trim(p_code)) for update;
  if not found then return json_build_object('ok', false, 'fout', 'code'); end if;
  ik := case when me = d.host then 1 when me = d.guest then 2 else 0 end;
  if ik = 0 or d.fase <> 'benoemen' or d.tekenaar = ik then return json_build_object('ok', false, 'fout', 'beurt', 'tekst', 'Het is nu niet jouw beurt om te benoemen.'); end if;
  -- juist: benoemer +10, tekenaar +3 (geldige molecule) · fout: tekenaar +5
  update chem_duels set antwoord = left(coalesce(p_antwoord, ''), 200), juist = coalesce(p_juist, false), fase = 'uitslag',
    score1 = score1 + case when p_juist then (case when ik = 1 then 10 else 3 end) else (case when ik = 1 then 0 else 5 end) end,
    score2 = score2 + case when p_juist then (case when ik = 2 then 10 else 3 end) else (case when ik = 2 then 0 else 5 end) end,
    updated_at = now()
   where code = d.code returning * into d;
  return chem_duel_view(d, me);
end $$;

create or replace function public.chem_duel_next(p_token uuid, p_code text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare me uuid := chem_session(p_token); d chem_duels;
begin
  if me is null then return json_build_object('ok', false, 'fout', 'sessie'); end if;
  select * into d from chem_duels where code = upper(trim(p_code)) for update;
  if not found or (d.host <> me and d.guest is distinct from me) then return json_build_object('ok', false, 'fout', 'code'); end if;
  if d.fase = 'uitslag' then
    if d.ronde >= d.rondes then
      update chem_duels set fase = 'klaar', updated_at = now() where code = d.code returning * into d;
    else
      update chem_duels set ronde = ronde + 1, tekenaar = 3 - tekenaar, fase = 'tekenen', graph = null, antwoord = null, juist = null, updated_at = now()
       where code = d.code returning * into d;
    end if;
  end if;
  return chem_duel_view(d, me);
end $$;

grant execute on function public.chem_duel_new(uuid) to anon, authenticated;
grant execute on function public.chem_duel_join(uuid, text) to anon, authenticated;
grant execute on function public.chem_duel_get(uuid, text) to anon, authenticated;
grant execute on function public.chem_duel_draw(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.chem_duel_answer(uuid, text, text, boolean) to anon, authenticated;
grant execute on function public.chem_duel_next(uuid, text) to anon, authenticated;

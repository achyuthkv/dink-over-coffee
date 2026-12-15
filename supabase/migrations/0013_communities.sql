-- Communities: other groups run ladders on this site under their own name.
--
--   communities        one per group; public page at /c/<slug>. A new one
--                      starts 'pending' and goes live once an organizer
--                      (is_organizer(), the Dink Over Coffee admins)
--                      approves it.
--   community_hosts    who runs a community. Anyone can sign up and ask
--                      for a community (request_community below); they
--                      become its owner, and can set it up while pending,
--                      but nothing of theirs is public until approval.
--   ladder_signups     private player details for one event: name, phone,
--                      DUPR ID. Filled by the event's sign-up link or by a
--                      host. Never public: the public roster stays in
--                      ladder_players, which holds names only.
--
-- ladder_events gains a community, a play format (see
-- frontend/src/lib/formats.js), a DUPR switch, an optional points total
-- (Americano), the planned time window, and switches for two links: one
-- for the player sign-up page, one for scoring from the court without a
-- login. Their random tokens sit in ladder_event_links, readable by hosts
-- only; the public reaches the tables only through the security-definer
-- functions at the end, which check them.
--
-- Organizers keep full access to everything (the existing is_organizer()
-- policies stay). Existing ladders move to a 'dink-over-coffee' community.

-- ── Communities ────────────────────────────────────────────────────────
create table communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  city text check (char_length(city) <= 60),
  about text check (char_length(about) <= 400),
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

create table community_hosts (
  community_id uuid not null references communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'host' check (role in ('owner', 'host')),
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);
create index community_hosts_user_idx on community_hosts(user_id);

-- Security definer so policies can call it without recursing through
-- community_hosts' own RLS.
create or replace function is_community_host(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select is_organizer() or exists (
    select 1 from community_hosts h where h.community_id = cid and h.user_id = auth.uid()
  );
$$;

create or replace function community_is_public(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from communities c where c.id = cid and c.status = 'approved');
$$;

-- Only organizers change status or slug; hosts edit name, city and about.
create or replace function communities_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if not is_organizer() and (new.status is distinct from old.status or new.slug is distinct from old.slug
     or new.created_by is distinct from old.created_by) then
    raise exception 'Only the site organizers can change a community''s status or link.'
      using errcode = 'insufficient_privilege';
  end if;
  if new.status = 'approved' and old.status <> 'approved' then new.approved_at := now(); end if;
  return new;
end;
$$;
create trigger communities_guard before update on communities for each row execute function communities_guard();

alter table communities enable row level security;
alter table community_hosts enable row level security;

create policy organizer_all_communities on communities for all to authenticated using (is_organizer()) with check (is_organizer());
create policy public_read_communities on communities for select to anon, authenticated using (status = 'approved');
create policy host_read_community on communities for select to authenticated using (is_community_host(id));
create policy host_update_community on communities for update to authenticated using (is_community_host(id)) with check (is_community_host(id));

create policy organizer_all_community_hosts on community_hosts for all to authenticated using (is_organizer()) with check (is_organizer());
create policy host_read_cohosts on community_hosts for select to authenticated using (is_community_host(community_id));

-- Ask for a community. The caller becomes its owner; it stays pending until
-- an organizer approves it. One pending request per person.
create or replace function request_community(p_name text, p_slug text, p_city text default null, p_about text default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first.' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from communities c join community_hosts h on h.community_id = c.id
             where h.user_id = auth.uid() and c.status = 'pending') then
    raise exception 'You already have a request waiting for approval.' using errcode = 'check_violation';
  end if;
  if exists (select 1 from communities where slug = lower(btrim(p_slug))) then
    raise exception 'That link is taken. Try another.' using errcode = 'unique_violation';
  end if;
  insert into communities (slug, name, city, about, created_by)
  values (lower(btrim(p_slug)), btrim(p_name), nullif(btrim(p_city), ''), nullif(btrim(p_about), ''), auth.uid())
  returning id into v_id;
  insert into community_hosts (community_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end;
$$;
revoke all on function request_community(text, text, text, text) from public, anon;
grant execute on function request_community(text, text, text, text) to authenticated;

-- ── Ladder events: community, format, DUPR, links ─────────────────────
insert into communities (slug, name, city, status, approved_at)
values ('dink-over-coffee', 'Dink Over Coffee', 'Bengaluru', 'approved', now());

alter table ladder_events
  add column community_id uuid references communities(id) on delete cascade,
  add column format text not null default 'rotating'
    check (format in ('singles', 'doubles', 'rotating', 'americano', 'kotc')),
  add column is_dupr boolean not null default true,
  add column points_total smallint check (points_total between 4 and 99),
  add column time_window_minutes smallint check (time_window_minutes between 15 and 720),
  add column game_minutes smallint check (game_minutes between 3 and 90),
  add column signup_open boolean not null default false,
  add column score_link_on boolean not null default false;

-- The link tokens are secrets, so they live in their own table that only
-- hosts can read (ladder_events itself is public once out of draft).
create table ladder_event_links (
  event_id uuid primary key references ladder_events(id) on delete cascade,
  signup_token uuid not null default gen_random_uuid(),
  score_token uuid not null default gen_random_uuid()
);

create or replace function ladder_events_make_links()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into ladder_event_links (event_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
create trigger ladder_events_make_links after insert on ladder_events
for each row execute function ladder_events_make_links();

update ladder_events set community_id = (select id from communities where slug = 'dink-over-coffee');
insert into ladder_event_links (event_id) select id from ladder_events on conflict do nothing;
alter table ladder_events alter column community_id set not null;

-- Ladders made without naming a community (the organizer admin screen)
-- belong to Dink Over Coffee.
create or replace function default_community_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$ select id from communities where slug = 'dink-over-coffee' $$;
alter table ladder_events alter column community_id set default default_community_id();
create index ladder_events_community_idx on ladder_events(community_id, event_date desc);

-- Singles fixtures have no second player a side. Ties are allowed by the
-- table and refused by the trigger below unless the format permits them.
alter table ladder_fixtures alter column a2 drop not null, alter column b2 drop not null;
alter table ladder_fixtures drop constraint ladder_fixtures_check;
alter table ladder_fixtures drop constraint ladder_fixtures_check1;
alter table ladder_fixtures add constraint ladder_fixtures_players_check check (
  (a2 is null) = (b2 is null)
  and a1 <> b1
  and (a2 is null or (a1 <> a2 and a1 <> b2 and a2 <> b1 and a2 <> b2 and b1 <> b2))
);
alter table ladder_fixtures add constraint ladder_fixtures_score_check check (
  (status = 'completed' and score_a is not null and score_b is not null)
  or (status = 'scheduled' and score_a is null and score_b is null)
);

create or replace function ladder_score_rules()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  e ladder_events;
begin
  if new.status <> 'completed' then return new; end if;
  select * into e from ladder_events where id = new.event_id;
  if new.score_a = new.score_b and (e.format <> 'americano' or e.is_dupr) then
    raise exception 'A game can''t end in a tie.' using errcode = 'check_violation';
  end if;
  if e.format = 'americano' and e.points_total is not null and new.score_a + new.score_b <> e.points_total then
    raise exception 'The two scores should add up to %.', e.points_total using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger ladder_fixtures_score_rules before insert or update on ladder_fixtures
for each row execute function ladder_score_rules();

-- ── Sign-ups (private) ────────────────────────────────────────────────
create table ladder_signups (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references ladder_events(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  phone text check (phone ~ '^\+?[0-9]{10,15}$'),
  dupr_id text check (dupr_id ~ '^[A-Z0-9]{4,10}$'),
  partner_name text check (char_length(partner_name) <= 60),
  ladder_player_id uuid references ladder_players(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index ladder_signups_phone_uniq on ladder_signups(event_id, phone) where phone is not null;
create index ladder_signups_event_idx on ladder_signups(event_id);

alter table ladder_players add column dupr_id text check (dupr_id ~ '^[A-Z0-9]{4,10}$');

-- ── RLS: hosts manage their community's events ────────────────────────
alter table ladder_signups enable row level security;

create policy organizer_all_ladder_signups on ladder_signups for all to authenticated using (is_organizer()) with check (is_organizer());
create policy host_all_ladder_signups on ladder_signups for all to authenticated
  using (exists (select 1 from ladder_events e where e.id = ladder_signups.event_id and is_community_host(e.community_id)))
  with check (exists (select 1 from ladder_events e where e.id = ladder_signups.event_id and is_community_host(e.community_id)));

create policy host_all_ladder_events on ladder_events for all to authenticated
  using (is_community_host(community_id)) with check (is_community_host(community_id));
create policy host_all_ladder_players on ladder_players for all to authenticated
  using (exists (select 1 from ladder_events e where e.id = ladder_players.event_id and is_community_host(e.community_id)))
  with check (exists (select 1 from ladder_events e where e.id = ladder_players.event_id and is_community_host(e.community_id)));
create policy host_all_ladder_fixtures on ladder_fixtures for all to authenticated
  using (exists (select 1 from ladder_events e where e.id = ladder_fixtures.event_id and is_community_host(e.community_id)))
  with check (exists (select 1 from ladder_events e where e.id = ladder_fixtures.event_id and is_community_host(e.community_id)));

-- Public reads: only events of approved communities. The link tokens are
-- in ladder_event_links, which has no public policy.
drop policy public_read_ladder_events on ladder_events;
drop policy public_read_ladder_players on ladder_players;
drop policy public_read_ladder_fixtures on ladder_fixtures;
create policy public_read_ladder_events on ladder_events for select to anon, authenticated
  using (status <> 'draft' and community_is_public(community_id));
create policy public_read_ladder_players on ladder_players for select to anon, authenticated using (
  exists (select 1 from ladder_events e where e.id = ladder_players.event_id and e.status <> 'draft' and community_is_public(e.community_id))
);
create policy public_read_ladder_fixtures on ladder_fixtures for select to anon, authenticated using (
  exists (select 1 from ladder_events e where e.id = ladder_fixtures.event_id and e.status <> 'draft' and community_is_public(e.community_id))
);

alter table ladder_event_links enable row level security;
create policy host_all_ladder_event_links on ladder_event_links for all to authenticated
  using (exists (select 1 from ladder_events e where e.id = ladder_event_links.event_id and is_community_host(e.community_id)))
  with check (exists (select 1 from ladder_events e where e.id = ladder_event_links.event_id and is_community_host(e.community_id)));

-- ── Public actions by link ────────────────────────────────────────────

-- What the sign-up page shows. Null if the link is wrong or closed.
create or replace function ladder_signup_info(p_event uuid, p_token uuid)
returns table (event_name text, event_date date, venue text, format text, is_dupr boolean,
               community_name text, community_slug text, signups int)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.name, e.event_date, e.venue, e.format, e.is_dupr, c.name, c.slug,
         (select count(*)::int from ladder_signups s where s.event_id = e.id)
  from ladder_events e join communities c on c.id = e.community_id
  join ladder_event_links l on l.event_id = e.id
  where e.id = p_event and l.signup_token = p_token and e.signup_open and c.status = 'approved';
$$;

create or replace function ladder_signup(p_event uuid, p_token uuid, p_name text, p_phone text,
                                         p_dupr text default null, p_partner text default null)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  e ladder_events;
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_dupr text := nullif(upper(regexp_replace(coalesce(p_dupr, ''), '\s', '', 'g')), '');
  v_id uuid;
begin
  select ev.* into e from ladder_events ev join communities c on c.id = ev.community_id
  join ladder_event_links l on l.event_id = ev.id
  where ev.id = p_event and l.signup_token = p_token and ev.signup_open and c.status = 'approved';
  if not found then
    raise exception 'This sign-up link is closed or not valid.' using errcode = 'insufficient_privilege';
  end if;
  if v_phone !~ '^\+?[0-9]{10,15}$' then
    raise exception 'Enter a valid phone number.' using errcode = 'check_violation';
  end if;
  if e.is_dupr and v_dupr is null then
    raise exception 'This is a DUPR event: your DUPR ID is required.' using errcode = 'check_violation';
  end if;
  if (select count(*) from ladder_signups where event_id = e.id) >= 200 then
    raise exception 'Sign-ups are full.' using errcode = 'check_violation';
  end if;
  insert into ladder_signups (event_id, name, phone, dupr_id, partner_name)
  values (e.id, btrim(p_name), v_phone, v_dupr, nullif(btrim(coalesce(p_partner, '')), ''))
  on conflict (event_id, phone) where phone is not null do update
    set name = excluded.name, dupr_id = excluded.dupr_id, partner_name = excluded.partner_name
  returning id into v_id;
  return v_id;
end;
$$;

-- Score from the court. Only for a live event with its scoring link on,
-- and only scores: the draw can't be changed this way.
create or replace function ladder_score_by_link(p_event uuid, p_token uuid, p_fixture uuid, p_a int, p_b int)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from ladder_events e join communities c on c.id = e.community_id
                 join ladder_event_links l on l.event_id = e.id
                 where e.id = p_event and l.score_token = p_token and e.score_link_on
                   and e.status = 'live' and c.status = 'approved') then
    raise exception 'This scoring link is off or not valid.' using errcode = 'insufficient_privilege';
  end if;
  if p_a is null or p_b is null or p_a not between 0 and 99 or p_b not between 0 and 99 then
    raise exception 'Scores must be whole numbers from 0 to 99.' using errcode = 'check_violation';
  end if;
  update ladder_fixtures set score_a = p_a, score_b = p_b, status = 'completed'
  where id = p_fixture and event_id = p_event;
  if not found then
    raise exception 'That game is not part of this event.' using errcode = 'no_data_found';
  end if;
end;
$$;

revoke all on function ladder_signup_info(uuid, uuid) from public;
revoke all on function ladder_signup(uuid, uuid, text, text, text, text) from public;
revoke all on function ladder_score_by_link(uuid, uuid, uuid, int, int) from public;
grant execute on function ladder_signup_info(uuid, uuid) to anon, authenticated;
grant execute on function ladder_signup(uuid, uuid, text, text, text, text) to anon, authenticated;
grant execute on function ladder_score_by_link(uuid, uuid, uuid, int, int) to anon, authenticated;
revoke all on function is_community_host(uuid) from public;
revoke all on function community_is_public(uuid) from public;
grant execute on function is_community_host(uuid) to anon, authenticated;
grant execute on function community_is_public(uuid) to anon, authenticated;

-- ── Tighten what any signed-in user could reach ───────────────────────
-- Until now every signed-in account was an organizer, referee or member.
-- Community hosts are a new kind of signed-in user, so close two gaps:
--  * tournaments and their teams/matches were readable by any signed-in
--    user (includes the contact phone); limit to organizers and referees.
--  * any signed-in user could upload to the payment QR bucket.
-- Signed-in users who aren't staff now see exactly what anonymous visitors
-- see (the public_read_* policies), not unpublished tournaments.
do $$
declare
  t text;
begin
  foreach t in array array['tournaments', 'tournament_categories', 'tournament_groups', 'tournament_courts', 'tournament_teams', 'tournament_matches'] loop
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'read_' || t || '_authenticated') then
      execute format('drop policy %I on %I', 'read_' || t || '_authenticated', t);
      execute format('create policy %I on %I for select to authenticated using (is_organizer() or is_referee())', 'read_' || t || '_staff', t);
    end if;
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'public_read_' || t) then
      execute format('alter policy %I on %I to anon, authenticated', 'public_read_' || t, t);
    end if;
  end loop;
end $$;

do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Allow authenticated upload') then
    drop policy "Allow authenticated upload" on storage.objects;
    create policy "Allow organizer upload" on storage.objects for insert to authenticated
      with check (bucket_id = 'Payment QR codes' and is_organizer());
  end if;
end $$;

-- Realtime for the new table is not needed: sign-ups are host-only.

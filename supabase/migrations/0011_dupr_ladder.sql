-- DUPR ladder: rotating-partner play for a session ("king/queen of the
-- court"). Everyone partners and plays against everyone else as evenly as
-- the courts and rounds allow, and standings are per player, not per team
-- -- which is why this doesn't reuse tournament_teams/tournament_matches
-- (those assume fixed teams).
--
--   ladder_events    one per session run in this format
--   ladder_players   the roster, pulled from the session's entries (and
--                    partners) or added by hand; names only, no contact
--                    details, so the public Live page can read every column
--   ladder_fixtures  one doubles game: round, court, two players a side,
--                    and the score once it's in
--
-- Player references use the default NO ACTION (checked at end of statement)
-- rather than RESTRICT, so deleting a whole event cascades cleanly while
-- deleting a single player who still has fixtures is refused.
--
-- Locking: an organizer can lock an event's fixtures. While locked, the
-- database refuses to add, delete or rearrange fixtures (or roster rows)
-- -- only scores can change -- so entering results can't accidentally
-- wreck the draw. Enforced by triggers below, not just in the UI.
--
-- Access: organizers (is_organizer(), see 0001/0003) do everything. Anyone
-- can read an event once it's out of draft, for the Live page.

create table ladder_events (
  id uuid primary key default gen_random_uuid(),
  session_id text references sessions(id) on delete set null,
  name text not null,
  -- Copied from the session when the ladder is made, so the public Live
  -- page can show them without reading the sessions table.
  event_date date,
  venue text,
  courts smallint not null default 2 check (courts between 1 and 12),
  status text not null default 'draft' check (status in ('draft', 'live', 'completed')),
  fixtures_locked boolean not null default false,
  created_at timestamptz not null default now()
);

create table ladder_players (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references ladder_events(id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  source_player_id bigint references players(id) on delete set null,
  is_partner boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (event_id, source_player_id, is_partner)
);

create table ladder_fixtures (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references ladder_events(id) on delete cascade,
  round int not null check (round >= 1),
  court int not null check (court >= 1),
  a1 uuid not null references ladder_players(id),
  a2 uuid not null references ladder_players(id),
  b1 uuid not null references ladder_players(id),
  b2 uuid not null references ladder_players(id),
  score_a int check (score_a >= 0),
  score_b int check (score_b >= 0),
  status text not null default 'scheduled' check (status in ('scheduled', 'completed')),
  updated_at timestamptz not null default now(),
  unique (event_id, round, court),
  check (a1 <> a2 and a1 <> b1 and a1 <> b2 and a2 <> b1 and a2 <> b2 and b1 <> b2),
  -- A completed game has both scores and a winner; a scheduled one has neither.
  check (
    (status = 'completed' and score_a is not null and score_b is not null and score_a <> score_b)
    or (status = 'scheduled' and score_a is null and score_b is null)
  )
);

create index ladder_events_session_id_idx on ladder_events(session_id);
create index ladder_players_event_id_idx on ladder_players(event_id);
create index ladder_fixtures_event_id_idx on ladder_fixtures(event_id, round, court);

-- ── Lock guard ─────────────────────────────────────────────────────────
create or replace function ladder_guard_locked()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_locked boolean;
begin
  select fixtures_locked into v_locked from ladder_events
  where id = coalesce(new.event_id, old.event_id);

  if not coalesce(v_locked, false) then
    if tg_table_name = 'ladder_fixtures' and tg_op = 'UPDATE' then
      new.updated_at := now();
    end if;
    return coalesce(new, old);
  end if;

  if tg_op in ('INSERT', 'DELETE') then
    raise exception 'Fixtures are locked. Unlock them first to add or remove %.',
      case tg_table_name when 'ladder_fixtures' then 'fixtures' else 'players' end
      using errcode = 'check_violation';
  end if;

  if tg_table_name = 'ladder_fixtures' then
    if (new.event_id, new.round, new.court, new.a1, new.a2, new.b1, new.b2)
       is distinct from (old.event_id, old.round, old.court, old.a1, old.a2, old.b1, old.b2) then
      raise exception 'Fixtures are locked. Only scores can change until they are unlocked.'
        using errcode = 'check_violation';
    end if;
    new.updated_at := now();
  elsif tg_table_name = 'ladder_players' then
    if new.event_id is distinct from old.event_id then
      raise exception 'Fixtures are locked. Unlock them first to move players.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger ladder_fixtures_guard
before insert or update or delete on ladder_fixtures
for each row execute function ladder_guard_locked();

create trigger ladder_players_guard
before insert or update or delete on ladder_players
for each row execute function ladder_guard_locked();

-- A locked event can't be deleted either (its fixtures can't be).
-- Courts can't change under a locked draw.
create or replace function ladder_guard_event()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' and old.fixtures_locked then
    raise exception 'Fixtures are locked. Unlock them before deleting this ladder.'
      using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and old.fixtures_locked and new.fixtures_locked and new.courts <> old.courts then
    raise exception 'Fixtures are locked. Unlock them before changing the number of courts.'
      using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger ladder_events_guard
before update or delete on ladder_events
for each row execute function ladder_guard_event();

-- ── RLS ────────────────────────────────────────────────────────────────
alter table ladder_events enable row level security;
alter table ladder_players enable row level security;
alter table ladder_fixtures enable row level security;

create policy organizer_all_ladder_events on ladder_events for all to authenticated using (is_organizer()) with check (is_organizer());
create policy organizer_all_ladder_players on ladder_players for all to authenticated using (is_organizer()) with check (is_organizer());
create policy organizer_all_ladder_fixtures on ladder_fixtures for all to authenticated using (is_organizer()) with check (is_organizer());

create policy public_read_ladder_events on ladder_events for select to anon, authenticated using (status <> 'draft');
create policy public_read_ladder_players on ladder_players for select to anon, authenticated using (
  exists (select 1 from ladder_events e where e.id = ladder_players.event_id and e.status <> 'draft')
);
create policy public_read_ladder_fixtures on ladder_fixtures for select to anon, authenticated using (
  exists (select 1 from ladder_events e where e.id = ladder_fixtures.event_id and e.status <> 'draft')
);

-- ── Realtime (Live page updates as scores come in) ─────────────────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table ladder_events, ladder_players, ladder_fixtures;
  end if;
end $$;

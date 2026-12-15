-- One scoring link per court. The host can share the event's scoring link
-- (every court) or, when they'd rather each court only touch its own
-- games, a separate link per court. A court link is derived from the
-- event's score token, so it needs no new column, turns off with the same
-- "Scoring link" switch, and can't be guessed without the event token.
-- The database checks the court: a Court 2 link can't score a Court 1 game.

create or replace function ladder_court_token(p_token uuid, p_court int)
returns uuid
language sql
immutable
set search_path = public, pg_temp
as $$
  select md5(p_token::text || ':court:' || p_court::text)::uuid;
$$;

-- The court links for hosts. Runs as the caller, so the RLS on
-- ladder_event_links decides: only the club's hosts (and organizers) get rows.
create or replace function ladder_court_links(p_event uuid)
returns table (court int, token uuid)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select c::int, ladder_court_token(l.score_token, c::int)
    from ladder_event_links l
    join ladder_events e on e.id = l.event_id
    cross join lateral generate_series(1, greatest(
      e.courts,
      coalesce((select max(f.court) from ladder_fixtures f where f.event_id = e.id), 0)
    )) c
   where l.event_id = p_event
   order by 1;
$$;

-- Score from the court: the event link scores any game, a court link only
-- that court's games.
create or replace function ladder_score_by_link(p_event uuid, p_token uuid, p_fixture uuid, p_a int, p_b int)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_token uuid;
  v_court int;
  v_other int;
begin
  select l.score_token into v_token
    from ladder_events e
    join communities c on c.id = e.community_id
    join ladder_event_links l on l.event_id = e.id
   where e.id = p_event and e.score_link_on and e.status = 'live' and c.status = 'approved';
  if v_token is null then
    raise exception 'This scoring link is off or not valid.' using errcode = 'insufficient_privilege';
  end if;

  select f.court into v_court from ladder_fixtures f where f.id = p_fixture and f.event_id = p_event;
  if v_court is null then
    raise exception 'That game is not part of this event.' using errcode = 'no_data_found';
  end if;

  if p_token is distinct from v_token and p_token is distinct from ladder_court_token(v_token, v_court) then
    select c into v_other from generate_series(1, 99) c where ladder_court_token(v_token, c) = p_token;
    if v_other is not null then
      raise exception 'This link is for Court %. That game is on Court %.', v_other, v_court using errcode = 'insufficient_privilege';
    end if;
    raise exception 'This scoring link is off or not valid.' using errcode = 'insufficient_privilege';
  end if;

  if p_a is null or p_b is null or p_a not between 0 and 99 or p_b not between 0 and 99 then
    raise exception 'Scores must be whole numbers from 0 to 99.' using errcode = 'check_violation';
  end if;
  update ladder_fixtures set score_a = p_a, score_b = p_b, status = 'completed'
   where id = p_fixture and event_id = p_event;
end;
$$;

revoke all on function ladder_court_token(uuid, int) from public;
revoke all on function ladder_court_links(uuid) from public;
revoke all on function ladder_score_by_link(uuid, uuid, uuid, int, int) from public;
grant execute on function ladder_court_token(uuid, int) to authenticated;
grant execute on function ladder_court_links(uuid) to authenticated;
grant execute on function ladder_score_by_link(uuid, uuid, uuid, int, int) to anon, authenticated;

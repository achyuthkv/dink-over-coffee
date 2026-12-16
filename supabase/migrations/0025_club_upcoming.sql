-- Club pages show what's coming up, and sign-up links count everyone in.
--
-- 1. ladder_signup_info counted only people who used the sign-up link, so
--    an event whose host added the roster by hand said "0 signed up".
--    It now counts the active roster plus link sign-ups not yet on it.
-- 2. Club pages listed finished and live events only: events still taking
--    sign-ups are drafts, which the public can't read. club_upcoming lists
--    them (name, date, place, count; nothing private), for one club or all.
--    It also returns the start and end time, for the "when and where" at
--    the top of the sign-up page (a new return type, so it is re-created).
-- 3. signup_public: the host chooses whether the club page shows a Sign up
--    button. Only then does club_upcoming return the sign-up token. Off by
--    default, so a link shared in a private group stays private.

alter table ladder_events add column if not exists signup_public boolean not null default false;

-- Everyone in: the active roster, plus link sign-ups not yet added to it.
create or replace function ladder_event_count(p_event uuid)
returns int
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (select count(*)::int from ladder_players p where p.event_id = p_event and p.active)
       + (select count(*)::int from ladder_signups s where s.event_id = p_event and s.ladder_player_id is null);
$$;
revoke all on function ladder_event_count(uuid) from public, anon, authenticated;

drop function if exists ladder_signup_info(uuid, uuid);
create function ladder_signup_info(p_event uuid, p_token uuid)
returns table (event_name text, event_date date, venue text, format text, is_dupr boolean,
               community_name text, community_slug text, signups int,
               start_time time, end_time time)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select e.name, e.event_date, e.venue, e.format, e.is_dupr, c.name, c.slug, ladder_event_count(e.id),
         e.start_time, e.end_time
  from ladder_events e join communities c on c.id = e.community_id
  join ladder_event_links l on l.event_id = e.id
  where e.id = p_event and l.signup_token = p_token and e.signup_open and c.status = 'approved';
$$;
revoke all on function ladder_signup_info(uuid, uuid) from public;
grant execute on function ladder_signup_info(uuid, uuid) to anon, authenticated;

-- Events taking sign-ups at approved clubs, today or later (or undated).
create or replace function club_upcoming(p_slug text default null)
returns table (community_slug text, id uuid, name text, event_date date, start_time time, end_time time,
               venue text, format text, is_dupr boolean, players int, signup_token uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.slug, e.id, e.name, e.event_date, e.start_time, e.end_time, e.venue, e.format, e.is_dupr,
         ladder_event_count(e.id),
         case when e.signup_public then l.signup_token end
  from ladder_events e
  join communities c on c.id = e.community_id
  left join ladder_event_links l on l.event_id = e.id
  where e.status = 'draft' and e.signup_open and c.status = 'approved'
    and (p_slug is null or c.slug = p_slug)
    and (e.event_date is null or e.event_date >= (now() at time zone 'Asia/Kolkata')::date)
  order by e.event_date nulls last, e.start_time nulls last
  limit 100;
$$;
revoke all on function club_upcoming(text) from public;
grant execute on function club_upcoming(text) to anon, authenticated;

notify pgrst, 'reload schema';

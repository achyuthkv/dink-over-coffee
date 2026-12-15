-- Login lifetimes, on the free plan. Supabase's own "time-box" and
-- "inactivity timeout" settings need a paid plan, so an hourly job here does
-- the same: it deletes expired logins from auth.sessions, which also deletes
-- their refresh tokens (cascade). The browser can then no longer renew its
-- access token, so the person is signed out within the hour that token has
-- left, and has to sign in again.
--
--                 unused for     signed in more than
--   organizers    3 days         14 days ago
--   everyone else 30 days        90 days ago
--
-- Organizers (app_metadata.role = 'admin') see payments and players'
-- phone numbers, so theirs are shorter. Change the intervals here and
-- re-run this file to adjust.

create or replace function expire_auth_sessions()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  with expired as (
    select s.id
      from auth.sessions s
      join auth.users u on u.id = s.user_id
      cross join lateral (
        select greatest(s.created_at, s.updated_at, s.refreshed_at at time zone 'UTC') as last_used,
               coalesce(u.raw_app_meta_data->>'role', '') = 'admin' as organizer
      ) x
     where (x.organizer and (x.last_used < now() - interval '3 days' or s.created_at < now() - interval '14 days'))
        or (not x.organizer and (x.last_used < now() - interval '30 days' or s.created_at < now() - interval '90 days'))
  )
  delete from auth.sessions s using expired e where s.id = e.id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function expire_auth_sessions() from public, anon, authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'expire-auth-sessions';
select cron.schedule('expire-auth-sessions', '17 * * * *', $$select public.expire_auth_sessions()$$);

-- Once an event is Final its scores are locked: no game can be scored,
-- changed or cleared, and no game added. To fix a score, the host sets the
-- event back to Live, fixes it, and sets it to Final again. Checked here,
-- so it holds for every screen and link, not just the host app.
-- Deleting games stays allowed, so a Final event can still be deleted.

create or replace function ladder_guard_final()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if exists (select 1 from ladder_events where id = new.event_id and status = 'completed') then
    raise exception 'This event is Final, so its scores are locked. Set it back to Live to change a score.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger ladder_fixtures_final_guard
before insert or update on ladder_fixtures
for each row execute function ladder_guard_final();

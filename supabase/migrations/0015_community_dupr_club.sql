-- Each community uploads to its own DUPR club, so the club ID used in the
-- bulk-upload CSV is per community (Dink Over Coffee: 4539630984).
alter table communities add column dupr_club_id text check (dupr_club_id ~ '^[0-9]{4,15}$');
update communities set dupr_club_id = '4539630984' where slug = 'dink-over-coffee';

-- Organizers' list of communities with the requester's sign-in email
-- (auth.users isn't readable from the app), newest first.
create or replace function community_requests()
returns table (id uuid, slug text, name text, city text, about text, status text,
               created_at timestamptz, approved_at timestamptz, owner_email text, events int)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.id, c.slug, c.name, c.city, c.about, c.status, c.created_at, c.approved_at,
         (select u.email from auth.users u where u.id = c.created_by)::text,
         (select count(*)::int from ladder_events e where e.community_id = c.id)
  from communities c
  where is_organizer()
  order by (c.status = 'pending') desc, c.created_at desc;
$$;
revoke all on function community_requests() from public, anon;
grant execute on function community_requests() to authenticated;

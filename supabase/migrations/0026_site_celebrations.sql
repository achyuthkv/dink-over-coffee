-- Holiday themes: festive effects (glitter, fireworks, diyas, ...) and a
-- floating wish on the public site, switched on and off from /admin.
--
-- One row per celebration, keyed by the preset it came from
-- (frontend/src/lib/celebrations.js) or `custom-...` for one-offs. The site
-- shows the enabled row whose optional window (starts_at..ends_at) covers
-- now; if several do, the one that started most recently wins.
--
-- Access: organizers do everything. Visitors can read enabled rows only, so
-- drafts and switched-off themes stay private (and admins can preview them,
-- being signed in on the same site).

create table site_celebrations (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  enabled boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  effects text[] not null default '{}',
  palette text not null default 'gold',
  intensity text not null default 'medium' check (intensity in ('low', 'medium', 'high')),
  -- Seconds the moving effects play after a page opens; 0 keeps them going.
  run_for integer not null default 0 check (run_for >= 0 and run_for <= 600),
  -- Public pages the effects appear on (home, events, shop, live, fame, clubs).
  pages text[] not null default '{home,shop,fame}',
  show_message boolean not null default true,
  title text,
  message text,
  signoff text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create index site_celebrations_enabled_idx on site_celebrations (enabled) where enabled;

create or replace function touch_site_celebrations() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger site_celebrations_touch before update on site_celebrations
  for each row execute function touch_site_celebrations();

alter table site_celebrations enable row level security;

create policy organizer_all_site_celebrations on site_celebrations
  for all to authenticated using (is_organizer()) with check (is_organizer());

create policy public_read_site_celebrations on site_celebrations
  for select to anon, authenticated using (enabled);

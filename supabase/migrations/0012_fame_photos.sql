-- Wall of Fame podium photos.
--
-- An organizer uploads one photo per finished DUPR ladder. It shows on
-- /fame and is drawn into the Instagram story players share, so they don't
-- have to find the photo themselves.
--
-- Photos live in a public Storage bucket: anyone can open one by its link
-- (the site and the story need that), but only organizers can add, replace
-- or remove them, and nobody can list the bucket. The admin screen shrinks
-- and re-encodes each photo before upload, which also drops its EXIF data
-- (including location).

alter table ladder_events
  add column podium_photo_path text,
  -- Which part of the photo stays in view when it's cropped: 0 keeps the
  -- top, 1 the bottom. Faces usually sit around the top third.
  add column podium_photo_focus real not null default 0.35
    check (podium_photo_focus between 0 and 1);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fame-photos', 'fame-photos', true, 5242880, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;

-- Public read goes through the public-bucket URL, which needs no policy.
-- These cover the organizer's own reads (needed to replace or remove) and writes.
create policy fame_photos_organizer_select on storage.objects for select to authenticated
  using (bucket_id = 'fame-photos' and public.is_organizer());
create policy fame_photos_organizer_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'fame-photos' and public.is_organizer());
create policy fame_photos_organizer_update on storage.objects for update to authenticated
  using (bucket_id = 'fame-photos' and public.is_organizer())
  with check (bucket_id = 'fame-photos' and public.is_organizer());
create policy fame_photos_organizer_delete on storage.objects for delete to authenticated
  using (bucket_id = 'fame-photos' and public.is_organizer());

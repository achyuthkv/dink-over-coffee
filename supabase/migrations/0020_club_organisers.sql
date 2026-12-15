-- Club organisers: owners invite more organisers by email, remove them,
-- and hand over ownership. A club always keeps at least one owner.
--
-- Invites are by email and are claimed when that person signs in with a
-- confirmed address, so adding someone never reveals whether the email
-- already has an account.

create table community_invites (
  community_id uuid not null references communities(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (community_id, email)
);
alter table community_invites enable row level security;
create policy organizer_all_community_invites on community_invites for all to authenticated using (is_organizer()) with check (is_organizer());
create policy host_read_community_invites on community_invites for select to authenticated using (is_community_host(community_id));

create or replace function is_community_owner(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select is_organizer() or exists (
    select 1 from community_hosts h where h.community_id = cid and h.user_id = auth.uid() and h.role = 'owner'
  );
$$;

-- Organisers and open invites, with emails, for anyone who runs the club.
create or replace function community_organisers(p_community uuid)
returns table (user_id uuid, email text, role text, added_at timestamptz, pending boolean)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not is_community_host(p_community) then
    raise exception 'Only this club''s organisers can see this.' using errcode = 'insufficient_privilege';
  end if;
  return query
    select h.user_id, u.email::text, h.role, h.created_at, false
      from community_hosts h join auth.users u on u.id = h.user_id
     where h.community_id = p_community
    union all
    select null::uuid, i.email, 'host'::text, i.created_at, true
      from community_invites i
     where i.community_id = p_community
    order by 5, 3 desc, 4;
end;
$$;

create or replace function invite_community_organiser(p_community uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text := lower(btrim(p_email));
begin
  if not is_community_owner(p_community) then
    raise exception 'Only an owner can add organisers.' using errcode = 'insufficient_privilege';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'That email doesn''t look right.' using errcode = 'check_violation';
  end if;
  if exists (select 1 from community_hosts h join auth.users u on u.id = h.user_id
             where h.community_id = p_community and lower(u.email) = v_email) then
    raise exception 'They''re already an organiser.' using errcode = 'unique_violation';
  end if;
  if (select count(*) from community_hosts where community_id = p_community)
     + (select count(*) from community_invites where community_id = p_community) >= 20 then
    raise exception 'A club can have up to 20 organisers.' using errcode = 'check_violation';
  end if;
  insert into community_invites (community_id, email, invited_by)
  values (p_community, v_email, auth.uid())
  on conflict (community_id, email) do nothing;
end;
$$;

create or replace function cancel_community_invite(p_community uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not is_community_owner(p_community) then
    raise exception 'Only an owner can cancel invites.' using errcode = 'insufficient_privilege';
  end if;
  delete from community_invites where community_id = p_community and email = lower(btrim(p_email));
end;
$$;

-- Owners remove anyone; anyone can remove themselves (leave). The last
-- owner can't go until someone else is made an owner.
create or replace function remove_community_organiser(p_community uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text;
begin
  if not (is_community_owner(p_community) or p_user = auth.uid()) then
    raise exception 'Only an owner can remove organisers.' using errcode = 'insufficient_privilege';
  end if;
  select role into v_role from community_hosts where community_id = p_community and user_id = p_user for update;
  if v_role is null then return; end if;
  if v_role = 'owner' and (select count(*) from community_hosts where community_id = p_community and role = 'owner') = 1 then
    raise exception 'Make someone else an owner first. A club needs at least one owner.' using errcode = 'check_violation';
  end if;
  delete from community_hosts where community_id = p_community and user_id = p_user;
end;
$$;

create or replace function set_community_organiser_role(p_community uuid, p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not is_community_owner(p_community) then
    raise exception 'Only an owner can change roles.' using errcode = 'insufficient_privilege';
  end if;
  if p_role not in ('owner', 'host') then
    raise exception 'Unknown role.' using errcode = 'check_violation';
  end if;
  if p_role = 'host' and exists (select 1 from community_hosts where community_id = p_community and user_id = p_user and role = 'owner')
     and (select count(*) from community_hosts where community_id = p_community and role = 'owner') = 1 then
    raise exception 'Make someone else an owner first. A club needs at least one owner.' using errcode = 'check_violation';
  end if;
  update community_hosts set role = p_role where community_id = p_community and user_id = p_user;
end;
$$;

-- Called after sign-in: joins every club that invited this confirmed email.
create or replace function claim_community_invites()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_count integer;
begin
  select lower(email) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if v_email is null then return 0; end if;
  insert into community_hosts (community_id, user_id, role)
  select community_id, auth.uid(), 'host' from community_invites where email = v_email
  on conflict (community_id, user_id) do nothing;
  get diagnostics v_count = row_count;
  delete from community_invites where email = v_email;
  return v_count;
end;
$$;

revoke all on function is_community_owner(uuid) from public, anon;
revoke all on function community_organisers(uuid) from public, anon;
revoke all on function invite_community_organiser(uuid, text) from public, anon;
revoke all on function cancel_community_invite(uuid, text) from public, anon;
revoke all on function remove_community_organiser(uuid, uuid) from public, anon;
revoke all on function set_community_organiser_role(uuid, uuid, text) from public, anon;
revoke all on function claim_community_invites() from public, anon;
grant execute on function is_community_owner(uuid) to authenticated;
grant execute on function community_organisers(uuid) to authenticated;
grant execute on function invite_community_organiser(uuid, text) to authenticated;
grant execute on function cancel_community_invite(uuid, text) to authenticated;
grant execute on function remove_community_organiser(uuid, uuid) to authenticated;
grant execute on function set_community_organiser_role(uuid, uuid, text) to authenticated;
grant execute on function claim_community_invites() to authenticated;

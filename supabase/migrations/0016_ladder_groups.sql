-- Groups and a final (rotating partners and Americano).
--
-- An event with group_count set splits its players into that many groups
-- (ladder_players.group_no), each playing its own rotating draw (fixtures
-- with stage 'group' and a group_no). The top advance_count of each group
-- then play a final (fixtures with stage 'final'). Events without groups
-- leave all of these null, so nothing changes for them.

alter table ladder_events
  add column group_count smallint check (group_count between 2 and 8),
  add column advance_count smallint check (advance_count between 1 and 8),
  add constraint ladder_events_groups_check check (
    (group_count is null and advance_count is null)
    or (group_count is not null and advance_count is not null and format in ('rotating', 'americano'))
  );

alter table ladder_players
  add column group_no smallint check (group_no between 1 and 8);

alter table ladder_fixtures
  add column stage text check (stage in ('group', 'final')),
  add column group_no smallint check (group_no between 1 and 8),
  add constraint ladder_fixtures_stage_group_check check (
    (stage is null and group_no is null)
    or (stage = 'group' and group_no is not null)
    or (stage = 'final' and group_no is null)
  );

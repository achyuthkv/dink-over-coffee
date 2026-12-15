-- Plate final: players who don't make the final play their own on the
-- spare courts at the same time. Plate games are fixtures with stage
-- 'plate' and, like the final, no group.

alter table ladder_fixtures drop constraint ladder_fixtures_stage_check;
alter table ladder_fixtures add constraint ladder_fixtures_stage_check
  check (stage in ('group', 'final', 'plate'));

alter table ladder_fixtures drop constraint ladder_fixtures_stage_group_check;
alter table ladder_fixtures add constraint ladder_fixtures_stage_group_check check (
  (stage is null and group_no is null)
  or (stage = 'group' and group_no is not null)
  or (stage in ('final', 'plate') and group_no is null)
);

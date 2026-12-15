-- Side-out scoring for every format. Only the serving side scores, so a
-- game always has a winner and the two scores don't add up to a fixed
-- total. Americano differs only in how it ranks (points each player
-- scores), not in how a game is scored. This drops the points-total rule
-- and the Americano tie allowance from 0013. points_total stays as an
-- unused column; no event has one set.

create or replace function ladder_score_rules()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status = 'completed' and new.score_a = new.score_b then
    raise exception 'A game can''t end in a tie.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

update ladder_events set points_total = null where points_total is not null;

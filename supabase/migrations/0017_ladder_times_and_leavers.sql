-- Start and finish times for an event (the planner works out the minutes
-- between them), and players who leave part-way through. A player who
-- leaves after playing keeps their games and their place in the standings;
-- active = false just keeps them out of the rounds still to be drawn.

alter table ladder_events
  add column start_time time,
  add column end_time time;

alter table ladder_players
  add column active boolean not null default true;

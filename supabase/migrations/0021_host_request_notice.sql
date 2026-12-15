-- When a new club request was emailed to the Dink Over Coffee team, so
-- the notice goes out once per request (api/host-request.js).
alter table communities add column request_notified_at timestamptz;

-- Follow-up to 0013: two helper functions don't belong in the public API.
-- ladder_events_make_links() only runs as a trigger, and
-- default_community_id() only as a column default for signed-in organizers.
revoke execute on function ladder_events_make_links() from public, anon, authenticated;
revoke execute on function default_community_id() from public, anon;

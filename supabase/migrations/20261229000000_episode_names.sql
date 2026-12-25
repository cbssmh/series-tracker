-- Episode titles from TMDB. Only adds a column; safe to run once.
begin;
alter table public.episodes add column name text;
-- Marking the cache old makes the app read the shows again.
update public.shows set cached_at = '2000-01-01';
commit;

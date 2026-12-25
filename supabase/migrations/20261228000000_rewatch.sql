-- Watching a finished show again, and episode lengths. Safe to run once, after the earlier files.
-- Only adds things: the app that is already deployed keeps working.
begin;

-- `watches` stays "the first time I saw it", so the spoiler lock does not change.
-- `round` says during which viewing of the show that happened.
alter table public.watches     add column round smallint not null default 1 check (round >= 1);
alter table public.show_status add column round smallint not null default 1 check (round >= 1);

-- Every later time an episode is watched again.
create table public.rewatches (
  user_id    uuid     not null default auth.uid() references public.allowed_users on delete cascade,
  tmdb_id    integer  not null,
  season     integer  not null,
  episode    integer  not null,
  round      smallint not null check (round >= 2),
  watched_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, tmdb_id, season, episode, round),
  foreign key (tmdb_id, season, episode) references public.episodes
);

alter table public.rewatches enable row level security;
revoke all on public.rewatches from anon, authenticated;
grant select, insert, update, delete on public.rewatches to authenticated;

create policy read on public.rewatches for select to authenticated
  using (public.is_member());
create policy own on public.rewatches for all to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()) and public.is_member() and public.i_watched(tmdb_id, season, episode));

-- Minutes, from TMDB. Marking the cache old makes the app read the shows again.
alter table public.episodes add column runtime smallint;
update public.shows set cached_at = '2000-01-01';

commit;

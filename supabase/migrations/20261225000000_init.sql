-- Series tracker: schema and access rules.
-- Rule of thumb: the database, not the app, decides what a user can see.

create table public.allowed_users (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
);

-- TMDB cache (kept apart from user records)
create table public.shows (
  tmdb_id     integer primary key,
  name        text not null,
  poster_path text,
  cached_at   timestamptz not null default now()
);

create table public.seasons (
  tmdb_id     integer not null references public.shows,
  season      integer not null check (season >= 1),  -- specials (season 0) excluded
  poster_path text,
  cached_at   timestamptz not null default now(),
  primary key (tmdb_id, season)
);

create table public.episodes (
  tmdb_id  integer not null,
  season   integer not null,
  episode  integer not null check (episode >= 1),
  air_date date,
  primary key (tmdb_id, season, episode),
  foreign key (tmdb_id, season) references public.seasons
);

-- User records
create table public.watches (
  user_id    uuid    not null default auth.uid() references public.allowed_users on delete cascade,
  tmdb_id    integer not null,
  season     integer not null,
  episode    integer not null,
  watched_at timestamptz,            -- null when past episodes are checked in bulk
  created_at timestamptz not null default now(),
  primary key (user_id, tmdb_id, season, episode),
  foreign key (tmdb_id, season, episode) references public.episodes
);

create table public.show_status (
  user_id    uuid    not null default auth.uid() references public.allowed_users on delete cascade,
  tmdb_id    integer not null references public.shows,
  status     text    not null check (status in ('want', 'watching', 'done', 'dropped')),
  updated_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

create table public.reactions (
  user_id    uuid    not null default auth.uid() references public.allowed_users on delete cascade,
  tmdb_id    integer not null,
  season     integer not null,
  episode    integer not null,
  emoji      text    not null check (emoji in ('😍', '😂', '😱', '😢', '😡', '🥱')),
  created_at timestamptz not null default now(),
  primary key (user_id, tmdb_id, season, episode),
  foreign key (tmdb_id, season, episode) references public.episodes
);

create table public.season_reviews (
  user_id    uuid    not null default auth.uid() references public.allowed_users on delete cascade,
  tmdb_id    integer not null,
  season     integer not null,
  rating     numeric(2,1) check (rating between 0.5 and 5 and rating * 2 = trunc(rating * 2)),
  body       text,
  created_at timestamptz not null default now(),
  primary key (user_id, tmdb_id, season),
  foreign key (tmdb_id, season) references public.seasons
);

-- Helpers
create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.allowed_users where user_id = (select auth.uid()));
$$;

create function public.i_watched(t integer, s integer, e integer) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (
    select 1 from public.watches
    where user_id = (select auth.uid()) and tmdb_id = t and season = s and episode = e
  );
$$;

create function public.i_finished_season(t integer, s integer) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.episodes where tmdb_id = t and season = s)
     and not exists (
       select 1 from public.episodes ep
       where ep.tmdb_id = t and ep.season = s
         and not public.i_watched(t, s, ep.episode)
     );
$$;

-- Privileges: nothing for anonymous visitors
alter table public.allowed_users  enable row level security;
alter table public.shows          enable row level security;
alter table public.seasons        enable row level security;
alter table public.episodes       enable row level security;
alter table public.watches        enable row level security;
alter table public.show_status    enable row level security;
alter table public.reactions      enable row level security;
alter table public.season_reviews enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;
grant execute on function public.is_member(), public.i_watched(integer, integer, integer),
  public.i_finished_season(integer, integer) to authenticated;

grant select on public.allowed_users to authenticated;
grant select, insert, update on public.shows, public.seasons, public.episodes to authenticated;
grant select, insert, update, delete on public.watches, public.show_status,
  public.reactions, public.season_reviews to authenticated;

create policy members_read on public.allowed_users for select to authenticated
  using (public.is_member());

create policy members_all on public.shows for all to authenticated
  using (public.is_member()) with check (public.is_member());
create policy members_all on public.seasons for all to authenticated
  using (public.is_member()) with check (public.is_member());
create policy members_all on public.episodes for all to authenticated
  using (public.is_member()) with check (public.is_member());

-- Progress and status are visible to both; only the owner can change them.
create policy read on public.watches for select to authenticated
  using (public.is_member());
create policy add on public.watches for insert to authenticated
  with check (
    user_id = (select auth.uid()) and public.is_member()
    and exists (
      select 1 from public.episodes ep
      where ep.tmdb_id = watches.tmdb_id and ep.season = watches.season
        and ep.episode = watches.episode and ep.air_date <= current_date
    )
  );
create policy change on public.watches for update to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()));
create policy remove on public.watches for delete to authenticated
  using (user_id = (select auth.uid()) and public.is_member());

create policy read on public.show_status for select to authenticated
  using (public.is_member());
create policy own on public.show_status for all to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()) and public.is_member());

-- Spoiler lock: the other person's reaction is sent only after you watched that episode.
create policy own on public.reactions for all to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (
    user_id = (select auth.uid()) and public.is_member()
    and public.i_watched(tmdb_id, season, episode)
  );
create policy partner_read on public.reactions for select to authenticated
  using (public.is_member() and public.i_watched(tmdb_id, season, episode));

-- Season review: the other person's is sent only after you finished the season.
create policy own_read on public.season_reviews for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
create policy partner_read on public.season_reviews for select to authenticated
  using (public.is_member() and public.i_finished_season(tmdb_id, season));
create policy add on public.season_reviews for insert to authenticated
  with check (
    user_id = (select auth.uid()) and public.is_member()
    and (
      public.i_finished_season(tmdb_id, season)
      or exists (
        select 1 from public.show_status st
        where st.user_id = (select auth.uid()) and st.tmdb_id = season_reviews.tmdb_id
          and st.status = 'dropped'
      )
    )
  );
create policy change on public.season_reviews for update to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()));
create policy remove on public.season_reviews for delete to authenticated
  using (user_id = (select auth.uid()) and public.is_member());

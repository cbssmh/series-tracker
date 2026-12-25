-- Whole-series ratings and up to four favorite shows. Safe to run once, after the earlier files.
begin;

create table public.series_reviews (
  user_id    uuid    not null default auth.uid() references public.allowed_users on delete cascade,
  tmdb_id    integer not null references public.shows,
  rating     numeric(2,1) check (rating between 0.5 and 5 and rating * 2 = trunc(rating * 2)),
  body       text,
  created_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

-- One row per member, so changing the four is a single write.
create table public.favorites (
  user_id  uuid      not null primary key default auth.uid() references public.allowed_users on delete cascade,
  show_ids integer[] not null default '{}' check (cardinality(show_ids) <= 4)
);

-- Every episode that has aired is watched.
create function public.i_finished_series(t integer) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.episodes where tmdb_id = t and air_date <= current_date)
     and not exists (
       select 1 from public.episodes ep
       where ep.tmdb_id = t and ep.air_date <= current_date
         and not public.i_watched(t, ep.season, ep.episode)
     );
$$;

alter table public.series_reviews enable row level security;
alter table public.favorites      enable row level security;
revoke all on public.series_reviews, public.favorites from anon, authenticated;
revoke all on function public.i_finished_series(integer) from public, anon;
grant execute on function public.i_finished_series(integer) to authenticated;
grant select, insert, update, delete on public.series_reviews, public.favorites to authenticated;

-- The other person's series rating is sent only after you finished the series.
create policy own_read on public.series_reviews for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
create policy partner_read on public.series_reviews for select to authenticated
  using (public.is_member() and public.i_finished_series(tmdb_id));
create policy add on public.series_reviews for insert to authenticated
  with check (
    user_id = (select auth.uid()) and public.is_member()
    and (
      public.i_finished_series(tmdb_id)
      or exists (
        select 1 from public.show_status st
        where st.user_id = (select auth.uid()) and st.tmdb_id = series_reviews.tmdb_id
          and st.status = 'dropped'
      )
    )
  );
create policy change on public.series_reviews for update to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()));
create policy remove on public.series_reviews for delete to authenticated
  using (user_id = (select auth.uid()) and public.is_member());

create policy own on public.favorites for all to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()) and public.is_member());

commit;

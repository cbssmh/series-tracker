-- Which shows each person put in a year's recap. Safe to run once, after the earlier files.
-- Only adds things: the app that is already deployed keeps working.
begin;

create table public.year_picks (
  user_id  uuid      not null default auth.uid() references public.allowed_users on delete cascade,
  year     smallint  not null check (year between 2000 and 2100),
  show_ids integer[] not null default '{}' check (cardinality(show_ids) <= 500),
  primary key (user_id, year)
);

alter table public.year_picks enable row level security;
revoke all on public.year_picks from anon, authenticated;
grant select, insert, update on public.year_picks to authenticated;

-- The "together" card adds up both, so members read each other's; writing is your own row only.
create policy read on public.year_picks for select to authenticated
  using (public.is_member());
create policy add on public.year_picks for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member());
create policy change on public.year_picks for update to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()) and public.is_member());

commit;

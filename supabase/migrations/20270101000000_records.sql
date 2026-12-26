-- The season goal and the badge each person shows. Safe to run once, after the earlier files.
-- Only adds things: the app that is already deployed keeps working.
begin;

create table public.goals (
  user_id uuid     not null default auth.uid() references public.allowed_users on delete cascade,
  year    smallint not null check (year between 2000 and 2100),
  seasons smallint not null check (seasons between 1 and 500),
  primary key (user_id, year)
);

create table public.worn_badges (
  user_id uuid not null default auth.uid() primary key references public.allowed_users on delete cascade,
  badge   text not null check (length(badge) <= 80),
  label   text not null check (length(label) <= 120),
  icon    text not null check (length(icon) <= 200)
);

alter table public.goals enable row level security;
alter table public.worn_badges enable row level security;
revoke all on public.goals, public.worn_badges from anon, authenticated;
grant select, insert, update, delete on public.goals, public.worn_badges to authenticated;

-- Each profile shows these, so members read each other's; writing is your own row only.
create policy read on public.goals for select to authenticated using (public.is_member());
create policy add on public.goals for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member());
create policy change on public.goals for update to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()) and public.is_member());
create policy remove on public.goals for delete to authenticated
  using (user_id = (select auth.uid()) and public.is_member());

create policy read on public.worn_badges for select to authenticated using (public.is_member());
create policy add on public.worn_badges for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member());
create policy change on public.worn_badges for update to authenticated
  using (user_id = (select auth.uid()) and public.is_member())
  with check (user_id = (select auth.uid()) and public.is_member());
create policy remove on public.worn_badges for delete to authenticated
  using (user_id = (select auth.uid()) and public.is_member());

commit;

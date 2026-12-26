-- Sending the other member a show. Safe to run once, after the earlier files.
-- Only adds things: the app that is already deployed keeps working.
begin;

-- With two members, the receiver is whoever did not send it.
create table public.recommendations (
  from_user  uuid    not null default auth.uid() references public.allowed_users on delete cascade,
  tmdb_id    integer not null references public.shows,
  created_at timestamptz not null default now(),
  opened_at  timestamptz,            -- set by the receiver
  primary key (from_user, tmdb_id)
);

alter table public.recommendations enable row level security;
revoke all on public.recommendations from anon, authenticated;
grant select, insert on public.recommendations to authenticated;
grant update (opened_at) on public.recommendations to authenticated;

create policy read on public.recommendations for select to authenticated
  using (public.is_member());
create policy send on public.recommendations for insert to authenticated
  with check (from_user = (select auth.uid()) and public.is_member() and opened_at is null);
create policy open on public.recommendations for update to authenticated
  using (from_user <> (select auth.uid()) and public.is_member())
  with check (from_user <> (select auth.uid()) and public.is_member());

commit;

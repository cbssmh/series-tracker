-- Which episodes the other person reacted to, without saying what the reaction was.
-- The emoji itself stays behind the partner_read policy on `reactions`.
create or replace function public.partner_reacted()
returns table (tmdb_id integer, season integer, episode integer)
language sql stable security definer set search_path = '' as $$
  select r.tmdb_id, r.season, r.episode
  from public.reactions r
  where public.is_member() and r.user_id <> (select auth.uid())
  order by 1, 2, 3;
$$;

revoke all on function public.partner_reacted() from public, anon;
grant execute on function public.partner_reacted() to authenticated;

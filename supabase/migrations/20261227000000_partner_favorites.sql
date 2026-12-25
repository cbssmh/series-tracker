-- The other person's profile shows their favorites, so members may read each other's.
-- Writing stays limited to your own row by the `own` policy.
create policy partner_read on public.favorites for select to authenticated
  using (public.is_member());

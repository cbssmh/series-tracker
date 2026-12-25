-- Run once in the SQL editor on a project where these files were already run by hand.
-- It records them for the Supabase CLI without running anything again.
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text not null primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values
  ('20261225000000', 'init'),
  ('20261225120000', 'greeting'),
  ('20261225130000', 'partner_reacted'),
  ('20261226000000', 'series_reviews_favorites'),
  ('20261227000000', 'partner_favorites'),
  ('20261228000000', 'rewatch'),
  ('20261229000000', 'episode_names')
on conflict (version) do nothing;

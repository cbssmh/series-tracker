begin;
create extension if not exists pgtap;
select plan(46);

-- a, b: the two members. c: signed in but not on the list.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c');
insert into public.allowed_users values
  ('00000000-0000-0000-0000-00000000000a', 'a'),
  ('00000000-0000-0000-0000-00000000000b', 'b');
insert into public.shows (tmdb_id, name) values (1, 'Show');
insert into public.seasons (tmdb_id, season) values (1, 1);
insert into public.episodes values
  (1, 1, 1, '2020-01-01'), (1, 1, 2, '2020-01-08'), (1, 1, 3, '2999-01-01');

create function pg_temp.login(u text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || u, 'role', 'authenticated')::text, true),
    set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || u, true);
$$;

set local role authenticated;

-- b watches episodes 1-2 and reacts
select pg_temp.login('b');
select lives_ok($$ insert into public.watches (tmdb_id, season, episode) values (1,1,1), (1,1,2) $$, 'member can check aired episodes');
select throws_ok($$ insert into public.watches (tmdb_id, season, episode) values (1,1,3) $$, '42501', null, 'unaired episode cannot be checked');
select throws_ok($$ insert into public.watches (tmdb_id, season, episode) values (1,1,1) $$, '23505', null, 'same episode is stored once');
select lives_ok($$ insert into public.reactions (tmdb_id, season, episode, emoji) values (1,1,1,'😍'), (1,1,2,'😱') $$, 'member reacts to watched episodes');
select throws_ok($$ insert into public.season_reviews (tmdb_id, season, rating) values (1,1,4) $$, '42501', null, 'no review before finishing or dropping');
select lives_ok($$ insert into public.show_status (tmdb_id, status) values (1,'dropped') $$, 'member sets status');
select lives_ok($$ insert into public.season_reviews (tmdb_id, season, rating, body) values (1,1,4.5,'ending') $$, 'review allowed after dropping');
select lives_ok($$ insert into public.season_reviews (tmdb_id, season, rating, body) values (1,1,3,'again')
  on conflict (user_id, tmdb_id, season) do update set rating = excluded.rating, body = excluded.body $$, 'the app can change a review');

-- a has watched nothing
select pg_temp.login('a');
select results_eq($$ select episode from public.partner_reacted() $$, array[1,2], 'a locked reaction is announced by episode only');
select pg_temp.login('b');
select is((select count(*) from public.partner_reacted())::int, 0, 'own reactions are not announced as the partner''s');
select lives_ok($$ insert into public.reactions (tmdb_id, season, episode, emoji) values (1,1,1,'😂')
  on conflict (user_id, tmdb_id, season, episode) do update set emoji = excluded.emoji $$, 'the app can change a reaction');
select pg_temp.login('a');
select is((select count(*) from public.watches)::int, 2, 'partner progress is visible');
select is((select count(*) from public.reactions)::int, 0, 'reactions locked before watching');
select is((select count(*) from public.season_reviews)::int, 0, 'review locked before finishing');
select throws_ok($$ insert into public.reactions (tmdb_id, season, episode, emoji) values (1,1,1,'😂') $$, '42501', null, 'cannot react to unwatched episode');
select throws_ok($$ insert into public.watches (user_id, tmdb_id, season, episode) values ('00000000-0000-0000-0000-00000000000b',1,1,1) $$, '42501', null, 'cannot write as partner');

insert into public.watches (tmdb_id, season, episode) values (1,1,1);
select results_eq($$ select episode from public.reactions order by 1 $$, array[1], 'only the watched episode unlocks');
insert into public.watches (tmdb_id, season, episode) values (1,1,2);
select is((select count(*) from public.season_reviews)::int, 0, 'review stays locked while the season has an unaired episode');

delete from public.watches where user_id = '00000000-0000-0000-0000-00000000000b';
reset role;
select is((select count(*) from public.watches where user_id = '00000000-0000-0000-0000-00000000000b')::int, 2, 'cannot delete partner records');
update public.episodes set air_date = '2020-01-15' where episode = 3;
set local role authenticated;
select pg_temp.login('a');
insert into public.watches (tmdb_id, season, episode) values (1,1,3);
select is((select count(*) from public.season_reviews)::int, 1, 'review unlocks after finishing the season');
delete from public.watches where episode = 2;
select results_eq($$ select episode from public.reactions order by 1 $$, array[1], 'undo locks the reaction again');

-- outsider
select pg_temp.login('c');
select is((select count(*) from public.partner_reacted())::int, 0, 'outsider learns nothing about reactions');
select is((select count(*) from public.watches)::int + (select count(*) from public.reactions)::int + (select count(*) from public.shows)::int, 0, 'outsider sees nothing');
select throws_ok($$ insert into public.shows (tmdb_id, name) values (2,'x') $$, '42501', null, 'outsider cannot write');
select throws_ok($$ insert into public.allowed_users values ('00000000-0000-0000-0000-00000000000c','c') $$, '42501', null, 'outsider cannot add themselves');

set local role anon;
select throws_ok($$ select * from public.partner_reacted() $$, '42501', null, 'anonymous cannot call it');
select throws_ok($$ select * from public.watches $$, '42501', null, 'anonymous has no access');

-- series ratings and favorites (b's watches were kept; episode 3 has aired by now)
set local role authenticated;
select pg_temp.login('b');
delete from public.show_status;
delete from public.watches where episode = 3;
select throws_ok($$ insert into public.series_reviews (tmdb_id, rating) values (1,4) $$, '42501', null, 'no series rating before finishing');
insert into public.watches (tmdb_id, season, episode) values (1,1,3);
select lives_ok($$ insert into public.series_reviews (tmdb_id, rating, body) values (1,4.5,'all of it') $$, 'series rating after finishing');
select lives_ok($$ insert into public.favorites (show_ids) values ('{1}') $$, 'member picks favorites');
select lives_ok($$ insert into public.favorites (show_ids) values ('{1}') on conflict (user_id) do update set show_ids = excluded.show_ids $$, 'the app can change them');
select throws_ok($$ update public.favorites set show_ids = '{1,2,3,4,5}' $$, '23514', null, 'at most four');
select pg_temp.login('a');
select is((select count(*) from public.series_reviews)::int, 0, 'series rating locked before finishing');
select is((select count(*) from public.favorites)::int, 1, 'the other person can read favorites');
update public.favorites set show_ids = '{}';
select is((select cardinality(show_ids) from public.favorites), 1, 'but cannot change them');
insert into public.watches (tmdb_id, season, episode) values (1,1,2);
select is((select count(*) from public.series_reviews)::int, 1, 'series rating unlocks after finishing');
select pg_temp.login('c');
select is((select count(*) from public.series_reviews)::int + (select count(*) from public.favorites)::int, 0, 'outsider sees neither');

-- changing a date, and saving a show for later
select pg_temp.login('b');
select lives_ok($$ update public.watches set watched_at = '2026-01-02T12:00:00Z' where tmdb_id = 1 and episode = 1 $$, 'member changes a watch date');
select lives_ok($$ insert into public.show_status (tmdb_id, status) values (1,'want') on conflict (user_id, tmdb_id) do update set status = excluded.status $$, 'member saves a show for later');
select pg_temp.login('a');
update public.watches set watched_at = null where user_id <> (select auth.uid());
select is((select count(*) from public.watches where watched_at = '2026-01-02T12:00:00Z')::int, 1, 'the other person cannot change that date');

-- watching again
select pg_temp.login('b');
select lives_ok($$ update public.show_status set round = 2, status = 'watching' where tmdb_id = 1 $$, 'member starts a show over');
select lives_ok($$ insert into public.rewatches (tmdb_id, season, episode, round, watched_at) values (1,1,1,2, now()) $$, 'member logs a second viewing');
select throws_ok($$ insert into public.rewatches (tmdb_id, season, episode, round) values (1,1,1,1) $$, '23514', null, 'the first viewing is not a rewatch');
select pg_temp.login('a');
select is((select count(*) from public.rewatches)::int, 1, 'the other person sees it in activity');
delete from public.rewatches;
select is((select count(*) from public.rewatches)::int, 1, 'but cannot delete it');
select pg_temp.login('c');
select is((select count(*) from public.rewatches)::int, 0, 'outsider sees no rewatches');

select * from finish();
rollback;

begin;
create extension if not exists pgtap;
select plan(8);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c');
insert into public.allowed_users values
  ('00000000-0000-0000-0000-00000000000a', 'a'),
  ('00000000-0000-0000-0000-00000000000b', 'b');
insert into public.shows (tmdb_id, name) values (1, 'Show'), (2, 'Other');

create function pg_temp.login(u text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || u, 'role', 'authenticated')::text, true),
    set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || u, true);
$$;

set local role authenticated;

select pg_temp.login('a');
select lives_ok($$ insert into public.recommendations (tmdb_id) values (1) $$, 'member sends a show');
select throws_ok($$ insert into public.recommendations (from_user, tmdb_id) values ('00000000-0000-0000-0000-00000000000b', 2) $$,
  '42501', null, 'cannot send in the other name');
update public.recommendations set opened_at = now();
select is((select opened_at from public.recommendations), null, 'the sender cannot mark it opened');

select pg_temp.login('b');
select is((select count(*)::int from public.recommendations), 1, 'the receiver sees it');
select throws_ok($$ update public.recommendations set tmdb_id = 2 $$, '42501', null, 'the receiver cannot change what was sent');
select lives_ok($$ update public.recommendations set opened_at = now() $$, 'the receiver opens it');
select isnt((select opened_at from public.recommendations), null, 'and it stays opened');

select pg_temp.login('c');
select is((select count(*)::int from public.recommendations), 0, 'outsiders see nothing');

select * from finish();
rollback;

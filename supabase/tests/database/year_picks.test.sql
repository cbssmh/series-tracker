begin;
create extension if not exists pgtap;
select plan(5);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c');
insert into public.allowed_users values
  ('00000000-0000-0000-0000-00000000000a', 'a'),
  ('00000000-0000-0000-0000-00000000000b', 'b');

create function pg_temp.login(u text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || u, 'role', 'authenticated')::text, true),
    set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || u, true);
$$;

set local role authenticated;

select pg_temp.login('a');
select lives_ok($$ insert into public.year_picks (year, show_ids) values (2026, '{1,2}') $$, 'member saves a year');
select throws_ok($$ insert into public.year_picks (user_id, year) values ('00000000-0000-0000-0000-00000000000b', 2026) $$,
  '42501', null, 'not in the other name');

select pg_temp.login('b');
select is((select count(*)::int from public.year_picks), 1, 'the other member reads it');
update public.year_picks set show_ids = '{}';
select is((select cardinality(show_ids) from public.year_picks), 2, 'but cannot change it');

select pg_temp.login('c');
select is((select count(*)::int from public.year_picks), 0, 'outsiders see nothing');

select * from finish();
rollback;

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

create function pg_temp.login(u text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || u, 'role', 'authenticated')::text, true),
    set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || u, true);
$$;

set local role authenticated;

select pg_temp.login('a');
select lives_ok($$ insert into public.goals (year, seasons) values (2026, 30) $$, 'member sets a goal');
select lives_ok($$ insert into public.worn_badges (badge, label, icon) values ('critic', 'Critic', '*') $$, 'and wears a badge');
select throws_ok($$ insert into public.goals (user_id, year, seasons) values ('00000000-0000-0000-0000-00000000000b', 2026, 1) $$,
  '42501', null, 'not in the other name');

select pg_temp.login('b');
select is((select count(*)::int from public.goals) + (select count(*)::int from public.worn_badges), 2, 'the other member reads both');
update public.goals set seasons = 1;
delete from public.worn_badges;
select is((select seasons::int from public.goals), 30, 'but cannot change the goal');
select is((select count(*)::int from public.worn_badges), 1, 'or take the badge off');

select pg_temp.login('c');
select is((select count(*)::int from public.goals) + (select count(*)::int from public.worn_badges), 0, 'outsiders see nothing');

select pg_temp.login('a');
delete from public.goals;
select is((select count(*)::int from public.goals), 0, 'the owner removes it');

select * from finish();
rollback;

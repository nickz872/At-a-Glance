-- Run only against a disposable local database after applying the migrations.
-- All users and counter changes are rolled back. No live API credentials required.
begin;
do $$
declare
  u uuid := gen_random_uuid();
  v uuid := gen_random_uuid();
  w uuid := gen_random_uuid();
  x uuid := gen_random_uuid();
  request uuid := gen_random_uuid();
  today date := (now() at time zone 'UTC')::date;
begin
  if exists (select 1 from public.glance_ai_daily_limits where day=today) then
    raise exception 'Use a clean disposable database with no daily activity';
  end if;
  if has_function_privilege('anon','public.glance_reserve_pilot_request(uuid,uuid)','execute')
     or has_function_privilege('authenticated','public.glance_reserve_pilot_request(uuid,uuid)','execute')
     or not has_function_privilege('service_role','public.glance_reserve_pilot_request(uuid,uuid)','execute') then
    raise exception 'Unexpected access to reservation routine';
  end if;
  insert into auth.users(id) values (u),(v),(w),(x);
  if public.glance_reserve_pilot_request(u,request) is distinct from 'reserved' then
    raise exception 'First request failed';
  end if;
  if public.glance_reserve_pilot_request(u,request) is distinct from 'duplicate' then
    raise exception 'Duplicate request was not stopped';
  end if;
  for i in 2..10 loop
    if public.glance_reserve_pilot_request(u,gen_random_uuid()) is distinct from 'reserved' then
      raise exception 'Early per-user cutoff';
    end if;
  end loop;
  if public.glance_reserve_pilot_request(u,gen_random_uuid()) is distinct from 'limit' then
    raise exception 'Eleventh request was not stopped';
  end if;
  for i in 1..10 loop
    if public.glance_reserve_pilot_request(v,gen_random_uuid()) is distinct from 'reserved'
       or public.glance_reserve_pilot_request(w,gen_random_uuid()) is distinct from 'reserved' then
      raise exception 'Early global cutoff';
    end if;
  end loop;
  if public.glance_reserve_pilot_request(x,gen_random_uuid()) is distinct from 'limit' then
    raise exception 'Thirty-first request was not stopped';
  end if;
  if (select count(*) from public.glance_ai_requests where user_id in (u,v,w,x))<>30 then
    raise exception 'Incorrect reservation count';
  end if;
end $$;
rollback;

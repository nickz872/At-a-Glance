create table public.glance_ai_daily_limits (day date not null, scope text not null, calls integer not null check(calls>=0), primary key(day,scope));
alter table public.glance_ai_daily_limits enable row level security;
revoke all on public.glance_ai_daily_limits from public,anon,authenticated;
grant select,insert,update,delete on public.glance_ai_daily_limits to service_role;
create function public.glance_reserve_ai_call(p_user_id uuid) returns boolean language plpgsql security invoker set search_path='' as $$
declare d date := (now() at time zone 'UTC')::date; n integer;
begin
if p_user_id is null then raise exception 'Missing user'; end if;
insert into public.glance_ai_daily_limits(day,scope,calls) values(d,'global',1) on conflict(day,scope) do update set calls=glance_ai_daily_limits.calls+1 where glance_ai_daily_limits.calls<30 returning calls into n;
if n is null then return false; end if;
insert into public.glance_ai_daily_limits(day,scope,calls) values(d,p_user_id::text,1) on conflict(day,scope) do update set calls=glance_ai_daily_limits.calls+1 where glance_ai_daily_limits.calls<10 returning calls into n;
if n is null then update public.glance_ai_daily_limits set calls=calls-1 where day=d and scope='global'; return false; end if;
return true;
end $$;
revoke all on function public.glance_reserve_ai_call(uuid) from public,anon,authenticated;
grant execute on function public.glance_reserve_ai_call(uuid) to service_role;

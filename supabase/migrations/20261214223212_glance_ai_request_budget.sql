create table public.glance_ai_requests (
user_id uuid not null references auth.users(id) on delete cascade,
request_id uuid not null, created_at timestamptz not null default now(),
primary key(user_id, request_id));
create index glance_ai_requests_created_idx on public.glance_ai_requests(created_at);
alter table public.glance_ai_requests enable row level security;
revoke all on table public.glance_ai_requests from public,anon,authenticated;
grant select,insert,delete on table public.glance_ai_requests to service_role;
create function public.glance_reserve_ai_request(p_user_id uuid,p_request_id uuid)
returns text language plpgsql security invoker set search_path='' as $$
begin
perform pg_catalog.pg_advisory_xact_lock(79260614);
if exists(select 1 from public.glance_ai_requests where user_id=p_user_id and request_id=p_request_id) then return 'duplicate'; end if;
if (select count(*) from public.glance_ai_requests where created_at>now()-interval '24 hours')>=100 then return 'global_limit'; end if;
if (select count(*) from public.glance_ai_requests where user_id=p_user_id and created_at>now()-interval '24 hours')>=10 then return 'user_limit'; end if;
insert into public.glance_ai_requests(user_id,request_id) values(p_user_id,p_request_id);
return 'reserved';
end $$;
revoke all on function public.glance_reserve_ai_request(uuid,uuid) from public,anon,authenticated;
grant execute on function public.glance_reserve_ai_request(uuid,uuid) to service_role;

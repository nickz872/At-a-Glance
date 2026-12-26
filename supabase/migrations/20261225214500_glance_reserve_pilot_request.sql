-- One shared daily budget for ordinary chat, five-part advice and guide generation.
-- Reuse both the existing request ledger and the 10/user, 30/global UTC counters.
begin;
create function public.glance_reserve_pilot_request(p_user_id uuid,p_request_id uuid)
returns text language plpgsql security invoker set search_path='' as $$
begin
  if p_user_id is null or p_request_id is null then
    raise exception 'Missing user or request ID';
  end if;
  -- Serialize with the original reservation routine during a staged rollout.
  perform pg_catalog.pg_advisory_xact_lock(79260614);
  if exists(select 1 from public.glance_ai_requests
            where user_id=p_user_id and request_id=p_request_id) then
    return 'duplicate';
  end if;
  if public.glance_reserve_ai_call(p_user_id) is not true then
    return 'limit';
  end if;
  insert into public.glance_ai_requests (user_id,request_id)
  values (p_user_id,p_request_id);
  return 'reserved';
end $$;
revoke all on function public.glance_reserve_pilot_request(uuid,uuid) from public,anon,authenticated;
grant execute on function public.glance_reserve_pilot_request(uuid,uuid) to service_role;
commit;

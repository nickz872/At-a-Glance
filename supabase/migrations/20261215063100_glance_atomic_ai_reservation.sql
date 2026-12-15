-- One transaction owns both the idempotency key and the two UTC counters.
-- A provider attempt consumes one slot even on timeout. Retransmission of the
-- same request ID never spends another slot. Completed turns replay separately.
create or replace function public.glance_reserve_ai_request(p_user_id uuid, p_request_id uuid)
returns text language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.glance_ai_requests(user_id, request_id)
    values (p_user_id, p_request_id)
    on conflict (user_id, request_id) do nothing;
  if not found then return 'duplicate'; end if;

  if not public.glance_reserve_ai_call(p_user_id) then
    delete from public.glance_ai_requests
      where user_id = p_user_id and request_id = p_request_id;
    return 'limit';
  end if;
  return 'reserved';
end;
$$;
revoke all on function public.glance_reserve_ai_request(uuid,uuid) from public,anon,authenticated;
grant execute on function public.glance_reserve_ai_request(uuid,uuid) to service_role;

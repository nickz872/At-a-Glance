-- Signing out deletes auth.sessions but does not immediately expire the JWT.
-- This no-argument lookup only answers for the caller. Keep the auth schema
-- and this helper outside PostgREST's exposed schemas.
create schema if not exists glance_private;
revoke all on schema glance_private from public, anon, authenticated;
grant usage on schema glance_private to authenticated;

create function glance_private.has_active_session()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.sessions s
    join auth.users u on u.id = s.user_id
    where s.user_id = auth.uid()
      and s.id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and (s.not_after is null or s.not_after > now())
      and u.is_anonymous is false and u.email_confirmed_at is not null
  )
$$;
revoke all on function glance_private.has_active_session() from public, anon, authenticated;
grant execute on function glance_private.has_active_session() to authenticated;

-- The original owner-only SELECT policies still apply. This check runs
-- once per statement and never grants access to an additional row.
do $$
declare t text;
begin
  foreach t in array array['glance_profiles', 'glance_matters', 'glance_dashboard',
                           'glance_interactions', 'glance_subscriptions'] loop
    execute format(
      'create policy glance_require_session on public.%I as restrictive for select
       to authenticated using ((select glance_private.has_active_session()))', t);
  end loop;
end $$;

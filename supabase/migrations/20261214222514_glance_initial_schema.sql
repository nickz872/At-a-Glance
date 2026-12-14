-- At Glance | Initial Supabase schema (PostgreSQL)
-- Run once in a fresh project or inspect existing objects first.
-- No price, subscription, external API key or live payment is created here.
-- The frontend uses the publishable key and a Supabase Auth magic link.
-- All writes are handled by authenticated, trusted Edge Functions.

begin;

-- 1. User preferences and optimistic concurrency control.
create table public.glance_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  timezone text not null default 'UTC',
  dashboard_revision bigint not null default 0 check (dashboard_revision >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Persistent life matters. The five visible slots are NOT the memory limit.
create table public.glance_matters (
  user_id uuid not null references public.glance_profiles(user_id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  context text not null default '',
  next_action text not null default '',
  status text not null default 'active'
    check (status in ('active', 'postponed', 'resolved', 'dismissed')),
  due_at timestamptz,
  resume_at timestamptz,
  is_urgent boolean not null default false,
  urgency_reason text,
  user_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (not is_urgent or (status = 'active' and
    nullif(btrim(urgency_reason), '') is not null)),
  check (not user_pinned or status = 'active')
);
create index glance_matters_status_idx on public.glance_matters
  (user_id, status, due_at);

-- 3. Visible dashboard. Missing rows render as neutral empty slots in the UI.
-- The composite foreign key prevents cross-account matter references.
create table public.glance_dashboard (
  user_id uuid not null references public.glance_profiles(user_id) on delete cascade,
  position smallint not null check (position between 1 and 5),
  matter_id uuid not null,
  display_text text not null check (char_length(btrim(display_text)) between 1 and 25),
  updated_at timestamptz not null default now(),
  primary key (user_id, position),
  unique (user_id, matter_id),
  foreign key (user_id, matter_id) references public.glance_matters(user_id, id) on delete cascade
);

-- 4. One interaction stores both outputs of a successful AI turn.
-- client_request_id supports safe retries. Snapshot contains the board at that revision.
create table public.glance_interactions (
  user_id uuid not null references public.glance_profiles(user_id) on delete cascade,
  client_request_id uuid not null,
  prompt text not null check (char_length(btrim(prompt)) between 1 and 280),
  reply text not null check (char_length(btrim(reply)) between 1 and 2000),
  dashboard_revision bigint not null check (dashboard_revision > 0),
  dashboard_snapshot jsonb not null check (jsonb_typeof(dashboard_snapshot) = 'array'),
  created_at timestamptz not null default now(),
  primary key (user_id, client_request_id),
  unique (user_id, dashboard_revision)
);
create index glance_interactions_recent_idx on public.glance_interactions (user_id, created_at desc);

-- 5. Billing metadata only. No card information or secrets are stored.
-- No subscription row means free plan by default in the application.
create table public.glance_subscriptions (
  user_id uuid primary key references public.glance_profiles(user_id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  status text not null default 'none' check (status in
    ('none','incomplete','incomplete_expired','trialing','active','past_due',
     'canceled','unpaid','paused')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Defense in depth: authenticated clients read only their own rows.
-- No client may directly change AI replies, priorities or billing state.
-- Edge Functions must verify the caller's JWT and derive user_id from it.
do $$
declare t text;
begin
  foreach t in array array['glance_profiles','glance_matters','glance_dashboard',
                           'glance_interactions','glance_subscriptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select on table public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
    execute format('create policy glance_read_own on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- Atomic commit of AI feedback, changes to persistent matters and new dashboard.
-- This is a server-only RPC; never expose the service_role key to a browser.
-- p_changes: array of complete matter records to insert/update, with stable UUIDs.
--             Omitted matters remain unchanged. Preserve user_pinned unless user changes it.
-- p_slots:   ordered array (0-5): [{"matter_id":"UUID","text":"Pay rent"}, ...]
--             Slots must refer to active matters. Use [] when none exist.
-- p_expected_revision: revision read BEFORE generating AI response; use 0 for new user.
-- On revision conflict: re-read context and recompute; do not blindly retry stale AI output.
-- For a retry of the SAME request, return its original committed snapshot and revision.
create function public.glance_commit_turn(
  p_user_id uuid,
  p_client_request_id uuid,
  p_expected_revision bigint,
  p_prompt text,
  p_reply text,
  p_changes jsonb,
  p_slots jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_revision bigint;
  v_existing public.glance_interactions%rowtype;
  v_displays jsonb;
begin
  if p_user_id is null or p_client_request_id is null or p_expected_revision is null then
    raise exception 'Missing user, request or revision';
  end if;

  insert into public.glance_profiles (user_id) values (p_user_id)
    on conflict (user_id) do nothing;

  -- Serialize all writes for this user. Other users are unaffected.
  select dashboard_revision into strict v_revision from public.glance_profiles
    where user_id = p_user_id for update;

  select * into v_existing from public.glance_interactions
    where user_id = p_user_id and client_request_id = p_client_request_id;
  if found then
    if v_existing.prompt is distinct from p_prompt then
      raise exception 'Request ID reused for a different prompt';
    end if;
    return jsonb_build_object('reply', v_existing.reply,
      'displays', v_existing.dashboard_snapshot, 'revision', v_existing.dashboard_revision);
  end if;

  if v_revision <> p_expected_revision then
    raise exception 'GLANCE_REVISION_CONFLICT' using errcode = '40001';
  end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or
     jsonb_typeof(p_slots) is distinct from 'array' then
    raise exception 'Matter changes and slots must be JSON arrays';
  end if;
  if jsonb_array_length(p_slots) > 5 then
    raise exception 'At most five dashboard slots are allowed';
  end if;

  insert into public.glance_matters
    (user_id, id, title, context, next_action, status, due_at, resume_at,
     is_urgent, urgency_reason, user_pinned)
  select p_user_id, m.id, m.title, coalesce(m.context, ''), coalesce(m.next_action, ''),
    m.status, m.due_at, m.resume_at, coalesce(m.is_urgent, false), m.urgency_reason,
    coalesce(m.user_pinned, false)
  from jsonb_to_recordset(p_changes) as m(
    id uuid, title text, context text, next_action text, status text,
    due_at timestamptz, resume_at timestamptz, is_urgent boolean,
    urgency_reason text, user_pinned boolean)
  on conflict (user_id, id) do update set
    title = excluded.title, context = excluded.context, next_action = excluded.next_action,
    status = excluded.status, due_at = excluded.due_at, resume_at = excluded.resume_at,
    is_urgent = excluded.is_urgent, urgency_reason = excluded.urgency_reason,
    user_pinned = excluded.user_pinned, updated_at = now();

  -- Verify every requested slot belongs to an active matter owned by this user.
  if exists (
    select 1 from jsonb_array_elements(p_slots) as s(item)
    left join public.glance_matters m on m.user_id = p_user_id
      and m.id = (s.item->>'matter_id')::uuid and m.status = 'active'
    where m.id is null
  ) then raise exception 'Dashboard slots must reference active user matters'; end if;

  delete from public.glance_dashboard where user_id = p_user_id;
  insert into public.glance_dashboard (user_id, position, matter_id, display_text)
    select p_user_id, s.ord::smallint, (s.item->>'matter_id')::uuid, s.item->>'text'
    from jsonb_array_elements(p_slots) with ordinality as s(item, ord);

  -- Match the prototype's {reply, displays:[{text,priority}]} response.
  -- Include matter IDs and revision for safe edits/retries. Empty slots are padded here.
  select jsonb_agg(jsonb_build_object('position', n.pos,
    'matter_id', d.matter_id, 'text', coalesce(d.display_text, '—'),
    'priority', coalesce(m.is_urgent, false)) order by n.pos)
    into v_displays
  from generate_series(1,5) as n(pos)
  left join public.glance_dashboard d on d.user_id = p_user_id and d.position = n.pos
  left join public.glance_matters m on m.user_id = d.user_id and m.id = d.matter_id;

  update public.glance_profiles set dashboard_revision = v_revision + 1, updated_at = now()
    where user_id = p_user_id returning dashboard_revision into v_revision;

  insert into public.glance_interactions
    (user_id, client_request_id, prompt, reply, dashboard_revision, dashboard_snapshot)
    values (p_user_id, p_client_request_id, p_prompt, p_reply, v_revision, v_displays);

  return jsonb_build_object('reply', p_reply, 'displays', v_displays, 'revision', v_revision);
end;
$$;

revoke all on function public.glance_commit_turn(uuid,uuid,bigint,text,text,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.glance_commit_turn(uuid,uuid,bigint,text,text,jsonb,jsonb)
  to service_role;

commit;

-- Post-install checks (run separately in the SQL editor if desired):
-- select relname, relrowsecurity from pg_class
-- where relnamespace = 'public'::regnamespace and relname like 'glance_%' and relkind='r';
-- select tablename, policyname, roles, cmd from pg_policies
-- where schemaname='public' and tablename like 'glance_%';
-- select has_function_privilege('authenticated',
--   'public.glance_commit_turn(uuid,uuid,bigint,text,text,jsonb,jsonb)', 'EXECUTE') as client_can_commit;
-- Expected: 5 RLS-enabled tables, 5 read policies, client_can_commit = false.
-- Before release: exercise the RPC with test Auth users, including retry, stale revision,
-- duplicate slot, 26-character label, cross-user reference, and resolved-matter rejection.
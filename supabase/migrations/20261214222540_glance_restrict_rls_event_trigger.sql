-- Revoke API execution of the existing automatic RLS event trigger, where installed.
do $$ begin
if to_regprocedure('public.rls_auto_enable()') is not null then
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
end if;
end $$;

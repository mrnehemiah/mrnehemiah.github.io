create or replace function public.zune_current_session_valid()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.role()) = 'service_role' then true
    when (select auth.uid()) is null then true
    when ((select auth.jwt())->>'session_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then exists (
        select 1 from auth.sessions s
        where s.id = ((select auth.jwt())->>'session_id')::uuid
          and s.user_id = (select auth.uid())
          and (s.not_after is null or s.not_after > now())
      )
    else false
  end
$$;

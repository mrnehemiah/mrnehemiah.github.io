create or replace function public.zune_api_gateway_runtime_config(p_route text,p_role text)
returns jsonb language sql security invoker set search_path=''
as $$
 select jsonb_build_object(
  'gateway_enabled',coalesce((select s.gateway_enabled from private.api_gateway_settings s where s.singleton=true),false),
  'permission',(select jsonb_build_object('enabled',p.enabled) from private.api_gateway_permissions p where p.route=p_route and p.role=p_role),
  'rate_limit',(select jsonb_build_object('enabled',r.enabled,'max_requests',r.max_requests,'window_seconds',r.window_seconds)
   from private.api_gateway_rate_limit_rules r where r.route=p_route and r.role=p_role));
$$;
revoke all on function public.zune_api_gateway_runtime_config(text,text) from public,anon,authenticated;
grant execute on function public.zune_api_gateway_runtime_config(text,text) to service_role;
create or replace function public.zune_api_admin_snapshot() returns jsonb
language sql security invoker set search_path=''
as $$
 select jsonb_build_object(
  'settings',(select to_jsonb(s) from private.api_gateway_settings s where s.singleton=true),
  'permissions',coalesce((select jsonb_agg(to_jsonb(p) order by p.route,p.role) from private.api_gateway_permissions p),'[]'::jsonb),
  'rate_limits',coalesce((select jsonb_agg(to_jsonb(r) order by r.route,r.role) from private.api_gateway_rate_limit_rules r),'[]'::jsonb),
  'audit_logs',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc) from
   (select * from private.api_gateway_audit_logs order by created_at desc limit 50) a),'[]'::jsonb));
$$;
revoke all on function public.zune_api_admin_snapshot() from public,anon,authenticated;
grant execute on function public.zune_api_admin_snapshot() to service_role;

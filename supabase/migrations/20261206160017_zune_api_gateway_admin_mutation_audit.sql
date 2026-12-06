create or replace function public.zune_api_admin_mutate(
 p_actor_id uuid,p_action text,p_route text default null,p_role text default null,p_enabled boolean default null,
 p_max_requests integer default null,p_window_seconds integer default null,p_reason text default null,
 p_request_id text default null,p_origin text default null
) returns jsonb language plpgsql security invoker set search_path=''
as $$
declare v_before jsonb; v_after jsonb; v_reason text:=btrim(coalesce(p_reason,''));
 v_routes text[]:=array['/v1/health','/v1/me','/v1/services','/v1/checkout/quote','/v1/seller/overview',
 '/v1/delivery/driver/queue','/v1/delivery/seller/queue','/v1/delivery/buyer/tracking'];
begin
 if p_actor_id is null or length(v_reason)<5 or length(v_reason)>500 then
  raise exception 'Admin actor and reason (5-500 chars) are required' using errcode='22023'; end if;
 if p_action='set_gateway_enabled' then
  if p_enabled is null then raise exception 'Gateway enabled state is required' using errcode='22023'; end if;
  select to_jsonb(s) into v_before from private.api_gateway_settings s where s.singleton=true;
  update private.api_gateway_settings set gateway_enabled=p_enabled,updated_by=p_actor_id,updated_at=now(),reason=v_reason
   where singleton=true returning to_jsonb(private.api_gateway_settings.*) into v_after;
 elsif p_action='set_permission' then
  if p_route is null or not(p_route=any(v_routes)) or p_role is null or p_role not in ('admin','buyer','vendor','driver') or p_enabled is null then
   raise exception 'Invalid permission configuration' using errcode='22023'; end if;
  select to_jsonb(x) into v_before from private.api_gateway_permissions x where x.route=p_route and x.role=p_role;
  insert into private.api_gateway_permissions(route,role,enabled,updated_by,updated_at,reason)
   values(p_route,p_role,p_enabled,p_actor_id,now(),v_reason)
   on conflict(route,role) do update set enabled=excluded.enabled,updated_by=excluded.updated_by,updated_at=excluded.updated_at,reason=excluded.reason
   returning to_jsonb(private.api_gateway_permissions.*) into v_after;
 elsif p_action='set_rate_limit' then
  if p_route is null or not(p_route=any(v_routes)) or p_role is null or p_role not in ('admin','buyer','vendor','driver')
    or p_max_requests is null or p_max_requests not between 1 and 10000
    or p_window_seconds is null or p_window_seconds not between 1 and 86400 then
   raise exception 'Invalid rate limit configuration' using errcode='22023'; end if;
  select to_jsonb(x) into v_before from private.api_gateway_rate_limit_rules x where x.route=p_route and x.role=p_role;
  insert into private.api_gateway_rate_limit_rules(route,role,max_requests,window_seconds,enabled,updated_by,updated_at,reason)
   values(p_route,p_role,p_max_requests,p_window_seconds,true,p_actor_id,now(),v_reason)
   on conflict(route,role) do update set max_requests=excluded.max_requests,window_seconds=excluded.window_seconds,
    enabled=true,updated_by=excluded.updated_by,updated_at=excluded.updated_at,reason=excluded.reason
   returning to_jsonb(private.api_gateway_rate_limit_rules.*) into v_after;
 else raise exception 'Unsupported API admin action' using errcode='22023'; end if;
 insert into private.api_gateway_audit_logs(actor_id,action,route,reason,before_state,after_state,request_id,origin)
 values(p_actor_id,p_action,p_route,v_reason,v_before,v_after,left(p_request_id,120),left(p_origin,300));
 return jsonb_build_object('success',true,'action',p_action,'before',v_before,'after',v_after);
end $$;
revoke all on function public.zune_api_admin_mutate(uuid,text,text,text,boolean,integer,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.zune_api_admin_mutate(uuid,text,text,text,boolean,integer,integer,text,text,text) to service_role;

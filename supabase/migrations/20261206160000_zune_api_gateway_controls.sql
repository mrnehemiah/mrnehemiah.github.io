-- ZUNE API Gateway controls: private configuration, permissions, rate limits and audit trail.
create table if not exists private.api_gateway_settings (
  singleton boolean primary key default true check (singleton),
  gateway_enabled boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  reason text
);
insert into private.api_gateway_settings(singleton,gateway_enabled) values (true,true) on conflict (singleton) do nothing;

create table if not exists private.api_gateway_permissions (
  route text not null, role text not null check (role in ('admin','buyer','vendor','driver')),
  enabled boolean not null default true, updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(), reason text, primary key(route,role),
  check (route ~ '^/v1/[a-z0-9/_-]+$')
);
create table if not exists private.api_gateway_rate_limit_rules (
  route text not null, role text not null check (role in ('admin','buyer','vendor','driver')),
  max_requests integer not null check (max_requests between 1 and 10000),
  window_seconds integer not null check (window_seconds between 1 and 86400),
  enabled boolean not null default true, updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(), reason text, primary key(route,role),
  check (route ~ '^/v1/[a-z0-9/_-]+$')
);
create table if not exists private.api_gateway_rate_limit_buckets (
  subject_id uuid not null references auth.users(id) on delete cascade, route text not null,
  window_seconds integer not null, window_started_at timestamptz not null,
  request_count bigint not null default 0, updated_at timestamptz not null default now(),
  primary key(subject_id,route,window_seconds,window_started_at)
);
create table if not exists private.api_gateway_audit_logs (
  id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id) on delete set null,
  action text not null, route text, reason text not null, before_state jsonb, after_state jsonb,
  request_id text, origin text, created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['api_gateway_settings','api_gateway_permissions','api_gateway_rate_limit_rules','api_gateway_rate_limit_buckets','api_gateway_audit_logs'] loop
    execute format('alter table private.%I enable row level security',t);
    execute format('alter table private.%I force row level security',t);
    execute format('revoke all on private.%I from public, anon, authenticated',t);
    execute format('grant select,insert,update,delete on private.%I to service_role',t);
  end loop;
end $$;

insert into private.api_gateway_permissions(route,role,enabled) values
('/v1/health','admin',true),('/v1/health','buyer',true),('/v1/health','vendor',true),('/v1/health','driver',true),
('/v1/me','admin',true),('/v1/me','buyer',true),('/v1/me','vendor',true),('/v1/me','driver',true),
('/v1/services','admin',true),('/v1/checkout/quote','buyer',true),('/v1/seller/overview','vendor',true),
('/v1/delivery/driver/queue','driver',true),('/v1/delivery/seller/queue','vendor',true),('/v1/delivery/buyer/tracking','buyer',true)
on conflict(route,role) do nothing;
insert into private.api_gateway_rate_limit_rules(route,role,max_requests,window_seconds,enabled)
select route,role,120,60,true from private.api_gateway_permissions on conflict(route,role) do nothing;

create or replace function public.zune_api_consume_rate_limit(p_subject_id uuid,p_route text,p_max_requests integer,p_window_seconds integer)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare v_started timestamptz; v_count bigint;
begin
  if p_subject_id is null or p_route is null or p_max_requests not between 1 and 10000 or p_window_seconds not between 1 and 86400 then
    raise exception 'Invalid rate limit parameters' using errcode='22023';
  end if;
  v_started:=date_bin(make_interval(secs=>p_window_seconds),now(),timestamptz 'epoch');
  insert into private.api_gateway_rate_limit_buckets(subject_id,route,window_seconds,window_started_at,request_count,updated_at)
  values(p_subject_id,p_route,p_window_seconds,v_started,1,now())
  on conflict(subject_id,route,window_seconds,window_started_at)
  do update set request_count=private.api_gateway_rate_limit_buckets.request_count+1,updated_at=now()
  where private.api_gateway_rate_limit_buckets.request_count<p_max_requests
  returning request_count into v_count;
  if v_count is null then
    select b.request_count into v_count from private.api_gateway_rate_limit_buckets b
    where b.subject_id=p_subject_id and b.route=p_route and b.window_seconds=p_window_seconds and b.window_started_at=v_started;
    return jsonb_build_object('allowed',false,'count',coalesce(v_count,p_max_requests),'limit',p_max_requests,
      'window_seconds',p_window_seconds,'reset_at',v_started+make_interval(secs=>p_window_seconds));
  end if;
  return jsonb_build_object('allowed',true,'count',v_count,'limit',p_max_requests,
    'window_seconds',p_window_seconds,'reset_at',v_started+make_interval(secs=>p_window_seconds));
end $$;
revoke all on function public.zune_api_consume_rate_limit(uuid,text,integer,integer) from public,anon,authenticated;
grant execute on function public.zune_api_consume_rate_limit(uuid,text,integer,integer) to service_role;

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
 if p_actor_id is null or length(v_reason)<5 or length(v_reason)>500 then raise exception 'Admin actor and reason (5-500 chars) are required' using errcode='22023'; end if;
 if p_action='set_gateway_enabled' then
  select to_jsonb(s) into v_before from private.api_gateway_settings s where s.singleton=true;
  update private.api_gateway_settings set gateway_enabled=coalesce(p_enabled,true),updated_by=p_actor_id,updated_at=now(),reason=v_reason
   where singleton=true returning to_jsonb(private.api_gateway_settings.*) into v_after;
 elsif p_action='set_permission' then
  if p_route is null or not(p_route=any(v_routes)) or p_role not in ('admin','buyer','vendor','driver') or p_enabled is null then
   raise exception 'Invalid permission configuration' using errcode='22023'; end if;
  select to_jsonb(x) into v_before from private.api_gateway_permissions x where x.route=p_route and x.role=p_role;
  insert into private.api_gateway_permissions(route,role,enabled,updated_by,updated_at,reason)
   values(p_route,p_role,p_enabled,p_actor_id,now(),v_reason)
   on conflict(route,role) do update set enabled=excluded.enabled,updated_by=excluded.updated_by,updated_at=excluded.updated_at,reason=excluded.reason
   returning to_jsonb(private.api_gateway_permissions.*) into v_after;
 elsif p_action='set_rate_limit' then
  if p_route is null or not(p_route=any(v_routes)) or p_role not in ('admin','buyer','vendor','driver')
    or p_max_requests not between 1 and 10000 or p_window_seconds not between 1 and 86400 then
   raise exception 'Invalid rate limit configuration' using errcode='22023'; end if;
  select to_jsonb(x) into v_before from private.api_gateway_rate_limit_rules x where x.route=p_route and x.role=p_role;
  insert into private.api_gateway_rate_limit_rules(route,role,max_requests,window_seconds,enabled,updated_by,updated_at,reason)
   values(p_route,p_role,p_max_requests,p_window_seconds,true,p_actor_id,now(),v_reason)
   on conflict(route,role) do update set max_requests=excluded.max_requests,window_seconds=excluded.window_seconds,enabled=true,
    updated_by=excluded.updated_by,updated_at=excluded.updated_at,reason=excluded.reason
   returning to_jsonb(private.api_gateway_rate_limit_rules.*) into v_after;
 else raise exception 'Unsupported API admin action' using errcode='22023'; end if;
 insert into private.api_gateway_audit_logs(actor_id,action,route,reason,before_state,after_state,request_id,origin)
 values(p_actor_id,p_action,p_route,v_reason,v_before,v_after,left(p_request_id,120),left(p_origin,300));
 return jsonb_build_object('success',true,'action',p_action,'before',v_before,'after',v_after);
end $$;
revoke all on function public.zune_api_admin_mutate(uuid,text,text,text,boolean,integer,integer,text,text,text) from public,anon,authenticated;
grant execute on function public.zune_api_admin_mutate(uuid,text,text,text,boolean,integer,integer,text,text,text) to service_role;

create or replace function public.zune_api_gateway_runtime_config(p_route text,p_role text) returns jsonb
language sql security invoker set search_path=''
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

create table if not exists private.api_gateway_settings (
 singleton boolean primary key default true check (singleton),
 gateway_enabled boolean not null default true,
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(), reason text
);
insert into private.api_gateway_settings(singleton,gateway_enabled) values(true,true) on conflict(singleton) do nothing;
create table if not exists private.api_gateway_permissions (
 route text not null, role text not null check(role in ('admin','buyer','vendor','driver')),
 enabled boolean not null default true, updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(), reason text, primary key(route,role),
 check(route ~ '^/v1/[a-z0-9/_-]+$')
);
create table if not exists private.api_gateway_rate_limit_rules (
 route text not null, role text not null check(role in ('admin','buyer','vendor','driver')),
 max_requests integer not null check(max_requests between 1 and 10000),
 window_seconds integer not null check(window_seconds between 1 and 86400),
 enabled boolean not null default true, updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(), reason text, primary key(route,role),
 check(route ~ '^/v1/[a-z0-9/_-]+$')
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
alter table private.api_gateway_settings enable row level security;
alter table private.api_gateway_settings force row level security;
alter table private.api_gateway_permissions enable row level security;
alter table private.api_gateway_permissions force row level security;
alter table private.api_gateway_rate_limit_rules enable row level security;
alter table private.api_gateway_rate_limit_rules force row level security;
alter table private.api_gateway_rate_limit_buckets enable row level security;
alter table private.api_gateway_rate_limit_buckets force row level security;
alter table private.api_gateway_audit_logs enable row level security;
alter table private.api_gateway_audit_logs force row level security;
revoke all on private.api_gateway_settings,private.api_gateway_permissions,private.api_gateway_rate_limit_rules,
 private.api_gateway_rate_limit_buckets,private.api_gateway_audit_logs from public,anon,authenticated;
grant select,insert,update,delete on private.api_gateway_settings,private.api_gateway_permissions,
 private.api_gateway_rate_limit_rules,private.api_gateway_rate_limit_buckets,private.api_gateway_audit_logs to service_role;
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
 if p_subject_id is null or p_route is null or p_max_requests<1 or p_max_requests>10000 or p_window_seconds<1 or p_window_seconds>86400 then
  raise exception 'Invalid rate limit parameters' using errcode='22023'; end if;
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

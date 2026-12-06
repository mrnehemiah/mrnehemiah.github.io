create or replace function public.zune_api_consume_rate_limit(p_subject_id uuid,p_route text,p_max_requests integer,p_window_seconds integer)
returns jsonb language plpgsql security invoker set search_path=''
as $$
declare v_started timestamptz; v_count bigint;
begin
 if p_subject_id is null or p_route is null or p_max_requests<1 or p_max_requests>10000 or p_window_seconds<1 or p_window_seconds>86400 then
  raise exception 'Invalid rate limit parameters' using errcode='22023'; end if;
 delete from private.api_gateway_rate_limit_buckets b
  where b.subject_id=p_subject_id and b.route=p_route and b.window_started_at < now()-interval '2 days';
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
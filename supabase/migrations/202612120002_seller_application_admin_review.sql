-- Allow Admin Mkuu to request missing information on seller applications.
-- Existing approval/rejection behavior and audit trail are preserved.
create or replace function public.admin_review_seller_application(
  p_application_id uuid,
  p_decision text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $function$
declare
  v_admin uuid := public.zune_assert_admin(p_reason);
  v_app public.seller_applications%rowtype;
  v_target_role text;
begin
  if p_decision not in ('approved', 'rejected', 'more_info_required') then
    raise exception 'Invalid decision' using errcode = '22023';
  end if;
  select * into v_app from public.seller_applications where id = p_application_id for update;
  if not found then raise exception 'Application not found'; end if;
  if lower(coalesce(v_app.status::text, '')) not in ('pending', 'under_review', 'more_info_required', 'needs_information') then
    raise exception 'Application already reviewed';
  end if;
  if p_decision = 'approved' then
    select role::text into v_target_role from public.profiles where id = v_app.user_id for update;
    if v_target_role is null then raise exception 'Applicant profile not found'; end if;
    if v_target_role = 'admin' then raise exception 'Admin accounts cannot be changed here'; end if;
    update public.profiles set role = 'vendor' where id = v_app.user_id;
  end if;
  update public.seller_applications
  set status = p_decision, reviewed_by = v_admin, reviewed_at = now(), admin_note = btrim(p_reason)
  where id = p_application_id;
  insert into public.admin_activity_logs
    (actor_id, action, target_type, target_id, reason, details, result)
  values
    (v_admin, 'seller_application_' || p_decision, 'seller_applications',
     p_application_id::text, btrim(p_reason),
     jsonb_build_object('applicant', v_app.user_id, 'seller_type', v_app.seller_type), 'success');
  return jsonb_build_object('ok', true, 'status', p_decision);
end;
$function$;

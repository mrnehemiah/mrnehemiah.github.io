CREATE OR REPLACE FUNCTION public.wallet_resolve_recipient(p_identifier text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_count integer;
  v_profile record;
  v_identifier text := btrim(coalesce(p_identifier,''));
  v_digits text := regexp_replace(coalesce(p_identifier,''),'[^0-9]','','g');
  v_phone_norm text;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if not public.zune_current_session_valid() then raise exception 'SESSION_REVOKED' using errcode='28000'; end if;
  if length(v_identifier) < 4 or length(v_identifier) > 120 then
    return jsonb_build_object('success',false,'code','INVALID_IDENTIFIER');
  end if;
  v_phone_norm := case
    when length(v_digits)=10 and left(v_digits,1)='0' then '255'||substr(v_digits,2)
    when length(v_digits)=9 then '255'||v_digits
    else v_digits end;
  select count(*) into v_count
  from public.profiles p
  where p.id <> v_uid and p.account_status='active'
    and (
      upper(coalesce(p.zune_id,''))=upper(v_identifier)
      or exists (
        select 1 from auth.users u
        where u.id=p.id and u.phone_confirmed_at is not null
          and (case
            when length(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'),1)='0'
              then '255'||substr(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'),2)
            when length(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'))=9
              then '255'||regexp_replace(coalesce(u.phone,''),'[^0-9]','','g')
            else regexp_replace(coalesce(u.phone,''),'[^0-9]','','g') end)=v_phone_norm
          and (case
            when length(regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g'),1)='0'
              then '255'||substr(regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g'),2)
            when length(regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g'))=9
              then '255'||regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g')
            else regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g') end)=v_phone_norm
      )
    );
  if v_count=0 then return jsonb_build_object('success',false,'code','RECIPIENT_NOT_FOUND'); end if;
  if v_count>1 then return jsonb_build_object('success',false,'code','RECIPIENT_AMBIGUOUS'); end if;
  select p.id,p.full_name,p.zune_id,p.avatar_path into v_profile
  from public.profiles p
  where p.id<>v_uid and p.account_status='active'
    and (
      upper(coalesce(p.zune_id,''))=upper(v_identifier)
      or exists (
        select 1 from auth.users u
        where u.id=p.id and u.phone_confirmed_at is not null
          and (case
            when length(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'),1)='0'
              then '255'||substr(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'),2)
            when length(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'))=9
              then '255'||regexp_replace(coalesce(u.phone,''),'[^0-9]','','g')
            else regexp_replace(coalesce(u.phone,''),'[^0-9]','','g') end)=v_phone_norm
          and (case
            when length(regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g'),1)='0'
              then '255'||substr(regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g'),2)
            when length(regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g'))=9
              then '255'||regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g')
            else regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g') end)=v_phone_norm
      )
    )
  limit 1;
  return jsonb_build_object('success',true,'recipient',jsonb_build_object(
    'id',v_profile.id,'full_name',v_profile.full_name,'zune_id',v_profile.zune_id,'avatar_path',v_profile.avatar_path));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.wallet_transfer_funds(p_identifier text, p_amount numeric, p_pin text, p_idempotency_key text, p_passkey_challenge_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  v_sec public.wallet_security_settings%rowtype;
  v_recipient jsonb;
  v_recipient_id uuid;
  v_transfer_id uuid;
  v_existing public.wallet_transfers%rowtype;
  v_balance numeric(14,2);
  v_bio uuid;
  v_amount numeric(14,2);
begin
  if v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if not public.zune_current_session_valid() then raise exception 'SESSION_REVOKED' using errcode='28000'; end if;
  if p_amount is null or p_amount<>round(p_amount,2) or p_amount<1000
     or length(coalesce(p_idempotency_key,''))<12 or length(p_idempotency_key)>128 then
    return jsonb_build_object('success',false,'code','INVALID_REQUEST');
  end if;
  v_amount:=p_amount;

  -- This row lock serializes outgoing transfers from the same wallet.
  select * into v_sec from public.wallet_security_settings where user_id=v_uid for update;
  if not found then return jsonb_build_object('success',false,'code','PIN_NOT_CONFIGURED'); end if;
  if v_sec.locked_until is not null and v_sec.locked_until>now() then
    return jsonb_build_object('success',false,'code','PIN_LOCKED','locked_until',v_sec.locked_until);
  end if;
  if p_pin is null or crypt(p_pin,v_sec.pin_hash)<>v_sec.pin_hash then
    update public.wallet_security_settings set failed_pin_attempts=failed_pin_attempts+1,
      locked_until=case when failed_pin_attempts+1>=5 then now()+interval '15 minutes' else locked_until end,
      updated_at=now() where user_id=v_uid;
    return jsonb_build_object('success',false,'code','INVALID_PIN');
  end if;
  update public.wallet_security_settings set failed_pin_attempts=0,locked_until=null,updated_at=now() where user_id=v_uid;
  if v_sec.biometric_enabled then
    update public.wallet_security_challenges set consumed_at=now()
    where id=p_passkey_challenge_id and user_id=v_uid and purpose='transfer'
      and verified_at>now()-interval '2 minutes' and consumed_at is null
    returning id into v_bio;
    if v_bio is null then return jsonb_build_object('success',false,'code','BIOMETRIC_REQUIRED'); end if;
  end if;

  v_recipient:=public.wallet_resolve_recipient(p_identifier);
  if coalesce((v_recipient->>'success')::boolean,false) is not true then return v_recipient; end if;
  v_recipient_id:=(v_recipient->'recipient'->>'id')::uuid;
  if v_recipient_id=v_uid then return jsonb_build_object('success',false,'code','SELF_TRANSFER'); end if;

  -- Re-check idempotency after acquiring the sender security lock to make retries safe.
  select * into v_existing from public.wallet_transfers
  where sender_id=v_uid and idempotency_key=p_idempotency_key;
  if found then
    if v_existing.amount<>v_amount or v_existing.recipient_id<>v_recipient_id then
      return jsonb_build_object('success',false,'code','IDEMPOTENCY_KEY_REUSED');
    end if;
    return jsonb_build_object('success',true,'duplicate',true,'transfer_id',v_existing.id,
      'amount',v_existing.amount,'fee',v_existing.fee,'status',v_existing.status,
      'recipient',v_recipient->'recipient');
  end if;

  insert into public.wallets(user_id,balance,updated_at) values(v_recipient_id,0,now()) on conflict(user_id) do nothing;
  perform 1 from public.wallets where user_id in (v_uid,v_recipient_id) order by user_id for update;
  select balance into v_balance from public.wallets where user_id=v_uid;
  if coalesce(v_balance,0)<v_amount then return jsonb_build_object('success',false,'code','INSUFFICIENT_BALANCE'); end if;

  insert into public.wallet_transfers(sender_id,recipient_id,amount,fee,currency,status,idempotency_key)
  values(v_uid,v_recipient_id,v_amount,0,'TZS','completed',p_idempotency_key)
  returning id into v_transfer_id;
  update public.wallets set balance=balance-v_amount,updated_at=now() where user_id=v_uid;
  update public.wallets set balance=balance+v_amount,updated_at=now() where user_id=v_recipient_id;
  insert into public.wallet_ledger(user_id,amount,currency,entry_type,reference_type,reference_id,idempotency_key,reason,created_by)
  values
    (v_uid,-v_amount,'TZS','debit','wallet_transfer',v_transfer_id::text,'wallet-transfer-out:'||v_transfer_id::text,'Wallet transfer sent',v_uid),
    (v_recipient_id,v_amount,'TZS','credit','wallet_transfer',v_transfer_id::text,'wallet-transfer-in:'||v_transfer_id::text,'Wallet transfer received',v_uid);
  return jsonb_build_object('success',true,'transfer_id',v_transfer_id,'amount',v_amount,'fee',0,
    'status','completed','recipient',v_recipient->'recipient');
end;
$function$
;

revoke all on function public.wallet_resolve_recipient(text) from public, anon;
grant execute on function public.wallet_resolve_recipient(text) to authenticated;
revoke all on function public.wallet_transfer_funds(text,numeric,text,text,uuid) from public, anon;
grant execute on function public.wallet_transfer_funds(text,numeric,text,text,uuid) to authenticated;

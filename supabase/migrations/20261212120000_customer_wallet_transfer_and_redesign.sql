-- Customer Wallet: secure peer-to-peer transfer foundation.
-- Balances are changed only inside this authenticated, atomic server function.
create table if not exists public.wallet_transfers (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id),
  recipient_id uuid not null references auth.users(id),
  amount numeric(14,2) not null check (amount > 0),
  fee numeric(14,2) not null default 0 check (fee >= 0),
  currency text not null default 'TZS' check (currency = 'TZS'),
  status text not null default 'completed' check (status in ('completed','reversed')),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  constraint wallet_transfers_not_self check (sender_id <> recipient_id),
  constraint wallet_transfers_sender_key unique(sender_id,idempotency_key)
);
alter table public.wallet_transfers enable row level security;
revoke all on public.wallet_transfers from anon, public;
grant select on public.wallet_transfers to authenticated;
drop policy if exists "wallet transfer participants can view" on public.wallet_transfers;
create policy "wallet transfer participants can view"
on public.wallet_transfers for select to authenticated
using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);

create or replace function public.wallet_resolve_recipient(p_identifier text)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_count integer;
  v_profile record;
  v_identifier text := btrim(coalesce(p_identifier,''));
  v_digits text := regexp_replace(coalesce(p_identifier,''),'[^0-9]','','g');
begin
  if v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if not public.zune_current_session_valid() then raise exception 'SESSION_REVOKED' using errcode='28000'; end if;
  if length(v_identifier) < 4 or length(v_identifier) > 120 then
    return jsonb_build_object('success',false,'code','INVALID_IDENTIFIER');
  end if;
  select count(*) into v_count from public.profiles p
   where p.id <> v_uid and p.account_status = 'active'
     and (upper(coalesce(p.zune_id,'')) = upper(v_identifier)
       or (length(v_digits) >= 9 and regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g') = v_digits));
  if v_count = 0 then return jsonb_build_object('success',false,'code','RECIPIENT_NOT_FOUND'); end if;
  if v_count > 1 then return jsonb_build_object('success',false,'code','RECIPIENT_AMBIGUOUS'); end if;
  select p.id,p.full_name,p.zune_id,p.avatar_path into v_profile
   from public.profiles p
   where p.id <> v_uid and p.account_status = 'active'
     and (upper(coalesce(p.zune_id,'')) = upper(v_identifier)
       or (length(v_digits) >= 9 and regexp_replace(coalesce(p.phone_number,''),'[^0-9]','','g') = v_digits))
   limit 1;
  return jsonb_build_object('success',true,'recipient',jsonb_build_object(
    'id',v_profile.id,'full_name',v_profile.full_name,'zune_id',v_profile.zune_id,'avatar_path',v_profile.avatar_path));
end;
$function$;
revoke all on function public.wallet_resolve_recipient(text) from public, anon;
grant execute on function public.wallet_resolve_recipient(text) to authenticated;

create or replace function public.wallet_transfer_funds(
  p_identifier text,p_amount numeric,p_pin text,p_idempotency_key text,p_passkey_challenge_id uuid default null
) returns jsonb language plpgsql security definer set search_path to ''
as $function$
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
  if p_amount is null or p_amount <> round(p_amount,2) or p_amount < 1000
     or length(coalesce(p_idempotency_key,'')) < 12 or length(p_idempotency_key) > 128 then
    return jsonb_build_object('success',false,'code','INVALID_REQUEST');
  end if;
  v_amount := p_amount;
  select * into v_existing from public.wallet_transfers
   where sender_id=v_uid and idempotency_key=p_idempotency_key;
  if found then return jsonb_build_object('success',true,'duplicate',true,'transfer_id',v_existing.id,
    'amount',v_existing.amount,'fee',v_existing.fee,'status',v_existing.status); end if;
  select * into v_sec from public.wallet_security_settings where user_id=v_uid for update;
  if not found then return jsonb_build_object('success',false,'code','PIN_NOT_CONFIGURED'); end if;
  if v_sec.locked_until is not null and v_sec.locked_until > now() then
    return jsonb_build_object('success',false,'code','PIN_LOCKED','locked_until',v_sec.locked_until);
  end if;
  if p_pin is null or crypt(p_pin,v_sec.pin_hash) <> v_sec.pin_hash then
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
  v_recipient := public.wallet_resolve_recipient(p_identifier);
  if coalesce((v_recipient->>'success')::boolean,false) is not true then return v_recipient; end if;
  v_recipient_id := (v_recipient->'recipient'->>'id')::uuid;
  if v_recipient_id = v_uid then return jsonb_build_object('success',false,'code','SELF_TRANSFER'); end if;
  insert into public.wallets(user_id,balance,updated_at) values(v_recipient_id,0,now()) on conflict(user_id) do nothing;
  perform 1 from public.wallets where user_id in (v_uid,v_recipient_id) order by user_id for update;
  select balance into v_balance from public.wallets where user_id=v_uid;
  if coalesce(v_balance,0) < v_amount then return jsonb_build_object('success',false,'code','INSUFFICIENT_BALANCE'); end if;
  insert into public.wallet_transfers(sender_id,recipient_id,amount,fee,currency,status,idempotency_key)
    values(v_uid,v_recipient_id,v_amount,0,'TZS','completed',p_idempotency_key) returning id into v_transfer_id;
  update public.wallets set balance=balance-v_amount,updated_at=now() where user_id=v_uid;
  update public.wallets set balance=balance+v_amount,updated_at=now() where user_id=v_recipient_id;
  insert into public.wallet_ledger(user_id,amount,currency,entry_type,reference_type,reference_id,idempotency_key,reason,created_by)
  values
    (v_uid,-v_amount,'TZS','transfer','wallet_transfer',v_transfer_id::text,'wallet-transfer-out:'||v_transfer_id::text,'Wallet transfer sent',v_uid),
    (v_recipient_id,v_amount,'TZS','transfer','wallet_transfer',v_transfer_id::text,'wallet-transfer-in:'||v_transfer_id::text,'Wallet transfer received',v_uid);
  return jsonb_build_object('success',true,'transfer_id',v_transfer_id,'amount',v_amount,'fee',0,
    'status','completed','recipient',v_recipient->'recipient');
end;
$function$;
revoke all on function public.wallet_transfer_funds(text,numeric,text,text,uuid) from public, anon;
grant execute on function public.wallet_transfer_funds(text,numeric,text,text,uuid) to authenticated;

-- Internal-only lookup for Seller Portal Auth identities linked to an owner profile.
-- Used by the Admin Danger Zone to block/restore the separate Seller Portal Auth user.
-- The function exposes no identity data to anon/authenticated clients.
create or replace function public.zune_danger_zone_seller_auth_ids(p_owner_id uuid)
returns table(auth_user_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select i.auth_user_id
  from private.seller_portal_identities i
  where i.owner_id = p_owner_id
$$;

revoke all on function public.zune_danger_zone_seller_auth_ids(uuid) from public, anon, authenticated;
grant execute on function public.zune_danger_zone_seller_auth_ids(uuid) to service_role;

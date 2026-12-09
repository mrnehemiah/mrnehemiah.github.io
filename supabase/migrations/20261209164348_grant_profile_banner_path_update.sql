-- Allow customers to update only their own profile banner path.
-- Existing profile RLS policies still enforce row ownership and active session.
grant update (banner_path) on table public.profiles to authenticated;

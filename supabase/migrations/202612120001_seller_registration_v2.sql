-- ZUNE seller registration v2: support individual/business applications and multi-category selection.
-- Existing rows remain valid and default to the individual path.
alter table public.seller_applications
  add column if not exists seller_type text not null default 'individual',
  add column if not exists product_categories text[] not null default '{}',
  add column if not exists application_details jsonb not null default '{}'::jsonb;

alter table public.seller_applications
  drop constraint if exists seller_applications_seller_type_check;

alter table public.seller_applications
  add constraint seller_applications_seller_type_check
  check (seller_type in ('individual', 'business'));

create index if not exists seller_applications_type_status_created_idx
  on public.seller_applications (seller_type, status, created_at desc);

comment on column public.seller_applications.seller_type is
  'Applicant path: individual or business; seller activation remains admin-controlled.';
comment on column public.seller_applications.product_categories is
  'Selected active Marketplace product category IDs as text values.';
comment on column public.seller_applications.application_details is
  'Structured onboarding details and private document object paths; not an authorization source.';

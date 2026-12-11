-- ZUNE Premium Categories System
-- Extends the existing product_categories taxonomy without replacing product links.

alter table public.product_categories
  add column if not exists icon_emoji text not null default '🛍️',
  add column if not exists background_start text not null default '#e7f2eb',
  add column if not exists background_end text not null default '#ffffff',
  add column if not exists category_badge text,
  add column if not exists display_on_home boolean not null default false,
  add column if not exists home_order integer not null default 100,
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists updated_by uuid references public.profiles(id);

create index if not exists product_categories_parent_active_order_idx
  on public.product_categories(parent_id,is_active,sort_order,name);
create index if not exists product_categories_home_order_idx
  on public.product_categories(display_on_home,home_order) where is_active=true;

update public.product_categories set display_on_home=false,home_order=100 where parent_id is null;
update public.product_categories
set name=case slug when 'fashion-and-clothing' then 'Fashion'
  when 'beauty-and-personal-care' then 'Beauty'
  when 'food-and-groceries' then 'Groceries'
  when 'sports-and-outdoors' then 'Sports & Fitness' else name end,
  display_on_home=true,
  home_order=case slug when 'fashion-and-clothing' then 1 when 'electronics' then 2
    when 'beauty-and-personal-care' then 3 when 'food-and-groceries' then 4
    when 'home-and-living' then 5 when 'sports-and-outdoors' then 6 else 100 end,
  icon_emoji=case slug when 'fashion-and-clothing' then '👗' when 'electronics' then '📱'
    when 'beauty-and-personal-care' then '💄' when 'food-and-groceries' then '🛒'
    when 'home-and-living' then '🛋️' when 'sports-and-outdoors' then '🏃' else icon_emoji end,
  background_start=case slug when 'fashion-and-clothing' then '#f0e3d8' when 'electronics' then '#dce8fa'
    when 'beauty-and-personal-care' then '#f7dfe9' when 'food-and-groceries' then '#dcefdc'
    when 'home-and-living' then '#e9e1d3' when 'sports-and-outdoors' then '#f8e4d4' else background_start end,
  background_end=case slug when 'fashion-and-clothing' then '#fff7ee' when 'electronics' then '#f3f7ff'
    when 'beauty-and-personal-care' then '#fff5fa' when 'food-and-groceries' then '#f5fff1'
    when 'home-and-living' then '#fffaf0' when 'sports-and-outdoors' then '#fff6ed' else background_end end,
  category_badge=case slug when 'fashion-and-clothing' then 'FEATURED' when 'electronics' then 'POPULAR'
    when 'beauty-and-personal-care' then 'TRENDING' when 'food-and-groceries' then 'POPULAR'
    when 'home-and-living' then 'FEATURED' when 'sports-and-outdoors' then 'TRENDING' else category_badge end,
  updated_at=now()
where slug in ('fashion-and-clothing','electronics','beauty-and-personal-care','food-and-groceries','home-and-living','sports-and-outdoors');

create table if not exists public.zune_category_events (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.product_categories(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null check(event_type in ('category_view','category_click','product_click','search','filter_apply','favorite')),
  query_text text check(query_text is null or char_length(query_text)<=200),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists zune_category_events_category_time_idx on public.zune_category_events(category_id,created_at desc);
create index if not exists zune_category_events_user_time_idx on public.zune_category_events(user_id,created_at desc);

create table if not exists public.zune_user_category_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.product_categories(id) on delete cascade,
  preference_type text not null default 'favorite' check(preference_type in ('favorite','hidden')),
  created_at timestamptz not null default now(),
  primary key(user_id,category_id)
);
create index if not exists zune_user_category_preferences_category_idx on public.zune_user_category_preferences(category_id,preference_type);

create table if not exists public.zune_user_category_saved_filters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.product_categories(id) on delete cascade,
  label text not null check(char_length(btrim(label)) between 1 and 60),
  filters jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists zune_user_category_saved_filters_owner_idx on public.zune_user_category_saved_filters(user_id,category_id,updated_at desc);

alter table public.zune_category_events enable row level security;
alter table public.zune_user_category_preferences enable row level security;
alter table public.zune_user_category_saved_filters enable row level security;

drop policy if exists zune_category_events_insert_own on public.zune_category_events;
create policy zune_category_events_insert_own on public.zune_category_events
for insert to anon,authenticated
with check(zune_current_session_valid() and (user_id is null or user_id=(select auth.uid())));

drop policy if exists zune_category_events_admin_read on public.zune_category_events;
create policy zune_category_events_admin_read on public.zune_category_events
for select to authenticated using(zune_is_admin() and zune_current_session_valid());

drop policy if exists zune_category_preferences_owner_all on public.zune_user_category_preferences;
create policy zune_category_preferences_owner_all on public.zune_user_category_preferences
for all to authenticated using(user_id=(select auth.uid()) and zune_current_session_valid())
with check(user_id=(select auth.uid()) and zune_current_session_valid());

drop policy if exists zune_category_saved_filters_owner_all on public.zune_user_category_saved_filters;
create policy zune_category_saved_filters_owner_all on public.zune_user_category_saved_filters
for all to authenticated using(user_id=(select auth.uid()) and zune_current_session_valid())
with check(user_id=(select auth.uid()) and zune_current_session_valid());

grant select on public.product_categories to anon,authenticated;
grant insert,update,delete on public.product_categories to authenticated;
grant insert on public.zune_category_events to anon,authenticated;
grant select on public.zune_category_events to authenticated;
grant select,insert,update,delete on public.zune_user_category_preferences to authenticated;
grant select,insert,update,delete on public.zune_user_category_saved_filters to authenticated;

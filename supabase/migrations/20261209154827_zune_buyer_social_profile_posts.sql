create table if not exists public.zune_profile_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  media_path text,
  media_type text not null default 'text' check (media_type in ('text','image','video')),
  visibility text not null default 'public' check (visibility in ('public','private')),
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint zune_profile_posts_content_check check (char_length(btrim(body)) > 0 or media_path is not null)
);
create index if not exists zune_profile_posts_author_created_idx on public.zune_profile_posts(author_id, created_at desc);
create index if not exists zune_profile_posts_public_created_idx on public.zune_profile_posts(created_at desc) where visibility='public' and status='published';
create table if not exists public.zune_profile_post_likes (
  post_id uuid not null references public.zune_profile_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(post_id,user_id)
);
create index if not exists zune_profile_post_likes_user_idx on public.zune_profile_post_likes(user_id, created_at desc);
create table if not exists public.zune_profile_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.zune_profile_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists zune_profile_post_comments_post_idx on public.zune_profile_post_comments(post_id, created_at asc);
alter table public.zune_profile_posts enable row level security;
alter table public.zune_profile_post_likes enable row level security;
alter table public.zune_profile_post_comments enable row level security;
grant select, insert, update, delete on public.zune_profile_posts to authenticated;
grant select, insert, delete on public.zune_profile_post_likes to authenticated;
grant select, insert, delete on public.zune_profile_post_comments to authenticated;
drop policy if exists "profile posts visible to owner or public" on public.zune_profile_posts;
create policy "profile posts visible to owner or public" on public.zune_profile_posts for select to authenticated using (author_id=(select auth.uid()) or (visibility='public' and status='published'));
drop policy if exists "users create own profile posts" on public.zune_profile_posts;
create policy "users create own profile posts" on public.zune_profile_posts for insert to authenticated with check (author_id=(select auth.uid()));
drop policy if exists "users update own profile posts" on public.zune_profile_posts;
create policy "users update own profile posts" on public.zune_profile_posts for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()));
drop policy if exists "users delete own profile posts" on public.zune_profile_posts;
create policy "users delete own profile posts" on public.zune_profile_posts for delete to authenticated using (author_id=(select auth.uid()));
drop policy if exists "likes visible for readable posts" on public.zune_profile_post_likes;
create policy "likes visible for readable posts" on public.zune_profile_post_likes for select to authenticated using (exists (select 1 from public.zune_profile_posts p where p.id=post_id and (p.author_id=(select auth.uid()) or (p.visibility='public' and p.status='published'))));
drop policy if exists "users like public profile posts" on public.zune_profile_post_likes;
create policy "users like public profile posts" on public.zune_profile_post_likes for insert to authenticated with check (user_id=(select auth.uid()) and exists (select 1 from public.zune_profile_posts p where p.id=post_id and p.visibility='public' and p.status='published'));
drop policy if exists "users remove own profile post likes" on public.zune_profile_post_likes;
create policy "users remove own profile post likes" on public.zune_profile_post_likes for delete to authenticated using (user_id=(select auth.uid()));
drop policy if exists "comments visible for readable posts" on public.zune_profile_post_comments;
create policy "comments visible for readable posts" on public.zune_profile_post_comments for select to authenticated using (exists (select 1 from public.zune_profile_posts p where p.id=post_id and (p.author_id=(select auth.uid()) or (p.visibility='public' and p.status='published'))));
drop policy if exists "users comment on public profile posts" on public.zune_profile_post_comments;
create policy "users comment on public profile posts" on public.zune_profile_post_comments for insert to authenticated with check (user_id=(select auth.uid()) and exists (select 1 from public.zune_profile_posts p where p.id=post_id and p.visibility='public' and p.status='published'));
drop policy if exists "users delete own profile post comments" on public.zune_profile_post_comments;
create policy "users delete own profile post comments" on public.zune_profile_post_comments for delete to authenticated using (user_id=(select auth.uid()));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('zune-profile-posts','zune-profile-posts',true,52428800,array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=true,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "profile post media public read" on storage.objects;
create policy "profile post media public read" on storage.objects for select to authenticated using (bucket_id='zune-profile-posts');
drop policy if exists "users upload own profile post media" on storage.objects;
create policy "users upload own profile post media" on storage.objects for insert to authenticated with check (bucket_id='zune-profile-posts' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "users delete own profile post media" on storage.objects;
create policy "users delete own profile post media" on storage.objects for delete to authenticated using (bucket_id='zune-profile-posts' and (storage.foldername(name))[1]=(select auth.uid())::text);
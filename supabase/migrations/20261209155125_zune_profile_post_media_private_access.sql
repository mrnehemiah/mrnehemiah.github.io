update storage.buckets set public=false where id='zune-profile-posts';
drop policy if exists "profile post media public read" on storage.objects;
drop policy if exists "profile post media visible to post audience" on storage.objects;
create policy "profile post media visible to post audience"
on storage.objects for select to authenticated
using (
  bucket_id='zune-profile-posts'
  and exists (
    select 1 from public.zune_profile_posts p
    where p.media_path = storage.objects.name
      and (p.author_id = (select auth.uid()) or (p.visibility='public' and p.status='published'))
  )
);
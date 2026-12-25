-- Update for a site that is ALREADY running. Paste into Supabase > SQL Editor and press Run.
-- It deletes and changes no recipes, photos or accounts. Running it twice is harmless.
-- It lets Import put recipes back under the person who wrote them, and lets people delete their own recipes and comments.
drop policy if exists r5 on recipes;   create policy r5 on recipes   for insert to authenticated with check (is_admin());
drop policy if exists c4 on comments;  create policy c4 on comments  for insert to authenticated with check (is_admin());
drop policy if exists v3 on favorites; create policy v3 on favorites for insert to authenticated with check (is_admin());
drop policy if exists e3 on made;      create policy e3 on made      for insert to authenticated with check (is_admin());
drop policy if exists r6 on recipes;   create policy r6 on recipes   for delete to authenticated using (author=auth.uid() and is_member(family_id));
drop policy if exists c5 on comments;  create policy c5 on comments  for delete to authenticated using (user_id=auth.uid() and can_recipe(recipe_id));
-- A photo that no recipe or comment uses any more can be cleaned up by a member of that family.
create or replace function photo_unused(n text) returns boolean language sql stable security definer set search_path=public as $$
select photo_ok(n,true) and not exists(select 1 from recipes where photo=n or n=any(string_to_array(paper,E'\n'))) and not exists(select 1 from comments where photo=n) $$;
revoke execute on function photo_unused(text) from public, anon; grant execute on function photo_unused(text) to authenticated;
drop policy if exists s3 on storage.objects; create policy s3 on storage.objects for delete to authenticated using (bucket_id='fotos' and (is_admin() or owner_id=auth.uid()::text or photo_unused(name)));

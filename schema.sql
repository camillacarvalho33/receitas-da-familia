-- Receitas da Família: paste ALL of this into Supabase > SQL Editor and press Run, once.
-- It contains no recipes, families or people. The site starts empty.
create extension if not exists pgcrypto with schema extensions;
create table profiles(id uuid primary key references auth.users on delete cascade, nome text not null default '', sobrenome text not null default '', bio text);
create table families(id bigint generated always as identity primary key, name text not null);
create table invites(family_id bigint primary key references families on delete cascade, code text not null unique default encode(extensions.gen_random_bytes(16),'hex'));
create table members(family_id bigint references families on delete cascade, user_id uuid references profiles on delete cascade, primary key(family_id,user_id));
create table recipes(id bigint generated always as identity primary key, family_id bigint not null references families on delete cascade, author uuid not null default auth.uid() references profiles,
  title text not null, owner text not null, year int, category text, story text, servings int not null default 4, ingredients text not null, steps text not null, photo text, paper text);
create table comments(id bigint generated always as identity primary key, recipe_id bigint not null references recipes on delete cascade, user_id uuid not null default auth.uid() references profiles on delete cascade, text text, photo text);
create table favorites(user_id uuid default auth.uid() references profiles on delete cascade, recipe_id bigint references recipes on delete cascade, primary key(user_id,recipe_id));
create table made(user_id uuid default auth.uid() references profiles on delete cascade, recipe_id bigint references recipes on delete cascade, primary key(user_id,recipe_id));
create table admins(user_id uuid primary key references profiles on delete cascade);
create table admin_secret(hash text not null);

-- The first account ever created becomes the administrator. After that, an account needs a valid invite link.
create function new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare f bigint; first boolean:=not exists(select 1 from admins);
begin
  select family_id into f from invites where code=new.raw_user_meta_data->>'convite';
  if f is null and not first then raise exception 'convite_invalido'; end if;
  insert into profiles(id,nome,sobrenome) values(new.id, coalesce(new.raw_user_meta_data->>'nome',''), coalesce(new.raw_user_meta_data->>'sobrenome',''));
  if first then insert into admins values(new.id); end if;
  if f is not null then insert into members values(f,new.id); end if;
  return new;
end $$;
create trigger on_new_user after insert on auth.users for each row execute function new_user();
create function needs_setup() returns boolean language sql stable security definer set search_path=public as $$ select not exists(select 1 from admins) $$;
create function invite_family(c text) returns text language sql stable security definer set search_path=public as $$ select f.name from families f join invites i on i.family_id=f.id where i.code=c $$;
create function is_admin() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from admins where user_id=auth.uid()) $$;
create function is_member(f bigint) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from members where family_id=f and user_id=auth.uid()) or is_admin() $$;
create function shares(u uuid) returns boolean language sql stable security definer set search_path=public as $$ select u=auth.uid() or is_admin() or exists(select 1 from members a join members b using(family_id) where a.user_id=auth.uid() and b.user_id=u) $$;
create function can_recipe(r bigint) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from recipes where id=r and is_member(family_id)) $$;
create function join_family(c text) returns void language plpgsql security definer set search_path=public as $$
declare f bigint; begin select family_id into f from invites where code=c; if f is null or auth.uid() is null then raise exception 'Convite inválido'; end if;
insert into members values(f,auth.uid()) on conflict do nothing; end $$;
create function create_family(n text) returns void language plpgsql security definer set search_path=public as $$
declare f bigint; begin if not is_admin() then raise exception 'Somente administrador'; end if;
insert into families(name) values(n) returning id into f; insert into invites(family_id) values(f); insert into members values(f,auth.uid()); end $$;
create function admin_has_password() returns boolean language sql stable security definer set search_path=public as $$ select is_admin() and exists(select 1 from admin_secret) $$;
create function admin_set_password(p text) returns void language plpgsql security definer set search_path=public,extensions as $$
begin if not is_admin() or exists(select 1 from admin_secret) or length(p)<8 then raise exception 'Não permitido'; end if;
insert into admin_secret values(crypt(p,gen_salt('bf'))); end $$;
create function admin_check(p text) returns boolean language sql security definer set search_path=public,extensions as $$ select is_admin() and exists(select 1 from admin_secret where hash=crypt(p,hash)) $$;
create function reset_password(u uuid,p text) returns void language plpgsql security definer set search_path=public,extensions as $$
begin if not is_admin() or length(p)<8 then raise exception 'Não permitido'; end if;
update auth.users set encrypted_password=crypt(p,gen_salt('bf')) where id=u; end $$;

alter table profiles enable row level security; alter table families enable row level security; alter table invites enable row level security;
alter table members enable row level security; alter table recipes enable row level security; alter table comments enable row level security;
alter table favorites enable row level security; alter table made enable row level security; alter table admins enable row level security; alter table admin_secret enable row level security;
create policy p1 on profiles for select to authenticated using (shares(id));
create policy p2 on profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy f1 on families for select to authenticated using (is_member(id));
create policy f2 on families for delete to authenticated using (is_admin());
create policy i1 on invites for all to authenticated using (is_admin()) with check (is_admin());
create policy m1 on members for select to authenticated using (is_member(family_id));
create policy m2 on members for delete to authenticated using (is_admin());
create policy r1 on recipes for select to authenticated using (is_member(family_id));
create policy r2 on recipes for insert to authenticated with check (is_member(family_id) and author=auth.uid());
create policy r3 on recipes for update to authenticated using (is_admin() or (author=auth.uid() and is_member(family_id))) with check (is_member(family_id));
create policy r4 on recipes for delete to authenticated using (is_admin());
create policy c1 on comments for select to authenticated using (can_recipe(recipe_id));
create policy c2 on comments for insert to authenticated with check (user_id=auth.uid() and can_recipe(recipe_id));
create policy c3 on comments for delete to authenticated using (is_admin());
create policy v1 on favorites for select to authenticated using (can_recipe(recipe_id));
create policy v2 on favorites for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and can_recipe(recipe_id));
create policy e1 on made for select to authenticated using (can_recipe(recipe_id));
create policy e2 on made for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and can_recipe(recipe_id));
create policy r5 on recipes   for insert to authenticated with check (is_admin());
create policy c4 on comments  for insert to authenticated with check (is_admin());
create policy v3 on favorites for insert to authenticated with check (is_admin());
create policy e3 on made      for insert to authenticated with check (is_admin());
create policy r6 on recipes   for delete to authenticated using (author=auth.uid() and is_member(family_id));
create policy c5 on comments  for delete to authenticated using (user_id=auth.uid() and can_recipe(recipe_id));
grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon;
grant select,insert,update,delete on all tables in schema public to authenticated;


insert into storage.buckets(id,name,public) values('fotos','fotos',false);
create function photo_ok(n text, writing boolean) returns boolean language plpgsql stable security definer set search_path=public as $$
declare a text:=split_part(n,'/',1); b text:=split_part(n,'/',2);
begin if a='f' then return is_member(b::bigint); end if; return false; end $$;
create policy s1 on storage.objects for select to authenticated using (bucket_id='fotos' and photo_ok(name,false));
create policy s2 on storage.objects for insert to authenticated with check (bucket_id='fotos' and photo_ok(name,true));
-- A photo that no recipe or comment uses any more can be cleaned up by a member of that family.
create or replace function photo_unused(n text) returns boolean language sql stable security definer set search_path=public as $$
select photo_ok(n,true) and not exists(select 1 from recipes where photo=n or n=any(string_to_array(paper,E'\n'))) and not exists(select 1 from comments where photo=n) $$;
create policy s3 on storage.objects for delete to authenticated using (bucket_id='fotos' and (is_admin() or owner_id=auth.uid()::text or photo_unused(name)));

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
grant execute on function needs_setup(), invite_family(text) to anon;

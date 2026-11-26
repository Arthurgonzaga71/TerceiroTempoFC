-- Fotos de partidas e do time da semana, separadas dos resultados esportivos.
create table if not exists public.hall_photos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  kind text not null check (kind in ('MATCH', 'TEAM_OF_WEEK')),
  title text not null,
  image_path text not null,
  created_at timestamptz not null default now()
);
create index if not exists hall_photos_org_match_idx on public.hall_photos(organization_id, match_id);
alter table public.hall_photos enable row level security;
drop policy if exists hall_photos_read on public.hall_photos;
create policy hall_photos_read on public.hall_photos for select to authenticated using (organization_id = public.current_org());
drop policy if exists hall_photos_admin_insert on public.hall_photos;
create policy hall_photos_admin_insert on public.hall_photos for insert to authenticated
  with check (public.is_admin() and organization_id = public.current_org()
    and exists (select 1 from public.matches m where m.id = match_id and m.organization_id = public.current_org()));
grant select, insert on public.hall_photos to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('hall-photos','hall-photos',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists hall_photo_admin_upload on storage.objects;
create policy hall_photo_admin_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'hall-photos' and public.is_admin() and (storage.foldername(name))[1] = public.current_org()::text);
drop policy if exists hall_photo_admin_delete on storage.objects;
create policy hall_photo_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'hall-photos' and public.is_admin() and (storage.foldername(name))[1] = public.current_org()::text);

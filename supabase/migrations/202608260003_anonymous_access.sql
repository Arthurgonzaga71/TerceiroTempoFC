-- Permite que cada usuário autenticado envie somente a própria foto.
drop policy if exists "user_upload_own_avatar" on storage.objects;
create policy "user_upload_own_avatar" on storage.objects
for insert to authenticated
with check (
  bucket_id='players'
  and (storage.foldername(name))[1]=auth.uid()::text
);

drop policy if exists "user_update_own_avatar" on storage.objects;
create policy "user_update_own_avatar" on storage.objects
for update to authenticated
using (
  bucket_id='players'
  and (storage.foldername(name))[1]=auth.uid()::text
)
with check (
  bucket_id='players'
  and (storage.foldername(name))[1]=auth.uid()::text
);

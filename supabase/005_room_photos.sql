-- Run after 003_admin_rooms.sql. Rerunnable. Only hotel admins can write photos.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-photos', 'room-photos', true, 5242880, array['image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/webp'];

drop policy if exists room_photos_admin_read on storage.objects;
create policy room_photos_admin_read on storage.objects for select to authenticated
using (bucket_id = 'room-photos' and (select public.is_hotel_admin()));

drop policy if exists room_photos_admin_insert on storage.objects;
create policy room_photos_admin_insert on storage.objects for insert to authenticated
with check (bucket_id = 'room-photos' and (select public.is_hotel_admin())
  and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$');

drop policy if exists room_photos_admin_update on storage.objects;
create policy room_photos_admin_update on storage.objects for update to authenticated
using (bucket_id = 'room-photos' and (select public.is_hotel_admin()))
with check (bucket_id = 'room-photos' and (select public.is_hotel_admin())
  and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$');
-- Public bucket downloads work without listing rights. No public write policy.
-- Photos are retained when a room is deleted, so shared references stay valid.
commit;

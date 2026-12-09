-- ─────────────────────────────────────────────────────────────────────────────
-- 0012 · Supabase Storage buckets and object policies
--   media        hydrated WebP/AVIF imagery (public read, service role writes)
--   avatars      volunteer portraits  (public read, owner writes <uid>/...)
--   photo-cards  generated PNG cards  (public read, owner writes <uid>/...)
--   lost-found   lost & found photos  (private; served with signed URLs)
-- Size limits keep uploads sane; the studio exports ~1–3 MB PNGs.
-- ─────────────────────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media',       'media',       true,  20971520, array['image/webp', 'image/avif', 'image/jpeg']),
  ('avatars',     'avatars',     true,   5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('photo-cards', 'photo-cards', true,  10485760, array['image/png', 'image/webp']),
  ('lost-found',  'lost-found',  false,  8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "storage: public read media, avatars, cards" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('media', 'avatars', 'photo-cards'));

create policy "storage: owners upload to their folder" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('avatars', 'photo-cards', 'lost-found')
              and (storage.foldername(name))[1] = auth.uid()::text);

create policy "storage: owners replace their files" on storage.objects
  for update to authenticated
  using (bucket_id in ('avatars', 'photo-cards', 'lost-found') and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id in ('avatars', 'photo-cards', 'lost-found') and (storage.foldername(name))[1] = auth.uid()::text);

create policy "storage: owners delete their files" on storage.objects
  for delete to authenticated
  using (bucket_id in ('avatars', 'photo-cards', 'lost-found') and (storage.foldername(name))[1] = auth.uid()::text);

create policy "storage: lost-found readable by owner and staff" on storage.objects
  for select to authenticated
  using (bucket_id = 'lost-found' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));

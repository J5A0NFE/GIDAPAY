-- Storage bucket for listing photos (run in SQL Editor)
insert into storage.buckets (id, name, public)
values ('listing-photos', 'listing-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public read listing photos" on storage.objects;
create policy "Public read listing photos"
  on storage.objects for select
  using (bucket_id = 'listing-photos');

drop policy if exists "Authenticated upload listing photos" on storage.objects;
create policy "Authenticated upload listing photos"
  on storage.objects for insert
  with check (
    bucket_id = 'listing-photos'
    and auth.role() = 'authenticated'
  );

drop policy if exists "Authenticated update listing photos" on storage.objects;
create policy "Authenticated update listing photos"
  on storage.objects for update
  using (bucket_id = 'listing-photos' and auth.role() = 'authenticated');

drop policy if exists "Authenticated delete listing photos" on storage.objects;
create policy "Authenticated delete listing photos"
  on storage.objects for delete
  using (bucket_id = 'listing-photos' and auth.role() = 'authenticated');

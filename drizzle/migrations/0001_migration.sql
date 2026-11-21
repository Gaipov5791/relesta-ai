create policy "team read object files" on storage.objects for select to authenticated using (bucket_id = 'object-files');
create policy "team upload object files" on storage.objects for insert to authenticated with check (bucket_id = 'object-files');
create policy "team delete object files" on storage.objects for delete to authenticated using (bucket_id = 'object-files');
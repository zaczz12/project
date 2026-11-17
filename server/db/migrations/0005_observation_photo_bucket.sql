-- Provision the private bucket through the shared database migration workflow.
-- Supabase manages storage.buckets; it is intentionally outside the Drizzle public schema.
-- Keep file_size_limit in sync with shared/photos.ts after W18DAPPLE-29.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('observation-photos', 'observation-photos', false, 2000000, array['image/jpeg'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
-- Do not add anonymous or authenticated policies: only the server service key
-- accesses objects, after the application checks observation permissions.

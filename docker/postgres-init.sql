-- Supabase has a storage schema that plain Postgres does not. The photo bucket migration
-- writes a row to storage.buckets, so it needs the table to exist.
create schema if not exists storage;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

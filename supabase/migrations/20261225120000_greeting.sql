-- A one-time welcome note per account. The text itself lives only in the database.
alter table public.allowed_users add column if not exists greeting text;

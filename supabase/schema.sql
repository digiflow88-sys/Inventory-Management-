-- DigiFlow Inventory Management System - Supabase PostgreSQL Schema
-- Optional cloud persistence table with Row Level Security (RLS) enabled.
-- Never expose a Supabase service_role key in frontend code.

create table if not exists public.inventory_snapshots (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.inventory_snapshots enable row level security;

-- Authenticated user policy (recommended for production multi-tenant or staff deployments)
create policy "Authenticated users can read workspace snapshot"
  on public.inventory_snapshots
  for select
  to authenticated
  using (true);

create policy "Authenticated users can upsert workspace snapshot"
  on public.inventory_snapshots
  for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update workspace snapshot"
  on public.inventory_snapshots
  for update
  to authenticated
  using (true)
  with check (true);

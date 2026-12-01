create extension if not exists pgcrypto;

create table if not exists public.scenarios (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  model text not null check (model in ('6x1', '5x2', '4x3', '12x36')),
  configuration jsonb not null default '{}'::jsonb,
  results jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists scenarios_owner_updated_idx on public.scenarios (owner_id, updated_at desc);
alter table public.scenarios enable row level security;

drop policy if exists "Users can view their own scenarios" on public.scenarios;
create policy "Users can view their own scenarios" on public.scenarios
for select to authenticated using (auth.uid() = owner_id);

drop policy if exists "Users can create their own scenarios" on public.scenarios;
create policy "Users can create their own scenarios" on public.scenarios
for insert to authenticated with check (auth.uid() = owner_id);

drop policy if exists "Users can update their own scenarios" on public.scenarios;
create policy "Users can update their own scenarios" on public.scenarios
for update to authenticated using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

drop policy if exists "Users can delete their own scenarios" on public.scenarios;
create policy "Users can delete their own scenarios" on public.scenarios
for delete to authenticated using (auth.uid() = owner_id);

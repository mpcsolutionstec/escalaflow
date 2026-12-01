-- EscalaFlow multi-tenant WFM schema.
-- Membership bootstrap is performed by create_organization_with_owner().

create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 160),
  slug text unique,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'manager' check (role in ('owner', 'admin', 'manager', 'viewer')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table if not exists public.sectors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text,
  default_shifts_json jsonb not null default '[
    {"id":"morning","name":"Manhã","startTime":"06:00","endTime":"14:00","durationHours":8},
    {"id":"afternoon","name":"Tarde","startTime":"14:00","endTime":"22:00","durationHours":8}
  ]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sector_id uuid references public.sectors(id) on delete set null,
  full_name text not null check (char_length(trim(full_name)) between 1 and 160),
  role_title text,
  weekly_hours_contract numeric(5,2) not null default 40.00 check (weekly_hours_contract > 0 and weekly_hours_contract <= 168),
  work_days_per_week smallint not null default 5 check (work_days_per_week between 1 and 7),
  monthly_salary numeric(10,2) check (monthly_salary is null or monthly_salary >= 0),
  preferred_shift_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.simulation_scenarios (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sector_id uuid not null references public.sectors(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  name text not null check (char_length(trim(name)) between 1 and 160),
  scale_model text not null check (scale_model in ('6x1', '5x2', '4x3', '12x36')),
  is_baseline boolean not null default false,
  rules_json jsonb not null default '{}'::jsonb,
  demand_matrix_json jsonb not null default '[]'::jsonb,
  result_summary_json jsonb not null default '{}'::jsonb,
  schedule_grid_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_org_members_user on public.organization_members(user_id);
create index if not exists idx_org_members_org_role on public.organization_members(organization_id, role);
create index if not exists idx_sectors_org on public.sectors(organization_id);
create index if not exists idx_employees_org_sector on public.employees(organization_id, sector_id);
create index if not exists idx_scenarios_org_sector on public.simulation_scenarios(organization_id, sector_id);
create index if not exists idx_scenarios_scale_model on public.simulation_scenarios(scale_model);
create index if not exists idx_scenarios_org_updated on public.simulation_scenarios(organization_id, updated_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.protect_organization_creator()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.created_by is distinct from old.created_by then
    raise exception 'organization creator cannot be changed' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_organizations_updated_at on public.organizations;
create trigger trg_organizations_updated_at before update on public.organizations
for each row execute function public.set_updated_at();
drop trigger if exists trg_organizations_creator_immutable on public.organizations;
create trigger trg_organizations_creator_immutable before update on public.organizations
for each row execute function public.protect_organization_creator();
drop trigger if exists trg_sectors_updated_at on public.sectors;
create trigger trg_sectors_updated_at before update on public.sectors
for each row execute function public.set_updated_at();
drop trigger if exists trg_employees_updated_at on public.employees;
create trigger trg_employees_updated_at before update on public.employees
for each row execute function public.set_updated_at();
drop trigger if exists trg_scenarios_updated_at on public.simulation_scenarios;
create trigger trg_scenarios_updated_at before update on public.simulation_scenarios
for each row execute function public.set_updated_at();

-- SECURITY DEFINER avoids recursive RLS when a policy checks memberships.
create or replace function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = org_id and om.user_id = auth.uid()
  );
$$;

create or replace function public.has_org_role(org_id uuid, allowed_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = org_id
      and om.user_id = auth.uid()
      and om.role = any (allowed_roles)
  );
$$;

create or replace function public.has_other_org_owner(org_id uuid, excluded_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = org_id
      and om.role = 'owner'
      and om.user_id <> excluded_user_id
  );
$$;

-- Atomic onboarding: a user creates one organization, becomes its owner,
-- and receives a default sector in the same transaction.
create or replace function public.create_organization_with_owner(
  org_name text,
  org_slug text default null,
  default_sector_name text default 'Operação'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_org_id uuid;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(org_name, ''))) not between 1 and 160 then
    raise exception 'organization name is required' using errcode = '22023';
  end if;
  insert into public.organizations (name, slug, created_by)
  values (trim(org_name), nullif(trim(org_slug), ''), auth.uid())
  returning id into new_org_id;
  insert into public.organization_members (organization_id, user_id, role)
  values (new_org_id, auth.uid(), 'owner');
  insert into public.sectors (organization_id, name)
  values (new_org_id, coalesce(nullif(trim(default_sector_name), ''), 'Operação'));
  return new_org_id;
end;
$$;

create or replace function public.assert_sector_organization()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sector_id is not null and not exists (
    select 1 from public.sectors s
    where s.id = new.sector_id and s.organization_id = new.organization_id
  ) then
    raise exception 'sector must belong to the same organization' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_employees_sector_org on public.employees;
create trigger trg_employees_sector_org before insert or update
on public.employees for each row execute function public.assert_sector_organization();
drop trigger if exists trg_scenarios_sector_org on public.simulation_scenarios;
create trigger trg_scenarios_sector_org before insert or update
on public.simulation_scenarios for each row execute function public.assert_sector_organization();

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.sectors enable row level security;
alter table public.employees enable row level security;
alter table public.simulation_scenarios enable row level security;

drop policy if exists "Users can view their organizations" on public.organizations;
create policy "Users can view their organizations" on public.organizations
for select to authenticated using (public.is_org_member(id));
drop policy if exists "Authenticated users can create an organization" on public.organizations;
create policy "Authenticated users can create an organization" on public.organizations
for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "Org admins can update organization" on public.organizations;
create policy "Org admins can update organization" on public.organizations
for update to authenticated
using (public.has_org_role(id, array['owner', 'admin']))
with check (public.has_org_role(id, array['owner', 'admin']));
drop policy if exists "Org owners can delete organization" on public.organizations;
create policy "Org owners can delete organization" on public.organizations
for delete to authenticated using (public.has_org_role(id, array['owner']));

drop policy if exists "Members can view org members" on public.organization_members;
create policy "Members can view org members" on public.organization_members
for select to authenticated using (public.is_org_member(organization_id));
drop policy if exists "Authorized users can add org members" on public.organization_members;
create policy "Authorized users can add org members" on public.organization_members
for insert to authenticated with check (
  (user_id = auth.uid() and role = 'owner' and exists (
    select 1 from public.organizations o where o.id = organization_id and o.created_by = auth.uid()
  ))
  or (public.has_org_role(organization_id, array['owner']) and role in ('owner', 'admin', 'manager', 'viewer'))
  or (public.has_org_role(organization_id, array['admin']) and role in ('manager', 'viewer'))
);
drop policy if exists "Authorized users can update org members" on public.organization_members;
create policy "Authorized users can update org members" on public.organization_members
for update to authenticated
using (
  public.has_org_role(organization_id, array['owner'])
  or (public.has_org_role(organization_id, array['admin']) and role in ('manager', 'viewer'))
)
with check (
  (public.has_org_role(organization_id, array['owner'])
    or (public.has_org_role(organization_id, array['admin']) and role in ('manager', 'viewer')))
  and (role = 'owner' or public.has_other_org_owner(organization_id, user_id))
);
drop policy if exists "Authorized users can remove org members" on public.organization_members;
create policy "Authorized users can remove org members" on public.organization_members
for delete to authenticated using (
  (role <> 'owner' or exists (
    select 1 from public.organization_members another_owner
    where another_owner.organization_id = organization_members.organization_id
      and another_owner.role = 'owner' and another_owner.user_id <> auth.uid()
  ))
  and (
    public.has_org_role(organization_id, array['owner'])
    or (public.has_org_role(organization_id, array['admin']) and role in ('manager', 'viewer'))
    or (user_id = auth.uid() and role <> 'owner')
  )
);

drop policy if exists "Members can view sectors" on public.sectors;
create policy "Members can view sectors" on public.sectors
for select to authenticated using (public.is_org_member(organization_id));
drop policy if exists "Managers can create sectors" on public.sectors;
create policy "Managers can create sectors" on public.sectors
for insert to authenticated with check (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));
drop policy if exists "Managers can update sectors" on public.sectors;
create policy "Managers can update sectors" on public.sectors
for update to authenticated
using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']))
with check (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));
drop policy if exists "Managers can delete sectors" on public.sectors;
create policy "Managers can delete sectors" on public.sectors
for delete to authenticated using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));

drop policy if exists "Members can view employees" on public.employees;
create policy "Members can view employees" on public.employees
for select to authenticated using (public.is_org_member(organization_id));
drop policy if exists "Managers can create employees" on public.employees;
create policy "Managers can create employees" on public.employees
for insert to authenticated with check (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));
drop policy if exists "Managers can update employees" on public.employees;
create policy "Managers can update employees" on public.employees
for update to authenticated
using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']))
with check (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));
drop policy if exists "Managers can delete employees" on public.employees;
create policy "Managers can delete employees" on public.employees
for delete to authenticated using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));

drop policy if exists "Members can view simulation scenarios" on public.simulation_scenarios;
create policy "Members can view simulation scenarios" on public.simulation_scenarios
for select to authenticated using (public.is_org_member(organization_id));
drop policy if exists "Managers can create simulation scenarios" on public.simulation_scenarios;
create policy "Managers can create simulation scenarios" on public.simulation_scenarios
for insert to authenticated with check (
  created_by = auth.uid()
  and public.has_org_role(organization_id, array['owner', 'admin', 'manager'])
);
drop policy if exists "Managers can update simulation scenarios" on public.simulation_scenarios;
create policy "Managers can update simulation scenarios" on public.simulation_scenarios
for update to authenticated
using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']))
with check (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));
drop policy if exists "Managers can delete simulation scenarios" on public.simulation_scenarios;
create policy "Managers can delete simulation scenarios" on public.simulation_scenarios
for delete to authenticated using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));

revoke all on public.organizations, public.organization_members, public.sectors,
  public.employees, public.simulation_scenarios from anon;
grant select, insert, update, delete on public.organizations, public.organization_members,
  public.sectors, public.employees, public.simulation_scenarios to authenticated;
revoke all on function public.is_org_member(uuid) from public, anon;
revoke all on function public.has_org_role(uuid, text[]) from public, anon;
revoke all on function public.has_other_org_owner(uuid, uuid) from public, anon;
revoke all on function public.create_organization_with_owner(text, text, text) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.has_org_role(uuid, text[]) to authenticated;
grant execute on function public.has_other_org_owner(uuid, uuid) to authenticated;
grant execute on function public.create_organization_with_owner(text, text, text) to authenticated;

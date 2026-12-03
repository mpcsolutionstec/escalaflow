-- Organization-managed shift catalog used as the employee preferred-shift options.
create table if not exists public.preferred_shifts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  start_time time not null,
  end_time time not null,
  duration_hours numeric(4,2) not null check (duration_hours > 0 and duration_hours <= 24),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create index if not exists idx_preferred_shifts_org_active
  on public.preferred_shifts (organization_id, is_active, name);

alter table public.employees
  add column if not exists preferred_shift_uuid uuid
  references public.preferred_shifts(id) on delete set null;

drop trigger if exists trg_preferred_shifts_updated_at on public.preferred_shifts;
create trigger trg_preferred_shifts_updated_at
before update on public.preferred_shifts
for each row execute function public.set_updated_at();

-- Keep the relational shift reference inside the employee's organization.
create or replace function public.assert_employee_preferred_shift_org()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.preferred_shift_uuid is not null then
    if not exists (
      select 1 from public.preferred_shifts ps
      where ps.id = new.preferred_shift_uuid
        and ps.organization_id = new.organization_id
    ) then
      raise exception 'preferred shift must belong to the same organization'
        using errcode = '23514';
    end if;
    if (tg_op = 'INSERT' or new.preferred_shift_uuid is distinct from old.preferred_shift_uuid)
      and not exists (
        select 1 from public.preferred_shifts ps
        where ps.id = new.preferred_shift_uuid
          and ps.organization_id = new.organization_id
          and ps.is_active
      ) then
      raise exception 'new employee preferences must use an active preferred shift'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_employee_preferred_shift_org on public.employees;
create trigger trg_employee_preferred_shift_org
before insert or update of organization_id, preferred_shift_uuid on public.employees
for each row execute function public.assert_employee_preferred_shift_org();

alter table public.preferred_shifts enable row level security;
drop policy if exists "Members can view organization preferred shifts" on public.preferred_shifts;
create policy "Members can view organization preferred shifts"
on public.preferred_shifts for select to authenticated
using (public.is_org_member(organization_id));

drop policy if exists "Managers can create organization preferred shifts" on public.preferred_shifts;
create policy "Managers can create organization preferred shifts"
on public.preferred_shifts for insert to authenticated
with check (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));

drop policy if exists "Managers can update organization preferred shifts" on public.preferred_shifts;
create policy "Managers can update organization preferred shifts"
on public.preferred_shifts for update to authenticated
using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']))
with check (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));

drop policy if exists "Managers can delete organization preferred shifts" on public.preferred_shifts;
create policy "Managers can delete organization preferred shifts"
on public.preferred_shifts for delete to authenticated
using (public.has_org_role(organization_id, array['owner', 'admin', 'manager']));

revoke all on public.preferred_shifts from anon;
grant select, insert, update, delete on public.preferred_shifts to authenticated;
revoke all on function public.assert_employee_preferred_shift_org() from public, anon;

create or replace function public.seed_organization_preferred_shifts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.preferred_shifts (organization_id, name, start_time, end_time, duration_hours)
  values
    (new.id, 'Manhã', '06:00', '14:00', 8.00),
    (new.id, 'Tarde', '14:00', '22:00', 8.00),
    (new.id, 'Noite', '22:00', '06:00', 8.00)
  on conflict (organization_id, name) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_seed_organization_preferred_shifts on public.organizations;
create trigger trg_seed_organization_preferred_shifts
after insert on public.organizations
for each row execute function public.seed_organization_preferred_shifts();

revoke all on function public.seed_organization_preferred_shifts() from public, anon;

-- Seed each existing organization with editable common shift options.
insert into public.preferred_shifts (organization_id, name, start_time, end_time, duration_hours)
select organizations.id, defaults.name, defaults.start_time::time, defaults.end_time::time, defaults.duration_hours
from public.organizations
cross join (values
  ('Manhã', '06:00', '14:00', 8.00::numeric),
  ('Tarde', '14:00', '22:00', 8.00::numeric),
  ('Noite', '22:00', '06:00', 8.00::numeric)
) as defaults(name, start_time, end_time, duration_hours)
on conflict (organization_id, name) do nothing;

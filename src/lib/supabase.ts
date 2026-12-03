import { createClient } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'
import type { DemandCell, Rules, SimulationResult, WorkModel } from '../engine/types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const hasSupabaseConfig = Boolean(url && anonKey && !anonKey.includes('your_supabase_anon_key'))
export const supabase = hasSupabaseConfig && url && anonKey ? createClient(url, anonKey) : null

export interface CompanyWorkspace { id: string; name: string; slug: string | null; role: string }
export interface SectorRecord { id: string; organization_id: string; name: string; description: string | null; default_shifts_json: unknown; created_at: string; updated_at: string }
export interface PreferredShiftRecord { id: string; organization_id: string; name: string; start_time: string; end_time: string; duration_hours: number; is_active: boolean; created_at: string; updated_at: string }
export interface EmployeeRecord { id: string; organization_id: string; sector_id: string | null; full_name: string; role_title: string | null; weekly_hours_contract: number; work_days_per_week: number; monthly_salary: number | null; preferred_shift_id: string | null; preferred_shift_uuid?: string | null; is_active: boolean; created_at: string; updated_at: string }
export interface SimulationScenarioRecord { id: string; organization_id: string; sector_id: string; created_by: string | null; name: string; scale_model: WorkModel; is_baseline: boolean; rules_json: Rules; demand_matrix_json: DemandCell[]; result_summary_json: SimulationResult; schedule_grid_json: SimulationResult['assignments']; created_at: string; updated_at: string }

function requireSupabase() {
  if (!supabase) throw new Error('O acesso ao Supabase ainda não foi configurado neste ambiente.')
  return supabase
}

export async function listPreferredShifts(organizationId: string, includeInactive = false) {
  const client = requireSupabase()
  let query = client.from('preferred_shifts').select('*').eq('organization_id', organizationId).order('start_time').order('name')
  if (!includeInactive) query = query.eq('is_active', true)
  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as PreferredShiftRecord[]
}

export async function createPreferredShift(input: { organizationId: string; name: string; startTime: string; endTime: string; durationHours: number }) {
  const client = requireSupabase()
  const { data, error } = await client.from('preferred_shifts').insert({ organization_id: input.organizationId, name: input.name.trim(), start_time: input.startTime, end_time: input.endTime, duration_hours: input.durationHours }).select().single()
  if (error) throw error
  return data as PreferredShiftRecord
}

export async function updatePreferredShift(id: string, input: { name: string; startTime: string; endTime: string; durationHours: number; isActive: boolean }) {
  const client = requireSupabase()
  const { data, error } = await client.from('preferred_shifts').update({ name: input.name.trim(), start_time: input.startTime, end_time: input.endTime, duration_hours: input.durationHours, is_active: input.isActive }).eq('id', id).select().single()
  if (error) throw error
  return data as PreferredShiftRecord
}

export async function deletePreferredShift(id: string) {
  const client = requireSupabase()
  const { error } = await client.from('preferred_shifts').delete().eq('id', id)
  if (error) throw error
}

export async function listSectors(organizationId: string) {
  const client = requireSupabase()
  const { data, error } = await client.from('sectors').select('*').eq('organization_id', organizationId).order('name')
  if (error) throw error
  return (data ?? []) as SectorRecord[]
}

export async function createSector(input: { organizationId: string; name: string; description: string; shifts: unknown }) {
  const client = requireSupabase()
  const { data, error } = await client.from('sectors').insert({ organization_id: input.organizationId, name: input.name.trim(), description: input.description.trim() || null, default_shifts_json: input.shifts }).select().single()
  if (error) throw error
  return data as SectorRecord
}

export async function updateSector(id: string, input: { name: string; description: string; shifts?: unknown }) {
  const client = requireSupabase()
  const values = { name: input.name.trim(), description: input.description.trim() || null, ...(input.shifts ? { default_shifts_json: input.shifts } : {}) }
  const { data, error } = await client.from('sectors').update(values).eq('id', id).select().single()
  if (error) throw error
  return data as SectorRecord
}

export async function deleteSector(id: string) {
  const client = requireSupabase()
  const { error } = await client.from('sectors').delete().eq('id', id)
  if (error) throw error
}

export async function listEmployees(organizationId: string) {
  const client = requireSupabase()
  const { data, error } = await client.from('employees').select('*').eq('organization_id', organizationId).order('full_name')
  if (error) throw error
  return (data ?? []) as EmployeeRecord[]
}

export async function saveEmployee(input: Omit<EmployeeRecord, 'id' | 'created_at' | 'updated_at'> & { id?: string }) {
  const client = requireSupabase()
  const { id, ...values } = input
  const request = id ? client.from('employees').update(values).eq('id', id) : client.from('employees').insert(values)
  const { data, error } = await request.select().single()
  if (error) throw error
  return data as EmployeeRecord
}

export async function deleteEmployee(id: string) {
  const client = requireSupabase()
  const { error } = await client.from('employees').delete().eq('id', id)
  if (error) throw error
}

export async function listOrganizationScenarios(organizationId: string) {
  const client = requireSupabase()
  const { data, error } = await client.from('simulation_scenarios').select('*').eq('organization_id', organizationId).order('updated_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as SimulationScenarioRecord[]
}

export async function saveOrganizationScenario(input: Omit<SimulationScenarioRecord, 'id' | 'created_at' | 'updated_at' | 'created_by'> & { id?: string; created_by: string }) {
  const client = requireSupabase()
  const { id, ...values } = input
  const request = id ? client.from('simulation_scenarios').update(values).eq('id', id) : client.from('simulation_scenarios').insert(values)
  const { data, error } = await request.select().single()
  if (error) throw error
  return data as SimulationScenarioRecord
}

export async function deleteOrganizationScenario(id: string) {
  const client = requireSupabase()
  const { error } = await client.from('simulation_scenarios').delete().eq('id', id)
  if (error) throw error
}

export async function signInWithPassword(email: string, password: string) {
  if (!supabase) throw new Error('O acesso ao Supabase ainda não foi configurado neste ambiente.')
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw error
  return data
}
export async function signUpCompanyAccount(input: { email: string; password: string; fullName: string; companyName: string; companySlug: string }) {
  if (!supabase) throw new Error('O acesso ao Supabase ainda não foi configurado neste ambiente.')
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      emailRedirectTo: window.location.origin,
      data: { full_name: input.fullName.trim(), organization_name: input.companyName.trim(), organization_slug: input.companySlug.trim() || null },
    },
  })
  if (error) throw error
  return data
}

export async function createOrganizationForCurrentUser(input: { companyName: string; companySlug: string; userId: string }) {
  if (!supabase) throw new Error('O acesso ao Supabase ainda não foi configurado neste ambiente.')
  const { data: membership, error: membershipError } = await supabase
    .from('organization_members').select('organization_id, role').eq('user_id', input.userId).limit(1).maybeSingle()
  if (membershipError) throw membershipError
  if (membership) return loadOrganization(membership.organization_id, membership.role)

  const { data: organizationId, error } = await supabase.rpc('create_organization_with_owner', {
    org_name: input.companyName.trim(), org_slug: input.companySlug.trim() || null, default_sector_name: 'Operação',
  })
  if (error) throw error
  return loadOrganization(organizationId, 'owner')
}

async function loadOrganization(id: string, role: string): Promise<CompanyWorkspace> {
  if (!supabase) throw new Error('O acesso ao Supabase ainda não foi configurado neste ambiente.')
  const { data, error } = await supabase.from('organizations').select('id, name, slug').eq('id', id).single()
  if (error) throw error
  return { ...data, role }
}

export async function getOrCreateCompanyForUser(user: User): Promise<CompanyWorkspace | null> {
  if (!supabase) throw new Error('O acesso ao Supabase ainda não foi configurado neste ambiente.')
  const { data: membership, error } = await supabase
    .from('organization_members').select('organization_id, role').eq('user_id', user.id).order('created_at').limit(1).maybeSingle()
  if (error) throw error
  if (membership) return loadOrganization(membership.organization_id, membership.role)

  const metadata = user.user_metadata as Record<string, unknown>
  const companyName = typeof metadata.organization_name === 'string' ? metadata.organization_name.trim() : ''
  const companySlug = typeof metadata.organization_slug === 'string' ? metadata.organization_slug.trim() : ''
  if (!companyName) return null
  return createOrganizationForCurrentUser({ companyName, companySlug, userId: user.id })
}

export async function loadScenarios() {
  if (!supabase) return []
  const { data, error } = await supabase.from('scenarios').select('*').order('updated_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function saveScenarioRecord(id: string, name: string, model: string, configuration: unknown, results: unknown) {
  if (!supabase) throw new Error('Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para salvar cenários na nuvem.')
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Entre na sua conta para salvar cenários.')
  const { data, error } = await supabase.from('scenarios').insert({ id, owner_id: auth.user.id, name, model, configuration, results }).select().single()
  if (error) throw error
  return data
}

export async function updateScenarioRecord(id: string, name: string, model: string, configuration: unknown, results: unknown) {
  if (!supabase) throw new Error('Supabase não configurado.')
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Entre na sua conta para editar cenários sincronizados.')
  const { error } = await supabase.from('scenarios').update({ name, model, configuration, results, updated_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}

export async function deleteScenarioRecord(id: string) {
  if (!supabase) return
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return
  const { error } = await supabase.from('scenarios').delete().eq('id', id)
  if (error) throw error
}

import { createClient } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const hasSupabaseConfig = Boolean(url && anonKey && !anonKey.includes('your_supabase_anon_key'))
export const supabase = hasSupabaseConfig && url && anonKey ? createClient(url, anonKey) : null

export interface CompanyWorkspace { id: string; name: string; slug: string | null; role: string }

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

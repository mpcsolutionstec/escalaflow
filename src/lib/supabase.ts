import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const supabase = url && anonKey ? createClient(url, anonKey) : null

export async function loadScenarios() {
  if (!supabase) return []
  const { data, error } = await supabase.from('scenarios').select('*').order('updated_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function saveScenarioRecord(name: string, model: string, configuration: unknown, results: unknown) {
  if (!supabase) throw new Error('Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para salvar cenários na nuvem.')
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) throw new Error('Entre na sua conta para salvar cenários.')
  const { data, error } = await supabase.from('scenarios').insert({ owner_id: auth.user.id, name, model, configuration, results }).select().single()
  if (error) throw error
  return data
}

export async function requestMagicLink(email: string) {
  if (!supabase) throw new Error('Configure o acesso Supabase no arquivo .env.local primeiro.')
  const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } })
  if (error) throw error
}

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { Cloud, LogOut, Mail, X } from 'lucide-react'
import { loadScenarios, requestMagicLink, supabase } from '../lib/supabase'
import { useSimulationStore } from '../store/useSimulationStore'
import type { SavedScenario } from '../store/useSimulationStore'
import type { Rules, SimulationResult } from '../engine/types'

export function CloudAccount() {
  const [user, setUser] = useState<User | null>(null)
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const notice = useSimulationStore(state => state.cloudNotice)
  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getUser().then(({ data }) => setUser(data.user))
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!user || !supabase) return
    void loadScenarios().then(rows => {
      const scenarios: SavedScenario[] = rows.map(row => ({ id: row.id, name: row.name, model: row.model, rules: row.configuration as Rules, result: row.results as SimulationResult }))
      useSimulationStore.getState().mergeSaved(scenarios)
    }).catch(() => undefined)
  }, [user])
  const sendLink = async (event: FormEvent) => {
    event.preventDefault(); setMessage('Enviando link de acesso…')
    try { await requestMagicLink(email); setMessage('Link enviado. Confira sua caixa de entrada para entrar.'); setEmail('') }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Não foi possível solicitar o acesso.') }
  }
  const signOut = async () => { if (supabase) await supabase.auth.signOut(); setUser(null); setMessage('Sessão encerrada.') }
  return <>
    <button className="cloud-account" onClick={() => setOpen(true)} title={user ? user.email ?? 'Conta conectada' : 'Conectar ao Supabase'}><Cloud size={15} /><span>{user ? 'Conta conectada' : 'Conectar nuvem'}</span><i className={user ? 'cloud-on' : ''} /></button>
    {open && <div className="modal-scrim" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false) }}><section className="cloud-modal" role="dialog" aria-modal="true" aria-labelledby="cloud-title"><button className="modal-close" onClick={() => setOpen(false)} aria-label="Fechar"><X size={17} /></button><div className="modal-cloud-icon"><Cloud size={19} /></div><h2 id="cloud-title">Sincronização na nuvem</h2><p>Conecte sua conta para guardar cenários com segurança no Supabase.</p>{user ? <div className="connected-box"><span>Conectado como</span><strong>{user.email}</strong><button className="button button-outline" onClick={signOut}><LogOut size={14} /> Sair da conta</button></div> : <form onSubmit={sendLink}><label htmlFor="account-email">E-mail corporativo</label><div className="modal-input"><Mail size={15} /><input id="account-email" required type="email" autoComplete="email" placeholder="voce@empresa.com.br" value={email} onChange={event => setEmail(event.target.value)} /></div><button className="button button-primary modal-submit" disabled={!supabase}>{supabase ? 'Enviar link de acesso' : 'Configure o Supabase'}</button></form>}{message && <div className="modal-message">{message}</div>}{notice && <div className="modal-message">{notice}</div>}{!supabase && <div className="setup-note">Adicione a URL do projeto e a chave anon em <code>.env.local</code>. A chave anon é própria para uso no navegador; nunca coloque a service role no frontend.</div>}</section></div>}
  </>
}

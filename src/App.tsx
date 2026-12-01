import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Activity, Bell, CalendarRange, ChevronDown, CircleHelp, LayoutDashboard, LogOut, Menu, Search, Settings2, UsersRound } from 'lucide-react'
import { Dashboard } from './pages/Dashboard'
import { Scenarios } from './pages/Scenarios'
import { AuthPage } from './pages/AuthPage'
import { getOrCreateCompanyForUser, loadScenarios, supabase } from './lib/supabase'
import type { CompanyWorkspace } from './lib/supabase'
import type { SavedScenario } from './store/useSimulationStore'
import type { Rules, SimulationResult } from './engine/types'
import { useSimulationStore } from './store/useSimulationStore'

type GateState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'workspace-loading'; user: User }
  | { status: 'company-setup'; user: User }
  | { status: 'workspace-error'; user: User; message: string }
  | { status: 'ready'; user: User; company: CompanyWorkspace }

const workspaceRequests = new Map<string, Promise<CompanyWorkspace | null>>()

function initials(value: string) {
  return value.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'EF'
}

export default function App() {
  const [gate, setGate] = useState<GateState>({ status: 'loading' })
  const [mobileNav, setMobileNav] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const page = useSimulationStore(state => state.activePage)
  const setPage = useSimulationStore(state => state.setPage)
  const currentUserId = useRef<string | null>(null)

  useEffect(() => {
    if (!supabase) { setGate({ status: 'signed-out' }); return }
    let active = true

    const openWorkspace = async (user: User) => {
      currentUserId.current = user.id
      const store = useSimulationStore.getState()
      if (store.ownerUserId !== user.id) {
        store.resetWorkspace()
        useSimulationStore.getState().setOwnerUserId(user.id)
      }
      setGate({ status: 'workspace-loading', user })
      let request = workspaceRequests.get(user.id)
      if (!request) {
        request = (async () => {
          const company = await getOrCreateCompanyForUser(user)
          if (!company || currentUserId.current !== user.id) return company
          try {
            const rows = await loadScenarios()
            if (currentUserId.current === user.id) {
              const scenarios: SavedScenario[] = rows.map(row => ({ id: row.id, name: row.name, model: row.model, rules: row.configuration as Rules, result: row.results as SimulationResult }))
              useSimulationStore.getState().mergeSaved(scenarios)
            }
          } catch {
            useSimulationStore.getState().setCloudNotice('Não foi possível carregar os cenários sincronizados.')
          }
          return company
        })()
        workspaceRequests.set(user.id, request)
      }
      try {
        const company = await request
        if (!active || currentUserId.current !== user.id) return
        setGate(company ? { status: 'ready', user, company } : { status: 'company-setup', user })
      } catch (error) {
        if (!active || currentUserId.current !== user.id) return
        setGate({ status: 'workspace-error', user, message: error instanceof Error ? error.message : 'Não foi possível preparar a empresa.' })
      } finally {
        if (workspaceRequests.get(user.id) === request) workspaceRequests.delete(user.id)
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      currentUserId.current = session?.user.id ?? null
      if (!session) {
        useSimulationStore.getState().resetWorkspace()
        setGate({ status: 'signed-out' })
        return
      }
      window.setTimeout(() => { if (active) void openWorkspace(session.user) }, 0)
    })

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) { setGate({ status: 'signed-out' }); return }
      currentUserId.current = data.session?.user.id ?? null
      if (data.session) void openWorkspace(data.session.user)
      else { useSimulationStore.getState().resetWorkspace(); setGate({ status: 'signed-out' }) }
    })

    return () => { active = false; subscription.unsubscribe() }
  }, [])

  const finishCompanySetup = (company: CompanyWorkspace) => {
    if (gate.status === 'company-setup') setGate({ status: 'ready', user: gate.user, company })
  }

  const retryWorkspace = async () => {
    if (gate.status !== 'workspace-error') return
    const user = gate.user
    setGate({ status: 'workspace-loading', user })
    try {
      const company = await getOrCreateCompanyForUser(user)
      if (company) setGate({ status: 'ready', user, company })
      else setGate({ status: 'company-setup', user })
    } catch (error) {
      setGate({ status: 'workspace-error', user, message: error instanceof Error ? error.message : 'Não foi possível preparar a empresa.' })
    }
  }

  const signOut = async () => {
    if (!supabase) return
    setSignOutError('')
    const { error } = await supabase.auth.signOut()
    if (error) setSignOutError(error.message)
    else { useSimulationStore.getState().resetWorkspace(); setPage('dashboard') }
  }

  if (gate.status === 'loading' || gate.status === 'workspace-loading') return <div className="auth-loading"><span className="brand-mark"><Activity size={18} /></span><span>Preparando seu espaço de trabalho…</span></div>
  if (gate.status === 'signed-out') return <AuthPage configured={Boolean(supabase)} />
  if (gate.status === 'company-setup') return <AuthPage configured user={gate.user} onCompanyCreated={finishCompanySetup} />
  if (gate.status === 'workspace-error') return <main className="auth-error-page"><div className="auth-error-card"><span className="auth-error-icon">!</span><p className="eyebrow">NÃO FOI POSSÍVEL ABRIR O WORKSPACE</p><h1>Não conseguimos carregar sua empresa</h1><p>{gate.message}</p><button className="button button-primary" onClick={() => void retryWorkspace()}>Tentar novamente</button>{signOutError && <p className="auth-error-message">{signOutError}</p>}<button className="auth-back-link" onClick={() => void signOut()}><LogOut size={14} /> Sair</button></div></main>

  const { user, company } = gate
  const displayName = typeof user.user_metadata.full_name === 'string' && user.user_metadata.full_name.trim() ? user.user_metadata.full_name : user.email?.split('@')[0] ?? 'Conta EscalaFlow'
  const badge = initials(displayName)
  const companyInitial = initials(company.name).slice(0, 1)
  return <div className="app-shell"><aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
    <div className="brand"><div className="brand-mark"><Activity size={18} strokeWidth={2.5} /></div><div className="brand-name">escala<span>flow</span><small>WORKFORCE PLANNING</small></div><button className="sidebar-collapse" aria-label="Menu"><Menu size={17} /></button></div>
    <div className="workspace-switch"><div className="workspace-logo">{companyInitial}</div><div><strong>{company.name}</strong><small>{company.role === 'owner' ? 'Conta proprietária' : 'Workspace da empresa'}</small></div><ChevronDown size={15} /></div>
    <div className="nav-caption">WORKSPACE</div><nav>
      <button className={`nav-link ${page === 'dashboard' ? 'active' : ''}`} onClick={() => { setPage('dashboard'); setMobileNav(false) }}><LayoutDashboard size={17} /> Visão geral</button>
      <button className={`nav-link ${page === 'scenarios' ? 'active' : ''}`} onClick={() => { setPage('scenarios'); setMobileNav(false) }}><CalendarRange size={17} /> Cenários <span className="nav-pill">4</span></button>
      <button className="nav-link" onClick={() => { setPage('dashboard'); document.getElementById('schedule')?.scrollIntoView({ behavior: 'smooth' }) }}><UsersRound size={17} /> Equipe</button>
    </nav>
    <div className="nav-caption tools-caption">FERRAMENTAS</div><nav><button className="nav-link" onClick={() => setPage('dashboard')}><Settings2 size={17} /> Configurações</button><button className="nav-link" onClick={() => setPage('scenarios')}><CircleHelp size={17} /> Central de ajuda</button></nav>
    <div className="sidebar-spacer" /><div className="sidebar-tip"><div className="tip-spark"><Activity size={15} /></div><strong>Uma nova jornada começa com planejamento.</strong><span>Simule, compare e encontre o equilíbrio ideal para a sua equipe.</span><button onClick={() => setPage('scenarios')}>Ver cenários <span>→</span></button></div>
    <div className="user-profile"><div className="user-avatar">{badge}</div><div><strong>{displayName}</strong><small>{user.email}</small></div><button className="signout-icon" onClick={() => void signOut()} aria-label="Sair da conta" title="Sair"><LogOut size={15} /></button></div>
  </aside>
  {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Fechar menu" />}
  <main className="main-area"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Abrir menu"><Menu size={19} /></button><div className="breadcrumbs"><span>{company.name}</span><span className="crumb-slash">/</span><strong>{page === 'dashboard' ? 'Visão geral' : 'Cenários'}</strong></div><div className="topbar-right"><div className="search-box"><Search size={15} /><span>Buscar no EscalaFlow</span><kbd>Ctrl K</kbd></div><button className="topbar-icon" aria-label="Notificações"><Bell size={17} /><i /></button><span className="topbar-divider" /><button className="account-menu" onClick={() => void signOut()} title="Sair da conta"><span className="user-avatar small">{badge}</span><LogOut size={14} /></button></div></header>
    {signOutError && <div className="topbar-error">{signOutError}</div>}<div className="content-area">{page === 'dashboard' ? <Dashboard /> : <Scenarios />}<footer className="app-footer"><span>© 2026 EscalaFlow · Planejamento inteligente de equipes</span><span>Feito para equipes que movem o Brasil <span className="footer-heart">♥</span></span></footer></div>
  </main></div>
}

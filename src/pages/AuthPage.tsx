import { useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { Activity, ArrowLeft, ArrowRight, Building2, Check, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { createOrganizationForCurrentUser, signInWithPassword, signUpCompanyAccount } from '../lib/supabase'
import type { CompanyWorkspace } from '../lib/supabase'

type AuthMode = 'login' | 'signup' | 'company' | 'confirmation'
interface Props { configured: boolean; user?: User | null; onCompanyCreated?: (company: CompanyWorkspace) => void }

function slugify(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function messageFor(error: unknown) {
  const message = error instanceof Error ? error.message : 'Não foi possível concluir. Tente novamente.'
  if (/invalid login credentials/i.test(message)) return 'E-mail ou senha incorretos.'
  if (/already registered|user already exists/i.test(message)) return 'Este e-mail já possui uma conta. Entre com sua senha.'
  if (/email not confirmed/i.test(message)) return 'Confirme seu e-mail pelo link enviado antes de entrar.'
  if (/password should be at least/i.test(message)) return 'A senha não atende ao tamanho mínimo configurado para o projeto.'
  if (/duplicate key|unique constraint/i.test(message)) return 'Esse endereço da empresa já está em uso. Escolha outro identificador.'
  return message
}

export function AuthPage({ configured, user = null, onCompanyCreated }: Props) {
  const [mode, setMode] = useState<AuthMode>(user ? 'company' : 'login')
  const [fullName, setFullName] = useState('')
  const [companyName, setCompanyName] = useState(typeof user?.user_metadata.organization_name === 'string' ? user.user_metadata.organization_name : '')
  const [companySlug, setCompanySlug] = useState(typeof user?.user_metadata.organization_slug === 'string' ? user.user_metadata.organization_slug : '')
  const [slugEdited, setSlugEdited] = useState(false)
  const [email, setEmail] = useState(user?.email ?? '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const switchMode = (next: AuthMode) => { setMode(next); setNotice(''); setError('') }
  const updateCompany = (value: string) => {
    setCompanyName(value)
    if (!slugEdited) setCompanySlug(slugify(value))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setNotice(''); setError('')
    try {
      if (mode === 'login') {
        await signInWithPassword(email, password)
        setNotice('Acesso confirmado. Preparando seu espaço de trabalho…')
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('Use uma senha com pelo menos 8 caracteres.')
        if (password !== confirmPassword) throw new Error('As senhas não coincidem.')
        const { session } = await signUpCompanyAccount({ email, password, fullName, companyName, companySlug })
        if (session) setNotice('Conta criada. Preparando a empresa…')
        else switchMode('confirmation')
      } else if (mode === 'company' && user) {
        const company = await createOrganizationForCurrentUser({ companyName, companySlug, userId: user.id })
        onCompanyCreated?.(company)
      }
    } catch (caught) {
      setError(messageFor(caught))
    } finally {
      setBusy(false)
    }
  }

  const isSignup = mode === 'signup'
  const isCompanySetup = mode === 'company'
  const title = mode === 'signup' ? 'Crie o espaço da sua empresa' : isCompanySetup ? 'Configure sua empresa' : 'Acesse sua conta'
  const subtitle = mode === 'signup' ? 'Comece a planejar jornadas com sua equipe.' : isCompanySetup ? `Sua conta ${user?.email ?? ''} está ativa. Informe os dados da empresa para continuar.` : 'Entre para continuar seu planejamento de equipes.'

  return <main className="auth-page">
    <section className="auth-brand-panel">
      <div className="auth-brand"><span className="auth-brand-mark"><Activity size={20} strokeWidth={2.5} /></span><span>escala<strong>flow</strong><small>WORKFORCE PLANNING</small></span></div>
      <div className="auth-brand-copy"><span className="auth-kicker"><Sparkles size={14} /> PLANEJAMENTO DE PESSOAS, COM CLAREZA</span><h1>Escalas melhores.<br /><span>Equipes mais fortes.</span></h1><p>Encontre o equilíbrio entre a operação que sua empresa precisa e a jornada que sua equipe merece.</p>
        <div className="auth-feature-list"><div><span><Check size={14} /></span>Compare modelos de jornada em segundos</div><div><span><Check size={14} /></span>Antecipe cobertura, gargalos e custos</div><div><span><Check size={14} /></span>Decida com dados da sua operação</div></div>
      </div>
      <div className="auth-brand-bottom"><ShieldCheck size={15} /> Seus dados protegidos por acesso seguro e separado por empresa</div>
      <div className="auth-orbit orbit-one" /><div className="auth-orbit orbit-two" /><div className="auth-brand-grid" />
    </section>
    <section className="auth-form-panel"><div className="auth-mobile-brand"><span className="auth-brand-mark"><Activity size={18} /></span><span>escala<strong>flow</strong></span></div>
      <div className="auth-card-wrap"><div className="auth-card">
        {mode === 'confirmation' ? <div className="confirmation-view"><div className="confirmation-icon"><Mail size={24} /></div><span className="auth-kicker">SÓ MAIS UM PASSO</span><h2>Confirme seu e-mail</h2><p>Enviamos um link para <strong>{email}</strong>. Abra a mensagem para confirmar a conta e criar o espaço da sua empresa.</p><button className="auth-submit" type="button" onClick={() => switchMode('login')}>Voltar para entrar <ArrowRight size={16} /></button><button className="auth-back-link" type="button" onClick={() => switchMode('signup')}><ArrowLeft size={14} /> Usar outro e-mail</button></div> : <>
          {isCompanySetup && <span className="auth-step"><span>1</span> CONTA AUTENTICADA <Check size={12} /></span>}
          <span className="auth-kicker">{isSignup ? 'COMECE GRATUITAMENTE' : isCompanySetup ? 'CONFIGURAÇÃO INICIAL' : 'BEM-VINDO DE VOLTA'}</span>
          <h2>{title}</h2><p className="auth-subtitle">{subtitle}</p>
          {!isCompanySetup && <div className="auth-tabs"><button type="button" className={mode === 'login' ? 'selected' : ''} onClick={() => switchMode('login')}>Entrar</button><button type="button" className={isSignup ? 'selected' : ''} onClick={() => switchMode('signup')}>Criar conta</button></div>}
          {!configured && <div className="auth-config-alert"><ShieldCheck size={16} /><span>Configure <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> no arquivo <code>.env.local</code> para ativar o acesso.</span></div>}
          <form className="auth-form" onSubmit={submit}>
            {isSignup && <label className="auth-field"><span>Seu nome</span><div className="auth-input-wrap"><UserRound size={16} /><input required autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Ex.: Marina Costa" /></div></label>}
            {(isSignup || isCompanySetup) && <>
              <label className="auth-field"><span>Nome da empresa</span><div className="auth-input-wrap"><Building2 size={16} /><input required autoComplete="organization" value={companyName} onChange={e => updateCompany(e.target.value)} placeholder="Ex.: Mercado Nova Era" /></div></label>
              <label className="auth-field"><span>Identificador da empresa <small>opcional</small></span><div className="auth-input-wrap slug-input"><span className="slug-prefix">escalaflow.com/</span><input value={companySlug} onChange={e => { setSlugEdited(true); setCompanySlug(slugify(e.target.value)) }} placeholder="minha-empresa" /></div></label>
            </>}
            {!isCompanySetup && <label className="auth-field"><span>E-mail corporativo</span><div className="auth-input-wrap"><Mail size={16} /><input required type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@empresa.com.br" /></div></label>}
            {!isCompanySetup && <label className="auth-field"><span>Senha{isSignup && <small> · mínimo de 8 caracteres</small>}</span><div className="auth-input-wrap"><LockKeyhole size={16} /><input required minLength={isSignup ? 8 : 1} type={showPassword ? 'text' : 'password'} autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={isSignup ? 'Crie uma senha segura' : 'Digite sua senha'} /><button className="password-toggle" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>}
            {isSignup && <label className="auth-field"><span>Confirme a senha</span><div className="auth-input-wrap"><LockKeyhole size={16} /><input required minLength={8} type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Digite a senha novamente" /></div></label>}
            {error && <div className="auth-alert error" role="alert">{error}</div>}
            {notice && <div className="auth-alert success" role="status">{notice}</div>}
            <button className="auth-submit" type="submit" disabled={busy || !configured}>
              {busy ? <><span className="auth-spinner" /> Aguarde…</> : mode === 'signup' ? <>Criar conta da empresa <ArrowRight size={16} /></> : isCompanySetup ? <>Criar espaço da empresa <ArrowRight size={16} /></> : <>Entrar na plataforma <ArrowRight size={16} /> </>}
            </button>
          </form>
          {!isSignup && !isCompanySetup && <p className="auth-switch">Ainda não tem uma conta? <button type="button" onClick={() => switchMode('signup')}>Crie o espaço da empresa</button></p>}
        </>}
      </div><p className="auth-legal">Ao continuar, você concorda com os termos de uso e a política de privacidade do EscalaFlow.</p></div>
      <div className="auth-footer"><span>© 2026 EscalaFlow</span><span>Planejamento inteligente de equipes</span></div>
    </section>
  </main>
}

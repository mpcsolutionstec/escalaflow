import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertTriangle, CircleCheck, Info, ShieldAlert, X } from 'lucide-react'

export type NoticeTone = 'success' | 'error' | 'warning' | 'info' | 'danger'
export interface NoticeOptions {
  title: string
  message: string
  tone?: NoticeTone
  confirmLabel?: string
  cancelLabel?: string
}
interface NoticeContextValue {
  notify: (options: NoticeOptions) => void
  confirm: (options: NoticeOptions) => Promise<boolean>
}
type DialogState = NoticeOptions & { kind: 'notice' | 'confirm' }

const NoticeContext = createContext<NoticeContextValue | null>(null)

const iconForTone = {
  success: CircleCheck,
  error: ShieldAlert,
  warning: AlertTriangle,
  info: Info,
  danger: AlertTriangle,
}

export function ModalNoticeProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const resolver = useRef<((confirmed: boolean) => void) | null>(null)
  const confirmButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const modalElement = useRef<HTMLElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  const close = useCallback((confirmed = false) => {
    setDialog(null)
    resolver.current?.(confirmed)
    resolver.current = null
  }, [])

  const notify = useCallback((options: NoticeOptions) => {
    resolver.current?.(false)
    resolver.current = null
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setDialog({ ...options, kind: 'notice' })
  }, [])

  const confirm = useCallback((options: NoticeOptions) => new Promise<boolean>(resolve => {
    resolver.current?.(false)
    resolver.current = resolve
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setDialog({ ...options, tone: options.tone ?? 'danger', kind: 'confirm' })
  }), [])

  useEffect(() => {
    if (!dialog) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusTimer = window.setTimeout(() => (dialog.kind === 'confirm' ? cancelButton.current : confirmButton.current)?.focus(), 0)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false)
      if (event.key === 'Tab') {
        const focusable = modalElement.current?.querySelectorAll<HTMLElement>('button:not([disabled])')
        if (!focusable?.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', onKeyDown)
      previousFocus.current?.focus()
    }
  }, [dialog, close])

  const Icon = dialog ? iconForTone[dialog.tone ?? 'info'] : Info

  return <NoticeContext.Provider value={{ notify, confirm }}>
    {children}
    {dialog && <div className="notice-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) close(false) }}>
      <section ref={modalElement} className={`notice-modal notice-${dialog.tone ?? 'info'}`} role={dialog.kind === 'confirm' ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="notice-modal-title" aria-describedby="notice-modal-message">
        <div className="notice-modal-header">
          <span className="notice-modal-icon"><Icon size={22} strokeWidth={2} /></span>
          <button type="button" className="notice-modal-close" aria-label="Fechar aviso" onClick={() => close(false)}><X size={18} /></button>
        </div>
        <h2 id="notice-modal-title">{dialog.title}</h2>
        <p id="notice-modal-message">{dialog.message}</p>
        <div className="notice-modal-actions">
          {dialog.kind === 'confirm' && <button ref={cancelButton} type="button" className="notice-button notice-button-secondary" onClick={() => close(false)}>{dialog.cancelLabel ?? 'Cancelar'}</button>}
          <button ref={confirmButton} type="button" className={`notice-button ${dialog.tone === 'danger' ? 'notice-button-danger' : 'notice-button-primary'}`} onClick={() => close(dialog.kind === 'confirm')}>
            {dialog.kind === 'confirm' ? dialog.confirmLabel ?? 'Confirmar' : dialog.confirmLabel ?? 'Entendi'}
          </button>
        </div>
      </section>
    </div>}
  </NoticeContext.Provider>
}

export function useModalNotice() {
  const context = useContext(NoticeContext)
  if (!context) throw new Error('useModalNotice deve ser usado dentro de ModalNoticeProvider.')
  return context
}

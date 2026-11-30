import type { ButtonHTMLAttributes, PropsWithChildren } from 'react'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
type Props = PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'ghost' }>
export function Button({ children, variant = 'primary', className, ...props }: Props) {
  const variants = { primary: 'bg-blue-600 text-white hover:bg-blue-700', outline: 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50', ghost: 'text-slate-600 hover:bg-slate-100' }
  return <button className={twMerge(clsx('inline-flex items-center justify-center gap-2 rounded-md text-[10px] font-semibold transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50', variants[variant], 'button', `button-${variant}`, className))} {...props}>{children}</button>
}

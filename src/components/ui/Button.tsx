import type { ButtonHTMLAttributes, PropsWithChildren } from 'react'
import { clsx } from 'clsx'
type Props = PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'ghost' }>
export function Button({ children, variant = 'primary', className, ...props }: Props) {
  return <button className={clsx('button', `button-${variant}`, className)} {...props}>{children}</button>
}

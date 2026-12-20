import type { ButtonHTMLAttributes } from 'react'

/**
 * Klassen für pillenförmige Auswahl-Chips. Der Rand liegt innen (`ring-inset`),
 * damit er in horizontal scrollenden Reihen (`overflow-x-auto`) nicht abgeschnitten wird.
 */
export function chipClass(active: boolean, size: 'md' | 'sm' = 'md'): string {
  const base = size === 'md' ? 'min-h-11 px-4 text-sm' : 'min-h-8 px-3 text-xs'
  return `${base} inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium transition-colors ${
    active ? 'bg-olive text-chalk' : 'bg-white text-olive ring-1 ring-inset ring-chalk-300 hover:bg-chalk-200'
  }`
}

export function Chip({ active, className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) {
  return <button type={type} aria-pressed={active} className={`${chipClass(active)} ${className}`} {...props} />
}

import type { ReactNode } from 'react'

/** Kurzinfo und Aktionen oben auf einer Seite. Der Bereichsname steht in der Kopfzeile der App. */
export function PageHeader({ subtitle, actions }: { subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      {subtitle && <p className="text-sm text-olive-500">{subtitle}</p>}
      {actions && <div className="ml-auto flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

import type { ReactNode } from 'react'

/** Weiße Karte mit Icon und Titel auf den Unterseiten der Optionen. */
export function SettingsCard({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
      <h3 className="flex items-center gap-2 font-semibold">
        {icon} {title}
      </h3>
      {children}
    </section>
  )
}

export type Notice = { kind: 'ok' | 'error'; text: string } | null

export function SettingsNotice({ notice }: { notice: Notice }) {
  if (!notice) return null
  return (
    <p role="status" className={`rounded-xl p-3 text-sm ${notice.kind === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
      {notice.text}
    </p>
  )
}

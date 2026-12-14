import type { ReactNode } from 'react'

export function Placeholder({ title, phase, children }: { title: string; phase: number; children?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-stone-500">Kommt in Phase {phase}.</p>
      {children}
    </section>
  )
}

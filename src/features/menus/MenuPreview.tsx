import { useMemo } from 'react'
import { AlertTriangle, Clock, Info } from 'lucide-react'
import type { Menu, Recipe } from '../../types'
import { buildMenuTimeline, checkMenuDiet, detectMenuConflicts, type MenuWarning } from '../../lib/menu'
import { computeSchedule } from '../../lib/schedule'
import { StepTimelinePreview } from '../recipes/StepTimelinePreview'

interface Props {
  menu: Menu
  starter: Recipe
  main: Recipe
  /** Übernimmt einen vorgeschlagenen Versatz der Vorspeise. */
  onApplyOffset?: (minutes: number) => void
}

/** Vorschau: Gesamtzeit, gemeinsame Swimlanes und Hinweise (Diät, Ofen, Herd). */
export function MenuPreview({ menu, starter, main, onApplyOffset }: Props) {
  const { timeline, total, warnings } = useMemo(() => {
    const timeline = buildMenuTimeline(menu, starter, main)
    const total = computeSchedule(timeline.recipe, { activePrepBaseIds: new Set(), showAddons: true }).totalMinutes
    const warnings = [
      ...checkMenuDiet(menu, starter, main),
      ...(menu.starterPrepAhead ? [] : detectMenuConflicts(timeline, menu.starterOffsetMinutes ?? 0)),
      ...timeline.errors.map((message): MenuWarning => ({ kind: 'timing', severity: 'warning', message })),
    ]
    return { timeline, total, warnings }
  }, [menu, starter, main])

  return (
    <section className="space-y-3" aria-label="Vorschau">
      <p className="flex items-center gap-1.5 text-sm text-stone-700">
        <Clock className="size-4" aria-hidden /> <span className="font-semibold">{total} Min.</span> gemeinsamer Ablauf
        {timeline.prepAhead && <span className="text-stone-500">· Vorspeise vorab</span>}
      </p>
      <MenuWarnings warnings={warnings} onApplyOffset={onApplyOffset} />
      {timeline.recipe.steps.length > 0 && <StepTimelinePreview steps={timeline.recipe.steps} />}
    </section>
  )
}

export function MenuWarnings({ warnings, onApplyOffset }: { warnings: MenuWarning[]; onApplyOffset?: (minutes: number) => void }) {
  if (warnings.length === 0) return <p className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-900">Keine Überschneidungen – passt zusammen.</p>
  return (
    <ul className="space-y-1.5" aria-label="Hinweise zum Menü">
      {warnings.map((w, i) => (
        <li key={i} className={`flex gap-2 rounded-xl px-3 py-2 text-sm ${w.severity === 'warning' ? 'bg-amber-50 text-amber-950' : 'bg-sky-50 text-sky-950'}`}>
          {w.severity === 'warning' ? <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <Info className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <span>
            {w.message}
            {w.suggestedStarterOffset !== undefined && onApplyOffset && (
              <>
                {' '}
                <button type="button" className="min-h-11 font-semibold underline underline-offset-2" onClick={() => onApplyOffset(w.suggestedStarterOffset!)}>
                  Versatz übernehmen
                </button>
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}

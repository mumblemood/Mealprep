import { LANE_LABELS, LANES, type RecipeStep } from '../../types'

const LANE_COLORS: Record<string, string> = {
  prep: 'bg-sky-200 text-sky-950',
  stove: 'bg-orange-200 text-orange-950',
  oven: 'bg-rose-200 text-rose-950',
  finish: 'bg-emerald-200 text-emerald-950',
}

/** Verteilt überlappende Schritte einer Spur auf mehrere Zeilen (greedy). */
export function stackRows(steps: RecipeStep[]): RecipeStep[][] {
  const rows: RecipeStep[][] = []
  for (const s of [...steps].sort((a, b) => a.startMinute - b.startMinute)) {
    const row = rows.find((r) => r.every((o) => o.startMinute + o.durationMinutes <= s.startMinute || s.startMinute + s.durationMinutes <= o.startMinute))
    if (row) row.push(s)
    else rows.push([s])
  }
  return rows
}

/** Statische Vorschau der Swimlanes (der interaktive Kochmodus folgt in Phase 3). */
export function StepTimelinePreview({ steps }: { steps: RecipeStep[] }) {
  const total = Math.max(1, ...steps.map((s) => s.startMinute + s.durationMinutes))
  const lanes = LANES.filter((l) => steps.some((s) => s.lane === l))
  return (
    <div className="space-y-2" aria-label="Zeitlicher Ablauf">
      {lanes.map((lane) => (
        <div key={lane}>
          <p className="mb-1 text-xs font-medium text-stone-500">{LANE_LABELS[lane]}</p>
          {stackRows(steps.filter((s) => s.lane === lane)).map((row, r) => (
          <div key={r} className="relative mb-1 h-8 rounded-lg bg-stone-100">
            {row.map((s) => (
                <div
                  key={s.id}
                  title={`${s.title} (${s.startMinute}–${s.startMinute + s.durationMinutes} Min.)`}
                  className={`absolute inset-y-1 truncate rounded-md px-1.5 text-[11px] leading-6 ring-1 ring-white ${LANE_COLORS[lane]} ${
                    s.isAddonStep ? 'opacity-60 [background-image:repeating-linear-gradient(45deg,transparent,transparent_4px,rgba(255,255,255,.5)_4px,rgba(255,255,255,.5)_8px)]' : ''
                  } ${s.skippableWithPrepBaseId ? 'border-2 border-dashed border-sky-600' : ''}`}
                  style={{ left: `${(s.startMinute / total) * 100}%`, width: `${(s.durationMinutes / total) * 100}%` }}
                >
                  {s.title}
                </div>
              ))}
          </div>
          ))}
        </div>
      ))}
      <div className="flex justify-between text-[11px] text-stone-400">
        <span>0 Min.</span>
        <span>{total} Min.</span>
      </div>
    </div>
  )
}

import { Scale } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { resetCourseShares, setCourseShare } from '../../db/preferences'
import { DEFAULT_COURSE_SHARES } from '../../lib/starters'
import type { CourseShares } from '../../types'
import { useCourseShares } from './useCourseShares'

const ROWS: { key: keyof CourseShares; label: string }[] = [
  { key: 'main', label: 'Hauptspeise' },
  { key: 'starter', label: 'Vorspeise' },
  { key: 'dishAsStarter', label: 'Normales Gericht als Vorspeise' },
]
const OPTIONS = [
  { share: 0.25, label: '¼' },
  { share: 0.5, label: '½' },
  { share: 0.75, label: '¾' },
  { share: 1, label: 'Voll' },
]
/** Beispielmenge, damit der Anteil greifbar wird. */
const EXAMPLE_GRAMS = 200

/** Wie viel von der üblichen Menge gekocht wird, wenn es Vor- und Hauptspeise gibt – für den ganzen Haushalt. */
export function CourseSharesCard() {
  const shares = useCourseShares()
  const isDefault = ROWS.every(({ key }) => shares[key] === DEFAULT_COURSE_SHARES[key])
  return (
    <section aria-labelledby="course-shares" className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4">
      <div className="space-y-2">
        <h3 id="course-shares" className="flex items-center gap-2 font-semibold">
          <Scale className="size-5" aria-hidden /> Mengen mit Vorspeise
        </h3>
        <p className="text-sm text-stone-500">
          Planst du eine Vorspeise zur Hauptspeise, kocht ihr von beidem weniger. Wie viel von der üblichen Menge soll es sein? Gilt für alle im Haushalt, auch für schon Geplantes.
        </p>
      </div>
      {ROWS.map(({ key, label }) => (
        <div key={key} role="radiogroup" aria-labelledby={`share-${key}`} className="space-y-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span id={`share-${key}`} className="text-sm font-medium">{label}</span>
            <span className="text-xs tabular-nums text-stone-500">
              {shares[key] === 1 ? 'volle Menge' : `z. B. ${Math.round(EXAMPLE_GRAMS * shares[key])} g statt ${EXAMPLE_GRAMS} g`}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-full bg-chalk-200 p-1">
            {OPTIONS.map((o) => (
              <label
                key={o.share}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-full text-base font-medium text-olive-700 transition-colors has-checked:bg-olive has-checked:text-chalk has-focus-visible:ring-2 has-focus-visible:ring-terra"
              >
                <input
                  type="radio"
                  name={`share-${key}`}
                  className="sr-only"
                  checked={shares[key] === o.share}
                  onChange={() => void setCourseShare(key, o.share)}
                />
                {o.label}
              </label>
            ))}
          </div>
        </div>
      ))}
      {!isDefault && (
        <Button variant="ghost" className="w-full" onClick={() => void resetCourseShares()}>
          Auf Standard zurücksetzen
        </Button>
      )}
    </section>
  )
}

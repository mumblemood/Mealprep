import { Check } from 'lucide-react'
import { LANE_LABELS } from '../../types'
import type { ScheduledStep } from '../../lib/schedule'
import { LANE_STYLE } from './laneStyles'
import { StepTimerControl } from './StepTimerControl'
import { LinkifiedText } from '../../components/ui/LinkifiedText'
import type { CookSession } from './useCookSession'

interface Props {
  item: ScheduledStep
  session: CookSession
  addonName?: string
  focus?: boolean
  /** Einfacher Koch-Modus: Schrittnummer statt Spur und Zeitfenster. */
  number?: number
}

export function StepCard({ item, session, addonName, focus = false, number }: Props) {
  const { step } = item
  const done = session.done.has(step.id)
  return (
    <article
      id={`step-${step.id}`}
      className={`scroll-mt-24 rounded-2xl border bg-white p-3 transition ${
        focus ? 'border-green-700 shadow-md ring-2 ring-green-700/20' : 'border-stone-200'
      } ${done ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${step.title} erledigt`}
          onClick={() => session.toggleDone(step.id)}
          className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border-2 ${
            done ? 'border-green-700 bg-green-700 text-white' : 'border-stone-300 bg-white'
          }`}
        >
          {done && <Check className="size-5" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
            {number !== undefined ? (
              <span className="font-semibold">Schritt {number} · {step.durationMinutes} Min.</span>
            ) : (
              <>
                <span className={`size-2 rounded-full ${LANE_STYLE[step.lane].dot}`} aria-hidden />
                <span>{LANE_LABELS[step.lane]}</span>
                <span>· Min. {item.start}–{item.end}</span>
              </>
            )}
            {addonName && <span className="rounded bg-amber-100 px-1.5 text-amber-800">Add-on: {addonName}</span>}
          </div>
          <h4 className={`mt-0.5 font-semibold leading-snug ${focus ? 'text-lg' : ''} ${done ? 'line-through' : ''}`}>{step.title}</h4>
          {step.description && <p className={`mt-1 whitespace-pre-line text-stone-600 ${focus ? 'text-base' : 'text-sm'}`}><LinkifiedText text={step.description} /></p>}
        </div>
      </div>
      {!done && (
        <div className="mt-2 flex justify-end">
          <StepTimerControl stepId={step.id} minutes={step.durationMinutes} session={session} />
        </div>
      )}
    </article>
  )
}

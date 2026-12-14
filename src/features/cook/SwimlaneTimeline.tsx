import { useEffect, useRef } from 'react'
import { Check, Timer } from 'lucide-react'
import { LANE_LABELS, LANES } from '../../types'
import type { ScheduledStep } from '../../lib/schedule'
import * as T from '../../lib/timers'
import { stackRows } from '../recipes/StepTimelinePreview'
import { LANE_STYLE } from './laneStyles'
import type { CookSession } from './useCookSession'

const PX_PER_MIN = 18
const ROW_H = 52
const LABEL_W = 84

interface Props {
  steps: ScheduledStep[]
  totalMinutes: number
  session: CookSession
  onSelect: (stepId: string) => void
}

/** Zeitliche Spur-Ansicht: Zeilen = Spuren, X-Achse = Minuten. */
export function SwimlaneTimeline({ steps, totalMinutes, session, onSelect }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const active = steps.filter((s) => s.state === 'active')
  const lanes = LANES.filter((l) => active.some((s) => s.step.lane === l))
  const width = Math.max(totalMinutes, 1) * PX_PER_MIN + 24
  const nowX = Math.min(session.elapsedMinutes, totalMinutes) * PX_PER_MIN

  // Zeitlinie im sichtbaren Bereich halten
  useEffect(() => {
    const el = scroller.current
    if (!el || !session.clockRunning) return
    const target = nowX - el.clientWidth / 3
    if (Math.abs(el.scrollLeft - target) > el.clientWidth / 3) el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' })
  }, [nowX, session.clockRunning])

  const ticks: number[] = []
  for (let m = 0; m <= totalMinutes; m += 5) ticks.push(m)

  return (
    <div className="flex overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className="shrink-0 border-r border-stone-200 bg-stone-50" style={{ width: LABEL_W }}>
        <div className="h-6" />
        {lanes.map((lane) => {
          const rows = stackRows(active.filter((s) => s.step.lane === lane).map((s) => s.step)).length
          return (
            <div key={lane} className="flex items-center border-t border-stone-200 px-2 text-xs font-medium leading-tight text-stone-600" style={{ height: rows * ROW_H }}>
              {LANE_LABELS[lane]}
            </div>
          )
        })}
      </div>

      <div ref={scroller} className="relative overflow-x-auto" aria-label="Zeitstrahl">
        <div className="relative" style={{ width }}>
          <div className="relative h-6 text-[10px] text-stone-400">
            {ticks.map((m) => (
              <span key={m} className="absolute top-1 -translate-x-1/2" style={{ left: m * PX_PER_MIN + 12 }}>
                {m}′
              </span>
            ))}
          </div>

          {lanes.map((lane) => {
            const laneSteps = active.filter((s) => s.step.lane === lane)
            const byId = new Map(laneSteps.map((s) => [s.step.id, s]))
            const rows = stackRows(laneSteps.map((s) => ({ ...s.step, startMinute: s.start })))
            return (
              <div key={lane} className="relative border-t border-stone-200" style={{ height: rows.length * ROW_H }}>
                {rows.map((row, r) =>
                  row.map((st) => {
                    const item = byId.get(st.id)!
                    const done = session.done.has(st.id)
                    const timer = session.timers[st.id]
                    const ringing = timer ? T.isRinging(timer, session.now) : false
                    const current = !done && session.started && item.start <= session.elapsedMinutes && session.elapsedMinutes < item.end
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onSelect(st.id)}
                        title={`${st.title} · Min. ${item.start}–${item.end}`}
                        className={`absolute flex items-center gap-1 overflow-hidden rounded-lg border px-1.5 text-left text-xs font-medium ${LANE_STYLE[lane].block} ${
                          st.isAddonStep ? 'border-dashed' : ''
                        } ${done ? 'opacity-40' : ''} ${current ? 'ring-2 ring-green-700' : ''} ${ringing ? 'animate-pulse !bg-red-600 !text-white' : ''}`}
                        style={{
                          left: item.start * PX_PER_MIN + 12,
                          width: Math.max(st.durationMinutes * PX_PER_MIN - 2, 24),
                          top: r * ROW_H + 6,
                          height: ROW_H - 12,
                        }}
                      >
                        {done ? <Check className="size-3.5 shrink-0" /> : timer && <Timer className="size-3.5 shrink-0" />}
                        <span className="truncate">{st.title}</span>
                      </button>
                    )
                  }),
                )}
              </div>
            )
          })}

          {session.started && (
            <div className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-red-600" style={{ left: nowX + 12 }} aria-hidden>
              <span className="absolute -left-1 top-5 size-2.5 rounded-full bg-red-600" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

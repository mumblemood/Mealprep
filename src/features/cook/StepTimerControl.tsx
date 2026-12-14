import { BellOff, Pause, Play, RotateCcw, Timer } from 'lucide-react'
import * as T from '../../lib/timers'
import type { CookSession } from './useCookSession'

export function StepTimerControl({ stepId, minutes, session }: { stepId: string; minutes: number; session: CookSession }) {
  const timer = session.timers[stepId]
  if (!timer) {
    return (
      <button
        type="button"
        onClick={() => session.startTimer(stepId, minutes)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-stone-900 px-3 text-sm font-medium text-white"
      >
        <Timer className="size-4" aria-hidden /> {minutes} Min.
      </button>
    )
  }

  const remaining = T.remainingMs(timer, session.now)
  const ringing = T.isRinging(timer, session.now)
  const running = T.isRunning(timer)
  const progress = Math.min(1, Math.max(0, 1 - remaining / timer.durationMs))

  return (
    <div
      className={`flex items-center gap-1 rounded-xl p-1 ${ringing ? 'animate-pulse bg-red-600 text-white' : remaining <= 0 ? 'bg-stone-200' : 'bg-stone-900 text-white'}`}
      role="timer"
      aria-live={ringing ? 'assertive' : 'off'}
    >
      <span className="relative min-w-16 px-2 text-center font-mono text-lg font-semibold tabular-nums">
        {T.formatClock(remaining)}
        <span className="absolute inset-x-2 -bottom-0.5 h-0.5 rounded bg-current opacity-30">
          <span className="block h-full rounded bg-current" style={{ width: `${progress * 100}%` }} />
        </span>
      </span>
      {ringing ? (
        <button type="button" onClick={() => session.acknowledgeTimer(stepId)} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-white px-2 text-sm font-semibold text-red-700">
          <BellOff className="size-4" aria-hidden /> Stopp
        </button>
      ) : (
        <>
          {remaining > 0 &&
            (running ? (
              <button type="button" aria-label="Timer pausieren" onClick={() => session.pauseTimer(stepId)} className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-white/15">
                <Pause className="size-5" />
              </button>
            ) : (
              <button type="button" aria-label="Timer fortsetzen" onClick={() => session.startTimer(stepId, minutes)} className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-white/15">
                <Play className="size-5" />
              </button>
            ))}
          <button type="button" aria-label="1 Minute mehr" onClick={() => session.extendTimer(stepId, 1)} className="inline-flex h-10 items-center justify-center rounded-lg px-2 text-sm font-semibold hover:bg-white/15">
            +1
          </button>
        </>
      )}
      <button type="button" aria-label="Timer zurücksetzen" onClick={() => session.resetTimer(stepId)} className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-white/15">
        <RotateCcw className="size-4" />
      </button>
    </div>
  )
}

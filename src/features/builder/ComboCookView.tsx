import { ArrowLeft, BookOpen, Check, Pause, Play, RotateCcw } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { pickedBlocks } from '../../lib/combo'
import { comboCookPlan, type ComboCookStep } from '../../lib/comboCook'
import { formatShare } from '../../lib/starters'
import { encodeCombo, type ComboState } from '../../lib/comboShare'
import { navigate, navigateBack } from '../../lib/useHashRoute'
import { StepTimerControl } from '../cook/StepTimerControl'
import { useCookSession, type CookSession } from '../cook/useCookSession'
import { useBlockRecipes } from './useBlockRecipes'
import { useBlockCatalog } from './useBlockCatalog'

/** Koch-Modus: Schritte nach Parallelität gruppiert, mit synchronisierten Timern. */
export function ComboCookView({ state, share = 1 }: { state: ComboState; share?: number }) {
  const blocks = pickedBlocks(state.picks, useBlockCatalog())
  const plan = comboCookPlan(blocks, state.servings * share, state.focus)
  const session = useCookSession()
  const running = session.started
  const blockRecipes = useBlockRecipes()
  const withRecipe = blocks.filter((b) => blockRecipes.has(b.id))

  // Phasen: aufeinanderfolgende Schritte mit gleichem „Während …“ zusammenfassen
  const phases: { label: string; steps: ComboCookStep[] }[] = []
  for (const step of plan.steps) {
    const label = step.kind === 'serve' ? 'Zum Schluss' : step.whileText ?? (step.start === 0 ? 'Los geht’s' : `Ab Minute ${step.start}`)
    const last = phases.at(-1)
    if (last && last.label === label) last.steps.push(step)
    else phases.push({ label, steps: [step] })
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <IconButton label="Zurück" onClick={() => navigateBack('build', 'c', encodeCombo(state))} className="-ml-2">
          <ArrowLeft className="size-5" />
        </IconButton>
        <span className="text-sm tabular-nums text-olive-500">
          {state.servings} {state.servings === 1 ? 'Portion' : 'Portionen'}{share !== 1 && ` · ${formatShare(share)} Menge`} · {plan.totalMinutes} Min.
        </span>
      </div>
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-olive-500">Koch-Modus</p>
        <h2 className="font-display text-3xl leading-tight">{blocks.filter((b) => b.slot !== 'finish').map((b) => b.name).join(' · ')}</h2>
        {plan.anchor && (
          <p className="mt-1 text-base text-olive-700">
            Garzeit-Anker: <strong>{plan.anchor.name}</strong> ({plan.anchor.cookMinutes} Min.) – alles andere läuft parallel und ist gleichzeitig fertig.
          </p>
        )}
      </header>

      {!running && withRecipe.length > 0 && (
        <section aria-label="Rezepte der Bausteine" className="rounded-2xl bg-chalk-200/60 p-3">
          <p className="mb-2 text-sm text-olive-700">Lieber von Grund auf? Rezepte zu den Bausteinen:</p>
          <div className="flex flex-wrap gap-2">
            {withRecipe.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => navigate('recipes', blockRecipes.get(b.id)!)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium ring-1 ring-inset ring-chalk-300 hover:bg-chalk"
              >
                <BookOpen className="size-4" aria-hidden /> {b.name}
              </button>
            ))}
          </div>
        </section>
      )}

      <ClockBar session={session} total={plan.totalMinutes} />

      <ol className="space-y-6">
        {phases.map((phase, n) => (
          <li key={`${phase.label}-${n}`}>
            <h3 className="mb-2 font-display text-xl italic text-terra-600">{phase.label}:</h3>
            <ul className="space-y-3">
              {phase.steps.map((step) => (
                <StepCard key={step.id} step={step} session={session} current={isCurrent(step, session.elapsedMinutes, running)} />
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  )
}

const isCurrent = (s: ComboCookStep, minute: number, running: boolean) => running && s.start <= minute && minute < s.start + Math.max(1, s.duration)

function ClockBar({ session, total }: { session: CookSession; total: number }) {
  const ticking = session.clockRunning
  const pct = Math.min(100, (session.elapsedMinutes / Math.max(1, total)) * 100)
  return (
    <div className="sticky top-16 z-[5] rounded-2xl bg-olive p-3 text-chalk shadow-lg">
      <div className="flex items-center gap-3">
        <span className="font-mono text-2xl font-semibold tabular-nums">
          {Math.floor(session.elapsedMinutes)}′<span className="text-base opacity-70"> / {total}′</span>
        </span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-citrus transition-[width]" style={{ width: `${pct}%` }} />
        </div>
        <Button className="min-w-24" onClick={ticking ? session.pauseClock : session.startClock}>
          {ticking ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          {ticking ? 'Pause' : session.started ? 'Weiter' : 'Start'}
        </Button>
        <button type="button" aria-label="Zurücksetzen" onClick={session.resetSession} className="flex size-11 items-center justify-center rounded-xl hover:bg-white/10">
          <RotateCcw className="size-5" />
        </button>
      </div>
    </div>
  )
}

function StepCard({ step, session, current }: { step: ComboCookStep; session: CookSession; current: boolean }) {
  const done = session.done.has(step.id)
  return (
    <li className={`rounded-2xl bg-white p-4 ring-inset transition-shadow ${current ? 'ring-2 ring-terra' : 'ring-1 ring-chalk-300'} ${done ? 'opacity-55' : ''}`}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          aria-pressed={done}
          aria-label={done ? 'Als offen markieren' : 'Erledigt'}
          onClick={() => session.toggleDone(step.id)}
          className={`mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full ring-2 ring-inset ${done ? 'bg-olive text-chalk ring-olive' : 'ring-chalk-300'}`}
        >
          {done && <Check className="size-5" />}
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-olive-500">
            Min. {step.start}
            {step.kind === 'cook' ? ' · gart' : step.kind === 'prep' ? ' · vorbereiten' : ''}
            {step.amount ? ` · ${step.amount}` : ''}
          </p>
          <p className={`font-display text-2xl leading-tight ${done ? 'line-through' : ''}`}>{step.title}</p>
          <p className="mt-1 text-lg leading-snug text-olive-700">{step.text}</p>
          {step.timer && step.duration > 0 && (
            <div className="mt-3">
              <StepTimerControl stepId={step.id} minutes={step.duration} session={session} />
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

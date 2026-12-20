import type { Recipe, RecipeStep } from '../types'

export interface ScheduleOptions {
  /** Baukasten-Basen, die aktiv verwendet werden (deren Schritte entfallen). */
  activePrepBaseIds: ReadonlySet<string>
  /** Add-on-Schritte einblenden. Optional auf bestimmte Add-ons beschränkt. */
  showAddons: boolean
  addonIds?: ReadonlySet<string>
}

export type StepState = 'active' | 'skipped' | 'hidden'

export interface ScheduledStep {
  step: RecipeStep
  state: StepState
  /** Berechneter Start in Minuten (bei entfallenen Schritten der ursprüngliche). */
  start: number
  end: number
}

export interface Schedule {
  steps: ScheduledStep[]
  /** Gesamtdauer mit den gewählten Optionen. */
  totalMinutes: number
  /** Gesamtdauer ohne Baukasten-Abkürzungen (gleiche Add-on-Wahl). */
  nominalMinutes: number
  savedMinutes: number
}

interface Edge {
  from: string
  to: string
  /** Vom Autor gewählter Abstand zwischen Ende `from` und Start `to`. */
  gap: number
}

const endOf = (s: RecipeStep) => s.startMinute + s.durationMinutes

export function stepState(step: RecipeStep, opts: ScheduleOptions): StepState {
  if (step.isAddonStep && (!opts.showAddons || (opts.addonIds && step.addonId && !opts.addonIds.has(step.addonId))))
    return 'hidden'
  if (step.skippableWithPrepBaseId && opts.activePrepBaseIds.has(step.skippableWithPrepBaseId)) return 'skipped'
  return 'active'
}

/**
 * Kanten des Ablaufs: explizite `dependsOn` plus die Reihenfolge in der Spur
 * „Vorbereitung“ (dort hat man nur zwei Hände). Herd, Ofen und Finish dürfen
 * parallel laufen (mehrere Platten, Ruhezeiten).
 */
function buildEdges(steps: RecipeStep[]): Edge[] {
  const byId = new Map(steps.map((s) => [s.id, s]))
  const edges = new Map<string, Edge>()
  const add = (from: RecipeStep, to: RecipeStep) => {
    const key = `${from.id}>${to.id}`
    if (!edges.has(key)) edges.set(key, { from: from.id, to: to.id, gap: Math.max(0, to.startMinute - endOf(from)) })
  }
  for (const s of steps) for (const d of s.dependsOn) {
    const dep = byId.get(d)
    if (dep) add(dep, s)
  }
  const prep = steps.filter((s) => s.lane === 'prep')
  for (const s of prep) {
    const before = prep.filter((o) => o !== s && endOf(o) <= s.startMinute)
    const last = before.sort((a, b) => endOf(b) - endOf(a))[0]
    if (last) add(last, s)
  }
  return [...edges.values()]
}

/** Topologische Reihenfolge (Zyklen werden durch die Validierung verhindert). */
function topoOrder(ids: string[], edges: Edge[]): string[] {
  const indeg = new Map(ids.map((id) => [id, 0]))
  for (const e of edges) indeg.set(e.to, (indeg.get(e.to) ?? 0) + 1)
  const queue = ids.filter((id) => indeg.get(id) === 0)
  const order: string[] = []
  while (queue.length) {
    const id = queue.shift()!
    order.push(id)
    for (const e of edges) if (e.from === id) {
      const n = (indeg.get(e.to) ?? 0) - 1
      indeg.set(e.to, n)
      if (n === 0) queue.push(e.to)
    }
  }
  // Fallback bei (eigentlich ungültigen) Zyklen: Rest in Originalreihenfolge
  for (const id of ids) if (!order.includes(id)) order.push(id)
  return order
}

/**
 * Entfernt inaktive Schritte und verbindet deren Vorgänger mit deren Nachfolgern,
 * damit Abhängigkeiten transitiv erhalten bleiben.
 */
function contract(edges: Edge[], removed: ReadonlySet<string>): Edge[] {
  let current = edges
  for (const r of removed) {
    const incoming = current.filter((e) => e.to === r)
    const outgoing = current.filter((e) => e.from === r)
    const rest = current.filter((e) => e.to !== r && e.from !== r)
    for (const i of incoming) for (const o of outgoing) rest.push({ from: i.from, to: o.to, gap: i.gap + o.gap })
    current = rest
  }
  const merged = new Map<string, Edge>()
  for (const e of current) {
    const key = `${e.from}>${e.to}`
    const prev = merged.get(key)
    if (!prev || prev.gap < e.gap) merged.set(key, e)
  }
  return [...merged.values()]
}

function computeTimes(recipe: Recipe, opts: ScheduleOptions): { times: Map<string, number>; total: number; states: Map<string, StepState> } {
  const steps = recipe.steps
  const states = new Map(steps.map((s) => [s.id, stepState(s, opts)]))
  const removed = new Set(steps.filter((s) => states.get(s.id) !== 'active').map((s) => s.id))
  const active = steps.filter((s) => !removed.has(s.id))
  const byId = new Map(steps.map((s) => [s.id, s]))
  const edges = contract(buildEdges(steps), removed)
  const order = topoOrder(active.map((s) => s.id), edges)
  const nominalEnd = Math.max(0, ...steps.map(endOf))

  // 1) frühester Start ohne Puffer → kritischer Pfad = Gesamtdauer
  const earliest = new Map<string, number>()
  for (const id of order) {
    let start = 0
    for (const e of edges) if (e.to === id) {
      const from = byId.get(e.from)!
      start = Math.max(start, (earliest.get(e.from) ?? 0) + from.durationMinutes)
    }
    earliest.set(id, start)
  }
  const total = Math.max(0, ...active.map((s) => (earliest.get(s.id) ?? 0) + s.durationMinutes))

  // 2) „Rest bis Ende“ mit den vom Autor gewählten Abständen → Layout bleibt erhalten
  const tail = new Map<string, number>()
  for (const id of [...order].reverse()) {
    const s = byId.get(id)!
    const outs = edges.filter((e) => e.from === id)
    const after = outs.length
      ? Math.max(...outs.map((e) => e.gap + (tail.get(e.to) ?? 0)))
      : Math.max(0, nominalEnd - endOf(s))
    tail.set(id, s.durationMinutes + after)
  }

  // 3) so spät wie vom Layout gewünscht, aber nie vor den Vorgängern
  const times = new Map<string, number>()
  for (const id of order) times.set(id, Math.max(earliest.get(id) ?? 0, total - (tail.get(id) ?? 0)))
  return { times, total, states }
}

/**
 * Berechnet den Ablauf für die gewählten Optionen. Ohne Abkürzungen entspricht
 * er exakt den `startMinute`-Werten des Rezepts; entfallen Schritte, rückt alles
 * Abhängige nach vorn und die Gesamtzeit schrumpft entsprechend.
 */
export function computeSchedule(recipe: Recipe, opts: ScheduleOptions): Schedule {
  const { times, total, states } = computeTimes(recipe, opts)
  const nominal = opts.activePrepBaseIds.size
    ? computeTimes(recipe, { ...opts, activePrepBaseIds: new Set() }).total
    : total
  const steps = recipe.steps
    .map((step): ScheduledStep => {
      const state = states.get(step.id) ?? 'active'
      const start = state === 'active' ? (times.get(step.id) ?? step.startMinute) : step.startMinute
      return { step, state, start, end: start + step.durationMinutes }
    })
    .sort((a, b) => a.start - b.start || a.end - b.end)
  return { steps, totalMinutes: total, nominalMinutes: nominal, savedMinutes: Math.max(0, nominal - total) }
}

/** Minuten, die eine bestimmte Basis bei diesem Rezept spart (für den Wochenplaner). */
export function minutesSavedWithPrepBases(recipe: Recipe, prepBaseIds: Iterable<string>, showAddons = false): number {
  return computeSchedule(recipe, { activePrepBaseIds: new Set(prepBaseIds), showAddons }).savedMinutes
}

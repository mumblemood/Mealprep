import { FORMAT_LABELS, type BuildingBlock, type DishFormat, type Focus } from '../types'
import { scaledPortion } from './combo'

/**
 * Koch-Modus der Bauküche: Schritte nach Parallelität orchestriert.
 * Hände-Arbeit (Schneiden, Anrühren) läuft nacheinander, Garzeiten laufen parallel.
 * Alle Bausteine werden so gelegt, dass sie gleichzeitig fertig sind.
 */
export interface ComboCookStep {
  id: string
  blockId?: string
  kind: 'prep' | 'cook' | 'serve'
  /** Minute ab Kochbeginn. */
  start: number
  duration: number
  title: string
  text: string
  /** Menge für alle Portionen, z. B. „140 g roh“. */
  amount?: string
  /** „Während der Reis quillt“ – was gleichzeitig läuft. */
  whileText?: string
  /** Garzeit mit Timer. */
  timer: boolean
}

export interface ComboCookPlan {
  totalMinutes: number
  steps: ComboCookStep[]
  /** Baustein mit der längsten Garzeit (Garzeit-Anker). */
  anchor?: BuildingBlock
  format: DishFormat
}

const SERVE_TEXT: Record<DishFormat, string> = {
  bowl: 'Basis in die Schüsseln, Protein und Gemüse nebeneinander anlegen, Sauce darüber, Finish zum Schluss.',
  wrap: 'Wraps belegen: Sauce aufstreichen, Protein und Gemüse in die Mitte, Finish darüber, fest einrollen.',
  pan: 'Alles in der Pfanne mit der Sauce schwenken, auf Teller verteilen, Finish darüber.',
  salad: 'Salat mit etwas Sauce marinieren, Protein und Gemüse darauf verteilen, Rest der Sauce und Finish obenauf.',
}

export function comboCookPlan(blocks: readonly BuildingBlock[], servings: number, focus: Focus = 'balanced'): ComboCookPlan {
  const format = blocks.find((b) => b.slot === 'base')?.format ?? 'bowl'
  const cooking = blocks.filter((b) => b.cookMinutes > 0).sort((a, b) => b.cookMinutes + b.prepMinutes - (a.cookMinutes + a.prepMinutes))
  const raw = blocks.filter((b) => b.cookMinutes === 0)

  type Slotted = { block: BuildingBlock; prepStart: number; prepEnd: number; cookStart?: number }
  const slotted: Slotted[] = []
  let hands = 0
  for (const block of cooking) {
    slotted.push({ block, prepStart: hands, prepEnd: hands + block.prepMinutes })
    hands += block.prepMinutes
  }
  const cookEnd = Math.max(0, ...slotted.map((s) => s.prepEnd + s.block.cookMinutes))
  for (const block of raw) {
    slotted.push({ block, prepStart: hands, prepEnd: hands + block.prepMinutes })
    hands += block.prepMinutes
  }
  const total = Math.max(cookEnd, hands)
  // Garzeiten so spät wie möglich starten, damit alles gleichzeitig fertig ist.
  for (const s of slotted) if (s.block.cookMinutes > 0) s.cookStart = Math.max(s.prepEnd, total - s.block.cookMinutes)

  const steps: ComboCookStep[] = []
  if (cooking.some((b) => b.method === 'oven'))
    steps.push({ id: 'oven', kind: 'prep', start: 0, duration: 0, title: 'Ofen an', text: 'Ofen auf 220 °C (Umluft 200 °C) vorheizen.', timer: false })
  for (const s of slotted) {
    const amount = scaledPortion(s.block, servings, focus)
    if (s.block.prepMinutes > 0 || s.block.cookMinutes === 0)
      steps.push({ id: `${s.block.id}-prep`, blockId: s.block.id, kind: 'prep', start: s.prepStart, duration: s.block.prepMinutes, title: s.block.name, text: s.block.prepText, amount, timer: false })
    if (s.cookStart !== undefined)
      steps.push({
        id: `${s.block.id}-cook`,
        blockId: s.block.id,
        kind: 'cook',
        start: s.cookStart,
        duration: s.block.cookMinutes,
        title: s.block.name,
        text: s.block.cookText ?? '',
        amount,
        timer: true,
      })
  }
  steps.push({ id: 'serve', kind: 'serve', start: total, duration: 2, title: `Anrichten als ${FORMAT_LABELS[format]}`, text: SERVE_TEXT[format], timer: false })

  // „Während …“: welcher andere Baustein gart gerade?
  const cooks = steps.filter((s) => s.kind === 'cook')
  for (const step of steps) {
    if (step.kind === 'serve') continue
    const running = cooks
      .filter((c) => c.blockId !== step.blockId && c.start <= step.start && step.start < c.start + c.duration && (step.kind !== 'cook' || c.start < step.start))
      .sort((a, b) => b.duration - a.duration)[0]
    const block = running && blocks.find((b) => b.id === running.blockId)
    if (block?.whileText) step.whileText = `Während ${block.whileText}`
  }
  steps.sort((a, b) => a.start - b.start || order(a) - order(b))
  return { totalMinutes: total, steps, ...(cooking[0] ? { anchor: cooking[0] } : {}), format }
}

const order = (s: ComboCookStep) => (s.id === 'oven' ? 0 : s.kind === 'cook' ? 1 : s.kind === 'prep' ? 2 : 3)

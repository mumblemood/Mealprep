export type SwipeDirection = 'left' | 'right'

export interface SwipeSample {
  /** Horizontale Strecke in px (positiv = Finger nach rechts). */
  dx: number
  /** Vertikale Strecke in px. */
  dy: number
  /** Dauer der Geste in ms. */
  ms: number
}

/** Mindeststrecke für eine langsame Wischgeste. */
export const SWIPE_MIN_DISTANCE = 70
/** Kurzer, schneller Wisch („Flick“) reicht ab dieser Strecke … */
export const FLICK_MIN_DISTANCE = 30
/** … wenn er mindestens so schnell ist (px/ms). */
export const FLICK_MIN_VELOCITY = 0.5
/** Horizontal muss deutlich überwiegen, damit normales Scrollen nie umblättert. */
export const HORIZONTAL_RATIO = 1.5

/** Ordnet eine Touch-Geste als Wisch nach links/rechts ein – oder als keinen Wisch. */
export function classifySwipe({ dx, dy, ms }: SwipeSample): SwipeDirection | null {
  const ax = Math.abs(dx)
  if (ax < HORIZONTAL_RATIO * Math.abs(dy)) return null
  const velocity = ax / Math.max(ms, 1)
  const far = ax >= SWIPE_MIN_DISTANCE
  const flick = ax >= FLICK_MIN_DISTANCE && velocity >= FLICK_MIN_VELOCITY
  if (!far && !flick) return null
  return dx < 0 ? 'left' : 'right'
}

/** Ab dieser Strecke gilt eine Geste als horizontal und der Inhalt folgt dem Finger. */
export const DRAG_LOCK_DISTANCE = 10

/** Verschiebung des Inhalts beim Ziehen: gedämpft und gedeckelt. */
export function dragOffset(dx: number, width: number): number {
  const max = Math.max(width, 1) * 0.35
  const damped = dx * 0.6
  return Math.max(-max, Math.min(max, damped))
}

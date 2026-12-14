import type { Lane } from '../../types'

export const LANE_STYLE: Record<Lane, { block: string; dot: string }> = {
  prep: { block: 'bg-sky-100 border-sky-400 text-sky-950', dot: 'bg-sky-500' },
  stove: { block: 'bg-orange-100 border-orange-400 text-orange-950', dot: 'bg-orange-500' },
  oven: { block: 'bg-rose-100 border-rose-400 text-rose-950', dot: 'bg-rose-500' },
  finish: { block: 'bg-emerald-100 border-emerald-400 text-emerald-950', dot: 'bg-emerald-500' },
}

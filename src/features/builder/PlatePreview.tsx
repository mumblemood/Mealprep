import type { ReactNode } from 'react'
import type { BuildingBlock, DishFormat, Slot } from '../../types'

/** Feste Pseudo-Zufallspositionen, damit der Teller ruhig bleibt. */
const SPRINKLES = [
  [70, 62], [96, 50], [128, 44], [160, 58], [178, 92], [60, 104], [116, 98], [150, 116],
  [182, 132], [64, 150], [98, 172], [138, 178], [170, 160], [118, 140],
] as const

function Placeholder({ d, label }: { d: string; label: string }) {
  return <path d={d} fill="none" stroke="#E5DED3" strokeWidth={2} strokeDasharray="5 5" aria-label={`${label} fehlt`} />
}

function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16)
  const mix = (c: number) => Math.round(c + (255 - c) * amount)
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`
}

function Base({ block, format }: { block: BuildingBlock; format: DishFormat }) {
  const c = block.color
  if (format === 'wrap')
    return (
      <g>
        <rect x={42} y={78} width={88} height={34} rx={17} fill={c} transform="rotate(-18 86 95)" />
        <rect x={46} y={118} width={88} height={34} rx={17} fill={lighten(c, 0.15)} transform="rotate(-18 90 135)" />
      </g>
    )
  if (format === 'salad')
    return (
      <g>
        {[[70, 100, 26], [92, 82, 22], [62, 136, 24], [96, 124, 26], [88, 158, 20]].map(([x, y, r], i) => (
          <ellipse key={i} cx={x} cy={y} rx={r} ry={(r ?? 20) * 0.7} fill={i % 2 ? c : lighten(c, 0.2)} transform={`rotate(${i * 37} ${x} ${y})`} />
        ))}
      </g>
    )
  return (
    <g>
      <ellipse cx={82} cy={120} rx={50} ry={62} fill={c} />
      {SPRINKLES.slice(0, 10).map(([x, y], i) => (
        <ellipse key={i} cx={52 + (x % 50)} cy={74 + (y % 90)} rx={4} ry={2} fill={lighten(c, 0.35)} transform={`rotate(${i * 29} ${52 + (x % 50)} ${74 + (y % 90)})`} />
      ))}
    </g>
  )
}

function Protein({ block }: { block: BuildingBlock }) {
  const pieces = [[146, 70], [170, 84], [140, 96], [166, 110], [190, 102]] as const
  return (
    <g>
      {pieces.map(([x, y], i) => (
        <rect key={i} x={x - 11} y={y - 9} width={22} height={18} rx={6} fill={i % 2 ? block.color : lighten(block.color, 0.12)} stroke="rgba(36,59,46,.12)" transform={`rotate(${i * 23 - 20} ${x} ${y})`} />
      ))}
    </g>
  )
}

function Veg({ block }: { block: BuildingBlock }) {
  const pieces = [[140, 150], [160, 138], [180, 152], [150, 172], [172, 172], [130, 170]] as const
  return (
    <g>
      {pieces.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 11 : 9} fill={i % 2 ? block.color : lighten(block.color, 0.18)} />
      ))}
    </g>
  )
}

function Sauce({ block }: { block: BuildingBlock }) {
  return (
    <path d="M56 118 C 80 96, 100 140, 124 116 S 168 96, 190 124" fill="none" stroke={block.color} strokeWidth={8} strokeLinecap="round" opacity={0.92} />
  )
}

function Finish({ block }: { block: BuildingBlock }) {
  return (
    <g>
      {SPRINKLES.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 3 : 2.2} fill={block.color} />
      ))}
    </g>
  )
}

const LAYERS: { slot: Slot; placeholder: string }[] = [
  { slot: 'base', placeholder: 'M82 58 a50 62 0 1 0 0.1 0' },
  { slot: 'protein', placeholder: 'M130 62 h64 v58 h-64 z' },
  { slot: 'veg', placeholder: 'M126 132 h66 v52 h-66 z' },
  { slot: 'sauce', placeholder: 'M56 118 C 80 96, 100 140, 124 116 S 168 96, 190 124' },
]

/** Live-Vorschau: Bausteine rasten beim Wählen sanft auf dem Teller ein. */
export function PlatePreview({ blocks, format, className = '' }: { blocks: readonly BuildingBlock[]; format: DishFormat; className?: string }) {
  const bySlot = new Map(blocks.map((b) => [b.slot, b]))
  const layer = (slot: Slot, node: ReactNode) => {
    const b = bySlot.get(slot)
    return (
      <g key={b?.id ?? `${slot}-empty`} className="animate-snap" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
        {node}
      </g>
    )
  }
  const base = bySlot.get('base')
  const protein = bySlot.get('protein')
  const veg = bySlot.get('veg')
  const sauce = bySlot.get('sauce')
  const finish = bySlot.get('finish')
  return (
    <svg viewBox="0 0 240 240" role="img" aria-label={`Teller: ${blocks.map((b) => b.name).join(', ') || 'leer'}`} className={className}>
      <defs>
        <radialGradient id="plate" cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F3EEE6" />
        </radialGradient>
      </defs>
      <ellipse cx={124} cy={128} rx={112} ry={108} fill="rgba(36,59,46,0.08)" />
      <circle cx={120} cy={120} r={112} fill="url(#plate)" stroke="#E5DED3" strokeWidth={1.5} />
      <circle cx={120} cy={120} r={92} fill="none" stroke="#EFE9DF" strokeWidth={1.5} />
      {LAYERS.map(({ slot, placeholder }) => (bySlot.has(slot) ? null : <Placeholder key={slot} d={placeholder} label={slot} />))}
      {base && layer('base', <Base block={base} format={format} />)}
      {protein && layer('protein', <Protein block={protein} />)}
      {veg && layer('veg', <Veg block={veg} />)}
      {sauce && layer('sauce', <Sauce block={sauce} />)}
      {finish && layer('finish', <Finish block={finish} />)}
    </svg>
  )
}

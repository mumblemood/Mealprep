import type { ReactNode } from 'react'
import type { BuildingBlock, DishFormat, Slot } from '../../types'
import { artFor, NoodleNest, Piece, PieceCluster, pieceDensity, SauceDrizzle, scatter } from './blockArt'

/** Bereiche auf dem Teller (viewBox 240 × 240). */
const REGION = {
  base: { cx: 84, cy: 124, r: 50 },
  protein: { cx: 160, cy: 84, r: 32 },
  veg: { cx: 158, cy: 162, r: 32 },
} as const

const SAUCE_PATH = 'M58 112 C 82 92, 100 138, 124 114 S 166 92, 188 120'

function Placeholder({ d, label }: { d: string; label: string }) {
  return <path d={d} fill="none" stroke="#E5DED3" strokeWidth={2} strokeDasharray="5 5" aria-label={`${label} fehlt`} />
}

const PLACEHOLDERS: { slot: Slot; d: string }[] = [
  { slot: 'base', d: 'M86 78 a46 46 0 1 0 0.1 0' },
  { slot: 'protein', d: 'M160 60 a28 28 0 1 0 0.1 0' },
  { slot: 'veg', d: 'M158 132 a28 28 0 1 0 0.1 0' },
  { slot: 'sauce', d: SAUCE_PATH },
]

function Cluster({ block, region, seed }: { block: BuildingBlock; region: { cx: number; cy: number; r: number }; seed: number }) {
  const art = artFor(block)
  if (!art.piece) return null
  const d = pieceDensity(art.piece)
  return <PieceCluster kind={art.piece} color={block.color} cx={region.cx} cy={region.cy} radius={region.r * (d.plate <= 2 ? 0.45 : 0.8)} count={d.plate} scale={d.plate <= 2 ? 2 : d.plate > 40 ? 1.35 : 1.75} seed={seed} />
}

/** Basis je nach Darreichung: Wraps gerollt, Pfanne als Nest, sonst Haufen. */
function BaseLayer({ block, format }: { block: BuildingBlock; format: DishFormat }) {
  const art = artFor(block)
  if (format === 'wrap' && art.piece === 'wrap')
    return (
      <g>
        <g transform="translate(92 104) rotate(-18) scale(2.1)">
          <Piece kind="wrap" color={block.color} />
        </g>
        <g transform="translate(88 148) rotate(-18) scale(2.1)">
          <Piece kind="wrap" color={block.color} i={1} />
        </g>
      </g>
    )
  if (art.piece === 'noodle' || art.piece === 'soba')
    return <NoodleNest kind={art.piece} color={block.color} cx={REGION.base.cx} cy={REGION.base.cy} radius={REGION.base.r} scale={1.8} />
  return <Cluster block={block} region={REGION.base} seed={1} />
}

function FinishLayer({ block }: { block: BuildingBlock }) {
  const art = artFor(block)
  if (!art.piece) return null
  const big = art.piece === 'lime'
  if (big)
    return (
      <g transform="translate(196 196) rotate(-30) scale(1.6)">
        <Piece kind="lime" color={block.color} />
      </g>
    )
  const n = Math.min(26, pieceDensity(art.piece).plate)
  return (
    <g>
      {scatter(n, 78, 2).map((p, k) => (
        <g key={k} transform={`translate(${(120 + p.x).toFixed(1)} ${(122 + p.y).toFixed(1)}) rotate(${p.r}) scale(${art.piece === 'herb' ? 1.3 : 1.15})`}>
          <Piece kind={art.piece!} color={block.color} i={k} />
        </g>
      ))}
    </g>
  )
}

/** Live-Vorschau: Bausteine rasten beim Wählen sanft auf dem Teller ein. */
export function PlatePreview({ blocks, format, className = '' }: { blocks: readonly BuildingBlock[]; format: DishFormat; className?: string }) {
  const bySlot = new Map(blocks.map((b) => [b.slot, b]))
  const layer = (slot: Slot, node: ReactNode) => (
    <g key={bySlot.get(slot)?.id ?? `${slot}-empty`} className="animate-snap" style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
      {node}
    </g>
  )
  const base = bySlot.get('base')
  const protein = bySlot.get('protein')
  const veg = bySlot.get('veg')
  const sauce = bySlot.get('sauce')
  const finish = bySlot.get('finish')
  const sauceArt = sauce ? artFor(sauce) : null
  return (
    <svg viewBox="0 0 240 240" role="img" aria-label={`Teller: ${blocks.map((b) => b.name).join(', ') || 'leer'}`} className={className}>
      <defs>
        <radialGradient id="plate-face" cx="42%" cy="38%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="75%" stopColor="#F7F3EC" />
          <stop offset="100%" stopColor="#ECE5D9" />
        </radialGradient>
        <radialGradient id="plate-well" cx="50%" cy="50%" r="50%">
          <stop offset="85%" stopColor="#FFFFFF" stopOpacity={0} />
          <stop offset="100%" stopColor="#E2DACB" stopOpacity={0.7} />
        </radialGradient>
        <filter id="piece-shadow" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx={0} dy={1.5} stdDeviation={1.2} floodColor="#243B2E" floodOpacity={0.22} />
        </filter>
      </defs>
      <ellipse cx={124} cy={132} rx={112} ry={106} fill="rgba(36,59,46,0.14)" />
      <circle cx={120} cy={120} r={113} fill="url(#plate-face)" stroke="#E2DACB" strokeWidth={1.2} />
      <circle cx={120} cy={120} r={92} fill="#FFFFFF" />
      <circle cx={120} cy={120} r={92} fill="url(#plate-well)" />
      <path d="M48 70 A 86 86 0 0 1 120 32" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.9} />
      {PLACEHOLDERS.map(({ slot, d }) => (bySlot.has(slot) ? null : <Placeholder key={slot} d={d} label={slot} />))}
      <g filter="url(#piece-shadow)">
        {base && layer('base', <BaseLayer block={base} format={format} />)}
        {protein && layer('protein', <Cluster block={protein} region={REGION.protein} seed={3} />)}
        {veg && layer('veg', <Cluster block={veg} region={REGION.veg} seed={5} />)}
        {sauce && sauceArt?.sauce && layer('sauce', <SauceDrizzle color={sauce.color} kind={sauceArt.sauce} d={SAUCE_PATH} />)}
        {finish && layer('finish', <FinishLayer block={finish} />)}
      </g>
    </svg>
  )
}

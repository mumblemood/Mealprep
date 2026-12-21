import type { ReactNode } from 'react'
import type { BuildingBlock, DishFormat, Slot } from '../../types'
import { artFor, NoodleNest, Piece, PieceCluster, pieceDensity, SaucePool, scatter, shade, tint } from './blockArt'

/**
 * Bereiche auf dem Teller (viewBox 240 × 240), geschichtet wie eine Bowl:
 * Die Basis liegt als breites Bett unten, Protein und Gemüse liegen
 * überlappend darauf, darüber eine glänzende Sauce und feine Toppings.
 */
const REGION = {
  base: { cx: 108, cy: 124, r: 76 },
  protein: { cx: 156, cy: 84, r: 44 },
  veg: { cx: 154, cy: 162, r: 44 },
} as const

/** Saucenspiegel: glatter, glänzender Klecks zwischen Basis und Toppings. */
const SAUCE = { cx: 122, cy: 122, rx: 50, ry: 28 } as const
const SAUCE_PATH = `M${SAUCE.cx - SAUCE.rx} ${SAUCE.cy} a${SAUCE.rx} ${SAUCE.ry} 0 1 0 ${SAUCE.rx * 2} 0 a${SAUCE.rx} ${SAUCE.ry} 0 1 0 ${-SAUCE.rx * 2} 0`

function Placeholder({ d, label }: { d: string; label: string }) {
  return <path d={d} fill="none" stroke="#E5DED3" strokeWidth={2} strokeDasharray="5 5" aria-label={`${label} fehlt`} />
}

const PLACEHOLDERS: { slot: Slot; d: string }[] = [
  { slot: 'base', d: 'M108 56 a68 68 0 1 0 0.1 0' },
  { slot: 'protein', d: 'M156 46 a38 38 0 1 0 0.1 0' },
  { slot: 'veg', d: 'M154 124 a38 38 0 1 0 0.1 0' },
  { slot: 'sauce', d: SAUCE_PATH },
]

function Cluster({ block, region, seed, bed = false }: { block: BuildingBlock; region: { cx: number; cy: number; r: number }; seed: number; bed?: boolean }) {
  const art = artFor(block)
  if (!art.piece) return null
  const f = plateFill(pieceDensity(art.piece).plate)
  return (
    <g>
      {bed && f.count > 1 && <Mound color={block.color} cx={region.cx} cy={region.cy} r={region.r * 0.92} seed={seed} />}
      <PieceCluster kind={art.piece} color={block.color} cx={region.cx} cy={region.cy} radius={region.r * f.spread} count={f.count} scale={f.scale} seed={seed} />
    </g>
  )
}

/** Weiches Bett unter der Basis, damit sie als volle Fläche unter allem liegt. */
function Mound({ color, cx, cy, r, seed }: { color: string; cx: number; cy: number; r: number; seed: number }) {
  const pts = Array.from({ length: 10 }, (_, k) => {
    const a = (k / 10) * Math.PI * 2
    const rr = r * (0.9 + 0.1 * Math.sin(k * 2.3 + seed))
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a) * 0.86] as const
  })
  const d =
    pts
      .map(([x, y], k) => {
        const [nx, ny] = pts[(k + 1) % pts.length]!
        const mx = (x + nx) / 2
        const my = (y + ny) / 2
        return `${k === 0 ? `M${((pts[pts.length - 1]![0] + x) / 2).toFixed(1)} ${((pts[pts.length - 1]![1] + y) / 2).toFixed(1)} ` : ''}Q${x.toFixed(1)} ${y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`
      })
      .join(' ') + ' Z'
  return (
    <g>
      <path d={d} fill={shade(color, 0.08)} transform="translate(0 3)" opacity={0.55} />
      <path d={d} fill={tint(color, 0.35)} />
    </g>
  )
}

/** Wie viele Stücke wie groß auf dem Teller liegen: lieber üppig als sparsam. */
export function plateFill(plate: number): { count: number; scale: number; spread: number } {
  if (plate <= 1) return { count: 1, scale: 2.8, spread: 0 }
  if (plate <= 2) return { count: 3, scale: 2.3, spread: 0.42 }
  if (plate > 40) return { count: Math.round(plate * 1.4), scale: 1.4, spread: 0.8 }
  return { count: Math.round(plate * 1.8), scale: 1.9, spread: 0.68 }
}

/** Basis je nach Darreichung: Wraps gerollt, Pfanne als Nest, sonst Haufen. */
function BaseLayer({ block, format }: { block: BuildingBlock; format: DishFormat }) {
  const art = artFor(block)
  if (format === 'wrap' && art.piece === 'wrap')
    return (
      <g>
        <g transform="translate(92 92) rotate(-24) scale(2.7)">
          <Piece kind="wrap" color={block.color} />
        </g>
        <g transform="translate(86 128) rotate(-18) scale(2.7)">
          <Piece kind="wrap" color={block.color} i={1} />
        </g>
        <g transform="translate(84 164) rotate(-22) scale(2.7)">
          <Piece kind="wrap" color={block.color} i={2} />
        </g>
      </g>
    )
  if (art.piece === 'noodle' || art.piece === 'soba')
    return <NoodleNest kind={art.piece} color={block.color} cx={REGION.base.cx} cy={REGION.base.cy} radius={REGION.base.r * 0.9} scale={2.1} count={26} />
  return <Cluster block={block} region={REGION.base} seed={1} bed />
}

function FinishLayer({ block }: { block: BuildingBlock }) {
  const art = artFor(block)
  if (!art.piece) return null
  const big = art.piece === 'lime'
  if (big)
    return (
      <g>
        <g transform="translate(70 168) rotate(200) scale(1.9)">
          <Piece kind="lime" color={block.color} />
        </g>
      </g>
    )
  const n = Math.min(24, pieceDensity(art.piece).plate)
  return (
    <g>
      {scatter(n, 66, 2).map((p, k) => (
        <g key={k} transform={`translate(${(124 + p.x).toFixed(1)} ${(122 + p.y).toFixed(1)}) rotate(${p.r}) scale(${art.piece === 'herb' ? 1.25 : 1.05})`}>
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
        <filter id="plate-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={5} />
        </filter>
        <filter id="piece-shadow" x="-10%" y="-10%" width="120%" height="130%">
          <feDropShadow dx={0} dy={1.5} stdDeviation={1.2} floodColor="#243B2E" floodOpacity={0.22} />
        </filter>
      </defs>
      <ellipse cx={122} cy={128} rx={110} ry={106} fill="rgba(36,59,46,0.2)" filter="url(#plate-shadow)" />
      <circle cx={120} cy={120} r={113} fill="url(#plate-face)" stroke="#E2DACB" strokeWidth={1.2} />
      <circle cx={120} cy={120} r={98} fill="#FFFFFF" />
      <circle cx={120} cy={120} r={98} fill="url(#plate-well)" />
      <path d="M48 70 A 86 86 0 0 1 120 32" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.9} />
      {PLACEHOLDERS.map(({ slot, d }) => (bySlot.has(slot) ? null : <Placeholder key={slot} d={d} label={slot} />))}
      <g filter="url(#piece-shadow)">
        {base && layer('base', <BaseLayer block={base} format={format} />)}
        {sauce &&
          sauceArt?.sauce &&
          layer('sauce', <SaucePool color={sauce.color} kind={sauceArt.sauce} cx={SAUCE.cx} cy={SAUCE.cy} rx={SAUCE.rx} ry={SAUCE.ry} />)}
        {protein && layer('protein', <Cluster block={protein} region={REGION.protein} seed={3} />)}
        {veg && layer('veg', <Cluster block={veg} region={REGION.veg} seed={5} />)}
        {finish && layer('finish', <FinishLayer block={finish} />)}
      </g>
    </svg>
  )
}

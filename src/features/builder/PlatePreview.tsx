import { useId, type ReactNode } from 'react'
import type { BuildingBlock, DishFormat, Slot } from '../../types'
import { artFor, luminance, NoodleNest, Piece, PieceCluster, pieceDensity, scatter, shade, shiftHex, tint } from './blockArt'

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

/** Sauce: organische Fläche zwischen Basis und Belag, dazu Tropfen über den Kanten. */
const SAUCE = { cx: 118, cy: 124, r: 58 } as const
const SAUCE_PATH = `M${SAUCE.cx - SAUCE.r} ${SAUCE.cy} a${SAUCE.r} ${SAUCE.r * 0.6} 0 1 0 ${SAUCE.r * 2} 0 a${SAUCE.r} ${SAUCE.r * 0.6} 0 1 0 ${-SAUCE.r * 2} 0`

function Placeholder({ d, label }: { d: string; label: string }) {
  return <path d={d} fill="none" stroke="#E5DED3" strokeWidth={2} strokeDasharray="5 5" aria-label={`${label} fehlt`} />
}

const PLACEHOLDERS: { slot: Slot; d: string }[] = [
  { slot: 'base', d: 'M108 56 a68 68 0 1 0 0.1 0' },
  { slot: 'protein', d: 'M156 46 a38 38 0 1 0 0.1 0' },
  { slot: 'veg', d: 'M154 124 a38 38 0 1 0 0.1 0' },
  { slot: 'sauce', d: SAUCE_PATH },
]

/** Stabiler Zahlenwert je Baustein, damit jede Zutat ihre eigene Anordnung hat. */
function hashSeed(id: string): number {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997
  return h
}

function Cluster({ block, region, seed: slotSeed, bed = false }: { block: BuildingBlock; region: { cx: number; cy: number; r: number }; seed: number; bed?: boolean }) {
  const art = artFor(block)
  if (!art.piece) return null
  const f = plateFill(pieceDensity(art.piece).plate)
  const seed = slotSeed + (hashSeed(block.id) % 13)
  return (
    <g>
      {bed && f.count > 1 && <Mound color={block.color} cx={region.cx} cy={region.cy} r={region.r * 0.92} seed={seed} />}
      <PieceCluster kind={art.piece} color={block.color} cx={region.cx} cy={region.cy} radius={region.r * f.spread} count={f.count} scale={f.scale} seed={seed} vary />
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

/** Organische, geschlossene Form um (cx, cy) – für Basis-Bett und Sauce. */
export function blobPath(cx: number, cy: number, r: number, seed: number, lobes = 10, wobble = 0.1, squash = 0.86): string {
  const pts = Array.from({ length: lobes }, (_, k) => {
    const a = (k / lobes) * Math.PI * 2
    const rr = r * (1 - wobble + wobble * Math.sin(k * 2.3 + seed) * Math.cos(k * 1.1 + seed * 0.7))
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a) * squash] as const
  })
  const last = pts[pts.length - 1]!
  const first = pts[0]!
  let d = `M${((last[0] + first[0]) / 2).toFixed(1)} ${((last[1] + first[1]) / 2).toFixed(1)}`
  pts.forEach(([x, y], k) => {
    const [nx, ny] = pts[(k + 1) % pts.length]!
    d += ` Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + nx) / 2).toFixed(1)} ${((y + ny) / 2).toFixed(1)}`
  })
  return `${d} Z`
}

/** Weiches Bett unter der Basis: getönte Fläche mit sanftem Verlauf statt nur Einzelkörnern. */
function Mound({ color, cx, cy, r, seed }: { color: string; cx: number; cy: number; r: number; seed: number }) {
  const gid = `bed-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const d = blobPath(cx, cy, r, seed)
  return (
    <g>
      <defs>
        <radialGradient id={gid} cx="42%" cy="38%" r="70%">
          <stop offset="0%" stopColor={tint(color, 0.3)} />
          <stop offset="100%" stopColor={luminance(color) > 0.8 ? shiftHex(color, -0.1) : tint(color, 0.08)} />
        </radialGradient>
      </defs>
      <path d={d} fill={shade(color, 0.1)} transform="translate(0 2)" opacity={0.35} />
      <path d={d} fill={`url(#${gid})`} />
    </g>
  )
}

/**
 * Sauce als organische Fläche: unregelmäßiger Rand (leicht verzerrt), Verlauf
 * von glänzend zu satt, dunkle Saucen ziehen per „multiply“ in die Zutaten ein.
 * Helle Saucen bekommen einen zarten Rand, damit sie auf hellem Reis lesbar bleiben.
 */
function OrganicSauce({ color, seed }: { color: string; seed: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const light = luminance(color) > 0.72
  const d = blobPath(SAUCE.cx, SAUCE.cy, SAUCE.r, seed, 9, 0.24, 0.56)
  return (
    <g>
      <defs>
        <radialGradient id={`sg-${uid}`} cx="38%" cy="34%" r="75%">
          <stop offset="0%" stopColor={shiftHex(color, 0.28)} />
          <stop offset="55%" stopColor={color} />
          <stop offset="100%" stopColor={shiftHex(color, -0.18)} />
        </radialGradient>
        <filter id={`sf-${uid}`} x="-15%" y="-15%" width="130%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency={0.025} numOctaves={1} seed={seed} />
          <feDisplacementMap in="SourceGraphic" scale={4} />
        </filter>
      </defs>
      <g filter={`url(#sf-${uid})`} style={{ mixBlendMode: light ? 'normal' : 'multiply' }}>
        <path d={d} fill={`url(#sg-${uid})`} stroke={light ? shiftHex(color, -0.22) : 'none'} strokeWidth={0.9} opacity={light ? 1 : 0.92} />
      </g>
      <path
        d={`M${SAUCE.cx - SAUCE.r * 0.6} ${SAUCE.cy - 6} q ${SAUCE.r * 0.2} -8 ${SAUCE.r * 0.5} -6`}
        fill="none"
        stroke="rgba(255,255,255,.65)"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </g>
  )
}

/** Ein paar Tropfen Sauce, die über die Kanten von Protein und Gemüse laufen. */
function SauceDrips({ color, seed }: { color: string; seed: number }) {
  const drips = [
    { cx: 132, cy: 106, r: 7 },
    { cx: 136, cy: 142, r: 5.5 },
  ]
  return (
    <g opacity={0.95}>
      {drips.map((p, k) => (
        <g key={k}>
          <path d={blobPath(p.cx, p.cy, p.r, seed + k, 7, 0.22, 0.75)} fill={color} stroke={luminance(color) > 0.72 ? shiftHex(color, -0.22) : 'none'} strokeWidth={0.6} />
          <ellipse cx={p.cx - p.r * 0.3} cy={p.cy - p.r * 0.3} rx={p.r * 0.35} ry={p.r * 0.15} fill="rgba(255,255,255,.6)" />
        </g>
      ))}
    </g>
  )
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
          <feDropShadow dx={0} dy={0.7} stdDeviation={0.6} floodColor="#243B2E" floodOpacity={0.2} />
        </filter>
        <filter id="paper-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency={1.1} numOctaves={2} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0.16" />
          </feComponentTransfer>
        </filter>
        <clipPath id="plate-clip">
          <circle cx={120} cy={120} r={112} />
        </clipPath>
      </defs>
      <ellipse cx={122} cy={128} rx={110} ry={106} fill="rgba(36,59,46,0.2)" filter="url(#plate-shadow)" />
      <circle cx={120} cy={120} r={113} fill="url(#plate-face)" stroke="#E2DACB" strokeWidth={1.2} />
      <circle cx={120} cy={120} r={98} fill="#FFFFFF" />
      <circle cx={120} cy={120} r={98} fill="url(#plate-well)" />
      <path d="M48 70 A 86 86 0 0 1 120 32" fill="none" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" opacity={0.9} />
      {PLACEHOLDERS.map(({ slot, d }) => (bySlot.has(slot) ? null : <Placeholder key={slot} d={d} label={slot} />))}
      <g filter="url(#piece-shadow)" clipPath="url(#plate-clip)">
        {base && layer('base', <BaseLayer block={base} format={format} />)}
        {sauce && sauceArt?.sauce && layer('sauce', <OrganicSauce color={sauce.color} seed={hashSeed(sauce.id) % 50} />)}
        {protein && layer('protein', <Cluster block={protein} region={REGION.protein} seed={3} />)}
        {veg && layer('veg', <Cluster block={veg} region={REGION.veg} seed={5} />)}
        {sauce && sauceArt?.sauce && <SauceDrips key={`drips-${sauce.id}`} color={sauce.color} seed={hashSeed(sauce.id) % 50} />}
        {finish && layer('finish', <FinishLayer block={finish} />)}
      </g>
      {/* feines Korn über dem ganzen Teller bricht die glatten Flächen auf */}
      <circle cx={120} cy={120} r={113} filter="url(#paper-grain)" style={{ mixBlendMode: 'multiply' }} pointerEvents="none" />
    </svg>
  )
}

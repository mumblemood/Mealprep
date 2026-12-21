import type { ReactNode } from 'react'
import type { BlockArtChoice, BuildingBlock, PieceKind, SauceKind } from '../../types'

/**
 * Illustrationen der Bausteine: jedes Lebensmittel als kleines, „freigestelltes“
 * SVG-Stück (Körner, Würfel, Röschen, Scheiben …). Dieselben Stücke bauen die
 * Kartenbilder in der Auswahl und die Teller-Vorschau.
 */

export type { PieceKind, SauceKind } from '../../types'

type Art = BlockArtChoice

const ART: Record<string, Art> = {
  'b-jasminreis': { piece: 'grain' },
  'b-quinoa': { piece: 'quinoa' },
  'b-bulgur': { piece: 'bulgur' },
  'b-suesskartoffel': { piece: 'wedge' },
  'b-kartoffeln': { piece: 'potato' },
  'b-nudeln': { piece: 'noodle' },
  'b-soba': { piece: 'soba' },
  'b-wrap': { piece: 'wrap' },
  'b-blattsalat': { piece: 'leaf' },
  'p-kichererbsen': { piece: 'chickpea' },
  'p-tofu': { piece: 'tofu' },
  'p-tempeh': { piece: 'tempeh' },
  'p-bohnen': { piece: 'bean' },
  'p-linsen': { piece: 'lentil' },
  'p-feta': { piece: 'feta' },
  'p-ei': { piece: 'egg' },
  'p-lachs': { piece: 'salmon' },
  'p-haehnchen': { piece: 'chicken' },
  'v-gurke': { piece: 'cucumber' },
  'v-paprika': { piece: 'pepper' },
  'v-spinat': { piece: 'spinach' },
  'v-brokkoli': { piece: 'broccoli' },
  'v-blumenkohl': { piece: 'cauliflower' },
  'v-zucchini': { piece: 'zucchini' },
  'v-mais': { piece: 'kernel' },
  'v-edamame': { piece: 'pea' },
  'v-tomaten': { piece: 'tomato' },
  'v-rotkohl': { piece: 'cabbage' },
  'v-moehren': { piece: 'carrot' },
  'v-granatapfel': { piece: 'aril' },
  'v-kimchi': { piece: 'kimchi' },
  'v-avocado': { piece: 'avocado' },
  's-tahini': { sauce: 'creamy' },
  's-erdnuss': { sauce: 'creamy' },
  's-joghurt': { sauce: 'herby' },
  's-kokoscurry': { sauce: 'smooth' },
  's-sahne': { sauce: 'herby' },
  's-pesto': { sauce: 'herby' },
  's-teriyaki': { sauce: 'glaze' },
  's-gochujang': { sauce: 'glaze' },
  's-chimichurri': { sauce: 'herby' },
  's-pico': { sauce: 'chunky' },
  'f-sesam': { piece: 'sesame' },
  'f-walnuss': { piece: 'walnut' },
  'f-kuerbiskerne': { piece: 'pumpkinseed' },
  'f-koriander': { piece: 'herb' },
  'f-chilioel': { piece: 'chili' },
  'f-roestzwiebeln': { piece: 'onion' },
  'f-zaatar': { piece: 'zaatar' },
  'f-limette': { piece: 'lime' },
}

export function artFor(block: BuildingBlock): Art {
  return ART[block.id] ?? block.art ?? (block.slot === 'sauce' ? { sauce: 'smooth' } : { piece: block.slot === 'base' ? 'grain' : 'pea' })
}

// ---------------------------------------------------------------------------
// Farben

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
const mixWith = (hex: string, target: number, amount: number) =>
  `rgb(${rgb(hex).map((c) => Math.round(c + (target - c) * amount)).join(', ')})`
export const tint = (hex: string, amount: number) => mixWith(hex, 255, amount)
export const shade = (hex: string, amount: number) => mixWith(hex, 0, amount)

/** Wie tint/shade, aber wieder als Hex – für Farben, die weiter gemischt werden. */
export function shiftHex(hex: string, amount: number): string {
  const target = amount >= 0 ? 255 : 0
  const a = Math.abs(amount)
  return `#${rgb(hex)
    .map((c) => Math.round(c + (target - c) * a).toString(16).padStart(2, '0'))
    .join('')}`
}

/** Helligkeit 0–1 einer Hex-Farbe. */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

const HL = 'rgba(255,255,255,.55)'
const SH = 'rgba(36,59,46,.18)'

// ---------------------------------------------------------------------------
// Einzelne Stücke, zentriert um (0,0), etwa 20 Einheiten groß

export function Piece({ kind, color: c, i = 0 }: { kind: PieceKind; color: string; i?: number }): ReactNode {
  switch (kind) {
    case 'grain':
      return (
        <g>
          <ellipse rx={3.2} ry={1.4} fill={tint(c, 0.35)} stroke={shade(c, 0.12)} strokeWidth={0.4} />
          <ellipse cx={-0.8} cy={-0.4} rx={1.4} ry={0.5} fill={HL} />
        </g>
      )
    case 'quinoa':
      return (
        <g>
          <circle r={1.8} fill={c} />
          <circle r={1.8} fill="none" stroke={shade(c, 0.25)} strokeWidth={0.5} strokeDasharray="2.5 1.2" />
        </g>
      )
    case 'bulgur':
      return <polygon points="-1.8,-1 1.6,-1.4 1.9,1 -1.2,1.5" fill={i % 3 ? c : shade(c, 0.12)} />
    case 'chickpea':
      return (
        <g>
          <circle r={5} fill={c} stroke={shade(c, 0.25)} strokeWidth={0.6} />
          <path d="M-1 -4.5 Q 1.5 -1 -0.5 4" fill="none" stroke={shade(c, 0.3)} strokeWidth={0.7} strokeLinecap="round" />
          <circle cx={-2} cy={-2} r={1.4} fill={HL} />
        </g>
      )
    case 'bean':
      return (
        <g>
          <ellipse rx={5.2} ry={3.2} fill={c} />
          <path d="M-1.5 -1.8 q 1.5 1.2 3 0" fill="none" stroke="#E9E2D5" strokeWidth={0.8} strokeLinecap="round" />
          <ellipse cx={-2} cy={-1.3} rx={1.6} ry={0.7} fill="rgba(255,214,170,.45)" />
        </g>
      )
    case 'lentil':
      return (
        <g>
          <ellipse rx={2.6} ry={2.1} fill={c} />
          <ellipse cx={-0.8} cy={-0.7} rx={0.9} ry={0.5} fill="rgba(255,255,255,.4)" />
        </g>
      )
    case 'pea':
      return (
        <g>
          <ellipse rx={4.6} ry={3.6} fill={c} stroke={shade(c, 0.2)} strokeWidth={0.5} />
          <path d="M-3 0 Q 0 -1.6 3 0" fill="none" stroke={shade(c, 0.2)} strokeWidth={0.5} />
          <ellipse cx={-1.6} cy={-1.4} rx={1.4} ry={0.7} fill={HL} />
        </g>
      )
    case 'kernel':
      return (
        <g>
          <rect x={-3} y={-2.6} width={6} height={5.2} rx={2} fill={c} stroke={shade(c, 0.18)} strokeWidth={0.5} />
          <rect x={-1.8} y={-1.8} width={2.2} height={1.2} rx={0.6} fill={HL} />
          {i % 3 === 0 && <circle cx={1.4} cy={1.2} r={0.9} fill={shade(c, 0.35)} opacity={0.6} />}
        </g>
      )
    case 'aril':
      return (
        <g>
          <path d="M0 -4.4 C 3.2 -3.6 3.6 2.6 0 4.2 C -3.6 2.6 -3.2 -3.6 0 -4.4 Z" fill={c} opacity={0.92} />
          <ellipse cx={-1} cy={-1.6} rx={1} ry={1.6} fill="rgba(255,255,255,.6)" />
        </g>
      )
    case 'tofu':
    case 'tempeh':
    case 'feta': {
      const top = kind === 'feta' ? '#FFFDF6' : tint(c, 0.3)
      const right = kind === 'feta' ? '#E9E2D2' : shade(c, 0.18)
      const left = kind === 'tofu' ? '#E0B66B' : kind === 'feta' ? '#F4EEE1' : c
      return (
        <g>
          <polygon points="0,-7 7,-3.5 0,0 -7,-3.5" fill={kind === 'tofu' ? '#E3B465' : top} />
          <polygon points="-7,-3.5 0,0 0,7.5 -7,4" fill={left} />
          <polygon points="7,-3.5 0,0 0,7.5 7,4" fill={right} />
          {kind === 'tempeh' && [[-3.5, 2], [-2, 4.5], [3, 1.5], [4.5, 4], [1, -3.5], [-2, -4]].map(([x, y], n) => (
            <ellipse key={n} cx={x} cy={y} rx={1} ry={0.6} fill={shade(c, 0.3)} opacity={0.6} />
          ))}
          {kind === 'tofu' && <polygon points="0,-7 7,-3.5 0,0 -7,-3.5" fill="none" stroke="#C58C3A" strokeWidth={0.6} />}
          {kind === 'feta' && <path d="M-4 -4.6 q 2 -1 3.5 0.4 q 2.2 -1 3.6 0.6" fill="none" stroke="#D9A35A" strokeWidth={1} strokeLinecap="round" opacity={0.7} />}
        </g>
      )
    }
    case 'egg':
      return (
        <g>
          <ellipse rx={8.5} ry={6.4} fill="#FFFCF5" stroke="#E7DFCF" strokeWidth={0.6} />
          <circle cx={0.4} cy={0.3} r={4.2} fill="#F0A92C" />
          <circle cx={0.4} cy={0.3} r={2.6} fill="#F6C24A" />
          <ellipse cx={-4.4} cy={-3} rx={2} ry={0.8} fill={HL} />
        </g>
      )
    case 'salmon':
      return (
        <g>
          <rect x={-11} y={-6.5} width={22} height={13} rx={5} fill={c} />
          <rect x={-11} y={2.5} width={22} height={4} rx={2} fill={shade(c, 0.25)} opacity={0.5} />
          {[-5, 0, 5].map((x) => (
            <path key={x} d={`M${x - 2} -6 q 3 6 0 12`} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth={1} />
          ))}
        </g>
      )
    case 'chicken':
      return (
        <g>
          <rect x={-10} y={-3.8} width={20} height={7.6} rx={3.6} fill={c} />
          {[-5, 0, 5].map((x) => (
            <line key={x} x1={x - 1.5} y1={-3.4} x2={x + 1.5} y2={3.4} stroke={shade(c, 0.45)} strokeWidth={1.2} strokeLinecap="round" />
          ))}
          <rect x={-8} y={-2.8} width={10} height={1.2} rx={0.6} fill={HL} />
        </g>
      )
    case 'wedge':
    case 'potato':
      return (
        <g>
          <path d="M-10 4 Q -2 -9 10 -3 L 9 0 Q -1 -4 -8 6 Z" fill={shade(c, kind === 'potato' ? 0.35 : 0.3)} />
          <path d="M-9 4.5 Q -1 -7 9.5 -1.5 Q 3 7 -9 4.5 Z" fill={kind === 'potato' ? '#F2D98C' : c} />
          <path d="M-5 3 Q 0 -2 5 -1" fill="none" stroke={kind === 'potato' ? '#D39B3E' : shade(c, 0.15)} strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
          <ellipse cx={-1} cy={1} rx={2.6} ry={0.9} fill={HL} />
        </g>
      )
    case 'noodle':
    case 'soba':
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M-11 -2 C -6 -8, -3 6, 2 -1 S 9 -6, 11 2" stroke={shade(c, 0.15)} strokeWidth={kind === 'soba' ? 2.2 : 3.2} />
          <path d="M-11 -2 C -6 -8, -3 6, 2 -1 S 9 -6, 11 2" stroke={c} strokeWidth={kind === 'soba' ? 1.4 : 2.2} />
          <path d="M-8 -4 C -6 -6 -5 -3 -4 -2" stroke="rgba(255,226,190,.75)" strokeWidth={0.8} />
        </g>
      )
    case 'wrap':
      return (
        <g>
          <rect x={-14} y={-7} width={28} height={14} rx={7} fill={c} />
          <rect x={-14} y={-7} width={28} height={5} rx={2.5} fill={tint(c, 0.25)} />
          {[[-4, 3], [3, -3], [8, 2]].map(([x, y], n) => (
            <ellipse key={n} cx={x} cy={y} rx={1.4} ry={0.9} fill={shade(c, 0.35)} opacity={0.55} />
          ))}
          <circle cx={-14} cy={0} r={7} fill={tint(c, 0.15)} stroke={shade(c, 0.15)} strokeWidth={0.6} />
          <path d="M-14 0 m 0 -4.5 a 4.5 4.5 0 1 1 -3 1 a 3 3 0 1 1 3 3.5" fill="none" stroke={shade(c, 0.25)} strokeWidth={0.8} />
          <circle cx={-14} cy={0} r={2} fill="#6FA552" opacity={0.7} />
        </g>
      )
    case 'leaf':
    case 'spinach':
    case 'herb': {
      const s = kind === 'herb' ? 0.45 : kind === 'spinach' ? 0.85 : 1
      const fill = i % 2 ? c : tint(c, kind === 'spinach' ? 0.12 : 0.22)
      return (
        <g transform={`scale(${s})`}>
          <path d="M-10 0 C -6 -7, 5 -7, 10 0 C 5 7, -6 7, -10 0 Z" fill={fill} />
          {kind === 'leaf' && <path d="M-10 0 C -6 -9 5 -9 10 0" fill="none" stroke={tint(c, 0.4)} strokeWidth={1.2} strokeDasharray="2 2" />}
          <path d="M-9 0 L 9 0 M -4 0 L -1 -3 M -4 0 L -1 3 M 2 0 L 5 -2.6 M 2 0 L 5 2.6" fill="none" stroke={shade(c, 0.22)} strokeWidth={0.7} strokeLinecap="round" />
        </g>
      )
    }
    case 'broccoli':
    case 'cauliflower': {
      const stem = kind === 'broccoli' ? '#9CC27A' : '#EFE7CF'
      return (
        <g>
          <path d="M-2 2 L -2.6 9 Q 0 10 2.6 9 L 2 2 Z" fill={stem} />
          {[[-4.5, -1, 4.4], [4.5, -1, 4.4], [0, -4.5, 5], [-1.5, 1, 3.6], [2.5, 1.5, 3.4]].map(([x, y, r], n) => (
            <circle key={n} cx={x} cy={y} r={r} fill={n % 2 ? c : tint(c, 0.12)} />
          ))}
          {[[-4, -2], [3, -3], [0, -6], [1, 0], [-2.5, -4.5], [5, 0]].map(([x, y], n) => (
            <circle key={n} cx={x} cy={y} r={0.9} fill={shade(c, 0.28)} opacity={0.7} />
          ))}
          <circle cx={-2} cy={-6} r={1.6} fill={HL} />
        </g>
      )
    }
    case 'cucumber':
    case 'zucchini':
      return (
        <g>
          <circle r={6.5} fill={shade(c, kind === 'cucumber' ? 0.35 : 0.3)} />
          <circle r={5.4} fill={kind === 'cucumber' ? '#D8EDC4' : '#E9F0C9'} />
          <circle r={3} fill={kind === 'cucumber' ? '#BFE0A3' : '#DCE6B0'} />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <ellipse key={a} cx={2.2 * Math.cos((a * Math.PI) / 180)} cy={2.2 * Math.sin((a * Math.PI) / 180)} rx={0.8} ry={0.45} fill="#F4F8E8" transform={`rotate(${a} ${2.2 * Math.cos((a * Math.PI) / 180)} ${2.2 * Math.sin((a * Math.PI) / 180)})`} />
          ))}
        </g>
      )
    case 'tomato':
      return (
        <g>
          <circle r={6} fill={c} />
          <path d="M0 -5 L0 5 M -4.3 -2.5 L 4.3 2.5 M -4.3 2.5 L 4.3 -2.5" stroke={tint(c, 0.25)} strokeWidth={1.2} />
          <circle r={1.6} fill={tint(c, 0.3)} />
          {[[-2.3, -3.2], [2.3, 3.2], [3.6, -1], [-3.6, 1]].map(([x, y], n) => (
            <ellipse key={n} cx={x} cy={y} rx={0.8} ry={0.5} fill="#F7E6A8" />
          ))}
          <ellipse cx={-2.6} cy={-3.6} rx={1.6} ry={0.7} fill={HL} />
        </g>
      )
    case 'avocado':
      return (
        <g>
          <path d="M-10 2 Q 0 -8 10 2 Q 0 -3 -10 2 Z" fill="#3B5A27" />
          <path d="M-9.4 1.6 Q 0 -6.6 9.4 1.6 Q 0 -1.8 -9.4 1.6 Z" fill={tint(c, 0.15)} />
          <path d="M-8 1 Q 0 -4.4 8 1" fill="none" stroke="#E4EBA6" strokeWidth={1.4} strokeLinecap="round" />
        </g>
      )
    case 'pepper':
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M-9 3 Q 0 -6 9 2" stroke={shade(c, 0.25)} strokeWidth={4.6} />
          <path d="M-9 3 Q 0 -6 9 2" stroke={c} strokeWidth={3.4} />
          <path d="M-5 -0.6 Q 0 -4 4 -2.4" stroke={HL} strokeWidth={0.9} />
          {i % 2 === 0 && <path d="M-2 -1.5 l 1.5 0.5" stroke="#3A2A20" strokeWidth={1.2} opacity={0.5} />}
        </g>
      )
    case 'cabbage':
    case 'carrot':
      return (
        <g fill="none" strokeLinecap="round">
          <path d={kind === 'carrot' ? 'M-8 0 L 8 0' : 'M-9 1 Q -2 -3 9 -1'} stroke={kind === 'carrot' ? shade(c, 0.12) : c} strokeWidth={kind === 'carrot' ? 3 : 2} />
          {kind === 'carrot' && <path d="M-6 -0.6 L 6 -0.6" stroke={tint(c, 0.3)} strokeWidth={0.9} />}
          {kind === 'cabbage' && <path d="M-9 1 Q -2 -3 9 -1" stroke="#F1D9EA" strokeWidth={0.6} />}
        </g>
      )
    case 'kimchi':
      return (
        <g>
          <path d="M-8 -2 C -5 -7, 2 -6, 7 -3 C 9 0, 6 5, 0 5 C -6 5, -10 2, -8 -2 Z" fill={c} />
          <path d="M-6 0 Q -1 -3 5 -1" fill="none" stroke="#F4E3C9" strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
          {[[-3, 2.5], [2, 2], [4, -3], [-4, -3]].map(([x, y], n) => (
            <circle key={n} cx={x} cy={y} r={0.7} fill={shade(c, 0.35)} />
          ))}
        </g>
      )
    case 'sesame':
      return <ellipse rx={1.4} ry={0.75} fill={i % 4 === 0 ? '#2F2A25' : c} stroke={shade(c, 0.2)} strokeWidth={0.25} />
    case 'walnut':
      return (
        <g>
          <path d="M-4 0 C -4 -4, -1 -4, 0 -1.6 C 1 -4, 4 -4, 4 0 C 4 3.6, 1 4, 0 2 C -1 4, -4 3.6, -4 0 Z" fill={c} />
          <path d="M-2.6 -0.6 q 1 1 0 2 M 2.6 -0.6 q -1 1 0 2" fill="none" stroke={shade(c, 0.3)} strokeWidth={0.6} />
          <ellipse cx={-2} cy={-2} rx={1} ry={0.5} fill={HL} />
        </g>
      )
    case 'pumpkinseed':
      return (
        <g>
          <path d="M0 -3.4 C 2 -2.4 2 2.4 0 3.4 C -2 2.4 -2 -2.4 0 -3.4 Z" fill={c} />
          <path d="M0 -2.4 L 0 2.4" stroke={tint(c, 0.35)} strokeWidth={0.5} />
        </g>
      )
    case 'onion':
      return <path d="M-3 1 C -2 -2, 2 -2, 3 0.6" fill="none" stroke={i % 2 ? c : shade(c, 0.2)} strokeWidth={1.3} strokeLinecap="round" />
    case 'zaatar':
      return (
        <g>
          <circle r={0.8} fill={c} />
          <circle cx={1.4} cy={0.7} r={0.5} fill="#8A2E2E" opacity={0.75} />
          <circle cx={-1.2} cy={0.9} r={0.45} fill="#E8D7AE" />
        </g>
      )
    case 'chili':
      return (
        <g>
          <circle r={2} fill={c} opacity={0.55} />
          <rect x={-0.6} y={-0.9} width={1.4} height={0.9} fill="#5A1A10" transform={`rotate(${i * 40})`} />
        </g>
      )
    case 'lime':
      return (
        <g>
          <path d="M-8 0 A 8 8 0 0 0 8 0 Z" fill={shade(c, 0.3)} />
          <path d="M-7 0 A 7 7 0 0 0 7 0 Z" fill={tint(c, 0.35)} />
          {[-60, -30, 0, 30, 60].map((a) => (
            <line key={a} x1={0} y1={0} x2={6.2 * Math.sin((a * Math.PI) / 180)} y2={6.2 * Math.cos((a * Math.PI) / 180)} stroke="#F6F9DC" strokeWidth={0.6} />
          ))}
          <line x1={-8} y1={0} x2={8} y2={0} stroke={shade(c, 0.35)} strokeWidth={0.8} />
        </g>
      )
  }
}

// ---------------------------------------------------------------------------
// Anordnung

/** Deterministische, gleichmäßige Streuung in einem Kreis (Sonnenblumen-Muster). */
export function scatter(n: number, radius: number, seed = 0): { x: number; y: number; r: number }[] {
  return Array.from({ length: n }, (_, k) => {
    const dist = radius * Math.sqrt((k + 0.5) / n)
    const angle = k * 2.39996 + seed
    return { x: dist * Math.cos(angle), y: dist * Math.sin(angle) * 0.85, r: (k * 67 + seed * 31) % 360 }
  })
}

/** Stückzahl und Größe je Art – kleine Dinge zahlreich, große wenige. */
const DENSITY: Record<PieceKind, { card: number; plate: number; scale: number }> = {
  grain: { card: 70, plate: 90, scale: 1 },
  quinoa: { card: 90, plate: 120, scale: 1 },
  bulgur: { card: 90, plate: 120, scale: 1 },
  chickpea: { card: 9, plate: 9, scale: 1 },
  bean: { card: 9, plate: 10, scale: 0.9 },
  lentil: { card: 26, plate: 30, scale: 1 },
  pea: { card: 9, plate: 9, scale: 0.95 },
  kernel: { card: 16, plate: 18, scale: 0.95 },
  aril: { card: 14, plate: 14, scale: 0.9 },
  tofu: { card: 5, plate: 5, scale: 0.9 },
  tempeh: { card: 4, plate: 4, scale: 1 },
  feta: { card: 4, plate: 4, scale: 1 },
  egg: { card: 2, plate: 2, scale: 1.1 },
  salmon: { card: 1, plate: 1, scale: 1.5 },
  chicken: { card: 5, plate: 5, scale: 0.8 },
  wedge: { card: 4, plate: 5, scale: 1 },
  potato: { card: 4, plate: 5, scale: 1 },
  noodle: { card: 9, plate: 14, scale: 1 },
  soba: { card: 12, plate: 18, scale: 1 },
  wrap: { card: 1, plate: 2, scale: 1.2 },
  leaf: { card: 6, plate: 9, scale: 1.1 },
  spinach: { card: 7, plate: 8, scale: 0.9 },
  broccoli: { card: 3, plate: 4, scale: 1 },
  cauliflower: { card: 3, plate: 4, scale: 1 },
  cucumber: { card: 6, plate: 6, scale: 1 },
  zucchini: { card: 6, plate: 6, scale: 1 },
  tomato: { card: 5, plate: 6, scale: 0.95 },
  avocado: { card: 3, plate: 4, scale: 0.9 },
  pepper: { card: 6, plate: 7, scale: 0.9 },
  cabbage: { card: 16, plate: 18, scale: 0.9 },
  carrot: { card: 10, plate: 12, scale: 0.85 },
  kimchi: { card: 5, plate: 6, scale: 0.9 },
  sesame: { card: 40, plate: 30, scale: 1 },
  walnut: { card: 7, plate: 9, scale: 0.9 },
  pumpkinseed: { card: 14, plate: 16, scale: 1 },
  onion: { card: 22, plate: 22, scale: 1 },
  zaatar: { card: 40, plate: 34, scale: 1 },
  chili: { card: 16, plate: 14, scale: 1 },
  herb: { card: 8, plate: 10, scale: 1 },
  lime: { card: 2, plate: 2, scale: 1 },
}

const POURABLE: PieceKind[] = ['grain', 'quinoa', 'bulgur', 'lentil']

/** Stücke in einem Kreis um (cx, cy). */
export function PieceCluster({
  kind,
  color,
  cx,
  cy,
  radius,
  count,
  scale = 1,
  seed = 0,
  vary = false,
}: {
  kind: PieceKind
  color: string
  cx: number
  cy: number
  radius: number
  count: number
  scale?: number
  seed?: number
  /** Stücke leicht unterschiedlich drehen, skalieren und tönen. */
  vary?: boolean
}) {
  const s = scale * DENSITY[kind].scale
  return (
    <g>
      {POURABLE.includes(kind) && <ellipse cx={cx} cy={cy + 1} rx={radius * 1.08} ry={radius * 0.95} fill={tint(color, kind === 'grain' ? 0.55 : 0.2)} />}
      {scatter(count, radius, seed).map((p, n) => {
        // Kleine Abweichungen je Stück, damit kein Stempelmuster entsteht
        const h = (n * 53 + seed * 17) % 97
        const jx = vary ? ((h % 9) - 4) * radius * 0.018 : 0
        const jy = vary ? (((h >> 2) % 9) - 4) * radius * 0.018 : 0
        const js = vary ? 0.84 + (h % 31) / 100 : 1
        const c = vary ? (n % 3 === 0 ? shiftHex(color, 0.1) : n % 3 === 1 ? shiftHex(color, -0.08) : color) : color
        return (
          <g key={n} transform={`translate(${(cx + p.x + jx).toFixed(1)} ${(cy + p.y + jy).toFixed(1)}) rotate(${vary ? (p.r + h) % 360 : p.r}) scale(${(s * js).toFixed(2)})`}>
            <Piece kind={kind} color={c} i={vary ? n + seed : n} />
          </g>
        )
      })}
    </g>
  )
}

export function pieceDensity(kind: PieceKind) {
  return DENSITY[kind]
}

/** Nudeln als Nest: Stränge im Kreis gedreht. */
export function NoodleNest({ kind, color, cx, cy, radius, scale, count = 16 }: { kind: 'noodle' | 'soba'; color: string; cx: number; cy: number; radius: number; scale: number; count?: number }) {
  return (
    <g>
      {Array.from({ length: count }, (_, k) => (
        <g key={k} transform={`translate(${cx} ${cy}) rotate(${((k * 360) / count).toFixed(1)}) translate(${(radius * (0.35 + (k % 3) * 0.3)).toFixed(1)} 0) rotate(90) scale(${scale})`}>
          <Piece kind={kind} color={color} i={k} />
        </g>
      ))}
    </g>
  )
}

// ---------------------------------------------------------------------------
// Saucen

export function SaucePool({ color: c, kind, cx, cy, rx, ry }: { color: string; kind: SauceKind; cx: number; cy: number; rx: number; ry: number }) {
  const flecks = kind === 'herby' ? '#3F7A3A' : kind === 'chunky' ? '#F4EFE6' : null
  return (
    <g>
      <path
        d={`M${cx - rx} ${cy} C ${cx - rx} ${cy - ry * 1.2}, ${cx + rx * 0.3} ${cy - ry * 1.1}, ${cx + rx} ${cy - ry * 0.2} C ${cx + rx * 1.1} ${cy + ry * 0.9}, ${cx - rx * 0.2} ${cy + ry * 1.2}, ${cx - rx} ${cy} Z`}
        fill={c}
      />
      <ellipse cx={cx - rx * 0.3} cy={cy - ry * 0.45} rx={rx * 0.38} ry={ry * 0.18} fill={kind === 'glaze' ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.35)'} />
      {kind === 'creamy' && <path d={`M${cx - rx * 0.5} ${cy + ry * 0.2} q ${rx * 0.4} ${-ry * 0.5} ${rx * 0.9} 0`} fill="none" stroke={shade(c, 0.12)} strokeWidth={1} opacity={0.6} />}
      {flecks &&
        scatter(kind === 'chunky' ? 8 : 14, Math.min(rx, ry) * 0.8, 1).map((p, n) =>
          kind === 'chunky' ? (
            <rect key={n} x={cx + p.x - 1.4} y={cy + p.y - 1.2} width={2.8} height={2.4} rx={0.6} fill={n % 3 ? '#C93C2E' : flecks} />
          ) : (
            <circle key={n} cx={cx + p.x} cy={cy + p.y} r={0.8} fill={flecks} opacity={0.85} />
          ),
        )}
    </g>
  )
}

/** Sauce als Schwung über den Teller. */
export function SauceDrizzle({ color: c, kind, d, width = 8 }: { color: string; kind: SauceKind; d: string; width?: number }) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={shade(c, 0.2)} strokeWidth={width + 1} opacity={0.35} transform="translate(1 2)" />
      <path d={d} stroke={c} strokeWidth={width} />
      <path d={d} stroke={kind === 'glaze' ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.35)'} strokeWidth={1.6} transform="translate(-1 -2)" />
      {kind === 'herby' && <path d={d} stroke="#3F7A3A" strokeWidth={2.4} strokeDasharray="0.1 6" />}
      {kind === 'chunky' && <path d={d} stroke="#C93C2E" strokeWidth={3.2} strokeDasharray="0.1 7" />}
    </g>
  )
}

// ---------------------------------------------------------------------------
// Kartenbild

/** Freigestellte Mini-Illustration eines Bausteins für die Auswahlkarten. */
export function BlockArt({ block, className = '' }: { block: BuildingBlock; className?: string }) {
  const art = artFor(block)
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <ellipse cx={32} cy={55} rx={23} ry={4.5} fill={SH} />
      {art.sauce ? (
        <g>
          <ellipse cx={32} cy={38} rx={26} ry={16} fill="#FFFFFF" stroke="#E5DED3" strokeWidth={1} />
          <ellipse cx={32} cy={36} rx={21} ry={11.5} fill="#F6F1E8" />
          <SaucePool color={block.color} kind={art.sauce} cx={32} cy={36} rx={18} ry={9} />
        </g>
      ) : art.piece === 'noodle' || art.piece === 'soba' ? (
        <NoodleNest kind={art.piece} color={block.color} cx={32} cy={36} radius={14} scale={1} />
      ) : art.piece ? (
        <PieceCluster
          kind={art.piece}
          color={block.color}
          cx={32}
          cy={34}
          radius={art.piece === 'salmon' || art.piece === 'wrap' ? 0 : POURABLE.includes(art.piece) ? 20 : 16}
          count={DENSITY[art.piece].card}
          scale={art.piece === 'salmon' || art.piece === 'wrap' ? 1.6 : POURABLE.includes(art.piece) ? 1.15 : 1.2}
          seed={block.id.length}
        />
      ) : null}
    </svg>
  )
}

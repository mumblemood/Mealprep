import { Check } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Recipe } from '../../../types'
import type { Facet } from '../../../lib/recipeFilter'
import { CUISINES } from '../../../lib/recipeTags'
import { recipeImageSrc } from '../../../lib/recipeImages'
import { SCROLL_ROW, useDragScroll } from '../../../components/ui/useDragScroll'

const TINT = new Map(CUISINES.map((c) => [`tag:${c.tag}`, c.tint]))

/**
 * Küchen-Kacheln wie in Liefer-Apps: rundes Mini-Bild (ein eigenes Rezept
 * dieser Küche), Symbol als Plakette, Name und Trefferzahl. Mehrfachauswahl.
 */
export function CuisineRail({
  cuisines,
  previews,
  counts,
  active,
  onToggle,
  onClear,
}: {
  cuisines: Facet[]
  previews: ReadonlyMap<string, Recipe>
  counts: ReadonlyMap<string, number>
  active: readonly string[]
  onToggle: (key: string) => void
  onClear: () => void
}) {
  const railUl = useDragScroll<HTMLUListElement>()
  const anyActive = cuisines.some((c) => active.includes(c.key))
  return (
    <nav aria-label="Küchen" className="-mx-4 mb-3">
      <ul ref={railUl} className={`${SCROLL_ROW} flex gap-1 px-4 pb-1 pt-1`}>
        <li>
          <Tile label="Alle" sub="Küchen" active={!anyActive} onClick={onClear}>
            <span className="grid size-full place-items-center bg-olive text-2xl" aria-hidden>🍽️</span>
          </Tile>
        </li>
        {cuisines.map((c) => (
          <li key={c.key}>
            <CuisineTile facet={c} preview={previews.get(c.key)} count={counts.get(c.key) ?? 0} active={active.includes(c.key)} onToggle={() => onToggle(c.key)} />
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Kachel mit Mini-Bild; ohne Bild oder wenn es nicht lädt: Symbol auf Küchenfarbe. */
function CuisineTile({ facet, preview, count, active, onToggle }: { facet: Facet; preview?: Recipe; count: number; active: boolean; onToggle: () => void }) {
  const src = preview ? recipeImageSrc(preview) : undefined
  const [failed, setFailed] = useState<string | undefined>()
  const photo = !!src && failed !== src
  return (
    <Tile label={facet.label} sub={String(count)} active={active} disabled={!active && count === 0} onClick={onToggle} emoji={photo ? facet.emoji : undefined}>
      {photo ? (
        <img src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(src)} className="size-full bg-chalk-200 object-cover" />
      ) : (
        <span className="grid size-full place-items-center text-3xl" style={{ background: TINT.get(facet.key) }} aria-hidden>
          {facet.emoji}
        </span>
      )}
    </Tile>
  )
}

function Tile({
  label,
  sub,
  active,
  disabled = false,
  emoji,
  onClick,
  children,
}: {
  label: string
  sub: string
  active: boolean
  disabled?: boolean
  emoji?: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className="group flex w-[5.25rem] flex-col items-center gap-1 rounded-2xl px-0.5 py-1 text-center transition-opacity disabled:opacity-35"
    >
      <span className="relative">
        <span
          className={`block size-16 overflow-hidden rounded-full ring-inset transition-shadow ${
            active ? 'ring-[3px] ring-terra' : 'ring-1 ring-chalk-300 group-hover:ring-olive-500'
          }`}
        >
          {children}
        </span>
        {emoji && (
          <span aria-hidden className="absolute -bottom-0.5 -right-1 grid size-7 place-items-center rounded-full bg-white text-base shadow-sm ring-1 ring-chalk-300">
            {emoji}
          </span>
        )}
        {active && (
          <span aria-hidden className="absolute -left-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-terra text-white">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        )}
      </span>
      <span lang="de" className={`line-clamp-2 w-full hyphens-auto break-words text-xs leading-tight ${active ? 'font-semibold text-olive' : 'font-medium text-olive-700'}`}>{label}</span>
      <span className="text-[11px] leading-none text-olive-500">{sub}</span>
    </button>
  )
}

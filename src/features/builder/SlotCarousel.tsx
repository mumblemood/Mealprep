import { useEffect, useRef } from 'react'
import { ArrowLeftRight, BookOpen, Leaf, Package, Pencil, Plus, UserRound } from 'lucide-react'
import { navigate } from '../../lib/useHashRoute'
import { SLOT_LABELS, type BuildingBlock, type Slot } from '../../types'
import { scaledPortion } from '../../lib/combo'
import { isCustomBlockId } from '../../lib/customBlocks'
import { BlockArt } from './blockArt'

export interface CarouselCard {
  block: BuildingBlock
  /** Match-Score, wenn dieser Baustein gewählt würde. */
  score: number
  /** Bester Baustein für den gewählten Fokus. */
  top: boolean
  inStock: boolean
  /** Rezept, das zeigt, wie der Baustein zubereitet wird. */
  recipeId?: string
}

interface Props {
  slot: Slot
  cards: CarouselCard[]
  selectedId?: string
  servings: number
  optional?: boolean
  onSelect: (id: string | undefined) => void
  onSwap: () => void
  /** Eigenen Baustein für diesen Slot anlegen. */
  onCreate?: () => void
  /** Eigenen Baustein bearbeiten. */
  onEdit?: (block: BuildingBlock) => void
}

const METHOD_HINT: Record<BuildingBlock['method'], string> = {
  raw: 'roh',
  boil: 'kochen',
  steep: 'quellen',
  pan: 'Pfanne',
  oven: 'Ofen',
}

/** Horizontales Slot-Karussell: wischen, antippen, einrasten. */
export function SlotCarousel({ slot, cards, selectedId, servings, optional, onSelect, onSwap, onCreate, onEdit }: Props) {
  const selectedCard = cards.find((c) => c.block.id === selectedId)
  const selected = selectedCard?.block
  const rail = useRef<HTMLDivElement>(null)
  // Gewählte Karte ins Bild holen (z. B. nach „Zufallsteller“), ohne die Seite vertikal zu verschieben.
  useEffect(() => {
    const el = rail.current
    const card = el?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!el || !card) return
    const box = el.getBoundingClientRect()
    const r = card.getBoundingClientRect()
    if (r.left < box.left || r.right > box.right) el.scrollTo?.({ left: Math.max(0, el.scrollLeft + r.left - box.left - 16), behavior: 'smooth' })
  }, [selectedId])
  return (
    <section aria-label={SLOT_LABELS[slot]} className="animate-rise">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex min-w-0 flex-wrap items-baseline gap-x-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-olive-500">{SLOT_LABELS[slot]}</span>
          {selected ? (
            <span className="min-w-0 font-display text-lg leading-tight [overflow-wrap:anywhere]">{selected.name}</span>
          ) : (
            <span className="text-sm text-olive-500">{optional ? 'optional' : 'noch wählen'}</span>
          )}
        </h3>
        {selected && (
          <div className="flex shrink-0 items-center">
            {onEdit && isCustomBlockId(selected.id) && (
              <button
                type="button"
                onClick={() => onEdit(selected)}
                aria-label={`${selected.name} bearbeiten`}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-olive-700 hover:bg-chalk-200"
              >
                <Pencil className="size-4" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={onSwap}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium text-terra-600 hover:bg-terra-50"
            >
              <ArrowLeftRight className="size-4" aria-hidden /> Tauschen
            </button>
          </div>
        )}
      </div>
      <div ref={rail} className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 pt-1" role="listbox" aria-label={`${SLOT_LABELS[slot]} wählen`}>
        {optional && (
          <button
            type="button"
            role="option"
            aria-selected={!selectedId}
            onClick={() => onSelect(undefined)}
            className={`flex w-24 shrink-0 snap-start flex-col items-center justify-center rounded-2xl p-3 text-sm ${
              !selectedId ? 'bg-white ring-2 ring-inset ring-terra' : 'bg-chalk-200/60 text-olive-500 ring-1 ring-inset ring-chalk-300'
            }`}
          >
            Ohne
          </button>
        )}
        {cards.map(({ block, score, top, inStock, recipeId }) => {
          const active = block.id === selectedId
          return (
            <div
              key={block.id}
              role="none"
              className={`flex w-40 shrink-0 snap-start flex-col rounded-2xl bg-white ${
                active ? 'shadow-[0_6px_20px_-8px_rgba(224,109,83,.55)] ring-2 ring-inset ring-terra' : 'ring-1 ring-inset ring-chalk-300'
              }`}
            >
              <button
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => onSelect(block.id)}
                className={`group relative flex flex-1 flex-col rounded-2xl p-3 text-left transition-transform active:scale-[0.97] ${recipeId ? 'pb-1' : ''}`}
              >
                <span className="flex items-start justify-between">
                  <BlockArt block={block} className={`-ml-1 -mt-1 size-[72px] transition-transform duration-300 ${active ? 'scale-110 -rotate-3' : 'group-hover:scale-105'}`} />
                  {!active && score > 0 && (
                    <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${score >= 80 ? 'bg-citrus/70' : score >= 60 ? 'bg-citrus-50' : 'bg-terra-50 text-terra-600'}`}>
                      {score} %
                    </span>
                  )}
                </span>
                <span className="mt-2 font-display text-[17px] leading-tight">{block.name}</span>
                <span className="mt-0.5 line-clamp-2 text-xs text-olive-500">{block.tagline}</span>
                <span className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-2 text-[11px] tabular-nums text-olive-700">
                  {/* Eigene Bausteine ohne Nährwerte/Kosten zeigen keine Nullen */}
                  {block.nutrition.kcal > 0 && <span>{block.nutrition.kcal} kcal</span>}
                  {block.nutrition.protein > 0 && <span>{block.nutrition.protein} g P</span>}
                  {block.costPerPortion > 0 && <span>{block.costPerPortion.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' })}</span>}
                </span>
                <span className="mt-1 flex flex-wrap gap-1 text-[10px] font-medium">
                  {active && <span className="rounded bg-chalk-200 px-1.5 py-0.5">{scaledPortion(block, servings)}</span>}
                  <span className="rounded bg-chalk-200 px-1.5 py-0.5">
                    {METHOD_HINT[block.method]}
                    {block.cookMinutes > 0 ? ` · ${block.cookMinutes} Min.` : ''}
                  </span>
                  {block.diet === 'vegan' && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-[#E7F0E3] px-1.5 py-0.5 text-[#2F6B3A]">
                      <Leaf className="size-3" aria-hidden /> vegan
                    </span>
                  )}
                  {isCustomBlockId(block.id) && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-chalk-200 px-1.5 py-0.5" title="Eigener Baustein">
                      <UserRound className="size-3" aria-hidden /> eigener
                    </span>
                  )}
                  {top && <span className="rounded bg-citrus px-1.5 py-0.5">Top-Fokus</span>}
                  {inStock && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-olive px-1.5 py-0.5 text-chalk">
                      <Package className="size-3" aria-hidden /> Vorrat
                    </span>
                  )}
                </span>
              </button>
              {recipeId && (
                <button
                  type="button"
                  onClick={() => navigate('recipes', recipeId)}
                  aria-label={`Rezept für ${block.name}`}
                  className="mx-2 mb-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-chalk-200/70 text-sm font-medium text-olive-700 hover:bg-chalk-200"
                >
                  <BookOpen className="size-4" aria-hidden /> Rezept
                </button>
              )}
            </div>
          )
        })}
        {onCreate && (
          <button
            type="button"
            onClick={onCreate}
            className="flex w-32 shrink-0 snap-start flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-chalk-300 p-3 text-center text-sm font-medium text-olive-700 hover:bg-chalk-200/60"
          >
            <Plus className="size-6" aria-hidden />
            Eigener Baustein
          </button>
        )}
      </div>
    </section>
  )
}

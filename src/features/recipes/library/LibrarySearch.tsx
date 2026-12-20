import { useId, useState, type KeyboardEvent } from 'react'
import { Search, X } from 'lucide-react'
import { GROUP_LABELS, type Facet } from '../../../lib/recipeFilter'

/**
 * Suchfeld, das beim Tippen passende Tags vorschlägt („ind“ → Indisch).
 * Ein Vorschlag wird mit Tipp oder Enter zum Filter; sonst sucht der Text
 * in Namen, Zutaten und Beschreibung.
 */
export function LibrarySearch({
  query,
  onQuery,
  suggestions,
  counts,
  onPick,
}: {
  query: string
  onQuery: (q: string) => void
  suggestions: Facet[]
  counts: ReadonlyMap<string, number>
  onPick: (key: string) => void
}) {
  const listId = useId()
  const [focused, setFocused] = useState(false)
  const [highlight, setHighlight] = useState(0)
  const open = focused && suggestions.length > 0
  const current = Math.min(highlight, suggestions.length - 1)

  const pick = (f: Facet | undefined) => {
    if (!f) return
    onPick(f.key)
    setHighlight(0)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlight((h) => (h + 1) % suggestions.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlight((h) => (h - 1 + suggestions.length) % suggestions.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      pick(suggestions[current])
    } else if (e.key === 'Escape') {
      setFocused(false)
    }
  }

  return (
    <div className="relative mb-3">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-olive-500" aria-hidden />
      <input
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${listId}-${current}` : undefined}
        aria-label="Rezepte durchsuchen"
        value={query}
        onChange={(e) => {
          onQuery(e.target.value)
          setHighlight(0)
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
        placeholder="Gericht, Zutat oder Küche"
        className="min-h-12 w-full rounded-2xl bg-white pl-11 pr-11 text-base text-olive outline-none ring-1 ring-inset ring-chalk-300 placeholder:text-olive-500 focus:ring-2 focus:ring-olive [&::-webkit-search-cancel-button]:hidden"
      />
      {query && (
        <button
          type="button"
          aria-label="Suche leeren"
          onClick={() => onQuery('')}
          className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-olive-500 hover:text-olive"
        >
          <X className="size-5" />
        </button>
      )}
      {open && (
        <ul id={listId} role="listbox" aria-label="Passende Filter" className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-2xl bg-white py-1 shadow-lg ring-1 ring-chalk-300">
          {suggestions.map((f, i) => (
            <li
              key={f.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === current}
              // mousedown statt click: sonst schließt das Blur die Liste vor dem Tipp
              onMouseDown={(e) => {
                e.preventDefault()
                pick(f)
              }}
              className={`flex min-h-11 cursor-pointer items-center gap-3 px-4 ${i === current ? 'bg-chalk-200' : ''}`}
            >
              <span aria-hidden className="text-lg">{f.emoji}</span>
              <span className="flex-1">
                <span className="font-medium">{f.label}</span>
                <span className="ml-2 text-xs text-olive-500">{GROUP_LABELS[f.group]}</span>
              </span>
              <span className="text-sm tabular-nums text-olive-500">{counts.get(f.key) ?? 0}</span>
              <span className="text-xs font-medium text-terra-600">Filtern</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

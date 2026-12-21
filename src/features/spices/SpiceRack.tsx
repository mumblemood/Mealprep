import { useMemo, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, Plus, ShoppingCart, Sparkles, Trash2 } from 'lucide-react'
import { SPICE_STOCK_LABELS, type Spice, type SpiceStock } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { Field, TextInput } from '../../components/ui/Field'
import { Sheet } from '../../components/ui/Sheet'
import { addRestockToShopping, addSpices, deleteSpice, editSpice, listSpices, setSpiceStock } from '../../db/spices'
import { COMMON_SPICES, groupSpicesByLetter, nextSpiceStock, spiceKey, spicesToRestock } from '../../lib/spices'

const STOCK_STYLE: Record<SpiceStock, string> = {
  full: 'bg-sage text-olive ring-sage-300',
  low: 'bg-amber-50 text-amber-900 ring-amber-200',
  empty: 'bg-terra-50 text-terra-600 ring-terra/30',
}

/** Gewürzregal: eigene Gewürze eintragen, alphabetisch wie im Supermarkt, Füllstand per Antippen. */
export function SpiceRack() {
  const spices = useLiveQuery(() => listSpices(), [])
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [flash, setFlash] = useState<string | null>(null)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [editing, setEditing] = useState<Spice | null>(null)

  const list = useMemo(() => spices ?? [], [spices])
  const filtered = useMemo(() => {
    const q = spiceKey(query)
    return q ? list.filter((s) => spiceKey(`${s.name} ${s.note ?? ''}`).includes(q)) : list
  }, [list, query])
  const shelves = useMemo(() => groupSpicesByLetter(filtered), [filtered])
  const restock = useMemo(() => spicesToRestock(list), [list])
  const suggestions = useMemo(() => {
    const have = new Set(list.map((s) => spiceKey(s.name)))
    return COMMON_SPICES.filter((n) => !have.has(spiceKey(n)))
  }, [list])

  const add = async (text: string) => {
    const { added, existing } = await addSpices(text)
    const parts: string[] = []
    if (added.length) parts.push(`${added.map((s) => s.name).join(', ')} ins Regal gestellt.`)
    if (existing.length) parts.push(`${existing.join(', ')} ${existing.length === 1 ? 'steht' : 'stehen'} schon im Regal.`)
    setFlash(parts.join(' ') || null)
    return added.length > 0
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!input.trim()) return
    await add(input)
    setInput('')
  }

  const toShopping = async () => {
    const names = await addRestockToShopping()
    setFlash(names.length ? `${names.join(', ')} auf die Einkaufsliste gesetzt.` : 'Steht schon alles auf der Einkaufsliste.')
  }

  const jump = (letter: string) => document.getElementById(`gewuerz-${letter}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <section aria-label="Gewürzregal">
      <form onSubmit={onSubmit} className="mb-3 flex gap-2">
        <TextInput
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Gewürz eintragen, z. B. Kurkuma, Zimt"
          aria-label="Gewürz eintragen"
          enterKeyHint="done"
        />
        <Button type="submit" disabled={!input.trim()} className="shrink-0">
          <Plus className="size-4" /> Eintragen
        </Button>
      </form>

      {flash && (
        <p role="status" className="mb-3 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-900 ring-1 ring-green-200">
          {flash}
        </p>
      )}

      {suggestions.length > 0 && (
        <div className="mb-3">
          <button type="button" onClick={() => setShowSuggestions((v) => !v)} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-olive-700" aria-expanded={showSuggestions}>
            <Sparkles className="size-4" aria-hidden /> {showSuggestions ? 'Vorschläge ausblenden' : 'Häufige Gewürze vorschlagen'}
          </button>
          {showSuggestions && (
            <div className="mt-1 flex flex-wrap gap-2">
              {suggestions.map((name) => (
                <button key={name} type="button" className={chipClass(false, 'sm')} onClick={() => void add(name)}>
                  <Plus className="size-3" aria-hidden /> {name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {restock.length > 0 && (
        <section className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-3" aria-label="Nachkaufen">
          <p className="text-sm text-amber-900">
            <span className="font-semibold">Nachkaufen:</span> {restock.map((s) => s.name).join(', ')}
          </p>
          <Button variant="secondary" className="mt-2" onClick={() => void toShopping()}>
            <ShoppingCart className="size-4" /> Auf die Einkaufsliste
          </Button>
        </section>
      )}

      {list.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
          Noch keine Gewürze eingetragen. Trag oben ein, was in deinem Regal steht – mehrere mit Komma getrennt.
        </p>
      ) : (
        <>
          {list.length > 8 && (
            <TextInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Im Regal suchen" aria-label="Im Regal suchen" className="mb-2" type="search" />
          )}
          {shelves.length > 1 && (
            <nav aria-label="Zum Buchstaben springen" className="mb-3 flex flex-wrap gap-1">
              {shelves.map(({ letter }) => (
                <button key={letter} type="button" onClick={() => jump(letter)} className="inline-flex size-11 items-center justify-center rounded-lg bg-white text-sm font-bold text-olive ring-1 ring-inset ring-chalk-300 hover:bg-chalk-200">
                  {letter}
                </button>
              ))}
            </nav>
          )}
          {shelves.length === 0 ? (
            <p className="text-stone-500">Kein Gewürz passt zur Suche.</p>
          ) : (
            <div className="space-y-3">
              {shelves.map(({ letter, spices: row }) => (
                <section key={letter} id={`gewuerz-${letter}`} aria-label={`Buchstabe ${letter}`} className="scroll-mt-20 rounded-2xl bg-white ring-1 ring-chalk-300">
                  <h3 className="rounded-t-2xl bg-chalk-200 px-3 py-1 font-display text-lg font-bold text-olive">{letter}</h3>
                  <ul className="divide-y divide-chalk-200">
                    {row.map((s) => (
                      <li key={s.id} className="flex items-center gap-2 px-3 py-1">
                        <div className="min-w-0 flex-1">
                          <p className={`font-medium ${s.stock === 'empty' ? 'text-olive-500 line-through' : 'text-olive'}`}>{s.name}</p>
                          {s.note && <p className="truncate text-xs text-olive-500">{s.note}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => void setSpiceStock(s.id, nextSpiceStock(s.stock))}
                          aria-label={`${s.name}: ${SPICE_STOCK_LABELS[s.stock]} – antippen zum Ändern`}
                          className={`min-h-11 min-w-24 rounded-full px-3 text-xs font-semibold ring-1 ring-inset ${STOCK_STYLE[s.stock]}`}
                        >
                          {SPICE_STOCK_LABELS[s.stock]}
                        </button>
                        <IconButton label={`${s.name} bearbeiten`} onClick={() => setEditing(s)}>
                          <Pencil className="size-4" />
                        </IconButton>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
          <p className="mt-3 text-center text-xs text-olive-500">
            {list.length} {list.length === 1 ? 'Gewürz' : 'Gewürze'} im Regal · Füllstand antippen: Da → Fast leer → Leer
          </p>
        </>
      )}

      {editing && <SpiceEditSheet spice={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function SpiceEditSheet({ spice, onClose }: { spice: Spice; onClose: () => void }) {
  const [name, setName] = useState(spice.name)
  const [note, setNote] = useState(spice.note ?? '')
  const [error, setError] = useState<string | null>(null)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (await editSpice(spice.id, { name, note })) onClose()
    else setError(name.trim() ? 'Ein Gewürz mit diesem Namen steht schon im Regal.' : 'Bitte einen Namen eingeben.')
  }

  const remove = async () => {
    await deleteSpice(spice.id)
    onClose()
  }

  return (
    <Sheet title="Gewürz bearbeiten" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <Field label="Name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <Field label="Notiz (optional)">
          <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="z. B. gemahlen, ganze Saat, Nachfüllbeutel" />
        </Field>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-between gap-2">
          <Button variant="danger" onClick={() => void remove()}>
            <Trash2 className="size-4" /> Aus dem Regal
          </Button>
          <Button type="submit">Speichern</Button>
        </div>
      </form>
    </Sheet>
  )
}

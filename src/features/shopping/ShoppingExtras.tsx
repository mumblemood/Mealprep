import { useEffect, useId, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, Check, ImagePlus, Loader2, Pencil, Plus, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { ShoppingExtra } from '../../types'
import { Button, IconButton } from '../../components/ui/Button'
import { TextInput } from '../../components/ui/Field'
import { addShoppingPhoto, addShoppingTexts, deleteShoppingExtras, editShoppingExtra, listShoppingExtras, updateShoppingExtra } from '../../db/shoppingExtras'
import { parseAmount, SHOPPING_UNITS } from '../../lib/shoppingEdits'
import { displayQuantity } from '../../lib/shoppingList'
import { formatAmount } from '../recipes/listUtils'
import { ShoppingItemEditor } from './ShoppingItemEditor'
import { imageFileToDataUrl } from '../../lib/imageFile'
import { usePhotoInput } from '../../components/ui/usePhotoInput'

/**
 * Eigene Artikel und Fotos handgeschriebener Zettel – unabhängig vom Wochenplan.
 * Bleiben stehen, bis sie abgehakt und entfernt werden.
 */
export function ShoppingExtras() {
  const extras = useLiveQuery(() => listShoppingExtras(), [])
  const unitsId = useId()
  const [text, setText] = useState('')
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [viewing, setViewing] = useState<ShoppingExtra | null>(null)

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || amountInvalid) return
    const n = parseAmount(amount)
    await addShoppingTexts(text, undefined, n !== undefined ? { amount: n, unit } : undefined)
    setText('')
    setAmount('')
    setUnit('')
  }

  const onPhoto = async (file: File) => {
    setError(null)
    setBusy(true)
    try {
      // Größer als Rezeptbilder, damit Handschrift lesbar bleibt
      await addShoppingPhoto(await imageFileToDataUrl(file, 1600, 0.8))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Foto konnte nicht gelesen werden.')
    } finally {
      setBusy(false)
    }
  }

  const amountInvalid = amount.trim() !== '' && parseAmount(amount) === undefined
  const photo = usePhotoInput((f) => void onPhoto(f), 'Einkaufszettel')
  const items = extras ?? []
  const done = items.filter((e) => e.checked)

  return (
    <section aria-labelledby="extras-title" className="mb-5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 id="extras-title" className="text-sm font-semibold uppercase tracking-wide text-stone-500">
          Eigene Artikel {items.length > 0 && <span className="font-normal">({items.length - done.length})</span>}
        </h3>
        {done.length > 0 && (
          <Button variant="ghost" className="text-sm" onClick={() => void deleteShoppingExtras(done.map((e) => e.id))}>
            <Trash2 className="size-4" aria-hidden /> Erledigte entfernen
          </Button>
        )}
      </div>

      <form onSubmit={(e) => void add(e)} className="mb-2 space-y-2">
        <TextInput
          aria-label="Eigenen Artikel hinzufügen"
          placeholder="z. B. Spülmittel, 2 Zitronen, 500 g Hack …"
          value={text}
          onChange={(e) => setText(e.target.value)}
          enterKeyHint="done"
        />
        <div className="flex gap-2">
          <div className="w-20 flex-none">
            <TextInput
              aria-label="Menge"
              placeholder="Menge"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={amountInvalid || undefined}
            />
          </div>
          <div className="min-w-0 flex-1">
            <TextInput aria-label="Einheit" placeholder="Einheit" list={unitsId} value={unit} onChange={(e) => setUnit(e.target.value)} />
          </div>
          <datalist id={unitsId}>
            {SHOPPING_UNITS.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
          <IconButton label="Artikel hinzufügen" type="submit" disabled={!text.trim() || amountInvalid} className="bg-olive text-chalk hover:bg-olive-700">
            <Plus className="size-5" />
          </IconButton>
          <IconButton
            label="Einkaufszettel mit der Kamera fotografieren"
            onClick={photo.openCamera}
            disabled={busy}
            className="bg-white ring-1 ring-inset ring-stone-300"
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
          </IconButton>
          <IconButton
            label="Foto eines Einkaufszettels aus der Bibliothek wählen"
            onClick={photo.openLibrary}
            disabled={busy}
            className="bg-white ring-1 ring-inset ring-stone-300"
          >
            <ImagePlus className="size-5" />
          </IconButton>
        </div>
        {amountInvalid && <p className="text-sm text-red-700">Menge bitte als Zahl angeben, z. B. 1,5.</p>}
      </form>
      {photo.inputs}
      {error && (
        <p role="alert" className="mb-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {items.length > 0 && (
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white">
          {items.map((item) =>
            editing === item.id ? (
              <li key={item.id}>
                <ShoppingItemEditor
                  initial={{
                    name: item.text,
                    ...(item.amount !== undefined ? { amount: item.amount } : {}),
                    unit: item.unit ?? '',
                  }}
                  nameLabel={item.photo ? 'Beschriftung' : 'Artikel'}
                  onCancel={() => setEditing(null)}
                  onSave={(d) => {
                    void editShoppingExtra(item.id, {
                      text: d.name,
                      ...(d.amount !== undefined ? { amount: d.amount, unit: d.unit } : {}),
                    })
                    setEditing(null)
                  }}
                />
              </li>
            ) : (
              <ExtraRow key={item.id} item={item} onOpen={() => setViewing(item)} onEdit={() => setEditing(item.id)} />
            ),
          )}
        </ul>
      )}

      {viewing?.photo && <PhotoViewer item={viewing} onClose={() => setViewing(null)} />}
    </section>
  )
}

function ExtraRow({ item, onOpen, onEdit }: { item: ShoppingExtra; onOpen: () => void; onEdit: () => void }) {
  const toggle = () => void updateShoppingExtra(item.id, { checked: !item.checked })
  const label = item.photo ? item.text || 'Einkaufszettel (Foto)' : item.text
  const q = item.amount !== undefined ? displayQuantity(item.amount, item.unit ?? '') : null
  const qty = q ? `${formatAmount(q.amount)} ${q.unit}`.trim() : ''
  return (
    <li className="flex items-center gap-1 pr-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={item.checked}
        aria-label={label}
        onClick={toggle}
        className="flex min-h-14 shrink-0 items-center pl-3 pr-2"
      >
        <span
          className={`flex size-7 items-center justify-center rounded-lg border-2 ${item.checked ? 'border-green-700 bg-green-700 text-white' : 'border-stone-300'}`}
        >
          {item.checked && <Check className="size-4" />}
        </span>
      </button>
      {item.photo ? (
        <button type="button" onClick={onOpen} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left">
          <img src={item.photo} alt="" className={`size-14 shrink-0 rounded-lg object-cover ring-1 ring-stone-200 ${item.checked ? 'opacity-40' : ''}`} />
          <span className={`min-w-0 ${item.checked ? 'text-stone-400 line-through' : ''}`}>
            <span className="block font-medium">{label}</span>
            <span className="block text-xs text-stone-500">Antippen zum Vergrößern</span>
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={toggle}
          tabIndex={-1}
          className={`flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left ${item.checked ? 'text-stone-400 line-through' : ''}`}
        >
          <span className="min-w-0 flex-1 font-medium">{item.text}</span>
          {qty && <span className={`shrink-0 tabular-nums ${item.checked ? 'text-stone-400' : 'text-stone-700'}`}>{qty}</span>}
        </button>
      )}
      <IconButton label={`${label} bearbeiten`} onClick={onEdit} className="text-stone-400">
        <Pencil className="size-4" />
      </IconButton>
      <IconButton label={`${label} entfernen`} onClick={() => void deleteShoppingExtras([item.id])} className="text-stone-400">
        <X className="size-5" />
      </IconButton>
    </li>
  )
}

/** Vollbild-Ansicht des Zettels; Lupe schaltet zwischen „ganz sehen“ und „lesen“ um, Zwei-Finger-Zoom geht zusätzlich. */
function PhotoViewer({ item, onClose }: { item: ShoppingExtra; onClose: () => void }) {
  const [zoom, setZoom] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label="Einkaufszettel" className="fixed inset-0 z-50 flex flex-col bg-black/90">
      <div className="flex items-center justify-between gap-2 p-2 text-white">
        <span className="truncate px-2 text-sm">{item.text || 'Einkaufszettel'}</span>
        <div className="flex gap-1">
          <IconButton label={zoom ? 'Ganz anzeigen' : 'Vergrößern'} onClick={() => setZoom((z) => !z)} className="text-white hover:bg-white/10">
            {zoom ? <ZoomOut className="size-5" /> : <ZoomIn className="size-5" />}
          </IconButton>
          <IconButton label="Schließen" onClick={onClose} className="text-white hover:bg-white/10">
            <X className="size-6" />
          </IconButton>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <img
          src={item.photo}
          alt="Foto des Einkaufszettels"
          onClick={() => setZoom((z) => !z)}
          className={zoom ? 'max-w-none' : 'mx-auto h-full w-full object-contain'}
          style={zoom ? { width: '220%' } : undefined}
        />
      </div>
    </div>
  )
}

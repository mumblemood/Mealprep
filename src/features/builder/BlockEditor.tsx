import { useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, Trash2 } from 'lucide-react'
import { db, deleteCustomBlock, saveCustomBlock } from '../../db'
import { Button, IconButton } from '../../components/ui/Button'
import { chipClass } from '../../components/ui/Chip'
import { Field, NumberInput, Select, TextArea, TextInput } from '../../components/ui/Field'
import { Sheet } from '../../components/ui/Sheet'
import {
  ALLERGEN_LABELS,
  COOK_METHOD_LABELS,
  CUISINES,
  CUISINE_LABELS,
  FORMAT_LABELS,
  MODULE_DIET_LABELS,
  PIECE_KINDS,
  PIECE_LABELS,
  SAUCE_KINDS,
  SAUCE_LABELS,
  SHOPPING_CATEGORIES,
  SLOTS,
  SLOT_LABELS,
  TASTE_LABELS,
  type Allergen,
  type CookMethod,
  type CustomBlock,
  type DishFormat,
  type ModuleDiet,
  type Nutrition,
  type ShoppingCategory,
  type Slot,
  type Taste,
} from '../../types'
import { BLOCK_COLORS, artForSlot, defaultCategoryForSlot, emptyBlockDraft, validateBlockDraft, type BlockDraft } from '../../lib/customBlocks'
import { BlockArt } from './blockArt'

export type BlockEditorValue = BlockDraft & { id?: string }

const toggle = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item])

function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium text-stone-600">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  )
}

/**
 * Formular für eigene Bausteine der Bauküche: Slot, Name, Grafik und Farbe,
 * Ernährung, Zubereitung; Nährwerte, Kosten, Allergene, Einkaufszutaten und
 * Rezept unter „Mehr Angaben“.
 */
export function BlockEditor({
  initial,
  title,
  onClose,
  onSaved,
}: {
  initial: BlockEditorValue
  title?: string
  onClose: () => void
  onSaved?: (block: CustomBlock) => void
}) {
  const [d, setD] = useState<BlockEditorValue>(initial)
  const [errors, setErrors] = useState<string[]>([])
  const [confirmDelete, setConfirmDelete] = useState(false)
  const recipes = useLiveQuery(async () => (await db.recipes.toArray()).filter((r) => !r.deletedAt).sort((a, b) => a.name.localeCompare(b.name, 'de')), [], [])
  const set = (patch: Partial<BlockEditorValue>) => setD((x) => ({ ...x, ...patch }))
  const setNutrition = (key: keyof Nutrition, value: number) => setD((x) => ({ ...x, nutrition: { ...x.nutrition, [key]: value } }))

  const changeSlot = (slot: Slot) => {
    if (slot === d.slot) return
    const defaults = emptyBlockDraft(slot)
    set({ slot, art: defaults.art, satiety: defaults.satiety, format: defaults.format })
  }

  const save = async () => {
    const problems = validateBlockDraft(d)
    setErrors(problems)
    if (problems.length) return
    const block = await saveCustomBlock(d)
    onSaved?.(block)
    onClose()
  }

  const remove = async () => {
    if (!d.id) return
    await deleteCustomBlock(d.id)
    onClose()
  }

  const art = artForSlot(d.slot, d.art)
  const previewBlock = { ...d, id: d.id ?? 'neu', art }
  const ingredients = d.ingredients

  return (
    <Sheet title={title ?? (d.id ? 'Baustein bearbeiten' : 'Eigener Baustein')} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="flex items-center gap-3">
          <BlockArt block={previewBlock} className="size-20 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <Field label="Name">
              <TextInput value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="z. B. Ofen-Kürbis" autoFocus={!d.name} />
            </Field>
          </div>
        </div>
        <Field label="Kurzbeschreibung">
          <TextInput value={d.tagline} onChange={(e) => set({ tagline: e.target.value })} placeholder="z. B. Süßlich, röstig" />
        </Field>

        <ChipRow label="Slot">
          {SLOTS.map((s) => (
            <button key={s} type="button" aria-pressed={d.slot === s} className={chipClass(d.slot === s, 'sm')} onClick={() => changeSlot(s)}>
              {SLOT_LABELS[s]}
            </button>
          ))}
        </ChipRow>

        <fieldset>
          <legend className="mb-1 text-sm font-medium text-stone-600">Grafik</legend>
          <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-8" role="radiogroup" aria-label="Grafik">
            {d.slot === 'sauce'
              ? SAUCE_KINDS.map((k) => (
                  <ArtOption key={k} label={SAUCE_LABELS[k]} active={art.sauce === k} onClick={() => set({ art: { sauce: k } })}>
                    <BlockArt block={{ ...previewBlock, art: { sauce: k } }} className="size-11" />
                  </ArtOption>
                ))
              : PIECE_KINDS.map((k) => (
                  <ArtOption key={k} label={PIECE_LABELS[k]} active={art.piece === k} onClick={() => set({ art: { piece: k } })}>
                    <BlockArt block={{ ...previewBlock, art: { piece: k } }} className="size-11" />
                  </ArtOption>
                ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm font-medium text-stone-600">Farbe</legend>
          <div className="flex flex-wrap items-center gap-1.5">
            {BLOCK_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Farbe ${c}`}
                aria-pressed={d.color.toLowerCase() === c.toLowerCase()}
                onClick={() => set({ color: c })}
                className={`size-9 rounded-full ring-inset ${d.color.toLowerCase() === c.toLowerCase() ? 'ring-4 ring-olive' : 'ring-1 ring-chalk-300'}`}
                style={{ backgroundColor: c }}
              />
            ))}
            <label className="inline-flex min-h-11 items-center gap-1.5 text-sm text-olive-700">
              <input type="color" value={d.color} onChange={(e) => set({ color: e.target.value })} className="size-9 cursor-pointer rounded-full border-0 bg-transparent p-0" />
              Eigene
            </label>
          </div>
        </fieldset>

        <ChipRow label="Ernährung">
          {(Object.keys(MODULE_DIET_LABELS) as ModuleDiet[]).map((diet) => (
            <button key={diet} type="button" aria-pressed={d.diet === diet} className={chipClass(d.diet === diet, 'sm')} onClick={() => set({ diet })}>
              {MODULE_DIET_LABELS[diet]}
            </button>
          ))}
        </ChipRow>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Portion (Menge)">
            <NumberInput min={0} step="any" value={d.portion.amount} onValueChange={(amount) => set({ portion: { ...d.portion, amount } })} />
          </Field>
          <Field label="Einheit">
            <TextInput value={d.portion.unit} onChange={(e) => set({ portion: { ...d.portion, unit: e.target.value } })} placeholder="g, Stk, Portion" />
          </Field>
          <Field label="Zubereitung" className="col-span-2">
            <Select value={d.method} onChange={(e) => set({ method: e.target.value as CookMethod })}>
              {(Object.keys(COOK_METHOD_LABELS) as CookMethod[]).map((m) => (
                <option key={m} value={m}>
                  {COOK_METHOD_LABELS[m]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Aktiv (Min.)">
            <NumberInput min={0} value={d.prepMinutes} onValueChange={(prepMinutes) => set({ prepMinutes })} />
          </Field>
          {d.method !== 'raw' && (
            <Field label="Garzeit (Min.)">
              <NumberInput min={0} value={d.cookMinutes} onValueChange={(cookMinutes) => set({ cookMinutes })} />
            </Field>
          )}
        </div>
        <Field label="Vorbereiten">
          <TextArea rows={2} value={d.prepText} onChange={(e) => set({ prepText: e.target.value })} placeholder="z. B. Kürbis in Spalten schneiden, mit Öl und Salz mischen." />
        </Field>
        {d.method !== 'raw' && (
          <Field label="Garen">
            <TextArea rows={2} value={d.cookText ?? ''} onChange={(e) => set({ cookText: e.target.value })} placeholder="z. B. Bei 220 °C rösten, einmal wenden." />
          </Field>
        )}

        {d.slot === 'base' && (
          <ChipRow label="Darreichung">
            {(Object.keys(FORMAT_LABELS) as DishFormat[]).map((f) => (
              <button key={f} type="button" aria-pressed={d.format === f} className={chipClass(d.format === f, 'sm')} onClick={() => set({ format: f })}>
                {FORMAT_LABELS[f]}
              </button>
            ))}
          </ChipRow>
        )}

        <ChipRow label="Küche">
          {CUISINES.map((c) => (
            <button key={c} type="button" aria-pressed={d.cuisines.includes(c)} className={chipClass(d.cuisines.includes(c), 'sm')} onClick={() => set({ cuisines: toggle(d.cuisines, c) })}>
              {CUISINE_LABELS[c]}
            </button>
          ))}
        </ChipRow>
        <ChipRow label="Geschmack">
          {(Object.keys(TASTE_LABELS) as Taste[]).map((t) => (
            <button key={t} type="button" aria-pressed={d.tastes.includes(t)} className={chipClass(d.tastes.includes(t), 'sm')} onClick={() => set({ tastes: toggle(d.tastes, t) })}>
              {TASTE_LABELS[t]}
            </button>
          ))}
        </ChipRow>

        <details className="rounded-2xl bg-chalk p-3 ring-1 ring-inset ring-chalk-300" open={Boolean(d.recipeId) || undefined}>
          <summary className="min-h-11 cursor-pointer content-center font-medium">Mehr Angaben</summary>
          <div className="mt-3 space-y-4">
            <Field label="Rezept dazu">
              <Select value={d.recipeId ?? ''} onChange={(e) => set({ recipeId: e.target.value || undefined })}>
                <option value="">Kein Rezept</option>
                {recipes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div>
              <p className="mb-1 text-sm font-medium text-stone-600">Pro Portion</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['kcal', 'kcal'],
                    ['protein', 'Protein g'],
                    ['carbs', 'Kohlenh. g'],
                    ['fat', 'Fett g'],
                    ['fiber', 'Ballastst. g'],
                  ] as const
                ).map(([key, label]) => (
                  <Field key={key} label={label}>
                    <NumberInput min={0} step="any" value={d.nutrition[key]} onValueChange={(v) => setNutrition(key, v)} />
                  </Field>
                ))}
                <Field label="Kosten €">
                  <NumberInput min={0} step="0.05" value={d.costPerPortion} onValueChange={(costPerPortion) => set({ costPerPortion })} />
                </Field>
              </div>
            </div>
            <ChipRow label="Allergene">
              {(Object.keys(ALLERGEN_LABELS) as Allergen[]).map((a) => (
                <button key={a} type="button" aria-pressed={d.allergens.includes(a)} className={chipClass(d.allergens.includes(a), 'sm')} onClick={() => set({ allergens: toggle(d.allergens, a) })}>
                  {ALLERGEN_LABELS[a]}
                </button>
              ))}
            </ChipRow>
            <div>
              <p className="mb-1 text-sm font-medium text-stone-600">Einkauf pro Portion</p>
              {ingredients.length === 0 && <p className="mb-2 text-xs text-olive-500">Ohne Angabe kommt der Baustein selbst mit der Portionsgröße auf die Einkaufsliste.</p>}
              <ul className="space-y-2">
                {ingredients.map((ing, n) => {
                  const update = (patch: Partial<typeof ing>) => set({ ingredients: ingredients.map((x, i) => (i === n ? { ...x, ...patch } : x)) })
                  return (
                    <li key={n} className="grid grid-cols-[1fr_4.5rem_4rem_auto] items-center gap-1.5">
                      <TextInput aria-label="Zutat" value={ing.name} onChange={(e) => update({ name: e.target.value })} placeholder="Zutat" />
                      <NumberInput aria-label="Menge" min={0} step="any" value={ing.amount} onValueChange={(amount) => update({ amount })} />
                      <TextInput aria-label="Einheit" value={ing.unit} onChange={(e) => update({ unit: e.target.value })} placeholder="g" />
                      <IconButton label="Zutat entfernen" onClick={() => set({ ingredients: ingredients.filter((_, i) => i !== n) })}>
                        <Trash2 className="size-4" />
                      </IconButton>
                      <Select aria-label="Kategorie" className="col-span-3 min-h-9 text-sm" value={ing.category} onChange={(e) => update({ category: e.target.value as ShoppingCategory })}>
                        {SHOPPING_CATEGORIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </Select>
                    </li>
                  )
                })}
              </ul>
              <Button
                variant="ghost"
                className="mt-1 px-2"
                onClick={() => set({ ingredients: [...ingredients, { name: '', amount: 0, unit: 'g', category: defaultCategoryForSlot(d.slot) }] })}
              >
                <Plus className="size-4" aria-hidden /> Zutat
              </Button>
            </div>
          </div>
        </details>

        {errors.length > 0 && (
          <ul role="alert" className="space-y-1 rounded-xl bg-terra-50 p-3 text-sm text-terra-600">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {d.id ? (
            confirmDelete ? (
              <span className="flex items-center gap-2 text-sm">
                Wirklich löschen?
                <Button variant="danger" onClick={() => void remove()}>
                  Löschen
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Nein
                </Button>
              </span>
            ) : (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden /> Löschen
              </Button>
            )
          ) : (
            <span />
          )}
          <Button type="submit">{d.id ? 'Speichern' : 'Baustein anlegen'}</Button>
        </div>
      </form>
    </Sheet>
  )
}

function ArtOption({ label, active, onClick, children }: { label: string; active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex min-h-12 items-center justify-center rounded-xl bg-white ${active ? 'ring-2 ring-inset ring-terra' : 'ring-1 ring-inset ring-chalk-300'}`}
    >
      {children}
    </button>
  )
}

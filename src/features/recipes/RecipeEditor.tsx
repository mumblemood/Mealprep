import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { BASE_DIET_LABELS, BASE_DIETS, COURSE_LABELS, type BaseDiet, type Course, type Recipe, type RecipeKind } from '../../types'
import { classifyCourse } from '../../lib/starters'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, NumberInput, Select, TextArea, TextInput } from '../../components/ui/Field'
import { db } from '../../db'
import { deleteRecipe, listPrepItems, listRecipes, saveRecipe } from '../../db/repositories'
import { newId } from '../../lib/ids'
import { nominalDuration, validateRecipe } from '../../lib/recipeValidation'
import { parseSourceFromDescription } from '../../lib/recipeSource'
import { hasMeatBase, MEAT_ORIGINAL_TAG, VEGETARIAN_TAG, withoutVeggieTags } from '../../lib/recipeTags'
import { navigateBack, navigateBackTo } from '../../lib/useHashRoute'
import { IngredientRows } from './IngredientRows'
import { PlatterComponentsField } from './PlatterComponentsField'
import { removeAt, updateAt } from './listUtils'
import { RecipeImageField } from './RecipeImageField'
import { StepRows } from './StepRows'
import { StepTimelinePreview } from './StepTimelinePreview'
import { useDefaultServings } from '../settings/useDefaultServings'
import { useFeatures } from '../settings/useFeatures'

export function emptyRecipe(servings = 2): Recipe {
  return {
    id: newId(),
    name: '',
    description: '',
    baseDiet: 'vegetarian',
    servings,
    tags: [VEGETARIAN_TAG],
    ingredients: [],
    optionalAddons: [],
    usablePrepBases: [],
    steps: [],
    updatedAt: new Date().toISOString(),
  }
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        {hint && <p className="text-sm text-stone-500">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

/** Wrapper: lädt das Rezept bzw. legt ein neues an. */
export function RecipeEditorPage({ recipeId }: { recipeId?: string }) {
  const existing = useLiveQuery(async (): Promise<Recipe | null> => (recipeId ? ((await db.recipes.get(recipeId)) ?? null) : null), [recipeId])
  const defaultServings = useDefaultServings()
  if ((recipeId && existing === undefined) || (!recipeId && defaultServings === undefined)) return <p className="text-stone-500">Lade …</p>
  if (recipeId && (!existing || existing.deletedAt)) return <p>Rezept nicht gefunden.</p>
  // key sorgt dafür, dass der Formularzustand beim Wechsel des Rezepts neu initialisiert wird
  return <RecipeEditor key={recipeId ?? 'new'} initial={existing ?? emptyRecipe(defaultServings)} isNew={!recipeId} />
}

export function RecipeEditor({ initial, isNew, title, onDraft }: { initial: Recipe; isNew: boolean; title?: string; onDraft?: (draft: Recipe) => void }) {
  const [recipe, setRecipe] = useState<Recipe>(() => structuredClone(initial))
  const [tagsText, setTagsText] = useState(initial.tags.join(', '))
  const [showErrors, setShowErrors] = useState(false)
  const [dirty, setDirty] = useState(false)
  const features = useFeatures()
  const allPrepItems = useLiveQuery(() => listPrepItems(), []) ?? []
  const allRecipes = useLiveQuery(() => listRecipes(), []) ?? []

  const update = (patch: Partial<Recipe>) => {
    setRecipe((r) => ({ ...r, ...patch }))
    setDirty(true)
  }

  // Zwischenstand melden, damit er einen Abstecher auf eine andere Seite übersteht
  useEffect(() => {
    if (dirty) onDraft?.({ ...recipe, tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean) })
  }, [dirty, recipe, tagsText]) // onDraft ist bei jedem Rendern neu

  /** Basis wechseln und den Ernährungs-Tag im Textfeld gleich mitführen. */
  const changeDiet = (baseDiet: BaseDiet) => {
    if (hasMeatBase(baseDiet) !== hasMeatBase(recipe.baseDiet)) {
      const rest = withoutVeggieTags(tagsText.split(',').map((t) => t.trim()).filter(Boolean))
      const dietTag = initial.tags.includes(MEAT_ORIGINAL_TAG) ? MEAT_ORIGINAL_TAG : VEGETARIAN_TAG
      setTagsText((hasMeatBase(baseDiet) ? rest : [...rest, dietTag]).join(', '))
    }
    update({ baseDiet })
  }

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const linkedBases = useMemo(
    () => allPrepItems.filter((p) => recipe.usablePrepBases.some((b) => b.prepItemId === p.id)),
    [allPrepItems, recipe.usablePrepBases],
  )
  const errors = validateRecipe(recipe)
  const guessedCourse = classifyCourse({ ...recipe, course: undefined, tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean) }).course

  const leave = () => {
    if (dirty && !window.confirm('Ungespeicherte Änderungen verwerfen?')) return
    navigateBack('recipes', ...(isNew ? [] : [recipe.id]))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setShowErrors(true)
    if (errors.length) return
    const tags = tagsText.split(',').map((t) => t.trim()).filter(Boolean)
    const { components, source, course, ...rest } = recipe
    const sourceName = source?.name.trim() ?? ''
    const sourceUrl = source?.url?.trim() ?? ''
    const cleanSource = sourceName || sourceUrl ? { source: { name: sourceName || sourceUrl, ...(sourceUrl ? { url: sourceUrl } : {}) } } : {}
    // Bausteine gibt es nur bei Tafeln
    await saveRecipe({ ...rest, ...cleanSource, ...(recipe.kind === 'platter' && components?.length ? { components } : {}), ...(course ? { course } : {}), name: recipe.name.trim(), tags })
    setDirty(false)
    // Zurück zur Ansicht dieses Rezepts; bei neuen ersetzt sie das Formular im Verlauf
    navigateBackTo((p) => p.route === 'recipes' && p.params[0] === recipe.id, 'recipes', recipe.id)
  }

  const remove = async () => {
    if (!window.confirm(`„${recipe.name}“ wirklich löschen?`)) return
    await deleteRecipe(recipe.id)
    // Die Ansicht des gelöschten Rezepts überspringen
    navigateBackTo((p) => !(p.route === 'recipes' && p.params[0] === recipe.id), 'recipes')
  }

  const parsedSource = parseSourceFromDescription(recipe.description).source
  const unlinkedPrepItems = allPrepItems.filter((p) => !recipe.usablePrepBases.some((b) => b.prepItemId === p.id))

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex items-center gap-2">
        <IconButton label="Zurück" onClick={leave} className="-ml-2">
          <ArrowLeft className="size-5" />
        </IconButton>
        <h2 className="flex-1 text-xl font-semibold">{title ?? (isNew ? 'Neues Rezept' : 'Rezept bearbeiten')}</h2>
      </div>

      <Section title="Grunddaten">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name" className="col-span-2">
            <TextInput value={recipe.name} onChange={(e) => update({ name: e.target.value })} required placeholder="z. B. Linsen-Dal" />
          </Field>
          <Field label="Beschreibung" className="col-span-2">
            <TextArea value={recipe.description} onChange={(e) => update({ description: e.target.value })} />
          </Field>
          <Field label="Basis">
            <Select value={recipe.baseDiet} onChange={(e) => changeDiet(e.target.value as BaseDiet)}>
              {BASE_DIETS.map((d) => (
                <option key={d} value={d}>{BASE_DIET_LABELS[d]}</option>
              ))}
            </Select>
          </Field>
          <Field label="Portionen">
            <NumberInput min={1} value={recipe.servings} onValueChange={(n) => update({ servings: n })} />
          </Field>
          <Field label="Typ" className="col-span-2">
            <Select value={recipe.kind ?? 'dish'} onChange={(e) => update({ kind: e.target.value as RecipeKind, alsoBase: e.target.value === 'component' ? recipe.alsoBase : undefined })}>
              <option value="dish">Gericht – vollständige Mahlzeit</option>
              {(features.componentRecipes || recipe.kind === 'component') && <option value="component">Baustein – fertig auf den Teller (Reis, Sauce, Beilage …)</option>}
              {(features.componentRecipes || recipe.kind === 'base') && <option value="base">Kochbasis – kommt in den Topf (Würfel, Paste, Brühe …)</option>}
              {(features.platters || recipe.kind === 'platter') && <option value="platter">Tafel – Raclette, Fondue, Tapas, Grillabend …</option>}
            </Select>
          </Field>
          {recipe.kind === 'component' && (
            <label className="col-span-2 flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-5 accent-green-800" checked={recipe.alsoBase ?? false} onChange={(e) => update({ alsoBase: e.target.checked })} />
              Auch als Kochbasis verwendbar (steht dann in beiden Listen)
            </label>
          )}
          <Field label="Gang (für „Vorspeise hinzufügen“ im Planer)" className="col-span-2">
            <Select value={recipe.course ?? ''} onChange={(e) => update({ course: (e.target.value || undefined) as Course | undefined })}>
              <option value="">Automatisch{guessedCourse ? ` (erkannt: ${COURSE_LABELS[guessedCourse]})` : ' (nicht erkannt)'}</option>
              <option value="starter">{COURSE_LABELS.starter}</option>
              <option value="main">{COURSE_LABELS.main}</option>
            </Select>
          </Field>
          <Field label="Tags (kommagetrennt)" className="col-span-2">
            <TextInput value={tagsText} onChange={(e) => { setTagsText(e.target.value); setDirty(true) }} placeholder="Vegetarisch, Schnell, Herbst" />
          </Field>
          <Field label="Quelle" className="col-span-2 sm:col-span-1">
            <TextInput
              value={recipe.source?.name ?? ''}
              onChange={(e) => update({ source: { ...recipe.source, name: e.target.value } })}
              placeholder={parsedSource?.name ?? 'z. B. Kochbuch, Oma, Website'}
            />
          </Field>
          <Field label="Link zur Quelle" className="col-span-2 sm:col-span-1">
            <TextInput
              type="url"
              inputMode="url"
              value={recipe.source?.url ?? ''}
              onChange={(e) => update({ source: { name: recipe.source?.name ?? '', url: e.target.value } })}
              placeholder={parsedSource?.url ?? 'https://…'}
            />
          </Field>
        </div>
      </Section>

      {recipe.kind === 'platter' && (
        <Section
          title="Bausteine der Tafel"
          hint={`Was kommt mit auf den Tisch? Mengen gelten pro Portion der Tafel (${recipe.servings} Portionen = ${recipe.servings} Personen). Einzelne Zutaten wie Käse oder Gemüse trägst du unten bei den Zutaten ein.`}
        >
          <PlatterComponentsField
            selfId={recipe.id}
            value={recipe.components ?? []}
            recipes={allRecipes}
            onChange={(components) => update({ components })}
          />
        </Section>
      )}

      <Section title="Tipps & Tricks" hint="Ein Tipp pro Zeile.">
        <TextArea aria-label="Tipps & Tricks" value={recipe.tips ?? ''} onChange={(e) => update({ tips: e.target.value || undefined })} />
      </Section>

      <Section title="Bild" hint="Beim Import kommt das Bild von der Quelle – hier kannst du es jederzeit ändern.">
        <RecipeImageField
          name={recipe.name}
          value={recipe.imageUrl}
          onChange={(imageUrl) => {
            setRecipe(({ imageUrl: _old, ...r }) => (imageUrl ? { ...r, imageUrl } : r))
            setDirty(true)
          }}
        />
      </Section>

      <Section title="Baukasten-Basen" hint="Welche Basen aus dem Vorrat kann dieses Rezept nutzen – und wie viel pro Portion?">
        <div className="space-y-2">
          {recipe.usablePrepBases.map((b, i) => {
            const item = allPrepItems.find((p) => p.id === b.prepItemId)
            return (
              <div key={b.prepItemId} className="flex items-end gap-2 rounded-xl border border-sky-200 bg-sky-50 p-2">
                <p className="flex-1 pb-2.5 font-medium">{item?.name ?? 'Unbekannte Basis'}</p>
                <Field label={`${item?.unit ?? 'Einheiten'} / Portion`} className="w-36">
                  <NumberInput
                    min={0}
                    step="any"
                    value={b.unitsPerServing}
                    onValueChange={(n) => update({ usablePrepBases: updateAt(recipe.usablePrepBases, i, { unitsPerServing: n }) })}
                  />
                </Field>
                <IconButton
                  label="Basis entfernen"
                  className="text-red-700"
                  onClick={() => {
                    const id = b.prepItemId
                    update({
                      usablePrepBases: removeAt(recipe.usablePrepBases, i),
                      ingredients: recipe.ingredients.map(({ coveredByPrepBaseId, ...rest }) =>
                        coveredByPrepBaseId && coveredByPrepBaseId !== id ? { ...rest, coveredByPrepBaseId } : rest,
                      ),
                      steps: recipe.steps.map(({ skippableWithPrepBaseId, ...rest }) =>
                        skippableWithPrepBaseId && skippableWithPrepBaseId !== id ? { ...rest, skippableWithPrepBaseId } : rest,
                      ),
                    })
                  }}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
            )
          })}
          {unlinkedPrepItems.length > 0 && (
            <Select
              aria-label="Basis verknüpfen"
              value=""
              onChange={(e) =>
                e.target.value &&
                update({ usablePrepBases: [...recipe.usablePrepBases, { prepItemId: e.target.value, unitsPerServing: 1 }] })
              }
            >
              <option value="">+ Basis aus dem Vorrat verknüpfen …</option>
              {unlinkedPrepItems.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          )}
        </div>
      </Section>

      <Section title="Zutaten" hint={`Mengen für ${recipe.servings} Portionen.`}>
        <IngredientRows value={recipe.ingredients} onChange={(ingredients) => update({ ingredients })} prepBases={linkedBases} />
      </Section>

      <Section title="Optionale Add-ons" hint="Z. B. Speck, Hähnchen oder Feta – Mengen pro Add-on-Portion.">
        <div className="space-y-3">
          {recipe.optionalAddons.map((addon, i) => (
            <div key={addon.id} className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/60 p-3">
              <div className="flex gap-2">
                <TextInput
                  aria-label="Name des Add-ons"
                  placeholder="Name des Add-ons"
                  value={addon.name}
                  onChange={(e) => update({ optionalAddons: updateAt(recipe.optionalAddons, i, { name: e.target.value }) })}
                />
                <IconButton
                  label="Add-on entfernen"
                  className="text-red-700"
                  onClick={() =>
                    update({
                      optionalAddons: removeAt(recipe.optionalAddons, i),
                      steps: recipe.steps.map(({ isAddonStep, addonId, ...rest }) =>
                        addonId && addonId !== addon.id ? { ...rest, isAddonStep: isAddonStep ?? true, addonId } : rest,
                      ),
                    })
                  }
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
              <IngredientRows
                value={addon.ingredients}
                onChange={(ingredients) => update({ optionalAddons: updateAt(recipe.optionalAddons, i, { ingredients }) })}
                addLabel="Add-on-Zutat"
              />
            </div>
          ))}
          <Button variant="ghost" onClick={() => update({ optionalAddons: [...recipe.optionalAddons, { id: newId(), name: '', ingredients: [] }] })}>
            <Plus className="size-4" /> Add-on
          </Button>
        </div>
      </Section>

      <Section title="Arbeitsschritte (Swimlanes)" hint={`Gesamtdauer ohne Abkürzungen: ${nominalDuration(recipe)} Min.`}>
        {features.cookTimeline && recipe.steps.length > 0 && <StepTimelinePreview steps={recipe.steps} />}
        <StepRows value={recipe.steps} onChange={(steps) => update({ steps })} prepBases={linkedBases} addons={recipe.optionalAddons} />
      </Section>

      {showErrors && errors.length > 0 && (
        <ul role="alert" className="list-inside list-disc rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="sticky bottom-20 flex justify-between gap-2 rounded-2xl bg-white/90 p-2 shadow-lg ring-1 ring-stone-200 backdrop-blur">
        {!isNew ? (
          <Button variant="danger" onClick={() => void remove()}>Löschen</Button>
        ) : (
          <Button variant="ghost" onClick={leave}>Abbrechen</Button>
        )}
        <Button type="submit">Speichern</Button>
      </div>
    </form>
  )
}

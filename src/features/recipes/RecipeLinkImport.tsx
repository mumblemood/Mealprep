import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Info, Link2, Loader2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { listRecipes } from '../../db/repositories'
import { fetchRecipePage } from '../../db/recipeLink'
import { newId } from '../../lib/ids'
import { isVideoLink, matchingRecipes, normalizeRecipeLink, recipeFromPage, type LinkImportResult } from '../../lib/recipeLinkImport'
import { navigate, navigateBack } from '../../lib/useHashRoute'
import { useDefaultServingsOr } from '../settings/useDefaultServings'
import { RecipeEditor } from './RecipeEditor'

type State = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error'; text: string } | { kind: 'done'; result: LinkImportResult }

/**
 * Rezept per Link importieren: Link eingeben (oder aus „Teilen“ übernehmen),
 * Seite über die Edge Function laden, Entwurf im Editor prüfen und speichern.
 */
export function RecipeLinkImport({ initialUrl }: { initialUrl?: string }) {
  const [input, setInput] = useState(initialUrl ?? '')
  const [state, setState] = useState<State>({ kind: 'idle' })
  const servings = useDefaultServingsOr()
  const recipes = useLiveQuery(() => listRecipes(), [])
  const autoStarted = useRef(false)

  const load = async (raw: string) => {
    const url = normalizeRecipeLink(raw)
    if (!url) return setState({ kind: 'error', text: 'Das sieht nicht nach einem Link aus.' })
    if (isVideoLink(url))
      return setState({ kind: 'error', text: 'Aus Videos lassen sich Rezepte nicht automatisch lesen. Lege das Rezept von Hand an oder schick mir die Zutaten als Text.' })
    setState({ kind: 'loading' })
    try {
      const page = await fetchRecipePage(url)
      const result = recipeFromPage(page, { newId, defaultServings: servings })
      setState(
        result
          ? { kind: 'done', result }
          : { kind: 'error', text: 'Auf dieser Seite stehen keine Rezeptdaten, die die App lesen kann. Viele Rezeptseiten liefern sie mit, diese leider nicht.' },
      )
    } catch (e) {
      setState({ kind: 'error', text: e instanceof Error ? e.message : 'Abruf fehlgeschlagen.' })
    }
  }

  // Link aus „Teilen“ direkt laden
  useEffect(() => {
    if (!initialUrl || autoStarted.current) return
    autoStarted.current = true
    void load(initialUrl)
  }, [initialUrl])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    void load(input)
  }

  const matches = useMemo(() => (state.kind === 'done' ? matchingRecipes(state.result.recipe, recipes ?? []) : []), [state, recipes])

  if (state.kind === 'done') {
    const { recipe, notes } = state.result
    return (
      <div className="space-y-4">
        <div role="note" className="space-y-2 rounded-xl bg-chalk-200 p-3 text-sm text-olive">
          <p className="flex items-center gap-1.5 font-medium">
            <Info className="size-4" aria-hidden /> Entwurf aus {recipe.source?.name ?? 'der Seite'} – prüfen und speichern.
          </p>
          {notes.length > 0 && (
            <ul className="list-disc space-y-0.5 pl-5">
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          {matches.length > 0 && (
            <p className="rounded-lg bg-amber-50 p-2 text-amber-900">
              Schon vorhanden:{' '}
              {matches.map((m, i) => (
                <span key={m.id}>
                  {i > 0 && ', '}
                  <button type="button" className="min-h-11 underline underline-offset-2" onClick={() => navigate('recipes', m.id)}>
                    {m.name}
                  </button>
                </span>
              ))}
            </p>
          )}
          <Button variant="ghost" className="-ml-2" onClick={() => setState({ kind: 'idle' })}>
            Anderen Link laden
          </Button>
        </div>
        <RecipeEditor key={recipe.id} initial={recipe} isNew title="Rezept aus Link" />
      </div>
    )
  }

  const loading = state.kind === 'loading'
  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex items-center gap-2">
        <IconButton label="Zurück" onClick={() => navigateBack('recipes')} className="-ml-2">
          <ArrowLeft className="size-5" />
        </IconButton>
        <h2 className="flex-1 text-xl font-semibold">Rezept per Link</h2>
      </div>
      <p className="text-sm text-stone-600">
        Füge den Link einer Rezeptseite ein. Die App liest Zutaten, Schritte, Portionen und Bild und zeigt dir einen Entwurf zum Prüfen. Fleisch und Fisch landen wie gewohnt im Add-on.
      </p>
      <Field label="Link zur Rezeptseite">
        <TextInput
          type="url"
          inputMode="url"
          autoFocus={!initialUrl}
          placeholder="https://…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />
      </Field>
      <Button type="submit" disabled={loading || !input.trim()} className="w-full">
        {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
        {loading ? 'Lade Seite …' : 'Rezept laden'}
      </Button>
      {state.kind === 'error' && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {state.text}
        </p>
      )}
      <p className="text-xs text-stone-500">
        Tipp: In der installierten App kannst du eine Rezeptseite im Browser auch über „Teilen → Bauküche“ schicken. Videos (YouTube, Instagram, TikTok) gehen nicht automatisch.
      </p>
    </form>
  )
}

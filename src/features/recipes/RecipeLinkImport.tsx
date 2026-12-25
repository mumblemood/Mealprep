import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, ClipboardPaste, Info, Link2, Loader2, Video, Wand2 } from 'lucide-react'
import { Button, IconButton } from '../../components/ui/Button'
import { Field, TextArea, TextInput } from '../../components/ui/Field'
import { listRecipes } from '../../db/repositories'
import { fetchRecipePage } from '../../db/recipeLink'
import { newId } from '../../lib/ids'
import { isVideoLink, matchingRecipes, normalizeRecipeLink, recipeFromPage, recipeFromText, type LinkImportResult } from '../../lib/recipeLinkImport'
import { useEntryState } from '../../lib/useEntryState'
import { navigate, navigateBack } from '../../lib/useHashRoute'
import { useDefaultServingsOr } from '../settings/useDefaultServings'
import { RecipeEditor } from './RecipeEditor'

type State = { kind: 'idle' } | { kind: 'loading' } | { kind: 'error'; text: string; video?: boolean } | { kind: 'done'; result: LinkImportResult }

/** Per „Teilen“ geschickter Rezepttext (zu lang für die Adresse). */
export const SHARED_TEXT_KEY = 'baukueche.sharedRecipeText'

/**
 * Rezept per Link oder als Text übernehmen: Link laden (Edge Function) bzw. Text
 * einfügen, Entwurf im Editor prüfen und speichern.
 */
export function RecipeLinkImport({ mode, initialUrl }: { mode: 'link' | 'text'; initialUrl?: string }) {
  const [input, setInput] = useState(initialUrl ?? '')
  const [text, setText] = useState(() => {
    if (mode !== 'text') return ''
    const shared = sessionStorage.getItem(SHARED_TEXT_KEY) ?? ''
    sessionStorage.removeItem(SHARED_TEXT_KEY)
    return shared
  })
  const [state, setState] = useEntryState<State>('import', { kind: 'idle' })
  const servings = useDefaultServingsOr()
  const recipes = useLiveQuery(() => listRecipes(), [])
  const autoStarted = useRef(false)

  const loadLink = async (raw: string) => {
    const url = normalizeRecipeLink(raw)
    if (!url) return setState({ kind: 'error', text: 'Das sieht nicht nach einem Link aus.' })
    if (isVideoLink(url))
      return setState({ kind: 'error', video: true, text: 'Videos kann die App nicht selbst lesen. Bei YouTube schreibt dir Gemini das Rezept auf, sonst kopierst du es als Text und fügst es unter „Text einfügen“ ein.' })
    setState({ kind: 'loading' })
    try {
      const page = await fetchRecipePage(url)
      const result = recipeFromPage(page, { newId, defaultServings: servings })
      setState(
        result
          ? { kind: 'done', result }
          : { kind: 'error', text: 'Auf dieser Seite stehen keine Rezeptdaten, die die App lesen kann. Kopiere das Rezept stattdessen als Text und füge es unter „Text einfügen“ ein.' },
      )
    } catch (e) {
      setState({ kind: 'error', text: e instanceof Error ? e.message : 'Abruf fehlgeschlagen.' })
    }
  }

  const readText = (value: string) => {
    const result = recipeFromText(value, { newId, defaultServings: servings })
    setState(
      result
        ? { kind: 'done', result }
        : { kind: 'error', text: 'Darin habe ich kein Rezept erkannt. Am besten klappt es mit dem Namen in der ersten Zeile, dann „Zutaten“ und „Zubereitung“.' },
    )
  }

  // Geteilter Link bzw. Text direkt verarbeiten
  useEffect(() => {
    if (autoStarted.current) return
    autoStarted.current = true
    if (state.kind === 'done') return // zurückgekehrt: Entwurf ist noch da
    if (mode === 'link' && initialUrl) void loadLink(initialUrl)
    if (mode === 'text' && text.trim()) readText(text)
  }, []) // nur beim Öffnen

  const pasteFromClipboard = async () => {
    try {
      const value = await navigator.clipboard.readText()
      if (!value.trim()) return setState({ kind: 'error', text: 'Die Zwischenablage ist leer.' })
      setText(value)
      setState({ kind: 'idle' })
    } catch {
      setState({ kind: 'error', text: 'Kein Zugriff auf die Zwischenablage. Tippe lange ins Textfeld und wähle „Einfügen“.' })
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (mode === 'link') void loadLink(input)
    else readText(text)
  }

  const matches = useMemo(() => (state.kind === 'done' ? matchingRecipes(state.result.recipe, recipes ?? []) : []), [state, recipes])

  if (state.kind === 'done') {
    const { recipe, notes } = state.result
    return (
      <div className="space-y-4">
        <div role="note" className="space-y-2 rounded-xl bg-chalk-200 p-3 text-sm text-olive">
          <p className="flex items-center gap-1.5 font-medium">
            <Info className="size-4" aria-hidden /> Entwurf{recipe.source ? ` aus ${recipe.source.name}` : ''} – prüfen und speichern.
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
            {mode === 'link' ? 'Anderen Link laden' : 'Text ändern'}
          </Button>
        </div>
        <RecipeEditor
          key={recipe.id}
          initial={recipe}
          isNew
          title={mode === 'link' ? 'Rezept aus Link' : 'Rezept aus Text'}
          onDraft={(draft) => setState({ kind: 'done', result: { ...state.result, recipe: draft } })}
        />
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
        <h2 className="flex-1 text-xl font-semibold">{mode === 'link' ? 'Rezept per Link' : 'Rezept als Text'}</h2>
      </div>
      {mode === 'link' ? (
        <>
          <p className="text-sm text-stone-600">
            Füge den Link einer Rezeptseite ein. Die App liest Zutaten, Schritte, Portionen und Bild und zeigt dir einen Entwurf zum Prüfen. Bei Fleisch oder Fisch in den Zutaten stellt sie die Basis passend ein.
          </p>
          <Field label="Link zur Rezeptseite">
            <TextInput type="url" inputMode="url" autoFocus={!initialUrl} placeholder="https://…" value={input} onChange={(e) => setInput(e.target.value)} disabled={loading} />
          </Field>
          <Button type="submit" disabled={loading || !input.trim()} className="w-full">
            {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
            {loading ? 'Lade Seite …' : 'Rezept laden'}
          </Button>
        </>
      ) : (
        <>
          <p className="text-sm text-stone-600">
            Füge ein Rezept als Text ein, z. B. aus einer Nachricht, einer Videobeschreibung oder deinen Notizen. Erste Zeile = Name, dann „Zutaten“ und „Zubereitung“.
          </p>
          <Button variant="secondary" className="w-full" onClick={() => void pasteFromClipboard()}>
            <ClipboardPaste className="size-4" aria-hidden /> Aus Zwischenablage einfügen
          </Button>
          <Field label="Rezepttext">
            <TextArea
              rows={12}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'Linsen-Dal\nFür 4 Personen\n\nZutaten:\n200 g rote Linsen\n1 Dose Kokosmilch\n\nZubereitung:\n1. Linsen waschen.\n2. 20 Minuten köcheln.'}
            />
          </Field>
          <Button type="submit" disabled={!text.trim()} className="w-full">
            <Wand2 className="size-4" aria-hidden /> Rezept erkennen
          </Button>
        </>
      )}
      {state.kind === 'error' && (
        <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {state.text}
        </p>
      )}
      {state.kind === 'error' && state.video && (
        <Button variant="secondary" className="w-full" onClick={() => navigate('recipes', 'video')}>
          <Video className="size-4" aria-hidden /> Rezept mit Gemini aus dem Video holen
        </Button>
      )}
      {mode === 'link' && (
        <p className="text-xs text-stone-500">
          Tipp: In der installierten App kannst du eine Rezeptseite oder einen Rezepttext auch über „Teilen → Bauküche“ schicken. Für YouTube-Videos gibt es „Aus YouTube-Video“ im „+“-Menü.
        </p>
      )}
    </form>
  )
}

import { useMemo, useState } from 'react'
import { ArrowLeft, Check, Search, Sparkles } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { TextInput } from '../../components/ui/Field'
import { Sheet } from '../../components/ui/Sheet'
import { Switch } from '../../components/ui/Switch'
import { saveMenu, setRecipeCourse, type MenuDraft } from '../../db/menus'
import { defaultDietMode, defaultMenuName, otherCourse, pairingCandidates } from '../../lib/menu'
import { nominalDuration } from '../../lib/recipeValidation'
import { recipeMatchScore } from '../../lib/recipeSearch'
import { navigate } from '../../lib/useHashRoute'
import { COURSE_LABELS, type Course, type Menu, type Recipe } from '../../types'
import { DietBadge } from '../recipes/DietBadge'
import { MenuForm } from './MenuForm'
import { MenuPreview } from './MenuPreview'

interface Props {
  recipe: Recipe
  /** Rolle des Ausgangsrezepts im Menü. */
  role: Course
  recipes: Recipe[]
  servings: number
  onClose: () => void
}

/** „Mit Hauptspeise verbinden“ bzw. „Vorspeise hinzufügen“: Partner wählen, Menü einstellen, speichern. */
export function MenuPairSheet({ recipe, role, recipes, servings, onClose }: Props) {
  const wanted = otherCourse(role)
  const [query, setQuery] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [partner, setPartner] = useState<Recipe | null>(null)
  const [draft, setDraft] = useState<MenuDraft | null>(null)
  const [remember, setRemember] = useState(true)
  const [saving, setSaving] = useState(false)

  const candidates = useMemo(() => {
    const list = pairingCandidates(recipe, role, recipes, showAll)
    if (!query.trim()) return list.slice(0, 60)
    return list
      .map((c) => ({ c, score: recipeMatchScore(c.recipe, query) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 60)
      .map((x) => x.c)
  }, [recipe, role, recipes, showAll, query])

  const starter = role === 'starter' ? recipe : partner
  const main = role === 'main' ? recipe : partner

  const pick = (p: Recipe) => {
    const s = role === 'starter' ? recipe : p
    const m = role === 'main' ? recipe : p
    setPartner(p)
    setDraft({
      name: defaultMenuName(s, m),
      starterRecipeId: s.id,
      mainRecipeId: m.id,
      targetServings: Math.max(1, Math.round(servings)),
      dietMode: defaultDietMode(s, m),
      timingMode: 'staged',
    })
  }

  const save = async () => {
    if (!draft || !starter || !main) return
    setSaving(true)
    const menu = await saveMenu(draft)
    if (remember) {
      if (!starter.course) await setRecipeCourse(starter.id, 'starter')
      if (!main.course) await setRecipeCourse(main.id, 'main')
    }
    onClose()
    navigate('recipes', 'menu', menu.id)
  }

  const title = role === 'starter' ? 'Mit Hauptspeise verbinden' : 'Vorspeise hinzufügen'

  if (partner && draft && starter && main) {
    const preview: Menu = { ...draft, id: 'vorschau', createdAt: '', updatedAt: '' }
    return (
      <Sheet title={title} onClose={onClose}>
        <div className="space-y-4">
          <button type="button" className="inline-flex min-h-11 items-center gap-1 text-sm text-stone-600" onClick={() => setPartner(null)}>
            <ArrowLeft className="size-4" aria-hidden /> Anderes Rezept wählen
          </button>
          <ol className="space-y-1 rounded-2xl bg-chalk p-3 text-sm ring-1 ring-inset ring-chalk-300">
            <li><span className="text-stone-500">{COURSE_LABELS.starter}:</span> <span className="font-medium">{starter.name}</span></li>
            <li><span className="text-stone-500">{COURSE_LABELS.main}:</span> <span className="font-medium">{main.name}</span></li>
          </ol>
          <MenuForm value={draft} onChange={(patch) => setDraft({ ...draft, ...patch })} starter={starter} main={main} />
          <MenuPreview menu={preview} starter={starter} main={main} onApplyOffset={(m) => setDraft({ ...draft, starterOffsetMinutes: m })} />
          {(!starter.course || !main.course) && (
            <Switch checked={remember} onChange={setRemember} label="Gänge an den Rezepten merken" hint="Setzt Vorspeise/Hauptspeise, damit die Rezepte künftig passend vorgeschlagen werden." />
          )}
          <Button className="w-full" onClick={() => void save()} disabled={saving}>
            <Check className="size-4" aria-hidden /> Menü speichern
          </Button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-stone-600">
          „{recipe.name}“ als {COURSE_LABELS[role]} – wähle die {COURSE_LABELS[wanted]}.
        </p>
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
          <TextInput className="pl-9" placeholder="Rezept suchen" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Rezept suchen" />
        </label>
        <Switch
          checked={showAll}
          onChange={setShowAll}
          label="Alle Rezepte zeigen"
          hint={`Für Rezepte, die nicht als ${COURSE_LABELS[wanted]} erkannt werden – du ordnest sie dann selbst zu.`}
        />
        {candidates.length === 0 ? (
          <p className="rounded-xl bg-stone-100 p-3 text-sm text-stone-600">Keine passenden Rezepte. Schalte „Alle Rezepte zeigen“ ein.</p>
        ) : (
          <ul className="divide-y divide-chalk-300 rounded-2xl bg-white ring-1 ring-inset ring-chalk-300" aria-label="Passende Rezepte">
            {candidates.map(({ recipe: r, guess, recommended, dietMatch }) => (
              <li key={r.id}>
                <button type="button" onClick={() => pick(r)} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-chalk-200">
                  <span className="min-w-0">
                    <span className="block font-medium leading-snug">
                      {recommended && <Sparkles className="mr-1 inline size-4 text-amber-600" aria-label="Empfohlen" />}
                      {r.name}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                      <DietBadge diet={r.baseDiet} tags={r.tags} hideVegetarianTag />
                      {guess.course !== wanted && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">nicht als {COURSE_LABELS[wanted]} erkannt</span>}
                      {!dietMatch && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">nicht vegan</span>}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-stone-500">{nominalDuration(r)} Min.</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}

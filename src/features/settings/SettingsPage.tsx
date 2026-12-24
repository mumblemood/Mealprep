import type { ReactNode } from 'react'
import { ArrowLeft, ChevronRight, HardDrive, Leaf, MessageSquarePlus, RefreshCw, SlidersHorizontal, Smartphone, Users, Utensils, type LucideIcon } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { IconButton } from '../../components/ui/Button'
import { PageHeader } from '../../components/ui/PageHeader'
import { getPersonName } from '../../db'
import { navigateBack, routeHash } from '../../lib/useHashRoute'
import { onlyDietLabel } from '../../lib/diet'
import { FEATURES, MEAL_SLOT_LABELS } from '../../types'
import { HouseholdCard } from '../household/HouseholdCard'
import { HouseholdMembersCard } from '../household/HouseholdMembersCard'
import { AppSettings } from './AppSettings'
import { BackupSettings } from './BackupSettings'
import { CourseSharesCard } from './CourseSharesCard'
import { DefaultServingsCard } from './DefaultServingsCard'
import { DietCard } from './DietCard'
import { FeaturesCard } from './FeaturesCard'
import { MealSlotsCard } from './MealSlotsCard'
import { SuggestionCard } from './SuggestionCard'
import { SyncSettings } from './SyncSettings'
import { useDefaultServings } from './useDefaultServings'
import { useFeatures, useStoredFeatures } from './useFeatures'
import { useMealSlots } from './useMealSlots'
import { useMyDiet } from './useMyDiet'
import { usePwa } from './usePwa'
import { useSyncStatus } from './useSyncStatus'

const SCOPE_LABELS = { device: 'nur dieses Gerät', person: 'nur für dich', household: 'ganzer Haushalt' }

interface Section {
  /** Pfadsegment der Unterseite, z. B. `#/settings/sync`. */
  id: string
  title: string
  icon: LucideIcon
  /** Für wen die Einstellung gilt; fehlt, wenn es nichts einzustellen gibt. */
  scope?: keyof typeof SCOPE_LABELS
  /** Aktueller Stand in einer Zeile, damit man oft gar nicht erst hineintippen muss. */
  summary: string
  alert?: boolean
  content: ReactNode
}

function useSections(): Section[] {
  const status = useSyncStatus()
  const features = useFeatures()
  const stored = useStoredFeatures()
  const servings = useDefaultServings()
  const slots = useMealSlots()
  const diet = useMyDiet() ?? 'all'
  const pwa = usePwa()
  const name = useLiveQuery(() => getPersonName(), [])

  const hidden = stored ? FEATURES.filter((f) => !stored[f.key]).length : 0
  const syncActive = status.mode === 'supabase'
  const syncError = syncActive && status.state === 'error'

  const sections: (Section | false)[] = [
    {
      id: 'features',
      title: 'Funktionen',
      icon: SlidersHorizontal,
      scope: 'device',
      summary: hidden === 0 ? 'Alles eingeschaltet' : `${hidden} von ${FEATURES.length} ausgeschaltet`,
      content: <FeaturesCard />,
    },
    {
      id: 'meals',
      title: 'Essen & Planer',
      icon: Utensils,
      scope: 'household',
      summary: [servings && `${servings} ${servings === 1 ? 'Portion' : 'Portionen'}`, slots.map((s) => MEAL_SLOT_LABELS[s]).join(', ')].filter(Boolean).join(' · '),
      content: (
        <>
          <DefaultServingsCard />
          <CourseSharesCard />
          <MealSlotsCard />
        </>
      ),
    },
    {
      id: 'diet',
      title: 'Ernährung',
      icon: Leaf,
      scope: 'person',
      summary: diet === 'all' ? 'Alle Rezepte anzeigen' : `${onlyDietLabel(diet)} anzeigen`,
      content: <DietCard />,
    },
    features.household && {
      id: 'household',
      title: 'Haushalt',
      icon: Users,
      scope: 'household',
      summary: name ? `Dieses Gerät gehört ${name}` : 'Dein Name und wer dabei ist',
      content: (
        <>
          <HouseholdCard />
          <HouseholdMembersCard />
        </>
      ),
    },
    (features.syncSetup || syncActive) && {
      id: 'sync',
      title: 'Geräte verbinden',
      icon: RefreshCw,
      scope: 'household',
      summary: syncError ? 'Sync-Fehler – bitte ansehen' : syncActive ? 'Sync ist aktiv' : 'Nur auf diesem Gerät',
      alert: syncError,
      content: <SyncSettings />,
    },
    {
      id: 'backup',
      title: 'Daten sichern',
      icon: HardDrive,
      scope: 'device',
      summary: 'Exportieren und importieren',
      content: <BackupSettings />,
    },
    {
      id: 'app',
      title: 'App',
      icon: Smartphone,
      scope: 'device',
      summary: pwa.standalone ? 'Installiert' : 'Auf dem Startbildschirm installieren',
      content: <AppSettings />,
    },
    {
      id: 'suggest',
      title: 'Vorschlag machen',
      icon: MessageSquarePlus,
      summary: 'Sag uns, was wir ändern sollen',
      content: <SuggestionCard />,
    },
  ]
  return sections.filter((s) => s !== false)
}

/** Optionen: Übersicht (`#/settings`) mit je einer Unterseite pro Bereich (`#/settings/<id>`). */
export function SettingsPage({ params = [] }: { params?: string[] }) {
  const sections = useSections()
  // Unbekannte oder ausgeblendete Bereiche landen auf der Übersicht
  const open = sections.find((s) => s.id === params[0])

  if (open) {
    return (
      <section className="space-y-3">
        <div className="flex items-center gap-1">
          <IconButton label="Zurück zu den Optionen" onClick={() => navigateBack('settings')} className="-ml-2">
            <ArrowLeft className="size-5" />
          </IconButton>
          <h2 className="flex-1 font-display text-2xl font-bold tracking-tight text-olive">{open.title}</h2>
          {open.scope && <span className="text-xs text-stone-500">{SCOPE_LABELS[open.scope]}</span>}
        </div>
        {open.content}
      </section>
    )
  }

  return (
    <section>
      <PageHeader title="Optionen" />
      <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
        {sections.map(({ id, title, icon: Icon, summary, alert }) => (
          <li key={id}>
            <a href={routeHash('settings', id)} className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-stone-50">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sage text-olive">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{title}</span>
                <span className={`block truncate text-sm ${alert ? 'text-red-700' : 'text-stone-500'}`}>{summary}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-stone-400" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

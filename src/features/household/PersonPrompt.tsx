import { useLiveQuery } from 'dexie-react-hooks'
import { getPersonName } from '../../db'
import { useSyncStatus } from '../settings/useSyncStatus'
import { PersonForm } from './PersonForm'

/**
 * Fragt einmal pro Gerät nach dem Namen – aber erst, wenn der Sync an ist und
 * die App also mit anderen geteilt wird. Allein genutzt braucht es keinen
 * Namen. Ohne Namen lässt sich der Dialog nicht schließen.
 */
export function PersonPrompt() {
  const { mode } = useSyncStatus()
  const name = useLiveQuery(async () => (await getPersonName()) ?? null, [])
  if (mode !== 'supabase' || name !== null) return null // undefined = lädt noch, string = schon gesetzt

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="person-title" className="w-full rounded-t-2xl bg-white p-5 shadow-xl sm:max-w-md sm:rounded-2xl">
        <h2 id="person-title" className="text-lg font-semibold">
          Wer nutzt dieses Gerät?
        </h2>
        <p className="mt-1 mb-4 text-sm text-stone-600">
          Vorrat, Wochenplan und Einkaufsliste teilt ihr im Haushalt. Favoriten bleiben bei dir – dafür braucht die App deinen Namen.
        </p>
        <PersonForm submitLabel="Weiter" />
      </div>
    </div>
  )
}

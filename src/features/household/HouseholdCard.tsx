import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Users } from 'lucide-react'
import { getPersonName } from '../../db'
import { Button } from '../../components/ui/Button'
import { PersonForm } from './PersonForm'

/** Einstellungen: Wer nutzt dieses Gerät? */
export function HouseholdCard() {
  const name = useLiveQuery(() => getPersonName(), [])
  const [editing, setEditing] = useState(false)

  return (
    <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
      <h3 className="flex items-center gap-2 font-semibold">
        <Users className="size-5" /> Haushalt
      </h3>
      {editing ? (
        <PersonForm initial={name ?? ''} submitLabel="Speichern" onDone={() => setEditing(false)} />
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-stone-700">
            Dieses Gerät gehört <strong>{name ?? '–'}</strong>. Deine Favoriten sind nur für dich, alles andere teilt ihr über den Sync-Raum.
          </p>
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Ändern
          </Button>
        </div>
      )}
    </section>
  )
}

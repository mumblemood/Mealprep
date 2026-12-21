import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Heart, UserRound, X } from 'lucide-react'
import { leaveHousehold, listHouseholdMembers, type MemberView } from '../../db'
import { Button, IconButton } from '../../components/ui/Button'
import { useSyncStatus } from '../settings/useSyncStatus'

const dateFmt = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' })

/** Einstellungen: Wer ist alles im Haushalt angemeldet? */
export function HouseholdMembersCard() {
  const members = useLiveQuery(() => listHouseholdMembers(), [])
  const { mode } = useSyncStatus()
  const [confirming, setConfirming] = useState<string | null>(null)
  if (!members) return null

  const remove = async (m: MemberView) => {
    await leaveHousehold(m)
    setConfirming(null)
  }

  return (
    <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4" aria-labelledby="members-title">
      <h3 id="members-title" className="flex items-center gap-2 font-semibold">
        <UserRound className="size-5" /> Angemeldet im Haushalt
        <span className="ml-auto text-sm font-normal text-stone-500">{members.length}</span>
      </h3>
      {members.length === 0 ? (
        <p className="text-sm text-stone-600">Noch niemand angemeldet. Sobald jemand auf einem Gerät seinen Namen einträgt, steht er hier.</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {members.map((m) => (
            <li key={m.id} className="flex min-h-11 items-center gap-3 py-2">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-stone-100 font-semibold text-stone-700">
                {m.name.slice(0, 1).toLocaleUpperCase('de')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {m.name}
                  {m.isMe && <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-normal text-stone-600">dieses Gerät</span>}
                </p>
                <p className="flex items-center gap-1 text-xs text-stone-500">
                  {m.joinedAt ? `dabei seit ${dateFmt.format(new Date(m.joinedAt))}` : 'bekannt aus Favoriten'}
                  {m.favorites > 0 && (
                    <>
                      {' · '}
                      <Heart className="size-3" aria-hidden /> {m.favorites} {m.favorites === 1 ? 'Favorit' : 'Favoriten'}
                    </>
                  )}
                </p>
              </div>
              {!m.isMe &&
                (confirming === m.id ? (
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => setConfirming(null)}>
                      Behalten
                    </Button>
                    <Button variant="danger" onClick={() => void remove(m)}>
                      Entfernen
                    </Button>
                  </div>
                ) : (
                  <IconButton label={`${m.name} aus der Liste entfernen`} onClick={() => setConfirming(m.id)}>
                    <X className="size-5" />
                  </IconButton>
                ))}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-stone-500">
        {mode === 'supabase'
          ? 'Jedes Gerät meldet den eingetragenen Namen an. Entfernen löscht nur den Eintrag in dieser Liste – wer den Sync-Raum kennt, hat weiter Zugriff.'
          : 'Der Sync ist aus – die Liste zeigt nur, was auf diesem Gerät bekannt ist.'}
      </p>
    </section>
  )
}

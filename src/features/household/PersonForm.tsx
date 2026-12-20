import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { listHouseholdNames, setPersonName } from '../../db'
import { Button } from '../../components/ui/Button'
import { Chip } from '../../components/ui/Chip'
import { Field, TextInput } from '../../components/ui/Field'

/** Name dieses Geräts eingeben oder einen Namen aus dem Haushalt übernehmen. */
export function PersonForm({ initial = '', submitLabel, onDone }: { initial?: string; submitLabel: string; onDone?: () => void }) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const known = useLiveQuery(() => listHouseholdNames(), []) ?? []
  const valid = name.trim().length > 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    try {
      await setPersonName(name)
      onDone?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3">
      <Field label="Dein Name">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Markus" autoComplete="given-name" maxLength={40} autoFocus />
      </Field>
      {known.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Namen im Haushalt">
          {known.map((n) => (
            <Chip key={n} active={n.trim().toLocaleLowerCase('de') === name.trim().toLocaleLowerCase('de')} onClick={() => setName(n)}>
              {n}
            </Chip>
          ))}
        </div>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <Button type="submit" disabled={!valid} className="w-full">
        {submitLabel}
      </Button>
    </form>
  )
}

import { useRef, useState, type FormEvent } from 'react'
import { MessageSquarePlus, Send } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Button } from '../../components/ui/Button'
import { Field, TextArea } from '../../components/ui/Field'
import { canSendSuggestion, sendSuggestion, SUGGESTION_MAX, SUGGESTION_MIN } from '../../db'
import { routeHash } from '../../lib/useHashRoute'
import { SettingsCard, SettingsNotice, type Notice } from './SettingsCard'

/** Unterseite „Vorschlag machen“: Änderungswunsch einreichen (landet in docs/AENDERUNGSVORSCHLAEGE.md). */
export function SuggestionCard() {
  const available = useLiveQuery(() => canSendSuggestion(), [])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  // Bleibt bis zum Erfolg gleich, damit ein erneuter Versuch nichts doppelt anlegt
  const id = useRef(crypto.randomUUID())

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    setSending(true)
    setNotice(null)
    try {
      await sendSuggestion(id.current, text)
      id.current = crypto.randomUUID()
      setText('')
      setNotice({ kind: 'ok', text: 'Danke! Dein Vorschlag ist angekommen.' })
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
    } finally {
      setSending(false)
    }
  }

  return (
    <SettingsCard title="Was sollen wir ändern?" icon={<MessageSquarePlus className="size-5" />}>
      {available === false ? (
        <p className="text-sm text-stone-600">
          Vorschläge gehen über den Server deines Haushalts. Verbinde dieses Gerät zuerst unter{' '}
          <a href={routeHash('settings', 'sync')} className="font-semibold text-olive underline">
            Geräte verbinden
          </a>
          .
        </p>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="space-y-3">
          <Field label="Dein Vorschlag">
            <TextArea
              rows={5}
              value={text}
              maxLength={SUGGESTION_MAX}
              readOnly={sending}
              placeholder="Was fehlt dir, was stört dich, und an welcher Stelle in der App?"
              onChange={(e) => {
                setText(e.target.value)
                setNotice(null)
              }}
            />
          </Field>
          <p className="text-xs text-stone-500">
            Der Text wird ohne deinen Namen in der öffentlichen Vorschlagsliste auf GitHub gespeichert. Schreib nichts Persönliches hinein.
          </p>
          <Button type="submit" disabled={!available || sending || text.trim().length < SUGGESTION_MIN}>
            <Send className="size-4" /> {sending ? 'Wird gesendet …' : 'Vorschlag abschicken'}
          </Button>
        </form>
      )}
      <SettingsNotice notice={notice} />
    </SettingsCard>
  )
}

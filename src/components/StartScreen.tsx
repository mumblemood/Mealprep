import { RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'

const STUCK_AFTER_MS = 8_000

/** Ladeanzeige beim Start; hängt die Datenbank, erklärt sie nach kurzer Zeit, was hilft. */
export function StartScreen({ step, stuckAfterMs = STUCK_AFTER_MS }: { step: string; stuckAfterMs?: number }) {
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setStuck(true), stuckAfterMs)
    return () => clearTimeout(timer)
  }, [stuckAfterMs])

  if (!stuck) return <p className="p-6 text-olive-500">Lade Daten …</p>
  return (
    <main role="alert" className="mx-auto flex max-w-md flex-col gap-4 p-6 text-olive-900">
      <h1 className="font-display text-2xl">Die Datenbank antwortet nicht</h1>
      <p>Möglicherweise hält ein zweites Fenster der Bauküche sie fest. Das kannst du tun:</p>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Alle anderen Tabs und Fenster mit der Bauküche schließen.</li>
        <li>Neu laden.</li>
        <li>Wenn es weiter hängt: App ganz schließen oder das Gerät neu starten.</li>
      </ol>
      <p className="font-semibold">Bitte keine App- oder Websitedaten löschen, sonst gehen nicht abgeglichene Änderungen verloren.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-olive-900 px-4 font-semibold text-white"
      >
        <RefreshCw className="size-4" /> Neu laden
      </button>
      <p className="text-sm text-olive-500">Hängt bei: {step}</p>
    </main>
  )
}

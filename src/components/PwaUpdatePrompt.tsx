import { RefreshCw, X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** Hinweis, wenn eine neue App-Version bereitsteht bzw. die App offline nutzbar ist. */
export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // stündlich nach Updates schauen
      if (registration) setInterval(() => void registration.update(), 60 * 60 * 1000)
    },
  })

  if (!needRefresh && !offlineReady) return null
  return (
    <div role="status" className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-stone-900 p-3 text-sm text-white shadow-xl">
      <p className="flex-1">{needRefresh ? 'Neue Version verfügbar.' : 'MealMatrix ist jetzt offline nutzbar.'}</p>
      {needRefresh && (
        <button type="button" onClick={() => void updateServiceWorker(true)} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-white px-3 font-semibold text-stone-900">
          <RefreshCw className="size-4" /> Aktualisieren
        </button>
      )}
      <button
        type="button"
        aria-label="Hinweis schließen"
        onClick={() => {
          setNeedRefresh(false)
          setOfflineReady(false)
        }}
        className="inline-flex size-10 items-center justify-center rounded-lg hover:bg-white/10"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}

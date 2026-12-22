import { Download, Smartphone } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { SettingsCard } from './SettingsCard'
import { usePwa } from './usePwa'

/** Unterseite „App“: Installation und Offline-Hinweis. */
export function AppSettings() {
  const pwa = usePwa()
  return (
    <SettingsCard title="Installation" icon={<Smartphone className="size-5" />}>
      {pwa.standalone ? (
        <p className="text-sm text-stone-600">Bauküche läuft als installierte App.</p>
      ) : pwa.canInstall ? (
        <Button onClick={() => void pwa.install()}>
          <Download className="size-4" /> App installieren
        </Button>
      ) : (
        <p className="text-sm text-stone-600">
          Zum Installieren im Browser-Menü „Zum Startbildschirm hinzufügen“ wählen (Safari: Teilen → Zum Home-Bildschirm).
        </p>
      )}
      <p className="text-xs text-stone-500">Alle Daten liegen lokal in IndexedDB; die App funktioniert vollständig offline.</p>
    </SettingsCard>
  )
}

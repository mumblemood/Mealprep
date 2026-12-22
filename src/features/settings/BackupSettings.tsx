import { useRef, useState, type ChangeEvent } from 'react'
import { Download, HardDrive, Upload } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { createSnapshot, db, isSnapshot, mergeTables } from '../../db'
import { listRecipes } from '../../db/repositories'
import { toISODate } from '../../lib/dates'
import { downloadJson } from '../../lib/download'
import { SettingsCard, SettingsNotice, type Notice } from './SettingsCard'

/** Unterseite „Daten sichern“: JSON-Export und -Import. */
export function BackupSettings() {
  const [notice, setNotice] = useState<Notice>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const exportAll = async () => downloadJson(`baukueche-backup-${toISODate(new Date())}.json`, await createSnapshot(db))

  const exportRecipes = async () => {
    const recipes = await listRecipes()
    downloadJson(`baukueche-rezepte-${toISODate(new Date())}.json`, { app: 'mealmatrix', recipes })
  }

  const importAll = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const data: unknown = JSON.parse(await file.text())
      if (!isSnapshot(data)) throw new Error('Keine Bauküche-Sicherung.')
      const written = await mergeTables(db, data)
      setNotice({ kind: 'ok', text: `${written} Datensätze übernommen (neuere Stände gewinnen).` })
    } catch (err) {
      setNotice({ kind: 'error', text: `Import fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}` })
    }
  }

  return (
    <div className="space-y-3">
      <SettingsNotice notice={notice} />
      <SettingsCard title="Datensicherung (JSON)" icon={<HardDrive className="size-5" />}>
        <p className="text-sm text-stone-600">
          Ohne Backend: Sicherung exportieren und auf einem anderen Gerät importieren. Beim Import gewinnt jeweils der neuere Stand. Die Rezeptdatei lässt sich in der Rezeptbibliothek über „+ → Datei importieren“ einlesen.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void exportAll()}>
            <Download className="size-4" /> Alles exportieren
          </Button>
          <Button variant="secondary" onClick={() => void exportRecipes()}>
            <Download className="size-4" /> Nur Rezepte exportieren
          </Button>
          <Button variant="secondary" onClick={() => fileInput.current?.click()}>
            <Upload className="size-4" /> Sicherung importieren
          </Button>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => void importAll(e)} />
        </div>
      </SettingsCard>
    </div>
  )
}

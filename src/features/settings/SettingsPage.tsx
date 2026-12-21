import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import {
  AlertTriangle,
  Check,
  ClipboardPaste,
  Cloud,
  CloudOff,
  Copy,
  Download,
  HardDrive,
  Loader2,
  RefreshCw,
  Share2,
  Smartphone,
  Upload,
  Wand2,
  Wifi,
  WifiOff,
} from 'lucide-react'
import type { SyncConfig } from '../../types'
import { Button } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { Switch } from '../../components/ui/Switch'
import { createSnapshot, db, isSnapshot, mergeTables } from '../../db'
import { initSync, syncNow } from '../../db/sync'
import { listRecipes } from '../../db/repositories'
import { SupabaseSyncAdapter } from '../../db/syncAdapter'
import { generateSpaceId, loadSyncConfig, saveSyncConfig } from '../../db/syncEngine'
import { downloadJson } from '../../lib/download'
import { toISODate } from '../../lib/dates'
import { decodeShareCode, encodeShareCode, ShareCodeError, wouldOverwrite } from '../../lib/shareCode'
import { DefaultServingsCard } from './DefaultServingsCard'
import { MealSlotsCard } from './MealSlotsCard'
import { usePwa } from './usePwa'
import { HouseholdCard } from '../household/HouseholdCard'
import { HouseholdMembersCard } from '../household/HouseholdMembersCard'
import { useSyncStatus } from './useSyncStatus'
import { FeaturesCard } from './FeaturesCard'
import { useFeatures } from './useFeatures'

const timeFmt = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' })

function Card({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
      <h3 className="flex items-center gap-2 font-semibold">
        {icon} {title}
      </h3>
      {children}
    </section>
  )
}

function Group({ title, scope, children }: { title: string; scope: 'device' | 'household'; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <h2 className="font-display text-lg">{title}</h2>
        <span className="text-xs text-stone-500">{scope === 'device' ? 'nur dieses Gerät' : 'ganzer Haushalt'}</span>
      </div>
      {children}
    </div>
  )
}

type NoticeWhere = 'sync' | 'backup'
type Notice = { kind: 'ok' | 'error'; text: string; where: NoticeWhere } | null

export function SettingsPage() {
  const status = useSyncStatus()
  const features = useFeatures()
  const pwa = usePwa()
  const [config, setConfig] = useState<SyncConfig | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [codeCopied, setCodeCopied] = useState(false)
  const [importText, setImportText] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void loadSyncConfig(db).then(setConfig)
  }, [])

  if (!config) return <p className="text-stone-500">Lade …</p>
  const set = (patch: Partial<SyncConfig>) => setConfig({ ...config, ...patch })
  const spaceValid = config.spaceId.length >= 16
  const complete = Boolean(config.supabaseUrl && config.supabaseAnonKey && spaceValid)

  const test = async () => {
    setBusy(true)
    setNotice(null)
    try {
      await new SupabaseSyncAdapter(config).testConnection()
      setNotice({ kind: 'ok', text: 'Verbindung klappt – Tabellen gefunden.', where: 'sync' })
    } catch (err) {
      setNotice({ kind: 'error', text: `Verbindung fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`, where: 'sync' })
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    setBusy(true)
    await saveSyncConfig(db, {
      ...config,
      supabaseUrl: config.supabaseUrl.trim(),
      supabaseAnonKey: config.supabaseAnonKey.trim(),
      spaceId: config.spaceId.trim(),
    })
    await initSync()
    setBusy(false)
    setNotice({ kind: 'ok', text: config.enabled ? 'Gespeichert – Sync ist aktiv.' : 'Gespeichert – App läuft rein lokal.', where: 'sync' })
  }

  const copySpace = async () => {
    await navigator.clipboard?.writeText(config.spaceId)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const shareCode = complete ? encodeShareCode(config) : ''

  const copyShareCode = async () => {
    try {
      await navigator.clipboard.writeText(shareCode)
      setCodeCopied(true)
      setTimeout(() => setCodeCopied(false), 1500)
    } catch {
      setNotice({ kind: 'error', text: 'Kopieren nicht möglich – bitte den Code im Feld markieren und manuell kopieren.', where: 'sync' })
    }
  }

  const importShareCode = (text: string) => {
    try {
      const incoming = decodeShareCode(text)
      if (wouldOverwrite(config, incoming) && !window.confirm('Vorhandene Zugangsdaten mit denen aus dem Code überschreiben?')) return
      setConfig({ ...config, ...incoming, enabled: true })
      setImportText('')
      setNotice({ kind: 'ok', text: 'Zugangsdaten übernommen. Zum Aktivieren auf „Speichern“ tippen.', where: 'sync' })
      document.getElementById('sync-setup')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof ShareCodeError ? err.message : 'Der Code konnte nicht gelesen werden.', where: 'sync' })
    }
  }

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) importShareCode(text)
      else setNotice({ kind: 'error', text: 'Die Zwischenablage ist leer.', where: 'sync' })
    } catch {
      setNotice({ kind: 'error', text: 'Kein Zugriff auf die Zwischenablage – bitte den Code ins Feld einfügen.', where: 'sync' })
    }
  }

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
      setNotice({ kind: 'ok', text: `${written} Datensätze übernommen (neuere Stände gewinnen).`, where: 'backup' })
    } catch (err) {
      setNotice({ kind: 'error', text: `Import fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}`, where: 'backup' })
    }
  }

  const StatusIcon = status.mode === 'local' ? HardDrive : status.state === 'error' ? CloudOff : status.state === 'syncing' ? Loader2 : Cloud

  const syncActive = status.mode === 'supabase'
  const noticeFor = (where: NoticeWhere) =>
    notice?.where === where && (
      <p role="status" className={`rounded-xl p-3 text-sm ${notice.kind === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
        {notice.text}
      </p>
    )

  return (
    <section className="space-y-6">
      <PageHeader title="Optionen" />

      <Group title="Funktionen" scope="device">
        <FeaturesCard />
      </Group>

      <Group title="Essen & Planer" scope="household">
        <DefaultServingsCard />
        <MealSlotsCard />
      </Group>

      {features.household && (
        <Group title="Haushalt" scope="household">
          <HouseholdCard />
          <HouseholdMembersCard />
        </Group>
      )}

      {(features.syncSetup || syncActive) && (
        <Group title="Geräte verbinden" scope="household">
          {noticeFor('sync')}
          <Card title="Status" icon={<StatusIcon className={`size-5 ${status.state === 'syncing' ? 'animate-spin' : ''}`} />}>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-stone-500">Modus</dt>
              <dd>{status.mode === 'local' ? 'Lokal (nur dieses Gerät)' : 'Supabase-Sync'}</dd>
              <dt className="text-stone-500">Netz</dt>
              <dd className="flex items-center gap-1">
                {pwa.online ? <Wifi className="size-4 text-green-700" /> : <WifiOff className="size-4 text-amber-700" />}
                {pwa.online ? 'online' : 'offline – alles funktioniert weiter'}
              </dd>
              {status.mode === 'supabase' && (
                <>
                  <dt className="text-stone-500">Letzter Abgleich</dt>
                  <dd>{status.lastSyncedAt ? timeFmt.format(new Date(status.lastSyncedAt)) : 'noch nie'}</dd>
                </>
              )}
            </dl>
            {status.error && (
              <p className="flex items-start gap-1.5 rounded-lg bg-red-50 p-2 text-sm text-red-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {status.error}
              </p>
            )}
            {status.mode === 'supabase' && (
              <Button variant="secondary" onClick={() => void syncNow()} disabled={status.state === 'syncing'}>
                <RefreshCw className={`size-4 ${status.state === 'syncing' ? 'animate-spin' : ''}`} /> Jetzt synchronisieren
              </Button>
            )}
          </Card>

          {features.syncSetup && (
            <details id="sync-setup" open={!config.enabled} className="group scroll-mt-20">
              <summary className="flex min-h-11 cursor-pointer items-center rounded-xl px-1 text-sm font-semibold text-olive-700">
                Sync einrichten und Zugang teilen
              </summary>
              <div className="space-y-4 pt-2">
                <Card title="Multi-Device-Sync (Supabase)" icon={<Cloud className="size-5" />}>
                  <p className="text-sm text-stone-600">
                    Einmalig im Supabase-Projekt <code className="rounded bg-stone-100 px-1">supabase/schema.sql</code> im SQL-Editor ausführen. Danach auf
                    jedem Gerät dieselbe URL, denselben Anon-Key und dieselbe <strong>Sync-Raum-ID</strong> eintragen.
                  </p>
                  <Switch
                    checked={config.enabled}
                    onChange={(v) => set({ enabled: v })}
                    label="Sync aktivieren"
                    hint={config.enabled ? 'Daten werden automatisch abgeglichen' : 'App läuft rein lokal'}
                  />
                  <Field label="Supabase-URL">
                    <TextInput
                      value={config.supabaseUrl}
                      onChange={(e) => set({ supabaseUrl: e.target.value })}
                      placeholder="https://xyz.supabase.co"
                      inputMode="url"
                      autoComplete="off"
                    />
                  </Field>
                  <Field label="Anon-Key (öffentlich)">
                    <TextInput
                      value={config.supabaseAnonKey}
                      onChange={(e) => set({ supabaseAnonKey: e.target.value })}
                      placeholder="eyJhbGciOi…"
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </Field>
                  <Field label="Sync-Raum-ID (geheim halten, mind. 16 Zeichen)">
                    <div className="flex gap-2">
                      <TextInput
                        value={config.spaceId}
                        onChange={(e) => set({ spaceId: e.target.value })}
                        autoComplete="off"
                        spellCheck={false}
                        className="font-mono"
                      />
                      <Button variant="secondary" onClick={() => set({ spaceId: generateSpaceId() })} title="Neue ID erzeugen" aria-label="Neue ID erzeugen">
                        <Wand2 className="size-4" />
                      </Button>
                      <Button variant="secondary" onClick={() => void copySpace()} disabled={!config.spaceId} aria-label="ID kopieren">
                        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                      </Button>
                    </div>
                  </Field>
                  {config.spaceId && !spaceValid && <p className="text-xs text-amber-800">Die ID ist zu kurz.</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => void test()} disabled={!complete || busy}>
                      Verbindung testen
                    </Button>
                    <Button onClick={() => void save()} disabled={busy || (config.enabled && !complete)}>
                      Speichern
                    </Button>
                  </div>
                </Card>

                <Card title="Zugang teilen" icon={<Share2 className="size-5" />}>
                  <p className="text-sm text-stone-600">
                    Ein Code mit URL, Anon-Key und Sync-Raum-ID. Auf dem anderen Gerät einfügen, fertig. Der Code ist nur kodiert, nicht verschlüsselt –
                    behandle ihn wie ein Passwort.
                  </p>
                  <Field label="Dein Teilen-Code">
                    <textarea
                      readOnly
                      rows={3}
                      value={shareCode}
                      placeholder="Erscheint, sobald URL, Anon-Key und Sync-Raum-ID eingetragen sind."
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 font-mono text-xs break-all outline-none"
                    />
                  </Field>
                  <Button variant="secondary" onClick={() => void copyShareCode()} disabled={!shareCode}>
                    {codeCopied ? <Check className="size-4" /> : <Copy className="size-4" />} {codeCopied ? 'Kopiert' : 'Code kopieren'}
                  </Button>

                  <div className="border-t border-stone-200 pt-3">
                    <Field label="Code von einem anderen Gerät importieren">
                      <textarea
                        rows={2}
                        value={importText}
                        onChange={(e) => setImportText(e.target.value)}
                        placeholder="BAUKUECHE1:…"
                        spellCheck={false}
                        className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-green-700"
                      />
                    </Field>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button onClick={() => importShareCode(importText)} disabled={!importText.trim()}>
                        <Upload className="size-4" /> Importieren
                      </Button>
                      {'readText' in (navigator.clipboard ?? {}) && (
                        <Button variant="secondary" onClick={() => void pasteFromClipboard()}>
                          <ClipboardPaste className="size-4" /> Aus Zwischenablage
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              </div>
            </details>
          )}
        </Group>
      )}

      <Group title="Daten sichern" scope="device">
        {noticeFor('backup')}
        <Card title="Datensicherung (JSON)" icon={<HardDrive className="size-5" />}>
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
        </Card>
      </Group>

      <Group title="App" scope="device">
        <Card title="App" icon={<Smartphone className="size-5" />}>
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
        </Card>
      </Group>
    </section>
  )
}

import { useEffect, useState } from 'react'
import { AlertTriangle, Check, ClipboardPaste, Cloud, CloudOff, Copy, HardDrive, Loader2, RefreshCw, Share2, Upload, Wand2, Wifi, WifiOff } from 'lucide-react'
import type { SyncConfig } from '../../types'
import { Button } from '../../components/ui/Button'
import { Field, TextInput } from '../../components/ui/Field'
import { Switch } from '../../components/ui/Switch'
import { db } from '../../db'
import { initSync, syncNow } from '../../db/sync'
import { SupabaseSyncAdapter } from '../../db/syncAdapter'
import { generateSpaceId, loadSyncConfig, saveSyncConfig } from '../../db/syncEngine'
import { decodeShareCode, encodeShareCode, ShareCodeError, wouldOverwrite } from '../../lib/shareCode'
import { SettingsCard, SettingsNotice, type Notice } from './SettingsCard'
import { useFeatures } from './useFeatures'
import { usePwa } from './usePwa'
import { useSyncStatus } from './useSyncStatus'

const timeFmt = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' })

/** Unterseite „Geräte verbinden“: Sync-Status, Einrichtung und Teilen-Code. */
export function SyncSettings() {
  const status = useSyncStatus()
  const features = useFeatures()
  const pwa = usePwa()
  const [config, setConfig] = useState<SyncConfig | null>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [codeCopied, setCodeCopied] = useState(false)
  const [importText, setImportText] = useState('')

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
      setNotice({ kind: 'ok', text: 'Verbindung klappt – Tabellen gefunden.' })
    } catch (err) {
      setNotice({ kind: 'error', text: `Verbindung fehlgeschlagen: ${err instanceof Error ? err.message : String(err)}` })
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
    setNotice({ kind: 'ok', text: config.enabled ? 'Gespeichert – Sync ist aktiv.' : 'Gespeichert – App läuft rein lokal.' })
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
      setNotice({ kind: 'error', text: 'Kopieren nicht möglich – bitte den Code im Feld markieren und manuell kopieren.' })
    }
  }

  const importShareCode = (text: string) => {
    try {
      const incoming = decodeShareCode(text)
      if (wouldOverwrite(config, incoming) && !window.confirm('Vorhandene Zugangsdaten mit denen aus dem Code überschreiben?')) return
      setConfig({ ...config, ...incoming, enabled: true })
      setImportText('')
      setNotice({ kind: 'ok', text: 'Zugangsdaten übernommen. Zum Aktivieren auf „Speichern“ tippen.' })
      document.getElementById('sync-setup')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    } catch (err) {
      setNotice({ kind: 'error', text: err instanceof ShareCodeError ? err.message : 'Der Code konnte nicht gelesen werden.' })
    }
  }

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) importShareCode(text)
      else setNotice({ kind: 'error', text: 'Die Zwischenablage ist leer.' })
    } catch {
      setNotice({ kind: 'error', text: 'Kein Zugriff auf die Zwischenablage – bitte den Code ins Feld einfügen.' })
    }
  }

  const StatusIcon = status.mode === 'local' ? HardDrive : status.state === 'error' ? CloudOff : status.state === 'syncing' ? Loader2 : Cloud

  return (
    <div className="space-y-3">
      <SettingsNotice notice={notice} />
      <SettingsCard title="Status" icon={<StatusIcon className={`size-5 ${status.state === 'syncing' ? 'animate-spin' : ''}`} />}>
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
      </SettingsCard>

      {features.syncSetup && (
        <details id="sync-setup" open={!config.enabled} className="group scroll-mt-20">
          <summary className="flex min-h-11 cursor-pointer items-center rounded-xl px-1 text-sm font-semibold text-olive-700">
            Sync einrichten und Zugang teilen
          </summary>
          <div className="space-y-4 pt-2">
            <SettingsCard title="Multi-Device-Sync (Supabase)" icon={<Cloud className="size-5" />}>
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
            </SettingsCard>

            <SettingsCard title="Zugang teilen" icon={<Share2 className="size-5" />}>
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
            </SettingsCard>
          </div>
        </details>
      )}
    </div>
  )
}

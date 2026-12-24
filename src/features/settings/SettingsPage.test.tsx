import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db, getMyDiet, setFeature } from '../../db'
import { loadSyncConfig } from '../../db/syncEngine'
import { getCourseShares, getDefaultServings, setDefaultServings } from '../../db/preferences'
import { SettingsPage } from './SettingsPage'

beforeEach(async () => {
  await db.delete()
  await db.open()
})
afterEach(async () => {
  cleanup()
  // Laufende Live-Abfragen (z. B. Standard-Portionen) ausklingen lassen, bevor die nächste Runde die DB löscht
  await new Promise((r) => setTimeout(r, 30))
})

describe('SettingsPage', () => {
  it('zeigt den Local-Modus und speichert eine Sync-Konfiguration', async () => {
    render(<SettingsPage params={['sync']} />)
    expect(await screen.findByText('Lokal (nur dieses Gerät)')).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText('https://xyz.supabase.co'), { target: { value: 'https://demo.supabase.co' } })
    fireEvent.change(screen.getByPlaceholderText('eyJhbGciOi…'), { target: { value: 'anon-key' } })
    fireEvent.click(screen.getByRole('button', { name: 'Neue ID erzeugen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))

    await waitFor(async () => {
      const cfg = await loadSyncConfig(db)
      expect(cfg.supabaseUrl).toBe('https://demo.supabase.co')
      expect(cfg.spaceId).toHaveLength(24)
      expect(cfg.enabled).toBe(false)
    })
  })
})

describe('Zugang teilen', () => {
  const code = () => (screen.getByLabelText('Dein Teilen-Code') as HTMLTextAreaElement).value

  it('erzeugt einen Code und importiert ihn mit Rückfrage vorm Überschreiben', async () => {
    const { encodeShareCode } = await import('../../lib/shareCode')
    render(<SettingsPage params={['sync']} />)
    await screen.findByText('Lokal (nur dieses Gerät)')
    expect(code()).toBe('')

    // Import in leere Felder: keine Rückfrage
    const incoming = { supabaseUrl: 'https://a.supabase.co', supabaseAnonKey: 'key-a', spaceId: 'abcdefghjkmnpqrstuvwxyz2' }
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    fireEvent.change(screen.getByPlaceholderText('BAUKUECHE1:…'), { target: { value: encodeShareCode(incoming) } })
    fireEvent.click(screen.getByRole('button', { name: 'Importieren' }))
    expect(confirmSpy).not.toHaveBeenCalled()
    expect((screen.getByPlaceholderText('https://xyz.supabase.co') as HTMLInputElement).value).toBe('https://a.supabase.co')
    expect(code()).toBe(encodeShareCode(incoming))

    // Abweichender Code: Rückfrage, abgelehnt → bleibt
    fireEvent.change(screen.getByPlaceholderText('BAUKUECHE1:…'), { target: { value: encodeShareCode({ ...incoming, supabaseUrl: 'https://b.supabase.co' }) } })
    fireEvent.click(screen.getByRole('button', { name: 'Importieren' }))
    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect((screen.getByPlaceholderText('https://xyz.supabase.co') as HTMLInputElement).value).toBe('https://a.supabase.co')

    // Bestätigt → überschrieben
    confirmSpy.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Importieren' }))
    expect((screen.getByPlaceholderText('https://xyz.supabase.co') as HTMLInputElement).value).toBe('https://b.supabase.co')
    confirmSpy.mockRestore()
  })

  it('meldet ungültige Codes', async () => {
    render(<SettingsPage params={['sync']} />)
    await screen.findByText('Lokal (nur dieses Gerät)')
    fireEvent.change(screen.getByPlaceholderText('BAUKUECHE1:…'), { target: { value: 'quatsch' } })
    fireEvent.click(screen.getByRole('button', { name: 'Importieren' }))
    expect(screen.getByRole('status').textContent).toMatch(/kein Bauküche-Code/)
  })
})

describe('Standard-Portionen', () => {
  it('stellt einen gemeinsamen Wert für alle Bereiche ein', async () => {
    render(<SettingsPage params={['meals']} />)
    const output = await screen.findByRole('status', { name: 'Standard-Portionen' })
    expect(output.textContent).toBe('2')
    fireEvent.click(screen.getByRole('button', { name: 'Mehr Portionen' }))
    await waitFor(async () => expect(await getDefaultServings()).toBe(3))
    await waitFor(() => expect(screen.getByRole('status', { name: 'Standard-Portionen' }).textContent).toBe('3'))
  })
})

describe('Mengen mit Vorspeise', () => {
  it('stellt die Anteile für den Haushalt ein und setzt sie zurück', async () => {
    await setDefaultServings(4)
    render(<SettingsPage params={['meals']} />)
    const main = await screen.findByRole('radiogroup', { name: 'Hauptspeise' })
    const option = (group: HTMLElement, name: string) => within(group).getByRole('radio', { name }) as HTMLInputElement
    expect(option(main, '¾').checked).toBe(true)
    expect(option(screen.getByRole('radiogroup', { name: 'Normales Gericht als Vorspeise' }), '¼').checked).toBe(true)
    expect(screen.queryByRole('button', { name: 'Auf Standard zurücksetzen' })).toBeNull()

    fireEvent.click(option(main, '½'))
    await waitFor(async () => expect(await getCourseShares()).toEqual({ main: 0.5, starter: 0.75, dishAsStarter: 0.25 }))
    expect(await getDefaultServings()).toBe(4)
    await waitFor(() => expect(main.textContent).toContain('100 g statt 200 g'))

    fireEvent.click(await screen.findByRole('button', { name: 'Auf Standard zurücksetzen' }))
    await waitFor(async () => expect((await getCourseShares()).main).toBe(0.75))
  })
})

describe('Ernährung', () => {
  it('speichert den persönlichen Vorfilter und zeigt ihn in der Übersicht', async () => {
    const { unmount } = render(<SettingsPage params={['diet']} />)
    fireEvent.click(await screen.findByRole('radio', { name: /Vegetarisch/ }))
    await waitFor(async () => expect(await getMyDiet()).toBe('vegetarian'))
    unmount()
    render(<SettingsPage />)
    expect(await screen.findByText('Nur vegetarisch anzeigen')).toBeTruthy()
  })
})

describe('Übersicht', () => {
  it('verlinkt jeden Bereich und zeigt den aktuellen Stand statt der Einstellungen selbst', async () => {
    render(<SettingsPage />)
    expect(await screen.findByText(/^2 Portionen · /)).toBeTruthy()
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '#/settings/features',
      '#/settings/meals',
      '#/settings/diet',
      '#/settings/household',
      '#/settings/sync',
      '#/settings/backup',
      '#/settings/app',
      '#/settings/suggest',
    ])
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('lässt ausgeschaltete Bereiche weg und zählt sie', async () => {
    await setFeature('syncSetup', false)
    render(<SettingsPage params={['sync']} />)
    // Der ausgeblendete Bereich fällt auf die Übersicht zurück
    expect(await screen.findByText(/^1 von \d+ ausgeschaltet$/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Geräte verbinden/ })).toBeNull()
  })
})

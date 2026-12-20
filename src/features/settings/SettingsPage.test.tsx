import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db } from '../../db'
import { loadSyncConfig } from '../../db/syncEngine'
import { getDefaultServings } from '../../db/preferences'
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
    render(<SettingsPage />)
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
    render(<SettingsPage />)
    await screen.findByText('Lokal (nur dieses Gerät)')
    expect(code()).toBe('')

    // Import in leere Felder: keine Rückfrage
    const incoming = { supabaseUrl: 'https://a.supabase.co', supabaseAnonKey: 'key-a', spaceId: 'abcdefghjkmnpqrstuvwxyz2' }
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    fireEvent.change(screen.getByPlaceholderText('MEALMATRIX1:…'), { target: { value: encodeShareCode(incoming) } })
    fireEvent.click(screen.getByRole('button', { name: 'Importieren' }))
    expect(confirmSpy).not.toHaveBeenCalled()
    expect((screen.getByPlaceholderText('https://xyz.supabase.co') as HTMLInputElement).value).toBe('https://a.supabase.co')
    expect(code()).toBe(encodeShareCode(incoming))

    // Abweichender Code: Rückfrage, abgelehnt → bleibt
    fireEvent.change(screen.getByPlaceholderText('MEALMATRIX1:…'), { target: { value: encodeShareCode({ ...incoming, supabaseUrl: 'https://b.supabase.co' }) } })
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
    render(<SettingsPage />)
    await screen.findByText('Lokal (nur dieses Gerät)')
    fireEvent.change(screen.getByPlaceholderText('MEALMATRIX1:…'), { target: { value: 'quatsch' } })
    fireEvent.click(screen.getByRole('button', { name: 'Importieren' }))
    expect(screen.getByRole('status').textContent).toMatch(/kein MealMatrix-Code/)
  })
})

describe('Standard-Portionen', () => {
  it('stellt einen gemeinsamen Wert für alle Bereiche ein', async () => {
    render(<SettingsPage />)
    const output = await screen.findByRole('status', { name: 'Standard-Portionen' })
    expect(output.textContent).toBe('2')
    fireEvent.click(screen.getByRole('button', { name: 'Mehr Portionen' }))
    await waitFor(async () => expect(await getDefaultServings()).toBe(3))
    await waitFor(() => expect(screen.getByRole('status', { name: 'Standard-Portionen' }).textContent).toBe('3'))
  })
})

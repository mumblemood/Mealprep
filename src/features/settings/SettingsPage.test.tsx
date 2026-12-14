import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db } from '../../db'
import { loadSyncConfig } from '../../db/syncEngine'
import { SettingsPage } from './SettingsPage'

beforeEach(async () => {
  await db.delete()
  await db.open()
})
afterEach(cleanup)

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

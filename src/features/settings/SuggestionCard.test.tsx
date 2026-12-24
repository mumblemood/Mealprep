import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { db } from '../../db'
import { saveSyncConfig } from '../../db/syncEngine'
import { SuggestionCard } from './SuggestionCard'

beforeEach(async () => {
  await db.delete()
  await db.open()
})
afterEach(async () => {
  cleanup()
  vi.unstubAllGlobals()
  await new Promise((r) => setTimeout(r, 30))
})

it('verweist ohne Verbindung auf „Geräte verbinden“', async () => {
  render(<SuggestionCard />)
  expect((await screen.findByRole('link', { name: 'Geräte verbinden' })).getAttribute('href')).toBe('#/settings/sync')
  expect(screen.queryByRole('button')).toBeNull()
})

it('behält den Text bei einem Fehler, wiederholt mit derselben ID und leert nach Erfolg', async () => {
  await saveSyncConfig(db, { enabled: true, supabaseUrl: 'https://abc.supabase.co', supabaseAnonKey: 'key', spaceId: 'raum-1234567890abcdef' })
  const fetchFn = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError()).mockResolvedValueOnce(new Response(null, { status: 201 }))
  vi.stubGlobal('fetch', fetchFn)
  render(<SuggestionCard />)
  const field = screen.getByLabelText('Dein Vorschlag') as HTMLTextAreaElement
  fireEvent.change(field, { target: { value: 'Dunkler Modus' } })
  const send = () => screen.getByRole('button', { name: 'Vorschlag abschicken' }) as HTMLButtonElement
  await vi.waitFor(() => expect(send().disabled).toBe(false))

  fireEvent.click(send())
  expect(await screen.findByText(/Keine Verbindung/)).toBeTruthy()
  expect(field.value).toBe('Dunkler Modus')

  fireEvent.click(send())
  expect(await screen.findByText(/ist angekommen/)).toBeTruthy()
  expect(field.value).toBe('')
  const ids = fetchFn.mock.calls.map(([, init]) => (JSON.parse(init!.body as string) as { id: string }).id)
  expect(ids[0]).toBe(ids[1])
})

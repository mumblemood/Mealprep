import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MealMatrixDB } from './database'
import { fetchRecipePage } from './recipeLink'
import { saveSyncConfig } from './syncEngine'

let db: MealMatrixDB
beforeEach(async () => {
  db = new MealMatrixDB(`link-${Math.random()}`)
  await db.open()
})

describe('fetchRecipePage', () => {
  it('verlangt einen eingerichteten Sync', async () => {
    const fetchFn = vi.fn()
    await expect(fetchRecipePage('https://x.de', db, fetchFn)).rejects.toThrow(/Sync/)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('ruft die Edge Function mit Sync-Raum auf', async () => {
    await saveSyncConfig(db, { enabled: true, supabaseUrl: 'https://abc.supabase.co/', supabaseAnonKey: 'key', spaceId: 'raum-1234567890abcdef' })
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ url: 'https://x.de/final', jsonld: [{ '@type': 'Recipe' }], meta: {} }), { status: 200 }))
    const page = await fetchRecipePage('https://x.de', db, fetchFn as unknown as typeof fetch)
    expect(page.url).toBe('https://x.de/final')
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://abc.supabase.co/functions/v1/recipe-import')
    expect((init.headers as Record<string, string>)['x-mealmatrix-space']).toBe('raum-1234567890abcdef')
  })

  it('reicht Fehlermeldungen der Funktion weiter', async () => {
    await saveSyncConfig(db, { enabled: true, supabaseUrl: 'https://abc.supabase.co', supabaseAnonKey: 'key', spaceId: 'raum-1234567890abcdef' })
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ error: 'Die Seite antwortet mit Fehler 404.' }), { status: 502 }))
    await expect(fetchRecipePage('https://x.de', db, fetchFn as unknown as typeof fetch)).rejects.toThrow('Fehler 404')
  })
})

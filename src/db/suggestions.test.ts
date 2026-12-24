import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MealMatrixDB } from './database'
import { canSendSuggestion, sendSuggestion } from './suggestions'
import { saveSyncConfig } from './syncEngine'

const ID = 'aaaaaaaa-0000-4000-8000-000000000001'
let db: MealMatrixDB
beforeEach(async () => {
  db = new MealMatrixDB(`suggestion-${Math.random()}`)
  await db.open()
})
const connect = () => saveSyncConfig(db, { enabled: true, supabaseUrl: 'https://abc.supabase.co/', supabaseAnonKey: 'key', spaceId: 'raum-1234567890abcdef' })
const answer = (status: number) => vi.fn<typeof fetch>(async () => new Response(null, { status }))

describe('sendSuggestion', () => {
  it('verlangt einen Server', async () => {
    const fetchFn = answer(201)
    expect(await canSendSuggestion(db)).toBe(false)
    await expect(sendSuggestion(ID, 'Dunkler Modus', db, fetchFn)).rejects.toThrow(/verbunden/)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('schickt nur ID und Text, nicht die geheime Sync-Raum-ID', async () => {
    await connect()
    const fetchFn = answer(201)
    await sendSuggestion(ID, '  Dunkler Modus ', db, fetchFn)
    const [url, init] = fetchFn.mock.calls[0]!
    expect(url).toBe('https://abc.supabase.co/rest/v1/change_suggestions')
    expect(JSON.parse(init!.body as string)).toEqual({ id: ID, text: 'Dunkler Modus' })
    expect(JSON.stringify(init)).not.toContain('raum-')
  })

  it('wertet eine schon vorhandene ID als Erfolg und meldet andere Fehler', async () => {
    await connect()
    await expect(sendSuggestion(ID, 'Text', db, answer(409))).resolves.toBeUndefined()
    await expect(sendSuggestion(ID, 'Text', db, answer(429))).rejects.toThrow(/sehr viele/)
    await expect(sendSuggestion(ID, 'Text', db, answer(500))).rejects.toThrow('Fehler 500')
    await expect(sendSuggestion(ID, 'Text', db, vi.fn<typeof fetch>().mockRejectedValue(new TypeError()))).rejects.toThrow(/Keine Verbindung/)
  })
})

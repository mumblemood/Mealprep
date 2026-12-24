import { db as defaultDb, type MealMatrixDB } from './database'
import { envSyncConfig, hasSupabaseConfig } from './syncAdapter'
import { loadSyncConfig } from './syncEngine'

export const SUGGESTION_MIN = 3
export const SUGGESTION_MAX = 2000

export class SuggestionError extends Error {}

/** Server für Vorschläge: der im Build hinterlegte, sonst der auf dem Gerät eingerichtete. */
async function suggestionServer(db: MealMatrixDB) {
  const { supabaseUrl, supabaseAnonKey } = hasSupabaseConfig() ? envSyncConfig() : await loadSyncConfig(db)
  return supabaseUrl && supabaseAnonKey ? { url: supabaseUrl.replace(/\/+$/, ''), key: supabaseAnonKey } : null
}

export async function canSendSuggestion(db: MealMatrixDB = defaultDb): Promise<boolean> {
  return (await suggestionServer(db)) !== null
}

/**
 * Reicht einen Änderungsvorschlag ein. Bei erneutem Versuch dieselbe `id` mitgeben,
 * dann entsteht kein doppelter Eintrag, falls der erste doch angekommen war.
 */
export async function sendSuggestion(
  id: string,
  text: string,
  db: MealMatrixDB = defaultDb,
  fetchFn: typeof fetch = (...args) => fetch(...args),
): Promise<void> {
  const server = await suggestionServer(db)
  if (!server) throw new SuggestionError('Zum Abschicken muss dieses Gerät verbunden sein (Optionen → Geräte verbinden).')
  let res: Response
  try {
    res = await fetchFn(`${server.url}/rest/v1/change_suggestions`, {
      method: 'POST',
      headers: {
        apikey: server.key,
        // Nur alte anon-Schlüssel (JWT) gehören auch in Authorization
        ...(server.key.startsWith('eyJ') ? { Authorization: `Bearer ${server.key}` } : {}),
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ id, text: text.trim() }),
    })
  } catch {
    throw new SuggestionError('Keine Verbindung zum Server. Dein Text bleibt hier stehen, versuch es später noch einmal.')
  }
  // 409: Diese ID liegt schon auf dem Server, der erste Versuch war also erfolgreich
  if (res.ok || res.status === 409) return
  if (res.status === 429) throw new SuggestionError('Gerade kommen sehr viele Vorschläge an. Bitte versuch es in einer Stunde noch einmal.')
  throw new SuggestionError(`Der Vorschlag konnte nicht gespeichert werden (Fehler ${res.status}).`)
}

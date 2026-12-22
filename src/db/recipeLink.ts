import type { FetchedRecipePage } from '../lib/recipeLinkImport'
import { db as defaultDb, type MealMatrixDB } from './database'
import { loadSyncConfig } from './syncEngine'

/** Name der Supabase Edge Function (supabase/functions/recipe-import). */
export const RECIPE_IMPORT_FUNCTION = 'recipe-import'

export class RecipeLinkError extends Error {}

/**
 * Lädt eine Rezeptseite über die Edge Function – der Browser darf fremde Seiten
 * wegen CORS nicht selbst lesen. Braucht den eingerichteten Supabase-Sync
 * (Server, Schlüssel, Sync-Raum).
 */
export async function fetchRecipePage(
  url: string,
  db: MealMatrixDB = defaultDb,
  fetchFn: typeof fetch = (...args) => fetch(...args),
): Promise<FetchedRecipePage> {
  const config = await loadSyncConfig(db)
  if (!config.supabaseUrl || !config.supabaseAnonKey || !config.spaceId)
    throw new RecipeLinkError('Für den Import per Link muss der Sync eingerichtet sein (Optionen → Geräte verbinden).')
  let res: Response
  try {
    res = await fetchFn(`${config.supabaseUrl.replace(/\/+$/, '')}/functions/v1/${RECIPE_IMPORT_FUNCTION}`, {
      method: 'POST',
      headers: {
        apikey: config.supabaseAnonKey,
        // Nur alte anon-Schlüssel (JWT) gehören auch in Authorization
        ...(config.supabaseAnonKey.startsWith('eyJ') ? { Authorization: `Bearer ${config.supabaseAnonKey}` } : {}),
        'Content-Type': 'application/json',
        'x-mealmatrix-space': config.spaceId,
      },
      body: JSON.stringify({ url }),
    })
  } catch {
    throw new RecipeLinkError('Keine Verbindung zum Server. Bist du online?')
  }
  const body = (await res.json().catch(() => ({}))) as Partial<FetchedRecipePage> & { error?: string }
  if (res.status === 404 && !body.error) throw new RecipeLinkError('Der Import-Dienst ist auf dem Server noch nicht eingerichtet (Edge Function „recipe-import“).')
  if (!res.ok) throw new RecipeLinkError(body.error ?? `Abruf fehlgeschlagen (${res.status}).`)
  return { url: typeof body.url === 'string' ? body.url : url, jsonld: Array.isArray(body.jsonld) ? body.jsonld : [], meta: body.meta ?? {} }
}

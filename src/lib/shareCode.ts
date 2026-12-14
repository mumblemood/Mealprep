import type { SyncConfig } from '../types'

/** Präfix + Version, damit Codes erkennbar und später erweiterbar sind. */
export const SHARE_PREFIX = 'MEALMATRIX1:'

export type ShareableSyncFields = Pick<SyncConfig, 'supabaseUrl' | 'supabaseAnonKey' | 'spaceId'>

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

/**
 * Verpackt URL, Anon-Key und Sync-Raum-ID in einen kopierbaren Text.
 * Achtung: Base64 ist eine Kodierung, keine Verschlüsselung – der Code ist so
 * vertraulich wie die Sync-Raum-ID selbst.
 */
export function encodeShareCode(fields: ShareableSyncFields): string {
  const payload = JSON.stringify({ u: fields.supabaseUrl.trim(), k: fields.supabaseAnonKey.trim(), s: fields.spaceId.trim() })
  return SHARE_PREFIX + toBase64Url(payload)
}

export class ShareCodeError extends Error {}

/** Liest einen Teilen-Code (Leerzeichen/Zeilenumbrüche aus Messengern werden ignoriert). */
export function decodeShareCode(text: string): ShareableSyncFields {
  const compact = text.replace(/\s+/g, '')
  if (!compact.toUpperCase().startsWith(SHARE_PREFIX)) {
    throw new ShareCodeError('Das ist kein MealMatrix-Code (er beginnt mit „MEALMATRIX1:“).')
  }
  let data: unknown
  try {
    data = JSON.parse(fromBase64Url(compact.slice(SHARE_PREFIX.length)))
  } catch {
    throw new ShareCodeError('Der Code ist beschädigt – bitte vollständig kopieren.')
  }
  const o = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>
  const fields = {
    supabaseUrl: typeof o.u === 'string' ? o.u : '',
    supabaseAnonKey: typeof o.k === 'string' ? o.k : '',
    spaceId: typeof o.s === 'string' ? o.s : '',
  }
  if (!/^https?:\/\//.test(fields.supabaseUrl) || !fields.supabaseAnonKey || fields.spaceId.length < 16) {
    throw new ShareCodeError('Der Code ist unvollständig.')
  }
  return fields
}

/** Würde ein Import bereits eingetragene, abweichende Werte überschreiben? */
export function wouldOverwrite(current: ShareableSyncFields, incoming: ShareableSyncFields): boolean {
  return (['supabaseUrl', 'supabaseAnonKey', 'spaceId'] as const).some(
    (k) => current[k].trim() !== '' && current[k].trim() !== incoming[k].trim(),
  )
}

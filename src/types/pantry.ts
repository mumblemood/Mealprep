import type { ID, ISODateTime, SyncMeta } from './common'

/**
 * „Ist da“-Eintrag im Vorrat: ein Lebensmittel, das einfach angetippt wurde –
 * ohne Menge, MHD oder Lagerort. Vorhanden heißt: Eintrag existiert und ist
 * nicht gelöscht. Wieder abwählen setzt `deletedAt`.
 * ID = `have:<Schlüssel des Namens>`, damit zwei Geräte dasselbe Lebensmittel
 * nur einmal eintragen.
 */
export interface PantryItem extends SyncMeta {
  id: ID
  name: string
  createdAt: ISODateTime
}

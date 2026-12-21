import type { ID, SyncMeta } from './common'

/**
 * Favorit einer Person im Haushalt. Favoriten sind Geschmackssache und
 * gehören deshalb nicht ins (geteilte) Rezept.
 * ID = `<personKey>:<recipeId>`, damit jede Person je Rezept genau einen Eintrag hat.
 */
export interface RecipeFavorite extends SyncMeta {
  id: ID
  /** Name der Person, wie sie ihn auf ihrem Gerät eingegeben hat. */
  person: string
  recipeId: ID
  favorite: boolean
}

/**
 * Mitglied des Haushalts: jedes Gerät meldet den Namen seiner Person an.
 * ID = `personKey(name)`, damit zwei Geräte derselben Person nur einen Eintrag ergeben.
 */
export interface HouseholdMember extends SyncMeta {
  id: ID
  /** Name, wie er zuletzt auf einem Gerät eingegeben wurde. */
  name: string
  /** Zeitpunkt der ersten Anmeldung (ISO). */
  joinedAt: string
}

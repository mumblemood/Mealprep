import type { Spice, SpiceStock } from '../types'

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true })

/** Vergleich wie im Supermarktregal: alphabetisch, Umlaute wie Grundbuchstaben (Ä bei A). */
export const compareSpiceNames = (a: string, b: string): number => collator.compare(a.trim(), b.trim())

/** Schlüssel eines Gewürznamens: klein, ohne Umlaute/Akzente, Leerraum vereinheitlicht. */
export function spiceKey(name: string): string {
  return name
    .trim()
    .toLocaleLowerCase('de')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
}

export const spiceId = (name: string): string => `spice:${spiceKey(name)}`

/** Schreibweise beim Anlegen: Leerraum bereinigt, erster Buchstabe groß. */
export function tidySpiceName(name: string): string {
  const t = name.trim().replace(/\s+/g, ' ')
  return t ? t.charAt(0).toLocaleUpperCase('de') + t.slice(1) : t
}

/** Regal-Buchstabe: Umlaute zählen zum Grundbuchstaben, Ziffern/Sonderzeichen unter „#“. */
export function shelfLetter(name: string): string {
  const first = spiceKey(name).charAt(0).toUpperCase()
  return /^[A-Z]$/.test(first) ? first : '#'
}

export interface SpiceShelf {
  letter: string
  spices: Spice[]
}

/** Alphabetisch sortiert und nach Anfangsbuchstaben gruppiert („#“ zuerst, wie A–Z davor). */
export function groupSpicesByLetter(spices: Spice[]): SpiceShelf[] {
  const sorted = [...spices].sort((a, b) => compareSpiceNames(a.name, b.name))
  const shelves: SpiceShelf[] = []
  for (const s of sorted) {
    const letter = shelfLetter(s.name)
    const last = shelves.at(-1)
    if (last?.letter === letter) last.spices.push(s)
    else shelves.push({ letter, spices: [s] })
  }
  return shelves.sort((a, b) => (a.letter === '#' ? -1 : b.letter === '#' ? 1 : a.letter.localeCompare(b.letter)))
}

/** Zerlegt Eingabetext in einzelne Gewürznamen (Zeilen, Kommas, Semikolons), ohne Dubletten. */
export function parseSpiceInput(input: string): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const raw of input.split(/\r?\n|[,;]/)) {
    const name = tidySpiceName(raw.replace(/^[\s\-•*–]+/, ''))
    const key = spiceKey(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    names.push(name)
  }
  return names
}

/** Nächster Füllstand beim Antippen: Da → Fast leer → Leer → Da. */
export function nextSpiceStock(stock: SpiceStock): SpiceStock {
  return stock === 'full' ? 'low' : stock === 'low' ? 'empty' : 'full'
}

/** Gewürze, die nachgekauft werden sollten (fast leer oder leer), alphabetisch. */
export function spicesToRestock(spices: Spice[]): Spice[] {
  return spices.filter((s) => !s.deletedAt && s.stock !== 'full').sort((a, b) => compareSpiceNames(a.name, b.name))
}

/** Häufige Gewürze als Vorschläge zum schnellen Eintragen. */
export const COMMON_SPICES = [
  'Ajwain',
  'Anis',
  'Bockshornklee',
  'Cayennepfeffer',
  'Chiliflocken',
  'Chilipulver',
  'Curry',
  'Fenchelsamen',
  'Garam Masala',
  'Gewürznelken',
  'Ingwer gemahlen',
  'Kardamom',
  'Knoblauchpulver',
  'Koriander gemahlen',
  'Kreuzkümmel',
  'Kümmel',
  'Kurkuma',
  'Lorbeerblätter',
  'Majoran',
  'Muskatnuss',
  'Oregano',
  'Paprika edelsüß',
  'Paprika geräuchert',
  'Paprika rosenscharf',
  'Pfeffer schwarz',
  'Piment',
  'Rosmarin',
  'Salz',
  'Schwarzkümmel',
  'Senfsaat',
  'Sternanis',
  'Sumach',
  'Thymian',
  'Vanille',
  'Za’atar',
  'Zimt',
  'Zwiebelpulver',
] as const

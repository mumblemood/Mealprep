import type { Recipe, RecipeSource } from '../types'

/**
 * Quellen von Rezepten. Importierte Rezepte tragen ihre Quelle als Satz am
 * Ende der Beschreibung („Quelle: Life by Mike G, https://…“), die eingebauten
 * Baukasten-Rezepte als „Nach einem Rezept von … (…).“ – hier wird beides
 * gelesen, damit Bibliothek, Detailansicht und Dublettensuche einheitlich mit
 * `{ name, url }` arbeiten. Ein gesetztes `Recipe.source` hat immer Vorrang.
 */

const URL_RX = /https?:\/\/\S+$/
const BY_RX = /\s*Nach einem Rezept von ([^.]+?)\.\s*$/

export interface ParsedDescription {
  source?: RecipeSource
  /** Beschreibung ohne den Quellen-Satz. */
  text: string
}

/** Liest einen Quellen-Satz am Ende einer Beschreibung. */
export function parseSourceFromDescription(description: string): ParsedDescription {
  const at = description.lastIndexOf('Quelle:')
  if (at >= 0) {
    const tail = description.slice(at + 'Quelle:'.length).trim().replace(/[.\s]+$/, '')
    const url = URL_RX.exec(tail)?.[0]
    const name = (url ? tail.slice(0, tail.length - url.length) : tail).replace(/[,;\s–-]+$/, '').trim()
    if (name || url) {
      return {
        source: { name: name || hostOf(url ?? ''), ...(url ? { url } : {}) },
        text: description.slice(0, at).trim(),
      }
    }
  }
  const by = BY_RX.exec(description)
  if (by?.[1]) return { source: { name: by[1].trim() }, text: description.slice(0, by.index).trim() }
  return { text: description }
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Quelle eines Rezepts: gesetzt oder aus der Beschreibung gelesen. */
export function recipeSource(recipe: Pick<Recipe, 'source' | 'description'>): RecipeSource | undefined {
  const parsed = parseSourceFromDescription(recipe.description).source
  if (!recipe.source) return parsed
  // Eine Quelle ohne Link übernimmt den Link aus der Beschreibung, wenn es dieselbe ist.
  if (!recipe.source.url && parsed?.url && parsed.name === recipe.source.name) return parsed
  return recipe.source
}

/** Beschreibung für die Anzeige – ohne den Quellen-Satz, der separat erscheint. */
export function descriptionWithoutSource(recipe: Pick<Recipe, 'description'>): string {
  return parseSourceFromDescription(recipe.description).text
}

/**
 * Vergleichbarer Link der Quelle: ohne Protokoll, www, Anker, Tracking-Parameter
 * und abschließenden Schrägstrich. Andere Parameter bleiben – bei YouTube steht
 * das Video in `?v=…`.
 */
export function sourceUrlKey(recipe: Pick<Recipe, 'source' | 'description'>): string | undefined {
  const url = recipeSource(recipe)?.url
  if (!url) return undefined
  const [base = '', query = ''] = url.replace(/#.*$/, '').split('?', 2)
  const params = query
    .split('&')
    .filter((p) => p && !/^(utm_[a-z]+|si|feature|fbclid|gclid)=/i.test(p))
    .sort()
  return (
    base.toLowerCase().replace(/^https?:\/\/(www\.|m\.)?/, '').replace(/\/+$/, '') + (params.length ? `?${params.join('&')}` : '')
  )
}

export const hasSource = (recipe: Pick<Recipe, 'source' | 'description'>): boolean => recipeSource(recipe) !== undefined

/**
 * Schlüssel für den Autor-/Quellen-Filter: Name ohne Klammerzusatz, klein,
 * ohne Akzente – „Ethan Chlebowski (Cookwell)“ und „Ethan Chlebowski“ sind
 * dieselbe Quelle, „Brot mit Ei (Tim Armann)“ heißt „brot mit ei“.
 */
export function sourceAuthorKey(name: string): string {
  return name
    .replace(/\(.*?\)/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9&]+/g, ' ')
    .trim()
}

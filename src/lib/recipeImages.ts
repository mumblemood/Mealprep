/** Rezeptbilder: Prüfung von Bild-URLs und generierte Platzhalter. */

const DATA_IMAGE = /^data:image\/(png|jpe?g|webp|gif|avif|svg\+xml)[;,]/i

/** Akzeptiert http(s)-URLs und eingebettete Bilder (`data:image/…`). */
export function isRecipeImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const v = value.trim()
  if (DATA_IMAGE.test(v)) return true
  try {
    const url = new URL(v)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/** Stabiler Hash (FNV-1a) – gleiche Namen bekommen immer dieselbe Farbe. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Bis zu zwei Anfangsbuchstaben der ersten Wörter, z. B. „Gemüse-Korma“ → „GK“. */
export function recipeInitials(name: string): string {
  const words = name
    .replace(/\(.*?\)/g, ' ')
    .split(/[\s\-–/&,]+/)
    .filter((w) => /^\p{L}/u.test(w) && !/^(mit|und|in|im|an|auf|aus|vom|von|der|die|das|dem|den)$/i.test(w))
  const letters = words.slice(0, 2).map((w) => w.charAt(0).toUpperCase())
  return letters.join('') || '?'
}

/**
 * Platzhalterbild als SVG-Data-URL: Farbverlauf (aus dem Namen abgeleitet)
 * mit Initialen. Wird gezeigt, solange ein Rezept kein eigenes Bild hat oder
 * das Bild nicht lädt.
 */
export function recipePlaceholderImage(name: string): string {
  const h = hash(name.trim().toLowerCase())
  const hue = h % 360
  const hue2 = (hue + 40) % 360
  const initials = recipeInitials(name)
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 225">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="hsl(${hue} 45% 82%)"/><stop offset="1" stop-color="hsl(${hue2} 50% 68%)"/>` +
    `</linearGradient></defs>` +
    `<rect width="400" height="225" fill="url(#g)"/>` +
    `<text x="200" y="112" dominant-baseline="central" text-anchor="middle" font-family="system-ui, sans-serif" ` +
    `font-size="84" font-weight="700" fill="hsl(${hue} 35% 30%)" fill-opacity="0.75">${initials}</text>` +
    `</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** Bild des Rezepts oder – falls keins gesetzt – der Platzhalter. */
export function recipeImageSrc(recipe: { name: string; imageUrl?: string }): string {
  return recipe.imageUrl && isRecipeImageUrl(recipe.imageUrl) ? recipe.imageUrl : recipePlaceholderImage(recipe.name)
}

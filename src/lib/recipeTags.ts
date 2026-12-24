import type { BaseDiet, Recipe } from '../types'
import { normalizeSearch } from './recipeSearch'

/**
 * Tag-Ordnung der Rezeptbibliothek: Küchen, Gerichtarten, Zubereitung,
 * Eigenschaften und Quellen. Tags bleiben einfache Strings am Rezept; hier
 * steht nur, wie sie heißen, wozu sie gehören und welches Symbol sie tragen.
 */

export interface TagDef {
  /** Kanonischer Tag, so wie er am Rezept steht. */
  tag: string
  emoji: string
  /** Weitere Schreibweisen, die beim Aufräumen auf `tag` zusammengeführt werden. */
  aliases?: string[]
}

export interface CuisineDef extends TagDef {
  /** Hintergrund der Küchen-Kachel, wenn kein Rezeptbild da ist. */
  tint: string
}

/** Küchen – Reihenfolge = Anzeige-Reihenfolge bei Gleichstand. */
export const CUISINES: CuisineDef[] = [
  { tag: 'Deutsch', emoji: '🥨', tint: '#F3E3C8', aliases: ['Regional', 'Regionalküche', 'Österreichisch'] },
  { tag: 'Italienisch', emoji: '🍝', tint: '#F6D9CF', aliases: ['Italian'] },
  { tag: 'Französisch', emoji: '🥐', tint: '#F4E6CC', aliases: ['French'] },
  { tag: 'Mediterran', emoji: '🫒', tint: '#DDE6CF', aliases: ['Griechisch', 'Spanisch', 'Mediterranean'] },
  { tag: 'Europäisch', emoji: '🥧', tint: '#E8DDD0', aliases: ['Britisch', 'Englisch', 'Belgisch', 'Osteuropäisch', 'Polnisch'] },
  { tag: 'Orientalisch', emoji: '🧆', tint: '#F1DCC0', aliases: ['Levantinisch', 'Türkisch', 'Arabisch', 'Nahöstlich', 'Middle Eastern', 'Libanesisch', 'Syrisch', 'Ägyptisch'] },
  { tag: 'Indisch', emoji: '🍛', tint: '#F5D7A8', aliases: ['Indian', 'Pakistanisch'] },
  { tag: 'Chinesisch', emoji: '🥟', tint: '#F4D2CC', aliases: ['Chinese', 'Kantonesisch', 'Taiwanesisch'] },
  { tag: 'Japanisch', emoji: '🍣', tint: '#F3DAD6', aliases: ['Japanese'] },
  { tag: 'Koreanisch', emoji: '🥢', tint: '#F2D0C4', aliases: ['Korean'] },
  { tag: 'Thai', emoji: '🍤', tint: '#E3E8C8', aliases: ['Thailändisch', 'Thai-Küche'] },
  { tag: 'Vietnamesisch', emoji: '🍜', tint: '#DCE8D6', aliases: ['Vietnamese'] },
  { tag: 'Asiatisch', emoji: '🥡', tint: '#EADFCB', aliases: ['Asian', 'Asia', 'Fusion'] },
  { tag: 'Mexikanisch', emoji: '🌮', tint: '#F6E0B5', aliases: ['Mexican', 'Tex-Mex'] },
  { tag: 'Lateinamerikanisch', emoji: '🫓', tint: '#EEDDB8', aliases: ['Südamerikanisch', 'Karibisch', 'Jamaikanisch', 'Kubanisch', 'Kolumbianisch'] },
  { tag: 'Amerikanisch', emoji: '🍔', tint: '#EFD6C2', aliases: ['American', 'US', 'Fast Food', 'Fastfood-Dupe', 'Fastfood'] },
  { tag: 'Afrikanisch', emoji: '🥘', tint: '#EFD3B4', aliases: ['Westafrikanisch', 'Äthiopisch'] },
]

/** Spezifische asiatische Küchen – mit einer davon ist „Asiatisch“ überflüssig. */
const SPECIFIC_ASIAN = new Set(['Indisch', 'Chinesisch', 'Japanisch', 'Koreanisch', 'Thai', 'Vietnamesisch'])

export type TagGroupId = 'kueche' | 'art' | 'zubereitung' | 'eigenschaft' | 'quelle'

export interface TagGroup {
  id: TagGroupId
  label: string
  tags: TagDef[]
}

export const TAG_GROUPS: TagGroup[] = [
  { id: 'kueche', label: 'Küche', tags: CUISINES },
  {
    id: 'art',
    label: 'Gerichtart',
    tags: [
      { tag: 'Hauptgericht', emoji: '🍽️', aliases: ['Main', 'Abendessen', 'Mittagessen'] },
      { tag: 'Frühstück', emoji: '🍳', aliases: ['Brunch'] },
      { tag: 'Bowl', emoji: '🥣' },
      { tag: 'Sandwich', emoji: '🥪', aliases: ['Handheld', 'Handgericht', 'Handfood', 'Toast', 'Baguette'] },
      { tag: 'Burger', emoji: '🍔' },
      { tag: 'Wrap', emoji: '🌯' },
      { tag: 'Taco', emoji: '🌮', aliases: ['Tacos', 'Tostada'] },
      { tag: 'Pasta', emoji: '🍝' },
      { tag: 'Nudeln', emoji: '🍜', aliases: ['Noodles'] },
      { tag: 'Pizza', emoji: '🍕' },
      { tag: 'Reis', emoji: '🍚', aliases: ['Reisgericht'] },
      { tag: 'Curry', emoji: '🍛' },
      { tag: 'Suppe', emoji: '🍲' },
      { tag: 'Eintopf', emoji: '🥘', aliases: ['Ein-Topf', 'One-Pot'] },
      { tag: 'Auflauf', emoji: '🫕' },
      { tag: 'Salat', emoji: '🥗' },
      { tag: 'Beilage', emoji: '🥔', aliases: ['Beilagen', 'Side'] },
      { tag: 'Sauce', emoji: '🥫', aliases: ['Soße', 'Dressing', 'Marinade', 'Currypaste'] },
      { tag: 'Dip', emoji: '🫙', aliases: ['Aufstrich', 'Mezze'] },
      { tag: 'Brot', emoji: '🍞', aliases: ['Fladenbrot', 'Flachbrot'] },
      { tag: 'Gebäck', emoji: '🥐' },
      { tag: 'Snack', emoji: '🥨', aliases: ['Fingerfood', 'Vorspeise', 'Street Food', 'Streetfood'] },
      { tag: 'Dessert', emoji: '🍰', aliases: ['Kuchen', 'Eis'] },
      { tag: 'Getränk', emoji: '🥤', aliases: ['Tee', 'Kaffee'] },
    ],
  },
  {
    id: 'zubereitung',
    label: 'Zubereitung',
    tags: [
      { tag: 'Pfanne', emoji: '🍳', aliases: ['Pfannengericht', 'Sear', 'Braten'] },
      { tag: 'Wok', emoji: '🥢', aliases: ['Wok-Gericht'] },
      { tag: 'Ofen', emoji: '🔥', aliases: ['Ofengericht', 'Bake'] },
      { tag: 'Heißluftfritteuse', emoji: '💨', aliases: ['Airfryer', 'Air Fryer'] },
      { tag: 'Frittiert', emoji: '🍟', aliases: ['Fritteuse'] },
      { tag: 'Grillen', emoji: '♨️', aliases: ['Grill', 'Grillgericht'] },
      { tag: 'Schmorgericht', emoji: '🫕', aliases: ['Schmoren'] },
      { tag: 'Backen', emoji: '🧁' },
      { tag: 'Fermentation', emoji: '🫙', aliases: ['Einlegen'] },
      { tag: 'Dampfgegart', emoji: '♨️' },
    ],
  },
  {
    id: 'eigenschaft',
    label: 'Eigenschaften',
    tags: [
      { tag: 'Meal-Prep', emoji: '🍱', aliases: ['Mealprep', 'Vorkochen'] },
      { tag: 'Baukasten', emoji: '🧱' },
      { tag: 'Grundrezept', emoji: '📐' },
      { tag: 'Schnell', emoji: '⚡', aliases: ['Quick', 'Quick Meal', 'Quick Meals', 'Quick-Meal'] },
      { tag: 'High-Protein', emoji: '💪', aliases: ['High Protein', 'Proteinreich', 'Eiweißreich'] },
      { tag: 'Vegetarisch', emoji: '🥕', aliases: ['Veggie', 'Fleischlos', 'Vegetarian'] },
      { tag: 'Original mit Fleisch', emoji: '🥩' },
      { tag: 'Glutenfrei', emoji: '🌾' },
      { tag: 'Leicht', emoji: '🪶', aliases: ['Low-Fat', 'Gesund'] },
      { tag: 'Scharf', emoji: '🌶️' },
      { tag: 'Resteverwertung', emoji: '♻️', aliases: ['Reste-Verwertung'] },
      { tag: 'Comfort Food', emoji: '🛋️', aliases: ['Herzhaft'] },
      { tag: 'Festlich', emoji: '🎄', aliases: ['Festtag', 'Feiertag', 'Festessen', 'Weihnachten', 'Party', 'Gesellig'] },
    ],
  },
  {
    id: 'quelle',
    label: 'Quelle',
    tags: [
      { tag: 'Cookwell', emoji: '📗' },
      { tag: 'Mike G', emoji: '🎬' },
      { tag: 'Middle Eats', emoji: '📙' },
      { tag: 'Brot mit Ei', emoji: '🥚' },
      { tag: 'YouTube', emoji: '▶️' },
    ],
  },
]

const CUISINE_TAGS = new Set(CUISINES.map((c) => c.tag))
const DEF_BY_TAG = new Map<string, TagDef & { group: TagGroupId }>()
const ALIAS = new Map<string, string>()
for (const g of TAG_GROUPS)
  for (const d of g.tags) {
    if (!DEF_BY_TAG.has(d.tag)) DEF_BY_TAG.set(d.tag, { ...d, group: g.id })
    ALIAS.set(normalizeSearch(d.tag), d.tag)
    for (const a of d.aliases ?? []) ALIAS.set(normalizeSearch(a), d.tag)
  }
/**
 * Eigener Tag für Gerichte, die schon im Original vegetarisch sind. Umgebaute
 * Fleischgerichte mit vegetarischer Basis tragen stattdessen „Original mit
 * Fleisch“ – beide Tags schließen sich aus. Steckt Fleisch oder Fisch in der
 * Basis selbst (`baseDiet`), trägt das Rezept keinen von beiden.
 */
export const VEGETARIAN_TAG = 'Vegetarisch'
export const MEAT_ORIGINAL_TAG = 'Original mit Fleisch'

// Tags, die nichts mehr aussagen: „Vegan“ steht in `baseDiet`.
const DROPPED = new Set(['vegan', 'sonstiges'])

export function tagDef(tag: string): (TagDef & { group: TagGroupId }) | undefined {
  return DEF_BY_TAG.get(tag)
}

export function isCuisine(tag: string): boolean {
  return CUISINE_TAGS.has(tag)
}

export function cuisinesOf(recipe: Pick<Recipe, 'tags'>): string[] {
  return recipe.tags.filter(isCuisine)
}

/** Kanonischer Name eines Tags („Tacos“ → „Taco“, „Indian“ → „Indisch“); unbekannte bleiben, wie sie sind. */
export function canonicalTag(tag: string): string {
  const t = tag.trim()
  return ALIAS.get(normalizeSearch(t)) ?? t
}

/**
 * Räumt eine Tag-Liste auf: Aliase zusammenführen, Dubletten und leere Tags
 * entfernen, „Vegan“ weglassen (steht in `baseDiet`), „Vegetarisch“ weglassen,
 * wenn das Original Fleisch enthielt, „Asiatisch“ weglassen, sobald eine
 * konkrete asiatische Küche dasteht. Reihenfolge bleibt.
 */
export function normalizeTags(tags: readonly string[]): string[] {
  const out: string[] = []
  for (const raw of tags) {
    const t = canonicalTag(raw)
    if (!t || DROPPED.has(normalizeSearch(t)) || out.includes(t)) continue
    out.push(t)
  }
  const meat = out.includes(MEAT_ORIGINAL_TAG)
  return out.filter((t) => !(t === 'Asiatisch' && out.some((x) => SPECIFIC_ASIAN.has(x))) && !(meat && t === VEGETARIAN_TAG))
}

/** Steckt Fleisch oder Fisch in der Basis (nicht nur in einem Add-on)? */
export const hasMeatBase = (diet: BaseDiet): boolean => diet === 'meat' || diet === 'fish'

/** Entfernt „Vegetarisch“ und „Original mit Fleisch“ – beide passen nur zu vegetarischer oder veganer Basis. */
export function withoutVeggieTags(tags: readonly string[]): string[] {
  return tags.filter((t) => ![VEGETARIAN_TAG, MEAT_ORIGINAL_TAG].includes(canonicalTag(t)))
}

/**
 * Räumt die Tags auf und gleicht sie mit der Basis ab: „Vegetarisch“ kommt dazu,
 * wenn auch das Original kein Fleisch enthielt, und entfällt bei Fleisch oder
 * Fisch in der Basis. Für Import und einmalige Migration.
 */
export function withDietTags(tags: readonly string[], diet: BaseDiet): string[] {
  const tidy = normalizeTags(tags)
  if (hasMeatBase(diet)) return withoutVeggieTags(tidy)
  return tidy.includes(MEAT_ORIGINAL_TAG) || tidy.includes(VEGETARIAN_TAG) ? tidy : [...tidy, VEGETARIAN_TAG]
}

/** Stichwörter je Küche (auf normalisiertem Name + Beschreibung + Zutaten). */
const CUISINE_RULES: [string, RegExp][] = [
  ['Mexikanisch', /mexi|\btacos?\b|burrito|quesadilla|enchilad|tostada|chilaquiles|tinga|carnitas|barbacoa|birria|pozole|posole|pico de gallo|guacamole|nachos|fajita|chipotle|poblano|huevos rancheros|frijoles|refried|taquito|elote|crunchwrap|tomatillo/],
  ['Lateinamerikanisch', /arepa|kolumbian|empanada|chimichurri|cubano|jamaika|jerk|kochbanane|peruan|brasilian/],
  ['Indisch', /indisch|\bcurry\b.*(garam|kurkuma)|masala|tandoori|biryani|korma|tikka|butter chicken|\bdal\b|aloo|gobi|keema|karahi|rogan josh|\bnaan\b|paratha|chapati|saag|paneer/],
  ['Thai', /\bthai|pad see|pad thai|massaman|som tum|laab|larb|tom yum|tom kha/],
  ['Vietnamesisch', /vietnam|banh mi|nuoc cham|\bpho\b|reispapier|sommerrolle/],
  ['Koreanisch', /korea|gochujang|kimchi|bulgogi|bibimbap|kalbi|galbi|tteok|jjajang|japchae/],
  ['Japanisch', /japan|katsu|ramen|teriyaki|\bmiso|karaage|tonkatsu|okonomiyaki|onigiri|bento|furikake|\bsoba\b|\budon\b|gyoza|\bpoke\b|sushi/],
  ['Chinesisch', /chinesisch|kanton|lo mein|chow mein|general tso|biang|congee|szechuan|sichuan|dumpling|baozi|\bbao\b|mapo|kung pao|bratreis|fried rice|pak choi/],
  ['Orientalisch', /hummus|falafel|schawarma|shawarma|kofta|kebab|doner|za.?atar|baba ganoush|tahini|labneh|fatteh|koshari|muhammara|tawuk|shakshuka|schakschuka|menemen|lahmacun|\bpide\b|harissa|turkisch|libanes|syrisch|agyptisch|levant|tabouleh|couscous/],
  ['Italienisch', /italien|spaghetti|risotto|pizza|pesto|focaccia|carbonara|cacio|gnocchi|marinara|parmigiana|lasagne|ziti|rigatoni|linguine|tagliatelle|penne|panzanella|tiramisu|polenta|bruschetta|minestrone|frittata|arrabbiata/],
  ['Französisch', /franzos|croque|galette|omelett|crepe|quiche|ratatouille|gratin|bouillabaisse|confit/],
  ['Mediterran', /mediterran|griechisch|tzatziki|gyros|souvlaki|halloumi|feta|spanisch|paella|tapas/],
  ['Deutsch', /spatzle|schnitzel|knodel|sauerkraut|rotkohl|maultasche|kasespatzle|bratkartoffel|pilzrahm|rahmsauce|kurbis.*hirtenkase|flammkuchen|reibekuchen|eintopf nach oma/],
  ['Amerikanisch', /burger|hoagie|philly|cheesesteak|buffalo|mac.?(and|&|n).?cheese|\bblt\b|bagel|biscuits|cornbread|brownie|pancake|bbq|pulled pork|ofenkartoffel.*chili|chili con carne|coleslaw|hash brown|chicken wings|\branch\b/],
  ['Asiatisch', /asiatisch|stir.?fry|\bwok\b|sojasauce|rendang|sesam|ingwer.*soja|soja.*ingwer/],
]

/**
 * Schätzt die Küche(n) eines Rezepts – für Rezepte, die noch keine Küche
 * tragen. Gesucht wird stufenweise: erst im Namen, dann in der Beschreibung,
 * zuletzt in den Zutaten; die erste Stufe mit Treffer zählt. Höchstens zwei
 * Küchen, spezifische vor „Asiatisch“.
 */
export function detectCuisines(recipe: Pick<Recipe, 'name' | 'description' | 'ingredients'>): string[] {
  const levels = [recipe.name, recipe.description, recipe.ingredients.map((i) => i.name).join(' ')]
  for (const level of levels) {
    const text = normalizeSearch(level.replace(/-/g, ' '))
    const hits = CUISINE_RULES.filter(([, rx]) => rx.test(text)).map(([c]) => c)
    if (hits.length === 0) continue
    const specific = hits.some((h) => SPECIFIC_ASIAN.has(h)) ? hits.filter((h) => h !== 'Asiatisch') : hits
    return specific.slice(0, 2)
  }
  return []
}

/**
 * Aufgeräumte Tags eines Rezepts: normalisiert und – falls noch keine Küche
 * dasteht – um die erkannte Küche ergänzt.
 */
export function tidyRecipeTags(recipe: Pick<Recipe, 'name' | 'description' | 'ingredients' | 'tags'>): string[] {
  const tags = normalizeTags(recipe.tags)
  if (tags.some(isCuisine)) return tags
  return [...detectCuisines(recipe), ...tags]
}

export function sameTags(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((t, i) => t === b[i])
}

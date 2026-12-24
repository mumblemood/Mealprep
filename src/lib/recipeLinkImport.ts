import { BASE_DIET_LABELS, type BaseDiet, type Course, type Ingredient, type Lane, type Recipe, type RecipeAddon, type RecipeKind, type RecipeSource, type RecipeStep, type ShoppingCategory } from '../types'
import { recipeNameKey } from './recipeDuplicates'
import { isRecipeImageUrl } from './recipeImages'
import { sourceUrlKey } from './recipeSource'
import { hasMeatBase, tidyRecipeTags, withDietTags } from './recipeTags'

/**
 * Rezept-Import per Link: Die Edge Function `recipe-import` liefert die
 * schema.org-Daten (JSON-LD) einer Rezeptseite, diese Funktionen machen daraus
 * einen Rezept-Entwurf im App-Format: Zutaten wie im Original, dazu passende Basis
 * (`baseDiet`), Bild und Quelle der Seite, einfache Schrittkette.
 */

/** Antwort der Edge Function. */
export interface FetchedRecipePage {
  url: string
  jsonld: unknown[]
  meta: Record<string, string>
}

type Json = Record<string, unknown>

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const asArray = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v])

/** Videos haben keine strukturierten Rezeptdaten. */
export function isVideoLink(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\.|^m\./, '')
    return ['youtube.com', 'youtu.be', 'tiktok.com', 'instagram.com', 'vimeo.com'].some((h) => host === h || host.endsWith('.' + h))
  } catch {
    return false
  }
}

/** Prüft und vervollständigt eine eingegebene Adresse („chefkoch.de/…“ → https://…). */
export function normalizeRecipeLink(input: string): string | undefined {
  const t = input.trim().match(/https?:\/\/\S+/)?.[0] ?? input.trim()
  if (!t) return undefined
  try {
    const url = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`)
    return url.hostname.includes('.') ? url.href : undefined
  } catch {
    return undefined
  }
}

function hasType(node: Json, type: string): boolean {
  return asArray(node['@type']).some((t) => typeof t === 'string' && t.toLowerCase() === type.toLowerCase())
}

/** Sucht den ersten Knoten vom Typ `Recipe` (auch in `@graph`, Listen und verschachtelt). */
export function findRecipeNode(blocks: unknown[]): Json | undefined {
  const seen = new Set<unknown>()
  const walk = (v: unknown, depth: number): Json | undefined => {
    if (depth > 8 || seen.has(v)) return undefined
    if (Array.isArray(v)) {
      for (const x of v) {
        const hit = walk(x, depth + 1)
        if (hit) return hit
      }
      return undefined
    }
    if (!isObj(v)) return undefined
    seen.add(v)
    if (hasType(v, 'Recipe')) return v
    for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
      const hit = walk(v[key], depth + 1)
      if (hit) return hit
    }
    return undefined
  }
  return walk(blocks, 0)
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', frac12: '½', frac14: '¼', frac34: '¾', deg: '°', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', eacute: 'é', egrave: 'è' }

/** HTML-Tags und -Entities entfernen, Leerraum zusammenfassen. */
export function cleanText(v: unknown): string {
  if (typeof v !== 'string' && typeof v !== 'number') return ''
  let t = String(v).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')
  // doppelt kodierte Entities („&amp;#39;“) kommen vor
  for (let i = 0; i < 2; i++)
    t = t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : m
      }
      return ENTITIES[e] ?? m
    })
  return t.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()
}

/** ISO-8601-Dauer („PT1H30M“) in Minuten. */
export function parseIsoDuration(v: unknown): number | undefined {
  if (typeof v !== 'string') return undefined
  const m = /^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(v.trim())
  if (!m) return undefined
  const min = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) + Number(m[4] ?? 0) / 60
  return min > 0 ? Math.round(min) : undefined
}

/** Portionen aus `recipeYield` („4“, „4 servings“, „Für 4 Personen“, [4, "4 Portionen"]). */
export function parseYield(v: unknown): number | undefined {
  for (const x of asArray(v)) {
    const n = typeof x === 'number' ? x : Number(/(\d+(?:[.,]\d+)?)/.exec(String(x))?.[1]?.replace(',', '.'))
    if (Number.isFinite(n) && n > 0 && n < 100) return Math.round(n)
  }
  return undefined
}

const UNICODE_FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875, '⅕': 0.2, '⅙': 1 / 6 }

/** Einheit → [App-Einheit, Umrechnungsfaktor]. US-Maße werden metrisch. */
const UNITS: [RegExp, string, number][] = [
  [/^(g|gr|gramm|grams?)$/i, 'g', 1],
  [/^(kg|kilo|kilogramm|kilograms?)$/i, 'kg', 1],
  [/^(ml|milliliters?|millilitres?)$/i, 'ml', 1],
  [/^(cl)$/i, 'ml', 10],
  [/^(dl)$/i, 'ml', 100],
  [/^(l|liter|litre|liters|litres)$/i, 'l', 1],
  [/^(el|essl[öo]ffel|tbsp|tbs|tbl|tablespoons?)$/i, 'EL', 1],
  [/^(tl|teel[öo]ffel|tsp|teaspoons?)$/i, 'TL', 1],
  [/^(cups?|tassen?)$/i, 'ml', 240],
  [/^(oz|ounces?)$/i, 'g', 28],
  [/^(fl\.? ?oz)$/i, 'ml', 30],
  [/^(lbs?|pounds?)$/i, 'g', 454],
  [/^(prisen?|pinch(es)?)$/i, 'Prise', 1],
  [/^(msp|messerspitzen?)$/i, 'Prise', 1],
  [/^(bund|bunch(es)?)$/i, 'Bund', 1],
  [/^(dosen?|cans?|tins?)$/i, 'Dose', 1],
  [/^(p[äa]ckchen|pck|pkg|packungen?|packages?|packs?)$/i, 'Pck', 1],
  [/^(zehen?|cloves?)$/i, 'Zehe', 1],
  [/^(scheiben?|slices?)$/i, 'Scheibe', 1],
  [/^(stück|stk|st|pieces?|pcs?)$/i, 'Stk', 1],
  [/^(gl[äa]ser|glas|jars?)$/i, 'Glas', 1],
  [/^(handvoll|handfuls?)$/i, 'Handvoll', 1],
  [/^(köpfe|kopf|heads?)$/i, 'Kopf', 1],
  [/^(stangen?|stalks?|sticks?)$/i, 'Stange', 1],
  [/^(zweige?|sprigs?)$/i, 'Zweig', 1],
  [/^(becher)$/i, 'Becher', 1],
]

function readNumber(s: string): number | undefined {
  const t = s.trim().replace(',', '.')
  if (t in UNICODE_FRACTIONS) return UNICODE_FRACTIONS[t]
  const mixedUni = /^(\d+)\s*([½¼¾⅓⅔⅛⅜⅝⅞⅕⅙])$/.exec(t)
  if (mixedUni) return Number(mixedUni[1]) + (UNICODE_FRACTIONS[mixedUni[2]!] ?? 0)
  const mixed = /^(\d+)\s+(\d+)\/(\d+)$/.exec(t)
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const frac = /^(\d+)\/(\d+)$/.exec(t)
  if (frac) return Number(frac[1]) / Number(frac[2])
  const n = Number(t)
  return Number.isFinite(n) ? n : undefined
}

/** Menge am Ende: „Feta 200 g“, „Zwiebeln: 2“. */
function trailingQuantity(t: string): ParsedIngredientLine | undefined {
  const m = new RegExp(String.raw`^(.+?)[,:]?\s+(${NUM})\s*([a-zäöüß]+\.?)?$`, 'i').exec(t)
  if (!m) return undefined
  const amount = readNumber(m[2]!)
  if (amount === undefined) return undefined
  const word = m[3]?.replace(/\.$/, '')
  const rule = word ? UNITS.find(([rx]) => rx.test(word)) : undefined
  if (word && !rule) return undefined
  return { name: m[1]!.trim(), amount: Math.round(amount * (rule?.[2] ?? 1) * 100) / 100, unit: rule?.[1] ?? 'Stk' }
}

export interface ParsedIngredientLine {
  name: string
  amount?: number
  unit?: string
}

const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\s*[½¼¾⅓⅔⅛⅜⅝⅞⅕⅙]|\d+\/\d+|\d+(?:[.,]\d+)?|[½¼¾⅓⅔⅛⅜⅝⅞⅕⅙])`

/**
 * Zerlegt eine Zutatenzeile: „1 ½ cups flour“ → 360 ml flour, „2-3 EL Öl“ → 3 EL Öl,
 * „200g Feta“ → 200 g Feta, „1 (14 oz) can beans“ → 1 Dose beans. Ohne Zahl bleibt
 * nur der Name.
 */
export function parseIngredientLine(line: string): ParsedIngredientLine {
  let t = cleanText(line).replace(/\n/g, ' ').replace(/^[-•*▢□☐]\s*/, '').replace(/^(?:ca\.?|circa|etwa)\s+(?=\d|[½¼¾])/i, '').trim()
  const m = new RegExp(String.raw`^(${NUM})(?:\s*(?:-|–|to|bis)\s*(${NUM}))?\s*(.*)$`, 'i').exec(t)
  if (!m) return trailingQuantity(t) ?? { name: t }
  const amount = readNumber(m[2] ?? m[1]!)
  t = (m[3] ?? '').trim()
  // „(14 oz)“ o. Ä. direkt hinter der Zahl ist nur eine Packungsangabe
  t = t.replace(/^\([^)]*\)\s*/, '')
  const unitMatch = /^([a-zäöüß]+\.?(?: ?oz)?)\.?(?:\s+|$)(.*)$/i.exec(t)
  if (unitMatch) {
    const word = unitMatch[1]!.replace(/\.$/, '')
    const rule = UNITS.find(([rx]) => rx.test(word))
    if (rule && amount !== undefined) {
      const name = (unitMatch[2] ?? '').replace(/^(of|von)\s+/i, '').trim()
      const value = Math.round(amount * rule[2] * 100) / 100
      return { name: name || word, amount: value, unit: rule[1] }
    }
  }
  return { name: t.replace(/^(x|×)\s+/i, ''), ...(amount !== undefined ? { amount: Math.round(amount * 100) / 100, unit: 'Stk' } : {}) }
}

const CATEGORY_RULES: [ShoppingCategory, RegExp][] = [
  ['Gewürze', /\b(salz|salt|pfeffer|pepper(?!s)|paprikapulver|paprika powder|kreuzk[üu]mmel|cumin|kurkuma|turmeric|zimt|cinnamon|muskat|nutmeg|oregano|thymian|thyme|chili ?flocken|chili flakes|chilipulver|chili powder|curry ?pulver|curry powder|garam masala|koriandersamen|korianderk[öo]rner|coriander seeds?|lorbeer|bay lea|nelken|cloves? \(ground\)|kardamom|cardamom|vanille|vanilla|piment|allspice|cayenne|gewürz|spice|seasoning|za.?atar|sumach|sumac|fenchelsamen|fennel seeds?|senfsaat|mustard seeds?|rosmarin getrocknet|dried)/i],
  ['Kühlregal', /(milch|milk|sahne|cream|butter|joghurt|yogh?urt|quark|k[äa]se|cheese|parmesan|mozzarella|feta|ricotta|mascarpone|schmand|cr[èe]me|ei(er)?\b|\beggs?\b|tofu|tempeh|hähnchen|huhn|chicken|rind|kalb|lamm|ochse|beef|schwein|pork|speck|bacon|schinken|ham\b|wurst|sausage|gehacktes|(?<!ge)hack|lachs|salmon|fisch|fish|garnele|shrimp|prawn|halloumi|paneer|hefe frisch)/i],
  ['Gemüse', /(zwiebel|onion|knoblauch|garlic|tomate(?!nmark)|tomato(?! paste)|paprika|bell pepper|möhre|karotte|carrot|kartoffel|potato|zucchini|aubergine|eggplant|spinat|spinach|salat|lettuce|gurke|cucumber|kohl|cabbage|brokkoli|broccoli|blumenkohl|cauliflower|pilz|champignon|mushroom|lauch|leek|sellerie|celery|ingwer|ginger|chili|jalape|limette|lime|zitrone|lemon|apfel|apple|avocado|kräuter|petersilie|parsley|koriander|cilantro|basilikum|basil|minze|mint|dill|schnittlauch|chives|frühlingszwiebel|scallion|green onion|kürbis|squash|pumpkin|mais|corn|erbsen|peas|bohnen grün|green beans|rucola|arugula|radieschen|radish|frucht|fruit|beere|berr|banane|banana|orange|mango|ananas|pineapple|süßkartoffel|sweet potato|fenchel|fennel|spargel|asparagus|kale|grünkohl|mangold|chard|okra|rote bete|beet|schalotte|shallot|rosmarin|rosemary|salbei|sage)/i],
  ['Trockenvorrat', /(mehl|flour|reis|rice|nudel|pasta|spaghetti|penne|noodle|zucker|sugar|honig|honey|sirup|syrup|öl|oil|essig|vinegar|brühe|broth|stock|fond|linsen|lentil|kichererbsen|chickpea|bohnen|beans|dose|canned|tomatenmark|tomato paste|passata|sojasauce|soy sauce|senf|mustard|ketchup|mayo|nüsse|nuts|mandel|almond|sesam|sesame|haferflocken|oats|brot|bread|tortilla|wrap|panko|semmelbrösel|breadcrumbs|backpulver|baking|natron|soda|stärke|starch|couscous|bulgur|quinoa|polenta|grieß|kokosmilch|coconut milk|wein|wine|schokolade|chocolate|kakao|cocoa|tahin|erdnuss|peanut|miso|gochujang|sriracha|sauce)/i],
]

export function guessCategory(name: string): ShoppingCategory {
  return CATEGORY_RULES.find(([, rx]) => rx.test(name))?.[0] ?? 'Sonstiges'
}

// Fleisch und Fisch bleiben in der Zutatenliste und bestimmen die Basis (`baseDiet`).
const BROTH = /(hühner|huhn|hähnchen|rinder|rind|fleisch|fisch|kalbs|geflügel|chicken|beef|bone|fish|veal)\s*-?\s*(brühe|fond|bouillon|broth|stock)|(brühe|fond|bouillon|broth|stock)\s*\((hühner|rind|chicken|beef)/i
// Nur Gemüsebrühe oder „Gemüse- oder Hühnerbrühe“: geht auch ohne Fleisch
const VEG_BROTH = /gemüse-?\s*(oder|brühe|fond|bouillon)|vegetable (or|broth|stock)/i
const MEAT = /(hähnchen|hühn|huhn\b|pute\b|puten|truthahn|ente\b|entenbrust|gans\b|\brind\b|rindfleisch|rinder|ochsen|steak|schwein|kalb|(?<!f)lamm|hirsch|kaninchen|gulasch|hackfleisch|\bhack\b|gehacktes|speck|schinken|salami|chorizo|wurst|würst|salsiccia|pepperoni|querrippe|rippchen|pancetta|guanciale|prosciutto|(?<!k)leber|fleisch|geflügel|\bchicken\b|\bbeef\b|\bpork\b|\bbacon\b|\bham\b|\blamb\b|\bturkey\b|\bduck\b|\bveal\b|sausage|\bmince\b|\bmeat\b|bone broth)/i
const FISH = /(fisch|lachs|forelle|kabeljau|dorsch|makrele|hering|matjes|zander|heilbutt|garnele|krabbe|scampi|shrimp|muschel|calamari|sardelle|anchovis|sardine|bonito|austernsauce|\bfish\b|\bsalmon\b|\btuna\b|\bcod\b|\bprawns?\b|\bcrab\b|anchov|clams?\b|mussels?\b|squid|oyster sauce)/i
/** Klingt nach Fleisch oder Fisch, ist aber keins. */
const NOT_MEAT = /(vegan|vegetar|veggie|plant|soja|soy|tofu|seitan|jackfruit|fleischtomate|fruchtfleisch|fleischersatz|hühnerei|muschelnudel|beefsteak tomato|eggplant)/i
const PLANT_BASED = /(kokos|coconut|hafer|oat|soja|soy|mandel|almond|cashew|reis(milch|drink)|rice milk|vegan|pflanz|plant|erdnussbutter|peanut butter|kakaobutter|cocoa butter|eggplant)/i
const ANIMAL = /(milch|milk|sahne|cream|butter|joghurt|yogh?urt|quark|käse|cheese|parmesan|mozzarella|feta|ricotta|mascarpone|schmand|crème|creme fraiche|\beier?\b|\beggs?\b|hühnerei|eigelb|yolk|eiweiß|honig|honey|ghee|gelatine|gelatin|paneer|halloumi|mayo)/i

/** Ernährung nach Strenge: Die am wenigsten strenge Zutat bestimmt die Basis. */
const DIET_ORDER: readonly BaseDiet[] = ['vegan', 'vegetarian', 'fish', 'meat']
const loosestDiet = (diets: readonly BaseDiet[]): BaseDiet => DIET_ORDER.filter((d) => diets.includes(d)).at(-1) ?? 'vegan'

const isMeatBroth = (name: string) => BROTH.test(name) && !VEG_BROTH.test(name) && !NOT_MEAT.test(name)

/** Ernährung einer Zutat; Alternativen und Zweck („alternativ Hack“, „für das Hähnchen“) zählen nicht. */
export function ingredientDiet(name: string): BaseDiet {
  const main = name.replace(/\((?:alternativ|oder|or|statt|für|for)(?![a-zäöüß])[^)]*\)/gi, '').replace(/\s(?:für|zum|zur|for)\s.*$/i, '')
  if (!NOT_MEAT.test(main) && !VEG_BROTH.test(main)) {
    if (MEAT.test(main)) return 'meat'
    if (FISH.test(main)) return 'fish'
  }
  return ANIMAL.test(main) && !PLANT_BASED.test(main) ? 'vegetarian' : 'vegan'
}

const STEP_MINUTES = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to|bis)\s*(\d+(?:[.,]\d+)?))?\s*(min(?:ute[ns]?|s|\.)?|stunden?|std\.?|hours?|hrs?)\b/gi

/** Dauer eines Schritts aus dem Text („10–12 Minuten“ → 12), sonst `undefined`. */
export function minutesInText(text: string): number | undefined {
  let total = 0
  for (const m of text.matchAll(STEP_MINUTES)) {
    const n = Number((m[2] ?? m[1]!).replace(',', '.'))
    total += /^(st|h)/i.test(m[3]!) ? n * 60 : n
  }
  return total > 0 ? Math.min(Math.round(total), 24 * 60) : undefined
}

export function guessLane(text: string): Lane {
  if (/(ofen|backofen|oven|airfryer|air fryer|heißluft|backen\b|bake|roast|rösten im|grill(?!pfanne)|broil|°)/i.test(text)) return 'oven'
  if (/(pfanne|topf|wok|anbraten|braten|bräter|anrösten|kochen|köcheln|dünsten|erhitzen|aufkochen|simmer|boil|saut|fry|pan\b|skillet|pot\b|heat|sear|melt|schmelzen|garen|blanch)/i.test(text)) return 'stove'
  if (/(ruhen|rest\b|abkühlen|cool|servieren|serve|anrichten|garnish|garnieren|toppen)/i.test(text)) return 'finish'
  return 'prep'
}

interface RawStep {
  title?: string
  text: string
}

function flattenInstructions(v: unknown, section?: string): RawStep[] {
  if (typeof v === 'string') {
    const text = cleanText(v)
    const parts = text.split(/\n+|(?<=\.)\s+(?=\d+\.\s)/).map((s) => s.replace(/^\d+[.)]\s*/, '').trim()).filter(Boolean)
    return parts.map((p) => ({ text: p, ...(section ? { title: section } : {}) }))
  }
  if (Array.isArray(v)) return v.flatMap((x) => flattenInstructions(x, section))
  if (!isObj(v)) return []
  if (hasType(v, 'HowToSection') || v.itemListElement !== undefined) {
    const name = cleanText(v.name)
    return flattenInstructions(v.itemListElement, name || section)
  }
  const text = cleanText(v.text ?? v.description ?? v.name)
  if (!text) return []
  const name = cleanText(v.name)
  return [{ text, ...(name && name !== text && !text.startsWith(name) ? { title: name } : section ? { title: section } : {}) }]
}

function stepTitle(raw: RawStep): string {
  if (raw.title && raw.title.length <= 60) return raw.title
  const first = raw.text.split(/(?<=[.!?:])\s/)[0] ?? raw.text
  return first.length <= 60 ? first.replace(/[.:]$/, '') : first.slice(0, 57).replace(/\s+\S*$/, '') + ' …'
}

function personName(v: unknown): string {
  for (const x of asArray(v)) {
    if (typeof x === 'string' && x.trim()) return cleanText(x)
    if (isObj(x) && typeof x.name === 'string' && x.name.trim()) return cleanText(x.name)
  }
  return ''
}

function imageOf(v: unknown): string | undefined {
  for (const x of asArray(v)) {
    const url = typeof x === 'string' ? x : isObj(x) ? (typeof x.url === 'string' ? x.url : typeof x.contentUrl === 'string' ? x.contentUrl : undefined) : undefined
    if (!url) continue
    const https = url.trim().replace(/^\/\//, 'https://').replace(/^http:\/\//i, 'https://')
    if (isRecipeImageUrl(https)) return https
  }
  return undefined
}

function hostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export interface LinkImportOptions {
  /** Erzeugt IDs (Rezept, Zutaten, Schritte). */
  newId: () => string
  /** Portionen, falls die Seite keine nennt. */
  defaultServings: number
  now?: string
}

export interface LinkImportResult {
  recipe: Recipe
  /** Hinweise für die Vorschau (was automatisch umgebaut wurde). */
  notes: string[]
}

/** Menge einer Zutatenzeile; ohne Angabe eine Prise (Gewürze) oder 0 = „nach Bedarf“. */
function quantityOf(p: ParsedIngredientLine, name: string): Pick<Ingredient, 'amount' | 'unit'> {
  if (p.amount !== undefined) return { amount: p.amount, unit: p.unit ?? 'Stk' }
  return guessCategory(name) === 'Gewürze' ? { amount: 1, unit: 'Prise' } : { amount: 0, unit: '' }
}

/** Was gegliederter Text über schema.org hinaus enthält. */
export interface TextExtras {
  /** Zutaten-Abschnitte wie „Püree-Varianten“ – werden zu eigenen Add-ons. */
  optionalGroups?: { name: string; ingredients: string[] }[]
  /** Abschnitt „Tipps & Tricks“, eine Zeile je Tipp. */
  tips?: string[]
  /** Kopfzeile „Tags: Schnell, Italienisch“. */
  tags?: string[]
  kind?: RecipeKind
  course?: Course
  /** Angabe „Ernährung: …“; Zutaten, die nicht dazu passen, haben Vorrang. */
  diet?: BaseDiet
}

/**
 * Baut aus den Seitendaten einen Rezept-Entwurf. Gibt `undefined` zurück, wenn
 * die Seite kein schema.org-Rezept enthält.
 */
export function recipeFromPage(page: FetchedRecipePage, opts: LinkImportOptions, extras: TextExtras = {}): LinkImportResult | undefined {
  const node = findRecipeNode(page.jsonld)
  if (!node) return undefined
  const notes: string[] = []
  const id = opts.newId()
  const name = cleanText(node.name) || cleanText(page.meta['og:title']) || cleanText(page.meta.title) || 'Importiertes Rezept'
  const servings = parseYield(node.recipeYield) ?? opts.defaultServings
  if (parseYield(node.recipeYield) === undefined) notes.push(`Die Seite nennt keine Portionen – ${servings} angenommen.`)

  const lines = asArray(node.recipeIngredient ?? node.ingredients).flatMap((x) => (typeof x === 'string' ? cleanText(x).split(/\n+/) : []))
  const ingredients: Ingredient[] = []
  lines.forEach((line, n) => {
    const p = parseIngredientLine(line)
    if (!p.name) return
    ingredients.push({ id: `${id}-i${n}`, name: p.name, ...quantityOf(p, p.name), category: isMeatBroth(p.name) ? 'Trockenvorrat' : guessCategory(p.name) })
  })

  const addons: RecipeAddon[] = []
  extras.optionalGroups?.forEach((group, g) => {
    const ingredients = group.ingredients.map(parseIngredientLine).flatMap((p, n): Ingredient[] => {
      if (!p.name) return []
      const q = p.amount === undefined ? { amount: 0, unit: '' } : quantityOf(p, p.name)
      return [{ id: `${id}-g${g}-${n}`, name: p.name, amount: Math.round((q.amount / servings) * 100) / 100, unit: q.unit, category: guessCategory(p.name) }]
    })
    if (!ingredients.length) return
    addons.push({ id: `${id}-addon-g${g}`, name: group.name, ingredients })
    notes.push(`„${group.name}“ steht als Add-on zum Dazuwählen im Rezept.`)
  })

  const raws = flattenInstructions(node.recipeInstructions)
  const totalTime = parseIsoDuration(node.totalTime) ?? ((parseIsoDuration(node.prepTime) ?? 0) + (parseIsoDuration(node.cookTime) ?? 0) || undefined)
  const fallbackMinutes = totalTime && raws.length ? Math.max(1, Math.round(totalTime / raws.length)) : 5
  const steps: RecipeStep[] = []
  let start = 0
  raws.forEach((raw, n) => {
    const minutes = minutesInText(raw.text) ?? fallbackMinutes
    const prev = steps[steps.length - 1]
    steps.push({
      id: `${id}-s${n}`,
      lane: guessLane(raw.title ? `${raw.title}. ${raw.text}` : raw.text),
      startMinute: start,
      durationMinutes: Math.max(1, minutes),
      title: stepTitle(raw),
      description: raw.text,
      dependsOn: prev ? [prev.id] : [],
    })
    start += Math.max(1, minutes)
  })
  if (!steps.length) notes.push('Die Seite enthält keine Zubereitungsschritte – bitte ergänzen.')
  if (!lines.length) notes.push('Die Seite enthält keine Zutatenliste – bitte ergänzen.')

  const author = personName(node.author)
  const publisher = personName(node.publisher) || cleanText(page.meta['og:site_name'])
  const sourceName = author && publisher && !publisher.toLowerCase().includes(author.toLowerCase()) ? `${author} (${publisher})` : author || publisher || hostLabel(page.url)
  // Text ohne Link: Quelle nur, wenn ein Autor genannt ist
  const source: RecipeSource | undefined = page.url ? { name: sourceName, url: page.url } : author ? { name: author } : undefined

  const baseDiet = loosestDiet([extras.diet ?? 'vegan', ...ingredients.map((i) => ingredientDiet(i.name))])
  const deciding = ingredients.filter((i) => ingredientDiet(i.name) === baseDiet).map((i) => i.name)
  if (hasMeatBase(baseDiet) && deciding.length) notes.push(`Basis „${BASE_DIET_LABELS[baseDiet]}“ gewählt wegen: ${deciding.join(', ')}.`)
  const description = cleanText(node.description) || cleanText(page.meta['og:description']) || cleanText(page.meta.description)
  const cuisines = asArray(node.recipeCuisine).flatMap((c) => (typeof c === 'string' ? c.split(/[,;]/) : [])).map((c) => c.trim()).filter(Boolean)
  const rawTags = [...cuisines, ...(extras.tags ?? [])]
  const tags = withDietTags(tidyRecipeTags({ name, description, ingredients, tags: rawTags }), baseDiet)
  const imageUrl = imageOf(node.image) ?? imageOf(page.meta['og:image'])
  if (!imageUrl) notes.push('Kein Bild gefunden – du kannst unten eins hinzufügen.')

  const recipe: Recipe = {
    id,
    name,
    description,
    baseDiet,
    servings,
    tags,
    ingredients,
    optionalAddons: addons,
    usablePrepBases: [],
    steps,
    kind: extras.kind ?? 'dish',
    ...(extras.course ? { course: extras.course } : {}),
    ...(extras.tips?.length ? { tips: extras.tips.join('\n') } : {}),
    ...(source ? { source } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    updatedAt: opts.now ?? new Date().toISOString(),
  }
  return { recipe, notes }
}

/** Vorhandene Rezepte mit gleichem Namen oder gleichem Quellen-Link (Dubletten-Hinweis). */
export function matchingRecipes(draft: Pick<Recipe, 'name' | 'source' | 'description'>, recipes: readonly Recipe[]): Recipe[] {
  const name = recipeNameKey(draft.name)
  const url = sourceUrlKey(draft)
  return recipes.filter((r) => !r.deletedAt && ((name && recipeNameKey(r.name) === name) || (url && sourceUrlKey(r) === url)))
}

/**
 * Über „Teilen“ an die installierte App geschickter Link (Web Share Target:
 * `?url=…&text=…&title=…`). Viele Apps packen den Link in `text`.
 */
export function sharedRecipeLink(search: string): string | undefined {
  if (sharedRecipeText(search)) return undefined
  const q = new URLSearchParams(search)
  for (const key of ['url', 'text', 'title']) {
    const link = /https?:\/\/\S+/.exec(q.get(key) ?? '')?.[0]
    if (link) return link
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Rezept als Text (Zwischenablage, geteilter Text, eigene Markdown-Listen)

const INGREDIENT_HEAD = /^(zutaten(?:liste)?|ingredients|einkaufsliste|du brauchst|you(?:'ll)? need|was du brauchst)\b\s*(?:\([^)]*\))?\s*:?\s*(.*)$/i
const STEP_HEAD = /^(zubereitung|anleitung|instructions|directions|method|schritte|so geht'?s|so wird'?s gemacht|steps|preparation|vorgehen)\b\s*:?\s*(.*)$/i
const YIELD_LINE = /^(?:für|for|serves|ergibt|makes|portionen|personen|servings|yield)\b[^\d]{0,20}(\d+)|^(\d+)\s*(?:portionen|personen|servings|people|stück)\b/i
const TAGS_LINE = /^(?:tags?|schlagw[oö]rte?r?|stichw[oö]rte?r?)\s*:\s*(.+)$/i
/** Kopfzeilen „Typ: Baustein“, „Gang: Vorspeise“, „Ernährung: Vegan“, „Video: https://…“. */
const HEAD_FIELD = /^(typ|gang|ernährung|video)\s*:\s*(.+)$/i

function readHeadField(key: string, value: string): Pick<TextExtras, 'kind' | 'course' | 'diet'> {
  if (key === 'typ') return { kind: /kochbasis/i.test(value) ? 'base' : /baustein/i.test(value) ? 'component' : 'dish' }
  if (key === 'gang') return /vorspeise/i.test(value) ? { course: 'starter' } : /haupt/i.test(value) ? { course: 'main' } : {}
  if (key === 'ernährung') return /vegan/i.test(value) ? { diet: 'vegan' } : /vegetar/i.test(value) ? { diet: 'vegetarian' } : /fleisch/i.test(value) ? { diet: 'meat' } : /fisch/i.test(value) ? { diet: 'fish' } : {}
  return {}
}

/** Überschrift nach der Zubereitung, deren Inhalt zu den Tipps gehört. */
const TIPS_HEAD = /^(tipps?|tips?|tricks?|hinweise?|notizen|notes?|anmerkungen?|gut zu wissen|aufbewahrung|haltbarkeit|storage)\b/i
/** „Nach dem Video „…“ von Kim – Testküche“ (auch „Nach einem Rezept von …“). */
const BASED_ON = /^nach (?:de[mr]|eine[mr]) \S+\s+(?:[„“"»].*?[“”"«]\s+)?von (.+?)\.?$/i
/** Zutaten-Abschnitte, die nicht fest zum Gericht gehören. */
const OPTIONAL_GROUP = /variante|optional|beilage|alternativ/i
/** Fett gesetztes Etikett vor einer Aufzählung: „* **Außerdem:** Öl, Salz“. */
const LABELLED = /^\s*(?:[-•*]\s+)?\*\*([^*]+?)(?::\*\*|\*\*:)\s*(.+)$/
const SOURCE_LINE = /^(?:quelle|source|von|via|original)\s*:?\s*(.*)$/i

/** Markdown und Aufzählungszeichen weg: „### 1. **Chili**“ → „Chili“. */
function plainLine(line: string): string {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, '$1 $2')
    .replace(/^\s*#{1,6}\s*/, '')
    .replace(/\*\*|__/g, '')
    .replace(/(?<![*\w])\*(?!\s)([^*]+?)(?<!\s)\*(?![*\w])/g, '$1')
    .replace(/^\s*>\s*/, '')
    .trim()
}

/** „Kim – Testküche“ → „Testküche (Kim)“, wie die übrigen Quellen der App. */
function creatorName(who: string): string {
  const m = /^(.+?)\s+[–-]\s+(.+)$/.exec(who.trim())
  return m ? `${m[2]} (${m[1]})` : who.trim()
}

/** Teilt „Öl zum Anbraten, Salz, optional Pilze (frisch, klein)“ an Kommas außerhalb von Klammern. */
function splitIngredientList(list: string, allOptional: boolean): string[] {
  return list
    .split(/[,;]\s+(?![^(]*\))/)
    .map((part) => part.trim().replace(/\.$/, ''))
    .filter(Boolean)
    .map((part) => {
      const name = part.replace(/^(?:optional|ggf\.?|gegebenenfalls|evtl\.?|eventuell)\s+/i, '')
      return allOptional || name !== part ? `${name} (optional)` : name
    })
}

/** Abschnitt der Zubereitung („### 1. Fleisch anbraten“) mit seinen Zeilen. */
interface StepSection {
  name: string
  lines: string[]
}

const BULLET = /^\s*(?:[-•*▢□☐✓▪◦·]|\[\s?[x ]?\])\s+/i
const NUMBERED = /^\s*(?:schritt\s*|step\s*)?\d{1,2}\s*[.):]\s*/i

function looksLikeIngredient(line: string): boolean {
  const t = line.replace(BULLET, '')
  if (t.length > 70 || /[.!?]$/.test(t) && t.split(' ').length > 6) return false
  return new RegExp(String.raw`^(${NUM})`).test(t) || BULLET.test(line) || trailingQuantity(t) !== undefined
}

/**
 * Liest ein Rezept aus freiem Text: Titel (erste Zeile), Portionen („Für 4
 * Personen“), Abschnitte „Zutaten“ und „Zubereitung“ (auch englisch und als
 * Markdown). Ohne Überschriften werden kurze Zeilen mit Mengen zu Zutaten und
 * ganze Sätze zu Schritten.
 *
 * In gegliedertem Markdown (`##`/`###`) wird jeder nummerierte Abschnitt der
 * Zubereitung ein Schritt, Zutaten-Abschnitte wie „Varianten“ werden Add-ons und
 * „Tipps & Tricks“ landet in `extras.tips`.
 */
export function recipeNodeFromText(text: string): { node: Record<string, unknown>; url?: string; extras: TextExtras; multiple: boolean } | undefined {
  const lines = text.replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, ''))
  let mode: 'head' | 'ing' | 'step' | 'tips' = 'head'
  let name = ''
  let yieldNum: number | undefined
  let url: string | undefined
  let author = ''
  const description: string[] = []
  const ingredients: string[] = []
  const steps: (string | StepSection)[] = []
  const tips: string[] = []
  const tags: string[] = []
  let headFields: Pick<TextExtras, 'kind' | 'course' | 'diet'> = {}
  const optionalGroups: { name: string; ingredients: string[] }[] = []
  let group: string[] | undefined
  let section: StepSection | undefined
  let stepHeadLevel = 0
  let ingredientHeads = 0
  let stepHeads = 0
  const loose: string[] = []
  let sawHeaders = false
  let stepsNumbered = false

  const addStep = (raw: string, numbered: boolean) => {
    const t = raw.replace(NUMBERED, '').replace(BULLET, '').trim()
    if (!t) return
    const last = steps.length - 1
    const before = steps[last]
    // Fortsetzungszeile ohne Nummer an einen nummerierten Schritt anhängen
    if (!numbered && typeof before === 'string' && stepsNumbered && !/^[A-ZÄÖÜ]/.test(t)) steps[last] = `${before} ${t}`
    else steps.push(t)
  }

  for (const rawLine of lines) {
    const line = plainLine(rawLine)
    if (!line || /^```/.test(line) || /^([-*_])(?:\s*\1){2,}$/.test(line)) continue
    const level = /^\s*(#{1,6})\s/.exec(rawLine)?.[1]?.length ?? 0
    const bullet = BULLET.test(rawLine)
    // In Zubereitung und Tipps sind Aufzählungspunkte immer Inhalt („* Von der Hitze nehmen“)
    const content = bullet && (mode === 'step' || mode === 'tips')
    const link = /https?:\/\/\S+/.exec(line)?.[0]?.replace(/[).,]+$/, '')
    const field = mode === 'head' ? HEAD_FIELD.exec(line.replace(BULLET, '')) : null
    if (field) {
      const key = field[1]!.toLowerCase()
      if (key === 'video' && link) url = link
      headFields = { ...headFields, ...readHeadField(key, field[2]!) }
      continue
    }
    const src = SOURCE_LINE.exec(line.replace(BULLET, ''))
    if (src && (!content || /^(quelle|source)\s*:/i.test(line.replace(BULLET, '')))) {
      if (link) url ??= link
      const who = src[1]!.replace(/https?:\/\/\S+/g, '').replace(/\b(video|link)\b/gi, '').replace(/[,:;\s]+$/, '').trim()
      if (who) author ||= who
      continue
    }
    if (link && line.replace(link, '').trim().length < 3) {
      url ??= link
      continue
    }
    const ih = content ? null : INGREDIENT_HEAD.exec(line)
    if (ih) {
      mode = 'ing'
      group = undefined
      ingredientHeads++
      sawHeaders = true
      if (!yieldNum) yieldNum = parseYield(line.replace(/^\D*?(?=\d)/, ''))
      if (ih[2] && !/^\(?\s*(für|for)\b/i.test(ih[2]) && /\d|,/.test(ih[2])) ingredients.push(...ih[2].split(/\s*[,;]\s*/).filter(Boolean))
      continue
    }
    const sh = content ? null : STEP_HEAD.exec(line)
    if (sh) {
      mode = 'step'
      section = undefined
      stepHeadLevel = level
      stepHeads++
      sawHeaders = true
      if (sh[2]) addStep(sh[2], false)
      continue
    }
    const tipsHead = TIPS_HEAD.test(line) && (level > 0 || (/:$/.test(line) && line.length < 40))
    if (tipsHead && mode !== 'head') {
      mode = 'tips'
      continue
    }
    if (mode === 'tips') {
      tips.push(line.replace(BULLET, ''))
      continue
    }
    const tagLine = mode === 'step' ? null : TAGS_LINE.exec(line.replace(BULLET, ''))
    if (tagLine) {
      tags.push(...tagLine[1]!.split(/[,;]/).map((t) => t.trim().replace(/^#/, '')).filter(Boolean))
      continue
    }
    const y = YIELD_LINE.exec(mode === 'head' ? line.replace(/^[-•*]\s+(?=portionen|personen|servings)/i, '') : line)
    if (y && line.length < 60 && mode !== 'step') {
      yieldNum ??= Number(y[1] ?? y[2])
      continue
    }
    if (mode === 'head') {
      if (!name) {
        name = line.replace(NUMBERED, '').replace(/[:]$/, '')
        continue
      }
      if (looksLikeIngredient(rawLine) || NUMBERED.test(rawLine)) loose.push(rawLine)
      else description.push(line)
      continue
    }
    if (mode === 'ing') {
      // Zwischenüberschriften wie „Für die Sauce:“
      if (/:$/.test(line) && !/\d/.test(line)) continue
      if (level > 0) {
        group = undefined
        if (OPTIONAL_GROUP.test(line)) {
          group = []
          optionalGroups.push({ name: line.replace(/\s*\([^)]*\)\s*$/, '').replace(/:$/, ''), ingredients: group })
        }
        continue
      }
      const target = group ?? ingredients
      const labelled = LABELLED.exec(rawLine)
      if (labelled && !new RegExp(String.raw`^${NUM}`).test(labelled[2]!)) {
        target.push(...splitIngredientList(plainLine(labelled[2]!), /optional|nach belieben/i.test(labelled[1]!)))
        continue
      }
      if (!bullet && !looksLikeIngredient(rawLine) && line.length > 70) {
        mode = 'step'
        addStep(line, NUMBERED.test(rawLine))
        continue
      }
      target.push(line.replace(BULLET, ''))
      continue
    }
    if (level > 0) {
      const numberedHead = NUMBERED.test(line)
      // Gleichrangiger Abschnitt nach „Zubereitung“ gehört nicht mehr zu den Schritten
      if (stepHeadLevel > 0 && level <= stepHeadLevel && !numberedHead && !/^(für|for)\b/i.test(line)) {
        mode = 'tips'
        tips.push(line)
        continue
      }
      section = { name: line.replace(NUMBERED, '').replace(/:$/, ''), lines: [] }
      steps.push(section)
      continue
    }
    if (/:$/.test(line) && line.length < 40 && !NUMBERED.test(rawLine)) continue
    const numbered = NUMBERED.test(rawLine)
    if (numbered) stepsNumbered = true
    // Abschnitt mit Text oder Punkten = ein Schritt; nummerierte Zeilen bleiben eigene Schritte
    if (section && !numbered) section.lines.push(line.replace(BULLET, ''))
    else {
      section = undefined
      addStep(line, numbered)
    }
  }

  if (!sawHeaders) {
    // Ohne Überschriften: Zeilen nach Form verteilen
    for (const raw of [...loose, ...description.splice(0)]) {
      const line = plainLine(raw)
      if (looksLikeIngredient(raw) && !NUMBERED.test(raw)) ingredients.push(line.replace(BULLET, ''))
      else {
        const numbered = NUMBERED.test(raw)
        if (numbered) stepsNumbered = true
        addStep(line, numbered)
      }
    }
  } else {
    for (const raw of loose) {
      if (NUMBERED.test(raw) && !looksLikeIngredient(raw)) addStep(plainLine(raw), true)
      else ingredients.push(plainLine(raw).replace(BULLET, ''))
    }
  }
  const instructions = steps.flatMap((s): unknown[] => {
    if (typeof s === 'string') return [s]
    if (!s.lines.length) return []
    return [{ '@type': 'HowToStep', name: s.name, text: s.lines.length > 1 ? s.lines.map((l) => `• ${l}`).join('\n') : s.lines[0] }]
  })
  if (!name || (!ingredients.length && !instructions.length)) return undefined
  const basedOn = BASED_ON.exec(description[0] ?? '')?.[1]
  if (basedOn) author ||= creatorName(basedOn)
  return {
    node: {
      '@type': 'Recipe',
      name,
      description: description.join(' '),
      ...(yieldNum ? { recipeYield: String(yieldNum) } : {}),
      ...(author ? { author: { name: author } } : {}),
      recipeIngredient: ingredients,
      recipeInstructions: instructions,
    },
    ...(url ? { url } : {}),
    extras: { optionalGroups, tips, tags, ...headFields },
    multiple: ingredientHeads > 1 && stepHeads > 1,
  }
}

/** Dateiauswahl beim Import; Android kennt `.md` oft nur als unbekannten Typ. */
export const RECIPE_FILE_ACCEPT = 'application/json,.json,text/markdown,text/plain,.md,.markdown,.txt,application/octet-stream'

/** Markdown-/Textdatei mit einem Rezept (statt JSON-Sicherung oder -Sammlung). */
export function isRecipeTextFile(fileName: string, content: string): boolean {
  return !/\.json$/i.test(fileName) && !/^\s*[[{]/.test(content.replace(/^\uFEFF/, ''))
}

/** Rezept-Entwurf aus eingefügtem Text (gleiche Regeln wie beim Link-Import). */
export function recipeFromText(text: string, opts: LinkImportOptions): LinkImportResult | undefined {
  const parsed = recipeNodeFromText(text)
  if (!parsed) return undefined
  const res = recipeFromPage({ url: parsed.url ?? '', jsonld: [parsed.node], meta: {} }, opts, parsed.extras)
  if (!res) return undefined
  if (parsed.multiple) res.notes.unshift('Der Text enthält anscheinend mehrere Rezepte. Lies sie am besten einzeln ein.')
  // Video als Quelle: Vorschaubild wie bei den eigenen Importen
  const video = /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(parsed.url ?? '')?.[1]
  if (!res.recipe.imageUrl && video) {
    res.recipe.imageUrl = `https://i.ytimg.com/vi/${video}/hqdefault.jpg`
    res.notes = res.notes.filter((n) => !n.startsWith('Kein Bild'))
  }
  return { ...res, notes: res.notes.map((n) => n.replace('Die Seite nennt', 'Der Text nennt').replace('Die Seite enthält', 'Der Text enthält')) }
}

/** Per „Teilen“ geschickter Rezepttext (mehrere Zeilen, nicht nur ein Link). */
export function sharedRecipeText(search: string): string | undefined {
  const text = new URLSearchParams(search).get('text') ?? ''
  const withoutLinks = text.replace(/https?:\/\/\S+/g, '').trim()
  return withoutLinks.split('\n').filter((l) => l.trim()).length >= 3 ? text : undefined
}

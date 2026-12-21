import type { BuildingBlock, ModuleIngredient, Nutrition, ShoppingCategory } from '../types'
import { BAUKASTEN_PREP_IDS } from './baukasten'
import { BLOCK_RECIPE_IDS as BR } from './blockRecipes'

/**
 * Baustein-Katalog der Bauküche. Nährwerte und Kosten sind Richtwerte pro Portion.
 * IDs sind stabil (gespeicherte Kombis und Teilen-Links verweisen darauf) – nicht umbenennen.
 */

const n = (kcal: number, protein: number, carbs: number, fat: number, fiber: number): Nutrition => ({ kcal, protein, carbs, fat, fiber })
const i = (name: string, amount: number, unit: string, category: ShoppingCategory): ModuleIngredient => ({ name, amount, unit, category })

type Def = Omit<BuildingBlock, 'fridgeTags'> & { fridgeTags?: string[] }
const def = (d: Def): BuildingBlock => ({ ...d, fridgeTags: d.fridgeTags ?? [d.name.toLowerCase()] })

const BASES: BuildingBlock[] = [
  def({
    id: 'b-jasminreis', slot: 'base', name: 'Jasminreis', tagline: 'Duftig, neutral, sättigend', color: '#F1EADB',
    portion: { amount: 75, unit: 'g roh' }, method: 'steep', prepMinutes: 2, cookMinutes: 18,
    prepText: 'Reis waschen, bis das Wasser klar ist.', cookText: 'Mit 1,5-facher Wassermenge aufkochen, zugedeckt quellen lassen.', whileText: 'der Reis quillt',
    cuisines: ['asiatisch', 'indisch', 'mexikanisch', 'orientalisch'], tastes: [], diet: 'vegan', allergens: [],
    nutrition: n(270, 5, 59, 0.5, 1), costPerPortion: 0.25, ingredients: [i('Jasminreis', 75, 'g', 'Trockenvorrat')],
    fridgeTags: ['reis', 'jasminreis'], satiety: 2, format: 'bowl', prepItemId: BAUKASTEN_PREP_IDS.jasminreis,
  }),
  def({
    id: 'b-quinoa', slot: 'base', name: 'Quinoa', tagline: 'Nussig, eiweißreich', color: '#E4D3A8',
    portion: { amount: 70, unit: 'g roh' }, method: 'boil', prepMinutes: 2, cookMinutes: 15,
    prepText: 'Quinoa heiß abspülen (nimmt die Bitterstoffe).', cookText: 'In doppelter Menge Salzwasser garen, 5 Min. ziehen lassen.', whileText: 'die Quinoa gart',
    cuisines: ['mediterran', 'orientalisch', 'mexikanisch'], tastes: ['nutty'], diet: 'vegan', allergens: [],
    nutrition: n(260, 10, 45, 4, 5), costPerPortion: 0.55, ingredients: [i('Quinoa', 70, 'g', 'Trockenvorrat')], satiety: 2, format: 'bowl',
  }),
  def({
    id: 'b-bulgur', slot: 'base', name: 'Bulgur', tagline: 'Schnell gequollen, körnig', color: '#D9BE86',
    portion: { amount: 70, unit: 'g roh' }, method: 'steep', prepMinutes: 1, cookMinutes: 12,
    prepText: 'Bulgur mit Salz in eine Schüssel geben.', cookText: 'Mit kochendem Wasser übergießen, abgedeckt quellen lassen.', whileText: 'der Bulgur quillt',
    cuisines: ['orientalisch', 'mediterran'], tastes: [], diet: 'vegan', allergens: ['gluten'],
    nutrition: n(240, 8, 48, 1, 8), costPerPortion: 0.3, ingredients: [i('Bulgur', 70, 'g', 'Trockenvorrat')], satiety: 2, format: 'bowl',
  }),
  def({
    id: 'b-suesskartoffel', slot: 'base', name: 'Ofen-Süßkartoffel', tagline: 'Karamellig, ballaststoffreich', color: '#E89B5C',
    portion: { amount: 250, unit: 'g' }, method: 'oven', prepMinutes: 4, cookMinutes: 30,
    prepText: 'Süßkartoffel in Spalten schneiden, mit Öl und Salz mischen.', cookText: 'Bei 220 °C auf dem Blech rösten, einmal wenden.', whileText: 'die Süßkartoffel im Ofen ist',
    cuisines: ['mexikanisch', 'heimisch', 'orientalisch'], tastes: ['sweet'], diet: 'vegan', allergens: [],
    nutrition: n(240, 4, 50, 3, 8), costPerPortion: 0.6, ingredients: [i('Süßkartoffel', 250, 'g', 'Gemüse')],
    fridgeTags: ['süßkartoffel'], satiety: 3, format: 'bowl',
  }),
  def({
    id: 'b-kartoffeln', slot: 'base', name: 'Ofenkartoffeln', tagline: 'Knusprig, heimelig', color: '#E8CC85',
    portion: { amount: 300, unit: 'g' }, method: 'oven', prepMinutes: 4, cookMinutes: 35,
    prepText: 'Kartoffeln vierteln, mit Öl, Salz und Rosmarin mischen.', cookText: 'Bei 220 °C goldbraun backen.', whileText: 'die Kartoffeln im Ofen sind',
    cuisines: ['heimisch', 'mediterran'], tastes: ['crunchy'], diet: 'vegan', allergens: [],
    nutrition: n(260, 6, 50, 4, 6), costPerPortion: 0.35, ingredients: [i('Kartoffeln (festkochend)', 300, 'g', 'Gemüse')],
    fridgeTags: ['kartoffel', 'kartoffeln'], satiety: 3, format: 'bowl',
  }),
  def({
    id: 'b-nudeln', slot: 'base', name: 'Nudel-Medley', tagline: 'Vollkorn & Hartweizen gemischt', color: '#EBD28F',
    portion: { amount: 90, unit: 'g roh' }, method: 'boil', prepMinutes: 2, cookMinutes: 10,
    prepText: 'Großen Topf Salzwasser aufsetzen.', cookText: 'Nudeln bissfest kochen, etwas Kochwasser aufheben.', whileText: 'die Nudeln kochen',
    cuisines: ['mediterran', 'heimisch'], tastes: [], diet: 'vegan', allergens: ['gluten'],
    nutrition: n(310, 12, 58, 2, 7), costPerPortion: 0.25, ingredients: [i('Nudeln (Vollkorn)', 90, 'g', 'Trockenvorrat')],
    fridgeTags: ['nudeln', 'pasta'], satiety: 3, format: 'pan',
  }),
  def({
    id: 'b-soba', slot: 'base', name: 'Soba-Nudeln', tagline: 'Buchweizen, leicht nussig', color: '#9C8468',
    portion: { amount: 80, unit: 'g roh' }, method: 'boil', prepMinutes: 1, cookMinutes: 5,
    prepText: 'Wasser aufsetzen.', cookText: 'Soba kochen, kalt abschrecken.', whileText: 'die Soba kochen',
    cuisines: ['asiatisch'], tastes: ['nutty'], diet: 'vegan', allergens: ['gluten'],
    nutrition: n(270, 11, 55, 1, 3), costPerPortion: 0.7, ingredients: [i('Soba-Nudeln', 80, 'g', 'Trockenvorrat')], satiety: 2, format: 'pan',
  }),
  def({
    id: 'b-wrap', slot: 'base', name: 'Vollkorn-Wraps', tagline: 'Alles zum Mitnehmen', color: '#D8B98C',
    portion: { amount: 2, unit: 'Stk' }, method: 'pan', prepMinutes: 0, cookMinutes: 2,
    prepText: 'Wraps bereitlegen.', cookText: 'Wraps in trockener Pfanne kurz erwärmen.', whileText: 'die Wraps warm werden',
    cuisines: ['mexikanisch', 'orientalisch', 'mediterran'], tastes: [], diet: 'vegan', allergens: ['gluten'],
    nutrition: n(250, 8, 42, 5, 6), costPerPortion: 0.5, ingredients: [i('Vollkorn-Wraps', 2, 'Stk', 'Trockenvorrat')],
    fridgeTags: ['wraps', 'tortilla', 'tortillas'], satiety: 2, format: 'wrap',
  }),
  def({
    id: 'b-blattsalat', slot: 'base', name: 'Blattsalat-Mix', tagline: 'Leicht und knackig', color: '#9CC27A',
    portion: { amount: 80, unit: 'g' }, method: 'raw', prepMinutes: 3, cookMinutes: 0,
    prepText: 'Salat waschen, trocken schleudern, mundgerecht zupfen.',
    cuisines: ['mediterran', 'heimisch', 'mexikanisch'], tastes: ['fresh', 'crunchy'], diet: 'vegan', allergens: [],
    nutrition: n(15, 1, 2, 0, 1.5), costPerPortion: 0.6, ingredients: [i('Blattsalat', 80, 'g', 'Gemüse')],
    fridgeTags: ['salat', 'rucola', 'blattsalat'], satiety: 1, format: 'salad',
  }),
]

const PROTEINS: BuildingBlock[] = [
  def({
    id: 'p-kichererbsen', slot: 'protein', name: 'Röst-Kichererbsen', tagline: 'Knusprig mit Paprika', color: '#D6A45A',
    portion: { amount: 120, unit: 'g' }, method: 'oven', prepMinutes: 3, cookMinutes: 20,
    recipeId: BR.kichererbsen,
    prepText: 'Kichererbsen abtropfen, trocken tupfen, mit Öl, Paprika und Salz mischen.', cookText: 'Bei 220 °C knusprig rösten.', whileText: 'die Kichererbsen rösten',
    cuisines: ['orientalisch', 'indisch', 'mediterran'], tastes: ['crunchy', 'smoky'], diet: 'vegan', allergens: [],
    nutrition: n(190, 9, 20, 7, 7), costPerPortion: 0.4, ingredients: [i('Kichererbsen (Dose, abgetropft)', 120, 'g', 'Trockenvorrat')],
    fridgeTags: ['kichererbsen'],
  }),
  def({
    id: 'p-tofu', slot: 'protein', name: 'Knusper-Tofu', tagline: 'Mit Stärke kross gebraten', color: '#EFE3C4',
    portion: { amount: 150, unit: 'g' }, method: 'pan', prepMinutes: 4, cookMinutes: 10,
    recipeId: BR.tofu,
    prepText: 'Tofu auspressen, würfeln, mit Sojasauce und Speisestärke mischen.', cookText: 'In Öl rundum goldbraun braten.', whileText: 'der Tofu brät',
    cuisines: ['asiatisch'], tastes: ['crunchy', 'umami'], diet: 'vegan', allergens: ['soy'],
    nutrition: n(220, 20, 6, 13, 2), costPerPortion: 0.9, ingredients: [i('Tofu natur', 150, 'g', 'Kühlregal'), i('Speisestärke', 1, 'EL', 'Trockenvorrat')],
    fridgeTags: ['tofu'],
  }),
  def({
    id: 'p-tempeh', slot: 'protein', name: 'Tempeh', tagline: 'Fermentiert, herzhaft', color: '#B8925A',
    portion: { amount: 120, unit: 'g' }, method: 'pan', prepMinutes: 3, cookMinutes: 8,
    prepText: 'Tempeh in Scheiben schneiden, mit Sojasauce beträufeln.', cookText: 'Von beiden Seiten kräftig anbraten.', whileText: 'das Tempeh brät',
    cuisines: ['asiatisch', 'indisch'], tastes: ['umami', 'nutty'], diet: 'vegan', allergens: ['soy'],
    nutrition: n(230, 23, 11, 12, 6), costPerPortion: 1.3, ingredients: [i('Tempeh', 120, 'g', 'Kühlregal')],
  }),
  def({
    id: 'p-bohnen', slot: 'protein', name: 'Schwarze Bohnen', tagline: 'Mit Kreuzkümmel geschwenkt', color: '#4A3B3B',
    portion: { amount: 120, unit: 'g' }, method: 'pan', prepMinutes: 2, cookMinutes: 5,
    recipeId: BR.bohnen,
    prepText: 'Bohnen abtropfen, Knoblauch hacken.', cookText: 'Kreuzkümmel in Öl anrösten, Bohnen darin schwenken.', whileText: 'die Bohnen ziehen',
    cuisines: ['mexikanisch'], tastes: ['smoky'], diet: 'vegan', allergens: [],
    nutrition: n(140, 8, 20, 1.5, 8), costPerPortion: 0.35, ingredients: [i('Schwarze Bohnen (Dose, abgetropft)', 120, 'g', 'Trockenvorrat')],
    fridgeTags: ['bohnen', 'schwarze bohnen'], prepItemId: BAUKASTEN_PREP_IDS.bohnen,
  }),
  def({
    id: 'p-linsen', slot: 'protein', name: 'Beluga-Linsen', tagline: 'Bissfest, erdig', color: '#3E3A36',
    portion: { amount: 60, unit: 'g roh' }, method: 'boil', prepMinutes: 1, cookMinutes: 20,
    prepText: 'Linsen abspülen.', cookText: 'In ungesalzenem Wasser bissfest garen, dann salzen.', whileText: 'die Linsen köcheln',
    cuisines: ['indisch', 'mediterran', 'orientalisch'], tastes: [], diet: 'vegan', allergens: [],
    nutrition: n(200, 14, 30, 1, 7), costPerPortion: 0.4, ingredients: [i('Beluga-Linsen', 60, 'g', 'Trockenvorrat')],
    fridgeTags: ['linsen'],
  }),
  def({
    id: 'p-feta', slot: 'protein', name: 'Ofen-Feta', tagline: 'Cremig geschmolzen', color: '#F6F2E7',
    portion: { amount: 75, unit: 'g' }, method: 'oven', prepMinutes: 1, cookMinutes: 15,
    prepText: 'Feta mit Öl und Oregano in eine kleine Form legen.', cookText: 'Bei 200 °C weich backen.', whileText: 'der Feta im Ofen schmilzt',
    cuisines: ['mediterran', 'orientalisch'], tastes: ['creamy', 'dairy'], diet: 'vegetarian', allergens: ['lactose'],
    nutrition: n(200, 12, 1, 16, 0), costPerPortion: 0.8, ingredients: [i('Feta', 75, 'g', 'Kühlregal')],
    fridgeTags: ['feta', 'schafskäse'],
  }),
  def({
    id: 'p-ei', slot: 'protein', name: 'Wachsweiche Eier', tagline: '6:30 Minuten, flüssiger Kern', color: '#F2C14E',
    portion: { amount: 2, unit: 'Stk' }, method: 'boil', prepMinutes: 1, cookMinutes: 7,
    prepText: 'Wasser zum Kochen bringen.', cookText: 'Eier 6:30 Min. kochen, eiskalt abschrecken.', whileText: 'die Eier kochen',
    cuisines: ['asiatisch', 'heimisch', 'mediterran'], tastes: ['creamy'], diet: 'vegetarian', allergens: ['egg'],
    nutrition: n(155, 13, 1, 11, 0), costPerPortion: 0.6, ingredients: [i('Eier', 2, 'Stk', 'Kühlregal')],
    fridgeTags: ['eier', 'ei'],
  }),
  def({
    id: 'p-lachs', slot: 'protein', name: 'Ofen-Lachs', tagline: 'Saftig, Omega-3', color: '#F08A6C',
    portion: { amount: 125, unit: 'g' }, method: 'oven', prepMinutes: 2, cookMinutes: 12,
    prepText: 'Lachs salzen und mit etwas Öl bestreichen.', cookText: 'Bei 200 °C glasig garen.', whileText: 'der Lachs im Ofen ist',
    cuisines: ['asiatisch', 'heimisch', 'mediterran'], tastes: ['umami'], diet: 'fish', allergens: ['fish'],
    nutrition: n(260, 25, 0, 17, 0), costPerPortion: 3.2, ingredients: [i('Lachsfilet', 125, 'g', 'Kühlregal')],
    fridgeTags: ['lachs', 'fisch'],
  }),
  def({
    id: 'p-haehnchen', slot: 'protein', name: 'Hähnchen-Streifen', tagline: 'Scharf angebraten', color: '#E6B98A',
    portion: { amount: 150, unit: 'g' }, method: 'pan', prepMinutes: 4, cookMinutes: 10,
    prepText: 'Hähnchen in Streifen schneiden, mit Salz und Paprika würzen.', cookText: 'In heißer Pfanne durchbraten.', whileText: 'das Hähnchen brät',
    cuisines: ['mexikanisch', 'mediterran', 'asiatisch', 'indisch'], tastes: ['smoky'], diet: 'meat', allergens: [],
    nutrition: n(180, 34, 0, 4, 0), costPerPortion: 1.9, ingredients: [i('Hähnchenbrust', 150, 'g', 'Kühlregal')],
    fridgeTags: ['hähnchen', 'huhn', 'hähnchenbrust'],
  }),
]

const VEGETABLES: BuildingBlock[] = [
  def({
    id: 'v-gurke', slot: 'veg', name: 'Smashed Gurke', tagline: 'Roh, frisch, knackig', color: '#7FB77E',
    portion: { amount: 120, unit: 'g' }, method: 'raw', prepMinutes: 3, cookMinutes: 0,
    recipeId: BR.gurke,
    prepText: 'Gurke anklopfen, in Stücke brechen, salzen, mit Reisessig beträufeln.',
    cuisines: ['asiatisch', 'mediterran', 'orientalisch'], tastes: ['fresh', 'crunchy', 'acidic'], diet: 'vegan', allergens: [],
    nutrition: n(18, 1, 3, 0, 1), costPerPortion: 0.35, ingredients: [i('Salatgurke', 0.4, 'Stk', 'Gemüse')], fridgeTags: ['gurke'],
  }),
  def({
    id: 'v-paprika', slot: 'veg', name: 'Röst-Paprika', tagline: 'Süß und rauchig', color: '#D9553A',
    portion: { amount: 150, unit: 'g' }, method: 'pan', prepMinutes: 3, cookMinutes: 8,
    prepText: 'Paprika in Streifen schneiden.', cookText: 'Bei hoher Hitze mit Röstspuren braten.', whileText: 'die Paprika brät',
    cuisines: ['mexikanisch', 'mediterran', 'orientalisch'], tastes: ['sweet', 'smoky'], diet: 'vegan', allergens: [],
    nutrition: n(50, 1.5, 9, 1, 3), costPerPortion: 0.6, ingredients: [i('Paprika', 1, 'Stk', 'Gemüse')], fridgeTags: ['paprika'],
  }),
  def({
    id: 'v-spinat', slot: 'veg', name: 'Knoblauch-Spinat', tagline: 'In 3 Minuten zusammengefallen', color: '#3F7A3A',
    portion: { amount: 100, unit: 'g' }, method: 'pan', prepMinutes: 1, cookMinutes: 3,
    prepText: 'Knoblauch in Scheiben schneiden.', cookText: 'Spinat mit Knoblauch in der Pfanne zusammenfallen lassen.', whileText: 'der Spinat zusammenfällt',
    cuisines: ['indisch', 'mediterran', 'heimisch'], tastes: [], diet: 'vegan', allergens: [],
    nutrition: n(30, 3, 1, 1, 2.5), costPerPortion: 0.5, ingredients: [i('Blattspinat', 100, 'g', 'Gemüse')], fridgeTags: ['spinat'],
  }),
  def({
    id: 'v-brokkoli', slot: 'veg', name: 'Ofen-Brokkoli', tagline: 'Röstaromen an den Spitzen', color: '#4E8B47',
    portion: { amount: 150, unit: 'g' }, method: 'oven', prepMinutes: 3, cookMinutes: 18,
    prepText: 'Brokkoli in Röschen teilen, mit Öl und Salz mischen.', cookText: 'Bei 220 °C rösten, bis die Spitzen dunkel werden.', whileText: 'der Brokkoli röstet',
    cuisines: ['asiatisch', 'mediterran', 'heimisch'], tastes: ['crunchy'], diet: 'vegan', allergens: [],
    nutrition: n(55, 4, 6, 1, 4), costPerPortion: 0.55, ingredients: [i('Brokkoli', 150, 'g', 'Gemüse')], fridgeTags: ['brokkoli'],
  }),
  def({
    id: 'v-blumenkohl', slot: 'veg', name: 'Curry-Blumenkohl', tagline: 'Kurkuma, Kreuzkümmel, Ofen', color: '#E7C35A',
    portion: { amount: 150, unit: 'g' }, method: 'oven', prepMinutes: 3, cookMinutes: 25,
    recipeId: BR.blumenkohl,
    prepText: 'Blumenkohl in Röschen teilen, mit Öl und Currypulver mischen.', cookText: 'Bei 220 °C goldbraun rösten.', whileText: 'der Blumenkohl röstet',
    cuisines: ['indisch', 'orientalisch'], tastes: ['smoky'], diet: 'vegan', allergens: [],
    nutrition: n(45, 3, 6, 1, 3), costPerPortion: 0.45, ingredients: [i('Blumenkohl', 150, 'g', 'Gemüse')], fridgeTags: ['blumenkohl'],
  }),
  def({
    id: 'v-zucchini', slot: 'veg', name: 'Ofen-Zucchini', tagline: 'Weich mit Zitrone', color: '#8DB35E',
    portion: { amount: 150, unit: 'g' }, method: 'oven', prepMinutes: 2, cookMinutes: 18,
    prepText: 'Zucchini in Halbmonde schneiden, ölen und salzen.', cookText: 'Bei 220 °C rösten.', whileText: 'die Zucchini röstet',
    cuisines: ['mediterran'], tastes: [], diet: 'vegan', allergens: [],
    nutrition: n(30, 2, 4, 1, 1.5), costPerPortion: 0.4, ingredients: [i('Zucchini', 150, 'g', 'Gemüse')], fridgeTags: ['zucchini'],
  }),
  def({
    id: 'v-mais', slot: 'veg', name: 'Röst-Mais', tagline: 'Leicht geschwärzt', color: '#F4CB3F',
    portion: { amount: 80, unit: 'g' }, method: 'pan', prepMinutes: 1, cookMinutes: 5,
    prepText: 'Mais abtropfen lassen.', cookText: 'In trockener Pfanne rösten, bis er Farbe nimmt.', whileText: 'der Mais röstet',
    cuisines: ['mexikanisch'], tastes: ['sweet', 'smoky'], diet: 'vegan', allergens: [],
    nutrition: n(75, 2.5, 13, 1, 2), costPerPortion: 0.3, ingredients: [i('Mais (Dose, abgetropft)', 80, 'g', 'Trockenvorrat')], fridgeTags: ['mais'],
  }),
  def({
    id: 'v-edamame', slot: 'veg', name: 'Edamame', tagline: 'Grün und eiweißreich', color: '#6FA552',
    portion: { amount: 70, unit: 'g' }, method: 'boil', prepMinutes: 0, cookMinutes: 4,
    prepText: 'Wasser aufsetzen.', cookText: 'Edamame 4 Min. kochen, abgießen, salzen.', whileText: 'die Edamame kochen',
    cuisines: ['asiatisch'], tastes: [], diet: 'vegan', allergens: ['soy'],
    nutrition: n(85, 8, 6, 3.5, 3.5), costPerPortion: 0.6, ingredients: [i('Edamame (TK, geschält)', 70, 'g', 'Sonstiges')], fridgeTags: ['edamame'],
  }),
  def({
    id: 'v-tomaten', slot: 'veg', name: 'Kirschtomaten', tagline: 'Roh, mit Salz und Öl', color: '#E2483A',
    portion: { amount: 100, unit: 'g' }, method: 'raw', prepMinutes: 2, cookMinutes: 0,
    prepText: 'Tomaten halbieren, salzen.',
    cuisines: ['mediterran', 'mexikanisch'], tastes: ['fresh', 'acidic'], diet: 'vegan', allergens: [],
    nutrition: n(18, 1, 3, 0, 1.2), costPerPortion: 0.5, ingredients: [i('Kirschtomaten', 100, 'g', 'Gemüse')], fridgeTags: ['tomaten', 'tomate'],
  }),
  def({
    id: 'v-rotkohl', slot: 'veg', name: 'Rotkohl-Slaw', tagline: 'Roh, mit Limette', color: '#8B3F78',
    portion: { amount: 80, unit: 'g' }, method: 'raw', prepMinutes: 4, cookMinutes: 0,
    recipeId: BR.rotkohl,
    prepText: 'Rotkohl fein hobeln, mit Salz und Limettensaft kneten.',
    cuisines: ['heimisch', 'mexikanisch', 'asiatisch'], tastes: ['fresh', 'crunchy', 'acidic'], diet: 'vegan', allergens: [],
    nutrition: n(25, 1, 5, 0, 2), costPerPortion: 0.25, ingredients: [i('Rotkohl', 80, 'g', 'Gemüse'), i('Limette', 0.25, 'Stk', 'Gemüse')], fridgeTags: ['rotkohl', 'kohl'],
  }),
  def({
    id: 'v-moehren', slot: 'veg', name: 'Pickle-Möhren', tagline: 'Süß-sauer eingelegt', color: '#EE8A3A',
    portion: { amount: 60, unit: 'g' }, method: 'raw', prepMinutes: 4, cookMinutes: 0,
    recipeId: BR.moehren,
    prepText: 'Möhren in Stifte schneiden, 10 Min. in Reisessig, Zucker und Salz ziehen lassen.',
    cuisines: ['asiatisch', 'mexikanisch'], tastes: ['acidic', 'crunchy', 'sweet'], diet: 'vegan', allergens: [],
    nutrition: n(25, 0.5, 5, 0, 1.5), costPerPortion: 0.2, ingredients: [i('Möhren', 60, 'g', 'Gemüse'), i('Reisessig', 1, 'EL', 'Trockenvorrat')],
    fridgeTags: ['möhren', 'karotten', 'möhre'], prepItemId: BAUKASTEN_PREP_IDS.pickles,
  }),
  def({
    id: 'v-granatapfel', slot: 'veg', name: 'Granatapfel', tagline: 'Saftige Kerne als Topping', color: '#B8243A',
    portion: { amount: 50, unit: 'g' }, method: 'raw', prepMinutes: 3, cookMinutes: 0,
    prepText: 'Granatapfel halbieren, Kerne mit einem Löffel herausklopfen.',
    cuisines: ['orientalisch', 'mediterran'], tastes: ['fresh', 'sweet', 'acidic'], diet: 'vegan', allergens: [],
    nutrition: n(40, 1, 9, 0.5, 2), costPerPortion: 0.6, ingredients: [i('Granatapfel', 0.25, 'Stk', 'Gemüse')], fridgeTags: ['granatapfel'],
  }),
  def({
    id: 'v-kimchi', slot: 'veg', name: 'Kimchi', tagline: 'Fermentiert, scharf, sauer', color: '#C8432F',
    portion: { amount: 80, unit: 'g' }, method: 'raw', prepMinutes: 1, cookMinutes: 0,
    prepText: 'Kimchi grob schneiden, Saft auffangen.',
    cuisines: ['asiatisch'], tastes: ['fermented', 'spicy', 'acidic'], diet: 'vegan', allergens: [],
    nutrition: n(20, 1.5, 3, 0.5, 2), costPerPortion: 0.7, ingredients: [i('Kimchi', 80, 'g', 'Kühlregal')], fridgeTags: ['kimchi'],
  }),
  def({
    id: 'v-avocado', slot: 'veg', name: 'Avocado', tagline: 'Cremig, mit Limette', color: '#A7C46B',
    portion: { amount: 70, unit: 'g' }, method: 'raw', prepMinutes: 2, cookMinutes: 0,
    prepText: 'Avocado in Spalten schneiden, mit Limette und Salz würzen.',
    cuisines: ['mexikanisch'], tastes: ['creamy'], diet: 'vegan', allergens: [],
    nutrition: n(115, 1.5, 6, 11, 5), costPerPortion: 0.8, ingredients: [i('Avocado', 0.5, 'Stk', 'Gemüse')], fridgeTags: ['avocado'],
  }),
]

const SAUCES: BuildingBlock[] = [
  def({
    id: 's-tahini', slot: 'sauce', name: 'Tahini-Limette', tagline: 'Nussig und spritzig', color: '#D8C3A0',
    portion: { amount: 30, unit: 'g' }, method: 'raw', prepMinutes: 3, cookMinutes: 0,
    recipeId: BR.tahini,
    prepText: 'Tahini mit Limettensaft, Salz und Eiswasser glatt rühren.',
    cuisines: ['orientalisch', 'mediterran'], tastes: ['nutty', 'acidic', 'creamy'], diet: 'vegan', allergens: ['sesame'],
    nutrition: n(120, 3.5, 3, 11, 1.5), costPerPortion: 0.4, ingredients: [i('Tahini', 20, 'g', 'Trockenvorrat'), i('Limette', 0.25, 'Stk', 'Gemüse')], fridgeTags: ['tahini'],
  }),
  def({
    id: 's-erdnuss', slot: 'sauce', name: 'Erdnuss-Sauce', tagline: 'Cremig mit Ingwer', color: '#B9804A',
    portion: { amount: 35, unit: 'g' }, method: 'raw', prepMinutes: 3, cookMinutes: 0,
    recipeId: BR.erdnuss,
    prepText: 'Erdnussmus, Sojasauce, Limette, Ingwer und heißes Wasser verrühren.',
    cuisines: ['asiatisch'], tastes: ['nutty', 'sweet', 'creamy', 'umami'], diet: 'vegan', allergens: ['peanut', 'soy'],
    nutrition: n(140, 5, 6, 11, 1.5), costPerPortion: 0.35, ingredients: [i('Erdnussmus', 20, 'g', 'Trockenvorrat'), i('Sojasauce', 1, 'EL', 'Trockenvorrat')], fridgeTags: ['erdnussmus', 'erdnussbutter'],
  }),
  def({
    id: 's-joghurt', slot: 'sauce', name: 'Joghurt-Kräuter', tagline: 'Kühl, frisch, mild', color: '#EEF0E2',
    portion: { amount: 60, unit: 'g' }, method: 'raw', prepMinutes: 3, cookMinutes: 0,
    recipeId: BR.joghurt,
    prepText: 'Joghurt mit gehackten Kräutern, Zitrone, Salz und Knoblauch verrühren.',
    cuisines: ['mediterran', 'orientalisch', 'indisch'], tastes: ['creamy', 'fresh', 'acidic', 'dairy'], diet: 'vegetarian', allergens: ['lactose'],
    nutrition: n(55, 3, 4, 2.5, 0.3), costPerPortion: 0.3, ingredients: [i('Joghurt', 60, 'g', 'Kühlregal'), i('Kräuter (Petersilie/Minze)', 0.25, 'Bund', 'Gemüse')], fridgeTags: ['joghurt'],
  }),
  def({
    id: 's-kokoscurry', slot: 'sauce', name: 'Kokos-Curry', tagline: 'Cremig, mild-würzig, vegan', color: '#E9C46A',
    portion: { amount: 80, unit: 'ml' }, method: 'pan', prepMinutes: 2, cookMinutes: 6,
    recipeId: BR.kokoscurry,
    prepText: 'Currypaste bereitstellen, Kokosmilch aufschütteln.', cookText: 'Currypaste anrösten, mit Kokosmilch ablöschen, sämig köcheln.', whileText: 'das Curry köchelt',
    cuisines: ['indisch', 'asiatisch'], tastes: ['creamy', 'spicy'], diet: 'vegan', allergens: [],
    nutrition: n(150, 1.5, 4, 14, 0.5), costPerPortion: 0.5, ingredients: [i('Kokosmilch', 80, 'ml', 'Trockenvorrat'), i('Currypaste', 1, 'TL', 'Gewürze')], fridgeTags: ['kokosmilch'],
  }),
  def({
    id: 's-sahne', slot: 'sauce', name: 'Kräuter-Sahne', tagline: 'Klassisch cremig', color: '#F5EFDF',
    portion: { amount: 60, unit: 'ml' }, method: 'pan', prepMinutes: 1, cookMinutes: 4,
    recipeId: BR.sahne,
    prepText: 'Kräuter hacken.', cookText: 'Sahne mit Kräutern, Salz und Pfeffer kurz einkochen.', whileText: 'die Sahne einkocht',
    cuisines: ['heimisch', 'mediterran'], tastes: ['creamy', 'dairy'], diet: 'vegetarian', allergens: ['lactose'],
    nutrition: n(180, 1.5, 2, 18, 0), costPerPortion: 0.35, ingredients: [i('Sahne', 60, 'ml', 'Kühlregal')], fridgeTags: ['sahne'],
  }),
  def({
    id: 's-pesto', slot: 'sauce', name: 'Basilikum-Pesto', tagline: 'Kräftig, ölig, grün', color: '#5E8C3A',
    portion: { amount: 25, unit: 'g' }, method: 'raw', prepMinutes: 4, cookMinutes: 0,
    recipeId: BR.pesto,
    prepText: 'Basilikum, Pinienkerne, Parmesan, Knoblauch und Öl mixen.',
    cuisines: ['mediterran'], tastes: ['umami', 'fresh'], diet: 'vegetarian', allergens: ['nuts', 'lactose'],
    nutrition: n(130, 2, 1, 13, 0.5), costPerPortion: 0.6, ingredients: [i('Basilikum', 0.5, 'Bund', 'Gemüse'), i('Pinienkerne', 5, 'g', 'Trockenvorrat'), i('Parmesan', 8, 'g', 'Kühlregal')], fridgeTags: ['pesto', 'basilikum'],
  }),
  def({
    id: 's-teriyaki', slot: 'sauce', name: 'Teriyaki', tagline: 'Süß-salzig glasiert', color: '#6B3A22',
    portion: { amount: 30, unit: 'ml' }, method: 'pan', prepMinutes: 2, cookMinutes: 5,
    recipeId: BR.teriyaki,
    prepText: 'Sojasauce, Mirin, Zucker und Ingwer verrühren.', cookText: 'Sirupartig einkochen.', whileText: 'die Teriyaki einkocht',
    cuisines: ['asiatisch'], tastes: ['sweet', 'umami'], diet: 'vegan', allergens: ['soy', 'gluten'],
    nutrition: n(45, 1.5, 9, 0, 0), costPerPortion: 0.25, ingredients: [i('Sojasauce', 1.5, 'EL', 'Trockenvorrat'), i('Mirin', 1, 'EL', 'Trockenvorrat')],
    fridgeTags: ['teriyaki'], prepItemId: BAUKASTEN_PREP_IDS.teriyaki,
  }),
  def({
    id: 's-gochujang', slot: 'sauce', name: 'Gochujang-Glasur', tagline: 'Scharf, fermentiert, tief', color: '#A8321F',
    portion: { amount: 25, unit: 'g' }, method: 'raw', prepMinutes: 2, cookMinutes: 0,
    recipeId: BR.gochujang,
    prepText: 'Gochujang mit Sojasauce, Reisessig und etwas Honig glatt rühren.',
    cuisines: ['asiatisch'], tastes: ['spicy', 'umami', 'fermented', 'sweet'], diet: 'vegan', allergens: ['soy', 'gluten'],
    nutrition: n(50, 1.5, 10, 0.5, 0.5), costPerPortion: 0.3, ingredients: [i('Gochujang', 15, 'g', 'Trockenvorrat')],
    fridgeTags: ['gochujang'], prepItemId: BAUKASTEN_PREP_IDS.gochujang,
  }),
  def({
    id: 's-chimichurri', slot: 'sauce', name: 'Chimichurri', tagline: 'Kräuter, Essig, Knoblauch', color: '#4F7A35',
    portion: { amount: 25, unit: 'g' }, method: 'raw', prepMinutes: 4, cookMinutes: 0,
    recipeId: BR.chimichurri,
    prepText: 'Petersilie, Oregano und Knoblauch fein hacken, mit Rotweinessig, Öl und Chili mischen.',
    cuisines: ['mexikanisch', 'mediterran'], tastes: ['fresh', 'acidic'], diet: 'vegan', allergens: [],
    nutrition: n(110, 0.3, 1, 12, 0.3), costPerPortion: 0.35, ingredients: [i('Petersilie', 0.5, 'Bund', 'Gemüse'), i('Rotweinessig', 1, 'EL', 'Trockenvorrat')], fridgeTags: ['petersilie'],
  }),
  def({
    id: 's-pico', slot: 'sauce', name: 'Pico de Gallo', tagline: 'Frische Tomaten-Salsa', color: '#D4503C',
    portion: { amount: 60, unit: 'g' }, method: 'raw', prepMinutes: 5, cookMinutes: 0,
    recipeId: BR.pico,
    prepText: 'Tomate, Zwiebel und Jalapeño fein würfeln, mit Koriander, Limette und Salz mischen.',
    cuisines: ['mexikanisch'], tastes: ['fresh', 'acidic', 'spicy'], diet: 'vegan', allergens: [],
    nutrition: n(20, 0.7, 4, 0, 1), costPerPortion: 0.4, ingredients: [i('Roma-Tomaten', 1, 'Stk', 'Gemüse'), i('Limette', 0.25, 'Stk', 'Gemüse')],
    fridgeTags: ['salsa', 'pico'], prepItemId: BAUKASTEN_PREP_IDS.pico,
  }),
]

const FINISHES: BuildingBlock[] = [
  def({
    id: 'f-sesam', slot: 'finish', name: 'Sesam', tagline: 'Geröstet, nussig', color: '#E8D7AE',
    portion: { amount: 5, unit: 'g' }, method: 'raw', prepMinutes: 1, cookMinutes: 0, prepText: 'Sesam in trockener Pfanne kurz anrösten.',
    cuisines: ['asiatisch', 'orientalisch'], tastes: ['nutty', 'crunchy'], diet: 'vegan', allergens: ['sesame'],
    nutrition: n(30, 1, 0.5, 2.5, 0.6), costPerPortion: 0.05, ingredients: [i('Sesam', 5, 'g', 'Trockenvorrat')],
  }),
  def({
    id: 'f-walnuss', slot: 'finish', name: 'Walnüsse', tagline: 'Grob gehackt, geröstet', color: '#8A6440',
    portion: { amount: 15, unit: 'g' }, method: 'raw', prepMinutes: 1, cookMinutes: 0, prepText: 'Walnüsse grob hacken.',
    cuisines: ['mediterran', 'heimisch', 'orientalisch'], tastes: ['nutty', 'crunchy'], diet: 'vegan', allergens: ['nuts'],
    nutrition: n(100, 2.3, 1, 10, 1), costPerPortion: 0.25, ingredients: [i('Walnusskerne', 15, 'g', 'Trockenvorrat')], fridgeTags: ['walnüsse', 'nüsse'],
  }),
  def({
    id: 'f-kuerbiskerne', slot: 'finish', name: 'Kürbiskerne', tagline: 'Knackig, mit Salz', color: '#4F6B3A',
    portion: { amount: 15, unit: 'g' }, method: 'raw', prepMinutes: 1, cookMinutes: 0, prepText: 'Kürbiskerne ohne Fett anrösten, salzen.',
    cuisines: ['heimisch', 'mexikanisch', 'mediterran'], tastes: ['nutty', 'crunchy'], diet: 'vegan', allergens: [],
    nutrition: n(85, 4.5, 1.5, 7, 1), costPerPortion: 0.2, ingredients: [i('Kürbiskerne', 15, 'g', 'Trockenvorrat')],
  }),
  def({
    id: 'f-koriander', slot: 'finish', name: 'Koriander', tagline: 'Frisch gezupft', color: '#5FA04E',
    portion: { amount: 1, unit: 'Handvoll' }, method: 'raw', prepMinutes: 1, cookMinutes: 0, prepText: 'Koriander grob zupfen.',
    cuisines: ['asiatisch', 'mexikanisch', 'indisch', 'orientalisch'], tastes: ['fresh'], diet: 'vegan', allergens: [],
    nutrition: n(2, 0.2, 0.3, 0, 0.3), costPerPortion: 0.25, ingredients: [i('Koriander', 0.25, 'Bund', 'Gemüse')],
  }),
  def({
    id: 'f-chilioel', slot: 'finish', name: 'Chili-Öl', tagline: 'Knusprig und scharf', color: '#B8321E',
    portion: { amount: 5, unit: 'g' }, method: 'raw', prepMinutes: 0, cookMinutes: 0, recipeId: BR.chilioel,
    prepText: 'Chili-Öl bereitstellen.',
    cuisines: ['asiatisch'], tastes: ['spicy', 'crunchy', 'umami'], diet: 'vegan', allergens: [],
    nutrition: n(45, 0, 0, 5, 0), costPerPortion: 0.15, ingredients: [i('Chili-Öl (Crispy Chili)', 1, 'TL', 'Gewürze')],
  }),
  def({
    id: 'f-roestzwiebeln', slot: 'finish', name: 'Röstzwiebeln', tagline: 'Für Crunch und Süße', color: '#B07A3A',
    portion: { amount: 10, unit: 'g' }, method: 'raw', prepMinutes: 0, cookMinutes: 0, prepText: 'Röstzwiebeln bereitstellen.',
    cuisines: ['heimisch', 'orientalisch', 'asiatisch'], tastes: ['crunchy', 'sweet'], diet: 'vegan', allergens: ['gluten'],
    nutrition: n(60, 1, 4.5, 4, 0.5), costPerPortion: 0.1, ingredients: [i('Röstzwiebeln', 10, 'g', 'Trockenvorrat')],
  }),
  def({
    id: 'f-zaatar', slot: 'finish', name: 'Za’atar & Zitrone', tagline: 'Thymian, Sumach, Sesam', color: '#7D8A4A',
    portion: { amount: 3, unit: 'g' }, method: 'raw', prepMinutes: 1, cookMinutes: 0, recipeId: BR.zaatar,
    prepText: 'Za’atar mit etwas Zitronenabrieb mischen.',
    cuisines: ['orientalisch', 'mediterran'], tastes: ['acidic', 'fresh'], diet: 'vegan', allergens: ['sesame'],
    nutrition: n(10, 0.3, 1, 0.5, 0.5), costPerPortion: 0.15, ingredients: [i('Za’atar', 3, 'g', 'Gewürze')], fridgeTags: ['za’atar'],
  }),
  def({
    id: 'f-limette', slot: 'finish', name: 'Limettenspalte', tagline: 'Säure zum Schluss', color: '#B5CF4A',
    portion: { amount: 0.25, unit: 'Stk' }, method: 'raw', prepMinutes: 0, cookMinutes: 0, prepText: 'Limette in Spalten schneiden.',
    cuisines: ['asiatisch', 'mexikanisch', 'indisch'], tastes: ['acidic', 'fresh'], diet: 'vegan', allergens: [],
    nutrition: n(5, 0, 1.5, 0, 0.3), costPerPortion: 0.1, ingredients: [i('Limette', 0.25, 'Stk', 'Gemüse')], fridgeTags: ['limette', 'limetten'],
  }),
]

export const BUILDING_BLOCKS: readonly BuildingBlock[] = [...BASES, ...PROTEINS, ...VEGETABLES, ...SAUCES, ...FINISHES]

/** Startkombination beim ersten Öffnen. */
export const DEFAULT_PICKS = {
  base: 'b-quinoa',
  protein: 'p-kichererbsen',
  veg: 'v-gurke',
  sauce: 's-tahini',
  finish: 'f-zaatar',
} as const

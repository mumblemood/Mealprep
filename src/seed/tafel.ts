import type { Recipe } from '../types'
import { ing, step } from './builders'

/**
 * Beispiel-Tafel: Raclette-Abend aus zwei Bausteinen (Pellkartoffeln,
 * Kräuterquark) und einzelnen Zutaten pro Person. Fleisch als optionales Add-on.
 *
 * IDs sind stabil (Sync & Tests verweisen darauf) – nicht umbenennen.
 */
export const TAFEL_RECIPE_IDS = {
  pellkartoffeln: 'recipe-bs-pellkartoffeln',
  kraeuterquark: 'recipe-bs-kraeuterquark',
  raclette: 'recipe-tafel-raclette',
} as const

export function createTafelRecipes(today: Date = new Date()): Recipe[] {
  const now = today.toISOString()
  const R = TAFEL_RECIPE_IDS
  return [
    {
      id: R.pellkartoffeln,
      name: 'Pellkartoffeln',
      description: 'Kleine festkochende Kartoffeln in der Schale gegart – Beilage für Raclette, Kräuterquark oder Bratkartoffeln am nächsten Tag.',
      baseDiet: 'vegan',
      kind: 'component',
      servings: 4,
      tags: ['Deutsch', 'Beilage', 'Grundrezept', 'Meal-Prep'],
      ingredients: [
        ing('pk-kartoffeln', 'Kleine festkochende Kartoffeln', 1000, 'g', 'Gemüse'),
        ing('pk-kuemmel', 'Kümmel', 1, 'TL', 'Gewürze'),
        ing('pk-salz', 'Salz', 1, 'EL', 'Gewürze'),
      ],
      optionalAddons: [],
      usablePrepBases: [],
      steps: [
        step('pk-1', 'prep', 0, 5, 'Kartoffeln waschen', 'Gründlich abbürsten, Schale bleibt dran.'),
        step('pk-2', 'stove', 5, 25, 'Kartoffeln kochen', 'Mit Salz und Kümmel in kaltem Wasser aufsetzen, 20–25 Min. garen, bis ein Messer leicht hineingleitet.', ['pk-1']),
        step('pk-3', 'finish', 30, 3, 'Abgießen & ausdampfen', 'Abgießen, kurz ausdampfen lassen und warm halten (z. B. im Tuch oder Brotkorb).', ['pk-2']),
      ],
      updatedAt: now,
    },
    {
      id: R.kraeuterquark,
      name: 'Kräuterquark',
      description: 'Quark mit Schnittlauch, Petersilie und etwas Zitrone – zu Pellkartoffeln, Raclette und Ofengemüse.',
      baseDiet: 'vegetarian',
      kind: 'component',
      servings: 4,
      tags: ['Deutsch', 'Dip', 'Schnell'],
      ingredients: [
        ing('kq-quark', 'Speisequark (20 %)', 500, 'g', 'Kühlregal'),
        ing('kq-milch', 'Milch', 50, 'ml', 'Kühlregal'),
        ing('kq-schnittlauch', 'Schnittlauch', 1, 'Bund', 'Gemüse'),
        ing('kq-petersilie', 'Petersilie', 0.5, 'Bund', 'Gemüse'),
        ing('kq-zitrone', 'Zitrone', 0.5, 'Stk', 'Gemüse'),
        ing('kq-salz', 'Salz & Pfeffer', 1, 'Prise', 'Gewürze'),
      ],
      optionalAddons: [],
      usablePrepBases: [],
      steps: [
        step('kq-1', 'prep', 0, 5, 'Kräuter hacken', 'Schnittlauch in Röllchen schneiden, Petersilie fein hacken.'),
        step('kq-2', 'prep', 5, 3, 'Anrühren', 'Quark mit Milch glatt rühren, Kräuter, Zitronensaft, Salz und Pfeffer unterrühren.', ['kq-1']),
      ],
      updatedAt: now,
    },
    {
      id: R.raclette,
      name: 'Raclette-Abend',
      description: 'Gemütlich am Tisch: Alle schmelzen ihren Käse im Pfännchen über Kartoffeln und Gemüse. Mengen pro Person – einfach die Personenzahl einplanen.',
      baseDiet: 'vegetarian',
      kind: 'platter',
      servings: 1,
      tags: ['Europäisch', 'Festlich', 'Comfort Food'],
      components: [
        { recipeId: R.pellkartoffeln, portionsPerServing: 1 },
        { recipeId: R.kraeuterquark, portionsPerServing: 0.5 },
      ],
      ingredients: [
        ing('rc-kaese', 'Raclettekäse in Scheiben', 200, 'g', 'Kühlregal'),
        ing('rc-champignons', 'Champignons', 80, 'g', 'Gemüse'),
        ing('rc-paprika', 'Paprika', 0.5, 'Stk', 'Gemüse'),
        ing('rc-zucchini', 'Zucchini', 0.25, 'Stk', 'Gemüse'),
        ing('rc-zwiebel', 'Rote Zwiebel', 0.5, 'Stk', 'Gemüse'),
        ing('rc-cornichons', 'Cornichons', 40, 'g', 'Trockenvorrat'),
        ing('rc-silberzwiebeln', 'Silberzwiebeln', 30, 'g', 'Trockenvorrat'),
        ing('rc-mais', 'Mais (Dose)', 50, 'g', 'Trockenvorrat'),
        ing('rc-baguette', 'Baguette', 0.25, 'Stk', 'Sonstiges'),
        ing('rc-paprikapulver', 'Paprikapulver & Pfeffer', 1, 'Prise', 'Gewürze'),
      ],
      optionalAddons: [
        { id: 'rc-addon-schinken', name: 'Schinken & Salami', ingredients: [ing('rc-addon-schinken-i', 'Schinken / Salami', 60, 'g', 'Kühlregal')] },
      ],
      usablePrepBases: [],
      steps: [
        step('rc-1', 'prep', 0, 15, 'Gemüse schneiden', 'Champignons in Scheiben, Paprika und Zucchini in Streifen, Zwiebel in Ringe schneiden. Alles in Schälchen auf den Tisch.'),
        step('rc-2', 'prep', 15, 5, 'Tisch decken', 'Raclettegerät vorheizen, Käse, Pickles, Mais und Baguette bereitstellen.', ['rc-1']),
      ],
      updatedAt: now,
    },
  ]
}

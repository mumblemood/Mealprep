import type {
  Ingredient,
  Lane,
  PrepItem,
  Recipe,
  RecipeStep,
  ShoppingCategory,
} from '../types'
import { addDays, toISODate } from '../lib/dates'

/** Stabile IDs, damit Rezepte & Tests auf die Seed-Basen verweisen können. */
export const SEED_PREP_IDS = {
  curry: 'prep-curry-wuerfel',
  pilz: 'prep-pilz-matsch',
  kuerbis: 'prep-kuerbiscreme',
} as const

export const SEED_RECIPE_IDS = {
  spaetzle: 'recipe-spaetzle-kuerbis',
  curry: 'recipe-kokos-curry',
  soja: 'recipe-soja-pilzrahm',
  falafel: 'recipe-airfryer-falafel',
} as const

function ing(
  id: string,
  name: string,
  amount: number,
  unit: string,
  category: ShoppingCategory,
  coveredByPrepBaseId?: string,
): Ingredient {
  return coveredByPrepBaseId
    ? { id, name, amount, unit, category, coveredByPrepBaseId }
    : { id, name, amount, unit, category }
}

function step(
  id: string,
  lane: Lane,
  startMinute: number,
  durationMinutes: number,
  title: string,
  description: string,
  dependsOn: string[] = [],
  extra: Pick<RecipeStep, 'skippableWithPrepBaseId' | 'isAddonStep' | 'addonId'> = {},
): RecipeStep {
  return { id, lane, startMinute, durationMinutes, title, description, dependsOn, ...extra }
}

/** Pre-Prep-Basen. Datumswerte relativ zu `today`, damit die Ampel sinnvoll aussieht. */
export function createInitialPrepItems(today: Date = new Date()): PrepItem[] {
  const now = today.toISOString()
  const daysAgo = (n: number) => toISODate(addDays(today, -n))
  return [
    {
      id: SEED_PREP_IDS.curry,
      name: 'Curry-Würfel',
      portionsAvailable: 4,
      unit: 'Portionen',
      frozenDate: daysAgo(20),
      shelfLifeDays: 90,
      category: 'Saucen & Basen',
      kind: 'prep',
      notes: 'Zwiebel, Knoblauch, Ingwer & rote Currypaste angeschwitzt, im Eiswürfelbehälter eingefroren.',
      updatedAt: now,
    },
    {
      id: SEED_PREP_IDS.pilz,
      name: 'Pilz-Matsch',
      portionsAvailable: 3,
      unit: 'Portionen',
      frozenDate: daysAgo(75),
      shelfLifeDays: 90,
      category: 'Saucen & Basen',
      kind: 'prep',
      notes: 'Champignons mit Zwiebeln & Knoblauch scharf angebraten und grob gehackt.',
      updatedAt: now,
    },
    {
      id: SEED_PREP_IDS.kuerbis,
      name: 'Kürbiscreme',
      portionsAvailable: 2,
      unit: 'Portionen',
      frozenDate: daysAgo(10),
      shelfLifeDays: 180,
      category: 'Saucen & Basen',
      kind: 'prep',
      notes: 'Muskatkürbis mit Zwiebel in Brühe weich gekocht und püriert.',
      updatedAt: now,
    },
  ]
}

export function createInitialRecipes(today: Date = new Date()): Recipe[] {
  const now = today.toISOString()
  const K = SEED_PREP_IDS
  return [
    {
      id: SEED_RECIPE_IDS.spaetzle,
      name: 'Spätzle mit Muskatkürbis & Hirtenkäse',
      description: 'Cremige Kürbissauce mit Muskat zu gebratenen Spätzle, getoppt mit Hirtenkäse.',
      baseDiet: 'vegetarian',
      servings: 2,
      tags: ['Herbst', 'Comfort Food'],
      usablePrepBases: [{ prepItemId: K.kuerbis, unitsPerServing: 1 }],
      ingredients: [
        ing('sp-spaetzle', 'Frische Spätzle', 400, 'g', 'Kühlregal'),
        ing('sp-kuerbis', 'Muskatkürbis', 600, 'g', 'Gemüse', K.kuerbis),
        ing('sp-zwiebel', 'Zwiebel', 1, 'Stk', 'Gemüse', K.kuerbis),
        ing('sp-bruehe', 'Gemüsebrühe', 200, 'ml', 'Trockenvorrat', K.kuerbis),
        ing('sp-sahne', 'Sahne', 100, 'ml', 'Kühlregal'),
        ing('sp-hirtenkaese', 'Hirtenkäse', 150, 'g', 'Kühlregal'),
        ing('sp-butter', 'Butter', 20, 'g', 'Kühlregal'),
        ing('sp-petersilie', 'Petersilie', 0.5, 'Bund', 'Gemüse'),
        ing('sp-muskat', 'Muskatnuss', 1, 'Prise', 'Gewürze'),
      ],
      optionalAddons: [
        {
          id: 'sp-addon-speck',
          name: 'Speckwürfel',
          ingredients: [ing('sp-addon-speck-i', 'Speckwürfel', 50, 'g', 'Kühlregal')],
        },
      ],
      steps: [
        step('sp-1', 'prep', 0, 10, 'Kürbis schälen & würfeln', 'Muskatkürbis schälen, entkernen und in 2 cm Würfel schneiden.', [], { skippableWithPrepBaseId: K.kuerbis }),
        step('sp-2', 'prep', 10, 3, 'Zwiebel würfeln', 'Zwiebel fein würfeln.', [], { skippableWithPrepBaseId: K.kuerbis }),
        step('sp-3', 'stove', 13, 20, 'Kürbis weich köcheln', 'Zwiebel und Kürbis andünsten, mit Brühe ablöschen und zugedeckt ca. 20 Min. weich köcheln, dann pürieren.', ['sp-1', 'sp-2'], { skippableWithPrepBaseId: K.kuerbis }),
        step('sp-4', 'prep', 13, 4, 'Käse & Kräuter vorbereiten', 'Hirtenkäse zerbröseln, Petersilie fein hacken.'),
        step('sp-a1', 'stove', 22, 6, 'Speckwürfel auslassen', 'Speck ohne Fett in einer kleinen Pfanne knusprig auslassen.', [], { isAddonStep: true, addonId: 'sp-addon-speck' }),
        step('sp-5', 'stove', 30, 8, 'Spätzle anbraten', 'Butter erhitzen und die Spätzle darin goldbraun braten.'),
        step('sp-6', 'stove', 33, 5, 'Kürbissauce abschmecken', 'Kürbiscreme mit Sahne erwärmen, mit Muskat, Salz und Pfeffer abschmecken.', ['sp-3']),
        step('sp-7', 'finish', 38, 3, 'Anrichten', 'Spätzle mit der Sauce vermengen, Hirtenkäse und Petersilie darüber geben (optional Speck).', ['sp-4', 'sp-5', 'sp-6']),
      ],
      updatedAt: now,
    },
    {
      id: SEED_RECIPE_IDS.curry,
      name: 'Cremiges Kokos-Gemüse-Curry mit Reis',
      description: 'Rotes Kokos-Curry mit knackigem Gemüse, Limette und Koriander auf Basmatireis.',
      baseDiet: 'vegan',
      servings: 2,
      tags: ['Asiatisch', 'Schnell'],
      usablePrepBases: [{ prepItemId: K.curry, unitsPerServing: 1 }],
      ingredients: [
        ing('cu-reis', 'Basmatireis', 150, 'g', 'Trockenvorrat'),
        ing('cu-kokos', 'Kokosmilch', 400, 'ml', 'Trockenvorrat'),
        ing('cu-zwiebel', 'Zwiebel', 1, 'Stk', 'Gemüse', K.curry),
        ing('cu-knoblauch', 'Knoblauch', 2, 'Zehen', 'Gemüse', K.curry),
        ing('cu-ingwer', 'Ingwer', 20, 'g', 'Gemüse', K.curry),
        ing('cu-paste', 'Rote Currypaste', 2, 'EL', 'Gewürze', K.curry),
        ing('cu-paprika', 'Paprika rot', 1, 'Stk', 'Gemüse'),
        ing('cu-brokkoli', 'Brokkoli', 300, 'g', 'Gemüse'),
        ing('cu-zuckerschoten', 'Zuckerschoten', 100, 'g', 'Gemüse'),
        ing('cu-limette', 'Limette', 1, 'Stk', 'Gemüse'),
        ing('cu-koriander', 'Koriander', 0.5, 'Bund', 'Gemüse'),
      ],
      optionalAddons: [
        {
          id: 'cu-addon-haehnchen',
          name: 'Gebratenes Hähnchen',
          ingredients: [ing('cu-addon-haehnchen-i', 'Hähnchenbrust', 125, 'g', 'Kühlregal')],
        },
      ],
      steps: [
        step('cu-1', 'stove', 0, 18, 'Reis garen', 'Reis waschen, mit doppelter Menge Wasser und Salz aufkochen und bei kleiner Hitze 15–18 Min. quellen lassen.'),
        step('cu-2', 'prep', 0, 6, 'Aromaten hacken', 'Zwiebel, Knoblauch und Ingwer fein hacken.', [], { skippableWithPrepBaseId: K.curry }),
        step('cu-3', 'stove', 6, 5, 'Currybasis anschwitzen', 'Aromaten in Öl glasig dünsten, Currypaste 1 Min. mitrösten.', ['cu-2'], { skippableWithPrepBaseId: K.curry }),
        step('cu-4', 'prep', 6, 8, 'Gemüse schneiden', 'Paprika in Streifen, Brokkoli in Röschen schneiden, Zuckerschoten halbieren.'),
        step('cu-a1', 'prep', 14, 4, 'Hähnchen schneiden', 'Hähnchenbrust in Streifen schneiden, salzen und mit etwas Currypulver würzen.', [], { isAddonStep: true, addonId: 'cu-addon-haehnchen' }),
        step('cu-5', 'stove', 14, 10, 'Curry köcheln', 'Kokosmilch zur Currybasis (bzw. zu den aufgetauten Curry-Würfeln) geben, Gemüse zugeben und 8–10 Min. köcheln.', ['cu-3', 'cu-4']),
        step('cu-a2', 'stove', 18, 7, 'Hähnchen anbraten', 'Hähnchenstreifen in einer separaten Pfanne scharf anbraten.', ['cu-a1'], { isAddonStep: true, addonId: 'cu-addon-haehnchen' }),
        step('cu-6', 'finish', 24, 3, 'Abschmecken & anrichten', 'Mit Limettensaft und Salz abschmecken, mit Reis und Koriander servieren.', ['cu-1', 'cu-5']),
      ],
      updatedAt: now,
    },
    {
      id: SEED_RECIPE_IDS.soja,
      name: 'Soja-Chunks in würziger Pilzrahm-Sauce',
      description: 'Herzhafte Soja-Chunks in rauchiger Pilz-Rahmsauce mit Bandnudeln – komplett vegan.',
      baseDiet: 'vegan',
      servings: 2,
      tags: ['Proteinreich', 'Herzhaft'],
      usablePrepBases: [{ prepItemId: K.pilz, unitsPerServing: 1 }],
      ingredients: [
        ing('so-chunks', 'Soja-Chunks', 100, 'g', 'Trockenvorrat'),
        ing('so-bruehe', 'Gemüsebrühe', 500, 'ml', 'Trockenvorrat'),
        ing('so-champignons', 'Champignons', 400, 'g', 'Gemüse', K.pilz),
        ing('so-zwiebel', 'Zwiebel', 1, 'Stk', 'Gemüse', K.pilz),
        ing('so-knoblauch', 'Knoblauch', 2, 'Zehen', 'Gemüse', K.pilz),
        ing('so-hafersahne', 'Hafersahne', 200, 'ml', 'Kühlregal'),
        ing('so-sojasauce', 'Sojasauce', 2, 'EL', 'Trockenvorrat'),
        ing('so-senf', 'Senf', 1, 'TL', 'Sonstiges'),
        ing('so-paprika', 'Paprikapulver geräuchert', 1, 'TL', 'Gewürze'),
        ing('so-nudeln', 'Bandnudeln (eifrei)', 250, 'g', 'Trockenvorrat'),
        ing('so-petersilie', 'Petersilie', 0.5, 'Bund', 'Gemüse'),
      ],
      optionalAddons: [],
      steps: [
        step('so-1', 'stove', 0, 10, 'Soja-Chunks einweichen', 'Chunks in kochender Brühe 10 Min. ziehen lassen.'),
        step('so-2', 'prep', 0, 8, 'Pilze schneiden', 'Champignons putzen und in Scheiben schneiden.', [], { skippableWithPrepBaseId: K.pilz }),
        step('so-3', 'prep', 8, 4, 'Zwiebel & Knoblauch hacken', 'Zwiebel und Knoblauch fein hacken.', [], { skippableWithPrepBaseId: K.pilz }),
        step('so-4', 'stove', 8, 10, 'Nudeln kochen', 'Bandnudeln in reichlich Salzwasser al dente kochen.'),
        step('so-5', 'stove', 10, 6, 'Chunks anbraten', 'Chunks gut ausdrücken und in Öl rundum kräftig anbraten.', ['so-1']),
        step('so-6', 'stove', 12, 10, 'Pilze anbraten', 'Pilze mit Zwiebel und Knoblauch scharf anbraten, bis die Flüssigkeit verdampft ist.', ['so-2', 'so-3'], { skippableWithPrepBaseId: K.pilz }),
        step('so-7', 'prep', 12, 2, 'Petersilie hacken', 'Petersilie fein hacken.'),
        step('so-8', 'stove', 22, 5, 'Rahmsauce einkochen', 'Pilze (bzw. aufgetauten Pilz-Matsch) mit Chunks vereinen, mit Hafersahne ablöschen, mit Sojasauce, Senf und Paprika würzen und 5 Min. einkochen.', ['so-5', 'so-6']),
      ],
      updatedAt: now,
    },
    {
      id: SEED_RECIPE_IDS.falafel,
      name: 'Knusprige Airfryer-Falafel-Bowls',
      description: 'Selbstgemachte Falafel aus dem Airfryer mit Bulgur, buntem Gemüse und Tahin-Joghurt-Dip.',
      baseDiet: 'vegan',
      servings: 2,
      tags: ['Bowl', 'Airfryer'],
      usablePrepBases: [],
      ingredients: [
        ing('fa-kichererbsen', 'Kichererbsen (Dose)', 2, 'Dosen', 'Trockenvorrat'),
        ing('fa-zwiebel', 'Zwiebel', 1, 'Stk', 'Gemüse'),
        ing('fa-knoblauch', 'Knoblauch', 2, 'Zehen', 'Gemüse'),
        ing('fa-petersilie', 'Petersilie', 1, 'Bund', 'Gemüse'),
        ing('fa-kreuzkuemmel', 'Kreuzkümmel', 1, 'TL', 'Gewürze'),
        ing('fa-koriander', 'Koriander gemahlen', 1, 'TL', 'Gewürze'),
        ing('fa-mehl', 'Kichererbsenmehl', 2, 'EL', 'Trockenvorrat'),
        ing('fa-bulgur', 'Bulgur', 150, 'g', 'Trockenvorrat'),
        ing('fa-gurke', 'Gurke', 1, 'Stk', 'Gemüse'),
        ing('fa-tomaten', 'Cherrytomaten', 250, 'g', 'Gemüse'),
        ing('fa-rotkohl', 'Rotkohl', 150, 'g', 'Gemüse'),
        ing('fa-joghurt', 'Sojajoghurt natur', 200, 'g', 'Kühlregal'),
        ing('fa-tahin', 'Tahin', 2, 'EL', 'Trockenvorrat'),
        ing('fa-zitrone', 'Zitrone', 1, 'Stk', 'Gemüse'),
      ],
      optionalAddons: [
        {
          id: 'fa-addon-feta',
          name: 'Feta',
          ingredients: [ing('fa-addon-feta-i', 'Feta', 50, 'g', 'Kühlregal')],
        },
      ],
      steps: [
        step('fa-1', 'finish', 0, 15, 'Bulgur quellen lassen', 'Bulgur mit der doppelten Menge kochendem Salzwasser übergießen und abgedeckt quellen lassen.'),
        step('fa-2', 'prep', 0, 10, 'Falafelmasse mixen', 'Kichererbsen abtropfen, mit Zwiebel, Knoblauch, Petersilie, Gewürzen und Mehl grob pürieren.'),
        step('fa-3', 'prep', 10, 6, 'Falafel formen', 'Mit feuchten Händen 12–14 Bällchen formen, leicht flach drücken und mit Öl besprühen.', ['fa-2']),
        step('fa-4', 'oven', 12, 3, 'Airfryer vorheizen', 'Airfryer auf 190 °C vorheizen.'),
        step('fa-5', 'oven', 16, 12, 'Falafel airfryen', 'Falafel 12 Min. bei 190 °C garen, nach der Hälfte wenden.', ['fa-3', 'fa-4']),
        step('fa-6', 'prep', 16, 8, 'Gemüse schneiden', 'Gurke würfeln, Tomaten halbieren, Rotkohl fein hobeln.'),
        step('fa-7', 'prep', 24, 4, 'Tahin-Dip anrühren', 'Sojajoghurt mit Tahin, Zitronensaft, Salz und etwas Wasser glatt rühren.'),
        step('fa-a1', 'prep', 28, 2, 'Feta würfeln', 'Feta grob zerbröseln.', [], { isAddonStep: true, addonId: 'fa-addon-feta' }),
        step('fa-8', 'finish', 28, 4, 'Bowls anrichten', 'Bulgur, Gemüse und Falafel in Schalen anrichten, mit Dip beträufeln.', ['fa-1', 'fa-5', 'fa-6', 'fa-7']),
      ],
      updatedAt: now,
    },
  ]
}

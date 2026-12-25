import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db } from '../../db'
import { addShoppingPhoto } from '../../db/shoppingExtras'
import { setPantry } from '../../db/pantry'
import { MealShoppingSection } from '../planner/MealShoppingSection'
import { ShoppingList } from './ShoppingList'
import { createInitialRecipes, SEED_RECIPE_IDS } from '../../seed/initialData'
import { toISODate } from '../../lib/dates'

beforeEach(async () => {
  await db.delete()
  await db.open()
})
afterEach(cleanup)

describe('Einkaufsliste – eigene Artikel', () => {
  it('fügt eigene Artikel hinzu, hakt sie ab und entfernt Erledigte', async () => {
    render(<ShoppingList params={[]} />)
    const input = await screen.findByRole('textbox', { name: 'Eigenen Artikel hinzufügen' })
    fireEvent.change(input, { target: { value: 'Spülmittel' } })
    fireEvent.click(screen.getByRole('button', { name: 'Artikel hinzufügen' }))
    const box = await screen.findByRole('checkbox', { name: 'Spülmittel' })
    fireEvent.click(box)
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Spülmittel' }).getAttribute('aria-checked')).toBe('true'))
    fireEvent.click(screen.getByRole('button', { name: /Erledigte entfernen/ }))
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Spülmittel' })).toBeNull())
    const stored = await db.shoppingExtras.toArray()
    expect(stored).toHaveLength(1)
    expect(stored[0]!.deletedAt).toBeTruthy()
  })

  it('zeigt das Foto eines Einkaufszettels und vergrößert es', async () => {
    await addShoppingPhoto('data:image/jpeg;base64,AAAA')
    render(<ShoppingList params={[]} />)
    fireEvent.click(await screen.findByText('Einkaufszettel (Foto)'))
    expect(screen.getByRole('dialog', { name: 'Einkaufszettel' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Foto des Einkaufszettels' })).toBeTruthy()
  })

  it('bietet Kamera und Bibliothek als Quelle für Zettel-Fotos an', async () => {
    render(<ShoppingList params={[]} />)
    const camera = (await screen.findByLabelText('Einkaufszettel mit der Kamera aufnehmen')) as HTMLInputElement
    const library = screen.getByLabelText('Einkaufszettel aus der Bibliothek wählen') as HTMLInputElement
    expect(camera.getAttribute('capture')).toBe('environment')
    expect(library.hasAttribute('capture')).toBe(false)
  })
})

describe('Einkaufsliste – Mengen und Bearbeiten', () => {
  it('legt eigene Artikel mit Menge an und bearbeitet sie', async () => {
    render(<ShoppingList params={[]} />)
    fireEvent.change(await screen.findByRole('textbox', { name: 'Eigenen Artikel hinzufügen' }), { target: { value: 'Hackfleisch' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Menge' }), { target: { value: '500' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Einheit' }), { target: { value: 'g' } })
    fireEvent.click(screen.getByRole('button', { name: 'Artikel hinzufügen' }))
    expect(await screen.findByText('500 g')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Hackfleisch bearbeiten' }))
    const form = screen.getByRole('form', { name: 'Hackfleisch bearbeiten' })
    fireEvent.change(within(form).getByLabelText('Menge'), { target: { value: '1,5' } })
    fireEvent.change(within(form).getByLabelText('Einheit'), { target: { value: 'kg' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText('1,5 kg')).toBeTruthy()
    const [stored] = await db.shoppingExtras.toArray()
    expect(stored).toMatchObject({ text: 'Hackfleisch', amount: 1.5, unit: 'kg' })
  })

  it('bearbeitet und entfernt automatisch übernommene Einträge', async () => {
    const recipe = createInitialRecipes().find((r) => r.id === SEED_RECIPE_IDS.curry)!
    await db.recipes.put(recipe)
    const date = toISODate(new Date())
    await db.plannedMeals.put({ id: 'm1', date, slot: 'dinner', recipeId: recipe.id, servings: recipe.servings, addonSelections: [], usePrepBase: false, onShoppingList: true, updatedAt: '' })
    const ing = recipe.ingredients[0]!
    render(<ShoppingList params={[date, date]} />)

    fireEvent.click(await screen.findByRole('button', { name: `${ing.name} bearbeiten` }))
    let form = screen.getByRole('form', { name: `${ing.name} bearbeiten` })
    fireEvent.change(within(form).getByLabelText('Artikel'), { target: { value: 'Extra-Zutat' } })
    fireEvent.change(within(form).getByLabelText('Menge'), { target: { value: '7' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Speichern' }))
    const row = await screen.findByRole('checkbox', { name: 'Extra-Zutat' })
    expect(row.textContent).toContain('angepasst')
    expect(row.textContent).toContain('7')

    fireEvent.click(screen.getByRole('button', { name: 'Extra-Zutat bearbeiten' }))
    form = screen.getByRole('form', { name: 'Extra-Zutat bearbeiten' })
    fireEvent.click(within(form).getByRole('button', { name: /Von der Liste nehmen/ }))
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Extra-Zutat' })).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: /Zurückholen/ }))
    expect(await screen.findByRole('checkbox', { name: 'Extra-Zutat' })).toBeTruthy()
  })
})

describe('Einkaufsliste – Häkchen zurücksetzen', () => {
  it('fragt nach und lässt sich rückgängig machen', async () => {
    const recipe = createInitialRecipes().find((r) => r.id === SEED_RECIPE_IDS.curry)!
    await db.recipes.put(recipe)
    const date = toISODate(new Date())
    await db.plannedMeals.put({ id: 'm1', date, slot: 'dinner', recipeId: recipe.id, servings: recipe.servings, addonSelections: [], usePrepBase: false, onShoppingList: true, updatedAt: '' })
    const ing = recipe.ingredients[0]!
    render(<ShoppingList params={[date, date]} />)
    fireEvent.click(await screen.findByRole('checkbox', { name: ing.name }))
    const isChecked = () => screen.getByRole('checkbox', { name: ing.name }).getAttribute('aria-checked')
    await waitFor(() => expect(isChecked()).toBe('true'))

    // Erster Tipp setzt noch nichts zurück
    fireEvent.click(await screen.findByRole('button', { name: /Häkchen zurücksetzen/ }))
    const dialog = screen.getByRole('alertdialog', { name: 'Häkchen zurücksetzen?' })
    expect(isChecked()).toBe('true')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(isChecked()).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: /Häkchen zurücksetzen/ }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /Ja, zurücksetzen/ }))
    await waitFor(() => expect(isChecked()).toBe('false'))
    fireEvent.click(await screen.findByRole('button', { name: /Rückgängig/ }))
    await waitFor(() => expect(isChecked()).toBe('true'))
  })
})

describe('Einkaufsliste – Sprung in den Plan', () => {
  it('öffnet die Mahlzeit direkt oder fragt bei mehreren nach', async () => {
    const date = toISODate(new Date())
    const ing = (name: string) => ({ id: name, name, amount: 100, unit: 'g', category: 'Gemüse' as const })
    const base = { date, slot: 'dinner' as const, recipeId: '', servings: 2, addonSelections: [], usePrepBase: false, onShoppingList: true, updatedAt: '' }
    await db.plannedMeals.bulkPut([
      { ...base, id: 'b', custom: { name: 'Pfanne', ingredients: [ing('Lauch')] } },
      { ...base, id: 'c', custom: { name: 'Suppe', ingredients: [ing('Lauch'), ing('Rettich')] } },
    ])
    render(<ShoppingList params={[date, date]} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Rettich im Plan zeigen' }))
    expect(window.location.hash).toBe(`#/planner/${date}/meal/c`)

    fireEvent.click(screen.getByRole('button', { name: 'Lauch im Plan zeigen' }))
    const choices = screen.getByRole('list', { name: 'Gerichte mit Lauch' })
    fireEvent.click(within(choices).getByRole('button', { name: /Pfanne/ }))
    expect(window.location.hash).toBe(`#/planner/${date}/meal/b`)
  })
})

describe('Einkaufsliste – Schon da?', () => {
  const date = toISODate(new Date())
  const ing = (name: string) => ({ id: name, name, amount: 100, unit: 'g', category: 'Gemüse' as const })
  const plan = (names: string[]) =>
    db.plannedMeals.put({ id: 'm', date, slot: 'dinner', recipeId: '', servings: 2, addonSelections: [], usePrepBase: false, onShoppingList: true, updatedAt: '', custom: { name: 'Pfanne', ingredients: names.map(ing) } })

  it('legt Vorhandenes in einen eigenen Abschnitt und holt es mit „Doch kaufen“ zurück', async () => {
    await plan(['Lauch', 'Tomate'])
    await setPantry(['Tomaten'], true)
    render(<ShoppingList params={[date, date]} />)
    const section = await screen.findByRole('region', { name: /Schon da\?/ })
    expect(section.textContent).toContain('Tomate')
    expect(section.textContent).toContain('Im Vorrat: Tomaten')
    expect(section.textContent).toContain('100 g')
    expect(screen.getByRole('checkbox', { name: 'Lauch' })).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: 'Tomate' })).toBeNull()

    fireEvent.click(within(section).getByRole('button', { name: 'Tomate doch kaufen' }))
    expect(await screen.findByRole('checkbox', { name: 'Tomate' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: /Schon da\?/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Tomate bearbeiten' }))
    fireEvent.click(screen.getByRole('button', { name: /Ist schon da/ }))
    expect(await screen.findByRole('region', { name: /Schon da\?/ })).toBeTruthy()
  })

  it('sagt es, wenn alles schon da ist', async () => {
    await plan(['Tomate'])
    await setPantry(['Tomaten'], true)
    render(<ShoppingList params={[date, date]} />)
    expect(await screen.findByText(/Alles schon da/)).toBeTruthy()
    expect(screen.queryByRole('progressbar')).toBeNull()
  })

  it('beachtet Produkte mit Bestand, aber nichts Aufgebrauchtes und keine vorgekochten Basen', async () => {
    await plan(['Lauch', 'Spinat', 'Kohl'])
    const prep = { category: 'Sonstiges' as const, portionsTotal: 1, portionsAvailable: 1, frozenDate: date, shelfLifeDays: 90, unit: 'Stück', updatedAt: '' }
    await db.prepItems.bulkPut([
      { ...prep, id: 'p1', name: 'Lauch', kind: 'product' },
      { ...prep, id: 'p2', name: 'Spinat', kind: 'prep' },
      { ...prep, id: 'p3', name: 'Kohl', kind: 'product', portionsAvailable: 0 },
    ] as never[])
    render(<ShoppingList params={[date, date]} />)
    const section = await screen.findByRole('region', { name: /Schon da\?/ })
    expect(within(section).getAllByRole('listitem')).toHaveLength(1)
    expect(section.textContent).toContain('Lauch')
  })

  it('weist auch in der Detailansicht des Gerichts darauf hin', async () => {
    await plan(['Lauch', 'Tomate'])
    await setPantry(['Tomaten'], true)
    render(<MealShoppingSection meal={(await db.plannedMeals.get('m'))!} isNew={false} onToggle={() => {}} />)
    expect((await screen.findByRole('checkbox', { name: 'Tomate' })).textContent).toContain('Schon da? Im Vorrat: Tomaten')
    expect(screen.getByRole('checkbox', { name: 'Lauch' }).textContent).not.toContain('Schon da?')
  })
})

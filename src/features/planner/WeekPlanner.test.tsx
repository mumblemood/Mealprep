import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db, seedIfNeeded } from '../../db'
import { SEED_RECIPE_IDS } from '../../seed/initialData'
import { WeekPlanner } from './WeekPlanner'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await seedIfNeeded(db)
})
afterEach(cleanup)

describe('WeekPlanner', () => {
  it('zeigt nur die eingeschalteten Mahlzeiten', async () => {
    const { setMealSlot } = await import('../../db/preferences')
    render(<WeekPlanner params={['2026-12-14']} />)
    expect(await screen.findAllByRole('button', { name: 'Mittag' })).toHaveLength(7)
    expect(screen.queryAllByRole('button', { name: 'Frühstück' })).toHaveLength(0)
    await setMealSlot('breakfast', true)
    expect(await screen.findAllByRole('button', { name: 'Frühstück' })).toHaveLength(7)
    expect(screen.queryAllByRole('button', { name: 'Snack' })).toHaveLength(0)
    await setMealSlot('lunch', false)
    await waitFor(() => expect(screen.queryAllByRole('button', { name: 'Mittag' })).toHaveLength(0))
    expect(screen.getAllByRole('button', { name: 'Abend' })).toHaveLength(7)
  })

  it('plant eine Mahlzeit mit Baukasten-Basis und Add-on ein', async () => {
    render(<WeekPlanner params={['2026-12-14']} />)
    expect(await screen.findByText('KW 51')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: 'Abend' })[0]!)

    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Rezept suchen' }), { target: { value: 'kokos' } })
    const results = within(dialog).getByRole('list', { name: 'Suchergebnisse' })
    expect(within(results).getAllByRole('button')).toHaveLength(1)
    fireEvent.click(within(results).getByRole('button', { name: /Kokos-Gemüse-Curry/ }))
    const toggle = within(dialog).getByRole('switch', { name: /Vorhandene Baukasten-Basis verwenden \(spart 6 Min\.\)/ })
    fireEvent.click(toggle)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Gebratenes Hähnchen erhöhen' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Einplanen' }))

    await waitFor(async () => {
      const meals = await db.plannedMeals.toArray()
      expect(meals).toHaveLength(1)
      expect(meals[0]).toMatchObject({ date: '2026-12-14', slot: 'dinner', recipeId: SEED_RECIPE_IDS.curry, usePrepBase: true, addonSelections: [{ addonId: 'cu-addon-haehnchen', servings: 1 }] })
    })
    expect(await screen.findByText(/Basis · spart 6 Min\./)).toBeTruthy()
  })

  it('legt im Planer ein neues Rezept an und plant es direkt ein', async () => {
    render(<WeekPlanner params={['2026-12-14']} />)
    fireEvent.click((await screen.findAllByRole('button', { name: 'Mittag' }))[1]!)

    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Rezept suchen' }), { target: { value: 'Linsen-Dal' } })
    expect(within(dialog).getByText('Kein Rezept gefunden.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Neues Rezept „Linsen-Dal“ anlegen' }))

    const form = within(dialog).getByRole('form', { name: 'Neues Rezept anlegen' })
    expect((within(form).getByPlaceholderText('z. B. Linsen-Dal') as HTMLInputElement).value).toBe('Linsen-Dal')
    fireEvent.change(within(form).getByRole('combobox', { name: 'Basis' }), { target: { value: 'vegan' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Zutat' }))
    fireEvent.change(within(form).getByRole('textbox', { name: 'Zutat' }), { target: { value: 'Rote Linsen' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Zutat' }))
    fireEvent.click(within(form).getByRole('button', { name: 'Anlegen & auswählen' }))

    fireEvent.click(await within(dialog).findByRole('button', { name: 'Einplanen' }))
    await waitFor(async () => {
      const recipe = (await db.recipes.toArray()).find((r) => r.name === 'Linsen-Dal')
      expect(recipe).toMatchObject({ baseDiet: 'vegan', ingredients: [{ name: 'Rote Linsen' }] })
      const meals = await db.plannedMeals.toArray()
      expect(meals).toEqual([expect.objectContaining({ date: '2026-12-15', slot: 'lunch', recipeId: recipe!.id, servings: 2 })])
    })
    expect(await screen.findByText('Linsen-Dal')).toBeTruthy()
  })

  it('plant ein weiteres Gericht in denselben Slot', async () => {
    const base = { date: '2026-12-15', slot: 'dinner' as const, servings: 2, addonSelections: [], usePrepBase: false }
    await db.plannedMeals.put({ ...base, id: 'erstes', recipeId: SEED_RECIPE_IDS.curry, updatedAt: '2026-12-14T10:00:00.000Z' })
    render(<WeekPlanner params={['2026-12-14']} />)
    fireEvent.click(await screen.findByRole('button', { name: /Weiteres Gericht zu Abend/ }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Rezept suchen' }), { target: { value: 'falafel' } })
    fireEvent.click(within(within(dialog).getByRole('list', { name: 'Suchergebnisse' })).getAllByRole('button')[0]!)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Einplanen' }))
    await waitFor(async () => {
      const meals = (await db.plannedMeals.toArray()).filter((m) => m.date === '2026-12-15' && m.slot === 'dinner')
      expect(meals).toHaveLength(2)
    })
  })

  it('übernimmt die Woche erst auf Knopfdruck in die Einkaufsliste', async () => {
    const base = { date: '2026-12-15', slot: 'dinner' as const, servings: 2, addonSelections: [], usePrepBase: false }
    await db.plannedMeals.bulkPut([
      { ...base, id: 'a', recipeId: SEED_RECIPE_IDS.curry, updatedAt: '2026-12-14T10:00:00.000Z' },
      { ...base, id: 'b', slot: 'lunch', recipeId: SEED_RECIPE_IDS.falafel, updatedAt: '2026-12-14T10:00:00.000Z' },
    ])
    render(<WeekPlanner params={['2026-12-14']} />)
    // In der Übersicht nur ein Info-Symbol, geschaltet wird in der Detailansicht
    fireEvent.click(await screen.findByText(/Kokos-Gemüse-Curry/))
    expect(screen.queryByRole('img', { name: 'Auf der Einkaufsliste' })).toBeNull()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('switch', { name: 'Zutaten auf die Einkaufsliste' }))
    await waitFor(async () => expect((await db.plannedMeals.toArray()).filter((m) => m.onShoppingList).map((m) => m.id)).toEqual(['a']))
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(await screen.findByRole('img', { name: 'Auf der Einkaufsliste' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Von der Einkaufsliste nehmen/ })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Woche auf die Einkaufsliste (1)' }))
    await waitFor(async () => expect((await db.plannedMeals.toArray()).every((m) => m.onShoppingList)).toBe(true))
  })

  it('trägt ein Gericht ohne Rezept mit Zutaten ein und bearbeitet es', async () => {
    render(<WeekPlanner params={['2026-12-14']} />)
    fireEvent.click((await screen.findAllByRole('button', { name: 'Abend' }))[2]!)
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Rezept suchen' }), { target: { value: 'Reste-Pfanne' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /„Reste-Pfanne“ nur eintragen/ }))
    const form = within(dialog).getByRole('form', { name: 'Gericht ohne Rezept' })
    fireEvent.click(within(form).getByRole('button', { name: 'Zutat' }))
    fireEvent.change(within(form).getByRole('textbox', { name: 'Zutat' }), { target: { value: 'Eier' } })
    fireEvent.change(within(form).getByRole('spinbutton', { name: 'Menge' }), { target: { value: '4' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Einplanen' }))
    await waitFor(async () => {
      const meals = await db.plannedMeals.toArray()
      expect(meals).toEqual([expect.objectContaining({ date: '2026-12-16', slot: 'dinner', recipeId: '', custom: expect.objectContaining({ name: 'Reste-Pfanne' }) })])
      expect(meals[0]!.custom!.ingredients).toEqual([expect.objectContaining({ name: 'Eier', amount: 4 })])
    })
    expect(await db.recipes.filter((r) => r.name === 'Reste-Pfanne').count()).toBe(0)

    fireEvent.click(await screen.findByText('Reste-Pfanne'))
    const editDialog = await screen.findByRole('dialog')
    const edit = within(editDialog).getByRole('form', { name: 'Gericht ohne Rezept' })
    fireEvent.change(within(edit).getByRole('textbox', { name: 'Gericht' }), { target: { value: 'Reste-Pfanne mit Ei' } })
    fireEvent.click(within(editDialog).getByRole('switch', { name: 'Zutaten auf die Einkaufsliste' }))
    fireEvent.click(within(editDialog).getByRole('button', { name: 'Speichern' }))
    await waitFor(async () => expect((await db.plannedMeals.toArray())[0]).toMatchObject({ custom: { name: 'Reste-Pfanne mit Ei' }, onShoppingList: true }))
  })

  it('öffnet eine verlinkte Mahlzeit mit ihren Einkaufseinträgen und führt zum Rezept', async () => {
    const base = { date: '2026-12-15', slot: 'dinner' as const, servings: 2, addonSelections: [], usePrepBase: false, recipeId: '', onShoppingList: true, updatedAt: '' }
    const ing = (name: string, amount: number) => ({ id: name, name, amount, unit: 'g', category: 'Gemüse' as const })
    await db.plannedMeals.bulkPut([
      { ...base, id: 'a', recipeId: SEED_RECIPE_IDS.curry },
      { ...base, id: 'b', custom: { name: 'Pfanne', ingredients: [ing('Lauch', 100)] } },
      { ...base, id: 'c', slot: 'lunch', custom: { name: 'Suppe', ingredients: [ing('Lauch', 200), ing('Rettich', 50)] } },
    ])
    const view = render(<WeekPlanner params={['2026-12-15', 'meal', 'b']} />)
    const dialog = await screen.findByRole('dialog', { name: 'Mahlzeit bearbeiten' })
    const row = await within(dialog).findByRole('checkbox', { name: 'Lauch' })
    expect(row.textContent).toContain('300 g')
    expect(row.textContent).toContain('Menge auch für Suppe')
    expect(within(dialog).queryByRole('checkbox', { name: 'Rettich' })).toBeNull()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Lauch bearbeiten' }))
    const form = within(dialog).getByRole('form', { name: 'Lauch bearbeiten' })
    fireEvent.change(within(form).getByLabelText('Menge'), { target: { value: '400' } })
    fireEvent.click(within(form).getByRole('button', { name: 'Speichern' }))
    await waitFor(async () => expect(await db.shoppingChecks.toArray()).toEqual([expect.objectContaining({ id: 'lauch|g', amount: 400 })]))
    // Der Eintrag wird bearbeitet, die Mahlzeit bleibt offen
    fireEvent.click(within(dialog).getByRole('button', { name: 'Schließen' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    view.unmount()

    render(<WeekPlanner params={['2026-12-15', 'meal', 'a']} />)
    const curry = await screen.findByRole('dialog', { name: 'Mahlzeit bearbeiten' })
    fireEvent.click(within(curry).getByRole('button', { name: 'Portionen erhöhen' }))
    fireEvent.click(within(curry).getByRole('button', { name: 'Speichern & Rezept öffnen' }))
    await waitFor(() => expect(window.location.hash).toBe(`#/recipes/${SEED_RECIPE_IDS.curry}/meal/a`))
    expect((await db.plannedMeals.get('a'))?.servings).toBe(3)
  })

  it('zeigt mehrere Mahlzeiten im selben Slot (gleichzeitig im Haushalt geplant)', async () => {
    const base = { date: '2026-12-15', slot: 'dinner' as const, servings: 2, addonSelections: [], usePrepBase: false }
    await db.plannedMeals.bulkPut([
      { ...base, id: 'von-a', recipeId: SEED_RECIPE_IDS.curry, updatedAt: '2026-12-14T10:00:00.000Z' },
      { ...base, id: 'von-b', recipeId: SEED_RECIPE_IDS.falafel, updatedAt: '2026-12-14T10:00:01.000Z' },
    ])
    render(<WeekPlanner params={['2026-12-14']} />)
    expect(await screen.findByText(/Kokos-Gemüse-Curry/)).toBeTruthy()
    expect(screen.getByText(/Falafel/)).toBeTruthy()
  })

  it('zeigt bei Vor- und Hauptspeise die angepasste Menge', async () => {
    const base = { date: '2026-12-14', slot: 'dinner' as const, servings: 2, addonSelections: [], usePrepBase: false, updatedAt: '' }
    await db.plannedMeals.bulkPut([
      { ...base, id: 'a', recipeId: SEED_RECIPE_IDS.curry },
      { ...base, id: 'b', recipeId: SEED_RECIPE_IDS.soja, starterForMealId: 'a' },
    ])
    render(<WeekPlanner params={['2026-12-14']} />)
    expect(await screen.findByText(/Abend · 2 Port\. · 75 % Menge/)).toBeTruthy()
    expect(screen.getByText(/Vorspeise · 2 Port\. · 25 % Menge/)).toBeTruthy()
  })

  it('wechselt die Woche per Wischgeste und ignoriert vertikales Scrollen', async () => {
    window.location.hash = '#/planner/2026-12-14'
    render(<WeekPlanner params={['2026-12-14']} />)
    const days = await screen.findByTestId('week-days')
    const swipe = (from: [number, number], to: [number, number]) => {
      fireEvent.touchStart(days, { touches: [{ clientX: from[0], clientY: from[1] }] })
      fireEvent.touchMove(days, { touches: [{ clientX: to[0], clientY: to[1] }] })
      fireEvent.touchEnd(days, { changedTouches: [{ clientX: to[0], clientY: to[1] }] })
    }

    swipe([300, 200], [100, 210]) // nach links → nächste Woche
    expect(window.location.hash).toBe('#/planner/2026-12-21')

    swipe([100, 200], [300, 190]) // nach rechts → vorherige Woche
    expect(window.location.hash).toBe('#/planner/2026-12-07')

    swipe([200, 100], [150, 400]) // vertikal scrollen → nichts
    expect(window.location.hash).toBe('#/planner/2026-12-07')
  })

  it('verschiebt ein geplantes Gericht samt Vorspeise auf einen anderen Tag', async () => {
    const base = { date: '2026-12-15', slot: 'dinner' as const, servings: 2, addonSelections: [], usePrepBase: false, updatedAt: '' }
    await db.plannedMeals.bulkPut([
      { ...base, id: 'haupt', recipeId: SEED_RECIPE_IDS.curry },
      { ...base, id: 'vor', recipeId: '', custom: { name: 'Salat', ingredients: [] }, starterForMealId: 'haupt' },
    ])
    render(<WeekPlanner params={['2026-12-14']} />)
    fireEvent.click(await screen.findByText(/Kokos-Gemüse-Curry/))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByLabelText('Anderer Tag')).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Verschieben' }))
    expect(within(dialog).getByText('Die Vorspeise wandert mit.')).toBeTruthy()
    fireEvent.change(within(dialog).getByLabelText('Anderer Tag'), { target: { value: '2026-12-18' } })
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Mittag' }))
    expect(within(dialog).getByText('Freitag, 18. Dezember · Mittag')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    await waitFor(async () => {
      for (const m of await db.plannedMeals.toArray()) expect(m).toMatchObject({ date: '2026-12-18', slot: 'lunch' })
    })
    await waitFor(() => expect(document.querySelector('#day-2026-12-18 #meal-haupt')).toBeTruthy())
  })

  it('verschiebt auch Gerichte ohne Rezept und Baukasten-Teller', async () => {
    const base = { date: '2026-12-15', slot: 'dinner' as const, servings: 2, addonSelections: [], usePrepBase: false, recipeId: '', updatedAt: '' }
    await db.plannedMeals.bulkPut([
      { ...base, id: 'frei', custom: { name: 'Reste-Pfanne', ingredients: [] } },
      { ...base, id: 'teller', combo: { name: 'Bunter Teller', picks: {}, spice: 0, focus: 'balanced' } },
    ])
    render(<WeekPlanner params={['2026-12-14']} />)
    for (const [name, id] of [['Reste-Pfanne', 'frei'], ['Bunter Teller', 'teller']] as const) {
      fireEvent.click(await screen.findByText(name))
      const dialog = screen.getByRole('dialog')
      fireEvent.click(within(dialog).getByRole('button', { name: 'Verschieben' }))
      fireEvent.change(within(dialog).getByLabelText('Anderer Tag'), { target: { value: '2026-12-17' } })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }))
      await waitFor(async () => expect(await db.plannedMeals.get(id)).toMatchObject({ date: '2026-12-17', slot: 'dinner' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    }
  })
})

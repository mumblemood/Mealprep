import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db, seedBlockRecipesIfNeeded, seedIfNeeded } from '../../db'
import { BLOCK_RECIPE_IDS } from '../../seed/blockRecipes'
import { SEED_PREP_IDS } from '../../seed/initialData'
import { PrepVault } from './PrepVault'

beforeEach(async () => {
  await db.delete()
  await db.open()
  await seedIfNeeded(db)
})
afterEach(cleanup)

const card = (name: string) => screen.getByRole('heading', { name }).closest('article')!

describe('PrepVault', () => {
  it('zeigt die Seed-Basen mit Einlagerungen und entnimmt eine Portion', async () => {
    render(<PrepVault />)
    expect(await screen.findByRole('heading', { name: 'Kürbiscreme' })).toBeTruthy()
    // Pilz-Matsch läuft bald ab → steht unter „Zuerst verbrauchen“
    const urgent = screen.getByRole('region', { name: 'Zuerst verbrauchen' })
    expect(within(urgent).getByText('Pilz-Matsch')).toBeTruthy()

    fireEvent.click(within(card('Kürbiscreme')).getByLabelText('Eine Portion entnehmen'))
    await waitFor(async () => expect((await db.prepItems.get(SEED_PREP_IDS.kuerbis))!.portionsAvailable).toBe(1))
  })

  it('lagert eine weitere Charge in ein Fach ein', async () => {
    render(<PrepVault />)
    await screen.findByRole('heading', { name: 'Kürbiscreme' })
    fireEvent.click(within(card('Kürbiscreme')).getByLabelText('Kürbiscreme einlagern'))
    const dialog = await screen.findByRole('dialog', { name: 'Einlagern' })
    fireEvent.change(within(dialog).getByLabelText('Menge (Portionen)'), { target: { value: '3' } })
    fireEvent.change(within(dialog).getByLabelText('Fach / Schublade'), { target: { value: 'Schublade 1' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Einlagern' }))
    await waitFor(async () => expect((await db.prepItems.get(SEED_PREP_IDS.kuerbis))!.portionsAvailable).toBe(5))
    const batches = await db.stockBatches.where('itemId').equals(SEED_PREP_IDS.kuerbis).toArray()
    expect(batches).toHaveLength(2)
    expect(batches.find((b) => b.quantity === 3)).toMatchObject({ compartment: 'Schublade 1', location: 'freezer' })
  })

  it('markiert im Kühlschrank per Antippen, was da ist', async () => {
    render(<PrepVault params={['fridge']} />)
    const chip = await screen.findByRole('button', { name: 'Zucchini' })
    expect(chip.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(chip)
    await waitFor(async () => expect((await db.pantry.get('have:zucchini'))?.deletedAt).toBeUndefined())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Zucchini' }).getAttribute('aria-pressed')).toBe('true'))
    fireEvent.click(screen.getByRole('button', { name: 'Zucchini' }))
    await waitFor(async () => expect((await db.pantry.get('have:zucchini'))?.deletedAt).toBeTruthy())
    // eigenes Lebensmittel, mehrere mit Komma
    fireEvent.change(screen.getByLabelText('Weiteres Lebensmittel'), { target: { value: 'Quark, Rote Bete' } })
    fireEvent.click(screen.getByRole('button', { name: /Dazu/ }))
    await waitFor(async () => expect((await db.pantry.toArray()).filter((p) => !p.deletedAt).map((p) => p.name).sort()).toEqual(['Quark', 'Rote Bete']))
  })

  it('zeigt die Gefrierschrank-Übersicht nach Lagerort', async () => {
    render(<PrepVault />)
    await screen.findByRole('heading', { name: 'Kürbiscreme' })
    fireEvent.click(screen.getByRole('tab', { name: 'Lagerorte' }))
    const freezer = await screen.findByRole('region', { name: 'Gefrierschrank' })
    expect(within(freezer).getByText('Curry-Würfel')).toBeTruthy()
    expect(within(freezer).getByText('Ohne Fach')).toBeTruthy()
  })

  it('erfasst mehrere Foodsharing-Lebensmittel auf einmal', async () => {
    render(<PrepVault />)
    await screen.findByRole('heading', { name: 'Kürbiscreme' })
    fireEvent.click(screen.getByRole('button', { name: /Mehrere einlagern/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Mehrere einlagern' })
    fireEvent.change(within(dialog).getByLabelText('Lebensmittel 1'), { target: { value: 'Brötchen' } })
    fireEvent.change(within(dialog).getAllByLabelText('Menge')[0]!, { target: { value: '10' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /Weiteres Lebensmittel/ }))
    fireEvent.change(within(dialog).getByLabelText('Lebensmittel 2'), { target: { value: 'Paprika' } })
    fireEvent.click(within(dialog).getByRole('button', { name: '2 Lebensmittel einlagern' }))
    expect(await screen.findByText('2 Einlagerungen gespeichert, 2 neu angelegt.')).toBeTruthy()
    const items = await db.prepItems.toArray()
    expect(items.find((i) => i.name === 'Brötchen')).toMatchObject({ kind: 'product', portionsAvailable: 10 })
    const batch = await db.stockBatches.where('itemId').equals(items.find((i) => i.name === 'Paprika')!.id).first()
    expect(batch).toMatchObject({ source: 'foodsharing', location: 'freezer', quantity: 1 })
  })

  it('verknüpft einen Eintrag mit einem Rezept zum Selbermachen', async () => {
    await seedBlockRecipesIfNeeded(db)
    render(<PrepVault />)
    await screen.findByRole('heading', { name: 'Kürbiscreme' })
    expect(within(card('Kürbiscreme')).queryByLabelText('Rezept für Kürbiscreme')).toBeNull()
    fireEvent.click(within(card('Kürbiscreme')).getByLabelText('Kürbiscreme bearbeiten'))
    const dialog = await screen.findByRole('dialog', { name: 'Lebensmittel bearbeiten' })
    fireEvent.change(within(dialog).getByLabelText('Rezept zum Selbermachen'), { target: { value: BLOCK_RECIPE_IDS.kokoscurry } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Speichern' }))
    await waitFor(async () => expect((await db.prepItems.get(SEED_PREP_IDS.kuerbis))!.recipeId).toBe(BLOCK_RECIPE_IDS.kokoscurry))
    const link = await within(card('Kürbiscreme')).findByLabelText('Rezept für Kürbiscreme')
    expect(link.textContent).toContain('Kokos-Curry-Sauce')
    fireEvent.click(link)
    expect(window.location.hash).toBe(`#/recipes/${BLOCK_RECIPE_IDS.kokoscurry}`)
  })
})

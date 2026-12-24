import { afterEach, describe, expect, it } from 'vitest'
import { db } from '../../db'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { emptyRecipe, RecipeEditor } from './RecipeEditor'

afterEach(cleanup)

describe('RecipeEditor', () => {
  it('zeigt Validierungsfehler statt zu speichern', async () => {
    render(<RecipeEditor initial={emptyRecipe()} isNew />)
    fireEvent.click(screen.getByRole('button', { name: 'Schritt' }))
    fireEvent.submit(screen.getByRole('button', { name: 'Speichern' }).closest('form')!)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Rezept braucht einen Namen.')
    expect(alert.textContent).toContain('Ein Schritt hat keinen Titel.')
  })

  it('speichert „mit Fleisch“ als Basis ohne den Tag „Vegetarisch“', async () => {
    const recipe = { ...emptyRecipe(), name: 'Gulasch' }
    render(<RecipeEditor initial={recipe} isNew />)
    const tags = screen.getByLabelText<HTMLInputElement>('Tags (kommagetrennt)')
    expect(tags.value).toBe('Vegetarisch')
    fireEvent.change(screen.getByLabelText('Basis'), { target: { value: 'meat' } })
    expect(tags.value).toBe('')
    fireEvent.submit(tags.closest('form')!)
    await waitFor(async () => expect(await db.recipes.get(recipe.id)).toMatchObject({ baseDiet: 'meat', tags: [] }))
  })

  it('stellt den Ernährungs-Tag beim Zurückwechseln wieder her', () => {
    render(<RecipeEditor initial={{ ...emptyRecipe(), tags: ['Curry', 'Original mit Fleisch'] }} isNew={false} />)
    const tags = screen.getByLabelText<HTMLInputElement>('Tags (kommagetrennt)')
    const basis = screen.getByLabelText('Basis')
    fireEvent.change(basis, { target: { value: 'fish' } })
    expect(tags.value).toBe('Curry')
    fireEvent.change(basis, { target: { value: 'vegetarian' } })
    expect(tags.value).toBe('Curry, Original mit Fleisch')
  })

  it('bietet beim Rezeptbild Kamera und Bibliothek an', () => {
    render(<RecipeEditor initial={emptyRecipe()} isNew />)
    expect(screen.getByRole('button', { name: 'Kamera' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Aus Bibliothek' })).toBeTruthy()
    expect(screen.getByLabelText('Rezeptfoto mit der Kamera aufnehmen').getAttribute('capture')).toBe('environment')
  })
})

import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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

  it('bietet beim Rezeptbild Kamera und Bibliothek an', () => {
    render(<RecipeEditor initial={emptyRecipe()} isNew />)
    expect(screen.getByRole('button', { name: 'Kamera' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Aus Bibliothek' })).toBeTruthy()
    expect(screen.getByLabelText('Rezeptfoto mit der Kamera aufnehmen').getAttribute('capture')).toBe('environment')
  })
})

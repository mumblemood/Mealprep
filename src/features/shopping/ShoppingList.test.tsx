import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db } from '../../db'
import { addShoppingPhoto } from '../../db/shoppingExtras'
import { ShoppingList } from './ShoppingList'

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

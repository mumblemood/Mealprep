import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createInitialPrepItems, createInitialRecipes, SEED_RECIPE_IDS } from '../../seed/initialData'
import { parseCookPresets, SwimlaneRecipeView } from './SwimlaneRecipeView'

afterEach(cleanup)

const recipe = createInitialRecipes().find((r) => r.id === SEED_RECIPE_IDS.spaetzle)!
const stock = new Map(createInitialPrepItems().map((p) => [p.id, p]))

describe('SwimlaneRecipeView', () => {
  it('aktiviert vorhandene Basen standardmäßig und rechnet die Zeit um', () => {
    render(<SwimlaneRecipeView recipe={recipe} stock={stock} presets={{}} />)
    expect(screen.getByText(/11 Min\. gesamt/)).toBeTruthy()
    expect(screen.getByText('Entfällt dank Baukasten')).toBeTruthy()

    fireEvent.click(screen.getByRole('switch', { name: /Baukasten-Basen aktiv/ }))
    expect(screen.getByText(/41 Min\. gesamt/)).toBeTruthy()
    expect(screen.queryByText('Entfällt dank Baukasten')).toBeNull()
  })

  it('blendet Add-on-Schritte per Toggle ein', () => {
    render(<SwimlaneRecipeView recipe={recipe} stock={stock} presets={{}} />)
    expect(screen.queryAllByText('Speckwürfel auslassen')).toHaveLength(0)
    fireEvent.click(screen.getByRole('switch', { name: /Add-ons anzeigen/ }))
    expect(screen.getAllByText('Speckwürfel auslassen').length).toBeGreaterThan(0)
  })

  it('startet mehrere Timer parallel und hakt Schritte ab', () => {
    render(<SwimlaneRecipeView recipe={recipe} stock={stock} presets={{ usePrepBase: false }} />)
    const timerButtons = screen.getAllByRole('button', { name: /^\d+ Min\.$/ })
    act(() => {
      fireEvent.click(timerButtons[0]!)
      fireEvent.click(timerButtons[1]!)
    })
    expect(screen.getAllByRole('timer')).toHaveLength(2)

    const box = screen.getByRole('checkbox', { name: 'Kürbis schälen & würfeln erledigt' })
    fireEvent.click(box)
    expect(screen.getByRole('checkbox', { name: 'Kürbis schälen & würfeln erledigt' }).getAttribute('aria-checked')).toBe('true')
  })
})

describe('parseCookPresets', () => {
  it('liest Voreinstellungen aus der Route', () => {
    expect(parseCookPresets('p1-a0')).toEqual({ usePrepBase: true, showAddons: false })
    expect(parseCookPresets(undefined)).toEqual({})
  })
})

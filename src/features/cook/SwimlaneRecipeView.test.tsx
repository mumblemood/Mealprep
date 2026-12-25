import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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

  it('zeigt die Zutaten für die gekochten Portionen und hakt sie ab', () => {
    render(<SwimlaneRecipeView recipe={recipe} stock={stock} presets={{ usePrepBase: false }} servings={4} />)
    const list = within(screen.getByRole('region', { name: 'Zutaten' }))
    expect(list.getByText('für 4 Portionen')).toBeTruthy()
    const butter = list.getByRole('checkbox', { name: 'Butter, 40 g' })
    fireEvent.click(butter)
    expect(butter.getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('button', { name: 'Zutaten ansehen, 1 von 9 abgehakt' })).toBeTruthy()
  })

  it('blendet im Plan gebuchte Add-ons samt Zutaten gleich ein', () => {
    render(<SwimlaneRecipeView recipe={recipe} stock={stock} presets={{}} servings={2} addonSelections={[{ addonId: 'sp-addon-speck', servings: 1 }]} />)
    expect(screen.getByRole('checkbox', { name: 'Speckwürfel, 50 g' })).toBeTruthy()
  })

  it('öffnet die Zutaten mit denselben Häkchen auch während der Schritte', () => {
    render(<SwimlaneRecipeView recipe={recipe} stock={stock} presets={{ usePrepBase: false }} />)
    fireEvent.click(screen.getByRole('button', { name: /^Zutaten ansehen/ }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('checkbox', { name: 'Butter, 20 g' }))
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }))
    expect(screen.getByRole('checkbox', { name: 'Butter, 20 g' }).getAttribute('aria-checked')).toBe('true')
  })

  it('klappt die Liste zu, sobald alles abgehakt ist', () => {
    render(<SwimlaneRecipeView recipe={recipe} stock={stock} presets={{ usePrepBase: false }} />)
    const list = within(screen.getByRole('region', { name: 'Zutaten' }))
    for (const box of list.getAllByRole('checkbox')) fireEvent.click(box)
    expect(list.queryAllByRole('checkbox')).toHaveLength(0)
    fireEvent.click(list.getByRole('button', { name: /Zutaten/ }))
    expect(list.getAllByRole('checkbox')).toHaveLength(9)
  })
})

describe('parseCookPresets', () => {
  it('liest Voreinstellungen aus der Route', () => {
    expect(parseCookPresets('p1-a0')).toEqual({ usePrepBase: true, showAddons: false })
    expect(parseCookPresets(undefined)).toEqual({})
    expect(parseCookPresets('s4')).toEqual({ servings: 4 })
    expect(parseCookPresets('p1-a0-s0')).toEqual({ usePrepBase: true, showAddons: false })
  })
})

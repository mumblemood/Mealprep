import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db, saveCombo, setMyDiet } from '../../db'
import { setDefaultServings } from '../../db/preferences'
import { seedBlockRecipesIfNeeded } from '../../db'
import { BLOCK_RECIPE_IDS } from '../../seed/blockRecipes'
import { BuilderPage } from './BuilderPage'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('BuilderPage', () => {
  it('zeigt Match-Score und warnt bei Kimchi + Sahne', () => {
    render(<BuilderPage params={[]} />)
    expect(screen.getByText(/Match – Mediterran/)).toBeTruthy()
    fireEvent.click(screen.getByRole('option', { name: /Kimchi/ }))
    fireEvent.click(screen.getByRole('option', { name: /Kräuter-Sahne/ }))
    expect(screen.getByText(/Fermentierte Säure und Milchfett/)).toBeTruthy()
  })

  it('tauscht per 1-Tap-Swap', () => {
    render(<BuilderPage params={[]} />)
    fireEvent.click(screen.getAllByRole('button', { name: /Tauschen/ })[1]!)
    fireEvent.click(screen.getByRole('tab', { name: 'Günstiger' }))
    const option = screen.getByRole('button', { name: /Schwarze Bohnen/ })
    fireEvent.click(option)
    expect(screen.getByRole('heading', { name: /Protein\s*Schwarze Bohnen/ })).toBeTruthy()
  })

  it('öffnet den Koch-Modus aus einem Code', () => {
    render(<BuilderPage params={['cook', 'b-jasminreis~p-tofu~v-gurke~s-erdnuss~f-sesam~2~1~balanced']} />)
    expect(screen.getByText('Während der Reis quillt:')).toBeTruthy()
    expect(screen.getByText(/Anrichten als Bowl/)).toBeTruthy()
  })

  it('würfelt per Zufallsknopf einen neuen, vollständigen Teller', () => {
    render(<BuilderPage params={[]} />)
    const before = JSON.parse(localStorage.getItem('baukueche.draft') ?? '{}').picks
    fireEvent.click(screen.getByRole('button', { name: /Zufallsteller/ }))
    const after = JSON.parse(localStorage.getItem('baukueche.draft') ?? '{}').picks
    expect(after).not.toEqual(before)
    expect(screen.getByRole('button', { name: /Kochen/ }).hasAttribute('disabled')).toBe(false)
  })

  it('würfelt mit „Aus Vorrat“ nur Vorhandenes und nennt, was fehlt', async () => {
    await db.open()
    const at = new Date().toISOString()
    await db.pantry.bulkPut(['Quinoa', 'Tofu', 'Hähnchen', 'Gurke'].map((name) => ({ id: `pantry:${name}`, name, createdAt: at, updatedAt: at })))
    localStorage.setItem('baukueche.draft', JSON.stringify({ fromStock: true, diet: 'vegan' }))
    render(<BuilderPage params={[]} />)
    await waitFor(() => expect(screen.queryByRole('option', { name: /Jasminreis/ })).toBeNull())
    for (let i = 0; i < 10; i++) {
      fireEvent.click(screen.getByRole('button', { name: /Zufallsteller/ }))
      const { picks } = JSON.parse(localStorage.getItem('baukueche.draft') ?? '{}')
      expect(picks).toMatchObject({ base: 'b-quinoa', protein: 'p-tofu', veg: 'v-gurke' })
      expect(picks.sauce).toBeTruthy()
      expect(picks.finish).toBeUndefined()
    }
    expect(screen.getByRole('status').textContent).toMatch(/Nicht im Vorrat: Sauce/)
    // Hinweis gilt nur für den gewürfelten Stand
    fireEvent.click(screen.getByRole('button', { name: 'Aus Vorrat' }))
    expect(screen.queryByRole('status')).toBeNull()
    await db.pantry.clear()
  })

  it('übernimmt die Standard-Portionen aus den Einstellungen', async () => {
    await db.open()
    await setDefaultServings(4)
    render(<BuilderPage params={[]} />)
    await waitFor(() => expect(JSON.parse(localStorage.getItem('baukueche.draft') ?? '{}').servings).toBe(4))
    await db.settings.clear()
  })

  it('plant den Teller ohne Speichern ein', async () => {
    await db.open()
    render(<BuilderPage params={[]} />)
    fireEvent.click(screen.getByRole('button', { name: /Einplanen/ }))
    fireEvent.click(screen.getByRole('radio', { name: 'Abend' }))
    fireEvent.click(screen.getAllByRole('button', { name: /Einplanen/ }).at(-1)!)
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Eingeplant für/), { timeout: 3000 })
    const meals = await db.plannedMeals.toArray()
    expect(meals).toHaveLength(1)
    expect(meals[0]).toMatchObject({ slot: 'dinner', recipeId: '', combo: { picks: { base: 'b-quinoa' } } })
    expect(await db.savedCombos.count()).toBe(0)
    await db.plannedMeals.clear()
  })

  it('setzt die Zutaten direkt auf die Einkaufsliste', async () => {
    await db.open()
    render(<BuilderPage params={[]} />)
    fireEvent.click(screen.getByRole('button', { name: /Einkaufsliste/ }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/stehen auf der Einkaufsliste/), { timeout: 3000 })
    const extras = await db.shoppingExtras.toArray()
    expect(extras.some((e) => /Quinoa/.test(e.text))).toBe(true)
    await db.shoppingExtras.clear()
  })

  it('verlinkt aufwendigere Bausteine mit ihrem Rezept', async () => {
    await db.open()
    await seedBlockRecipesIfNeeded(db)
    render(<BuilderPage params={[]} />)
    const link = await screen.findByRole('button', { name: 'Rezept für Tahini-Limette' })
    expect(screen.queryByRole('button', { name: 'Rezept für Quinoa' })).toBeNull()
    fireEvent.click(link)
    expect(window.location.hash).toBe(`#/recipes/${BLOCK_RECIPE_IDS.tahini}`)
    await db.recipes.clear()
    await db.meta.clear()
  })

  it('filtert per Schnellschalter auf vegan und tauscht unpassende Bausteine aus', () => {
    localStorage.setItem('baukueche.draft', JSON.stringify({ picks: { base: 'b-quinoa', protein: 'p-haehnchen', veg: 'v-gurke', sauce: 's-tahini' } }))
    render(<BuilderPage params={[]} />)
    expect(screen.getByRole('option', { name: /Ofen-Lachs/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: /Vegan/ }))
    expect(screen.queryByRole('option', { name: /Ofen-Lachs/ })).toBeNull()
    expect(screen.queryByRole('option', { name: /Ofen-Feta/ })).toBeNull()
    expect(screen.queryByRole('option', { name: /Hähnchen/ })).toBeNull()
    const draft = JSON.parse(localStorage.getItem('baukueche.draft') ?? '{}')
    expect(draft.diet).toBe('vegan')
    expect(draft.picks.protein).not.toBe('p-haehnchen')
    fireEvent.click(screen.getByRole('radio', { name: /Vegetarisch/ }))
    expect(screen.getByRole('option', { name: /Ofen-Feta/ })).toBeTruthy()
    expect(screen.queryByRole('option', { name: /Ofen-Lachs/ })).toBeNull()
  })

  it('legt einen eigenen Baustein an und setzt ihn auf den Teller', async () => {
    await db.open()
    render(<BuilderPage params={[]} />)
    fireEvent.click(screen.getAllByRole('button', { name: 'Eigener Baustein' })[1]!)
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Räuchertofu' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Tofu' }))
    fireEvent.click(screen.getByRole('button', { name: 'Baustein anlegen' }))
    await screen.findByRole('heading', { name: /Protein\s*Räuchertofu/ }, { timeout: 3000 })
    expect(screen.getByRole('option', { name: /Räuchertofu/ })).toBeTruthy()
    const [saved] = await db.customBlocks.toArray()
    expect(saved).toMatchObject({ slot: 'protein', name: 'Räuchertofu', art: { piece: 'tofu' } })
    await db.customBlocks.clear()
  })

  it('übernimmt den persönlichen Vorfilter, der Schalter bleibt danach frei', async () => {
    await db.open()
    const draft = () => JSON.parse(localStorage.getItem('baukueche.draft') ?? '{}')
    localStorage.setItem('baukueche.draft', JSON.stringify({ picks: { base: 'b-quinoa', protein: 'p-lachs', veg: 'v-gurke' } }))
    await setMyDiet('vegetarian')
    const { unmount } = render(<BuilderPage params={[]} />)
    await waitFor(() => expect(screen.queryByRole('option', { name: /Ofen-Lachs/ })).toBeNull())
    expect(draft()).toMatchObject({ diet: 'vegetarian', baseDiet: 'vegetarian' })
    expect(draft().picks.protein).not.toBe('p-lachs')

    fireEvent.click(screen.getByRole('radio', { name: /Alles/ }))
    expect(screen.getByRole('option', { name: /Ofen-Lachs/ })).toBeTruthy()
    unmount()
    render(<BuilderPage params={[]} />)
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.getByRole('option', { name: /Ofen-Lachs/ })).toBeTruthy()
    await setMyDiet('all')
  })

  it('Rezeptbuch blendet unpassende Kombis aus, abwählbar', async () => {
    await db.open()
    await setMyDiet('vegetarian')
    const base = { servings: 2, spice: 1 as const, focus: 'balanced' as const }
    await saveCombo(db, { ...base, name: 'Tofu-Bowl', picks: { base: 'b-quinoa', protein: 'p-tofu' } })
    await saveCombo(db, { ...base, name: 'Lachs-Bowl', picks: { base: 'b-quinoa', protein: 'p-lachs' } })
    render(<BuilderPage params={['book']} />)
    expect(await screen.findByText('Tofu-Bowl')).toBeTruthy()
    await waitFor(() => expect(screen.queryByText('Lachs-Bowl')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Nur vegetarisch' }))
    expect(await screen.findByText('Lachs-Bowl')).toBeTruthy()
    await db.savedCombos.clear()
    await setMyDiet('all')
  })

  it('zeigt keine Schärfe-Einstellung mehr und setzt alte Werte zurück', () => {
    localStorage.setItem('baukueche.draft', JSON.stringify({ spice: 3 }))
    render(<BuilderPage params={[]} />)
    expect(screen.queryByRole('radiogroup', { name: 'Schärfegrad' })).toBeNull()
    expect(JSON.parse(localStorage.getItem('baukueche.draft') ?? '{}').spice).toBe(1)
  })
})

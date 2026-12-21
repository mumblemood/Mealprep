import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { db } from '../../db'
import { planMenu, saveMenu } from '../../db/menus'
import type { Recipe, RecipeStep } from '../../types'
import { RecipeDetail } from '../recipes/RecipeDetail'
import { WeekPlanner } from '../planner/WeekPlanner'
import { MenuCookPage } from './MenuCookPage'

const step = (id: string, lane: RecipeStep['lane'], start: number, dur: number, description = ''): RecipeStep => ({
  id,
  lane,
  startMinute: start,
  durationMinutes: dur,
  title: id,
  description,
  dependsOn: [],
})
const recipe = (id: string, name: string, tags: string[], steps: RecipeStep[]): Recipe => ({
  id,
  name,
  description: '',
  baseDiet: 'vegetarian',
  servings: 2,
  tags,
  ingredients: [],
  optionalAddons: [],
  usablePrepBases: [],
  steps,
  updatedAt: '2026-12-01T00:00:00.000Z',
})

const salad = recipe('t-salad', 'Ofen-Croutons-Salat', ['Salat'], [step('Croutons rösten', 'oven', 0, 10, '200 °C')])
const lasagne = recipe('t-lasagne', 'Gemüse-Lasagne', ['Hauptgericht'], [step('Lasagne backen', 'oven', 0, 45, '160 °C'), step('Ruhen', 'finish', 45, 5)])

beforeEach(async () => {
  await db.delete()
  await db.open()
  await db.recipes.bulkPut([salad, lasagne])
  vi.spyOn(window, 'confirm').mockReturnValue(true)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Menüs', () => {
  it('verbindet in der Rezeptansicht eine Vorspeise mit einer Hauptspeise', async () => {
    render(<RecipeDetail recipeId={salad.id} />)
    fireEvent.click(await screen.findByRole('button', { name: /Mit Hauptspeise verbinden/ }))
    const dialog = await screen.findByRole('dialog')
    const list = within(dialog).getByRole('list', { name: 'Passende Rezepte' })
    fireEvent.click(within(list).getByRole('button', { name: /Gemüse-Lasagne/ }))
    expect(await within(dialog).findByText(/gemeinsamer Ablauf/)).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Parallel' }))
    expect(await within(dialog).findByText(/Ofen-Konflikt/)).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Versatz übernehmen' }))
    expect(await within(dialog).findByText('Keine Überschneidungen – passt zusammen.')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: /Menü speichern/ }))

    await waitFor(async () => {
      const menus = await db.menus.toArray()
      expect(menus).toHaveLength(1)
      expect(menus[0]).toMatchObject({ name: 'Ofen-Croutons-Salat + Gemüse-Lasagne', starterRecipeId: salad.id, mainRecipeId: lasagne.id, timingMode: 'parallel' })
      expect(menus[0]!.starterOffsetMinutes).not.toBe(0)
      expect((await db.recipes.get(salad.id))?.course).toBe('starter')
      expect((await db.recipes.get(lasagne.id))?.course).toBe('main')
    })
  })

  it('zeigt im Speiseplan die Menü-Klammer mit Ofen-Warnung und entkoppelt die Gänge', async () => {
    const menu = await saveMenu({ name: 'Ofenmenü', starterRecipeId: salad.id, mainRecipeId: lasagne.id, targetServings: 2, dietMode: 'vegetarian', timingMode: 'parallel' })
    await planMenu(menu.id, { date: '2026-12-15', slot: 'dinner' })
    render(<WeekPlanner params={['2026-12-14']} />)
    const group = await screen.findByRole('group', { name: 'Menü: Ofenmenü' })
    expect(within(group).getByText(/Ofen-Konflikt/)).toBeTruthy()
    expect(within(group).getByText('Ofen-Croutons-Salat')).toBeTruthy()
    expect(within(group).getByText('Gemüse-Lasagne')).toBeTruthy()

    fireEvent.click(within(group).getByRole('button', { name: 'Beide Gänge: mehr Portionen' }))
    await waitFor(async () => expect((await db.plannedMeals.toArray()).map((m) => m.servings)).toEqual([3, 3]))

    fireEvent.click(within(group).getByRole('button', { name: 'Gänge entkoppeln' }))
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Menü: Ofenmenü' })).toBeNull())
    expect(screen.getByText('Gemüse-Lasagne')).toBeTruthy()
  })

  it('kocht das Menü als gemeinsame Timeline und schaltet auf Einzelrezepte um', async () => {
    const menu = await saveMenu({ name: 'Ofenmenü', starterRecipeId: salad.id, mainRecipeId: lasagne.id, targetServings: 2, dietMode: 'vegetarian', timingMode: 'staged' })
    render(<MenuCookPage menuId={menu.id} />)
    expect(await screen.findByText('Menü-Kochmodus')).toBeTruthy()
    expect(screen.getAllByText(/Vorspeise · Croutons rösten/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Hauptspeise · Lasagne backen/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('radio', { name: 'Hauptspeise' }))
    expect(await screen.findByText('Kochmodus · Hauptspeise')).toBeTruthy()
    expect(screen.queryAllByText(/Croutons rösten/)).toHaveLength(0)
  })
})

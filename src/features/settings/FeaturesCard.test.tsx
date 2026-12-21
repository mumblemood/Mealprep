import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db, getFeatures, setFeature } from '../../db'
import { BuilderPage } from '../builder/BuilderPage'
import { FeaturesCard } from './FeaturesCard'

beforeEach(async () => {
  localStorage.clear()
  await db.delete()
  await db.open()
})
afterEach(async () => {
  cleanup()
  await new Promise((r) => setTimeout(r, 30))
})

describe('Funktionsschalter', () => {
  it('schaltet einzeln und graut Unterschalter aus', async () => {
    render(<FeaturesCard />)
    const builder = await screen.findByRole('switch', { name: /^Bauküche/ })
    expect(builder.getAttribute('aria-checked')).toBe('true')
    fireEvent.click(builder)
    await waitFor(async () => expect((await getFeatures()).builder).toBe(false))
    await waitFor(() => expect((screen.getByRole('switch', { name: /Kühlschrank-Radar/ }) as HTMLButtonElement).disabled).toBe(true))
    expect(screen.getByRole('switch', { name: /Kühlschrank-Radar/ }).getAttribute('aria-checked')).toBe('false')
  })

  it('blendet Reiter der Bauküche aus', async () => {
    render(<BuilderPage params={[]} />)
    expect(await screen.findByRole('button', { name: /Rezeptbuch/ })).toBeTruthy()
    await setFeature('comboBook', false)
    await waitFor(() => expect(screen.queryByRole('button', { name: /Rezeptbuch/ })).toBeNull())
  })
})

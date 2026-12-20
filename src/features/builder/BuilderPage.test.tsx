import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
})

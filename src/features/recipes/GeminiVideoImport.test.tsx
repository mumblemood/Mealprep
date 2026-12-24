import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { GEMINI_SKILL_INSTRUCTIONS } from '../../lib/geminiSkill'
import { GeminiVideoImport } from './GeminiVideoImport'

const mockClipboard = (writeText: (t: string) => Promise<void>) =>
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(navigator, 'clipboard')
})

describe('Rezept aus YouTube-Video', () => {
  it('kopiert die Skill-Anweisungen und meldet Erfolg', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    mockClipboard(writeText)
    render(<GeminiVideoImport />)
    fireEvent.click(screen.getByRole('button', { name: '3. Anweisungen kopieren' }))
    expect(await screen.findByText('3. Anweisungen: kopiert')).toBeTruthy()
    expect(writeText).toHaveBeenCalledWith(GEMINI_SKILL_INSTRUCTIONS)
  })

  it('zeigt den Text zum Markieren, wenn die Zwischenablage gesperrt ist', async () => {
    mockClipboard(() => Promise.reject(new Error('gesperrt')))
    render(<GeminiVideoImport />)
    fireEvent.click(screen.getByRole('button', { name: '3. Anweisungen kopieren' }))
    const area = await screen.findByLabelText<HTMLTextAreaElement>(/Kein Zugriff/)
    expect(area.value).toBe(GEMINI_SKILL_INSTRUCTIONS)
  })

  it('gibt den Prompt für ein einzelnes Video erst mit Videolink frei', async () => {
    const writeText = vi.fn((_: string) => Promise.resolve())
    mockClipboard(writeText)
    render(<GeminiVideoImport />)
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Prompt mit Link kopieren' })
    const input = screen.getByLabelText('YouTube-Link')
    fireEvent.change(input, { target: { value: 'https://example.com/rezept' } })
    expect(button.disabled).toBe(true)
    fireEvent.change(input, { target: { value: 'https://youtu.be/abcdefghijk' } })
    expect(button.disabled).toBe(false)
    fireEvent.click(button)
    await screen.findByText('Prompt mit Link: kopiert')
    expect(writeText.mock.calls[0]![0]).toContain('https://youtu.be/abcdefghijk')
  })
})

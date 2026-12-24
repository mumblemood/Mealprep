import { describe, expect, it } from 'vitest'
import { GEMINI_EXAMPLE_RECIPE, GEMINI_SKILL_DESCRIPTION, GEMINI_SKILL_INSTRUCTIONS, GEMINI_SKILL_NAME, geminiOneTimePrompt, geminiSkillFile } from './geminiSkill'
import { recipeFromText } from './recipeLinkImport'
import { TAG_GROUPS } from './recipeTags'
import { validateRecipe } from './recipeValidation'

const read = (text: string) => {
  let n = 0
  return recipeFromText(text, { newId: () => `r${n++}`, defaultServings: 2, now: '2026-12-24T00:00:00.000Z' })!.recipe
}

describe('Gemini-Skill', () => {
  it('hält die Vorgaben von Gemini für Name und Beschreibung ein', () => {
    expect(GEMINI_SKILL_NAME).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(GEMINI_SKILL_DESCRIPTION.length).toBeLessThanOrEqual(1024)
    expect(geminiSkillFile().startsWith(`---\nname: ${GEMINI_SKILL_NAME}\ndescription: "`)).toBe(true)
  })

  it('nennt alle wählbaren Tags, aber keine, die die App selbst setzt', () => {
    const lines = GEMINI_SKILL_INSTRUCTIONS.split('\n')
    const listed = (label: string) => lines.find((l) => l.startsWith(`  - ${label}`))!.split(': ')[1]!.split(', ')
    expect(listed('Küche')).toEqual(TAG_GROUPS.find((g) => g.id === 'kueche')!.tags.map((t) => t.tag))
    expect(listed('Eigenschaften')).toContain('Meal-Prep')
    expect(listed('Eigenschaften')).not.toContain('Vegetarisch')
    expect(listed('Eigenschaften')).not.toContain('Original mit Fleisch')
  })

  it('hängt beim Einmal-Prompt den Link an', () => {
    expect(geminiOneTimePrompt(' https://youtu.be/abcdefghijk ')).toMatch(/: https:\/\/youtu\.be\/abcdefghijk$/)
  })

  it('beschreibt ein Format, das der Import vollständig liest', () => {
    const r = read('```markdown\n' + GEMINI_EXAMPLE_RECIPE + '\n```')
    expect(validateRecipe(r)).toEqual([])
    expect(r).toMatchObject({
      name: 'Ofenkürbis mit Linsen und Joghurt',
      servings: 4,
      kind: 'dish',
      course: 'main',
      baseDiet: 'vegetarian',
      source: { name: 'Beispielküche', url: 'https://www.youtube.com/watch?v=abcdefghijk' },
      imageUrl: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
    })
    expect(r.tags).toEqual(['Orientalisch', 'Hauptgericht', 'Ofen', 'Meal-Prep', 'Vegetarisch'])
    expect(r.optionalAddons).toEqual([])
    expect(r.ingredients).toHaveLength(9)
    expect(r.ingredients.find((i) => i.name === 'Berglinsen')).toMatchObject({ amount: 250, unit: 'g' })
    expect(r.ingredients.find((i) => i.name === 'Petersilie')).toMatchObject({ amount: 0.5, unit: 'Bund' })
    expect(r.steps.map((s) => s.title)).toEqual(['Kürbis rösten', 'Linsen garen', 'Anrichten'])
    expect(r.steps.slice(0, 2).map((s) => [s.lane, s.durationMinutes])).toEqual([['oven', 30], ['stove', 25]])
  })
})

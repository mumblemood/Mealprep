import { describe, expect, it } from 'vitest'
import { decodeShareCode, encodeShareCode, SHARE_PREFIX, wouldOverwrite } from './shareCode'

const fields = {
  supabaseUrl: 'https://xyz.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.abc+/=',
  spaceId: 'abcdefghjkmnpqrstuvwxyz2',
}

describe('Teilen-Code', () => {
  it('kodiert und dekodiert verlustfrei', () => {
    const code = encodeShareCode(fields)
    expect(code.startsWith(SHARE_PREFIX)).toBe(true)
    expect(code).not.toMatch(/[+/=\s]/)
    expect(decodeShareCode(code)).toEqual(fields)
  })

  it('verträgt Umbrüche und Leerzeichen aus Messengern', () => {
    const code = encodeShareCode(fields)
    const mangled = `  ${code.slice(0, 20)}\n${code.slice(20, 40)} ${code.slice(40)}\n`
    expect(decodeShareCode(mangled)).toEqual(fields)
  })

  it('liest auch alte Codes mit MealMatrix-Präfix', () => {
    const legacy = 'MEALMATRIX1:' + encodeShareCode(fields).slice(SHARE_PREFIX.length)
    expect(decodeShareCode(legacy)).toEqual(fields)
  })

  it('weist fremde, kaputte und unvollständige Codes ab', () => {
    expect(() => decodeShareCode('hallo')).toThrow(/kein Bauküche-Code/)
    expect(() => decodeShareCode(SHARE_PREFIX + '!!!')).toThrow(/beschädigt/)
    expect(() => decodeShareCode(encodeShareCode({ ...fields, spaceId: 'kurz' }))).toThrow(/unvollständig/)
  })

  it('erkennt, ob vorhandene Werte überschrieben würden', () => {
    const empty = { supabaseUrl: '', supabaseAnonKey: '', spaceId: '' }
    expect(wouldOverwrite(empty, fields)).toBe(false)
    expect(wouldOverwrite(fields, fields)).toBe(false)
    expect(wouldOverwrite({ ...fields, spaceId: 'anderer-raum-1234567' }, fields)).toBe(true)
  })
})

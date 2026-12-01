import { describe, expect, it } from 'vitest'
import { IDEA_MAX, parseFeedback, printable } from './feedback'

describe('parseFeedback', () => {
  it('keeps the idea, known features and language', () => {
    expect(parseFeedback({ idea: '  más radios  ', uses: ['radio', 'hack', 'tasks'], lang: 'es' })).toEqual({
      idea: 'más radios',
      uses: ['tasks', 'radio'],
      lang: 'es',
    })
  })

  it('rejects empty, oversized or malformed answers', () => {
    expect(parseFeedback({ idea: '   ' })).toBe('invalid')
    expect(parseFeedback({ idea: 'x'.repeat(IDEA_MAX + 1) })).toBe('invalid')
    expect(parseFeedback(null)).toBe('invalid')
    expect(parseFeedback({ idea: 3 })).toBe('invalid')
  })

  it('flags the honeypot', () => {
    expect(parseFeedback({ idea: 'hi', website: 'spam.example' })).toBe('spam')
  })

  it('drops unknown languages and non-array uses', () => {
    expect(parseFeedback({ idea: 'hi', uses: 'radio', lang: 'fr' })).toEqual({ idea: 'hi', uses: [], lang: '' })
  })
})

describe('printable', () => {
  it('defuses terminal escapes and keeps line breaks and normal text', () => {
    expect(printable('\x1b[2J\x1b[Hfake\nsecond line · ñ')).toBe('�[2J�[Hfake\nsecond line · ñ')
    expect(printable('tab\there \x9b31m')).toBe('tab�here �31m')
  })
})

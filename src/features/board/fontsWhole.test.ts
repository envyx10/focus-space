import { expect, it } from 'vitest'
import { subsetToBase64 } from './fontsWhole'

it('gives the whole typeface back, however big', async () => {
  const font = new Uint8Array(300_000).map((_, i) => i % 251)
  const [head, data] = (await subsetToBase64(font.buffer)).split(',')
  expect(head).toBe('data:font/woff2;base64')
  expect(Uint8Array.from(atob(data!), (c) => c.charCodeAt(0))).toEqual(font)
})

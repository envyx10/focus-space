import { expect, it } from 'vitest'
import { FACE_FILES, TYPEFACES } from './typefaces'

it('offers five display typefaces, each with its own file', () => {
  expect(TYPEFACES.map((t) => t.id)).toEqual(['suiza', 'grotesk', 'syne', 'mono', 'unbounded'])
  expect(Object.keys(FACE_FILES)).toEqual(TYPEFACES.map((t) => t.id))
})

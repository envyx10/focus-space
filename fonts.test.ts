import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { TYPEFACES } from './src/features/visual/typefaces.ts'

it('each clock face comes with the app, in the family and weight the clock asks for', () => {
  const source = readFileSync('src/features/visual/typefaces.ts', 'utf8')
  for (const t of TYPEFACES) {
    const file = new RegExp(`${t.id}: \\(\\) => import\\('(@fontsource/[^']+)'\\)`).exec(source)![1]
    const css = readFileSync(`node_modules/${file}`, 'utf8')
    expect(css).toContain(`font-family: '${t.family}'`)
    expect(css).toContain(`font-weight: ${t.weight}`)
  }
})

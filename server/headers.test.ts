import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SECURITY_HEADERS } from './headers'

describe('SECURITY_HEADERS', () => {
  it('match the [[headers]] block of netlify.toml (two copies while both deploys exist)', () => {
    const toml = readFileSync('netlify.toml', 'utf8') // Vitest runs from the repo root
    const block = toml.slice(toml.indexOf('[headers.values]'))
    const netlify = Object.fromEntries([...block.matchAll(/^\s*([\w-]+) = "(.*)"$/gm)].map((m) => [m[1], m[2]]))
    expect(netlify).toEqual(SECURITY_HEADERS)
  })
})

import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'

const source = readFileSync('landing/public/entry.js', 'utf8')

/** Where the landing sends the visitor on, or null when it stays. */
function enter(address: string, { installed = false, iphone = false } = {}) {
  const url = new URL(address, 'https://focus.example')
  const replace = vi.fn()
  new Function('location', 'matchMedia', 'navigator', source)({ pathname: url.pathname, hash: url.hash, search: url.search, replace }, () => ({ matches: installed }), { standalone: iphone })
  return replace.mock.calls[0]?.[0] ?? null
}

it('takes an installed app that opens at / to the app', () => {
  expect(enter('/', { installed: true })).toBe('/app')
  expect(enter('/?utm=x', { iphone: true })).toBe('/app?utm=x')
})

it('is the landing for everyone in a browser, and at an address with a section', () => {
  expect(enter('/')).toBeNull()
  for (const address of ['/#top', '/#desktop', '/conoce']) expect(enter(address, { installed: true }), address).toBeNull()
})

it('runs before the page', () => {
  expect(readFileSync('landing/index.html', 'utf8')).toMatch(/<script src="\/entry\.js"[^>]*><\/script>[\s\S]*<\/head>/)
})

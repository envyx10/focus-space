import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { headersFromNetlifyToml } from './headers-plugin.ts'

const block = (path: string, values: string) => `[[headers]]\n  for = "${path}"\n  [headers.values]\n${values}\n`

describe('headersFromNetlifyToml', () => {
  it('copies every header of the real netlify.toml, CSP first', () => {
    const out = headersFromNetlifyToml(readFileSync('netlify.toml', 'utf8'))
    expect(out.split('\n')[0]).toBe('/*')
    expect(out).toMatch(/^ {2}Content-Security-Policy: default-src 'self';/m)
    expect(out).toMatch(/^ {2}Strict-Transport-Security: max-age=31536000/m)
  })

  it('stops at the next section', () => {
    const toml = `${block('/*', '    X-Frame-Options = "DENY"')}\n[[redirects]]\n  from = "/old"\n  to = "/new"\n`
    expect(headersFromNetlifyToml(toml)).toBe('/*\n  X-Frame-Options: DENY\n')
  })

  it('stops at the next section even when it is indented', () => {
    const toml = `${block('/*', '    X-Frame-Options = "DENY"')}  [[redirects]]\n    from = "/old"\n`
    expect(headersFromNetlifyToml(toml)).toBe('/*\n  X-Frame-Options: DENY\n')
  })

  it('refuses a second block or one for another path, instead of applying it to every path', () => {
    const csp = '    X-Frame-Options = "DENY"'
    expect(() => headersFromNetlifyToml(block('/*', csp) + block('/assets/*', '    Cache-Control = "immutable"'))).toThrow(/exactly one/)
    expect(() => headersFromNetlifyToml(block('/assets/*', csp))).toThrow(/must be for "\/\*"/)
  })

  it('reads a CRLF file the same', () => {
    expect(headersFromNetlifyToml(block('/*', '    X-Frame-Options = "DENY"').replace(/\n/g, '\r\n'))).toBe('/*\n  X-Frame-Options: DENY\n')
  })
})

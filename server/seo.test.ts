import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { focus } from '../src/i18n/locales/es/focus'

const SITE = 'https://focuspace.es'
const html = readFileSync('index.html', 'utf8') // Vitest runs from the repo root
const meta = (key: string) => html.match(new RegExp(`<meta\\s+(?:property|name)="${key}"\\s+content="([^"]*)"`))?.[1]

describe('what search engines and link previews read', () => {
  it('index.html has the same title the app sets in Spanish', () => {
    expect(html).toContain(`<title>${focus['app.title']}</title>`)
  })

  it('the link card has an absolute image that exists, with the size it declares', () => {
    const image = meta('og:image')
    expect(image).toMatch(`${SITE}/`)
    const png = readFileSync(`public${image?.slice(SITE.length)}`)
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([Number(meta('og:image:width')), Number(meta('og:image:height'))])
    expect(meta('twitter:card')).toBe('summary_large_image')
    for (const key of ['description', 'og:title', 'og:description']) expect(meta(key)).toBeTruthy()
  })

  it('robots.txt points to a sitemap whose pages exist', () => {
    expect(readFileSync('public/robots.txt', 'utf8')).toContain(`Sitemap: ${SITE}/sitemap.xml`)
    const urls = [...readFileSync('public/sitemap.xml', 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]!.slice(SITE.length))
    expect(urls).toEqual(['/', '/app', '/privacy'])
    expect(readFileSync('landing/index.html', 'utf8')).toContain(`<link rel="canonical" href="${SITE}/" />`)
    expect(html).toContain(`<link rel="canonical" href="${SITE}/app" />`)
    expect(existsSync('public/privacy.html')).toBe(true)
  })
})

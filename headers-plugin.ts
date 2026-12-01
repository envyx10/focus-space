import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

/**
 * netlify.toml's one `[[headers]]` block (for "/*") as a Cloudflare `_headers` file. Strict on purpose: a second
 * block, or one for another path, fails the build rather than leaking its headers onto every path.
 */
export function headersFromNetlifyToml(toml: string): string {
  const blocks = toml.split(/^\[\[headers\]\]\s*$/m).slice(1)
  if (blocks.length !== 1) throw new Error(`netlify.toml needs exactly one [[headers]] block, found ${blocks.length}`)
  // The block ends where the next section starts, indented or not; its own [headers.values] is the one exception.
  const block = blocks[0]!.split(/^\s*\[(?!headers\.values\])/m)[0]!
  const path = /^\s*for = "(.*)"\s*$/m.exec(block)?.[1]
  if (path !== '/*') throw new Error(`netlify.toml's [[headers]] must be for "/*", not ${JSON.stringify(path)}`)
  const values = block.split(/^\s*\[headers\.values\]\s*$/m)[1] ?? ''
  const lines = [...values.matchAll(/^\s+([\w-]+) = "(.*)"\s*$/gm)].map(([, name, value]) => `  ${name}: ${value}`)
  if (!lines.length) throw new Error('netlify.toml has no [headers.values] to copy into _headers')
  return ['/*', ...lines, ''].join('\n')
}

/**
 * The Cloudflare build (`--mode worker`) gets its security headers as dist/_headers, read from netlify.toml: one
 * source for both hosts. Not in public/, since Netlify would then send every header twice.
 */
export const cloudflareHeadersPlugin = (tomlPath: string): Plugin => ({
  name: 'focus-space:cloudflare-headers',
  apply: (_, env) => env.command === 'build' && env.mode === 'worker',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: '_headers', source: headersFromNetlifyToml(readFileSync(tomlPath, 'utf8')) })
  },
})

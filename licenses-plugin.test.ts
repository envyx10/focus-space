import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RUNTIME_PACKAGES, buildLicensesText, licenseText, packageOf } from './licenses-plugin.ts'

const root = process.cwd()

describe('licenses.txt', () => {
  it('has the license text of every package that ships in the bundle', () => {
    for (const pkg of RUNTIME_PACKAGES) expect(licenseText(root, pkg), pkg).toBeTruthy()
  })

  it('lists the same packages as THIRD_PARTY_LICENSES.md, in the versions installed', () => {
    const doc = readFileSync('THIRD_PARTY_LICENSES.md', 'utf8')
    for (const pkg of RUNTIME_PACKAGES) {
      const { version } = JSON.parse(readFileSync(`node_modules/${pkg}/package.json`, 'utf8')) as { version: string }
      expect(doc, pkg).toMatch(new RegExp(`\\[${pkg.replace(/[.]/g, '\\.')}\\]\\([^)]*\\) \\| ${version.replace(/[.+]/g, '\\$&')} \\|`))
    }
    expect(doc).toContain(`These ${RUNTIME_PACKAGES.length} packages`)
  })

  it('tells which package a bundled module comes from', () => {
    expect(packageOf('C:\\app\\node_modules\\react-dom\\cjs\\react-dom.production.js')).toBe('react-dom')
    expect(packageOf('/app/node_modules/@tiptap/core/dist/index.js')).toBe('@tiptap/core')
    expect(packageOf('/app/node_modules/a/node_modules/@ungap/structured-clone/esm/index.js')).toBe('@ungap/structured-clone')
    expect(packageOf('/app/src/main.tsx')).toBeUndefined()
    expect(packageOf('\0vite/preload-helper.js')).toBeUndefined()
  })

  it('carries our license and every dependency notice', () => {
    const text = buildLicensesText(root)
    expect(text).toContain('GNU AFFERO GENERAL PUBLIC LICENSE')
    for (const pkg of RUNTIME_PACKAGES) expect(text).toContain(pkg)
    expect(text).toContain('Copyright 2026 Pablo Gil Diaz')
    expect(text).toContain('SIL OPEN FONT LICENSE Version 1.1')
  })
})

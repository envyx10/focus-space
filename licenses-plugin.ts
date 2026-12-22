import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/**
 * The packages compiled into the production bundle. MIT, ISC, BSD, Apache-2.0 and 0BSD ask that each copyright
 * notice travels with the code, and the bundler does not keep them, so the build writes them to
 * `licenses.txt`. Keep this list in step with THIRD_PARTY_LICENSES.md (a test checks it); the build
 * fails if the bundle contains a package that is not here.
 */
export const RUNTIME_PACKAGES = [
  // The typefaces, under the SIL OFL.
  '@fontsource/inter-tight',
  '@fontsource/jetbrains-mono',
  '@fontsource/space-grotesk',
  '@fontsource/syne',
  '@fontsource/unbounded',
  '@supabase/auth-js',
  '@supabase/functions-js',
  '@supabase/phoenix',
  '@supabase/postgrest-js',
  '@supabase/realtime-js',
  '@supabase/storage-js',
  '@supabase/supabase-js',
  'iceberg-js',
  'react',
  'react-dom',
  'scheduler',
  'three',
  'tslib',
  // Markdown renderer for task descriptions, in its own lazy chunk.
  '@ungap/structured-clone',
  'bail',
  'ccount',
  'comma-separated-tokens',
  'decode-named-character-reference',
  'devlop',
  'escape-string-regexp',
  'estree-util-is-identifier-name',
  'extend',
  'hast-util-to-jsx-runtime',
  'hast-util-to-text',
  'hast-util-whitespace',
  'highlight.js',
  'html-url-attributes',
  'inline-style-parser',
  'is-plain-obj',
  'longest-streak',
  'lowlight',
  'markdown-table',
  'mdast-util-find-and-replace',
  'mdast-util-from-markdown',
  'mdast-util-gfm',
  'mdast-util-gfm-autolink-literal',
  'mdast-util-gfm-footnote',
  'mdast-util-gfm-strikethrough',
  'mdast-util-gfm-table',
  'mdast-util-gfm-task-list-item',
  'mdast-util-phrasing',
  'mdast-util-to-hast',
  'mdast-util-to-markdown',
  'mdast-util-to-string',
  'micromark',
  'micromark-core-commonmark',
  'micromark-extension-gfm',
  'micromark-extension-gfm-autolink-literal',
  'micromark-extension-gfm-footnote',
  'micromark-extension-gfm-strikethrough',
  'micromark-extension-gfm-table',
  'micromark-extension-gfm-task-list-item',
  'micromark-factory-destination',
  'micromark-factory-label',
  'micromark-factory-space',
  'micromark-factory-title',
  'micromark-factory-whitespace',
  'micromark-util-character',
  'micromark-util-chunked',
  'micromark-util-classify-character',
  'micromark-util-combine-extensions',
  'micromark-util-decode-numeric-character-reference',
  'micromark-util-decode-string',
  'micromark-util-edit-map',
  'micromark-util-html-tag-name',
  'micromark-util-normalize-identifier',
  'micromark-util-resolve-all',
  'micromark-util-sanitize-uri',
  'micromark-util-subtokenize',
  'property-information',
  'react-markdown',
  'rehype-highlight',
  'remark-gfm',
  'remark-parse',
  'remark-rehype',
  'space-separated-tokens',
  'style-to-object',
  'trim-lines',
  'trough',
  'unified',
  'unist-util-is',
  'unist-util-position',
  'unist-util-stringify-position',
  'unist-util-visit',
  'unist-util-visit-parents',
  'vfile',
  'vfile-message',
  // The task description editor (TipTap on ProseMirror), in its own lazy chunk.
  '@floating-ui/core',
  '@floating-ui/dom',
  '@floating-ui/utils',
  '@tiptap/core',
  '@tiptap/extension-blockquote',
  '@tiptap/extension-bold',
  '@tiptap/extension-bubble-menu',
  '@tiptap/extension-code',
  '@tiptap/extension-code-block',
  '@tiptap/extension-code-block-lowlight',
  '@tiptap/extension-document',
  '@tiptap/extension-floating-menu',
  '@tiptap/extension-hard-break',
  '@tiptap/extension-heading',
  '@tiptap/extension-horizontal-rule',
  '@tiptap/extension-image',
  '@tiptap/extension-italic',
  '@tiptap/extension-link',
  '@tiptap/extension-list',
  '@tiptap/extension-paragraph',
  '@tiptap/extension-strike',
  '@tiptap/extension-table',
  '@tiptap/extension-text',
  '@tiptap/extension-underline',
  '@tiptap/extensions',
  '@tiptap/markdown',
  '@tiptap/pm',
  '@tiptap/react',
  '@tiptap/starter-kit',
  'fast-equals',
  'linkifyjs',
  'marked',
  'orderedmap',
  'prosemirror-commands',
  'prosemirror-dropcursor',
  'prosemirror-gapcursor',
  'prosemirror-history',
  'prosemirror-keymap',
  'prosemirror-model',
  'prosemirror-schema-list',
  'prosemirror-state',
  'prosemirror-tables',
  'prosemirror-transform',
  'prosemirror-view',
  'rope-sequence',
  'use-sync-external-store',
  'w3c-keyname',
  // The whiteboard (Excalidraw), in its own lazy chunk.
  '@babel/runtime',
  '@braintree/sanitize-url',
  '@excalidraw/excalidraw',
  '@excalidraw/laser-pointer',
  '@floating-ui/react-dom',
  '@radix-ui/primitive',
  '@radix-ui/react-arrow',
  '@radix-ui/react-collection',
  '@radix-ui/react-compose-refs',
  '@radix-ui/react-context',
  '@radix-ui/react-direction',
  '@radix-ui/react-dismissable-layer',
  '@radix-ui/react-focus-guards',
  '@radix-ui/react-focus-scope',
  '@radix-ui/react-id',
  '@radix-ui/react-popover',
  '@radix-ui/react-popper',
  '@radix-ui/react-portal',
  '@radix-ui/react-presence',
  '@radix-ui/react-primitive',
  '@radix-ui/react-roving-focus',
  '@radix-ui/react-slot',
  '@radix-ui/react-tabs',
  '@radix-ui/react-use-callback-ref',
  '@radix-ui/react-use-controllable-state',
  '@radix-ui/react-use-escape-keydown',
  '@radix-ui/react-use-layout-effect',
  '@radix-ui/react-use-size',
  'aria-hidden',
  'browser-fs-access',
  'canvas-roundrect-polyfill',
  'clsx',
  'crc-32',
  'es6-promise-pool',
  'fractional-indexing',
  'fuzzy',
  'get-nonce',
  'hachure-fill',
  'image-blob-reduce',
  'jotai',
  'jotai-scope',
  'lodash.debounce',
  'lodash.throttle',
  'nanoid',
  'open-color',
  'pako',
  'path-data-parser',
  'perfect-freehand',
  'pica',
  'png-chunk-text',
  'png-chunks-encode',
  'png-chunks-extract',
  'points-on-curve',
  'points-on-path',
  'react-remove-scroll',
  'react-remove-scroll-bar',
  'react-style-singleton',
  'roughjs',
  'sliced',
  'tunnel-rat',
  'use-callback-ref',
  'use-sidecar',
  'zustand',
]

/**
 * The package a bundled module comes from: the last `node_modules/<name>` (or
 * `node_modules/@scope/<name>`) in its path, or undefined for our own code and virtual modules.
 */
export function packageOf(id: string): string | undefined {
  const all = id.replaceAll('\\', '/').match(/node_modules\/(?:@[^/]+\/)?[^/]+/g)
  return all?.at(-1)?.slice('node_modules/'.length)
}

/** The package's own license file, wherever it keeps it (LICENSE, LICENSE.md, LICENSE.txt…). */
export function findLicenseFile(root: string, pkg: string): string | undefined {
  const dir = join(root, 'node_modules', pkg)
  if (!existsSync(dir)) return undefined
  const name = readdirSync(dir).find((f) => /^(licen[cs]e|copying)([.-]|$)/i.test(f))
  return name ? join(dir, name) : undefined
}

/** MIT packages published without their license file: who holds the copyright, from the license in their repository. */
const NO_FILE: [pkg: RegExp, holder: string][] = [
  [/^@excalidraw\/excalidraw$/, 'Copyright (c) 2020 Excalidraw'],
  [/^@radix-ui\//, 'Copyright (c) 2022 WorkOS'],
]
const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`

/** The text of a package's license, or undefined when neither its files nor NO_FILE have it. */
export function licenseText(root: string, pkg: string): string | undefined {
  const file = findLicenseFile(root, pkg)
  if (file) return readFileSync(file, 'utf8').trim()
  const holder = NO_FILE.find(([name]) => name.test(pkg))?.[1]
  return holder && `MIT License\n\n${holder}\n\n${MIT}`
}

const NOTICE = `Copyright 2026 Pablo Gil Diaz (envyx10)

Focus/Space is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public
License, version 3, as published by the Free Software Foundation. It comes WITHOUT ANY WARRANTY; without even the implied
warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. The name and logo are not covered: see TRADEMARK.md.
Source code: https://github.com/envyx10/focus-space`

export function buildLicensesText(root: string): string {
  const rule = '='.repeat(72)
  const parts = [
    'Focus/Space. Licenses of the code and of what it contains.\nFocus/Space. Licencias del código y de lo que contiene.',
    // The AGPL's own text names no author, so the notice goes above it.
    `${rule}\nFocus/Space (source code)\n${rule}\n\n${NOTICE}\n\n${readFileSync(join(root, 'LICENSE'), 'utf8').trim()}`,
  ]
  for (const pkg of RUNTIME_PACKAGES) {
    const text = licenseText(root, pkg)
    if (!text) throw new Error(`licenses: no license text found for ${pkg}`)
    const version = (JSON.parse(readFileSync(join(root, 'node_modules', pkg, 'package.json'), 'utf8')) as { version: string }).version
    parts.push(`${rule}\n${pkg} ${version}\n${rule}\n\n${text}`)
  }
  parts.push(
    `${rule}\nWhiteboard typefaces, served by the app\n${rule}\n\n${readFileSync(join(root, 'src/features/board/fonts-licenses.txt'), 'utf8').trim()}`,
    `${rule}\nSounds, typefaces and the rest\n${rule}\n\nSounds: CC0 1.0 (public domain), listed one by one in public/sounds/CREDITS.md.\nFull picture: THIRD_PARTY_LICENSES.md and README.md in https://github.com/envyx10/focus-space`,
  )
  return parts.join('\n\n') + '\n'
}

export function licensesPlugin(): Plugin {
  let root = process.cwd()
  return {
    name: 'focus-space-licenses',
    apply: 'build',
    configResolved(config) {
      root = config.root
    },
    generateBundle(_, bundle) {
      const listed = new Set(RUNTIME_PACKAGES)
      const missing = new Set<string>()
      for (const out of Object.values(bundle)) {
        if (out.type !== 'chunk') continue
        for (const id of out.moduleIds) {
          const pkg = packageOf(id)
          if (pkg && !listed.has(pkg)) missing.add(pkg)
        }
      }
      if (missing.size) {
        this.error(
          `licenses: the bundle includes packages missing from RUNTIME_PACKAGES: ${[...missing].sort().join(', ')}. ` +
            'Add them to licenses-plugin.ts and THIRD_PARTY_LICENSES.md.',
        )
      }
      this.emitFile({ type: 'asset', fileName: 'licenses.txt', source: buildLicensesText(root) })
    },
  }
}

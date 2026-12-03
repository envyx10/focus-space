import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})

// jsdom has no layout: ProseMirror (the description editor) measures text ranges to place the cursor and menus.
const noRects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList
const zeroRect = () => new DOMRect(0, 0, 0, 0)
if (!Range.prototype.getClientRects) Range.prototype.getClientRects = noRects
if (!Range.prototype.getBoundingClientRect) Range.prototype.getBoundingClientRect = zeroRect

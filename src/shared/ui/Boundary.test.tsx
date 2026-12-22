import { render, screen } from '@testing-library/react'
import { lazy, Suspense } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Boundary from './Boundary'

// React reports the failure to the console as well.
beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => vi.restoreAllMocks())

/** A piece whose file is gone: an old tab after a deploy. */
const Gone = lazy(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module')))

it('a part that cannot be loaded offers a reload and leaves the rest of the app standing', async () => {
  render(
    <main>
      <h1>El resto</h1>
      <Boundary>
        <Suspense fallback={null}>
          <Gone />
        </Suspense>
      </Boundary>
    </main>,
  )
  expect(await screen.findByRole('button', { name: 'Recargar' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'El resto' })).toBeInTheDocument()
})

it('something decorative just goes', async () => {
  const { container } = render(
    <Boundary fallback={null}>
      <Suspense fallback={<i />}>
        <Gone />
      </Suspense>
    </Boundary>,
  )
  await vi.waitFor(() => expect(container).toBeEmptyDOMElement())
})

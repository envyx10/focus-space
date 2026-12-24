import { expect, it, vi } from 'vitest'
import { watchInstall } from '../landing/src/installPrompt'

/** The browser's offer to install, as Chrome and Edge send it. */
function offer() {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(async () => {}) })
  return event
}

it('has nothing to ask until the browser offers to install', async () => {
  const install = watchInstall(new EventTarget())
  expect(install.get()).toBe('no')
  await install.ask()
  expect(install.get()).toBe('no')
})

it('asks with the browser\'s own dialog, once', async () => {
  const window = new EventTarget()
  const install = watchInstall(window)
  const seen = vi.fn()
  install.subscribe(seen)
  const event = offer()
  window.dispatchEvent(event)
  expect(install.get()).toBe('ready')
  expect(event.defaultPrevented).toBe(true)
  await install.ask()
  await install.ask()
  expect(event.prompt).toHaveBeenCalledTimes(1)
  // Dismissed, the event is spent: the page goes back to the steps in the browser's menu.
  expect(install.get()).toBe('no')
  expect(seen).toHaveBeenCalledTimes(2)
})

it('while the dialog is open the page still offers it, and an install asked for here is told apart from one made in the browser\'s menu', async () => {
  const window = new EventTarget()
  const here = vi.fn()
  const install = watchInstall(window, false, here)
  // from the browser's own menu: nothing to do here
  window.dispatchEvent(new Event('appinstalled'))
  expect(here).not.toHaveBeenCalled()
  let answer = () => {}
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(() => new Promise<void>((done) => (answer = done))) })
  window.dispatchEvent(event)
  const asking = install.ask()
  expect(install.get()).toBe('ready')
  window.dispatchEvent(new Event('appinstalled'))
  answer()
  await asking
  expect(install.get()).toBe('installed')
  expect(here).toHaveBeenCalledOnce()
})

it('knows when it is installed, now or from before', () => {
  const window = new EventTarget()
  const install = watchInstall(window)
  window.dispatchEvent(offer())
  window.dispatchEvent(new Event('appinstalled'))
  expect(install.get()).toBe('installed')
  expect(watchInstall(new EventTarget(), true).get()).toBe('installed')
})

it('stops telling who no longer listens', () => {
  const window = new EventTarget()
  const install = watchInstall(window)
  const seen = vi.fn()
  install.subscribe(seen)()
  window.dispatchEvent(offer())
  expect(seen).not.toHaveBeenCalled()
})

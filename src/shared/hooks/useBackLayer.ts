import { useEffect } from 'react'
import { useLatest } from '@/shared/hooks/useLatest'

type Layer = { close: () => void; leaving: boolean }

// The layers open now, bottom to top, and how many history entries stand for them.
const layers: Layer[] = []
let entries = 0
// Our own history.go() also fires popstate: that many are not the user going back.
let ours = 0
let scheduled = false
let listening = false

const open = () => layers.filter((l) => !l.leaving).length

/** One history entry per open layer: pushed or taken back once the open ones have settled (StrictMode opens twice). */
function settle(): void {
  if (scheduled) return
  scheduled = true
  queueMicrotask(() => {
    scheduled = false
    // Our own step back is still on its way (it is asynchronous): pushing now would land under it. Its popstate settles again.
    if (ours > 0) return
    const want = open()
    for (; entries < want; entries++) history.pushState({ layer: entries + 1 }, '')
    if (entries > want) {
      ours++
      history.go(want - entries)
      entries = want
    }
  })
}

/** How many of our entries the browser stands on top of: each one carries its number. */
const here = (): number => Number((history.state as { layer?: unknown } | null)?.layer) || 0

function onPop(): void {
  if (ours > 0) {
    ours--
    return settle()
  }
  const at = here()
  // Forward, onto the entry of a layer that is closed: there is nothing to show for it, so back again.
  if (at > entries) {
    ours++
    return history.go(entries - at)
  }
  // Somebody else's step (the sign-in page closing) that left us where we were: no layer of ours was popped.
  const closing: Layer[] = []
  for (; entries > at; entries--) {
    const top = layers.findLast((l) => !l.leaving)
    if (!top) continue
    top.leaving = true
    closing.push(top)
  }
  for (const top of closing) top.close()
  if (!closing.length) return
  // A layer may refuse to close (a whiteboard that could not be stored asks twice): then it gets its entry back.
  setTimeout(() => {
    const kept = closing.filter((top) => layers.includes(top))
    for (const top of kept) top.leaving = false
    if (kept.length) settle()
  })
}

function listen(): void {
  if (listening) return
  listening = true
  addEventListener('popstate', onPop)
}

// A reload with layers open comes back on their last entry with none of them open: those entries are stepped out of,
// or each would be a Back that does nothing. Once the page has loaded: a step asked for before that is ignored.
function stepOut(): void {
  if (here() <= entries) return
  listen()
  ours++
  history.go(entries - here())
}
if (typeof history !== 'undefined' && here() > 0) {
  if (document.readyState === 'complete') setTimeout(stepOut)
  else addEventListener('load', () => setTimeout(stepOut), { once: true })
}

/**
 * While `isOpen`, the layer (a sheet, a full-screen view, the whiteboard) owns one entry in the browser's history, so the
 * Back button or gesture closes it instead of leaving the app. Closing it any other way takes the entry away again.
 */
export function useBackLayer(isOpen: boolean, onClose: () => void): void {
  const close = useLatest(onClose)
  useEffect(() => {
    if (!isOpen) return
    listen()
    const layer: Layer = { close: () => close.current(), leaving: false }
    layers.push(layer)
    settle()
    return () => {
      layers.splice(layers.indexOf(layer), 1)
      settle()
    }
  }, [isOpen, close])
}

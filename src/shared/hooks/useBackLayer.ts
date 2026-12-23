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

function onPop(): void {
  if (ours > 0) {
    ours--
    return settle()
  }
  if (entries === 0) return
  entries--
  const top = layers.findLast((l) => !l.leaving)
  if (!top) return
  top.leaving = true
  top.close()
  // A layer may refuse to close (a whiteboard that could not be stored asks twice): then it gets its entry back.
  setTimeout(() => {
    if (!layers.includes(top)) return
    top.leaving = false
    settle()
  })
}

/**
 * While `isOpen`, the layer (a sheet, a full-screen view, the whiteboard) owns one entry in the browser's history, so the
 * Back button or gesture closes it instead of leaving the app. Closing it any other way takes the entry away again.
 */
export function useBackLayer(isOpen: boolean, onClose: () => void): void {
  const close = useLatest(onClose)
  useEffect(() => {
    if (!isOpen) return
    if (!listening) {
      listening = true
      addEventListener('popstate', onPop)
    }
    const layer: Layer = { close: () => close.current(), leaving: false }
    layers.push(layer)
    settle()
    return () => {
      layers.splice(layers.indexOf(layer), 1)
      settle()
    }
  }, [isOpen, close])
}

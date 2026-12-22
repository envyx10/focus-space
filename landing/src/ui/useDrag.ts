import { useCallback, useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'

const STEP = 24
const EDGE = 8
/** The desk's taskbar: nothing hides behind it. */
const BAR = 44

/**
 * Moves a window around the desk by its handle, with a mouse, a finger or the arrow keys, and never past the desk's
 * edges, also when the desk changes size. The handle is the only place where a finger doesn't scroll the page.
 */
export function useDrag(desk: RefObject<HTMLElement | null>, onUse?: () => void) {
  const win = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState({ x: 0, y: 0 })
  const from = useRef<{ x: number; y: number } | null>(null)

  const clamp = useCallback(
    (x: number, y: number) => {
      const [d, w] = [desk.current, win.current]
      if (!d || !w) return { x, y }
      const within = (v: number, start: number, size: number, room: number) => Math.max(EDGE - start, Math.min(room - EDGE - size - start, v))
      return { x: within(x, w.offsetLeft, w.offsetWidth, d.clientWidth), y: within(y, w.offsetTop, w.offsetHeight, d.clientHeight - BAR) }
    },
    [desk],
  )

  useEffect(() => {
    if (!desk.current) return
    const ro = new ResizeObserver(() => setAt((p) => clamp(p.x, p.y)))
    ro.observe(desk.current)
    // The window's own size follows the desk's scale.
    if (win.current) ro.observe(win.current)
    return () => ro.disconnect()
  }, [desk, clamp])

  const end = () => (from.current = null)
  return {
    win,
    style: { transform: `translate(${at.x}px, ${at.y}px)` },
    handle: {
      tabIndex: 0,
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        if (e.button !== 0 || (e.target as Element).closest('button')) return
        e.currentTarget.setPointerCapture(e.pointerId)
        from.current = { x: e.clientX - at.x, y: e.clientY - at.y }
        onUse?.()
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (from.current) setAt(clamp(e.clientX - from.current.x, e.clientY - from.current.y))
      },
      // With text selected on the page, the browser would drag that text instead.
      onDragStart: (e: DragEvent<HTMLElement>) => e.preventDefault(),
      onPointerUp: end,
      onPointerCancel: end,
      onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
        if (e.target !== e.currentTarget || e.ctrlKey || e.altKey || e.metaKey) return
        const by = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[e.key]
        if (!by) return
        e.preventDefault()
        onUse?.()
        setAt((p) => clamp(p.x + by[0], p.y + by[1]))
      },
    },
  }
}

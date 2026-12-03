import { useEffect, useRef } from 'react'

type Flake = { x: number; y: number; r: number; vy: number; drift: number; phase: number; a: number }

const COUNT = 70

const spawn = (w: number, h: number, anywhere: boolean): Flake => ({
  x: Math.random() * w,
  y: anywhere ? Math.random() * h : -10,
  r: 1 + Math.random() * 2.2,
  vy: 18 + Math.random() * 34,
  drift: 8 + Math.random() * 14,
  phase: Math.random() * Math.PI * 2,
  a: 0.3 + Math.random() * 0.5,
})

/** A few soft snowflakes falling behind the content. Pointer-transparent, paused while the tab is hidden. */
export default function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    // Reduced motion: no falling snow at all.
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    if (reduce.matches) return

    let w = 0
    let h = 0
    let flakes: Flake[] = []
    let raf = 0
    let last = 0

    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      w = innerWidth
      h = innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      flakes = Array.from({ length: COUNT }, () => spawn(w, h, true))
    }

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000 || 0, 0.05)
      last = now
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#fff'
      for (const f of flakes) {
        f.y += f.vy * dt
        f.phase += dt * 0.8
        f.x += Math.sin(f.phase) * f.drift * dt
        if (f.y > h + 10) Object.assign(f, spawn(w, h, false))
        ctx.globalAlpha = f.a
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }

    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }

    resize()
    last = performance.now()
    raf = requestAnimationFrame(frame)
    addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }}
    />
  )
}

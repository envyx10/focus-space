import { useEffect, useRef } from 'react'

type Flake = {
  x: number
  y: number
  r: number
  vy: number
  drift: number
  phase: number
  a: number
  crystal: boolean
  rot: number
  spin: number
}

const COUNT = 60

const spawn = (w: number, h: number, anywhere: boolean): Flake => {
  // most flakes are six-armed crystals; a few small round ones add depth
  const crystal = Math.random() < 0.75
  return {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -14,
    r: crystal ? 4 + Math.random() * 6 : 1 + Math.random() * 1.6,
    vy: 18 + Math.random() * 34,
    drift: 8 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    a: crystal ? 0.6 + Math.random() * 0.35 : 0.4 + Math.random() * 0.4,
    crystal,
    rot: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.8,
  }
}

/** A six-armed snow crystal at the origin: each arm has two small side branches. */
function drawCrystal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.lineWidth = Math.max(0.8, r * 0.16)
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.moveTo(0, 0)
    ctx.lineTo(r, 0)
    for (const at of [0.45, 0.72]) {
      const bx = r * at
      const bl = r * (at === 0.45 ? 0.32 : 0.22)
      ctx.moveTo(bx, 0)
      ctx.lineTo(bx + bl * 0.6, bl)
      ctx.moveTo(bx, 0)
      ctx.lineTo(bx + bl * 0.6, -bl)
    }
  }
  ctx.stroke()
}

// room around a flake for its halo
const PAD = 4

/**
 * Each flake shape is drawn once, halo included, into a small canvas, and every frame only copies it: a shadowBlur
 * per flake per frame is one of the costliest things a canvas does. Sizes are rounded to half a pixel so a few dozen
 * sprites cover every flake.
 */
function makeSprites(dpr: number) {
  const cache = new Map<string, HTMLCanvasElement>()
  return (crystal: boolean, r: number) => {
    const size = Math.round(r * 2) / 2
    const key = `${crystal ? 'c' : 'd'}${size}`
    let sprite = cache.get(key)
    if (!sprite) {
      sprite = document.createElement('canvas')
      const half = size + PAD
      sprite.width = sprite.height = Math.ceil(half * 2 * dpr)
      const c = sprite.getContext('2d')
      if (c) {
        c.scale(dpr, dpr)
        c.translate(half, half)
        c.fillStyle = '#fff'
        c.strokeStyle = '#fff'
        c.lineCap = 'round'
        // a faint cool halo keeps the white readable on light themes too
        c.shadowColor = 'rgba(90, 130, 180, 0.55)'
        c.shadowBlur = 3 * dpr
        if (crystal) drawCrystal(c, size)
        else {
          c.beginPath()
          c.arc(0, 0, size, 0, Math.PI * 2)
          c.fill()
        }
      }
      cache.set(key, sprite)
    }
    return sprite
  }
}

/**
 * A few soft snowflakes falling behind the content. Pointer-transparent, paused while the tab is hidden. `layer` is its
 * z-index: 0 behind the desktop regions (positioned at z 1); the phone shell passes -1 so it also stays under the bars
 * that aren't positioned (tab bar, mini timer), inside the shell's own stacking context.
 */
export default function Snow({ layer = 0 }: { layer?: number }) {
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
    let sprite = makeSprites(1)

    let dpr = 1
    const resize = () => {
      // A zero-sized window (minimized, a collapsed frame) keeps the last size: wrapping into 0 would turn every x into NaN.
      if (!innerWidth || !innerHeight) return
      dpr = Math.min(devicePixelRatio || 1, 2)
      w = innerWidth
      h = innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sprite = makeSprites(dpr)
      // Spawn once; later resizes (rotation, the phone's address bar) keep the flakes where they are, wrapped into the new width.
      if (!flakes.length) flakes = Array.from({ length: COUNT }, () => spawn(w, h, true))
      else for (const f of flakes) f.x = ((f.x % w) + w) % w
    }

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000 || 0, 0.05)
      last = now
      ctx.clearRect(0, 0, w, h)
      for (const f of flakes) {
        f.y += f.vy * dt
        f.phase += dt * 0.8
        f.x += Math.sin(f.phase) * f.drift * dt
        f.rot += f.spin * dt
        if (f.y > h + 12) Object.assign(f, spawn(w, h, false))
        ctx.globalAlpha = f.a
        const img = sprite(f.crystal, f.r)
        const half = img.width / dpr / 2
        if (f.crystal) {
          ctx.save()
          ctx.translate(f.x, f.y)
          ctx.rotate(f.rot)
          ctx.drawImage(img, -half, -half, half * 2, half * 2)
          ctx.restore()
        } else {
          ctx.drawImage(img, f.x - half, f.y - half, half * 2, half * 2)
        }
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
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: layer }}
    />
  )
}

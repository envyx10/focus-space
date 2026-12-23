import { useEffect, useRef } from 'react'
import { useLatest } from '@/shared/hooks/useLatest'
import { useSceneCovered } from './cover'
import { frameDue } from './frameGate'
import {
  BIN,
  type Drift,
  type Gust,
  MASK_STEP,
  type Obstacle,
  SNOWFALL,
  deposit,
  makeDrift,
  normalAt,
  reflect,
  settle,
  solidAt,
  surfaceAt,
  windAt,
} from './snowPhysics'

type Kind = 'crystal' | 'dot' | 'far'
/** The crystal's habit: a fern-like dendrite, a hexagonal plate with stubby arms, or a plain six-pointed star. */
type Form = 0 | 1 | 2

type Flake = {
  x: number
  y: number
  vx: number
  vy: number
  /** depth, 0.2 (far, small, slow, soft) to 1 (near, the plane of the page): only near flakes settle on its lines */
  z: number
  r: number
  kind: Kind
  form: Form
  /** speed it falls at in still air */
  term: number
  /** sideways flutter of a tumbling flake, px/s, and how fast it swings */
  flutter: number
  freq: number
  phase: number
  a: number
  /** 0 to 1: how much of it shows, eased so a thinning snowfall fades flakes out instead of dropping them */
  vis: number
  rot: number
  spin: number
}

/** Flakes at least this near fall on the page's plane: they can land on its lines. Farther ones pass behind. */
const NEAR = 0.62
/** Share of near flakes a line catches as they cross it. */
const CATCH = 0.3

/** A crumb of a flake that broke against something: it falls under gravity, bounces and fades. */
type Shard = { x: number; y: number; vx: number; vy: number; r: number; life: number; a: number }
const GRAVITY = 260
const MAX_SHARDS = 500

/** What near flakes break against: big text marked `data-snow-hit="glyph"` (its letters' own shapes), anything else marked `data-snow-hit`, and the controls. */
const HITS = '[data-snow-hit], button, [role="slider"], input'

/**
 * The ink of an element's text, one cell per MASK_STEP px: the text is drawn again with the element's own font, scaled
 * to its box. CSS centres the font's ascent plus descent in the line's height, so the baseline sits half the leftover
 * below the top, plus the ascent (an inline box has no leftover; a flex item with a tight line-height has a negative one).
 */
function glyphMask(el: Element, r: DOMRect): Obstacle | null {
  const text = el.textContent ?? ''
  const mw = Math.ceil(r.width / MASK_STEP)
  const mh = Math.ceil(r.height / MASK_STEP)
  if (!text.trim() || !mw || !mh) return null
  const c = document.createElement('canvas')
  c.width = mw
  c.height = mh
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return null
  const cs = getComputedStyle(el)
  g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
  if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing
  const m = g.measureText(text)
  if (!m.width) return null
  // computed sizes ignore the page's zoom; the box doesn't: scaling to the box absorbs it
  const k = mw / m.width
  g.scale(k, k)
  const ascent = m.fontBoundingBoxAscent
  g.fillText(text, 0, (mh / k - ascent - m.fontBoundingBoxDescent) / 2 + ascent)
  const px = g.getImageData(0, 0, mw, mh).data
  const mask = new Uint8Array(mw * mh)
  for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3] > 100 ? 1 : 0
  return { l: r.left, t: r.top, r: r.right, b: r.bottom, mask, mw }
}

function spawn(w: number, h: number, anywhere: boolean): Flake {
  // more far flakes than near ones, as in a real snowfall seen in depth
  const z = 0.2 + 0.8 * Math.random() ** 1.4
  const kind: Kind = z < 0.45 ? 'far' : Math.random() < 0.7 ? 'crystal' : 'dot'
  const vary = 0.8 + Math.random() * 0.4
  // near crystals stay small: big bright ones crossing the labels read as clutter, not snow
  const r = kind === 'crystal' ? (2.6 + 5.4 * z) * vary : (0.8 + 2.2 * z) * vary
  // a branched crystal catches more air than a pellet of the same size
  const term = (14 + 46 * z) * (kind === 'crystal' ? 0.85 : 1.1)
  return {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -14,
    vx: 0,
    vy: term,
    z,
    r,
    kind,
    form: Math.floor(Math.random() * 3) as Form,
    term,
    flutter: (kind === 'crystal' ? 10 + Math.random() * 14 : 3 + Math.random() * 5) * z,
    freq: 0.6 + Math.random() * 1.2,
    phase: Math.random() * Math.PI * 2,
    a: 0.25 + 0.55 * z,
    vis: 1,
    rot: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.8,
  }
}

/** A six-armed snow crystal at the origin, in one of three habits. */
function drawCrystal(ctx: CanvasRenderingContext2D, r: number, form: Form) {
  ctx.lineWidth = Math.max(0.7, r * 0.13)
  ctx.beginPath()
  if (form === 1) {
    // plate: a small hexagon with short arms through its corners
    const p = r * 0.42
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI) / 3
      if (i) ctx.lineTo(Math.cos(a) * p, Math.sin(a) * p)
      else ctx.moveTo(p, 0)
    }
  }
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.moveTo(0, 0)
    ctx.lineTo(r, 0)
    // the dendrite branches twice along each arm; the plate once, near the tip; the star not at all
    const branches = form === 0 ? [0.45, 0.72] : form === 1 ? [0.7] : []
    for (const at of branches) {
      const bx = r * at
      const bl = r * (at === 0.45 ? 0.32 : 0.22)
      ctx.moveTo(bx, 0)
      ctx.lineTo(bx + bl * 0.6, bl)
      ctx.moveTo(bx, 0)
      ctx.lineTo(bx + bl * 0.6, -bl)
    }
  }
  ctx.stroke()
  if (form === 2) {
    // the star's arms end in a bead of rime
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3)
      ctx.beginPath()
      ctx.arc(r, 0, Math.max(0.6, r * 0.12), 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

// room around a flake for its halo
const PAD = 4
// a faint cool halo keeps the white readable on light themes too
const HALO = 'rgba(90, 130, 180, 0.55)'

/**
 * Each flake shape is drawn once, halo included, into a small canvas, and every frame only copies it: a shadowBlur
 * per flake per frame is one of the costliest things a canvas does. Sizes are rounded to half a pixel so a few dozen
 * sprites cover every flake.
 */
function makeSprites(dpr: number) {
  const cache = new Map<string, HTMLCanvasElement>()
  return (kind: Kind, r: number, form: Form = 0) => {
    const size = Math.round(r * 2) / 2
    const key = `${kind}${form}${size}`
    let sprite = cache.get(key)
    if (!sprite) {
      sprite = document.createElement('canvas')
      const half = size + PAD
      sprite.width = sprite.height = Math.ceil(half * 2 * dpr)
      const c = sprite.getContext('2d')
      if (c) {
        c.scale(dpr, dpr)
        c.translate(half, half)
        if (kind === 'far') {
          // out of focus: a soft blob with no edge
          const g = c.createRadialGradient(0, 0, 0, 0, 0, size + 2)
          g.addColorStop(0, 'rgba(255,255,255,1)')
          g.addColorStop(0.5, 'rgba(255,255,255,.6)')
          g.addColorStop(1, 'rgba(255,255,255,0)')
          c.fillStyle = g
          c.beginPath()
          c.arc(0, 0, size + 2, 0, Math.PI * 2)
          c.fill()
        } else {
          c.fillStyle = '#fff'
          c.strokeStyle = '#fff'
          c.lineCap = 'round'
          c.shadowColor = HALO
          c.shadowBlur = 3 * dpr
          if (kind === 'crystal') drawCrystal(c, size, form)
          else {
            c.beginPath()
            c.arc(0, 0, size, 0, Math.PI * 2)
            c.fill()
          }
        }
      }
      cache.set(key, sprite)
    }
    return sprite
  }
}

/** Share of the snowfall left while a focus session runs: a few flakes keep the season without pulling the eye. */
const HUSH = 0.35
/** Seconds the snowfall takes to thin out or come back, and each flake takes to fade. */
const HUSH_TIME = 3
const FADE_TIME = 1.2

/** Fewer flakes on a phone, more on a large screen: about the same density everywhere. */
const countFor = (w: number, h: number) => Math.round(Math.min(140, Math.max(40, (w * h) / 14000)))

/**
 * Snow falling in depth behind the content: wind with gusts, flakes that flutter and a pointer that stirs the air. Near
 * flakes break into bouncing crumbs against the clock's digits and the controls, and settle on the lines marked
 * `data-snow` (along their top), where they heap up, slide off when too steep and slowly melt. Pointer-transparent, paused
 * while the tab is hidden or a view covers the whole app (the notes full screen, the whiteboard): it asks for no frames then.
 * `layer` is its z-index: 0 behind the desktop regions (positioned at z 1); the phone shell passes -1 so it also stays
 * under the bars that aren't positioned (tab bar, mini timer), inside the shell's own stacking context.
 * `quiet` (a focus session running) thins the snowfall out gently, and it comes back when the session ends.
 */
export default function Snow({ layer = 0, quiet = false }: { layer?: number; quiet?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const quietRef = useLatest(quiet)
  // Under a view that covers the whole app nobody sees it: it stops where it is and goes on from there.
  const covered = useSceneCovered()
  const coveredRef = useLatest(covered)
  const wake = useRef<(() => void) | null>(null)
  useEffect(() => wake.current?.(), [covered])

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
    let dpr = 1
    let sprite = makeSprites(1)
    let obstacles: Obstacle[] = []
    const glyphs = new WeakMap<Element, { key: string; o: Obstacle | null }>()
    const shards: Shard[] = []

    /** A flake that hit something breaks into crumbs that bounce off the surface it hit. */
    const shatter = (f: Flake, o: Obstacle, fromX: number, fromY: number) => {
      // walk back along the flake's path to the point where it met the surface
      let ax = fromX
      let ay = fromY
      let bx = f.x
      let by = f.y
      for (let i = 0; i < 5; i++) {
        const mx = (ax + bx) / 2
        const my = (ay + by) / 2
        if (solidAt(o, mx, my)) {
          bx = mx
          by = my
        } else {
          ax = mx
          ay = my
        }
      }
      const vx = f.x - fromX
      const vy = f.y - fromY
      const speed = Math.hypot(vx, vy) || 1
      const [nx, ny] = normalAt(o, ax, ay) ?? [-vx / speed, -vy / speed]
      const n = Math.round((f.kind === 'crystal' ? 4 : 2) + Math.random() * 4)
      for (let i = 0; i < n && shards.length < MAX_SHARDS; i++) {
        const [rx, ry] = reflect(f.vx, f.vy, nx, ny, 0.25 + Math.random() * 0.25, 0.6)
        const kick = 25 + Math.random() * 55
        const side = (Math.random() - 0.5) * 90
        shards.push({
          x: ax + nx * 1.5,
          y: ay + ny * 1.5,
          vx: rx + nx * kick - ny * side,
          vy: ry + ny * kick + nx * side,
          r: Math.max(0.5, (f.kind === 'crystal' ? f.r * 0.22 : f.r * 0.6) * (0.5 + Math.random() * 0.7)),
          life: 0.7 + Math.random() * 0.9,
          a: f.a,
        })
      }
    }

    // the lines snow settles on, by element
    const drifts = new Map<Element, Drift & { width: number }>()
    const place = (key: Element, left: number, width: number, y: number) => {
      const d = drifts.get(key)
      // a line that moved sideways or changed length starts clean; one that only moved up or down keeps its snow
      if (d && Math.abs(d.left - left) < 1 && Math.abs(d.width - width) < 1) d.y = y
      else drifts.set(key, { ...makeDrift(left, width, y), width })
    }
    const findLines = () => {
      const seen = new Set<Element>()
      for (const el of document.querySelectorAll('[data-snow]')) {
        const r = el.getBoundingClientRect()
        if (!r.width || !r.height) continue
        place(el, r.left, r.width, r.top)
        seen.add(el)
      }
      for (const k of drifts.keys()) if (!seen.has(k)) drifts.delete(k)

      // a glyph mask is redrawn only when its text, font or box changes (the countdown's seconds, a new typeface)
      const next: Obstacle[] = []
      for (const el of document.querySelectorAll(HITS)) {
        const r = el.getBoundingClientRect()
        if (r.width < 6 || r.height < 6 || r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) continue
        if (el.closest('[inert], .xmas-tree') || el.querySelector('[data-snow-hit]')) continue
        if (el.getAttribute('data-snow-hit') !== 'glyph') {
          next.push({ l: r.left, t: r.top, r: r.right, b: r.bottom, mask: null, mw: 0 })
          continue
        }
        const key = `${el.textContent}|${getComputedStyle(el).font}|${r.left},${r.top},${r.width},${r.height}`
        let cached = glyphs.get(el)
        if (cached?.key !== key) {
          cached = { key, o: glyphMask(el, r) }
          glyphs.set(el, cached)
        }
        if (cached.o) next.push(cached.o)
      }
      obstacles = next
    }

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
      // Later resizes (rotation, the phone's address bar) keep the flakes where they are, wrapped into the new width.
      for (const f of flakes) f.x = ((f.x % w) + w) % w
      const n = countFor(w, h)
      while (flakes.length < n) flakes.push(spawn(w, h, true))
      flakes.length = n
      findLines()
    }

    // The pointer stirs the air: its recent velocity, which dies away once it stops.
    let px = -1e4
    let py = -1e4
    let pvx = 0
    let pvy = 0
    let pt = 0
    const onPointer = (e: PointerEvent) => {
      const now = performance.now()
      const dt = (now - pt) / 1000
      if (dt > 0 && dt < 0.1) {
        pvx = pvx * 0.5 + Math.max(-1500, Math.min(1500, (e.clientX - px) / dt)) * 0.5
        pvy = pvy * 0.5 + Math.max(-1500, Math.min(1500, (e.clientY - py) / dt)) * 0.5
      }
      px = e.clientX
      py = e.clientY
      pt = now
    }
    const onLeave = () => {
      px = py = -1e4
    }

    let t = 0
    let gust: Gust | null = null
    let nextGust = 4 + Math.random() * 8
    let sinceLines = 0
    // how much of the snowfall shows, eased toward HUSH while focusing and back to 1 after
    let density = quietRef.current ? HUSH : 1

    const frame = (now: number) => {
      // 30 pictures a second, like the sphere: everything below moves by the time gone, so it falls as fast
      if (!frameDue(now - last)) return void (raf = requestAnimationFrame(frame))
      const dt = Math.min((now - last) / 1000 || 0, 0.05)
      last = now
      t += dt

      if (t > nextGust) {
        gust = { at: t, length: 2.5 + Math.random() * 2, strength: (Math.random() < 0.5 ? -1 : 1) * (35 + Math.random() * 45) }
        nextGust = t + 8 + Math.random() * 14
      }
      // layout changes (focus mode, a panel opening) move the lines: look for them a couple of times a second
      sinceLines += dt
      if (sinceLines > 0.5) {
        sinceLines = 0
        findLines()
      }
      const damp = Math.exp(-5 * dt)
      pvx *= damp
      pvy *= damp
      const stir = Math.hypot(pvx, pvy) > 20
      const goal = quietRef.current ? HUSH : 1
      density += Math.sign(goal - density) * Math.min(Math.abs(goal - density), dt / HUSH_TIME)
      // flakes past the shown share (by index, so the same ones stay hidden) fade out over FADE_TIME, and back in
      const shown = density * flakes.length
      const fade = dt / FADE_TIME

      ctx.clearRect(0, 0, w, h)
      for (let fi = 0; fi < flakes.length; fi++) {
        const f = flakes[fi]
        f.vis = fi < shown ? Math.min(1, f.vis + fade) : Math.max(0, f.vis - fade)
        const vis = f.vis
        // the air carries far flakes less across the screen (parallax); light flakes catch up with it sooner
        const air = windAt(t, f.y, gust) * (0.4 + 0.6 * f.z)
        const grip = 3.2 - 2 * f.z
        let ax = (air - f.vx) * grip
        let ay = (f.term - f.vy) * 2
        if (stir && f.z >= NEAR - 0.2) {
          const dx = f.x - px
          const dy = f.y - py
          const d2 = dx * dx + dy * dy
          if (d2 < 120 * 120) {
            const fall = (1 - Math.sqrt(d2) / 120) ** 2
            ax += (pvx * 0.6 - f.vx) * fall * 6
            ay += (pvy * 0.6 - f.vy) * fall * 6
          }
        }
        f.vx += ax * dt
        f.vy += ay * dt
        // tumbling: the flake swings side to side and slows a little at the top of each swing
        f.phase += f.freq * dt
        const prevX = f.x
        const prevY = f.y
        f.x += (f.vx + Math.sin(f.phase) * f.flutter) * dt
        f.y += (f.vy - Math.abs(Math.cos(f.phase)) * f.flutter * 0.3) * dt
        f.rot += (f.spin + f.vx * 0.004) * dt
        if (f.x < -20) f.x += w + 40
        else if (f.x > w + 20) f.x -= w + 40

        if (f.z >= NEAR && vis === 1) {
          let landed = false
          for (const d of drifts.values()) {
            if (f.x < d.left || f.x >= d.left + d.width) continue
            const top = surfaceAt(d, f.x)
            if (prevY < top && f.y >= top && Math.random() < CATCH) {
              deposit(d, f.x, f.r * f.r * (f.kind === 'crystal' ? 0.5 : 1.5), f.r * 1.5 + BIN)
              landed = true
              break
            }
          }
          const hit = landed ? undefined : obstacles.find((o) => solidAt(o, f.x, f.y) && !solidAt(o, prevX, prevY))
          if (hit) shatter(f, hit, prevX, prevY)
          if (landed || hit) {
            Object.assign(f, spawn(w, h, false))
            continue
          }
        }
        if (f.y > h + 12 || f.y < -60) Object.assign(f, spawn(w, h, false), { vis: f.vis })
        if (!vis) continue

        // a turning crystal catches the light now and then: its brightness swells a little with its angle
        const glint = f.kind === 'crystal' ? 0.85 + 0.15 * Math.abs(Math.cos(f.rot * 3)) : 1
        ctx.globalAlpha = f.a * vis * glint
        const img = sprite(f.kind, f.r, f.form)
        const half = img.width / dpr / 2
        if (f.kind === 'crystal') {
          ctx.save()
          ctx.translate(f.x, f.y)
          ctx.rotate(f.rot)
          ctx.drawImage(img, -half, -half, half * 2, half * 2)
          ctx.restore()
        } else {
          ctx.drawImage(img, f.x - half, f.y - half, half * 2, half * 2)
        }
      }

      // crumbs: gravity, a little air drag and wind, a bounce off whatever they fall on, and they fade as they go
      const air = windAt(t, h / 2, gust) * 0.5
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i]
        s.life -= dt
        if (s.life <= 0 || s.y > h + 10) {
          shards[i] = shards[shards.length - 1]
          shards.pop()
          continue
        }
        s.vx += (air - s.vx) * 1.2 * dt
        s.vy += GRAVITY * dt - s.vy * 0.4 * dt
        const ox = s.x
        const oy = s.y
        s.x += s.vx * dt
        s.y += s.vy * dt
        const o = obstacles.find((b) => solidAt(b, s.x, s.y))
        if (o) {
          const [nx, ny] = normalAt(o, ox, oy) ?? [0, -1]
          ;[s.vx, s.vy] = reflect(s.vx, s.vy, nx, ny, 0.35, 0.7)
          s.x = ox
          s.y = oy
        }
        ctx.globalAlpha = s.a * Math.min(1, s.life / 0.4)
        const img = sprite('dot', s.r)
        const half = img.width / dpr / 2
        ctx.drawImage(img, s.x - half, s.y - half, half * 2, half * 2)
      }

      // the settled snow: a white crust along each line, its top edge outlined so it reads on light themes
      ctx.globalAlpha = 0.92
      ctx.fillStyle = '#fff'
      ctx.strokeStyle = HALO
      ctx.lineWidth = 0.8
      for (const d of drifts.values()) {
        settle(d, dt, SNOWFALL)
        if (!d.depth.some((v) => v > 0.25)) continue
        ctx.beginPath()
        ctx.moveTo(d.left, d.y)
        for (let i = 0; i < d.depth.length; i++) ctx.lineTo(d.left + i * BIN + BIN / 2, d.y - d.depth[i])
        ctx.lineTo(d.left + d.width, d.y)
        ctx.fill()
        ctx.stroke()
      }
      ctx.globalAlpha = 1

      raf = requestAnimationFrame(frame)
    }

    // Stops the loop, and starts it again if the snow is in sight: the clock restarts so the time away is not one big step.
    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden && !coveredRef.current) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }

    resize()
    wake.current = onVisibility
    onVisibility()
    addEventListener('resize', resize)
    addEventListener('pointermove', onPointer, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      wake.current = null
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
      removeEventListener('pointermove', onPointer)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [quietRef, coveredRef])

  return (
    <canvas
      ref={ref}
      aria-hidden
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: layer }}
    />
  )
}

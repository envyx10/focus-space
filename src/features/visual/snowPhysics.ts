/** Width in px of one column of settled snow. */
export const BIN = 3
/** Tallest a drift gets, in px: it stays a light dusting on the lines, never a wall over the content. */
export const MAX_DEPTH = 7
/** Steepest slope settled snow holds (px of height per column) before it slides to the lower side. */
const REPOSE = 0.9
/** Melting, px per second, plus a share of the depth: deeper snow melts faster, so a steady snowfall levels off. */
const MELT = 0.02
const MELT_PER_PX = 0.02
/** The snow that falls on a line besides the flakes drawn landing on it, px per second: about 4 px deep at its level. */
export const SNOWFALL = 0.1

/** Settled snow on a line of the page: one height per BIN-wide column, from `left`; `rough` makes some columns catch more. */
export type Drift = { left: number; y: number; depth: Float32Array; rough: Float32Array }

export function makeDrift(left: number, width: number, y: number): Drift {
  const n = Math.max(1, Math.ceil(width / BIN))
  return { left, y, depth: new Float32Array(n), rough: Float32Array.from({ length: n }, () => 0.5 + Math.random()) }
}

/** Height of the snow surface at page x: the line's y minus the snow on that column. */
export const surfaceAt = (d: Drift, x: number) => d.y - (d.depth[Math.floor((x - d.left) / BIN)] ?? 0)

/** Lays down `amount` px² of snow around page x, heaped in the middle and thinning over `spread` px either side. */
export function deposit(d: Drift, x: number, amount: number, spread: number) {
  const c = (x - d.left) / BIN
  const s = Math.max(1, spread / BIN)
  let total = 0
  const from = Math.max(0, Math.floor(c - s))
  const to = Math.min(d.depth.length - 1, Math.ceil(c + s))
  for (let i = from; i <= to; i++) total += Math.max(0, 1 - Math.abs(i - c) / s)
  if (!total) return
  for (let i = from; i <= to; i++) {
    const share = Math.max(0, 1 - Math.abs(i - c) / s) / total
    d.depth[i] = Math.min(MAX_DEPTH, d.depth[i] + (amount / BIN) * share)
  }
}

/** One step of settling: `fall` px/s of snow comes down, snow steeper than its angle of repose slides sideways (keeping its volume), and all of it melts a little. */
export function settle(d: Drift, dt: number, fall = 0) {
  const h = d.depth
  if (fall) for (let i = 0; i < h.length; i++) h[i] = Math.min(MAX_DEPTH, h[i] + fall * d.rough[i] * dt)
  const rate = Math.min(1, dt * 8)
  for (let i = 0; i < h.length - 1; i++) {
    const diff = h[i] - h[i + 1]
    const over = Math.abs(diff) - REPOSE
    if (over <= 0) continue
    const move = (over / 2) * rate * Math.sign(diff)
    h[i] -= move
    h[i + 1] += move
  }
  for (let i = 0; i < h.length; i++) {
    const melt = (MELT + MELT_PER_PX * h[i]) * dt
    h[i] = h[i] > melt ? h[i] - melt : 0
  }
}

/** Seconds a gust lasts, and its strength in px/s (negative blows left). */
export type Gust = { at: number; length: number; strength: number }

/** The wind at height y and time t, px/s: a slow swell that changes direction, an eddy that varies with height, and the gust if one is blowing. */
export function windAt(t: number, y: number, gust: Gust | null): number {
  const swell = 14 * Math.sin(t * 0.07) + 7 * Math.sin(t * 0.19 + 1.3)
  const eddy = 6 * Math.sin(y * 0.011 + t * 0.6)
  let blow = 0
  if (gust) {
    const u = (t - gust.at) / gust.length
    // rises and dies away smoothly; reaches the bottom of the screen a moment after the top
    const v = u - y / 4000
    if (v > 0 && v < 1) blow = gust.strength * Math.sin(Math.PI * v) ** 2
  }
  return swell + eddy + blow
}

/** Resolution of an obstacle's ink mask, px per cell. */
export const MASK_STEP = 2

/** Something near flakes break against: a box, or with `mask` only the cells of it that are inked (big text's glyphs). */
export type Obstacle = { l: number; t: number; r: number; b: number; mask: Uint8Array | null; mw: number }

export const solidAt = (o: Obstacle, x: number, y: number) =>
  x >= o.l && x < o.r && y >= o.t && y < o.b && (!o.mask || o.mask[Math.floor((y - o.t) / MASK_STEP) * o.mw + Math.floor((x - o.l) / MASK_STEP)] === 1)

/** Which way the surface faces at a point on its edge: a unit vector from the solid side to the empty one, or null inside a flat run. */
export function normalAt(o: Obstacle, x: number, y: number): [number, number] | null {
  const s = (dx: number, dy: number) => (solidAt(o, x + dx, y + dy) ? 1 : 0)
  const nx = s(-4, 0) - s(4, 0)
  const ny = s(0, -4) - s(0, 4)
  const len = Math.hypot(nx, ny)
  return len ? [nx / len, ny / len] : null
}

/** A velocity bounced off a surface with normal n: `bounce` of the speed into it comes back, `grip` of the speed along it stays. */
export function reflect(vx: number, vy: number, nx: number, ny: number, bounce: number, grip = 1): [number, number] {
  const into = vx * nx + vy * ny
  if (into >= 0) return [vx, vy]
  const tx = vx - into * nx
  const ty = vy - into * ny
  return [tx * grip - bounce * into * nx, ty * grip - bounce * into * ny]
}

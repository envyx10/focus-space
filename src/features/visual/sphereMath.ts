const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
const EMA = 0.15

/** Evenly spread unit vectors on a sphere (Fibonacci lattice), from the north pole down. */
export function fibonacciSphere(n: number): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const th = i * GOLDEN_ANGLE
    return [Math.cos(th) * r, y, Math.sin(th) * r]
  })
}

/** Envelope follower: jumps towards louder levels (beats punch) and eases back down. */
export function follow(current: number, target: number): number {
  return current + (target - current) * (target > current ? 0.55 : 0.08)
}

/** Exponential moving average step, so audio spikes don't make the sphere jitter. */
export function smooth(current: number, target: number): number {
  return current + (target - current) * EMA
}

type Vec3 = [number, number, number]

/**
 * Where a ray (origin o, unit direction d, both in the sphere's own space) meets the unit sphere: the near
 * hit, or, when it passes beside it, the ray's closest point to the centre and how far outside the shell that is.
 */
export function rayHit(o: Vec3, d: Vec3): { point: Vec3; miss: number } {
  const b = o[0] * d[0] + o[1] * d[1] + o[2] * d[2]
  const c = o[0] * o[0] + o[1] * o[1] + o[2] * o[2] - 1
  const disc = b * b - c
  const t = disc >= 0 ? -b - Math.sqrt(disc) : -b
  const point: Vec3 = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]
  return { point, miss: disc >= 0 ? 0 : Math.hypot(...point) - 1 }
}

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

/**
 * The share of the way an easing covers in `frames` frames of a 60 Hz screen, given the share it covers in one. The
 * sphere is drawn 30 times a second (two frames at a time): with this, what eases moves as fast as it did at 60.
 */
export function eased(share: number, frames: number): number {
  return frames === 1 ? share : 1 - Math.pow(1 - share, frames)
}

/** Envelope follower: jumps towards louder levels (beats punch) and eases back down. `frames`: see `eased`. */
export function follow(current: number, target: number, frames = 1): number {
  return current + (target - current) * eased(target > current ? 0.55 : 0.08, frames)
}

/** Exponential moving average step, so audio spikes don't make the sphere jitter. `frames`: see `eased`. */
export function smooth(current: number, target: number, frames = 1): number {
  return current + (target - current) * eased(EMA, frames)
}

/**
 * How many fixed steps of 1/60 s the simulation takes for a picture: `owed` is the time gone since the last one, in
 * steps, plus what the pictures before left over. Whole steps, at least one and at most four (a throttled tab does not
 * catch up), and the rest is carried, so it runs 60 steps a second whatever the screen's rate: drawn on every frame of
 * a 165 Hz screen it took one step each, and ran almost three times as fast as at 60 Hz.
 */
export function stepsFor(owed: number): { steps: number; carry: number } {
  const steps = Math.max(1, Math.min(4, Math.round(owed)))
  return { steps, carry: Math.max(-1, Math.min(1, owed - steps)) }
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

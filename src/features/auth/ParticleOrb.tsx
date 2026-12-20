import { useEffect, useRef } from 'react'

const COUNT = 1400
// Points spread evenly over a sphere (Fibonacci lattice), computed once.
const POINTS = Array.from({ length: COUNT }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / COUNT
  const r = Math.sqrt(1 - y * y)
  const a = i * Math.PI * (3 - Math.sqrt(5))
  return [Math.cos(a) * r, y, Math.sin(a) * r] as const
})

/**
 * A slowly turning sphere of points in the accent colour: a light 2D echo of the app's GPU sphere, for the sign-in
 * page. Still when the system asks for reduced motion.
 */
export default function ParticleOrb({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let size = 0
    let accent = '#a78bfa'

    const fit = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      size = canvas.clientWidth
      canvas.width = canvas.height = Math.round(size * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      accent = getComputedStyle(canvas).getPropertyValue('--accent').trim() || accent
    }

    const draw = (t: number) => {
      const spin = t * 0.00006
      const tilt = 0.42 + Math.sin(t * 0.00011) * 0.06
      const breathe = 1 + Math.sin(t * 0.0007) * 0.012
      const [cs, ss, ct, st] = [Math.cos(spin), Math.sin(spin), Math.cos(tilt), Math.sin(tilt)]
      const half = size / 2
      const radius = half * 0.86 * breathe
      ctx.clearRect(0, 0, size, size)
      ctx.fillStyle = accent
      for (const [x, y, z] of POINTS) {
        const x1 = x * cs + z * ss
        const z1 = z * cs - x * ss
        const y2 = y * ct - z1 * st
        const z2 = y * st + z1 * ct
        const depth = (z2 + 1) / 2 // 0 at the back, 1 at the front
        ctx.globalAlpha = 0.14 + depth * depth * 0.86
        const d = 0.9 + depth * 1.9
        ctx.fillRect(half + x1 * radius - d / 2, half + y2 * radius - d / 2, d, d)
      }
      ctx.globalAlpha = 1
    }

    const loop = (t: number) => {
      draw(t)
      frame = requestAnimationFrame(loop)
    }

    fit()
    if (still) draw(0)
    else frame = requestAnimationFrame(loop)
    const onResize = () => {
      fit()
      if (still) draw(0)
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}

import { useEffect, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, HalfFloatType, Matrix4, PerspectiveCamera, Points, Scene, ShaderMaterial, Vector3, WebGLRenderer } from 'three'
import { GPUComputationRenderer } from 'three/examples/jsm/misc/GPUComputationRenderer.js'
import { breathing } from '@/features/break/breath'
import { hexToRgb } from '@/features/prefs/accent'
import { particleFragment, particleVertex } from '@/features/visual/shaders/particles'
import { positionShader, velocityShader } from '@/features/visual/shaders/simulation'
import { useLatest } from '@/shared/hooks/useLatest'
import { useSceneCovered } from './cover'
import { frameDue, frameLoop } from './frameGate'
import { BREATH_Y, CAMERA_Z, COUNT, FOV, SIDE, SPHERE_SPAN, STEP, scattered, sphereTexture } from './particles'
import { eased, follow, rayHit, smooth, stepsFor } from './sphereMath'

type Levels = { bass: number; high: number }
type Props = {
  getLevels: () => Levels | null
  /** Highlight colour: the glowing particles take it. */
  accent: string
  /** Stop simulating and drawing (the phone shell's Focus tab is not on screen). The particles resume where they were. */
  paused?: boolean
}

export default function Scene3D({ getLevels, accent, paused = false }: Props) {
  // Under a view that covers the whole app (the notes, full screen) it rests too.
  const away = useSceneCovered() || paused
  const pausedRef = useLatest(away)
  // Paused, it asks for no frames at all; this starts them again.
  const wake = useRef<(() => void) | null>(null)
  useEffect(() => wake.current?.(), [away])
  // Redraws at once when the accent changes, even while paused.
  const redraw = useRef<(() => void) | null>(null)
  useEffect(() => redraw.current?.(), [accent])
  const host = useRef<HTMLDivElement>(null)
  const levelsRef = useLatest(getLevels)
  const accentRef = useLatest(accent)

  useEffect(() => {
    const el = host.current
    if (!el) return
    let renderer: WebGLRenderer
    try {
      // Transparent canvas, no post-processing: the panel keeps its own background (no grey haze).
      renderer = new WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' })
    } catch {
      return // no WebGL (old GPU, tests): the panel just shows the clock
    }
    renderer.setClearColor(0x000000, 0)
    const canvas = renderer.domElement
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
    el.appendChild(canvas)

    const gpu = new GPUComputationRenderer(SIDE, SIDE, renderer)
    // Many phone GPUs can't draw into 32-bit float textures, only 16-bit ones: without this the simulation
    // never advances there. Half floats are plenty for positions on a unit sphere.
    if (!renderer.extensions.has('EXT_color_buffer_float')) {
      if (!renderer.extensions.has('EXT_color_buffer_half_float')) {
        renderer.dispose()
        canvas.remove()
        return
      }
      gpu.setDataType(HalfFloatType)
    }
    const pos0 = gpu.createTexture()
    ;(pos0.image.data as Float32Array).set(scattered(COUNT))
    const vel0 = gpu.createTexture()
    const velVar = gpu.addVariable('textureVelocity', velocityShader, vel0)
    const posVar = gpu.addVariable('texturePosition', positionShader, pos0)
    gpu.setVariableDependencies(velVar, [posVar, velVar])
    gpu.setVariableDependencies(posVar, [posVar, velVar])
    const target = sphereTexture()
    const sim = {
      uTime: { value: 0 },
      uDelta: { value: STEP },
      uFlow: { value: 0.25 },
      uStir: { value: 1 },
      tTarget: { value: target },
      uPointer: { value: new Vector3(0, 0, 9) },
      uPointerVel: { value: new Vector3() },
      uPointerForce: { value: 0 },
    }
    Object.assign(velVar.material.uniforms, sim)
    posVar.material.uniforms.uDelta = sim.uDelta
    if (gpu.init() !== null) {
      // float render targets unsupported: show nothing rather than garbage
      renderer.dispose()
      canvas.remove()
      return
    }

    const refs = new Float32Array(COUNT * 2)
    for (let i = 0; i < COUNT; i++) refs.set([((i % SIDE) + 0.5) / SIDE, (Math.floor(i / SIDE) + 0.5) / SIDE], i * 2)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 3), 3))
    geometry.setAttribute('aRef', new BufferAttribute(refs, 2))
    const uniforms = {
      tPosition: { value: gpu.getCurrentRenderTarget(posVar).texture },
      tVelocity: { value: gpu.getCurrentRenderTarget(velVar).texture },
      uPixelRatio: { value: 1 },
      uIntro: { value: 0 },
      uFill: { value: -2 },
      uFillMix: { value: 0 },
      uAccent: { value: new Vector3(...hexToRgb(accentRef.current)) },
      // the same objects the simulation reads, so the glow sits exactly where the particles part
      uPointer: sim.uPointer,
      uPointerForce: sim.uPointerForce,
    }
    const material = new ShaderMaterial({
      uniforms,
      vertexShader: particleVertex,
      fragmentShader: particleFragment,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: AdditiveBlending,
      premultipliedAlpha: true,
    })
    const points = new Points(geometry, material)
    points.frustumCulled = false
    const three = new Scene()
    three.add(points)
    const camera = new PerspectiveCamera(FOV, 1, 0.1, 50)
    camera.position.set(0, 0, CAMERA_Z)
    camera.updateMatrixWorld()

    // Reduced motion: the sphere stays still. One picture of it, already gathered, drawn again only when the panel
    // changes size or the accent does. Asked live: the setting can change with the page open.
    const gentle = matchMedia('(prefers-reduced-motion: reduce)')
    // The breathing guide's breath. Reduced motion included: opened on purpose, it swells and shrinks the sphere as
    // much as the flat square it replaces would have moved (and nothing else of it moves).
    const breath = () => breathing.size
    const view = { w: 1, h: 1, x: 0, baseX: 0, y: 0, baseY: 0 }
    const aim = () => camera.setViewOffset(view.w, view.h, view.x * view.w, view.y * view.h, view.w, view.h)
    const resize = () => {
      const { width, height } = el.getBoundingClientRect()
      if (!width || !height) return
      const pr = Math.min(devicePixelRatio || 1, 2)
      renderer.setPixelRatio(pr)
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      if (matchMedia('(max-width: 1023px)').matches) {
        // Phone: centred, 80% of the panel's width but never taller than 90% of its height (landscape, tablets).
        Object.assign(view, { w: width, h: height, x: 0, baseX: 0, y: breath() === null ? 0 : BREATH_Y, baseY: 0 })
        camera.zoom = Math.min(0.8 * width, 0.9 * height) / (SPHERE_SPAN * height)
      } else {
        // Scene centre at 68% / 48% of the panel, beside the clock.
        Object.assign(view, { w: width, h: height, x: breath() === null ? -0.18 : 0, baseX: -0.18, y: breath() === null ? 0.02 : BREATH_Y, baseY: 0.02 })
        camera.zoom = 1
      }
      aim()
      camera.updateProjectionMatrix()
      uniforms.uPixelRatio.value = pr * 1.08 // dots grow with the sphere so it stays as dense
      // Resizing the canvas throws its picture away, and until something is drawn again phones show the old
      // frame stretched to the new shape (turning the phone flattened the sphere). Redraw straight away.
      if (ready) draw()
    }
    let ready = false
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    // `over`: the pointer is over the panel (a mouse hovering it, or a finger touching it), at panel position nx/ny (-1..1).
    const pointer = { x: 0, y: 0, nx: 0, ny: 0, over: false }
    const onMove = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth - 0.5) * 0.6
      pointer.y = (e.clientY / innerHeight - 0.5) * 0.35
      // nothing drawn: skip the layout read (drags on the phone's other tabs stay smooth)
      if (pausedRef.current || document.hidden) return void (pointer.over = false)
      const r = el.getBoundingClientRect()
      pointer.nx = ((e.clientX - r.left) / r.width) * 2 - 1
      pointer.ny = 1 - ((e.clientY - r.top) / r.height) * 2
      // a sheet or dialog over the panel covers the sphere: it doesn't part under them
      const covered = e.target instanceof Element && e.target.closest('[role="dialog"]') !== null
      const inside = Math.abs(pointer.nx) <= 1 && Math.abs(pointer.ny) <= 1 && !covered
      pointer.over = inside && (e.pointerType === 'mouse' || e.buttons > 0 || e.type === 'pointerdown')
    }
    // the mouse leaves the window, or the finger lifts (a mouse button let go keeps hovering)
    const onGone = (e: PointerEvent) => {
      if (e.type === 'pointerout' ? !e.relatedTarget : e.pointerType !== 'mouse') pointer.over = false
    }
    addEventListener('pointermove', onMove)
    addEventListener('pointerdown', onMove)
    addEventListener('pointerup', onGone)
    addEventListener('pointercancel', onGone)
    document.addEventListener('pointerout', onGone)

    // The pointer's ray, taken into the sphere's own space (it turns and scales), and where it meets the shell.
    const near = new Vector3()
    const far = new Vector3()
    const toLocal = new Matrix4()
    const lastHit = new Vector3()
    let hadHit = false
    const touchPointer = (elapsed: number, frames: number, on: boolean) => {
      const u = sim.uPointerForce
      const v = sim.uPointerVel.value
      let goal = 0
      if (on) {
        points.updateMatrixWorld()
        toLocal.copy(points.matrixWorld).invert()
        near.set(pointer.nx, pointer.ny, -1).unproject(camera).applyMatrix4(toLocal)
        far.set(pointer.nx, pointer.ny, 1).unproject(camera).applyMatrix4(toLocal).sub(near).normalize()
        const { point, miss } = rayHit([near.x, near.y, near.z], [far.x, far.y, far.z])
        // full strength on the sphere, fading out just beside it
        goal = Math.max(0, 1 - miss / 0.12)
        if (goal > 0) {
          sim.uPointer.value.set(...point)
          if (hadHit && elapsed > 0) {
            // how fast the spot slides over the shell, capped so a flick doesn't fling the dots away
            far.copy(sim.uPointer.value).sub(lastHit).divideScalar(elapsed)
            if (far.length() > 4) far.setLength(4)
            v.lerp(far, eased(0.3, frames))
          }
          lastHit.copy(sim.uPointer.value)
        }
      }
      hadHit = goal > 0
      if (!hadHit) v.multiplyScalar(Math.pow(0.85, frames))
      // eases in and out, so the water closes back smoothly once the pointer leaves
      u.value = smooth(u.value, goal, frames)
    }

    const lv: Levels = { bass: 0, high: 0 }
    const tilt = { x: 0, y: 0 }
    let spin = 0
    let last = performance.now()
    // Nothing is easing towards anywhere: with reduced motion, the picture on screen is the one to keep.
    let rested = true
    // simulation steps left over from the pictures before (see stepsFor)
    let owed = 0

    const step = (t: number) => {
      sim.uTime.value = t
      gpu.compute()
    }
    /** Straight onto the shape, instead of gathering into it. */
    const settle = () => {
      sim.uStir.value = 0
      for (let i = 0; i < 240; i++) step(i * STEP)
      uniforms.uIntro.value = 1
    }
    const draw = () => {
      uniforms.tPosition.value = gpu.getCurrentRenderTarget(posVar).texture
      uniforms.tVelocity.value = gpu.getCurrentRenderTarget(velVar).texture
      uniforms.uAccent.value.set(...hexToRgb(accentRef.current))
      renderer.render(three, camera)
    }

    const loop = frameLoop((ms) => {
      // Paused: the loop ends here, and `wake` starts it again. Skipping the work was not enough: a callback that
      // does nothing, on every frame of a 165 Hz screen, still kept 3 % of a processor busy with frames nobody saw.
      if (pausedRef.current) return
      if (document.hidden) return loop.next()
      const still = gentle.matches
      // Breathing guide open: the sphere moves to the centre and swells and shrinks with the breath.
      const b = breath()
      // A still picture: it only looks, ten times a second, whether the breathing guide opened or motion came back.
      if (still && b === null && rested) {
        last = ms
        return loop.rest(100)
      }
      // 30 pictures a second are plenty for it. A turned-down frame leaves the clock alone, so the next one covers its time too.
      if (!frameDue(ms - last)) return loop.next()
      const elapsed = Math.min(0.25, (ms - last) / 1000)
      last = ms
      const t = ms / 1000
      // What eased a little on every frame of a 60 Hz screen now covers the frames this picture stands for.
      const frames = elapsed * 60
      if (!still) {
        const live = levelsRef.current()
        const idle = !live || (live.bass < 0.01 && live.high < 0.01)
        const goal = idle ? { bass: (0.5 + 0.5 * Math.sin(t * 0.5)) * 0.15, high: 0.04 } : live
        lv.bass = follow(lv.bass, goal.bass, frames)
        lv.high = follow(lv.high, goal.high, frames)
        sim.uFlow.value = 0.14 + lv.bass * 0.9 + lv.high * 0.3
        sim.uStir.value *= Math.pow(0.35, elapsed)
        // fade in over ~2.5 s of real time while the particles assemble
        uniforms.uIntro.value = Math.min(1, uniforms.uIntro.value + elapsed / 2.5)
        // Fixed-size steps, as many as the time gone asks for (two per picture at 30 a second): the simulation runs as
        // fast as it did on a 60 Hz screen, and stays stable when the tab is throttled.
        const { steps, carry } = stepsFor(owed + elapsed / STEP)
        owed = carry
        for (let i = 0; i < steps; i++) step(t)
        tilt.x = smooth(tilt.x, pointer.x, frames)
        tilt.y = smooth(tilt.y, pointer.y, frames)
        spin += elapsed * (0.08 + lv.bass * 0.12)
        points.rotation.set(0.35 + tilt.y, spin + tilt.x, 0)
      }
      // Parting the particles is a hand in the water: off with reduced motion and during the breathing guide.
      touchPointer(elapsed, frames, !still && b === null && pointer.over)
      // sized against the panel's height: at most half of it at the top of the in-breath, about a quarter at the bottom
      const fit = 0.44 / (SPHERE_SPAN * camera.zoom)
      points.scale.setScalar(smooth(points.scale.x, b === null ? 1 : fit * (0.55 + b * 0.45), frames))
      // fill line from just under the sphere (empty) to just over it (full)
      if (b !== null) uniforms.uFill.value = b * 2.7 - 1.35
      uniforms.uFillMix.value = smooth(uniforms.uFillMix.value, b === null ? 0 : 1, frames)
      // and rises a little, so the cue under it reads on the paper, not over the dots
      const x = smooth(view.x, b === null ? view.baseX : 0, frames)
      const y = smooth(view.y, b === null ? view.baseY : BREATH_Y, frames)
      const moved = Math.abs(x - view.x) + Math.abs(y - view.y) > 1e-4
      if (moved) {
        view.x = x
        view.y = y
        aim()
        camera.updateProjectionMatrix()
      }
      // Back from the breathing guide (or from a hand in the water) and at rest again.
      rested = b === null && !moved && Math.abs(points.scale.x - 1) < 1e-3 && uniforms.uFillMix.value < 1e-3 && sim.uPointerForce.value < 1e-3
      draw()
      loop.rest()
    })
    // Reduced motion turned on with the page open: the picture to keep is the gathered sphere, not one caught mid-flight.
    const onGentle = () => {
      if (!gentle.matches) return
      if (uniforms.uIntro.value < 1) settle()
      draw()
    }
    gentle.addEventListener('change', onGentle)

    // The sphere is the breathing guide, reduced motion included: there it only swells and shrinks with the breath,
    // like the flat square it replaces, without drifting.
    breathing.sphere = true
    // iOS drops WebGL contexts when the phone sleeps or runs short of memory: the square beats a blank panel.
    const onLost = () => (breathing.sphere = false)
    canvas.addEventListener('webglcontextlost', onLost)
    if (gentle.matches) settle()
    // tilted from the first picture: with reduced motion it is the only one
    points.rotation.set(0.35, 0, 0)
    redraw.current = draw
    ready = true
    draw()
    // Restarts the clock, so the first frame back doesn't jump by the time away.
    wake.current = () => {
      if (loop.asked || pausedRef.current) return
      last = performance.now()
      loop.next()
    }
    loop.next()

    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
      gentle.removeEventListener('change', onGentle)
      breathing.sphere = false
      redraw.current = null
      wake.current = null
      loop.stop()
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerdown', onMove)
      removeEventListener('pointerup', onGone)
      removeEventListener('pointercancel', onGone)
      document.removeEventListener('pointerout', onGone)
      ro.disconnect()
      target.dispose()
      gpu.dispose()
      geometry.dispose()
      material.dispose()
      renderer.dispose()
      canvas.remove()
    }
  }, [accentRef, levelsRef, pausedRef])

  return <div ref={host} style={{ position: 'absolute', inset: 0 }} />
}

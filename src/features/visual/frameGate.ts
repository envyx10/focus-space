/** The sphere and the snow are drawn this often at most, whatever the screen's refresh rate (a 165 Hz one drew them 165 times a second). */
export const DRAW_FPS = 30

// Screens tick a little early or late. Without this room, the second tick of a 60 Hz screen (33.3 ms, sometimes 33.2)
// would be turned down now and then and the picture would drop to 20 a second. Kept under 5.5 ms: at 144 Hz the fourth
// tick (27.8 ms) must still wait for the fifth.
const SLACK_MS = 4

/**
 * Whether to draw on this animation frame, `sinceLastMs` after the last one drawn. Called from inside
 * requestAnimationFrame, which keeps deciding when there is a frame at all: a slower one from outside (the desktop app
 * limits it to 30 at rest and 1 when covered) passes untouched.
 */
export function frameDue(sinceLastMs: number, fps = DRAW_FPS): boolean {
  return sinceLastMs >= 1000 / fps - SLACK_MS
}

/**
 * After a picture, no frame is asked for during this long: none that came would be drawn (the next is due 29 ms after
 * the last), and a frame asked for costs even when its callback does nothing. A 165 Hz screen ran five and a half
 * callbacks for each picture. Short enough to be in time for the frame that is due, on any screen, with a late timer.
 */
export const REST_MS = 20

/**
 * The frames a drawing loop asks for. `frame` runs on an animation frame and says what it wants next by calling
 * `next()` (the very next frame) or `rest()` (it has just drawn: the next one after REST_MS, or after the time given,
 * for a loop that only looks whether there is something to do); calling neither ends the loop until `next()` is called
 * from outside. Always through requestAnimationFrame, so a slower limit from
 * outside still passes untouched.
 */
export function frameLoop(frame: (ms: number) => void) {
  let raf = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  const run = (ms: number) => {
    raf = 0
    frame(ms)
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    clearTimeout(timer)
    raf = 0
    timer = undefined
  }
  return {
    next() {
      stop()
      raf = requestAnimationFrame(run)
    },
    rest(ms = REST_MS) {
      stop()
      timer = setTimeout(() => {
        timer = undefined
        raf = requestAnimationFrame(run)
      }, ms)
    },
    stop,
    /** Whether a frame is on its way. */
    get asked() {
      return raf !== 0 || timer !== undefined
    },
  }
}

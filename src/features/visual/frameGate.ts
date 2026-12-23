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

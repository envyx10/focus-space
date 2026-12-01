/**
 * Browsers leave fullscreen when a file picker opens. Views that close when fullscreen ends (the full-screen tasks)
 * would then shut in the middle of picking an image or a .md file: they ask `pickingFile()` first.
 */
let openedAt = -Infinity

/** How long after the picker opens a fullscreen exit is put down to it. */
const WINDOW_MS = 1500

/** Opens a file input's picker, noting that a fullscreen exit right after is the picker's doing. */
export function openFilePicker(input: HTMLInputElement | null): void {
  if (!input) return
  openedAt = performance.now()
  input.click()
}

/** True just after a file picker was opened. */
export const pickingFile = (): boolean => performance.now() - openedAt < WINDOW_MS

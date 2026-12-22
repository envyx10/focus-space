/**
 * Stands in for Excalidraw's two font-trimming modules (board-fonts-plugin.ts). They weigh 1.8 MB and compile
 * WebAssembly, which our CSP refuses, so an SVG always ended up with the whole typeface anyway: this gives it directly.
 */
export const Commands = { Subset: 'SUBSET' } as const

/** No worker: Excalidraw then asks for the typeface here, on the page. */
export const WorkerUrl = undefined

export async function toBase64(font: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(font)
  let text = ''
  // In pieces: a whole typeface is more arguments than one call takes.
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:font/woff2;base64,${btoa(text)}`
}

export const subsetToBase64 = toBase64

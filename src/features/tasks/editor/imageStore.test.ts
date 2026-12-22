import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { imageIds, imagesAsText, pruneImages, saveImage, setImageOwner } from './imageStore'

const A = '5532cf2d-0e37-4e7b-8743-6372b1f54738'
const B = '0b1c2d3e-4f50-4617-8899-aabbccddeeff'

describe('description images', () => {
  it('finds every stored image a description mentions', () => {
    expect(imageIds(`uno ![a](fs-img:${A}) dos ![](fs-img:${B}) y otra vez ![a](fs-img:${A})`)).toEqual([A, B, A])
    expect(imageIds('sin imágenes, solo ![web](https://example.com/x.png)')).toEqual([])
  })

  it('turns stored images into a readable note for Word, and leaves web images alone', () => {
    const md = `antes\n\n![captura](fs-img:${A})\n\n![](fs-img:${B})\n\n![web](https://example.com/x.png)`
    expect(imagesAsText(md, 'Imagen')).toBe('antes\n\n[Imagen: captura]\n\n[Imagen]\n\n![web](https://example.com/x.png)')
  })

  it('reads a name with escaped brackets, and shows it without the escapes', () => {
    expect(imagesAsText(`![captura \\[1\\]](fs-img:${A})`, 'Imagen')).toBe('[Imagen: captura [1]]')
  })
})

describe('whose images they are', () => {
  const png = new Blob(['x'], { type: 'image/png' })
  beforeEach(() => setImageOwner(null))
  // Read past the cache of what was already shown.
  const stored = async (src: string) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('focus-space-images')
      req.onsuccess = () => resolve(req.result)
    })
    const found = await new Promise((resolve) => {
      const req = db.transaction('images').objectStore('images').get(src.slice('fs-img:'.length))
      req.onsuccess = () => resolve(req.result ?? null)
    })
    db.close()
    return found !== null
  }

  it("another account signing in here never deletes the first one's", async () => {
    setImageOwner('ana')
    const hers = await saveImage(png)
    await pruneImages(['nothing of hers'], 'leo')
    expect(await stored(hers)).toBe(true)
    await pruneImages(['not used any more'], 'ana')
    expect(await stored(hers)).toBe(false)
  })

  it("one pasted signed out becomes the account's when its task moves there", async () => {
    const src = await saveImage(png)
    await pruneImages([`![](${src})`], 'ana')
    await pruneImages(['leo has none'], 'leo')
    expect(await stored(src)).toBe(true)
  })
})

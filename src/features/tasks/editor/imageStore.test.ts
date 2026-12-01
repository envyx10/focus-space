import { describe, expect, it } from 'vitest'
import { imageIds, imagesAsText } from './imageStore'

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

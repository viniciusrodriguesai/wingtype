import spaceUrl from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url'
import dmUrl from '@fontsource/dm-sans/files/dm-sans-latin-800-normal.woff2?url'
import sg from './sg1.png'
import dm from './dm1.png'
import { alphabet, type Font } from './spec'

export type Raster = {
  width: number
  height: number
  alpha: Uint8Array
  glyphs: { start: number; end: number; accent: boolean }[]
}
export type Mask = { width: number; rows: number[][]; ink: Raster }

const faces = new Map<Font, Promise<HTMLImageElement>>()
export async function loadFace(font: Font) {
  if (!faces.has(font))
    faces.set(
      font,
      (async () => {
        const face = new FontFace(font, 'url(' + (font === 'sg1' ? spaceUrl : dmUrl) + ')', {
          weight: '700',
        })
        const image = new Image()
        image.src = font === 'sg1' ? sg : dm
        await Promise.all([face.load(), image.decode()])
        document.fonts.add(face)
        return image
      })(),
    )
  return faces.get(font)!
}

// Fixed-size glyph tiles rendered once from the exact local faces. The atlas
// is used only for construction. No text texture is sent to the GPU.
export function rasterize(word: string, font: Font, atlas: HTMLImageElement): Raster {
  const canvas = document.createElement('canvas')
  canvas.width = 384 * word.length + 128
  canvas.height = 416
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  c.font = '700 320px ' + font
  let x = 16
  const spans = []
  for (const ch of word) {
    if (ch === ' ') {
      x += 88
      continue
    }
    const i = alphabet.indexOf(ch)
    if (i < 0 || !c.measureText(ch).width) throw Error('Missing glyph for ' + ch)
    const left = (i % 8) * 384,
      top = Math.floor(i / 8) * 416
    c.drawImage(atlas, left, top, 384, 416, x, 0, 384, 416)
    const tile = c.getImageData(x, 0, 384, 416).data
    let end = -1
    for (let k = 3; k < tile.length; k += 4) if (tile[k]) end = Math.max(end, (k >> 2) % 384)
    if (end < 0) throw Error('Empty glyph for ' + ch)
    spans.push({ start: x, end: x + end, accent: ch.normalize('NFD').length > 1 && ch !== 'Ç' })
    x += end + 27
  }
  const data = c.getImageData(0, 0, canvas.width, 416).data
  let l = canvas.width,
    r = 0,
    t = 416,
    b = 0
  for (let j = 0; j < 416; j++)
    for (let i = 0; i < canvas.width; i++) {
      if (!data[(j * canvas.width + i) * 4 + 3]) continue
      l = Math.min(l, i)
      r = Math.max(r, i)
      t = Math.min(t, j)
      b = Math.max(b, j)
    }
  const width = r - l + 1,
    height = b - t + 1
  const alpha = new Uint8Array(width * height)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) alpha[j * width + i] = data[((j + t) * canvas.width + i + l) * 4 + 3]
  return {
    width,
    height,
    alpha,
    glyphs: spans.map((g) => ({ ...g, start: g.start - l, end: g.end - l })),
  }
}

export function sample(ink: Raster, h: number, threshold = 0.38): Mask {
  const scale = h / ink.height,
    width = Math.round(ink.width * scale)
  const pad = (width - ink.width * scale) / 2
  const rows = Array.from({ length: h }, () => [] as number[])
  // Accumulate fractional source-pixel areas, including the two boundary
  // strips of each cell. Never depend on CSS size or device pixel ratio.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < width; x++) {
      const x0 = (x - pad) / scale,
        x1 = (x + 1 - pad) / scale,
        y0 = y / scale,
        y1 = (y + 1) / scale
      let sum = 0
      for (let j = Math.floor(y0); j < Math.min(ink.height, y1); j++) {
        let line = 0
        for (let i = Math.max(0, Math.floor(x0)); i < Math.min(x1, ink.width); i++)
          line += ink.alpha[j * ink.width + i] * (Math.min(i + 1, x1) - Math.max(i, x0))
        sum += line * (Math.min(j + 1, y1) - Math.max(j, y0))
      }
      if (sum * scale * scale >= threshold * 255) rows[y].push(x)
    }
  for (const g of ink.glyphs) {
    const inside = (x: number) => x + 0.5 >= g.start * scale + pad && x + 0.5 <= (g.end + 1) * scale + pad
    if (
      !rows.some((row) => row.some(inside)) ||
      (g.accent && !rows.slice(0, Math.ceil(h * 0.15)).some((row) => row.some(inside)))
    )
      throw Error('This density loses a letter detail. Try a shorter word.')
  }
  return { width, rows, ink }
}

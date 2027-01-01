// Regenerate only when updating fonts. Use the same glyph rasters across OSes
// so platform-specific hinting cannot change a link's anchor IDs.
import { PNG } from 'pngjs'
import { writeFile } from 'node:fs/promises'
import { launch } from './browser.mjs'
const { page, url, close } = await launch()
try {
  await page.goto(url + 'tests/blank.html')
  for (const [key, name, weight] of [
    ['sg1', 'space-grotesk', 700],
    ['dm1', 'dm-sans', 800],
  ]) {
    const png = await page.evaluate(
      async ({ key, name, weight }) => {
        const { alphabet } = await import('../src/spec.ts')
        const face = new FontFace(
          key,
          'url(../node_modules/@fontsource/' +
            name +
            '/files/' +
            name +
            '-latin-' +
            weight +
            '-normal.woff2)',
        )
        document.fonts.add(await face.load())
        const canvas = document.createElement('canvas')
        canvas.width = 384 * 8
        canvas.height = 416 * Math.ceil(alphabet.length / 8)
        const ctx = canvas.getContext('2d')
        ctx.font = '320px ' + key
        Array.from(alphabet).forEach((ch, i) => {
          const m = ctx.measureText(ch)
          if (
            m.actualBoundingBoxLeft + m.actualBoundingBoxRight > 378 ||
            m.actualBoundingBoxAscent >= 323 ||
            m.actualBoundingBoxDescent >= 92
          )
            throw Error(ch)
          ctx.fillText(
            ch,
            (i % 8) * 384 + Math.ceil(m.actualBoundingBoxLeft) + 3,
            Math.floor(i / 8) * 416 + 323,
          )
        })
        return canvas.toDataURL().split(',')[1]
      },
      { key, name, weight },
    )
    await writeFile(
      'src/' + key + '.png',
      PNG.sync.write(PNG.sync.read(Buffer.from(png, 'base64')), { colorType: 4 }),
    )
  }
} finally {
  await close()
}

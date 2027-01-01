import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
const { page, url, errors, close } = await launch()
try {
  await page.goto(url + 'tests/blank.html')
  const report = await page.evaluate(async () => {
    const { construct, budget } = await import('../src/geometry.ts')
    const { camera, frame } = await import('../src/camera.ts')
    const { initial, normalize, encode, decode, alphabet } = await import('../src/spec.ts')
    const { Vector3 } = await import('/wingtype/node_modules/three/build/three.module.js')
    function check(ok, m) {
      if (!ok) throw Error(m)
    }
    for (const raw of ['', '   ', 'A🙂', 'FOO!', '12345678901', 'ABCDEFGHI J', 'a<b', '你']) {
      let caught = false
      try {
        normalize(raw)
      } catch {
        caught = true
      }
      check(caught, raw)
    }
    check(normalize('  Joa\u0303o   5 ') === 'JOÃO 5', 'NFC')
    for (const hash of [
      '#',
      '###',
      '#a'.repeat(1500),
      '#MTI',
      '#%%%',
      '#e30',
      ...[
        { a: 'I!' },
        { b: ' <script>' },
        { height: 41 },
        { seed: -1 },
        { font: 'evil' },
        { palette: 'Blue' },
        { surprise: 1 },
      ].map((x) => encode({ ...initial, ...x })),
    ])
      check(!decode(hash), 'invalid link')
    let blocked = false
    try {
      await construct({ ...initial, a: 'WWWWWWWWWW', height: 48 }, true)
    } catch {
      blocked = true
    }
    check(blocked, 'oversize')
    for (const font of ['sg1', 'dm1'])
      for (let i = 0; i < alphabet.length; i += 10)
        await construct({ ...initial, a: alphabet.slice(i, i + 10), font })
    const results = []
    for (const pair of [
      'CODE/ART',
      'SÃO/LEO',
      'JOÃO/MUNDO',
      'MÚSICA/AI',
      'CÉU/SOL',
      'TÓQUIO/TOKYO',
      'PÃO/AÇÚCAR',
      'I/NETWORKING',
      'WWWWWWWWWW/I',
      'B8O/OI',
      'READ/LEFT',
      'JOÃO/PESSOA',
      'VINÍCIUS/AI',
      'IGUAL/IGUAL',
      'A B/12 34',
      'HELLO/WORLD',
      'HUMAN/AI',
    ]) {
      const [a, b] = pair.split('/')
      const f = await construct({ ...initial, a, b })
      const copy = await construct(decode(encode(f.spec)), true)
      check(JSON.stringify(copy.anchors) === JSON.stringify(f.anchors), 'not reproducible')
      const { anchors, ivory, spec, front, side } = f
      check(!ivory.margin && anchors.length <= budget, pair)
      check(new Set(anchors.map((p) => [p.x, p.y, p.z].join())).size === anchors.length, 'duplicate')
      check(
        anchors.length === front.rows.reduce((n, r, i) => n + Math.max(r.length, side.rows[i].length), 0),
        'sparse',
      )
      for (const [angle, m] of [
        [0, front],
        [90, side],
      ]) {
        const word = angle === 0 ? a : b
        const scale = spec.height / m.ink.height
        const pad = (m.width - scale * m.ink.width) / 2
        let glyph = 0
        for (const ch of word) {
          if (ch === ' ') continue
          const span = m.ink.glyphs[glyph++]
          if (ch.normalize('NFD').length === 1) continue
          const band = ch === 'Ç' ? m.rows.slice(-3) : m.rows.slice(0, 4)
          check(
            band.some((row) =>
              row.some(
                (x) => x + 0.5 >= span.start * scale + pad && x + 0.5 <= (span.end + 1) * scale + pad,
              ),
            ),
            'missing mark on ' + ch,
          )
        }
        const c = camera()
        frame(c, f, angle, 1366, 768)
        const cells = new Set(m.rows.flatMap((row, i) => row.map((x) => x + ',' + i)))
        const seen = new Set(),
          flecks = new Set()
        for (const p of anchors) {
          const v = new Vector3(p.x, p.y, p.z).project(c)
          const x = v.x * c.right + (m.width - 1) / 2,
            y = (spec.height - 1) / 2 - v.y * c.top
          check(Math.abs(x - Math.round(x)) < 1e-8 && Math.abs(y - Math.round(y)) < 1e-8, 'off grid')
          const key = Math.round(x) + ',' + Math.round(y)
          if (cells.has(key)) seen.add(key)
          else {
            check(
              p.margin && (x < -3 || x > m.width + 3) && !m.rows[Math.round(y)].length,
              'unexpected ' + key,
            )
            flecks.add(key)
          }
        }
        check(seen.size === cells.size && flecks.size === f.flecks[angle / 90], 'coverage')
      }
      if (a === 'CODE')
        check(
          ivory.row === 37 && ivory.a === front.rows[37].at(-1) && ivory.b === side.rows[37][0],
          'hero',
        )
      results.push({
        pair,
        h: spec.height,
        widths: front.width + '/' + side.width,
        n: anchors.length,
        margin: f.flecks.join('/'),
        id: ivory.id,
      })
    }
    return results
  })
  console.table(report)
  assert.deepEqual(errors, [])
} finally {
  await close()
}

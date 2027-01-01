import assert from 'node:assert/strict'
import { launch } from './browser.mjs'

const { page, url, browser, errors, close } = await launch(true, { headless: process.env.HEADED !== '1' })
const profiles = [32, 40, 44, 48, 32].map((height, i) => ({
  a: i === 4 ? 'I' : 'CODE',
  b: i === 4 ? 'NETWORKING' : 'ART',
  height,
}))
const results = []
try {
  await page.bringToFront()
  await page.goto(url)
  await page.waitForSelector('main')
  console.log(
    browser.version(),
    await page.evaluate(() => {
      const app = document.querySelector('wing-type')
      app.adaptive = false
      const gl = app.studio.renderer.getContext()
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        renderer: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
        antialias: gl.getContextAttributes().antialias,
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        dpr: devicePixelRatio,
        visibility: document.visibilityState,
      }
    }),
  )
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < profiles.length; i++) {
      const profile = profiles[(i + pass * 2) % profiles.length]
      const stats = await page.evaluate(async (profile) => {
        const app = document.querySelector('wing-type')
        await app.build({ ...app.studio.flock.spec, ...profile })
        const { motion, studio } = app
        const gl = studio.renderer.getContext()
        if (
          gl.drawingBufferWidth !== 1366 ||
          gl.drawingBufferHeight !== 768 ||
          Math.abs(devicePixelRatio - 1) > 1e-6 ||
          studio.flock.spec.height !== profile.height
        )
          throw Error('Unexpected drawing buffer or density')
        motion.frozen = false
        motion.reduced = false
        const intervals = [],
          scatter = [],
          turn = []
        let hidden = document.hidden
        const track = () => {
          hidden ||= document.hidden
        }
        document.addEventListener('visibilitychange', track)
        let start,
          prev,
          zero,
          next = 0,
          peakScatter = 0
        const events = [
          [750, () => document.querySelector('#turn').click()],
          [3100, () => motion.scatterNow()],
          [6950, () => document.querySelector('#turn').click()],
        ]
        await new Promise((resolve) => {
          function tick(now) {
            start ??= now
            if (now - start >= 2000) {
              zero ??= now
              const t = now - zero
              if (prev !== undefined) {
                const dt = now - prev
                intervals.push(dt)
                if (motion.scattered) scatter.push(dt)
                if (motion.moving) turn.push(dt)
              }
              peakScatter = Math.max(peakScatter, motion.scatter)
              prev = now
              if (next < events.length && t >= events[next][0]) events[next++][1]()
              if (t >= 10000) {
                resolve()
                return
              }
            }
            requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        })
        document.removeEventListener('visibilitychange', track)
        if (hidden) throw Error('Hidden tab. Discard this run.')
        if (!motion.revealed || motion.angle !== 0 || peakScatter < 0.8 || motion.scattered)
          throw Error('Incomplete choreography')
        const metrics = (arr) => {
          const sorted = arr.slice().sort((a, b) => a - b)
          const percentile = (p) => +sorted[Math.ceil(sorted.length * p) - 1].toFixed(2)
          return {
            fps: +((1000 * arr.length) / arr.reduce((a, b) => a + b, 0)).toFixed(2),
            median: percentile(0.5),
            p95: percentile(0.95),
            max: percentile(1),
            over50: +(arr.filter((x) => x > 50).length / arr.length).toFixed(5),
          }
        }
        return {
          ...profile,
          count: studio.flock.anchors.length,
          calls: studio.renderer.info.render.calls,
          ...metrics(intervals),
          turn: metrics(turn),
          scatter: metrics(scatter),
        }
      }, profile)
      results.push({ run: pass + 1, ...stats })
      console.log(JSON.stringify(results.at(-1)))
    }
  assert.deepEqual(errors, [])
  console.table(
    results.map(({ turn, scatter, ...r }) => ({ ...r, turn95: turn.p95, scatter95: scatter.p95 })),
  )
} finally {
  await close()
}

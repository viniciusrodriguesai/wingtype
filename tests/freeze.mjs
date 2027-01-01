import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
const { page, url, errors, close } = await launch(true)
try {
  // Drive only the player's frame clock. Each callback still renders the
  // production WebGL program. Synthetic cadence is not a throughput test.
  await page.addInitScript(() => {
    const callbacks = []
    window.requestAnimationFrame = (fn) => callbacks.push(fn)
    window.advance = (dt) => {
      window.clock = (window.clock ?? 1000) + dt
      callbacks.splice(0).forEach((fn) => fn(window.clock))
    }
  })
  await page.goto(url)
  await page.waitForFunction(() => !document.querySelector('main').hidden, null, { polling: 50 })
  for (const hz of [15, 60, 120]) {
    const info = await page.evaluate(async (hz) => {
      const app = document.querySelector('wing-type')
      const { studio: s, motion: m } = app
      const step = () => window.advance(1000 / hz)
      const click = (id) => document.getElementById(id).click()
      const attributes = () =>
        s.meshes.flatMap((mesh) => Object.values(mesh.geometry.attributes).map((a) => a.array))
      function snapshot() {
        return JSON.stringify([
          m.time,
          m.scatter,
          s.flock.anchors,
          s.meshes.map((o) => [
            o.matrix.elements,
            o.matrixWorld.elements,
            o.geometry.instanceCount,
            o.material.uniforms.hero.value,
          ]),
          Object.entries(s.uniforms).filter(([key]) => key !== 'grain'),
        ])
      }
      for (let i = 0; i < hz * 2.2; i++) step()
      click('freeze')
      step()
      const fixed = snapshot(),
        input = attributes().map((x) => x.slice()),
        phase = m.time
      const origin = s.camera.projectionMatrix.clone(),
        world = s.camera.matrixWorld.clone()
      let frames = 0
      for (const dest of [90, 0]) {
        click('turn')
        for (let i = 0; i < 2 * hz && m.angle !== dest; i++) {
          step()
          if (fixed !== snapshot()) throw Error('Frozen pose changed')
          const attrs = attributes()
          if (input.some((a, k) => a.length !== attrs[k].length || a.some((v, j) => v !== attrs[k][j])))
            throw Error('Shader input changed')
          frames++
          if (i % 20 === 0) await new Promise((r) => setTimeout(r, 0))
        }
        if (m.angle !== dest) throw Error('Failed to snap')
      }
      if (!origin.equals(s.camera.projectionMatrix) || !world.equals(s.camera.matrixWorld))
        throw Error('Return changed camera')
      click('freeze')
      step()
      if (m.time <= phase || m.time > phase + 1 / hz + 0.0001) throw Error('Resume jump')
      return { hz, phase, frames, anchors: s.flock.anchors.length, ivory: s.flock.ivory.id }
    }, hz)
    console.log(info)
  }
  assert.deepEqual(errors, [])
} finally {
  await close()
}

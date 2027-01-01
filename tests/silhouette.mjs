import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
const { page, url, errors, close } = await launch()
try {
  await page.goto(url + 'tests/blank.html')
  const results = await page.evaluate(async () => {
    const { lab } = await import('./lab.ts')
    const { construct } = await import('../src/geometry.ts')
    const s = await lab()
    const { renderer, scene, meshes, uniforms, camera } = s
    const w = 1366,
      h = 768
    renderer.setSize(w, h)
    scene.background = null
    renderer.setClearColor(0)
    for (const m of meshes) {
      m.material.fragmentShader = 'uniform bool hero;void main(){gl_FragColor=vec4(1.,hero?1.:0.,0.,1.);}'
      m.material.needsUpdate = true
    }
    const gl = renderer.getContext(),
      buffer = new Uint8Array(w * h * 4)
    function draw(angle, time) {
      s.draw(angle, 0, time, 0)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buffer)
    }
    function metrics(mask) {
      const { ink } = mask
      const scale = ink.height / s.flock.spec.height,
        dx = (camera.right * 2) / w,
        dy = (camera.top * 2) / h
      let hit = 0,
        extra = 0,
        miss = 0,
        clip = 0
      for (let j = 0; j < h; j++) {
        const y = Math.floor((h / 2 - j - 0.5) * dy * scale + ink.height / 2)
        for (let i = 0; i < w; i++) {
          const x = Math.floor((i + 0.5 - w / 2) * dx * scale + ink.width / 2)
          const actual = buffer[4 * (j * w + i)] >= 128
          const ref =
            x >= 0 && x < ink.width && y >= 0 && y < ink.height && ink.alpha[y * ink.width + x] >= 128
          if (actual && (i === 0 || i === w - 1 || !j || j === h - 1)) clip++
          if (ref && actual) hit++
          else if (actual) extra++
          else if (ref) miss++
        }
      }
      return {
        iou: hit / (hit + extra + miss),
        recall: hit / (hit + miss),
        spill: extra / (hit + extra),
        clip,
      }
    }
    const out = [],
      trace = []
    for (const pair of ['CODE/ART', 'JOÃO/MUNDO', 'I/NETWORKING']) {
      const [a, b] = pair.split('/')
      s.load(await construct({ ...s.flock.spec, a, b }))
      for (const [d, size] of [
        [0, 0],
        [0.08, 0],
        [0.08, 1.55],
      ]) {
        uniforms.variation.value = d
        uniforms.uniformSize.value = size
        for (const angle of [0, 90])
          for (const t of [0.32, 1.71, 3.6]) {
            draw(angle, t)
            out.push({ pair, d, size, angle, t, ...metrics(angle ? s.flock.side : s.flock.front) })
          }
      }
      uniforms.uniformSize.value = 0
      for (let angle = 0; angle <= 90; angle += pair === 'CODE/ART' ? 1 : 15) {
        draw(angle, 3.6)
        let pixels = 0
        for (let i = 1; i < buffer.length; i += 4) if (buffer[i] >= 128) pixels++
        trace.push({ pair, angle, pixels })
      }
    }
    return { out, trace }
  })
  for (const pair of new Set(results.out.map((x) => x.pair))) {
    const runs = results.out.filter((x) => x.pair === pair)
    const means = [0, 6, 12].map((i) => runs.slice(i, i + 6).reduce((a, b) => a + b.iou, 0) / 6)
    console.log(
      pair,
      'neutral, varied, uniform',
      means,
      'minimum ID pixels',
      Math.min(...results.trace.filter((x) => x.pair === pair).map((x) => x.pixels)),
    )
    console.table(runs.slice(6, 12))
    if (pair === 'CODE/ART') assert.ok(means[1] >= 0.85, 'Default silhouette fidelity')
    assert.ok(means[1] >= means[0] - 0.005)
  }
  assert.ok(results.trace.every((x) => x.pixels > 0))
  assert.ok(!results.out.some((x) => x.clip))
  assert.deepEqual(errors, [])
} finally {
  await close()
}

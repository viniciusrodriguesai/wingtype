import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { launch } from './browser.mjs'

const { page, url, browser, errors, close } = await launch(true)
const target = process.env.WINGTYPE_URL || url
const menu = async (name) => {
  await page.click('#menu')
  await page.getByRole('button', { name, exact: true }).click()
}
async function ready(p = page) {
  await p.waitForSelector('main', { timeout: 10000 })
  await p.waitForFunction(() => document.querySelector('wing-type').studio.renderer.info.render.frame > 0)
}
const waitAngle = (angle) =>
  page.waitForFunction((angle) => document.querySelector('wing-type').motion.angle === angle, angle)
const checkWords = () => page.evaluate(() => document.querySelector('wing-type').studio.flock.spec)
const anchors = () =>
  page.evaluate(() => JSON.stringify(document.querySelector('wing-type').studio.flock.anchors))
const wait = (ms) => page.waitForTimeout(ms)
async function png(pair = false) {
  const file = page.waitForEvent('download')
  await menu(pair ? 'Save comparison PNG' : 'Save PNG')
  const stream = await (await file).createReadStream()
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  const { data, width, height } = PNG.sync.read(Buffer.concat(chunks))
  assert.equal(width, 1366)
  assert.equal(height, 768)
  let ink = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 135) ink++
    if (data[i + 3] !== 255) throw Error('Transparent export')
  }
  assert.ok(ink > 50000)
  console.log('PNG', pair ? 'pair' : 'current', width, height, ink)
}
try {
  page.setDefaultTimeout(8000)
  await page.goto(target)
  await ready()
  assert.ok(
    await page.evaluate(() =>
      [...document.fonts].some((f) => f.family === 'sg1' && f.status === 'loaded'),
    ),
  )
  const start = await anchors()
  assert.equal((await checkWords()).a, 'CODE')
  assert.ok(!/\bART\b/.test(await page.locator('body').ariaSnapshot()))
  await menu('Make yours')
  assert.equal(await page.inputValue('#second'), '')
  assert.ok(!/\bART\b/.test(await page.locator('body').ariaSnapshot()))
  await page.keyboard.press('Escape')
  await page.click('#freeze')
  assert.equal(await page.getAttribute('#freeze', 'aria-pressed'), 'true')
  const time = await page.evaluate(() => document.querySelector('wing-type').motion.time)
  await page.keyboard.press('Space')
  await waitAngle(90)
  assert.equal(await page.textContent('#announce'), 'ART')
  await page.click('#follow')
  await page.waitForFunction(() => document.querySelector('wing-type').motion.focus === 1)
  const closeState = await page.evaluate(() => {
    const { studio: s } = document.querySelector('wing-type')
    const center = s.uniforms.heroCenter.value.clone().project(s.camera)
    return [center.x, center.y, s.meshes[1].geometry.instanceCount]
  })
  assert.ok(Math.abs(closeState[0]) + Math.abs(closeState[1]) < 1e-6 && closeState[2] === 1)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => !document.querySelector('wing-type').motion.inspecting)
  await waitAngle(90)
  await png()
  await png(true)
  await menu('How it works')
  await page.locator('#diagram').click()
  assert.match(await page.textContent('output'), /Row/)
  await page.keyboard.press('Escape')
  await page.click('#turn')
  await waitAngle(0)
  assert.equal(await page.evaluate(() => document.querySelector('wing-type').motion.time), time)
  await page.click('#freeze')
  await page.click('#turn')
  await wait(230)
  await page.click('#turn')
  await waitAngle(0)
  await page.mouse.move(920, 368)
  await page.mouse.down()
  await page.mouse.move(390, 368, { steps: 12 })
  await page.mouse.up()
  const drag = await page.evaluate(() => document.querySelector('wing-type').motion)
  assert.ok(drag.angle > 40 && drag.angle < 50 && drag.burst === null)
  await page.focus('#angle')
  await page.keyboard.press('Home')
  await waitAngle(0)
  await page.mouse.click(120, 380)
  assert.ok(
    await page.evaluate(() => document.querySelector('wing-type').studio.uniforms.pulse.value > 0),
  )
  await menu('Scatter')
  await wait(800)
  await page.click('#freeze')
  await wait(60)
  const offset = () =>
    page.evaluate(() => document.querySelector('wing-type').studio.uniforms.scatter.value)
  const held = await offset()
  assert.ok(held > 0.05)
  await wait(240)
  assert.equal(await offset(), held)
  await page.click('#restore')
  await wait(60)
  assert.equal(await offset(), 0)
  await page.click('#freeze')
  await menu('Scatter')
  await page.waitForFunction(() => !document.querySelector('wing-type').motion.scattered)
  await page.setViewportSize({ width: 390, height: 844 })
  await wait(150)
  assert.equal(await anchors(), start)
  await page.setViewportSize({ width: 1366, height: 768 })
  await menu('Make yours')
  await page.fill('#first', 'NO🙂')
  await page.click('[type=submit]')
  assert.match(await page.textContent('#error'), /letters/)
  assert.equal(await anchors(), start)
  await page.fill('#first', '  Joa\u0303o ')
  await page.fill('#second', 'Pessoa')
  await page.click('[type=submit]')
  await page.waitForSelector('dialog', { state: 'hidden' })
  assert.equal((await checkWords()).a, 'JOÃO')
  await menu('Share')
  const shared = await page.inputValue('#link')
  assert.ok(shared.startsWith(target + '#') && !shared.includes('PESSOA'))
  await page.goto(shared)
  await page.reload()
  await ready()
  assert.equal((await checkWords()).b, 'PESSOA')
  await page.click('#menu')
  const labels = await page.locator('body').ariaSnapshot()
  assert.ok(!/Make yours|How it works|Swap|PESSOA|comparison|WebM/.test(labels))
  await page.keyboard.press('Escape')
  await page.click('#turn')
  await waitAngle(90)
  assert.equal(await page.textContent('#announce'), 'PESSOA')
  await menu('Make yours')
  await page.click('#swap')
  await page.click('[type=submit]')
  await page.waitForSelector('dialog', { state: 'hidden' })
  assert.equal((await checkWords()).a, 'PESSOA')
  await menu('Reset')
  await wait(100)
  assert.equal((await checkWords()).a, 'JOÃO')
  await page.goto(target + '#INVALID!!!!')
  await page.reload()
  await ready()
  assert.equal(await anchors(), start)
  await page.evaluate(() => {
    const s = document.querySelector('wing-type').studio
    const ext = s.renderer.getContext().getExtension('WEBGL_lose_context')
    ext.loseContext()
    setTimeout(() => ext.restoreContext(), 350)
  })
  await wait(900)
  assert.ok(
    await page.evaluate(
      () => !document.querySelector('wing-type').studio.renderer.getContext().isContextLost(),
    ),
  )
  assert.equal(await anchors(), start)
  await menu('Paper settings')
  await page.selectOption('#palette', 'Cool')
  await page.selectOption('#density', '48')
  await page.click('[type=submit]')
  await page.waitForSelector('dialog', { state: 'hidden' })
  assert.equal((await checkWords()).height, 48)
  assert.equal((await checkWords()).palette, 'Cool')
  await menu('Reset')
  await page.waitForSelector('dialog', { state: 'hidden' })
  assert.equal(await anchors(), start)
  await menu('Share')
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await page.click('#copy')
  assert.match(await page.textContent('#copied'), /manually/)
  await page.keyboard.press('Escape')
  await page.click('#freeze')
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  mobile.on('pageerror', (e) => errors.push(e.message))
  mobile.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await mobile.goto(target)
  await ready(mobile)
  assert.equal(await mobile.getAttribute('#freeze', 'aria-pressed'), 'true')
  await mobile.tap('#turn')
  assert.equal(await mobile.textContent('#announce'), 'ART')
  await mobile.tap('#follow')
  assert.equal(await mobile.textContent('#follow'), 'Return')
  await mobile.tap('#follow')
  const session = await mobile.context().newCDPSession(mobile)
  const touch = async (type, x) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 410 }] : [] })
  await touch('touchStart', 60)
  await touch('touchMove', 215)
  await touch('touchEnd')
  const halfway = await mobile.inputValue('#angle')
  assert.ok(+halfway > 38 && +halfway < 50)
  await touch('touchStart', 65)
  await touch('touchMove', 145)
  await touch('touchCancel')
  await mobile.tap('#turn')
  assert.equal(await mobile.textContent('#announce'), 'ART')
  await mobile.tap('#freeze')
  await mobile.tap('#turn')
  await mobile.touchscreen.tap(40, 420)
  assert.ok(
    await mobile.evaluate(() => document.querySelector('wing-type').studio.uniforms.pulse.value > 0),
  )
  const equal = await mobile.evaluate(() =>
    JSON.stringify(document.querySelector('wing-type').studio.flock.anchors),
  )
  assert.equal(equal, start)
  for (const [width, height] of [
    [1280, 600],
    [911, 650],
    [910, 600],
    [1366, 768],
    [844, 390],
    [320, 568],
  ]) {
    await mobile.setViewportSize({ width, height })
    await mobile.emulateMedia({ reducedMotion: 'reduce' })
    await mobile.evaluate(() => {
      const app = document.querySelector('wing-type')
      app.motion.setReduced(true)
      app.motion.aim(90)
      app.sync()
    })
    await mobile.focus('#menu')
    await mobile.keyboard.press('Tab')
    assert.equal(await mobile.evaluate(() => document.activeElement.id), 'angle')
    await mobile.keyboard.press('Home')
    await mobile.keyboard.press('ArrowRight')
    assert.equal(await mobile.inputValue('#angle'), '1')
    await mobile.keyboard.press('End')
    await mobile.tap('#follow')
    assert.equal(await mobile.textContent('#follow'), 'Return')
    await mobile.tap('#follow')
    await mobile.evaluate(() => {
      const app = document.querySelector('wing-type')
      app.motion.frozen = false
      app.motion.scatterNow()
      app.motion.time += 1
      app.motion.frozen = true
      app.sync()
    })
    await mobile.tap('#restore')
    assert.ok(!(await mobile.evaluate(() => document.querySelector('wing-type').motion.scattered)))
  }
  for (const stage of ['enter', 'inspect', 'exit']) {
    await mobile.emulateMedia({ reducedMotion: 'no-preference' })
    await mobile.waitForFunction(() => !document.querySelector('wing-type').motion.reduced)
    await mobile.tap('#freeze')
    await mobile.tap('#follow')
    if (stage !== 'enter')
      await mobile.waitForFunction(() => document.querySelector('wing-type').motion.focus === 1)
    if (stage === 'exit') await mobile.tap('#follow')
    await mobile.waitForTimeout(180)
    await mobile.emulateMedia({ reducedMotion: 'reduce' })
    await mobile.waitForFunction(() => document.querySelector('wing-type').motion.reduced)
    const held = await mobile.evaluate(() => {
      const m = document.querySelector('wing-type').motion
      return { time: m.time, focus: m.focus }
    })
    assert.equal(held.focus, stage === 'exit' ? 0 : 1)
    await mobile.keyboard.press('Escape')
    await mobile.waitForTimeout(180)
    assert.ok(
      await mobile.evaluate((t) => {
        const m = document.querySelector('wing-type').motion
        return !m.inspecting && m.frozen && m.time === t
      }, held.time),
    )
  }
  console.log('Short-window controls and live reduced motion preference changes passed.')
  await mobile.close()
  if (!process.env.WINGTYPE_URL) {
    // Deliberately simulate a broken local font request in an isolated page.
    const fallback = await browser.newPage()
    await fallback.route('**/space-grotesk*.woff2', (route) => route.abort())
    await fallback.goto(target)
    await ready(fallback)
    assert.match(await fallback.textContent('#notice'), /fallback/)
    assert.equal(
      await fallback.evaluate(() => document.querySelector('wing-type').studio.flock.spec.font),
      'dm1',
    )
    await fallback.close()
  }
  assert.deepEqual(errors, [])
  console.log('Player, keyboard, touch, reduced motion, links, scatter and context recovery passed.')
} finally {
  await close()
}

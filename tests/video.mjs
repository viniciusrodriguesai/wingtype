import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
const { page, url, errors, close } = await launch(true)
try {
  await page.goto(url)
  await page.click('#freeze')
  await page.click('#turn')
  await page.waitForSelector('#follow')
  const state = () =>
    page.evaluate(() => {
      const { motion, studio } = document.querySelector('wing-type')
      return [
        motion.time,
        motion.angle,
        motion.frozen,
        studio.renderer.domElement.width,
        studio.renderer.domElement.height,
      ]
    })
  const before = await state()
  await page.click('#menu')
  const button = page.getByText('Record 15s WebM')
  if (await button.count()) {
    await button.click()
    await page.waitForTimeout(420)
    await page.click('#cancel')
    await page.waitForTimeout(300)
    assert.deepEqual(await state(), before)
    await page.click('#menu')
    const download = page.waitForEvent('download', { timeout: 30000 })
    await button.click()
    const file = await download
    assert.deepEqual(await state(), before)
    if (process.env.VIDEO_PATH) await file.saveAs(process.env.VIDEO_PATH)
    const stream = await file.createReadStream()
    const chunks = []
    for await (const chunk of stream) chunks.push(chunk)
    const data = Buffer.concat(chunks)
    assert.equal(data.readUInt32BE(), 0x1a45dfa3)
    const info = await page.evaluate(async (bytes) => {
      const video = document.createElement('video')
      video.muted = true
      video.src = URL.createObjectURL(
        new Blob([Uint8Array.from(atob(bytes), (s) => s.charCodeAt(0))], { type: 'video/webm' }),
      )
      await new Promise((resolve, reject) => {
        video.onended = resolve
        video.onerror = reject
        video.play().catch(reject)
        setTimeout(() => reject(Error('Playback timed out')), 24000)
      })
      return [
        video.videoWidth,
        video.videoHeight,
        video.currentTime,
        video.getVideoPlaybackQuality().totalVideoFrames,
      ]
    }, data.toString('base64'))
    console.log('Decoded WebM', info, 'bytes', data.length)
    assert.ok(info[0] === 1280 && info[1] === 720 && Math.abs(info[2] - 15) < 0.5 && info[3] > 180)
  } else console.log('No WebM encoder. Checking live playback.')
  if (!(await page.locator('dialog').isVisible())) await page.click('#menu')
  await page.getByText('Play 15s loop').click()
  await page.waitForSelector('#cancel', { state: 'detached', timeout: 18000 })
  assert.deepEqual(await state(), before)
  assert.deepEqual(errors, [])
} finally {
  await close()
}

import type { Studio } from './studio'

function save(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.download = 'wingtype' + name
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

export function png(s: Studio, draw: (angle?: number) => void, comparison: boolean) {
  const canvas = s.renderer.domElement
  const { width, height } = canvas
  const out = document.createElement('canvas')
  out.width = canvas.width
  out.height = canvas.height
  const ctx = out.getContext('2d', { alpha: false })!
  try {
    if (!comparison) {
      draw()
      ctx.drawImage(canvas, 0, 0)
    } else {
      const stack = out.width < out.height * 2
      const w = stack ? out.width : Math.floor(out.width / 2)
      const h = stack ? Math.floor(out.height / 2) : out.height
      out.width = stack ? w : w * 2
      out.height = stack ? h * 2 : h
      s.renderer.setSize(w, h, false)
      draw(0)
      ctx.drawImage(canvas, 0, 0)
      draw(90)
      ctx.drawImage(canvas, stack ? 0 : w, stack ? h : 0)
    }
    out.toBlob((blob) => {
      if (blob) save(blob, comparison ? '-pair.png' : '.png')
    })
  } finally {
    s.renderer.setSize(width, height, false)
    draw()
  }
}

export function codec() {
  if (!('MediaRecorder' in window) || !HTMLCanvasElement.prototype.captureStream) return
  return ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((type) =>
    MediaRecorder.isTypeSupported(type),
  )
}

export function recorder(canvas: HTMLCanvasElement, mimeType: string) {
  const stream = canvas.captureStream(30)
  const cleanup = () => stream.getTracks().forEach((t) => t.stop())
  try {
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 })
    if (!rec.mimeType.startsWith('video/webm')) throw Error()
    const chunks: Blob[] = []
    let failed = false
    const stopped = new Promise<void>((resolve) => {
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onerror = () => {
        failed = true
      }
      rec.onstop = () => {
        cleanup()
        resolve()
      }
    })
    rec.start()
    return async (cancel: boolean) => {
      try {
        if (rec.state !== 'inactive') rec.stop()
        await Promise.race([stopped, new Promise((_, reject) => setTimeout(reject, 5000))])
        if (cancel) return
        if (failed || !chunks.length || !chunks[0].type.startsWith('video/webm')) throw Error()
        const blob = new Blob(chunks, { type: 'video/webm' })
        const video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        video.src = URL.createObjectURL(blob)
        try {
          await new Promise<void>((resolve, reject) => {
            const timer = setTimeout(reject, 7000)
            video.onplaying = () => {
              clearTimeout(timer)
              resolve()
            }
            video.onerror = () => {
              clearTimeout(timer)
              reject()
            }
            video.play().catch(reject)
          })
          if (video.videoWidth !== 1280 || video.videoHeight !== 720) throw Error()
          save(blob, '.webm')
        } finally {
          video.pause()
          URL.revokeObjectURL(video.src)
          video.removeAttribute('src')
        }
      } finally {
        cleanup()
      }
    }
  } catch (error) {
    cleanup()
    throw error
  }
}

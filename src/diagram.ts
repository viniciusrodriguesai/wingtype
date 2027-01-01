import type { Flock } from './geometry'

// Axonometric cutaway. Use the original space and the two planes just
// beyond its rear faces, including any margin projections.
export function diagram(dialog: HTMLDialogElement, f: Flock) {
  const c = dialog.querySelector('canvas')!
  const ctx = c.getContext('2d')!
  const slider = dialog.querySelector('input')!
  const caption = dialog.querySelector('output')!
  const w = f.front.width / 2 + 6,
    d = f.side.width / 2 + 6,
    h = f.spec.height / 2 + 2
  const scale = Math.min(680 / (2 * (w + d)), 400 / (2 * h + 0.6 * (w + d)))
  const xy = (x: number, y: number, z: number) =>
    [360 + scale * (x - z), 230 + scale * (0.3 * (x + z) - y)] as const
  const points = f.anchors.map((p) => xy(p.x, p.y, p.z))
  function paint() {
    const i = +slider.value,
      p = f.anchors[i]
    caption.textContent =
      'ID ' +
      p.id +
      ' · Row ' +
      p.row +
      ' · Columns ' +
      p.a +
      ' and ' +
      p.b +
      (p.margin ? ' (margin)' : '')
    ctx.clearRect(0, 0, c.width, c.height)
    for (const side of [false, true]) {
      const project = (x: number, y: number) => (side ? xy(-w, y, x) : xy(x, y, -d))
      const size = side ? d : w
      ctx.beginPath()
      ctx.moveTo(...project(-size, h))
      ctx.lineTo(...project(size, h))
      ctx.lineTo(...project(size, -h))
      ctx.lineTo(...project(-size, -h))
      ctx.closePath()
      ctx.fillStyle = '#213a56'
      ctx.fill()
      ctx.fillStyle = side ? '#ffb475' : '#bceaff'
      for (const a of f.anchors) {
        const [x, y] = project(side ? a.z : a.x, a.y)
        ctx.fillRect(x - scale * 0.46, y - scale * 0.46, scale * 0.92, scale * 0.92)
      }
    }
    ctx.fillStyle = '#fff6df50'
    for (const [x, y] of points) ctx.fillRect(x, y, 2, 2)
    for (const q of [xy(p.x, p.y, -d), xy(-w, p.y, p.z)]) {
      ctx.beginPath()
      ctx.moveTo(...points[i])
      ctx.lineTo(...q)
      ctx.strokeStyle = '#ffdfb6'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(...q, 6, 0, Math.PI * 2)
      ctx.fillStyle = '#ff5a38'
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(...points[i], 8, 0, Math.PI * 2)
    ctx.fillStyle = 'white'
    ctx.fill()
  }
  c.onpointerdown = (e) => {
    const x = (e.offsetX * c.width) / c.clientWidth,
      y = (e.offsetY * c.height) / c.clientHeight
    let best = Infinity
    points.forEach(([u, v], i) => {
      const distance = (u - x) ** 2 + (v - y) ** 2
      if (distance < best) {
        best = distance
        slider.value = String(i)
      }
    })
    paint()
  }
  slider.max = String(points.length - 1)
  slider.value = String(f.ivory.id)
  slider.oninput = paint
  paint()
}

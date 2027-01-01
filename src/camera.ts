import { OrthographicCamera } from 'three'
import type { Flock } from './geometry'

export const camera = () => new OrthographicCamera(-1, 1, 1, -1, 0.1, 2400)
export function frame(
  c: OrthographicCamera,
  f: Flock,
  angle: number,
  w: number,
  h: number,
  focus = 0,
  scatter = 0,
) {
  const rad = (angle * Math.PI) / 180,
    sin = Math.sin(rad),
    cos = Math.cos(rad)
  const width =
    (f.front.width + (f.flecks[0] ? 10 : 0)) * cos + (f.side.width + (f.flecks[1] ? 10 : 0)) * sin + 5
  const space = w <= 910 && h > 650 ? Math.min(h * 0.61, h - 415) : h * 0.61
  const wide = Math.max((width + scatter * 24) / (w * 0.89), (f.spec.height + 5 + scatter * 26) / space)
  const close = 7.1 / Math.min(w, h)
  const scale = wide * Math.pow(close / wide, focus)
  const pan = 1 - ((1 - focus) * scale) / wide
  const x = f.ivory.x * pan,
    y = f.ivory.y * pan,
    z = f.ivory.z * pan
  c.position.set(x + 1000 * sin, y, z + 1000 * cos)
  c.lookAt(x, y, z)
  c.left = (-w * scale) / 2
  c.right = -c.left
  c.top = (h * scale) / 2
  c.bottom = -c.top
  c.updateProjectionMatrix()
  c.updateMatrixWorld()
}

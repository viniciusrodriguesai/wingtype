import {
  BufferAttribute,
  CanvasTexture,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  RepeatWrapping,
} from 'three'
import { random, type Anchor } from './geometry'

type Point = [number, number, number]
export const creaseA: Point = [0.49, 0.418, 0.1],
  creaseB: Point = [0.766, 0.072, 0.18]

// The two wings share a cutting pattern. Every facet has independent corners
// for the cut-edge coordinates and the shadow on the tucked lower panel.
export function paper(hero: boolean) {
  const position: number[] = [],
    details: number[] = [],
    seams: number[] = []
  const face = (a: Point, b: Point, c: Point, side = 0, tone = 1, tip = 0, edge = 0) => {
    const points = [a, b, c]
    if (side && ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * side < 0)
      points.reverse()
    points.forEach((p, i) => {
      position.push(p[0] * (side || 1), p[1], p[2])
      details.push(side, tone, tip, edge)
      seams.push(+(i === 0), +(i === 1), +(i === 2))
    })
  }
  const H: Point = [0.052, 0, 0],
    U: Point = [0.052, 0.225, 0],
    D: Point = [0.052, -0.22, 0]
  const T: Point = [0.86, 0.575, 0.07],
    O: Point = [0.766, 0.072, 0.18],
    N: Point = [0.478, -0.094, 0.078],
    L: Point = [0.584, -0.575, 0.17]
  for (const s of [-1, 1]) {
    if (!hero) {
      face(H, U, T, s, 1.02)
      face(H, T, O, s, 0.98)
      face(H, O, N, s, 0.88)
      const J: Point = [0.295, -0.416, 0.078]
      face(H, N, L, s, 1.02)
      face(H, L, J, s, 0.95)
      face(H, J, D, s, 0.84)
      continue
    }
    const P = creaseA,
      R: Point = [0.323, 0.113, 0.139],
      K: Point = [0.635, -0.081, 0.13]
    const V: Point = [0.698, -0.32, 0.115],
      J: Point = [0.294, -0.413, 0.065],
      M: Point = [0.416, -0.218, 0.145]
    face(H, U, P, s, 0.97)
    face(H, P, R, s, 1.04)
    face(R, P, O, s, 0.98)
    face(P, T, O, s, 1.03, 1)
    face(H, R, O, s, 0.91)
    face(H, O, K, s, 1.01)
    face(H, K, N, s, 0.76)
    face(H, N, M, s, 0.85)
    face(N, V, M, s, 0.95)
    face(V, L, M, s, 1.02)
    face(M, L, J, s, 0.94)
    face(H, M, J, s, 1.02)
    face(H, J, D, s, 0.86)
    // Fold the forewing over the hindwing and give exposed edges thickness.
    const tuck: Point = [0.363, -0.146, 0.162]
    face(H, K, tuck, s, 0.99)
    face(H, tuck, M, s, 0.73)
    const rim = (a: Point, b: Point, tip = 0) => {
      const a1: Point = [a[0], a[1], a[2] - 0.009],
        b1: Point = [b[0], b[1], b[2] - 0.009]
      face(a, b, b1, s, 0.9, tip, 1)
      face(a, b1, a1, s, 0.9, tip, 1)
    }
    rim(U, P)
    rim(P, T, 1)
    rim(T, O, 1)
    rim(O, K)
    rim(K, tuck)
    rim(N, V)
    rim(V, L)
    rim(L, J)
    rim(J, D)
    const feeler: Point = [s * 0.182, 0.557, 0.084]
    face([0, 0.33, 0], [s * 0.022, 0.31, 0.009], feeler, 0, 0.85)
    face(feeler, [s * 0.168, 0.515, 0.077], [s * 0.189, 0.514, 0.092], 0, 0.87)
  }
  const radius = hero ? 0.101 : 0.225
  const ring: Point[] = [
    [radius, 0, 0],
    [0, 0, radius],
    [-radius, 0, 0],
    [0, 0, -radius],
  ]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 4]
    face([0, hero ? 0.418 : 0.56, 0], q, p, 0, hero ? 0.78 : 0.9)
    face([0, -0.56, 0], p, q, 0, hero ? 0.65 : 0.86)
  })
  const geometry = new InstancedBufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('detail', new BufferAttribute(new Float32Array(details), 4))
  geometry.setAttribute('seam', new BufferAttribute(new Float32Array(seams), 3))
  return geometry
}

export function populate(g: InstancedBufferGeometry, points: Anchor[], seed: number, hero: boolean) {
  const origins = [],
    traits = [],
    dyes = []
  for (const p of points) {
    const rng = random(seed ^ Math.imul(p.id + 1, 0x9e3779b1))
    origins.push(p.x, p.y, p.z, p.id)
    traits.push(
      hero ? 0 : (rng() - 0.5) * 0.42,
      hero ? 0 : (rng() - 0.5) * 0.42,
      rng() * Math.PI * 2,
      0.85 + rng() * 0.32,
    )
    const patch =
      0.5 +
      0.245 * Math.sin(p.x * 0.097 + p.y * 0.12) +
      0.214 * Math.cos(p.z * 0.122 - p.y * 0.081) +
      0.145 * Math.sin(p.y * 0.262 + 0.8) +
      0.066 * (rng() - 0.5)
    dyes.push(+p.edge, patch, hero ? 0 : Math.floor(rng() * 3) - 1, rng())
  }
  g.instanceCount = points.length
  for (const [name, data] of Object.entries({ origin: origins, trait: traits, dye: dyes }))
    g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(data), 4))
}

export function fibers() {
  const rng = random(729)
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 95000; i++) {
    const x = rng() * 512,
      y = rng() * 512
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(247,246,239,.36)' : 'rgba(18,13,8,.36)'
    ctx.lineWidth = rng() * 0.95 + 0.2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 1 + rng() ** 3 * 16, y + 1.8 * rng() - 0.2)
    ctx.stroke()
  }
  const texture = new CanvasTexture(c)
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

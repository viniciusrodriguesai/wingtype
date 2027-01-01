import { loadFace, rasterize, sample, type Mask } from './masks'
import { heights, type Spec } from './spec'

export type Anchor = {
  id: number
  x: number
  y: number
  z: number
  a: number
  b: number
  row: number
  edge: boolean
  margin: boolean
}
export type Flock = {
  spec: Spec
  front: Mask
  side: Mask
  anchors: Anchor[]
  ivory: Anchor
  flecks: [number, number]
}

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function shuffle(row: number[], rng: () => number) {
  const result = row.slice()
  for (let i = row.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function boundary(m: Mask, x: number, r: number) {
  return (
    !m.rows[r - 1]?.includes(x) ||
    !m.rows[r + 1]?.includes(x) ||
    !m.rows[r].includes(x + 1) ||
    !m.rows[r].includes(x - 1)
  )
}

export const budget = 5500
const mismatches = (a: Mask, b: Mask) => a.rows.filter((r, i) => !!r.length !== !!b.rows[i].length).length

export async function construct(request: Spec, strict = false): Promise<Flock> {
  const atlas = await loadFace(request.font)
  const a = rasterize(request.a, request.font, atlas),
    b = rasterize(request.b, request.font, atlas)
  for (const height of heights.filter((h) => h <= request.height)) {
    let front = sample(a, height),
      side = sample(b, height)
    if (mismatches(front, side)) {
      // A marginally fuller sample can recover a thin common row.
      const f = sample(a, height, 0.34),
        s = sample(b, height, 0.34)
      if (mismatches(f, s) < mismatches(front, side)) {
        front = f
        side = s
      }
    }
    const count = front.rows.reduce((n, row, i) => n + Math.max(row.length, side.rows[i].length), 0)
    if (count <= budget) return pair({ ...request, height }, front, side)
    if (strict) throw Error('Link exceeds the anchor budget.')
  }
  throw Error('These words need more room. Try a shorter pair.')
}

function pair(spec: Spec, front: Mask, side: Mask): Flock {
  const rng = random(spec.seed)
  const anchors: Anchor[] = [],
    flecks: [number, number] = [0, 0]
  const target = Math.round((spec.height - 1) * 0.94)
  const heroRow = front.rows
    .map((_, r) => r)
    .filter((r) => front.rows[r].length && side.rows[r].length)
    .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0]
  let ivory: Anchor | undefined
  for (let r = 0; r < spec.height; r++) {
    const A = shuffle(front.rows[r], rng),
      B = shuffle(side.rows[r], rng)
    const n = Math.max(A.length, B.length)
    if (!n) continue
    const margin = !A.length || !B.length
    if (!A.length) A.push(flecks[0]++ % 2 ? -5 : front.width + 4)
    if (!B.length) B.push(flecks[1]++ % 2 ? -5 : side.width + 4)
    // Permute the *longer* list to bring the two extreme cells together.
    // This preserves every multiplicity, even on highly unbalanced rows.
    let hero = -1
    if (r === heroRow) {
      const i = A.indexOf(Math.max(...A)),
        j = B.indexOf(Math.min(...B))
      const longer = A.length >= B.length ? A : B
      ;[longer[i], longer[j]] = [longer[j], longer[i]]
      hero = longer === A ? j : i
    }
    for (let k = 0; k < n; k++) {
      const a = A[k % A.length],
        b = B[k % B.length]
      const anchor = {
        id: anchors.length,
        x: a - (front.width - 1) / 2,
        y: (spec.height - 1) / 2 - r,
        z: (side.width - 1) / 2 - b,
        a,
        b,
        row: r,
        edge: margin || boundary(front, a, r) || boundary(side, b, r),
        margin,
      }
      anchors.push(anchor)
      if (k === hero) ivory = anchor
    }
  }
  if (!ivory) throw Error('These words share no rows.')
  return { spec, front, side, anchors, ivory, flecks }
}

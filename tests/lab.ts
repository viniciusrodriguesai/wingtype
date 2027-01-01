import { construct } from '../src/geometry'
import { initial } from '../src/spec'
import { Studio } from '../src/studio'
export async function lab() {
  const canvas = document.createElement('canvas')
  document.body.style.margin = '0'
  document.body.appendChild(canvas)
  const s = new Studio(canvas)
  s.load(await construct(initial))
  return s
}

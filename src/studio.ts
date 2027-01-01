import {
  CanvasTexture,
  SRGBColorSpace,
  DoubleSide,
  Mesh,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three'
import { camera, frame } from './camera'
import { paper, populate, fibers, creaseA, creaseB } from './paper'
import vertexShader from './paper.vert?raw'
import fragmentShader from './paper.frag?raw'
import type { Flock } from './geometry'
import type { Palette } from './spec'

const colors = {
  Warm: [
    [0.87, 0.158, 0.073],
    [1, 0.562, 0.219],
    [1, 0.843, 0.578],
  ],
  Cool: [
    [0.14, 0.334, 0.76],
    [0.12, 0.74, 0.78],
    [0.71, 0.937, 1],
  ],
  Multicolor: [
    [0.865, 0.213, 0.332],
    [1, 0.709, 0.255],
    [0.152, 0.787, 0.818],
  ],
}

export class Studio {
  renderer: WebGLRenderer
  camera = camera()
  scene = new Scene()
  fiber = fibers()
  uniforms = {
    time: { value: 0 },
    scatter: { value: 0 },
    variation: { value: 0.08 },
    uniformSize: { value: 0 },
    pulse: { value: -100 },
    touch: { value: new Vector3() },
    heroCenter: { value: new Vector3() },
    creaseA: { value: new Vector3(...creaseA) },
    creaseB: { value: new Vector3(...creaseB) },
    key: { value: new Vector3(0.09, 0.94, 0.51) },
    grain: { value: this.fiber },
    dark: { value: new Vector3() },
    middle: { value: new Vector3() },
    light: { value: new Vector3() },
  }
  meshes = [false, true].map((hero) => {
    const m = new Mesh(
      paper(hero),
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { ...this.uniforms, hero: { value: hero } },
        side: DoubleSide,
      }),
    )
    m.frustumCulled = false
    return m
  })
  flock!: Flock
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false })
    this.renderer.setClearColor(0x081326)
    this.scene.add(...this.meshes)
    this.scene.background = this.background()
  }
  private background() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 512
    const c = canvas.getContext('2d')!
    const sky = c.createRadialGradient(243, 221, 14, 256, 238, 350)
    sky.addColorStop(0, '#132540')
    sky.addColorStop(0.6, '#091425')
    sky.addColorStop(1, '#050912')
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 512)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    return map
  }
  setPalette(name: Palette) {
    const [a, b, c] = colors[name]
    this.uniforms.dark.value.fromArray(a)
    this.uniforms.middle.value.fromArray(b)
    this.uniforms.light.value.fromArray(c)
  }
  load(f: Flock) {
    this.flock = f
    this.setPalette(f.spec.palette)
    this.uniforms.heroCenter.value.copy(f.ivory)
    this.meshes.forEach((mesh, i) => {
      mesh.geometry.dispose()
      mesh.geometry = paper(!!i)
      populate(mesh.geometry, i ? [f.ivory] : f.anchors.filter((p) => p !== f.ivory), f.spec.seed, !!i)
    })
  }
  draw(angle: number, focus: number, time: number, scatter: number) {
    const { width, height } = this.renderer.domElement
    this.uniforms.time.value = time
    this.uniforms.scatter.value = scatter
    frame(this.camera, this.flock, angle, width, height, focus, Math.abs(scatter))
    this.renderer.render(this.scene, this.camera)
  }
}

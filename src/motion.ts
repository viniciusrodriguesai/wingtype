export const clamp = (t: number) => Math.max(0, Math.min(1, t))
const ease = (t: number) => t * t * (3 - 2 * t)
type Tween = { from: number; to: number; elapsed: number; duration: number }

export class Motion {
  time = 0
  angle = 0
  focus = 0
  revealed = false
  frozen = false
  private turn: Tween | null = null
  private zoom: Tween | null = null
  private burst: number | null = null
  private pausedBefore = false

  constructor(public reduced: boolean) {
    this.frozen = reduced
    if (reduced) this.time = 3.6
  }
  setReduced(reduce: boolean) {
    this.reduced = reduce
    if (!reduce) return
    this.frozen = true
    this.pausedBefore = true
    this.turn = null
    if (this.zoom) {
      this.focus = this.zoom.to
      this.zoom = null
    }
  }
  get inspecting() {
    return !!this.zoom || this.focus > 0
  }
  get scattered() {
    return this.burst !== null
  }
  get moving() {
    return !!this.zoom || !!this.turn
  }
  get busy() {
    return this.moving || this.scattered
  }
  get scatter() {
    if (this.burst === null) return 0
    const t = (this.time - this.burst) / 3.1
    return Math.sin(Math.PI * t) ** 2 * (1 + 0.13 * Math.sin(6 * Math.PI * t))
  }
  get bearing() {
    return this.angle + (45 - this.angle) * this.focus
  }
  aim(angle: number, commit = true) {
    if (this.inspecting) return
    this.turn = null
    this.angle = 90 * clamp(angle / 90)
    if (commit && this.angle === 90) this.revealed = true
  }
  rotate() {
    if (this.inspecting) return
    const to = (this.turn ? this.turn.to === 90 : this.angle >= 89.999) ? 0 : 90
    if (this.reduced) this.aim(to)
    else
      this.turn = {
        from: this.angle,
        to,
        elapsed: 0,
        duration: 1.6 * Math.sqrt(Math.abs(to - this.angle) / 90),
      }
  }
  follow(enter: boolean) {
    if (!this.revealed || this.scattered || (enter === this.inspecting && this.zoom?.to !== 0)) return
    this.turn = null
    if (enter && !this.inspecting) this.pausedBefore = this.frozen
    const to = +enter
    this.zoom = {
      from: this.focus,
      to,
      elapsed: 0,
      duration: this.reduced ? 0 : 1.55 * Math.abs(to - this.focus),
    }
    if (!this.zoom.duration) this.stepZoom(0)
  }
  private stepZoom(dt: number) {
    if (!this.zoom) return
    const z = this.zoom
    z.elapsed += dt
    this.focus = z.duration ? z.from + (z.to - z.from) * ease(clamp(z.elapsed / z.duration)) : z.to
    if (z.elapsed >= z.duration) {
      this.focus = z.to
      if (z.to === 0) this.frozen = this.pausedBefore
      this.zoom = null
    }
  }
  scatterNow() {
    if (!this.frozen && !this.scattered && !this.inspecting) this.burst = this.time
  }
  restore() {
    this.burst = null
  }
  tick(dt: number) {
    if (!this.frozen) {
      this.time += dt
      if (this.burst !== null && this.time - this.burst >= 3.1) this.burst = null
    }
    if (this.turn) {
      const t = this.turn
      t.elapsed += dt
      this.angle = t.from + (t.to - t.from) * ease(clamp(t.elapsed / t.duration))
      if (t.elapsed >= t.duration) this.aim(t.to)
    }
    this.stepZoom(dt)
  }
}

export function loopAngle(seconds: number) {
  const t = clamp((seconds - 1.5) / 5) - clamp((seconds - 9) / 5)
  return 90 * ease(t)
}

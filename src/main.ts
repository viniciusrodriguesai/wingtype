import './style.css'
import { Vector3 } from 'three'
import { loadFace } from './masks'
import { construct } from './geometry'
import { initial, encode, decode, normalize, palettes, type Spec, type Palette } from './spec'
import { Motion, loopAngle } from './motion'
import { Studio } from './studio'
import { diagram } from './diagram'
import { codec, png, recorder } from './export'

const $ = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as T
const source = 'https://github.com/viniciusrodriguesai/wingtype'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const scene = $<HTMLCanvasElement>('scene')
const controls = document.querySelector('main')!
const modal = document.querySelector('dialog')!
const slider = $<HTMLInputElement>('angle')
const icons = {
  pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="3"/></svg>',
  resume: '<svg viewBox="0 0 24 24"><path d="M6 4l13 8-13 8Z"/></svg>',
}

class Wingtype extends HTMLElement {
  studio!: Studio
  motion = new Motion(reduced.matches)
  adaptive = true
  private resolution = 1
  private frames = 0
  private windowTime = 0
  private last = 0
  private dirty = true
  private lost = false
  private generation = 0
  private noticeTimer = 0
  private drag?: { id: number; x: number; y: number; angle: number; start: number; moved: boolean }
  private movie?: { start: number; stop?: ReturnType<typeof recorder> }
  private videoType = codec()
  private original = initial

  async connectedCallback() {
    try {
      if (!scene.getContext('webgl2', { alpha: false, antialias: true })) throw Error()
      this.studio = new Studio(scene)
    } catch {
      this.notify('Wingtype requires WebGL 2. Try a browser with hardware acceleration enabled.', true)
      $('menu').hidden = true
      return
    }
    this.resize()
    await this.openLink()
    this.bind()
    requestAnimationFrame(this.loop)
  }

  private notify(text: string, keep = false) {
    clearTimeout(this.noticeTimer)
    $('notice').textContent = text
    if (!keep) this.noticeTimer = window.setTimeout(() => ($('notice').textContent = ''), 4400)
  }

  private async openLink() {
    const spec = decode(location.hash)
    if (location.hash && !spec) this.notify('Invalid link. Showing the original flock.')
    await this.build(spec ?? initial, true)
  }

  private async build(request: Spec, link = false): Promise<void> {
    const version = ++this.generation
    let s = { ...request }
    try {
      let f
      try {
        f = await construct(s, link)
      } catch (error) {
        if (s.font !== 'sg1') throw error

        const missing = await loadFace('sg1').then(
          () => false,
          () => true,
        )
        if (!missing) throw error
        s.font = 'dm1'
        f = await construct(s)
        if (version === this.generation)
          this.notify('Using a local fallback font. Shared shapes may differ.')
      }
      if (version !== this.generation) return
      if (link) this.original = { ...f.spec }
      this.studio.load(f)
      this.studio.uniforms.pulse.value = -100
      this.motion = new Motion(reduced.matches)
      this.drag = undefined
      this.dirty = true
      if (modal.open) modal.close()
      modal.replaceChildren()
      controls.hidden = false
      this.sync()
      if (!link && s.height !== f.spec.height)
        this.notify('Fitted to ' + f.spec.height + ' rows to preserve the full flock.')
    } catch (error) {
      if (version !== this.generation) return
      if (link && request !== initial) {
        this.notify('Invalid link. Showing the original flock.')
        return this.build(initial, true)
      }
      if ($('error'))
        $('error').textContent = error instanceof Error ? error.message : 'Unable to create the flock.'
      else this.notify('Could not load the local typeface. Reload to try again.', true)
    }
  }

  private resize = () => {
    if (this.movie) return
    this.studio.renderer.setSize(
      Math.max(1, Math.round(innerWidth * this.resolution)),
      Math.max(1, Math.round(innerHeight * this.resolution)),
      false,
    )
    this.dirty = true
  }

  draw = (angle?: number) => {
    const m = this.motion
    this.studio.draw(
      angle ?? m.bearing,
      angle === undefined ? m.focus : 0,
      m.time,
      angle === undefined ? m.scatter : 0,
    )
  }

  private loop = (now: number) => {
    requestAnimationFrame(this.loop)
    const dt = this.last ? Math.min(0.1, Math.max(0, (now - this.last) / 1000)) : 0
    this.last = now
    if (this.lost || document.hidden || !this.studio.flock) return
    if (this.movie) {
      const elapsed = (now - this.movie.start) / 1000
      this.draw(loopAngle(elapsed))
      if (elapsed >= 15) this.finishMovie(false)
      return
    }
    if (modal.open) return
    const m = this.motion
    const active = !m.frozen || m.moving || this.dirty
    if (!active) return
    const before = [m.revealed, m.scattered, m.inspecting, m.frozen, m.angle].join()
    m.tick(dt)
    if (before !== [m.revealed, m.scattered, m.inspecting, m.frozen, m.angle].join()) this.sync()
    this.draw()
    if (!scene.classList.contains('ready')) scene.classList.add('ready')
    this.dirty = false
    if (this.adaptive && !m.busy && !this.drag && !m.inspecting && !m.frozen && dt) {
      this.windowTime += dt
      this.frames++
      if (this.windowTime >= 5) {
        if (this.windowTime / this.frames > 0.036 && this.resolution > 0.75) {
          this.resolution = this.resolution === 1 ? 0.85 : 0.75
          this.resize()
        }
        this.windowTime = this.frames = 0
      }
    } else this.windowTime = this.frames = 0
  }

  private sync() {
    const m = this.motion,
      f = this.studio.flock
    const paused = m.frozen
    const freeze = $('freeze')
    if (freeze.getAttribute('aria-pressed') !== String(paused) || !freeze.textContent) {
      freeze.setAttribute('aria-pressed', String(paused))
      freeze.innerHTML = paused ? icons.resume + 'Resume wings' : icons.pause + 'Freeze wings'
    }
    const restore = paused && m.scattered
    $('restore').hidden = !restore
    this.classList.toggle('closeup', m.inspecting)
    $('turn').hidden = m.inspecting
    $('turn').disabled = restore
    $('follow').hidden = !m.revealed || m.scattered
    if ($('follow').textContent !== (m.inspecting ? 'Return' : 'Follow one'))
      $('follow').innerHTML = m.inspecting
        ? 'Return'
        : '<img alt="" width="20" src="' + import.meta.env.BASE_URL + 'mark.svg">Follow one'
    $('hint').hidden = m.revealed || restore
    $('track').hidden = m.inspecting
    slider.value = String(m.angle)
    slider.setAttribute('aria-valuetext', Math.round(m.angle) + ' degrees')
    const word = m.inspecting
      ? 'Ivory butterfly'
      : m.scattered
        ? 'Scattered butterflies'
        : m.angle === 0
          ? f.spec.a
          : m.angle === 90 && m.revealed
            ? f.spec.b
            : ''
    if ($('announce').textContent !== word) $('announce').textContent = word
    this.dirty = true
  }

  private bind() {
    const rotate = () => {
      this.drag = undefined
      if (!(this.motion.scattered && this.motion.frozen)) this.motion.rotate()
      this.sync()
    }
    $('turn').onclick = rotate
    $('freeze').onclick = () => {
      this.motion.frozen = !this.motion.frozen
      this.sync()
    }
    $('restore').onclick = () => {
      this.motion.restore()
      this.sync()
    }
    $('follow').onclick = () => {
      this.motion.follow(!this.motion.inspecting)
      this.sync()
    }
    $('menu').onclick = () => this.menu()
    slider.oninput = () => {
      this.motion.aim(+slider.value)
      this.sync()
    }
    window.onkeydown = (e) => {
      if (this.movie) {
        if (e.key === 'Escape') this.finishMovie(true)
        return
      }
      if (
        modal.open ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.shiftKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (e.key === 'Escape' && this.motion.inspecting) {
        this.motion.follow(false)
        this.sync()
      }
      if (e.code === 'Space' && !this.motion.inspecting) {
        e.preventDefault()
        rotate()
      }
    }
    scene.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0 || this.movie || this.motion.inspecting) return
      scene.setPointerCapture(e.pointerId)
      this.drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        angle: this.motion.angle,
        start: e.timeStamp,
        moved: false,
      }
    }
    scene.onpointermove = (e) => {
      const d = this.drag
      if (!d || e.pointerId !== d.id) return
      const dx = e.clientX - d.x
      if (!d.moved && Math.hypot(dx, e.clientY - d.y) < 5) return
      d.moved = true
      this.motion.aim(d.angle - (dx * 120) / innerWidth)
      this.sync()
    }
    scene.onpointerup = (e) => {
      const d = this.drag
      if (!d || e.pointerId !== d.id) return
      if (d.moved) this.motion.aim(this.motion.angle)
      else if (e.timeStamp - d.start < 380 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)
        this.ripple(e)
      this.drag = undefined
      this.sync()
    }
    scene.onpointercancel = scene.onlostpointercapture = () => {
      this.drag = undefined
    }
    addEventListener('resize', this.resize)
    addEventListener('hashchange', () => {
      this.finishMovie(true)
      modal.close()
      this.openLink()
    })
    reduced.onchange = () => {
      if (reduced.matches) this.finishMovie(true)
      this.motion.setReduced(reduced.matches)
      this.sync()
    }
    document.onvisibilitychange = () => {
      this.last = 0
      this.drag = undefined
      if (document.hidden) this.finishMovie(true)
    }
    scene.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      this.lost = true
      this.finishMovie(true)
      this.notify('Graphics paused. Waiting for WebGL to recover.', true)
    })
    scene.addEventListener('webglcontextrestored', () => {
      this.lost = false
      this.last = 0
      this.resize()
      this.notify('')
    })
    modal.onclose = () => {
      this.last = 0
      this.dirty = true
    }
  }

  private ripple(e: PointerEvent) {
    const s = this.studio,
      m = this.motion
    if (m.frozen || m.scattered) return
    const v = new Vector3()
    let distance = Infinity,
      nearest = s.flock.ivory
    for (const p of s.flock.anchors) {
      v.copy(p).project(s.camera)
      const d = Math.hypot(
        ((1 + v.x) * innerWidth) / 2 - e.clientX,
        ((1 - v.y) * innerHeight) / 2 - e.clientY,
      )
      if (d < distance) {
        distance = d
        nearest = p
      }
    }
    if (distance > Math.max(22, innerWidth / s.camera.right)) return
    s.uniforms.pulse.value = m.time
    s.uniforms.touch.value.copy(nearest)
  }

  private panel(title: string, html: string) {
    modal.innerHTML =
      '<div class="row"><h2 id="heading"></h2><button class="close" aria-label="Close">×</button></div>' +
      html
    $('heading').textContent = title
    modal.querySelector('button')!.onclick = () => modal.close()
    if (!modal.open) modal.showModal()
    modal.scrollTop = 0
    modal.querySelector('button')!.focus()
  }

  private menu() {
    const m = this.motion
    const locked = !m.revealed && this.studio.flock.spec.surprise
    this.panel('Wingtype', '<nav></nav>')
    const action = (name: string, fn: () => void, disabled = false) => {
      const b = document.createElement('button')
      b.textContent = name
      b.onclick = fn
      b.disabled = disabled
      modal.querySelector('nav')!.appendChild(b)
    }
    if (!locked) action('Make yours', () => this.edit())
    if (!locked && !m.revealed) action('Paper settings', () => this.edit(true))
    action('Share', () => this.share())
    action('Save PNG', () => {
      modal.close()
      png(this.studio, this.draw, false)
    })
    if (m.revealed) {
      action(
        'Save comparison PNG',
        () => {
          modal.close()
          png(this.studio, this.draw, true)
        },
        m.scattered,
      )
      if (this.videoType) action('Record 15s WebM', () => this.startMovie(true), m.scattered)
      action('Play 15s loop', () => this.startMovie(false), m.scattered)
    }
    action(
      'Scatter',
      () => {
        modal.close()
        m.scatterNow()
        this.sync()
      },
      m.frozen || m.scattered || m.inspecting,
    )
    if (m.revealed) action('How it works', () => this.explain())
    action('About', () => this.about())
    action('Reset', () => this.build(this.original))
  }

  private edit(settings = false) {
    const { spec } = this.studio.flock
    this.panel(
      settings ? 'Paper settings' : 'Make yours',
      `<form>
      <label>First word<input id="first" autocomplete="off" spellcheck="false"></label>
      <label>Second word<input id="second" autocomplete="off" spellcheck="false"></label>
      <div id="examples"></div>
      <div class="row"><label>Paper<select id="palette"></select></label>
      <label>Density<select id="density"></select></label></div>
      <p id="error" role="alert" class="error"></p>
      <div class="row"><button id="swap" type="button">Swap</button><button type="submit" class="primary">Apply</button></div>
    </form>`,
    )
    const a = $<HTMLInputElement>('first'),
      b = $<HTMLInputElement>('second')
    if (settings) {
      for (const field of [a, b]) field.parentElement!.hidden = true
      $('examples').hidden = true
      $('swap').hidden = true
    }
    a.value = spec.a
    if (this.motion.revealed) b.value = spec.b
    const color = $<HTMLSelectElement>('palette'),
      density = $<HTMLSelectElement>('density')
    for (const name of palettes) color.add(new Option(name, name))
    color.value = spec.palette
    const profiles = new Map([
      [32, 'Light'],
      [40, 'Balanced'],
      [44, 'Fine'],
      [48, 'Detailed'],
    ])
    if (!profiles.has(spec.height)) profiles.set(spec.height, 'Fitted')
    for (const [h, name] of profiles) density.add(new Option(name + ' · ' + h, String(h)))
    density.value = String(spec.height)
    $('swap').onclick = () => {
      ;[a.value, b.value] = [b.value, a.value]
    }
    for (const [x, y] of [
      ['CODE', 'ART'],
      ['HELLO', 'WORLD'],
      ['JOÃO', 'MUNDO'],
      ['HUMAN', 'AI'],
    ]) {
      if (!this.motion.revealed && (x === spec.b || y === spec.b)) continue
      const button = document.createElement('button')
      button.textContent = x + ' / ' + y
      button.type = 'button'
      button.onclick = () => {
        a.value = x
        b.value = y
      }
      $('examples').appendChild(button)
    }
    modal.querySelector('form')!.onsubmit = (e) => {
      e.preventDefault()
      const next = { ...spec, palette: color.value as Palette, height: +density.value, surprise: false }
      for (const [key, input] of [
        ['a', a],
        ['b', b],
      ] as const) {
        if (settings) continue
        try {
          next[key] = normalize(input.value)
        } catch (error) {
          $('error').textContent = (error as Error).message
          input.focus()
          return
        }
      }
      if (next.a === spec.a && next.b === spec.b && next.height === spec.height) {
        spec.palette = next.palette
        this.studio.setPalette(next.palette)
        modal.close()
        this.sync()
      } else this.build(next)
    }
    if (settings) color.focus()
    else a.focus()
  }

  private share() {
    const { spec } = this.studio.flock
    const live =
      location.origin === 'https://viniciusrodriguesai.github.io' && location.pathname === '/wingtype/'
    this.panel(
      'Share',
      `<label><input type="checkbox" checked id="secret"> Surprise link</label>
      <p>Keep editing locked until the first turn. Both words are in the link. It is not private or encrypted.</p>
      ${live ? '' : '<p>This is a local or preview address. It may only work here.</p>'}
      <label>Link<input id="link" readonly></label>
      <p role="status" id="copied"></p><button id="copy" class="primary">Copy link</button>`,
    )
    const secret = $<HTMLInputElement>('secret'),
      link = $<HTMLInputElement>('link')
    secret.disabled = spec.surprise && !this.motion.revealed
    const update = () => {
      link.value = location.href.split(/[?#]/)[0] + encode({ ...spec, surprise: secret.checked })
      $('copied').textContent = ''
    }
    secret.onchange = update
    update()
    $('copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(link.value)
        $('copied').textContent = 'Copied.'
      } catch {
        link.focus()
        link.select()
        $('copied').textContent = 'Copy the selected link manually.'
      }
    }
  }

  private about() {
    this.panel(
      'About Wingtype',
      `<p>One flock. Two words.<br>Created by Vinicius Rodrigues.</p>
      <p>Drag to turn, or press Space. Tap a wing to start a ripple. Freeze wings to take a closer look.</p>
      <p><a href="${source}" target="_blank" rel="noopener">View source on GitHub</a></p>
      <p><a href="${source}/issues/new" target="_blank" rel="noopener">Suggest a tricky pair or compare placement algorithms</a></p>`,
    )
  }

  private explain() {
    const f = this.studio.flock
    this.panel(
      'How it works',
      `<p>${f.anchors.length.toLocaleString('en-US')} butterflies share two views. Each one has a fixed height, so it lands on the same row in both words. The longer row uses every column once. The shorter row can reuse columns.</p>
      <canvas id="diagram" width="720" height="460"></canvas>
      <label>Choose a point<input type="range" min="0"></label><output></output>
      <p>Extra margin cells · ${f.flecks[0]} front, ${f.flecks[1]} side. When only one word has ink on a row, its points line up in the other word’s margin.</p>`,
    )
    diagram(modal, f)
  }

  private startMovie(record: boolean) {
    modal.close()
    try {
      if (record) this.studio.renderer.setSize(1280, 720, false)
      this.draw(0)
      this.movie = {
        start: performance.now(),
        stop: record ? recorder(scene, this.videoType!) : undefined,
      }
      const cancel = document.createElement('button')
      cancel.id = 'cancel'
      cancel.textContent = record ? 'Cancel recording' : 'Stop loop'
      controls.hidden = true
      $('menu').hidden = true
      this.appendChild(cancel)
      cancel.focus()
      cancel.onclick = () => this.finishMovie(true)
    } catch {
      this.videoFailure()
    }
  }

  private async finishMovie(cancel: boolean) {
    if (!this.movie) return
    const { stop } = this.movie
    this.movie = undefined
    $('cancel').remove()
    controls.hidden = false
    $('menu').hidden = false
    const end = stop?.(cancel)
    this.resize()
    this.last = 0
    try {
      await end
    } catch {
      this.videoFailure()
    }
  }

  private videoFailure() {
    this.videoType = undefined
    this.resize()
    this.notify('Recording unavailable. Try Save PNG or Play 15s loop.')
  }
}
customElements.define('wing-type', Wingtype)

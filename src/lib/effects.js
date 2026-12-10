// ─────────────────────────────────────────────────────────────
// AI VFX — Canvas VFX engine (100% open-source, runs locally)
// Static effects render once; animated effects need a frame loop.
// ─────────────────────────────────────────────────────────────

export const EFFECTS = [
  { id: 'none', label: 'Original', icon: '🖼️', animated: false, desc: 'No effect' },
  { id: 'glitch', label: 'Glitch', icon: '📺', animated: true, desc: 'RGB split + slice displacement' },
  { id: 'neon', label: 'Neon Glow', icon: '💜', animated: false, desc: 'Vivid neon edge glow' },
  { id: 'vhs', label: 'VHS Tape', icon: '📼', animated: true, desc: 'Scanlines, noise & tracking errors' },
  { id: 'hologram', label: 'Hologram', icon: '🔷', animated: true, desc: 'Cyan hologram projection' },
  { id: 'cinematic', label: 'Cinematic', icon: '🎬', animated: false, desc: 'Letterbox + film color grade' },
  { id: 'fire', label: 'Fire Particles', icon: '🔥', animated: true, desc: 'Rising ember particles' },
  { id: 'magic', label: 'Magic Dust', icon: '✨', animated: true, desc: 'Floating sparkle particles' },
  { id: 'matrix', label: 'Matrix Rain', icon: '🟢', animated: true, desc: 'Digital rain overlay' },
  { id: 'lightning', label: 'Lightning', icon: '⚡', animated: true, desc: 'Electric bolts strike' },
  { id: 'pixelate', label: 'Pixelate', icon: '🟦', animated: false, desc: 'Retro mosaic pixels' },
  { id: 'oil', label: 'Oil Painting', icon: '🎨', animated: false, desc: 'Painterly brush strokes' },
  { id: 'emboss', label: 'Emboss 3D', icon: '🧊', animated: false, desc: 'Relief / bas-relief look' },
  { id: 'thermal', label: 'Thermal Vision', icon: '🌡️', animated: false, desc: 'Heat-map color palette' },
  { id: 'nightvision', label: 'Night Vision', icon: '🥽', animated: false, desc: 'Green NVG goggles' },
  { id: 'sketch', label: 'Pencil Sketch', icon: '✏️', animated: false, desc: 'Hand-drawn pencil art' },
  { id: 'watercolor', label: 'Watercolor', icon: '💧', animated: false, desc: 'Soft painted wash' },
  { id: 'vignette', label: 'Vignette', icon: '🌑', animated: false, desc: 'Dark cinematic corners' },
]

// ── helpers ──────────────────────────────────────────────────

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function drawCover(ctx, img, w, h) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const dw = img.naturalWidth * scale
  const dh = img.naturalHeight * scale
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh)
}

// ── static effects ───────────────────────────────────────────

function fxNeon(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  ctx.globalCompositeOperation = 'screen'
  ctx.filter = 'blur(6px) saturate(3) hue-rotate(40deg)'
  drawCover(ctx, img, w, h)
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 0.35
  ctx.fillStyle = '#0ff'
  ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha = 1
}

function fxCinematic(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  // teal & orange grade
  ctx.globalCompositeOperation = 'overlay'
  const grad = ctx.createLinearGradient(0, 0, w, h)
  grad.addColorStop(0, 'rgba(0,128,128,0.35)')
  grad.addColorStop(1, 'rgba(255,140,0,0.30)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
  // letterbox
  const bar = Math.round(h * 0.11)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, bar)
  ctx.fillRect(0, h - bar, w, bar)
  // subtle grain
  addGrain(ctx, w, h, 0.05)
}

function fxPixelate(ctx, img, w, h, intensity = 0.06) {
  const pw = Math.max(2, Math.floor(w * intensity))
  const ph = Math.max(2, Math.floor(h * intensity))
  const small = makeCanvas(pw, ph)
  drawCover(small.getContext('2d'), img, pw, ph)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(small, 0, 0, w, h)
  ctx.imageSmoothingEnabled = true
}

function fxOil(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  const src = ctx.getImageData(0, 0, w, h)
  const out = ctx.createImageData(w, h)
  const R = 4
  const levels = 32
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const counts = new Array(levels).fill(0)
      const sums = Array.from({ length: levels }, () => [0, 0, 0])
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const nx = Math.min(w - 1, Math.max(0, x + dx))
          const ny = Math.min(h - 1, Math.max(0, y + dy))
          const i = (ny * w + nx) * 4
          const lum = (src.data[i] + src.data[i + 1] + src.data[i + 2]) / 3
          const lvl = Math.floor((lum / 256) * levels)
          counts[lvl]++
          sums[lvl][0] += src.data[i]
          sums[lvl][1] += src.data[i + 1]
          sums[lvl][2] += src.data[i + 2]
        }
      }
      let max = 0, best = 0
      for (let l = 0; l < levels; l++) if (counts[l] > max) { max = counts[l]; best = l }
      const o = (y * w + x) * 4
      out.data[o] = sums[best][0] / counts[best]
      out.data[o + 1] = sums[best][1] / counts[best]
      out.data[o + 2] = sums[best][2] / counts[best]
      out.data[o + 3] = 255
    }
  }
  ctx.putImageData(out, 0, 0)
}

function fxEmboss(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  const src = ctx.getImageData(0, 0, w, h)
  const out = ctx.createImageData(w, h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const tl = (Math.max(0, y - 1) * w + Math.max(0, x - 1)) * 4
      const br = (Math.min(h - 1, y + 1) * w + Math.min(w - 1, x + 1)) * 4
      for (let c = 0; c < 3; c++) {
        out.data[i + c] = Math.min(255, Math.max(0, 128 + (src.data[br + c] - src.data[tl + c]) * 1.6))
      }
      out.data[i + 3] = 255
    }
  }
  ctx.putImageData(out, 0, 0)
}

function fxThermal(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  const d = ctx.getImageData(0, 0, w, h)
  const stops = [
    [0, 0, 0], [60, 0, 120], [160, 0, 200], [230, 40, 60],
    [255, 140, 0], [255, 220, 0], [255, 255, 255],
  ]
  for (let i = 0; i < d.data.length; i += 4) {
    const lum = (d.data[i] + d.data[i + 1] + d.data[i + 2]) / 3 / 255
    const pos = lum * (stops.length - 1)
    const idx = Math.min(stops.length - 2, Math.floor(pos))
    const t = pos - idx
    d.data[i] = stops[idx][0] + (stops[idx + 1][0] - stops[idx][0]) * t
    d.data[i + 1] = stops[idx][1] + (stops[idx + 1][1] - stops[idx][1]) * t
    d.data[i + 2] = stops[idx][2] + (stops[idx + 1][2] - stops[idx][2]) * t
  }
  ctx.putImageData(d, 0, 0)
}

function fxNightVision(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  const d = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < d.data.length; i += 4) {
    const lum = (d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11) / 255
    const g = Math.min(255, lum * 300)
    d.data[i] = g * 0.25
    d.data[i + 1] = g
    d.data[i + 2] = g * 0.3
  }
  ctx.putImageData(d, 0, 0)
  addGrain(ctx, w, h, 0.12)
  // NVG frame
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'
  ctx.lineWidth = Math.max(10, w * 0.03)
  ctx.strokeRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(120,255,140,0.9)'
  ctx.font = `bold ${Math.max(14, w * 0.03)}px monospace`
  ctx.fillText('● REC', w * 0.04, h * 0.07)
}

function fxSketch(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  const d = ctx.getImageData(0, 0, w, h)
  const gray = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) {
    gray[i] = d.data[i * 4] * 0.3 + d.data[i * 4 + 1] * 0.59 + d.data[i * 4 + 2] * 0.11
  }
  const out = ctx.createImageData(w, h)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const gx = gray[i - 1] - gray[i + 1]
      const gy = gray[i - w] - gray[i + w]
      const mag = Math.min(255, Math.sqrt(gx * gx + gy * gy) * 2.2)
      const v = 255 - mag
      out.data[i * 4] = v
      out.data[i * 4 + 1] = v
      out.data[i * 4 + 2] = v
      out.data[i * 4 + 3] = 255
    }
  }
  ctx.putImageData(out, 0, 0)
}

function fxWatercolor(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  ctx.globalCompositeOperation = 'overlay'
  ctx.globalAlpha = 0.5
  ctx.filter = 'blur(3px) saturate(1.6)'
  drawCover(ctx, img, w, h)
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
  addGrain(ctx, w, h, 0.04)
}

function fxVignette(ctx, img, w, h) {
  drawCover(ctx, img, w, h)
  const r = Math.max(w, h) * 0.75
  const grad = ctx.createRadialGradient(w / 2, h / 2, r * 0.35, w / 2, h / 2, r)
  grad.addColorStop(0, 'rgba(0,0,0,0)')
  grad.addColorStop(1, 'rgba(0,0,0,0.85)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
}

function addGrain(ctx, w, h, amount) {
  const d = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 255 * amount
    d.data[i] += n
    d.data[i + 1] += n
    d.data[i + 2] += n
  }
  ctx.putImageData(d, 0, 0)
}

const STATIC_FX = {
  none: (ctx, img, w, h) => drawCover(ctx, img, w, h),
  neon: fxNeon,
  cinematic: fxCinematic,
  pixelate: fxPixelate,
  oil: fxOil,
  emboss: fxEmboss,
  thermal: fxThermal,
  nightvision: fxNightVision,
  sketch: fxSketch,
  watercolor: fxWatercolor,
  vignette: fxVignette,
}

export function applyStaticEffect(canvas, img, effectId) {
  const w = canvas.width, h = canvas.height
  const ctx = canvas.getContext('2d')
  const fn = STATIC_FX[effectId] || STATIC_FX.none
  fn(ctx, img, w, h)
}

// ── animated effects ─────────────────────────────────────────

class ParticleSystem {
  constructor(w, h, count, spawn) {
    this.w = w; this.h = h; this.spawn = spawn
    this.particles = Array.from({ length: count }, () => spawn(w, h, true))
  }
  step(ctx, dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt
      p.life -= dt
      if (p.life <= 0 || p.x < -20 || p.x > this.w + 20 || p.y < -20 || p.y > this.h + 20) {
        Object.assign(p, this.spawn(this.w, this.h))
      }
      const a = Math.max(0, Math.min(1, p.life / p.maxLife))
      ctx.globalAlpha = a * (p.alpha ?? 1)
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}

function makeFire(w, h) {
  return () => ({
    x: Math.random() * w,
    y: h + Math.random() * 40,
    vx: (Math.random() - 0.5) * 30,
    vy: -(60 + Math.random() * 140),
    size: 1 + Math.random() * 3.5,
    life: 1.5 + Math.random() * 2,
    maxLife: 3.5,
    color: ['#ffdd55', '#ff9933', '#ff5522', '#ff2200'][Math.floor(Math.random() * 4)],
  })
}

function makeMagic(w, h) {
  return () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 25,
    vy: -(10 + Math.random() * 35),
    size: 0.8 + Math.random() * 2.4,
    life: 2 + Math.random() * 3,
    maxLife: 5,
    color: ['#ffffff', '#ffe9a8', '#a8e6ff', '#ffc4f0'][Math.floor(Math.random() * 4)],
  })
}

function makeMatrix(w, h) {
  return () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: 0,
    vy: 90 + Math.random() * 160,
    size: 1 + Math.random() * 2,
    life: 2 + Math.random() * 3,
    maxLife: 5,
    color: ['#00ff41', '#39ff6a', '#7dff9a'][Math.floor(Math.random() * 3)],
  })
}

export class AnimatedEffect {
  constructor(effectId, img, canvas) {
    this.id = effectId
    this.img = img
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.w = canvas.width
    this.h = canvas.height
    this.t = 0
    this.last = performance.now()
    this.running = false
    this.raf = null
    this.particles = null
    this.bolts = []
    this.initParticles()
  }

  initParticles() {
    const { w, h } = this
    if (this.id === 'fire') this.particles = new ParticleSystem(w, h, 220, makeFire(w, h))
    if (this.id === 'magic') this.particles = new ParticleSystem(w, h, 160, makeMagic(w, h))
    if (this.id === 'matrix') this.particles = new ParticleSystem(w, h, 260, makeMatrix(w, h))
  }

  frame() {
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.t += dt
    const { ctx, w, h, img } = this

    switch (this.id) {
      case 'glitch': this.drawGlitch(); break
      case 'vhs': this.drawVhs(); break
      case 'hologram': this.drawHologram(); break
      case 'lightning': this.drawLightning(); break
      case 'fire':
      case 'magic':
      case 'matrix':
        drawCover(ctx, img, w, h)
        ctx.globalCompositeOperation = 'lighter'
        this.particles?.step(ctx, dt)
        ctx.globalCompositeOperation = 'source-over'
        break
      default:
        drawCover(ctx, img, w, h)
    }
    this.raf = requestAnimationFrame(() => this.frame())
  }

  drawGlitch() {
    const { ctx, w, h, img, t } = this
    drawCover(ctx, img, w, h)
    const intensity = Math.random() < 0.25 ? 1 : 0.25
    // RGB split
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = 0.5 * intensity
    ctx.save()
    ctx.translate(6 * intensity, 0)
    ctx.filter = 'hue-rotate(90deg)'
    drawCover(ctx, img, w, h)
    ctx.restore()
    ctx.save()
    ctx.translate(-6 * intensity, 0)
    ctx.filter = 'hue-rotate(-90deg)'
    drawCover(ctx, img, w, h)
    ctx.restore()
    ctx.filter = 'none'
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    // slice displacement
    const slices = Math.floor(4 + Math.random() * 8 * intensity)
    for (let i = 0; i < slices; i++) {
      const sy = Math.random() * h
      const sh = 4 + Math.random() * 30
      const dx = (Math.random() - 0.5) * 60 * intensity
      const slice = ctx.getImageData(0, sy, w, sh)
      ctx.putImageData(slice, dx, sy)
    }
    // occasional black bars
    if (Math.random() < 0.08) {
      ctx.fillStyle = '#000'
      ctx.fillRect(0, Math.random() * h, w, 2 + Math.random() * 8)
    }
    void t
  }

  drawVhs() {
    const { ctx, w, h, img } = this
    drawCover(ctx, img, w, h)
    // chromatic aberration
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = 0.35
    ctx.save(); ctx.translate(3, 0); ctx.filter = 'hue-rotate(120deg)'; drawCover(ctx, img, w, h); ctx.restore()
    ctx.save(); ctx.translate(-3, 0); ctx.filter = 'hue-rotate(-120deg)'; drawCover(ctx, img, w, h); ctx.restore()
    ctx.filter = 'none'
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    // scanlines
    ctx.fillStyle = 'rgba(0,0,0,0.22)'
    for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
    // tracking band
    const bandY = (this.t * 120) % (h + 120) - 60
    ctx.fillStyle = 'rgba(255,255,255,0.10)'
    ctx.fillRect(0, bandY, w, 26)
    // noise
    const d = ctx.getImageData(0, 0, w, h)
    for (let i = 0; i < d.data.length; i += 16) {
      const n = (Math.random() - 0.5) * 40
      d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n
    }
    ctx.putImageData(d, 0, 0)
    // timestamp
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.font = `bold ${Math.max(14, w * 0.028)}px monospace`
    ctx.fillText('▶ PLAY  SP 0:00:00', w * 0.03, h * 0.06)
  }

  drawHologram() {
    const { ctx, w, h, img, t } = this
    ctx.fillStyle = '#020a12'
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = 0.9
    ctx.filter = 'hue-rotate(160deg) saturate(2.5) brightness(1.2)'
    const flicker = 0.85 + Math.random() * 0.15
    ctx.globalAlpha = flicker
    drawCover(ctx, img, w, h)
    ctx.filter = 'none'
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    // scanlines
    ctx.fillStyle = 'rgba(0,255,255,0.08)'
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)
    // moving scan band
    const bandY = ((t * 90) % (h + 80)) - 40
    const grad = ctx.createLinearGradient(0, bandY, 0, bandY + 60)
    grad.addColorStop(0, 'rgba(0,255,255,0)')
    grad.addColorStop(0.5, 'rgba(0,255,255,0.18)')
    grad.addColorStop(1, 'rgba(0,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, bandY, w, 60)
    // frame
    ctx.strokeStyle = 'rgba(0,255,255,0.5)'
    ctx.lineWidth = 2
    ctx.strokeRect(8, 8, w - 16, h - 16)
  }

  drawLightning() {
    const { ctx, w, h, img } = this
    drawCover(ctx, img, w, h)
    // spawn bolts
    if (Math.random() < 0.06) {
      const sx = Math.random() * w
      const pts = [{ x: sx, y: -10 }]
      let y = -10
      while (y < h * 0.75) {
        y += 20 + Math.random() * 40
        pts.push({ x: pts[pts.length - 1].x + (Math.random() - 0.5) * 60, y })
      }
      this.bolts.push({ pts, life: 0.25 + Math.random() * 0.2 })
    }
    // flash
    if (this.bolts.length) {
      ctx.fillStyle = `rgba(200,220,255,${0.10 * this.bolts.length})`
      ctx.fillRect(0, 0, w, h)
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]
      b.life -= 1 / 60
      if (b.life <= 0) { this.bolts.splice(i, 1); continue }
      ctx.strokeStyle = `rgba(180,210,255,${Math.min(1, b.life * 4)})`
      ctx.lineWidth = 2.5
      ctx.shadowColor = '#88aaff'
      ctx.shadowBlur = 18
      ctx.beginPath()
      ctx.moveTo(b.pts[0].x, b.pts[0].y)
      for (const p of b.pts) ctx.lineTo(p.x, p.y)
      ctx.stroke()
      ctx.shadowBlur = 0
    }
  }

  start() {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    this.frame()
  }

  stop() {
    this.running = false
    if (this.raf) cancelAnimationFrame(this.raf)
  }
}

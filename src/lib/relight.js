// ─────────────────────────────────────────────────────────────
// Relight — cinematic lighting passes (open-source, local)
// Directional light, color temperature, exposure, rim glow,
// vignette. Presets + full manual control. Image & video.
// ─────────────────────────────────────────────────────────────

export const RELIGHT_PRESETS = [
  {
    id: 'golden', label: '🌅 Golden Hour',
    light: { angle: 35, intensity: 0.55, warmth: 0.8, color: '#ff9a3c' },
    exposure: 1.05, contrast: 1.08, saturation: 1.15, glow: 0.25, vignette: 0.35, rim: 0.3,
  },
  {
    id: 'neon', label: '💜 Neon Night',
    light: { angle: 210, intensity: 0.6, warmth: -0.4, color: '#7c3aed' },
    exposure: 0.95, contrast: 1.2, saturation: 1.5, glow: 0.45, vignette: 0.55, rim: 0.5,
  },
  {
    id: 'moonlight', label: '🌙 Moonlight',
    light: { angle: 300, intensity: 0.5, warmth: -0.9, color: '#7dd3fc' },
    exposure: 0.9, contrast: 1.1, saturation: 0.85, glow: 0.2, vignette: 0.5, rim: 0.35,
  },
  {
    id: 'studio', label: '💡 Studio Softbox',
    light: { angle: 90, intensity: 0.45, warmth: 0.1, color: '#ffffff' },
    exposure: 1.1, contrast: 1.05, saturation: 1.05, glow: 0.15, vignette: 0.25, rim: 0.2,
  },
  {
    id: 'horror', label: '😱 Horror Flicker',
    light: { angle: 180, intensity: 0.7, warmth: -0.6, color: '#22c55e' },
    exposure: 0.85, contrast: 1.35, saturation: 0.7, glow: 0.3, vignette: 0.7, rim: 0.4,
  },
  {
    id: 'sunset', label: '🌇 Sunset Drama',
    light: { angle: 15, intensity: 0.65, warmth: 1, color: '#f43f5e' },
    exposure: 1.0, contrast: 1.15, saturation: 1.3, glow: 0.35, vignette: 0.45, rim: 0.45,
  },
  {
    id: 'none', label: 'Original',
    light: { angle: 90, intensity: 0, warmth: 0, color: '#ffffff' },
    exposure: 1, contrast: 1, saturation: 1, glow: 0, vignette: 0, rim: 0,
  },
]

/**
 * Apply relight passes to a canvas in place.
 * @param {HTMLCanvasElement} canvas
 * @param {object} params - preset-shaped object
 */
export function applyRelight(canvas, params) {
  const w = canvas.width, h = canvas.height
  const ctx = canvas.getContext('2d')
  const { light, exposure, contrast, saturation, glow, vignette, rim } = params

  // 1) base adjustments via ctx.filter on a copy
  const src = document.createElement('canvas')
  src.width = w; src.height = h
  src.getContext('2d').drawImage(canvas, 0, 0)
  ctx.clearRect(0, 0, w, h)
  ctx.filter = `brightness(${exposure}) contrast(${contrast}) saturate(${saturation})`
  ctx.drawImage(src, 0, 0)
  ctx.filter = 'none'

  // 2) directional light (screen gradient from light direction)
  if (light.intensity > 0) {
    const rad = (light.angle * Math.PI) / 180
    const cx = w / 2 + Math.cos(rad) * w * 0.6
    const cy = h / 2 + Math.sin(rad) * h * 0.6
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.9)
    grad.addColorStop(0, hexToRgba(light.color, light.intensity * 0.55))
    grad.addColorStop(1, hexToRgba(light.color, 0))
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    // opposite side shadow (multiply)
    const grad2 = ctx.createRadialGradient(w - cx, h - cy, 0, w - cx, h - cy, Math.max(w, h) * 0.8)
    grad2.addColorStop(0, `rgba(0,0,10,${light.intensity * 0.35})`)
    grad2.addColorStop(1, 'rgba(0,0,10,0)')
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = grad2
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
  }

  // 3) color temperature wash
  if (light.warmth !== 0) {
    ctx.globalCompositeOperation = light.warmth > 0 ? 'overlay' : 'overlay'
    ctx.fillStyle = light.warmth > 0
      ? `rgba(255,150,50,${Math.abs(light.warmth) * 0.18})`
      : `rgba(80,140,255,${Math.abs(light.warmth) * 0.18})`
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
  }

  // 4) rim glow (screen blurred copy)
  if (rim > 0) {
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = rim * 0.5
    ctx.filter = `blur(${Math.max(4, w * 0.01)}px) brightness(1.4)`
    ctx.drawImage(src, 0, 0)
    ctx.filter = 'none'
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  // 5) bloom glow
  if (glow > 0) {
    ctx.globalCompositeOperation = 'screen'
    ctx.globalAlpha = glow * 0.35
    ctx.filter = `blur(${Math.max(8, w * 0.02)}px)`
    ctx.drawImage(src, 0, 0)
    ctx.filter = 'none'
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  // 6) vignette
  if (vignette > 0) {
    const r = Math.max(w, h) * 0.75
    const grad = ctx.createRadialGradient(w / 2, h / 2, r * 0.35, w / 2, h / 2, r)
    grad.addColorStop(0, 'rgba(0,0,0,0)')
    grad.addColorStop(1, `rgba(0,0,0,${vignette * 0.9})`)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
  }
}

function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return `rgba(${r},${g},${b},${alpha})`
}

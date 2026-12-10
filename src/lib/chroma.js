// ─────────────────────────────────────────────────────────────
// Chroma key + compositing — green/blue screen, spill control,
// manual masks, background replacement. All local & open-source.
// ─────────────────────────────────────────────────────────────

/**
 * Apply chroma key to a canvas in place.
 * @param {HTMLCanvasElement} canvas
 * @param {{ keyColor: [number,number,number], tolerance: number, spill: number, feather: number }} opts
 *   tolerance 0-100, spill 0-100 (despill strength), feather 0-100 (edge softness)
 */
export function chromaKey(canvas, { keyColor, tolerance = 40, spill = 50, feather = 20 }) {
  const w = canvas.width, h = canvas.height
  const ctx = canvas.getContext('2d')
  const imgData = ctx.getImageData(0, 0, w, h)
  const d = imgData.data
  const [kr, kg, kb] = keyColor
  const tol = (tolerance / 100) * 255
  const fea = Math.max(1, (feather / 100) * 120)
  const spillAmt = spill / 100

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2]
    const dist = Math.sqrt((r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2)
    if (dist < tol + fea) {
      // alpha ramp: 0 inside tolerance, 1 outside tolerance+feather
      const t = Math.max(0, Math.min(1, (dist - tol) / fea))
      d[i + 3] = Math.round(d[i + 3] * t)
      // despill: pull color toward neutral by reducing the key channel dominance
      if (spillAmt > 0) {
        const avg = (r + g + b) / 3
        const strength = (1 - t) * spillAmt
        d[i] = r + (avg - r) * strength * 0.6
        d[i + 1] = g + (avg - g) * strength * 0.6
        d[i + 2] = b + (avg - b) * strength * 0.6
      }
    }
  }
  ctx.putImageData(imgData, 0, 0)
}

/**
 * Composite a (keyed) foreground canvas over a background.
 * @param {HTMLCanvasElement} out - output canvas
 * @param {HTMLCanvasElement} fg - keyed foreground
 * @param {{ type: 'color'|'gradient'|'image'|'video', value?: any, videoEl?: HTMLVideoElement }} bg
 */
export function compositeOver(out, fg, bg) {
  const w = out.width, h = out.height
  const ctx = out.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  if (bg.type === 'color') {
    ctx.fillStyle = bg.value || '#000000'
    ctx.fillRect(0, 0, w, h)
  } else if (bg.type === 'gradient') {
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, bg.value?.[0] || '#1a1a40')
    grad.addColorStop(1, bg.value?.[1] || '#4a1a40')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
  } else if (bg.type === 'image' && bg.value) {
    drawCover(ctx, bg.value, w, h)
  } else if (bg.type === 'video' && bg.videoEl) {
    drawCover(ctx, bg.videoEl, w, h)
  }
  ctx.drawImage(fg, 0, 0)
}

export function drawCover(ctx, source, w, h) {
  const sw = source.videoWidth || source.naturalWidth || source.width
  const sh = source.videoHeight || source.naturalHeight || source.height
  if (!sw || !sh) return
  const scale = Math.max(w / sw, h / sh)
  const dw = sw * scale
  const dh = sh * scale
  ctx.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh)
}

/** Apply a manual mask (Uint8Array w*h, 1 = foreground keep) to canvas alpha. */
export function applyMask(canvas, mask, feather = 2) {
  const w = canvas.width, h = canvas.height
  const ctx = canvas.getContext('2d')
  const imgData = ctx.getImageData(0, 0, w, h)
  const d = imgData.data
  // simple box blur on mask for soft edges
  const soft = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0, n = 0
      for (let dy = -feather; dy <= feather; dy++) {
        for (let dx = -feather; dx <= feather; dx++) {
          const nx = x + dx, ny = y + dy
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
          sum += mask[ny * w + nx]; n++
        }
      }
      soft[y * w + x] = sum / n
    }
  }
  for (let i = 0; i < w * h; i++) {
    d[i * 4 + 3] = Math.round(d[i * 4 + 3] * soft[i])
  }
  ctx.putImageData(imgData, 0, 0)
}

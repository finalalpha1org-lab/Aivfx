// ─────────────────────────────────────────────────────────────
// Generative Fill — local push-pull inpainting (open-source)
// Fills masked areas by diffusing surrounding pixels inward.
// Works offline, no AI download needed.
// ─────────────────────────────────────────────────────────────

/**
 * Fill masked pixels on a canvas using multi-scale push-pull.
 * @param {HTMLCanvasElement} canvas - image canvas (modified in place)
 * @param {Uint8ClampedArray} mask - 1 where pixel needs filling (w*h)
 */
export function pushPullFill(canvas, mask) {
  const w = canvas.width
  const h = canvas.height
  const ctx = canvas.getContext('2d')
  const imgData = ctx.getImageData(0, 0, w, h)
  const data = imgData.data

  // Work on a downscaled copy for speed, then upscale result
  const scale = Math.max(1, Math.floor(Math.max(w, h) / 512))
  const sw = Math.ceil(w / scale)
  const sh = Math.ceil(h / scale)

  // downscale image + mask
  const small = document.createElement('canvas')
  small.width = sw; small.height = sh
  const sctx = small.getContext('2d')
  sctx.drawImage(canvas, 0, 0, sw, sh)
  const sData = sctx.getImageData(0, 0, sw, sh).data

  const sMask = new Uint8Array(sw * sh)
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const ox = Math.min(w - 1, x * scale)
      const oy = Math.min(h - 1, y * scale)
      sMask[y * sw + x] = mask[oy * w + ox] ? 1 : 0
    }
  }

  // iterative diffusion: masked pixels take average of neighbors
  const buf = new Float32Array(sw * sh * 3)
  for (let i = 0; i < sw * sh; i++) {
    buf[i * 3] = sData[i * 4]
    buf[i * 3 + 1] = sData[i * 4 + 1]
    buf[i * 3 + 2] = sData[i * 4 + 2]
  }

  const iterations = 400
  for (let iter = 0; iter < iterations; iter++) {
    const src = new Float32Array(buf)
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const i = y * sw + x
        if (!sMask[i]) continue
        let r = 0, g = 0, b = 0, n = 0
        const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
        for (const [dx, dy] of neighbors) {
          const nx = x + dx, ny = y + dy
          if (nx < 0 || ny < 0 || nx >= sw || ny >= sh) continue
          const ni = ny * sw + nx
          r += src[ni * 3]; g += src[ni * 3 + 1]; b += src[ni * 3 + 2]; n++
        }
        if (n > 0) {
          buf[i * 3] = r / n
          buf[i * 3 + 1] = g / n
          buf[i * 3 + 2] = b / n
        }
      }
    }
  }

  // write back to small canvas
  const out = sctx.getImageData(0, 0, sw, sh)
  for (let i = 0; i < sw * sh; i++) {
    if (!sMask[i]) continue
    out.data[i * 4] = buf[i * 3]
    out.data[i * 4 + 1] = buf[i * 3 + 1]
    out.data[i * 4 + 2] = buf[i * 3 + 2]
    out.data[i * 4 + 3] = 255
  }
  sctx.putImageData(out, 0, 0)

  // upscale filled small canvas back onto main canvas (only masked areas)
  const up = document.createElement('canvas')
  up.width = w; up.height = h
  up.getContext('2d').drawImage(small, 0, 0, w, h)
  const upData = up.getContext('2d').getImageData(0, 0, w, h).data
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) continue
    data[i * 4] = upData[i * 4]
    data[i * 4 + 1] = upData[i * 4 + 1]
    data[i * 4 + 2] = upData[i * 4 + 2]
    data[i * 4 + 3] = 255
  }
  ctx.putImageData(imgData, 0, 0)
}

/** Blur-fill: replace masked region with heavily blurred version (fast, hides objects). */
export function blurFill(canvas, mask, blurPx = 24) {
  const w = canvas.width, h = canvas.height
  const ctx = canvas.getContext('2d')
  const blurred = document.createElement('canvas')
  blurred.width = w; blurred.height = h
  const bctx = blurred.getContext('2d')
  bctx.filter = `blur(${blurPx}px)`
  bctx.drawImage(canvas, 0, 0)
  bctx.filter = 'none'
  const imgData = ctx.getImageData(0, 0, w, h)
  const bData = bctx.getImageData(0, 0, w, h).data
  for (let i = 0; i < w * h; i++) {
    if (!mask[i]) continue
    imgData.data[i * 4] = bData[i * 4]
    imgData.data[i * 4 + 1] = bData[i * 4 + 1]
    imgData.data[i * 4 + 2] = bData[i * 4 + 2]
  }
  ctx.putImageData(imgData, 0, 0)
}

/** Pixelate-fill: mosaic over masked region. */
export function pixelateFill(canvas, mask, block = 16) {
  const w = canvas.width, h = canvas.height
  const ctx = canvas.getContext('2d')
  const imgData = ctx.getImageData(0, 0, w, h)
  const data = imgData.data
  const copy = new Uint8ClampedArray(data)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!mask[i]) continue
      const bx = Math.floor(x / block) * block + Math.floor(block / 2)
      const by = Math.floor(y / block) * block + Math.floor(block / 2)
      const si = (Math.min(h - 1, by) * w + Math.min(w - 1, bx)) * 4
      data[i * 4] = copy[si]
      data[i * 4 + 1] = copy[si + 1]
      data[i * 4 + 2] = copy[si + 2]
    }
  }
  ctx.putImageData(imgData, 0, 0)
}

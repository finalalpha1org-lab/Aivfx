// ─────────────────────────────────────────────────────────────
// Reframe — change aspect ratio with smart crop / blur fill /
// mirror fill. Works on images and video frames.
// ─────────────────────────────────────────────────────────────

export const RATIOS = [
  { id: '16:9', label: '16:9 Landscape', w: 16, h: 9 },
  { id: '9:16', label: '9:16 Vertical', w: 9, h: 16 },
  { id: '1:1', label: '1:1 Square', w: 1, h: 1 },
  { id: '4:5', label: '4:5 Portrait', w: 4, h: 5 },
  { id: '21:9', label: '21:9 Cinematic', w: 21, h: 9 },
  { id: '4:3', label: '4:3 Classic', w: 4, h: 3 },
]

export const FILL_MODES = [
  { id: 'crop', label: '✂️ Smart Crop (center)' },
  { id: 'blur', label: '🌫️ Blur Fill' },
  { id: 'mirror', label: '🪞 Mirror Fill' },
  { id: 'solid', label: '⬛ Solid Fill' },
]

/**
 * Draw source into out canvas at target ratio.
 * @param {HTMLCanvasElement} out
 * @param {CanvasImageSource} source
 * @param {number} ratioW @param {number} ratioH
 * @param {string} mode - crop|blur|mirror|solid
 * @param {string} solidColor
 */
export function reframeDraw(out, source, ratioW, ratioH, mode = 'crop', solidColor = '#000000') {
  const sw = source.videoWidth || source.naturalWidth || source.width
  const sh = source.videoHeight || source.naturalHeight || source.height
  if (!sw || !sh) return
  const targetRatio = ratioW / ratioH
  const srcRatio = sw / sh

  // output size: fit within source bounds, keep it reasonable
  let ow, oh
  if (srcRatio > targetRatio) {
    oh = sh
    ow = Math.round(sh * targetRatio)
  } else {
    ow = sw
    oh = Math.round(sw / targetRatio)
  }
  // upscale a bit for nicer output (max 1280 on long side)
  const longSide = Math.max(ow, oh)
  if (longSide < 1280) {
    const k = 1280 / longSide
    ow = Math.round(ow * k)
    oh = Math.round(oh * k)
  }
  out.width = ow
  out.height = oh
  const ctx = out.getContext('2d')

  if (mode === 'crop') {
    // center crop
    const cw = srcRatio > targetRatio ? sh * targetRatio : sw
    const ch = srcRatio > targetRatio ? sh : sw / targetRatio
    ctx.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, ow, oh)
  } else if (mode === 'blur') {
    // blurred full image as background + sharp fit on top
    ctx.filter = `blur(${Math.max(20, ow * 0.03)}px) brightness(0.7)`
    ctx.drawImage(source, 0, 0, ow, oh)
    ctx.filter = 'none'
    const scale = Math.min(ow / sw, oh / sh)
    const dw = sw * scale, dh = sh * scale
    ctx.drawImage(source, (ow - dw) / 2, (oh - dh) / 2, dw, dh)
  } else if (mode === 'mirror') {
    // mirrored edges fill
    const scale = Math.min(ow / sw, oh / sh)
    const dw = sw * scale, dh = sh * scale
    const dx = (ow - dw) / 2, dy = (oh - dh) / 2
    // draw mirrored copies around
    ctx.save()
    ctx.translate(dx, dy)
    ctx.drawImage(source, 0, 0, dw, dh)
    ctx.restore()
    // left/right mirrors
    ctx.save(); ctx.translate(dx, dy); ctx.scale(-1, 1); ctx.drawImage(source, -dw, 0, dw, dh); ctx.restore()
    ctx.save(); ctx.translate(dx + dw, dy); ctx.scale(-1, 1); ctx.drawImage(source, 0, 0, dw, dh); ctx.restore()
    // top/bottom mirrors
    ctx.save(); ctx.translate(dx, dy); ctx.scale(1, -1); ctx.drawImage(source, 0, -dh, dw, dh); ctx.restore()
    ctx.save(); ctx.translate(dx, dy + dh); ctx.scale(1, -1); ctx.drawImage(source, 0, 0, dw, dh); ctx.restore()
    // corners
    ctx.save(); ctx.translate(dx, dy); ctx.scale(-1, -1); ctx.drawImage(source, -dw, -dh, dw, dh); ctx.restore()
    ctx.save(); ctx.translate(dx + dw, dy + dh); ctx.scale(-1, -1); ctx.drawImage(source, 0, 0, dw, dh); ctx.restore()
    ctx.save(); ctx.translate(dx + dw, dy); ctx.scale(-1, -1); ctx.drawImage(source, 0, -dh, dw, dh); ctx.restore()
    ctx.save(); ctx.translate(dx, dy + dh); ctx.scale(-1, -1); ctx.drawImage(source, -dw, 0, dw, dh); ctx.restore()
  } else {
    ctx.fillStyle = solidColor
    ctx.fillRect(0, 0, ow, oh)
    const scale = Math.min(ow / sw, oh / sh)
    const dw = sw * scale, dh = sh * scale
    ctx.drawImage(source, (ow - dw) / 2, (oh - dh) / 2, dw, dh)
  }
}

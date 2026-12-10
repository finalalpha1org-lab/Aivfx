// ─────────────────────────────────────────────────────────────
// AI VFX — Free & Open-Source AI engine
// Uses Pollinations.ai (FLUX open model) — no API key, no cost.
// Docs: https://pollinations.ai
// ─────────────────────────────────────────────────────────────

const IMAGE_BASE = 'https://image.pollinations.ai/prompt'
const GEN_BASE = 'https://gen.pollinations.ai/image'

export const MODELS = [
  { id: 'flux', label: 'FLUX (best quality)' },
  { id: 'turbo', label: 'Turbo (fastest)' },
  { id: 'kontext', label: 'Kontext (editing)' },
]

export const STYLES = [
  { id: '', label: 'No style' },
  { id: 'cinematic film still, dramatic lighting, anamorphic lens flare, shallow depth of field', label: '🎬 Cinematic' },
  { id: 'cyberpunk, neon lights, rain reflections, futuristic', label: '🌆 Cyberpunk' },
  { id: 'anime style, studio ghibli inspired, vibrant colors', label: '🌸 Anime' },
  { id: 'photorealistic, 8k, ultra detailed, professional photography', label: '📷 Photorealistic' },
  { id: 'dark fantasy, moody atmosphere, volumetric fog', label: '🐉 Dark Fantasy' },
  { id: 'retro 80s synthwave, chrome, sunset gradient sky', label: '🌇 Synthwave' },
  { id: 'watercolor painting, soft brush strokes, artistic', label: '🎨 Watercolor' },
  { id: '3d render, octane render, pixar style, cute', label: '🧸 3D Pixar' },
  { id: 'vintage film grain, 35mm, nostalgic, warm tones', label: '📼 Vintage Film' },
  { id: 'comic book style, bold ink outlines, halftone dots', label: '💥 Comic' },
  { id: 'steampunk, brass gears, victorian machinery', label: '⚙️ Steampunk' },
]

export const SIZES = [
  { id: 'square', label: 'Square 1:1', w: 1024, h: 1024 },
  { id: 'portrait', label: 'Portrait 3:4', w: 768, h: 1024 },
  { id: 'landscape', label: 'Landscape 16:9', w: 1280, h: 720 },
  { id: 'wide', label: 'Wide 21:9', w: 1344, h: 576 },
  { id: 'story', label: 'Story 9:16', w: 576, h: 1024 },
]

/**
 * Text → Image via Pollinations (free, no key).
 * Returns a Blob of the generated image.
 */
export async function generateImage({ prompt, model = 'flux', width = 1024, height = 1024, seed, style = '', signal }) {
  const fullPrompt = style ? `${prompt}, ${style}` : prompt
  const params = new URLSearchParams({
    width: String(width),
    height: String(height),
    seed: String(seed ?? Math.floor(Math.random() * 999999)),
    model,
    nologo: 'true',
    enhance: 'true',
    safe: 'false',
  })
  const url = `${IMAGE_BASE}/${encodeURIComponent(fullPrompt)}?${params}`
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`Image generation failed (${res.status}). Please try again.`)
  return await res.blob()
}

/**
 * Image → Image (style transfer / edit) via Pollinations.
 * Tries POST multipart first, falls back to GET with data-URL.
 */
export async function transformImage({ imageBlob, prompt, model = 'kontext', seed, signal }) {
  const fullPrompt = prompt || 'transform this image into a stunning cinematic artwork'
  const s = String(seed ?? Math.floor(Math.random() * 999999))

  // Attempt 1: POST multipart to gen.pollinations.ai
  try {
    const form = new FormData()
    form.append('image', imageBlob, 'input.png')
    form.append('prompt', fullPrompt)
    form.append('model', model)
    form.append('seed', s)
    form.append('nologo', 'true')
    const res = await fetch(`${GEN_BASE}/${encodeURIComponent(fullPrompt)}`, {
      method: 'POST',
      body: form,
      signal,
    })
    if (res.ok) return await res.blob()
  } catch (e) {
    if (e?.name === 'AbortError') throw e
    // fall through to GET fallback
  }

  // Attempt 2: GET with base64 data URL (works for smaller images)
  const dataUrl = await blobToDataUrl(imageBlob)
  const params = new URLSearchParams({
    image: dataUrl,
    model,
    seed: s,
    nologo: 'true',
    enhance: 'true',
  })
  const res = await fetch(`${GEN_BASE}/${encodeURIComponent(fullPrompt)}?${params}`, { signal })
  if (!res.ok) throw new Error(`Image transform failed (${res.status}). Please try again.`)
  return await res.blob()
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

export function blobToObjectUrl(blob) {
  return URL.createObjectURL(blob)
}

export async function urlToBlob(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error('Failed to load image')
  return await res.blob()
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

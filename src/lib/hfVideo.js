// Browser-only text-to-video through public Hugging Face Spaces.
// Spaces are independently operated and may be private, sleeping, changed, or queued.
import { Client } from '@gradio/client'

export const VIDEO_SPACES = [
  { id: 'MultimodalArt/wan-2-1', label: 'Wan 2.1 · MultimodalArt community Space' },
  { id: 'Lightricks/LTX-Video', label: 'LTX-Video · Lightricks Space' },
  { id: 'Wan-AI/Wan2.1', label: 'Wan 2.1 · Wan-AI Space' },
  { id: 'MultimodalArt/CogVideoX', label: 'CogVideoX · community Space' },
]

const synonyms = {
  prompt: ['prompt', 'text', 'description', 'positive_prompt', 'input_text'],
  negative_prompt: ['negative_prompt', 'negative', 'negative_text'],
  num_frames: ['num_frames', 'frames', 'video_length', 'length'],
  width: ['width', 'video_width', 'w'],
  height: ['height', 'video_height', 'h'],
  num_inference_steps: ['num_inference_steps', 'steps', 'inference_steps'],
  guidance_scale: ['guidance_scale', 'guidance', 'cfg_scale'],
  seed: ['seed', 'random_seed'],
}

export async function generateVideoHF(prompt, onStatus, selectedSpaceId = '') {
  const spaces = selectedSpaceId ? VIDEO_SPACES.filter((space) => space.id === selectedSpaceId) : VIDEO_SPACES
  if (!spaces.length) throw new Error('Selected video Space is not in the configured list.')
  const errors = []
  for (const space of spaces) {
    try {
      onStatus?.(`Checking public Space ${space.label}…`)
      const client = await Client.connect(space.id)
      const api = await client.view_api()
      const endpoints = { ...api.named_endpoints, ...api.unnamed_endpoints }
      const match = Object.entries(endpoints).find(([, info]) => {
        const params = info.parameters || []
        return params.some((p) => /prompt|text|description/i.test(`${p.parameter_name} ${p.label}`)) &&
          (info.returns || []).some((p) => /video|file|gradio\.(video|file)/i.test(`${p.component} ${p.label} ${p.type?.type || ''}`))
      })
      if (!match) throw new Error('This Space has no discoverable text-to-video API; its interface may have changed.')
      const [endpoint, info] = match
      const data = {}
      const params = info.parameters || []
      const values = {
        prompt,
        negative_prompt: 'blurry, low quality, distorted, watermark',
        num_frames: 49,
        width: 832,
        height: 480,
        num_inference_steps: 25,
        guidance_scale: 5,
        seed: Math.floor(Math.random() * 999999),
      }
      for (const p of params) {
        const name = String(p.parameter_name || p.label || '').toLowerCase().replace(/[^a-z0-9_]/g, '_')
        let value
        for (const [key, candidates] of Object.entries(synonyms)) {
          if (candidates.includes(name)) { value = values[key]; break }
        }
        if (value === undefined) {
          if (p.parameter_has_default || p.parameter_default !== undefined) continue
          if (/prompt|text|description/i.test(name)) value = prompt
          else if (/negative/i.test(name)) value = values.negative_prompt
          else if (/seed/i.test(name)) value = values.seed
          else if (/steps/i.test(name)) value = values.num_inference_steps
          else if (/width/i.test(name)) value = values.width
          else if (/height/i.test(name)) value = values.height
          else if (/frames|length/i.test(name)) value = values.num_frames
          else if (/guidance|cfg/i.test(name)) value = values.guidance_scale
          else throw new Error(`Cannot safely fill required Space input “${p.label || p.parameter_name}”.`)
        }
        data[p.parameter_name] = value
      }
      onStatus?.(`Generating with ${space.label}. A free public queue may take several minutes…`)
      const result = await client.predict(endpoint, data)
      const file = findVideoFile(result)
      if (!file) throw new Error('Space completed without returning a recognizable video file.')
      onStatus?.('Downloading generated video…')
      const response = await fetch(file.url)
      if (!response.ok) throw new Error(`Video download failed (HTTP ${response.status}).`)
      const blob = await response.blob()
      if (!blob.type.startsWith('video/')) throw new Error(`Space returned unexpected content (${blob.type || 'unknown type'}).`)
      return blob
    } catch (error) {
      const message = error?.message || 'request failed'
      const auth = /401|403|private|unauthorized|authentication/i.test(message)
      errors.push(`${space.label}: ${auth ? 'not publicly accessible (authentication required or private Space)' : message}`)
      onStatus?.(`${space.label} unavailable; ${spaces.length > 1 ? 'trying next public candidate…' : 'no fallback selected.'}`)
    }
  }
  throw new Error(
    `${selectedSpaceId ? 'The selected Hugging Face Space is unavailable or its API changed.' : 'No configured public video Space is currently usable.'}\n` +
    `${errors.join('\n')}\n\nThese community Spaces are not guaranteed free/online. A 401/403 means the Space is private or requires authentication; AIVFX does not ask for or store a token. Try another public Space later, or use local frame/VFX tools.`
  )
}

function findVideoFile(result) {
  const walk = (node) => {
    if (!node) return null
    if (typeof node === 'string' && /\.(mp4|webm|mov|gif)(\?|$)/i.test(node)) return { url: node }
    if (Array.isArray(node)) { for (const item of node) { const found = walk(item); if (found) return found } return null }
    if (typeof node === 'object') {
      if (node.url && /\.(mp4|webm|mov|gif)(\?|$)/i.test(node.url)) return { url: node.url }
      if (node.path && /\.(mp4|webm|mov|gif)(\?|$)/i.test(node.path)) return { url: node.path }
      for (const value of Object.values(node)) { const found = walk(value); if (found) return found }
    }
    return null
  }
  return walk(result?.data ?? result)
}

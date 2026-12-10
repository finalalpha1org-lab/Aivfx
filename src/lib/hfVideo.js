// ─────────────────────────────────────────────────────────────
// Text-to-Video via Hugging Face Spaces (free, no API key)
// Uses the Gradio client. Spaces are community-run, so we try
// several known-good ones and report progress.
// ─────────────────────────────────────────────────────────────

import { Client } from '@gradio/client'

// Candidate free text-to-video spaces (Wan 2.1 / LTX / CogVideoX family).
// Community spaces change over time — we try each in order.
export const VIDEO_SPACES = [
  { id: 'MultimodalArt/wan-2-1', label: 'Wan 2.1 (Alibaba open model)', endpoint: '/image_to_video' },
  { id: 'Lightricks/LTX-Video', label: 'LTX-Video (Lightricks)', endpoint: '/generate_video' },
  { id: 'Wan-AI/Wan2.1', label: 'Wan 2.1 Official', endpoint: '/text_to_video' },
  { id: 'MultimodalArt/CogVideoX', label: 'CogVideoX (THUDM)', endpoint: '/predict' },
]

/**
 * Try to generate a video from text using HF Spaces.
 * @param {string} prompt
 * @param {(msg: string) => void} onStatus
 * @returns {Promise<Blob>} video blob
 */
export async function generateVideoHF(prompt, onStatus, selectedSpaceId = '') {
  const errors = []
  const spaces = selectedSpaceId ? VIDEO_SPACES.filter((space) => space.id === selectedSpaceId) : VIDEO_SPACES
  if (!spaces.length) throw new Error('Selected video model is not available.')
  for (const space of spaces) {
    try {
      onStatus?.(`Connecting to ${space.label}…`)
      const client = await Client.connect(space.id)
      onStatus?.(`Generating with ${space.label} (queue may take a few minutes)…`)
      // Most Wan/LTX spaces accept { prompt, ... } — send a generous payload.
      const result = await client.predict(space.endpoint, {
        data: {
          prompt,
          negative_prompt: 'blurry, low quality, distorted, watermark',
          num_frames: 49,
          width: 832,
          height: 480,
          num_inference_steps: 30,
          guidance_scale: 5,
          seed: Math.floor(Math.random() * 999999),
        },
      })
      const file = findVideoFile(result)
      if (!file) throw new Error('Space returned no video')
      onStatus?.('Downloading video…')
      const res = await fetch(file.url)
      if (!res.ok) throw new Error('Download failed')
      return await res.blob()
    } catch (e) {
      errors.push(`${space.label}: ${e.message || 'failed'}`)
    }
  }
  throw new Error(
    (selectedSpaceId ? 'The selected free video model is unavailable or failed. Choose another model or retry later.\n' : 'All free video spaces are busy right now. Try again in a few minutes.\n') +
      errors.join('\n'),
  )
}

function findVideoFile(result) {
  // Gradio results vary: { data: [...] } or direct array
  const data = result?.data ?? result
  const walk = (node) => {
    if (!node) return null
    if (typeof node === 'string' && /\.(mp4|webm|mov|gif)(\?|$)/i.test(node)) return { url: node }
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = walk(item)
        if (found) return found
      }
      return null
    }
    if (typeof node === 'object') {
      if (node.url && /\.(mp4|webm|mov|gif)(\?|$)/i.test(node.url)) return { url: node.url }
      if (node.path && /\.(mp4|webm|mov|gif)(\?|$)/i.test(node.path)) return { url: node.path }
      for (const v of Object.values(node)) {
        const found = walk(v)
        if (found) return found
      }
    }
    return null
  }
  return walk(data)
}

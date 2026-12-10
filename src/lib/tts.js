// ─────────────────────────────────────────────────────────────
// Voiceover — two free engines, no API key:
//  1) Web Speech API (browser built-in, instant preview)
//  2) Kokoro TTS via transformers.js (open-source, runs locally,
//     produces a real WAV file you can mix into video)
// ─────────────────────────────────────────────────────────────

export const KOKORO_VOICES = [
  { id: 'af_heart', label: '🇺🇸 Female — Heart (warm)' },
  { id: 'af_bella', label: '🇺🇸 Female — Bella' },
  { id: 'af_sarah', label: '🇺🇸 Female — Sarah' },
  { id: 'am_michael', label: '🇺🇸 Male — Michael' },
  { id: 'am_adam', label: '🇺🇸 Male — Adam' },
  { id: 'bf_emma', label: '🇬🇧 Female — Emma (British)' },
  { id: 'bf_isabella', label: '🇬🇧 Female — Isabella' },
  { id: 'bm_george', label: '🇬🇧 Male — George' },
  { id: 'bm_lewis', label: '🇬🇧 Male — Lewis' },
  { id: 'af_nova', label: '🇺🇸 Female — Nova' },
  { id: 'am_echo', label: '🇺🇸 Male — Echo' },
  { id: 'af_kore', label: '🇺🇸 Female — Kore' },
]

let kokoroPromise = null

async function getKokoro(onProgress) {
  if (!kokoroPromise) {
    kokoroPromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers')
      env.allowLocalModels = false
      const models = ['Xenova/kokoro-82m', 'onnx-community/Kokoro-82M-v1.0-ONNX']
      let lastErr
      for (const modelId of models) {
        try {
          return await pipeline('text-to-speech', modelId, {
            progress: (p) => onProgress?.(p),
          })
        } catch (e) {
          lastErr = e
        }
      }
      throw lastErr || new Error('Could not load Kokoro model')
    })()
  }
  return kokoroPromise
}

/**
 * Generate speech with Kokoro (local). Returns WAV Blob.
 * First run downloads the model (~330MB) — needs internet once.
 */
export async function kokoroSpeak(text, voiceId, onProgress) {
  const generator = await getKokoro(onProgress)
  const output = await generator(text, { speaker: voiceId })
  const audio = output.audio // Float32Array
  const sampleRate = output.sampling_rate || 24000
  return float32ToWav(audio, sampleRate)
}

function float32ToWav(samples, sampleRate) {
  const numChannels = 1
  const bytesPerSample = 2
  const blockAlign = numChannels * bytesPerSample
  const dataSize = samples.length * blockAlign
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)
  const writeStr = (offset, str) => { for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i)) }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bytesPerSample * 8, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)
  let offset = 44
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
    offset += 2
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

// ── Alternative local model: Supertonic TTS ──────────────────
let supertonicPromise
export async function supertonicSpeak(text, voiceId = 'F1', onProgress) {
  if (!supertonicPromise) {
    supertonicPromise = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers')
      env.allowLocalModels = false
      return pipeline('text-to-speech', 'onnx-community/Supertonic-TTS-ONNX', { progress_callback: onProgress })
    })().catch((e) => { supertonicPromise = null; throw e })
  }
  const synth = await supertonicPromise
  const embedding = `https://huggingface.co/onnx-community/Supertonic-TTS-ONNX/resolve/main/voices/${voiceId}.bin`
  const audio = await synth(text, { speaker_embeddings: embedding })
  return audio.toBlob()
}

// ── Web Speech API ───────────────────────────────────────────

export function getBrowserVoices() {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis
    if (!synth) return resolve([])
    const voices = synth.getVoices()
    if (voices.length) return resolve(voices)
    synth.onvoiceschanged = () => resolve(synth.getVoices())
    setTimeout(() => resolve(synth.getVoices()), 1000)
  })
}

export function speakBrowser(text, voiceURI, rate = 1) {
  const synth = window.speechSynthesis
  synth.cancel()
  const utter = new SpeechSynthesisUtterance(text)
  const voice = synth.getVoices().find((v) => v.voiceURI === voiceURI)
  if (voice) utter.voice = voice
  utter.rate = rate
  synth.speak(utter)
  return utter
}

export function stopBrowserSpeech() {
  window.speechSynthesis?.cancel()
}

// ─────────────────────────────────────────────────────────────
// Video utilities — load, seek, record canvas → WebM, audio mix
// ─────────────────────────────────────────────────────────────

export function loadVideo(url) {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video')
    v.src = url
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.onloadedmetadata = () => resolve(v)
    v.onerror = () => reject(new Error('Could not load video. Use MP4/WebM.'))
  })
}

export function seekTo(video, t) {
  return new Promise((resolve) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked)
      resolve()
    }
    video.addEventListener('seeked', onSeeked)
    video.currentTime = Math.min(t, Math.max(0, video.duration - 0.05))
    // safety timeout in case 'seeked' never fires
    setTimeout(() => {
      video.removeEventListener('seeked', onSeeked)
      resolve()
    }, 1500)
  })
}

/**
 * Record a canvas as WebM. Returns { start, stop }.
 * @param {HTMLCanvasElement} canvas
 * @param {{ fps?: number, audioStream?: MediaStream|null }} opts
 */
export function createRecorder(canvas, { fps = 30, audioStream = null } = {}) {
  const stream = canvas.captureStream(fps)
  if (audioStream) {
    for (const track of audioStream.getAudioTracks()) stream.addTrack(track)
  }
  const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || ''
  const recorder = new MediaRecorder(stream, {
    mimeType: mime || undefined,
    videoBitsPerSecond: 10_000_000,
  })
  const chunks = []
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  return {
    start() { recorder.start(200) },
    stop() {
      return new Promise((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }))
        recorder.stop()
      })
    },
  }
}

/** Create an audio stream from an <audio> element (for mixing voiceover). */
export function audioElementToStream(audioEl, audioCtx) {
  const src = audioCtx.createMediaElementSource(audioEl)
  const dest = audioCtx.createMediaStreamDestination()
  src.connect(dest)
  return dest.stream
}

/** Decode an audio blob into an AudioBuffer (for mixing). */
export async function decodeAudio(blob, audioCtx) {
  const buf = await blob.arrayBuffer()
  return await audioCtx.decodeAudioData(buf)
}

/** Play an AudioBuffer into a MediaStreamDestination. */
export function bufferToStream(buffer, audioCtx) {
  const dest = audioCtx.createMediaStreamDestination()
  const src = audioCtx.createBufferSource()
  src.buffer = buffer
  src.connect(dest)
  src.start()
  return dest.stream
}

export function formatTime(s) {
  if (!isFinite(s)) return '0:00'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}

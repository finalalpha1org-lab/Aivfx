// Local, keyless person segmentation for video frames (MediaPipe Tasks).
// The model is downloaded to the browser on first use; it is not bundled.
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite'
let segmenterPromise

export async function loadPersonSegmenter(onStatus) {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      onStatus?.('Loading MediaPipe runtime…')
      const vision = await import('@mediapipe/tasks-vision')
      const files = await vision.FilesetResolver.forVisionTasks('/node_modules/@mediapipe/tasks-vision/wasm')
      onStatus?.('Downloading open selfie-segmentation model…')
      return vision.ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
        runningMode: 'VIDEO', outputCategoryMask: true, outputConfidenceMasks: true,
      })
    })().catch((error) => { segmenterPromise = null; throw error })
  }
  return segmenterPromise
}

/** Segment a video frame and make the non-person background transparent. */
export async function cutoutVideoFrame(segmenter, video, canvas, threshold = 0.45) {
  const result = segmenter.segmentForVideo(video, Math.round(video.currentTime * 1000))
  const mask = result.confidenceMasks?.[0]
  if (!mask) { result.close?.(); return false }
  const mw = mask.width, mh = mask.height
  const confidence = mask.getAsFloat32Array()
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const pixels = frame.data
  for (let y = 0; y < canvas.height; y++) {
    const my = Math.min(mh - 1, Math.floor(y * mh / canvas.height))
    for (let x = 0; x < canvas.width; x++) {
      const mx = Math.min(mw - 1, Math.floor(x * mw / canvas.width))
      const alpha = Math.max(0, Math.min(1, (confidence[my * mw + mx] - threshold) / 0.18 + 0.5))
      pixels[(y * canvas.width + x) * 4 + 3] = Math.round(pixels[(y * canvas.width + x) * 4 + 3] * alpha)
    }
  }
  ctx.putImageData(frame, 0, 0)
  result.close?.()
  return true
}

// ─────────────────────────────────────────────────────────────
// Background removal — @imgly/background-removal (open-source)
// Runs 100% in the browser. First run downloads the model (~40MB).
// ─────────────────────────────────────────────────────────────

let removeBackgroundFn = null

async function getFn() {
  if (!removeBackgroundFn) {
    const mod = await import('@imgly/background-removal')
    removeBackgroundFn = mod.removeBackground
  }
  return removeBackgroundFn
}

/**
 * Remove background from an image Blob.
 * @param {Blob} imageBlob
 * @param {(progress: {loaded: number, total: number, key: string}) => void} onProgress
 * @returns {Promise<Blob>} PNG with transparency
 */
export async function removeBg(imageBlob, onProgress) {
  const removeBackground = await getFn()
  const result = await removeBackground(imageBlob, {
    progress: (key, current, total) => {
      onProgress?.({ key, loaded: current, total })
    },
    output: { format: 'image/png', quality: 1 },
  })
  return result
}

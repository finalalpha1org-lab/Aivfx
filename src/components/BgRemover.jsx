import { useEffect, useRef, useState } from 'react'
import { removeBg } from '../lib/bgRemoval.js'
import { downloadBlob } from '../lib/ai.js'

export default function BgRemover({ addToGallery, sendTo, sharedImage }) {
  const [inputUrl, setInputUrl] = useState(null)
  const [inputBlob, setInputBlob] = useState(null)
  const [outputUrl, setOutputUrl] = useState(null)
  const [outputBlob, setOutputBlob] = useState(null)
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef(null)

  useEffect(() => {
    if (sharedImage) {
      setInputUrl(sharedImage)
      fetch(sharedImage).then((r) => r.blob()).then(setInputBlob).catch(() => {})
    }
  }, [sharedImage])

  const handleFile = (file) => {
    if (!file) return
    setInputBlob(file)
    setInputUrl(URL.createObjectURL(file))
    setOutputUrl(null)
    setOutputBlob(null)
    setError('')
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  const run = async () => {
    if (!inputBlob) return
    setLoading(true)
    setError('')
    setProgress(null)
    try {
      const blob = await removeBg(inputBlob, (p) => setProgress(p))
      const url = URL.createObjectURL(blob)
      setOutputBlob(blob)
      setOutputUrl(url)
      addToGallery(url, 'bg-removed', 'cutout')
    } catch (e) {
      setError('Background removal failed: ' + (e.message || 'unknown error'))
    } finally {
      setLoading(false)
      setProgress(null)
    }
  }

  const pct = progress && progress.total ? Math.round((progress.loaded / progress.total) * 100) : null

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
        <h2 className="text-lg font-bold mb-1">✂️ Background Remover</h2>
        <p className="text-sm text-white/50 mb-4">
          100% local & open-source (@imgly). First run downloads the AI model (~40MB), then it works offline.
        </p>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-4 cursor-pointer text-center transition ${
            dragOver ? 'border-violet-400 bg-violet-500/10' : 'border-white/20 hover:border-white/40'
          }`}
        >
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
          {inputUrl ? (
            <img src={inputUrl} alt="input" className="max-h-64 mx-auto rounded-lg object-contain" />
          ) : (
            <div className="py-10 text-white/50 text-sm">
              <div className="text-4xl mb-2">📤</div>
              Drop an image here or click to browse
            </div>
          )}
        </div>

        <button
          onClick={run}
          disabled={!inputBlob || loading}
          className="w-full mt-4 py-3 rounded-xl bg-gradient-to-r from-sky-600 to-violet-600 hover:from-sky-500 hover:to-violet-500 font-bold text-sm transition disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {loading ? '⏳ Processing…' : '✂️ Remove Background'}
        </button>

        {loading && (
          <div className="mt-4">
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-sky-500 to-violet-500 transition-all" style={{ width: `${pct ?? 50}%` }} />
            </div>
            <p className="text-xs text-white/50 mt-2">
              {pct !== null ? `Downloading model… ${pct}%` : 'AI is analyzing the image…'}
            </p>
          </div>
        )}
        {error && <p className="mt-3 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}
      </div>

      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col">
        <h3 className="text-sm font-bold text-white/70 mb-3">RESULT (transparent PNG)</h3>
        {outputUrl ? (
          <>
            <div className="checkerboard rounded-xl p-2 flex-1 flex items-center justify-center">
              <img src={outputUrl} alt="cutout" className="max-h-[460px] object-contain" />
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              <button onClick={() => downloadBlob(outputBlob, 'aivfx-cutout.png')} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold transition">⬇️ Download PNG</button>
              <button onClick={() => sendTo(outputUrl, 'effects')} className="px-4 py-2 rounded-xl bg-violet-600/80 hover:bg-violet-500 text-sm font-semibold transition">✨ Add VFX</button>
              <button onClick={() => sendTo(outputUrl, 'video')} className="px-4 py-2 rounded-xl bg-fuchsia-600/80 hover:bg-fuchsia-500 text-sm font-semibold transition">🎬 Make Video</button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-white/35 py-16">
            <div className="text-6xl mb-3">🪟</div>
            <p className="text-sm">Cutout result will appear here</p>
          </div>
        )}
      </div>
    </div>
  )
}

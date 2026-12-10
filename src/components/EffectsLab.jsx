import { useEffect, useRef, useState } from 'react'
import { EFFECTS, applyStaticEffect, AnimatedEffect } from '../lib/effects.js'
import { loadImage, downloadBlob } from '../lib/ai.js'

export default function EffectsLab({ addToGallery, sendTo, sharedImage }) {
  const [inputUrl, setInputUrl] = useState(null)
  const [img, setImg] = useState(null)
  const [effectId, setEffectId] = useState('glitch')
  const [intensity, setIntensity] = useState(1)
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const fileRef = useRef(null)

  const effect = EFFECTS.find((e) => e.id === effectId)

  useEffect(() => {
    if (sharedImage) setInputUrl(sharedImage)
  }, [sharedImage])

  // load image
  useEffect(() => {
    if (!inputUrl) return
    loadImage(inputUrl)
      .then((loaded) => {
        const canvas = canvasRef.current
        if (!canvas) return
        const maxDim = 1024
        const scale = Math.min(1, maxDim / Math.max(loaded.naturalWidth, loaded.naturalHeight))
        canvas.width = Math.round(loaded.naturalWidth * scale)
        canvas.height = Math.round(loaded.naturalHeight * scale)
        setImg(loaded)
      })
      .catch(() => setError('Could not load that image.'))
  }, [inputUrl])

  // render effect
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !img) return
    animRef.current?.stop()
    animRef.current = null
    if (effect.animated) {
      const anim = new AnimatedEffect(effectId, img, canvas)
      animRef.current = anim
      anim.start()
    } else {
      applyStaticEffect(canvas, img, effectId)
    }
    return () => {
      animRef.current?.stop()
      animRef.current = null
    }
  }, [img, effectId, effect.animated])

  const handleFile = (file) => {
    if (!file) return
    setInputUrl(URL.createObjectURL(file))
    setError('')
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  const exportPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      downloadBlob(blob, `aivfx-${effectId}.png`)
      addToGallery(URL.createObjectURL(blob), `vfx-${effectId}`, 'vfx')
    }, 'image/png')
  }

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      {/* controls */}
      <div className="space-y-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
          <h2 className="text-lg font-bold mb-1">✨ VFX Effects Lab</h2>
          <p className="text-sm text-white/50 mb-4">18 pro effects — static & animated, rendered locally on canvas.</p>

          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => fileRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-3 cursor-pointer text-center transition ${
              dragOver ? 'border-violet-400 bg-violet-500/10' : 'border-white/20 hover:border-white/40'
            }`}
          >
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
            {inputUrl ? (
              <img src={inputUrl} alt="input" className="max-h-40 mx-auto rounded-lg object-contain" />
            ) : (
              <div className="py-6 text-white/50 text-sm">
                <div className="text-3xl mb-1">📤</div>
                Drop image or click to browse
              </div>
            )}
          </div>

          <label className="block text-xs font-semibold text-white/60 mt-4 mb-2">EFFECT</label>
          <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
            {EFFECTS.map((e) => (
              <button
                key={e.id}
                onClick={() => setEffectId(e.id)}
                className={`px-3 py-2.5 rounded-xl text-left text-sm font-semibold border transition ${
                  effectId === e.id
                    ? 'bg-violet-600/30 border-violet-400 text-white'
                    : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                }`}
              >
                {e.icon} {e.label}
                {e.animated && <span className="ml-1 text-[10px] text-fuchsia-300">● LIVE</span>}
              </button>
            ))}
          </div>
          <p className="text-xs text-white/45 mt-2">{effect.desc}</p>

          <label className="block text-xs font-semibold text-white/60 mt-4 mb-1.5">
            INTENSITY — {Math.round(intensity * 100)}%
          </label>
          <input type="range" min="0.2" max="2" step="0.1" value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="w-full" />

          <div className="flex gap-2 mt-4">
            <button onClick={exportPng} disabled={!img} className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 font-bold text-sm transition disabled:opacity-40">
              ⬇️ Export PNG
            </button>
            <button onClick={() => sendTo(inputUrl, 'video')} disabled={!img} className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 font-bold text-sm transition disabled:opacity-40">
              🎬 Animate
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}
        </div>
      </div>

      {/* preview */}
      <div className="lg:col-span-2 bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col">
        <h3 className="text-sm font-bold text-white/70 mb-3">
          PREVIEW — {effect.icon} {effect.label} {effect.animated && <span className="text-fuchsia-300">(animated)</span>}
        </h3>
        {img ? (
          <div className="flex-1 flex items-center justify-center bg-black/30 rounded-xl p-2">
            <canvas ref={canvasRef} className="max-w-full max-h-[560px] rounded-lg" />
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-white/35 py-20">
            <div className="text-6xl mb-3">🎞️</div>
            <p className="text-sm">Upload an image to see live VFX</p>
          </div>
        )}
      </div>
    </div>
  )
}

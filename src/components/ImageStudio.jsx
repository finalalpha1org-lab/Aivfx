import { useEffect, useRef, useState } from 'react'
import { MODELS, STYLES, SIZES, generateImage, transformImage, blobToObjectUrl, downloadBlob } from '../lib/ai.js'

const PROMPT_IDEAS = [
  'a majestic dragon flying over a neon-lit Tokyo street at night',
  'a lone astronaut standing on a purple alien planet, two moons in the sky',
  'a cozy cabin in snowy mountains, warm light in the windows, aurora borealis',
  'a futuristic robot chef cooking in a high-tech kitchen',
  'an ancient temple discovered in a lush jungle, rays of sunlight',
  'a vintage 1950s diner on Mars, retro sci-fi poster style',
  'a phoenix rising from flames over a dark ocean',
  'a steampunk airship sailing above the clouds at sunset',
]

export default function ImageStudio({ mode, addToGallery, sendTo, sharedImage }) {
  const isCreate = mode === 'create'
  const [prompt, setPrompt] = useState('')
  const [model, setModel] = useState(isCreate ? 'flux' : 'kontext')
  const [style, setStyle] = useState('')
  const [size, setSize] = useState('square')
  const [seed, setSeed] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [resultUrl, setResultUrl] = useState(null)
  const [inputUrl, setInputUrl] = useState(null)
  const [inputBlob, setInputBlob] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const abortRef = useRef(null)
  const fileRef = useRef(null)

  useEffect(() => {
    if (sharedImage && !isCreate) setInputUrl(sharedImage)
  }, [sharedImage, isCreate])

  const pickIdea = () => setPrompt(PROMPT_IDEAS[Math.floor(Math.random() * PROMPT_IDEAS.length)])

  const handleFile = async (file) => {
    if (!file) return
    setInputBlob(file)
    setInputUrl(URL.createObjectURL(file))
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  const run = async () => {
    if (!prompt.trim() && isCreate) return
    if (!isCreate && !inputBlob && !inputUrl) {
      setError('Please upload an image first (or pick one from the Gallery).')
      return
    }
    setLoading(true)
    setError('')
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      let blob
      if (isCreate) {
        const s = SIZES.find((x) => x.id === size) || SIZES[0]
        blob = await generateImage({
          prompt: prompt.trim(),
          model,
          width: s.w,
          height: s.h,
          seed: seed ? Number(seed) : undefined,
          style,
          signal: ctrl.signal,
        })
      } else {
        const srcBlob = inputBlob || (await (await fetch(inputUrl)).blob())
        blob = await transformImage({
          imageBlob: srcBlob,
          prompt: prompt.trim(),
          model,
          seed: seed ? Number(seed) : undefined,
          signal: ctrl.signal,
        })
      }
      const url = blobToObjectUrl(blob)
      setResultUrl(url)
      addToGallery(url, prompt.trim().slice(0, 40) || 'transformed', 'ai')
    } catch (e) {
      if (e?.name !== 'AbortError') setError(e.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const cancel = () => abortRef.current?.abort()

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* ── Controls ── */}
      <div className="space-y-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
          <h2 className="text-lg font-bold mb-1">{isCreate ? '🎨 Create an image from text' : '🪄 Transform your image with AI'}</h2>
          <p className="text-sm text-white/50 mb-4">
            {isCreate
              ? 'Describe anything — FLUX (open model) generates it for free. No API key needed.'
              : 'Upload an image and describe the transformation — AI re-imagines it.'}
          </p>

          {!isCreate && (
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-4 mb-4 cursor-pointer text-center transition ${
                dragOver ? 'border-violet-400 bg-violet-500/10' : 'border-white/20 hover:border-white/40'
              }`}
            >
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleFile(e.target.files?.[0])} />
              {inputUrl ? (
                <img src={inputUrl} alt="input" className="max-h-48 mx-auto rounded-lg object-contain" />
              ) : (
                <div className="py-6 text-white/50 text-sm">
                  <div className="text-3xl mb-2">📤</div>
                  Drop an image here or click to browse
                </div>
              )}
            </div>
          )}

          <label className="block text-xs font-semibold text-white/60 mb-1.5">PROMPT</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
            placeholder={isCreate ? 'e.g. a dragon flying over a neon city at night…' : 'e.g. turn this into a cyberpunk scene…'}
            className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-400 resize-none"
          />
          <button onClick={pickIdea} className="mt-1.5 text-xs text-violet-300 hover:text-violet-200">🎲 Surprise me with an idea</button>

          <div className="grid grid-cols-2 gap-3 mt-4">
            <div>
              <label className="block text-xs font-semibold text-white/60 mb-1.5">MODEL</label>
              <select value={model} onChange={(e) => setModel(e.target.value)} className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-400">
                {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-white/60 mb-1.5">STYLE</label>
              <select value={style} onChange={(e) => setStyle(e.target.value)} className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-400">
                {STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            {isCreate && (
              <div>
                <label className="block text-xs font-semibold text-white/60 mb-1.5">SIZE</label>
                <select value={size} onChange={(e) => setSize(e.target.value)} className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-400">
                  {SIZES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-white/60 mb-1.5">SEED (optional)</label>
              <input value={seed} onChange={(e) => setSeed(e.target.value.replace(/\D/g, ''))} placeholder="random" className="w-full bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-violet-400" />
            </div>
          </div>

          <div className="flex gap-2 mt-5">
            {loading ? (
              <button onClick={cancel} className="flex-1 py-3 rounded-xl bg-red-500/80 hover:bg-red-500 font-bold text-sm transition">⏹ Cancel</button>
            ) : (
              <button onClick={run} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 font-bold text-sm transition shadow-lg shadow-violet-900/40">
                {isCreate ? '✨ Generate Image' : '🪄 Transform Image'}
              </button>
            )}
          </div>
          {error && <p className="mt-3 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}
          <p className="mt-3 text-[11px] text-white/35">Free via Pollinations.ai · FLUX open model · Images save to your Gallery</p>
        </div>
      </div>

      {/* ── Result ── */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col">
        <h3 className="text-sm font-bold text-white/70 mb-3">RESULT</h3>
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 py-16">
            <div className="text-5xl pulse-ring">🎨</div>
            <p className="text-sm text-white/60">AI is painting… this can take 10–60 seconds</p>
            <div className="w-64 h-2 rounded-full shimmer" />
          </div>
        ) : resultUrl ? (
          <>
            <img src={resultUrl} alt="result" className="w-full rounded-xl object-contain max-h-[520px] bg-black/30" />
            <div className="flex flex-wrap gap-2 mt-4">
              <button onClick={() => downloadBlob(await0(resultUrl), 'aivfx-image.png')} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold transition">⬇️ Download</button>
              <button onClick={() => sendTo(resultUrl, 'effects')} className="px-4 py-2 rounded-xl bg-violet-600/80 hover:bg-violet-500 text-sm font-semibold transition">✨ Add VFX</button>
              <button onClick={() => sendTo(resultUrl, 'video')} className="px-4 py-2 rounded-xl bg-fuchsia-600/80 hover:bg-fuchsia-500 text-sm font-semibold transition">🎬 Make Video</button>
              <button onClick={() => sendTo(resultUrl, 'bgremove')} className="px-4 py-2 rounded-xl bg-sky-600/80 hover:bg-sky-500 text-sm font-semibold transition">✂️ Remove BG</button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-white/35 py-16">
            <div className="text-6xl mb-3">🖼️</div>
            <p className="text-sm">Your generated image will appear here</p>
          </div>
        )}
      </div>
    </div>
  )
}

// helper: fetch a blob from an object URL for download
async function await0(url) {
  const res = await fetch(url)
  return await res.blob()
}

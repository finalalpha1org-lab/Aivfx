import { useEffect, useRef, useState } from 'react'
import { EFFECTS, AnimatedEffect } from '../lib/effects.js'
import { loadImage, downloadBlob } from '../lib/ai.js'

const ANIMATED = EFFECTS.filter((e) => e.animated)

export default function VideoStudio({ addToGallery, sharedImage }) {
  const [inputUrl, setInputUrl] = useState(null)
  const [img, setImg] = useState(null)
  const [effectId, setEffectId] = useState('fire')
  const [recording, setRecording] = useState(false)
  const [videoUrl, setVideoUrl] = useState(null)
  const [videoBlob, setVideoBlob] = useState(null)
  const [error, setError] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const recorderRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const fileRef = useRef(null)

  const effect = EFFECTS.find((e) => e.id === effectId)

  useEffect(() => {
    if (sharedImage) setInputUrl(sharedImage)
  }, [sharedImage])

  useEffect(() => {
    if (!inputUrl) return
    loadImage(inputUrl)
      .then((loaded) => {
        const canvas = canvasRef.current
        if (!canvas) return
        const maxDim = 960
        const scale = Math.min(1, maxDim / Math.max(loaded.naturalWidth, loaded.naturalHeight))
        canvas.width = Math.round(loaded.naturalWidth * scale)
        canvas.height = Math.round(loaded.naturalHeight * scale)
        setImg(loaded)
      })
      .catch(() => setError('Could not load that image.'))
  }, [inputUrl])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !img) return
    animRef.current?.stop()
    const anim = new AnimatedEffect(effectId, img, canvas)
    animRef.current = anim
    anim.start()
    return () => anim.stop()
  }, [img, effectId])

  useEffect(() => () => {
    animRef.current?.stop()
    if (timerRef.current) clearInterval(timerRef.current)
  }, [])

  const handleFile = (file) => {
    if (!file) return
    setInputUrl(URL.createObjectURL(file))
    setVideoUrl(null)
    setVideoBlob(null)
    setError('')
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    handleFile(e.dataTransfer.files?.[0])
  }

  const startRecording = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
      setError('Video recording is not supported in this browser.')
      return
    }
    const stream = canvas.captureStream(30)
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find((m) => MediaRecorder.isTypeSupported(m)) || ''
    const recorder = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 8_000_000 })
    chunksRef.current = []
    recorder.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data) }
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' })
      const url = URL.createObjectURL(blob)
      setVideoBlob(blob)
      setVideoUrl(url)
      addToGallery(url, `video-${effectId}`, 'video')
    }
    recorderRef.current = recorder
    recorder.start(200)
    setRecording(true)
    setElapsed(0)
    const t0 = Date.now()
    timerRef.current = setInterval(() => setElapsed((Date.now() - t0) / 1000), 100)
  }

  const stopRecording = () => {
    recorderRef.current?.stop()
    setRecording(false)
    if (timerRef.current) clearInterval(timerRef.current)
  }

  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="space-y-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
          <h2 className="text-lg font-bold mb-1">🎬 Video Studio</h2>
          <p className="text-sm text-white/50 mb-4">Animate any image with live VFX and record it as a WebM video — free, in your browser.</p>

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

          <label className="block text-xs font-semibold text-white/60 mt-4 mb-2">ANIMATION</label>
          <div className="grid grid-cols-2 gap-2">
            {ANIMATED.map((e) => (
              <button
                key={e.id}
                onClick={() => setEffectId(e.id)}
                className={`px-3 py-2.5 rounded-xl text-left text-sm font-semibold border transition ${
                  effectId === e.id
                    ? 'bg-fuchsia-600/30 border-fuchsia-400 text-white'
                    : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                }`}
              >
                {e.icon} {e.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-white/45 mt-2">{effect.desc}</p>

          <div className="flex gap-2 mt-4">
            {recording ? (
              <button onClick={stopRecording} className="flex-1 py-3 rounded-xl bg-red-600 hover:bg-red-500 font-bold text-sm transition">
                ⏹ Stop · {fmt(elapsed)}
              </button>
            ) : (
              <button onClick={startRecording} disabled={!img} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-fuchsia-600 to-violet-600 hover:from-fuchsia-500 hover:to-violet-500 font-bold text-sm transition disabled:opacity-40">
                🔴 Record Video
              </button>
            )}
          </div>
          {recording && <p className="text-xs text-red-300 mt-2 flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500 animate-pulse inline-block" /> Recording… let it play for a few seconds, then stop.</p>}
          {error && <p className="mt-3 text-sm text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">{error}</p>}
        </div>

        {videoUrl && (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white/70 mb-3">YOUR VIDEO</h3>
            <video src={videoUrl} controls loop className="w-full rounded-xl bg-black" />
            <button onClick={() => downloadBlob(videoBlob, `aivfx-video-${effectId}.webm`)} className="w-full mt-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 font-bold text-sm transition">
              ⬇️ Download WebM
            </button>
          </div>
        )}
      </div>

      <div className="lg:col-span-2 bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col">
        <h3 className="text-sm font-bold text-white/70 mb-3">
          LIVE PREVIEW — {effect.icon} {effect.label}
          {recording && <span className="ml-2 text-red-400">● REC {fmt(elapsed)}</span>}
        </h3>
        {img ? (
          <div className="flex-1 flex items-center justify-center bg-black/30 rounded-xl p-2">
            <canvas ref={canvasRef} className="max-w-full max-h-[560px] rounded-lg" />
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-white/35 py-20">
            <div className="text-6xl mb-3">🎥</div>
            <p className="text-sm">Upload an image to start animating</p>
          </div>
        )}
      </div>
    </div>
  )
}

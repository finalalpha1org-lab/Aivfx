import { useEffect, useRef, useState } from 'react'
import { generateVideoHF, VIDEO_SPACES } from '../lib/hfVideo.js'
import { KOKORO_VOICES, kokoroSpeak, supertonicSpeak } from '../lib/tts.js'
import { loadVideo, createRecorder, formatTime } from '../lib/video.js'
import { chromaKey, compositeOver } from '../lib/chroma.js'
import { applyRelight, RELIGHT_PRESETS } from '../lib/relight.js'
import { RATIOS, FILL_MODES, reframeDraw } from '../lib/reframe.js'
import { pushPullFill, blurFill } from '../lib/fill.js'
import { loadPersonSegmenter, cutoutVideoFrame } from '../lib/videoSegmentation.js'
import { createPatchTracker, trackPatch, trackerBoxOnCanvas, inpaintTrackedPatch } from '../lib/tracking.js'
import FrameSequenceLab from './FrameSequenceLab.jsx'
import AudioGenerationLab from './AudioGenerationLab.jsx'
import MattePassImport from './MattePassImport.jsx'

const box = 'bg-white/5 border border-white/10 rounded-2xl p-4'
const btn = 'px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 font-bold text-sm transition'
const input = 'w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm outline-none focus:border-violet-400'

export default function VideoStudio({ addToGallery, sharedImage }) {
  const [fileUrl, setFileUrl] = useState(null)
  const [video, setVideo] = useState(null)
  const [videoUrl, setVideoUrl] = useState(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const [prompt, setPrompt] = useState('A cinematic shot, slow camera movement, dramatic lighting')
  const [videoModel, setVideoModel] = useState(VIDEO_SPACES[0]?.id || '')
  const [voiceText, setVoiceText] = useState('')
  const [voice, setVoice] = useState('af_heart')
  const [voiceEngine, setVoiceEngine] = useState('kokoro')
  const [voiceUrl, setVoiceUrl] = useState(null)
  const [voiceProgress, setVoiceProgress] = useState('')
  const [duration, setDuration] = useState(5)
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [chroma, setChroma] = useState(false)
  const [personCutout, setPersonCutout] = useState(false)
  const [segmentStatus, setSegmentStatus] = useState('')
  const [keyColor, setKeyColor] = useState('#00ff00')
  const [tolerance, setTolerance] = useState(38)
  const [mode, setMode] = useState('crop')
  const [ratio, setRatio] = useState('16:9')
  const [relight, setRelight] = useState('none')
  const [brushSize, setBrushSize] = useState(24)
  const [masking, setMasking] = useState(false)
  const [fillMode, setFillMode] = useState('pushpull')
  const [trackOn, setTrackOn] = useState(false)
  const [track, setTrack] = useState(null)
  const [objectRemoval, setObjectRemoval] = useState(false)
  const [trackSize, setTrackSize] = useState(12)
  const canvasRef = useRef(null)
  const overlayRef = useRef(null)
  const rafRef = useRef(null)
  const recorderRef = useRef(null)
  const timerRef = useRef(null)
  const maskRef = useRef(null)
  const paintingRef = useRef(false)
  const sourceRef = useRef(null)
  const segmenterRef = useRef(null)
  const processingRef = useRef(false)
  const trackerRef = useRef(null)
  const lastSegmentTimestampRef = useRef(-1)

  useEffect(() => { if (sharedImage) setFileUrl(sharedImage) }, [sharedImage])
  useEffect(() => { return () => { cancelAnimationFrame(rafRef.current); clearInterval(timerRef.current) } }, [])
  useEffect(() => {
    if (!fileUrl) return
    let active = true
    loadVideo(fileUrl).then(v => { if (active) { setVideo(v); sourceRef.current = v } }).catch(() => {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.src = fileUrl
      img.onload = () => { if (active) { sourceRef.current = img; drawStill(img) } }
    })
    return () => { active = false }
  }, [fileUrl])

  function drawStill(img) {
    const c = canvasRef.current; if (!c) return
    c.width = img.naturalWidth || 640; c.height = img.naturalHeight || 360
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
  }

  async function drawFrame() {
    const c = canvasRef.current, src = sourceRef.current
    if (!c || !src || processingRef.current) return
    if (personCutout && src instanceof HTMLVideoElement && !src.paused && Math.round(src.currentTime * 1000) <= lastSegmentTimestampRef.current) {
      rafRef.current = requestAnimationFrame(drawFrame)
      return // retain the last segmented frame instead of flashing an unmasked source frame
    }
    processingRef.current = true
    const w = src.videoWidth || src.naturalWidth || src.width || 640
    const h = src.videoHeight || src.naturalHeight || src.height || 360
    const r = RATIOS.find(x => x.id === ratio) || RATIOS[0]
    if (mode !== 'crop' || r.w / r.h !== w / h) reframeDraw(c, src, r.w, r.h, mode)
    else { if (c.width !== w || c.height !== h) { c.width = w; c.height = h }; c.getContext('2d').drawImage(src, 0, 0, w, h) }
    if (personCutout && src instanceof HTMLVideoElement && !src.paused) {
      try {
        if (!segmenterRef.current) segmenterRef.current = await loadPersonSegmenter(setSegmentStatus)
        const timestamp = Math.round(src.currentTime * 1000)
        if (timestamp > lastSegmentTimestampRef.current) {
          await cutoutVideoFrame(segmenterRef.current, src, c)
          lastSegmentTimestampRef.current = timestamp
        }
        if (segmentStatus !== 'Person segmentation active · local per frame') setSegmentStatus('Person segmentation active · local per frame')
      } catch (e) {
        setPersonCutout(false)
        setSegmentStatus(`Could not load segmenter: ${e.message}`)
        setErr(`Video person cutout unavailable: ${e.message}`)
      }
    }
    if (chroma) chromaKey(c, { keyColor: hexRgb(keyColor), tolerance, spill: 50, feather: 22 })
    let activeTrack = null
    if (trackOn && trackerRef.current && src instanceof HTMLVideoElement) {
      if (!src.paused && !src.ended) trackerRef.current = trackPatch(src, trackerRef.current)
      activeTrack = trackerBoxOnCanvas(trackerRef.current, c)
      if (objectRemoval && !activeTrack.lost) inpaintTrackedPatch(c, activeTrack)
      drawTrackOverlay(c, activeTrack)
    }
    if (relight !== 'none') { const p = RELIGHT_PRESETS.find(x => x.id === relight); if (p) applyRelight(c, p) }
    processingRef.current = false
    if (src instanceof HTMLVideoElement && !src.paused && !src.ended) rafRef.current = requestAnimationFrame(drawFrame)
  }
  useEffect(() => { if (video) drawFrame() }, [video, chroma, personCutout, keyColor, tolerance, ratio, mode, relight, trackOn, track])

  async function onUpload(f) {
    if (!f) return
    setErr(''); setVideo(null); setVideoUrl(null); setTrack(null); trackerRef.current=null; lastSegmentTimestampRef.current=-1
    const url = URL.createObjectURL(f); setFileUrl(url)
    if (f.type.startsWith('video/')) {
      const v = await loadVideo(url); setVideo(v); sourceRef.current = v
    }
  }
  function play() { if (!video) return; sourceRef.current = video; video.play(); drawFrame() }
  function pause() { video?.pause(); cancelAnimationFrame(rafRef.current); drawFrame() }

  async function generate() {
    setBusy(true); setErr(''); setVideoUrl(null)
    try {
      const blob = await generateVideoHF(prompt, setStatus, videoModel)
      const u = URL.createObjectURL(blob); setVideoUrl(u); setFileUrl(u)
      addToGallery?.(u, prompt.slice(0, 50), 'video'); setStatus('Video ready!')
    } catch (e) { setErr(e.message || String(e)) }
    setBusy(false)
  }

  async function makeVoice() {
    if (!voiceText.trim()) return
    setBusy(true); setErr(''); setVoiceProgress('Downloading Kokoro model (first use may take a few minutes)…')
    try {
      const blob = voiceEngine === 'kokoro' ? await kokoroSpeak(voiceText, voice, p => setVoiceProgress(p?.status || 'Loading Kokoro model…')) : await supertonicSpeak(voiceText, voice, p => setVoiceProgress(p?.status || 'Loading Supertonic model…'))
      const url = URL.createObjectURL(blob); setVoiceUrl(url); setVoiceProgress('Voiceover ready — WAV downloaded locally.')
    } catch (e) { setErr(`Kokoro voice failed: ${e.message}. Browser playback remains available in supported browsers.`) }
    setBusy(false)
  }

  async function startRecord() {
    if (!canvasRef.current) return
    try {
      if (video) { video.currentTime = 0; await video.play(); drawFrame() }
      const audioCtx = voiceUrl ? new AudioContext() : null
      let audioStream = null
      if (voiceUrl && audioCtx) {
        const a = new Audio(voiceUrl); a.crossOrigin = 'anonymous'; a.loop = false
        const src = audioCtx.createMediaElementSource(a); const dest = audioCtx.createMediaStreamDestination(); src.connect(dest); audioStream = dest.stream; a.play()
      }
      const rec = createRecorder(canvasRef.current, { fps: 30, audioStream })
      recorderRef.current = rec; rec.start(); setRecording(true); setSeconds(0)
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000)
      if (video) video.onended = stopRecord
      else setTimeout(stopRecord, duration * 1000)
    } catch (e) { setErr(e.message); }
  }
  async function stopRecord() {
    if (!recording && !recorderRef.current) return
    clearInterval(timerRef.current); setRecording(false)
    try {
      const blob = await recorderRef.current?.stop(); if (!blob) return
      const u = URL.createObjectURL(blob); setVideoUrl(u); setFileUrl(u)
      addToGallery?.(u, 'VFX export', 'video')
    } catch (e) { setErr(e.message) }
    recorderRef.current = null
  }

  function coords(e, canvas) {
    const r = canvas.getBoundingClientRect()
    return { x: Math.floor((e.clientX - r.left) * canvas.width / r.width), y: Math.floor((e.clientY - r.top) * canvas.height / r.height) }
  }
  function paint(e) {
    const c = canvasRef.current; if (!c || !masking) return
    const { x, y } = coords(e, c); const ctx = c.getContext('2d')
    if (!maskRef.current || maskRef.current.length !== c.width * c.height) maskRef.current = new Uint8Array(c.width * c.height)
    ctx.save(); ctx.fillStyle = 'rgba(255,50,100,.55)'; ctx.beginPath(); ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore()
    const r = Math.ceil(brushSize / 2)
    for (let yy = Math.max(0, y-r); yy < Math.min(c.height,y+r); yy++) for (let xx = Math.max(0,x-r); xx < Math.min(c.width,x+r); xx++) if ((xx-x)**2+(yy-y)**2 < r*r) maskRef.current[yy*c.width+xx] = 1
  }
  function finishMask() {
    const c = canvasRef.current; if (!c || !maskRef.current) return
    // restore is not possible after overlay paint; redraw underlying source before fill
    const src = sourceRef.current
    if (src) { c.getContext('2d').clearRect(0,0,c.width,c.height); c.getContext('2d').drawImage(src,0,0,c.width,c.height) }
    if (fillMode === 'blur') blurFill(c, maskRef.current)
    else pushPullFill(c, maskRef.current)
    maskRef.current = null; setMasking(false)
  }
  function pickTrack(e) {
    const c = canvasRef.current, src = sourceRef.current; if (!c || !(src instanceof HTMLVideoElement)) return
    const {x,y} = coords(e,c)
    trackerRef.current = createPatchTracker(src,x,y,c.width,c.height,trackSize/100)
    setTrack(trackerBoxOnCanvas(trackerRef.current,c)); setTrackOn(true); setObjectRemoval(false)
  }
  function downloadCanvas() { canvasRef.current?.toBlob(b => { if (!b) return; const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='aivfx-vfx-frame.png'; a.click() }) }
  const imgOnly = fileUrl && !video

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-2xl font-black">🎬 Video Studio <span className="grad-text">PRO</span></h2><p className="text-xs text-white/45 mt-1">Open models · local voice · chroma · relight · reframe · manual masks</p></div>
      <label className={btn+' cursor-pointer'}>📁 Upload image / video<input type="file" accept="image/*,video/*" className="hidden" onChange={e=>onUpload(e.target.files?.[0])}/></label>
    </div>
    {err && <pre className="whitespace-pre-wrap text-sm text-red-200 bg-red-500/10 border border-red-500/30 p-3 rounded-xl">{err}</pre>}
    <FrameSequenceLab addToGallery={addToGallery} />
    <MattePassImport addToGallery={addToGallery} />
    <section className={box}>
      <h3 className="font-bold mb-1">🎥 Text → Video · open-weight models, no API key</h3>
      <p className="text-xs text-amber-200/70 mb-3">Uses third-party Hugging Face Spaces, not models hosted by AIVFX. They may be private (401/403), sleeping, or changed; no hosted free service is guaranteed. AIVFX now discovers each public Space’s current Gradio API instead of assuming a fixed endpoint. No token or payment is requested.</p>
      <textarea className={input+' min-h-20'} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Describe the video…" />
      <label className="flex flex-wrap items-center gap-2 text-xs text-white/55 mt-2">Open model space<select className={input+' max-w-sm'} value={videoModel} onChange={e=>setVideoModel(e.target.value)}>{VIDEO_SPACES.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></label>
      <button className={btn+' mt-3'} disabled={busy||!prompt.trim()} onClick={generate}>{busy?'⏳ Working…':'🎬 Generate video'}</button><span className="ml-3 text-xs text-white/50">{status}</span>
    </section>
    <section className={box}>
      <h3 className="font-bold mb-2">🎙️ Voiceover · Kokoro 82M (open model, browser-local)</h3>
      <textarea className={input+' min-h-16'} value={voiceText} onChange={e=>setVoiceText(e.target.value)} placeholder="Write narration…" />
      <div className="flex flex-wrap gap-2 mt-2"><select className={input+' max-w-xs'} value={voiceEngine} onChange={e=>{setVoiceEngine(e.target.value);setVoice(e.target.value==='kokoro'?'af_heart':'F1')}}><option value="kokoro">Kokoro 82M · many voices</option><option value="supertonic">Supertonic TTS · alternative</option></select><select className={input+' max-w-xs'} value={voice} onChange={e=>setVoice(e.target.value)}>{voiceEngine==='kokoro'?KOKORO_VOICES.map(v=><option key={v.id} value={v.id}>{v.label}</option>):<option value="F1">Supertonic voice F1</option>}</select><button className={btn} disabled={busy||!voiceText.trim()} onClick={makeVoice}>Generate WAV</button>{voiceUrl&&<a className={btn} href={voiceUrl} download="voiceover.wav">⬇ Download voice</a>}</div>
      <p className="text-xs text-white/45 mt-2">First use downloads a sizeable model; generated WAV can be mixed into your WebM export. Sinhala voice support is not included by Kokoro.</p>{voiceProgress&&<p className="text-xs text-violet-200 mt-2">{voiceProgress}</p>}
    </section>
    <AudioGenerationLab onReady={setVoiceUrl} />
    <div className="grid lg:grid-cols-[1fr_300px] gap-4">
      <section className={box}>
        <div className="flex flex-wrap gap-2 mb-3">{video&&<><button className={btn} onClick={play}>▶ Play</button><button className={btn} onClick={pause}>⏸ Pause</button><span className="text-xs text-white/50 self-center">{formatTime(video.currentTime)} / {formatTime(video.duration)}</span></>}{recording?<button className="px-4 py-2 rounded-xl bg-red-600 font-bold text-sm" onClick={stopRecord}>⏹ Stop · {seconds}s</button>:<button className={btn} disabled={!sourceRef.current} onClick={startRecord}>🔴 Export WebM</button>}<button className={btn} onClick={downloadCanvas}>⬇ Frame PNG</button></div>
        {!fileUrl&&<div className="aspect-video rounded-xl border border-dashed border-white/20 flex items-center justify-center text-white/40">Upload a video/image or generate a video</div>}
        <div className="relative overflow-hidden rounded-xl bg-black/40">{fileUrl&&<canvas ref={canvasRef} className="w-full max-h-[65vh] object-contain touch-none" onPointerDown={e=>{if(masking){paintingRef.current=true;e.currentTarget.setPointerCapture(e.pointerId);paint(e)}else if(trackOn)pickTrack(e)}} onPointerMove={e=>paintingRef.current&&paint(e)} onPointerUp={()=>paintingRef.current=false}/>}</div>
        {videoUrl&&<video src={videoUrl} controls className="mt-3 w-full rounded-xl" />}
        {imgOnly&&<p className="text-xs text-white/45 mt-2">Image loaded as a still frame. Record with duration control to export an animated treatment.</p>}
      </section>
      <aside className="space-y-3">
        <div className={box}><h3 className="font-bold text-sm mb-2">🟩 Video background removal</h3><label className="flex gap-2 items-center text-sm mb-2"><input type="checkbox" checked={personCutout} disabled={!video} onChange={e=>{setSegmentStatus('');setPersonCutout(e.target.checked);if(video){video.pause();video.currentTime=0;setTimeout(()=>{video.play();drawFrame()},0)}}}/> AI person cutout (local MediaPipe model)</label>{segmentStatus&&<p className="text-[11px] text-violet-200 mb-2">{segmentStatus}</p>}<p className="text-[11px] text-white/45 mb-2">Person-only segmentation, not arbitrary-object roto. First use downloads model; needs internet/GPU-capable browser.</p><label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={chroma} onChange={e=>setChroma(e.target.checked)}/> Chroma key (green/blue screen)</label><div className="flex gap-2 mt-3"><input type="color" value={keyColor} onChange={e=>setKeyColor(e.target.value)} /><span className="text-xs self-center">Key color</span><input className="w-full accent-violet-500" type="range" min="5" max="90" value={tolerance} onChange={e=>setTolerance(+e.target.value)}/></div><p className="text-[11px] text-white/45 mt-2">AI auto segmentation needs large downloadable models and isn't provided as an always-free hosted service here. Manual brush masks below are local.</p></div>
        <div className={box}><h3 className="font-bold text-sm mb-2">📐 Reframe</h3><select className={input+' mb-2'} value={ratio} onChange={e=>setRatio(e.target.value)}>{RATIOS.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select><select className={input} value={mode} onChange={e=>setMode(e.target.value)}>{FILL_MODES.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}</select></div>
        <div className={box}><h3 className="font-bold text-sm mb-2">💡 Relight passes</h3><select className={input} value={relight} onChange={e=>setRelight(e.target.value)}>{RELIGHT_PRESETS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select><p className="text-[11px] text-white/45 mt-2">Color/exposure + directional light, glow and vignette passes applied per frame.</p></div>
        <div className={box}><h3 className="font-bold text-sm mb-2">🖌 Manual mask / remove object</h3><p className="text-[11px] text-white/45 mb-2">Paint a mask over the object, then apply local fill. Push-pull is texture diffusion, not semantic AI inpainting.</p><input className="w-full accent-violet-500" type="range" min="8" max="100" value={brushSize} onChange={e=>setBrushSize(+e.target.value)}/><select className={input+' mt-2'} value={fillMode} onChange={e=>setFillMode(e.target.value)}><option value="pushpull">Push-pull fill</option><option value="blur">Blur conceal</option></select><div className="flex gap-2 mt-2"><button className={btn} onClick={()=>setMasking(!masking)}>{masking?'🖌 Painting':'✏️ Mask'}</button><button className={btn} disabled={!masking} onClick={finishMask}>Apply</button><button className="px-3 py-2 rounded-xl bg-white/10 text-xs" onClick={()=>{maskRef.current=null;setMasking(false);drawFrame()}}>Reset</button></div></div>
        <div className={box}><h3 className="font-bold text-sm mb-2">🎯 SwitchX · browser object tracking</h3><p className="text-[11px] text-white/45 mb-2">Choose Select, then click the object in the paused video. A local visual-template tracker follows it during playback and WebM export. Tracking can drift when the target is occluded, blurred or changes scale.</p><label className="block text-[11px] text-white/55 mb-2">Target box size · {trackSize}% of frame<input className="w-full accent-violet-500" type="range" min="5" max="35" value={trackSize} onChange={e=>setTrackSize(+e.target.value)}/></label><button className={btn} disabled={!video} onClick={()=>{if(trackOn){setTrackOn(false);setTrack(null);trackerRef.current=null;setObjectRemoval(false)}else{setTrackOn(true);setTrack(null)}}}>{trackOn?'✕ Cancel selection':'🎯 Select object'}</button>{track&&<><label className="flex gap-2 items-center text-xs mt-3"><input type="checkbox" checked={objectRemoval} onChange={e=>setObjectRemoval(e.target.checked)}/> Remove tracked area (temporal local inpaint)</label><p className="text-[10px] text-white/40 mt-1">Fills from nearby pixels; not generative and may smear on complex backgrounds. Lost tracks are left untouched.</p><button className="mt-2 px-3 py-2 rounded-xl bg-white/10 text-xs" onClick={()=>{trackerRef.current=null;setTrack(null);setObjectRemoval(false)}}>Clear target</button></>}</div>
        <div className={box}><h3 className="font-bold text-sm mb-2">⏱ Still image export</h3><input className={input} type="number" min="1" max="30" value={duration} onChange={e=>setDuration(+e.target.value)}/><p className="text-[11px] text-white/45 mt-1">Seconds to record when source is a still image.</p></div>
      </aside>
    </div>
  </div>
}
function hexRgb(hex){const n=parseInt(hex.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255]}
function drawTrackOverlay(c,t){const x=c.getContext('2d');x.save();x.strokeStyle=t.lost?'#ff4050':'#00ff99';x.lineWidth=3;x.strokeRect(t.x,t.y,t.w,t.h);x.fillStyle=x.strokeStyle;x.font='bold 14px sans-serif';x.fillText(t.lost?'TRACK LOST':`TRACK ${Math.round(t.confidence*100)}%`,t.x,Math.max(16,t.y-6));x.restore()}

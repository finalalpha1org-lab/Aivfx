import { useCallback, useState } from 'react'
import ImageStudio from './components/ImageStudio.jsx'
import BgRemover from './components/BgRemover.jsx'
import EffectsLab from './components/EffectsLab.jsx'
import VideoStudio from './components/VideoStudio.jsx'
import Gallery from './components/Gallery.jsx'
import FillLab from './components/FillLab.jsx'
import ToolLibrary from './components/ToolLibrary.jsx'
import CanvasBoard from './components/CanvasBoard.jsx'
import ImageModelLab from './components/ImageModelLab.jsx'

const TABS = [
  { id: 'home', label: '⌂ Start' },
  { id: 'create', label: '🎨 Create image' },
  { id: 'transform', label: '🪄 Edit image' },
  { id: 'video', label: '🎬 Video' },
  { id: 'effects', label: '✨ Effects' },
  { id: 'more', label: 'More tools ▾' },
  { id: 'gallery', label: '🖼️ Gallery' },
]

export default function App() {
  const [tab, setTab] = useState('home')
  const [moreOpen, setMoreOpen] = useState(false)
  const [gallery, setGallery] = useState([]) // {url, name, kind}
  const [sharedImage, setSharedImage] = useState(null) // url passed between tools

  const addToGallery = useCallback((url, name, kind = 'ai') => {
    setGallery((g) => [{ url, name, kind, id: Date.now() + Math.random() }, ...g].slice(0, 60))
  }, [])

  const sendTo = useCallback((url, targetTab) => {
    setSharedImage(url)
    setTab(targetTab)
  }, [])

  return (
    <div className="min-h-screen">
      {/* ── Header ── */}
      <header className="border-b border-white/10 bg-black/40 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="text-4xl">✨</div>
            <div>
              <h1 className="text-2xl font-black tracking-tight">
                AI <span className="grad-text">VFX</span>
              </h1>
              <p className="text-xs text-white/50">Free & Open-Source AI Studio · No API key · No cost</p>
            </div>
          </div>
          <div className="text-xs text-white/55">Browser-based · some features need internet/model downloads</div>
        </div>
        {/* ── Tabs ── */}
        <nav className="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto" aria-label="Main navigation">
          {TABS.filter((t) => t.id !== 'more').map((t) => (
            <button key={t.id} onClick={() => { setTab(t.id); setMoreOpen(false) }}
              className={`px-3 py-3 text-sm font-semibold whitespace-nowrap border-b-2 transition ${tab === t.id ? 'border-violet-400 text-white' : 'border-transparent text-white/60 hover:text-white'}`}>
              {t.label}
            </button>
          ))}
          <div className="relative">
            <button onClick={() => setMoreOpen((open) => !open)} aria-expanded={moreOpen}
              className={`px-3 py-3 text-sm font-semibold whitespace-nowrap border-b-2 transition ${['bgremove','fill','models','tools','canvas'].includes(tab) ? 'border-violet-400 text-white' : 'border-transparent text-white/60 hover:text-white'}`}>
              More tools ▾
            </button>
            {moreOpen && <div className="absolute right-0 top-full z-50 min-w-52 rounded-xl border border-white/15 bg-slate-950 p-2 shadow-2xl">
              {[['bgremove','Background remover'],['fill','Generative fill'],['models','Depth & upscale'],['tools','External tool library'],['canvas','Node canvas']].map(([id,label]) =>
                <button key={id} onClick={() => { setTab(id); setMoreOpen(false) }} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-white/75 hover:bg-white/10 hover:text-white">{label}</button>
              )}
            </div>}
          </div>
        </nav>
      </header>

      {/* ── Main ── */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {tab === 'home' && <section className="mx-auto max-w-5xl space-y-6">
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-violet-500/15 to-slate-900/60 p-6 md:p-9">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-violet-200">AIVFX · browser workspace</p>
            <h2 className="mt-2 text-3xl font-black md:text-4xl">What are you trying to do?</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/60">Choose a workflow. Local tools run on this device; generative tools may use third-party community services and can fail or change. No hosted generation is guaranteed.</p>
            <div className="mt-5 flex flex-wrap gap-2"><button className="rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold hover:bg-violet-500" onClick={() => setTab('create')}>Generate an image</button><button className="rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold hover:bg-white/15" onClick={() => setTab('video')}>Work with video</button></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['🖼️','Create or edit an image','Text-to-image generation and image transformation.','create'],
              ['✂️','Remove a background','Upload an image and create a transparent cutout.','bgremove'],
              ['🪄','Fill an image mask','Local MI-GAN (first-use model download) or simple concealment.','fill'],
              ['✨','Add visual effects','Apply browser canvas effects to images and video.','effects'],
              ['🎬','Edit or export video','Frame tools, masks, passes and optional community video generation.','video'],
              ['🧠','Local AI models','Depth estimation and image upscaling; downloads required.','models'],
            ].map(([icon,title,description,id]) => <button key={id} onClick={() => setTab(id)} className="rounded-xl border border-white/10 bg-white/[.035] p-4 text-left transition hover:border-violet-400/40 hover:bg-white/[.07]"><span className="text-2xl">{icon}</span><h3 className="mt-3 font-bold">{title}</h3><p className="mt-1 text-xs leading-5 text-white/50">{description}</p><span className="mt-3 inline-block text-xs font-semibold text-violet-200">Open tool →</span></button>)}
          </div>
          <div className="rounded-xl border border-amber-300/20 bg-amber-400/[.06] p-4 text-xs leading-5 text-amber-100/75"><strong>Important:</strong> “Free/open model” does not mean a reliable free hosted service. Third-party Hugging Face Spaces and image endpoints may be offline, private, rate-limited or changed. Tools disclose whether processing is local or remote; do not upload sensitive media to external services.</div>
        </section>}
        {tab === 'tools' && <ToolLibrary onOpen={setTab} />}
        {tab === 'canvas' && <CanvasBoard sharedImage={sharedImage} addToGallery={addToGallery} />}
        {tab === 'models' && <ImageModelLab sharedImage={sharedImage} addToGallery={addToGallery} />}
        {tab === 'create' && <ImageStudio mode="create" addToGallery={addToGallery} sendTo={sendTo} />}
        {tab === 'transform' && (
          <ImageStudio mode="transform" addToGallery={addToGallery} sendTo={sendTo} sharedImage={sharedImage} />
        )}
        {tab === 'bgremove' && <BgRemover addToGallery={addToGallery} sendTo={sendTo} sharedImage={sharedImage} />}
        {tab === 'effects' && <EffectsLab addToGallery={addToGallery} sendTo={sendTo} sharedImage={sharedImage} />}
        {tab === 'video' && <VideoStudio addToGallery={addToGallery} sharedImage={sharedImage} />}
        {tab === 'fill' && <FillLab sharedImage={sharedImage} addToGallery={addToGallery} sendTo={sendTo} />}
        {tab === 'gallery' && <Gallery gallery={gallery} setGallery={setGallery} sendTo={sendTo} />}
      </main>

      <footer className="border-t border-white/10 mt-10 py-6 text-center text-xs text-white/40">
        <p>AIVFX · Browser-based creative tools. External services and model weights have separate availability and license terms.</p>
        <p className="mt-1">See README and THIRD_PARTY_NOTICES for project and dependency licensing.</p>
      </footer>
    </div>
  )
}

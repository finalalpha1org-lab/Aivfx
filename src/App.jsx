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
  { id: 'tools', label: '☷ Tools', desc: 'Tool library' },
  { id: 'models', label: '🧠 Local AI', desc: 'Depth & upscale' },
  { id: 'create', label: '🎨 Create', desc: 'Text → Image' },
  { id: 'transform', label: '🪄 Transform', desc: 'Image → Image' },
  { id: 'bgremove', label: '✂️ BG Remove', desc: 'Background remover' },
  { id: 'effects', label: '✨ VFX Effects', desc: '18 effects' },
  { id: 'video', label: '🎬 Video Studio', desc: 'Video tools' },
  { id: 'fill', label: '🪄 Generative Fill', desc: 'Mask & fill' },
  { id: 'gallery', label: '🖼️ Gallery', desc: 'Your creations' },
]

export default function App() {
  const [tab, setTab] = useState('create')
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
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">100% Free</span>
            <span className="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">Open Source</span>
            <span className="px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">FLUX Model</span>
          </div>
        </div>
        {/* ── Tabs ── */}
        <nav className="max-w-7xl mx-auto px-4 flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 text-sm font-semibold whitespace-nowrap rounded-t-lg border-b-2 transition ${
                tab === t.id
                  ? 'border-violet-400 text-white bg-white/5'
                  : 'border-transparent text-white/50 hover:text-white/80'
              }`}
            >
              {t.label}
              <span className="hidden md:inline text-[10px] font-normal text-white/35 ml-1.5">{t.desc}</span>
            </button>
          ))}
        </nav>
      </header>

      {/* ── Main ── */}
      <main className="max-w-7xl mx-auto px-4 py-6">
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
        <p>
          Powered by <span className="text-white/70">Pollinations.ai (FLUX)</span> ·{' '}
          <span className="text-white/70">@imgly/background-removal</span> · Canvas VFX Engine — all free & open-source.
        </p>
        <p className="mt-1">AI VFX · MIT License · Made for creators</p>
      </footer>
    </div>
  )
}

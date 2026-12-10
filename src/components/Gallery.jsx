import { downloadBlob } from '../lib/ai.js'

const KIND_LABEL = { ai: '🎨 AI', cutout: '✂️ Cutout', vfx: '✨ VFX', video: '🎬 Video' }

export default function Gallery({ gallery, setGallery, sendTo }) {
  const remove = (id) => setGallery((g) => g.filter((x) => x.id !== id))
  const clearAll = () => setGallery([])

  const download = async (item) => {
    const res = await fetch(item.url)
    const blob = await res.blob()
    const ext = item.kind === 'video' ? 'webm' : 'png'
    downloadBlob(blob, `${item.name || 'aivfx'}.${ext}`)
  }

  if (!gallery.length) {
    return (
      <div className="bg-white/5 border border-white/10 rounded-2xl p-10 flex flex-col items-center justify-center text-white/35 py-24">
        <div className="text-7xl mb-4">🖼️</div>
        <h2 className="text-lg font-bold text-white/60">Your gallery is empty</h2>
        <p className="text-sm mt-1">Create something in the other tabs — it will show up here.</p>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold">🖼️ Gallery <span className="text-white/40 text-sm">({gallery.length})</span></h2>
        <button onClick={clearAll} className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 border border-red-500/30 text-xs font-semibold hover:bg-red-500/25 transition">
          🗑 Clear all
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {gallery.map((item) => (
          <div key={item.id} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden group">
            <div className="relative aspect-square bg-black/30">
              {item.kind === 'video' ? (
                <video src={item.url} muted loop onMouseEnter={(e) => e.target.play()} onMouseLeave={(e) => e.target.pause()} className="w-full h-full object-cover" />
              ) : (
                <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
              )}
              <span className="absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/60 text-white/80">
                {KIND_LABEL[item.kind] || '✨'}
              </span>
            </div>
            <div className="p-2.5">
              <p className="text-xs text-white/60 truncate mb-2">{item.name}</p>
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => download(item)} className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold transition">⬇️ Save</button>
                {item.kind !== 'video' && (
                  <>
                    <button onClick={() => sendTo(item.url, 'effects')} className="px-2.5 py-1 rounded-lg bg-violet-600/70 hover:bg-violet-500 text-[11px] font-semibold transition">✨ VFX</button>
                    <button onClick={() => sendTo(item.url, 'video')} className="px-2.5 py-1 rounded-lg bg-fuchsia-600/70 hover:bg-fuchsia-500 text-[11px] font-semibold transition">🎬 Video</button>
                    <button onClick={() => sendTo(item.url, 'transform')} className="px-2.5 py-1 rounded-lg bg-sky-600/70 hover:bg-sky-500 text-[11px] font-semibold transition">🪄 Edit</button>
                  </>
                )}
                <button onClick={() => remove(item.id)} className="px-2.5 py-1 rounded-lg bg-red-500/15 text-red-300 hover:bg-red-500/25 text-[11px] font-semibold transition">✕</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'

const ITEMS = [
  { title: 'Video Generator', desc: 'Videos from text prompts', icon: '🎥', group: 'Generate', route: 'video', status: 'Community model · may queue' },
  { title: 'Image Generator', desc: 'Images from text prompts', icon: '🎨', group: 'Generate', route: 'create', status: 'Ready' },
  { title: 'Audio Generator', desc: 'Voiceover and speech', icon: '🎙️', group: 'Generate', route: 'video', status: 'Kokoro · local model download' },
  { title: 'SwitchX', desc: 'Track, replace or remove objects in video', icon: '🔀', group: 'VFX Tools', route: 'video', status: 'Browser-local template tracking + patch fill · experimental' },
  { title: 'SAM Roto Studio', desc: 'Browser-based SAM 2.1 video masking & tracking', icon: '🎭', group: 'VFX Tools', href: 'https://volksrat71.github.io/sam-ui/', status: 'Apache-2.0 · SAM 2.1 tiny WebGPU · external demo' },
  { title: 'PixSmith AI Image Toolbox', desc: 'Browser-local erase, cutout and upscaling', icon: '🧽', group: 'VFX Tools', href: 'https://woodti.github.io/pixsmith/', status: 'MIT app · WebGPU/WASM · model licenses vary' },
  { title: 'Inpaint Web', desc: 'Browser image inpainting and super-resolution', icon: '🪄', group: 'VFX Tools', href: 'https://inpaintweb.lxfater.com/', status: 'GPL-3.0 app · WebGPU/WASM · external demo' },
  { title: 'Virtual Light', desc: 'Depth-aware browser relighting', icon: '🔦', group: 'VFX Tools', href: 'https://biaobiao.space/lab/relight/', status: 'MIT app · DepthART Apache-2.0 · WebGPU' },
  { title: 'Generative Fill', desc: 'Mask and fill image regions', icon: '✨', group: 'VFX Tools', route: 'fill', status: 'MI-GAN local mask-guided inpainting · GPL-3 app' },
  { title: 'BG Remover', desc: 'Remove an image background', icon: '✂️', group: 'VFX Tools', route: 'bgremove', status: 'AI · local browser model' },
  { title: 'VFX Passes', desc: 'Preview alpha, lighting and effect passes', icon: '🎞️', group: 'VFX Tools', route: 'effects', status: 'Canvas effects available' },
  { title: 'Reframe', desc: 'Change aspect ratio with crop or fill', icon: '📐', group: 'VFX Tools', route: 'video', status: 'Ready · Video Studio' },
  { title: 'SDR to HDR', desc: 'Experimental tone mapping preview', icon: '🌈', group: 'VFX Tools', route: 'effects', status: 'Preview only · not true HDR mastering' },
  { title: 'Upscaler', desc: 'Swin2SR x2 image super-resolution', icon: '⤢', group: 'VFX Tools', route: 'models', status: 'Browser-local open model · download on first use' },
  { title: '3D Relight', desc: 'Estimate depth and apply directional light', icon: '💡', group: 'VFX Tools', route: 'models', status: 'Depth-based 2.5D relight · experimental' },
  { title: 'Canvas', desc: 'Chain tools into a visual workflow', icon: '🔗', group: 'Canvas', route: 'canvas', status: 'Basic workflow board' },
  { title: 'Canvas templates', desc: 'Start from a sample workflow', icon: '▦', group: 'Canvas', route: 'canvas', status: 'Starter templates' },
  { title: 'Shared with me', desc: 'Open workflows shared with you', icon: '👥', group: 'Canvas', route: 'canvas', status: 'Local workspace only' },
]
const GROUPS = ['All', 'Generate', 'VFX Tools', 'Canvas']

export default function ToolLibrary({ onOpen }) {
  const [group, setGroup] = useState('All')
  const [query, setQuery] = useState('')
  const [pinned, setPinned] = useState(() => { try { return JSON.parse(localStorage.getItem('aivfx-pinned-tools') || '[]') } catch { return [] } })
  const tools = useMemo(() => ITEMS.filter(x => (group === 'All' || x.group === group) && `${x.title} ${x.desc}`.toLowerCase().includes(query.toLowerCase())), [group, query])
  function togglePin(title) { const next = pinned.includes(title) ? pinned.filter(x => x !== title) : [...pinned, title]; setPinned(next); localStorage.setItem('aivfx-pinned-tools', JSON.stringify(next)) }
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs uppercase tracking-[.25em] text-violet-300">Studio tools</p><h2 className="text-3xl font-black mt-1">Tool Library</h2><p className="text-sm text-white/45 mt-1">Quick access to the tools in your reference. Select a tool to open its workspace.</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/45">{tools.length} tools</span></header>
    <div className="flex gap-2 overflow-x-auto pb-1">{GROUPS.map(g=><button key={g} onClick={()=>setGroup(g)} className={`px-4 py-2 rounded-full text-sm whitespace-nowrap ${g===group?'bg-white/15 text-white':'text-white/55 hover:bg-white/5'}`}>{g}</button>)}</div>
    <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[.035] px-4 py-3 focus-within:border-violet-400/50"><span className="text-xl text-white/40">⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search tools" className="w-full bg-transparent outline-none text-sm placeholder:text-white/35" /></label>
    {GROUPS.filter(g=>g!=='All' && (group==='All'||g===group)).map(g=>{
      const list=tools.filter(t=>t.group===g); if(!list.length)return null
      return <section key={g}><h3 className="text-xs uppercase tracking-[.2em] text-white/40 mb-3">{g}</h3><div className="grid md:grid-cols-2 gap-2">{list.map(tool=><article key={tool.title} className="flex items-center gap-4 p-3 rounded-2xl border border-white/[.07] bg-white/[.025] hover:bg-white/[.06] transition group"><div className="w-14 h-14 rounded-xl bg-white/[.07] grid place-items-center text-2xl shrink-0">{tool.icon}</div><ToolLink tool={tool} onOpen={onOpen}><span className="block font-semibold text-white/90">{tool.title}{tool.title==='Generative Fill'&&<span className="ml-2 text-[10px] text-emerald-300 bg-emerald-400/10 px-2 py-1 rounded">NEW</span>}</span><span className="block text-sm text-white/45 truncate">{tool.desc}</span><span className="block text-[10px] text-violet-200/55 mt-1">{tool.status}</span></ToolLink>{tool.route==='canvas'&&<span className="text-white/30">↗</span>}<button aria-label={pinned.includes(tool.title)?'Unpin '+tool.title:'Pin '+tool.title} title={pinned.includes(tool.title)?'Unpin':'Pin'} onClick={()=>togglePin(tool.title)} className={`p-2 text-xl ${pinned.includes(tool.title)?'text-violet-300':'text-white/25 hover:text-white/70'}`}>{pinned.includes(tool.title)?'📌':'♧'}</button></article>)}</div></section>
    })}
    {tools.length===0&&<div className="text-center text-white/40 py-14">No tools match “{query}”.</div>}
    <p className="text-xs text-white/35 border-t border-white/10 pt-4">All processing stays in the browser. Some entries are experimental prototypes. Hosted generation depends on third-party community availability. True HDR mastering, depth-based 3D relighting, robust video roto and AI object tracking are not currently included.</p>
  </div>
}
function ToolLink({tool,onOpen,children}){
 const cls='min-w-0 flex-1 text-left'
 return tool.href?<a href={tool.href} target="_blank" rel="noreferrer" className={cls}>{children}<span className="ml-2 text-white/30">↗</span></a>:<button onClick={()=>onOpen(tool.route)} className={cls}>{children}</button>
}

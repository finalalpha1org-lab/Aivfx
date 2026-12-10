import { useState } from 'react'
import { removeBg } from '../lib/bgRemoval.js'
import { applyRelight, RELIGHT_PRESETS } from '../lib/relight.js'
import { reframeDraw } from '../lib/reframe.js'
import { applyStaticEffect, EFFECTS } from '../lib/effects.js'

const PRESETS = [
  { name: 'Image → VFX → Export', nodes: ['VFX · Cinematic'] },
  { name: 'Image → Relight → Reframe', nodes: ['Relight · Golden Hour', 'Reframe · 16:9'] },
  { name: 'Image → Background removal', nodes: ['BG Remove'] },
]
const OPERATIONS = ['BG Remove', 'Relight · Golden Hour', 'Relight · Neon Night', 'Reframe · 16:9', 'Reframe · 9:16', 'Reframe · 1:1', 'VFX · Cinematic', 'VFX · Glitch', 'VFX · Neon Glow', 'VFX · Thermal Vision', 'VFX · Pencil Sketch']
const box='rounded-2xl border border-white/10 bg-white/5 p-4'
const btn='px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 font-bold text-sm transition'

export default function CanvasBoard({sharedImage,addToGallery}) {
 const [name,setName]=useState('Untitled workflow'),[nodes,setNodes]=useState(['VFX · Cinematic']),[saved,setSaved]=useState(false)
 const [inputUrl,setInputUrl]=useState(sharedImage||null),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[error,setError]=useState('')
 function load(p){setNodes(p.nodes);setName(p.name);setSaved(false)}
 function addNode(n){setNodes(v=>[...v,n]);setSaved(false)}
 function upload(f){if(f){setInputUrl(URL.createObjectURL(f));setResult(null);setError('')}}
 async function run(){
  if(!inputUrl){setError('Choose an image input first.');return}
  setBusy(true);setError('');setResult(null)
  try{
   let response=await fetch(inputUrl);let blob=await response.blob()
   for(let i=0;i<nodes.length;i++){
    const n=nodes[i];setProgress(`Step ${i+1}/${nodes.length}: ${n}`)
    if(n==='BG Remove') blob=await removeBg(blob,(p)=>setProgress(`Removing background · ${Math.round((p.loaded/(p.total||1))*100)}%`))
    else if(n.startsWith('Relight')){
      const canvas=await blobCanvas(blob);const preset=n.includes('Neon')?'neon':'golden';applyRelight(canvas,RELIGHT_PRESETS.find(p=>p.id===preset));blob=await canvasBlob(canvas)
    }else if(n.startsWith('Reframe')){
      const canvas=await blobCanvas(blob);const ratio=n.includes('9:16')?[9,16]:n.includes('1:1')?[1,1]:[16,9];const out=document.createElement('canvas');reframeDraw(out,canvas,ratio[0],ratio[1],'blur');blob=await canvasBlob(out)
    }else if(n.startsWith('VFX')){
      const effectName=n.split('·')[1]?.trim()||'Cinematic';const effect=EFFECTS.find(e=>e.label.toLowerCase()===effectName.toLowerCase());if(!effect)throw Error(`Effect not found: ${effectName}`)
      const image=await blobImage(blob),canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;applyStaticEffect(canvas,image,effect.id);blob=await canvasBlob(canvas)
    }else if(n==='Export'||n==='Image input') continue
    else throw Error(`${n} is not an executable browser workflow node yet.`)
   }
   const url=URL.createObjectURL(blob);setResult(url);setProgress('Workflow complete.');addToGallery?.(url,name,'vfx')
  }catch(e){setError(e.message||String(e));setProgress('Workflow stopped.')}
  finally{setBusy(false)}
 }
 function save(){localStorage.setItem('aivfx-workflow',JSON.stringify({name,nodes}));setSaved(true)}
 return <div className="space-y-5"><header><p className="text-xs uppercase tracking-[.2em] text-violet-300">Visual workflows</p><h2 className="text-3xl font-black mt-1">Canvas</h2><p className="text-sm text-white/45 mt-1">Chain supported image operations and run them locally in sequence. No API key; AI background removal downloads its model on first use.</p></header>
 <div className="flex flex-wrap gap-2">{PRESETS.map(p=><button key={p.name} onClick={()=>load(p)} className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs hover:bg-white/10">Use: {p.name}</button>)}</div>
 <div className="grid lg:grid-cols-[230px_1fr] gap-4"><aside className={box}><h3 className="font-semibold mb-3">Add operation</h3>{OPERATIONS.map(n=><button key={n} onClick={()=>addNode(n)} className="block w-full text-left text-sm text-white/70 hover:text-white py-2 border-b border-white/5">＋ {n}</button>)}</aside>
 <section className="min-h-[430px] rounded-2xl border border-white/10 bg-[#08090d] p-5"><div className="flex flex-wrap justify-between gap-3 mb-5"><input className="bg-transparent border-b border-white/20 outline-none font-bold" value={name} onChange={e=>setName(e.target.value)}/><div className="flex gap-2"><button onClick={save} className="px-3 py-1.5 rounded-lg bg-white/10 text-xs">{saved?'Saved locally':'Save workflow'}</button><label className="px-3 py-1.5 rounded-lg bg-white/10 text-xs cursor-pointer">Choose image<input type="file" accept="image/*" className="hidden" onChange={e=>upload(e.target.files?.[0])}/></label><button className={btn} disabled={busy||!inputUrl} onClick={run}>{busy?'Running…':'▶ Run workflow'}</button></div></div>
 <p className="text-xs text-white/40 mb-4">{inputUrl?'Input image ready':'Choose an image, or send one here from another tool.'}</p><div className="flex flex-wrap items-center gap-3">{nodes.map((n,i)=><div key={i} className="flex items-center gap-3"><div className="w-48 rounded-xl border border-violet-400/30 bg-violet-500/10 p-4"><div className="text-[10px] uppercase tracking-widest text-violet-200/60">Step {String(i+1).padStart(2,'0')}</div><div className="font-semibold mt-2">{n}</div><div className="flex gap-2 mt-3"><button disabled={i===0} onClick={()=>setNodes(v=>{const a=[...v];[a[i-1],a[i]]=[a[i],a[i-1]];return a})} className="text-[10px] text-white/50">←</button><button disabled={i===nodes.length-1} onClick={()=>setNodes(v=>{const a=[...v];[a[i+1],a[i]]=[a[i],a[i+1]];return a})} className="text-[10px] text-white/50">→</button><button onClick={()=>setNodes(v=>v.filter((_,j)=>i!==j))} className="text-[10px] text-red-300/70">Remove</button></div></div>{i<nodes.length-1&&<span className="text-2xl text-white/25">→</span>}</div>)}</div>
 {busy&&<p className="text-xs text-violet-200 mt-5">{progress}</p>}{!busy&&progress&&<p className="text-xs text-emerald-200 mt-5">{progress}</p>}{error&&<p className="text-xs text-red-300 mt-3">{error}</p>}{result&&<div className="mt-5"><h3 className="font-semibold mb-2">Workflow output</h3><img className="max-h-[55vh] rounded-xl mx-auto" src={result} alt="Workflow result"/><a className="inline-block mt-3 text-sm text-violet-200" href={result} download="aivfx-workflow.png">⬇ Download result</a></div>}
 </section></div><p className="text-xs text-white/35">Currently executable in Canvas: image background removal, VFX effects, relight passes and reframe. AI video roto, true HDR mastering and model-based super-resolution require the optional local worker and are not represented as runnable here.</p></div>
}
async function blobImage(blob){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=URL.createObjectURL(blob)})}
async function blobCanvas(blob){const img=await blobImage(blob),c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);return c}
function canvasBlob(canvas){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not encode canvas output.')),'image/png'))}

import { useEffect, useState } from 'react'
const btn='px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 font-bold text-sm transition'
const panel='bg-white/5 border border-white/10 rounded-2xl p-4'
export default function ImageModelLab({sharedImage,addToGallery}){
 const [source,setSource]=useState(sharedImage||null),[result,setResult]=useState(null),[mode,setMode]=useState('depth'),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[angle,setAngle]=useState(35),[strength,setStrength]=useState(.8)
 useEffect(()=>{if(sharedImage)setSource(sharedImage)},[sharedImage])
 function upload(f){if(f){setSource(URL.createObjectURL(f));setResult(null);setError('')}}
 async function run(){if(!source)return;setBusy(true);setError('');setResult(null)
  try{
   const img=await loadImage(source)
   const inputCanvas=document.createElement('canvas');inputCanvas.width=img.naturalWidth;inputCanvas.height=img.naturalHeight;inputCanvas.getContext('2d').drawImage(img,0,0)
   const { depthRelight, estimateDepth, superResolve } = await import('../lib/imageModels.js')
   if(mode==='upscale'){ 
    setStatus('Loading/downloading Swin2SR x2 model…')
    const output=await superResolve(inputCanvas,p=>setStatus(progressText(p)))
    const raw=Array.isArray(output)?output[0]:(output.image||output)
    const canvas=await rawCanvas(raw)
    const url=await toUrl(canvas);setResult(url);setStatus(`Super-resolution complete · ${canvas.width} × ${canvas.height}`)
   }else{
    setStatus('Loading/downloading Depth Anything V2 model…')
    const output=await estimateDepth(inputCanvas,p=>setStatus(progressText(p)))
    const depth=output.depth||output.predicted_depth
    if(!depth)throw Error('Depth model returned no depth map.')
    const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext('2d').drawImage(img,0,0)
    depthRelight(canvas,depth,{angle,strength,color:'#ffc58b'})
    const url=await toUrl(canvas);setResult(url);setStatus('Depth-driven relight pass complete · preview result')
   }
  }catch(e){setError(`${e.message||e}\nCheck browser WebGPU/WASM support and internet access for the one-time model download.`);setStatus('')}
  finally{setBusy(false)}
 }
 async function save(){if(!result)return;const b=await(await fetch(result)).blob();addToGallery?.(URL.createObjectURL(b),mode==='depth'?'Depth relight':'Swin2SR upscale','vfx')}
 return <div className="space-y-5"><header><p className="text-xs uppercase tracking-[.2em] text-violet-300">Browser-local models</p><h2 className="text-3xl font-black mt-1">AI Image Models</h2><p className="text-sm text-white/45 mt-1">Open-weight depth estimation and x2 super-resolution; model weights download to the browser, with no API key.</p></header>
 <div className={panel}><div className="flex flex-wrap gap-3 items-center"><select className="bg-slate-900 border border-white/15 rounded-xl px-3 py-2 text-sm" value={mode} onChange={e=>{setMode(e.target.value);setResult(null)}}><option value="depth">Depth-based relight (experimental)</option><option value="upscale">AI Upscaler · Swin2SR x2</option></select><label className="px-4 py-2 rounded-xl bg-white/10 text-sm cursor-pointer">📁 Choose image<input type="file" accept="image/*" className="hidden" onChange={e=>upload(e.target.files?.[0])}/></label><button className={btn} disabled={!source||busy} onClick={run}>{busy?'⏳ Running local model…':'Run model'}</button>{result&&<button className="px-4 py-2 rounded-xl bg-white/10 text-sm" onClick={save}>Add result to Gallery</button>}</div>
 {mode==='depth'&&<div className="flex gap-4 items-center mt-4 text-xs text-white/60">Light angle <input type="range" min="0" max="360" value={angle} onChange={e=>setAngle(+e.target.value)}/><span>{angle}°</span> Strength <input type="range" min="0" max="1.5" step=".05" value={strength} onChange={e=>setStrength(+e.target.value)}/></div>}
 {status&&<p className="text-xs text-violet-200 mt-3">{status}</p>}{error&&<pre className="whitespace-pre-wrap text-xs text-red-300 mt-3">{error}</pre>}</div>
 {source&&<div className="grid md:grid-cols-2 gap-4"><figure className={panel}><figcaption className="text-xs uppercase text-white/40 mb-2">Source</figcaption><img src={source} className="max-h-[65vh] w-full object-contain rounded-xl"/></figure>{result&&<figure className={panel}><figcaption className="text-xs uppercase text-white/40 mb-2">Result</figcaption><img src={result} className="max-h-[65vh] w-full object-contain rounded-xl"/><a className="inline-block text-sm text-violet-200 mt-2" href={result} download={mode==='depth'?'depth-relight.png':'upscaled-x2.png'}>⬇ Download PNG</a></figure>}</div>}
 {!source&&<div className="p-16 border border-dashed border-white/15 rounded-2xl text-center text-white/40">Choose an image, or send one from another studio tool.</div>}
 <p className="text-xs text-amber-200/60">Depth relighting is an approximate 2.5D shading pass, not physically accurate 3D lighting. Swin2SR is a 2× restoration model; output quality depends on the source image. The browser may cache several hundred MB of model weights.</p></div>
}
function progressText(p){if(p?.status)return p.status;if(p?.progress!=null)return `Downloading model · ${Math.round(p.progress)}%`;return 'Loading model…'}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Unable to load image (possibly blocked by cross-origin restrictions).'));img.src=src})}
async function rawCanvas(raw){if(raw?.toCanvas)return raw.toCanvas();if(!raw?.data||!raw.width||!raw.height)throw Error('Model returned an unsupported output format.');const c=document.createElement('canvas');c.width=raw.width;c.height=raw.height;const ctx=c.getContext('2d');const channels=raw.channels||4;let rgba;if(channels===4)rgba=new Uint8ClampedArray(raw.data);else{rgba=new Uint8ClampedArray(raw.width*raw.height*4);for(let i=0;i<raw.width*raw.height;i++){rgba[i*4]=raw.data[i*channels];rgba[i*4+1]=raw.data[i*channels+1]??raw.data[i*channels];rgba[i*4+2]=raw.data[i*channels+2]??raw.data[i*channels];rgba[i*4+3]=255}}ctx.putImageData(new ImageData(rgba,raw.width,raw.height),0,0);return c}
function toUrl(canvas){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(URL.createObjectURL(b)):reject(Error('Could not encode image.')),'image/png'))}

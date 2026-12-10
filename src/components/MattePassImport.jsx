import { useEffect, useRef, useState } from 'react'
import { createRecorder } from '../lib/video.js'
const btn='px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 font-bold text-sm transition'
const panel='bg-white/5 border border-white/10 rounded-2xl p-4 space-y-3'
export default function MattePassImport({addToGallery}){
 const [sourceUrl,setSourceUrl]=useState(null),[matteUrl,setMatteUrl]=useState(null),[bg,setBg]=useState('#151827'),[output,setOutput]=useState(null),[recording,setRecording]=useState(false),[error,setError]=useState('')
 const sourceRef=useRef(null),matteRef=useRef(null),canvasRef=useRef(null),raf=useRef(0),recorder=useRef(null)
 useEffect(()=>()=>cancelAnimationFrame(raf.current),[])
 function setFile(which,file){if(!file)return;const url=URL.createObjectURL(file);if(which==='source')setSourceUrl(url);else setMatteUrl(url);setOutput(null);setError('')}
 function render(){const src=sourceRef.current,matte=matteRef.current,c=canvasRef.current;if(!src||!matte||!c||src.readyState<2||matte.readyState<2)return
  const w=src.videoWidth,h=src.videoHeight;if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  const mask=document.createElement('canvas');mask.width=w;mask.height=h;const mctx=mask.getContext('2d',{willReadFrequently:true});mctx.drawImage(matte,0,0,w,h);const md=mctx.getImageData(0,0,w,h),subject=document.createElement('canvas');subject.width=w;subject.height=h;const sctx=subject.getContext('2d');sctx.drawImage(src,0,0,w,h);const sd=sctx.getImageData(0,0,w,h)
  for(let i=0;i<md.data.length;i+=4){const alpha=Math.round((md.data[i]*.299+md.data[i+1]*.587+md.data[i+2]*.114));sd.data[i+3]=Math.round(sd.data[i+3]*alpha)}sctx.putImageData(sd,0,0)
  const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.drawImage(subject,0,0)
  if(!src.paused&&!src.ended)raf.current=requestAnimationFrame(render)
 }
 function play(){const src=sourceRef.current,mat=matteRef.current;if(!src||!mat)return;src.currentTime=0;mat.currentTime=0;Promise.all([src.play(),mat.play()]).then(render).catch(e=>setError(`Playback failed: ${e.message}`))}
 function pause(){sourceRef.current?.pause();matteRef.current?.pause();cancelAnimationFrame(raf.current);render()}
 async function startExport(){const src=sourceRef.current,mat=matteRef.current,c=canvasRef.current;if(!src||!mat||!c)return;setError('');setOutput(null)
  try{src.currentTime=0;mat.currentTime=0;await Promise.all([waitData(src),waitData(mat)]);let audioStream=null;try{const inputStream=src.captureStream(),tracks=inputStream.getAudioTracks();if(tracks.length)audioStream=new MediaStream(tracks)}catch{};const rec=createRecorder(c,{fps:30,audioStream});recorder.current=rec;rec.start();setRecording(true);await Promise.all([src.play(),mat.play()]);render();src.onended=stopExport
  }catch(e){setError(`Export failed: ${e.message}`);setRecording(false)}}
 async function stopExport(){if(!recorder.current)return;setRecording(false);sourceRef.current?.pause();matteRef.current?.pause();cancelAnimationFrame(raf.current);try{const blob=await recorder.current.stop(),url=URL.createObjectURL(blob);setOutput(url);addToGallery?.(url,'CorridorKey matte composite','video')}catch(e){setError(e.message)}recorder.current=null}
 return <section className={panel}><div><h3 className="font-bold">🎭 Import external matte / alpha pass</h3><p className="text-xs text-white/45 mt-1">Use this web-only compositor with a matte exported by a separate tool such as CorridorKey. No CorridorKey code or weights are bundled here.</p></div>
 <div className="grid sm:grid-cols-2 gap-3"><label className="p-3 rounded-xl border border-white/10 text-sm cursor-pointer">1 · Original video<input className="block mt-2 text-xs" type="file" accept="video/*" onChange={e=>setFile('source',e.target.files?.[0])}/></label><label className="p-3 rounded-xl border border-white/10 text-sm cursor-pointer">2 · Grayscale alpha/matte video<input className="block mt-2 text-xs" type="file" accept="video/*" onChange={e=>setFile('matte',e.target.files?.[0])}/></label></div>
 {sourceUrl&&<video ref={sourceRef} src={sourceUrl} className="hidden" muted playsInline preload="auto"/>}{matteUrl&&<video ref={matteRef} src={matteUrl} className="hidden" muted playsInline preload="auto"/>}
 <div className="flex flex-wrap items-center gap-2"><label className="text-xs text-white/55">Replacement background <input type="color" value={bg} onChange={e=>setBg(e.target.value)}/></label><button className={btn} disabled={!sourceUrl||!matteUrl||recording} onClick={play}>▶ Preview</button><button className="px-4 py-2 rounded-xl bg-white/10 text-sm" onClick={pause}>⏸ Pause</button>{recording?<button className="px-4 py-2 rounded-xl bg-red-600 text-sm font-bold" onClick={stopExport}>Stop export</button>:<button className={btn} disabled={!sourceUrl||!matteUrl} onClick={startExport}>🔴 Composite & export WebM</button>}</div>
 <canvas ref={canvasRef} className="max-h-[60vh] max-w-full rounded-xl bg-black mx-auto"/>{output&&<div><video controls src={output} className="max-h-[40vh] w-full rounded-xl"/><a className="inline-block text-sm text-violet-200 mt-2" href={output} download="matte-composite.webm">⬇ Download composite</a></div>}{error&&<p className="text-xs text-red-300">{error}</p>}
 <p className="text-[11px] text-amber-200/60">Original and matte videos must have matching duration, frame rate and framing. This UI does not run CorridorKey; its separate tool requires CUDA/PyTorch/FFmpeg and its own model download. Check its license before redistribution or product integration. Exported WebM may omit original audio in browsers that cannot capture it.</p></section>
}
function waitData(v){if(v.readyState>=2)return Promise.resolve();return new Promise((resolve,reject)=>{v.onloadeddata=resolve;v.onerror=()=>reject(Error('Could not decode selected video'))})}

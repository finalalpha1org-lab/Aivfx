// Optional open-weight image models run in the browser with Transformers.js.
// Model files are fetched once and cached by the browser; no API key is used.
import { pipeline, env } from '@huggingface/transformers'
env.allowLocalModels = false
let depthTask, upscaleTask

export async function estimateDepth(image, progress) {
  depthTask ||= pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', {
    progress_callback: progress,
  })
  const model = await depthTask
  return await model(image)
}

export async function superResolve(image, progress) {
  upscaleTask ||= pipeline('image-to-image', 'Xenova/swin2SR-classical-sr-x2-64', {
    progress_callback: progress,
  })
  const model = await upscaleTask
  return await model(image)
}

/** Apply a depth-driven directional shading pass to an image canvas. */
export function depthRelight(canvas, depthRaw, { angle = 35, strength = 0.8, color = '#ffd39a' } = {}) {
  const src = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  const depth = normalizeDepth(depthRaw)
  const w=canvas.width,h=canvas.height,d=src.data, rad=angle*Math.PI/180
  const lx=Math.cos(rad),ly=Math.sin(rad),colorRgb=hexRgb(color)
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){
    const i=y*w+x
    const gx=depth[i+1]-depth[i-1],gy=depth[i+w]-depth[i-w]
    // Reconstruct an approximate normal from the depth gradient.
    const shade=Math.max(-1,Math.min(1,(-gx*lx-gy*ly)*3))
    const lift=Math.max(0,shade)*strength*.42
    const shadow=Math.max(0,-shade)*strength*.28
    const p=i*4
    for(let c=0;c<3;c++) d[p+c]=Math.max(0,Math.min(255,d[p+c]*(1-shadow)+((colorRgb[c]-d[p+c])*lift)))
  }
  canvas.getContext('2d').putImageData(src,0,0)
  return canvas
}
function normalizeDepth(raw){
 const w=raw.width,h=raw.height,channels=raw.channels||1,data=raw.data,out=new Float32Array(w*h)
 let min=Infinity,max=-Infinity
 for(let i=0;i<w*h;i++){const v=data[i*channels];out[i]=v;min=Math.min(min,v);max=Math.max(max,v)}
 const range=max-min||1;for(let i=0;i<out.length;i++)out[i]=(out[i]-min)/range
 return {w,h,data:out}
}
function hexRgb(hex){const n=parseInt(hex.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255]}

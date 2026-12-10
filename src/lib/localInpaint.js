// MI-GAN browser inference adapted from the GPL-3.0 Inpaint Web workflow.
// This file and the combined AIVFX application are distributed under GPL-3.0.
import * as ort from 'onnxruntime-web/webgpu'

const MODEL_URL='https://huggingface.co/andraniksargsyan/migan/resolve/main/migan_pipeline_v2.onnx'
const DB_NAME='aivfx-open-model-cache',STORE='onnx-models',MODEL_KEY='migan-pipeline-v2'
let sessionPromise=null

async function cachedModel(){
 const cached=await idbGet(MODEL_KEY)
 if(cached)return cached
 const response=await fetch(MODEL_URL)
 if(!response.ok)throw new Error(`MI-GAN model download failed (${response.status})`)
 const buffer=await response.arrayBuffer()
 await idbSet(MODEL_KEY,buffer)
 return buffer
}
async function getSession(onProgress){
 if(!sessionPromise){sessionPromise=(async()=>{
  onProgress?.('Downloading/caching MI-GAN inpainting weights…')
  const buffer=await cachedModel(),options={executionProviders:['webgpu']}
  const run=async provider=>{try{return await ort.InferenceSession.create(buffer,options)}catch(error){onProgress?.(`${provider} setup failed; trying WASM…`);return ort.InferenceSession.create(buffer,{executionProviders:['wasm']})}}
  const session=await run('WebGPU'),shape=session.inputMetadata?.map(x=>x.dimensions)
  // Fixed-size pretrained models cannot safely accept arbitrary video dimensions.
  const dims=shape?.[0]||[];if(dims.some(d=>typeof d==='number'&&d>0)&&(dims.at(-1)!==512||dims.at(-2)!==512))throw new Error(`Unexpected MI-GAN input shape: ${dims.join('×')}`)
  return session
 })().catch(e=>{sessionPromise=null;throw e})}
 return sessionPromise
}

/** imageCanvas is RGB source; maskCanvas uses white strokes on black (white = remove). */
export async function inpaintCanvas(imageCanvas,maskCanvas,onProgress){
 const session=await getSession(onProgress),w=imageCanvas.width,h=imageCanvas.height
 if(maskCanvas.width!==w||maskCanvas.height!==h)throw new Error('Image and mask dimensions must match.')
 const inputNames=session.inputNames,meta=session.inputMetadata||[],maskIndex=inputNames.findIndex((n,i)=>/mask/i.test(n)||meta[i]?.dimensions?.[1]===1),imageIndex=maskIndex===0?1:0
 if(maskIndex<0||inputNames.length<2)throw new Error(`Unsupported MI-GAN ONNX inputs: ${inputNames.join(', ')}`)
 const fixed=meta[imageIndex]?.dimensions||[],targetH=Number.isInteger(fixed.at(-2))&&fixed.at(-2)>0?fixed.at(-2):512,targetW=Number.isInteger(fixed.at(-1))&&fixed.at(-1)>0?fixed.at(-1):512
 const srcCanvas=document.createElement('canvas'),maskScaled=document.createElement('canvas');srcCanvas.width=maskScaled.width=targetW;srcCanvas.height=maskScaled.height=targetH
 const sctx=srcCanvas.getContext('2d',{willReadFrequently:true}),mctx=maskScaled.getContext('2d',{willReadFrequently:true});sctx.drawImage(imageCanvas,0,0,targetW,targetH);mctx.drawImage(maskCanvas,0,0,targetW,targetH)
 const src=sctx.getImageData(0,0,targetW,targetH).data,md=mctx.getImageData(0,0,targetW,targetH).data
 const rgb=new Uint8Array(targetW*targetH*3),mask=new Uint8Array(targetW*targetH)
 for(let i=0,p=0;i<targetW*targetH;i++,p+=4){rgb[i]=src[p];rgb[i+targetW*targetH]=src[p+1];rgb[i+2*targetW*targetH]=src[p+2];const paint=Math.max(md[p],md[p+1],md[p+2]);mask[i]=paint>127?0:255}
 const imageTensor=new ort.Tensor('uint8',rgb,[1,3,targetH,targetW]),maskTensor=new ort.Tensor('uint8',mask,[1,1,targetH,targetW])
 const tensors=[imageTensor,maskTensor],feeds={[inputNames[imageIndex]]:tensors[0],[inputNames[maskIndex]]:tensors[1]}
 onProgress?.('Running local MI-GAN inpainting…')
 const results=await session.run(feeds),out=results[session.outputNames[0]],data=out.data,frame=document.createElement('canvas');frame.width=targetW;frame.height=targetH
 const fctx=frame.getContext('2d'),pixels=fctx.createImageData(targetW,targetH)
 for(let i=0,p=0;i<targetW*targetH;i++,p+=4){pixels.data[p]=data[i];pixels.data[p+1]=data[i+targetW*targetH];pixels.data[p+2]=data[i+2*targetW*targetH];pixels.data[p+3]=255}
 fctx.putImageData(pixels,0,0);ctx.drawImage(frame,0,0,w,h)
 return imageCanvas
}
function openDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function idbGet(key){try{const db=await openDb();return await new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}catch{return null}}
async function idbSet(key,value){const db=await openDb();return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).put(value,key);r.onsuccess=()=>resolve();r.onerror=()=>reject(r.error)})}

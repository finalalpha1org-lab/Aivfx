// Browser-local template tracker for a user-selected object patch.
// Classical vision, not a neural tracker; expect drift with occlusion, blur,
// major scale change or a similar-looking background.
const TRACK_W=320, GRID=12
function frameAt(video){const sw=video.videoWidth,sh=video.videoHeight,w=TRACK_W,h=Math.max(1,Math.round(sh*w/sw)),c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(video,0,0,w,h);return{data:ctx.getImageData(0,0,w,h).data,w,h,sw,sh}}
function lum(d,w,x,y){const i=(y*w+x)*4;return(d[i]*.299+d[i+1]*.587+d[i+2]*.114)/255}
function sample(f,x,y,w,h){const a=new Float32Array(GRID*GRID);for(let j=0;j<GRID;j++)for(let i=0;i<GRID;i++)a[j*GRID+i]=lum(f.data,f.w,Math.max(0,Math.min(f.w-1,Math.round(x+(i+.5)*w/GRID))),Math.max(0,Math.min(f.h-1,Math.round(y+(j+.5)*h/GRID))));return a}
function score(f,t,x,y,w,h){let e=0,k=0;for(let j=0;j<GRID;j++)for(let i=0;i<GRID;i++)e+=Math.abs(lum(f.data,f.w,Math.max(0,Math.min(f.w-1,Math.round(x+(i+.5)*w/GRID))),Math.max(0,Math.min(f.h-1,Math.round(y+(j+.5)*h/GRID))))-t[k++]);return e/(GRID*GRID)}
export function createPatchTracker(video,canvasX,canvasY,canvasW,canvasH,targetFraction=.12){const f=frameAt(video),cx=canvasX/canvasW*f.w,cy=canvasY/canvasH*f.h,fraction=Math.max(.05,Math.min(.4,targetFraction)),w=Math.max(9,f.w*fraction),h=Math.max(9,f.h*fraction),x=Math.max(0,Math.min(f.w-w,cx-w/2)),y=Math.max(0,Math.min(f.h-h,cy-h/2));return{x,y,w,h,frameW:f.w,frameH:f.h,template:sample(f,x,y,w,h),confidence:1,lost:false}}
export function trackPatch(video,t){const f=frameAt(video);if(f.w!==t.frameW||f.h!==t.frameH)return t;const rx=Math.max(14,f.w*.18),ry=Math.max(14,f.h*.18),step=2,x0=Math.max(0,Math.floor(t.x-rx)),x1=Math.min(f.w-t.w,Math.ceil(t.x+rx)),y0=Math.max(0,Math.floor(t.y-ry)),y1=Math.min(f.h-t.h,Math.ceil(t.y+ry));let best=Infinity,bx=t.x,by=t.y;for(let y=y0;y<=y1;y+=step)for(let x=x0;x<=x1;x+=step){const e=score(f,t.template,x,y,t.w,t.h);if(e<best){best=e;bx=x;by=y}}const confidence=Math.max(0,Math.min(1,1-best/.34)),n={...t,x:bx,y:by,confidence,lost:confidence<.28};if(!n.lost){const fresh=sample(f,bx,by,t.w,t.h);for(let i=0;i<fresh.length;i++)n.template[i]=t.template[i]*.9+fresh[i]*.1}return n}
export function trackerBoxOnCanvas(t,c){return{x:t.x/t.frameW*c.width,y:t.y/t.frameH*c.height,w:t.w/t.frameW*c.width,h:t.h/t.frameH*c.height,confidence:t.confidence,lost:t.lost}}

// Lightweight patch inpainting. Resamples a padded crop to at most 96 px wide,
// diffuses surrounding colors into the tracked rectangle, then scales back up.
// This conceals some targets but cannot invent semantically correct background.
export function inpaintTrackedPatch(canvas,box){
 const pad=Math.max(14,Math.round(Math.max(box.w,box.h)*.5)),x0=Math.max(0,Math.floor(box.x-pad)),y0=Math.max(0,Math.floor(box.y-pad)),x1=Math.min(canvas.width,Math.ceil(box.x+box.w+pad)),y1=Math.min(canvas.height,Math.ceil(box.y+box.h+pad)),cw=x1-x0,ch=y1-y0
 if(cw<2||ch<2)return
 const max=96,scale=Math.min(1,max/Math.max(cw,ch)),w=Math.max(2,Math.round(cw*scale)),h=Math.max(2,Math.round(ch*scale)),small=document.createElement('canvas');small.width=w;small.height=h;const sctx=small.getContext('2d',{willReadFrequently:true});sctx.drawImage(canvas,x0,y0,cw,ch,0,0,w,h);const im=sctx.getImageData(0,0,w,h),d=im.data,mask=new Uint8Array(w*h)
 const bx0=Math.max(0,Math.floor((box.x-x0)*scale)),by0=Math.max(0,Math.floor((box.y-y0)*scale)),bx1=Math.min(w,Math.ceil((box.x+box.w-x0)*scale)),by1=Math.min(h,Math.ceil((box.y+box.h-y0)*scale));for(let y=by0;y<by1;y++)for(let x=bx0;x<bx1;x++)mask[y*w+x]=1
 let a=new Float32Array(w*h*3);for(let i=0;i<w*h;i++){a[i*3]=d[i*4];a[i*3+1]=d[i*4+1];a[i*3+2]=d[i*4+2]}
 for(let iter=0;iter<28;iter++){const b=a.slice();for(let y=by0;y<by1;y++)for(let x=bx0;x<bx1;x++){const i=y*w+x;let r=0,g=0,bl=0,n=0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=w||yy>=h)continue;const j=(yy*w+xx)*3;r+=b[j];g+=b[j+1];bl+=b[j+2];n++}if(n){a[i*3]=r/n;a[i*3+1]=g/n;a[i*3+2]=bl/n}}}
 for(let i=0;i<w*h;i++)if(mask[i]){d[i*4]=a[i*3];d[i*4+1]=a[i*3+1];d[i*4+2]=a[i*3+2]}sctx.putImageData(im,0,0);const out=canvas.getContext('2d');out.save();out.beginPath();out.rect(box.x,box.y,box.w,box.h);out.clip();out.drawImage(small,x0,y0,cw,ch);out.restore()
}

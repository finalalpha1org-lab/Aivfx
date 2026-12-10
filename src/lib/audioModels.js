// Local browser MusicGen (open model, no key). Large model download is cached.
let musicgenPromise
async function getMusicGen(progress){
 if(!musicgenPromise){musicgenPromise=(async()=>{const {AutoTokenizer,MusicgenForConditionalGeneration,env}=await import('@huggingface/transformers');env.allowLocalModels=false;const id='Xenova/musicgen-small';const [tokenizer,model]=await Promise.all([AutoTokenizer.from_pretrained(id,{progress_callback:progress}),MusicgenForConditionalGeneration.from_pretrained(id,{dtype:'fp32',progress_callback:progress})]);return{tokenizer,model}})().catch(e=>{musicgenPromise=null;throw e})}
 return musicgenPromise
}
export async function generateMusic(prompt,{seconds=5,progress}={}){
 const {tokenizer,model}=await getMusicGen(progress),tokens=Math.max(64,Math.min(512,Math.round(seconds*50))),inputs=tokenizer(prompt)
 const values=await model.generate({...inputs,max_new_tokens:tokens,do_sample:true,guidance_scale:3})
 const {RawAudio}=await import('@huggingface/transformers')
 return new RawAudio(values.data,model.config.audio_encoder.sampling_rate).toBlob()
}

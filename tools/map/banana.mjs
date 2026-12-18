// Offline production only. Never include a Gemini key in Godot or a web build.
import fs from "node:fs"
import path from "node:path"
const [source,destination,size='2K',mask,prompt]=process.argv.slice(2)
if(!process.env.GEMINI_API_KEY || !source || !destination || !['2K','4K','8K'].includes(size)) throw Error("Set GEMINI_API_KEY and provide source.png destination.png [2K|4K|8K] [mask.png prompt]")
if(fs.existsSync(destination)) throw Error("Output already exists")
const png=src=>{const b=fs.readFileSync(src);if(b.toString("ascii",1,4)!=="PNG")throw Error("Expected PNG");return b}
const data=png(source), shape=b=>[b.readUInt32BE(16),b.readUInt32BE(20)]
function part(b,role){
 return {type:'image',mime_type:'image/png',data:b.toString('base64'),...(role?{annotations:[{type:'image_metadata',reference_type:role}]}:{})}
}
const req={model:'gemini-nano-banana-3',input:[part(data)],generation_config:{image_config:{task:'upscale'}},response_format:{type:'image',image_size:size,mime_type:'image/png'}}
if(mask){
 const b=png(mask)
 if(!prompt || size!=='2K'||String(shape(b))!==String(shape(data)))throw Error("Matching mask, 2K and prompt required")
 req.input=[part(data,'base_image'),part(b,'mask'),{type:'text',text:prompt}]
 req.generation_config={thinking_level:'medium'}
 req.response_modalities=['text','image']
}
const r=await fetch('https://generativelanguage.googleapis.com/v1beta/interactions',{
 method:'POST',signal:AbortSignal.timeout(300000),
 headers:{'Content-Type':'application/json','Api-Revision':'2026-05-20','x-goog-api-key':process.env.GEMINI_API_KEY},
 body:JSON.stringify(req)
})
const result=await r.json()
if(!r.ok){console.error(r.status,result.error?.status,result.error?.message?.replaceAll(process.env.GEMINI_API_KEY,'[redacted]').slice(0,290));process.exit(1)}
const partOut=result.steps?.filter(s=>s.type==='model_output').flatMap(s=>s.content).find(c=>c.type==='image')
if(!partOut?.data || partOut.mime_type!=='image/png')throw Error('No PNG returned')
const out=Buffer.from(partOut.data,'base64')
if(mask&&String(shape(out))!==String(shape(data)))throw Error("Unexpected canvas size")
fs.mkdirSync(path.dirname(destination),{recursive:true})
fs.writeFileSync(destination,out,{flag:'wx'})
console.log(req.model,source,shape(data),'->',destination,shape(out),result.usage?.total_tokens)

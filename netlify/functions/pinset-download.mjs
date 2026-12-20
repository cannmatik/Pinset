import {getDatabase} from '@netlify/database'
import {verifyRequestOrigin} from '@netlify/identity'
import {response} from './_lib/access.mjs'
import {key} from './_lib/content.mjs'
export async function record(sql,{session,release,mode,stage,engine,pack}){
  if(!key.test(session)||!/^[a-f0-9]{64}$/.test(release)||!['first','resume','cached','update'].includes(mode)||
    ![1,2,3].includes(stage)||![engine,pack].every(n=>Number.isInteger(n)&&n>=0&&n<=125000000))return response(400)
  await sql`INSERT INTO pinset_downloads(session_id,release,mode,stage,engine,pack)
    VALUES(${session},${release},${mode},${stage},${engine},${pack})
    ON CONFLICT(session_id,release) DO UPDATE SET stage=greatest(pinset_downloads.stage,excluded.stage),
    engine=greatest(pinset_downloads.engine,excluded.engine),pack=greatest(pinset_downloads.pack,excluded.pack)`
  return response(204)
}
export default async req=>{
  if(req.method!=='POST')return response(405)
  try{verifyRequestOrigin(req)}catch{return response(403)}
  if(!req.headers.get('content-type')?.startsWith('application/json')||+req.headers.get('content-length')>512)return response(400)
  const body=await req.text()
  if(body.length>512)return response(413)
  try{return await record(getDatabase().sql,JSON.parse(body)||{})}catch{return response(400)}
}

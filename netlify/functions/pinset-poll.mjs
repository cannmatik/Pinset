import {getDatabase} from '@netlify/database'
import {verifyRequestOrigin} from '@netlify/identity'
import {ballot,record} from './_lib/poll.mjs'

export default async function handle(request) {
  if(request.method!=='POST')return new Response(null,{status:405})
  try {verifyRequestOrigin(request)} catch {return new Response(null,{status:403})}
  if(!request.headers.get('content-type')?.startsWith('application/json') || Number(request.headers.get('content-length'))>1024)
    return new Response(null,{status:400})
  let data
  try {
    const raw=await request.text()
    if(raw.length>1024)throw new Error()
    data=JSON.parse(raw)
  } catch {return new Response(null,{status:400})}
  try {
    const input=ballot(data,process.env.PINSET_POLL_SECRET)
    if(!input)return new Response(null,{status:400})
    const result=await record(getDatabase().sql,input)
    return result?Response.json(result,{headers:{'cache-control':'no-store'}}):new Response(null,{status:409})
  } catch {return new Response(null,{status:503})}
}

import { getDatabase } from '@netlify/database'
import { verifyRequestOrigin } from '@netlify/identity'
let db
export default async request=>{
  if(request.method!=='POST')return new Response(null,{status:405})
  try{verifyRequestOrigin(request)}catch{return new Response(null,{status:403})}
  if(!request.headers.get('content-type')?.startsWith('application/json')||+request.headers.get('content-length')>96)
    return new Response(null,{status:400})
  const {source}=await request.json().catch(()=>null)||{}
  if(!['instagram','tiktok','other','unknown','home'].includes(source))return new Response(null,{status:400})
  try{
    db??=getDatabase()
    await db.sql`INSERT INTO pinset_opens(opened_on,source) VALUES ((now() AT TIME ZONE 'Europe/Istanbul')::date,${source})
      ON CONFLICT(opened_on,source) DO UPDATE SET launches=pinset_opens.launches+1`
    return new Response(null,{status:204})
  }catch(error){
    const status=error.name==='MissingDatabaseConnectionError'?503:error.code==='42501'?502:error.code==='42P01'?424:500
    console.error('Open counter unavailable',error.name,error.code)
    return new Response(null,{status})
  }
}

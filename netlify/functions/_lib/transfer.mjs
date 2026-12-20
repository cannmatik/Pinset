import {createHash,randomBytes} from 'node:crypto'
import {response} from './access.mjs'
const hash=s=>createHash('sha256').update(s).digest('hex')
const info=p=>({day:p.day,level:p.facility_level})
const valid=p=>p&&Number.isInteger(p.day)&&p.day>=1&&p.day<=100000&&Number.isInteger(p.facility_level)&&
 p.facility_level>=1&&p.facility_level<=6&&Array.isArray(p.racks)&&p.racks.every(x=>x&&typeof x==='object'&&!Array.isArray(x))&&
 typeof p.cash==='number'&&Number.isFinite(p.updated_at)&&!('local_profile' in p)
export async function slot(uid,token,request=fetch){
 const url='https://firestore.googleapis.com/v1/projects/pinset-mushroom-empire/databases/(default)/documents/users/'+encodeURIComponent(uid)+'/saves/main'
 const options={headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(7000)}
 const r=await request(url,options)
 if(!r.ok&&r.status!==404)throw Error('read')
 const doc=r.ok?await r.json():null
 const payload=doc?JSON.parse(doc.fields.payload_json.stringValue):null
 if(doc&&(!valid(payload)||!doc.updateTime))throw Error('invalid')
 return {payload,revision:doc?.updateTime||'',async write(data){
   const pre=doc?'updateTime='+encodeURIComponent(doc.updateTime):'exists=false'
   const fields={payload_json:{stringValue:JSON.stringify(data)},day:{integerValue:String(data.day)},
    facility_level:{integerValue:String(data.facility_level)},updated_at:{integerValue:String(data.updated_at)},version:{integerValue:'1'}}
   const res=await request(url+'?currentDocument.'+pre,{...options,signal:AbortSignal.timeout(7000),method:'PATCH',body:JSON.stringify({fields})})
   return res.ok
 }}
}
export async function transfer(sql,user,method,b,read){
 if(user.firebase?.sign_in_provider!=='anonymous')return response(403)
 if(!['issue','check','take'].includes(b.action))return response(400)
 const actor=hash('transfer:'+user.sub)
 const [allowed]=await sql`INSERT INTO pinset_attempts(actor,attempts) VALUES(${actor},1)
 ON CONFLICT(actor) DO UPDATE SET attempts=CASE WHEN pinset_attempts.started<now()-interval '10 minutes' THEN 1 ELSE pinset_attempts.attempts+1 END,
 started=CASE WHEN pinset_attempts.started<now()-interval '10 minutes' THEN now() ELSE pinset_attempts.started END RETURNING attempts`
 if(allowed.attempts>12)return response(429)
 if(b.action==='issue'){
   const {payload}=await read()
   if(!valid(payload))return response(404)
   const code=randomBytes(8).toString('hex').toUpperCase()
   await sql`INSERT INTO pinset_transfers(code_hash,sender,payload,expires)
    VALUES(${hash(code)},${actor},${JSON.stringify(payload)},now()+interval '10 minutes')
    ON CONFLICT(sender) DO UPDATE SET code_hash=excluded.code_hash,payload=excluded.payload,expires=excluded.expires`
   return response(200,{code,...info(payload)})
 }
 if(typeof b.code!=='string'||!(/^[A-F0-9]{16}$/).test(b.code))return response(400)
 const digest=hash(b.code)
 const [source]=await sql`SELECT payload FROM pinset_transfers WHERE code_hash=${digest} AND sender<>${actor} AND expires>now()`
 if(!source)return response(404)
 const incoming=JSON.parse(source.payload)
 const target=await read()
 if(b.action==='check')return response(200,{from:info(incoming),to:target.payload?info(target.payload):null,revision:target.revision})
 if(target.revision!==b.revision)return response(409)
 const [used]=await sql`DELETE FROM pinset_transfers WHERE code_hash=${digest} AND sender<>${actor} AND expires>now() RETURNING sender`
 if(!used)return response(404)
 incoming.restart_ms=Math.max(Date.now(),(target.payload?.restart_ms||0)+1)
 incoming.updated_at=Math.floor(Date.now()/1000)
 if(!await target.write(incoming))return response(409)
 return response(200,{payload:incoming})
}

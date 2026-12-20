import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {readFileSync} from 'node:fs'
import {editor,feed} from '../../netlify/functions/_lib/content.mjs'
import {transfer,slot} from '../../netlify/functions/_lib/transfer.mjs'
import {report} from '../../netlify/functions/pinset-report.mjs'
import {record} from '../../netlify/functions/pinset-download.mjs'
const db=new PGlite()
const sql=async (parts,...args)=>(await db.query(parts.reduce((s,v,i)=>s+'$'+i+v),args)).rows
for(const name of ['202612190001_pinset_live','202612190004_site'])await db.exec(readFileSync(new URL('../../netlify/database/migrations/'+name+'/migration.sql',import.meta.url),'utf8'))
const admin={email:'owner@example.org',email_verified:true,firebase:{sign_in_provider:'google.com'}}
const contributor={...admin,email:'team@example.org'}
process.env.PINSET_OWNER_EMAIL=admin.email
const change=(action,data={},who=contributor)=>editor(sql,who,'POST',{action,...data})
const read=async()=>await(await feed(sql,null)).json()
assert.equal((await read()).length,1)
assert.equal((await editor(sql,contributor,'GET')).status,403)
assert.equal((await change('invite',{email:contributor.email},admin)).status,204)
assert.equal((await change('invite',{email:'other@example.org'})).status,403)
assert.equal((await change('upload',{webp:'bad'})).status,400)
assert.equal((await report(sql,contributor)).status,403)
const post={title:'İlk not',body:'Türkçe ıİğĞ şŞ',category:'Günlük',date:'2026-12-19',photos:[],section:'gunluk',published:false}
const v1=await(await change('save',post)).json()
assert(v1.id)
assert.equal((await read()).length,1)
const v2=await(await change('save',{...post,...v1,published:true})).json()
assert.equal((await read()).length,2)
assert.equal((await change('save',{...post,...v1})).status,409)
assert.equal((await change('save',{...post,...v2})).status,200)
assert.equal((await read()).length,1)
await change('remove',{email:contributor.email},admin)
assert.equal((await change('save',post)).status,403)
const evt={session:crypto.randomUUID(),release:'a'.repeat(64),mode:'first',stage:3,engine:2000,pack:4000}
for(const stage of [3,3,2,1])assert.equal((await record(sql,{...evt,stage})).status,204)
await record(sql,{...evt,session:crypto.randomUUID(),mode:'cached',engine:0,pack:0})
const [day]=await (await report(sql,admin)).json()
assert.deepEqual([day.starts,day.played,day.complete,day.cached,+day.pack],[1,2,1,1,4000])
console.log('PASS content, roles, drafts, conflicts, unpublish, deduplication, reports')
const guest=sub=>({sub,firebase:{sign_in_provider:'anonymous'}})
const source={day:48,facility_level:2,racks:[{}],updated_at:111,cash:1000}
let result
const send=async()=>transfer(sql,guest('old'),'POST',{action:'issue'},async()=>({payload:source}))
const take=async(code,action='take',revision='v1')=>transfer(sql,guest('new'),'POST',{action,code,revision},async()=>({payload:{...source,day:2},revision:'v1',write:async p=>{result=p;return true}}))
const {code}=await (await send()).json()
const compare=await(await take(code,'check')).json()
assert.deepEqual([compare.from.day,compare.to.day],[48,2])
assert.equal((await take(code,'take','stale')).status,409)
const both=await Promise.all([take(code),take(code)])
assert.deepEqual(both.map(r=>r.status).sort(),[200,404])
assert.equal(result.day,48)
assert.equal((await take(code)).status,404)
const expired=await (await send()).json()
await db.exec("UPDATE pinset_transfers SET expires=now()-interval '1 second'")
assert.equal((await take(expired.code)).status,404)
for(let i=0;i<7;i++)await take('A'.repeat(16))
assert.equal((await take(expired.code)).status,429)
assert.equal((await transfer(sql,admin,'POST',{action:'issue'})).status,403)
const doc=await slot('new','demo',async(url,opts)=>{
 if(opts.method==='PATCH'){
  assert.match(url,/currentDocument.updateTime=version1/)
  return new Response(null,{status:412})
 }
 return Response.json({fields:{payload_json:{stringValue:JSON.stringify(source)}},updateTime:'version1'})
})
assert.equal(await doc.write(result),false)
console.log('PASS expiry, race, one-use, stale target, guest only, limits, write conflict')
await db.close()

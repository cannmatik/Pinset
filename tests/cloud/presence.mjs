import assert from 'node:assert/strict'
import {readFileSync, readdirSync, mkdtempSync, mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {PGlite} from '@electric-sql/pglite'
import {SignJWT,generateKeyPair} from 'jose'
import {protect} from '../../netlify/functions/_lib/access.mjs'
import {heartbeat,panel} from '../../netlify/functions/_lib/stats.mjs'
import {checkSlot} from '../../netlify/functions/_lib/analytics.mjs'

const root=resolve(import.meta.dirname,'../..')
const db=new PGlite()
const migrations=join(root,'netlify/database/migrations')
for(const dir of readdirSync(migrations).sort())await db.exec(readFileSync(join(migrations,dir,'migration.sql'),'utf8'))
const sql=async (parts,...args)=>(await db.query(parts.reduce((s,v,i)=>s+'$'+i+v),args)).rows
const {privateKey,publicKey}=await generateKeyPair('RS256')
const deps={verifyKeys:publicKey,connect:()=>({sql})}
const live=protect(['POST'],heartbeat,{...deps,probe:async uid=>uid==='desktop'?'missing':'present'})
const admin=protect(['GET'],panel,deps)
process.env.PINSET_OWNER_EMAIL='owner@example.org'
const project='pinset-mushroom-empire'
const token=(sub,owner=false)=>new SignJWT({auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:owner?'google.com':'anonymous'},
  ...(owner?{email:process.env.PINSET_OWNER_EMAIL,email_verified:true}:{})})
  .setSubject(sub).setProtectedHeader({alg:'RS256'}).setIssuedAt().setIssuer('https://securetoken.google.com/'+project)
  .setAudience(project).setExpirationTime('10m').sign(privateKey)
const owner=await token('owner',true), desktop=await token('desktop'),web=await token('web')
const results=[]
let fail=[],staticFiles
const server=createServer(async(req,res)=>{
  try{
    if(req.url==='/.netlify/functions/pinset-admin'&&req.method==='GET'){
      const result=await admin(new Request(origin+req.url,{headers:req.headers}))
      res.writeHead(result.status,{'Content-Type':'application/json'}).end(await result.text())
      return
    }
    if(req.url!=='/.netlify/functions/pinset-live'){
      if(staticFiles)return await staticFiles(req,res)
      return res.writeHead(404).end()
    }
    let body=''
    for await(const b of req)body+=b
    const request=new Request(origin+req.url,{method:req.method,headers:req.headers,body})
    const status=fail.shift()??(await live(request)).status
    results.push(status)
    res.writeHead(status).end()
  }catch(e){console.error(e.message);res.writeHead(500).end()}
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const port=server.address().port,origin='http://127.0.0.1:'+port
const summary=async()=>{
  const res=await admin(new Request(origin,{headers:{Authorization:'Bearer '+owner}}))
  assert.equal(res.status,200)
  const data=await res.json()
  for(const key of ['day','level','version','cloud'])assert.equal(Object.values(data[key]).reduce((s,n)=>s+n,0),data.active)
  return data
}
const post=async (jwt,from=origin)=>fetch(origin+'/.netlify/functions/pinset-live',{method:'POST',
  headers:{Authorization:'Bearer '+jwt,Origin:from,'Content-Type':'application/json'},
  body:JSON.stringify({day:10,level:3,cloud:true,version:'1.5.1'})})
async function native(){
  const engine=process.env.GODOT_EXE||join(process.env.USERPROFILE,'Desktop/Godot_v4.8-stable_win64.exe')
  mkdirSync(join(root,'.godot'),{recursive:true})
  const profile=mkdtempSync(join(root,'.godot/native-presence-'))
  const log=join(profile,'godot.log')
  fail=[503]
  const child=spawn(engine,['--headless','--path',root,'--log-file',log,'--script','res://tests/presence_paths.gd','--','--isolated-test'],
    {cwd:root,env:{...process.env,APPDATA:profile,PINSET_QA_PROFILE:profile,PINSET_TEST_PORT:String(port),PINSET_TEST_JWT:desktop},windowsHide:true,timeout:35000})
  const [code]=await once(child,'exit')
  assert.equal(code,0,'Check '+log+' HTTP '+results)
  const output=readFileSync(log,'utf8')
  assert.match(output,/PRESENCE_OK/)
  assert.doesNotMatch(output,/SCRIPT ERROR|^ERROR:/m)
  assert.deepEqual(results,[503,204,204])
  assert.equal((await summary()).active,1)
  console.log('PASS Godot workshop → retry 503 → 204 → PostgreSQL → panel, focus out/in, isolated profile')
}
try{
  assert.equal((await summary()).active,0)
  assert.equal(await checkSlot('me','fake',async(url,options)=>{
    assert.equal(url.searchParams.get('mask.fieldPaths'),'updated_at')
    assert.equal(options.headers.Authorization,'Bearer fake')
    return Response.json({fields:{updated_at:{integerValue:'8'}}})
  }),'present')
  assert.equal(await checkSlot('me','fake',async()=>new Response(null,{status:404})),'missing')
  assert.equal(await checkSlot('me','fake',async()=>new Response(null,{status:403})),'unknown')
  await db.exec("BEGIN")
  try{
    await heartbeat(sql,{sub:'sample'},'POST',{day:3,level:2,cloud:true,version:'1.5.1',milestones:7,platform:'Web'},async()=>'present')
    await db.exec("INSERT INTO pinset_daily(played_on,player_hash,provider,platform,game_day,level,version,synced) SELECT played_on-1,player_hash,provider,platform,game_day,level,version,synced FROM pinset_daily")
    const d=(await summary()).insights
    assert.equal(d.weekly,1)
    assert.equal(d.returning,1)
    assert.equal(d.consecutive,1)
    assert.equal(d.slots.present,1)
    assert.equal(d.series.length,7)
    assert.deepEqual(d.steps,[1,1,1,0])
    assert.equal(d.platforms.Web,1)
    assert.equal(d.series.at(-1).users,1)
    assert(!JSON.stringify(d).includes('player_hash'))
    console.log('PASS Firestore mask, unique accounts, repeat day, milestones and redaction')
  }finally{await db.exec('ROLLBACK')}
  if(process.argv.includes('--native'))await native()
  assert.equal((await post(desktop,'https://wrong.example')).status,403)
  assert.equal((await post('bad')).status,401)
  assert.equal((await post(desktop)).status,204)
  assert.equal((await post(desktop)).status,204)
  assert.equal((await summary()).active,1)
  assert.equal((await post(web)).status,204)
  assert.equal((await summary()).active,2)
  // Within a transaction PostgreSQL now() stays fixed even on a busy CI machine.
  await db.exec("BEGIN; UPDATE pinset_presence SET last_seen=now()-interval '119 seconds'")
  try{
    assert.equal((await summary()).active,2)
    await db.exec("UPDATE pinset_presence SET last_seen=now()-interval '120 seconds'")
    assert.equal((await summary()).active,2)
    await db.exec("UPDATE pinset_presence SET last_seen=now()-interval '121 seconds'")
    assert.equal((await summary()).active,0)
  }finally{await db.exec('COMMIT')}
  await db.exec("UPDATE pinset_presence SET last_seen=now()-interval '25 hours'")
  assert.equal((await post(desktop)).status,204)
  assert.equal((await summary()).active,1)
  assert.equal((await db.query('SELECT count(*)::int AS n FROM pinset_presence')).rows[0].n,1)
  console.log('PASS signed HTTP, origin, deduplication, 2 players, 119/121s, returning after 25h, cleanup')
  const idx=process.argv.indexOf('--web')
  if(idx!==-1){
    await db.exec('TRUNCATE pinset_presence, pinset_daily')
    results.length=0
    fail=[401]
    const {serve,play}=await import('./browser.mjs')
    staticFiles=serve(resolve(process.argv[idx+1]))
    await play({origin,web,owner,results,summary,minute:process.argv.includes('--minute')})
  }
}finally{
  server.close()
  await db.close()
}

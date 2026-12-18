import assert from 'node:assert/strict'
import {generateKeyPair,SignJWT} from 'jose'
import admin from '../netlify/functions/pinset-admin.mjs'
import live from '../netlify/functions/pinset-live.mjs'
import {identify} from '../netlify/functions/_lib/access.mjs'
import {panel,heartbeat} from '../netlify/functions/_lib/stats.mjs'

const origin='https://example.org'
const {privateKey,publicKey}=await generateKeyPair('RS256')
const user={sub:'uid1',auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:'google.com'},email_verified:true,email:'owner@example.org'}
const project='pinset-mushroom-empire'
const token=aud=>new SignJWT(user).setProtectedHeader({alg:'RS256'}).setIssuedAt()
 .setIssuer('https://securetoken.google.com/'+project).setAudience(aud).setExpirationTime('3m').sign(privateKey)
const verified=await identify(await token(project),publicKey)
await assert.rejects(async()=>identify(await token('other'),publicKey))
assert.equal((await admin(new Request(origin))).status,401)
assert.equal((await live(new Request(origin,{method:'POST',headers:{Authorization:'Bearer bad',Origin:'https://other.example.org'}}))).status,403)
process.env.PINSET_OWNER_EMAIL=user.email
const admins=new Set()
const sql=async ([query],...values)=>{
  if(query.startsWith('INSERT INTO pinset_admins'))admins.add(values[0])
  else if(query.startsWith('DELETE FROM pinset_admins'))admins.delete(values[0])
  else if(query.startsWith('SELECT email'))return Array.from(admins,email=>({email}))
  else if(query.startsWith('SELECT 1'))return admins.has(values[0])?[{}]:[]
  else if(query.startsWith('SELECT source'))return [{source:'instagram',launches:8}]
  else if(query.startsWith('SELECT game_day'))return [{game_day:22,level:4,version:'1.5.1',cloud:true,n:2}]
  else if(query.startsWith('WITH expired')){assert.match(values[0],/^[a-f0-9]{64}$/);return []}
  else if(query.startsWith('WITH calendar'))return []
  else assert.fail(query)
}
const other={...user,email:'guest@example.org'}
const read=async (u,method='GET',email=other.email)=>panel(sql,u,method,{email})
for(const invalid of [other,{...user,email_verified:false},{...user,firebase:{sign_in_provider:'password'}}])
 assert.equal((await read(invalid)).status,403)
assert.equal((await read(verified,'DELETE',user.email)).status,400)
assert.deepEqual((await (await read(verified,'POST')).json()).admins,[other.email])
const data=await (await read(other)).json()
assert.equal(data.active,2)
assert.equal(data.opens.instagram,8)
assert.equal(data.day[22],2)
assert.equal(data.admins,undefined)
assert.equal((await read(other,'POST')).status,403)
assert.equal((await read(other,'DELETE')).status,403)
assert.equal((await read(user,'DELETE')).status,200)
assert.equal((await read(other)).status,403)
assert.equal((await heartbeat(sql,user,'POST',{})).status,400)
assert.equal((await heartbeat(sql,user,'POST',{day:2,level:1,version:'1.5.1',cloud:true})).status,204)
console.log('PASS signature, audience, origin, verified Google, owner, grant/revoke, aggregate, heartbeat')

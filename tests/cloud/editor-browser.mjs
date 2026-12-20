import {chromium} from 'playwright-core'
import {readFileSync,statSync} from 'node:fs'
import {resolve,extname} from 'node:path'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {editor,feed} from '../../netlify/functions/_lib/content.mjs'
const db=new PGlite()
const sql=async(parts,...args)=>(await db.query(parts.reduce((s,v,i)=>s+'$'+i+v),args)).rows
await db.exec(readFileSync('netlify/database/migrations/202612190004_site/migration.sql','utf8'))
const user={email:'editor@example.org',email_verified:true,firebase:{sign_in_provider:'google.com'}}
process.env.PINSET_OWNER_EMAIL='owner@example.org'
await sql`INSERT INTO pinset_editors VALUES(${user.email})`
const browser=await chromium.launch({channel:'chrome',headless:true})
const dir=resolve(process.argv[2])
try{
 const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true})
 page.setDefaultTimeout(5500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
   const auth=()=>({currentUser:{getIdToken:async()=> 'fixture'},setPersistence:async()=>{},signInWithPopup:async()=>{},signOut:async()=>{}})
   auth.Auth={Persistence:{NONE:'none'}}
   auth.GoogleAuthProvider=class{setCustomParameters(){return this}}
   window.firebase={initializeApp:()=>({auth}),auth}
 })
 let image
 await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url())
   if(u.origin!=='https://local.test')return route.abort()
   const path=u.pathname
   const reply=async r=>route.fulfill({status:r.status,body:await r.text(),contentType:'application/json'})
   if(path.endsWith('pinset-admin'))return route.fulfill({status:403})
   if(path.endsWith('pinset-editor')){
     const b=req.method()==='GET'?{}:req.postDataJSON()
     if(b.action==='upload'){
      image=Buffer.from(b.webp,'base64')
      return route.fulfill({json:{id:'bc780e58-01fd-40c0-b728-4c0944cf6ab2'}})
     }
     if(b.action==='photo')return route.fulfill({body:image,contentType:'image/webp'})
     return reply(await editor(sql,user,req.method(),b))
   }
   if(path.endsWith('pinset-feed')){
     if(u.search)return route.fulfill({body:image,contentType:'image/webp'})
     return reply(await feed(sql,null))
   }
   const file=dir+path+(path.endsWith('/')?'index.html':'')
   if(!statSync(file,{throwIfNoEntry:false})?.isFile())return route.abort()
   return route.fulfill({path:file})
 })
 await page.goto('https://local.test/admin/')
 await page.tap('#login')
 await page.tap('#studio summary')
 assert.equal(await page.isVisible('#panel'),false)
 assert.equal(await page.isVisible('#staff'),false)
 await page.tap('#create')
 await page.fill('[name=title]','Örnek günlük')
 await page.fill('[name=body]','Bugün dükkânı çizdik.')
 await page.setInputFiles('#photos','builds/web/favicon.png')
 await page.waitForSelector('#images img')
 assert.equal(image.toString('ascii',8,12),'WEBP')
 await page.tap('#preview')
 assert.match(await page.innerText('#proof'),/Bugün/)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.tap('#draft')
 await page.getByText('Taslak · Örnek günlük').tap()
 await page.tap('#publish')
 await page.getByText('Yayında · Örnek günlük').waitFor()
 await page.goto('https://local.test/gunluk/')
 await page.getByText('Örnek günlük').tap()
 await page.waitForSelector('.full img')
 assert.deepEqual(errors,[])
 console.log('PASS mobile editor rights, image conversion, preview, draft, reopen, publish and detail (mock Google and blob transport)')
}finally{await browser.close();await db.close()}

const {chromium}=require('playwright-core')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const port=30000+Math.floor(Math.random()*19000)
const url='http://127.0.0.1:'+port
const db='.godot/local-poll-'+port+'.json'
assert(!fs.existsSync(db))
const server=spawn(process.execPath,['scripts/preview_local.mjs',String(port),'--site-only'],{windowsHide:true})
;(async()=>{
 let browser
 try{
  await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('error',reject);server.once('exit',()=>reject(Error('server failed')))})
  browser=await chromium.launch({channel:'chrome'})
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  p.setDefaultTimeout(4000)
  const send=async email=>{
   await p.fill('#poll-email',email)
   await p.tap('#show-results')
   await p.waitForSelector('#poll-results:not([hidden])')
   return p.locator('#poll-results h5').allTextContents()
  }
  await p.goto(url+'/#anket')
  for(const i of [0,1,2]){
   await p.locator('#topics button').nth(i).tap()
   await p.locator('#choices button').nth(i%2).tap()
  }
  assert((await send('local@example.com')).every(s=>s.includes('1 oy')))
  assert.equal(await p.locator('#poll-results em').count(),3)
  await p.goto(url+'/icerikler/#anket')
  await p.tap('#renk')
  await send('LOCAL@example.com')
  assert.equal(await p.locator('#poll-results em').count(),3)
  await p.tap('#choices button:nth-child(2)')
  assert((await send('local@example.com')).every(s=>s.includes('1 oy')))
  assert.match(await p.locator('#poll-results strong').nth(1).textContent(),/1 oy/)
  const request=async(email,votes,key=crypto.randomUUID())=>fetch(url+'/.netlify/functions/pinset-poll',{method:'POST',headers:{Origin:url,'Content-Type':'application/json'},body:JSON.stringify({email,votes,key})})
  const anon=await request('local@example.com',[null,null,null])
  assert.deepEqual((await anon.json()).mine,[null,null,null])
  assert.equal((await request('local@example.com',[1,0,0])).status,409)
  assert.equal((await request('bad',[0,0,0])).status,400)
  assert.equal((await request('qa@example.com',[2,0,0])).status,400)
  const second=await request('other@example.com',[0,null,0])
  assert.deepEqual((await second.json()).counts,[[1,1],[0,1],[2,0]])
  assert(!fs.readFileSync(db,'utf8').includes('@'))
  await send('local@example.com')
  await p.screenshot({path:'.godot/pinset-hedefler/poll-results.png'})
  console.log('PASS poll: totals, percentages, partial ballots, address normalization, repeat visits, vote correction, privacy')
 } finally {
  if(browser)await browser.close()
  server.kill()
  if(fs.existsSync(db))fs.unlinkSync(db)
 }
})().catch(e=>{console.error(e);process.exitCode=1})

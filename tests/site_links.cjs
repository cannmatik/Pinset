// Exercise each link through the visible UI, including legacy static preview URLs.
const assert=require('node:assert/strict')
const {chromium,webkit}=require('playwright-core')
const baseURL='http://127.0.0.1:'+Number(process.argv[2]||4176)
async function check(engine,mobile){
 const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{})
 try{
  const context=await browser.newContext({baseURL,viewport:mobile?{width:390,height:844}:{width:1470,height:865},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
  const failed=[]
  await context.route('**/*',r=>new URL(r.request().url()).origin===baseURL?r.continue():r.abort())
  const p=await context.newPage()
  p.setDefaultTimeout(3800)
  p.on('pageerror',e=>failed.push(e.message))
  p.on('response',r=>{if(r.status()>=400)failed.push(r.url())})
  const checks=['marka-hikayesi','amblem','kimlik','logolar','yol-haritasi','urunler','oyun','sosyal','besiktas-explorer','ekip','journal','iletisim','all','marka-hikayesi','kimlik','yol-haritasi','hedeflerimiz']
  for(const [n,target] of checks.entries()){
   await p.goto('/')
   await p.waitForLoadState('load')
   const choose=mobile?'tap':'click'
   if(n<13)await p.locator('.bar .browse')[choose]()
   const link=n<12?p.locator('.discover a').nth(n):n===12?p.locator('#directory .solid'):p.locator('.directory a').nth(n-13)
   const dest=await link.evaluate(a=>a.href)
   try{
    await Promise.all([p.waitForURL(dest),link[choose]()])
    if(target==='journal')await p.waitForFunction(()=>document.title.includes('Kuruluş günlüğü'))
    else if(target==='all')await p.waitForSelector('body.details-page')
    else{
     await p.waitForFunction(id=>{
      const e=document.getElementById(id)
      if(!e||location.hash!=='#'+id)return false
      const r=e.getBoundingClientRect()
      return r.width>0&&r.bottom>55&&r.top<innerHeight-40&&getComputedStyle(e).visibility!=='hidden'
     },target)
    }
   }catch(e){throw Error(target+' → '+dest+' '+p.url()+' '+e.message.slice(0,155))}
  }
  assert.deepEqual([...new Set(failed)],[])
  console.log('PASS',baseURL,engine.name(),mobile?'mobile':'desktop',checks.length,'navigation links')
 }finally{await browser.close()}
}
;(async()=>{await check(chromium,false);if(process.argv.includes('--webkit'))await check(webkit,true)})().catch(e=>{console.error(e);process.exitCode=1})

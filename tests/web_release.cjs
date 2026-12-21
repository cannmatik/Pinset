const {chromium} = require('playwright-core')
const fs = require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict')
const remote = process.argv[2].startsWith('https://')
const dir=path.resolve(process.argv[2]), out=path.resolve('.godot','release-qa-'+Date.now())
fs.mkdirSync(out)
console.log(out)
const requests=[], errors=[]
let failOnce=process.argv.includes('--interrupt'), upgrade=false
const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1).replace(/^game\/$/,'game/index.html')||'index.html'
  const file=path.resolve(dir,name)
  if(!file.startsWith(dir+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end()
  requests.push(name)
  if(failOnce && name.endsWith('.bin') && requests.filter(k=>k.endsWith('.bin')).length===3){
    failOnce=false
    return res.writeHead(503).end()
  }
  const type={'.wasm':'application/wasm','.ttf':'font/ttf','.js':'application/javascript','.html':'text/html','.png':'image/png','.webmanifest':'application/manifest+json'}
  res.setHeader('Content-Type',type[path.extname(file)]||'application/octet-stream')
  if(upgrade && name==='game/index.html')return res.end(fs.readFileSync(file,'utf8').replace(/"id":"[a-f0-9]{64}"/,'"id":"changed"').replace('v1.5.3','test update'))
  fs.createReadStream(file).pipe(res)
})
server.listen(0,'127.0.0.1',async()=>{
 let browser
 try {
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=document-user-activation-required'],ignoreDefaultArgs:['--autoplay-policy=no-user-gesture-required']})
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const url=remote?process.argv[2]:'http://127.0.0.1:'+server.address().port+'/game/'
  await ctx.route('**/*',route=>route.request().url().startsWith(url) ? route.continue() : route.abort())
  const page=await ctx.newPage()
  page.setDefaultTimeout(60000)
  page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
  page.on('console',e=>{if(/SCRIPT ERROR|Parse Error|Failed to load script|wasm error|^ERROR:/.test(e.text())) errors.push(e.text()); if(e.type()==='warning'||e.type()==='error') console.log(e.text().slice(0,170))})
  await page.addInitScript(()=>{
    const original=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination) {
        const meter=this.context.createAnalyser()
        original.call(this,meter)
        ;(window.meters??=[]).push(meter)
      }
      return original.call(this,dest,...args)
    }
    window.audible=()=>window.meters?.some(m=>{
      const buf=new Float32Array(m.fftSize)
      m.getFloatTimeDomainData(buf)
      return m.context.state==='running'&&buf.some(v=>Math.abs(v)>0.0001)
    })
  })
  const snap=name=>page.screenshot({path:path.join(out,name+'.png')})
  const start=async()=>{
    await page.waitForFunction(()=>!document.querySelector('#status')||document.querySelector('#sound-start')?.offsetHeight||document.querySelector('#download')?.offsetHeight)
    if(await page.locator('#download').isVisible()) throw Error(await page.locator('#status').innerText())
    if(await page.locator('#sound-start').isVisible())await page.tap('#sound-start')
    await page.waitForSelector('#status',{state:'detached'})
    await page.waitForFunction(()=>window.audible(),null,{timeout:15000})
  }
  await page.goto(url)
  await page.waitForSelector('#download')
  await snap('gate')
  const before=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>[r.name,r.transferSize]))
  assert(!before.some(([n])=>/\.(bin|pck|wasm|mp4)/.test(n)))
  console.log('gate',before.reduce((n,r)=>n+r[1],0))
  await page.tap('#download')
  if(failOnce||process.argv.includes('--interrupt')){
    await page.waitForSelector('#download')
    const partial=await page.evaluate(async()=>(await (await caches.open('pinset-assets-v2')).keys()).filter(k=>k.url.endsWith('.bin')).length)
    assert.equal(partial,2)
    assert(!await page.evaluate(async()=>!!await caches.match('/game/pinset-offline')))
    await page.reload()
    await page.tap('#download')
  }
  await start()
  await snap('intro')
  const transfer=async()=>page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>/\/game\/[a-f0-9]{24}/.test(e.name)).reduce((sum,e)=>sum+e.transferSize,0))
  console.log('loaded',await transfer(),'cached',await page.evaluate(async()=>(await (await caches.open('pinset-assets-v2')).keys()).length))
  assert(await page.evaluate(async()=>!!await caches.match('/game/pinset-offline')))
  if(!remote) assert.equal(requests.filter(n=>n.endsWith('.bin')).length,await page.evaluate(()=>release.chunks.length)+(process.argv.includes('--interrupt')?1:0))
  for(const [off,on] of [['blur','focus'],['pagehide','pageshow'],['blur','pointerup']]){
    await page.evaluate(e=>window.dispatchEvent(new Event(e)),off)
    await page.waitForFunction(()=>window.meters.every(m=>m.context.state==='suspended'))
    await page.evaluate(e=>window.dispatchEvent(new Event(e)),on)
    await page.waitForFunction(()=>window.audible(),null,{timeout:10000})
    console.log('audio OK',off,on)
  }
  await page.setViewportSize({width:844,height:390})
  await page.waitForTimeout(680)
  await snap('rotated')
  await page.setViewportSize({width:390,height:844})
  requests.length=0
  upgrade=!remote
  await page.reload()
  await start()
  assert.equal(await transfer(),0)
  assert(!requests.some(n=>/^game\/[a-f0-9]{24}/.test(n)))
  console.log('warm start OK',requests)
  await ctx.setOffline(true)
  await page.reload()
  await start()
  await snap('offline')
  assert.equal(await transfer(),0)
  console.log('offline OK')
  assert.deepEqual(errors,[])
 }catch(e){console.error(e);process.exitCode=1}
 finally{await browser?.close();server.close()}
})

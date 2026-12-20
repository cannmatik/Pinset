const http=require("http"),fs=require("fs"),path=require("path")
const {chromium}=require('playwright-core')
if (!process.argv[2]) throw Error("Web export path required")
const root=path.resolve(process.argv[2])
const server=http.createServer((req,res)=>{
 const file=new URL(req.url,'http://localhost').pathname.slice(1).replace(/^game\/$/,"game/index.html")||"index.html"
 if (!/^(?:game\/(?:[0-9a-f]+\/)?[\w.-]+|index\.[\w.-]+|sw\.js|manifest\.webmanifest|[\w.-]+\.(?:ttf|png|ico))$/.test(file)|| !fs.statSync(path.join(root,file),{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end()
 const type={".wasm":"application/wasm",".ttf":"font/ttf",".js":"application/javascript",".html":"text/html",".png":"image/png"}
 res.writeHead(200,{'Content-Type':type[path.extname(file)]||"application/octet-stream",'Content-Length':fs.statSync(path.join(root,file)).size})
 fs.createReadStream(path.join(root,file)).pipe(res)
})
server.listen(0,'127.0.0.1',async()=>{
 let browser
 try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=document-user-activation-required'],ignoreDefaultArgs:['--autoplay-policy=no-user-gesture-required']})
 const out=path.resolve('.godot','web-ux-'+Date.now())
 fs.mkdirSync(out,{recursive:true})
 console.log(out)
 const errors=[]
 for(const phone of [true,false]){
   const mode=phone?'mobile':'desktop'
   const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:720},hasTouch:phone,isMobile:phone})
   const url=process.argv.includes('--production')?'https://pinset.netlify.app/game/':'http://127.0.0.1:'+server.address().port+'/game/'
   await page.route('**/*',route=>route.request().url().startsWith(url)&&!route.request().url().includes('/.netlify/')?route.continue():route.abort())
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',e=>{if(/SCRIPT ERROR|Parse Error|Failed to load script|wasm error/i.test(e.text()))errors.push(e.text())})
   const delay=ms=>page.waitForTimeout(ms)
   const snap=async name=>{await delay(650); await page.screenshot({path:path.join(out,mode+'-'+name+'.png')});console.log(mode,name)}
   const tap=async (x,y)=>{await (phone?page.touchscreen.tap(x,y):page.mouse.click(x,y));await delay(720)}
   async function start(){
     await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
     await page.waitForFunction(()=>!document.querySelector('#status')||document.querySelector('#download')?.offsetHeight||document.querySelector('#sound-start')?.offsetHeight)
     if(await page.locator('#download').isVisible())await page.locator('#download').click()
     await page.waitForFunction(()=>!document.querySelector('#status')||document.querySelector('#sound-start')?.offsetHeight,null,{timeout:120000})
     if(await page.locator('#sound-start').isVisible())await page.locator('#sound-start').click()
     await page.waitForSelector('#status',{state:'detached',timeout:90000})
     await delay(1700)
   }
   if(process.argv.includes('--restart')||process.argv.includes('--swipe')){
     if(!phone){await page.close();continue}
     const assert=require('node:assert/strict')
     await page.addInitScript(()=>{
       const key='pinset.checkpoint.v1'
       if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
         day:134,facility_level:6,cash:500000,company_founded:true,first_harvest_done:true,
         intro_seen:true,intro_version:5,guide_step:8,guide_dismissed:true,racks:[],
         local_write_ms:Date.now(),updated_at:Math.floor(Date.now()/1000)
       }))
     })
     const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('pinset.checkpoint.v1')))
     await start()
     await snap('restart-title')
     assert.equal((await save()).day,134)
     if(process.argv.includes('--swipe')){
       await tap(195,397)
       await delay(1600)
       await snap('workshop-scene')
       await tap(53,808)
       await tap(54,150)
       await snap('list-start')
       const session=await page.context().newCDPSession(page)
       const gesture=async(from,to)=>{
         for(let i=0;i<=14;i++){
           await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:180,y:Math.round(from+(to-from)*i/14)}]})
           await delay(36)
         }
         await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
         await delay(460)
       }
       // Compare the top card artwork and title. The last touched button can retain its hover tint.
       const list=()=>page.screenshot({clip:{x:34,y:260,width:300,height:60}})
       const a=await list()
       for(let i=0;i<5;i++)await gesture(630,300)
       await snap('list-end')
       const b=await list()
       for(let i=0;i<5;i++)await gesture(300,630)
       await snap('list-back')
       const c=await list()
       assert(!a.equals(b),'no movement')
       assert(a.equals(c),'did not return to initial card')
       assert.equal((await save()).cash,500000)
       console.log('PASS Chrome touch swipe down and back, no purchase')
       await page.close()
       continue
     }
     await tap(195,505)
     await snap('restart-confirm')
     await tap(195,452)
     await snap('restart-intro')
     const fresh=await save()
     assert.equal(fresh.day,1)
     assert.equal(fresh.cash,3500)
     assert.equal(fresh.facility_level,1)
     assert.equal(fresh.guide_step,0)
     assert.equal(fresh.first_harvest_done,false)
     assert.ok(fresh.restart_ms>0)
     await start()
     await snap('restart-reload')
     assert.equal((await save()).restart_ms,fresh.restart_ms)
     assert.equal((await save()).day,1)
     console.log('PASS mobile restart day 134 -> 1, reload')
     await page.close()
     continue
   }
   await start()
   await snap('01-intro')
   for(let n=0;n<11;n++)await tap(...(phone?[306,804]:[1000,662]))
   await snap('02-workshop')
   await tap(...(phone?[62,815]:[88,680]))
   await snap('03-racks')
   if(phone && process.argv.includes('--control')){
     await tap(322,444)
     await snap('03b-original-edge')
     await page.close()
     continue
   }
   if(!phone && process.argv.includes('--control')){
     await page.close()
     continue
   }
   const close=phone?[351,327]:[1066,282]
   const rack=phone?[62,815]:[88,680]
   await tap(...close)
   await snap('04-close')
   await tap(...rack)
   await snap('05-reopen')
   if(phone && process.argv.includes('--edge')){
     // Lower part of the original button, before the tutorial reflows.
     await tap(322,444)
     await snap('05b-old-edge')
   }
   await tap(...(phone?[322,419]:[571,408]))
   await snap('06-shock')
   await delay(1800)
   await start()
   await snap('07-return')
   await tap(...(phone?[193,407]:[637,364]))
   await delay(1500)
   await snap('08-continue')
   await tap(...rack)
   await snap('09-saved')
   await page.close()
 }
 if(errors.length)throw Error(JSON.stringify(errors))
 console.log('Captured for visual review. No automated pixel verdict.')
 }catch(e){console.error(e);process.exitCode=1}
 finally{if(browser)await browser.close();server.close()}
})

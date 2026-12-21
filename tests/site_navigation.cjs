const assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const baseURL='http://127.0.0.1:'+Number(process.argv[2]||4176)
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const context=await browser.newContext({baseURL,hasTouch:true,reducedMotion:'reduce',viewport:{width:390,height:844}})
  const errors=[]
  await context.route('**/*',route=>new URL(route.request().url()).origin===baseURL?route.continue():route.abort())
  const p=await context.newPage()
  p.setDefaultTimeout(3000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  const sizes=[[320,568],[375,812],[390,844],[445,790],[474,858],[568,320],[660,360],[768,1024],[844,390],[900,720],[1024,768],[1180,750],[1210,820],[1440,850]]
  let ref={}
  for(const route of ['/','/links/','/icerikler/','/gizlilik/','/gunluk/']){
   await p.goto(route)
   await p.evaluate(()=>document.fonts.ready)
   const logo=p.locator('#site-header .logo img:visible')
   assert.equal(await logo.count(),1)
   assert.equal(await logo.getAttribute('alt'),'PİNSET')
   await p.waitForFunction(()=>[...document.querySelectorAll('#site-header .logo img')].some(i=>i.offsetWidth&&i.naturalWidth===700&&i.naturalHeight===206))
   for(const [width,height] of sizes){
    await p.setViewportSize({width,height})
    const snapshot=await p.evaluate(()=>{
      const header=document.querySelector('#site-header')
      const items=['.logo','.chapters','.browse','#renk','.play'].map(s=>header.querySelector(s).getBoundingClientRect())
      const params=items.map(b=>[Math.round(b.x),Math.round(b.width),Math.round(b.height)])
      return {width:header.scrollWidth,params,inside:items.every(b=>b.left>=-1&&b.right<=innerWidth+1)}
    })
    if(!snapshot.inside||snapshot.width>width+1)errors.push([route,width,snapshot])
    if(route==='/')ref[width]=snapshot.params
    else snapshot.params.forEach(([x,w,h],n)=>{
      const [rx,rw,rh]=ref[width][n]
      if(Math.abs(x-rx)>4||Math.abs(w-rw)>4||Math.abs(h-rh)>2)errors.push([route,width,n,x,w,h,'expected',rx,rw,rh])
    })
   }
   await p.setViewportSize({width:390,height:844})
   await p.tap('.bar .browse')
   assert.equal(await p.locator('#directory[open] .discover a').count(),12)
   assert(await p.evaluate(()=>getComputedStyle(document.querySelector('#directory')).borderRadius==='18px'))
   await p.tap('#directory button')
   await p.tap('#renk')
   await p.tap('#renk')
  }
  await p.goto('/links/?utm_source=kontrol')
  const play=await p.locator('#site-header .play').getAttribute('href')
  assert(play.includes('from=links')&&play.includes('utm_source=kontrol'),play)
  await p.tap('.bar .browse')
  await p.tap('#directory a[href$="#kimlik"]')
  await p.waitForURL('**/#kimlik')
  await p.waitForSelector('#kimlik')
  await p.goto('/')
  await p.locator('#ideas button').nth(2).tap()
  await p.waitForFunction(()=>document.querySelector('#v-image').naturalWidth>0)
  const r=await p.locator('#v-stage').boundingBox()
  const cx=r.x+r.width/2,cy=r.y+r.height/2
  const session=await context.newCDPSession(p)
  const touch=async(type,points)=>{await p.waitForTimeout(80);return session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([dx,dy],id)=>({id,x:cx+dx,y:cy+dy}))})}
  await touch('touchStart',[[-20,0],[20,0]])
  await touch('touchMove',[[-65,0],[65,0]])
  await touch('touchEnd',[])
  await p.waitForFunction(()=>document.querySelector('#v-zoom').getAttribute('aria-pressed')==='true')
  const state=()=>p.locator('#v-layer').evaluate(el=>el.style.transform)
  const enlarged=await state()
  await touch('touchStart',[[0,0]])
  await touch('touchMove',[[60,40]])
  await touch('touchEnd',[])
  assert.notEqual(await state(),enlarged)
  assert.equal(await p.textContent('#v-count'),'3 / 6')
  await p.waitForTimeout(520)
  const zoom=await p.locator('#v-zoom').boundingBox()
  await touch('touchStart',[[zoom.x+zoom.width/2-cx,zoom.y+zoom.height/2-cy]])
  await touch('touchEnd',[])
  await p.waitForFunction(()=>document.querySelector('#v-zoom').getAttribute('aria-pressed')==='false')
  assert.equal(await p.getAttribute('#v-zoom','aria-pressed'),'false')
  await touch('touchStart',[[65,0]])
  await touch('touchMove',[[-55,0]])
  await touch('touchEnd',[])
  await p.waitForFunction(()=>document.querySelector('#v-count').textContent==='4 / 6')
  assert.equal(await p.getAttribute('#v-zoom','aria-pressed'),'false')
  assert.deepEqual(errors,[])
  console.log('PASS shared navigation,',sizes.length*5,'layouts, links CTA tracking, pinch, pan, swipe')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

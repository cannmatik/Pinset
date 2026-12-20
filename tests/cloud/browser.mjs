import {chromium} from 'playwright-core'
import {createReadStream,statSync,readFileSync} from 'node:fs'
import {join,extname} from 'node:path'
import assert from 'node:assert/strict'

export function serve(dir){
  return (req,res)=>{
    const file=(new URL(req.url,'http://localhost').pathname.slice(1)||'index.html').replace(/^game\/$/,'game/index.html').replace(/^admin\/$/,'admin/index.html')
    if(file==='.netlify/functions/pinset-open')return res.writeHead(204).end()
    if(!/^(?:game\/(?:[a-f0-9]+\/)?|admin\/)?[\w.-]+$/.test(file)||!statSync(join(dir,file),{throwIfNoEntry:false})?.isFile())
      return res.writeHead(404).end()
    const types={'.css':'text/css','.js':'application/javascript','.html':'text/html','.wasm':'application/wasm','.png':'image/png','.ttf':'font/ttf'}
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'})
    createReadStream(join(dir,file)).pipe(res)
  }
}

export async function play({origin,web,owner,results,summary,minute}){
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
  const errors=[]
  try{
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'})
    let revision='', record=null
    await ctx.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.origin===origin)return route.continue()
      if(url.origin==='https://firestore.googleapis.com'){
        if(route.request().method()==='GET')return route.fulfill({status:record?200:404,json:record||{}})
        if(revision ? url.searchParams.get('currentDocument.updateTime')!==revision : url.searchParams.get('currentDocument.exists')!=='false'){
          errors.push('unguarded Firestore PATCH')
          return route.fulfill({status:412,json:{}})
        }
        revision=new Date().toISOString()
        record={...route.request().postDataJSON(),updateTime:revision}
        return route.fulfill({status:200,json:record})
      }
      return route.abort()
    })
    const dashboard=await ctx.newPage()
    await dashboard.addInitScript(jwt=>{
      const auth=()=>({currentUser:{getIdToken:async()=>jwt},setPersistence:async()=>{},signInWithPopup:async()=>{},signOut:async()=>{}})
      auth.Auth={Persistence:{NONE:'none'}}
      auth.GoogleAuthProvider=class{setCustomParameters(){return this}}
      window.firebase={initializeApp:()=>({auth}),auth}
    },owner)
    await dashboard.goto(origin+'/admin/')
    await dashboard.locator('#login').click()
    await dashboard.waitForFunction(()=>document.getElementById('active').textContent==='0')
    assert.equal(await dashboard.locator('.totals').evaluate(n=>getComputedStyle(n).display),'grid')
    const page=await ctx.newPage()
    page.on('pageerror',err=>errors.push(err.message))
    page.on('console',msg=>{if(/SCRIPT ERROR|Parse Error|wasm error|^ERROR:/.test(msg.text()))errors.push(msg.text())})
    await page.addInitScript(jwt=>{
      window.refreshes=0
      const user={uid:'web',isAnonymous:true,getIdToken:async force=>{if(force)window.refreshes++;return jwt}}
      const auth={currentUser:user,useDeviceLanguage(){},getRedirectResult:async()=>({}),onAuthStateChanged(fn){fn(user)}}
      window.firebase={apps:[{}],auth:()=>auth}
    },web)
    await page.goto(origin+'/game/')
    await page.locator('#download').tap()
    await page.waitForFunction(()=>!document.querySelector('#status')||document.querySelector('#sound-start')?.offsetHeight,null,{timeout:90000})
    if(await page.locator('#sound-start').isVisible())await page.tap('#sound-start')
    await page.waitForSelector('#status',{state:'detached'})
    await page.waitForFunction(()=>JSON.parse(window.pinsetAuth.getStateJson()).uid==='web')
    await page.waitForTimeout(1400)
    assert.deepEqual(results,[],'no reports during intro')
    for(let n=0;n<12&&!results.length;n++){
      await page.touchscreen.tap(306,804)
      await page.waitForTimeout(720)
    }
    const waitForCount=async n=>{
      for(let i=0;i<60&&results.length<n;i++)await page.waitForTimeout(200)
      assert.equal(results.length,n,'HTTP '+results+' errors '+errors)
    }
    await waitForCount(2)
    assert.deepEqual(results,[401,204])
    assert.equal(await page.evaluate(()=>window.refreshes),1)
    assert.equal((await summary()).active,1)
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))})
    await page.waitForTimeout(1200)
    assert.equal(results.length,2)
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
    await waitForCount(3)
    await ctx.setOffline(true)
    await page.waitForTimeout(1200)
    await ctx.setOffline(false)
    await waitForCount(4)
    assert.deepEqual(results,[401,204,204,204])
    assert.equal((await summary()).active,1)
    if(minute){
      await page.waitForTimeout(62000)
      assert.deepEqual(results,[401,204,204,204,204])
      console.log('PASS one more heartbeat after 60s')
    }
    await dashboard.bringToFront()
    await dashboard.locator('#refresh').click()
    await dashboard.waitForFunction(()=>document.getElementById('active').textContent==='1')
    assert.equal(await dashboard.locator('#today').textContent(),'1')
    assert.equal(await dashboard.locator('#week').textContent(),'1')
    assert.equal(await dashboard.locator('#trend time').count(),7)
    for(const width of [360,1280]){
      await dashboard.setViewportSize({width,height:840})
      for(const id of ['overview','progress','saves','live']){
        await dashboard.locator('[data-view="'+id+'"]').click()
        assert(await dashboard.locator('#'+id).isVisible())
        assert(await dashboard.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        if(process.env.PINSET_PANEL_SHOTS)await dashboard.screenshot({path:join(process.env.PINSET_PANEL_SHOTS,'panel-'+id+width+'.png'),fullPage:true})
      }
    }
    assert.match(await dashboard.locator('#slots').textContent(),/Kayıt bulundu1/)
    assert.match(await dashboard.locator('#tracking').textContent(),/1 hesaptan 1/)
    const version=readFileSync(new URL('../../project.godot',import.meta.url),'utf8').match(/^config\/version="([^"]+)"/m)[1]
    assert((await dashboard.locator('#stats').innerText()).split('\n').includes(version))
    await dashboard.locator('#exit').click()
    assert.equal(await dashboard.locator('#active').textContent(),'')
    // A later pagehide checkpoint must win over the older IndexedDB snapshot.
    await page.close()
    const marker=await dashboard.evaluate(()=>{
      const key='pinset.checkpoint.v1'
      const saved=JSON.parse(localStorage.getItem(key))
      if(!saved?.intro_seen || !saved.racks?.length)throw Error('missing local game')
      saved.cash=73219
      saved.local_write_ms=Date.now()+1000
      localStorage.setItem(key,JSON.stringify(saved))
      return saved.local_write_ms
    })
    revision=''
    record=null
    const reopen=await ctx.newPage()
    await reopen.goto(origin+'/game/')
    await reopen.waitForFunction(()=>window.pinsetSave || document.querySelector('#download')?.offsetHeight,null,{timeout:90000})
    if(await reopen.locator('#download').isVisible())await reopen.locator('#download').tap()
    await reopen.waitForFunction(stamp=>{
      const restored=JSON.parse(localStorage.getItem('pinset.checkpoint.v1'))
      return window.pinsetSave && restored.local_write_ms!==stamp && restored.cash===73219
    },marker,{timeout:90000})
    console.log('PASS new tab restored newer local checkpoint without cloud')
    assert.deepEqual(errors,[])
    console.log('PASS exported WASM intro → workshop, 401 refresh, visible again, online again, panel = 1')
  }finally{await browser.close()}
}

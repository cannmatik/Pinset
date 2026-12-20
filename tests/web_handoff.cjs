const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const dir=path.resolve(process.argv[2])
const host='https://pinset.netlify.app'
async function test(){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  for(const [ua,target] of [['iPhone Instagram','Safari'],['Android Instagram','Chrome'],['Android musical_ly','Chrome'],['iPhone TikTok','Safari'],['iPhone Version/18.0 Mobile Safari/604.1','ios'],['Android Chrome/124','android'],['iPhone standalone','installed']]){
   const ctx=await browser.newContext({isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 '+ua,viewport:{width:360,height:740},serviceWorkers:'block'})
   const requested=[],sources=[]
   await ctx.route('**/*',async route=>{
     const u=new URL(route.request().url())
     requested.push(u.pathname)
     if(u.pathname.endsWith('pinset-open')){
       sources.push(route.request().postDataJSON().source)
       return route.fulfill({status:204})
     }
     const file=path.join(dir,u.pathname==='/game/'?'game/index.html':u.pathname)
     if(u.origin!==host || !file.startsWith(dir+path.sep) || !fs.existsSync(file))return route.abort()
     await route.fulfill({path:file})
   })
   const p=await ctx.newPage()
   p.setDefaultTimeout(6500)
   await p.addInitScript(standalone=>{Object.defineProperty(navigator,'standalone',{value:standalone});Object.defineProperty(navigator,'clipboard',{value:null})},target==='installed')
   await p.goto(host+'/game/?tracking=discard')
   if(['Safari','Chrome'].includes(target)){
    await p.waitForSelector('#browser-guide')
    assert((await p.innerText('#browser-title')).includes(target))
    assert.equal(await p.isVisible('#download'),false)
    assert.equal(await p.isVisible('#chrome-open'),target==='Chrome')
    if(target==='Chrome')assert.match(await p.getAttribute('#chrome-open','href'),/package=com.android.chrome;/)
    await p.tap('#copy-link')
    assert.equal(await p.inputValue('#link-value'),host+'/game/')
    await p.setViewportSize({width:740,height:360})
    assert(await p.locator('#stay').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight))
    await p.tap('#stay')
   }
   await p.waitForSelector('#download')
   assert.equal(await p.isVisible('#ios'),['ios','android'].includes(target))
   assert(!requested.some(v=>/\/game\/[a-f0-9]{24}/.test(v)||v.endsWith('.mp4')))
   assert.deepEqual(sources,[ua.includes('Instagram')?'instagram':/musical_ly|TikTok/.test(ua)?'tiktok':target==='installed'?'home':'unknown'])
   console.log('PASS',ua)
   await ctx.close()
  }
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})

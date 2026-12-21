import {createRequire} from 'node:module'
import path from 'node:path'
import {pathToFileURL} from 'node:url'

const root=path.resolve(import.meta.dirname,'..')
const {chromium}=createRequire(import.meta.url)(path.join(root,'.godot/webqa/node_modules/playwright-core'))
const file=name=>path.join(root,'brand',name)
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1440,height:720},deviceScaleFactor:3})
 await page.emulateMedia({media:'screen'})
 await page.goto(pathToFileURL(file('marka-kiti.html')).href)
 const height=await page.evaluate(async()=>{
  await document.fonts.ready
  await Promise.all([...document.images].map(img=>img.decode()))
  if(document.body.scrollWidth!==1440)throw Error('Brand board overflow')
  return document.documentElement.scrollHeight
 })
 await page.screenshot({path:file('Pinset-Mantar-Marka-Kiti.png'),fullPage:true,timeout:60000})
 await page.pdf({path:file('07-marka-kilavuzu-v3/Pinset-Mantar-Marka-Kiti.pdf'),printBackground:true,width:'1440px',height:(height+1)+'px'})
 console.log('Brand kit',4320,height*3)
}finally{await browser.close()}

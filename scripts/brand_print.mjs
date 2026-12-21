// Place the master artwork on each blank Nano Banana print surface. Generate type references for the texture pass.
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
const root=path.resolve(import.meta.dirname,'..')
const req=createRequire(import.meta.url)
const sharp=req(path.join(root,'.godot/webqa/node_modules/sharp'))
const {chromium}=req(path.join(root,'.godot/webqa/node_modules/playwright-core'))
const asset=path.join(root,'brand')
const blank=path.join(asset,'06-dukkan-konseptleri-v3/baski-zeminleri')
const source=path.join(asset,'01-kurumsal-logo/kucuk-boy')
const site=path.join(root,'site')
const packaging=path.join(asset,'05-ambalaj-mockuplari-v3')
const store=path.join(asset,'06-dukkan-konseptleri-v3')
const dir=path.join(root,'.godot/brand-proof')
fs.mkdirSync(dir,{recursive:true})
const read=p=>fs.readFileSync(p,'utf8')
const master=tone=>read(path.join(source,'pinset-dikey-'+tone+'.svg'))
const fonts=read(path.join(site,'field.css')).split('\n').filter(l=>l.startsWith('@font-face')&&l.includes('family:manrope')).join('\n')
  .replace(/url\(([^)]+)\)/g,(_,file)=>'url(data:font/woff2;base64,'+fs.readFileSync(path.join(site,file)).toString('base64')+')')
// Each quad is clockwise, measured at 480x360 (396x396 for square poll photos).
const items={
 '01':[{quad:[151,180,273,210,270,291,154,260],foreshortening:.97,line:'İSTİRİDYE  ·  KRAL İSTİRİDYE',tag:'BEŞİKTAŞ   /   İSTANBUL'}],
 '02':[{quad:[128,185,206,185,206,284,128,284],line:'Reishi Özü',tag:'50 ML',radius:48,curve:2.7,apoth:true},
       {quad:[255,185,349,185,349,284,255,284],line:'Aslan Yelesi',tag:'60 KAPSÜL',radius:66,curve:2.5,apoth:true}],
 '03':[{quad:[185,82,326,115,281,213,132,178],foreshortening:.92,line:'ŞEF TADIM KUTUSU',tag:'BEŞİKTAŞ   /   İSTANBUL',gold:true,tone:'koyu'}],
 '04':[{quad:[151,77,272,56,286,145,165,167],foreshortening:.94,line:'GURME MANTAR SEÇKİSİ',tag:'BEŞİKTAŞ   /   İSTANBUL'}],
 '05':[{quad:[190,139,290,139,290,257,190,257],line:'Reishi Çayı',tag:'BEŞİKTAŞ   /   İSTANBUL',gold:true,tone:'koyu',radius:61,curve:3.2}],
 '06':[{quad:[151,169,326,169,326,299,152,300],line:'BEŞİKTAŞ   /   İSTANBUL',mono:true}],
 'ambalaj-a':[{quad:[109,194,219,210,219,301,110,283],line:'BEŞİKTAŞ   /   İSTANBUL'}],
 'ambalaj-b':[{quad:[134,203,234,213,232,290,132,280],line:'BEŞİKTAŞ   /   İSTANBUL'}],
}
// Local scale along the surface axes. Curved labels are laid out on the
// unwrapped arc, so the central logo keeps its proportions after wrapping.
function geometry({quad,curve=0,radius,foreshortening=1}){
 const [x0,y0,x1,y1,x2,y2,x3,y3]=quad
 const w=Math.hypot(x1+x2-x0-x3,y1+y2-y0-y3)/2
 const h=Math.hypot(x3+x2-x0-x1,y3+y2-y0-y1)/2
 const span=curve?w/(2*radius):0
 if(!(w>0 && h>0 && span>=0 && span<1))throw Error('Invalid print dimensions')
 const arc=span?Math.asin(span)/span:1
 return {span,aspect:w*arc*foreshortening/h}
}
async function artwork(page,item){
 const {tone='acik',line,tag,gold,apoth,mono,curve}=item
 const ink=gold?'#F5CF8E':tone==='koyu'?'#FFF5DF':'#0E2922'
 let vector=master(tone)
 if(mono||gold)vector=vector.replace(/fill="#[A-F0-9]{6}"/gi,'fill="'+ink+'"')
 if(apoth)vector=vector.replaceAll('#8A4B08','#984527').replaceAll('#0E2922','#2B2018')
 const {aspect}=geometry(item)
 const width=1800,height=Math.round(width/aspect)
 await page.setViewportSize({width,height})
 const subSize=curve?height*.091:height*.054
 const tagSize=curve?height*.048:height*.039
 const gap=height*(curve?.067:.04)
 const available=height-9-(line?gap+subSize*1.24:0)-(tag?gap*.76+tagSize*1.24:0)
 const logoWidth=Math.min(width,available*(1000/626))
 await page.setContent(`<!doctype html><html lang="tr"><style>${fonts}
 body{margin:0;color:${ink};font:700 ${subSize}px/1.24 manrope,sans-serif;text-align:center;display:flex;flex-direction:column;height:100vh;justify-content:center;align-items:center}
 svg{display:block;flex:none;width:${logoWidth}px;height:auto}
 b,small{font-weight:750;letter-spacing:${curve?'-0.012':'0.07'}em;white-space:nowrap;margin-top:${gap}px}
 small{font-size:${tagSize}px;letter-spacing:.15em;margin-top:${gap*.76}px}
 </style>${vector}${line?'<b>'+line+'</b>':''}${tag?'<small>'+tag+'</small>':''}`)
 await page.evaluate(()=>document.fonts.ready)
 const bad=await page.evaluate(()=>{
  const s=document.querySelector('svg'), {width:w,height:h}=s.getBoundingClientRect()
  const expected=s.viewBox.baseVal.width/s.viewBox.baseVal.height
  return Math.abs(w/h/expected-1)>.001||document.body.scrollWidth>innerWidth||document.body.scrollHeight>innerHeight+1
 })
 if(bad)throw Error('Label clipping or incorrect aspect ratio '+line)
 return sharp(await page.screenshot({omitBackground:true})).ensureAlpha().raw().toBuffer({resolveWithObject:true})
}
async function project(base,tex,placement){
 const {quad,curve=0,gold}=placement
 const {width,height}=base.info,ratio=width/(width===height?396:480)
 const [x0,y0,x1,y1,x2,y2,x3,y3]=quad
 const x0i=Math.max(0,Math.floor(Math.min(x0,x1,x2,x3)*ratio))
 const x1i=Math.min(width,Math.ceil(Math.max(x0,x1,x2,x3)*ratio))
 const y0i=Math.max(0,Math.floor(Math.min(y0,y1,y2,y3)*ratio))
 const y1i=Math.min(height,Math.ceil((Math.max(y0,y1,y2,y3)+curve)*ratio))
 const {span}=geometry(placement)
 const w=x1i-x0i,h=y1i-y0i
 // Reduce the print master with area filtering before projection.
 const srcWidth=Math.ceil(w*1.6)
 const texW=srcWidth,texH=Math.ceil(h*1.6)
 const map=await sharp(tex.data,{raw:tex.info}).resize(texW,texH,{fit:'fill',kernel:'lanczos3'}).raw().toBuffer()
 for(let y=y0i;y<y1i;y++)for(let x=x0i;x<x1i;x++){
  const px=(x+.5)/ratio,py=(y+.5)/ratio
  let u=.5,v=.5
  for(let k=0;k<6;k++){
   const l=x0+(x3-x0)*v,r=x1+(x2-x1)*v
   u=(px-l)/(r-l)
   const t=y0+(y1-y0)*u,b=y3+(y2-y3)*u
   v=(py-t-curve*4*u*(1-u))/(b-t)
  }
  if(u<0||v<0||u>=1||v>=1)continue
  if(span)u=.5+Math.asin((u-.5)*2*span)/(2*Math.asin(span))
  const i=(y*width+x)*3
  const light=(base.data[i]+base.data[i+1]*2+base.data[i+2])/4
  const level=gold?Math.min(1.1,.6+light/175):Math.min(1.12,.33+light/340)
  const t=(Math.floor(v*texH)*texW+Math.floor(u*texW))*4
  const alpha=map[t+3]/255*(gold?.93:.94)
  for(let k=0;k<3;k++)base.data[i+k]=Math.min(255,Math.round(base.data[i+k]*(1-alpha)+map[t+k]*level*alpha))
 }
}
// The three photographs share one exterior reference. Never project packaging
// artwork onto the building. Review the staged set before --accept-shop.
const shops=['dukkan','icmekan','tabela']
function output(name){
 if(shops.includes(name))return [path.join(store,name+'.png'),'hedef-'+name+'.webp',1440]
 if(name.startsWith('ambalaj-'))return [path.join(store,'anket',name+'.png'),'anket-'+name+'.webp',640]
 const choose=(d,ext)=>fs.readdirSync(d).find(f=>f.startsWith('mockup-'+name+'-')&&!f.includes('-760w.')&&f.endsWith(ext))
 return [path.join(packaging,choose(packaging,'.png')),choose(site,'.webp'),1600]
}
// Never replace an approved photographic master with a flat positioning proof.
// With no arguments, prepare only temporary artwork references. Use --write
// for local WebP exports, or --accept 01 03 ... for manually reviewed edits.
const accept=process.argv[2]==='--accept'
const facadeOnly=process.argv[2]==='--accept-facade'
const acceptShop=facadeOnly||process.argv[2]==='--accept-shop'
const stagedShot=key=>path.join(root,'.godot/pinset-shop-round',key==='dukkan'?'cephe/dukkan.png':key+'.png')
if(acceptShop||accept||process.argv[2]==='--write'){
 const names=facadeOnly?['dukkan']:acceptShop?shops:accept?process.argv.slice(3):[...Object.keys(items),...shops]
 if(!names.length||names.some(key=>!Object.hasOwn(items,key)&&!(shops.includes(key)&&!accept)))throw Error('Specify reviewed images')
 for(const key of names){
  const [master,web,w]=output(key)
  const photo=acceptShop?stagedShot(key):accept?path.join(root,'.godot/pinset-hedefler',key+'-baski.png'):master
  const meta=await sharp(photo).metadata()
  const square=key.startsWith('ambalaj')
  if(meta.format!=='png'||meta.width<w||meta.width*(square?1:3)!==meta.height*(square?1:4))
   throw Error('Unexpected photo format or size: '+key)
  const bytes=await sharp(photo).resize(w).webp({quality:square?90:92,smartSubsample:true}).toBuffer()
  if(accept||acceptShop)fs.copyFileSync(photo,master)
  fs.writeFileSync(path.join(site,web),bytes)
  if(shops.includes(key)){
   fs.writeFileSync(path.join(store,'web',web),bytes)
   const html=path.join(site,'index.html')
   const revision=createHash('sha256').update(bytes).digest('hex').slice(0,10)
   const ref='/site/'+web
   const next=read(html).replaceAll(/\/site\/hedef-[a-z]+\.webp(?:\?v=[a-f0-9]+)?/g,
    url=>url.split('?')[0]===ref?ref+'?v='+revision:url)
   if(!next.includes(ref+'?v='+revision))throw Error('Missing homepage asset: '+web)
   if(next!==read(html))fs.writeFileSync(html,next)
  }
  if(web.startsWith('mockup-')){
   const preview=web.replace('.webp','-760w.webp')
   await sharp(photo).resize(760).webp({quality:86,smartSubsample:true}).toFile(path.join(site,preview))
  }
  console.log(web,bytes.length)
 }
}else{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  for(const [key,list] of Object.entries(items)){
   const src=path.join(blank,key+'-bos.png')
   const img=await sharp(src).toColourspace('srgb').removeAlpha().raw().toBuffer({resolveWithObject:true})
   for(const placement of list)await project(img,await artwork(page,placement),placement)
   await sharp(img.data,{raw:img.info}).png().toFile(path.join(dir,key+'.png'))
  }
 }finally{await browser.close()}
}

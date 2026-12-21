// NODE_PATH=.godot/webqa/node_modules node scripts/render_brand_loop.cjs
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {execFileSync} = require('node:child_process')
const {chromium} = require('playwright-core')
const root=path.resolve(__dirname,'..')
const brand=path.join(root,'brand')
const dir=path.join(brand,'00-hareketli-logo')
const name='pinset-p-logo-loop'
const video=path.join(dir,name)
const frames=path.join(root,'.godot','brand-loop')
const fps=30, count=126
const ffmpeg=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-nostdin','-y',...args],{stdio:'inherit'})
async function main(){
 const source=fs.readFileSync(path.join(root,'site','pinset-p-to-logo-v3.svg'),'utf8')
 const svg=source.replace(/<defs>[\s\S]*?<\/defs>\s*<rect[^>]+\/>/,'<rect width="1000" height="1000" fill="#0E2922"/>')
 if(!svg.includes('fill="#0E2922"')||svg.includes('fgLight')||!svg.includes('dur="4.2s"'))throw Error('Unexpected SVG source')
 fs.mkdirSync(frames,{recursive:true})
 fs.writeFileSync(video+'.svg',svg)
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({viewport:{width:1080,height:1080}})
  await page.goto(pathToFileURL(video+'.svg').href)
  await page.evaluate(()=>{
   const s=document.documentElement
   s.setAttribute('width','1080')
   s.setAttribute('height','1080')
   s.pauseAnimations()
  })
  for(let n=0;n<count;n++){
   await page.evaluate(t=>document.documentElement.setCurrentTime(t),n/fps)
   await page.screenshot({path:path.join(frames,String(n).padStart(3,'0')+'.png')})
  }
 }finally{await browser.close()}
 const input=['-framerate',String(fps),'-i',path.join(frames,'%03d.png')]
 for(const [suffix,w,h] of [['',1080,1080],['-yatay',1920,1080],['-dikey',1080,1920]]){
  ffmpeg(...input,'-frames:v',String(count),'-vf',`pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=0x0E2922,format=yuv420p`,
    '-vcodec','libx264','-crf','14','-preset','medium','-movflags','+faststart',video+suffix+'.mp4')
 }
 ffmpeg(...input,'-filter_complex','fps=25,scale=800:800:flags=lanczos,split[a][b];[a]palettegen=reserve_transparent=0[p];[b][p]paletteuse=dither=none','-loop','0',video+'.gif')
}
main().catch(e=>{console.error(e);process.exitCode=1})

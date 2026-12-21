// Prepare the approved vector at its real position for Gemini's masked material edit.
// Work at full master resolution. Only the stone around the lettering can change.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const sharp = createRequire(import.meta.url)(path.join(root, '.godot/webqa/node_modules/sharp'))
const folder = path.join(root, '.godot/pinset-shop-round')
const out = path.join(folder, 'cephe')
const file = name => path.join(out, name)
const base = path.join(root, 'brand/06-dukkan-konseptleri-v3/baski-zeminleri/cephe-yazisiz.png')
const { width, height } = await sharp(base).metadata()
if (width !== 4672 || height !== 3504) throw Error('Use the original 4672 × 3504 exterior')
fs.mkdirSync(out, { recursive:true })

// Corners of a plane on the limestone, centred over the left-hand display window.
// Match perspective in both dimensions, including the receding cornice and lintel.
const corners = [[1586,760], [2556,878], [2556,1132], [1586,1034]]
// Gemini accepts up to 2K for a hard mask. Send a native 1:1 crop,
// never downscale the lettering or the original photograph.
const crop = {left:1136, top:236, width:2336, height:1752}
const rect = { left:1510, top:690, width:1120, height:520 }
async function prepare() {
  const src = fs.readFileSync(path.join(root, 'brand/01-kurumsal-logo/web/logo-compact-acik.svg'), 'utf8')
  const letters = src.match(/<path[^>]*fill-rule="evenodd"[^>]* d="([^"]+)"/)?.[1]
  if (!letters) throw Error('Missing PİNSET outlines')
  // Render the six original glyphs, without retyping or tracing them.
  const artwork = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="4400" height="1200" viewBox="74 599 370 101"><path d="'+letters+'" fill-rule="evenodd" fill="#0e2922"/></svg>')
  const {data,info} = await sharp(artwork).trim({threshold:1}).extractChannel(3).raw().toBuffer({resolveWithObject:true})
  const {width:w,height:h} = rect
  const alpha = Buffer.alloc(w*h)
  const [[x0,y0],[x1,y1],[,y2],[,y3]] = corners
  const f = (y3-y0)/(y2-y1)
  for (let x=0;x<w;x++) {
    const t=(rect.left+x-x0)/(x1-x0)
    if (t<0 || t>=1) continue
    const u = t/(t+(1-t)*f)
    const top=y0+(y1-y0)*t, bottom=y3+(y2-y3)*t
    for (let y=0;y<h;y++) {
      const v = (rect.top+y-top)/(bottom-top)
      if (v>=0 && v<1) alpha[y*w+x]=data[Math.floor(v*info.height)*info.width+Math.floor(u*info.width)]
    }
  }
  const raw={width:w,height:h,channels:1}
  const stencil = await sharp(alpha,{raw}).erode(18).blur(3).toColourspace('b-w').raw().toBuffer()
  // Binarize after all morphology and interpolation, including antialiasing.
  for(let i=0;i<stencil.length;i++) stencil[i]=stencil[i]>=128?255:0
  const mask = Buffer.alloc(width*height)
  for(let y=0;y<h;y++) stencil.copy(mask,(rect.top+y)*width+rect.left,y*w,(y+1)*w)
  if(!mask.includes(255)||!mask.includes(0))throw Error('Empty mask')
  await sharp(mask,{raw:{width,height,channels:1}}).extract(crop).toColourspace('b-w').png().toFile(file('mask.png'))
  const face = await sharp({create:{width:w,height:h,channels:3,background:'#0e2922'}})
    .joinChannel(alpha,{raw}).png().toBuffer()
  await sharp(base).extract(crop).composite([{input:face,left:rect.left-crop.left,top:rect.top-crop.top}])
    .png().toFile(file('reference.png'))
  await sharp(artwork).trim({threshold:1}).flatten({background:'#fff5df'}).resize(1400).png().toFile(file('lettering.png'))
  console.log('Reference ratio',info.width/info.height,'masked pixels',mask.reduce((n,a)=>n+(a===255),0))
}

async function finish() {
  const result = file('material.png')
  const meta = await sharp(result).metadata()
  if(meta.width!==crop.width || meta.height!==crop.height)throw Error('Gemini returned a different image size')
  // Restore every unmasked pixel from the lossless original, even if the editor
  // re-encoded the input. Soften only the innermost edge of the mask.
  const localRect = {...rect,left:rect.left-crop.left,top:rect.top-crop.top}
  const matte = await sharp(file('mask.png')).extract(localRect).greyscale().raw().toBuffer()
  const raw = {width:rect.width,height:rect.height,channels:1}
  for(let i=0;i<matte.length;i++) matte[i]=matte[i]>=128?255:0
  const fade = await sharp(matte,{raw}).dilate(3).blur(1.5).greyscale().raw().toBuffer()
  const pixels = await sharp(result).extract(localRect).ensureAlpha().raw().toBuffer()
  if(pixels.length!==4*matte.length)throw Error('Unexpected overlay channels')
  for(let i=0;i<matte.length;i++) pixels[4*i+3]=matte[i]?fade[i]:0
  const overlay={input:pixels,raw:{...raw,channels:4},left:rect.left,top:rect.top}
  await sharp(base).composite([overlay]).png().toFile(file('dukkan.png'))
}
if (process.argv.includes('--finish')) await finish()
else await prepare()

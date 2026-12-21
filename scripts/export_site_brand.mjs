// Lossless brand exports for the site, using the same Sharp installation as the header exporter.
import {createRequire} from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
const root=path.resolve(import.meta.dirname,'..')
const sharp=createRequire(import.meta.url)(path.join(root,'.godot/webqa/node_modules/sharp'))
const site=path.join(root,'site')
const v3=path.join(root,'brand/01-kurumsal-logo/v3')

async function render(srcDir,name,width,out=name){
  const svg=fs.readFileSync(path.join(srcDir,name+'.svg'))
  const file=path.join(site,out+'.webp')
  const meta=await sharp(svg,{density:Math.ceil(Math.max(width,4096)*72/(await sharp(svg).metadata()).width)})
    .resize({width,kernel:'lanczos3'})
    .webp({lossless:true,effort:6})
    .toFile(file)
  console.log(out,meta.width,meta.height,meta.size)
}
for (const theme of ['acik','koyu']){
  await render(site,'logo-compact-'+theme,700)
}
for(const name of ['forest-light','forest-dark','apothecary-dark','apothecary-light','gold-foil']){
  await render(v3,'logo-stacked-'+name+'-v3',2048)
}

// Split the approved master once. Identical coordinate space for all six tiles.
const {PNG}=require('pngjs'),fs=require('node:fs')
const [src,dir]=process.argv.slice(2)
const master=PNG.sync.read(fs.readFileSync(src))
if(master.width!==5376||master.height!==3072)throw Error('Expected 5376 x 3072')
fs.mkdirSync(dir,{recursive:true})
for(let y=0;y<2;y++)for(let x=0;x<3;x++){
 const tile=new PNG({width:1792,height:1536})
 PNG.bitblt(master,tile,x*1792,y*1536,1792,1536,0,0)
 fs.writeFileSync(dir+'/'+x+'_'+y+'.png',PNG.sync.write(tile))
}

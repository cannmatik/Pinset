// Crop by a fixed origin. Masks use master map pixels at 1:4 for authoring.
const {PNG}=require('pngjs'),fs=require('node:fs')
const [src,dir,output]=process.argv.slice(2)
const master=PNG.sync.read(fs.readFileSync(src))
const patches={
 carsi:{x:100,y:244,areas:[[[116,372],[214,323],[223,300],[308,252],[330,285],[435,272],[450,326],[380,360],[218,427],[123,450]],[[396,402],[475,383],[550,384],[559,424],[420,453],[400,448]]]},
 teras:{x:774,y:90,areas:[[[1008,361],[1088,294],[1110,306],[1111,272],[1160,241],[1190,275],[1220,346],[1220,376],[1162,404],[1098,418],[980,393]],[[928,225],[1015,202],[1028,224],[958,254],[926,252]]]}
}
for(let [name,{x,y,areas}] of Object.entries(patches)){
 const tile=new PNG({width:1792,height:1024}),mask=new PNG({width:1792,height:1024})
 PNG.bitblt(master,tile,x*4,y*4,1792,1024,0,0)
 mask.data.fill(0)
 for(let j=0;j<1024;j++)for(let i=0;i<1792;i++){
 let v=j/4+y,u=i/4+x,idx=(j*1792+i)*4
 mask.data[idx+3]=255
 for(let poly of areas){
 let inside=false
 for(let t=0;t<poly.length;t++){
 const [a,b]=poly[t],[c,d]=poly[(t+1)%poly.length]
 if((b>v)!=(d>v)&&u<(c-a)*(v-b)/(d-b)+a)inside=!inside
 }
 if(inside)mask.data.fill(255,idx,idx+3)
 }
 }
 if(!output){
 fs.writeFileSync(dir+'/'+name+'-base.png',PNG.sync.write(tile))
 fs.writeFileSync(dir+'/'+name+'-mask.png',PNG.sync.write(mask))
 }else{
 const updated=PNG.sync.read(fs.readFileSync(dir+'/'+name+'-detail.png'))
 if(updated.width!==1792||updated.height!==1024)throw Error('Canvas changed')
 let changed=0
 for(let i=0;i<tile.data.length;i+=4){
 if(mask.data[i]===0)continue
 if(!updated.data.subarray(i,i+3).equals(tile.data.subarray(i,i+3)))changed++
 updated.data.copy(tile.data,i,i,i+3)
 }
 console.log(name,changed)
 PNG.bitblt(tile,master,0,0,1792,1024,x*4,y*4)
 }
}
if(output)fs.writeFileSync(output,PNG.sync.write(master))

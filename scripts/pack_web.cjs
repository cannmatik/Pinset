const fs = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const out = path.resolve(process.argv[2])
const web = path.resolve(__dirname, '../web')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const read = name => fs.readFileSync(path.join(out,name))
const write = (name,data) => fs.writeFileSync(path.join(out,name),data)
const script = name => fs.readFileSync(path.join(web, name),'utf8')
const pack = read('index.pck')
if (pack.length >= 80000000) throw Error('PCK budget exceeded: '+pack.length)
const runtime = ['.js','.wasm','.audio.worklet.js','.audio.position.worklet.js']
const base = 'game/' + hash(runtime.map(ext=>hash(read('index'+ext))).join('')).slice(0,24) + '/index'
fs.mkdirSync(path.join(out,path.dirname(base)),{recursive:true})
function publish(url, bytes, type) {
  write(url,bytes)
  return {url,hash:hash(bytes),size:bytes.length,type}
}
const engine = runtime.map(ext => publish(base+ext, read('index'+ext),
  ext === '.wasm' ? 'application/wasm' : 'application/javascript'))
// Split the v4 PCK on resource boundaries so changing scripts doesn't shift all asset hashes.
if (pack.toString('ascii',0,4) !== 'GDPC' || pack.readUInt32LE(4) !== 4) throw Error('Unsupported pack')
let pos = Number(pack.readBigUInt64LE(32))
const dataStart = Number(pack.readBigUInt64LE(24))
const offsets = new Set([pos,pack.length])
const count = pack.readUInt32LE(pos)
pos += 4
for (let i=0; i<count; i++) {
  pos += 4 + pack.readUInt32LE(pos)
  offsets.add(dataStart + Number(pack.readBigUInt64LE(pos)))
  pos += 36
}
let start=0
const chunks=[]
for(const end of [...offsets].sort((a,b)=>a-b)) {
  if(end-start<1400000 && end!==pack.length) continue
  const part=pack.subarray(start,end)
  chunks.push(publish('game/'+hash(part)+'.bin',part,'application/octet-stream'))
  start=end
}
if (hash(Buffer.concat(chunks.map(c=>read(c.url)))) !== hash(pack)) throw Error('Pack integrity')
const assets = ['manifest.webmanifest','icon-192.png','apple-touch-icon.png','favicon.png',
  'pinset-button.png','pinset-font.ttf','pinset-splash.png','index.icon.png','index.apple-touch-icon.png']
for (const f of ['sw.js','manifest.webmanifest']) write(f,script(f))
fs.copyFileSync(path.join(web,'../assets/ui/btn_brass_normal.png'),path.join(out,'pinset-button.png'))
const shell = read('index.html').toString()
const config = shell.match(/const PINSET_CONFIG = (\{.*\});/)[1]
if(JSON.parse(config).fileSizes['index.pck'] !== pack.length) throw Error('Stale export')
const template = script('pinset_shell.html').replace('$GODOT_HEAD_INCLUDE','').replace('$GODOT_CONFIG',()=>config)
const code = script('audio.js')+'\n'+script('loader.js')
const release = {id: hash(template+code+hash(pack)+base+assets.map(a=>hash(read(a))).join('')), base,engine,chunks,static:assets}
write('index.html',template.replace('/* PINSET_BOOT */',()=> 'const release = '+JSON.stringify(release)+';\n'+code))
// Publish only the allowlisted release. The original pack stays local for QA.
const dest = path.join(out, 'publish')
fs.mkdirSync(dest,{recursive:true})
for(const name of [...assets, 'og-image.png','index.html','sw.js',...engine.map(f=>f.url), ...chunks.map(f=>f.url),
  'intro/index.html','Pinset-v1.5-intro.mp4','Pinset-v1.5-Story.mp4','Pinset-acilis.mp3','Rifki.mp3']){
  if (!fs.existsSync(path.join(out,name))) continue
  fs.mkdirSync(path.dirname(path.join(dest,name)),{recursive:true})
  fs.copyFileSync(path.join(out,name),path.join(dest,name))
}
fs.mkdirSync(path.join(dest,'admin'),{recursive:true})
for (const name of ['index.html','panel.js','panel.css']) {
  fs.copyFileSync(path.join(web,'admin',name),path.join(dest,'admin',name))
}
const {api_key:apiKey,auth_domain:authDomain,project_id:projectId,app_id:appId} =
  JSON.parse(script('../data/firebase_config.json'))
fs.writeFileSync(path.join(dest,'admin/config.json'),JSON.stringify({apiKey,authDomain,projectId,appId}))
console.log('PCK',pack.length,'SHA256',hash(pack),'chunks',chunks.length,'runtime',base)

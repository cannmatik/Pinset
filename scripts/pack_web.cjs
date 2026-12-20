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
const pathOf = u => new URL(u, 'http://localhost').pathname
const assetBase = (process.env.ASSET_BASE_URL || '').trim().replace(/\/+$/, '')
if (assetBase && !/^https?:\/\//i.test(assetBase)) throw Error('Invalid ASSET_BASE_URL: ' + assetBase)
const excludeHeavy = !!assetBase && process.env.EXCLUDE_HEAVY_FROM_PUBLISH === '1'
const runtime = ['.js','.wasm','.audio.worklet.js','.audio.position.worklet.js']
const baseRel = '/game/' + hash(runtime.map(ext=>hash(read('index'+ext))).join('')).slice(0,24) + '/index'
const base = assetBase + baseRel
fs.mkdirSync(path.join(out,path.dirname(baseRel)),{recursive:true})
const r2Files = []
const IMMUTABLE = 'public, max-age=31536000, immutable'
function publish(relPath, bytes, type) {
  write(relPath,bytes)
  const digest = hash(bytes)
  r2Files.push({key: relPath.replace(/^\/+/, ''), file: relPath.replace(/^\/+/, ''), contentType: type, cacheControl: IMMUTABLE, size: bytes.length, hash: digest})
  return {url: assetBase + relPath, hash: digest, size: bytes.length, type}
}
const engine = runtime.map(ext => publish(baseRel+ext, read('index'+ext),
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
  if(end-start<4000000 && end!==pack.length) continue
  const part=pack.subarray(start,end)
  chunks.push(publish('/game/'+hash(part)+'.bin',part,'application/octet-stream'))
  start=end
}
if (hash(Buffer.concat(chunks.map(c=>read(pathOf(c.url))))) !== hash(pack)) throw Error('Pack integrity')
const assets = ['manifest.webmanifest','icon-192.png','apple-touch-icon.png','favicon.png',
  'pinset-button.png','pinset-font.ttf','pinset-splash.png','index.icon.png','index.apple-touch-icon.png']
for (const f of ['sw.js','manifest.webmanifest']) write(f,script(f))
fs.copyFileSync(path.join(web,'../assets/ui/btn_brass_normal.png'),path.join(out,'pinset-button.png'))
const shell = read('index.html').toString()
const config = shell.match(/const PINSET_CONFIG = (\{.*\});/)[1]
if(JSON.parse(config).fileSizes['index.pck'] !== pack.length) throw Error('Stale export')
const template = script('pinset_shell.html').replace('$GODOT_HEAD_INCLUDE','').replace('$GODOT_CONFIG',()=>config)
const code = script('audio.js')+'\n'+script('loader.js')
const release = {id: hash(template+code+hash(pack)+base+assets.map(a=>hash(read(a))).join('')), base,engine,chunks,static:assets.map(x=>'/game/'+x)}
write('index.html',template.replace('/* PINSET_BOOT */',()=> 'const release = '+JSON.stringify(release)+';\n'+code))
const extraMedia = ['Pinset-v1.5-intro.mp4','Pinset-v1.5-Story.mp4','Pinset-acilis.mp3','Rifki.mp3']
for (const name of extraMedia) {
  if (!fs.existsSync(path.join(out,name))) continue
  const bytes = read(name)
  const contentType = name.endsWith('.mp4') ? 'video/mp4' : 'audio/mpeg'
  r2Files.push({key: name, file: name, contentType, cacheControl: IMMUTABLE, size: bytes.length, hash: hash(bytes)})
}
fs.writeFileSync(path.join(out,'r2-upload-manifest.json'), JSON.stringify({
  bucket: process.env.R2_BUCKET || 'pinset-game-assets',
  assetBase,
  releaseId: release.id,
  files: r2Files,
}, null, 2))
// Publish only the allowlisted release. The original pack stays local for QA.
const dest = path.join(out, 'publish')
fs.rmSync(dest, {recursive: true, force: true})
fs.mkdirSync(dest,{recursive:true})
const heavyPaths = new Set([...engine.map(f=>pathOf(f.url)), ...chunks.map(f=>pathOf(f.url)), ...extraMedia])
for(const name of [...assets, 'og-image.png','index.html','sw.js',...engine.map(f=>pathOf(f.url)), ...chunks.map(f=>pathOf(f.url)),
  'intro/index.html',...extraMedia]){
  if (excludeHeavy && heavyPaths.has(name)) continue
  if (!fs.existsSync(path.join(out,name))) continue
  const target=path.join(dest, [...assets,'index.html','sw.js','og-image.png'].includes(name)?'game':'',name)
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.copyFileSync(path.join(out,name),target)
  if(assets.includes(name)||name==='og-image.png')fs.copyFileSync(path.join(out,name),path.join(dest,name))
}
if (excludeHeavy && fs.existsSync(path.join(dest, 'intro', 'index.html'))) {
  let introHtml = fs.readFileSync(path.join(dest, 'intro', 'index.html'), 'utf8')
  for (const name of extraMedia) introHtml = introHtml.split('../' + name).join(assetBase + '/' + name)
  fs.writeFileSync(path.join(dest, 'intro', 'index.html'), introHtml)
}
fs.mkdirSync(path.join(dest,'admin'),{recursive:true})
const site=path.join(web,'../site')
fs.mkdirSync(path.join(dest,'site'),{recursive:true})
for(const file of fs.readdirSync(site)){
  if(/^(?:field\.(?:js|css)|(?:newsreader|manrope)[a-z-]*\.(?:woff2|txt)|pinset-(?:mantar-paylasim|kurumsal-ikon)\.png|pinset-(?:salkim-logo|sosyal-rozet|oyun-logo)\.(?:jpg|png|webp)|ekip-(?:can|dogac|sude|doga|raisa)\.png|sahne-(?:balkon|besiktas|akaretler)\.webp|(?:logo-acik|logo-koyu|simge-acik|simge-koyu)\.svg|(?:mantar|oyun)\.webp)$/i.test(file))
    fs.copyFileSync(path.join(site,file),path.join(dest,'site',file))
}
// Keep corporate OG & mobile touch icons at site root (/) so WhatsApp / Safari share sheets never pull game/YT badge icons.
if (fs.existsSync(path.join(site, 'pinset-mantar-paylasim.png'))) {
  fs.copyFileSync(path.join(site, 'pinset-mantar-paylasim.png'), path.join(dest, 'og-image.png'))
}
if (fs.existsSync(path.join(site, 'pinset-kurumsal-ikon.png'))) {
  for (const rootIcon of ['apple-touch-icon.png', 'favicon.png', 'index.apple-touch-icon.png', 'index.icon.png']) {
    fs.copyFileSync(path.join(site, 'pinset-kurumsal-ikon.png'), path.join(dest, rootIcon))
  }
}
const home=fs.readFileSync(path.join(site,'index.html'),'utf8')
for(const slug of ['','gunluk','uretim','urunler','tesisimiz']){
  fs.mkdirSync(path.join(dest,slug),{recursive:true})
  fs.writeFileSync(path.join(dest,slug,'index.html'),home)
}
fs.mkdirSync(path.join(dest,'gizlilik'),{recursive:true})
fs.copyFileSync(path.join(site,'gizlilik.html'),path.join(dest,'gizlilik','index.html'))
const linksSrc=path.join(site,'links')
if (fs.existsSync(linksSrc)) {
  fs.mkdirSync(path.join(dest,'links'),{recursive:true})
  for (const file of fs.readdirSync(linksSrc)) {
    const srcPath = path.join(linksSrc, file)
    if (fs.statSync(srcPath).isFile()) {
      fs.copyFileSync(srcPath, path.join(dest, 'links', file))
    }
  }
}
fs.copyFileSync(path.join(site,'robots.txt'),path.join(dest,'robots.txt'))
fs.copyFileSync(path.join(site,'sitemap.xml'),path.join(dest,'sitemap.xml'))
write('legacy-worker.js',script('legacy-worker.js'))
fs.copyFileSync(path.join(out,'legacy-worker.js'),path.join(dest,'sw.js'))
fs.mkdirSync(path.join(dest,'game/aktar'),{recursive:true})
for(const name of ['index.html','transfer.js'])fs.copyFileSync(path.join(web,'aktar',name),path.join(dest,'game/aktar',name))
for (const name of ['index.html','panel.js','panel.css','editor.js','downloads.js','studio-app.js','studio-app.css']) {
  fs.copyFileSync(path.join(web,'admin',name),path.join(dest,'admin',name))
}
const {api_key:apiKey,auth_domain:authDomain,project_id:projectId,app_id:appId} =
  JSON.parse(script('../data/firebase_config.json'))
fs.writeFileSync(path.join(dest,'admin/config.json'),JSON.stringify({apiKey,authDomain,projectId,appId}))
console.log('PCK',pack.length,'SHA256',hash(pack),'chunks',chunks.length,'runtime',base,'assetBase',assetBase||'same-origin','excludeHeavy',excludeHeavy)

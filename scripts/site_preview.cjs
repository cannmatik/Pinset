const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const out=path.resolve(process.argv[2]||'.godot/pinset-site/publish')
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.js':'application/javascript','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm','.webmanifest':'application/manifest+json','.json':'application/json','.ttf':'font/ttf','.mp4':'video/mp4','.mp3':'audio/mpeg'}
async function start(){
 const {PGlite}=require(path.join(root,'tests/cloud/node_modules/@electric-sql/pglite'))
 const db=new PGlite()
 const {feed}=await import('../netlify/functions/_lib/content.mjs')
 const sql=async(parts,...args)=>(await db.query(parts.reduce((s,v,i)=>s+'$'+i+v),args)).rows
 for(const dir of fs.readdirSync('netlify/database/migrations').sort())await db.exec(fs.readFileSync('netlify/database/migrations/'+dir+'/migration.sql','utf8'))
 const srv=http.createServer(async(req,res)=>{
 try{
  let url=new URL(req.url,'http://localhost'),file=url.pathname.slice(1)
  if(file==='.netlify/functions/pinset-feed'){
    const r=await feed(sql,url.searchParams.get('image'))
    return res.writeHead(r.status,{'Content-Type':'application/json'}).end(await r.text())
  }
  if(file.startsWith('.netlify/'))return res.writeHead(404).end()
  if(['icerikler','gunluk','uretim','tesisimiz','urunler','game','admin','intro','game/aktar'].includes(file))return res.writeHead(302,{Location:'/'+file+'/'+url.search}).end()
  if(file==='')file='site/index.html'
  if(['icerikler/','gunluk/','uretim/','tesisimiz/','urunler/'].includes(file))file='site/icerikler.html'
  if(file.endsWith('/'))file+='index.html'
  if(!/^[a-z0-9_-]+(\/[a-z0-9_-]+)*\/[a-z0-9_.-]+$|^[\w.-]+$/i.test(file)||file.includes('..'))return res.writeHead(400).end()
  const target=path.join(file.startsWith('site/')?root:out,file)
  const stat=fs.statSync(target,{throwIfNoEntry:false})
  if(!stat?.isFile())return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':stat.size})
  fs.createReadStream(target).pipe(res)
 }catch{res.writeHead(500).end()}
 })
 srv.listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173/'))
}
start()

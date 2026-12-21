const el=id=>document.getElementById(id)
const groups=['Logo hareketi','Kurumsal','Sosyal medya','Oyun','Karakterler','Ambalaj','Dükkân ve anket','Marka kılavuzu','Videolar','Sesler']
const select=['Öne çıkanlar','Tümü',...groups]
const picks=['logo-compact-koyu.svg','logo-compact-acik.svg','pinset-p-logo-loop.gif','pinset-p-logo-loop-yatay.mp4','pinset-p-logo-loop-dikey.mp4','pinset-p-logo-loop.svg','logo-horizontal-forest-dark-v3.svg','logo-horizontal-forest-light-v3.svg','pinset-mantar-paylasim.png','pinset-sosyal-profil-1024.png','pinset-youtube-banner-2560x1440.png','pinset-yatay-acik.svg','pinset-iki-satir-koyu.svg','pinset-dikey-acik.svg','dukkan.png','icmekan.png','tabela.png','mockup-01-faz1-kraft-kutu.png','mockup-02-faz2-amber-seri.png','mockup-03-sef-tadim-kutusu.png','mockup-06-keten-canta.png','oyun-balkon.webp','oyun-harita.webp','oyun-sera.webp','s01e01-tesis-acildi.mp4']
const names={'logo-compact-koyu.svg':'Site başlığı · PİNSET · Koyu zemin','logo-compact-acik.svg':'Site başlığı · PİNSET · Açık zemin','pinset-p-logo-loop.gif':'P harfinden logoya · GIF','pinset-p-logo-loop.svg':'P harfinden logoya · Vektör','pinset-p-logo-loop.mp4':'Izgarasız döngü · Kare','pinset-p-logo-loop-dikey.mp4':'Izgarasız döngü · Dikey','pinset-p-logo-loop-yatay.mp4':'Izgarasız döngü · Yatay','logo-horizontal-forest-dark-v3.svg':'Yatay logo · Koyu zemin','logo-horizontal-forest-light-v3.svg':'Yatay logo · Açık zemin','cephe-yazisiz.png':'Çalışma zemini · Harf montajı öncesi','dukkan.png':'Dükkân taslağı · PİNSET yazılı cephe','icmekan.png':'Dükkân taslağı · Tezgâh','tabela.png':'Dükkân taslağı · Yuvarlak tabela','pinset-youtube-banner-2048x1152.png':'YouTube kapağı · Panel sürümü','anket-cekimi.txt':'A/B çekim yönergeleri','pinset-mantar-paylasim.png':'Paylaşım kartı · PİNSET · 1200 × 630','pinset-sosyal-profil-1024.png':'Paylaşım kartı ve profil · Amblem · 1024 × 1024','pinset-kurumsal-ikon.png':'Küçük önizleme · Amblem · 512 × 512','pinset-youtube-banner-2560x1440.png':'YouTube kapak görseli','logo-game-pixel-512.png':'Oyunun piksel simgesi','Pinset-Mantar-Marka-Kiti.pdf':'Tek sayfa · Marka kılavuzu','pinset-yatay-acik.svg':'Küçük boy · Yatay','pinset-iki-satir-koyu.svg':'Dar ekran · İki satır','pinset-dikey-acik.svg':'Ambalaj · Dikey','mockup-01-faz1-kraft-kutu.png':'Kraft kutu','mockup-02-faz2-amber-seri.png':'Şişe ve kavanoz','pinset-p-logo.svg':'P harfinden logoya · Orijinal SVG'}
const clean=s=>s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').replace(/[-_]/g,' ')
const size=b=>b<1e6?Math.ceil(b/1000)+' KB':(b/1e6).toLocaleString('tr',{maximumFractionDigits:1})+' MB'
const type=f=>f.path.split('.').pop().toUpperCase()
const filename=f=>f.path.split('/').pop()
let category=0
const preview=el('loop')
const animated=preview.getAttribute('src')
function motion(play){
 preview.src=play?animated:'01-kurumsal-logo/v3/logo-stacked-forest-dark-v3.svg'
 el('motion').textContent=play?'Durdur':'Oynat'
}
el('motion').onclick=()=>motion(el('motion').textContent==='Oynat')
if(matchMedia('(prefers-reduced-motion: reduce)').matches)motion(false)
for(const ext of [...new Set(files.map(type))].sort())el('format').add(new Option(ext,ext))
select.forEach((label,index)=>{
 const b=document.createElement('button');b.textContent=label
 b.onclick=()=>{category=index;el('query').value='';el('format').value='';render();b.scrollIntoView({block:'nearest',inline:'nearest'})}
 document.querySelector('nav').append(b)
})
function render(){
 const q=clean(el('query').value.trim()),format=el('format').value
 const group=category-2
 const list=files.filter(f=>{
  const n=filename(f),k=Number(f.path.slice(0,2))
  if(category===0&&!picks.includes(n))return false
  if(group===8){if(type(f)!=='MP4')return false}
  else if(group>=0 && k!==group && !(group===7 && n==="Pinset-Mantar-Marka-Kiti.png"))return false
  if(format&&format!==type(f))return false
  return !q||clean([f.path,names[n],groups[k]].join(' ')).includes(q)
 })
 if(category===0)list.sort((a,b)=>picks.indexOf(filename(a))-picks.indexOf(filename(b)))
 document.querySelectorAll('nav button').forEach((n,i)=>n.setAttribute('aria-pressed',category===i))
 el('cards').replaceChildren()
 el('title').textContent=select[category]
 el('count').textContent=list.length+' / '+files.length+' dosya · '+size(list.reduce((s,f)=>s+f.bytes,0))
 for(const f of list){
  const n=filename(f),ext=type(f),path=f.path
  const title=names[n]||n.slice(0,n.lastIndexOf('.')).replace(/[-_]/g,' ')
  const card=document.createElement('article');card.className='card'
  const media=['WAV','MP3','MP4'].includes(ext)
  const view=document.createElement(media?'div':'a')
  view.className='preview'
  if(!media){view.href=path;view.target='_blank';view.rel='noopener';view.setAttribute('aria-label',title+' aç')}
  if(media){
   const player=document.createElement(ext==='MP4'?'video':'audio')
   player.controls=true;player.preload='none';player.src=path;player.setAttribute('aria-label',title)
   if(ext==='MP4'){
    player.playsInline=true
    const poster='08-videolar/kapaklar/'+n.slice(0,-4)+'.jpg'
    player.poster=files.some(x=>x.path===poster)?poster:'01-kurumsal-logo/v3/logo-stacked-forest-dark-v3.svg'
    view.classList.add('video')
   }
   view.append(player)
  } else if(['PNG','WEBP','JPG','GIF','ICO','SVG'].includes(ext)){
   const img=new Image();img.loading='lazy';img.alt=title
   if(/light|acik|siyah|mono-24/.test(n))view.classList.add('light')
   if(/^(mockup-|hedef-|anket-|dukkan|icmekan)/.test(n))view.classList.add('photo')
   img.src=path;view.append(img)
  } else {const label=document.createElement('span');label.textContent=ext;view.append(label)}
  const h=document.createElement('h3'),a=document.createElement('a');a.href=path;a.textContent=title;a.title=path;h.append(a)
  const meta=document.createElement('div');meta.className='info'
  const link=document.createElement('a');link.download=n;link.href=path;link.textContent='İndir ↓';link.setAttribute('aria-label',n+' indir')
  meta.append(ext+' · '+size(f.bytes),link)
  card.append(view,h,meta);el('cards').append(card)
 }
}
function search(){if(!category)category=1;render()}
el('query').oninput=search
el('format').onchange=search
render()

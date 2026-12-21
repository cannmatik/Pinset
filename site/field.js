const $=id=>document.getElementById(id), root=document.documentElement
const compactHome=document.body.classList.contains('compact')
const pages={gunluk:'Kuruluş günlüğü',uretim:'Üretim',urunler:'Ürünlerimiz',tesisimiz:'Tesisimiz'}
const localJournal=window.pinsetSite.local&&location.pathname==='/site/icerikler.html'&&new URLSearchParams(location.search).get('bolum')==='gunluk'
const section=localJournal?'gunluk':location.pathname.split('/')[1], id=new URLSearchParams(location.search).get('yazi')
const ATTR_KEY='pinset.attribution.v1'
const ATTR_PARAMS=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','ttclid','gclid']
const reducedMotionQuery=matchMedia('(prefers-reduced-motion: reduce)')
let motionPaused=reducedMotionQuery.matches
let stickyVisible=false

function trackSite(eventName,params={}){
  if(typeof window.gtag==='function'){
    try{window.gtag('event',eventName,{...params,page_path:location.pathname})}catch{}
  }
}

function captureAttribution(){
  const query=new URLSearchParams(location.search)
  const incoming={}
  for(const key of ATTR_PARAMS){
    const val=query.get(key)
    if(val)incoming[key]=val.trim().slice(0,120)
  }
  let stored={}
  try{stored=JSON.parse(localStorage.getItem(ATTR_KEY)||'{}')||{}}catch{stored={}}
  let refHost=''
  try{if(document.referrer)refHost=new URL(document.referrer).hostname.replace(/^www\./,'')}catch{}
  const now=new Date().toISOString()
  if(!stored.first_touch&&Object.keys(incoming).length){
    stored.first_touch={...incoming,referrer_host:refHost,at:now}
  }
  if(Object.keys(incoming).length){
    stored.last_touch={...incoming,referrer_host:refHost,at:now}
  }else if(!stored.last_touch){
    stored.last_touch={referrer_host:refHost,source:'site',at:now}
  }
  try{localStorage.setItem(ATTR_KEY,JSON.stringify(stored))}catch{}
  return stored
}

const attribution=captureAttribution()

function enrichGameHref(rawHref){
  if(typeof rawHref!=='string'||!rawHref.startsWith('/game/'))return rawHref
  const url=new URL(rawHref,location.origin)
  const lt=attribution.last_touch||{}
  for(const key of ATTR_PARAMS){
    if(!url.searchParams.has(key)&&lt[key])url.searchParams.set(key,lt[key])
  }
  if(!url.searchParams.has('utm_source'))url.searchParams.set('utm_source','site')
  if(!url.searchParams.has('utm_medium'))url.searchParams.set('utm_medium','website')
  if(!url.searchParams.has('from'))url.searchParams.set('from','site')
  return url.pathname+url.search+url.hash
}

function wireAttributionLinks(){
  for(const link of document.querySelectorAll('a[href^="/game/"]')){
    link.href=enrichGameHref(link.getAttribute('href'))
    if(!link.dataset.trackedPlay){
      link.dataset.trackedPlay='1'
      link.addEventListener('click',()=>{
        const lt=attribution.last_touch||{}
        trackSite('site_play_cta_click',{
          cta_location:link.dataset.ctaLoc||'site',
          utm_source:lt.utm_source||'site',
          utm_campaign:lt.utm_campaign||''
        })
      })
    }
  }
  for(const link of document.querySelectorAll('a[data-team-social]')){
    if(!link.dataset.trackedTeam){
      link.dataset.trackedTeam='1'
      link.addEventListener('click',()=>{
        trackSite('site_team_profile_click',{
          member_profile:link.dataset.teamSocial||'',
          destination:link.href
        })
      })
    }
  }
}

const PLATFORM_META={
  instagram:{label:'Instagram',tagline:'Günlük atölye kayıtları, Reels ve karusel notları',svg:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.25" cy="6.75" r="1" fill="currentColor" stroke="none"/>'},
  tiktok:{label:'TikTok',tagline:'Hızlı pinleme anları ve oyun vs gerçek videoları',svg:'<path fill="currentColor" stroke="none" d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z"/>'},
  youtube:{label:'YouTube Shorts',tagline:'Shorts serisi, kuruluş vlogları ve mantar bilimi',svg:'<path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" stroke="none" d="M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.28 5 12 5 12 5s-6.28 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2C2 8.77 2 12 2 12s0 3.23.4 4.8a2.5 2.5 0 0 0 1.76 1.77C5.72 19 12 19 12 19s6.28 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77C22 15.23 22 12 22 12s0-3.23-.4-4.8zM10 15V9l5.2 3L10 15z"/>'},
  x:{label:'X',tagline:'Açıkta geliştirme notları ve topluluk güncellemeleri',svg:'<path d="M5 4l14 16M19 4L5 20"/>'}
}
const POST_PLATFORM_LABELS={
  instagram_reels:'Instagram Reels',
  instagram_carousel:'Instagram Karusel',
  instagram_story:'Instagram Hikâye',
  tiktok:'TikTok',
  youtube_shorts:'YouTube Shorts',
  x_post:'X'
}
const FALLBACK_PROFILES=[
  {platform:'instagram',handle:'@pinset.mantar',profile_url:'https://www.instagram.com/pinset.mantar/',bio_link:'https://pinsetmantar.com/links/?utm_source=instagram&utm_medium=bio',tagline:'Pinset’ten ilk hasada · Ücretsiz PİNSET oyunu, Sezon 1 & tesis hazırlığı'},
  {platform:'tiktok',handle:'@pinset.mantar',profile_url:'https://www.tiktok.com/@pinset.mantar',bio_link:'https://pinsetmantar.com/links/?utm_source=tiktok&utm_medium=bio',tagline:'Oyun vs gerçek, tesis kurulum süreci ve 30 saniyede mantar bilimi'},
  {platform:'youtube',handle:'Pinset Mantar',profile_url:'https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg',bio_link:'https://pinsetmantar.com/links/?utm_source=youtube&utm_medium=bio',tagline:'Beşiktaş Mantar Savaşları, Shorts ve pratik mantar bilimi'}
]
const FALLBACK_HIGHLIGHTS=[
  {pillar:'Mini Dizi · Sezon 1',platform:'instagram_reels',title:'Beşiktaş Mantar Savaşları — Bölüm 1',hook:'“Kral Rıfkı kapıya dayandı, 4 arkadaş geri adım atmadı.”',caption:'Tesis açıldı: Can, Doğa, Doğaç, Sude ve mentor Raisa Hoca’nın ilk bölümü Instagram Reels’te yayında.',href:'https://www.instagram.com/reel/DhLEk2mACxA/',cta:'Bölüm 1’i izle ↗'},
  {pillar:'Oyun vs Gerçek',platform:'tiktok',title:'Oyundaki atölye, gerçekteki plan',hook:'“Oyundaki iklim dengesi gerçek tesiste nasıl kuruluyor?”',caption:'Gerçek tesis hazırlığımızı ve PİNSET: Mushroom Empire içindeki piksel karşılıklarını yan yana izleyin.',href:'/game/?from=site',cta:'Oyunu dene ↗'},
  {pillar:'Mantar Bilimi',platform:'youtube_shorts',title:'30 saniyede pinset notları',hook:'“İstiridye mantarı neden bir anda salkım verir?”',caption:'İstiridye ve aslan yelesi türlerinin şaşırtıcı büyüme ritmini sade bir dille anlatan kısa videolar.',href:'/intro/',cta:'Tanıtım filmi ↗'}
]

function setStickyBarState(show){
  const bar=$('mobile-sticky-cta')
  if(!bar)return
  const shouldShow=Boolean(show&&matchMedia('(max-width: 899px)').matches)
  if(shouldShow===stickyVisible)return
  stickyVisible=shouldShow
  const g=window.gsap
  const instant=reducedMotionQuery.matches||motionPaused||!g
  if(instant){
    bar.style.visibility=shouldShow?'visible':'hidden'
    bar.style.opacity=shouldShow?'1':'0'
    bar.style.transform=shouldShow?'translateY(0%)':'translateY(120%)'
    return
  }
  if(shouldShow){
    g.killTweensOf(bar)
    g.set(bar,{visibility:'visible'})
    g.fromTo(bar,{yPercent:120,y:0,opacity:0},{yPercent:0,y:0,opacity:1,duration:.32,ease:'power3.out',overwrite:true})
  }else{
    g.killTweensOf(bar)
    g.to(bar,{yPercent:120,y:0,opacity:0,duration:.22,ease:'power2.in',overwrite:true,onComplete:()=>{
      if(!stickyVisible)bar.style.visibility='hidden'
    }})
  }
}

function initStickyPlay(){
  const hero=$('hero'),footer=document.querySelector('footer')
  if(!hero||!$('mobile-sticky-cta'))return
  const update=()=>setStickyBarState(
    hero.getBoundingClientRect().bottom<=innerHeight*.18 &&
    (!footer||footer.getBoundingClientRect().top>innerHeight*.92)
  )
  window.addEventListener('scroll',update,{passive:true})
  window.addEventListener('resize',update)
  window.addEventListener('pageshow',update)
  update()
}

let portalRefs=null
function ensurePinsetPortal(){
  if(portalRefs)return portalRefs
  let portal=$('pinset-portal')
  if(!portal){
    portal=document.createElement('div')
    portal.id='pinset-portal'
    portal.className='pinset-portal'
    portal.setAttribute('aria-hidden','true')
    portal.innerHTML='<div class="pp-wash"></div><div class="pp-emblem"><svg viewBox="100 100 800 800" aria-hidden="true"><path class="pp-crown" d="M 827.98 318.20 C 771.04 215.48 669.27 145.36 553.00 128.76 C 436.73 112.17 319.40 151.00 235.99 233.68 C 152.59 316.36 112.73 433.35 128.32 549.76 C 143.90 666.17 213.12 768.55 315.34 826.38 C 353.64 848.05 385.18 837.49 392.00 792.00 C 400.31 736.62 406.88 683.99 408.00 628.00 C 408.92 582.01 377.07 563.20 332.00 554.00 C 269.29 541.20 215.24 519.92 218.00 474.00 C 223.51 382.17 403.00 294.00 588.00 294.00 C 690.00 294.00 742.32 299.80 794.00 344.00 C 815.28 362.20 841.56 342.69 827.98 318.20 Z"/><path class="pp-body" d="M 871.79 451.05 C 881.84 527.35 868.16 604.89 832.63 673.16 C 797.09 741.42 741.42 797.09 673.16 832.63 C 632.35 853.87 583.58 847.40 576.00 800.00 C 567.78 748.65 556.08 705.96 554.00 654.00 C 552.32 612.03 577.68 603.76 618.00 592.00 C 709.20 565.40 791.00 523.55 830.00 456.00 C 844.00 431.75 868.14 423.29 871.79 451.05 Z"/><path class="pp-body" d="M 722.04 400.76 C 740.80 433.93 715.10 481.66 667.99 508.31 C 618.96 536.05 565.27 529.84 547.96 499.24 C 530.65 468.65 552.98 419.43 602.01 391.69 C 649.11 365.03 703.27 367.59 722.04 400.76 Z"/></svg></div>'
    document.body.append(portal)
  }
  portalRefs={
    portal,
    wash:portal.querySelector('.pp-wash'),
    emblem:portal.querySelector('.pp-emblem')
  }
  return portalRefs
}
ensurePinsetPortal()

window.addEventListener('pinset-manual-theme',e=>trackSite('site_theme_toggle',{theme:e.detail}))

function initInstallTabs(){
  const tabs=[...document.querySelectorAll('[data-install-tab]')]
  if(!tabs.length)return
  const panels=[...document.querySelectorAll('.install-panel')]

  function activate(key,animate=true){
    for(const t of tabs){
      const on=t.dataset.installTab===key
      t.classList.toggle('is-active',on)
      t.setAttribute('aria-selected',String(on))
      t.tabIndex=on?0:-1
    }
    for(const p of panels){
      const on=p.id==='panel-'+key
      p.hidden=!on
      p.classList.toggle('is-active',on)
      if(on&&animate&&window.gsap&&!reducedMotionQuery.matches&&!motionPaused){
        window.gsap.fromTo(p,{y:8,opacity:0},{y:0,opacity:1,duration:.24,ease:'power2.out',clearProps:'transform,opacity'})
      }
    }
  }

  const ua=navigator.userAgent||''
  if(/Instagram|TikTok|Bytedance|Musical_ly|FBAN|FBAV/i.test(ua))activate('inapp',false)
  else if(/Android/i.test(ua))activate('android',false)
  else activate('ios',false)

  for(const tab of tabs){
    tab.addEventListener('click',()=>activate(tab.dataset.installTab,true))
    tab.addEventListener('keydown',e=>{
      const idx=tabs.indexOf(tab)
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault()
        const next=tabs[(idx+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length]
        next.focus()
        activate(next.dataset.installTab,true)
      }
    })
  }
}

function swipe(target, move){
 let start
 target.addEventListener('pointerdown',e=>{
   if(!e.isPrimary){ start=null; return }
   if(e.pointerType==='touch'||e.pointerType==='pen')start={x:e.clientX,y:e.clientY}
 })
 target.addEventListener('pointercancel',()=>{ start=null })
 target.addEventListener('pointerup',e=>{
   if(!start)return
   const dx=e.clientX-start.x,dy=e.clientY-start.y
   start=null
   if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1)
 })
}
// Use the matching portrait capture on phones, including when the screen rotates.
// Keep zoom coordinates in CSS pixels relative to the centre of the viewport.
function imageZoom(stage,layer,control,step){
  if(!stage||!layer)return ()=>{}
  const points=new Map()
  let scale=1,x=0,y=0,base=null,swiping=false,moved=false
  const clip=(n,r)=>Math.max(-r,Math.min(r,n))
  function paint(s,dx,dy){
    scale=Math.max(1,Math.min(s,4))
    x=clip(dx,stage.clientWidth*(scale-1)/2)
    y=clip(dy,stage.clientHeight*(scale-1)/2)
    layer.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')'
    stage.classList.toggle('is-zoomed',scale>1)
    control.setAttribute('aria-pressed',String(scale>1))
    control.title=scale>1?'Tam görsele dön':'Görseli yakınlaştır'
    control.setAttribute('aria-label',control.title)
  }
  const reset=()=>{points.clear();base=null;stage.classList.remove('dragging');paint(1,0,0)}
  function point(e){
    const r=stage.getBoundingClientRect()
    return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2}
  }
  function zoomTo(s,p){
    const ratio=Math.max(1,Math.min(s,4))/scale
    paint(s,p.x-(p.x-x)*ratio,p.y-(p.y-y)*ratio)
  }
  function toggle(e){
    if(scale>1)return reset()
    const target=layer.querySelector('img')||layer
    const name=layer.querySelector('.hero-team')?'':target.src||''
    const storefront=name.includes('hedef-dukkan')
    const focus=name.includes('mockup-04')?-.20:
      name.includes('mockup-06')||name.includes('mockup-01')?.16:name.includes('hedef-icmekan')?.23:0
    if(e&&e.detail)zoomTo(2.25,point(e))
    // Keep both the lettering over the window and the projecting disc in frame.
    else if(storefront)paint(1.95,-stage.clientWidth*.045*1.95,stage.clientHeight*.22*1.95)
    else paint(2.25,0,-stage.clientHeight*focus*2.25)
  }
  if(control!==stage)control.addEventListener('click',()=>toggle())
  stage.addEventListener('click',e=>{
    if(!e.detail||!moved)toggle(e)
  })
  function frame(){
    const [a,b]=points.values()
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,span:1}
  }
  function start(){
    base={...frame(),s:scale,dx:x,dy:y}
    stage.classList.add('dragging')
  }
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0||points.size>=2)return
    if(!points.size){moved=false;swiping=scale===1}
    else{moved=true;swiping=false}
    points.set(e.pointerId,point(e))
    stage.setPointerCapture(e.pointerId)
    start()
  })
  stage.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId))return
    points.set(e.pointerId,point(e))
    const p=frame()
    if(Math.hypot(p.x-base.x,p.y-base.y)>5)moved=true
    const s=Math.max(1,Math.min(4,base.s*p.span/base.span))
    paint(s,p.x-(base.x-base.dx)*s/base.s,p.y-(base.y-base.dy)*s/base.s)
  })
  function end(e){
    if(!points.delete(e.pointerId))return
    if(points.size){start();return}
    stage.classList.remove('dragging')
    if(e.type!=='pointerup'||!swiping||!step)return
    const p=point(e),dx=p.x-base.x
    if(Math.abs(dx)>42&&Math.abs(dx)>Math.abs(p.y-base.y)*1.45){
      moved=true
      step(dx<0?1:-1)
    }
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(name,end)
  stage.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey||!e.deltaY)return
    e.preventDefault()
    zoomTo(scale*Math.exp(-Math.sign(e.deltaY)*.18),point(e))
  },{passive:false})
  stage.closest('dialog')?.addEventListener('keydown',e=>{
    if(['+','=','-','0'].includes(e.key)){
      e.preventDefault()
      if(e.key==='0')reset()
      else zoomTo(scale+(e.key==='-'?-.5:.5),{x:0,y:0})
    }else if(scale>1&&e.key.startsWith('Arrow')){
      e.preventDefault()
      e.stopImmediatePropagation()
      paint(scale,x+(e.key==='ArrowLeft'?55:e.key==='ArrowRight'?-55:0),y+(e.key==='ArrowUp'?55:e.key==='ArrowDown'?-55:0))
    }
  })
  new ResizeObserver(()=>paint(scale,x,y)).observe(stage)
  reset()
  return reset
}
const viewerReset=imageZoom($('v-stage'),$('v-layer'),$('v-zoom'),dir=>$(dir<0?'prev-view':'next-view').click())
function bindImageViewer(slides,select,hero=null){
  const viewer=$('viewer')
  if(!viewer)return
  const large=$('v-image'),portrait=viewer.querySelector('source')
  let current=0
  function show(index){
    current=(index+slides.length)%slides.length
    const slide=slides[current],img=slide.querySelector('img:not(.dark-mark):not(.light-mark)')||
      slide.querySelector(root.dataset.theme==='light'?'.light-mark':'.dark-mark')
    const team=slide.querySelector('.hero-team')
    $('v-layer').querySelector('.hero-team')?.remove()
    $('v-layer').querySelector('picture').hidden=!!team
    if(team)$('v-layer').append(team.cloneNode(true))
    if(img.dataset.portrait)portrait.srcset=img.dataset.portrait
    else portrait.removeAttribute('srcset')
    if(!team){large.src=img.src;large.alt=img.alt}
    $('v-title').textContent=slide.dataset.label||slide.querySelector('figcaption').textContent
    $('v-count').textContent=(current+1)+' / '+slides.length
    const description=slide.dataset.detail||slide.querySelector('button')?.dataset.detail
    viewer.querySelector('p').textContent=description||''
    viewer.querySelector('p').hidden=!description
    viewerReset()
    viewer.scrollTop=0
  }
  function open(index){
    if(viewer.open)return
    const step=dir=>show(current+dir)
    $('prev-view').onclick=()=>step(-1)
    $('next-view').onclick=()=>step(1)
    viewer.onkeydown=e=>{
      if(!e.defaultPrevented&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
        e.preventDefault()
        step(e.key==='ArrowLeft'?-1:1)
      }
    }
    show(index)
    viewer.showModal()
    viewer.addEventListener('close',()=>{
      viewerReset()
      select(current)
      const trigger=hero||slides[current].querySelector('button')
      trigger.focus({preventScroll:true})
    },{once:true})
  }
  if(hero)return open
  slides.forEach((slide,index)=>{
    const trigger=slide.querySelector('button')
    trigger.setAttribute('aria-haspopup','dialog')
    trigger.addEventListener('click',()=>open(index))
  })
}
function initCommunityPoll(){
 if(!$('poll-form'))return
 const all=selector=>[...document.querySelectorAll(selector)]
 const read=k=>window.pinsetSite.read('pinset.'+k)
 const save=(k,v)=>window.pinsetSite.write('pinset.'+k,String(v))
const polls=[
 {q:'İlk hasatta hangisini görmek istersin?',options:['Pembe istiridye','Şiitake'],images:['anket-mantar-a','anket-mantar-b']},
 {q:'Oyunda sıradaki müşterimiz kim olsun?',options:['Ortaköy’de bir kumpirci','Çırağan’da bir şef'],images:['sokak-ortakoy-800w','sokak-ciragan-800w']},
 {q:'İlk hasadı nasıl paketleyelim?',options:['Kraft kutu','Nefes alan kese'],images:['anket-ambalaj-a','anket-ambalaj-b']}
]
const topics=all('#topics button'),choices=all('#choices button')
const pollForm=$('poll-form'),address=$('poll-email'),results=$('poll-results'),note=$('vote-note')
const receipt=read('poll-key')||crypto.randomUUID()
let index=0, saved=[null,null,null], pending=[null,null,null], sending=false
function poll(n){
 index=n
 const {q,options,images}=polls[n]
 $('question').textContent=q
 topics.forEach((b,i)=>{
  b.setAttribute('aria-pressed',String(i===n))
  b.toggleAttribute('data-voted',(pending[i]??saved[i])!==null)
  b.onclick=()=>poll(i)
 })
 choices.forEach((b,i)=>{
  const active=(pending[n]??saved[n])===i
  b.innerHTML='<img width="320" height="320" loading="lazy" src="/site/'+images[i]+'.webp" alt=""><span><b>'+('AB'[i])+'</b>'+options[i]+'</span>'
  b.setAttribute('aria-pressed',String(active))
  b.onclick=()=>{
   if(sending)return
   pending[n]=i
   results.hidden=true
   note.textContent=''
   poll(n)
  }
 })
 $('show-results').textContent=pending.some(x=>x!==null)?'Oyla ve sonuçları gör':'Sonuçları gör'
}
function showReport(data){
 results.replaceChildren()
 const title=document.createElement('h4')
 title.textContent='Seçimlerin ve oy dağılımı'
 results.append(title)
 data.counts.forEach(([a,b],n)=>{
  const row=document.createElement('section'), total=a+b
  const ratio=total?Math.round(100*a/total):0
  row.innerHTML='<h5>'+topics[n].textContent+' · '+total+' oy</h5>'
  polls[n].options.forEach((option,i)=>{
   const line=document.createElement('div')
   const percent=i===0?ratio:(total?100-ratio:0)
   line.innerHTML='<span>'+('AB'[i])+' · '+option+(saved[n]===i?' <em>Seçimin</em>':'')+'</span><strong>'+data.counts[n][i]+' oy · %'+percent+'</strong><meter min="0" max="100" value="'+percent+'" aria-label="'+option+'"></meter>'
   row.append(line)
  })
  results.append(row)
 })
 results.hidden=false
 results.focus({preventScroll:true})
 results.scrollIntoView({block:'nearest',behavior:reducedMotionQuery.matches?'instant':'smooth'})
}
address.addEventListener('input',()=>{
 saved=[null,null,null]
 results.hidden=true
 note.textContent=''
 poll(index)
})
pollForm.onsubmit=async e=>{
 e.preventDefault()
 if(sending)return
 save('poll-key',receipt)
 if(read('poll-key')!==receipt){
  note.textContent='Oyunu tekrar görebilmek için bu sitede tarayıcı depolamasına izin ver.'
  return
 }
 sending=true
 address.readOnly=true
 $('show-results').disabled=true
 note.textContent='Oylar sayılıyor…'
 try{
  const res=await fetch('/.netlify/functions/pinset-poll',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:address.value,key:receipt,votes:pending})})
  if(res.status===409){note.textContent='Bu oy değiştirilemedi. İlk oyunu verdiğin tarayıcıyı kullan.';return}
  if(res.status===400){note.textContent='E-posta adresini kontrol eder misin?';return}
  if(!res.ok)throw Error()
  const data=await res.json()
  saved=data.mine
  pending=[null,null,null]
  poll(index)
  note.textContent=saved.some(x=>x!==null)?'Fikrini değiştirirsen aynı adresle tekrar oy verebilirsin.':'Bu tarayıcıda bu adrese ait seçim bulunamadı. Bir görsele dokunarak oy verebilirsin.'
  showReport(data)
 }catch{note.textContent='Sonuçlara şu anda ulaşamadık. Seçimlerini koruduk, tekrar deneyebilirsin.'}
 finally{sending=false;address.readOnly=false;$('show-results').disabled=false}
}
poll(0)
if(location.hash==='#anket'&&compactHome)$('anket').open=true
addEventListener('hashchange',()=>{if(location.hash==='#anket'&&compactHome)$('anket').open=true})
}
initCommunityPoll()

function initSceneGallery(){
  const gallery=$('scene-gallery')
  if(!gallery)return
  const slides=[...gallery.querySelectorAll('.scene-shot')]
  const picks=[...$('gallery-dots').querySelectorAll('button')]
  const counter=$('gallery-counter')
  const caption=$('scene-description')
  let current=0,frame=0
  function select(i){
    current=i
    picks.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
    slides.forEach((s,j)=>s.querySelector('button').tabIndex=i===j?0:-1)
    counter.textContent=(i+1)+' / '+slides.length
    caption.textContent=slides[i].querySelector('button').dataset.detail
  }
  const step=()=>slides[1].getBoundingClientRect().left-slides[0].getBoundingClientRect().left
  function go(n,immediate=false){
    const i=(n+slides.length)%slides.length
    gallery.scrollTo({left:step()*i,behavior:immediate||reducedMotionQuery.matches?'instant':'smooth'})
    select(i)
  }
  $('scene-prev').onclick=()=>go(current-1)
  $('scene-next').onclick=()=>go(current+1)
  picks.forEach((b,i)=>b.onclick=()=>go(i))
  gallery.parentElement.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return
    e.preventDefault()
    go(e.key==='Home'?0:e.key==='End'?slides.length-1:current+(e.key==='ArrowRight'?1:-1))
    if(picks.includes(e.target))picks[current].focus({preventScroll:true})
    if(gallery.contains(e.target))slides[current].querySelector('button').focus({preventScroll:true})
  })
  gallery.addEventListener('scroll',()=>{
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>{
      const i=Math.min(slides.length-1,Math.max(0,Math.round(gallery.scrollLeft/(step()||1))))
      if(current!==i)select(i)
    })
  },{passive:true})
  new ResizeObserver(()=>go(current,true)).observe(gallery)
  bindImageViewer(slides,i=>go(i,true))
  select(0)
}

const HERO_MOCKUPS=[
  {productId:'kraft-kutu',src:'/site/mockup-01-faz1-kraft.webp',alt:'Pinset Mantar kuşaklı kraft kutuda istiridye ve kral istiridye mantarı konsepti',caption:'İlk hasat için kraft kutu'},
  {productId:'amber-seri',src:'/site/mockup-02-faz2-amber-seri.webp',alt:'Kehribar cam şişede Reishi Özü ve Aslan Yelesi kapsül konsepti',caption:'Reishi ve aslan yelesi için cam şişeler'},
  {productId:'sef-tadim',src:'/site/mockup-03-sef-tadim.webp',alt:'Restoranlar için mat orman yeşili altın varaklı Şef Tadım Kutusu konsepti',caption:'Şefler için tadım kutusu'},
  {productId:'gurme-seti',src:'/site/mockup-04-gurme-seti.webp',alt:'Üç bölmeli açık gurme mantar seti konsepti',caption:'Üç çeşit mantar bir arada'},
  {productId:'reishi-cayi',src:'/site/mockup-05-reishi-cayi.webp',alt:'Pirinç kapaklı koyu yeşil silindir kutuda Reishi Çayı konsepti',caption:'Reishi çayı için silindir kutu'},
  {productId:'keten-canta',src:'/site/mockup-06-keten-canta.webp',alt:'Ham bez çantada orman yeşili serigrafi taslağı',caption:'Bez çanta'}
]
const PRODUCT_ORDER=HERO_MOCKUPS.map(m=>m.productId)
let heroPauseForModal=null
let openProductModalRef=null

function initHeroStageTabs(){
  const tabs=[...document.querySelectorAll('[data-stage-tab]')]
  const panels=[...document.querySelectorAll('.hero-stage-panel')]
  const morphImg=$('hero-morph-img')
  const carouselImg=$('hero-carousel-img')
  const carouselCaption=$('hero-carousel-caption')
  const carouselDots=[...document.querySelectorAll('[data-hero-slide]')]
  const prevBtn=$('hero-prev')
  const nextBtn=$('hero-next')
  const packPanel=$('stage-panel-pack')
  if(!tabs.length||!panels.length)return

  let slideIdx=0
  let activeStage='pack'
  let hoverPaused=false
  let modalPaused=false
  let timer=0
  let swapTimer=0

  const renderSlide=(idx,animate=true)=>{
    if(!carouselImg)return
    slideIdx=(idx+HERO_MOCKUPS.length)%HERO_MOCKUPS.length
    const slide=HERO_MOCKUPS[slideIdx]
    const apply=()=>{
      carouselImg.src=slide.src
      carouselImg.alt=slide.alt
      if(carouselCaption)carouselCaption.textContent=slide.caption
      carouselImg.classList.remove('is-fading')
    }
    carouselDots.forEach((dot,i)=>{
      const on=i===slideIdx
      dot.classList.toggle('is-active',on)
      dot.setAttribute('aria-pressed',String(on))
    })
    clearTimeout(swapTimer)
    if(animate&&!reducedMotionQuery.matches&&!motionPaused){
      carouselImg.classList.add('is-fading')
      swapTimer=setTimeout(apply,160)
    }else{
      apply()
    }
  }

  const stopAuto=()=>{if(timer){clearInterval(timer);timer=0}}
  const syncAuto=()=>{
    stopAuto()
    if(!carouselImg||activeStage!=='pack'||packPanel?.contains(document.activeElement)||hoverPaused||modalPaused||motionPaused||reducedMotionQuery.matches||document.hidden)return
    timer=setInterval(()=>renderSlide(slideIdx+1,true),3800)
  }
  heroPauseForModal=(paused)=>{
    modalPaused=Boolean(paused)
    syncAuto()
  }

  const zoomBtn=$('hero-mockup-zoom')
  if(zoomBtn){
    zoomBtn.addEventListener('click',()=>{
      const active=HERO_MOCKUPS[slideIdx]
      if(active&&typeof openProductModalRef==='function'){
        heroPauseForModal(true)
        openProductModalRef(active.productId,zoomBtn)
      }
    })
  }

  carouselDots.forEach(dot=>{
    dot.addEventListener('click',()=>{
      renderSlide(Number(dot.dataset.heroSlide||0),true)
      syncAuto()
    })
  })
  if(prevBtn)prevBtn.addEventListener('click',()=>{renderSlide(slideIdx-1,true);syncAuto()})
  if(nextBtn)nextBtn.addEventListener('click',()=>{renderSlide(slideIdx+1,true);syncAuto()})
  if(packPanel){
    packPanel.addEventListener('focusin',stopAuto)
    packPanel.addEventListener('focusout',()=>setTimeout(syncAuto,0))
    const frame=packPanel.querySelector('.hero-mockup-frame')
    if(frame)swipe(frame,delta=>{renderSlide(slideIdx+delta,true);syncAuto()})
    packPanel.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hoverPaused=true;stopAuto()}})
    packPanel.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hoverPaused=false;syncAuto()}})
  }
  document.addEventListener('visibilitychange',syncAuto)

  const syncMorphSrc=()=>{
    if(!morphImg)return
    const staticSrc=morphImg.dataset.static
    const animSrc=morphImg.dataset.src
    if(motionPaused||reducedMotionQuery.matches){
      if(staticSrc)morphImg.src=staticSrc
    }else if(animSrc){
      morphImg.src=animSrc
    }
  }
  const motionBtn=$('motion')
  if(motionBtn){
    motionBtn.addEventListener('click',()=>{
      requestAnimationFrame(()=>{
        syncAuto()
        const morphPanel=$('stage-panel-morph')
        if(morphPanel&&!morphPanel.hidden)syncMorphSrc()
      })
    })
  }
  tabs.forEach((tab,i)=>{
    tab.tabIndex=tab.getAttribute('aria-selected')==='true'?0:-1
    tab.addEventListener('keydown',event=>{
      if(!['ArrowRight','ArrowLeft','Home','End'].includes(event.key))return
      event.preventDefault()
      const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(i+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length
      tabs[next].focus()
      tabs[next].click()
    })
    tab.addEventListener('click',()=>{
      const target=tab.dataset.stageTab
      activeStage=target
      tabs.forEach(t=>{
        const on=t===tab
        t.tabIndex=on?0:-1
        t.classList.toggle('is-active',on)
        t.setAttribute('aria-selected',String(on))
      })
      panels.forEach(p=>{
        const match=p.id==='stage-panel-'+target
        p.hidden=!match
        p.classList.toggle('is-active',match)
      })
      if(target==='morph')syncMorphSrc()
      syncAuto()
      trackSite('site_hero_stage_switch',{stage:target})
    })
  })
  renderSlide(0,false)
  syncAuto()
}

const PRODUCT_DETAILS={
  'kraft-kutu':{
    phase:'İlk hasat',
    title:'Nefes Alan Kraft Kutu',
    img:'/site/mockup-01-faz1-kraft.webp',
    desc:'Taze istiridye (Pleurotus ostreatus) ve kral istiridye (Pleurotus eryngii) hasadı için tasarlanmış, plastik pencere içermeyen sürdürülebilir ambalaj konsepti.',
    specs:[['Malzeme','Ağartılmamış kraft karton'],['Kuşak','Ham keten dokulu kâğıt'],['Hedef Format','250 g / 500 g / 1 kg'],['Durum','Tesis açılışı sonrası']],
    note:'Aktif satış veya stok henüz bulunmamaktadır; tesis kurulumu sonrası üretim planıdır.'
  },
  'amber-seri':{
    phase:'İlerisi için bir fikir',
    title:'Reishi & Aslan Yelesi Serisi',
    img:'/site/mockup-02-faz2-amber-seri.webp',
    desc:'Ganoderma lucidum (Reishi) sıvı tentür ve Hericium erinaceus (Aslan Yelesi) bitkisel kapsül konsepti. Krem etiketlerde logoyu iki renkli çukur baskıyla hayal ettik.',
    specs:[['Şişe / Kavanoz','Kehribar cam'],['Reishi Tentür','50 ml damlalıklı'],['Aslan Yelesi','60 bitkisel kapsül'],['Durum','Tasarım aşamasında']],
    note:'Takviye edici gıda konseptidir; ilaç değildir. Hastalık önleme veya tedavi iddiası taşımaz.'
  },
  'sef-tadim':{
    phase:'Şefler için',
    title:'Şef Tadım Kutusu',
    img:'/site/mockup-03-sef-tadim.webp',
    desc:'Beşiktaş ve çevresindeki restoran şeflerine ilk hasattan tadım numunesi ulaştırmak için tasarlanan mat orman yeşili, kabartma altın varaklı kutu.',
    specs:[['Yüzey','Mat orman yeşili'],['Baskı','Kabartma altın varak'],['Hedef','Restoran & şef mutfakları'],['Durum','Ön görüşmeye açık']],
    note:'İlk hasat listesine girmek için info@pinsetmantar.com adresinden ön bilgi bırakabilirsiniz.'
  },
  'gurme-seti':{
    phase:'İlk hasat',
    title:'Üç Bölmeli Gurme Mantar Seçkisi',
    img:'/site/mockup-04-gurme-seti.webp',
    desc:'İstiridye, kral istiridye ve shiitake çeşitlerini aynı kutuda, ayrı kraft bölmelerde ezilmeden sunma konsepti.',
    specs:[['Çeşitler','İstiridye · Kral İst. · Shiitake'],['İç Düzen','3 ayrı kraft bölme'],['Teslimat Hedefi','Aynı gün Beşiktaş rotası'],['Durum','Tesis açılışı sonrası']],
    note:'Tesis kurulumu tamamlandığında mevsim ve üretim planına göre hazırlanacaktır.'
  },
  'reishi-cayi':{
    phase:'İlerisi için bir fikir',
    title:'Reishi Çayı Silindir Kutu',
    img:'/site/mockup-05-reishi-cayi.webp',
    desc:'Kurutulmuş Reishi (Ganoderma lucidum) dilimlerini ışıktan ve nemden koruyan pirinç kapaklı, mat orman yeşili saklama kutusu.',
    specs:[['İçerik','Kurutulmuş dilim konsepti'],['Net Hedef','40 g'],['Kapak','Fırçalanmış pirinç tonu'],['Durum','Tasarım aşamasında']],
    note:'Takviye edici gıda konseptidir; ilaç değildir.'
  },
  'keten-canta':{
    phase:'Taşıma',
    title:'Ham Pamuk Bez Çanta',
    img:'/site/mockup-06-keten-canta.webp',
    desc:'Beşiktaş teslimatlarında ve topluluk buluşmalarında kullanılmak üzere planlanan 320 gsm ağartılmamış pamuklu taşıma çantası.',
    specs:[['Kumaş','320 gsm ham pamuk kanvas'],['Baskı','Mat orman yeşili serigrafi'],['Kullanım','Teslimat ve buluşmalar'],['Durum','Tasarım aşamasında']],
    note:'Tesis açılışı ve topluluk etkinlikleri için hazırlanmıştır.'
  }
}

function initProductCatalog(){
  const filterBtns=[...document.querySelectorAll('[data-filter]')]
  const cards=[...document.querySelectorAll('#product-grid .product-card')]
  filterBtns.forEach(btn=>{
    btn.addEventListener('click',()=>{
      const cat=btn.dataset.filter
      filterBtns.forEach(b=>{
        const on=b===btn
        b.classList.toggle('is-active',on)
        b.setAttribute('aria-pressed',String(on))
      })
      cards.forEach(card=>{
        card.hidden=cat!=='all'&&card.dataset.category!==cat
      })
      trackSite('site_product_filter',{category:cat})
    })
  })

  const modal=$('product-modal')
  const closeBtn=$('pm-close')
  const prevBtn=$('pm-prev')
  const nextBtn=$('pm-next')
  const counterEl=$('pm-counter')
  const mediaZoomBtn=$('pm-media-zoom')
  let lastTrigger=null
  let currentPid=null

  const setZoom=imageZoom(mediaZoomBtn,$('pm-img'),mediaZoomBtn,dir=>stepModal(dir))

  const pmMailBtn=$('pm-mail')
  const FAZ1_PIDS=new Set(['kraft-kutu','sef-tadim','gurme-seti'])
  const cfMsg=$('cf-message')
  if(cfMsg){
    cfMsg.addEventListener('input',()=>{delete cfMsg.dataset.autofilled})
  }

  const renderModal=(pid)=>{
    const data=PRODUCT_DETAILS[pid]
    if(!data||!modal)return
    currentPid=pid
    setZoom(false)
    $('pm-phase').textContent=data.phase
    $('pm-title').textContent=data.title
    $('pm-img').src=data.img
    $('pm-img').alt=data.title
    $('pm-desc').textContent=data.desc
    const specsEl=$('pm-specs')
    specsEl.innerHTML=''
    for(const [k,v] of data.specs){
      const dt=document.createElement('dt')
      dt.textContent=k
      const dd=document.createElement('dd')
      dd.textContent=v
      specsEl.append(dt,dd)
    }
    $('pm-note').textContent=data.note
    const idx=PRODUCT_ORDER.indexOf(pid)
    if(counterEl&&idx>=0)counterEl.textContent=(idx+1)+' / '+PRODUCT_ORDER.length
  }

  const stepModal=(delta)=>{
    if(!currentPid)return
    const idx=PRODUCT_ORDER.indexOf(currentPid)
    if(idx<0)return
    const nextPid=PRODUCT_ORDER[(idx+delta+PRODUCT_ORDER.length)%PRODUCT_ORDER.length]
    renderModal(nextPid)
    trackSite('site_product_step',{product_id:nextPid,delta})
  }

  const closeModal=({restoreFocus=true}={})=>{
    if(!modal||modal.hidden)return
    if(modal.open)modal.close()
    modal.hidden=true
    setZoom(false)
    if(typeof heroPauseForModal==='function')heroPauseForModal(false)
    if(restoreFocus&&lastTrigger&&typeof lastTrigger.focus==='function')lastTrigger.focus({preventScroll:true})
  }
  const openModal=(pid,trigger)=>{
    if(!PRODUCT_DETAILS[pid]||!modal)return
    lastTrigger=trigger||null
    renderModal(pid)
    modal.hidden=false
    modal.showModal()
    if(closeBtn)setTimeout(()=>closeBtn.focus({preventScroll:true}),30)
    trackSite('site_product_open',{product_id:pid})
  }
  modal?.addEventListener('cancel',e=>{e.preventDefault();closeModal()})
  openProductModalRef=openModal

  if(pmMailBtn){
    pmMailBtn.addEventListener('click',e=>{
      const pid=currentPid
      const data=pid?PRODUCT_DETAILS[pid]:null
      e.preventDefault()
      closeModal({restoreFocus:false})
      const topicEl=$('cf-topic')
      if(topicEl){
        topicEl.value=FAZ1_PIDS.has(pid)?'Şef & Restoran Ön Görüşmesi':'Genel Soru & Merhaba'
      }
      if(cfMsg&&data&&(!cfMsg.value.trim()||cfMsg.dataset.autofilled==='1')){
        cfMsg.value=`Merhaba, "${data.title}" konsept ürünü hakkında ön görüşme ve ilk hasat bilgilendirmesi almak istiyorum.`
        cfMsg.dataset.autofilled='1'
      }
      const contactSec=$('iletisim')
      if(contactSec){
        contactSec.scrollIntoView({behavior:reducedMotionQuery.matches?'auto':'smooth',block:'start'})
      }
      const formCard=document.querySelector('.contact-form-card')
      if(formCard){
        formCard.classList.remove('is-highlighted')
        void formCard.offsetWidth
        formCard.classList.add('is-highlighted')
        setTimeout(()=>formCard.classList.remove('is-highlighted'),1450)
      }
      setTimeout(()=>{
        const nameEl=$('cf-name')
        if(nameEl)nameEl.focus({preventScroll:true})
      },350)
      trackSite('site_product_inquiry_jump',{product_id:pid||''})
    })
  }

  document.querySelectorAll('[data-open-product]').forEach(btn=>{
    btn.addEventListener('click',()=>openModal(btn.dataset.openProduct,btn))
  })
  if(closeBtn)closeBtn.addEventListener('click',closeModal)
  if(prevBtn)prevBtn.addEventListener('click',()=>stepModal(-1))
  if(nextBtn)nextBtn.addEventListener('click',()=>stepModal(1))
  modal?.querySelector('[data-close-modal]')?.addEventListener('click',closeModal)
  document.addEventListener('keydown',e=>{
    if(!modal||modal.hidden)return
    if(e.key==='Escape'){e.preventDefault();closeModal()}
    else if(e.key==='ArrowLeft'){e.preventDefault();stepModal(-1)}
    else if(e.key==='ArrowRight'){e.preventDefault();stepModal(1)}
  })

  const copyBtn=$('copy-email-btn')
  const copyStatus=$('email-copy-status')
  if(copyBtn){
    copyBtn.addEventListener('click',async()=>{
      const email=copyBtn.dataset.copyEmail||'info@pinsetmantar.com'
      let ok=false
      try{
        if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(email);ok=true}
      }catch{}
      if(!ok){
        const ta=document.createElement('textarea')
        ta.value=email
        ta.style.cssText='position:fixed;top:0;left:0;opacity:0'
        document.body.append(ta)
        ta.select()
        try{ok=document.execCommand('copy')}catch{}
        ta.remove()
      }
      if(copyStatus)copyStatus.textContent=ok?'E-posta adresi kopyalandı.':'Kopyalanamadı — yukarıdan seçebilirsiniz.'
      setTimeout(()=>{if(copyStatus)copyStatus.textContent=''},3000)
    })
  }
}

let activeIntroCleanup=null
let isNavArriving=false
let isNavTransitioning=false
const NAV_TRANSITION_ROUTES=new Set(['/','/gunluk','/gunluk/','/links','/links/','/gizlilik','/gizlilik/'])

function applyPortalThemeVars(portal,isLight){
  if(isLight){
    portal.style.setProperty('--pp-bg','#f3eedf')
    portal.style.setProperty('--pp-crown','#a44a28')
    portal.style.setProperty('--pp-body','#0e2922')
  }else{
    portal.style.setProperty('--pp-bg','#0e2922')
    portal.style.setProperty('--pp-crown','#f5bf7b')
    portal.style.setProperty('--pp-body','#fff5df')
  }
}

function initCrossPageTransitions(){
  const {portal,wash,emblem}=ensurePinsetPortal()
  const mainEl=document.querySelector('main')
  const g=window.gsap

  // Arrival Phase 2 (when navigating across static HTML routes)
  if(root.classList.contains('pinset-nav-entering')){
    isNavArriving=true
    try{sessionStorage.removeItem('pinset.nav.transition')}catch{}
    const isLight=root.dataset.theme==='light'
    applyPortalThemeVars(portal,isLight)
    if(g&&!reducedMotionQuery.matches){
      g.set(portal,{autoAlpha:1})
      g.set(wash,{scale:1,opacity:1,force3D:true})
      g.set(emblem,{scale:1,rotation:0,opacity:1,force3D:true})
      root.classList.remove('pinset-nav-entering')
      const tl=g.timeline({
        onComplete:()=>{
          g.set(portal,{autoAlpha:0})
        }
      })
        .to(emblem,{scale:3.8,opacity:0,duration:.36,ease:'power3.in',force3D:true},0)
        .to(wash,{opacity:0,duration:.30,ease:'power2.out',force3D:true},.06)
      if(mainEl){
        tl.fromTo(mainEl,{y:14,autoAlpha:.01},{y:0,autoAlpha:1,duration:.38,ease:'power3.out',force3D:true,clearProps:'transform,opacity,visibility'},.08)
      }
    }else{
      root.classList.remove('pinset-nav-entering')
      portal.style.visibility='hidden'
      portal.style.opacity='0'
      if(mainEl){mainEl.style.opacity='';mainEl.style.visibility=''}
    }
  }

  // Exit Phase 1 on allowed static HTML internal links
  document.addEventListener('click',e=>{
    if(isNavTransitioning||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
    const a=e.target.closest('a[href]')
    if(!a||a.hasAttribute('download'))return
    const target=a.getAttribute('target')
    if(target&&target!=='_self')return
    const rawHref=a.getAttribute('href')||''
    if(/^(mailto:|tel:|javascript:|#)/i.test(rawHref))return
    let dest
    try{dest=new URL(a.href,location.href)}catch{return}
    if(dest.origin!==location.origin)return
    const normPath=dest.pathname.replace(/\/index\.html$/,'/')
    const curPath=location.pathname.replace(/\/index\.html$/,'/')
    if(normPath===curPath)return
    if(!NAV_TRANSITION_ROUTES.has(normPath))return
    if(reducedMotionQuery.matches||motionPaused)return

    e.preventDefault()
    isNavTransitioning=true
    const curLight=root.dataset.theme==='light'
    applyPortalThemeVars(portal,curLight)
    try{sessionStorage.setItem('pinset.nav.transition',JSON.stringify({ts:Date.now(),theme:root.dataset.theme||'dark'}))}catch{}
    const navigate=()=>{window.location.href=dest.href}
    const gg=window.gsap
    if(gg){

      gg.set(portal,{autoAlpha:1})
      gg.set(wash,{scale:.001,opacity:1,force3D:true})
      gg.set(emblem,{scale:.55,rotation:-10,opacity:0,force3D:true})
      gg.timeline({onComplete:navigate})
        .to(wash,{scale:1,duration:.26,ease:'power3.inOut',force3D:true},0)
        .to(emblem,{scale:1,rotation:0,opacity:1,duration:.24,ease:'power3.out',force3D:true},.02)
      setTimeout(()=>{if(isNavTransitioning)navigate()},420)
    }else{
      portal.style.visibility='visible'
      portal.style.opacity='1'
      const wAnim=wash.animate(
        [{transform:'scale3d(0.001,0.001,1)',opacity:1},{transform:'scale3d(1,1,1)',opacity:1}],
        {duration:260,easing:'cubic-bezier(0.65,0,0.35,1)',fill:'forwards'}
      )
      emblem.animate(
        [{transform:'scale3d(0.55,0.55,1) rotate(-10deg)',opacity:0},{transform:'scale3d(1,1,1) rotate(0deg)',opacity:1}],
        {duration:240,easing:'cubic-bezier(0.22,1,0.36,1)',fill:'forwards'}
      )
      wAnim.finished.finally(navigate)
      setTimeout(()=>{if(isNavTransitioning)navigate()},420)
    }
  })

  // bfcache Back/Forward safety guard
  window.addEventListener('pageshow',()=>{
    isNavTransitioning=false
    root.classList.remove('pinset-nav-entering')
    if(window.gsap){
      window.gsap.set(portal,{autoAlpha:0})
      if(mainEl)window.gsap.set(mainEl,{clearProps:'transform,opacity,visibility'})
    }else{
      portal.style.visibility='hidden'
      portal.style.opacity='0'
      if(mainEl){mainEl.style.opacity='1';mainEl.style.visibility='visible'}
    }
  })
}

function runPinsetIntro({force=false}={}){
  const overlay=$('pinset-intro')
  if(!overlay){
    root.classList.remove('pinset-intro-pending','pinset-intro-replay')
    return
  }
  if(!force&&(isNavArriving||root.classList.contains('pinset-nav-entering'))){
    overlay.hidden=true
    root.classList.remove('pinset-intro-pending','pinset-intro-replay')
    return
  }
  const hasIntroParam=new URLSearchParams(location.search).has('intro')
  const shouldRun=force||hasIntroParam
  if(!shouldRun){
    overlay.hidden=true
    root.classList.remove('pinset-intro-pending','pinset-intro-replay')
    return
  }
  if(activeIntroCleanup)activeIntroCleanup()
  try{sessionStorage.setItem('pinset.intro.seen','1')}catch{}

  if(force||hasIntroParam)root.classList.add('pinset-intro-replay')
  root.classList.add('pinset-intro-pending')
  overlay.hidden=false
  overlay.classList.remove('is-exiting','is-css-fallback')
  overlay.style.opacity=''
  overlay.style.transform=''

  const skipBtn=$('pinset-intro-skip')
  const canvas=overlay.querySelector('.pinset-intro-canvas')
  const emblem=overlay.querySelector('.pinset-intro-emblem')
  const wordmark=overlay.querySelector('.pinset-intro-wordmark-svg')
  const slogan=overlay.querySelector('.pinset-intro-slogan')
  const ctx=canvas?canvas.getContext('2d'):null

  let rafId=0
  let exitTimer=0
  let doneTimer=0
  let tl=null
  let finished=false
  let particles=[]
  let cw=0,ch=0

  function setupCanvas(){
    if(!canvas||!ctx)return
    const dpr=Math.min(devicePixelRatio||1,2)
    cw=overlay.clientWidth||window.innerWidth
    ch=overlay.clientHeight||window.innerHeight
    canvas.width=Math.round(cw*dpr)
    canvas.height=Math.round(ch*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0)
    const count=cw<640?28:48
    particles=Array.from({length:count},(_,i)=>({
      x:Math.random()*cw,
      y:Math.random()*ch,
      r:1.2+Math.random()*2.6,
      vx:(Math.random()-.5)*.28,
      vy:-.22-Math.random()*.42,
      a:.18+Math.random()*.45,
      phase:i*.7
    }))
  }

  function tick(t){
    if(finished||!ctx)return
    ctx.clearRect(0,0,cw,ch)
    for(const p of particles){
      p.x+=p.vx+Math.sin(t*.0012+p.phase)*.12
      p.y+=p.vy
      if(p.y<-12){p.y=ch+12;p.x=Math.random()*cw}
      if(p.x<-12)p.x=cw+12
      if(p.x>cw+12)p.x=-12
      const pulse=.7+.3*Math.sin(t*.0024+p.phase)
      ctx.fillStyle='#f5bf7b'
      ctx.globalAlpha=p.a*pulse
      ctx.beginPath()
      ctx.arc(p.x,p.y,p.r,0,Math.PI*2)
      ctx.fill()
    }
    ctx.globalAlpha=1
    rafId=requestAnimationFrame(tick)
  }

  function stripIntroParam(){
    try{
      const url=new URL(location.href)
      if(url.searchParams.has('intro')){
        url.searchParams.delete('intro')
        history.replaceState(history.state,'',url.pathname+url.search+url.hash)
      }
    }catch{}
  }

  function finish(){
    if(finished)return
    finished=true
    cancelAnimationFrame(rafId)
    clearTimeout(exitTimer)
    clearTimeout(doneTimer)
    if(tl){try{tl.kill()}catch{} tl=null}
    overlay.removeEventListener('click',onOverlayClick)
    if(skipBtn)skipBtn.removeEventListener('click',onSkipClick)
    window.removeEventListener('keydown',onKey)
    window.removeEventListener('resize',setupCanvas)
    overlay.hidden=true
    overlay.classList.remove('is-exiting','is-css-fallback')
    overlay.style.opacity=''
    overlay.style.visibility=''
    overlay.style.transform=''
    if(emblem){emblem.style.opacity='';emblem.style.visibility='';emblem.style.transform=''}
    if(wordmark){wordmark.style.opacity='';wordmark.style.visibility='';wordmark.style.transform=''}
    if(slogan){slogan.style.opacity='';slogan.style.visibility='';slogan.style.transform=''}
    if(ctx&&canvas){canvas.width=0;canvas.height=0}
    root.classList.remove('pinset-intro-pending','pinset-intro-replay')
    stripIntroParam()
    activeIntroCleanup=null
  }

  function triggerExit(){
    if(finished)return
    const g=window.gsap
    if(g){
      if(tl)try{tl.kill()}catch{}
      tl=g.timeline({onComplete:finish})
        .to([wordmark,slogan].filter(Boolean),{autoAlpha:0,y:-10,duration:.20,ease:'power2.in',force3D:true},0)
        .to(emblem,{scale:4.5,autoAlpha:0,duration:.46,ease:'power3.in',force3D:true},.02)
        .to(overlay,{autoAlpha:0,duration:.40,ease:'power2.out',force3D:true},.10)
    }else{
      overlay.classList.add('is-exiting')
      doneTimer=setTimeout(finish,520)
    }
  }

  function onOverlayClick(e){
    if(e.target===skipBtn)return
    triggerExit()
  }
  function onSkipClick(e){
    e.stopPropagation()
    triggerExit()
  }
  function onKey(e){
    if(e.key==='Escape')triggerExit()
  }

  activeIntroCleanup=finish
  setupCanvas()
  rafId=requestAnimationFrame(tick)
  overlay.addEventListener('click',onOverlayClick)
  if(skipBtn)skipBtn.addEventListener('click',onSkipClick)
  window.addEventListener('keydown',onKey)
  window.addEventListener('resize',setupCanvas)
  trackSite('site_intro_play',{replay:force||hasIntroParam})

  const g=window.gsap
  if(g){
    tl=g.timeline({onComplete:finish})
    tl.fromTo(emblem,{autoAlpha:0,scale:.64,rotation:-10},{autoAlpha:1,scale:1,rotation:0,duration:.58,ease:'power3.out',force3D:true},0)
      .fromTo(wordmark,{autoAlpha:0,y:18},{autoAlpha:1,y:0,duration:.50,ease:'power3.out',force3D:true},.14)
      .fromTo(slogan,{autoAlpha:0,y:12},{autoAlpha:1,y:0,duration:.44,ease:'power2.out',force3D:true},.28)
      .to(emblem,{scale:1.04,duration:.82,ease:'sine.inOut',yoyo:true,repeat:1,force3D:true},.72)
      .to([wordmark,slogan].filter(Boolean),{autoAlpha:0,y:-10,duration:.24,ease:'power2.in',force3D:true},2.42)
      .to(emblem,{scale:4.5,autoAlpha:0,duration:.46,ease:'power3.in',force3D:true},2.48)
      .to(overlay,{autoAlpha:0,duration:.40,ease:'power2.out',force3D:true},2.64)
    doneTimer=setTimeout(finish,4400)
  }else{
    overlay.classList.add('is-css-fallback')
    exitTimer=setTimeout(triggerExit,2420)
    doneTimer=setTimeout(finish,3400)
  }
}

const replayBtn=$('replay-intro')
if(replayBtn)replayBtn.addEventListener('click',()=>runPinsetIntro({force:true}))

const ANATOMY_VARIANTS=[
  {src:'/site/logo-stacked-forest-dark-v3.webp',bg:'#0E2922',label:'Pinset Forest · #0E2922',alt:'Pinset Mantar · Forest dikey kurumsal logo'},
  {src:'/site/logo-stacked-forest-light-v3.webp',bg:'#F3EEDF',label:'Pinset Cream · #F3EEDF',alt:'Pinset Mantar · Cream dikey kurumsal logo'},
  {src:'/site/logo-stacked-apothecary-dark-v3.webp',bg:'#1A1816',label:'Pinset Dark · #1A1816',alt:'Pinset Mantar · Dark dikey kurumsal logo'},
  {src:'/site/logo-stacked-apothecary-light-v3.webp',bg:'#F2ECE1',label:'Pinset Linen · #F2ECE1',alt:'Pinset Mantar · Linen dikey kurumsal logo'},
  {src:'/site/logo-stacked-gold-foil-v3.webp',bg:'#0B1A15',label:'Pinset Gold · #0B1A15',alt:'Pinset Mantar · Gold dikey kurumsal logo'},
  {src:'/site/logo-stacked-game-v3.svg',bg:'#24170E',label:'Pinset Game · #24170E',alt:'PİNSET Mantar İmparatorluğu piksel oyun logosu'}
]
const IDENTITY_VARIANTS=[
  {bg:'#0E2922',crown:'#F5BF7B',body:'#FFF5DF',label:'Pinset Forest'},
  {bg:'#F3EEDF',crown:'#A44A28',body:'#0E2922',label:'Pinset Cream'},
  {bg:'#A44A28',crown:'#F5BF7B',body:'#FFF5DF',label:'Pinset Terra'},
  {bg:'#1A1816',crown:'#C8A97E',body:'#F2ECE1',label:'Pinset Dark'},
  {bg:'#0B1A15',crown:'#F3BC74',body:'#F3BC74',label:'Pinset Gold'}
]

function initBrandColorVariants(){
  const attachCycler=({wrap,img,labelEl,btns,variants,intervalMs})=>{
    if(!img||!variants.length)return
    let idx=0,paused=false,timer=0,swapTimer=0
    const apply=(nextIdx,animate=true)=>{
      idx=(nextIdx+variants.length)%variants.length
      const v=variants[idx]
      btns.forEach((b,i)=>{
        const on=i===idx
        b.classList.toggle('is-active',on)
        b.setAttribute('aria-selected',String(on))
      })
      clearTimeout(swapTimer)
      const commit=()=>{
        img.src=v.src
        if(v.alt)img.alt=v.alt
        else img.alt='Pinset Mantar kurumsal mühür — '+v.label
        if(wrap){
          wrap.style.setProperty('--stage-bg',v.bg)
          wrap.style.setProperty('--label-color',['#F3EEDF','#F2ECE1'].includes(v.bg)?'#0e2922':'#fff5df')
          wrap.style.setProperty('--id-bg',v.bg)
        }
        if(labelEl)labelEl.textContent=v.label
        img.classList.remove('is-swapping')
      }
      if(animate&&!reducedMotionQuery.matches&&!motionPaused){
        img.classList.add('is-swapping')
        swapTimer=setTimeout(commit,140)
      }else{
        commit()
      }
    }
    const sync=()=>{
      if(timer){clearInterval(timer);timer=0}
      if(paused||reducedMotionQuery.matches||motionPaused||document.hidden)return
      timer=setInterval(()=>apply(idx+1,true),intervalMs)
    }
    btns.forEach((b,i)=>b.addEventListener('click',()=>{apply(i,true);sync()}))
    if(wrap){
      wrap.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){paused=true;if(timer){clearInterval(timer);timer=0}}})
      wrap.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){paused=false;sync()}})
    }
    const motionBtn=$('motion')
    if(motionBtn)motionBtn.addEventListener('click',()=>requestAnimationFrame(sync))
    document.addEventListener('visibilitychange',sync)
    apply(0,false)
    sync()
  }

  const attachEmblemCycler=({wrap,labelEl,btns,variants,intervalMs})=>{
    if(!wrap||!variants.length)return
    let idx=0,paused=false,timer=0
    const apply=(nextIdx)=>{
      idx=(nextIdx+variants.length)%variants.length
      const v=variants[idx]
      btns.forEach((b,i)=>{
        const on=i===idx
        b.classList.toggle('is-active',on)
        b.setAttribute('aria-selected',String(on))
      })
      wrap.style.setProperty('--id-bg',v.bg)
      wrap.style.setProperty('--id-crown',v.crown)
      wrap.style.setProperty('--id-body',v.body)
      if(labelEl)labelEl.textContent=v.label
    }
    const sync=()=>{
      if(timer){clearInterval(timer);timer=0}
      if(paused||reducedMotionQuery.matches||motionPaused||document.hidden)return
      timer=setInterval(()=>apply(idx+1),intervalMs)
    }
    btns.forEach((b,i)=>b.addEventListener('click',()=>{apply(i);sync()}))
    wrap.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){paused=true;if(timer){clearInterval(timer);timer=0}}})
    wrap.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){paused=false;sync()}})
    const motionBtn=$('motion')
    if(motionBtn)motionBtn.addEventListener('click',()=>requestAnimationFrame(sync))
    document.addEventListener('visibilitychange',sync)
    apply(0)
    sync()
  }

  attachCycler({
    wrap:$('anatomy-stage'),
    img:$('anatomy-logo-img'),
    labelEl:$('anatomy-variant-label'),
    btns:[...document.querySelectorAll('[data-anatomy-variant]')],
    variants:ANATOMY_VARIANTS,
    intervalMs:3200
  })
  attachEmblemCycler({
    wrap:$('identity-seal-wrap'),
    labelEl:$('identity-variant-label'),
    btns:[...document.querySelectorAll('[data-identity-variant]')],
    variants:IDENTITY_VARIANTS,
    intervalMs:2600
  })
}

function initContactForm(){
  const copyBtn=$('contact-copy-email')
  const copyStatus=$('contact-copy-status')
  if(copyBtn){
    copyBtn.addEventListener('click',async()=>{
      const email=copyBtn.dataset.copyEmail||'info@pinsetmantar.com'
      let ok=false
      try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(email);ok=true}}catch{}
      if(!ok){
        const ta=document.createElement('textarea')
        ta.value=email;ta.style.cssText='position:fixed;top:0;left:0;opacity:0'
        document.body.append(ta);ta.select()
        try{ok=document.execCommand('copy')}catch{}
        ta.remove()
      }
      if(copyStatus)copyStatus.textContent=ok?'info@pinsetmantar.com kopyalandı.':'Kopyalanamadı — yukarıdan seçebilirsiniz.'
      setTimeout(()=>{if(copyStatus)copyStatus.textContent=''},3000)
    })
  }
  const form=$('contact-form')
  const status=$('contact-status')
  const submit=$('contact-submit')
  if(!form)return
  if(window.pinsetSite.local){
    const info=document.createElement('p')
    info.className='local-note'
    info.textContent='Yerel önizlemede mesaj gönderilmez.'
    form.querySelector('.form-actions').before(info)
    if(submit)submit.textContent='Mesajı önizle'
    form.addEventListener('submit',e=>{
      e.preventDefault()
      const data=new FormData(form)
      const draft=$('draft')
      const preview=['name','email','topic','message'].map(k=>data.get(k)).join('\n')
      if(draft){
        draft.querySelector('p').textContent=preview
        draft.showModal()
      }else if(status)status.textContent=preview
    })
    return
  }
  form.addEventListener('submit',async e=>{
    e.preventDefault()
    if(submit)submit.disabled=true
    if(status){status.className='form-status';status.textContent='Gönderiliyor…'}
    const data=new FormData(form)
    const topic=String(data.get('topic')||'Genel')
    try{
      const body=new URLSearchParams(data).toString()
      const res=await fetch('/',{
        method:'POST',
        headers:{'Content-Type':'application/x-www-form-urlencoded'},
        body
      })
      if(!res.ok)throw new Error('HTTP '+res.status)
      form.reset()
      if(status){
        status.className='form-status is-ok'
        status.textContent='Mesajınız alındı! En kısa sürede info@pinsetmantar.com üzerinden dönüş yapacağız.'
      }
      trackSite('site_contact_submit',{topic})
    }catch{
      if(status){
        status.className='form-status is-err'
        status.textContent='Şu an form gönderilemedi. Doğrudan info@pinsetmantar.com adresine yazabilirsiniz.'
      }
    }finally{
      if(submit)submit.disabled=false
    }
  })
}

function initAvatarLoupe(){
  const targets=[]
  for(const card of document.querySelectorAll('.team-card')){
    const avatar=card.querySelector('.team-avatar')
    const img=avatar?.querySelector('img')
    const name=card.querySelector('h3')?.textContent?.trim()||''
    const role=card.querySelector('.role-tag')?.textContent?.trim()||''
    if(avatar&&img)targets.push({el:avatar,src:img.getAttribute('src'),name,role})
  }
  for(const wrap of document.querySelectorAll('.loupe-avatar-wrap')){
    const img=wrap.querySelector('img')
    if(img)targets.push({el:wrap,src:wrap.dataset.loupeSrc||img.getAttribute('src'),name:wrap.dataset.loupeName||'',role:wrap.dataset.loupeRole||''})
  }
  if(!targets.length)return

  const loupe=document.createElement('div')
  loupe.className='avatar-loupe'
  loupe.setAttribute('aria-hidden','true')
  loupe.innerHTML='<div class="avatar-loupe-lens"><img alt=""></div><div class="avatar-loupe-caption"><strong></strong><span></span></div>'
  document.body.append(loupe)
  const loupeImg=loupe.querySelector('img')
  const capName=loupe.querySelector('strong')
  const capRole=loupe.querySelector('span')

  let activeTarget=null
  let isOpen=false
  let openedByHoverAt=0

  const positionAt=(targetEl)=>{
    const r=targetEl.getBoundingClientRect()
    const isMob=innerWidth<640
    const lw=isMob?190:210
    const lh=isMob?244:264
    let left=r.left+r.width/2-lw/2
    left=Math.max(12,Math.min(innerWidth-lw-12,left))
    let top=r.top-lh-12
    if(top<12)top=Math.min(innerHeight-lh-12,r.bottom+12)
    loupe.style.left=Math.round(left)+'px'
    loupe.style.top=Math.round(top)+'px'
  }

  const openLoupe=(t)=>{
    if(!t)return
    activeTarget=t
    isOpen=true
    loupeImg.src=t.src
    loupeImg.alt=t.name+' piksel portre yakın görünüm'
    capName.textContent=t.name
    capRole.textContent=t.role
    positionAt(t.el)
    loupe.classList.add('is-open')
    const g=window.gsap
    if(g&&!reducedMotionQuery.matches&&!motionPaused){
      g.killTweensOf(loupe)
      g.fromTo(loupe,{scale:.74,opacity:0},{scale:1,opacity:1,duration:.24,ease:'back.out(1.7)',overwrite:true})
      g.set(loupeImg,{x:0,y:0})
    }else{
      loupe.style.opacity='1'
      loupe.style.transform='scale(1)'
      loupeImg.style.transform=''
    }
  }

  const closeLoupe=()=>{
    if(!isOpen)return
    isOpen=false
    activeTarget=null
    const g=window.gsap
    if(g&&!reducedMotionQuery.matches&&!motionPaused){
      g.killTweensOf(loupe)
      g.to(loupe,{scale:.84,opacity:0,duration:.16,ease:'power2.in',onComplete:()=>{
        if(!isOpen)loupe.classList.remove('is-open')
      }})
    }else{
      loupe.style.opacity='0'
      loupe.classList.remove('is-open')
    }
  }

  for(const t of targets){
    t.el.setAttribute('tabindex','0')
    t.el.setAttribute('role','button')
    t.el.setAttribute('aria-label',`${t.name} piksel portresini yakından incele`)
    t.el.addEventListener('pointerenter',e=>{
      if(e.pointerType==='mouse'){
        openedByHoverAt=performance.now()
        openLoupe(t)
      }
    })
    t.el.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||activeTarget!==t||!isOpen)return
      const r=t.el.getBoundingClientRect()
      const dx=Math.max(-1,Math.min(1,((e.clientX-r.left)/Math.max(1,r.width)-.5)*2))
      const dy=Math.max(-1,Math.min(1,((e.clientY-r.top)/Math.max(1,r.height)-.5)*2))
      const px=Math.round(-dx*10),py=Math.round(-dy*10)
      if(window.gsap&&!reducedMotionQuery.matches&&!motionPaused){
        window.gsap.to(loupeImg,{x:px,y:py,duration:.12,overwrite:true})
      }else{
        loupeImg.style.transform=`translate(${px}px,${py}px)`
      }
    })
    t.el.addEventListener('pointerleave',e=>{
      if(e.pointerType==='mouse'&&activeTarget===t)closeLoupe()
    })
    t.el.addEventListener('click',e=>{
      e.preventDefault()
      e.stopPropagation()
      if(isOpen&&activeTarget===t){
        if(performance.now()-openedByHoverAt>400)closeLoupe()
      }else{
        openedByHoverAt=0
        openLoupe(t)
      }
    })
    t.el.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault()
        if(isOpen&&activeTarget===t)closeLoupe()
        else openLoupe(t)
      }
    })
  }

  document.addEventListener('click',e=>{
    if(isOpen&&activeTarget&&!activeTarget.el.contains(e.target))closeLoupe()
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&isOpen)closeLoupe()
  })
  window.addEventListener('scroll',()=>{if(isOpen)closeLoupe()},{passive:true})
  window.addEventListener('resize',()=>{if(isOpen&&activeTarget)positionAt(activeTarget.el)})
}

if(!compactHome){
  initHeroStageTabs()
  initBrandColorVariants()
  initProductCatalog()
  initInstallTabs()
  initSceneGallery()
  const selectEmblem=()=>{if(location.hash==='#amblem')$('stage-tab-morph')?.click()}
  selectEmblem()
  window.addEventListener('hashchange',selectEmblem)
}
initContactForm()
initAvatarLoupe()
// Native scroll snap gives tall displays room to explore each whole landscape.
function initBesiktasExplorer(){
  const explorer=$('besiktas-explorer'),track=$('street-track')
  if(!explorer||!track)return
  const stops=[...track.children]
  const buttons=[...explorer.querySelectorAll('[data-street-idx]')]
  const label=$('street-label')
  let current=0,drag=null,frame=0
  let pseudoFs=false
  const isNativeFs=()=>document.fullscreenElement===explorer||document.webkitFullscreenElement===explorer
  const isFsActive=()=>isNativeFs()||pseudoFs

  function select(index){
    current=index
    const stop=stops[index]
    label.textContent=String(index+1).padStart(2,'0')+' / '+String(stops.length).padStart(2,'0')+' · '+stop.dataset.name
    buttons.forEach((button,i)=>{
      button.classList.toggle('is-active',index===i)
      if(index===i)button.setAttribute('aria-current','true')
      else button.removeAttribute('aria-current')
    })
    const tabs=$('street-tabs'),btn=buttons[index]
    if(tabs.scrollWidth>tabs.clientWidth)tabs.scrollLeft=btn.offsetLeft+(btn.offsetWidth-tabs.clientWidth)/2
  }
  function sync(){
    frame=0
    const w=stops[0].getBoundingClientRect().width
    if(!w)return
    const idx=Math.min(stops.length-1,Math.max(0,Math.floor((track.scrollLeft+track.clientWidth/2)/w)))
    if(idx!==current)select(idx)
    const range=track.scrollWidth-track.clientWidth
    track.parentElement.style.setProperty('--tour-position',Math.max(0,Math.min(1,track.scrollLeft/(range||1))))
  }
  function go(index,instant=false){
    const next=(index+stops.length)%stops.length
    const w=stops[0].getBoundingClientRect().width
    const left=w*next+(w-track.clientWidth)/2
    track.scrollTo({left,behavior:instant||reducedMotionQuery.matches||Math.abs(current-next)>1?'instant':'smooth'})
    select(next)
    if(!instant)trackSite('site_street_change',{street:stops[next].dataset.street})
  }
  track.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(sync)},{passive:true})
  buttons.forEach((button,i)=>button.addEventListener('click',()=>go(i)))
  $('street-prev').onclick=()=>go(current-1)
  $('street-next').onclick=()=>go(current+1)
  explorer.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return
    if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
    e.preventDefault()
    go(e.key==='Home'?0:e.key==='End'?stops.length-1:current+(e.key==='ArrowRight'?1:-1))
    if(buttons.includes(e.target))buttons[current].focus({preventScroll:true})
  })
  // Touch and trackpads use the browser's inertial scroll. Add grabbing for mice.
  track.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||e.button!==0)return
    drag={x:e.clientX,left:track.scrollLeft,id:e.pointerId,index:current}
    track.setPointerCapture(e.pointerId)
    track.classList.add('is-dragging')
  })
  track.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId)track.scrollLeft=drag.left+drag.x-e.clientX
  })
  track.addEventListener('lostpointercapture',()=>{
    if(!drag)return
    const delta=track.scrollLeft-drag.left
    const {index}=drag
    drag=null
    track.classList.remove('is-dragging')
    if(stops[0].offsetWidth<=track.clientWidth+1&&Math.abs(delta)>40)go(index+Math.sign(delta))
    else sync()
  })
  select(0)
  new ResizeObserver(()=>{if(track.clientWidth)go(current,true)}).observe(track)

  // Lazy Zero-Initial-Download Web Audio Loop (fetches ONLY on first click)
  const audioBtn=$('street-audio-btn')
  const audioLabel=audioBtn?.querySelector('.street-ctrl-label')
  let audioCtx=null
  let gainNode=null
  let srcNode=null
  let audioBuffer=null
  let htmlAudio=null
  let useHtmlFallback=false
  let audioOn=false
  let audioLoading=false
  let pausedByHidden=false

  const syncAudioUi=()=>{
    if(!audioBtn)return
    audioBtn.classList.toggle('is-playing',audioOn)
    audioBtn.setAttribute('aria-pressed',String(audioOn))
    audioBtn.setAttribute('aria-label',audioOn?'Sokak müziğini kapat':'Sokak müziğini aç')
    if(audioLabel)audioLabel.textContent=audioOn?'Sesi kapat':'Sesi aç'
  }

  const startBufferLoop=()=>{
    if(!audioCtx||!gainNode||!audioBuffer)return
    if(srcNode){try{srcNode.stop()}catch{} srcNode=null}
    const s=audioCtx.createBufferSource()
    s.buffer=audioBuffer
    s.loop=true
    s.connect(gainNode)
    const now=audioCtx.currentTime
    gainNode.gain.cancelScheduledValues(now)
    gainNode.gain.setValueAtTime(0.0001,now)
    gainNode.gain.linearRampToValueAtTime(0.42,now+0.55)
    s.start(0)
    srcNode=s
  }

  const stopBufferLoop=()=>{
    if(!audioCtx||!gainNode)return
    const now=audioCtx.currentTime
    gainNode.gain.cancelScheduledValues(now)
    gainNode.gain.setValueAtTime(gainNode.gain.value,now)
    gainNode.gain.linearRampToValueAtTime(0.0001,now+0.30)
    const oldSrc=srcNode
    srcNode=null
    if(oldSrc){setTimeout(()=>{try{oldSrc.stop()}catch{}},340)}
  }

  const loadAudioBuffer=async()=>{
    const urls=['/site/besiktas-sokak-loop.ogg','/site/besiktas-sokak-loop.mp3']
    for(const url of urls){
      try{
        const res=await fetch(url)
        if(!res.ok)continue
        const buf=await res.arrayBuffer()
        const decoded=await audioCtx.decodeAudioData(buf.slice(0))
        return decoded
      }catch{}
    }
    return null
  }

  const enableAudio=async()=>{
    if(audioLoading)return
    audioLoading=true
    try{
      const AC=window.AudioContext||window.webkitAudioContext
      if(AC&&!useHtmlFallback){
        if(!audioCtx){
          audioCtx=new AC()
          gainNode=audioCtx.createGain()
          gainNode.gain.value=0.0001
          gainNode.connect(audioCtx.destination)
        }
        if(audioCtx.state==='suspended')await audioCtx.resume()
        if(!audioBuffer)audioBuffer=await loadAudioBuffer()
        if(audioBuffer){
          audioOn=true
          startBufferLoop()
          syncAudioUi()
          trackSite('site_street_audio',{on:true,mode:'webaudio'})
          return
        }
        useHtmlFallback=true
      }
      if(!htmlAudio){
        htmlAudio=document.createElement('audio')
        htmlAudio.loop=true
        htmlAudio.preload='none'
        htmlAudio.src='/site/besiktas-sokak-loop.mp3'
        htmlAudio.volume=0.42
      }
      await htmlAudio.play()
      audioOn=true
      syncAudioUi()
      trackSite('site_street_audio',{on:true,mode:'html5'})
    }catch{
      audioOn=false
      syncAudioUi()
    }finally{
      audioLoading=false
    }
  }

  const disableAudio=()=>{
    audioOn=false
    pausedByHidden=false
    if(useHtmlFallback&&htmlAudio){htmlAudio.pause()}
    else stopBufferLoop()
    syncAudioUi()
    trackSite('site_street_audio',{on:false})
  }

  if(audioBtn){
    audioBtn.addEventListener('click',e=>{
      e.stopPropagation()
      if(audioOn)disableAudio()
      else enableAudio()
    })
  }

  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      if(audioOn){
        pausedByHidden=true
        if(useHtmlFallback&&htmlAudio)htmlAudio.pause()
        else stopBufferLoop()
      }
    }else if(pausedByHidden&&audioOn){
      pausedByHidden=false
      if(useHtmlFallback&&htmlAudio){htmlAudio.play().catch(()=>{})}
      else if(audioCtx&&audioBuffer){
        audioCtx.resume().then(()=>startBufferLoop()).catch(()=>{})
      }
    }
  })

  // Native Fullscreen with Pseudo-Fullscreen Fallback
  const fsBtn=$('street-fullscreen-btn')
  const fsLabel=fsBtn?.querySelector('.street-ctrl-label')
  const syncFsUi=()=>{
    const active=isFsActive()
    if(fsBtn){
      fsBtn.classList.toggle('is-fullscreen',active)
      fsBtn.setAttribute('aria-pressed',String(active))
      fsBtn.setAttribute('aria-label',active?'Tam ekrandan çık':'Galeriyi tam ekran aç')
    }
    if(fsLabel)fsLabel.textContent=active?'Çık':'Tam ekran'
    document.body.style.overflow=active?'hidden':''
    for(const asset of track.querySelectorAll('[sizes]')){
      asset.sizes=active?'max(100vw, 178vh)':'(max-width: 899px) 125vw, 720px'
    }
    requestAnimationFrame(()=>go(current,true))
  }

  const mount=document.createComment('street gallery')
  const exitFs=async()=>{
    if(isNativeFs()){
      try{
        if(document.exitFullscreen)await document.exitFullscreen()
        else if(document.webkitExitFullscreen)document.webkitExitFullscreen()
      }catch{}
    }
    if(pseudoFs){
      pseudoFs=false
      explorer.classList.remove('is-pseudo-fullscreen')
      mount.replaceWith(explorer)
      fsBtn.focus({preventScroll:true})
    }
    syncFsUi()
  }

  const enterFs=async()=>{
    if(explorer.requestFullscreen){
      try{
        await explorer.requestFullscreen()
        syncFsUi()
        trackSite('site_street_fullscreen',{on:true,mode:'native'})
        return
      }catch{}
    }else if(explorer.webkitRequestFullscreen){
      try{
        explorer.webkitRequestFullscreen()
        syncFsUi()
        trackSite('site_street_fullscreen',{on:true,mode:'webkit'})
        return
      }catch{}
    }
    pseudoFs=true
    explorer.before(mount)
    document.body.append(explorer)
    explorer.classList.add('is-pseudo-fullscreen')
    fsBtn.focus({preventScroll:true})
    syncFsUi()
    trackSite('site_street_fullscreen',{on:true,mode:'pseudo'})
  }

  if(fsBtn){
    fsBtn.addEventListener('click',e=>{
      e.stopPropagation()
      if(isNativeFs()||pseudoFs)exitFs()
      else enterFs()
    })
  }
  document.addEventListener('fullscreenchange',syncFsUi)
  document.addEventListener('webkitfullscreenchange',syncFsUi)
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&pseudoFs)exitFs()
  })
}

initBesiktasExplorer()
if(!compactHome){
  initCrossPageTransitions()
  runPinsetIntro()
}

if(pages[section]){
  for(const hid of ['hero','marka-hikayesi','urunler','yol-haritasi','ekip','sosyal','oyun','mobile-sticky-cta']){
    const node=$(hid)
    if(node)node.hidden=true
  }
  $('eyebrow').textContent='Pinset Mantar'
  $('heading').textContent=pages[section]
  $('all').textContent=id?'Tüm yazılar ↗':'Ana sayfa ↗'
  $('all').href=id?'/'+section+'/':'/'
  document.title=pages[section]+' · Pinset Mantar'
  const currentLink=document.querySelector('nav a[href="/'+section+'/"]')
  if(currentLink)currentLink.setAttribute('aria-current','page')
  if(id)trackSite('site_journal_open',{section,post_id:id})
}else if($('hero')){
  filaments()
  if(!compactHome){
    initStickyPlay()
    // Optional animations must never hold up navigation or dialog controls.
    if(window.gsap&&window.ScrollTrigger)initMotion()
    else window.addEventListener('load',initMotion,{once:true})
  }
}

function item(parent,tag,text,className){
  const node=document.createElement(tag)
  if(text)node.textContent=text
  if(className)node.className=className
  parent.append(node)
  return node
}
function safeHref(raw){
  if(typeof raw!=='string')return ''
  const value=raw.trim()
  if(value.startsWith('/'))return value
  try{
    const parsed=new URL(value)
    return parsed.protocol==='https:'?parsed.toString():''
  }catch{return ''}
}
function makeIcon(svgBody){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  svg.innerHTML=svgBody
  return svg
}

function hydrateFooterSocial(profiles){
  const list=Array.isArray(profiles)?profiles:[]
  for(const link of document.querySelectorAll('[data-social-link]')){
    const platform=link.dataset.socialLink
    const match=list.find(p=>p.platform===platform)
    const url=safeHref(match?.profile_url)
    if(url){
      link.href=url
      link.target='_blank'
      link.rel='noopener noreferrer'
      link.hidden=false
    }else if(platform==='x'){
      link.hidden=true
    }
    if(!link.dataset.trackedSocial){
      link.dataset.trackedSocial='1'
      link.addEventListener('click',()=>trackSite('site_social_click',{platform,target_type:'footer'}))
    }
  }
}

function renderSocial(profiles,socialPosts){
  hydrateFooterSocial(profiles)
  const profileBox=$('social-profiles')
  const highlightBox=$('social-highlights')
  if(!profileBox||!highlightBox)return
  profileBox.replaceChildren()
  const activeProfiles=Array.isArray(profiles)&&profiles.length?profiles:FALLBACK_PROFILES
  for(const profile of activeProfiles){
    const meta=PLATFORM_META[profile.platform]
    if(!meta)continue
    const url=safeHref(profile.profile_url)
    const card=item(profileBox,url?'a':'div','','social-card')
    if(url){
      card.href=url
      card.target='_blank'
      card.rel='noopener noreferrer'
      card.addEventListener('click',()=>trackSite('site_social_click',{platform:profile.platform,target_type:'profile_card'}))
    }
    const head=item(card,'div','','social-card-head')
    const iconWrap=item(head,'span','','social-icon')
    iconWrap.append(makeIcon(meta.svg))
    item(head,'span',profile.handle||(profile.platform==='youtube'?'Pinset Mantar':'@pinset.mantar'),'social-handle')
    item(card,'h3',meta.label)
    item(card,'p',profile.tagline||meta.tagline)
    item(card,'span',url?'Profili aç ↗':'Yakında bağlanıyor',url?'social-action':'social-action muted-state')
  }

  highlightBox.replaceChildren()
  const list=Array.isArray(socialPosts)&&socialPosts.length?socialPosts:FALLBACK_HIGHLIGHTS
  for(const post of list.slice(0,6)){
    const card=item(highlightBox,'div','','highlight-card')
    const top=item(card,'div','','highlight-meta')
    item(top,'span',post.pillar||'Pinset')
    item(top,'span',POST_PLATFORM_LABELS[post.platform]||'Paylaşım')
    item(card,'h3',post.title)
    if(post.hook)item(card,'div',post.hook,'highlight-hook')
    if(post.caption)item(card,'p',post.caption)
    const rawTarget=safeHref(post.live_url||post.href||post.utm_url||'/game/?from=site')
    const target=rawTarget.startsWith('/game/')?enrichGameHref(rawTarget):rawTarget
    if(target){
      const link=item(card,'a',post.cta||(post.live_url?'Paylaşımı gör ↗':'Oyunda keşfet ↗'),'more')
      link.href=target
      if(target.startsWith('https://')){
        link.target='_blank'
        link.rel='noopener noreferrer'
      }
      link.addEventListener('click',()=>trackSite('site_social_click',{platform:post.platform||'pinset',target_type:'highlight_card'}))
    }
  }
}

function renderPosts(rows){
  for(const key of Object.keys(pages)){
    const navLink=document.querySelector('nav a[href="/'+key+'/"]')
    if(navLink)navLink.hidden=key!=='gunluk'&&!rows.some(p=>p.section===key)
  }
  const feedEl=$('feed')
  if(!feedEl)return
  feedEl.replaceChildren()
  const list=rows.filter(p=>p.section===(section||'gunluk')&&(!id||id===p.id))
  if(!list.length)$('message').textContent='Bu bölümde henüz bir yazı yok.'
  else $('message').textContent=''
  for(const p of list.slice(0,section?undefined:3)){
    const a=item(feedEl,'article'), dest='/'+p.section+'/?yazi='+p.id
    const cover=item(a,'div'), body=item(a,'div')
    if(id){a.className='full';document.title=p.title+' · Pinset Mantar'}
    function image(parent,key){
      const img=item(parent,'img')
      img.src='/.netlify/functions/pinset-feed?image='+key
      img.loading='lazy';img.alt=p.title
    }
    if(p.photos.length&&!id)image(cover,p.photos[0])
    item(cover,'small',new Date(p.date+'T12:00:00').toLocaleDateString('tr-TR',{dateStyle:'long'}))
    item(body,'div',p.category,'kicker')
    const titleLink=item(item(body,'h3'),'a',p.title)
    titleLink.href=dest
    titleLink.addEventListener('click',()=>trackSite('site_journal_open',{section:p.section,post_id:p.id}))
    if(id&&p.photos.length)image(body,p.photos[0])
    const firstPara=p.body.split('\n')[0]
    item(body,'p',id?p.body:firstPara.slice(0,230)+(firstPara.length>230?'…':''))
    if(id)p.photos.slice(1).forEach(k=>image(body,k))
    else {
      const link=item(body,'a','Devamını oku ↗','more')
      link.href=dest
      link.addEventListener('click',()=>trackSite('site_journal_open',{section:p.section,post_id:p.id}))
    }
  }
  if(window.ScrollTrigger)window.ScrollTrigger.refresh()
}

wireAttributionLinks()
if($('social-profiles'))renderSocial(FALLBACK_PROFILES,FALLBACK_HIGHLIGHTS)
else hydrateFooterSocial(FALLBACK_PROFILES)

if($('feed')||$('social-profiles')||$('last-entry')){
  const endpoint=section?'/.netlify/functions/pinset-feed':'/.netlify/functions/pinset-feed?bundle=1'
  fetch(endpoint).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
    const rows=Array.isArray(data)?data:(data.posts||[])
    const journal=$('last-entry')
    if(journal){
      const newest=rows.find(p=>p.section==='gunluk'&&p.id&&p.title)
      if(!newest)return
      journal.href='/gunluk/?yazi='+encodeURIComponent(newest.id)
      journal.replaceChildren()
      item(journal,'span',new Date(newest.date+'T12:00:00').toLocaleDateString('tr-TR',{dateStyle:'long'}))
      journal.append(newest.title+' ↗')
      journal.addEventListener('click',()=>trackSite('site_journal_open',{section:'gunluk',post_id:newest.id}))
      return
    }
    renderPosts(rows)
    if(!Array.isArray(data))renderSocial(data.profiles,data.socialPosts)
  }).catch(()=>{
    if($('message'))$('message').textContent='Günlük şu anda yüklenemedi. Lütfen tekrar deneyin.'
  })
}

// 60fps bioluminescent mycelium network, travelling energy pulses, floating spores & pointer constellation.
function filaments(){
  const c=document.querySelector('#hero canvas'), hero=$('hero')
  if(!c||!hero)return
  const ctx=c.getContext('2d')
  let paths=[],pulses=[],spores=[],w=0,h=0,mx=-999,my=-999,frame=0,lastT=0,simT=0,active=true
  function makeSpores(count){
    return Array.from({length:count},(_,i)=>({
      x:Math.random()*w,
      y:Math.random()*h,
      r:1.1+Math.random()*2.3,
      vx:(Math.random()-.5)*14,
      vy:-12-Math.random()*20,
      phase:i*.85+Math.random()*3,
      alpha:.24+Math.random()*.42,
      tone:Math.random()<.68?'gold':'sage'
    }))
  }
  function makePulses(branchList,count){
    if(!branchList.length)return []
    return Array.from({length:count},(_,i)=>({
      branchIdx:(i*3)%branchList.length,
      t:Math.random(),
      speed:.18+Math.random()*.22,
      size:1.8+Math.random()*1.8,
      tail:.10+Math.random()*.10
    }))
  }
  function resize(){
    const r=c.getBoundingClientRect(), f=hero.querySelector('figure')?.getBoundingClientRect()
    if(!r.width||!r.height)return
    w=r.width;h=r.height
    const d=Math.min(devicePixelRatio||1,2)
    c.width=Math.round(w*d);c.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0)
    paths=[]
    let seed=38
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
    function grow(x,y,a,n,depth){
      const p=new Path2D();p.moveTo(x,y)
      const pts=[[x,y]]
      for(let i=0;i<n;i++){
        a+=(rnd()-.5)*.48
        x+=Math.cos(a)*12;y+=Math.sin(a)*12
        p.lineTo(x,y)
        pts.push([x,y])
        if(depth&&i%9===4)grow(x,y,a+(rnd()<.5?1:-1)*(.45+rnd()),Math.ceil(n*.35),depth-1)
        if(x<-20||y<-20||x>w+20||y>h+20)break
      }
      paths.push({p,pts,x,y,depth,phase:rnd()*6.28})
    }
    const rx=f?(f.left-r.left+f.width*.42):w*.72
    const ry=f?(f.top-r.top+f.height*.78):h*.62
    const count=w<640?14:24
    for(let j=0;j<count;j++)grow(rx,ry,j*(6.28/count),Math.ceil(w/13),2)
    const longBranches=paths.filter(b=>b.pts.length>=12)
    pulses=makePulses(longBranches.length?longBranches:paths,w<640?12:20)
    spores=makeSpores(w<640?30:50)
    draw(simT,0)
  }
  function samplePoint(pts,u){
    const clamped=Math.max(0,Math.min(1,u))
    const pos=clamped*(pts.length-1)
    const i=Math.floor(pos)
    const j=Math.min(pts.length-1,i+1)
    const k=pos-i
    return [pts[i][0]+(pts[j][0]-pts[i][0])*k,pts[i][1]+(pts[j][1]-pts[i][1])*k]
  }
  function draw(timeSec,dtSec){
    ctx.clearRect(0,0,w,h)
    const light=root.dataset.theme==='light'
    const branchColor=light?'#7a5422':'#f5bf7b'
    const sageColor=light?'#3d6644':'#96cc78'
    const linkColor=light?'rgba(138,75,8,':'rgba(245,191,123,'
    const pulseSource=paths.filter(b=>b.pts.length>=12)
    const activeBranches=pulseSource.length?pulseSource:paths

    // 1. Mycelium branches
    ctx.strokeStyle=ctx.fillStyle=branchColor
    for(const {p,x,y,depth,phase} of paths){
      const glow=Math.max(0,1-Math.hypot(mx-x,my-y)/180)
      ctx.globalAlpha=(light?.10:.11)+(.05*Math.sin(timeSec*.95+phase)+glow*.30)
      ctx.globalAlpha*=x<w*.42?.58:1
      ctx.lineWidth=.58+depth*.28
      ctx.stroke(p)
      ctx.globalAlpha=Math.min(.75,ctx.globalAlpha*2.6)
      ctx.beginPath();ctx.arc(x,y,1.0+depth*.45,0,6.283);ctx.fill()
    }

    // 2. Travelling amber energy pulses along branches
    for(const pulse of pulses){
      pulse.t+=pulse.speed*dtSec
      if(pulse.t>1.08){
        pulse.t=-0.06
        pulse.branchIdx=(pulse.branchIdx+5)%activeBranches.length
      }
      const b=activeBranches[pulse.branchIdx]
      if(!b||b.pts.length<3)continue
      if(pulse.t>0&&pulse.t<1){
        const head=samplePoint(b.pts,pulse.t)
        const mid=samplePoint(b.pts,Math.max(0,pulse.t-pulse.tail*.5))
        const tail=samplePoint(b.pts,Math.max(0,pulse.t-pulse.tail))
        const fade=Math.sin(pulse.t*Math.PI)
        const grad=ctx.createLinearGradient(tail[0],tail[1],head[0],head[1])
        grad.addColorStop(0,'rgba(245,191,123,0)')
        grad.addColorStop(1,light?'rgba(138,75,8,0.85)':'rgba(255,232,184,0.95)')
        ctx.globalAlpha=fade*(light?.55:.82)
        ctx.strokeStyle=grad
        ctx.lineWidth=1.8
        ctx.beginPath()
        ctx.moveTo(tail[0],tail[1])
        ctx.lineTo(mid[0],mid[1])
        ctx.lineTo(head[0],head[1])
        ctx.stroke()

        const halo=ctx.createRadialGradient(head[0],head[1],0,head[0],head[1],pulse.size*4.5)
        halo.addColorStop(0,light?'rgba(138,75,8,0.65)':'rgba(255,245,223,0.92)')
        halo.addColorStop(0.35,light?'rgba(184,122,42,0.28)':'rgba(245,191,123,0.38)')
        halo.addColorStop(1,'rgba(245,191,123,0)')
        ctx.fillStyle=halo
        ctx.beginPath()
        ctx.arc(head[0],head[1],pulse.size*4.5,0,6.283)
        ctx.fill()
      }
    }

    // 3. Drifting luminous spore field + interactive pointer constellation links
    const pointerActive=mx>-100&&my>-100
    for(const sp of spores){
      sp.x+=(sp.vx+Math.sin(timeSec*.9+sp.phase)*10)*dtSec
      sp.y+=sp.vy*dtSec
      if(sp.y<-14){sp.y=h+14;sp.x=Math.random()*w}
      if(sp.x<-14)sp.x=w+14
      if(sp.x>w+14)sp.x=-14
      const dist=pointerActive?Math.hypot(mx-sp.x,my-sp.y):9999
      const near=dist<175?1-dist/175:0
      const twinkle=.68+.32*Math.sin(timeSec*2.1+sp.phase)
      const radius=sp.r*(1+near*.55)
      const alpha=Math.min(.95,(sp.alpha*twinkle+near*.38)*(light?.78:1))

      if(near>0.04){
        ctx.strokeStyle=linkColor+(near*(light?.26:.38)).toFixed(3)+')'
        ctx.lineWidth=.85
        ctx.globalAlpha=1
        ctx.beginPath()
        ctx.moveTo(sp.x,sp.y)
        ctx.lineTo(mx,my)
        ctx.stroke()
      }

      ctx.globalAlpha=alpha*.45
      ctx.fillStyle=sp.tone==='gold'?branchColor:sageColor
      ctx.beginPath()
      ctx.arc(sp.x,sp.y,radius*2.6,0,6.283)
      ctx.fill()

      ctx.globalAlpha=alpha
      ctx.fillStyle=light?(sp.tone==='gold'?'#8a4b08':'#2d5935'):(sp.tone==='gold'?'#fff1cc':'#c9eeb5')
      ctx.beginPath()
      ctx.arc(sp.x,sp.y,radius,0,6.283)
      ctx.fill()
    }
    ctx.globalAlpha=1
  }
  function loop(t){
    if(!lastT)lastT=t
    const dtMs=Math.min(50,Math.max(0,t-lastT))
    lastT=t
    simT+=dtMs/1000
    draw(simT,dtMs/1000)
    frame=requestAnimationFrame(loop)
  }
  function refresh(){
    cancelAnimationFrame(frame)
    lastT=0
    hero.classList.toggle('hero-paused',Boolean(motionPaused))
    const btn=$('motion')
    if(btn){
      const label=motionPaused?'Hareketi başlat':'Hareketi durdur'
      btn.title=label;btn.setAttribute('aria-label',label)
      const path=btn.querySelector('path')
      if(path)path.setAttribute('d',motionPaused?'M8 5l10 7-10 7Z':'M9 6v12M15 6v12')
    }
    if(!motionPaused&&active&&!document.hidden)frame=requestAnimationFrame(loop)
  }
  hero.addEventListener('pointermove',e=>{const b=c.getBoundingClientRect();mx=e.clientX-b.left;my=e.clientY-b.top})
  hero.addEventListener('pointerleave',()=>{mx=-999;my=-999})
  if($('motion')){
    $('motion').onclick=()=>{
      motionPaused=!motionPaused
      if(window.gsap)window.gsap.globalTimeline.paused(motionPaused)
      refresh()
    }
  }
  new ResizeObserver(resize).observe(hero)
  new IntersectionObserver(([entry])=>{active=entry.isIntersecting;refresh()}).observe(hero)
  document.addEventListener('visibilitychange',refresh)
  refresh()
}

// GSAP 3.12.7 + ScrollTrigger responsive motion system (GPU-only, reduced-motion safe)
function initMotion(){
  const g=window.gsap, st=window.ScrollTrigger
  if(!g||!st)return
  g.registerPlugin(st)
  const mm=g.matchMedia()
  mm.add({
    motion:'(prefers-reduced-motion: no-preference)',
    isMobile:'(max-width: 899px)',
    isDesktop:'(min-width: 900px)'
  },ctx=>{
    const {motion,isMobile}=ctx.conditions
    if(!motion)return

    // Top reading progress indicator
    const bar=document.querySelector('.scroll-progress')
    if(bar){
      g.to(bar,{
        scaleX:1,
        ease:'none',
        scrollTrigger:{trigger:document.body,start:'top top',end:'bottom bottom',scrub:.25}
      })
    }

    // Editorial Hero staggered entrance
    const heroEls=document.querySelectorAll('#hero .hero-anim')
    if(heroEls.length){
      g.from(heroEls,{
        y:22,
        opacity:0,
        duration:.68,
        stagger:.08,
        ease:'power3.out',
        clearProps:'transform,opacity'
      })
    }

    // Dual-Stage Hero entrance & subtle parallax
    const crestStage=document.querySelector('.hero-stage-viewport')
    if(crestStage){
      g.from(crestStage,{
        scale:.97,
        y:18,
        opacity:0,
        duration:.72,
        ease:'power3.out',
        clearProps:'transform,opacity'
      })
      g.to(crestStage,{
        yPercent:isMobile?-4:-6,
        ease:'none',
        scrollTrigger:{trigger:'#hero',start:'top top',end:'bottom top',scrub:1}
      })
    }

    // Roadmap animated timeline spine + staggered milestones
    const roadmapWrap=document.querySelector('.roadmap-wrap')
    const timelineFill=document.querySelector('.timeline-fill')
    const milestones=document.querySelectorAll('#yol-haritasi .milestone')
    if(roadmapWrap&&timelineFill){
      if(isMobile){
        g.fromTo(timelineFill,{scaleY:0},{
          scaleY:1,
          ease:'none',
          scrollTrigger:{trigger:roadmapWrap,start:'top 76%',end:'bottom 62%',scrub:.4}
        })
      }else{
        g.fromTo(timelineFill,{scaleX:0},{
          scaleX:1,
          ease:'none',
          scrollTrigger:{trigger:roadmapWrap,start:'top 82%',end:'top 32%',scrub:.4}
        })
      }
    }
    if(milestones.length){
      g.from(milestones,{
        x:isMobile?18:0,
        y:isMobile?0:28,
        opacity:0,
        duration:.64,
        stagger:.1,
        ease:'power3.out',
        clearProps:'transform,opacity',
        scrollTrigger:{trigger:'#yol-haritasi .roadmap-grid',start:'top 84%',once:true}
      })
    }

    // Scroll-reveal batch for team cards, identity strip, poll, game feature, gallery
    const reveals=document.querySelectorAll('.scroll-reveal')
    if(reveals.length){
      g.set(reveals,{y:24,opacity:0})
      st.batch('.scroll-reveal',{
        start:'top 90%',
        once:true,
        onEnter:batch=>g.to(batch,{
          y:0,
          opacity:1,
          duration:.65,
          stagger:.08,
          ease:'power3.out',
          overwrite:true,
          clearProps:'transform,opacity'
        })
      })
    }

    // Team pixel avatars hover & mobile touch micro-bounce
    for(const card of document.querySelectorAll('.team-card')){
      const pic=card.querySelector('.team-avatar img')
      if(!pic)continue
      const hop=()=>{
        if(motionPaused)return
        g.fromTo(pic,{y:0,scale:1},{y:-7,scale:1.06,duration:.2,ease:'power2.out',yoyo:true,repeat:1,overwrite:true})
      }
      card.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hop()})
      card.addEventListener('pointerdown',hop)
    }

    if(motionPaused)g.globalTimeline.paused(true)
  })
}

const $=id=>document.getElementById(id), root=document.documentElement
const pages={gunluk:'Kuruluş günlüğü',uretim:'Üretim',urunler:'Ürünlerimiz',tesisimiz:'Tesisimiz'}
const section=location.pathname.split('/')[1], id=new URLSearchParams(location.search).get('yazi')
const ATTR_KEY='pinset.attribution.v1'
const ATTR_PARAMS=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','ttclid','gclid']
const reducedMotionQuery=matchMedia('(prefers-reduced-motion: reduce)')
let motionPaused=reducedMotionQuery.matches
let drawerOpen=false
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
  instagram:{label:'Instagram',tagline:'Günlük atölye kayıtları, Reels ve karusel notları',svg:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".7" fill="currentColor"/>'},
  tiktok:{label:'TikTok',tagline:'Hızlı pinleme anları ve oyun vs gerçek videoları',svg:'<path d="M14 4v9.5a3.5 3.5 0 1 1-3-3.46M14 4c.8 2.4 2.7 3.8 5 4"/>'},
  youtube:{label:'YouTube Shorts',tagline:'Shorts serisi, kuruluş vlogları ve mantar bilimi',svg:'<rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><path d="M10 9.5l5 2.5-5 2.5z" fill="currentColor" stroke="none"/>'},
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
  {platform:'instagram',handle:'@pinset.mantar',profile_url:'https://www.instagram.com/pinset.mantar/',bio_link:'https://pinsetmantar.com/game/?utm_source=instagram&utm_medium=bio&utm_campaign=profil',tagline:'Beşiktaş’ta tesis arayışı, Sezon 1 mini dizisi ve Reels notları'},
  {platform:'tiktok',handle:'@pinset.mantar',profile_url:'https://www.tiktok.com/@pinset.mantar',bio_link:'https://pinsetmantar.com/game/?utm_source=tiktok&utm_medium=bio&utm_campaign=profil',tagline:'Tesis yeri hazırlığı, oyun vs gerçek ve 30 saniyede mantar bilimi'},
  {platform:'youtube',handle:'Pinset Mantar',profile_url:'https://www.youtube.com/channel/UC4FJ3IXzpO-1_ZOP7TckNVg',bio_link:'https://pinsetmantar.com/game/?utm_source=youtube&utm_medium=bio&utm_campaign=profil',tagline:'Beşiktaş Mantar Savaşları, Shorts ve pratik mantar bilimi'}
]
const FALLBACK_HIGHLIGHTS=[
  {pillar:'Mini Dizi · Sezon 1',platform:'instagram_reels',title:'Beşiktaş Mantar Savaşları — Bölüm 1',hook:'“Kral Rıfkı kapıya dayandı, 4 arkadaş geri adım atmadı.”',caption:'Tesis açıldı: Can, Doğa, Doğaç, Sude ve mentor Raisa Hoca’nın ilk bölümü Instagram Reels’te yayında.',href:'https://www.instagram.com/reel/DhLEk2mACxA/',cta:'Bölüm 1’i izle ↗'},
  {pillar:'Oyun vs Gerçek',platform:'tiktok',title:'Oyundaki atölye, gerçekteki plan',hook:'“Oyundaki iklim dengesi gerçek tesiste nasıl kuruluyor?”',caption:'Gerçek tesis hazırlığımızı ve PİNSET: Mushroom Empire içindeki piksel karşılıklarını yan yana izleyin.',href:'/game/?from=site',cta:'Oyunu dene ↗'},
  {pillar:'Mantar Bilimi',platform:'youtube_shorts',title:'30 saniyede pinset notları',hook:'“İstiridye mantarı neden bir anda salkım verir?”',caption:'İstiridye ve aslan yelesi türlerinin şaşırtıcı büyüme ritmini sade bir dille anlatan kısa videolar.',href:'/intro/',cta:'Tanıtım filmi ↗'}
]

function ensureBackdrop(){
  let bd=$('nav-backdrop')
  if(!bd){
    bd=document.createElement('div')
    bd.id='nav-backdrop'
    bd.className='nav-backdrop'
    bd.setAttribute('aria-hidden','true')
    document.body.prepend(bd)
  }
  return bd
}

function setStickyBarState(show){
  const bar=$('mobile-sticky-cta')
  if(!bar)return
  const shouldShow=Boolean(show&&!drawerOpen&&matchMedia('(max-width: 899px)').matches)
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

function initDrawer(){
  const nav=$('nav'), toggle=$('toggle'), closeBtn=$('drawer-close'), header=document.querySelector('header'), backdrop=ensureBackdrop()
  if(!nav||!toggle)return
  const mobileMq=matchMedia('(max-width: 899px)')

  function setDrawer(on,returnFocus=false){
    if(!mobileMq.matches&&on)return
    drawerOpen=Boolean(on)
    toggle.setAttribute('aria-expanded',String(drawerOpen))
    toggle.setAttribute('aria-label',drawerOpen?'Menüyü kapat':'Menüyü aç')
    document.body.classList.toggle('drawer-open',drawerOpen)
    if(header)header.classList.toggle('drawer-open',drawerOpen)
    if(drawerOpen)setStickyBarState(false)

    const g=window.gsap
    const items=nav.querySelectorAll('.nav-links a:not([hidden]), .drawer-foot')
    const animate=Boolean(g&&!reducedMotionQuery.matches&&!motionPaused)

    if(drawerOpen){
      nav.classList.add('open')
      backdrop.classList.add('is-open')
      if(animate){
        g.killTweensOf([nav,backdrop,items])
        g.fromTo(backdrop,{opacity:0},{opacity:1,duration:.24,ease:'power2.out'})
        g.fromTo(nav,{xPercent:104,x:0},{xPercent:0,x:0,duration:.34,ease:'power3.out'})
        if(items.length){
          g.fromTo(items,{x:24,opacity:0},{x:0,opacity:1,duration:.32,stagger:.05,delay:.08,ease:'power3.out',clearProps:'transform,opacity'})
        }
      }else{
        backdrop.style.opacity='1'
        nav.style.transform='translateX(0%)'
      }
      if(closeBtn)setTimeout(()=>closeBtn.focus({preventScroll:true}),60)
    }else{
      if(animate){
        g.killTweensOf([nav,backdrop,items])
        g.to(backdrop,{opacity:0,duration:.22,ease:'power2.in',onComplete:()=>{
          if(!drawerOpen)backdrop.classList.remove('is-open')
        }})
        g.to(nav,{xPercent:104,x:0,duration:.26,ease:'power2.in',onComplete:()=>{
          if(!drawerOpen){
            nav.classList.remove('open')
            nav.style.transform=''
          }
        }})
      }else{
        backdrop.style.opacity='0'
        backdrop.classList.remove('is-open')
        nav.classList.remove('open')
        nav.style.transform=''
      }
      if(returnFocus)toggle.focus({preventScroll:true})
    }
  }

  toggle.addEventListener('click',()=>setDrawer(!drawerOpen))
  if(closeBtn)closeBtn.addEventListener('click',()=>setDrawer(false,true))
  backdrop.addEventListener('click',()=>setDrawer(false,true))
  nav.addEventListener('click',e=>{
    if(e.target.closest('a'))setDrawer(false)
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&drawerOpen)setDrawer(false,true)
  })
  mobileMq.addEventListener('change',e=>{
    if(!e.matches){
      drawerOpen=false
      document.body.classList.remove('drawer-open')
      if(header)header.classList.remove('drawer-open')
      nav.classList.remove('open')
      nav.style.transform=''
      backdrop.classList.remove('is-open')
      backdrop.style.opacity=''
      toggle.setAttribute('aria-expanded','false')
      setStickyBarState(false)
      if(window.gsap)window.gsap.set(nav,{clearProps:'transform'})
    }
  })
}

function initHeaderScroll(){
  const header=document.querySelector('header')
  if(!header)return
  const sync=()=>header.classList.toggle('is-scrolled',window.scrollY>16)
  sync()
  window.addEventListener('scroll',sync,{passive:true})
}

function theme(light){
  root.dataset.theme=light?'light':'dark'
  const metaScheme=document.querySelector('meta[name="color-scheme"]')
  if(metaScheme)metaScheme.content=light?'light dark':'dark light'
  const metaTheme=document.querySelector('meta[name="theme-color"]')
  if(metaTheme)metaTheme.content=light?'#faf6e9':'#0e2922'
  const btn=$('theme')
  if(btn){
    btn.setAttribute('aria-label',light?'Koyu temaya geç':'Açık temaya geç')
    btn.setAttribute('aria-pressed',String(light))
    const svg=btn.querySelector('svg')
    if(svg)svg.style.transform=light?'rotate(24deg)':''
  }
}
theme(root.dataset.theme==='light')
if($('theme')){
  $('theme').onclick=()=>{
    theme(root.dataset.theme!=='light')
    try{localStorage.setItem('pinset.theme',root.dataset.theme)}catch{}
  }
}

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

function initSceneGallery(){
  const gallery=$('scene-gallery')
  const dotsWrap=$('gallery-dots')
  const counter=$('gallery-counter')
  if(!gallery||!dotsWrap)return
  const slides=[...gallery.querySelectorAll('.scene-shot')]
  const dots=[...dotsWrap.querySelectorAll('.gallery-dot')]
  if(!slides.length)return

  function setActive(index){
    dots.forEach((d,i)=>{
      const on=i===index
      d.classList.toggle('is-active',on)
      d.setAttribute('aria-selected',String(on))
      d.setAttribute('aria-current',String(on))
    })
    if(counter)counter.textContent=(index+1)+' / '+slides.length
  }

  dots.forEach((dot,idx)=>{
    dot.addEventListener('click',()=>{
      const target=slides[idx]
      if(!target)return
      target.scrollIntoView({behavior:reducedMotionQuery.matches?'auto':'smooth',inline:'center',block:'nearest'})
      setActive(idx)
    })
  })

  if('IntersectionObserver' in window){
    const io=new IntersectionObserver(entries=>{
      let best=null
      for(const entry of entries){
        if(entry.isIntersecting&&(!best||entry.intersectionRatio>best.intersectionRatio)){
          best=entry
        }
      }
      if(best){
        const idx=Number(best.target.dataset.slide||0)
        setActive(idx)
      }
    },{root:gallery,threshold:[.55,.75]})
    slides.forEach(s=>io.observe(s))
  }
}

initDrawer()
initHeaderScroll()
initInstallTabs()
initSceneGallery()

if(pages[section]){
  for(const hid of ['hero','yol-haritasi','ekip','sosyal','oyun','mobile-sticky-cta']){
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
  initMotion()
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

if($('feed')||$('social-profiles')){
  const endpoint=section?'/.netlify/functions/pinset-feed':'/.netlify/functions/pinset-feed?bundle=1'
  fetch(endpoint).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
    const rows=Array.isArray(data)?data:(data.posts||[])
    renderPosts(rows)
    if(!Array.isArray(data))renderSocial(data.profiles,data.socialPosts)
  }).catch(()=>{
    if($('message'))$('message').textContent='Günlük şu anda yüklenemedi. Lütfen tekrar deneyin.'
  })
}

// Grow the filaments from the illustrated root, using a stable shape across frames.
function filaments(){
  const c=document.querySelector('#hero canvas'), hero=$('hero')
  if(!c||!hero)return
  const ctx=c.getContext('2d')
  let paths=[],w,h,mx=-500,my=0,frame,active=true
  function resize(){
    const r=c.getBoundingClientRect(), f=hero.querySelector('figure')?.getBoundingClientRect()
    if(!f||!r.width||!r.height)return
    w=r.width;h=r.height
    const d=Math.min(devicePixelRatio||1,2)
    c.width=w*d;c.height=h*d;ctx.setTransform(d,0,0,d,0,0)
    paths=[]
    let seed=38
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
    function grow(x,y,a,n,depth){
      const p=new Path2D();p.moveTo(x,y)
      for(let i=0;i<n;i++){
        a+=(rnd()-.5)*.48
        x+=Math.cos(a)*11;y+=Math.sin(a)*11
        p.lineTo(x,y)
        if(depth&&i%9===4)grow(x,y,a+(rnd()<.5?1:-1)*(.45+rnd()),Math.ceil(n*.33),depth-1)
        if(x<0||y<0||x>w||y>h)break
      }
      paths.push({p,x,y,depth,phase:rnd()*6})
    }
    const count=w<640?14:23
    for(let j=0;j<count;j++)grow(f.left-r.left+f.width*.38,f.top-r.top+f.height*.82,j*(6.28/count),Math.ceil(w/13),2)
    draw(0)
  }
  function draw(time){
    ctx.clearRect(0,0,w,h)
    const light=root.dataset.theme==='light'
    ctx.strokeStyle=ctx.fillStyle=light?'#755328':'#f9c483'
    for(const {p,x,y,depth,phase} of paths){
      const glow=Math.max(0,1-Math.hypot(mx-x,my-y)/160)
      ctx.globalAlpha=(.095+.045*Math.sin(time*.00065+phase)+glow*.28)*(x<w*.5?.48:1)
      ctx.lineWidth=.48+depth*.25;ctx.stroke(p)
      ctx.globalAlpha*=3;ctx.beginPath();ctx.arc(x,y,.85+depth*.45,0,7);ctx.fill()
    }
  }
  function loop(t){if(t-(loop.last||0)>48){draw(t);loop.last=t}frame=requestAnimationFrame(loop)}
  function refresh(){
    cancelAnimationFrame(frame)
    const btn=$('motion')
    if(btn){
      const label=motionPaused?'Hareketi başlat':'Hareketi durdur'
      btn.title=label;btn.setAttribute('aria-label',label)
      const path=btn.querySelector('path')
      if(path)path.setAttribute('d',motionPaused?'M8 5l10 7-10 7Z':'M9 6v12M15 6v12')
    }
    if(!motionPaused&&active&&!document.hidden)frame=requestAnimationFrame(loop)
  }
  hero.onpointermove=e=>{const b=c.getBoundingClientRect();mx=e.clientX-b.left;my=e.clientY-b.top}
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

  // Sticky mobile bottom CTA (strictly <= 899px, works even if reduced-motion is on)
  const heroEl=$('hero')
  const footerEl=document.querySelector('footer')
  const stickyEl=$('mobile-sticky-cta')
  if(heroEl&&stickyEl){
    g.set(stickyEl,{yPercent:120,y:0,opacity:0,visibility:'hidden'})
    let pastHero=false
    let nearFooter=false
    const updateSticky=()=>setStickyBarState(pastHero&&!nearFooter)

    st.create({
      trigger:heroEl,
      start:'bottom 18%',
      onEnter:()=>{pastHero=true;updateSticky()},
      onLeaveBack:()=>{pastHero=false;updateSticky()}
    })
    if(footerEl){
      st.create({
        trigger:footerEl,
        start:'top 92%',
        onEnter:()=>{nearFooter=true;updateSticky()},
        onLeaveBack:()=>{nearFooter=false;updateSticky()}
      })
    }
  }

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

    // Frameless mushroom cluster entrance, gentle botanical float & scroll parallax
    const crestStage=document.querySelector('.hero-crest-stage')
    const crestImg=document.querySelector('.hero-crest img')
    if(crestImg){
      g.from(crestImg,{
        scale:.92,
        y:20,
        opacity:0,
        duration:.88,
        ease:'power3.out',
        clearProps:'opacity'
      })
      g.to(crestImg,{
        y:-8,
        rotation:.9,
        duration:3.6,
        ease:'sine.inOut',
        yoyo:true,
        repeat:-1
      })
    }
    if(crestStage){
      g.to(crestStage,{
        yPercent:isMobile?-8:-12,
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

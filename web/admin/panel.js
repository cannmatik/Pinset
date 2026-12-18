const el = id => document.getElementById(id)
let auth, timer, generation=0
let series=[]
const tabs=document.querySelectorAll('[data-view]')
function select(view){
  for(const page of document.querySelectorAll('.view'))page.hidden=page.id!==view
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.view===view))
}
for(const tab of tabs)tab.onclick=()=>select(tab.dataset.view)
el('export').onclick=()=>{
  const csv=['Tarih,Tekil hesap,Site açılışı',...series.map(d=>[d.date,d.users,d.opens].join(','))].join('\r\n')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
  a.download='pinset-7-gun.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const message = text => {el('notice').textContent=text}
function clearPanel(){
  generation++
  clearInterval(timer)
  el('panel').hidden=el('access').hidden=true
  el('stats').replaceChildren()
  series=[]
  select('overview')
  for(const id of ['today','week','repeat','activity','trend','sources','share','steps','levels','platforms','tracking','slots','sync','providers','retention'])el(id).replaceChildren()
  el('admins').replaceChildren()
  el('active').textContent=el('email').value=''
}
function child(parent,tag,text){
  const item=document.createElement(tag)
  item.textContent=text
  parent.append(item)
  return item
}
function row(parent,key){
  const r=child(parent,'div',key)
  r.className='row'
  return r
}
function bars(id,items,total,labels={},percent=false){
  const box=el(id)
  box.replaceChildren()
  if(!total){child(box,'p','Bugün henüz veri gelmedi.');return}
  for(const [key,n] of Object.entries(items)){
    const pct=Math.round(100*n/total)
    child(row(box,labels[key]||key),'b',percent?n+' • %'+pct:n)
    const track=child(box,'div','')
    track.className='track'
    child(track,'div','').style.width=pct+'%'
  }
}
function report(d){
  series=d.series
  const total=series.at(-1).users
  const yesterday=series.at(-2).users
  el('today').textContent=total
  el('week').textContent=d.weekly
  el('repeat').textContent=d.returning
  el('retention').textContent=yesterday?'Dünkü '+yesterday+' hesaptan '+d.consecutive+' tanesi bugün de oynadı.':'Dün için karşılaştırma verisi yok.'
  const trend=el('trend')
  trend.replaceChildren()
  const peak=Math.max(1,...series.flatMap(v=>[v.users,v.opens]))
  for(const v of series){
    const pair=child(trend,'div','')
    for(const key of ['users','opens']){
      const bar=child(pair,'div','')
      child(bar,'span',v[key])
      bar.style.height=Math.round(92*v[key]/peak)+'px'
    }
    child(pair,'time',v.date.slice(8)+'.'+v.date.slice(5,7))
  }
  el('tracking').textContent=total?total+' hesaptan '+d.tracked+' tanesi ilerleme bildirdi.':'Bugün henüz oyuncu yok.'
  bars('steps',d.steps,d.tracked,['İlk hasat','Esnafa satış','İkinci tesis','Otomasyon açık'],true)
  bars('levels',d.levels,total,['','Seviye 1','Seviye 2','Seviye 3','Seviye 4','Seviye 5','Seviye 6'])
  bars('platforms',d.platforms,total,{other:'Bildirilmedi'})
  bars('slots',{present:0,missing:0,unknown:0,...d.slots},total,{present:'Kayıt bulundu',missing:'Kayıt bulunamadı',unknown:'Doğrulanamadı'})
  bars('providers',d.providers,total,{google:'Google',guest:'Misafir',other:'Diğer'})
  el('sync').textContent=total?d.synced+' / '+total+' hesap son bildirimde eşitlemeyi doğruladı.':'İlk oyun bağlantısı bekleniyor.'
}
async function update(method='GET',email){
  if(!auth.currentUser)return
  const seq=++generation
  try{
    const token=await auth.currentUser.getIdToken()
    if(seq!==generation)return
    const res=await fetch('/.netlify/functions/pinset-admin',{
      method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:email?JSON.stringify({email}):undefined,cache:'no-store',redirect:'error'
    })
    if(seq!==generation)return
    if(!res.ok){
      if(res.status===400)return message('Geçerli bir yönetici e-postası gir.')
      throw Error(res.status===403?'Bu hesabın erişimi yok.':'Pano yüklenemedi. Yeniden giriş yap.')
    }
    const data=await res.json()
    if(seq!==generation)return
    el('active').textContent=data.active
    report(data.insights)
    el('activity').textContent=data.active?'Son 2 dakikada ön plandan bildirim gönderen hesaplar.':'Son 2 dakikada bildirim gelmedi. Oyunu ön planda tutup bağlantıyı kontrol et.'
    const counts=data.opens
    const total=Object.values(counts).reduce((n,v)=>n+v,0)
    el('share').textContent=total ? total+' açılışın %'+Math.round(100*(counts.instagram+counts.tiktok)/total)+' kadarı Instagram ve TikTok’tan.' : 'Henüz açılış yok.'
    el('sources').replaceChildren()
    for(const [key,title] of Object.entries({instagram:'Instagram',tiktok:'TikTok',home:'Ana ekran',other:'Diğer uygulamalar',unknown:'Doğrudan veya bilinmiyor'})){
      child(row(el('sources'),title),'b',counts[key])
    }
    el('stats').replaceChildren()
    if(!data.active)child(el('stats'),'section','Yeni bildirim bekleniyor. Günlük sayılar Genel sekmesinde.')
    for(const [key,title] of Object.entries(data.active ? {day:'Oyun günü',level:'Tesis seviyesi',cloud:'Kayıt durumu',version:'Sürüm'} : {})){
      const card=child(el('stats'),'section','')
      child(card,'h2',title)
      const entries=Object.entries(data[key])
      for(const [label,n] of entries)child(row(card,label),'b',n)
    }
    el('access').hidden=!data.owner
    el('admins').replaceChildren()
    for(const email of data.admins||[]){
      child(row(el('admins'),email),'button','Kaldır').onclick=()=>update('DELETE',email)
    }
    el('panel').hidden=false
    if(method==='POST')el('email').value=''
    message('Son güncelleme • '+new Date().toLocaleTimeString('tr-TR',{timeZone:'Europe/Istanbul'})+' • İstanbul')
  }catch(e){
    if(seq!==generation)return
    clearPanel()
    message(e.message.startsWith('Bu hesabın')?e.message:'Bağlantıyı kontrol edip yeniden giriş yap.')
  }
}
el('invite').onsubmit=e=>{e.preventDefault();update('POST',el('email').value.trim())}
el('refresh').onclick=()=>update()
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && !el('panel').hidden)update()
})
el('exit').onclick=async()=>{
  clearPanel()
  await auth.signOut()
  el('exit').hidden=true
  el('login').hidden=false
  message('Oturum kapatıldı.')
}
el('login').onclick=async()=>{
  el('login').disabled=true
  try{
    await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider().setCustomParameters({prompt:'select_account'}))
    el('login').hidden=true
    el('exit').hidden=false
    timer=setInterval(()=>{if(!document.hidden)update()},60000)
    await update()
  }catch{message('Giriş tamamlanamadı. Chrome veya Safari’de yeniden dene.')}
  finally{el('login').disabled=false}
}
fetch('config.json').then(r=>r.json()).then(async config=>{
  auth=firebase.initializeApp(config,'pinset-panel').auth()
  await auth.setPersistence(firebase.auth.Auth.Persistence.NONE)
  el('login').disabled=false
}).catch(()=>message('Google bağlantısı kurulamadı.'))

const $=id=>document.getElementById(id)
const checkpoint='pinset.checkpoint.v1'
const say=t=>$('result').textContent=t
const summary=p=>p?'Gün '+p.day+' · Tesis '+(p.level||p.facility_level):'Kayıt yok'
async function start(){
 const cfg=await (await fetch('/admin/config.json')).json()
 const auth=firebase.initializeApp(cfg).auth()
 const user=await new Promise((resolve,reject)=>{
   const off=auth.onAuthStateChanged(u=>{off();if(u)resolve(u);else auth.signInAnonymously().then(r=>resolve(r.user),reject)},reject)
 })
 if(!user.isAnonymous)return say('Google oturumu açık. Aynı hesapla oyuna giriş yaparak ilerlemeni yükle.')
 const profile=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user.uid))),b=>b.toString(16).padStart(2,'0')).join('')
 let selected
 const reset=()=>{selected=null;$('compare').hidden=true}
 $('input').oninput=reset
 $('cancel').onclick=()=>{reset();say('Buradaki kayıt korunuyor.')}
 const code=()=>$('input').value.replace(/[\s-]/g,'').toUpperCase()
 for(const action of ['issue','check','take']){
   const btn=$(action)
   btn.disabled=false
   btn.onclick=async()=>{
    if(!auth.currentUser||auth.currentUser.uid!==user.uid)return say('Hesap değişti. Sayfayı yenile.')
    if(action!=='take')reset()
    const saved=localStorage.getItem(checkpoint)
    const local=JSON.parse(saved||'null')
    if(action==='take'&&(!selected||saved!==selected.saved||code()!==selected.code))return say('Kayıt değişti. Tekrar karşılaştır.')
    if(action!=='issue'&&local?.local_profile&&local.local_profile!==profile)return say('Buradaki kayıt başka bir hesaba bağlı. Önce o hesapla giriş yap.')
    if(action==='take'&&saved)localStorage.setItem('pinset.before-transfer',saved)
    document.querySelector('main').inert=true
    say('Kontrol ediliyor…')
    try{
      const res=await fetch('/api/kayit-aktar',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+await user.getIdToken()},
       body:JSON.stringify({action,code:code(),revision:selected?.revision})})
      if(!res.ok){
       reset()
       return say(res.status===429?'Çok fazla deneme. 10 dakika sonra tekrar dene.':res.status===409?'Kayıt değişti. Yeni bir kodla tekrar dene.':
        action==='issue'?'Misafir kaydı okunamadı. Eski oyunu aç ve eşitlemeyi bekle.':'Kod geçersiz, kullanılmış veya süresi geçmiş olabilir.')
      }
      const data=await res.json()
      if(action==='issue'){
       $('code').textContent=data.code.match(/.{4}/g).join(' ')+' · '+summary(data)+' · 10 dakika'
       say('Yeni tarayıcıda bu kodu gir.')
      }else if(action==='check'){
       selected={revision:data.revision,saved,code:code()}
       $('choice').textContent='Gelen: '+summary(data.from)+' / Burada: '+summary(local)+' / Bulutta: '+summary(data.to)+'. Gelen kaydı seçersen bu tarayıcı ve misafir bulut kaydın değişecek.'
       $('compare').hidden=false;say('Hangi kaydı kullanmak istiyorsun?')
      }else{
       reset()
       if(auth.currentUser?.uid!==user.uid||localStorage.getItem(checkpoint)!==saved)return say('Kopya buluta alındı. Oturum değiştiği için cihaz kaydına dokunulmadı.')
       localStorage.setItem(checkpoint,JSON.stringify({...data.payload,local_write_ms:Date.now(),local_profile:profile}))
       say('Aktarıldı. '+summary(data.payload)+' · Oyuna dönebilirsin.')
       $('input').value=''
      }
    }catch{say('İşlem doğrulanamadı. Eski kaydını koru ve bağlantını kontrol et.')}
    finally{document.querySelector('main').inert=false}
   }
 }
 say('Misafir hesabı hazır.')
}
start().catch(()=>say('Misafir hesabına bağlanılamadı. İnternet bağlantını kontrol et.'))

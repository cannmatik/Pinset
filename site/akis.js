// Compact home. Shared forms, tracking, street explorer and animation live in field.js.
;(() => {
const all=(s,e=document)=>[...e.querySelectorAll(s)]
const read=k=>window.pinsetSite.read('pinset.'+k)
const save=(k,v)=>window.pinsetSite.write('pinset.'+k,String(v))
const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
const links=all('.chapters a')
function sync(){
 const max=Math.max(1,root.scrollHeight-innerHeight)
 const current=scrollY>=max-5?3:Math.max(0,links.findLastIndex(a=>document.querySelector(a.hash).getBoundingClientRect().top<=innerHeight*.28))
 links.forEach((a,i)=>i===current?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'))
 document.querySelector('.scroll-progress').style.transform='scaleX('+Math.min(1,scrollY/max)+')'
}
addEventListener('scroll',sync,{passive:true});addEventListener('resize',sync);sync()
// Keep former single-page deep links working after the split.
function followLegacyLink(){
 if(['#marka-hikayesi','#sosyal','#yol-haritasi','#urunler','#kimlik','#logolar','#amblem','#ozellikler'].includes(location.hash))
   location.replace('/icerikler/'+location.search+location.hash)
}
window.addEventListener('hashchange',followLegacyLink)
followLegacyLink()

for(const bar of all('.controls')){
 const track=$(bar.dataset.for),slides=all('figure',track)
 let current=0, timer
 function control(label,style,fn,path){
  const button=document.createElement('button')
  button.className=style;button.setAttribute('aria-label',label);button.onclick=fn
  if(path)button.innerHTML=icon(path)
  bar.append(button);return button
 }
 const status=document.createElement('span');status.className='sr-only';status.role='status';bar.append(status)
 const step=()=>slides[1].getBoundingClientRect().left-slides[0].getBoundingClientRect().left
 const go=(i,instant=false)=>{
  current=(i+slides.length)%slides.length
  track.scrollTo({left:step()*current,behavior:instant||reducedMotionQuery.matches?'instant':'smooth'})
  mark()
 }
 function mark(){
  slides.forEach((s,i)=>s.toggleAttribute('data-selected',i===current))
  markers.forEach((b,i)=>i===current?b.setAttribute('aria-current','true'):b.removeAttribute('aria-current'))
  status.textContent=(current+1)+' / '+slides.length+' · '+slides[current].querySelector('figcaption').textContent
 }
 control('Önceki görsel','arrow',()=>go(current-1),'M15 5l-7 7 7 7')
 const markers=slides.map((s,i)=>control(s.querySelector('figcaption').textContent,'marker',()=>go(i)))
 control('Sonraki görsel','arrow',()=>go(current+1),'M9 5l7 7-7 7')
 mark()
 track.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(()=>{
  if(Math.abs(Math.min(current*step(),track.scrollWidth-track.clientWidth)-track.scrollLeft)>3){
   const last=track.scrollWidth-track.clientWidth-track.scrollLeft<3
   current=last?slides.length-1:Math.max(0,Math.round(track.scrollLeft/step()))
   mark()
  }
 },140)})
 track.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();go(current+(e.key==='ArrowLeft'?-1:1))}}
 bindImageViewer(slides,i=>go(i,true))
}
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
if(location.hash==='#anket')$('anket').open=true
addEventListener('hashchange',()=>{if(location.hash==='#anket')$('anket').open=true})
const art=document.querySelector('.artwork')
const slides=all('.plate-slide',art)
let slide=location.hash==='#prototip'?1:0, drag=null
function positionPlates(offset=0,animate=false){
 slides.forEach((el,i)=>{
  let pos=(i-slide+slides.length)%slides.length
  if(pos>slides.length/2)pos-=slides.length
  // The offscreen slide changes sides without travelling across the visible frame.
  const move=animate && Math.abs(pos-Number(el.dataset.pos))<=1 && !reducedMotionQuery.matches
  el.style.transition=move?'transform .32s cubic-bezier(.22,.68,.23,1)':'none'
  el.style.transform='translate3d(calc('+pos*100+'% + '+(offset+pos*16)+'px),0,0)'
  el.dataset.pos=pos
 })
}
function selectPlate(index,animate=true){
 slide=(index+slides.length)%slides.length
 positionPlates(0,animate)
 slides.forEach((el,i)=>el.setAttribute('aria-hidden',String(i!==slide)))
 $('plateNum').textContent=String(slide+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0')
 $('plateLabel').textContent=slides[slide].dataset.label
 $('plateLabel').href=slides[slide].dataset.link
 art.parentNode.style.setProperty('--progress',(slide+1)/slides.length)
}
selectPlate(slide,false)
$('platePrev').onclick=()=>selectPlate(slide-1)
$('plateNext').onclick=()=>selectPlate(slide+1)
art.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault()
 selectPlate(e.key==='Home'?0:e.key==='End'?slides.length-1:slide+(e.key==='ArrowRight'?1:-1))
})
const openHero=bindImageViewer(slides,i=>selectPlate(i,false),$('plateOpen'))
let skipOpen=false
$('plateOpen').addEventListener('click',e=>{
 if(!e.detail||!skipOpen)openHero(slide)
 skipOpen=false
})
art.addEventListener('pointerdown',e=>{
 skipOpen=false
 if(!e.isPrimary||e.button!==0)return
 $('plateOpen').setPointerCapture(e.pointerId)
 drag={x:e.clientX,id:e.pointerId,dx:0}
})
art.addEventListener('pointermove',e=>{
 if(e.pointerId!==drag?.id)return
 drag.dx=Math.max(-art.clientWidth,Math.min(art.clientWidth,e.clientX-drag.x))
 positionPlates(drag.dx)
})
function endDrag(e){
 if(e.pointerId!==drag?.id)return
 const delta=drag.dx
 skipOpen=Math.abs(delta)>6||e.type!=='pointerup'
 drag=null
 selectPlate(e.type==='pointerup'&&Math.abs(delta)>Math.min(45,art.clientWidth*.12)?slide-Math.sign(delta):slide)
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])art.addEventListener(event,endDrag)
addEventListener('hashchange',()=>{if(location.hash==='#prototip')selectPlate(1)})
window.addEventListener('pageshow',()=>{
 sync()
})
all('.discover a').forEach(a=>a.addEventListener('click',()=>trackSite('site_explore',{destination:a.getAttribute('href')})))
})()

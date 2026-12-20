async function downloadReport(token){
  const r=await fetch('/.netlify/functions/pinset-report',{headers:{Authorization:'Bearer '+token},cache:'no-store'})
  if(!r.ok)return
  const rows=await r.json()
  if(el('panel').hidden)return
  const labels={starts:'İndirme başladı',complete:'Tamamlandı',played:'Oyun açıldı',cached:'Önbellekten açıldı',updates:'Güncellendi',resumed:'Kaldığı yerden tamamlandı',interrupted:'30 dk içinde tamamlanmadı',engine:'Motor (bayt)',pack:'Oyun paketi (bayt)'}
  const box=el('download-days')
  box.replaceChildren()
  if(!rows.length){
    const empty=child(box,'p','Henüz indirme raporu kaydı yok.')
    empty.className='muted'
    return
  }
  for(const date of ['Son 7 gün',...new Set(rows.map(v=>v.date))]){
    const list=date==='Son 7 gün'?rows:rows.filter(v=>v.date===date)
    const card=child(box,'section','')
    card.className='subpanel'
    child(card,'h3',date)
    for(const [k,title] of Object.entries(labels)){
      const n=list.reduce((s,v)=>s+Number(v[k]),0)
      child(row(card,title),'b',n.toLocaleString('tr-TR'))
    }
    for(const v of list){
      const note=child(card,'small',v.date+' · '+v.release.slice(0,8)+' · '+v.complete+' indirme · '+((+v.engine + +v.pack)/1e6).toFixed(1)+' MB')
      note.style.marginTop='6px'
    }
  }
  el('download-csv').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(['\ufeff'+[['Tarih','Sürüm',...Object.values(labels)],...rows.map(v=>[v.date,v.release,...Object.keys(labels).map(k=>v[k])])].map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
    a.download='pinset-indirmeler.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
}

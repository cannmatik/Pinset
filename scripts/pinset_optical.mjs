// Small-size cut of Pinset Bespoke Serif. These are glyph outlines for the name only.
// Baseline 76, cap 0, overshoots ±1. The P has a free terminal, the A a curved bar.
import fs from 'node:fs'
import path from 'node:path'
const root=path.resolve(import.meta.dirname,'..')
const site=path.join(root,'site')
const out=path.join(root,'brand/01-kurumsal-logo/kucuk-boy')
fs.mkdirSync(out,{recursive:true})

const letters={
  P:[59,'M0 0H29C48 0 59 8 59 23C59 38 46 47 28 46C22 46 22 38 28 38C37 38 41 33 41 23C41 13 36 8 27 8H19V39C19 60 20 70 22 76H0C2 69 3 59 3 38C3 16 2 6 0 0Z'],
  İ:[22,'M0 0H22C20 7 19 17 19 38C19 59 20 70 22 76H0C2 69 3 59 3 38C3 17 2 7 0 0Z M19.3 -20.4C21.5 -16.4 19 -11.3 13.9 -8.6C8.9 -6 3.9 -6.7 2.1 -10.2C.2 -14 2.5 -19.1 7.7 -21.8C12.9 -24.6 17.2 -24 19.3 -20.4Z'],
  N:[67,'M0 0H19L54 51V22Q54 6 51 0H67Q64 6 64 22V76H54L13 20V54Q13 70 16 76H0Q3 70 3 54V19Q3 6 0 0Z'],
  S:[54,'M52 5L49 19C45 12 37 7 28 7C20 7 15 11 15 17C15 24 21 27 32 31C46 36 54 43 54 55C54 68 43 77 26 77C16 77 6 74 0 70L3 55C8 64 17 69 26 69C35 69 40 65 40 58C40 51 34 48 21 43C8 38 1 32 1 20C1 7 12 -1 29 -1Q42 -1 52 5Z'],
  E:[54,'M0 0H52L51 12Q44 8 25 8H19V33H33Q43 33 47 31V44Q43 41 33 41H19V68H28Q46 68 54 63L52 76H0C2 70 3 59 3 38C3 17 2 6 0 0Z'],
  T:[63,'M0 0H63L62 13Q55 9 39.5 9V38C39.5 59 40.5 70 43 76H20C22.5 70 23.5 59 23.5 38V9Q8 9 1 13Z'],
  M:[89,'M3 0H22L45 53L67 0H86Q83 8 84 28L86 61Q87 72 89 76H67Q69 72 69 61L67 21L43 76H36L13 21L11.5 58Q11 70 14 76H0Q2 71 3 58L5 18Q6 6 3 0Z'],
  A:[71,'M29 -1H39L64 62Q68 72 71 76H48Q50 71 48 65L44 55Q32 51 20 55L16 65Q14 72 16 76H0Q4 70 7 62Z M23 46Q32 43 41 46L32 20Z'],
  R:[66,'M0 0H28C47 0 58 8 58 22C58 32 51 38 41 41Q49 44 54 55L59 66Q62 73 66 76H49Q45 74 42 67L35 51Q32 45 27 44C22 43 22 36 28 36C36 36 41 32 41 22Q41 8 27 8H19V39C19 60 20 70 22 76H0C2 69 3 59 3 38C3 17 2 6 0 0Z']
}
function line(text,spacing=11){
 let x=0,d=''
 for(const c of text){
  if(c===' '){x+=25;continue}
  const [w,outline]=letters[c]
  d+='<path transform="translate('+x+' 0)" d="'+outline+'"/>\n'
  x+=w+spacing
 }
 return {w:x-spacing,d}
}
const name=line('PİNSET MANTAR')
const svg=(w,h,content,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">
<title>Pinset Mantar · ${title}</title>
${content}</svg>\n`
function textRun(word,x,y,w,color){
 return `<g fill="${color}" fill-rule="evenodd" transform="translate(${x} ${y}) scale(${w/word.w})">\n${word.d}</g>\n`
}
for(const tone of ['koyu','acik','siyah','beyaz']){
 const mono=['siyah','beyaz'].includes(tone)
 const ink={koyu:'#FFF5DF',acik:'#0E2922',siyah:'#000000',beyaz:'#FFFFFF'}[tone]
 const orig=fs.readFileSync(path.join(site,'logo-'+(tone==='acik'?'acik':'koyu')+'.svg'),'utf8')
 let symbol=orig.match(/<g id="symbol"[^>]*>([\s\S]*?)<\/g>/)[1]
 if(mono)symbol=symbol.replace(/fill="#[a-f\d]{6}"/gi,'fill="'+ink+'"')
 const mark=(x,y,scale)=>'<g transform="translate('+x+' '+y+') scale('+scale+')">'+symbol+'</g>\n'
 const save=(suffix,data)=>{fs.writeFileSync(path.join(out,'pinset-'+suffix+'-'+tone+'.svg'),data)}
 const nav=svg(1080,190,mark(-17,-14,.222)+textRun(name,216,56,854,ink),'Küçük boy · '+tone)
 const first=line('PİNSET',18),second=line('MANTAR',10)
 const short=svg(700,216,mark(-18,-17,.255)+textRun(first,238,32,425,ink)+textRun(second,238,132,453,ink),'İki satır · '+tone)
 save('yatay',nav)
 save('iki-satir',short)
 save('yazi',svg(name.w+8,108,textRun(name,4,27,name.w,ink),'Harf çizimi · '+tone))
 save('dikey',svg(1000,626,mark(177,-67,.656)+textRun(name,12,529,976,ink),'Dikey · '+tone))
 // Use the original thin v3 Bézier outlines in navigation. Split at the
 // M glyph for the short site name. The complete compound path retains its counters.
 if(!mono){
  const lettering=orig.match(/<g id="wordmark-bespoke-v3"[^>]*>\s*<path [^>]*d="([^"]+)"/)?.[1]
  const divide=lettering?.indexOf('M 480.69 622.54')
  if(!lettering||divide<=0)throw Error('Original Pinset lettering changed. Review the word boundary.')
  const thin=(d,x,y,k)=>'<path fill="'+ink+'" fill-rule="evenodd" transform="translate('+x+' '+y+') scale('+k+')" d="'+d+'"/>'
  // A short, one-line site signature. Preserve the complete original
  // PİNSET drawing (including the separate dot), with room on both sides.
  const shortName=thin(lettering.slice(0,divide),130,-728,1.26)
  const narrow=svg(700,206,mark(-17,-14,.24)+shortName,'PİNSET · '+tone)
  fs.writeFileSync(path.join(site,'logo-compact-'+tone+'.svg'),narrow)
 }
}

import {response} from './access.mjs'
import {getStore} from '@netlify/blobs'
import {randomUUID} from 'node:crypto'
import {publicSocialBundle} from './social.mjs'
export const store=()=>getStore({name:'pinset-photos',consistency:'strong'})
export const key=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
export async function editor(sql,user,method,b,_probe,req){
  const email=user.email?.toLowerCase().trim(), founder=process.env.PINSET_OWNER_EMAIL?.trim().toLowerCase()
  if(!email||!founder||!user.email_verified||user.firebase?.sign_in_provider!=='google.com')return response(403)
  const owner=email===founder
  if(!owner&&!(await sql`SELECT 1 FROM pinset_editors WHERE email=${email}`).length)return response(403)
  if(method==='GET'){
    const posts=await sql`SELECT *,date::text as stamp FROM pinset_posts ORDER BY date DESC,edited DESC`
    const editors=owner?await sql`SELECT email FROM pinset_editors ORDER BY email`:[]
    return response(200,{posts,editors,owner})
  }
  if(b.action==='invite'||b.action==='remove'){
    if(!owner)return response(403)
    const address=String(b.email||'').toLowerCase().trim()
    if(address===founder||address.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(address))return response(400)
    if(b.action==='invite')await sql`INSERT INTO pinset_editors VALUES(${address}) ON CONFLICT DO NOTHING`
    else await sql`DELETE FROM pinset_editors WHERE email=${address}`
    return response(204)
  }
  if(b.action==='upload'){
    if(typeof b.webp!=='string'||b.webp.length>2800000)return response(413)
    const bytes=Buffer.from(b.webp,'base64')
    if(bytes.length<30||bytes.toString('ascii',0,4)!=='RIFF'||bytes.readUInt32LE(4)+8!==bytes.length||
      bytes.toString('ascii',8,15)!=='WEBPVP8'||bytes.includes('EXIF')||bytes.includes('XMP '))return response(400)
    const id=randomUUID()
    await store().set(id,bytes)
    return response(201,{id})
  }
  if(b.action==='photo'&&key.test(b.id)){
    const photo=await store().get(b.id,{type:'arrayBuffer'})
    return photo?new Response(photo,{headers:{'Content-Type':'image/webp','Cache-Control':'private,no-store'}}):response(404)
  }
  const {title,category,section,body,date,photos,published,id,revision}=b
  if(b.action!=='save'||!['gunluk','uretim','urunler','tesisimiz'].includes(section)||
    ![title,category,body].every(x=>typeof x==='string'&&x.trim())||title.length>130||category.length>48||body.length>16000||
    typeof published!=='boolean'||!Array.isArray(photos)||photos.length>8||!photos.every(k=>typeof k==='string'&&key.test(k))||
    !/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return response(400)
  const images=JSON.stringify(photos)
  if(id&&(!key.test(id)||!Number.isInteger(revision)))return response(400)
  const rows=id?await sql`UPDATE pinset_posts SET title=${title},category=${category},section=${section},body=${body},
    date=${date},photos=${images}::jsonb,published=${published},revision=revision+1,edited=now()
    WHERE id=${id} AND revision=${revision} RETURNING id,revision`:
    await sql`INSERT INTO pinset_posts(title,category,section,body,date,photos,published)
    VALUES(${title},${category},${section},${body},${date},${images}::jsonb,${published}) RETURNING id,revision`
  return rows.length?response(200,rows[0]):response(409)
}
export async function feed(sql,image,mode=null){
  const jsonHeaders={'Content-Type':'application/json; charset=utf-8','Cache-Control':'public,max-age=0,must-revalidate','Netlify-CDN-Cache-Control':'public,s-maxage=30'}
  if(image){
    if(!key.test(image)||!(await sql`SELECT 1 FROM pinset_posts WHERE published AND photos ? ${image}::text LIMIT 1`).length)return response(404)
    const bytes=await store().get(image,{type:'arrayBuffer'})
    if(!bytes)return response(404)
    return new Response(bytes,{headers:{'Content-Type':'image/webp','Cache-Control':'public,max-age=30','X-Content-Type-Options':'nosniff'}})
  }
  if(mode==='social'){
    let social={profiles:[],socialPosts:[]}
    try{social=await publicSocialBundle(sql)}catch{}
    return new Response(JSON.stringify(social),{headers:jsonHeaders})
  }
  const rows=await sql`SELECT id,title,category,section,body,date::text AS date,photos FROM pinset_posts WHERE published ORDER BY date DESC,edited DESC`
  if(mode==='bundle'){
    let social={profiles:[],socialPosts:[]}
    try{social=await publicSocialBundle(sql)}catch{}
    return new Response(JSON.stringify({posts:rows,...social}),{headers:jsonHeaders})
  }
  return new Response(JSON.stringify(rows),{headers:jsonHeaders})
}

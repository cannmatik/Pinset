import {createHmac} from 'node:crypto'

export function ballot(body,secret) {
  if (typeof secret!=='string' || secret.length<32) throw new Error('Missing poll configuration')
  const {email,key,votes}=body || {}
  if (typeof email!=='string' || email.length>254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email.trim())) return null
  if (typeof key!=='string' || !/^[a-f0-9-]{36}$/.test(key)) return null
  if (!Array.isArray(votes) || votes.length!==3 || votes.some(x=>![null,0,1].includes(x))) return null
  const hash=value=>createHmac('sha256',secret).update(value).digest('hex')
  const id=hash('poll-v1:'+email.trim().toLowerCase())
  return {id,owner:hash(id+':'+key),votes}
}
export function report(mine,counts) {
  return {mine:mine||[null,null,null],counts:counts.map(pair=>pair.map(Number))}
}
export async function record(sql,entry) {
  const {id,owner,votes:[a,b,c]}=entry
  const mine=entry.votes.some(v=>v!==null)
    ? await sql`INSERT INTO pinset_poll AS p (voter,owner,mushroom,location,package_choice)
       VALUES (${id},${owner},${a},${b},${c})
       ON CONFLICT (voter) DO UPDATE SET
        mushroom=coalesce(excluded.mushroom,p.mushroom),
        location=coalesce(excluded.location,p.location),
        package_choice=coalesce(excluded.package_choice,p.package_choice)
       WHERE p.owner=excluded.owner RETURNING mushroom,location,package_choice`
    : await sql`SELECT mushroom,location,package_choice FROM pinset_poll WHERE voter=${id} AND owner=${owner}`
  if(!mine.length && entry.votes.some(v=>v!==null)) return null
  const [counts]=await sql`SELECT
    count(*) filter(where mushroom=0) ma,count(*) filter(where mushroom=1) mb,
    count(*) filter(where location=0) la,count(*) filter(where location=1) lb,
    count(*) filter(where package_choice=0) pa,count(*) filter(where package_choice=1) pb FROM pinset_poll`
  const row=mine[0]
  return report(row && [row.mushroom,row.location,row.package_choice],
    [[counts.ma,counts.mb],[counts.la,counts.lb],[counts.pa,counts.pb]])
}

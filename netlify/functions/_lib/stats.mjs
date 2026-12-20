import {createHash} from 'node:crypto'
import {response} from './access.mjs'
import {recordDay,summary} from './analytics.mjs'

export async function heartbeat(sql,user,method,body,probe){
  const {day,level,version,cloud,milestones}=body
  if(milestones!==undefined && (!Number.isInteger(milestones)||milestones<0||milestones>15))return response(400)
  if(!Number.isSafeInteger(day)||day<1||day>2147483647||!Number.isInteger(level)||level<1||level>6||
    typeof cloud!=='boolean'||typeof version!=='string'||!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(version))return response(400)
  const key=createHash('sha256').update('pinset-live:'+user.sub).digest('hex')
  const accepted=await sql`WITH expired AS (DELETE FROM pinset_presence WHERE last_seen < now() - interval '24 hours'
      AND player_hash <> ${key})
    INSERT INTO pinset_presence(player_hash,game_day,level,version,cloud)
    VALUES (${key},${day},${level},${version},${cloud})
    ON CONFLICT (player_hash) DO UPDATE SET last_seen=now(),game_day=excluded.game_day,
      level=excluded.level,version=excluded.version,cloud=excluded.cloud
    WHERE pinset_presence.last_seen < now()-interval '20 seconds' RETURNING 1`
  if(accepted.length)await recordDay(sql,key,user.firebase?.sign_in_provider,body,probe)
  return response(204)
}

export async function panel(sql,user,method,body){
  const address=user.email?.trim().toLowerCase()
  const founder=process.env.PINSET_OWNER_EMAIL?.trim().toLowerCase()
  if(!address||!founder||user.firebase?.sign_in_provider!=='google.com'||user.email_verified!==true)return response(403)
  const owner=address===founder
  if(!owner && (method!=='GET' || !(await sql`SELECT 1 FROM pinset_admins WHERE email=${address}`).length))return response(403)
  if(method!=='GET'){
    const email=typeof body.email==='string'?body.email.trim().toLowerCase():''
    if(email===founder||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return response(400)
    if(method==='POST')await sql`INSERT INTO pinset_admins(email) VALUES (${email}) ON CONFLICT DO NOTHING`
    if(method==='DELETE')await sql`DELETE FROM pinset_admins WHERE email=${email}`
  }
  const stats={owner,active:0,day:{},level:{},version:{},cloud:{}}
  if(owner)stats.admins=(await sql`SELECT email FROM pinset_admins ORDER BY email`).map(r=>r.email)
  const rows=await sql`SELECT game_day,level,version,cloud,count(*)::int AS n FROM pinset_presence
    WHERE last_seen >= now()-interval '2 minutes' GROUP BY game_day,level,version,cloud`
  for(const r of rows){
    stats.active+=r.n
    for(const [key,value] of Object.entries({day:r.game_day,level:r.level,version:r.version,cloud:r.cloud?'Buluta kaydedildi':'Cihazda'})){
      stats[key][value]=(stats[key][value]||0)+r.n
    }
  }
  stats.opens={instagram:0,tiktok:0,home:0,site:0,other:0,unknown:0}
  const launches=await sql`SELECT source, launches FROM pinset_opens WHERE opened_on=(now() AT TIME ZONE 'Europe/Istanbul')::date`
  for(const r of launches)stats.opens[r.source]=r.launches
  stats.insights=await summary(sql)

  // Marketing & funnel extras (defensive for pre-migration DBs and minimal mocks)
  stats.campaigns=[]
  stats.downloadsToday={starts:0,complete:0,played:0,cached:0}
  stats.marketing={ga4_measurement_id:'G-0SJPHFD1Z8',meta_pixel_id:'',tiktok_pixel_id:''}
  try{
    const campRows=await sql`SELECT source, campaign, medium, sum(launches)::int AS launches
      FROM pinset_campaign_opens
      WHERE opened_on >= (now() AT TIME ZONE 'Europe/Istanbul')::date - 6
      GROUP BY source, campaign, medium
      ORDER BY launches DESC
      LIMIT 25`
    if(Array.isArray(campRows))stats.campaigns=campRows
  }catch{}
  try{
    const dlRows=await sql`SELECT
      count(*) FILTER (WHERE mode <> 'cached')::int AS starts,
      count(*) FILTER (WHERE stage >= 2 AND mode <> 'cached')::int AS complete,
      count(*) FILTER (WHERE stage = 3)::int AS played,
      count(*) FILTER (WHERE mode = 'cached')::int AS cached
      FROM pinset_downloads
      WHERE (started AT TIME ZONE 'Europe/Istanbul')::date = (now() AT TIME ZONE 'Europe/Istanbul')::date`
    if(dlRows?.[0])stats.downloadsToday={
      starts:Number(dlRows[0].starts||0),
      complete:Number(dlRows[0].complete||0),
      played:Number(dlRows[0].played||0),
      cached:Number(dlRows[0].cached||0)
    }
  }catch{}
  try{
    const mkRows=await sql`SELECT ga4_measurement_id, meta_pixel_id, tiktok_pixel_id
      FROM pinset_marketing_settings WHERE id = 1`
    if(mkRows?.[0])stats.marketing={
      ga4_measurement_id:mkRows[0].ga4_measurement_id||'G-0SJPHFD1Z8',
      meta_pixel_id:mkRows[0].meta_pixel_id||'',
      tiktok_pixel_id:mkRows[0].tiktok_pixel_id||''
    }
  }catch{}

  return response(200,stats)
}

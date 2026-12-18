// Only the signed-in player's slot is queried. Never log or store the token or payload.
export async function checkSlot(uid,token,request=fetch){
  const url=new URL('https://firestore.googleapis.com/v1/projects/pinset-mushroom-empire/databases/(default)/documents/users/'+encodeURIComponent(uid)+'/saves/main')
  url.searchParams.set('mask.fieldPaths','updated_at')
  try{
    const r=await request(url,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(3000)})
    if(r.status===404)return 'missing'
    if(!r.ok)return 'unknown'
    const doc=await r.json()
    return doc.fields?.updated_at?.integerValue!=null?'present':'unknown'
  }catch{return 'unknown'}
}

export async function recordDay(sql,key,provider,{day,level,cloud,version,platform,milestones},probe){
  const device=['Web','Windows','Android','iOS','Linux','macOS'].includes(platform)?platform:'other'
  const source=provider==='google.com'?'google':provider==='anonymous'?'guest':'other'
  const [entry]=await sql`WITH prune AS (
    DELETE FROM pinset_daily WHERE played_on<(now() AT TIME ZONE 'Europe/Istanbul')::date-6
  )
  INSERT INTO pinset_daily(played_on,player_hash,provider,platform,game_day,level,version,synced,milestones)
  VALUES ((now() AT TIME ZONE 'Europe/Istanbul')::date,${key},${source},${device},${day},${level},${version},${cloud},${milestones??null})
  ON CONFLICT(played_on,player_hash) DO UPDATE SET
    seen=now(),provider=excluded.provider,platform=excluded.platform,game_day=excluded.game_day,
    level=excluded.level,version=excluded.version,synced=excluded.synced,
    milestones=coalesce(excluded.milestones,pinset_daily.milestones)
  RETURNING played_on::text AS stamp,checked IS NULL OR checked<now()-interval '15 minutes'
    OR (slot IS DISTINCT FROM 'present' AND checked<now()-interval '45 seconds') AS due`
  if(probe && entry?.due){
    const slot=await probe()
    await sql`UPDATE pinset_daily SET checked=now(),slot=${slot}
      WHERE player_hash=${key} AND played_on=${entry.stamp}::date`
  }
}

export async function summary(sql){
  const rows=await sql`WITH calendar AS (
    SELECT (now() AT TIME ZONE 'Europe/Istanbul')::date-n AS d, n FROM generate_series(0,6) n
  ), days AS (
    SELECT a.*,c.n FROM pinset_daily a JOIN calendar c ON a.played_on=c.d
  ), today AS (SELECT * FROM days WHERE n=0)
  SELECT
    (SELECT count(DISTINCT player_hash)::int FROM days) AS weekly,
    (SELECT count(*)::int FROM today WHERE player_hash IN (SELECT player_hash FROM days WHERE n>0)) AS returning,
    (SELECT count(*)::int FROM today WHERE player_hash IN (SELECT player_hash FROM days WHERE n=1)) AS consecutive,
    (SELECT json_agg(json_build_object('date',c.d,'users',(SELECT count(*)::int FROM days WHERE n=c.n),
      'opens',coalesce((SELECT sum(launches) FROM pinset_opens WHERE opened_on=c.d),0)) ORDER BY c.n DESC) FROM calendar c) AS series,
    (SELECT json_agg(t) FROM (SELECT provider,platform,coalesce(slot,'unknown') AS slot,synced,level,milestones,count(*)::int AS num
      FROM today GROUP BY provider,platform,slot,synced,level,milestones) t) AS groups`
  const {groups, ...result}=rows[0]||{}
  const data={...result,providers:{},platforms:{},slots:{},levels:{},synced:0,tracked:0,steps:[0,0,0,0]}
  for(const g of groups||[]){
    for(const [obj,label] of [[data.providers,g.provider],[data.platforms,g.platform],[data.slots,g.slot],[data.levels,g.level]])obj[label]=(obj[label]||0)+g.num
    if(g.synced)data.synced+=g.num
    if(g.milestones==null)continue
    data.tracked+=g.num
    for(let i=0;i<4;i++)if(g.milestones & (1<<i))data.steps[i]+=g.num
  }
  return data
}

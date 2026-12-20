import {protect,response} from './_lib/access.mjs'
export async function report(sql,user){
  const email=user.email?.trim().toLowerCase()
  if(!email||!user.email_verified||user.firebase?.sign_in_provider!=='google.com'||
    (email!==process.env.PINSET_OWNER_EMAIL?.trim().toLowerCase()&&!(await sql`SELECT 1 FROM pinset_admins WHERE email=${email}`).length))return response(403)
  return response(200,await sql`SELECT (started AT TIME ZONE 'Europe/Istanbul')::date::text AS date,release,
    count(*) FILTER(WHERE mode!='cached')::int AS starts,
    count(*) FILTER(WHERE mode!='cached' AND stage>=2)::int AS complete,
    count(*) FILTER(WHERE stage=3)::int AS played,
    count(*) FILTER(WHERE mode='cached' AND stage=3)::int AS cached,
    count(*) FILTER(WHERE mode='update' AND stage>=2)::int AS updates,
    count(*) FILTER(WHERE mode='resume' AND stage>=2)::int AS resumed,
    count(*) FILTER(WHERE mode!='cached' AND stage=1 AND started<now()-interval '30 minutes')::int AS interrupted,
    sum(engine)::text AS engine,sum(pack)::text AS pack
    FROM pinset_downloads WHERE (started AT TIME ZONE 'Europe/Istanbul')::date>=(now() AT TIME ZONE 'Europe/Istanbul')::date-6
    GROUP BY 1,2 ORDER BY 1 DESC`)
}
export default protect(['GET'],report)

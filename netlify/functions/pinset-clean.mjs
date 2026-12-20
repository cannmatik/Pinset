import {getDatabase} from '@netlify/database'
export const config={schedule:'*/10 * * * *'}
export default async()=>{
 const {sql}=getDatabase()
 await sql`DELETE FROM pinset_transfers WHERE expires<=now()`
 await sql`DELETE FROM pinset_attempts WHERE started<now()-interval '10 minutes'`
 await sql`DELETE FROM pinset_downloads WHERE started<now()-interval '8 days'`
}

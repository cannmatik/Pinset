import { getDatabase } from '@netlify/database'
import { verifyRequestOrigin } from '@netlify/identity'

export const ALLOWED_SOURCES = ['instagram', 'tiktok', 'home', 'site', 'other', 'unknown']
let db

function sanitizeTag(raw, maxLen) {
  if (typeof raw !== 'string') return ''
  return raw
    .trim()
    .replaceAll('İ', 'i').replaceAll('I', 'i')
    .replaceAll('Ğ', 'g').replaceAll('ğ', 'g')
    .replaceAll('Ü', 'u').replaceAll('ü', 'u')
    .replaceAll('Ş', 's').replaceAll('ş', 's')
    .replaceAll('ı', 'i')
    .replaceAll('Ö', 'o').replaceAll('ö', 'o')
    .replaceAll('Ç', 'c').replaceAll('ç', 'c')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
}

export async function recordOpen(sql, payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 400
  const source = payload.source
  if (!ALLOWED_SOURCES.includes(source)) return 400
  const campaign = sanitizeTag(payload.campaign, 80)
  const medium = sanitizeTag(payload.medium, 32)
  await sql`INSERT INTO pinset_opens(opened_on,source) VALUES ((now() AT TIME ZONE 'Europe/Istanbul')::date,${source})
    ON CONFLICT(opened_on,source) DO UPDATE SET launches=pinset_opens.launches+1`
  if (campaign || medium) {
    try {
      await sql`INSERT INTO pinset_campaign_opens(opened_on,source,campaign,medium)
        VALUES ((now() AT TIME ZONE 'Europe/Istanbul')::date,${source},${campaign},${medium})
        ON CONFLICT(opened_on,source,campaign,medium) DO UPDATE SET launches=pinset_campaign_opens.launches+1`
    } catch (error) {
      if (error?.code !== '42P01') throw error
    }
  }
  return 204
}

export default async request => {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  try { verifyRequestOrigin(request) } catch { return new Response(null, { status: 403 }) }
  if (!request.headers.get('content-type')?.startsWith('application/json') || +request.headers.get('content-length') > 512) {
    return new Response(null, { status: 400 })
  }
  let raw = ''
  try {
    raw = await request.text()
  } catch {
    return new Response(null, { status: 400 })
  }
  if (!raw || raw.length > 512) return new Response(null, { status: 400 })
  let payload = null
  try {
    payload = JSON.parse(raw)
  } catch {
    return new Response(null, { status: 400 })
  }
  try {
    db ??= getDatabase()
    const status = await recordOpen(db.sql, payload)
    return new Response(null, { status })
  } catch (error) {
    const status = error.name === 'MissingDatabaseConnectionError' ? 503 : error.code === '42501' ? 502 : error.code === '42P01' ? 424 : 500
    console.error('Open counter unavailable', error.name, error.code)
    return new Response(null, { status })
  }
}

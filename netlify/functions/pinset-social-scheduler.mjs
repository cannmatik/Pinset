import { getDatabase } from '@netlify/database'
import {
  ensureSeason1ReleaseSetup,
  runScheduledSocialTick
} from './_lib/social.mjs'

export { ensureSeason1ReleaseSetup, runScheduledSocialTick }

export const config = {
  schedule: '*/15 * * * *'
}

let database

export default async () => {
  try {
    const sql = (database ??= getDatabase()).sql
    const summary = await runScheduledSocialTick(sql)
    console.log('[pinset-social-scheduler]', JSON.stringify({
      checked: summary.checked,
      finalized: summary.finalized.length,
      published: summary.published.length,
      errors: summary.errors.length
    }))
    return new Response(JSON.stringify(summary), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  } catch (err) {
    console.error('[pinset-social-scheduler] failed', err?.name, err?.code)
    return new Response(JSON.stringify({ ok: false, error: 'scheduler_error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}

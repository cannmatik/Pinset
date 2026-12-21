import { createHmac, timingSafeEqual } from 'node:crypto'
import { getDatabase } from '@netlify/database'
import { response } from './access.mjs'
import { authorizeEditor } from './social.mjs'

const MAIL_DOMAIN = 'pinsetmantar.com'
const DEFAULT_MAILBOX = `info@${MAIL_DOMAIN}`
const DEFAULT_FORWARD_TO = 'pinsetmantar@gmail.com'
const ALIAS_RE = /^[a-z0-9._-]{1,40}@pinsetmantar\.com$/i
const EMAIL_RE = /^[^\s@<>(),;:"'\\]{1,64}@[^\s@<>(),;:"'\\]{1,190}\.[a-z]{2,}$/i
const SVIX_TOLERANCE_SECONDS = 300
const RESEND_API_BASE = 'https://api.resend.com'

const DEFAULT_ALIASES = Object.freeze([
  Object.freeze({
    address: 'info@pinsetmantar.com',
    display_name: 'Pinset Mantar',
    role_label: 'Genel & İşbirliği'
  }),
  Object.freeze({
    address: 'can@pinsetmantar.com',
    display_name: 'Can Matik',
    role_label: 'Kurucu Ortak'
  }),
  Object.freeze({
    address: 'dogac@pinsetmantar.com',
    display_name: 'Doğaç Berk Erenoğlu',
    role_label: 'Kurucu Ortak'
  }),
  Object.freeze({
    address: 'sude@pinsetmantar.com',
    display_name: 'Sude Erenoğlu',
    role_label: 'Kurucu Ortak'
  })
])

const DELIVERY_EVENT_STATUS = Object.freeze({
  'email.sent': 'sent',
  'email.delivered': 'delivered',
  'email.bounced': 'bounced',
  'email.complained': 'complained'
})

const initializedSqlClients = new WeakSet()

function readEnv(key, envOverride) {
  if (envOverride && typeof envOverride === 'object' && Object.prototype.hasOwnProperty.call(envOverride, key)) {
    const val = envOverride[key]
    return typeof val === 'string' ? val.trim() : ''
  }
  const val = (typeof globalThis.Netlify?.env?.get === 'function' ? globalThis.Netlify.env.get(key) : undefined) ?? process.env[key]
  return typeof val === 'string' ? val.trim() : ''
}

function getResendApiKey(envOverride) {
  return readEnv('PINSET_RESEND_API_KEY', envOverride) || readEnv('RESEND_API_KEY', envOverride)
}

function getDefaultForwardTo(envOverride) {
  const configured = readEnv('PINSET_MAIL_FORWARD_TO', envOverride).toLowerCase()
  return EMAIL_RE.test(configured) ? configured : DEFAULT_FORWARD_TO
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function sanitizeHeaderValue(value, maxLen = 200) {
  return String(value ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

function extractEmailAddress(raw) {
  const str = String(raw ?? '').trim()
  if (!str) return ''
  const angleMatch = /<([^<>]+)>/.exec(str)
  const candidate = (angleMatch ? angleMatch[1] : str).trim().toLowerCase()
  return EMAIL_RE.test(candidate) ? candidate : ''
}

function extractDisplayName(raw) {
  const str = String(raw ?? '').trim()
  if (!str) return ''
  const angleIdx = str.indexOf('<')
  if (angleIdx <= 0) return ''
  return str.slice(0, angleIdx).trim().replace(/^["']|["']$/g, '').trim()
}

function normalizeAddressList(input) {
  if (!input) return []
  const rawItems = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[,;]+/)
      : []
  const out = []
  const seen = new Set()
  for (const item of rawItems) {
    const email = extractEmailAddress(item)
    if (email && !seen.has(email)) {
      seen.add(email)
      out.push(email)
    }
  }
  return out
}

function readHeader(headers, name) {
  if (!headers) return ''
  const target = name.toLowerCase()
  if (typeof headers.get === 'function') {
    return String(headers.get(name) ?? headers.get(target) ?? '').trim()
  }
  if (Array.isArray(headers)) {
    for (const entry of headers) {
      if (entry && String(entry.name || entry.key || '').toLowerCase() === target) {
        return String(entry.value ?? '').trim()
      }
    }
    return ''
  }
  if (typeof headers === 'object') {
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === target) {
        return Array.isArray(v) ? String(v[0] ?? '').trim() : String(v ?? '').trim()
      }
    }
  }
  return ''
}

function findMatchedMailbox(toList, ccList) {
  const candidates = [...normalizeAddressList(toList), ...normalizeAddressList(ccList)]
  for (const addr of candidates) {
    if (addr.endsWith(`@${MAIL_DOMAIN}`)) return addr
  }
  return DEFAULT_MAILBOX
}

function isForwardLoop({ headers, fromEmail, subject }) {
  const forwardedFlag = readHeader(headers, 'x-pinset-forwarded')
  if (forwardedFlag) return true

  const autoSubmitted = readHeader(headers, 'auto-submitted').toLowerCase()
  if (autoSubmitted === 'auto-forwarded') return true

  const subj = String(subject ?? '').trimStart()
  if (/@pinsetmantar\.com/i.test(String(fromEmail || '')) && subj.startsWith('[Pinset')) {
    return true
  }

  return false
}

function formatFromHeader(displayName, address) {
  const cleanName = sanitizeHeaderValue(displayName, 80).replace(/["<>]/g, '')
  return cleanName ? `${cleanName} <${address}>` : address
}

function plainTextToHtmlParagraphs(text) {
  const normalized = String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
  if (!normalized) return '<p style="margin:0;color:#4C5B55;">(Metin içeriği yok)</p>'
  return normalized
    .split(/\n{2,}/)
    .map(block => {
      const inner = escapeHtml(block).replaceAll('\n', '<br>')
      return `<p style="margin:0 0 14px;line-height:1.6;color:#1D2B26;font-size:15px;">${inner}</p>`
    })
    .join('')
}

function buildForwardEnvelope({ mailbox, fromRaw, fromEmail, subject, receivedAt, originalHtml, originalText }) {
  const safeMailbox = escapeHtml(mailbox)
  const safeFrom = escapeHtml(fromRaw || fromEmail || '(Bilinmeyen gönderici)')
  const safeSubject = escapeHtml(subject || '(Konusuz)')
  const safeTime = escapeHtml(receivedAt || new Date().toISOString())

  const bannerHtml = [
    '<div style="margin:0 0 18px;padding:14px 16px;background:#0E2922;border-bottom:3px solid #F5BF7B;border-radius:6px;font-family:Arial,Helvetica,sans-serif;color:#FFF8EC;font-size:13px;line-height:1.5;">',
    '<div style="color:#F5BF7B;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;font-size:11px;margin-bottom:6px;">PINSET MAIL YONLENDIRME</div>',
    `<div><strong>Alıcı Kutu:</strong> ${safeMailbox}</div>`,
    `<div><strong>Gönderen:</strong> ${safeFrom}</div>`,
    `<div><strong>Konu:</strong> ${safeSubject}</div>`,
    `<div><strong>Tarih:</strong> ${safeTime}</div>`,
    '</div>'
  ].join('')

  const bodySectionHtml = originalHtml
    ? `<div style="font-family:Arial,Helvetica,sans-serif;color:#1D2B26;">${originalHtml}</div>`
    : `<div style="padding:18px;background:#FFF8EC;border:1px solid #E2D5BE;border-radius:6px;font-family:Arial,Helvetica,sans-serif;">${plainTextToHtmlParagraphs(originalText)}</div>`

  const footerHtml = '<div style="margin-top:20px;padding-top:12px;border-top:1px solid #D9CCB4;color:#5B6B65;font-family:Arial,Helvetica,sans-serif;font-size:12px;">Beşiktaş, İstanbul · pinsetmantar.com</div>'

  const html = `<!DOCTYPE html><html lang="tr"><body style="margin:0;padding:16px;background:#F5EFE2;">${bannerHtml}${bodySectionHtml}${footerHtml}</body></html>`

  const text = [
    '--- PINSET MAIL YÖNLENDİRME ---',
    `Alıcı Kutu: ${mailbox}`,
    `Gönderen: ${fromRaw || fromEmail || '(Bilinmeyen gönderici)'}`,
    `Konu: ${subject || '(Konusuz)'}`,
    `Tarih: ${receivedAt || new Date().toISOString()}`,
    '-------------------------------',
    '',
    String(originalText || '').trim() || '(Metin içeriği bulunmuyor. HTML görünümünü kontrol edin.)',
    '',
    'Beşiktaş, İstanbul · pinsetmantar.com'
  ].join('\n')

  return { html, text }
}

export function wrapPinsetEmailHtml({ subject, bodyText, senderName, senderEmail }) {
  const safeSubject = escapeHtml(subject || 'Pinset Mantar')
  const safeSenderName = escapeHtml(senderName || 'Pinset Mantar')
  const safeSenderEmail = escapeHtml(senderEmail || DEFAULT_MAILBOX)
  const paragraphsHtml = plainTextToHtmlParagraphs(bodyText)

  return [
    '<!DOCTYPE html>',
    '<html lang="tr">',
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>',
    '<body style="margin:0;padding:24px 12px;background-color:#EFE7D6;font-family:Arial,Helvetica,sans-serif;color:#1D2B26;">',
    '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;border-collapse:collapse;background:#FFF8EC;border:2px solid #0E2922;border-radius:8px;overflow:hidden;">',
    '<tr><td style="background:#0E2922;padding:20px 24px;border-bottom:4px solid #F5BF7B;">',
    '<div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#F5BF7B;margin-bottom:4px;">PINSET MANTAR</div>',
    `<h1 style="margin:0;font-size:20px;line-height:1.3;color:#FFF8EC;font-weight:700;">${safeSubject}</h1>`,
    '</td></tr>',
    '<tr><td style="padding:24px;background:#FFF8EC;color:#1D2B26;">',
    paragraphsHtml,
    '<div style="margin-top:20px;padding-top:14px;border-top:1px solid #DFD3BA;font-size:13px;color:#3A4B44;line-height:1.5;">',
    `<strong style="color:#0E2922;">${safeSenderName}</strong><br>`,
    `<span>${safeSenderEmail}</span>`,
    '</div>',
    '</td></tr>',
    '<tr><td style="background:#0E2922;padding:12px 24px;border-top:1px solid #F5BF7B;font-size:12px;color:#F5BF7B;text-align:center;">',
    'Beşiktaş, İstanbul · pinsetmantar.com',
    '</td></tr>',
    '</table>',
    '</body></html>'
  ].join('')
}

export async function ensureMailSchema(sql) {
  if (typeof sql === 'function' && initializedSqlClients.has(sql)) {
    return
  }

  await sql`
    CREATE TABLE IF NOT EXISTS pinset_mail_aliases (
      address text PRIMARY KEY,
      display_name text NOT NULL DEFAULT '',
      role_label text NOT NULL DEFAULT '',
      forward_to text NOT NULL DEFAULT 'pinsetmantar@gmail.com',
      forward_enabled boolean NOT NULL DEFAULT true,
      can_send boolean NOT NULL DEFAULT true,
      is_active boolean NOT NULL DEFAULT true,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `

  await sql`
    CREATE TABLE IF NOT EXISTS pinset_mail_messages (
      id bigserial PRIMARY KEY,
      direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
      resend_email_id text UNIQUE,
      in_reply_to text,
      mailbox_address text NOT NULL,
      from_email text NOT NULL,
      to_emails text[] NOT NULL DEFAULT '{}',
      reply_to text,
      subject text NOT NULL DEFAULT '',
      body_html text,
      body_text text,
      status text NOT NULL DEFAULT 'received',
      forwarded_to text,
      forward_resend_id text,
      error_message text,
      created_by text,
      created_at timestamptz NOT NULL DEFAULT now(),
      last_event_at timestamptz NOT NULL DEFAULT now()
    )
  `

  await sql`
    CREATE INDEX IF NOT EXISTS pinset_mail_messages_created_at_idx
      ON pinset_mail_messages (created_at DESC)
  `

  await sql`
    CREATE INDEX IF NOT EXISTS pinset_mail_messages_mailbox_created_idx
      ON pinset_mail_messages (mailbox_address, created_at DESC)
  `

  await sql`
    CREATE INDEX IF NOT EXISTS pinset_mail_messages_direction_created_idx
      ON pinset_mail_messages (direction, created_at DESC)
  `

  await sql`
    CREATE TABLE IF NOT EXISTS pinset_mail_webhook_events (
      id bigserial PRIMARY KEY,
      svix_id text UNIQUE NOT NULL,
      event_type text NOT NULL,
      resend_email_id text,
      recipient_email text,
      payload jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `

  for (const seed of DEFAULT_ALIASES) {
    await sql`
      INSERT INTO pinset_mail_aliases (
        address, display_name, role_label, forward_to, forward_enabled, can_send, is_active
      ) VALUES (
        ${seed.address}, ${seed.display_name}, ${seed.role_label}, ${DEFAULT_FORWARD_TO}, true, true, true
      )
      ON CONFLICT (address) DO NOTHING
    `
  }

  if (typeof sql === 'function') {
    initializedSqlClients.add(sql)
  }
}

export function verifySvixSignature({ rawBody, headers, secret, nowMs = Date.now() }) {
  if (!secret || typeof secret !== 'string') {
    return { ok: false, reason: 'missing_secret' }
  }
  const svixId = readHeader(headers, 'svix-id')
  const svixTimestamp = readHeader(headers, 'svix-timestamp')
  const svixSignature = readHeader(headers, 'svix-signature')
  if (!svixId || !svixTimestamp || !svixSignature) {
    return { ok: false, reason: 'missing_headers' }
  }
  if (!/^\d{9,13}$/.test(svixTimestamp)) {
    return { ok: false, reason: 'invalid_timestamp' }
  }
  const tsSeconds = Number(svixTimestamp)
  const nowSeconds = Math.floor(nowMs / 1000)
  if (!Number.isFinite(tsSeconds) || Math.abs(nowSeconds - tsSeconds) > SVIX_TOLERANCE_SECONDS) {
    return { ok: false, reason: 'timestamp_out_of_range' }
  }

  const trimmedSecret = secret.trim()
  const base64Secret = trimmedSecret.startsWith('whsec_') ? trimmedSecret.slice(6) : trimmedSecret
  if (!base64Secret) {
    return { ok: false, reason: 'invalid_secret' }
  }
  const keyBytes = Buffer.from(base64Secret, 'base64')
  if (!keyBytes.length) {
    return { ok: false, reason: 'invalid_secret' }
  }

  const signedContent = `${svixId}.${svixTimestamp}.${String(rawBody ?? '')}`
  const expectedBase64 = createHmac('sha256', keyBytes).update(signedContent, 'utf8').digest('base64')
  const expectedBuf = Buffer.from(expectedBase64, 'utf8')

  const entries = svixSignature.split(/\s+/).filter(Boolean)
  let matched = false
  for (const entry of entries) {
    const commaIdx = entry.indexOf(',')
    if (commaIdx <= 0) continue
    const version = entry.slice(0, commaIdx)
    const sig = entry.slice(commaIdx + 1)
    if (version !== 'v1' || !sig) continue
    const actualBuf = Buffer.from(sig, 'utf8')
    if (actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf)) {
      matched = true
      break
    }
  }

  if (!matched) {
    return { ok: false, reason: 'signature_mismatch' }
  }
  return { ok: true, svixId, timestamp: tsSeconds }
}

async function resendRequest(path, { method = 'GET', apiKey, body, fetchImpl = fetch }) {
  const headers = {
    Authorization: `Bearer ${apiKey}`
  }
  const init = {
    method,
    headers,
    signal: AbortSignal.timeout(15000)
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  const res = await fetchImpl(`${RESEND_API_BASE}${path}`, init)
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const errMsg = String(json?.message || json?.error?.message || json?.name || `Resend HTTP ${res.status}`).slice(0, 300)
    const err = new Error(errMsg)
    err.status = res.status
    throw err
  }
  return json
}

function getRequestSearchParams(request) {
  const rawUrl = request?.url
  if (!rawUrl || typeof rawUrl !== 'string') return new URLSearchParams()
  try {
    return new URL(rawUrl, 'https://pinsetmantar.com').searchParams
  } catch {
    return new URLSearchParams()
  }
}

export async function handleResendWebhook(request, deps = {}) {
  if (request.method !== 'POST') {
    return response(405, { error: 'Method not allowed' })
  }

  const webhookSecret = readEnv('RESEND_WEBHOOK_SECRET', deps.env)
  if (!webhookSecret) {
    return response(503, { error: 'RESEND_WEBHOOK_SECRET tanımlı değil.' })
  }

  const rawBody = await request.text()
  const verified = verifySvixSignature({
    rawBody,
    headers: request.headers,
    secret: webhookSecret,
    nowMs: deps.nowMs ?? Date.now()
  })
  if (!verified.ok) {
    return response(401, { error: 'Geçersiz webhook imzası.', reason: verified.reason })
  }

  let payload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return response(400, { error: 'Geçersiz JSON gövdesi.' })
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return response(400, { error: 'Geçersiz webhook yükü.' })
  }

  const eventType = String(payload.type || '').trim().slice(0, 100)
  const data = payload.data && typeof payload.data === 'object' ? payload.data : {}
  const resendEmailId = String(data.email_id || data.id || '').trim() || null
  const recipients = normalizeAddressList(data.to)
  const recipientEmail = recipients[0] || null

  const sql = deps.sql ?? (deps.getDb ? deps.getDb() : getDatabase()).sql
  const fetchImpl = deps.fetchImpl ?? fetch
  await ensureMailSchema(sql)

  const insertedEvents = await sql`
    INSERT INTO pinset_mail_webhook_events (svix_id, event_type, resend_email_id, recipient_email, payload)
    VALUES (${verified.svixId}, ${eventType}, ${resendEmailId}, ${recipientEmail}, ${JSON.stringify(payload)}::jsonb)
    ON CONFLICT (svix_id) DO NOTHING
    RETURNING id
  `
  if (!insertedEvents.length) {
    return response(200, { ok: true, duplicate: true })
  }

  if (eventType === 'email.received') {
    const apiKey = getResendApiKey(deps.env)
    let detail = {}
    let fetchError = ''
    if (resendEmailId && apiKey) {
      try {
        detail = await resendRequest(`/emails/receiving/${encodeURIComponent(resendEmailId)}`, {
          method: 'GET',
          apiKey,
          fetchImpl
        })
      } catch (err) {
        fetchError = String(err?.message || 'Alınan e-posta içeriği çekilemedi.').slice(0, 300)
      }
    } else if (!apiKey) {
      fetchError = 'RESEND_API_KEY tanımlı değil.'
    }

    const fromRaw = String(detail.from || data.from || '').trim()
    const fromEmail = extractEmailAddress(fromRaw) || fromRaw.toLowerCase()
    const toList = normalizeAddressList(detail.to ?? data.to)
    const ccList = normalizeAddressList(detail.cc ?? data.cc)
    const mailbox = findMatchedMailbox(toList, ccList)
    const subject = sanitizeHeaderValue(detail.subject ?? data.subject ?? '', 300)
    const bodyHtml = typeof detail.html === 'string' ? detail.html : null
    const bodyText = typeof detail.text === 'string' ? detail.text : null
    const replyToRaw = Array.isArray(detail.reply_to) ? detail.reply_to[0] : (detail.reply_to ?? data.reply_to)
    const replyTo = extractEmailAddress(replyToRaw) || (EMAIL_RE.test(fromEmail) ? fromEmail : null)
    const headers = detail.headers ?? data.headers ?? null
    const messageIdHeader = readHeader(headers, 'message-id') || null
    const receivedAt = String(detail.created_at || payload.created_at || new Date().toISOString())

    const aliasRows = await sql`
      SELECT address, display_name, role_label, forward_to, forward_enabled, can_send, is_active
      FROM pinset_mail_aliases
      WHERE address = ${mailbox}
      LIMIT 1
    `
    const alias = aliasRows[0] || null
    const defaultForwardTo = getDefaultForwardTo(deps.env)
    const forwardTarget = (alias?.forward_to && EMAIL_RE.test(String(alias.forward_to).toLowerCase()))
      ? String(alias.forward_to).toLowerCase()
      : defaultForwardTo
    const shouldForwardByAlias = alias ? (alias.is_active !== false && alias.forward_enabled !== false) : true

    const insertedMsgs = await sql`
      INSERT INTO pinset_mail_messages (
        direction, resend_email_id, in_reply_to, mailbox_address, from_email, to_emails,
        reply_to, subject, body_html, body_text, status, error_message, last_event_at
      ) VALUES (
        'inbound', ${resendEmailId}, ${messageIdHeader}, ${mailbox}, ${fromEmail || 'unknown'}, ${toList.length ? toList : [mailbox]},
        ${replyTo}, ${subject}, ${bodyHtml}, ${bodyText}, 'received', ${fetchError || null}, now()
      )
      ON CONFLICT (resend_email_id) DO NOTHING
      RETURNING id
    `

    if (!insertedMsgs.length) {
      return response(200, { ok: true, duplicate_email: true })
    }
    const msgId = insertedMsgs[0].id

    const looped = isForwardLoop({ headers, fromEmail: fromEmail || fromRaw, subject })
    if (looped) {
      await sql`
        UPDATE pinset_mail_messages
        SET status = 'received_no_forward', error_message = ${fetchError || 'Döngü koruması nedeniyle yönlendirme atlandı.'}, last_event_at = now()
        WHERE id = ${msgId}
      `
      return response(200, { ok: true, id: msgId, forwarded: false, skipped_reason: 'loop_guard' })
    }

    if (!shouldForwardByAlias || !forwardTarget) {
      return response(200, { ok: true, id: msgId, forwarded: false, skipped_reason: 'forward_disabled' })
    }

    if (!apiKey) {
      await sql`
        UPDATE pinset_mail_messages
        SET status = 'forward_failed', error_message = 'RESEND_API_KEY tanımlı değil.', last_event_at = now()
        WHERE id = ${msgId}
      `
      return response(200, { ok: true, id: msgId, forwarded: false, error: 'missing_api_key' })
    }

    const envelope = buildForwardEnvelope({
      mailbox,
      fromRaw,
      fromEmail,
      subject,
      receivedAt,
      originalHtml: bodyHtml,
      originalText: bodyText
    })
    const forwardPayload = {
      from: `Pinset Mail Yönlendirme <${DEFAULT_MAILBOX}>`,
      to: [forwardTarget],
      subject: sanitizeHeaderValue(`[Pinset → ${mailbox}] ${subject || '(Konusuz)'}`, 240),
      html: envelope.html,
      text: envelope.text,
      headers: {
        'X-Pinset-Forwarded': '1',
        'Auto-Submitted': 'auto-forwarded'
      }
    }
    if (replyTo && EMAIL_RE.test(replyTo)) {
      forwardPayload.reply_to = replyTo
    }

    try {
      const fwdRes = await resendRequest('/emails', {
        method: 'POST',
        apiKey,
        body: forwardPayload,
        fetchImpl
      })
      const forwardResendId = String(fwdRes?.id || '').trim() || null
      await sql`
        UPDATE pinset_mail_messages
        SET status = 'forwarded', forwarded_to = ${forwardTarget}, forward_resend_id = ${forwardResendId}, error_message = ${fetchError || null}, last_event_at = now()
        WHERE id = ${msgId}
      `
      return response(200, { ok: true, id: msgId, forwarded: true, forwarded_to: forwardTarget, forward_resend_id: forwardResendId })
    } catch (err) {
      const errMsg = String(err?.message || 'Yönlendirme başarısız.').slice(0, 300)
      await sql`
        UPDATE pinset_mail_messages
        SET status = 'forward_failed', error_message = ${errMsg}, last_event_at = now()
        WHERE id = ${msgId}
      `
      return response(200, { ok: true, id: msgId, forwarded: false, error: errMsg })
    }
  }

  if (Object.prototype.hasOwnProperty.call(DELIVERY_EVENT_STATUS, eventType) && resendEmailId) {
    const nextStatus = DELIVERY_EVENT_STATUS[eventType]
    const eventError = (nextStatus === 'bounced' || nextStatus === 'complained')
      ? String(data.bounce?.message || data.reason || '').trim().slice(0, 300) || null
      : null
    if (eventError) {
      await sql`
        UPDATE pinset_mail_messages
        SET status = ${nextStatus}, error_message = ${eventError}, last_event_at = now()
        WHERE resend_email_id = ${resendEmailId}
      `
    } else {
      await sql`
        UPDATE pinset_mail_messages
        SET status = ${nextStatus}, last_event_at = now()
        WHERE resend_email_id = ${resendEmailId}
      `
    }
    return response(200, { ok: true, status: nextStatus })
  }

  return response(200, { ok: true, ignored: true, event_type: eventType })
}

export async function handleMailAdmin(sql, user, method, body, _probe, request, deps = {}) {
  const auth = await authorizeEditor(sql, user)
  if (!auth) {
    return response(403, { error: 'Bu panele erişim yetkiniz yok.' })
  }

  await ensureMailSchema(sql)
  const fetchImpl = deps.fetchImpl ?? fetch
  const apiKey = getResendApiKey(deps.env)
  const webhookSecret = readEnv('RESEND_WEBHOOK_SECRET', deps.env)
  const defaultForwardTo = getDefaultForwardTo(deps.env)

  if (method === 'GET') {
    const params = getRequestSearchParams(request)
    const rawMsgId = params.get('messageId')
    if (rawMsgId !== null && rawMsgId !== '') {
      if (!/^\d+$/.test(rawMsgId)) {
        return response(400, { error: 'Geçersiz messageId.' })
      }
      const rows = await sql`
        SELECT id, direction, resend_email_id, in_reply_to, mailbox_address, from_email, to_emails,
               reply_to, subject, body_html, body_text, status, forwarded_to, forward_resend_id,
               error_message, created_by, created_at, last_event_at
        FROM pinset_mail_messages
        WHERE id = ${Number(rawMsgId)}
        LIMIT 1
      `
      if (!rows.length) {
        return response(404, { error: 'Mesaj bulunamadı.' })
      }
      return response(200, { ok: true, message: rows[0] })
    }

    const directionParam = String(params.get('direction') || '').trim().toLowerCase()
    const direction = (directionParam === 'inbound' || directionParam === 'outbound') ? directionParam : ''
    const mailboxParam = String(params.get('mailbox') || '').trim().toLowerCase()
    const mailbox = ALIAS_RE.test(mailboxParam) ? mailboxParam : ''
    const rawLimit = Number(params.get('limit') || 50)
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200) : 50

    const aliases = await sql`
      SELECT address, display_name, role_label, forward_to, forward_enabled, can_send, is_active, updated_at
      FROM pinset_mail_aliases
      ORDER BY CASE WHEN address = 'info@pinsetmantar.com' THEN 0 ELSE 1 END, address ASC
    `

    let messages
    if (direction && mailbox) {
      messages = await sql`
        SELECT id, direction, resend_email_id, in_reply_to, mailbox_address, from_email, to_emails,
               reply_to, subject, status, forwarded_to, forward_resend_id, error_message, created_by,
               created_at, last_event_at,
               LEFT(COALESCE(body_text, ''), 240) AS preview_text
        FROM pinset_mail_messages
        WHERE direction = ${direction} AND mailbox_address = ${mailbox}
        ORDER BY created_at DESC, id DESC
        LIMIT ${limit}
      `
    } else if (direction) {
      messages = await sql`
        SELECT id, direction, resend_email_id, in_reply_to, mailbox_address, from_email, to_emails,
               reply_to, subject, status, forwarded_to, forward_resend_id, error_message, created_by,
               created_at, last_event_at,
               LEFT(COALESCE(body_text, ''), 240) AS preview_text
        FROM pinset_mail_messages
        WHERE direction = ${direction}
        ORDER BY created_at DESC, id DESC
        LIMIT ${limit}
      `
    } else if (mailbox) {
      messages = await sql`
        SELECT id, direction, resend_email_id, in_reply_to, mailbox_address, from_email, to_emails,
               reply_to, subject, status, forwarded_to, forward_resend_id, error_message, created_by,
               created_at, last_event_at,
               LEFT(COALESCE(body_text, ''), 240) AS preview_text
        FROM pinset_mail_messages
        WHERE mailbox_address = ${mailbox}
        ORDER BY created_at DESC, id DESC
        LIMIT ${limit}
      `
    } else {
      messages = await sql`
        SELECT id, direction, resend_email_id, in_reply_to, mailbox_address, from_email, to_emails,
               reply_to, subject, status, forwarded_to, forward_resend_id, error_message, created_by,
               created_at, last_event_at,
               LEFT(COALESCE(body_text, ''), 240) AS preview_text
        FROM pinset_mail_messages
        ORDER BY created_at DESC, id DESC
        LIMIT ${limit}
      `
    }

    const statRows = await sql`
      SELECT
        COUNT(*) FILTER (WHERE direction = 'inbound')::int AS inbound,
        COUNT(*) FILTER (WHERE direction = 'inbound' AND status = 'forwarded')::int AS forwarded,
        COUNT(*) FILTER (WHERE direction = 'outbound')::int AS outbound
      FROM pinset_mail_messages
    `
    const s = statRows[0] || {}
    const activeAliases = aliases.filter(a => a.is_active !== false).length

    return response(200, {
      ok: true,
      configured: {
        resend_api_key: Boolean(apiKey),
        webhook_secret: Boolean(webhookSecret),
        default_forward_to: defaultForwardTo
      },
      stats: {
        inbound: Number(s.inbound || 0),
        forwarded: Number(s.forwarded || 0),
        outbound: Number(s.outbound || 0),
        active_aliases: activeAliases
      },
      aliases,
      messages
    })
  }

  if (method !== 'POST') {
    return response(405, { error: 'Method not allowed' })
  }

  const action = String(body?.action || '').trim().toLowerCase()

  if (action === 'send') {
    const fromAddress = String(body.from_address || '').trim().toLowerCase()
    if (!fromAddress.endsWith(`@${MAIL_DOMAIN}`) || !ALIAS_RE.test(fromAddress)) {
      return response(400, { error: 'Gönderici yalnızca aktif @pinsetmantar.com adresi olabilir.' })
    }
    const aliasRows = await sql`
      SELECT address, display_name, role_label, forward_to, forward_enabled, can_send, is_active
      FROM pinset_mail_aliases
      WHERE address = ${fromAddress}
      LIMIT 1
    `
    const alias = aliasRows[0]
    if (!alias || alias.is_active === false || alias.can_send === false) {
      return response(403, { error: 'Bu gönderici adresi aktif değil veya gönderim izni yok.' })
    }

    const toList = normalizeAddressList(body.to)
    if (toList.length < 1 || toList.length > 10) {
      return response(400, { error: 'Alıcı alanı 1 ile 10 arasında geçerli e-posta adresi içermelidir.' })
    }

    const subject = sanitizeHeaderValue(body.subject || '', 200)
    if (!subject) {
      return response(400, { error: 'Konu alanı zorunludur.' })
    }

    const bodyText = String(body.text ?? body.body_text ?? '').trim()
    if (!bodyText || bodyText.length > 100000) {
      return response(400, { error: 'Mesaj metni boş olamaz.' })
    }

    if (!apiKey) {
      return response(503, { error: 'RESEND_API_KEY tanımlı değil.' })
    }

    const useBrandTemplate = body.use_brand_template !== false
    const htmlContent = useBrandTemplate
      ? wrapPinsetEmailHtml({
          subject,
          bodyText,
          senderName: alias.display_name || fromAddress,
          senderEmail: fromAddress
        })
      : (typeof body.html === 'string' && body.html.trim() ? body.html : undefined)

    const inReplyTo = body.in_reply_to ? sanitizeHeaderValue(body.in_reply_to, 250) : null
    const replyTo = body.reply_to ? extractEmailAddress(body.reply_to) : fromAddress

    const payload = {
      from: formatFromHeader(alias.display_name, fromAddress),
      to: toList,
      subject,
      text: bodyText
    }
    if (htmlContent) payload.html = htmlContent
    if (replyTo) payload.reply_to = replyTo
    if (inReplyTo) {
      payload.headers = {
        'In-Reply-To': inReplyTo,
        References: inReplyTo
      }
    }

    try {
      const sent = await resendRequest('/emails', {
        method: 'POST',
        apiKey,
        body: payload,
        fetchImpl
      })
      const resendId = String(sent?.id || '').trim() || null
      const saved = await sql`
        INSERT INTO pinset_mail_messages (
          direction, resend_email_id, in_reply_to, mailbox_address, from_email, to_emails,
          reply_to, subject, body_html, body_text, status, created_by, last_event_at
        ) VALUES (
          'outbound', ${resendId}, ${inReplyTo}, ${fromAddress}, ${fromAddress}, ${toList},
          ${replyTo || null}, ${subject}, ${htmlContent || null}, ${bodyText}, 'sent', ${auth.email}, now()
        )
        RETURNING *
      `
      return response(200, { ok: true, id: saved[0]?.id, resend_email_id: resendId, message: saved[0] })
    } catch (err) {
      const errMsg = String(err?.message || 'E-posta gönderilemedi.').slice(0, 300)
      await sql`
        INSERT INTO pinset_mail_messages (
          direction, in_reply_to, mailbox_address, from_email, to_emails,
          reply_to, subject, body_html, body_text, status, error_message, created_by, last_event_at
        ) VALUES (
          'outbound', ${inReplyTo}, ${fromAddress}, ${fromAddress}, ${toList},
          ${replyTo || null}, ${subject}, ${htmlContent || null}, ${bodyText}, 'failed', ${errMsg}, ${auth.email}, now()
        )
      `
      return response(502, { error: errMsg })
    }
  }

  if (action === 'upsert_alias') {
    const address = String(body.address || '').trim().toLowerCase()
    if (!ALIAS_RE.test(address)) {
      return response(400, { error: 'Geçersiz alias adresi (@pinsetmantar.com).' })
    }
    const forwardTo = extractEmailAddress(body.forward_to)
    if (!forwardTo) {
      return response(400, { error: 'Geçerli bir yönlendirme e-posta adresi girin.' })
    }
    const displayName = sanitizeHeaderValue(body.display_name || '', 80)
    const roleLabel = sanitizeHeaderValue(body.role_label || '', 80)
    const forwardEnabled = body.forward_enabled !== false
    const canSend = body.can_send !== false
    const isActive = body.is_active !== false

    const rows = await sql`
      INSERT INTO pinset_mail_aliases (
        address, display_name, role_label, forward_to, forward_enabled, can_send, is_active, updated_at
      ) VALUES (
        ${address}, ${displayName}, ${roleLabel}, ${forwardTo}, ${forwardEnabled}, ${canSend}, ${isActive}, now()
      )
      ON CONFLICT (address) DO UPDATE SET
        display_name = EXCLUDED.display_name,
        role_label = EXCLUDED.role_label,
        forward_to = EXCLUDED.forward_to,
        forward_enabled = EXCLUDED.forward_enabled,
        can_send = EXCLUDED.can_send,
        is_active = EXCLUDED.is_active,
        updated_at = now()
      RETURNING *
    `
    return response(200, { ok: true, alias: rows[0] })
  }

  if (action === 'delete_alias') {
    const address = String(body.address || '').trim().toLowerCase()
    if (!ALIAS_RE.test(address)) {
      return response(400, { error: 'Geçersiz alias adresi.' })
    }
    if (address === DEFAULT_MAILBOX) {
      return response(400, { error: 'info@pinsetmantar.com ana posta kutusu silinemez.' })
    }
    const deleted = await sql`
      DELETE FROM pinset_mail_aliases
      WHERE address = ${address}
      RETURNING address
    `
    if (!deleted.length) {
      return response(404, { error: 'Alias bulunamadı.' })
    }
    return response(200, { ok: true, deleted: deleted[0].address })
  }

  if (action === 'sync_inbound') {
    if (!apiKey) {
      return response(503, { error: 'RESEND_API_KEY tanımlı değil.' })
    }
    let listRes
    try {
      listRes = await resendRequest('/emails/receiving', {
        method: 'GET',
        apiKey,
        fetchImpl
      })
    } catch (err) {
      return response(502, { error: String(err?.message || 'Alınan e-postalar listelenemedi.').slice(0, 300) })
    }
    const items = Array.isArray(listRes?.data)
      ? listRes.data
      : Array.isArray(listRes?.emails)
        ? listRes.emails
        : []

    let imported = 0
    let skipped = 0
    const errors = []

    for (const item of items) {
      const emailId = String(item?.id || item?.email_id || '').trim()
      if (!emailId) {
        skipped += 1
        continue
      }
      const existing = await sql`
        SELECT id FROM pinset_mail_messages WHERE resend_email_id = ${emailId} LIMIT 1
      `
      if (existing.length) {
        skipped += 1
        continue
      }
      try {
        const detail = await resendRequest(`/emails/receiving/${encodeURIComponent(emailId)}`, {
          method: 'GET',
          apiKey,
          fetchImpl
        })
        const fromRaw = String(detail.from || item.from || '').trim()
        const fromEmail = extractEmailAddress(fromRaw) || fromRaw.toLowerCase()
        const toList = normalizeAddressList(detail.to ?? item.to)
        const ccList = normalizeAddressList(detail.cc ?? item.cc)
        const mailbox = findMatchedMailbox(toList, ccList)
        const subject = sanitizeHeaderValue(detail.subject ?? item.subject ?? '', 300)
        const bodyHtml = typeof detail.html === 'string' ? detail.html : null
        const bodyText = typeof detail.text === 'string' ? detail.text : null
        const headers = detail.headers ?? item.headers ?? null
        const inReplyTo = readHeader(headers, 'message-id') || null
        const replyToRaw = Array.isArray(detail.reply_to) ? detail.reply_to[0] : (detail.reply_to ?? item.reply_to)
        const replyTo = extractEmailAddress(replyToRaw) || (EMAIL_RE.test(fromEmail) ? fromEmail : null)
        const inserted = await sql`
          INSERT INTO pinset_mail_messages (
            direction, resend_email_id, in_reply_to, mailbox_address, from_email, to_emails,
            reply_to, subject, body_html, body_text, status, created_by, last_event_at
          ) VALUES (
            'inbound', ${emailId}, ${inReplyTo}, ${mailbox}, ${fromEmail || 'unknown'}, ${toList.length ? toList : [mailbox]},
            ${replyTo}, ${subject}, ${bodyHtml}, ${bodyText}, 'received', ${auth.email}, now()
          )
          ON CONFLICT (resend_email_id) DO NOTHING
          RETURNING id
        `
        if (inserted.length) {
          imported += 1
        } else {
          skipped += 1
        }
      } catch (err) {
        errors.push({ id: emailId, error: String(err?.message || 'İçe aktarılamadı.').slice(0, 160) })
      }
    }

    return response(200, { ok: true, scanned: items.length, imported, skipped, errors })
  }

  if (action === 'test_forward') {
    if (!apiKey) {
      return response(503, { error: 'RESEND_API_KEY tanımlı değil.' })
    }
    const requestedAddress = String(body.address || DEFAULT_MAILBOX).trim().toLowerCase()
    const aliasRows = ALIAS_RE.test(requestedAddress)
      ? await sql`SELECT address, display_name, forward_to FROM pinset_mail_aliases WHERE address = ${requestedAddress} LIMIT 1`
      : []
    const alias = aliasRows[0] || null
    const target = (alias?.forward_to && EMAIL_RE.test(String(alias.forward_to).toLowerCase()))
      ? String(alias.forward_to).toLowerCase()
      : defaultForwardTo

    const subject = 'Pinset Mail Yönlendirme Testi'
    const bodyText = `Bu ileti ${alias?.address || DEFAULT_MAILBOX} kutusu için otomatik yönlendirme ayarlarının çalıştığını doğrulamak üzere gönderildi.\n\nTarih: ${new Date().toISOString()}\nTetikleyen: ${auth.email}`
    const html = wrapPinsetEmailHtml({
      subject,
      bodyText,
      senderName: alias?.display_name || 'Pinset Mantar',
      senderEmail: DEFAULT_MAILBOX
    })

    try {
      const sent = await resendRequest('/emails', {
        method: 'POST',
        apiKey,
        body: {
          from: `Pinset Mail <${DEFAULT_MAILBOX}>`,
          to: [target],
          subject,
          html,
          text: bodyText,
          headers: {
            'X-Pinset-Forwarded': '1',
            'Auto-Submitted': 'auto-forwarded'
          }
        },
        fetchImpl
      })
      const resendId = String(sent?.id || '').trim() || null
      const saved = await sql`
        INSERT INTO pinset_mail_messages (
          direction, resend_email_id, mailbox_address, from_email, to_emails,
          reply_to, subject, body_html, body_text, status, forwarded_to, forward_resend_id,
          created_by, last_event_at
        ) VALUES (
          'outbound', ${resendId}, ${alias?.address || DEFAULT_MAILBOX}, ${DEFAULT_MAILBOX}, ${[target]},
          ${DEFAULT_MAILBOX}, ${subject}, ${html}, ${bodyText}, 'sent', ${target}, ${resendId},
          ${auth.email}, now()
        )
        RETURNING *
      `
      return response(200, { ok: true, id: saved[0]?.id, resend_email_id: resendId, target, message: saved[0] })
    } catch (err) {
      return response(502, { error: String(err?.message || 'Test e-postası gönderilemedi.').slice(0, 300) })
    }
  }

  return response(400, { error: 'Geçersiz mail işlemi.' })
}

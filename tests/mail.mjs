import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import mailFn from '../netlify/functions/pinset-mail.mjs'
import mailWebhookFn from '../netlify/functions/pinset-mail-webhook.mjs'
import {
  ensureMailSchema,
  verifySvixSignature,
  wrapPinsetEmailHtml,
  handleResendWebhook,
  handleMailAdmin
} from '../netlify/functions/_lib/mail.mjs'

const owner = {
  sub: 'owner-1',
  auth_time: Math.floor(Date.now() / 1000),
  email: 'owner@example.org',
  email_verified: true,
  firebase: { sign_in_provider: 'google.com' }
}
const editor = { ...owner, sub: 'editor-1', email: 'editor@example.org' }
const stranger = { ...owner, sub: 'stranger-1', email: 'stranger@example.org' }
process.env.PINSET_OWNER_EMAIL = owner.email

const TEST_SECRET_RAW = randomBytes(24)
const TEST_WEBHOOK_SECRET = `whsec_${TEST_SECRET_RAW.toString('base64')}`
const TEST_API_KEY = 're_test_mock_key_12345'

function signSvix(rawBody, { id, timestamp, secret = TEST_WEBHOOK_SECRET }) {
  const b64 = secret.startsWith('whsec_') ? secret.slice(6) : secret
  const key = Buffer.from(b64, 'base64')
  const sig = createHmac('sha256', key)
    .update(`${id}.${timestamp}.${rawBody}`, 'utf8')
    .digest('base64')
  return {
    'svix-id': id,
    'svix-timestamp': String(timestamp),
    'svix-signature': `v1,${sig}`
  }
}

function createMockDb(initialEditors = [editor.email]) {
  const editors = new Set(initialEditors.map(e => e.toLowerCase()))
  const aliases = new Map()
  const messages = []
  const webhookEvents = new Map()
  let nextMsgId = 1
  let nextEventId = 1
  let ddlCalls = 0

  async function sql(strings, ...values) {
    const query = strings.join('?').replace(/\s+/g, ' ').trim()

    if (query.startsWith('CREATE TABLE') || query.startsWith('CREATE INDEX')) {
      ddlCalls += 1
      return []
    }

    if (query.startsWith('SELECT 1 FROM pinset_editors')) {
      const email = String(values[0] || '').toLowerCase()
      return editors.has(email) ? [{ '?column?': 1 }] : []
    }

    if (query.includes('INSERT INTO pinset_mail_aliases') && query.includes('ON CONFLICT (address) DO NOTHING')) {
      const [address, display_name, role_label, forward_to] = values
      if (!aliases.has(address)) {
        aliases.set(address, {
          address,
          display_name,
          role_label,
          forward_to,
          forward_enabled: true,
          can_send: true,
          is_active: true,
          updated_at: new Date().toISOString()
        })
      }
      return []
    }

    if (query.includes('INSERT INTO pinset_mail_aliases') && query.includes('ON CONFLICT (address) DO UPDATE')) {
      const [address, display_name, role_label, forward_to, forward_enabled, can_send, is_active] = values
      const row = {
        address,
        display_name,
        role_label,
        forward_to,
        forward_enabled,
        can_send,
        is_active,
        updated_at: new Date().toISOString()
      }
      aliases.set(address, row)
      return [row]
    }

    if (query.startsWith('DELETE FROM pinset_mail_aliases')) {
      const address = values[0]
      if (!aliases.has(address)) return []
      aliases.delete(address)
      return [{ address }]
    }

    if (query.includes('FROM pinset_mail_aliases') && query.includes('WHERE address =')) {
      const address = values[0]
      const row = aliases.get(address)
      return row ? [{ ...row }] : []
    }

    if (query.includes('FROM pinset_mail_aliases') && query.includes('ORDER BY')) {
      return [...aliases.values()].sort((a, b) => {
        if (a.address === 'info@pinsetmantar.com') return -1
        if (b.address === 'info@pinsetmantar.com') return 1
        return a.address.localeCompare(b.address)
      }).map(r => ({ ...r }))
    }

    if (query.includes('INSERT INTO pinset_mail_webhook_events')) {
      const [svix_id, event_type, resend_email_id, recipient_email, payloadRaw] = values
      if (webhookEvents.has(svix_id)) return []
      const row = {
        id: nextEventId++,
        svix_id,
        event_type,
        resend_email_id,
        recipient_email,
        payload: JSON.parse(payloadRaw),
        created_at: new Date().toISOString()
      }
      webhookEvents.set(svix_id, row)
      return [{ id: row.id }]
    }

    if (query.includes('SELECT id FROM pinset_mail_messages WHERE resend_email_id =')) {
      const resendId = values[0]
      const found = messages.find(m => m.resend_email_id === resendId)
      return found ? [{ id: found.id }] : []
    }

    if (query.includes('INSERT INTO pinset_mail_messages')) {
      let row
      if (query.includes("'inbound',")) {
        if (query.includes('error_message, last_event_at')) {
          const [resend_email_id, in_reply_to, mailbox_address, from_email, to_emails, reply_to, subject, body_html, body_text, error_message] = values
          if (resend_email_id && messages.some(m => m.resend_email_id === resend_email_id)) {
            return []
          }
          row = {
            id: nextMsgId++,
            direction: 'inbound',
            resend_email_id,
            in_reply_to,
            mailbox_address,
            from_email,
            to_emails: Array.isArray(to_emails) ? to_emails : [to_emails],
            reply_to,
            subject,
            body_html,
            body_text,
            status: 'received',
            forwarded_to: null,
            forward_resend_id: null,
            error_message,
            created_by: null,
            created_at: new Date().toISOString(),
            last_event_at: new Date().toISOString()
          }
        } else {
          const [resend_email_id, in_reply_to, mailbox_address, from_email, to_emails, reply_to, subject, body_html, body_text, created_by] = values
          if (resend_email_id && messages.some(m => m.resend_email_id === resend_email_id)) {
            return []
          }
          row = {
            id: nextMsgId++,
            direction: 'inbound',
            resend_email_id,
            in_reply_to,
            mailbox_address,
            from_email,
            to_emails: Array.isArray(to_emails) ? to_emails : [to_emails],
            reply_to,
            subject,
            body_html,
            body_text,
            status: 'received',
            forwarded_to: null,
            forward_resend_id: null,
            error_message: null,
            created_by,
            created_at: new Date().toISOString(),
            last_event_at: new Date().toISOString()
          }
        }
      } else if (query.includes("'failed'")) {
        const [in_reply_to, mailbox_address, from_email, to_emails, reply_to, subject, body_html, body_text, error_message, created_by] = values
        row = {
          id: nextMsgId++,
          direction: 'outbound',
          resend_email_id: null,
          in_reply_to,
          mailbox_address,
          from_email,
          to_emails: Array.isArray(to_emails) ? to_emails : [to_emails],
          reply_to,
          subject,
          body_html,
          body_text,
          status: 'failed',
          forwarded_to: null,
          forward_resend_id: null,
          error_message,
          created_by,
          created_at: new Date().toISOString(),
          last_event_at: new Date().toISOString()
        }
      } else if (query.includes('forwarded_to, forward_resend_id')) {
        const [resend_email_id, mailbox_address, from_email, to_emails, reply_to, subject, body_html, body_text, forwarded_to, forward_resend_id, created_by] = values
        row = {
          id: nextMsgId++,
          direction: 'outbound',
          resend_email_id,
          in_reply_to: null,
          mailbox_address,
          from_email,
          to_emails: Array.isArray(to_emails) ? to_emails : [to_emails],
          reply_to,
          subject,
          body_html,
          body_text,
          status: 'sent',
          forwarded_to,
          forward_resend_id,
          error_message: null,
          created_by,
          created_at: new Date().toISOString(),
          last_event_at: new Date().toISOString()
        }
      } else {
        const [resend_email_id, in_reply_to, mailbox_address, from_email, to_emails, reply_to, subject, body_html, body_text, created_by] = values
        row = {
          id: nextMsgId++,
          direction: 'outbound',
          resend_email_id,
          in_reply_to,
          mailbox_address,
          from_email,
          to_emails: Array.isArray(to_emails) ? to_emails : [to_emails],
          reply_to,
          subject,
          body_html,
          body_text,
          status: 'sent',
          forwarded_to: null,
          forward_resend_id: null,
          error_message: null,
          created_by,
          created_at: new Date().toISOString(),
          last_event_at: new Date().toISOString()
        }
      }
      messages.push(row)
      return [{ ...row }]
    }

    if (query.startsWith('UPDATE pinset_mail_messages')) {
      if (query.includes("status = 'forwarded'")) {
        const [forwarded_to, forward_resend_id, error_message, id] = values
        const row = messages.find(m => m.id === id)
        if (row) {
          row.status = 'forwarded'
          row.forwarded_to = forwarded_to
          row.forward_resend_id = forward_resend_id
          row.error_message = error_message
          row.last_event_at = new Date().toISOString()
        }
        return []
      }
      if (query.includes("status = 'forward_failed'")) {
        const hasMsg = values.length === 2
        const error_message = hasMsg ? values[0] : 'RESEND_API_KEY tanımlı değil.'
        const id = hasMsg ? values[1] : values[0]
        const row = messages.find(m => m.id === id)
        if (row) {
          row.status = 'forward_failed'
          row.error_message = error_message
          row.last_event_at = new Date().toISOString()
        }
        return []
      }
      if (query.includes("status = 'received_no_forward'")) {
        const [error_message, id] = values
        const row = messages.find(m => m.id === id)
        if (row) {
          row.status = 'received_no_forward'
          row.error_message = error_message
          row.last_event_at = new Date().toISOString()
        }
        return []
      }
      if (query.includes('WHERE resend_email_id =')) {
        if (values.length === 3) {
          const [status, error_message, resendId] = values
          for (const row of messages) {
            if (row.resend_email_id === resendId) {
              row.status = status
              row.error_message = error_message
              row.last_event_at = new Date().toISOString()
            }
          }
        } else {
          const [status, resendId] = values
          for (const row of messages) {
            if (row.resend_email_id === resendId) {
              row.status = status
              row.last_event_at = new Date().toISOString()
            }
          }
        }
        return []
      }
    }

    if (query.includes('FROM pinset_mail_messages') && query.includes('WHERE id =')) {
      const id = values[0]
      const row = messages.find(m => m.id === id)
      return row ? [{ ...row }] : []
    }

    if (query.includes('COUNT(*) FILTER')) {
      return [{
        inbound: messages.filter(m => m.direction === 'inbound').length,
        forwarded: messages.filter(m => m.direction === 'inbound' && m.status === 'forwarded').length,
        outbound: messages.filter(m => m.direction === 'outbound').length
      }]
    }

    if (query.includes('FROM pinset_mail_messages') && query.includes('preview_text')) {
      let filtered = [...messages]
      let idx = 0
      if (query.includes('WHERE direction = ? AND mailbox_address = ?')) {
        const dir = values[idx++]
        const mb = values[idx++]
        filtered = filtered.filter(m => m.direction === dir && m.mailbox_address === mb)
      } else if (query.includes('WHERE direction = ?')) {
        const dir = values[idx++]
        filtered = filtered.filter(m => m.direction === dir)
      } else if (query.includes('WHERE mailbox_address = ?')) {
        const mb = values[idx++]
        filtered = filtered.filter(m => m.mailbox_address === mb)
      }
      const limit = values[idx] ?? 50
      return filtered
        .sort((a, b) => b.id - a.id)
        .slice(0, limit)
        .map(m => ({ ...m, preview_text: String(m.body_text || '').slice(0, 240) }))
    }

    throw new Error(`Unhandled mock SQL query: ${query}`)
  }

  return { sql, aliases, messages, webhookEvents, getDdlCalls: () => ddlCalls }
}

function makeWebhookReq(rawBody, headers) {
  return new Request('https://pinsetmantar.com/.netlify/functions/pinset-mail-webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: rawBody
  })
}

async function runTests() {
  // 1. Function wrappers
  assert.equal((await mailFn(new Request('https://pinsetmantar.com/.netlify/functions/pinset-mail'))).status, 401)
  assert.equal((await mailFn(new Request('https://pinsetmantar.com/.netlify/functions/pinset-mail', { method: 'DELETE' }))).status, 405)
  assert.equal((await mailWebhookFn(new Request('https://pinsetmantar.com/.netlify/functions/pinset-mail-webhook', { method: 'GET' }))).status, 405)

  // Missing webhook secret -> 503
  const missingSecretRes = await handleResendWebhook(
    makeWebhookReq('{}', {}),
    { env: { RESEND_WEBHOOK_SECRET: '' }, sql: createMockDb().sql }
  )
  assert.equal(missingSecretRes.status, 503)

  // 2. Svix signature verification
  const nowMs = 1_766_300_000_000
  const nowSec = Math.floor(nowMs / 1000)
  const sampleBody = JSON.stringify({ type: 'email.received', data: { email_id: 'em_1' } })
  const validHeaders = signSvix(sampleBody, { id: 'msg_valid_1', timestamp: nowSec })

  assert.equal(verifySvixSignature({ rawBody: sampleBody, headers: validHeaders, secret: TEST_WEBHOOK_SECRET, nowMs }).ok, true)
  // Without whsec_ prefix
  assert.equal(verifySvixSignature({ rawBody: sampleBody, headers: validHeaders, secret: TEST_SECRET_RAW.toString('base64'), nowMs }).ok, true)
  // Multiple rotated signatures
  assert.equal(
    verifySvixSignature({
      rawBody: sampleBody,
      headers: { ...validHeaders, 'svix-signature': `v1,deadbeef== ${validHeaders['svix-signature']}` },
      secret: TEST_WEBHOOK_SECRET,
      nowMs
    }).ok,
    true
  )
  // Tampered body
  assert.equal(verifySvixSignature({ rawBody: sampleBody + ' ', headers: validHeaders, secret: TEST_WEBHOOK_SECRET, nowMs }).ok, false)
  // Missing header
  assert.equal(verifySvixSignature({ rawBody: sampleBody, headers: { 'svix-id': 'x' }, secret: TEST_WEBHOOK_SECRET, nowMs }).ok, false)
  // Expired timestamp (>300s)
  const expiredHeaders = signSvix(sampleBody, { id: 'msg_old', timestamp: nowSec - 301 })
  assert.equal(verifySvixSignature({ rawBody: sampleBody, headers: expiredHeaders, secret: TEST_WEBHOOK_SECRET, nowMs }).ok, false)
  // Future timestamp (>300s)
  const futureHeaders = signSvix(sampleBody, { id: 'msg_future', timestamp: nowSec + 301 })
  assert.equal(verifySvixSignature({ rawBody: sampleBody, headers: futureHeaders, secret: TEST_WEBHOOK_SECRET, nowMs }).ok, false)

  // 3. Brand Kit v3.0 HTML wrapper
  const wrapped = wrapPinsetEmailHtml({
    subject: 'Tedarik Teklifi <script>alert(1)</script>',
    bodyText: 'Merhaba <b>Ekip</b>,\n\nTaze istiridye için yazıyoruz.',
    senderName: 'Can Matik',
    senderEmail: 'can@pinsetmantar.com'
  })
  assert.ok(wrapped.includes('#0E2922'))
  assert.ok(wrapped.includes('#F5BF7B'))
  assert.ok(wrapped.includes('#FFF8EC'))
  assert.ok(wrapped.includes('#1D2B26'))
  assert.ok(wrapped.includes('Beşiktaş, İstanbul · pinsetmantar.com'))
  assert.ok(!wrapped.includes('<script>'))
  assert.ok(wrapped.includes('&lt;script&gt;alert(1)&lt;/script&gt;'))
  assert.ok(wrapped.includes('&lt;b&gt;Ekip&lt;/b&gt;'))

  // 4. Schema caching + seed
  const db = createMockDb()
  await ensureMailSchema(db.sql)
  const firstDdl = db.getDdlCalls()
  assert.ok(firstDdl > 0)
  assert.equal(db.aliases.size, 4)
  assert.ok(db.aliases.has('info@pinsetmantar.com'))
  assert.ok(db.aliases.has('can@pinsetmantar.com'))
  assert.ok(db.aliases.has('dogac@pinsetmantar.com'))
  assert.ok(db.aliases.has('sude@pinsetmantar.com'))
  await ensureMailSchema(db.sql)
  assert.equal(db.getDdlCalls(), firstDdl, 'DDL should be cached per sql instance')

  // 5. Webhook: invalid signature -> 401
  const env = {
    RESEND_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
    RESEND_API_KEY: TEST_API_KEY,
    PINSET_MAIL_FORWARD_TO: 'pinsetmantar@gmail.com'
  }
  const badSigRes = await handleResendWebhook(
    makeWebhookReq(sampleBody, { ...validHeaders, 'svix-signature': 'v1,invalid==' }),
    { sql: db.sql, env, nowMs }
  )
  assert.equal(badSigRes.status, 401)

  // 6. Webhook: email.received fetch + store + auto-forward
  const fetchCalls = []
  const mockFetch = async (url, init = {}) => {
    fetchCalls.push({ url: String(url), method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null, headers: init.headers })
    if (String(url).endsWith('/emails/receiving/em_inbound_1')) {
      return new Response(JSON.stringify({
        id: 'em_inbound_1',
        from: 'Şef Ahmet <ahmet@restoran.com>',
        to: ['can@pinsetmantar.com'],
        subject: 'İstiridye mantarı tedariki',
        text: 'Haftalık 10 kg istiridye almak istiyoruz.',
        html: '<p>Haftalık 10 kg istiridye almak istiyoruz.</p>',
        headers: { 'message-id': '<msg-ahmet-1@restoran.com>' },
        created_at: '2026-12-21T01:40:00Z'
      }), { status: 200 })
    }
    if (String(url).endsWith('/emails/receiving/em_gmail_test')) {
      return new Response(JSON.stringify({
        id: 'em_gmail_test',
        from: 'pinsetmantar@gmail.com',
        to: ['info@pinsetmantar.com'],
        subject: 'Gmail test',
        text: 'Bu test e-postası yönlendirilmeli.',
        headers: {}
      }), { status: 200 })
    }
    if (String(url).endsWith('/emails/receiving/em_loop_hdr')) {
      return new Response(JSON.stringify({
        id: 'em_loop_hdr',
        from: 'outside@example.com',
        to: ['info@pinsetmantar.com'],
        subject: 'Normal konu',
        text: 'Header ile döngü',
        headers: [{ name: 'X-Pinset-Forwarded', value: '1' }]
      }), { status: 200 })
    }
    if (String(url).endsWith('/emails/receiving/em_loop_auto')) {
      return new Response(JSON.stringify({
        id: 'em_loop_auto',
        from: 'outside@example.com',
        to: ['info@pinsetmantar.com'],
        subject: 'Normal konu 2',
        text: 'Auto-submitted ile döngü',
        headers: { 'Auto-Submitted': 'auto-forwarded' }
      }), { status: 200 })
    }
    if (String(url).endsWith('/emails/receiving/em_loop_subj')) {
      return new Response(JSON.stringify({
        id: 'em_loop_subj',
        from: 'info@pinsetmantar.com',
        to: ['sude@pinsetmantar.com'],
        subject: '[Pinset → info@pinsetmantar.com] Geri döndü',
        text: 'Subject+domain ile döngü',
        headers: {}
      }), { status: 200 })
    }
    if (String(url).endsWith('/emails/receiving/em_fwd_fail')) {
      return new Response(JSON.stringify({
        id: 'em_fwd_fail',
        from: 'fail@example.com',
        to: ['info@pinsetmantar.com'],
        subject: 'Fail forward test',
        text: 'Resend POST hata versin',
        headers: {}
      }), { status: 200 })
    }
    if (String(url).endsWith('/emails/receiving') && (init.method || 'GET') === 'GET') {
      return new Response(JSON.stringify({
        data: [
          { id: 'em_inbound_1', from: 'ahmet@restoran.com', to: ['can@pinsetmantar.com'], subject: 'İstiridye' },
          { id: 'em_sync_new', from: 'merhaba@ajans.com', to: ['dogac@pinsetmantar.com'], subject: 'Sponsorluk' }
        ]
      }), { status: 200 })
    }
    if (String(url).endsWith('/emails/receiving/em_sync_new')) {
      return new Response(JSON.stringify({
        id: 'em_sync_new',
        from: 'Ajans <merhaba@ajans.com>',
        to: ['dogac@pinsetmantar.com'],
        subject: 'Sponsorluk teklifi',
        text: 'Sezon 1 için konuşmak isteriz.',
        headers: { 'message-id': '<ajans-1@ajans.com>' }
      }), { status: 200 })
    }
    if (String(url).endsWith('/emails') && init.method === 'POST') {
      if (init.body && JSON.parse(init.body).subject?.includes('Fail forward test')) {
        return new Response(JSON.stringify({ message: 'Rate limit exceeded' }), { status: 429 })
      }
      return new Response(JSON.stringify({ id: `re_out_${fetchCalls.length}` }), { status: 200 })
    }
    return new Response(JSON.stringify({ message: `Unexpected fetch ${url}` }), { status: 404 })
  }

  const recvPayload = JSON.stringify({
    type: 'email.received',
    created_at: '2026-12-21T01:40:00Z',
    data: { email_id: 'em_inbound_1', from: 'ahmet@restoran.com', to: ['can@pinsetmantar.com'], subject: 'İstiridye mantarı tedariki' }
  })
  const recvHeaders = signSvix(recvPayload, { id: 'svix_recv_1', timestamp: nowSec })
  const recvRes = await handleResendWebhook(makeWebhookReq(recvPayload, recvHeaders), { sql: db.sql, env, nowMs, fetchImpl: mockFetch })
  assert.equal(recvRes.status, 200)
  const recvJson = await recvRes.json()
  assert.equal(recvJson.forwarded, true)
  assert.equal(recvJson.forwarded_to, 'pinsetmantar@gmail.com')

  const fwdCall = fetchCalls.find(c => c.url.endsWith('/emails') && c.method === 'POST')
  assert.ok(fwdCall, 'Forward POST /emails should have been called')
  assert.equal(fwdCall.body.from, 'Pinset Mail Yönlendirme <info@pinsetmantar.com>')
  assert.deepEqual(fwdCall.body.to, ['pinsetmantar@gmail.com'])
  assert.equal(fwdCall.body.reply_to, 'ahmet@restoran.com')
  assert.equal(fwdCall.body.subject, '[Pinset → can@pinsetmantar.com] İstiridye mantarı tedariki')
  assert.equal(fwdCall.body.headers['X-Pinset-Forwarded'], '1')
  assert.equal(fwdCall.body.headers['Auto-Submitted'], 'auto-forwarded')

  const savedInbound = db.messages.find(m => m.resend_email_id === 'em_inbound_1')
  assert.ok(savedInbound)
  assert.equal(savedInbound.mailbox_address, 'can@pinsetmantar.com')
  assert.equal(savedInbound.status, 'forwarded')
  assert.equal(savedInbound.forwarded_to, 'pinsetmantar@gmail.com')
  assert.ok(savedInbound.forward_resend_id)

  // 7. Duplicate svix_id skipped
  const callsBeforeDup = fetchCalls.length
  const dupRes = await handleResendWebhook(makeWebhookReq(recvPayload, recvHeaders), { sql: db.sql, env, nowMs, fetchImpl: mockFetch })
  assert.equal(dupRes.status, 200)
  const dupJson = await dupRes.json()
  assert.equal(dupJson.duplicate, true)
  assert.equal(fetchCalls.length, callsBeforeDup)

  // 8. Test email from pinsetmantar@gmail.com -> info@pinsetmantar.com MUST forward (not loop-blocked)
  const gmailTestPayload = JSON.stringify({
    type: 'email.received',
    data: { email_id: 'em_gmail_test', from: 'pinsetmantar@gmail.com', to: ['info@pinsetmantar.com'], subject: 'Gmail test' }
  })
  const gmailTestRes = await handleResendWebhook(
    makeWebhookReq(gmailTestPayload, signSvix(gmailTestPayload, { id: 'svix_gmail_test', timestamp: nowSec })),
    { sql: db.sql, env, nowMs, fetchImpl: mockFetch }
  )
  assert.equal(gmailTestRes.status, 200)
  assert.equal((await gmailTestRes.json()).forwarded, true)

  // 9. Loop guard cases
  for (const [svixId, emailId] of [
    ['svix_loop_1', 'em_loop_hdr'],
    ['svix_loop_2', 'em_loop_auto'],
    ['svix_loop_3', 'em_loop_subj']
  ]) {
    const p = JSON.stringify({ type: 'email.received', data: { email_id: emailId } })
    const r = await handleResendWebhook(
      makeWebhookReq(p, signSvix(p, { id: svixId, timestamp: nowSec })),
      { sql: db.sql, env, nowMs, fetchImpl: mockFetch }
    )
    assert.equal(r.status, 200)
    const j = await r.json()
    assert.equal(j.forwarded, false, `Loop guard must skip ${emailId}`)
    assert.equal(j.skipped_reason, 'loop_guard')
  }

  // 10. Forward failure returns 200 and records forward_failed
  const failPayload = JSON.stringify({ type: 'email.received', data: { email_id: 'em_fwd_fail' } })
  const failRes = await handleResendWebhook(
    makeWebhookReq(failPayload, signSvix(failPayload, { id: 'svix_fail_1', timestamp: nowSec })),
    { sql: db.sql, env, nowMs, fetchImpl: mockFetch }
  )
  assert.equal(failRes.status, 200)
  const failJson = await failRes.json()
  assert.equal(failJson.forwarded, false)
  const failMsg = db.messages.find(m => m.resend_email_id === 'em_fwd_fail')
  assert.equal(failMsg.status, 'forward_failed')
  assert.ok(failMsg.error_message.includes('Rate limit'))

  // 11. Admin API: non-editor -> 403
  const strangerRes = await handleMailAdmin(
    db.sql,
    stranger,
    'GET',
    {},
    null,
    new Request('https://pinsetmantar.com/.netlify/functions/pinset-mail'),
    { env, fetchImpl: mockFetch }
  )
  assert.equal(strangerRes.status, 403)

  // 12. Admin API: outbound send validations & success
  const badDomainRes = await handleMailAdmin(
    db.sql, editor, 'POST',
    { action: 'send', from_address: 'fake@gmail.com', to: ['a@b.com'], subject: 'Hi', text: 'Body' },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(badDomainRes.status, 400)

  const unknownSenderRes = await handleMailAdmin(
    db.sql, editor, 'POST',
    { action: 'send', from_address: 'nobody@pinsetmantar.com', to: ['a@b.com'], subject: 'Hi', text: 'Body' },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(unknownSenderRes.status, 403)

  const sendOkRes = await handleMailAdmin(
    db.sql,
    editor,
    'POST',
    {
      action: 'send',
      from_address: 'can@pinsetmantar.com',
      to: ['ahmet@restoran.com'],
      subject: 'Re: İstiridye mantarı tedariki',
      text: 'Merhaba Ahmet Bey, numune için dönüş yapacağız.',
      in_reply_to: '<msg-ahmet-1@restoran.com>'
    },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(sendOkRes.status, 200)
  const sendOkJson = await sendOkRes.json()
  assert.ok(sendOkJson.resend_email_id)
  const sentOutboundId = sendOkJson.resend_email_id
  const outboundPostCall = fetchCalls.filter(c => c.url.endsWith('/emails') && c.method === 'POST').at(-1)
  assert.equal(outboundPostCall.body.from, 'Can Matik <can@pinsetmantar.com>')
  assert.equal(outboundPostCall.body.headers['In-Reply-To'], '<msg-ahmet-1@restoran.com>')
  assert.ok(outboundPostCall.body.html.includes('#0E2922'))

  // 13. Delivery status updates via webhook
  for (const [idx, [eventType, expectedStatus]] of [
    ['email.sent', 'sent'],
    ['email.delivered', 'delivered'],
    ['email.bounced', 'bounced'],
    ['email.complained', 'complained']
  ].entries()) {
    const evPayload = JSON.stringify({
      type: eventType,
      data: { email_id: sentOutboundId, ...(expectedStatus === 'bounced' ? { bounce: { message: 'Mailbox full' } } : {}) }
    })
    const evRes = await handleResendWebhook(
      makeWebhookReq(evPayload, signSvix(evPayload, { id: `svix_ev_${idx}`, timestamp: nowSec })),
      { sql: db.sql, env, nowMs, fetchImpl: mockFetch }
    )
    assert.equal(evRes.status, 200)
    const msg = db.messages.find(m => m.resend_email_id === sentOutboundId)
    assert.equal(msg.status, expectedStatus)
  }

  // 14. Alias CRUD + info@ delete guard
  const delInfoRes = await handleMailAdmin(
    db.sql, owner, 'POST',
    { action: 'delete_alias', address: 'info@pinsetmantar.com' },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(delInfoRes.status, 400)

  const upsertRes = await handleMailAdmin(
    db.sql, owner, 'POST',
    {
      action: 'upsert_alias',
      address: 'toptan@pinsetmantar.com',
      display_name: 'Toptan Satış',
      role_label: 'Restoran & Şef',
      forward_to: 'pinsetmantar@gmail.com',
      forward_enabled: true,
      can_send: false,
      is_active: true
    },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(upsertRes.status, 200)
  assert.equal((await upsertRes.json()).alias.address, 'toptan@pinsetmantar.com')

  // can_send=false sender rejected
  const blockedSendRes = await handleMailAdmin(
    db.sql, owner, 'POST',
    { action: 'send', from_address: 'toptan@pinsetmantar.com', to: ['a@b.com'], subject: 'Hi', text: 'Body' },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(blockedSendRes.status, 403)

  const delCustomRes = await handleMailAdmin(
    db.sql, owner, 'POST',
    { action: 'delete_alias', address: 'toptan@pinsetmantar.com' },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(delCustomRes.status, 200)
  assert.equal((await delCustomRes.json()).deleted, 'toptan@pinsetmantar.com')

  // 15. sync_inbound imports missing without auto-forwarding
  const postCountBeforeSync = fetchCalls.filter(c => c.url.endsWith('/emails') && c.method === 'POST').length
  const syncRes = await handleMailAdmin(
    db.sql, owner, 'POST',
    { action: 'sync_inbound' },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(syncRes.status, 200)
  const syncJson = await syncRes.json()
  assert.equal(syncJson.scanned, 2)
  assert.equal(syncJson.imported, 1)
  assert.equal(syncJson.skipped, 1)
  assert.equal(fetchCalls.filter(c => c.url.endsWith('/emails') && c.method === 'POST').length, postCountBeforeSync)
  assert.ok(db.messages.find(m => m.resend_email_id === 'em_sync_new'))

  // 16. test_forward sends clean email
  const testFwdRes = await handleMailAdmin(
    db.sql, owner, 'POST',
    { action: 'test_forward', address: 'info@pinsetmantar.com' },
    null, null, { env, fetchImpl: mockFetch }
  )
  assert.equal(testFwdRes.status, 200)
  assert.equal((await testFwdRes.json()).target, 'pinsetmantar@gmail.com')

  // 17. GET overview + filtering + message detail (never exposes raw secrets)
  const getRes = await handleMailAdmin(
    db.sql, owner, 'GET', {}, null,
    new Request('https://pinsetmantar.com/.netlify/functions/pinset-mail?direction=inbound&limit=10'),
    { env, fetchImpl: mockFetch }
  )
  assert.equal(getRes.status, 200)
  const getText = await getRes.text()
  assert.ok(!getText.includes(TEST_API_KEY))
  assert.ok(!getText.includes(TEST_WEBHOOK_SECRET))
  const getJson = JSON.parse(getText)
  assert.equal(getJson.ok, true)
  assert.equal(getJson.configured.resend_api_key, true)
  assert.equal(getJson.configured.webhook_secret, true)
  assert.equal(getJson.stats.active_aliases, 4)
  assert.ok(getJson.messages.every(m => m.direction === 'inbound'))

  const detailRes = await handleMailAdmin(
    db.sql, owner, 'GET', {}, null,
    new Request(`https://pinsetmantar.com/.netlify/functions/pinset-mail?messageId=${savedInbound.id}`),
    { env, fetchImpl: mockFetch }
  )
  assert.equal(detailRes.status, 200)
  const detailJson = await detailRes.json()
  assert.equal(detailJson.message.body_text, 'Haftalık 10 kg istiridye almak istiyoruz.')

  // 18. Verify social.mjs line 33 update
  const socialSrc = readFileSync(new URL('../netlify/functions/_lib/social.mjs', import.meta.url), 'utf8')
  const line33 = socialSrc.split(/\r?\n/)[32]
  assert.ok(line33.includes('İletişim: info@pinsetmantar.com'))
  assert.ok(!line33.includes('pinsetmantar@gmail.com'))

  console.log('MAIL_TESTS_OK')
}

runTests().catch(err => {
  console.error(err)
  process.exit(1)
})
